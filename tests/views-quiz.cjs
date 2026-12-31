// 7. sınıf turnuvası · Görünümler bölümü: üretilen soruların doğruluğu ve turnuva akışı.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const src = n => fs.readFileSync('assets/' + n + '.js', 'utf8');

// ---- Üretici: cevapları yapı yüksekliklerinden bağımsız hesapla ----
const g = {}; vm.createContext(g); vm.runInContext(src('views-quiz'), g);
const V = g.MatViewsQuiz;
const sum = a => a.reduce((x, y) => x + y, 0);
function independent(h, dir) {
  const W = h.length, D = h[0].length;
  if (dir === 'top') return h.flat().filter(Boolean).length;
  if (dir === 'front' || dir === 'back') return sum(h.map(col => Math.max(...col)));
  return sum(Array.from({ length: D }, (_, z) => Math.max(...h.map(col => col[z]))));
}
let n = 0, tough = 0;
const kinds = {};
for (const format of ['choice', 'number']) for (let level = 1; level <= 8; level++) for (let i = 0; i < 150; i++) {
  const kind = V.KINDS[i % V.KINDS.length];
  const q = V.question(kind, level, format);
  n++; kinds[q.views] = (kinds[q.views] || 0) + 1;
  assert.equal(q.topic, 'm7-gorunumler');
  const h = q.heights, total = sum(h.flat());
  assert(total >= 3, 'yapı en az 3 küp');
  if (q.views === 'max') assert(q.scene.html.includes('vq-trio') && q.scene.html.includes('Sağdan'), 'üç görünüm verildi');
  else assert(q.scene.html.startsWith('<svg') && q.scene.html.includes('ÖN'), 'resimde ÖN işareti');
  if (level <= 4) assert(!['fill', 'max'].includes(q.views), 'zor türler yalnız üst seviyelerde');
  if (format === 'number') assert.notEqual(q.views, 'pick', 'sayı girişinde resimli şık sorusu çıkmaz');
  if (q.views !== 'max') {
    // Bakana doğru kuleler alçalır: her küp görünür ya da görünen bir küpün altındadır.
    const W = h.length, D = h[0].length, dx = q.fromLeft ? -1 : 1;
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      const nx = x + dx;
      if (nx >= 0 && nx < W) assert(h[x][z] >= h[nx][z], 'yana doğru alçalır');
      if (z + 1 < D) assert(h[x][z] >= h[x][z + 1], 'öne doğru alçalır');
    }
  }
  if (q.views === 'count') assert.equal(Number(q.answer), total);
  if (q.views === 'squares') assert.equal(Number(q.answer), independent(h, q.dir));
  if (q.views === 'fill') {
    const xs = h.map((c, x) => c.some(Boolean) ? x : null).filter(x => x !== null), zs = h[0].map((_, z) => h.some(c => c[z]) ? z : null).filter(z => z !== null);
    assert.equal(Number(q.answer), (Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...zs) - Math.min(...zs) + 1) * Math.max(...h.flat()) - total);
  }
  if (q.views === 'max') {
    // Kaba kuvvet: üç görünümü koruyan tüm yükseklik seçimlerinin en büyüğü, hücre başına min(önden, sağdan) olmalı.
    const F = h.map(c => Math.max(...c)), S = h[0].map((_, z) => Math.max(...h.map(c => c[z])));
    const m = h.map((c, x) => c.map((k, z) => k ? Math.min(F[x], S[z]) : 0));
    assert.deepEqual(m.map(c => Math.max(...c)), F, 'en büyük yapı önden görünümü korur');
    assert.deepEqual(m[0].map((_, z) => Math.max(...m.map(c => c[z]))), S, 'en büyük yapı sağdan görünümü korur');
    assert(h.every((c, x) => c.every((k, z) => k <= m[x][z])), 'gerçek yapı sınırın altında');
    assert.equal(Number(q.answer), sum(m.flat()));
  }
  if (level >= 7) tough++;
  if (q.views === 'pick') {
    assert.deepEqual([...q.choices], ['A', 'B', 'C', 'D']);
    const svgs = q.choices.map(c => q.choiceHtml[c]);
    assert.equal(new Set(svgs).size, 4, 'dört farklı görünüm');
    const cubes = []; h.forEach((col, x) => col.forEach((k, z) => { for (let y = 0; y < k; y++) cubes.push({ x, y, z }); }));
    assert.equal(q.choiceHtml[q.answer], V.viewSvg(V.viewCells(cubes, q.dir)), 'doğru şık gerçek görünüm');
    assert.equal(q.squares, independent(h, q.dir));
  }
  if (format === 'choice') {
    assert.equal(q.kind, 'mc'); assert.equal(q.choices.length, 4); assert.equal(new Set(q.choices).size, 4);
    assert(q.choices.includes(String(q.answer)));
    if (q.views !== 'pick') assert(q.choices.every(c => /^[1-9]\d*$/.test(c)), 'şıklar pozitif tam sayı');
  } else {
    assert.equal(q.kind, 'num'); assert(['kare', 'küp'].includes(q.unit));
  }
  const sol = V.solution(q);
  assert(sol.idea && sol.steps.length >= 2, 'adım adım çözüm var');
  assert(sol.steps.some(s => s.t.includes(String(q.views === 'pick' ? q.answer : Number(q.answer)))), 'çözüm cevabı söyler');
}
for (const k of V.KINDS) assert(kinds[k] > 0, k + ' türü üretildi');
// Prestij yapıları Keşif'tekilerden çok daha büyük.
const avg = L => { let t = 0; for (let i = 0; i < 200; i++) t += sum(V.question('count', L, 'number').heights.flat()); return t / 200; };
assert(avg(8) > avg(1) * 3, 'seviye yükseldikçe yapı büyür');

// ---- Turnuva akışı ----
const store = new Map(), localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)) };
function harness(count, topicIds) {
  let now = 0, data = null, serial = 0, markup = '';
  const timers = new Map(), inputs = {}, messages = { textContent: '' };
  const players = Array.from({ length: count }, (_, i) => ({ id: String(i + 1), name: 'Öğrenci ' + (i + 1) }));
  const host = { isConnected: true, querySelectorAll: () => [], querySelector: s => s.includes('data-answer') ? inputs[s.match(/"(\d+)"/)[1]] : messages };
  Object.defineProperty(host, 'innerHTML', { get: () => markup, set: html => {
    markup = html; Object.keys(inputs).forEach(k => delete inputs[k]);
    for (const m of html.matchAll(/<input[^>]*data-answer="(\d+)"[^>]*value="([^"]*)"[^>]*>/g)) inputs[m[1]] = { value: m[2], focus() {} };
  } });
  const sandbox = { window: null, localStorage, document: { addEventListener() {}, body: { classList: { toggle() {}, remove() {} } } }, performance: { now: () => now }, Date, Math, confirm: () => true,
    setInterval: f => { timers.set(++serial, f); return serial; }, clearInterval: i => timers.delete(i),
    MatAudio: { correct() {}, wrong() {}, fanfare() {} }, MatVisuals: { angleMarks: s => s }, MatGames: { shuffle: (_, a) => [...a].reverse() },
    MatLevelGen: { generate: (topic, level) => ({ kind: 'num', prompt: '2 + 2?', answer: 4, level, topic }) } };
  sandbox.window = sandbox; vm.createContext(sandbox);
  ['views-quiz', 'tournament-rules', 'tournament'].forEach(f => vm.runInContext(src(f), sandbox));
  const context = { get: () => data, save: t => { data = t; }, students: () => players, topics: () => topicIds.map((id, i) => ({ id, no: '0' + (i + 1), title: id })), practice: () => false, award() {} };
  const api = sandbox.MatTournament, R = sandbox.MatTournamentRules;
  const fields = config => {
    const el = { topicFrom: { value: topicIds[0] }, topicTo: { value: topicIds[0] } };
    for (const [key, c] of Object.entries(config)) {
      el['level_' + key] = { value: String(c.level) }; el['seconds_' + key] = { value: String(c.seconds) };
      el['format_' + key] = { value: c.format }; el['eye_' + key] = { checked: !!c.eye }; el['views_' + key] = { checked: !!c.views };
    }
    return el;
  };
  const start = changes => { api.mount(host, context); const config = R.defaults(count); for (const [k, c] of Object.entries(changes)) config[k] = { ...config[k], ...c }; host.onsubmit({ preventDefault() {}, target: { matches: s => s === '[data-setup]', reportValidity: () => true, elements: fields(config) } }); };
  const click = t => host.onclick({ target: { closest: s => s === '[data-t]' ? { dataset: { t } } : null } });
  const submit = (side, value) => { if (inputs[side]) inputs[side].value = value; host.onsubmit({ preventDefault() {}, target: { matches: s => s === '[data-side]', dataset: { side: String(side) } } }); };
  const draw = () => { for (let i = 0; i < 14; i++) [...timers.values()].forEach(f => f()); };
  return { get data() { return data; }, host, api, context, start, click, submit, draw, R };
}
// 5. sınıfta Görünümler seçeneği görünmez.
{ const h = harness(2, ['sum', 'diff']); h.api.mount(h.host, h.context); h.click('setup'); assert(!h.host.innerHTML.includes('views_'), '5. sınıfta görünümler yok'); }
// 7. sınıf: seçenek görünür; işaretli maçta yalnız görünüm soruları gelir, doğru cevap puan kazandırır.
{
  const h = harness(2, ['m7-tamsayilar', 'm7-gorunumler']); h.api.mount(h.host, h.context); h.click('setup');
  assert(h.host.innerHTML.includes('name="views_2"'), '7. sınıfta görünümler seçeneği var');
  h.start({ 2: { views: true, format: 'number', seconds: 60 } }); h.draw();
  assert.equal(h.data.settings['2'].views, true);
  h.click('question');
  assert(h.data.q.views && h.data.q.topic === 'm7-gorunumler', 'soru görünümler bölümünden');
  assert(h.host.innerHTML.includes('🧊 Görünümler'));
  h.submit(0, String(h.data.q.answer));
  assert.equal(h.data.rounds[0][0].scores[0], 1, 'doğru cevap puan aldı');
  // Seçenekli biçimde resimli şık da çıkabilir; şıklar resim olarak çizilir.
  let pics = 0;
  for (let run = 0; run < 40 && !pics; run++) {
    const c = harness(2, ['m7-gorunumler']); c.start({ 2: { views: true, format: 'choice', seconds: 60 } }); c.draw();
    for (let i = 0; i < 10 && c.data.stage !== 'champion'; i++) {
      c.click(c.data.stage === 'result' ? 'next' : 'question');
      if (c.data.stage !== 'question') continue;
      assert(c.data.q.views);
      if (c.data.q.views === 'pick') { pics++; assert(c.host.innerHTML.includes('class="tr-pic"')); }
      c.submit(0, String(c.data.q.answer));
    }
  }
  assert(pics > 0, 'resimli şık sorusu geldi');
  // Göz kararı da işaretliyse o kazanır; ikisi birlikte açılmaz.
  const e = harness(2, ['m7-gorunumler']); e.start({ 2: { views: true, eye: true } });
  assert.equal(e.data.settings['2'].views, false); assert.equal(e.data.settings['2'].eye, true);
}
console.log(`OK: ${n} görünüm sorusu (${Object.entries(kinds).map(([k, v]) => k + ' ' + v).join(', ')}); bağımsız cevap, görünürlük, dört farklı şık, çözüm adımları ve turnuva akışı doğrulandı.`);
