// 7. sınıf turnuvası · "Görünümler" bölümü: küp yapılarının farklı yönlerden görünümleri.
// Saf fonksiyonlar (DOM yok): yapı üretir, 3B izometrik ve 2B görünüm SVG'leri çizer, soru ve çözüm hazırlar.
(function (root) {
  "use strict";
  const KINDS = ["pick", "squares", "count", "fill", "max"];
  const NAMES = { pick: "Görünümü bul", squares: "Görünümde kaç kare?", count: "Kaç küp?", fill: "Prizmaya tamamla", max: "En çok kaç küp?" };
  const DIRS = { front: "önden", back: "arkadan", right: "sağdan", left: "soldan", top: "üstten" };
  const DIR_TITLE = { front: "Önden", back: "Arkadan", right: "Sağdan", left: "Soldan", top: "Üstten" };
  const PALETTE = ["#ef5b5b", "#f7a440", "#f6d743", "#5cc46b", "#3fb6d9", "#4f7cf7", "#9b6cf0", "#ec6fb5", "#2fbf9f"];
  const MAPS = {
    front: c => [c.x, c.y],
    back: c => [-c.x, c.y],
    right: c => [-c.z, c.y],
    left: c => [c.z, c.y],
    top: c => [c.x, -c.z]
  };
  const pickOne = (rnd, a) => a[Math.floor(rnd() * a.length)];
  const randInt = (rnd, lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  function shuffle(rnd, a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // Seviye 1 (Keşif) → 8 (Prestij): taban, kule yüksekliği ve küp sayısı büyür.
  const SIZES = [null,
    { w: 3, d: 2, h: 3, min: 4, max: 8 }, { w: 3, d: 3, h: 3, min: 6, max: 12 },
    { w: 4, d: 3, h: 3, min: 9, max: 16 }, { w: 4, d: 3, h: 4, min: 11, max: 20 },
    { w: 4, d: 4, h: 4, min: 14, max: 26 }, { w: 4, d: 4, h: 5, min: 17, max: 32 },
    { w: 5, d: 4, h: 5, min: 20, max: 40 }, { w: 5, d: 5, h: 6, min: 26, max: 52 }];
  const sizeFor = level => SIZES[Math.max(1, Math.min(8, Number(level) || 2))];

  // Bakan öğrenci önden-sağdan (ya da önden-soldan) ve yukarıdan baktığı için kuleler ona doğru
  // alçalır: her küp görünür ya da görünen bir küpün altında kalır. Böylece 3B resim tek anlamlıdır.
  function stairs(level, rnd) {
    const s = sizeFor(level);
    for (let tries = 0; tries < 200; tries++) {
      const h = Array.from({ length: s.w }, () => Array(s.d).fill(0));
      for (let x = 0; x < s.w; x++) for (let z = 0; z < s.d; z++) {
        const ub = Math.min(x ? h[x - 1][z] : s.h, z ? h[x][z - 1] : s.h);
        if (!x && !z) { h[x][z] = randInt(rnd, 2, s.h); continue; }
        h[x][z] = ub ? (rnd() < 0.18 ? 0 : randInt(rnd, Math.max(1, ub - 2), ub)) : 0;
      }
      const total = h.flat().reduce((a, b) => a + b, 0), cells = h.flat().filter(Boolean).length;
      if (total >= s.min && total <= s.max && cells >= 3) return h;
    }
    return [[2, 1], [1, 1], [1, 0]];
  }
  // Herhangi bir bağlantılı yığın ("en çok kaç küp" sorusu için; görünürlük gerekmez).
  function heap(level, rnd) {
    const s = sizeFor(level);
    for (let tries = 0; tries < 200; tries++) {
      const h = Array.from({ length: s.w }, () => Array(s.d).fill(0));
      h[randInt(rnd, 0, s.w - 1)][randInt(rnd, 0, s.d - 1)] = randInt(rnd, 1, s.h);
      const goal = randInt(rnd, Math.max(3, Math.ceil(s.w * s.d * 0.5)), s.w * s.d);
      let cells = 1;
      for (let k = 0; k < 60 && cells < goal; k++) {
        const x = randInt(rnd, 0, s.w - 1), z = randInt(rnd, 0, s.d - 1);
        if (h[x][z]) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => h[x + a] && h[x + a][z + b] > 0)) { h[x][z] = randInt(rnd, 1, s.h); cells++; }
      }
      const total = h.flat().reduce((a, b) => a + b, 0);
      if (cells >= 3 && total >= s.min && total <= s.max + 4) return h;
    }
    return [[1, 2], [3, 1], [0, 1]];
  }
  function cubesOf(h, rnd) {
    const list = [];
    h.forEach((col, x) => col.forEach((n, z) => { for (let y = 0; y < n; y++) list.push({ x, y, z, c: Math.floor(rnd() * PALETTE.length) }); }));
    return list;
  }
  const mirror = h => [...h].reverse().map(col => [...col]);

  // ---- 2B görünüm ----
  function viewCells(cubes, dir) {
    const set = new Map();
    for (const c of cubes) { const [u, v] = MAPS[dir](c); set.set(u + "," + v, [u, v]); }
    const all = [...set.values()], u0 = Math.min(...all.map(a => a[0])), v0 = Math.min(...all.map(a => a[1]));
    return all.map(([u, v]) => [u - u0, v - v0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }
  const keyOf = cells => cells.map(c => c.join(",")).sort().join(";");
  function columnsOf(cells) {
    const w = Math.max(...cells.map(c => c[0])) + 1, cols = Array(w).fill(0);
    for (const [u, v] of cells) cols[u] = Math.max(cols[u], v + 1);
    return cols;
  }
  function viewSvg(cells, color = "#4f8ef7") {
    const w = Math.max(...cells.map(c => c[0])) + 1, h = Math.max(...cells.map(c => c[1])) + 1, s = 24, p = 4;
    const W = Math.max(w, 1), H = Math.max(h, 1);
    let grid = "";
    for (let i = 0; i <= W; i++) grid += `<line x1="${p + i * s}" y1="${p}" x2="${p + i * s}" y2="${p + H * s}"/>`;
    for (let j = 0; j <= H; j++) grid += `<line x1="${p}" y1="${p + j * s}" x2="${p + W * s}" y2="${p + j * s}"/>`;
    const rects = cells.map(([u, v]) => `<rect x="${p + u * s}" y="${p + (H - 1 - v) * s}" width="${s}" height="${s}"/>`).join("");
    return `<svg class="vq-view" viewBox="0 0 ${W * s + 2 * p} ${H * s + 2 * p}" role="img" aria-label="${cells.length} karelik görünüm"><g stroke="#dde3ee" stroke-width="1">${grid}</g><g fill="${color}" stroke="#1f2547" stroke-width="1.6">${rects}</g></svg>`;
  }

  // ---- 3B izometrik resim ----
  const FACES = [
    { n: [1, 0, 0], v: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
    { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
    { n: [0, 1, 0], v: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
    { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
    { n: [0, 0, -1], v: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] }
  ];
  const LIGHT = (() => { const v = [-0.35, 0.55, 0.76], l = Math.hypot(...v); return v.map(a => a / l); })();
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const ch = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(Math.min(255, v * f + (255 - v) * 0.05)));
    return `rgb(${ch[0]},${ch[1]},${ch[2]})`;
  }
  function isoSvg(cubes, w, d, fromLeft) {
    const yaw = fromLeft ? 0.62 : -0.62, pitch = 0.55, s = 34;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const rot = (x, y, z) => { const x1 = x * cy + z * sy, z1 = -x * sy + z * cy; return [x1, y * cp - z1 * sp, y * sp + z1 * cp]; };
    const P = (x, y, z) => { const r = rot(x, y, z); return [r[0] * s, -r[1] * s, r[2]]; };
    const pts = [], parts = [];
    const poly = (ps, fill, stroke, extra = "") => { ps.forEach(p => pts.push(p)); return `<polygon points="${ps.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ")}" fill="${fill}" stroke="${stroke}"${extra}/>`; };
    // zemin
    parts.push(poly([P(0, 0, 0), P(w, 0, 0), P(w, 0, d), P(0, 0, d)], "#e3eaf4", "#9fb0c8", ' stroke-width="1.2"'));
    let lines = "";
    for (let i = 1; i < w; i++) { const a = P(i, 0, 0), b = P(i, 0, d); lines += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`; }
    for (let i = 1; i < d; i++) { const a = P(0, 0, i), b = P(w, 0, i); lines += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`; }
    if (lines) parts.push(`<path d="${lines}" stroke="#b9c6d8" stroke-width="1"/>`);
    // ÖN oku
    const a1 = P(w / 2, 0, d + 0.25), a2 = P(w / 2, 0, d + 1.15), lab = P(w / 2, 0, d + 1.75);
    pts.push(a2, lab, [lab[0] - 22, lab[1] + 12], [lab[0] + 22, lab[1] + 12]);
    const ang = Math.atan2(a1[1] - a2[1], a1[0] - a2[0]), ah = 10;
    parts.push(`<path d="M${a2[0].toFixed(1)} ${a2[1].toFixed(1)}L${a1[0].toFixed(1)} ${a1[1].toFixed(1)}" stroke="#e0533d" stroke-width="3.5" stroke-linecap="round"/>`);
    parts.push(`<polygon points="${[a1, [a1[0] - ah * Math.cos(ang - 0.5), a1[1] - ah * Math.sin(ang - 0.5)], [a1[0] - ah * Math.cos(ang + 0.5), a1[1] - ah * Math.sin(ang + 0.5)]].map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ")}" fill="#e0533d"/>`);
    parts.push(`<text x="${lab[0].toFixed(1)}" y="${(lab[1] + 7).toFixed(1)}" text-anchor="middle" font-family="Nunito, system-ui, sans-serif" font-weight="800" font-size="19" fill="#e0533d">ÖN</text>`);
    // küpler: arkadan öne
    const has = new Set(cubes.map(c => c.x + "," + c.y + "," + c.z));
    const faceN = FACES.map(f => rot(...f.n));
    const order = cubes.map(c => ({ c, d: rot(c.x + 0.5, c.y + 0.5, c.z + 0.5)[2] })).sort((a, b) => a.d - b.d);
    for (const { c } of order) FACES.forEach((f, i) => {
      const n = faceN[i];
      if (n[2] <= 1e-4 || has.has((c.x + f.n[0]) + "," + (c.y + f.n[1]) + "," + (c.z + f.n[2]))) return;
      const lum = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
      parts.push(poly(f.v.map(v => P(c.x + v[0], c.y + v[1], c.z + v[2])), shade(PALETTE[c.c], 0.58 + 0.42 * lum), "#1c2342", ' stroke-width="1.6" stroke-linejoin="round"'));
    });
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), pad = 8;
    const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, W = Math.max(...xs) - x0 + pad, H = Math.max(...ys) - y0 + pad;
    return `<svg class="vq-iso" viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${W.toFixed(1)} ${H.toFixed(1)}" role="img" aria-label="Birim küplerden oluşan yapı; kırmızı ok ön tarafı gösterir">${parts.join("")}</svg>`;
  }
  // Üstten görünüm; her karede o sütundaki küp sayısı yazar.
  function mapSvg(h) {
    const w = h.length, d = h[0].length, s = 46, p = 6;
    let out = "";
    h.forEach((col, x) => col.forEach((n, z) => {
      const X = p + x * s, Y = p + z * s;
      out += n ? `<rect x="${X}" y="${Y}" width="${s}" height="${s}" fill="#dbe8ff" stroke="#1f2547" stroke-width="2"/><text x="${X + s / 2}" y="${Y + s / 2 + 9}" text-anchor="middle" font-family="Nunito, system-ui, sans-serif" font-weight="800" font-size="26" fill="#1f2547">${n}</text>`
        : `<rect x="${X}" y="${Y}" width="${s}" height="${s}" fill="none" stroke="#dde3ee" stroke-width="1"/>`;
    }));
    const cx = p + w * s / 2, by = p + d * s;
    out += `<path d="M${cx} ${by + 30}L${cx} ${by + 10}" stroke="#e0533d" stroke-width="3.5" stroke-linecap="round"/><polygon points="${cx},${by + 6} ${cx - 7},${by + 16} ${cx + 7},${by + 16}" fill="#e0533d"/><text x="${cx}" y="${by + 52}" text-anchor="middle" font-family="Nunito, system-ui, sans-serif" font-weight="800" font-size="19" fill="#e0533d">ÖN</text>`;
    return `<svg class="vq-map" viewBox="0 0 ${w * s + 2 * p} ${d * s + 2 * p + 52}" role="img" aria-label="Üstten görünüm; sayılar her karedeki küp sayısıdır">${out}</svg>`;
  }

  // ---- Çeldiriciler ----
  // Doğru görünüme bir kare ekleyip/çıkararak "neredeyse doğru" çeldirici üretir.
  function perturb(cells, rnd) {
    const cols = columnsOf(cells), u = Math.floor(rnd() * cols.length), r = rnd();
    let next = cells.map(c => [...c]);
    if (r < 0.4 && cols[u] > 1) next = next.filter(([a, b]) => !(a === u && b === cols[u] - 1));
    else if (r < 0.8) next.push([u, cols[u]]);
    else next.push([cols.length, 0]);
    return next;
  }
  const flipCells = cells => { const w = Math.max(...cells.map(c => c[0])); return cells.map(([u, v]) => [w - u, v]); };
  function numberChoices(answer, candidates, rnd) {
    const out = [];
    for (const c of [...candidates, ...shuffle(rnd, [1, -1, 2, -2, 3, -3, 4].map(k => answer + k))]) {
      if (Number.isInteger(c) && c > 0 && c !== answer && !out.includes(c)) out.push(c);
      if (out.length === 3) break;
    }
    return out;
  }

  const DIR_KEYS = Object.keys(DIRS);
  const sum = a => a.reduce((x, y) => x + y, 0);
  // Seviye büyüdükçe: daha büyük yapılar, zihinde döndürme isteyen yönler (sol, arka),
  // birbirine çok benzeyen çeldiriciler ve iki yeni zor tür (prizmaya tamamla, en çok kaç küp).
  const TIER = level => (level = Math.max(1, Math.min(8, Number(level) || 2))) <= 2 ? 0 : level <= 4 ? 1 : level <= 6 ? 2 : 3;
  const KIND_POOL = [
    ["pick", "squares", "count"],
    ["pick", "squares", "count"],
    ["pick", "pick", "squares", "count", "fill", "fill"],
    ["pick", "squares", "count", "fill", "max", "max"]
  ];
  const DIR_POOL = [
    ["front", "front", "right", "top"],
    ["front", "right", "left", "top", "back"],
    ["front", "right", "left", "left", "back", "back", "top"],
    ["right", "left", "left", "back", "back", "back"]
  ];
  // format: "choice" (dört şık) ya da "number" (sayı girişi). Resimli "Görünümü bul" yalnız şıklı turda çıkar.
  function kindsFor(format, level) {
    const pool = KIND_POOL[TIER(level)];
    return format === "choice" ? pool : pool.filter(k => k !== "pick");
  }
  function trioHtml(views) {
    // Üç görünümde kare boyu aynı kalsın: yükseklik satır sayısıyla orantılı.
    const fig = (k, cap) => {
      const rows = Math.max(...views[k].map(c => c[1])) + 1;
      return `<figure><figcaption>${cap}</figcaption>${viewSvg(views[k], "#8fb3f5").replace('<svg class="vq-view"', `<svg class="vq-view" style="height:calc(var(--vq-cell) * ${rows + 0.34})"`)}</figure>`;
    };
    return `<div class="vq-trio">${fig("front", "Önden")}${fig("right", "Sağdan")}${fig("top", "Üstten <small>(ön altta)</small>")}</div>`;
  }
  // Önden (F), sağdan (S) ve üstten görünümü verilen yapıya her hücrede en çok min(F, S) küp konabilir.
  function maxStructure(h) {
    const F = h.map(col => Math.max(...col)), S = h[0].map((_, z) => Math.max(...h.map(col => col[z])));
    return h.map((col, x) => col.map((n, z) => n ? Math.min(F[x], S[z]) : 0));
  }
  function boxOf(h) {
    const xs = h.map((col, x) => col.some(Boolean) ? x : -1).filter(x => x >= 0);
    const zs = h[0].map((_, z) => h.some(col => col[z]) ? z : -1).filter(z => z >= 0);
    return (xs[xs.length - 1] - xs[0] + 1) * (zs[zs.length - 1] - zs[0] + 1) * Math.max(...h.flat());
  }
  function question(kind, level, format, rnd = Math.random) {
    const tier = TIER(level), allowed = kindsFor(format, level);
    if (!allowed.includes(kind)) kind = pickOne(rnd, allowed);
    const fromLeft = rnd() < 0.5;
    let h;
    if (kind === "max") {
      // Gerçek yapı en çok olandan farklı olsun ki soru düşündürsün.
      for (let i = 0; i < 40; i++) { h = heap(level, rnd); if (sum(maxStructure(h).flat()) > sum(h.flat())) break; }
    } else {
      // "Prizmaya tamamla" sorusunda yapı zaten prizma olmasın (cevap en az 2 küp).
      for (let i = 0; i < 40; i++) { h = stairs(level, rnd); if (kind !== "fill" || boxOf(h) - sum(h.flat()) >= 2) break; }
      if (fromLeft) h = mirror(h);
    }
    const cubes = cubesOf(h, rnd), w = h.length, d = h[0].length;
    const total = cubes.length, base = { views: kind, level, topic: "m7-gorunumler", heights: h.map(c => [...c]), fromLeft: kind !== "max" && fromLeft };
    const views = Object.fromEntries(DIR_KEYS.map(k => [k, viewCells(cubes, k)]));
    const scene = { html: kind === "max" ? trioHtml(views) : isoSvg(cubes, w, d, fromLeft) };
    if (kind === "pick") {
      const dir = pickOne(rnd, DIR_POOL[tier]);
      const right = views[dir], wrong = [], seen = new Set([keyOf(right)]);
      const add = c => { if (c && c.length && wrong.length < 3 && !seen.has(keyOf(c))) { seen.add(keyOf(c)); wrong.push(c); } };
      const others = () => shuffle(rnd, DIR_KEYS.filter(k => k !== dir)).forEach(k => add(views[k]));
      const near = () => { add(flipCells(right)); for (let i = 0; i < 60 && wrong.length < 3; i++) add(perturb(right, rnd)); };
      // Üst seviyelerde şıklar doğru görünümden yalnız bir kare ya da ayna farkıyla ayrılır.
      if (tier >= 2) { near(); others(); } else { others(); near(); }
      const order = shuffle(rnd, [right, ...wrong]), letters = ["A", "B", "C", "D"];
      const answer = letters[order.indexOf(right)];
      return { ...base, kind: "mc", dir, prompt: `Bu yapının ${DIRS[dir]} görünümü hangisidir?`, answer, choices: letters,
        choiceHtml: Object.fromEntries(order.map((c, i) => [letters[i], viewSvg(c)])), scene, viewCols: dir === "top" ? null : columnsOf(right), squares: right.length };
    }
    let dir = null, answer, prompt, unit = "küp", near, extra = {};
    const tops = h.flat().filter(Boolean).length;
    if (kind === "count") {
      answer = total;
      prompt = "Bu yapı kaç birim küpten oluşur?";
      near = [tops, total - 1, total + 1, views.front.length, views.right.length];
    } else if (kind === "fill") {
      const xs = h.map((col, x) => col.some(Boolean) ? x : -1).filter(x => x >= 0);
      const zs = h[0].map((_, z) => h.some(col => col[z]) ? z : -1).filter(z => z >= 0);
      const a = xs[xs.length - 1] - xs[0] + 1, b = zs[zs.length - 1] - zs[0] + 1, c = Math.max(...h.flat()), box = a * b * c;
      answer = box - total;
      prompt = "Bu yapıyı dikdörtgenler prizmasına tamamlamak için en az kaç birim küp eklenmelidir?";
      near = [box - tops, box - (total - 1), answer + 1, answer - 1, box, box - views.front.length];
      extra = { box: [a, b, c], total };
    } else if (kind === "max") {
      const m = maxStructure(h);
      answer = sum(m.flat());
      prompt = "Önden, sağdan ve üstten görünümleri verilen yapı en çok kaç birim küpten oluşabilir?";
      near = [total, answer - 1, answer + 1, tops * Math.max(...h.flat()), answer + 2];
      extra = { maxHeights: m, mapHtml: mapSvg(m) };
    } else {
      dir = pickOne(rnd, DIR_POOL[tier]);
      answer = views[dir].length; unit = "kare";
      prompt = `Bu yapının ${DIRS[dir]} görünümünde kaç kare vardır?`;
      near = [...DIR_KEYS.filter(k => k !== dir).map(k => views[k].length), total, tops, answer + 1, answer - 1];
    }
    const q = { ...base, ...extra, kind: "num", dir, prompt, answer, unit, scene, viewCols: dir && dir !== "top" ? columnsOf(views[dir]) : null, squares: dir ? views[dir].length : null, viewHtml: dir ? viewSvg(views[dir]) : "" };
    if (format === "choice") {
      const opts = shuffle(rnd, [answer, ...numberChoices(answer, near, rnd)]).map(String);
      return { ...q, kind: "mc", answer: String(answer), choices: opts };
    }
    return q;
  }

  function solution(q) {
    const heights = q.heights || [], cols = q.viewCols, dirName = q.dir ? DIR_TITLE[q.dir] : "";
    const colText = cols ? cols.join(", ") : "";
    if (q.views === "count") {
      const list = heights.flatMap(col => col.filter(Boolean));
      return { idea: "Her kulenin yüksekliğini bul ve topla. Üstteki küplerin altında görünmeyen küpler de vardır; yapı havada durmaz.",
        steps: [{ t: `Kule yükseklikleri: ${list.join(", ")}.` }, { t: `${list.join(" + ")} = ${sum(list)} küp.` }] };
    }
    if (q.views === "fill") {
      const [a, b, c] = q.box, list = heights.flatMap(col => col.filter(Boolean));
      return { idea: "Yapıyı içine alan en küçük dikdörtgenler prizmasını düşün; prizma ile yapı arasındaki fark eklenecek küplerdir.",
        steps: [{ t: `Taban ${a} × ${b}, yükseklik en uzun kule kadar: ${c}.` }, { t: `Prizma: ${a} × ${b} × ${c} = ${a * b * c} küp.` },
          { t: `Yapıdaki küpler: ${list.join(" + ")} = ${q.total}.` }, { t: `${a * b * c} − ${q.total} = ${Number(q.answer)} küp eklenmeli.` }] };
    }
    if (q.views === "max") {
      const list = (q.maxHeights || []).flatMap(col => col.filter(Boolean));
      return { idea: "Üstten görünüm hangi hücrelerde kule olduğunu söyler. Bir hücredeki kule, önden görünümdeki sütunundan ve sağdan görünümdeki sırasından yüksek olamaz.",
        steps: [{ t: "Her dolu hücreye, önden ve sağdan görünümdeki iki yükseklikten küçük olanı kadar küp koy." },
          { t: "Hücrelere konabilecek en yüksek kuleler:", fig: q.mapHtml }, { t: `${list.join(" + ")} = ${Number(q.answer)} küp.` }] };
    }
    const steps = [];
    if (q.dir === "top") steps.push({ t: "Üstten bakınca tabanda dolu olan her hücre bir kare olarak görünür." }, { t: `Dolu hücre sayısı: ${q.squares}.` });
    else if (cols) steps.push({ t: `${dirName} bakınca her sırada yalnızca en yüksek kule görünür; yükseklikler toplanmaz, en büyüğü alınır.` }, { t: `Soldan sağa en yüksek kuleler: ${colText}.` });
    if (q.views === "pick") {
      steps.push({ t: `Doğru görünüm ${q.answer} seçeneğidir.`, fig: q.choiceHtml?.[q.answer] });
      return { idea: `${dirName} görünümde, o yönden bakan birinin gördüğü kareler çizilir. "ÖN" okuna göre yönü belirle; arkadan ve soldan bakınca sağ ile sol yer değiştirir.`, steps };
    }
    if (cols) steps.push({ t: `${cols.join(" + ")} = ${q.squares} kare.`, fig: q.viewHtml });
    else steps.push({ t: `${q.squares} kare.`, fig: q.viewHtml });
    return { idea: q.dir === "top" ? "Üstten görünüm tabanın şeklidir." : "Bir yönden bakınca arka arkaya duran kulelerden yalnız en yükseği görünür.", steps };
  }

  root.MatViewsQuiz = { KINDS, NAMES, DIRS, kindsFor, question, solution, viewCells, columnsOf, stairs, heap, isoSvg, viewSvg, mapSvg, maxStructure };
})(typeof window !== "undefined" ? window : globalThis);
