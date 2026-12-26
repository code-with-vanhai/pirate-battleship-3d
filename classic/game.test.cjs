const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runInNewContext } = require('node:vm');
const script = require('node:fs').readFileSync(require('node:path').join(__dirname, 'game.js'), 'utf8');
const rules = require('./rules.cjs');
const rng = (seed = 10) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);

function game() {
  const timers = new Map(); let timerId = 0, now = 0;
  class Node extends EventTarget {
    dataset = {}; children = []; attrs = new Map();
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    setAttribute(key, value) { this.attrs.set(key, value); }
    focus() {}
    setPointerCapture() {}
    click(detail = 1) { this.onclick({ detail }); }
    pointer(type, clientX, pointerId = 1) {
      this.dispatchEvent(Object.assign(new Event(type), { clientX, clientY: 0, pointerId, button: 0 }));
    }
  }
  class Media extends EventTarget { matches = true; }
  const nodes = new Map(), get = id => {
    if (!nodes.has(id)) nodes.set(id, new Node());
    return nodes.get(id);
  };
  const compact = new Media(), body = new Node(), canvas = new Node();
  const engine = runInNewContext(`${script}\ncreatePirateGame`, {
    document: { createElement: () => new Node(), body, addEventListener() {} },
    matchMedia: query => query.includes('width') ? compact : new Media(),
    addEventListener() {}, performance: { now: () => now },
    setTimeout(fn, ms) { timers.set(++timerId, { fn, at: now + ms }); return timerId; },
    clearTimeout: id => timers.delete(id)
  });
  const app = engine(get, { ...rules, Match: class extends rules.Match { constructor(fleet) { super(fleet, rng()); } } });
  let frame, presentation;
  app.attach({ canvas, cellAt: x => x >= 0 && x < 64 ? { side: 'own', cell: x } : null,
    update: state => { frame = state; }, fire: (side, event, done) => { presentation = done; }, reset() {}, preset() {} });
  const place = () => get('play').click();
  return {
    get, body, canvas, compact, place,
    start() { place(); get('random').click(); get('start').click(); },
    dragGhost() { return frame.ghost; },
    finishEffect() { presentation(); },
    flush() {
      while (timers.size) {
        const [id, { fn, at }] = [...timers].sort((a,b) => a[1].at-b[1].at)[0];
        timers.delete(id); now = at; fn();
      }
    }
  };
}

test('wide layout restores enemy aim and cancels the old minimap timeout', () => {
  const g = game(); g.start();
  g.get('cells').children[0].click();
  g.get('tab-own').click();
  g.compact.matches = false; g.compact.dispatchEvent(new Event('change'));
  assert.equal(g.body.dataset.board, 'enemy');
  assert.equal(g.get('fire').disabled, false);
  g.get('boat').click(); g.get('minimap').click(); g.get('high').click();
  assert.equal(g.body.dataset.board, 'enemy');
  g.get('boat').click(); g.get('minimap').click();
  g.compact.matches = true; g.compact.dispatchEvent(new Event('change'));
  g.get('tab-own').click(); g.flush();
  assert.equal(g.body.dataset.board, 'own');
});

test('capture loss clears the drag ghost and tray drag does not reselect its ship', () => {
  const g = game(); g.place();
  const [first, second] = g.get('fleet').children;
  first.pointer('pointerdown', 70); first.pointer('pointermove', 0);
  assert.equal(g.dragGhost().valid, true);
  first.pointer('lostpointercapture', 0); first.pointer('pointerup', 0);
  assert.equal(g.dragGhost(), null);
  assert.match(g.get('stats').textContent, /^0\/6/);
  first.pointer('pointerdown', 70); first.pointer('pointermove', 0); first.pointer('pointerup', 0); first.click();
  assert.equal(second.attrs.get('aria-pressed'), 'true');
  g.canvas.pointer('pointerdown', 0); g.canvas.pointer('pointermove', 16);
  assert.equal(g.dragGhost().valid, true);
  g.canvas.pointer('lostpointercapture', 16); g.canvas.pointer('pointerup', 16);
  assert.equal(g.dragGhost(), null);
  assert.equal(g.get('cells').children[0].dataset.occupied, 'true');
  first.click(0);
  assert.equal(first.attrs.get('aria-pressed'), 'true');
});

test('final result waits for the scene; replay clears fleet, shots and battle controls', () => {
  const g = game(); g.start();
  const targets = rules.randomFleet(rng()).flatMap(rules.cells);
  for (const c of targets) {
    g.get('cells').children[c].click(); g.get('fire').click(); g.flush();
  }
  assert.equal(g.body.dataset.phase, 'battle');
  assert.equal(g.get('result').hidden, true);
  assert.match(g.get('status').textContent, /CHÌM/);
  g.finishEffect();
  assert.equal(g.body.dataset.phase, 'result');
  g.get('replay').click();
  assert.equal(g.body.dataset.phase, 'placement');
  assert.equal(g.get('fire').hidden, true);
  assert.equal(g.get('battle-actions').hidden, true);
  assert.equal(g.get('result').hidden, true);
  assert.equal(g.get('report').hidden, false);
  assert.match(g.get('stats').textContent, /^0\/6/);
  assert(g.get('cells').children.every(cell => cell.dataset.mark === 0 && cell.dataset.occupied === 'false'));
});
