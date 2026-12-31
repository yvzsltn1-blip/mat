// 7. sınıf · Cisimlerin farklı yönlerden görünümleri
// Öğretmenin sınıfta fareyle çevirebildiği küp yapıları laboratuvarı.
// Bağımlılık yok: küpler 2B canvas üzerinde dik izdüşümle (orthographic) çizilir.
(function(root){
  'use strict';

  const G = 6;            // zemin ızgarası G × G
  const MAX_Y = 8;        // en fazla kat
  const PALETTE = ['#ef5b5b','#f7a440','#f6d743','#5cc46b','#3fb6d9','#4f7cf7','#9b6cf0','#ec6fb5','#2fbf9f'];
  const LAYERS = ['#4f7cf7','#5cc46b','#f6d743','#f7a440','#ef5b5b','#9b6cf0','#3fb6d9','#ec6fb5'];
  const MONO = ['#4f8ef7','#f2a93b','#5cc46b','#e85d75','#8b6cf0','#eef0f4'];
  const H = Math.PI / 2;
  const VIEWS = {
    front:  { name:'Önden',   yaw:0,       pitch:0 },
    back:   { name:'Arkadan', yaw:Math.PI, pitch:0 },
    right:  { name:'Sağdan',  yaw:-H,      pitch:0 },
    left:   { name:'Soldan',  yaw:H,       pitch:0 },
    top:    { name:'Üstten',  yaw:0,       pitch:H },
    bottom: { name:'Alttan',  yaw:0,       pitch:-H },
    iso:    { name:'3B bakış',yaw:-0.62,   pitch:0.52 }
  };
  // 2B görünüm eşlemesi: u sağa, v yukarı, d bakana yakınlık
  const MAPS = {
    front:  c => [ c.x,  c.y,  c.z],
    back:   c => [-c.x,  c.y, -c.z],
    right:  c => [-c.z,  c.y,  c.x],
    left:   c => [ c.z,  c.y, -c.x],
    top:    c => [ c.x, -c.z,  c.y],
    bottom: c => [ c.x,  c.z, -c.y]
  };
  const FACES = [
    { n:[ 1,0,0], v:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]] },
    { n:[-1,0,0], v:[[0,0,0],[0,0,1],[0,1,1],[0,1,0]] },
    { n:[0, 1,0], v:[[0,1,0],[0,1,1],[1,1,1],[1,1,0]] },
    { n:[0,-1,0], v:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]] },
    { n:[0,0, 1], v:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]] },
    { n:[0,0,-1], v:[[0,0,0],[0,1,0],[1,1,0],[1,0,0]] }
  ];
  const LIGHT = (() => { const v = [-0.35, 0.55, 0.76], l = Math.hypot(...v); return v.map(a => a / l); })();

  // Modül düzeyinde durum: uygulama sayfayı yeniden çizse de şekil korunur.
  const S = {
    cubes: new Map(),
    yaw: VIEWS.iso.yaw, pitch: VIEWS.iso.pitch, zoom: 1, cy: 1,
    colorMode: 'rainbow', mono: MONO[0],
    tool: 'rotate', count: 9, spin: false,
    revealed: new Set(['front','right','top']), showCount: true,
    undo: []
  };
  let current = null;

  const key = (x, y, z) => x + ',' + y + ',' + z;
  const rnd = n => Math.floor(Math.random() * n);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));

  function snapshot() {
    S.undo.push([...S.cubes.values()].map(c => ({ ...c })));
    if (S.undo.length > 40) S.undo.shift();
  }
  function restore(list) {
    S.cubes = new Map(list.map(c => [key(c.x, c.y, c.z), c]));
  }

  // Yere oturan, bağlantılı rastgele küp yığını üretir.
  function generate(n) {
    n = Math.max(1, Math.min(24, n | 0));
    const size = n <= 5 ? 3 : n <= 12 ? 4 : 5;
    const maxH = n <= 5 ? 3 : n <= 12 ? 4 : 5;
    const off = Math.floor((G - size) / 2);
    const h = Array.from({ length: size }, () => Array(size).fill(0));
    h[rnd(size)][rnd(size)] = 1;
    let total = 1, guard = 0;
    while (total < n && guard++ < 2000) {
      const filled = [], fresh = [];
      for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) {
        if (h[i][j] > 0) { if (h[i][j] < maxH) filled.push([i, j]); }
        else if ([[1,0],[-1,0],[0,1],[0,-1]].some(([a, b]) => h[i + a] && h[i + a][j + b] > 0)) fresh.push([i, j]);
      }
      const pool = fresh.length && (Math.random() < 0.55 || !filled.length) ? fresh : filled;
      if (!pool.length) break;
      const [i, j] = pool[rnd(pool.length)];
      h[i][j]++; total++;
    }
    const cubes = new Map();
    for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) for (let y = 0; y < h[i][j]; y++) {
      const below = cubes.get(key(off + i, y - 1, off + j));
      let c = rnd(PALETTE.length);
      if (below && below.c === c) c = (c + 1 + rnd(PALETTE.length - 1)) % PALETTE.length;
      cubes.set(key(off + i, y, off + j), { x: off + i, y, z: off + j, c });
    }
    S.cubes = cubes;
    fitHeight();
  }
  function fitHeight() {
    let top = 0;
    for (const c of S.cubes.values()) top = Math.max(top, c.y + 1);
    S.cy = Math.max(1, top / 2);
  }

  function colorOf(c) {
    if (S.colorMode === 'mono') return S.mono;
    if (S.colorMode === 'layer') return LAYERS[c.y % LAYERS.length];
    return PALETTE[c.c % PALETTE.length];
  }
  function shade(hex, f, mixWhite = 0) {
    const n = parseInt(hex.slice(1), 16);
    const ch = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(Math.min(255, v * f + (255 - v) * mixWhite)));
    return `rgb(${ch[0]},${ch[1]},${ch[2]})`;
  }

  // ---------- 3B çizim ----------
  function rotator() {
    const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch);
    return (x, y, z) => {
      const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
      return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
    };
  }

  function draw(m) {
    const { ctx, w, h } = m;
    const rot = rotator();
    const cx = G / 2, cz = G / 2, cyy = S.cy;
    // Dönüşten bağımsız sığdırma: merkezden zemin köşelerine, küplere ve ÖN yazısına en uzak mesafe.
    let r2 = 3 * 3 + (G / 2 + 1.6) ** 2 + cyy * cyy;
    for (const c of S.cubes.values()) for (const dx of [c.x, c.x + 1]) for (const dz of [c.z, c.z + 1]) {
      r2 = Math.max(r2, (dx - cx) ** 2 + (dz - cz) ** 2 + Math.max((c.y + 1 - cyy) ** 2, (c.y - cyy) ** 2));
    }
    const scale = Math.min(w, h - 34) / (2 * Math.sqrt(r2) * 0.84) * S.zoom;
    const P = (x, y, z) => { const r = rot(x - cx, y - cyy, z - cz); return [w / 2 + r[0] * scale, h / 2 - r[1] * scale, r[2]]; };
    ctx.clearRect(0, 0, w, h);
    m.hitList = [];

    // Zemin
    const floorUp = rot(0, 1, 0)[2];
    const floorPoly = [P(0,0,0), P(G,0,0), P(G,0,G), P(0,0,G)];
    if (floorUp > 0.002) {
      ctx.beginPath(); floorPoly.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
      ctx.fillStyle = 'rgba(214,226,240,.55)'; ctx.fill();
      for (let x = 0; x < G; x++) for (let z = 0; z < G; z++) m.hitList.push({ floor: true, x, z, pts: [P(x,0,z), P(x+1,0,z), P(x+1,0,z+1), P(x,0,z+1)] });
    }
    if (Math.abs(floorUp) > 0.06) {
      ctx.strokeStyle = floorUp > 0 ? 'rgba(90,110,140,.45)' : 'rgba(90,110,140,.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= G; i++) {
        let a = P(i,0,0), b = P(i,0,G); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        a = P(0,0,i); b = P(G,0,i); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      }
      ctx.stroke();
    }
    // "ÖN" işareti
    const f1 = P(G / 2, 0, G + 0.15), f2 = P(G / 2, 0, G + 0.95), lab = P(G / 2, -0.75 * (1 - Math.abs(floorUp)), G + 1.45);
    ctx.strokeStyle = '#e0533d'; ctx.fillStyle = '#e0533d'; ctx.lineWidth = Math.max(2, scale * 0.06);
    ctx.beginPath(); ctx.moveTo(f2[0], f2[1]); ctx.lineTo(f1[0], f1[1]); ctx.stroke();
    const ang = Math.atan2(f1[1] - f2[1], f1[0] - f2[0]), ah = Math.max(7, scale * 0.22);
    if (Math.hypot(f1[0] - f2[0], f1[1] - f2[1]) > 4) {
      ctx.beginPath(); ctx.moveTo(f1[0], f1[1]);
      ctx.lineTo(f1[0] - ah * Math.cos(ang - 0.5), f1[1] - ah * Math.sin(ang - 0.5));
      ctx.lineTo(f1[0] - ah * Math.cos(ang + 0.5), f1[1] - ah * Math.sin(ang + 0.5)); ctx.closePath(); ctx.fill();
    }
    ctx.font = `800 ${Math.max(13, Math.round(scale * 0.42))}px Nunito, system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // Ön taraf bakana göre arkada kalıyorsa (arkadan bakış) bunu açıkça yaz.
    ctx.fillText(rot(0, 0, 1)[2] < -0.5 ? 'ÖN (arkada)' : 'ÖN', lab[0], lab[1]);

    // Küpler: arkadan öne
    const hover = m.hover;
    const list = [...S.cubes.values()].map(c => ({ c, d: rot(c.x + .5 - cx, c.y + .5 - cyy, c.z + .5 - cz)[2] })).sort((a, b) => a.d - b.d);
    const edge = Math.max(1.1, Math.min(2.6, scale * 0.04));
    const faceN = FACES.map(f => rot(...f.n));
    for (const { c } of list) {
      const base = colorOf(c);
      const hot = hover && hover.cube === c && S.tool === 'remove';
      FACES.forEach((f, fi) => {
        const n = faceN[fi];
        if (n[2] <= 1e-4) return;
        if (S.cubes.has(key(c.x + f.n[0], c.y + f.n[1], c.z + f.n[2]))) return;
        const pts = f.v.map(v => P(c.x + v[0], c.y + v[1], c.z + v[2]));
        const lum = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
        ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
        ctx.fillStyle = hot ? shade('#ff3b30', 0.55 + 0.45 * lum, 0.25) : shade(base, 0.58 + 0.42 * lum, S.colorMode === 'mono' && base === '#eef0f4' ? 0 : 0.06);
        ctx.fill();
        ctx.strokeStyle = 'rgba(22,28,52,.88)'; ctx.lineWidth = edge; ctx.lineJoin = 'round'; ctx.stroke();
        m.hitList.push({ cube: c, n: f.n, pts });
      });
    }

    // Eklenecek küp önizlemesi
    if (hover && S.tool === 'add' && hover.target) {
      const t = hover.target, E = [[0,0,0],[1,0,0],[1,0,1],[0,0,1],[0,1,0],[1,1,0],[1,1,1],[0,1,1]];
      const p = E.map(v => P(t[0] + v[0], t[1] + v[1], t[2] + v[2]));
      const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
      ctx.save(); ctx.setLineDash([6, 4]); ctx.strokeStyle = '#1c8c74'; ctx.lineWidth = 2.4;
      ctx.beginPath(); edges.forEach(([a, b]) => { ctx.moveTo(p[a][0], p[a][1]); ctx.lineTo(p[b][0], p[b][1]); }); ctx.stroke(); ctx.restore();
    }
    if (!S.cubes.size) {
      ctx.fillStyle = '#5b6787'; ctx.font = '700 16px Nunito, system-ui, sans-serif';
      ctx.fillText('Boş zemin · "Küp ekle" seçip zemine tıkla', w / 2, 26);
    }
  }

  function inPoly(x, y, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function pick(m, x, y) {
    for (let i = m.hitList.length - 1; i >= 0; i--) {
      const h = m.hitList[i];
      if (!inPoly(x, y, h.pts)) continue;
      if (h.floor) return S.cubes.has(key(h.x, 0, h.z)) ? null : { target: [h.x, 0, h.z] };
      const t = [h.cube.x + h.n[0], h.cube.y + h.n[1], h.cube.z + h.n[2]];
      const ok = t[1] >= 0 && t[1] < MAX_Y && t[0] >= 0 && t[0] < G && t[2] >= 0 && t[2] < G;
      return { cube: h.cube, target: ok ? t : null };
    }
    return null;
  }

  // ---------- 2B görünümler ----------
  function viewSvg(id) {
    const map = MAPS[id], cells = new Map();
    for (const c of S.cubes.values()) {
      const [u, v, d] = map(c), k = u + ',' + v, prev = cells.get(k);
      if (!prev || d > prev.d) cells.set(k, { u, v, d, c });
    }
    if (!cells.size) return '<p class="v3d-empty">Küp yok</p>';
    const all = [...cells.values()];
    const u0 = Math.min(...all.map(a => a.u)), u1 = Math.max(...all.map(a => a.u));
    const v0 = Math.min(...all.map(a => a.v)), v1 = Math.max(...all.map(a => a.v));
    const cw = u1 - u0 + 1, ch = v1 - v0 + 1, s = 20, pad = 3;
    let grid = '';
    for (let i = 0; i <= cw; i++) grid += `<line x1="${pad + i * s}" y1="${pad}" x2="${pad + i * s}" y2="${pad + ch * s}"/>`;
    for (let j = 0; j <= ch; j++) grid += `<line x1="${pad}" y1="${pad + j * s}" x2="${pad + cw * s}" y2="${pad + j * s}"/>`;
    const rects = all.map(a => `<rect x="${pad + (a.u - u0) * s}" y="${pad + (v1 - a.v) * s}" width="${s}" height="${s}" fill="${shade(colorOf(a.c), 0.92, 0.05)}"/>`).join('');
    return `<svg viewBox="0 0 ${cw * s + pad * 2} ${ch * s + pad * 2}" style="width:${Math.min(100, (cw * s + pad * 2) * 1.35)}%;max-width:${(cw * s + pad * 2) * 2.2}px" role="img" aria-label="${VIEWS[id].name} görünüm: ${cells.size} kare"><g class="v3d-grid">${grid}</g><g class="v3d-cells">${rects}</g></svg>`;
  }
  function viewsHtml() {
    return ['front','back','right','left','top','bottom'].map(id => {
      const open = S.revealed.has(id);
      return `<button type="button" class="v3d-card${open ? ' open' : ''}" data-v3-reveal="${id}" aria-pressed="${open}" title="${open ? 'Gizlemek' : 'Göstermek'} için tıkla">
        <span class="v3d-card-h">${VIEWS[id].name}</span>
        <span class="v3d-card-b">${open ? viewSvg(id) : '<span class="v3d-q">?</span><small>Göstermek için tıkla</small>'}</span></button>`;
    }).join('');
  }

  // ---------- HTML ----------
  function html() {
    if (!S.cubes.size && !S.undo.length) generate(S.count);
    const dir = id => `<button type="button" data-v3-view="${id}" class="v3d-dir">${VIEWS[id].name}</button>`;
    const seg = (name, val, label) => `<button type="button" data-v3-${name}="${val}" class="${(name === 'tool' ? S.tool : S.colorMode) === val ? 'on' : ''}">${label}</button>`;
    return `<div class="m7-lab v3d" data-lab="m7-views">
      <div class="v3d-dirs" role="group" aria-label="Bakış yönü">${['front','back','right','left','top','bottom','iso'].map(dir).join('')}</div>
      <div class="v3d-main">
        <div class="v3d-stage">
          <canvas tabindex="0" aria-label="Küplerden oluşan yapı. Fareyle sürükleyerek çevir, tekerlekle yakınlaştır. Ok tuşlarıyla da çevrilebilir."></canvas>
          <div class="v3d-badge" data-v3-badge>3B bakış</div>
          <div class="v3d-float" role="group" aria-label="Görünüm araçları">
            <button type="button" data-v3-act="zoom-out" title="Uzaklaş" aria-label="Uzaklaş">−</button>
            <button type="button" data-v3-act="zoom-in" title="Yakınlaş" aria-label="Yakınlaş">+</button>
            <button type="button" data-v3-act="spin" title="Kendi kendine dönsün" aria-label="Kendi kendine dönsün" class="${S.spin ? 'on' : ''}">⟳</button>
            <button type="button" data-v3-act="full" title="Tam ekran" aria-label="Tam ekran">⛶</button>
          </div>
          <p class="v3d-hint">Sürükle: çevir · Tıkladıktan sonra tekerlek: yakınlaş${S.tool === 'add' ? ' · Tıkla: küp ekle' : S.tool === 'remove' ? ' · Tıkla: küp sil' : ''}</p>
        </div>
        <aside class="v3d-side">
          <section><h4>Şekil</h4>
            <label class="v3d-range">Küp sayısı <b data-v3-countval>${S.count}</b><input type="range" min="3" max="20" value="${S.count}" data-v3-count></label>
            <div class="v3d-row"><button type="button" class="v3d-big" data-v3-act="new">🎲 Yeni şekil</button></div>
            <div class="v3d-row"><button type="button" data-v3-act="undo" ${S.undo.length ? '' : 'disabled'}>↶ Geri al</button><button type="button" data-v3-act="clear">Temizle</button></div>
          </section>
          <section><h4>Fare ile</h4>
            <div class="v3d-seg">${seg('tool','rotate','✋ Çevir')}${seg('tool','add','＋ Ekle')}${seg('tool','remove','－ Sil')}</div>
          </section>
          <section><h4>Renk</h4>
            <div class="v3d-seg">${seg('color','rainbow','Renkli')}${seg('color','layer','Katlar')}${seg('color','mono','Tek renk')}</div>
            <div class="v3d-swatches" ${S.colorMode === 'mono' ? '' : 'hidden'}>${MONO.map(c => `<button type="button" data-v3-mono="${c}" style="--sw:${c}" class="${S.mono === c ? 'on' : ''}" aria-label="Renk ${c}"></button>`).join('')}<label class="v3d-picker" title="Başka renk"><input type="color" value="${S.mono}" data-v3-pick></label></div>
            ${S.colorMode === 'rainbow' ? '<div class="v3d-row"><button type="button" data-v3-act="recolor">🎨 Renkleri karıştır</button></div>' : ''}
          </section>
          <button type="button" class="v3d-total" data-v3-act="count">${S.showCount ? `Toplam küp: <b>${S.cubes.size}</b>` : 'Toplam küp: <b>?</b>'}<small>${S.showCount ? 'gizle' : 'göster'}</small></button>
        </aside>
      </div>
      <div class="v3d-views">
        <div class="v3d-views-head"><h4>Görünümler <small>Öğrenciler çizsin, sonra karta tıklayıp göster.</small></h4>
          <div class="v3d-row"><button type="button" data-v3-act="show-all">Hepsini göster</button><button type="button" data-v3-act="hide-all">Hepsini gizle</button></div></div>
        <div class="v3d-cards">${viewsHtml()}</div>
      </div>
    </div>`;
  }

  // ---------- Etkileşim ----------
  function mount(host) {
    if (!host || host.dataset.v3Mounted) return;
    host.dataset.v3Mounted = '1';
    if (current) current.dispose();
    const canvas = host.querySelector('canvas'), stage = host.querySelector('.v3d-stage');
    const m = { host, canvas, ctx: canvas.getContext('2d'), w: 1, h: 1, hitList: [], hover: null, raf: 0, anim: null, alive: true };
    current = m;

    const refreshPanels = () => {
      host.querySelector('.v3d-cards').innerHTML = viewsHtml();
      const total = host.querySelector('[data-v3-act="count"]');
      total.innerHTML = S.showCount ? `Toplam küp: <b>${S.cubes.size}</b><small>gizle</small>` : 'Toplam küp: <b>?</b><small>göster</small>';
      host.querySelector('[data-v3-act="undo"]').disabled = !S.undo.length;
    };
    const rebuildSide = () => {
      const fresh = document.createElement('div'); fresh.innerHTML = html();
      host.querySelector('.v3d-side').replaceWith(fresh.querySelector('.v3d-side'));
      host.querySelector('.v3d-hint').replaceWith(fresh.querySelector('.v3d-hint'));
      host.querySelector('.v3d-float').replaceWith(fresh.querySelector('.v3d-float'));
    };
    const badge = () => {
      const el = host.querySelector('[data-v3-badge]');
      const norm = a => Math.atan2(Math.sin(a), Math.cos(a));
      let name = 'Serbest bakış';
      for (const id of Object.keys(VIEWS)) {
        const v = VIEWS[id], vertical = Math.abs(Math.abs(v.pitch) - H) < 1e-6;
        if (Math.abs(S.pitch - v.pitch) < 0.03 && (vertical || Math.abs(norm(S.yaw - v.yaw)) < 0.03)) { name = id === 'iso' ? v.name : v.name + ' görünüm'; break; }
      }
      el.textContent = name;
      host.querySelectorAll('[data-v3-view]').forEach(b => b.classList.toggle('on', b.textContent === name.replace(' görünüm', '')));
    };
    const frame = t => {
      m.raf = 0;
      if (!m.alive || !host.isConnected) return dispose();
      let more = false;
      if (m.anim) {
        const a = m.anim, k = Math.min(1, (t - a.t0) / a.dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        S.yaw = a.y0 + (a.y1 - a.y0) * e; S.pitch = a.p0 + (a.p1 - a.p0) * e;
        if (k >= 1) m.anim = null; else more = true;
      } else if (S.spin && !m.drag) {
        S.yaw += 0.008; more = true;
      }
      draw(m); badge();
      if (more) request();
    };
    const request = () => { if (!m.raf) m.raf = requestAnimationFrame(frame); };
    const resize = () => {
      const r = stage.getBoundingClientRect(), dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const w = Math.max(200, Math.round(canvas.clientWidth || r.width)), h = Math.max(200, Math.round(canvas.clientHeight || r.height));
      if (w === m.w && h === m.h) return;
      m.w = w; m.h = h; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      m.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      request();
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(stage); else window.addEventListener('resize', resize);
    function dispose() {
      m.alive = false; if (m.raf) cancelAnimationFrame(m.raf);
      if (ro) ro.disconnect(); else window.removeEventListener('resize', resize);
      if (current === m) current = null;
    }
    m.dispose = dispose;

    const goView = id => {
      const v = VIEWS[id]; S.spin = false;
      host.querySelector('[data-v3-act="spin"]').classList.remove('on');
      let dy = Math.atan2(Math.sin(v.yaw - S.yaw), Math.cos(v.yaw - S.yaw));
      if (Math.abs(Math.abs(v.pitch) - H) < 1e-6) dy = Math.atan2(Math.sin(-S.yaw), Math.cos(-S.yaw)); // üst/alt: önü aşağı/yukarı hizala
      m.anim = { t0: performance.now(), dur: 650, y0: S.yaw, y1: S.yaw + dy, p0: S.pitch, p1: v.pitch };
      request();
    };
    const edited = () => { fitHeight(); refreshPanels(); request(); };
    const local = ev => { const r = canvas.getBoundingClientRect(); return [(ev.clientX - r.left) * m.w / r.width, (ev.clientY - r.top) * m.h / r.height]; };

    // Sürükleme / tıklama
    canvas.addEventListener('pointerdown', ev => {
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      canvas.focus({ preventScroll: true });
      m.drag = { x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, moved: false, id: ev.pointerId };
      m.anim = null;
      try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
    });
    canvas.addEventListener('pointermove', ev => {
      const d = m.drag;
      if (d && d.id === ev.pointerId) {
        if (!d.moved && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) > 5) d.moved = true;
        if (d.moved) {
          S.yaw += (ev.clientX - d.x) * 0.0105;
          S.pitch = Math.max(-H, Math.min(H, S.pitch + (ev.clientY - d.y) * 0.0105));
          m.hover = null; request();
        }
        d.x = ev.clientX; d.y = ev.clientY;
        return;
      }
      if (S.tool !== 'rotate' && ev.pointerType === 'mouse') {
        const [x, y] = local(ev), h = pick(m, x, y);
        const same = (h && m.hover && h.cube === m.hover.cube && String(h.target) === String(m.hover.target)) || (!h && !m.hover);
        if (!same) { m.hover = h; request(); }
      }
    });
    const end = ev => {
      const d = m.drag; if (!d || d.id !== ev.pointerId) return;
      m.drag = null;
      if (!d.moved && S.tool !== 'rotate' && ev.type === 'pointerup') {
        const [x, y] = local(ev), h = pick(m, x, y);
        if (S.tool === 'add' && h && h.target) {
          snapshot(); S.cubes.set(key(...h.target), { x: h.target[0], y: h.target[1], z: h.target[2], c: rnd(PALETTE.length) });
          m.hover = null; edited();
        } else if (S.tool === 'remove' && h && h.cube) {
          snapshot(); S.cubes.delete(key(h.cube.x, h.cube.y, h.cube.z)); m.hover = null; edited();
        }
      }
      request();
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', () => { if (m.hover && !m.drag) { m.hover = null; request(); } });
    canvas.addEventListener('wheel', ev => {
      // Sayfa kaydırmasını hapsetmemek için: yalnızca küp alanı seçiliyken ya da tam ekranda yakınlaştır.
      if (document.activeElement !== canvas && !document.fullscreenElement && !host.classList.contains('v3d-pseudo-full')) return;
      ev.preventDefault();
      S.zoom = Math.max(0.45, Math.min(2.8, S.zoom * Math.exp(-ev.deltaY * 0.0012)));
      request();
    }, { passive: false });
    canvas.addEventListener('keydown', ev => {
      const step = 0.2618; let used = true;
      if (ev.key === 'ArrowLeft') S.yaw -= step;
      else if (ev.key === 'ArrowRight') S.yaw += step;
      else if (ev.key === 'ArrowUp') S.pitch = Math.max(-H, S.pitch - step);
      else if (ev.key === 'ArrowDown') S.pitch = Math.min(H, S.pitch + step);
      else if (ev.key === '+' || ev.key === '=') S.zoom = Math.min(2.8, S.zoom * 1.15);
      else if (ev.key === '-') S.zoom = Math.max(0.45, S.zoom / 1.15);
      else used = false;
      if (used) { ev.preventDefault(); ev.stopPropagation(); m.anim = null; request(); }
    });

    host.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b || !host.contains(b)) return;
      if (b.dataset.v3View) return goView(b.dataset.v3View);
      if (b.dataset.v3Reveal) {
        const id = b.dataset.v3Reveal;
        S.revealed.has(id) ? S.revealed.delete(id) : S.revealed.add(id);
        return refreshPanels();
      }
      if (b.dataset.v3Tool) { S.tool = b.dataset.v3Tool; m.hover = null; rebuildSide(); return request(); }
      if (b.dataset.v3Color) { S.colorMode = b.dataset.v3Color; rebuildSide(); refreshPanels(); return request(); }
      if (b.dataset.v3Mono) { S.mono = b.dataset.v3Mono; rebuildSide(); refreshPanels(); return request(); }
      const act = b.dataset.v3Act;
      if (act === 'new') { snapshot(); generate(S.count); m.hover = null; refreshPanels(); request(); }
      else if (act === 'undo') { const prev = S.undo.pop(); if (prev) { restore(prev); edited(); } }
      else if (act === 'clear') { if (S.cubes.size) { snapshot(); S.cubes.clear(); S.tool = 'add'; rebuildSide(); edited(); } }
      else if (act === 'recolor') { for (const c of S.cubes.values()) c.c = rnd(PALETTE.length); refreshPanels(); request(); }
      else if (act === 'count') { S.showCount = !S.showCount; refreshPanels(); }
      else if (act === 'show-all') { Object.keys(MAPS).forEach(id => S.revealed.add(id)); refreshPanels(); }
      else if (act === 'hide-all') { S.revealed.clear(); refreshPanels(); }
      else if (act === 'zoom-in') { S.zoom = Math.min(2.8, S.zoom * 1.2); request(); }
      else if (act === 'zoom-out') { S.zoom = Math.max(0.45, S.zoom / 1.2); request(); }
      else if (act === 'spin') { S.spin = !S.spin; b.classList.toggle('on', S.spin); request(); }
      else if (act === 'full') {
        const doc = document;
        if (doc.fullscreenElement) doc.exitFullscreen && doc.exitFullscreen();
        else if (host.requestFullscreen) host.requestFullscreen().catch(() => host.classList.toggle('v3d-pseudo-full'));
        else host.classList.toggle('v3d-pseudo-full');
      }
    });
    host.addEventListener('input', ev => {
      ev.stopPropagation();
      if (ev.target.matches('[data-v3-count]')) { S.count = +ev.target.value; host.querySelector('[data-v3-countval]').textContent = S.count; }
      if (ev.target.matches('[data-v3-pick]')) { S.mono = ev.target.value; refreshPanels(); request(); }
    });
    host.addEventListener('change', ev => {
      if (ev.target.matches('[data-v3-count]')) { snapshot(); generate(S.count); refreshPanels(); request(); }
      if (ev.target.matches('[data-v3-pick]')) rebuildSide();
    });

    resize();
    request();
  }

  root.MatViews3D = { html, mount, generate, viewSvg, state: S, VIEWS, MAPS };
})(typeof window !== 'undefined' ? window : globalThis);
