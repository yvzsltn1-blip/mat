// 7. sınıf · Prizma açınımı: küpün 11 farklı açınımı, katlanma animasyonuyla.
// Her açınım düz kâğıt gibi yere serilir; yüzler menteşe ayrıtları etrafında 90° dönerek küpü kapatır.
// Görüntü: three.js (WebGL) yüklenirse ışıklı/gölgeli 3B karton; yüklenemezse canvas 2B yedek çizim.
(function(root){
  'use strict';
  const K = root.MatSolidKit;

  // Satırlar: # dolu kare. Aileler: 1-4-1, 2-3-1, 2-2-2, 3-3. Son üçü küp OLMAYAN örnekler.
  const NETS = [
    { fam:'1-4-1', rows:['#...','####','#...'] },
    { fam:'1-4-1', rows:['#...','####','.#..'] },
    { fam:'1-4-1', rows:['#...','####','..#.'] },
    { fam:'1-4-1', rows:['#...','####','...#'] },
    { fam:'1-4-1', rows:['.#..','####','.#..'] },
    { fam:'1-4-1', rows:['.#..','####','..#.'] },
    { fam:'2-3-1', rows:['##..','.###','.#..'] },
    { fam:'2-3-1', rows:['##..','.###','..#.'] },
    { fam:'2-3-1', rows:['##..','.###','...#'] },
    { fam:'2-2-2', rows:['##..','.##.','..##'] },
    { fam:'3-3',   rows:['###..','..###'] },
    { fam:'x', name:'Beşli sıra', rows:['#####','.#...'] },
    { fam:'x', name:'İki kapak aynı yanda', rows:['#..#','####'] },
    { fam:'x', name:'2 × 3 dikdörtgen', rows:['###','###'] }
  ];
  const FAMS = [
    ['1-4-1', '1 – 4 – 1', 'Ortada 4 kare yan yana; birer kare üstte ve altta.'],
    ['2-3-1', '2 – 3 – 1', 'Ortada 3 kare; üstte 2, altta 1 kare.'],
    ['2-2-2', '2 – 2 – 2', 'Merdiven gibi üç basamak.'],
    ['3-3',   '3 – 3',     'Üçer karelik iki sıra kaydırılmış.']
  ];
  const COLORS = ['#ff6b6b','#ffa94d','#ffd43b','#51cf66','#4dabf7','#9775fa'];
  const PAIR_COLORS = ['#ff6b6b','#4dabf7','#ffd43b'];
  const PAIR_NAMES = ['A','B','C'];
  const DICE_COLOR = '#fbf8f1';
  const PIPS = { 1:[[.5,.5]], 2:[[.27,.27],[.73,.73]], 3:[[.25,.25],[.5,.5],[.75,.75]], 4:[[.27,.27],[.73,.27],[.27,.73],[.73,.73]],
    5:[[.25,.25],[.75,.25],[.5,.5],[.25,.75],[.75,.75]], 6:[[.27,.22],[.73,.22],[.27,.5],[.73,.5],[.27,.78],[.73,.78]] };
  const FX_MS = 1500;

  // ---------- Afin dönüşümler (3×4) ----------
  const I = [1,0,0,0, 0,1,0,0, 0,0,1,0];
  const apply = (M, p) => [M[0]*p[0]+M[1]*p[1]+M[2]*p[2]+M[3], M[4]*p[0]+M[5]*p[1]+M[6]*p[2]+M[7], M[8]*p[0]+M[9]*p[1]+M[10]*p[2]+M[11]];
  const applyDir = (M, p) => [M[0]*p[0]+M[1]*p[1]+M[2]*p[2], M[4]*p[0]+M[5]*p[1]+M[6]*p[2], M[8]*p[0]+M[9]*p[1]+M[10]*p[2]];
  function compose(A, B) {
    const R = new Array(12);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) R[r*4+c] = A[r*4]*B[c] + A[r*4+1]*B[4+c] + A[r*4+2]*B[8+c] + (c === 3 ? A[r*4+3] : 0);
    }
    return R;
  }
  function rotAbout(P, u, th) {
    const c = Math.cos(th), s = Math.sin(th), t = 1 - c, [x, y, z] = u;
    const R = [t*x*x+c, t*x*y-s*z, t*x*z+s*y, t*x*y+s*z, t*y*y+c, t*y*z-s*x, t*x*z-s*y, t*y*z+s*x, t*z*z+c];
    const RP = [R[0]*P[0]+R[1]*P[1]+R[2]*P[2], R[3]*P[0]+R[4]*P[1]+R[5]*P[2], R[6]*P[0]+R[7]*P[1]+R[8]*P[2]];
    return [R[0],R[1],R[2],P[0]-RP[0], R[3],R[4],R[5],P[1]-RP[1], R[6],R[7],R[8],P[2]-RP[2]];
  }

  // ---------- Açınım yapısı ----------
  function build(def) {
    const cells = [];
    def.rows.forEach((r, row) => [...r].forEach((ch, col) => { if (ch === '#') cells.push({ col, row }); }));
    const n = cells.length;
    const adj = cells.map((a, i) => cells.map((b, j) => j).filter(j => j !== i && Math.abs(cells[j].col - a.col) + Math.abs(cells[j].row - a.row) === 1));
    const w = Math.max(...cells.map(c => c.col)) + 1, h = def.rows.length;
    // Kök: en çok komşusu olan, eşitlikte merkeze en yakın kare (küp onun üstüne kapanır).
    let rootI = 0, best = -1;
    cells.forEach((c, i) => {
      const score = adj[i].length * 100 - Math.hypot(c.col + .5 - w / 2, c.row + .5 - h / 2);
      if (score > best) { best = score; rootI = i; }
    });
    const parent = Array(n).fill(-1), depth = Array(n).fill(0), order = [], seen = new Set([rootI]), queue = [rootI];
    while (queue.length) {
      const i = queue.shift();
      for (const j of adj[i]) if (!seen.has(j)) { seen.add(j); parent[j] = i; depth[j] = depth[i] + 1; order.push(j); queue.push(j); }
    }
    const hinge = cells.map((c, i) => {
      const p = parent[i]; if (p < 0) return null;
      const q = cells[p];
      let P, u, a, b;
      if (q.row === c.row) { const x = Math.max(q.col, c.col); P = [x, 0, c.row]; u = [0, 0, 1]; a = [x, 0, c.row]; b = [x, 0, c.row + 1]; }
      else { const z = Math.max(q.row, c.row); P = [c.col, 0, z]; u = [1, 0, 0]; a = [c.col, 0, z]; b = [c.col + 1, 0, z]; }
      const test = apply(rotAbout(P, u, Math.PI / 2), [c.col + .5, 0, c.row + .5]);
      return { P, u, sign: test[1] > 0 ? 1 : -1, a, b };
    });
    const net = { def, cells, adj, rootI, parent, depth, maxDepth: Math.max(...depth), order, hinge, w, h };
    // Tam kapanınca yüz merkezleri: karşılıklı çiftler ve geçerlilik
    const full = transforms(net, 1, 'together');
    const centers = cells.map((c, i) => apply(full[i], [c.col + .5, 0, c.row + .5]).map(v => Math.round(v * 2) / 2));
    const keyOf = p => p.join(',');
    const distinct = new Set(centers.map(keyOf));
    const rc = cells[rootI], mid = [rc.col + .5, .5, rc.row + .5];
    const pair = Array(n).fill(-1);
    let pairNo = 0;
    for (let i = 0; i < n; i++) if (pair[i] < 0) {
      const opp = keyOf(centers[i].map((v, k) => Math.round((2 * mid[k] - v) * 2) / 2));
      const j = centers.findIndex((p, k) => k !== i && pair[k] < 0 && keyOf(p) === opp);
      if (j >= 0) { pair[i] = pair[j] = pairNo++; }
    }
    net.valid = distinct.size === 6 && n === 6;
    net.overlaps = n - distinct.size;
    net.clash = centers.map((p, i) => centers.some((q, j) => j !== i && keyOf(q) === keyOf(p)));
    net.rank = centers.map((p, i) => centers.slice(0, i).filter(q => keyOf(q) === keyOf(p)).length);
    net.pair = pair;
    net.mid = mid;
    // Zar: karşılıklı yüzlerin toplamı 7
    const used = {}; net.dice = pair.map((p, i) => { if (p < 0 || !net.valid) return i + 1; const k = used[p] ? 7 - (p + 1) : p + 1; used[p] = 1; return k; });
    return net;
  }
  // Bir yüzün katlanma oranı (0..1). 'together': hepsi birlikte ama derindeki kapaklar biraz geriden gelir.
  function progress(net, i, t, mode) {
    if (i === net.rootI) return 0;
    if (mode === 'steps') { const k = net.order.indexOf(i); return K.ease(K.clamp01(t * net.order.length - k)); }
    const g = net.maxDepth > 1 ? 0.14 : 0, len = 1 - (net.maxDepth - 1) * g, start = (net.depth[i] - 1) * g;
    return K.ease(K.clamp01((t - start) / len));
  }
  // Her yüzün o anki dünya dönüşümü (düz açınım koordinatlarından).
  function transforms(net, t, mode) {
    const M = Array(net.cells.length);
    M[net.rootI] = I;
    for (const i of net.order) {
      const hg = net.hinge[i];
      M[i] = compose(M[net.parent[i]], rotAbout(hg.P, hg.u, hg.sign * progress(net, i, t, mode) * Math.PI / 2));
    }
    return M;
  }
  const BUILT = NETS.map(build);

  // ---------- Durum ----------
  const S = {
    net: 0, t: 0, mode: 'together', color: 'colors',
    cam: { yaw: -0.5, pitch: 0.78, zoom: 1, spin: false },
    play: null, tour: null, ghost: true, fx: null
  };
  let current = null;

  function faceColor(net, i) {
    if (S.color === 'pairs') return net.pair[i] >= 0 ? PAIR_COLORS[net.pair[i]] : '#c9d1de';
    if (S.color === 'dice') return DICE_COLOR;
    return COLORS[i % COLORS.length];
  }
  function faceText(net, i) {
    if (S.color === 'pairs') return net.pair[i] >= 0 ? PAIR_NAMES[net.pair[i]] : '?';
    if (S.color === 'dice') return '';
    return String(i + 1);
  }

  // Zaman ilerlet: oynatma, tur ve kapanış efekti. true → animasyon sürüyor.
  function advance(now) {
    let more = false;
    const before = S.t;
    if (S.play) {
      const p = S.play, k = Math.min(1, (now - p.t0) / p.dur);
      S.t = p.from + (p.to - p.from) * k;
      if (k >= 1) { S.play = null; if (S.tour) S.tour.wait = now + (S.t > .5 ? 1700 : 350); }
      more = true;
    } else if (S.tour && S.tour.wait && now >= S.tour.wait) {
      S.tour.wait = 0;
      if (S.t > .5) startPlay(0, 1400);
      else { S.net = (S.net + 1) % 11; if (current) current.sync(true); startPlay(1, 2600); }
      more = true;
    } else if (S.tour) more = true;
    if (before < .999 && S.t >= .999) S.fx = { t0: now, net: S.net, ok: BUILT[S.net].valid };
    if (S.fx && (now - S.fx.t0 > FX_MS || S.fx.net !== S.net || S.t < .999)) S.fx = null;
    if (S.fx) more = true;
    return more;
  }

  // ---------- 2B yedek çizim ----------
  function draw2d(ctx, w, h, now) {
    let more = advance(now);
    const net = BUILT[S.net], M = transforms(net, S.t, S.mode);
    const rot = K.rotator(S.cam.yaw, S.cam.pitch);
    const pts = []; net.cells.forEach((c, i) => [[0,0],[1,0],[1,1],[0,1]].forEach(([u, v]) => pts.push(apply(M[i], [c.col + u, 0, c.row + v]))));
    if (S.ghost) net.cells.forEach(c => [[0,0],[1,0],[1,1],[0,1]].forEach(([u, v]) => pts.push([c.col + u, 0, c.row + v])));
    const lo = [0,1,2].map(k => Math.min(...pts.map(p => p[k]))), hi = [0,1,2].map(k => Math.max(...pts.map(p => p[k])));
    const ctr = lo.map((v, k) => (v + hi[k]) / 2);
    const r = Math.max(1.25, Math.max(...pts.map(p => Math.hypot(p[0] - ctr[0], p[1] - ctr[1], p[2] - ctr[2]))));
    const scale = Math.min(w, h - 30) / (2 * r * 1.04) * S.cam.zoom;
    const P = p => { const q = rot(p[0] - ctr[0], p[1] - ctr[1], p[2] - ctr[2]); return [w / 2 + q[0] * scale, h / 2 - 14 - q[1] * scale, q[2]]; };
    ctx.clearRect(0, 0, w, h);
    const edge = Math.max(1.4, Math.min(3, scale * 0.035));
    const floorUp = rot(0, 1, 0)[2];
    if (S.ghost && S.t > 0.001) {
      ctx.save();
      net.cells.forEach((c, i) => {
        const q = [[0,0],[1,0],[1,1],[0,1]].map(([u, v]) => P([c.col + u, 0, c.row + v]));
        K.poly(ctx, q); ctx.fillStyle = K.shade(faceColor(net, i), 1, .72, floorUp > 0 ? .55 : .25); ctx.fill();
        ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(31,37,71,.35)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]);
      });
      ctx.restore();
    }
    const faces = net.cells.map((c, i) => {
      const q = [[0,0],[1,0],[1,1],[0,1]].map(([u, v]) => P(apply(M[i], [c.col + u, 0, c.row + v])));
      const cen = P(apply(M[i], [c.col + .5, 0, c.row + .5]));
      const nW = applyDir(M[i], [0, 1, 0]), nV = rot(...nW);
      return { i, c, q, d: cen[2], cen, nW, nV };
    }).sort((a, b) => a.d - b.d);
    for (const f of faces) {
      const front = f.nV[2] >= 0, n = front ? f.nW : f.nW.map(v => -v);
      K.poly(ctx, f.q);
      ctx.fillStyle = K.shade(faceColor(net, f.i), 0.62 + 0.38 * K.lum(n), front ? .18 : .04); ctx.fill();
      ctx.strokeStyle = 'rgba(22,28,52,.9)'; ctx.lineWidth = edge; ctx.lineJoin = 'round'; ctx.stroke();
      const area = Math.abs((f.q[1][0] - f.q[0][0]) * (f.q[3][1] - f.q[0][1]) - (f.q[1][1] - f.q[0][1]) * (f.q[3][0] - f.q[0][0]));
      if (S.color === 'dice') {
        ctx.fillStyle = '#1f2547';
        for (const [u, v] of PIPS[net.dice[f.i]] || []) {
          const ring = []; for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; ring.push(P(apply(M[f.i], [f.c.col + u + .085 * Math.cos(a), 0, f.c.row + v + .085 * Math.sin(a)]))); }
          K.poly(ctx, ring); ctx.fill();
        }
      } else if (area > 90) {
        const size = Math.max(11, Math.min(46, Math.sqrt(area) * .42));
        ctx.font = `800 ${size}px 'Baloo 2', Nunito, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = front ? 'rgba(31,37,71,.55)' : 'rgba(31,37,71,.85)';
        ctx.fillText(faceText(net, f.i), f.cen[0], f.cen[1] + size * .06);
      }
    }
    for (const i of net.order) {
      const pr = progress(net, i, S.t, S.mode); if (pr <= 0 || pr >= 1) continue;
      const hg = net.hinge[i], a = P(apply(M[net.parent[i]], hg.a)), b = P(apply(M[net.parent[i]], hg.b));
      ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = edge * 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.lineCap = 'butt';
    }
    if (current) current.tick();
    return more;
  }

  function startPlay(to, dur) {
    const span = Math.abs(to - S.t);
    if (span < 1e-6) { S.play = null; return; }
    S.play = { from: S.t, to, t0: performance.now(), dur: (dur || (S.mode === 'steps' ? 5600 : 2600)) * span };
    if (current && current.m) current.m.request();
  }

  // ---------- HTML ----------
  function thumb(i) {
    const net = BUILT[i], s = 12, g = 1.2, pad = 2;
    const fill = k => S.color === 'pairs' && net.valid ? PAIR_COLORS[net.pair[k]] : S.color === 'dice' ? DICE_COLOR : COLORS[k % 6];
    const rects = net.cells.map((c, k) => `<rect x="${pad + c.col * s + g / 2}" y="${pad + c.row * s + g / 2}" width="${s - g}" height="${s - g}" rx="2.2" fill="${fill(k)}"/>`).join('');
    return `<svg viewBox="0 0 ${net.w * s + pad * 2} ${net.h * s + pad * 2}" width="${(net.w * s + pad * 2) * 1.55}" aria-hidden="true">${rects}</svg>`;
  }
  function galleryHtml() {
    let k = 0;
    const famBlocks = FAMS.map(([id, name, tip]) => {
      const items = BUILT.map((n, i) => [n, i]).filter(([n]) => n.def.fam === id).map(([, i]) => {
        k++;
        return `<button type="button" class="cn-net${i === S.net ? ' on' : ''}" data-cn-net="${i}" aria-pressed="${i === S.net}" aria-label="${k}. açınım"><b>${k}</b>${thumb(i)}</button>`;
      }).join('');
      return `<div class="cn-fam" title="${K.esc(tip)}"><h5>${name}</h5><div class="cn-fam-row">${items}</div></div>`;
    }).join('');
    const bad = BUILT.map((n, i) => [n, i]).filter(([n]) => n.def.fam === 'x').map(([n, i]) =>
      `<button type="button" class="cn-net bad${i === S.net ? ' on' : ''}" data-cn-net="${i}" aria-pressed="${i === S.net}" aria-label="${K.esc(n.def.name)}"><b>?</b>${thumb(i)}</button>`).join('');
    return `<div class="cn-gallery">${famBlocks}</div><div class="cn-fam cn-bad"><h5>Bunlar küp olur mu? <small>Önce tahmin et, sonra katla.</small></h5><div class="cn-fam-row">${bad}</div></div>`;
  }
  function netNo(i) { return BUILT[i].def.fam === 'x' ? null : i + 1; }
  function infoHtml() {
    const net = BUILT[S.net], no = netNo(S.net);
    const head = no ? `<b>${no}. açınım</b> · ${net.def.fam} ailesi` : `<b>${K.esc(net.def.name)}</b>`;
    let msg, cls = '';
    if (S.t < 0.999) msg = no ? 'Katla düğmesine bas ya da kaydırıcıyı sürükle. Parlayan turuncu çizgi, yüzün etrafında döndüğü <b>menteşe ayrıtı</b>dır.' : 'Sence bu şekil kapanıp küp olur mu? Tahminini söyle, sonra katla.';
    else if (net.valid) {
      cls = ' ok';
      const names = S.color === 'dice' ? 'Zarda karşılıklı yüzlerin toplamı hep 7: 1–6, 2–5, 3–4.' :
        `Karşılıklı yüzler: ${[0,1,2].map(p => net.cells.map((c, i) => i).filter(i => net.pair[i] === p).map(i => i + 1).join('–')).join(', ')}.`;
      msg = `Kapandı! 6 kare, küpün 6 yüzünü tam bir kez kapladı. ${names} Açınımda karşılıklı yüzler <b>yan yana gelmez</b>.`;
    } else {
      cls = ' bad';
      msg = `Küp olmadı: ${net.overlaps} yüz başka bir yüzün üstüne bindi, ${net.overlaps} taraf açık kaldı. ${net.def.name === '2 × 3 dikdörtgen' ? '2 × 2’lik kare bloğu içeren şekil küp olmaz.' : net.def.name === 'Beşli sıra' ? 'Bir sırada 4’ten fazla kare olursa beşinci kare birincinin üstüne gelir.' : 'Aynı yana açılan iki kapak aynı yüze kapanır.'}`;
    }
    return `<div class="cn-info-card${cls}"><span class="cn-info-ic" aria-hidden="true">${cls === ' ok' ? '✓' : cls === ' bad' ? '✗' : '💡'}</span><div><p class="cn-info-h">${head}</p><p>${msg}</p></div></div>`;
  }
  function html() {
    const seg = (name, val, label) => `<button type="button" data-cn-${name}="${val}" class="${S[name] === val ? 'on' : ''}" aria-pressed="${S[name] === val}">${label}</button>`;
    return `<div class="m7-lab sk cn3d" data-lab="m7-cubenets">
      <div class="sk-stage cn-stage">
        <canvas tabindex="0" aria-label="Küp açınımı. Sürükleyerek çevir; Katla düğmesiyle kapat."></canvas>
        <div class="cn-top">
          <div class="cn-title" data-cn-badge></div>
          <div class="cn-tools" role="group" aria-label="Görünüm araçları">
            <button type="button" data-cn-act="top" title="Üstten bak" aria-label="Üstten bak"><svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="3"/></svg></button>
            <button type="button" data-cn-act="iso" title="3B bakış" aria-label="3B bakış"><svg viewBox="0 0 24 24"><path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z M12 12 20 7.5 M12 12v9 M12 12 4 7.5"/></svg></button>
            <button type="button" data-cn-act="zoom-out" title="Uzaklaş" aria-label="Uzaklaş"><svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg></button>
            <button type="button" data-cn-act="zoom-in" title="Yakınlaş" aria-label="Yakınlaş"><svg viewBox="0 0 24 24"><path d="M6 12h12M12 6v12"/></svg></button>
            <button type="button" data-cn-act="spin" title="Kendi kendine dönsün" aria-label="Kendi kendine dönsün" class="${S.cam.spin ? 'on' : ''}"><svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.05-4.95M19 4v4h-4"/></svg></button>
            <button type="button" data-cn-act="full" title="Tam ekran" aria-label="Tam ekran"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
          </div>
        </div>
        <div class="cn-dock">
          <button type="button" class="cn-play" data-cn-act="play" aria-label="Katla"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z"/></svg></button>
          <div class="cn-slide">
            <div class="cn-slide-h"><span data-cn-state>Düz açınım</span><b data-cn-deg>0%</b></div>
            <input type="range" min="0" max="1000" value="${Math.round(S.t * 1000)}" data-cn-t aria-label="Katlama miktarı" style="--p:${S.t * 100}%">
          </div>
          <div class="cn-seg" role="group" aria-label="Katlama biçimi">${seg('mode','together','Birlikte')}${seg('mode','steps','Adım adım')}</div>
          <button type="button" class="cn-step" data-cn-act="step" ${S.mode === 'steps' ? '' : 'hidden'}>+1 yüz</button>
        </div>
        <p class="cn-hint">Sürükle: çevir · Tekerlek: yakınlaş</p>
      </div>
      <div class="cn-opts">
        <div class="cn-seg cn-colors" role="group" aria-label="Yüz boyama">${seg('color','colors','<i class="sw sw-rb"></i>Renkli')}${seg('color','pairs','<i class="sw sw-pr"></i>Karşılıklı yüzler')}${seg('color','dice','<i class="sw sw-dc"></i>Zar')}</div>
        <button type="button" class="cn-tour${S.tour ? ' on' : ''}" data-cn-act="tour">${S.tour ? '⏸ Turu durdur' : '▶ 11 açınımı sırayla göster'}</button>
      </div>
      <div class="cn-info" data-cn-info aria-live="polite">${infoHtml()}</div>
      <div class="cn-pick" data-cn-gallery>${galleryHtml()}</div>
    </div>`;
  }

  // ---------- Etkileşim ----------
  const PLAY_IC = '<path d="M8 5.5v13l10.5-6.5z"/>', PAUSE_IC = '<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/>', BACK_IC = '<path d="M16 5.5v13L5.5 12z"/>';
  function mount(host) {
    if (!host || host.dataset.skMounted) return;
    host.dataset.skMounted = '1';
    if (current) current.dispose();
    const me = { host, last: '', alive: true, m: null };
    current = me;
    const q = s => host.querySelector(s);
    const startStage = (canvas, gl) => {
      const opts = gl ? { gl: true, minPitch: 0.08, draw: gl.draw, resize: gl.resize } : { draw: draw2d };
      opts.onDispose = m => {
        if (gl) gl.dispose();
        if (current === me && m === me.m) { current = null; S.tour = null; S.play = null; }
      };
      me.m = K.stage(host, canvas, S.cam, opts);
    };
    me.dispose = () => { me.alive = false; if (me.m) me.m.dispose(); };
    startStage(q('canvas'), null);
    // WebGL görüntüsüne geç (three.js yüklenebiliyorsa)
    if (root.MatCubeNetsGL) root.MatCubeNetsGL.load().then(THREE => {
      if (!THREE || !me.alive || current !== me || !host.isConnected) return;
      const old = q('canvas'), fresh = old.cloneNode(false);
      let gl;
      try { gl = root.MatCubeNetsGL.create(THREE, fresh, api); } catch (e) { console.warn('Küp açınımı: WebGL açılamadı', e); return; }
      const prev = me.m; me.m = null;
      prev.dispose();
      old.replaceWith(fresh);
      host.classList.add('cn-gl');
      startStage(fresh, gl);
    });
    me.sync = (all) => {
      if (all) { q('[data-cn-gallery]').innerHTML = galleryHtml(); }
      q('[data-cn-info]').innerHTML = infoHtml();
      const tour = q('[data-cn-act="tour"]');
      tour.textContent = S.tour ? '⏸ Turu durdur' : '▶ 11 açınımı sırayla göster'; tour.classList.toggle('on', !!S.tour);
      host.querySelectorAll('[data-cn-mode]').forEach(b => { const on = b.dataset.cnMode === S.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      host.querySelectorAll('[data-cn-color]').forEach(b => { const on = b.dataset.cnColor === S.color; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      q('[data-cn-act="step"]').hidden = S.mode !== 'steps';
      me.last = '';
    };
    me.tick = () => {
      const net = BUILT[S.net], no = netNo(S.net);
      const stepsN = net.order.length, done = Math.min(stepsN, Math.floor(S.t * stepsN + 1e-6));
      const sig = [S.net, Math.round(S.t * 1000), S.mode, !!S.play].join('|');
      if (sig === me.last) return;
      const wasDone = me.last.split('|')[1] === '1000';
      me.last = sig;
      const range = q('[data-cn-t]'); range.value = Math.round(S.t * 1000); range.style.setProperty('--p', (S.t * 100).toFixed(1) + '%');
      q('[data-cn-deg]').textContent = S.mode === 'steps' ? `${done} / ${stepsN} yüz` : `%${Math.round(S.t * 100)}`;
      q('[data-cn-state]').textContent = S.t < .001 ? 'Düz açınım' : S.t > .999 ? (net.valid ? 'Küp kapandı' : 'Kapanmadı') : 'Katlanıyor…';
      const play = q('[data-cn-act="play"]');
      play.querySelector('svg').innerHTML = S.play ? PAUSE_IC : S.t > .999 ? BACK_IC : PLAY_IC;
      play.setAttribute('aria-label', S.play ? 'Durdur' : S.t > .999 ? 'Aç' : 'Katla');
      play.classList.toggle('back', !S.play && S.t > .999);
      q('[data-cn-badge]').innerHTML = (no ? `<span class="cn-no">${no}<small>/11</small></span><span class="cn-tt"><b>${no}. açınım</b><small>${net.def.fam} ailesi</small></span>` : `<span class="cn-no">?</span><span class="cn-tt"><b>Küp olur mu?</b><small>${K.esc(net.def.name)}</small></span>`) +
        (S.t > .999 ? `<span class="cn-res ${net.valid ? 'ok' : 'bad'}">${net.valid ? 'Küp ✓' : 'Olmadı ✗'}</span>` : '');
      if ((S.t > .999) !== wasDone) q('[data-cn-info]').innerHTML = infoHtml();
    };
    host.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b || !host.contains(b)) return;
      ev.stopPropagation();
      const req = () => me.m && me.m.request();
      if (b.dataset.cnNet) { S.tour = null; S.play = null; S.net = +b.dataset.cnNet; S.t = 0; me.sync(true); return req(); }
      if (b.dataset.cnMode) { S.mode = b.dataset.cnMode; me.sync(); return req(); }
      if (b.dataset.cnColor) { S.color = b.dataset.cnColor; me.sync(true); return req(); }
      const act = b.dataset.cnAct;
      if (act === 'play') { S.tour = null; me.sync(); if (S.play) { S.play = null; req(); } else startPlay(S.t > .999 ? 0 : 1); }
      else if (act === 'step') {
        const n = BUILT[S.net].order.length, next = Math.min(n, Math.floor(S.t * n + 1e-6) + 1) / n;
        S.tour = null; if (S.t > .999) { S.t = 0; req(); } else startPlay(next, 5600);
      }
      else if (act === 'tour') {
        if (S.tour) { S.tour = null; S.play = null; }
        else { S.tour = {}; S.mode = 'together'; if (S.net > 10) S.net = 0; S.t = 0; me.sync(true); startPlay(1, 2600); }
        me.sync(); req();
      }
      else if (act === 'top') me.m && me.m.turnTo(0, K.H - .02);
      else if (act === 'iso') me.m && me.m.turnTo(-0.5, 0.62);
      else if (act === 'zoom-in') { S.cam.zoom = Math.min(2.6, S.cam.zoom * 1.2); req(); }
      else if (act === 'zoom-out') { S.cam.zoom = Math.max(0.5, S.cam.zoom / 1.2); req(); }
      else if (act === 'spin') { S.cam.spin = !S.cam.spin; b.classList.toggle('on', S.cam.spin); req(); }
      else if (act === 'full') K.toggleFull(host);
    });
    host.addEventListener('input', ev => {
      ev.stopPropagation();
      if (ev.target.matches('[data-cn-t]')) { S.play = null; S.tour = null; S.t = +ev.target.value / 1000; me.sync(); me.m && me.m.request(); }
    });
    host.addEventListener('change', ev => ev.stopPropagation());
  }

  const api = { S, BUILT, transforms, progress, advance, faceColor, faceText, apply, compose, rotAbout, PIPS, FX_MS, tick: () => current && current.tick() };
  root.MatCubeNets = { html, mount, NETS, BUILT, build, transforms, progress, state: S, api };
})(typeof window !== 'undefined' ? window : globalThis);
