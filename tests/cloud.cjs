const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
// Fake Firestore: like the real one, set() throws at once on arrays nested directly in arrays.
const docs = new Map();
const nested = v => Array.isArray(v) ? v.some(x => Array.isArray(x) || nested(x)) : v && typeof v === 'object' && !v.__union ? Object.values(v).some(nested) : false;
const ref = path => ({
  collection: name => ({doc: id => ref(path + '/' + name + '/' + id), get: async () => [...docs].filter(([k]) => k.startsWith(path + '/' + name + '/') && k.split('/').length === path.split('/').length + 2).map(([k, v]) => ({id: k.split('/').pop(), data: () => v}))}),
  async get() { return {exists: docs.has(path), data: () => docs.get(path)}; },
  set(data, opts) {
    if (data.boom) throw new Error('invalid data');
    if (nested(data)) throw new Error('Nested arrays are not supported');
    const old = opts && opts.merge ? docs.get(path) || {} : {}, next = {...old};
    for (const [k, v] of Object.entries(data)) next[k] = v && v.__union ? [...(old[k] || []), ...v.__union] : v;
    docs.set(path, next); return Promise.resolve();
  },
  update(data) { if (!docs.has(path)) return Promise.reject(new Error('not-found')); docs.set(path, {...docs.get(path), ...data}); return Promise.resolve(); },
  delete() { docs.delete(path); return Promise.resolve(); }
});
// Toplu yazım: işlemler commit anında sırayla uygulanır.
const batch = () => { const ops = []; return {set: (r, d) => ops.push(() => r.set(d)), update: (r, d) => ops.push(() => r.update(d)), delete: r => ops.push(() => r.delete()), commit: async () => { for (const op of ops) await op(); }}; };
const firestore = () => ({enablePersistence: () => Promise.resolve(), batch, collection: name => ({doc: id => ref(name + '/' + id)})});
firestore.Timestamp = {fromMillis: ms => ({ms})};
firestore.FieldValue = {arrayUnion: (...items) => { if (items.some(nested)) throw new Error('Nested arrays are not supported'); return {__union: items}; }};
const timers = [];
const sandbox = {console, Promise, JSON, Object, Array, Date, setTimeout: f => timers.push(f), clearTimeout() {}, navigator: {onLine: true},
  firebase: {initializeApp() {}, auth: () => ({onAuthStateChanged: cb => cb({uid: 'u'})}), firestore}};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('assets/cloud.js', 'utf8'), sandbox);
const cloud = sandbox.MatCloud;
cloud.onAuth(() => {});
const flush = async () => { while (timers.length) timers.shift()(); await new Promise(r => setImmediate(r)); };

(async () => {
  // A drawn tournament (rounds is an array of arrays) is saved and comes back unchanged.
  const tournament = {id: 'abc', rounds: [[{ids: ['a', 'b'], scores: [2, 0], winner: 'a'}, {ids: ['c', 'd'], scores: [1, 2], winner: 'd'}], [{ids: ['a', 'd'], scores: [0, 0], winner: null}]], matrix: [[1, [2, 3]], []]};
  cloud.saveClass({id: 'k1', students: [{id: 'a', tags: ['x']}], tournament});
  await flush();
  assert.equal(cloud.status, 'saved');
  const {classes} = await cloud.loadAll();
  assert.deepEqual(JSON.parse(JSON.stringify(classes.k1.tournament)), tournament);
  assert.deepEqual(JSON.parse(JSON.stringify(classes.k1.students)), [{id: 'a', tags: ['x']}]);
  // A write Firestore rejects shows as an error instead of hanging on "saving".
  cloud.saveClass({id: 'k2', boom: true});
  await flush();
  assert.equal(cloud.status, 'error');
  // Log entries are appended to their own document, in order, with nested arrays packed.
  cloud.logTournament('k1', 'abc', {className: '7/B', practice: true}, {type: 'draw', matches: [['A', 'B'], ['C', 'D']]});
  cloud.logTournament('k1', 'abc', {className: '7/B', practice: true}, {type: 'champion', winner: 'A'});
  await flush();
  const log = docs.get('teachers/u/tournamentLogs/k1_abc');
  assert.equal(log.className, '7/B'); assert.equal(log.practice, true); assert.equal(log.tournamentId, 'abc');
  assert.deepEqual(log.events.map(e => e.type), ['draw', 'champion']);
  assert.deepEqual(JSON.parse(JSON.stringify(log.events[0].matches)), [{__list: ['A', 'B']}, {__list: ['C', 'D']}]);
  // Deleting a class moves it to the trash; it can be restored with its data intact.
  cloud.saveClass({id: 'k3', grade: 5, section: 'A', students: [{id: 's1', name: 'Ali', score: 7}], tournament});
  await flush();
  const entry = await cloud.trashClass({id: 'k3', grade: 5, section: 'A', students: [{id: 's1', name: 'Ali', score: 9}], tournament});
  assert.ok(!docs.has('teachers/u/classes/k3'));
  const t = docs.get('teachers/u/trash/k3');
  assert.equal(t.classId, 'k3'); assert.equal(t.expireAt.ms - t.deletedAt, 30 * 86400000);
  let bin = await cloud.loadTrash();
  assert.equal(bin.map(x => x.classId).join(), 'k3');
  assert.equal(bin[0].cls.students[0].score, 9);
  assert.deepEqual(JSON.parse(JSON.stringify(bin[0].cls.tournament)), tournament);
  await cloud.restoreClass(bin[0]);
  assert.equal(docs.get('teachers/u/classes/k3').students[0].score, 9);
  assert.ok(docs.get('teachers/u/trash/k3').restoredAt);
  assert.equal((await cloud.loadTrash()).length, 0);
  assert.equal(entry.classId, 'k3');
  // Entries older than 30 days are not offered for restore.
  docs.set('teachers/u/trash/old', {classId: 'old', deletedAt: Date.now() - 31 * 86400000, data: {id: 'old'}});
  assert.equal((await cloud.loadTrash()).length, 0);
  assert.equal(typeof cloud.deleteClass, 'undefined');
  console.log('cloud ok');
})().catch(e => { console.error(e); process.exit(1); });
