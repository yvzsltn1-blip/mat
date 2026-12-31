// 7. sınıf · Hacim: dikdörtgenler prizmasını birim küplerle doldurma.
// Küpler sıra sıra, kat kat düşer; "bir sıra = a, bir kat = a × b, hacim = a × b × c" canlı görünür.
// İki laboratuvar aynı motoru kullanır:
//   MatBoxFill  (m7-boxfill): cam prizma, kesirle doldurma, renk/hız seçenekleri.
//   MatLayers3D (m7-layers):  "Hacmi küplerle görmek" — sıra, sıra sayısı ve kat sayısıyla katman katman yapı.
// Görüntü: three.js yüklenirse WebGL (boxfill-gl.js), yüklenemezse canvas 2B.
(function(root){
  'use strict';
  const K = root.MatSolidKit;
  const LAYERS = ['#4dabf7','#51cf66','#ffd43b','#ffa94d','#ff6b6b','#9775fa','#3bc9db','#f783ac','#20c997','#a9e34b'];
  const RAINBOW = ['#ff6b6b','#ffa94d','#ffd43b','#51cf66','#3bc9db','#4dabf7','#9775fa','#f783ac','#20c997'];
  const MONO = '#4dabf7';
  const INK = { a: '#e8590c', b: '#1c7ed6', c: '#2b8a3e' };
  const FR = [[1,4],[1,3],[1,2],[2,3],[3,4],[1,1]];
  const SPEED = { slow: 2.5, mid: 9, fast: 0 };
  const DROP_MS = 420, FX_MS = 1400;
  const gcd = (x, y) => y ? gcd(y, x % y) : x;
  const hash = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0;
  const FRAC_WORD = { '1/1':'tamamı', '1/2':'yarısı', '1/4':'çeyreği', '1/3':'üçte biri', '2/3':'üçte ikisi', '3/4':'dörtte üçü' };
  const frac = (n, d) => FRAC_WORD[n + '/' + d] || `${n}/${d}’i`;
  const PLAY_IC = '<path d="M8 5.5v13l10.5-6.5z"/>', PAUSE_IC = '<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/>', AGAIN_IC = '<path d="M5 12a7 7 0 1 0 2.05-4.95M5 4v4h4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
  const FACES = [
    { n:[ 1,0,0], v:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]] }, { n:[-1,0,0], v:[[0,0,0],[0,0,1],[0,1,1],[0,1,0]] },
    { n:[0, 1,0], v:[[0,1,0],[0,1,1],[1,1,1],[1,1,0]] }, { n:[0,-1,0], v:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]] },
    { n:[0,0, 1], v:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]] }, { n:[0,0,-1], v:[[0,0,0],[0,1,0],[1,1,0],[1,0,0]] }
  ];
  const TOOLS = `
    <button type="button" data-bf-act="front" title="Önden bak" aria-label="Önden bak"><svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" rx="2"/></svg></button>
    <button type="button" data-bf-act="top" title="Üstten bak" aria-label="Üstten bak"><svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="3"/><path d="M5 12h14M12 5v14"/></svg></button>
    <button type="button" data-bf-act="iso" title="3B bakış" aria-label="3B bakış"><svg viewBox="0 0 24 24"><path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z M12 12 20 7.5 M12 12v9 M12 12 4 7.5"/></svg></button>
    <button type="button" data-bf-act="zoom-out" title="Uzaklaş" aria-label="Uzaklaş"><svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg></button>
    <button type="button" data-bf-act="zoom-in" title="Yakınlaş" aria-label="Yakınlaş"><svg viewBox="0 0 24 24"><path d="M6 12h12M12 6v12"/></svg></button>
    <button type="button" data-bf-act="full" title="Tam ekran" aria-label="Tam ekran"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>`;

  function makeLab(cfg) {
    const S = {
      a: cfg.def[0], b: cfg.def[1], c: cfg.def[2], filled: 0, land: new Map(), run: null,
      axis: 'y', target: null, color: 'layers', speed: 'mid', explode: 0, hide: false, fx: null, intro: false,
      cam: { yaw: -0.62, pitch: 0.52, zoom: 1, spin: false }
    };
    let current = null;
    const V = () => S.a * S.b * S.c;
    const keyOf = (x, y, z) => x + ',' + y + ',' + z;

    // Doldurma sırası: y = kat kat (alttan üste), z = arkadan öne dilim, x = soldan sağa dilim
    function cellAt(k) {
      const { a, b, c } = S;
      if (S.axis === 'z') { const z = Math.floor(k / (a * c)), r = k % (a * c); return [r % a, Math.floor(r / a), z]; }
      if (S.axis === 'x') { const x = Math.floor(k / (b * c)), r = k % (b * c); return [x, Math.floor(r / b), r % b]; }
      const y = Math.floor(k / (a * b)), r = k % (a * b); return [r % a, y, Math.floor(r / a)];
    }
    function colorOf(x, y, z) {
      if (S.color === 'mono') return MONO;
      if (S.color === 'rainbow') return RAINBOW[hash(x, y, z) % RAINBOW.length];
      if (S.color === 'rows') return RAINBOW[(z + y * 2) % RAINBOW.length];
      const s = S.axis === 'z' ? z : S.axis === 'x' ? x : y;
      return LAYERS[s % LAYERS.length];
    }
    const landAt = (x, y, z) => S.land.get(keyOf(x, y, z)) || 0;
    // Bir kesir için en anlaşılır dilimleme ekseni
    function planFraction(n, d) {
      const v = V();
      if ((v * n) % d) return null;
      if ((S.c * n) % d === 0) return { axis: 'y', count: v * n / d, how: `yüksekliğin ${frac(n, d)}: ${S.c * n / d} kat`, eq: `${S.a} × ${S.b} × ${S.c * n / d}` };
      if ((S.b * n) % d === 0) return { axis: 'z', count: v * n / d, how: `genişliğin ${frac(n, d)}: ${S.b * n / d} dilim`, eq: `${S.a} × ${S.b * n / d} × ${S.c}` };
      if ((S.a * n) % d === 0) return { axis: 'x', count: v * n / d, how: `uzunluğun ${frac(n, d)}: ${S.a * n / d} dilim`, eq: `${S.a * n / d} × ${S.b} × ${S.c}` };
      return { axis: 'y', count: v * n / d, how: 'kat kat, son kat yarım kalır', eq: `${v} × ${n} ÷ ${d}` };
    }
    // Zaman: sıradaki küpleri bırak, dolunca efekt
    function advance(now) {
      let more = false;
      const v = V(), before = S.filled;
      if (S.run) {
        const r = S.run, rate = r.rate || SPEED[S.speed] || Math.max(30, v / 3.5);
        if (!r.next) r.next = now;
        while (S.filled < r.to && now >= r.next) { const [x, y, z] = cellAt(S.filled); S.land.set(keyOf(x, y, z), now); S.filled++; r.next += 1000 / rate; }
        if (S.filled >= r.to) S.run = null;
        more = true;
      }
      if (before < v && S.filled >= v && before > 0) S.fx = { t0: now + DROP_MS * .8 };
      if (S.fx && (now - S.fx.t0 > FX_MS || S.filled < v)) S.fx = null;
      if (S.fx) more = true;
      return more;
    }
    // Boyut değişince: yapı doluysa dolu kalır; yeni küpler sırayla düşerek gelir.
    function setDims(a, b, c, animate) {
      const wasFull = S.filled > 0 && S.filled >= V(), old = S.land, now = performance.now();
      S.a = a; S.b = b; S.c = c; S.run = null; S.target = null; S.axis = 'y'; S.fx = null;
      if (wasFull || cfg.layers) {
        S.filled = V(); const land = new Map(); let k2 = 0;
        for (let k = 0; k < S.filled; k++) {
          const key = keyOf(...cellAt(k));
          land.set(key, old.has(key) ? old.get(key) : animate ? now + (k2++) * 22 : 0);
        }
        S.land = land;
      } else { S.filled = 0; S.land = new Map(); }
    }

    // ---------- 2B yedek çizim ----------
    function draw2d(ctx, w, h, now) {
      let more = advance(now);
      const { a, b, c } = S, gap = S.explode * 0.7;
      const yOf = y => y * (1 + gap), top = c + (c - 1) * gap;
      const rot = K.rotator(S.cam.yaw, S.cam.pitch);
      const cx = a / 2, cy = top / 2, cz = b / 2;
      const R = Math.max(2.2, Math.hypot(a, top, b) / 2 + 0.9);
      const scale = Math.min(w, h - 90) / (2 * R) * S.cam.zoom;
      const P = (x, y, z) => { const q = rot(x - cx, y - cy, z - cz); return [w / 2 + q[0] * scale, h / 2 - 30 - q[1] * scale, q[2]]; };
      ctx.clearRect(0, 0, w, h);
      const edge = Math.max(.8, Math.min(2.2, scale * 0.045));
      const glass = cfg.box ? 1 - Math.min(1, S.explode * 2.5) : 0;
      const boxFaces = FACES.map(f => ({ f, nv: rot(...f.n), pts: f.v.map(p => P(p[0] * a, p[1] * top, p[2] * b)) }));
      for (const B of boxFaces) {
        if (B.nv[2] > 0) continue;
        const isBase = B.f.n[1] === -1;
        if (!isBase && glass < .05) continue;
        K.poly(ctx, B.pts);
        ctx.fillStyle = isBase ? 'rgba(206,222,240,.75)' : `rgba(214,228,244,${.42 * glass})`; ctx.fill();
        if (isBase) {
          ctx.strokeStyle = 'rgba(70,95,140,.45)'; ctx.lineWidth = 1; ctx.beginPath();
          for (let i = 1; i < a; i++) { const p = P(i, 0, 0), q = P(i, 0, b); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
          for (let k = 1; k < b; k++) { const p = P(0, 0, k), q = P(a, 0, k); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
          ctx.stroke();
        }
      }
      const landed = new Set(), list = [];
      for (let k = 0; k < S.filled; k++) {
        const [x, y, z] = cellAt(k), t0 = landAt(x, y, z), kk = t0 ? Math.min(1, (now - t0) / DROP_MS) : 1;
        if (kk >= 1) landed.add(keyOf(x, y, z)); else more = true;
        const fall = kk < 1 ? Math.pow(1 - kk, 3) * (2.6 + top * .35) : 0;
        list.push({ x, y, z, yy: yOf(y) + fall, k: kk, d: rot(x + .5 - cx, yOf(y) + fall + .5 - cy, z + .5 - cz)[2] });
      }
      list.sort((p, q) => p.d - q.d);
      const faceN = FACES.map(f => rot(...f.n));
      for (const u of list) {
        const base = colorOf(u.x, u.y, u.z), on = u.k >= 1;
        FACES.forEach((f, fi) => {
          const n = faceN[fi];
          if (n[2] <= 1e-4) return;
          if (on && landed.has(keyOf(u.x + f.n[0], u.y + f.n[1], u.z + f.n[2])) && !(f.n[1] && gap > .02)) return;
          const pts = f.v.map(p => P(u.x + p[0], u.yy + p[1], u.z + p[2]));
          K.poly(ctx, pts);
          ctx.fillStyle = K.shade(base, .6 + .4 * K.lum(n), .08); ctx.fill();
          ctx.strokeStyle = 'rgba(22,28,52,.8)'; ctx.lineWidth = edge; ctx.lineJoin = 'round'; ctx.stroke();
        });
      }
      if (glass > .02) {
        const E = [[0,0,0],[a,0,0],[a,0,b],[0,0,b],[0,top,0],[a,top,0],[a,top,b],[0,top,b]].map(p => P(...p));
        ctx.strokeStyle = `rgba(31,37,71,${.35 + .5 * glass})`; ctx.lineWidth = Math.max(1.6, edge * 1.25); ctx.beginPath();
        [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].forEach(([i, j]) => { ctx.moveTo(E[i][0], E[i][1]); ctx.lineTo(E[j][0], E[j][1]); });
        ctx.stroke();
      }
      const near = (p, q) => (P(...p)[2] + P(...q)[2]) / 2;
      const zA = near([0, 0, b], [a, 0, b]) >= near([0, 0, 0], [a, 0, 0]) ? b : 0;
      const xB = near([a, 0, 0], [a, 0, b]) >= near([0, 0, 0], [0, 0, b]) ? a : 0;
      const vert = [[0,0],[a,0],[a,b],[0,b]].map(([x, z]) => ({ x, z, s: P(x, 0, z)[0] })).sort((p, q) => q.s - p.s)[0];
      const mid = P(cx, cy, cz);
      const tag = (p, q, text, col) => {
        const A = P(...p), B = P(...q), m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
        let dx = m[0] - mid[0], dy = m[1] - mid[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.lineCap = 'butt';
        K.label(ctx, m[0] + dx * 24, m[1] + dy * 22, text, { color: '#fff', bg: col, size: Math.max(13, Math.min(18, scale * .3)) });
      };
      tag([0, 0, zA], [a, 0, zA], tagText('a'), INK.a);
      tag([xB, 0, 0], [xB, 0, b], tagText('b'), INK.b);
      tag([vert.x, 0, vert.z], [vert.x, top, vert.z], tagText('c'), INK.c);
      if (current) current.tick();
      return more;
    }
    function tagText(k) { return cfg.layers ? { a: `${S.a} küp`, b: `${S.b} sıra`, c: `${S.c} kat` }[k] : String(S[k]); }

    // ---------- Panel ----------
    function formulaHtml() {
      const { a, b, c, filled } = S, v = V(), base = a * b;
      const hid = x => S.hide ? '?' : x;
      let parts = '';
      if (S.axis === 'y') {
        const Lr = Math.floor(filled / base), rem = filled % base, Rw = Math.floor(rem / a), one = rem % a;
        const bits = []; if (Lr) bits.push(`<span class="bf-c">${Lr} kat</span> × ${base}`); if (Rw) bits.push(`<span class="bf-b">${Rw} sıra</span> × ${a}`); if (one) bits.push(`${one} küp`);
        parts = filled && bits.length ? `<b>${hid(filled)}</b> = ${bits.join(' + ')}` : (cfg.layers ? '“İzle” düğmesine bas: küpler sıra sıra, kat kat yerleşsin.' : 'Henüz küp yok. Oynat düğmesine bas.');
      } else {
        const slab = S.axis === 'z' ? a * c : b * c, n = Math.floor(filled / slab), rem = filled % slab;
        parts = filled ? `<b>${hid(filled)}</b> = <span class="${S.axis === 'z' ? 'bf-b' : 'bf-a'}">${n} dilim</span> × ${slab}${rem ? ' + ' + rem : ''}` : 'Henüz küp yok.';
      }
      const g = gcd(filled, v) || 1, pct = v ? filled / v * 100 : 0;
      const fr = filled === 0 ? '0' : filled === v ? 'tamamı' : `${filled / g}/${v / g}`;
      const tgt = S.target ? `<p class="bf-target">🎯 ${S.target.n}/${S.target.d} hedef: ${hid(v)} × ${S.target.n} ÷ ${S.target.d} = <b>${hid(S.target.plan.count)}</b> küp → ${S.target.plan.how} (${S.target.plan.eq})</p>` : '';
      const L1 = cfg.layers ? 'Bir sıradaki küp' : 'Bir sıra', L2 = cfg.layers ? `Bir kat (${b} sıra)` : 'Bir kat (taban alanı)';
      return `<div class="bf-eq">
          <div class="bf-row"><span class="bf-k">${L1}</span><span><b class="bf-a">${a}</b> küp</span></div>
          <div class="bf-row"><span class="bf-k">${L2}</span><span><b class="bf-a">${a}</b> × <b class="bf-b">${b}</b> = <b>${hid(base)}</b> küp</span></div>
          <div class="bf-row bf-main"><span class="bf-k">${cfg.layers ? `${c} kat` : 'Hacim'}</span><span><b class="bf-a">${a}</b> × <b class="bf-b">${b}</b> × <b class="bf-c">${c}</b> = <b class="bf-v">${hid(v)}</b> birim küp</span></div>
        </div>
        <div class="bf-meter"><div class="bf-bar"><i style="width:${pct}%"></i>${S.target ? `<u style="left:${S.target.n / S.target.d * 100}%"></u>` : ''}</div>
          <span>Dolu: <b>${hid(filled)}</b> / ${hid(v)} · <b>${S.hide ? '?' : fr}</b></span></div>
        <p class="bf-split">${parts}</p>${tgt}`;
    }
    function html(preset) {
      if (preset && cfg.layers) {
        const n = (k, d, mx) => Math.max(1, Math.min(mx, Math.round(Number(preset[k]) || d)));
        S.a = n('a', cfg.def[0], cfg.max[0]); S.b = n('b', cfg.def[1], cfg.max[1]); S.c = n('c', cfg.def[2], cfg.max[2]);
      }
      if (cfg.layers) { S.intro = true; S.axis = 'y'; S.target = null; S.explode = 0; S.hide = false; }
      const slider = (k, label, mx) => `<label class="sk-range bf-${k}-l">${label} <b data-bf-val="${k}">${S[k]}</b><input type="range" min="1" max="${mx}" value="${S[k]}" data-bf-dim="${k}" aria-label="${label}"></label>`;
      const seg = (name, val, label) => `<button type="button" data-bf-${name}="${val}" class="${S[name] === val ? 'on' : ''}" aria-pressed="${S[name] === val}">${label}</button>`;
      const [la, lb, lc] = cfg.labels;
      const tags = `<div class="bf-tag bf-tag-a" data-bf-tag="a"></div><div class="bf-tag bf-tag-b" data-bf-tag="b"></div><div class="bf-tag bf-tag-c" data-bf-tag="c"></div>`;
      const dock = cfg.layers
        ? `<button type="button" class="bf-chip" data-bf-act="row">+1 sıra</button><button type="button" class="bf-chip" data-bf-act="layer">+1 kat</button><button type="button" class="bf-chip${S.explode ? ' on' : ''}" data-bf-act="explode">Katları ayır</button>`
        : `<button type="button" class="bf-chip" data-bf-act="one">+1 küp</button><button type="button" class="bf-chip" data-bf-act="row">+1 sıra</button><button type="button" class="bf-chip" data-bf-act="layer">+1 kat</button><button type="button" class="bf-chip bf-ic" data-bf-act="empty" title="Boşalt" aria-label="Boşalt"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/></svg></button>`;
      const opts = cfg.layers ? '' : `
        <div class="cn-opts bf-fracs" role="group" aria-label="Kesir kadar doldur"><span class="bf-lab">Kesir kadar doldur</span>
          <div class="bf-chips">${FR.map(([n, d]) => `<button type="button" class="bf-frac" data-bf-frac="${n}/${d}">${d === 1 ? 'Tamamı' : `<sup>${n}</sup>⁄<sub>${d}</sub>`}</button>`).join('')}</div>
        </div>
        <div class="cn-opts">
          <div class="cn-seg" role="group" aria-label="Renk">${seg('color','layers','Katlar')}${seg('color','rows','Sıralar')}${seg('color','rainbow','Rengârenk')}${seg('color','mono','Tek renk')}</div>
          <div class="cn-seg" role="group" aria-label="Hız">${seg('speed','slow','🐢 Yavaş')}${seg('speed','mid','Orta')}${seg('speed','fast','🐇 Hızlı')}</div>
        </div>
        <div class="cn-opts">
          <label class="sk-range bf-exp">Katları ayır <input type="range" min="0" max="100" value="${Math.round(S.explode * 100)}" data-bf-explode style="--p:${S.explode * 100}%"></label>
          <button type="button" data-bf-act="hide" class="bf-hide${S.hide ? ' on' : ''}">${S.hide ? '👁 Sayıları göster' : '🙈 Sayıları gizle (tahmin)'}</button>
        </div>`;
      return `<div class="m7-lab sk bf3d${cfg.layers ? ' ly3d' : ''}" data-lab="${cfg.kind}"${cfg.layers ? ' data-imagine="im-layers"' : ''}>
        ${cfg.instruction ? `<p class="bf-instr">${cfg.instruction}</p>` : ''}
        <div class="bf-dims">${slider('a', la, cfg.max[0])}${slider('b', lb, cfg.max[1])}${slider('c', lc, cfg.max[2])}
          ${cfg.layers ? '' : '<button type="button" data-bf-act="random" class="bf-dice">🎲 Rastgele prizma</button>'}</div>
        <div class="sk-stage cn-stage bf-stage">
          <canvas tabindex="0" aria-label="Birim küplerden oluşan dikdörtgenler prizması. Sürükleyerek çevir."></canvas>
          ${tags}
          <div class="cn-top"><div class="cn-title" data-bf-badge></div><div class="cn-tools" role="group" aria-label="Görünüm araçları">${TOOLS}</div></div>
          <div class="cn-dock bf-dock">
            <button type="button" class="cn-play" data-bf-act="fill" aria-label="${cfg.layers ? 'İzle' : 'Doldur'}"><svg viewBox="0 0 24 24">${PLAY_IC}</svg></button>
            <div class="cn-slide">
              <div class="cn-slide-h"><span data-bf-state></span><b data-bf-count></b></div>
              <input type="range" min="0" max="${V()}" value="${S.filled}" data-bf-scrub aria-label="Kaç küp dolu" style="--p:0%">
            </div>
            <div class="bf-steps">${dock}</div>
          </div>
        </div>
        ${opts}
        <div class="bf-panel" data-bf-panel aria-live="polite">${formulaHtml()}</div>
      </div>`;
    }

    // ---------- Etkileşim ----------
    function mount(host) {
      if (!host || host.dataset.skMounted) return;
      host.dataset.skMounted = '1';
      if (current) current.dispose();
      const me = { host, last: '', alive: true, m: null };
      current = me;
      const q = s => host.querySelector(s);
      const tags = { a: q('[data-bf-tag="a"]'), b: q('[data-bf-tag="b"]'), c: q('[data-bf-tag="c"]') };
      const L = { S, INK, cellAt, colorOf, landAt, advance, tags, showBox: cfg.box, tick: () => me.tick() };
      const startStage = (canvas, gl) => {
        const opts = gl ? { gl: true, minPitch: 0.06, draw: gl.draw, resize: gl.resize } : { draw: draw2d };
        opts.onDispose = m => { if (gl) gl.dispose(); if (current === me && m === me.m) { current = null; S.run = null; } };
        me.m = K.stage(host, canvas, S.cam, opts);
      };
      me.dispose = () => { me.alive = false; if (me.m) me.m.dispose(); };
      const req = () => me.m && me.m.request();
      // Açılış: yapı kendini hızlıca kursun
      if (S.intro) { S.intro = false; S.filled = 0; S.land = new Map(); S.run = { to: V(), rate: Math.max(16, V() / 1.6) }; }
      startStage(q('canvas'), null);
      if (root.MatSolidGL && root.MatBoxFillGL) root.MatSolidGL.load().then(THREE => {
        if (!THREE || !me.alive || current !== me || !host.isConnected) return;
        const old = q('canvas'), fresh = old.cloneNode(false);
        let gl;
        try { gl = root.MatBoxFillGL.create(THREE, fresh, L); } catch (e) { console.warn('Hacim laboratuvarı: WebGL açılamadı', e); return; }
        const prev = me.m; me.m = null; prev.dispose();
        old.replaceWith(fresh);
        host.classList.add('gl-on');
        startStage(fresh, gl);
      });
      me.tick = () => {
        const v = V(), sig = [S.filled, S.a, S.b, S.c, S.hide, !!S.run, S.axis, S.target && S.target.d].join('|');
        if (sig === me.last) return;
        me.last = sig;
        q('[data-bf-panel]').innerHTML = formulaHtml();
        const full = S.filled >= v;
        const play = q('[data-bf-act="fill"]');
        play.querySelector('svg').innerHTML = S.run ? PAUSE_IC : full ? AGAIN_IC : PLAY_IC;
        play.classList.toggle('back', !S.run && full);
        play.setAttribute('aria-label', S.run ? 'Durdur' : full ? 'Yeniden' : cfg.layers ? 'İzle' : 'Doldur');
        const scrub = q('[data-bf-scrub]'); scrub.max = v; scrub.value = S.filled; scrub.style.setProperty('--p', (v ? S.filled / v * 100 : 0).toFixed(1) + '%');
        q('[data-bf-state]').textContent = S.run ? (cfg.layers ? 'Yapılıyor…' : 'Dolduruluyor…') : full ? (cfg.layers ? 'Yapı tamam' : 'Prizma doldu') : S.filled ? 'Durdu' : (cfg.layers ? 'İzle: kendisi oynasın' : 'Boş prizma');
        q('[data-bf-count]').textContent = S.hide ? `? / ?` : `${S.filled} / ${v}`;
        q('[data-bf-badge]').innerHTML = `<span class="cn-no">${S.hide ? '?' : v}</span><span class="cn-tt"><b>${S.a} × ${S.b} × ${S.c}</b><small>${S.hide ? 'kaç birim küp?' : 'birim küp'}</small></span>` +
          (full && !S.run ? `<span class="cn-res ok">${cfg.layers ? 'Tamam ✓' : 'Doldu ✓'}</span>` : '');
        for (const k of ['a', 'b', 'c']) if (tags[k]) tags[k].textContent = tagText(k);
      };
      const runTo = (to, rate) => {
        to = Math.max(0, Math.min(V(), to));
        if (to < S.filled) { S.filled = to; S.run = null; }
        else if (to > S.filled) S.run = { to, next: 0, rate };
        me.last = ''; req();
      };
      const reset = () => { S.filled = 0; S.land = new Map(); S.run = null; S.target = null; S.axis = 'y'; me.last = ''; req(); };
      const watchRate = () => cfg.layers ? Math.max(4, V() / 7) : 0;
      host.addEventListener('click', ev => {
        const b = ev.target.closest('button'); if (!b || !host.contains(b)) return;
        ev.stopPropagation();
        if (b.dataset.bfSpeed || b.dataset.bfColor) {
          if (b.dataset.bfSpeed) S.speed = b.dataset.bfSpeed; else S.color = b.dataset.bfColor;
          const grp = b.dataset.bfSpeed ? '[data-bf-speed]' : '[data-bf-color]';
          host.querySelectorAll(grp).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
          return req();
        }
        if (b.dataset.bfFrac) {
          const [n, d] = b.dataset.bfFrac.split('/').map(Number), plan = planFraction(n, d);
          host.querySelectorAll('.bf-frac').forEach(x => x.classList.toggle('on', x === b && !!plan));
          host.querySelectorAll('.bf-warn').forEach(x => x.remove());
          if (!plan) {
            S.target = null; me.last = '';
            q('[data-bf-panel]').insertAdjacentHTML('beforeend', `<p class="bf-warn">${V()} küpün ${n}/${d}’i tam sayı değil (${V()} × ${n} ÷ ${d} = ${(V() * n / d).toLocaleString('tr-TR', { maximumFractionDigits: 2 })}). Küpler bölünemez; ayrıtları değiştir.</p>`);
            return;
          }
          S.filled = 0; S.land = new Map(); S.axis = plan.axis; S.target = d === 1 ? null : { n, d, plan };
          return runTo(plan.count);
        }
        const act = b.dataset.bfAct, v = V(), base = S.a * S.b;
        const slab = S.axis === 'y' ? base : S.axis === 'z' ? S.a * S.c : S.b * S.c;
        const rowLen = S.axis === 'x' ? S.b : S.a, f = S.run ? S.run.to : S.filled;
        if (act === 'fill') {
          if (S.run) { S.run = null; me.last = ''; req(); }
          else if (S.filled >= v || cfg.layers && S.filled === 0) { S.filled = 0; S.land = new Map(); S.target = null; S.axis = 'y'; runTo(v, watchRate()); }
          else { S.target = null; runTo(v, watchRate()); }
          host.querySelectorAll('.bf-frac').forEach(x => x.classList.remove('on'));
        }
        else if (act === 'one') runTo(f + 1);
        else if (act === 'row') { if (f >= v) { reset(); runTo(rowLen); } else runTo((Math.floor(f / rowLen) + 1) * rowLen); }
        else if (act === 'layer') { if (f >= v) { reset(); runTo(slab); } else runTo((Math.floor(f / slab) + 1) * slab); }
        else if (act === 'empty') reset();
        else if (act === 'explode') { S.explode = S.explode ? 0 : 0.7; b.classList.toggle('on', !!S.explode); req(); }
        else if (act === 'random') {
          const r = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
          S.a = r(2, 7); S.b = r(2, 6); S.c = r(2, 6);
          ['a','b','c'].forEach(k => { q(`[data-bf-dim="${k}"]`).value = S[k]; q(`[data-bf-val="${k}"]`).textContent = S[k]; });
          reset();
        }
        else if (act === 'hide') { S.hide = !S.hide; b.classList.toggle('on', S.hide); b.textContent = S.hide ? '👁 Sayıları göster' : '🙈 Sayıları gizle (tahmin)'; me.last = ''; req(); }
        else if (act === 'front') me.m && me.m.turnTo(0, 0.06);
        else if (act === 'top') me.m && me.m.turnTo(0, K.H - .02);
        else if (act === 'iso') me.m && me.m.turnTo(-0.62, 0.52);
        else if (act === 'zoom-in') { S.cam.zoom = Math.min(2.6, S.cam.zoom * 1.2); req(); }
        else if (act === 'zoom-out') { S.cam.zoom = Math.max(0.5, S.cam.zoom / 1.2); req(); }
        else if (act === 'full') K.toggleFull(host);
      });
      host.addEventListener('input', ev => {
        ev.stopPropagation();
        const t = ev.target;
        if (t.dataset.bfDim) {
          const k = t.dataset.bfDim, d = { a: S.a, b: S.b, c: S.c }; d[k] = +t.value;
          q(`[data-bf-val="${k}"]`).textContent = d[k];
          setDims(d.a, d.b, d.c, true);
          host.querySelectorAll('.bf-frac').forEach(x => x.classList.remove('on'));
          me.last = ''; req();
        }
        if (t.matches('[data-bf-scrub]')) {
          const to = Math.min(V(), +t.value); S.run = null;
          for (let k = S.filled; k < to; k++) S.land.set(keyOf(...cellAt(k)), 0);
          S.filled = to; me.last = ''; req();
        }
        if (t.matches('[data-bf-explode]')) { S.explode = +t.value / 100; t.style.setProperty('--p', t.value + '%'); req(); }
      });
      host.addEventListener('change', ev => ev.stopPropagation());
    }
    return { html, mount, state: S, planFraction, cellAt, setDims };
  }

  root.MatBoxFill = makeLab({ kind: 'm7-boxfill', box: true, def: [4, 3, 5], max: [10, 10, 10], labels: ['Uzunluk', 'Genişlik', 'Yükseklik'] });
  root.MatLayers3D = makeLab({ kind: 'm7-layers', layers: true, box: false, def: [6, 3, 4], max: [8, 6, 6],
    labels: ['Bir sıradaki küp', 'Sıra sayısı', 'Kat sayısı'], instruction: 'Sırayı, sıra sayısını ve katı değiştir. Hacim üçünün çarpımıdır.' });
})(typeof window !== 'undefined' ? window : globalThis);
