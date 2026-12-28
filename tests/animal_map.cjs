/* Headless logic check for the animal map. Browser interactions are also covered in run.py. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const games = JSON.parse(fs.readFileSync(path.join(root, 'content/games.json')));
const items = JSON.parse(fs.readFileSync(path.join(root, 'content/items.json')));
const byId = Object.fromEntries(items.map(s => [s.id, { ...s, color: { hex: '#999' } }]));
const cfg = games.animals;
for (const [key, set] of Object.entries(cfg.sets)) {
  const actual = [...new Set(set.pages.flat().map(p => p[0]))].sort();
  assert.deepEqual(actual, [...games.puzzle.sets[key].items].sort());
  const im = fs.readFileSync(path.join(root, set.background));
  assert.equal(im.readUInt32BE(16), 941); assert.equal(im.readUInt32BE(20), 1672);
}
const classes = () => {
  const c = new Set();
  return { add: k => c.add(k), remove: k => c.delete(k), contains: k => c.has(k) };
};
const fake = () => ({
  classList: classes(), style: { setProperty() {}, removeProperty() {} },
  dataset: {}, isConnected: true, innerHTML: '', listeners: {},
  addEventListener(e, fn) { this.listeners[e] = fn; }
});
const body = fake(), view = fake(), map = fake(), animals = fake(), next = fake();
const nodes = { '.at-map': map, '.at-animals': animals, '.at-next': next };
view.querySelector = s => nodes[s];
const spoken = [], calls = [], pending = [];
const K = {
  content: { games, sounds: { ...Object.fromEntries(items.filter(i => i.call).map(i => [i.call, true])) } },
  assets: { items: ids => ids.map(i => byId[i]), item: i => byId[i] },
  art: { piece: s => s.id, esc: s => String(s), icon: () => '', svg: () => '' },
  audio: { play: n => calls.push(n), stopVoice() {} },
  ui: { ICON: { next: () => '' }, sparks() {} },
  voice: { item: s => { spoken.push(s.id); return new Promise(resolve => pending.push(resolve)); } },
  games: {}
};
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/games/animals.js'), 'utf8'), { window: { Kid: K }, document: { body } });
const game = K.games.animals;
const tick = () => new Promise(resolve => setImmediate(resolve));
(async () => {
  assert.equal(game.choices().length, 6);
  assert.equal(game.voices().length, 72);
  for (const mode of cfg.setOrder) {
    const session = game.mount(view, { mode });
    assert.equal(session.state().mode, mode);
    for (const page of cfg.sets[mode].pages) {
      const actual = [...animals.innerHTML.matchAll(/data-id="([^"]+)"/g)].map(v => v[1]);
      assert.deepEqual(actual, page.map(p => p[0]));
      next.listeners.click();
    }
    assert.equal(session.state().page, 0); session.unmount();
    assert(!view.classList.contains('at-map-view'));
  }
  const session = game.mount(view, { mode: 'animal' });
  function tap(id) { const b = fake(); b.dataset.id = id; animals.listeners.click({ target: { closest: () => b } }); return b; }
  tap('cow'); tap('pig');
  assert.deepEqual(spoken, ['cow', 'pig']);
  pending.shift()(); await tick();
  assert.equal(calls.length, 0, 'interrupted cow must not play a stale call');
  pending.shift()(); await tick();
  assert.deepEqual(calls, [byId.pig.call]);
  tap('dog'); next.listeners.click(); pending.shift()(); await tick();
  assert.equal(calls.length, 1, 'previous page must not play a stale call');
  const saved = session.state(); session.unmount();
  const back = game.mount(view, { restore: saved });
  assert.equal(back.state().page, 1);
  back.unmount();
  assert(!body.classList.contains('at-exploring'));
  console.log('animal map logic: 6 themes, 72 items, all pages, sound interruption, restore and cleanup passed');
})().catch(err => { console.error(err); process.exitCode = 1; });
