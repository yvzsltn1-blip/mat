// 7. sınıf · Cisimlerin görünümleri: "Renkli kutu". Öğretmen açınımın karelerini boyar, harf verir,
// sonra kutuyu yavaş yavaş kapatıp açar. Boyalı yüz hep DIŞARIDA kalır (sınav sorularındaki gibi):
// kareler aşağı doğru katlanır, ortadaki kare kapağın üstü olur.
// Katlama matematiği cubenets.js'ten, 3B görüntü cubenets-gl.js'ten gelir; WebGL yoksa 2B çizilir.
(function(root){
  'use strict';
  const K = root.MatSolidKit, C = root.MatCubeNets;

  const PALETTE = [
    ['Kırmızı','#f03e3e'], ['Mavi','#4dabf7'], ['Sarı','#ffd43b'], ['Yeşil','#69c46d'], ['Pembe','#f7a8c4'], ['Gri','#a3a9b5'],
    ['Turuncu','#ff922b'], ['Beyaz','#fbfbf7'], ['Lila','#b197fc'], ['Haki','#b0b04c']
  ];
  const initial = c => PALETTE[c][0][0];
  const SPEEDS = { slow:['Yavaş', 2600], mid:['Orta', 1400], fast:['Hızlı', 650] };   // bir karenin katlanma süresi (ms)
  const FX_MS = 1500;

  // cubenets.js açınımları yukarı katlar; menteşe yönünü ters çevirip açınımın üst yüzünü dışarıda bırakırız.
  const NETS = C.BUILT.filter(n => n.valid).map(n => ({ ...n, hinge: n.hinge.map(h => h && { ...h, sign: -h.sign }) }));
  // Kapaklar aşağı indikçe kutu yükselir: en alttaki köşe hep yerde durur.
  function transforms(net, t, mode) {
    const M = C.transforms(net, t, mode).map(m => m.slice());
    let low = Infinity;
    net.cells.forEach((c, i) => { for (const [u, v] of CORNERS) low = Math.min(low, C.api.apply(M[i], [c.col + u, 0, c.row + v])[1]); });
    M.forEach(m => { m[7] -= low; });
    return M;
  }
  const CORNERS = [[0,0],[1,0],[1,1],[0,1]];

  // Başlangıç: P S G Y sırası, üstte M, altta K
  const S = {
    net: 4, t: 0, mode: 'steps', speed: 'slow', color: 0, sel: 2, dir: 1, letters: 'init', pairs: false, panel: true, tab: 'paint',
    faces: [[1,'M'],[4,'P'],[2,'S'],[5,'G'],[3,'Y'],[0,'K']].map(([c, l]) => ({ c, l })),
    cam: { yaw: -0.5, pitch: 0.86, zoom: 1, spin: false }, play: null, fx: null, roll: null
  };
  let current = null;

  // ---------- Devirme: kapalı kutu, alt ayrıtlarından biri etrafında 90° dönerek komşu kareye geçer ----------
  // R: kutunun evinden bu yana toplam dönüşümü. path: eve dönüş yolu (karşıt hamleler sadeleşir). trail: yerdeki boya izleri.
  const I = [1,0,0,0, 0,1,0,0, 0,0,1,0], ROLL_FX = 650;
  const cleanRoll = () => ({ R: I, dx: 0, dz: 0, path: [], trail: [], anim: null, queue: [], then: '', fx: null });
  S.roll = cleanRoll();
  const rolled = () => S.roll.trail.length > 0 || !!S.roll.anim;
  function cell() { const r = NETS[S.net].cells[NETS[S.net].rootI]; return [r.col + S.roll.dx, r.row + S.roll.dz]; }
  function hinge([dx, dz]) { const [x, z] = cell(); return dx ? { P: [x + (dx > 0 ? 1 : 0), 0, z], u: [0,0,1], s: -dx } : { P: [x, 0, z + (dz > 0 ? 1 : 0)], u: [1,0,0], s: dz }; }
  const turn = (d, k) => { const h = hinge(d); return C.api.rotAbout(h.P, h.u, h.s * K.H * k); };
  function rollMatrix() { const a = S.roll.anim; return a ? C.api.compose(turn(a.d, a.k), S.roll.R) : S.roll.R; }
  // Kapalı kutuda dünya yönüne (0,±1,0) bakan yüz
  function faceAt(ny) {
    const net = NETS[S.net], M = transforms(net, 1, S.mode);
    return M.findIndex(m => Math.abs(C.api.compose(S.roll.R, m)[5] - ny) < 1e-6);
  }
  function stamp() { const [x, z] = cell(), t = S.roll.trail.filter(s => s.x !== x || s.z !== z); t.push({ x, z, i: faceAt(-1) }); S.roll.trail = t.slice(-60); }
  function land(d) {
    const r = S.roll, full = C.api.compose(turn(d, 1), r.R).map(v => Math.round(v) + 0);
    r.R = full; r.dx += d[0]; r.dz += d[1];
  }
  // Ağırlığıyla düşer gibi: yavaş kalkar, hızlanır, yere değince hafifçe seker
  const fall = k => k < .84 ? Math.pow(k / .84, 2.1) : 1 - .035 * Math.sin(Math.PI * (k - .84) / .16);
  function thud(home) { const a = root.MatAudio; if (!a || !a.tone || a.muted) return; try { const x = a.ensure(); if (x) { a.tone(home ? 150 : 105, x.currentTime, .13, 'sine', .16); a.tone(home ? 260 : 190, x.currentTime, .05, 'triangle', .05); } } catch (_) {} }
  function advanceRoll(now) {
    const r = S.roll;
    if (r.fx && now - r.fx.t0 > ROLL_FX) r.fx = null;
    if (r.anim) {
      const a = r.anim, k = K.clamp01((now - a.t0) / a.dur);
      a.k = fall(k);
      if (!a.hit && k >= .84) { a.hit = true; thud(a.home); }
      if (k >= 1) {
        land(a.d); r.anim = null;
        if (!a.home) {
          const last = r.path[r.path.length - 1];
          if (last && last[0] === -a.d[0] && last[1] === -a.d[1]) r.path.pop(); else r.path.push(a.d);
          stamp();
        }
        const [x, z] = cell(); r.fx = { t0: now, x, z, i: faceAt(-1) };
      }
    }
    if (!r.anim) {
      if (r.then) {
        if (r.path.length) { const d = r.path.pop(); r.anim = { d: [-d[0], -d[1]], t0: now, k: 0, dur: Math.max(90, Math.min(420, 2600 / (r.path.length + 1))), home: true }; }
        else { const then = r.then; S.roll = cleanRoll(); if (then === 'open') startPlay(0); else step(-1); }
      } else if (r.queue.length && !(S.fx && now - S.fx.t0 < 800)) {
        S.fx = null; if (!r.trail.length) stamp();
        r.anim = { d: r.queue.shift(), t0: now, k: 0, dur: { slow: 1150, mid: 700, fast: 420 }[S.speed] };
      }
    }
    return !!(S.roll.anim || S.roll.fx || S.roll.queue.length || S.roll.then);
  }
  // Ekrandaki sağ/sol/ileri/geri, kameranın baktığı yöne göre en yakın kare yönüne çevrilir.
  function screenDir(name, yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw), r = Math.abs(c) >= Math.abs(s) ? [Math.sign(c), 0] : [0, Math.sign(s)];
    const v = { right: r, left: [-r[0], -r[1]], up: [r[1], -r[0]], down: [-r[1], r[0]] }[name];
    return [v[0] + 0, v[1] + 0];
  }
  function roll(name) {
    if (S.t < .999 || S.play || S.roll.then || S.roll.queue.length > 2) return;
    S.roll.queue.push(screenDir(name, S.cam.yaw));
    if (current && current.m) current.m.request();
  }
  function step(d) {
    const n = NETS[S.net].order.length, x = S.t * n, to = d > 0 ? Math.floor(x + 1e-6) + 1 : Math.ceil(x - 1e-6) - 1;
    startPlay(K.clamp01(to / n));
  }
  // Açılmadan önce kutu geldiği yoldan yerine döner.
  function goHome(then) { if (!rolled() && !S.roll.queue.length) return false; S.roll.queue = []; S.roll.then = then; if (current && current.m) current.m.request(); return true; }

  const faceColor = (net, i) => PALETTE[S.faces[i].c][1];
  const faceText = (net, i) => S.faces[i].l;
  const nameOf = i => S.faces[i].l || PALETTE[S.faces[i].c][0];
  const touch = () => { S.color++; };       // çizim tarafına "boyalar değişti" işareti

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function applyLetters(kind) {
    S.letters = kind;
    S.faces.forEach((f, i) => { f.l = kind === 'init' ? initial(f.c) : kind === 'abc' ? 'ABCDEF'[i] : kind === 'num' ? String(i + 1) : ''; });
    touch();
  }
  function randomize() {
    const cs = shuffle(PALETTE.map((_, i) => i)).slice(0, 6);
    S.faces.forEach((f, i) => { f.c = cs[i]; });
    const kind = S.letters === 'custom' ? 'init' : S.letters;
    applyLetters(kind);
    if (kind === 'abc' || kind === 'num') { const ls = shuffle(S.faces.map(f => f.l)); S.faces.forEach((f, i) => { f.l = ls[i]; }); }
  }
  function setColor(i, c) {
    const f = S.faces[i], old = initial(f.c);
    f.c = c; if (f.l === old && S.letters !== 'abc') f.l = initial(c);
    touch();
  }
  function setLetter(i, text) { S.faces[i].l = [...String(text).trim().toLocaleUpperCase('tr-TR')].slice(0, 2).join(''); S.letters = 'custom'; touch(); }
  function pairsOf(net) { return [0,1,2].map(p => net.cells.map((c, i) => i).filter(i => net.pair[i] === p)); }

  function advance(now) {
    let more = false; const before = S.t;
    if (S.play) {
      const p = S.play, k = K.clamp01((now - p.t0) / p.dur);
      S.t = p.from + (p.to - p.from) * k; if (k >= 1) S.play = null;
      more = true;
    }
    if (before < .999 && S.t >= .999) S.fx = { t0: now, ok: true };
    if (S.fx && (now - S.fx.t0 > FX_MS || S.t < .999)) S.fx = null;
    if (advanceRoll(now)) more = true;
    return more || !!S.fx || !!S.play;
  }
  function startPlay(to) {
    const span = Math.abs(to - S.t); if (span < 1e-6) { S.play = null; return; }
    S.dir = to > S.t ? 1 : -1;
    const full = SPEEDS[S.speed][1] * (S.mode === 'steps' ? 5 : 3.2);
    S.play = { from: S.t, to, t0: performance.now(), dur: full * span };
    if (current && current.m) current.m.request();
  }

  const posed = (net, t, mode) => { const M = transforms(net, t, mode); if (!rolled()) return M; const R = rollMatrix(); return M.map(m => C.api.compose(R, m)); };
  // Çizim tarafına devirme bilgisi: izler, dönülen ayrıt, iniş efekti
  function rollView(now) {
    if (!rolled()) return S.roll.fx ? { trail: [], fx: null } : null;
    const r = S.roll, [x, z] = cell(); let edge = null;
    if (r.anim) { const h = hinge(r.anim.d); edge = { x: h.P[0] + (h.u[0] ? .5 : 0), z: h.P[2] + (h.u[2] ? .5 : 0), alongX: !!h.u[0], a: Math.sin(Math.PI * K.clamp01(r.anim.k)) }; }
    const d = r.anim ? r.anim.d.map(v => v * r.anim.k) : [0, 0];
    return { trail: r.trail, edge, center: [x + .5 + d[0], .5, z + .5 + d[1]], fx: r.fx && { x: r.fx.x + .5, z: r.fx.z + .5, i: r.fx.i, k: K.clamp01((now - r.fx.t0) / ROLL_FX) } };
  }

  // ---------- 2B yedek çizim ----------
  let polys = [];
  function draw2d(ctx, w, h, now) {
    const more = advance(now), net = NETS[S.net], M = posed(net, S.t, S.mode), rv = rollView(now), rot = K.rotator(S.cam.yaw, S.cam.pitch), ap = C.api.apply;
    const ctr = rv && rv.center ? rv.center : [net.w / 2, .4, net.h / 2], scale = Math.min(w, h - 40) / (Math.hypot(net.w, net.h) * 1.12) * S.cam.zoom;
    const P = p => { const q = rot(p[0] - ctr[0], p[1] - ctr[1], p[2] - ctr[2]); return [w / 2 + q[0] * scale, h / 2 - 14 - q[1] * scale, q[2]]; };
    ctx.clearRect(0, 0, w, h);
    if (rv) for (const s of rv.trail) { K.poly(ctx, CORNERS.map(([u, v]) => P([s.x + u, 0, s.z + v]))); ctx.fillStyle = K.shade(faceColor(net, s.i), 1, .25, .6); ctx.fill(); }
    else if (S.t > .001) { ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(31,37,71,.35)'; ctx.lineWidth = 1.2; net.cells.forEach(c => { K.poly(ctx, CORNERS.map(([u, v]) => P([c.col + u, 0, c.row + v]))); ctx.stroke(); }); ctx.setLineDash([]); }
    polys = net.cells.map((c, i) => {
      const at = (u, v) => ap(M[i], [c.col + u, 0, c.row + v]), m = M[i], n = [m[1], m[5], m[9]];
      return { i, q: CORNERS.map(([u, v]) => P(at(u, v))), cen: P(at(.5, .5)), n, front: rot(...n)[2] >= 0 };
    }).sort((a, b) => a.cen[2] - b.cen[2]);
    for (const f of polys) {
      K.poly(ctx, f.q); ctx.fillStyle = K.shade(faceColor(net, f.i), .66 + .34 * K.lum(f.front ? f.n : f.n.map(v => -v)), f.front ? .05 : .4); ctx.fill();
      ctx.strokeStyle = 'rgba(22,28,52,.9)'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
      if (!f.front) continue;
      // Harf, yüzle birlikte eğilir
      const [a, b, , d] = f.q;
      ctx.save(); ctx.transform(b[0] - a[0], b[1] - a[1], d[0] - a[0], d[1] - a[1], a[0], a[1]);
      ctx.scale(.01, .01); ctx.font = "800 58px 'Baloo 2', Nunito, system-ui, sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(28,33,66,.85)'; ctx.fillText(faceText(net, f.i), 50, 54); ctx.restore();
    }
    if (current) current.tick();
    return more;
  }
  function pick2d(x, y) {
    for (let k = polys.length - 1; k >= 0; k--) {
      const q = polys[k].q; let inside = false;
      for (let i = 0, j = 3; i < 4; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) inside = !inside;
      if (inside) return polys[k].i;
    }
    return -1;
  }

  // ---------- HTML ----------
  const seg = (name, val, label) => `<button type="button" data-cb-${name}="${val}" class="${S[name] === val ? 'on' : ''}" aria-pressed="${S[name] === val}">${label}</button>`;
  function thumb(net) {
    return `<svg viewBox="0 0 ${net.w * 10 + 2} ${net.h * 10 + 2}" width="${net.w * 10 + 2}" aria-hidden="true">${net.cells.map((c, i) => `<rect x="${1.5 + c.col * 10}" y="${1.5 + c.row * 10}" width="9" height="9" rx="1.8" fill="${faceColor(net, i)}" stroke="#1f254766" stroke-width=".7"/>`).join('')}</svg>`;
  }
  function editorHtml() {
    const net = NETS[S.net], f = S.faces[S.sel];
    return `<div class="cb-net" style="--cols:${net.w}" role="group" aria-label="Kutunun kareleri">${net.cells.map((c, i) =>
      `<button type="button" data-cb-face="${i}" class="${i === S.sel ? 'on' : ''}" aria-pressed="${i === S.sel}" aria-label="${PALETTE[S.faces[i].c][0]} kare, harf ${K.esc(S.faces[i].l || 'yok')}" style="grid-column:${c.col + 1};grid-row:${c.row + 1};background:${faceColor(net, i)}">${K.esc(S.faces[i].l)}</button>`).join('')}</div>
      <div class="cb-edit"><div class="cb-swatches" role="group" aria-label="Seçili karenin rengi">${PALETTE.map(([n, hex], c) => `<button type="button" data-cb-paint="${c}" class="${c === f.c ? 'on' : ''}" aria-pressed="${c === f.c}" title="${n}" aria-label="${n}" style="background:${hex}"></button>`).join('')}</div>
      <label class="cb-letter">Harf <input type="text" maxlength="2" value="${K.esc(f.l)}" data-cb-letter autocomplete="off" spellcheck="false"></label></div>`;
  }
  const lettersHtml = () => `<div class="cn-seg" role="group" aria-label="Harfler">${seg('letters','init','Renk harfi')}${seg('letters','abc','A–F')}${seg('letters','num','1–6')}${seg('letters','none','Boş')}</div>`;
  const shapesHtml = () => NETS.map((n, i) => `<button type="button" data-cb-net="${i}" class="${i === S.net ? 'on' : ''}" aria-pressed="${i === S.net}" aria-label="${i + 1}. açınım">${thumb(n)}</button>`).join('');
  function pairsHtml() {
    if (!S.pairs) return '<button type="button" class="cb-ask" data-cb-act="pairs">Hangi yüzler karşı karşıya? <b>Göster</b></button>';
    const net = NETS[S.net], chip = i => `<i style="background:${faceColor(net, i)}">${K.esc(S.faces[i].l)}</i>`;
    return `<button type="button" class="cb-ask open" data-cb-act="pairs" aria-label="Karşılıklı yüzleri gizle">${pairsOf(net).map(([a, b]) => `<span title="${K.esc(nameOf(a))} ile ${K.esc(nameOf(b))} karşılıklı">${chip(a)}↔${chip(b)}</span>`).join('')}<b>Gizle</b></button>`;
  }
  const svg = d => `<svg viewBox="0 0 24 24">${d}</svg>`;
  const tool = (act, title, d, on) => `<button type="button" data-cb-act="${act}" title="${title}" aria-label="${title}" class="${on ? 'on' : ''}">${svg(d)}</button>`;
  const speedHtml = cls => `<div class="cn-seg ${cls}" role="group" aria-label="Hız">${Object.keys(SPEEDS).map(k => seg('speed', k, SPEEDS[k][0])).join('')}</div>`;
  function html() {
    return `<div class="m7-lab sk cb3d${S.panel ? '' : ' cb-solo'}" data-lab="m7-colorbox"><div class="cb-grid">
      <div class="sk-stage cn-stage cb-stage">
        <canvas tabindex="0" aria-label="Renkli kutu. Sürükleyerek çevir, kareye dokunarak seç."></canvas>
        <div class="cn-top"><div class="cn-title cb-state" data-cb-state aria-live="polite"></div>
          <div class="cn-tools" role="group" aria-label="Görünüm araçları">
            ${tool('top', 'Üstten bak', '<rect x="5" y="5" width="14" height="14" rx="3"/>')}
            ${tool('iso', '3B bakış', '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z M12 12 20 7.5 M12 12v9 M12 12 4 7.5"/>')}
            ${tool('under', 'Alttan bak', '<path d="M12 20V6M6 12l6-6 6 6M5 3h14"/>')}
            ${tool('zoom-out', 'Uzaklaş', '<path d="M6 12h12"/>')}
            ${tool('zoom-in', 'Yakınlaş', '<path d="M6 12h12M12 6v12"/>')}
            ${tool('spin', 'Kendi kendine dönsün', '<path d="M19 12a7 7 0 1 1-2.05-4.95M19 4v4h-4"/>', S.cam.spin)}
            ${tool('panel', 'Boyama panelini aç / kapat', '<path d="M4 20l4-1L19 8l-3-3L5 16z"/>', S.panel)}
            ${tool('full', 'Tam ekran', '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')}
          </div></div>
        <div class="cb-pad" role="group" aria-label="Kutuyu devir" data-cb-pad hidden><small>Devir</small>
          ${[['up','İleri devir','M12 19V5M6 11l6-6 6 6'],['left','Sola devir','M19 12H5M11 6l-6 6 6 6'],['right','Sağa devir','M5 12h14M13 6l6 6-6 6'],['down','Geri devir','M12 5v14M6 13l6 6 6-6']].map(([k, t, d]) => `<button type="button" class="cb-${k}" data-cb-roll="${k}" title="${t}" aria-label="${t}">${svg(`<path d="${d}"/>`)}</button>`).join('')}
        </div>
        <div class="cn-dock cb-dock">
          <button type="button" class="cn-play" data-cb-act="play" aria-label="Kapat">${svg(PLAY)}</button>
          <div class="cn-slide"><div class="cn-slide-h"><span>Açık</span><span>Kapalı</span></div>
            <input type="range" min="0" max="1000" value="${Math.round(S.t * 1000)}" data-cb-t aria-label="Kutunun kapanma miktarı" style="--p:${S.t * 100}%"></div>
          <div class="cb-steps" data-cb-steps ${S.mode === 'steps' ? '' : 'hidden'}><button type="button" class="cn-step" data-cb-act="back" aria-label="Bir kare aç">−1</button><button type="button" class="cn-step" data-cb-act="next" aria-label="Bir kare katla">+1</button></div>
          ${speedHtml('cb-speed')}
        </div>
      </div>
      <div class="cb-side" data-tab="${S.tab}">
        <button type="button" class="cn-tour cb-random" data-cb-act="random" aria-label="Rastgele boya">🎲 <span>Rastgele boya</span></button>
        <div class="cb-tabs" role="group" aria-label="Ayar bölümleri">${seg('tab','paint','Boya')}${seg('tab','shape','Kutu')}${seg('tab','pairs','Karşılıklı')}</div>
        <div data-cb-editor>${editorHtml()}</div>
        <div data-cb-letters-box>${lettersHtml()}</div>
        ${speedHtml('cb-speed2')}
        <div class="cn-seg cb-mode" role="group" aria-label="Katlama biçimi">${seg('mode','steps','Birer birer')}${seg('mode','together','Hepsi birlikte')}</div>
        <div data-cb-pairs>${pairsHtml()}</div>
        <div class="cb-shapes" role="group" aria-label="Açınım biçimi" data-cb-shapes>${shapesHtml()}</div>
      </div>
    </div></div>`;
  }
  const PLAY = '<path d="M8 5.5v13l10.5-6.5z"/>', PAUSE = '<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/>', BACK = '<path d="M16 5.5v13L5.5 12z"/>';

  function stateText() {
    if (S.t < .001) return 'Kutu açık';
    if (S.t > .999) {
      if (S.roll.then) return 'Yerine dönüyor…';
      if (S.roll.anim) return 'Devriliyor…';
      return rolled() ? `Üstte ${nameOf(faceAt(1))}, altta ${nameOf(faceAt(-1))}` : 'Kutu kapandı';
    }
    if (S.mode !== 'steps') return S.dir > 0 ? 'Kapanıyor…' : 'Açılıyor…';
    const net = NETS[S.net], x = S.t * net.order.length, i = net.order[Math.min(net.order.length - 1, Math.floor(x + (S.dir > 0 ? 1e-6 : -1e-6)))];
    if (!S.play && Math.abs(x - Math.round(x)) < 1e-3) return `${Math.round(x)} kare katlandı`;
    return `${nameOf(i)} ${S.dir > 0 ? 'katlanıyor' : 'açılıyor'}`;
  }

  // ---------- Etkileşim ----------
  function mount(host) {
    if (!host || host.dataset.skMounted) return;
    host.dataset.skMounted = '1';
    if (current) current.dispose();
    const me = { host, alive: true, m: null, gl: null, last: '' }; current = me;
    const q = s => host.querySelector(s), req = () => me.m && me.m.request();
    const startStage = (canvas, gl) => {
      me.gl = gl;
      const opts = gl ? { gl: true, minPitch: -K.H + .02, draw: gl.draw, resize: gl.resize } : { draw: draw2d };
      opts.pinch = true;
      opts.onDispose = m => { if (gl) gl.dispose(); if (current === me && m === me.m) { current = null; S.play = null; } };
      me.m = K.stage(host, canvas, S.cam, opts);
      // Sürüklemeden dokunulan kareyi seç
      let down = null;
      canvas.addEventListener('pointerdown', ev => { down = [ev.clientX, ev.clientY]; });
      canvas.addEventListener('pointermove', ev => { if (down && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 10) down = null; });
      canvas.addEventListener('pointercancel', () => { down = null; });
      canvas.addEventListener('pointerup', ev => {
        if (!down || Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 6) return;
        const r = canvas.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
        const i = gl ? gl.pick(x / r.width, y / r.height) : pick2d(x, y);
        if (i >= 0) { S.sel = i; if (compact()) setTab('paint'); else if (!S.panel) setPanel(true); paint(); }
      });
    };
    me.dispose = () => { me.alive = false; if (ro) ro.disconnect(); if (me.m) me.m.dispose(); };
    // Telefon düzeni: dar sütunda ya da yatay tutulan telefonda panel sekmelere ayrılır, sahne ve panel tek ekrana sığar.
    const compact = () => host.classList.contains('cb-compact');
    const layout = () => {
      if (!host.isConnected) return;
      const w = host.clientWidth, low = root.innerHeight <= 520;
      host.classList.toggle('cb-compact', w <= 560 || low); host.classList.toggle('cb-wide', low && w > 560);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(layout) : null;
    layout(); if (ro) ro.observe(host);
    startStage(q('canvas'), null);
    if (root.MatCubeNetsGL) root.MatCubeNetsGL.load().then(THREE => {
      if (!THREE || !me.alive || current !== me || !host.isConnected) return;
      const old = q('canvas'), fresh = old.cloneNode(false); let gl;
      try { gl = root.MatCubeNetsGL.create(THREE, fresh, api); } catch (e) { console.warn('Renkli kutu: WebGL açılamadı', e); return; }
      const prev = me.m; me.m = null; prev.dispose(); old.replaceWith(fresh); startStage(fresh, gl);
    });
    // Boyama değişince paneli ve sahneyi tazele. keepInput: harf yazılırken kutu odağını kaybetmesin.
    const paint = keepInput => {
      if (keepInput) q(`[data-cb-face="${S.sel}"]`).textContent = S.faces[S.sel].l; else q('[data-cb-editor]').innerHTML = editorHtml();
      q('[data-cb-letters-box]').innerHTML = lettersHtml();
      q('[data-cb-pairs]').innerHTML = pairsHtml(); q('[data-cb-shapes]').innerHTML = shapesHtml();
      me.last = ''; req();
    };
    const mark = name => host.querySelectorAll(`[data-cb-${name}]`).forEach(b => { const on = b.getAttribute(`data-cb-${name}`) === S[name]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const setTab = t => { S.tab = t; q('.cb-side').dataset.tab = t; mark('tab'); };
    const setPanel = on => { S.panel = on; host.classList.toggle('cb-solo', !on); q('[data-cb-act="panel"]').classList.toggle('on', on); };
    me.tick = () => {
      const sig = [Math.round(S.t * 1000), !!S.play, S.dir, S.mode, S.color, !!S.roll.anim, S.roll.then, S.roll.R, !!me.scrub].join('|'); if (sig === me.last) return; me.last = sig;
      const range = q('[data-cb-t]'); range.value = Math.round(S.t * 1000); range.style.setProperty('--p', (S.t * 100).toFixed(1) + '%');
      const text = stateText(), box = q('[data-cb-state]'); if (box.textContent !== text) box.textContent = text;
      const play = q('[data-cb-act="play"]'), back = S.t > .999 || (S.t > .001 && S.dir < 0);
      play.querySelector('svg').innerHTML = S.play ? PAUSE : back ? BACK : PLAY;
      // Sürgü hâlâ parmağın altındayken oklar onun yerine geçmesin
      const pad = S.t > .999 && !S.play && !S.roll.then && !me.scrub;
      q('[data-cb-pad]').hidden = !pad; host.classList.toggle('cb-rolling', pad);
      play.setAttribute('aria-label', S.play ? 'Durdur' : back ? 'Aç' : 'Kapat'); play.classList.toggle('back', !S.play && back);
    };
    host.addEventListener('pointerdown', ev => { if (ev.target.matches('[data-cb-t]')) me.scrub = true; });
    for (const n of ['pointerup', 'pointercancel']) host.addEventListener(n, () => { if (me.scrub) { me.scrub = false; req(); } });
    host.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b || !host.contains(b)) return;
      ev.stopPropagation();
      const d = b.dataset;
      if (d.cbFace) { S.sel = +d.cbFace; paint(); const i = q('[data-cb-letter]'); if (matchMedia('(pointer:fine)').matches) { i.focus({ preventScroll: true }); i.select(); } return; }
      if (d.cbPaint) { setColor(S.sel, +d.cbPaint); return paint(); }
      if (d.cbRoll) return roll(d.cbRoll);
      if (d.cbNet) { S.roll = cleanRoll(); S.net = +d.cbNet; S.t = 0; S.dir = 1; S.play = null; S.fx = null; S.pairs = false; return paint(); }
      if (d.cbLetters) { applyLetters(d.cbLetters); return paint(); }
      if (d.cbTab) return setTab(d.cbTab);
      if (d.cbSpeed) { S.speed = d.cbSpeed; mark('speed'); if (S.play) startPlay(S.play.to); return; }
      if (d.cbMode) { if (d.cbMode !== S.mode && S.t > 0 && S.t < 1) { S.t = 0; S.dir = 1; } S.play = null; S.mode = d.cbMode; mark('mode'); q('[data-cb-steps]').hidden = S.mode !== 'steps'; return req(); }
      const act = d.cbAct;
      if (act === 'play') { if (S.roll.then) return; if (S.t > .999 && goHome('open')) return; if (S.play) { S.play = null; req(); } else startPlay(S.t > .999 ? 0 : S.t < .001 ? 1 : S.dir > 0 ? 1 : 0); }
      else if (act === 'next') step(1);
      else if (act === 'back') { if (!S.roll.then && !(S.t > .999 && goHome('back'))) step(-1); }
      else if (act === 'random') { randomize(); S.pairs = false; paint(); }
      else if (act === 'pairs') { S.pairs = !S.pairs; q('[data-cb-pairs]').innerHTML = pairsHtml(); }
      else if (act === 'top') me.m && me.m.turnTo(0, K.H - .02);
      else if (act === 'iso') me.m && me.m.turnTo(-0.5, 0.62);
      else if (act === 'under') me.m && me.m.turnTo(-0.5, me.gl ? -0.62 : -0.5);
      else if (act === 'zoom-in') { S.cam.zoom = Math.min(2.6, S.cam.zoom * 1.2); req(); }
      else if (act === 'zoom-out') { S.cam.zoom = Math.max(0.5, S.cam.zoom / 1.2); req(); }
      else if (act === 'spin') { S.cam.spin = !S.cam.spin; b.classList.toggle('on', S.cam.spin); req(); }
      else if (act === 'panel') setPanel(!S.panel);
      else if (act === 'full') {
        // Ders zaten tam ekrandaysa kutu onun üstünde açılır; kapatınca derse dönülür.
        if (document.fullscreenElement && document.fullscreenElement !== host && host.requestFullscreen) host.requestFullscreen().catch(() => host.classList.toggle('sk-pseudo-full'));
        else K.toggleFull(host);
      }
    });
    host.addEventListener('input', ev => {
      ev.stopPropagation();
      if (ev.target.matches('[data-cb-t]')) { const t = +ev.target.value / 1000; S.play = null; if (t < .999) S.roll = cleanRoll(); S.dir = t >= S.t ? 1 : -1; S.t = t; req(); }
      else if (ev.target.matches('[data-cb-letter]') && !ev.isComposing) { setLetter(S.sel, ev.target.value); paint(true); }
    });
    host.addEventListener('change', ev => ev.stopPropagation());
    // Kutu kapalıyken ok tuşları kutuyu devirir (kamera ve slayt oklarından önce yakalanır)
    host.addEventListener('keydown', ev => {
      const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[ev.key];
      if (!k || S.t < .999 || S.play || ev.target.matches('input')) return;
      ev.preventDefault(); ev.stopPropagation(); roll(k);
    }, true);
    host.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && host.classList.contains('sk-pseudo-full')) { host.classList.remove('sk-pseudo-full'); ev.stopPropagation(); }
      else if (ev.target.matches('input')) ev.stopPropagation();
    });
  }

  const api = { S, BUILT: NETS, transforms: posed, rollView, progress: C.progress, advance, faceColor, faceText, apply: C.api.apply, PIPS: {}, FX_MS, outward: true, inset: () => current && current.host.classList.contains('cb-compact') ? { t: 14, r: 50, b: 72 } : null, tick: () => current && current.tick() };
  root.MatColorBox = { html, mount, state: S, NETS, PALETTE, transforms, pairsOf, randomize, applyLetters, setColor, setLetter, screenDir, roll, faceAt, advance, posed, cell, goHome };
})(typeof window !== 'undefined' ? window : globalThis);
