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
  delete() { docs.delete(path); return Promise.resolve(); }
});
const firestore = () => ({enablePersistence: () => Promise.resolve(), collection: name => ({doc: id => ref(name + '/' + id)})});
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
  console.log('cloud ok');
})().catch(e => { console.error(e); process.exit(1); });
