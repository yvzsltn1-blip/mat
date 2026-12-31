// Firebase katmanı: öğretmen girişi (Auth) ve sınıf verileri (Firestore).
// Veri yapısı:
//   teachers/{uid}                 → ayarlar ve son açılan sınıf
//   teachers/{uid}/classes/{id}    → bir sınıfın öğrencileri, grupları, istatistikleri ve geçmişi
//   teachers/{uid}/trash/{id}      → silinen sınıf (30 gün silinemez, sonra temizlenir)
//   teachers/{uid}/tournamentLogs/{sınıf}_{turnuva} → turnuva kayıt defteri (ekranda gösterilmez)
(function (root) {
  "use strict";
  const CONFIG = {
    apiKey: "AIzaSyA6UtXoxGZG5R4hN9D3RKMqaBV0itHWycE",
    authDomain: "elifsul.firebaseapp.com",
    projectId: "elifsul",
    storageBucket: "elifsul.firebasestorage.app",
    messagingSenderId: "504266382264",
    appId: "1:504266382264:web:0985417292d42644cc0d4d"
  };
  const fb = root.firebase;
  const available = !!(fb && fb.initializeApp && fb.auth && fb.firestore);
  let auth = null, db = null, uid = null;
  let status = "idle", statusCb = () => {};
  const timers = new Map(), pending = new Map();
  const TRASH_DAYS = 30;

  if (available) {
    try {
      fb.initializeApp(CONFIG);
      auth = fb.auth();
      db = fb.firestore();
      db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    } catch (err) {
      console.warn("Firebase başlatılamadı", err);
    }
  }

  function setStatus(s) { status = s; statusCb(s); }
  // Firestore undefined değer kabul etmez; düz JSON kopyası güvenlidir.
  function plain(obj) { return JSON.parse(JSON.stringify(obj)); }
  // Firestore dizi içinde dizi saklayamaz (ör. turnuva turları); iç diziler {__list: [...]} olarak yazılır.
  function pack(v) {
    if (Array.isArray(v)) return v.map((x) => Array.isArray(x) ? { __list: pack(x) } : pack(x));
    if (v && typeof v === "object") { const o = {}; for (const k of Object.keys(v)) o[k] = pack(v[k]); return o; }
    return v;
  }
  function unpack(v) {
    if (Array.isArray(v)) return v.map(unpack);
    if (v && typeof v === "object") {
      const keys = Object.keys(v);
      if (keys.length === 1 && keys[0] === "__list" && Array.isArray(v.__list)) return unpack(v.__list);
      const o = {}; for (const k of keys) o[k] = unpack(v[k]); return o;
    }
    return v;
  }
  function teacherDoc() { return db.collection("teachers").doc(uid); }

  function flushOne(key) {
    const job = pending.get(key);
    if (!job) return Promise.resolve();
    pending.delete(key);
    clearTimeout(timers.get(key));
    timers.delete(key);
    setStatus("saving");
    // Geçersiz veri set() içinde hemen hata fırlatır; Promise zinciri onu da durum göstergesine taşır.
    return Promise.resolve().then(job).then(() => { if (!pending.size) setStatus(navigator.onLine === false ? "offline" : "saved"); })
      .catch((err) => { console.error("Kaydedilemedi", err); setStatus(err && err.code === "permission-denied" ? "denied" : "error"); });
  }

  function queue(key, job, delay) {
    pending.set(key, job);
    clearTimeout(timers.get(key));
    timers.set(key, setTimeout(() => flushOne(key), delay));
    setStatus("saving");
  }

  function flushAll() { return Promise.all([...pending.keys()].map(flushOne)); }

  const api = {
    available: !!(auth && db),
    get uid() { return uid; },
    get status() { return status; },
    onStatus(cb) { statusCb = cb || (() => {}); },
    onAuth(cb) {
      if (!auth) { cb(null); return; }
      auth.onAuthStateChanged((user) => { uid = user ? user.uid : null; cb(user); });
    },
    signIn(email, password) { return auth.signInWithEmailAndPassword(email, password); },
    async verifyPassword(password) {
      const user = auth.currentUser;
      if (!user) throw { code: "auth/no-current-user" };
      await user.reauthenticateWithCredential(fb.auth.EmailAuthProvider.credential(user.email, password));
    },
    async changePassword(current, next) {
      const user = auth.currentUser;
      if (!user) throw { code: "auth/no-current-user" };
      await user.reauthenticateWithCredential(fb.auth.EmailAuthProvider.credential(user.email, current));
      await user.updatePassword(next);
    },
    resetPassword(email) { return auth.sendPasswordResetEmail(email); },
    signOut() { return flushAll().then(() => auth.signOut()); },
    async loadAll() {
      const [profile, list] = await Promise.all([teacherDoc().get(), teacherDoc().collection("classes").get()]);
      const classes = {};
      list.forEach((d) => { classes[d.id] = { ...unpack(d.data()), id: d.id }; });
      setStatus("saved");
      return { profile: profile.exists ? profile.data() : null, classes };
    },
    saveProfile(data) {
      if (!uid) return;
      queue("profile", () => teacherDoc().set(plain(data), { merge: true }), 800);
    },
    saveClass(cls) {
      if (!uid || !cls || !cls.id) return;
      const copy = pack(plain(cls));
      queue("class:" + cls.id, () => teacherDoc().collection("classes").doc(cls.id).set(copy), 1200);
    },
    // Turnuvanın her adımı ayrı bir belgeye eklenir; sınıf kaydından bağımsızdır ve antrenmanda da tutulur.
    logTournament(classId, tournamentId, meta, entry) {
      if (!uid || !classId || !tournamentId) return;
      const doc = teacherDoc().collection("tournamentLogs").doc(classId + "_" + tournamentId);
      doc.set({ ...pack(plain(meta)), classId, tournamentId, updatedAt: Date.now(), events: fb.firestore.FieldValue.arrayUnion(pack(plain(entry))) }, { merge: true })
        .catch((err) => console.warn("Turnuva kaydı yazılamadı", err));
    },
    // Silinen sınıf önce çöp kutusuna kopyalanır, sonra aynı toplu yazımda listeden kalkar.
    // Çöp kutusu kaydı 30 gün dolmadan silinemez (firestore.rules); süresi dolanı loadTrash temizler.
    async trashClass(cls) {
      if (!uid || !cls || !cls.id) throw { code: "no-user" };
      const key = "class:" + cls.id;
      pending.delete(key);
      clearTimeout(timers.get(key));
      timers.delete(key);
      setStatus("saving");
      const deletedAt = Date.now();
      const entry = { classId: cls.id, deletedAt, expireAt: fb.firestore.Timestamp.fromMillis(deletedAt + TRASH_DAYS * 86400000), data: pack(plain(cls)) };
      const batch = db.batch();
      batch.set(teacherDoc().collection("trash").doc(cls.id), entry);
      batch.delete(teacherDoc().collection("classes").doc(cls.id));
      try { await batch.commit(); } catch (err) { setStatus("error"); throw err; }
      setStatus("saved");
      return { classId: cls.id, deletedAt, cls };
    },
    async loadTrash() {
      if (!uid) return [];
      const since = Date.now() - TRASH_DAYS * 86400000;
      const snap = await teacherDoc().collection("trash").get();
      const out = [];
      snap.forEach((d) => {
        const v = d.data();
        // Süresi dolan kayıt temizlenir; kurallar bunu yalnız expireAt geçtikten sonra kabul eder.
        if (v.expireAt && v.expireAt.toMillis && v.expireAt.toMillis() < Date.now() - 60000) d.ref.delete().catch(() => {});
        if (v.restoredAt || !v.data || !(v.deletedAt > since)) return;
        out.push({ classId: d.id, deletedAt: v.deletedAt, cls: { ...unpack(v.data), id: d.id } });
      });
      return out.sort((a, b) => b.deletedAt - a.deletedAt);
    },
    async restoreClass(entry) {
      if (!uid || !entry || !entry.classId) throw { code: "no-user" };
      setStatus("saving");
      const batch = db.batch();
      batch.set(teacherDoc().collection("classes").doc(entry.classId), pack(plain({ ...entry.cls, id: entry.classId })));
      batch.update(teacherDoc().collection("trash").doc(entry.classId), { restoredAt: Date.now() });
      try { await batch.commit(); } catch (err) { setStatus("error"); throw err; }
      setStatus("saved");
    },
    trashDays: TRASH_DAYS,
    flush: flushAll
  };

  if (typeof window !== "undefined") {
    window.addEventListener("online", () => { if (uid) setStatus(pending.size ? "saving" : "saved"); });
    window.addEventListener("offline", () => { if (uid) setStatus("offline"); });
    window.addEventListener("beforeunload", (e) => {
      if (!pending.size) return;
      flushAll();
      e.preventDefault();
      e.returnValue = "";
    });
  }
  root.MatCloud = api;
})(typeof window !== "undefined" ? window : globalThis);
