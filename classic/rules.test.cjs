const { test } = require('node:test');
const assert = require('node:assert/strict');
const editions = { classic: require('./rules.cjs'), main: require('../src/rules.cjs') };
function check(name, run) {
  for (const [edition, rules] of Object.entries(editions)) {
    test(`${edition}: ${name}`, () => run(rules));
  }
}
const rng = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);

check('placement rejects overlap, wrapping and off-board pieces but permits adjacency and moving a ship', ({ cells, canPlace, Match }) => {
  const a = { id: 0, x: 0, y: 0, vertical: false }, b = { ...a, id: 1 };
  assert.equal(canPlace([a], { ...b, x: 1 }), false);
  assert.equal(canPlace([a], { ...b, x: 2 }), true);
  assert.equal(canPlace([a], { ...a, vertical: true }), true);
  assert.equal(canPlace([], { ...b, x: 7 }), false);
  assert.equal(canPlace([], { ...b, x: -1 }), false);
  assert.equal(canPlace([], { ...b, y: 7, vertical: true }), false);
  assert.deepEqual(cells({ id: 5, x: 7, y: 4, vertical: true }), [39, 47, 55, 63]);
  assert.throws(() => new Match([a]), /Invalid fleet/);
});

check('random fleets fill 16 distinct in-bounds cells for every seed', ({ AREA, FLEET, cells, randomFleet }) => {
  for (const random of [() => 0, () => .99999, ...Array.from({ length: 40 }, (_, i) => rng(i))]) {
    const fleet = randomFleet(random), positions = fleet.flatMap(cells);
    assert.deepEqual(fleet.map(ship => cells(ship).length), FLEET);
    assert.equal(new Set(positions).size, 16);
    assert(positions.every(c => c >= 0 && c < AREA));
  }
});

check('AI extends aligned hits, cannot wrap rows, ignores sunk targets and never repeats', ({ AREA, UNKNOWN, MISS, HIT, SUNK, chooseShot }) => {
  const shots = new Uint8Array(AREA);
  shots.fill(MISS);
  shots[8] = HIT;
  shots[7] = shots[9] = UNKNOWN;
  assert.equal(chooseShot(shots, () => 0), 9);
  shots.fill(MISS);
  shots[19] = UNKNOWN; shots[26] = UNKNOWN; shots[27] = shots[28] = HIT; shots[29] = UNKNOWN;
  assert.equal(chooseShot(shots, () => 0), 26);
  assert.equal(chooseShot(shots, () => .9), 29);
  shots[27] = shots[28] = SUNK;
  shots[0] = UNKNOWN;
  assert.equal(chooseShot(shots, () => 0), 0);
  shots.fill(MISS);
  shots[1] = UNKNOWN;
  assert.equal(chooseShot(shots, () => 0), 1);
  shots[1] = MISS;
  assert.equal(chooseShot(shots, () => 0), undefined);
});

check('one shot per side, no bonus, hidden fleet revealed on sinks only; player can finish a match', ({ AREA, FLEET, MISS, HIT, SUNK, cells, randomFleet, Match }) => {
  const enemy = randomFleet(rng(32)), match = new Match(randomFleet(rng(11)), rng(32));
  assert.equal(match.computerShot(), null);
  assert.deepEqual(match.view('enemy', true).ships, []);
  assert.equal(match.playerShot(64), null);
  assert.equal(match.playerShot(-1), null);
  assert.equal(match.playerShot(1.5), null);
  const occupied = new Set(enemy.flatMap(cells));
  const miss = Array.from({ length: AREA }, (_, i) => i).find(c => !occupied.has(c));
  assert.equal(match.playerShot(miss).state, MISS);
  assert.equal(match.playerShot(miss), null);
  assert(match.computerShot());
  assert.equal(match.playerShot(miss), null);
  const computer = new Set();
  for (const [index, ship] of enemy.entries()) {
    const footprint = cells(ship);
    for (const [i, cell] of footprint.entries()) {
      const sunk = i === footprint.length - 1;
      assert.equal(match.playerShot(cell).state, sunk ? SUNK : HIT);
      assert.equal(match.playerShot(cell), null);
      assert.equal(match.view('enemy').remaining, FLEET.length - index - Number(sunk));
      assert.equal(match.view('enemy', true).ships.length, index + Number(sunk));
      if (sunk) assert(footprint.every(c => match.view('enemy').shots[c] === SUNK));
      if (!match.winner) {
        const shot = match.computerShot();
        assert(!computer.has(shot.cell));
        computer.add(shot.cell);
        assert.equal(match.computerShot(), null);
      }
    }
  }
  assert.equal(match.winner, 'player');
  assert.equal(match.turn, null);
  assert.equal(match.computerShot(), null);
  assert.equal(match.playerShot(miss), null);
});

check('computer wins against a player who misses; enemy review is opt-in after the result', ({ AREA, FLEET, MISS, cells, randomFleet, Match }) => {
  const enemyCells = new Set(randomFleet(rng(12)).flatMap(cells));
  const match = new Match(randomFleet(rng(2)), rng(12));
  for (let c = 0; c < AREA && match.turn; c++) if (!enemyCells.has(c)) {
    assert.equal(match.playerShot(c).state, MISS);
    assert(match.computerShot());
  }
  assert.equal(match.winner, 'computer');
  assert.equal(match.view('own').remaining, 0);
  assert.equal(match.view('enemy').ships.length, 0);
  assert.equal(match.view('enemy', true).ships.length, FLEET.length);
});
