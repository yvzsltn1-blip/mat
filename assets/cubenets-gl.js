// Küp açınımları · WebGL görüntüsü (three.js). Yumuşak ışık ve gölge, yuvarlak kenarlı karton kartlar,
// parlayan menteşeler, kapanınca zıplama ve dalga efekti. three.js yüklenemezse cubenets.js 2B çizimde kalır.
(function(root){
  'use strict';
  const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
  let promise = null;

  function webglOk() {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (_) { return false; }
  }
  function load() {
    if (!promise) {
      promise = (typeof document === 'undefined' || !webglOk()) ? Promise.resolve(null)
        : import(THREE_URL).catch(e => { console.warn('three.js yüklenemedi; 2B çizim kullanılıyor.', e); return null; });
    }
    return promise;
  }

  const TH = 0.055, BEV = 0.014, INS = 0.03, RAD = 0.085;
  const H = Math.PI / 2;

  function create(THREE, canvas, api) {
    const { S, BUILT, transforms, progress, advance, faceColor, faceText, apply, PIPS, FX_MS } = api;
    const outward = !!api.outward;   // renkli kutu: baskılı yüz dışarıda, kareler aşağı katlanır
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping || THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = outward ? 0.76 : 0.92;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
    const trash = [];
    const keep = x => { trash.push(x); return x; };

    // Stüdyo ortamı: kartlardaki cila için yumuşak yansımalar
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(keep(new THREE.BoxGeometry(30, 30, 30)), keep(new THREE.MeshBasicMaterial({ color: 0xdfe6f2, side: THREE.BackSide }))));
    const panel = (w, h, pos, c) => { const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(c, c, c), side: THREE.DoubleSide }))); m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m); };
    panel(14, 8, [0, 13, 4], 5); panel(10, 6, [-12, 6, -6], 2.2); panel(8, 8, [12, 5, 8], 1.6);
    const envTex = pmrem.fromScene(env, 0.035).texture;
    scene.environment = envTex;
    scene.environmentIntensity = outward ? 0.5 : 0.32;

    // Işıklar
    scene.add(new THREE.HemisphereLight(0xffffff, 0xc4d0e4, 0.95));
    const key = new THREE.DirectionalLight(0xfff4e6, 2.2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 7; key.shadow.blurSamples = 16;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025;
    scene.add(key, key.target);
    const rim = new THREE.DirectionalLight(0xdce7ff, 0.9); rim.position.set(-6, 4, -7); scene.add(rim);

    // Zemin: yumuşak gölge + kenarlara doğru kaybolan ızgara
    const shadowFloor = new THREE.Mesh(keep(new THREE.PlaneGeometry(80, 80)), keep(new THREE.ShadowMaterial({ opacity: 0.2 })));
    shadowFloor.rotation.x = -H; shadowFloor.receiveShadow = true; shadowFloor.renderOrder = 2; scene.add(shadowFloor);
    const gridTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
      g.strokeStyle = `rgba(70,92,135,${outward ? .3 : .13})`; g.lineWidth = 2;
      for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 1024); g.moveTo(0, i * 64); g.lineTo(1024, i * 64); g.stroke(); }
      g.globalCompositeOperation = 'destination-in';
      const rg = g.createRadialGradient(512, 512, 60, 512, 512, 470); rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 1024, 1024);
      const t = new THREE.CanvasTexture(c); t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace; return keep(t);
    })();
    const grid = new THREE.Mesh(keep(new THREE.PlaneGeometry(outward ? 16 : 13, outward ? 16 : 13)), keep(new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, depthWrite: false })));
    grid.rotation.x = -H; grid.position.y = -0.002; grid.renderOrder = 1; scene.add(grid);

    // Kapanış dalgası
    const ring = new THREE.Mesh(keep(new THREE.RingGeometry(0.92, 1, 72)), keep(new THREE.MeshBasicMaterial({ color: 0x51cf66, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })));
    ring.rotation.x = -H; ring.position.y = 0.004; ring.renderOrder = 3; scene.add(ring);

    // Devirme (renkli kutu): yerdeki boya izleri, dönülen ayrıt ve inişte saçılan parçacıklar
    const rollGroup = new THREE.Group(); scene.add(rollGroup);
    const stamps = new Map(), bits = [];
    let pivotBar = null;
    function drawRoll(rv, net) {
      const live = new Set();
      if (rv) for (const s of rv.trail) {
        const key = s.x + ',' + s.z; live.add(key);
        let m = stamps.get(key);
        if (!m) { m = new THREE.Mesh(ghostGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); m.position.set(s.x, .002, s.z); m.renderOrder = 1; stamps.set(key, m); rollGroup.add(m); }
        m.material.color.set(faceColor(net, s.i)); m.material.opacity = Math.min(.62, m.material.opacity + .05);
      }
      let fading = false;
      stamps.forEach((m, key) => {
        if (live.has(key)) return;
        m.material.opacity -= .05;
        if (m.material.opacity <= 0) { rollGroup.remove(m); m.material.dispose(); stamps.delete(key); } else fading = true;
      });
      if (!pivotBar) {
        pivotBar = new THREE.Mesh(hingeGeo, keep(new THREE.MeshBasicMaterial({ color: 0xff7a14, transparent: true, toneMapped: false }))); rollGroup.add(pivotBar);
        const bg = keep(new THREE.SphereGeometry(.05, 10, 8)), bm = keep(new THREE.MeshStandardMaterial({ roughness: .6, transparent: true }));
        for (let i = 0; i < 18; i++) { const b = new THREE.Mesh(bg, bm); bits.push(b); rollGroup.add(b); }
      }
      const e = rv && rv.edge; pivotBar.visible = !!e;
      if (e) { pivotBar.position.set(e.x, .03, e.z); pivotBar.rotation.set(e.alongX ? 0 : H, 0, e.alongX ? H : 0); pivotBar.material.opacity = Math.min(1, e.a * 1.7); }
      const fx = rv && rv.fx;
      bits.forEach((b, i) => {
        b.visible = !!fx; if (!fx) return;
        const a = i / bits.length * Math.PI * 2, d = .62 + fx.k * (.5 + (i * 7 % 5) * .11), up = (.25 + (i * 5 % 4) * .1) * Math.sin(Math.PI * Math.min(1, fx.k * 1.15));
        b.position.set(fx.x + Math.cos(a) * d, .05 + Math.max(0, up), fx.z + Math.sin(a) * d); b.scale.setScalar(1.1 * (1 - fx.k) + .05);
        if (!i) { b.material.color.set(faceColor(net, fx.i)); b.material.opacity = 1 - fx.k * fx.k; }
      });
      if (fx) { ring.position.set(fx.x, .006, fx.z); ring.material.color.set(faceColor(net, fx.i)); ring.scale.setScalar(.65 + fx.k * 1.1); ring.material.opacity = .7 * Math.pow(1 - fx.k, 1.5); }
      return fading;
    }

    // Kart geometrisi: kenarları yuvarlatılmış, hafif pahlı ince karton (yerel 0..1 kare)
    const cardGeo = (() => {
      const s = new THREE.Shape(), ins = outward ? 0.01 : INS, a = ins + BEV, b = 1 - ins - BEV, r = RAD;
      s.moveTo(a + r, a); s.lineTo(b - r, a); s.quadraticCurveTo(b, a, b, a + r); s.lineTo(b, b - r); s.quadraticCurveTo(b, b, b - r, b);
      s.lineTo(a + r, b); s.quadraticCurveTo(a, b, a, b - r); s.lineTo(a, a + r); s.quadraticCurveTo(a, a, a + r, a);
      const g = new THREE.ExtrudeGeometry(s, { depth: TH - 2 * BEV, bevelEnabled: true, bevelThickness: BEV, bevelSize: BEV, bevelSegments: 3, curveSegments: 10 });
      g.rotateX(H); g.translate(0, (TH - 2 * BEV) / 2, 0); g.computeVertexNormals();
      return keep(g);
    })();
    const labelGeoTop = keep(new THREE.PlaneGeometry(0.8, 0.8).rotateX(-H).translate(.5, TH / 2 + 0.0015, .5));
    const labelGeoBot = keep(new THREE.PlaneGeometry(0.8, 0.8).rotateX(H).translate(.5, -TH / 2 - 0.0015, .5));
    const edgeMat = keep(new THREE.MeshStandardMaterial({ color: 0xf6f1e7, roughness: 0.85 }));
    const hingeGeo = keep(new THREE.CylinderGeometry(outward ? 0.036 : 0.046, outward ? 0.036 : 0.046, 0.9, 20));
    const ghostGeo = keep(new THREE.PlaneGeometry(0.94, 0.94).rotateX(-H).translate(.5, 0.003, .5));

    // Yazı ve zar noktası dokuları
    const texCache = new Map();
    function labelTex(kind, val) {
      const k = kind + ':' + val;
      if (texCache.has(k)) return texCache.get(k);
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
      if (kind === 'dice') {
        for (const [u, v] of PIPS[val] || []) {
          const x = 13 + u * 230, y = 13 + v * 230, gr = g.createRadialGradient(x - 6, y - 6, 2, x, y, 24);
          gr.addColorStop(0, '#4a5072'); gr.addColorStop(1, '#1a1f3a');
          g.fillStyle = gr; g.beginPath(); g.arc(x, y, 23, 0, Math.PI * 2); g.fill();
        }
      } else if (val) {
        g.font = `800 ${val.length > 1 ? 130 : 168}px 'Baloo 2', Nunito, system-ui, sans-serif`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = 'rgba(255,255,255,.45)'; g.fillText(val, 128, 146);
        g.fillStyle = 'rgba(28,33,66,.82)'; g.fillText(val, 128, 140);
      }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
      texCache.set(k, t); return t;
    }
    if (document.fonts && document.fonts.load) document.fonts.load("800 100px 'Baloo 2'").then(() => { texCache.forEach(t => t.dispose()); texCache.clear(); built = ''; }).catch(() => {});

    // Sahne düzeni: pivot (zıplama/dönme) → netGroup (düz açınım koordinatları)
    const pivot = new THREE.Group(), netGroup = new THREE.Group(), ghostGroup = new THREE.Group();
    pivot.add(netGroup); scene.add(pivot, ghostGroup);
    let faces = [], built = '', mats = [];

    function rebuild(net) {
      for (const g of [netGroup, ghostGroup]) while (g.children.length) g.remove(g.children[0]);
      mats.forEach(m => m.dispose()); mats = [];
      faces = net.cells.map((c, i) => {
        const group = new THREE.Group(); group.matrixAutoUpdate = false;
        const capMat = new THREE.MeshPhysicalMaterial({ color: faceColor(net, i), roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.28, emissive: 0xff2a2a, emissiveIntensity: 0 });
        const card = new THREE.Mesh(cardGeo, [capMat, edgeMat]); card.castShadow = true; card.receiveShadow = true;
        group.add(card);
        const kind = S.color === 'dice' ? 'dice' : 'txt', val = S.color === 'dice' ? net.dice[i] : faceText(net, i);
        const lm = new THREE.MeshStandardMaterial({ map: labelTex(kind, val), transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
        group.add(new THREE.Mesh(labelGeoTop, lm)); if (!outward) group.add(new THREE.Mesh(labelGeoBot, lm));
        mats.push(capMat, lm);
        netGroup.add(group);
        let hinge = null;
        if (net.parent[i] >= 0) {
          const hg = net.hinge[i], hm = new THREE.MeshBasicMaterial({ color: 0xff7a14, transparent: true, opacity: 0, toneMapped: false });
          const cyl = new THREE.Mesh(hingeGeo, hm);
          cyl.position.set((hg.a[0] + hg.b[0]) / 2, 0, (hg.a[2] + hg.b[2]) / 2);
          if (hg.u[0]) cyl.rotation.z = H; else cyl.rotation.x = H;
          hinge = new THREE.Group(); hinge.matrixAutoUpdate = false; hinge.add(cyl);
          netGroup.add(hinge); mats.push(hm);
        }
        // Yerdeki iz: düz açınımın gölgesi ve kesikli kenarı
        const gm = new THREE.MeshBasicMaterial({ color: faceColor(net, i), transparent: true, opacity: 0, depthWrite: false });
        const gp = new THREE.Mesh(ghostGeo, gm); gp.position.set(c.col, 0, c.row); gp.renderOrder = 1;
        const lp = [[.04,.04],[.96,.04],[.96,.96],[.04,.96],[.04,.04]].map(([u, v]) => new THREE.Vector3(c.col + u, 0.005, c.row + v));
        const lgeo = new THREE.BufferGeometry().setFromPoints(lp);
        const lmat = new THREE.LineDashedMaterial({ color: 0x55617f, dashSize: 0.09, gapSize: 0.065, transparent: true, opacity: 0 });
        const line = new THREE.Line(lgeo, lmat); line.computeLineDistances();
        ghostGroup.add(gp, line); mats.push(gm, lmat, lgeo);
        return { group, card, capMat, hinge, hingeMat: hinge && hinge.children[0].material, gm, lmat, line, c };
      });
    }

    const m4 = new THREE.Matrix4(), tr = new THREE.Matrix4();
    const setM = (obj, M, col, row, lift) => {
      m4.set(M[0], M[1], M[2], M[3], M[4], M[5], M[6], M[7], M[8], M[9], M[10], M[11], 0, 0, 0, 1);
      if (col != null) m4.multiply(tr.makeTranslation(col, lift || 0, row));
      obj.matrix.copy(m4); obj.matrixWorldNeedsUpdate = true;
    };
    const sm = { x: 0, y: 0, z: 0, r: 2, init: false };

    function draw(_ctx, w, h, now) {
      let more = advance(now);
      const net = BUILT[S.net], sig = S.net + '|' + S.color;
      if (sig !== built) { rebuild(net); built = sig; }
      const M = transforms(net, S.t, S.mode);
      const done = S.t > .999, rv = api.rollView ? api.rollView(now) : null;
      faces.forEach((f, i) => {
        // Üst üste binen kart, gerçek kâğıttaki gibi bir kalınlık dışarıda durur (titreşmesin)
        setM(f.group, M[i], f.c.col, f.c.row, net.rank[i] ? -net.rank[i] * TH * 1.1 * Math.min(1, S.t * 1.4) : 0);
        if (f.hinge) {
          setM(f.hinge, M[net.parent[i]]);
          const p = progress(net, i, S.t, S.mode), on = p > 0.002 && p < 0.998;
          f.hingeMat.opacity = on ? Math.min(1, Math.sin(Math.PI * p) * 1.6) : 0;
          f.hinge.visible = on;
        }
        const ghostA = rv || (outward && S.cam.pitch < 0) ? 0 : Math.min(1, S.t * 5);
        f.gm.opacity = 0.2 * ghostA; f.lmat.opacity = 0.75 * ghostA; f.line.visible = ghostA > 0;
        // Küp olmayan şekilde üst üste binen yüzler kırmızı yanıp söner
        const clash = done && !net.valid && net.clash[i];
        f.capMat.emissiveIntensity = clash ? (S.fx ? 0.35 + 0.35 * Math.sin((now - S.fx.t0) / 70) : 0.22) : 0;
      });

      // Kapanış efekti
      const mid = net.mid;
      pivot.position.set(mid[0], TH / 2, mid[2]); netGroup.position.set(-mid[0], 0, -mid[2]);
      pivot.rotation.set(0, 0, 0); ring.material.opacity = 0;
      if (S.fx) {
        const k = Math.min(1, (now - S.fx.t0) / FX_MS);
        ring.position.set(mid[0], 0.004, mid[2]);
        ring.material.color.set(S.fx.ok ? 0x37b24d : 0xf03e3e);
        ring.scale.setScalar(0.7 + k * 2.4); ring.material.opacity = 0.55 * Math.pow(1 - k, 1.4);
        if (S.fx.ok) {
          const a = Math.min(1, k / 0.5);
          pivot.position.y += Math.sin(Math.PI * a) * 0.55;
          pivot.rotation.y = (a < 1 ? (a < .5 ? 4 * a * a * a : 1 - Math.pow(-2 * a + 2, 3) / 2) : 1) * Math.PI * 2;
        } else pivot.position.x += Math.sin(k * 46) * 0.05 * (1 - k);
      }

      if (outward && drawRoll(rv, net)) more = true;

      // Kamera: o anki şekli ve yerdeki izi birlikte kadraja al (yumuşak geçiş)
      const pts = [];
      net.cells.forEach((c, i) => [[0,0],[1,0],[1,1],[0,1]].forEach(([u, v]) => { pts.push(apply(M[i], [c.col + u, 0, c.row + v])); if (!outward || (S.cam.pitch >= 0 && !rv)) pts.push([c.col + u, 0, c.row + v]); }));
      const lo = [0,1,2].map(k => Math.min(...pts.map(p => p[k]))), hi = [0,1,2].map(k => Math.max(...pts.map(p => p[k])));
      const ctr = rv && rv.center ? rv.center : lo.map((v, k) => (v + hi[k]) / 2);
      const r = Math.max(rv ? (api.inset && api.inset() ? 1.6 : 1.9) : 1.3, Math.max(...pts.map(p => Math.hypot(p[0] - ctr[0], p[1] - ctr[1], p[2] - ctr[2]))));
      if (!sm.init) { Object.assign(sm, { x: ctr[0], y: ctr[1], z: ctr[2], r, init: true }); }
      const L = 0.16, dx = ctr[0] - sm.x, dy = ctr[1] - sm.y, dz = ctr[2] - sm.z, dr = r - sm.r;
      sm.x += dx * L; sm.y += dy * L; sm.z += dz * L; sm.r += dr * L;
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) + Math.abs(dr) > 0.002) more = true;
      // Telefonda araç sütunu ve dock sahnenin kenarını örter: şekil geri kalan boş alana sığdırılıp ortalanır
      const pad = api.inset && api.inset(), fw = pad ? w - pad.r : w, fh = pad ? h - pad.t - pad.b : h;
      if (pad) camera.setViewOffset(w, h, pad.r / 2, (pad.b - pad.t) / 2, w, h); else if (camera.view && camera.view.enabled) camera.clearViewOffset();
      const fov = camera.fov * Math.PI / 180, aspect = fw / fh;
      let dist = sm.r / Math.tan(fov / 2) * (pad ? (aspect < 1.2 ? 0.94 : 0.82) * h / fh : aspect < 1 ? 1.02 : 0.94) / S.cam.zoom;
      if (aspect < 1) dist /= Math.max(.55, aspect);
      const yaw = S.cam.yaw, pitch = Math.min(H - 0.015, Math.max(outward ? 0.015 - H : 0.08, S.cam.pitch));
      camera.position.set(sm.x - Math.sin(yaw) * Math.cos(pitch) * dist, sm.y + Math.sin(pitch) * dist, sm.z + Math.cos(yaw) * Math.cos(pitch) * dist);
      camera.lookAt(sm.x, sm.y - (pad ? 0 : sm.r * 0.16), sm.z);
      if (outward) grid.position.set(Math.round(sm.x), -0.002, Math.round(sm.z)); else grid.position.set(sm.x, -0.002, sm.z);   // kareler kutuyla hizalı
      key.position.set(sm.x + 3.5, 9, sm.z + 5); key.target.position.set(sm.x, 0, sm.z);
      const sc = key.shadow.camera, ext = sm.r + 1.5;
      if (sc.right !== ext) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 30; sc.updateProjectionMatrix(); }

      renderer.render(scene, camera);
      api.tick();
      return more;
    }
    // Tuvalde (0..1) noktasındaki kartın sırası; yoksa -1
    const ray = new THREE.Raycaster();
    function pick(x, y) {
      ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), camera);
      const hit = ray.intersectObjects(faces.map(f => f.card), false)[0];
      return hit ? faces.findIndex(f => f.card === hit.object) : -1;
    }
    function resize(w, h, dpr) {
      renderer.setPixelRatio(Math.min(2, dpr));
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    function dispose() {
      mats.forEach(m => m.dispose()); stamps.forEach(m => m.material.dispose()); trash.forEach(x => x.dispose && x.dispose());
      texCache.forEach(t => t.dispose()); envTex.dispose(); pmrem.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    }
    return { draw, resize, dispose, pick };
  }

  root.MatCubeNetsGL = { load, create };
})(typeof window !== 'undefined' ? window : globalThis);
