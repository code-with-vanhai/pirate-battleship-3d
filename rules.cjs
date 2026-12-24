const Battleship = (() => {
  'use strict';
  const SIZE = 8, AREA = SIZE ** 2, FLEET = Object.freeze([2, 2, 2, 3, 3, 4]);
  const UNKNOWN = 0, MISS = 1, HIT = 2, SUNK = 3;
  const within = (x, y) => Number.isInteger(x) && x >= 0 && x < SIZE && Number.isInteger(y) && y >= 0 && y < SIZE;
  const label = cell => `${'ABCDEFGH'[cell % SIZE]}${Math.floor(cell / SIZE) + 1}`;
  const row = cell => Math.floor(cell / SIZE);
  const pick = (items, rng) => items[Math.floor(rng() * items.length)];

  function cells({ id, x, y, vertical }) {
    const length = FLEET[id], dx = vertical ? 0 : 1, dy = vertical ? 1 : 0;
    if (!length || !within(x, y) || !within(x + dx * (length - 1), y + dy * (length - 1))) return [];
    return Array.from({ length }, (_, i) => (y + dy * i) * SIZE + x + dx * i);
  }

  function canPlace(fleet, ship) {
    const footprint = cells(ship);
    return footprint.length > 0 && !fleet.some(other => other.id !== ship.id && cells(other).some(cell => footprint.includes(cell)));
  }

  const placements = FLEET.map((_, id) => {
    const list = [];
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) for (const vertical of [false, true]) {
      const ship = { id, x, y, vertical };
      if (cells(ship).length) list.push(Object.freeze(ship));
    }
    return list;
  });

  function randomFleet(rng = Math.random) {
    const fleet = [];
    for (let id = FLEET.length - 1; id >= 0; id--) {
      const available = placements[id].filter(ship => canPlace(fleet, ship));
      // At length ≤ 3 there are at least 16 disjoint placements and ≤ 13 occupied cells.
      fleet.push({ ...pick(available, rng) });
    }
    return fleet.reverse();
  }

  function chooseShot(shots, rng = Math.random) {
    const scores = new Uint8Array(AREA);
    const unknown = [], parity = [];
    for (let cell = 0; cell < AREA; cell++) {
      if (shots[cell] !== UNKNOWN) continue;
      unknown.push(cell);
      const x = cell % SIZE, y = row(cell);
      if ((x + y) % 2 === 0) parity.push(cell);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!within(x+dx, y+dy) || shots[cell + dx + dy * SIZE] !== HIT) continue;
        scores[cell] += 1;
        if (within(x+2*dx, y+2*dy) && shots[cell + 2*(dx + dy*SIZE)] === HIT) scores[cell] += 4;
      }
    }
    const best = Math.max(...scores);
    return pick(best ? unknown.filter(cell => scores[cell] === best) : parity.length ? parity : unknown, rng);
  }

  class Board {
    #fleet;
    #owners = new Int8Array(AREA).fill(-1);
    #shots = new Uint8Array(AREA);
    #sunk = new Set();
    constructor(fleet) {
      if (fleet.length !== FLEET.length || new Set(fleet.map(ship => ship.id)).size !== FLEET.length || !fleet.every(ship => canPlace(fleet, ship))) {
        throw new RangeError('Invalid fleet');
      }
      this.#fleet = fleet.map(ship => ({ ...ship, cells: cells(ship) }));
      this.#fleet.forEach((ship, i) => ship.cells.forEach(cell => { this.#owners[cell] = i; }));
    }
    fire(cell) {
      if (!Number.isInteger(cell) || this.#shots[cell] !== UNKNOWN) return null;
      const owner = this.#owners[cell];
      if (owner < 0) {
        this.#shots[cell] = MISS;
        return { cell, state: MISS };
      }
      this.#shots[cell] = HIT;
      const ship = this.#fleet[owner];
      if (!ship.cells.every(c => this.#shots[c] === HIT)) return { cell, state: HIT };
      this.#sunk.add(ship.id);
      for (const c of ship.cells) this.#shots[c] = SUNK;
      return { cell, state: SUNK };
    }
    get shots() { return this.#shots.slice(); }
    get remaining() { return FLEET.length - this.#sunk.size; }
    view(reveal) {
      return { shots: this.shots, remaining: this.remaining, ships: this.#fleet.flatMap(({ cells: _, ...ship }) => {
        const sunk = this.#sunk.has(ship.id);
        return reveal || sunk ? [{ ...ship, sunk }] : [];
      }) };
    }
  }

  class Match {
    #own;
    #enemy;
    #turn = 'player';
    #winner = null;
    #rng;
    constructor(fleet, rng = Math.random) {
      this.#rng = rng;
      this.#own = new Board(fleet);
      this.#enemy = new Board(randomFleet(rng));
    }
    get turn() { return this.#turn; }
    get winner() { return this.#winner; }
    view(side, review = false) {
      return side === 'own' ? this.#own.view(true) : this.#enemy.view(review && this.#winner !== null);
    }
    #take(board, cell, next) {
      const event = board.fire(cell);
      if (!event) return null;
      if (!board.remaining) {
        this.#winner = this.#turn;
        this.#turn = null;
      } else this.#turn = next;
      return event;
    }
    playerShot(cell) {
      return this.#turn === 'player' ? this.#take(this.#enemy, cell, 'computer') : null;
    }
    computerShot() {
      // Only public shot history crosses the AI boundary, never any fleet data.
      return this.#turn === 'computer' ? this.#take(this.#own, chooseShot(this.#own.shots, this.#rng), 'player') : null;
    }
  }
  return Object.freeze({ SIZE, AREA, FLEET, UNKNOWN, MISS, HIT, SUNK, label, cells, canPlace, randomFleet, chooseShot, Match });
})();
if (typeof module !== 'undefined') module.exports = Battleship;
