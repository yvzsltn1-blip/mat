// node tests/solids3d.cjs — küp açınımları ve birim küplerle doldurma laboratuvarları.
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
for (const f of ['curriculum', 'curriculum7', 'solid-kit', 'cubenets', 'colorbox', 'boxfill', 'labs7']) require(path.join(root, 'assets', f + '.js'));
const { MatCubeNets: C, MatBoxFill: B, MatCurricula, Mat7Labs } = globalThis;

// 11 açınımın hepsi küp olur ve döndürme/yansıma altında birbirinden farklıdır; 3 örnek küp olmaz.
const nets = C.BUILT.filter(n => n.def.fam !== 'x'), bad = C.BUILT.filter(n => n.def.fam === 'x');
assert.equal(nets.length, 11);
assert(nets.every(n => n.valid && n.cells.length === 6 && n.overlaps === 0));
assert(bad.length === 3 && bad.every(n => !n.valid && n.overlaps > 0));
const canon = cells => {
  let best = null;
  for (let r = 0; r < 8; r++) {
    const c = cells.map(([x, y]) => { let a = x, b = y; for (let k = 0; k < r % 4; k++) [a, b] = [-b, a]; return [r >= 4 ? -a : a, b]; });
    const mx = Math.min(...c.map(p => p[0])), my = Math.min(...c.map(p => p[1]));
    const s = c.map(p => (p[0] - mx) + ',' + (p[1] - my)).sort().join(';');
    if (!best || s < best) best = s;
  }
  return best;
};
assert.equal(new Set(nets.map(n => canon(n.cells.map(c => [c.col, c.row])))).size, 11);
for (const n of nets) {
  // Karşılıklı yüzler: üç çift, açınımda hiçbiri komşu değil; zarda toplam 7.
  for (let p = 0; p < 3; p++) {
    const [i, j] = n.pair.map((q, k) => q === p ? k : -1).filter(k => k >= 0);
    assert(!n.adj[i].includes(j));
    assert.equal(n.dice[i] + n.dice[j], 7);
  }
  // Açıkken düz, adım adım kipte sonunda hepsi birlikte kipiyle aynı.
  assert(C.transforms(n, 0, 'together').every(M => Math.abs(M[5] - 1) < 1e-9));
  const a = C.transforms(n, 1, 'together'), b = C.transforms(n, 1, 'steps');
  a.forEach((M, i) => M.forEach((v, k) => assert(Math.abs(v - b[i][k]) < 1e-9)));
}

// Doldurma sırası: her hücre bir kez; kat kat alttan üste.
const S = B.state;
for (const axis of ['y', 'z', 'x']) {
  Object.assign(S, { a: 4, b: 3, c: 5, axis });
  const seen = new Set();
  for (let k = 0; k < 60; k++) seen.add(B.cellAt(k).join());
  assert.equal(seen.size, 60, axis);
}
S.axis = 'y';
assert.deepEqual(B.cellAt(12), [0, 1, 0]);
assert.equal(B.planFraction(1, 2).axis, 'x');            // 4×3×5: yükseklik ve genişlik tek
assert.equal(B.planFraction(1, 2).count, 30);
assert.equal(B.planFraction(1, 4).axis, 'x');
assert.equal(B.planFraction(1, 3).axis, 'z');
assert.equal(B.planFraction(1, 1).count, 60);
Object.assign(S, { a: 3, b: 3, c: 3 });
assert.equal(B.planFraction(1, 2), null);                // 27 küpün yarısı tam sayı değil
Object.assign(S, { a: 4, b: 3, c: 5 });

// Renkli kutu: baskılı yüz dışarıda kapanır, kutu yerde durur, boyama ve harf kuralları.
const X = globalThis.MatColorBox;
assert.equal(X.NETS.length, 11);
for (const n of X.NETS) {
  for (const mode of ['steps', 'together']) for (const T of [0, .37, 1]) {
    const M = X.transforms(n, T, mode), ys = [];
    n.cells.forEach((c, i) => [[0,0],[1,0],[1,1],[0,1]].forEach(([u, v]) => ys.push(C.api.apply(M[i], [c.col + u, 0, c.row + v])[1])));
    assert(Math.abs(Math.min(...ys)) < 1e-9, 'yere değer');
    if (T === 1) {
      const r = n.cells[n.rootI], mid = [r.col + .5, .5, r.row + .5];
      n.cells.forEach((c, i) => {
        const p = C.api.apply(M[i], [c.col + .5, 0, c.row + .5]), nrm = [M[i][1], M[i][5], M[i][9]];
        assert(Math.abs(nrm.reduce((s, v, k) => s + v * (p[k] - mid[k]), 0) - .5) < 1e-9, 'yüz dışa bakar');
      });
    }
  }
}
assert.deepEqual(X.state.faces.map(f => f.l), ['M', 'P', 'S', 'G', 'Y', 'K']);
const pairNames = X.pairsOf(X.NETS[X.state.net]).map(p => p.map(i => X.state.faces[i].l).sort().join('')).sort();
assert.deepEqual(pairNames, ['GP', 'KM', 'SY']);
assert.equal(new Set(X.PALETTE.map(p => p[0][0])).size, X.PALETTE.length);
X.setColor(0, 6); assert.equal(X.state.faces[0].l, 'T');
X.setLetter(0, 'iğde'); assert.equal(X.state.faces[0].l, 'İĞ');
for (let k = 0; k < 50; k++) { X.randomize(); assert.equal(new Set(X.state.faces.map(f => f.c)).size, 6); assert(X.state.faces.every(f => f.l === X.PALETTE[f.c][0][0])); }

// Devirme: her inişte kutu karelere tam oturur, alt/üst yüz karşılıklıdır, kamera yönü doğru çevrilir, eve dönünce açılır.
assert.deepEqual(['right', 'left', 'up', 'down'].map(d => X.screenDir(d, -.5)), [[1,0],[-1,0],[0,-1],[0,1]]);
assert.deepEqual(X.screenDir('right', Math.PI / 2), [0, 1]);
const Z = X.state; Object.assign(Z, { net: 4, t: 1, speed: 'fast', mode: 'steps', fx: null });
Z.cam.yaw = 0;
let clock = 1e7; const run = ms => { for (let k = 0; k < ms; k += 16) X.advance(clock += 16); };
const nz = X.NETS[4], top0 = X.faceAt(1), right0 = 3, start = X.cell();
assert.equal(top0, nz.rootI);
X.roll('right'); run(600);
assert.equal(X.faceAt(-1), right0, 'sağa devrilince sağdaki yüz alta gelir');
assert.equal(X.faceAt(1), 1, 'soldaki yüz üste gelir');
assert.deepEqual(X.cell(), [start[0] + 1, start[1]]);
for (const d of ['up', 'up', 'left', 'down', 'left', 'left', 'down', 'right']) {
  X.roll(d); run(600);
  const a = X.faceAt(1), b = X.faceAt(-1), [x, z] = X.cell(), M = X.posed(nz, 1, 'steps');
  assert(a >= 0 && b >= 0 && nz.pair[a] === nz.pair[b]);
  const pts = nz.cells.flatMap((c, i) => [[0,0],[1,0],[1,1],[0,1]].map(([u, v]) => C.api.apply(M[i], [c.col + u, 0, c.row + v])));
  [[x, x + 1], [0, 1], [z, z + 1]].forEach(([lo, hi], k) => { assert(Math.abs(Math.min(...pts.map(p => p[k])) - lo) < 1e-6 && Math.abs(Math.max(...pts.map(p => p[k])) - hi) < 1e-6); });
}
assert(Z.roll.trail.length > 3 && X.goHome('open')); run(5000);
assert.deepEqual(X.cell(), start); assert.equal(X.faceAt(1), top0); assert(Z.play || Z.t < 1, 'eve dönünce açılır');
Object.assign(Z, { t: 0, play: null });

// Konulara yerleşim ve HTML
const t = id => MatCurricula[7].topics.find(x => x.id === 'm7-' + id);
assert(t('acinim').slides.some(s => s.sandbox === 'm7-cubenets'));
assert(t('gorunumler').slides.some(s => s.sandbox === 'm7-colorbox'));
assert(t('hacimyorum').slides.some(s => s.sandbox === 'm7-boxfill'));
assert(t('hacim').slides.some(s => s.sandbox === 'm7-boxfill'));
assert(t('acinim').slides.some(s => s.sandbox === 'm7-prism') && t('hacim').slides.some(s => s.sandbox === 'm7-prism'));
// Telefon düzeni: üç sekme, panelde ikinci hız seçici; telefon dışında kamera boşluğu yok
const cbHtml = Mat7Labs.html('m7-colorbox');
assert.equal((cbHtml.match(/data-cb-tab=/g) || []).length, 3);
assert.equal((cbHtml.match(/data-cb-speed=/g) || []).length, 6);
for (const kind of ['m7-cubenets', 'm7-colorbox', 'm7-boxfill']) {
  const html = Mat7Labs.html(kind);
  assert(html.includes(`data-lab="${kind}"`) && !/NaN|undefined|Infinity|\[object/.test(html), kind);
}
// "Hacmi küplerle görmek" (im-layers) 3B laboratuvara yönlenir; slaytın sayıları korunur.
require(path.join(root, 'assets', 'imagine.js'));
const lay = globalThis.MatImagine.html('im-layers', { a: 3, b: 2, c: 2 });
assert(lay.includes('data-lab="m7-layers"') && lay.includes('data-imagine="im-layers"') && !/NaN|undefined|Infinity/.test(lay));
assert.deepEqual([globalThis.MatLayers3D.state.a, globalThis.MatLayers3D.state.b, globalThis.MatLayers3D.state.c], [3, 2, 2]);
globalThis.MatLayers3D.html({ a: 99, b: 0, c: 'x' });
assert.deepEqual([globalThis.MatLayers3D.state.a, globalThis.MatLayers3D.state.b, globalThis.MatLayers3D.state.c], [8, 3, 4]);
globalThis.MatLayers3D.setDims(4, 3, 2, false);
assert.equal(globalThis.MatLayers3D.state.filled, 24);
console.log('OK: 11 küp açınımı (benzersiz, kapanan, karşılıklı yüzler ve zar), 3 küp olmayan şekil, 3 doldurma ekseni, kesir planları, 3 konu yerleşimi ve 3B katman modeli.');
