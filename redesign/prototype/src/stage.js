/* ---------- Stage: scene, camera shots, fleets, shot choreography. It is told what happened and shows it; it never sees a hidden enemy ship ---------- */
const MARK = { NONE: 0, MISS: 1, HIT: 2, SUNK: 3 };
class Stage {
  constructor(canvas, { compact = false, reduced = false, manual = false } = {}) {
    Object.assign(this, { canvas, compact, reduced, manual, phase: 'intro', view: 'high', side: 'enemy', weather: 'sun', review: false, time: 0, timers: [], tweens: [], ships: { own: new Map(), enemy: new Map() }, boards: null, solo: false, sound: () => { }, onFrame: null, orbit: { yaw: 0, pitch: 0, zoom: 1 }, turn: 0, flash: 0, nextBolt: 6, geo: {}, active: 'enemy', win: false });
    const gl = this.gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.autoClear = false; this.scene = new T.Scene(); this.rig = new Rig(); this.cap = compact ? 2 : 1.75; this.ratio = Math.min(devicePixelRatio || 1, this.cap); this.slow = 0;
  }
  /* Heavy work is split into steps so a loading screen can breathe between them. */
  async build(tick = async () => { }) {
    const { scene, gl, compact } = this, low = compact; U.uNoise.value = noiseTexture(); S.uNormal.value = normalTexture(); await tick(.12); U.uDepth.value = depthTexture(); await tick(.32); this.world = buildWorld(scene, low); await tick(.72);
    this.sky = buildSky(gl, scene, low); scene.add(seaMesh(low)); this.shadow = new Shadow(low ? 1024 : 2048); /* the first pass also turns the depth texture into a comparison sampler */ this.shadow.render(gl, scene, 0, 0, 5, 5); this.rain = rainMesh(); scene.add(this.rain); this.cloth = clothAtlas(); this.badge = badgeTexture();
    this.cells = new Uint8Array(16 * 8 * 4); const data = f => { const t = new T.DataTexture(this.cells, 16, 8, T.RGBAFormat); t.magFilter = t.minFilter = f; t.needsUpdate = true; return t; }; S.uCells.value = data(T.NearestFilter); S.uGlowMap.value = data(T.LinearFilter);
    const side = this.side0 = compact ? .36 : .62, end = .62, plaques = this.plaques = labelAtlas("'Hai Tac'"); this.docks = [0, 1].map(foe => { const { geometry, flags, lamps } = dockGeometry(!!foe, side, end), g = new T.Group(), m = new T.Mesh(geometry, toon({ uAtlas: { value: this.cloth } }, { side: T.DoubleSide })), fl = new T.Mesh(flags, m.material); for (const q of [m, fl]) { q.layers.enable(1); q.frustumCulled = false; } const bx = foe ? BOARD_X : -BOARD_X, labels = labelMesh(plaques, side, end, compact), floats = floatsMesh(low), glow = lampGlows(lamps.map(([x, y, z]) => [x + bx, y, z])); floats.position.x = bx; g.add(m, labels, fl); g.position.x = bx; g.userData = { rise: 0, want: 0, labels, floats, glow, flags: fl }; scene.add(g, floats, glow); return g; });
    this.xray = xrayMesh(); this.ret = reticle(); scene.add(this.xray, this.ret);
    const inst = (g, n) => { const m = new T.InstancedMesh(g, toon(), n); m.count = 0; m.frustumCulled = false; m.layers.enable(1); scene.add(m); return m; }; this.buoys = inst(buoyGeometry(), 128); this.junk = inst(wreckageGeometry(), 64);
    SHIPS.forEach(({ len }, id) => { this.geo[`w${id}`] = shipGeometry(id, false, false, true); this.geo[`wf${len}`] ??= shipGeometry(id, true, false, true); }); this.foam = { mat: foamMaterial(), 2: foamRing(2), 3: foamRing(3), 4: foamRing(4) }; this.fx = new Effects(scene, low); this.fx.shake = k => { if (!this.reduced) this.rig.shake = Math.max(this.rig.shake, k); }; this.shell = new T.Mesh(new Build().add(new T.IcosahedronGeometry(.105, 2), lin(0x2a2f3a), mtx(), { mat: 4 }).geometry(), toon()); this.shell.visible = false; this.shell.layers.enable(1); scene.add(this.shell);
    await tick(.84); this.hero = this.makeHero(); this.deck = new Deck(compact); this.thumbs = SHIPS.map((_, id) => [this.thumb(id, false), this.thumb(id, true)]); await tick(.96);
    applyWeather(WEATHER.gold, WEATHER.gold, 1); this.resize(); this.show(0); this.frame(0); if (!this.manual) this.loop(); await tick(1);
  }

  /* ---- clock: everything timed runs on the stage clock, so a test can step it ---- */
  wait(ms) { return new Promise(r => this.timers.push({ at: this.time + ms / 1000, r })); }
  tween(ms, fn) { return new Promise(r => { if (!ms) { fn(1); r(); } else this.tweens.push({ t: 0, d: ms / 1000, fn, r }); }); }
  loop() {
    let last = 0; const run = now => { if (!this.live) return; this.raf = requestAnimationFrame(run); const dt = last ? Math.min(.05, (now - last) / 1000) : .016; if (last) this.govern(now - last); last = now; this.frame(dt); };
    const set = () => { const on = !document.hidden; if (on === !!this.live) return; this.live = on; last = 0; if (on) this.raf = requestAnimationFrame(run); else cancelAnimationFrame(this.raf); }; document.addEventListener('visibilitychange', set); set();
  }
  /* Resolution, never effects, is what gives way on a slow machine: down to 1 device pixel per CSS pixel. */
  govern(ms) { this.slow = ms > 25 && ms < 400 ? this.slow + 1 : Math.max(0, this.slow - 2); if (this.slow > 50 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - .25); this.slow = 0; this.resize(); } }
  resize() { const W = this.W = this.canvas.clientWidth || innerWidth, H = this.H = this.canvas.clientHeight || innerHeight; this.gl.setPixelRatio(this.ratio); this.gl.setSize(W, H, false); this.rain.material.uniforms.uAsp.value = W / H; if (this.phase) this.rig.go(this.shot(), 0); }

  /* ---- camera shots ---- */
  shot() {
    const { W, H, compact, phase, view, orbit: o } = this, foe = this.side === 'enemy', x = foe ? BOARD_X : -BOARD_X, base = { x, y: 0, z: 0, yaw: 0, pitch: .98, fov: 30, zoom: 1, hw: 4.72, hd: 4.72, hy: .2, l: 0, r: 0, t: 0, b: 0, hz: .64, eye: 1.5, dist: 0, tall: .62, lip: .35, roll: 5.2 }; 
    /* Pitch range open to the user. Ships must never hide a cell: intact rigs are built for 0.95 rad (see DIM and shipFrame), wrecks for the deck's 0.46. Zooming in steepens the floor a little. */
    let lo = .95 + Math.max(0, 1 - o.zoom) * .35, hi = 1.42; const boat = view === 'boat' && !this.review;
    let s; const land = phase === 'result' && !this.review, side = clamp((W - 900) / 10000, .008, .03);   // small windows trade scenery for cell size
    if (phase === 'intro' || land) s = compact ? { ...base, x: land ? 1.2 : 1.35, y: land ? 1.6 : 1.55, z: -2, pitch: .055, fov: 46, dist: 11.2, hz: 2, t: land ? 0 : 40, b: land ? 330 : 120 } : { ...base, x: land ? 1.9 : -.35, y: 1.45, z: -2, yaw: land ? -.13 : -.10, pitch: .055, fov: 40, dist: 10.4, hz: 2 }, lo = -.10, hi = .30;
    else if (phase === 'placement') s = compact ? { ...base, x: -BOARD_X, pitch: 1.13, fov: 14, hw: 4, hd: 4, l: 9, r: 9, t: 112, b: 316 + Math.max(0, W - 360) * .05, hz: .74, tall: .46, lip: 1 } : { ...base, x: -BOARD_X, pitch: 1.0, l: W * .035, r: Math.min(480, W * .35), t: H * .165, b: H * .105, hz: .76 };
    else if (compact) s = boat && foe ? { ...base, pitch: .93, fov: 14, hw: 4, hd: 4, l: 8, r: 8, t: 188, b: 262 + Math.max(0, W - 360) * .11, hz: .55, tall: .42, lip: .74, roll: 2.6, eye: .8 } : { ...base, pitch: 1.12, fov: 14, hw: 4, hd: 4, l: 9, r: 9, t: 196, b: 186, hz: .55, tall: .36, lip: .74, roll: 2.6, eye: .8 };
    else s = boat ? { ...base, x: BOARD_X, z: .1, pitch: .46, fov: 44, l: W * .14, r: W * .14, t: H * .33, b: H * .245, hz: .50, tall: .9 } : { ...base, x: 0, hw: 9.86, l: W * side, r: W * side, t: H * clamp(H / 2550, .235, .285), b: H * .128 };
    if (compact && (phase === 'battle' || this.review)) s.hd += .64 * Math.abs(Math.sin(o.yaw));   // a quarter turn brings the letter plaques to the sides of the screen
    if (boat && phase === 'battle' && foe) lo = .46; o.pitch = clamp(o.pitch, lo - s.pitch, hi - s.pitch); s.yaw += o.yaw; s.pitch += o.pitch; s.zoom = o.zoom; return s;
  }
  /* Which boards stand in the water. A phone frames one board and the sea folds behind it. The other waits off screen, so the pan between them stays continuous,
     but once the camera turns (solo) it would hang in the sky, so it goes. */
  stand(snap) {
    const battle = this.phase === 'battle', foe = battle || this.review, own = this.phase === 'placement' || this.review || (battle && (this.compact || this.view !== 'boat'));
    [own, foe].forEach((on, i) => { const q = this.docks[i].userData; q.want = +(on && !(this.solo && this.side !== ['own', 'enemy'][i])); if (snap || this.solo) q.rise = q.want; });
  }
  sees(side) { return this.docks[+(side === 'enemy')].userData.want > 0; }
  show(ms = 700) {
    this.stand(!ms); if (this.solo) ms = 0;   /* with the camera turned, switching boards is a cut */ this.rig.go(this.shot(), this.reduced ? Math.min(ms, 150) : ms); this.hero.group.visible = this.phase === 'intro' || (this.phase === 'result' && !this.review); this.refresh(); }
  set(next, ms = 700) { const was = this.phase; Object.assign(this, next); if (next.phase && next.phase !== was || 'review' in next) this.resetOrbit(false); this.setWeather(this.weather, ms ? 1500 : 0); this.show(ms); }
  /* The window was dragged across the phone breakpoint: plaques and deck depend on the layout, everything else is framing. */
  relayout(compact) { if (compact === this.compact) return; this.compact = compact; this.deck = new Deck(compact); for (const d of this.docks) { const o = d.userData.labels, n = d.userData.labels = labelMesh(this.plaques, this.side0, .62, compact); d.remove(o); d.add(n); o.geometry.dispose(); o.material.dispose(); } }
  /* A program that did not link would leave black holes in the scene; better to say so. */
  check() { const bad = this.gl.info.programs.find(p => p.diagnostics?.runnable === false); if (bad) throw new Error(`Shader did not link: ${bad.diagnostics.programLog || 'no log'}`); }
  resetOrbit(go = true) { this.orbit = { yaw: 0, pitch: 0, zoom: 1 }; if (go) this.rig.go(this.shot(), this.reduced ? 150 : 450); }
  orbitBy(dx, dy) { const o = this.orbit; o.yaw -= dx * .0062; o.pitch += dy * .0045; this.follow(); }
  zoomBy(k) { this.orbit.zoom = clamp(this.orbit.zoom * k, .55, 1.22); this.follow(); }
  follow() { this.rig.tw = null; const s = this.shot(); this.rig.goal = { ...this.rig.goal, ...s }; }
  get moved() { const o = this.orbit; return Math.abs(Math.sin(o.yaw / 2)) > .02 || Math.abs(o.pitch) > .03 || Math.abs(o.zoom - 1) > .03; }

  /* ---- weather ---- */
  /* Screens with their own light: a golden-hour intro (while the pick is Nang), dusk for a win, a storm for a loss. */
  get key() { return this.phase === 'result' && !this.review ? (this.win ? 'dusk' : 'storm') : this.phase === 'intro' && this.weather === 'sun' ? 'gold' : this.weather; }
  setWeather(name, ms = 1500) { this.weather = name; const to = WEATHER[this.key]; if (this.wTo === to && ms) return; this.wTo = to; const from = snapshotWeather(), id = this.wId = (this.wId ?? 0) + 1; this.tween(ms, t => { if (id === this.wId) applyWeather(from, to, t * t * (3 - 2 * t)); }); this.nextBolt = this.time + 2.2; }
  bolt() { const m = this.sky.bolt, a = this.rig.now.yaw + (Math.random() - .5) * .7, p = m.geometry.attributes.aPos; m.material.uniforms.uTex.value.dispose(); m.material.uniforms.uTex.value = boltTexture(Math.floor(Math.random() * 1e6)); p.setXYZW(0, -Math.sin(a) * 150, 24, -Math.cos(a) * 150, 0); p.needsUpdate = true; this.flash = 1; this.sound('thunder'); }

  /* ---- fleets ---- */
  makeShip(id, foe) {
    const len = SHIPS[id].len, key = foe ? `f${len}` : id, geo = this.geo[key] ??= shipGeometry(id, foe), mesh = new T.Mesh(geo, toon({ uAtlas: { value: this.cloth } }, { side: T.DoubleSide })), group = new T.Group(), ring = new T.Mesh(this.foam[len], this.foam.mat); mesh.layers.enable(1); mesh.frustumCulled = ring.frustumCulled = false; ring.renderOrder = 2; group.add(mesh, ring); group.rotation.order = 'YXZ'; this.scene.add(group);
    return { id, foe, len, mesh, ring, group, u: mesh.material.uniforms, at: V3(0, 0, 0), yaw: 0, lift: 0, up: 0, sink: 0, soot: 0, phase: id * 1.7, extra: [] };
  }
  static spot(foe, { id, x, y, vertical }) { const n = SHIPS[id].len, bx = (foe ? BOARD_X : -BOARD_X) - HALF; return [bx + x + (vertical ? .5 : n / 2), -HALF + y + (vertical ? n / 2 : .5), vertical ? -Math.PI / 2 : 0]; }
  place(o, ship, jump) { const [x, z, yaw] = Stage.spot(o.foe, ship); o.at.set(x, 0, z); o.yaw = yaw; o.data = ship; if (jump) { o.group.position.copy(o.at); o.group.rotation.y = yaw; } }
  drop(side, id) { const o = this.ships[side].get(id); if (!o) return; this.scene.remove(o.group, ...o.extra); o.mesh.material.dispose(); o.extra.forEach(e => { e.material?.dispose(); if (e.isMesh) e.geometry.dispose(); }); this.ships[side].delete(id); }
  /* Placement fleet: list of {id,x,y,vertical}. */
  setFleet(list, jump = false) { const map = this.ships.own; for (const id of [...map.keys()]) if (!list.some(s => s.id === id)) this.drop('own', id); for (const s of list) { let o = map.get(s.id), fresh = !o; if (fresh) map.set(s.id, o = this.makeShip(s.id, false)); this.place(o, s, fresh || jump); if (fresh && !jump) { o.up = o.lift = 1.1; } o.lift = 0; } }
  /* The ship being dragged or previewed: {ship, ok} or null. */
  setGhost(g) {
    if (!g && !this.ghost) return; if (this.ghost && (!g || g.ship.id !== this.ghost.id || g.ship.vertical !== this.ghost.data.vertical)) { this.scene.remove(this.ghost.group, ...this.ghost.extra); this.ghost.mesh.material.dispose(); this.ghost.extra[0].geometry.dispose(); this.ghost = null; }
    const real = g && this.ships.own.get(g.ship.id), see = this.sees('own'); for (const o of this.ships.own.values()) o.group.visible = see && o !== real; if (!g) return;
    let o = this.ghost; const fresh = !o; if (fresh) { o = this.ghost = this.makeShip(g.ship.id, false); o.ring.visible = false; const line = outlineMesh(o.len, g.ship.vertical); line.userData.u.uDash.value = 0; line.userData.u.uFill.value = .34; o.extra.push(line); this.scene.add(line); o.lift = .42; }
    this.place(o, g.ship, fresh); const u = o.extra[0].userData.u; u.uCol.value.set(g.ok ? 0x57e39a : 0xff4a3a); o.u.uFlat.value.set(g.ok ? .2 : 1, g.ok ? 1 : .12, g.ok ? .55 : .08, g.ok ? .10 : .42); o.extra[0].position.set(o.at.x, .055, o.at.z);
  }
  /* Boards as the rules expose them: {own|enemy: {shots, ships:[{..,sunk}]}}. Enemy ships only ever arrive here once sunk (or in review). null ends the match: a shell in the air and everything timed for it goes too. */
  setBoards(boards, { instant = false } = {}) {
    this.boards = boards; if (!boards) { for (const side of ['own', 'enemy']) for (const id of [...this.ships[side].keys()]) this.drop(side, id); this.timers.length = this.tweens.length = 0; this.shell.visible = false; this.fx.clear(); this.refresh(); return; }
    for (const side of ['own', 'enemy']) { const foe = side === 'enemy', map = this.ships[side], seen = new Set(); for (const s of boards[side].ships) { seen.add(s.id); let o = map.get(s.id); if (!o) { map.set(s.id, o = this.makeShip(s.id, foe)); this.place(o, s, true); o.u.uAlpha.value = 1; } const cells = shipCells(s), hits = cells.filter(c => boards[side].shots[c] >= MARK.HIT).length; o.soot = Math.min(.5, hits / o.len * .45); if (s.sunk && !o.sunk) { o.sunk = true; o.sinkTo = 1; if (instant) o.sink = 1; this.markWreck(o, s, instant); } } for (const id of [...map.keys()]) if (!seen.has(id)) this.drop(side, id); }
    this.refresh();
  }
  markWreck(o, s, instant) { const line = outlineMesh(o.len, s.vertical), spr = new T.Sprite(new T.SpriteMaterial({ map: this.badge, depthTest: false, transparent: true })); line.position.set(o.at.x, .055, o.at.z); spr.position.set(o.at.x, .36, o.at.z); spr.renderOrder = 45; o.extra = [line, spr]; o.born = instant ? -9 : this.time + .9; o.ring.visible = false; this.scene.add(line, spr); }
  /* Rebuild what sits on the water from the boards and what the current shot can see. */
  refresh() {
    const see = foe => this.docks[+foe].userData.want > 0, d = this.cells; d.fill(0); this.ret.visible = !!this.ret.userData.live && see(true); let n = 0, j = 0; const keep = new Set();
    for (const side of ['own', 'enemy']) { const foe = side === 'enemy', on = see(foe); for (const o of this.ships[side].values()) { o.group.visible = on; o.extra.forEach(e => { e.visible = on; }); } if (!this.boards || !on) continue;
      this.boards[side].shots.forEach((m, c) => { const k = ((c >> 3) * 16 + c % 8 + (foe ? 8 : 0)) * 4, x = cellX(foe, c), z = cellZ(c), key = side + c; if (m === MARK.MISS) { d[k] = 255; this.buoys.setMatrixAt(n++, mtx(x, 0, z, 0, c)); } else if (m === MARK.HIT) { d[k + 1] = 255; keep.add(key); if (foe) this.junk.setMatrixAt(j++, mtx(x, 0, z, 0, (c * 1.7) % 1 - .5)); this.fx.burn(key, [x, foe ? .06 : .24, z], foe ? 1 : .86); } else if (m === MARK.SUNK) d[k + 2] = 255; }); }
    for (const key of [...this.fx.fires.keys()]) if (!keep.has(key) && !key.startsWith('hero')) this.fx.douse(key); this.buoys.count = n; this.junk.count = j; this.buoys.instanceMatrix.needsUpdate = this.junk.instanceMatrix.needsUpdate = true; S.uCells.value.needsUpdate = S.uGlowMap.value.needsUpdate = true;
  }
  aim(cell) { this.sel = cell; const r = this.ret, on = cell !== null && cell !== undefined && this.phase === 'battle'; r.visible = on && this.docks[1].userData.want > 0; S.uSel.value.set(on ? cell % 8 : 0, on ? cell >> 3 : 0, on ? 1 : -1, 1); if (on) { this.retAt = V3(cellX(true, cell), 0, cellZ(cell)); if (!r.userData.live) r.position.copy(this.retAt); } r.userData.live = on; }
  hover(side, cell) { S.uHov.value.set(cell % 8 || 0, cell >> 3 || 0, side ? +(side === 'enemy') : -1, 1); }

  /* ---- a shot, from muzzle to aftermath. commit() is called at impact, when the board state changes ---- */
  async shoot(by, cell, state, commit) {
    const foe = by === 'own', to = [cellX(foe, cell), .1, cellZ(cell)], boat = this.view === 'boat' && this.rig && !(this.compact && this.side === 'own'); let from;
    if (foe && boat) { const c = this.rig.cam, f = V3(0, -.42, -1).transformDirection(c.matrixWorld); from = c.position.clone().addScaledVector(f, c.position.y / Math.max(.2, -f.y) * .55).toArray(); this.deck.fire(); this.fx.light([from[0], 1, from[2]], .4); }
    else if (foe) { let best = 1e9; from = [-BOARD_X + 3, .3, 0]; for (const o of this.ships.own.values()) if (!o.sunk) { const q = Math.hypot(o.at.x - to[0], o.at.z - to[2]); if (q < best) { best = q; from = [o.at.x, .30, o.at.z]; } } }
    else from = [BOARD_X + 3.6, 1.1, -11.5];                                   // always the same point beyond the enemy dock, so a trajectory gives nothing away
    const dx = to[0] - from[0], dz = to[2] - from[2], L = Math.hypot(dx, dz) || 1; if (!boat && foe) this.fx.muzzle([from[0] + dx / L * .34, .34, from[2] + dz / L * .34], [dx / L, dz / L]); this.sound('cannon');
    let puff = 0; const apex = .8 + L * .17; this.shell.visible = true; const ms = this.reduced ? 380 : 560 + L * 26;
    await this.tween(ms, t => { const p = [from[0] + dx * t, from[1] + (to[1] - from[1]) * t + apex * 4 * t * (1 - t), from[2] + dz * t]; this.shell.position.set(...p); if ((puff += 1) % 2 === 0) this.fx.s.add({ k: FX.SMOKE, p, s: .085, e: .02, life: .42, c: [.9, .88, .88], a: .8, rot: t * 9 }); }); this.shell.visible = false;
    if (state === MARK.MISS) { this.fx.splash(to); this.sound('splash'); commit(); await this.wait(850); return; }
    this.fx.explode(to, 1); this.sound('hit'); const before = new Set(this.boards ? this.boards[foe ? 'enemy' : 'own'].ships.filter(s => s.sunk).map(s => s.id) : []); commit();
    if (state !== MARK.SUNK) { await this.wait(950); return; }
    const s = this.boards[foe ? 'enemy' : 'own'].ships.find(q => q.sunk && !before.has(q.id)); if (!s) return;   // the player asked to leave while the shell flew, so commit() published nothing
    const cells = shipCells(s), [x, z] = Stage.spot(foe, s), rest = cells.filter(c => c !== cell); await this.wait(140);
    for (const c of rest) { this.fx.explode([cellX(foe, c), .1, cellZ(c)], .82); this.sound('hit'); await this.wait(170); } this.sound('sink'); this.fx.bubbles([x, 0, z], SHIPS[s.id].len, s.vertical); await this.wait(1250);
  }

  /* ---- intro and result flagship ---- */
  makeHero() {
    const g = new T.Group(), m = new T.Mesh(shipGeometry(5, false, true), toon({ uAtlas: { value: this.cloth } }, { side: T.DoubleSide })); m.layers.enable(1); m.frustumCulled = false; g.add(m); g.rotation.order = 'YXZ'; this.scene.add(g);
    const ring = new T.Mesh(foamRing('hero'), this.foam.mat); ring.frustumCulled = false; ring.renderOrder = 2; this.scene.add(ring); const glow = lampGlows([[0, 0, 0], [0, 0, 0]]); this.scene.add(glow); return { group: g, mesh: m, ring, glow, u: m.material.uniforms };
  }
  heroFrame(t) {
    const { hero: h, phase, compact } = this, on = h.group.visible; h.glow.visible = h.ring.visible = on; if (!on) { for (let k = 0; k < 4; k++) this.fx.douse(`hero${k}`); return; } const lost = phase === 'result' && !this.win, land = phase === 'result', s = 1.62, x = land ? (compact ? 1.2 : -1.2) : compact ? 1.45 : 3.2, z = -2.2, w = U.uWave.value;
    h.group.position.set(x, (lost ? -.92 : -.06) + swellAt(x, z, U.uTime.value) * w * .9, z); h.group.rotation.set((lost ? .34 : 0) + Math.sin(t * .83) * .030 * (1 + w * 3), land ? (lost ? -2.5 : -.62) : -2.42, (lost ? .30 : 0) + Math.sin(t * .67 + 1) * .022 * (1 + w * 3)); h.group.scale.setScalar(s); h.ring.position.set(x, 0, z); h.ring.rotation.y = h.group.rotation.y; h.ring.scale.set(s, 1, s); h.ring.visible = h.glow.visible = !lost; h.u.uChar.value = lost ? .62 : 0; h.group.updateMatrixWorld();
    const p = h.glow.geometry.attributes.aPos; [[-1.62, 1.05, 0], [-1.55, .55, 0]].forEach((q, k) => { const v = V3(...q).applyMatrix4(h.group.matrixWorld); p.setXYZW(k, v.x, v.y, v.z, 0); }); p.needsUpdate = true;
    if (lost) [[.62, .52, .22], [.10, .60, -.12], [-.30, .66, .20], [-.95, .86, .10]].forEach((q, k) => { if (!this.fx.fires.has(`hero${k}`)) this.fx.burn(`hero${k}`, V3(...q).applyMatrix4(h.group.matrixWorld).toArray(), 1.35 + (k % 2) * .35); });
    if (land && this.win && !this.reduced && t > (this.nextFire ?? 0)) { this.nextFire = t + .26 + Math.random() * .42; const col = [[1, .72, .2], [1, .32, .25], [.35, .85, 1], [.6, 1, .5], [1, .5, .9]][Math.floor(Math.random() * 5)]; this.fx.firework([x + (compact ? 0 : 2.6) + (Math.random() - .5) * (compact ? 6 : 13), 3.7 + Math.random() * 1.9, z - 5 - Math.random() * 4], col); this.sound('firework'); }
  }
  /* A ship portrait for the HUD, rendered once from the real model. */
  thumb(id, foe) {
    const W = 480, H = 300, rt = this.rt ??= new T.WebGLRenderTarget(W, H), sc = new T.Scene(), key = foe ? `f${SHIPS[id].len}` : id, m = new T.Mesh(this.geo[key] ??= shipGeometry(id, foe), toon({ uAtlas: { value: this.cloth } }, { side: T.DoubleSide })), n = SHIPS[id].len, cam = new T.PerspectiveCamera(20, W / H, .1, 60); m.rotation.y = -.42; sc.add(m);
    const d = 3.1 + n * 1.25; cam.position.set(0, .46 + d * .30, d); cam.lookAt(.02, .40, 0); cam.updateMatrixWorld(); applyWeather(WEATHER.sun, WEATHER.sun, 1); U.uBend.value.z = 0; U.uShadowOn.value = 0; U.uCam.value.copy(cam.position); U.uBendC.value.set(0, 0); const gl = this.gl, col = new T.Color(), old = gl.getClearColor(col).clone(), oa = gl.getClearAlpha(); gl.setRenderTarget(rt); gl.setClearColor(0, 0); gl.clear(); gl.render(sc, cam); const px = new Uint8Array(W * H * 4); gl.readRenderTargetPixels(rt, 0, 0, W, H, px); gl.setRenderTarget(null); gl.setClearColor(old, oa); U.uShadowOn.value = 1; m.material.dispose();
    const big = document.createElement('canvas'); big.width = W; big.height = H; const g = big.getContext('2d'), im = g.createImageData(W, H); let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((H - 1 - y) * W + x) * 4, k = (y * W + x) * 4; if (px[s + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } for (let i = 0; i < 3; i++) im.data[k + i] = Math.pow(px[s + i] / 255, 1 / 2.2) * 255; im.data[k + 3] = px[s + 3]; } g.putImageData(im, 0, 0);
    const out = document.createElement('canvas'), w = x1 - x0 + 5, h = y1 - y0 + 5; out.width = w / 2; out.height = h / 2; const o = out.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(big, x0 - 2, y0 - 2, w, h, 0, 0, w / 2, h / 2); return { url: out.toDataURL(), w: w / 2, h: h / 2, len: n };
  }

  /* ---- picking ---- */
  pick(x, y, slack = .12) { const c = this.rig.cam, r = this.canvas.getBoundingClientRect(), o = c.position, d = V3((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2, .5).applyMatrix4(c.projectionMatrixInverse).applyMatrix4(c.matrixWorld).sub(o); if (d.y >= -1e-4) return null; const k = -o.y / d.y, px = o.x + d.x * k, pz = o.z + d.z * k; for (const foe of [false, true]) { if (!this.docks[+foe].userData.want) continue; const u = px - (foe ? BOARD_X : -BOARD_X) + HALF, v = pz + HALF; if (u > -slack && u < 8 + slack && v > -slack && v < 8 + slack) return { side: foe ? 'enemy' : 'own', cell: clamp(Math.floor(v), 0, 7) * 8 + clamp(Math.floor(u), 0, 7), u, v }; } return null; }
  /* Where a world point lands on screen, in CSS px. */
  project(x, y, z) { const v = V3(x, y, z).project(this.rig.cam); return [(v.x * .5 + .5) * this.W, (.5 - v.y * .5) * this.H]; }
  cellBox(side, cell) { const foe = side === 'enemy', x = cellX(foe, cell), z = cellZ(cell), q = [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]].map(([a, b]) => this.project(x + a, 0, z + b)); return { x: this.project(x, 0, z)[0], y: this.project(x, 0, z)[1], w: Math.min(q[1][0] - q[0][0], q[3][0] - q[2][0]), h: Math.min(q[2][1] - q[0][1], q[3][1] - q[1][1]) }; }

  /* ---- frame ---- */
  frame(dt, draw = true) {
    const { rig, scene, gl } = this, t = this.time += dt, tw = U.uTime.value = t + 20; for (const w of this.tweens.splice(0)) { w.t += dt; const k = Math.min(1, w.t / w.d); w.fn(k); k < 1 ? this.tweens.push(w) : w.r(); } const due = this.timers.filter(q => q.at <= t); if (due.length) { this.timers = this.timers.filter(q => q.at > t); due.forEach(q => q.r()); }
    rig.update(dt, this.W, this.H, t); const solo = this.compact && (this.phase === 'battle' || this.review) && Math.abs(Math.sin(rig.now.yaw / 2)) > .02; if (solo !== this.solo) { this.solo = solo; this.stand(true); this.refresh(); } const st = U.uStorm.value, wave = U.uWave.value; this.world.eyes.visible = U.uLamp.value > .06; this.world.eyes.material.uniforms.uTint.value.setScalar(U.uLamp.value);
    this.docks.forEach((d, i) => { const q = d.userData, e = 1 - Math.exp(-dt * 5); q.rise += (q.want - q.rise) * e; if (Math.abs(q.rise - q.want) < .004) q.rise = q.want; const y = (q.rise - 1) * .9; d.visible = q.rise > .01; d.position.y = y + swellAt(d.position.x, 0, tw) * wave * .16; d.rotation.set(Math.sin(t * .8 + i) * .0035 * (1 + st * 1.5), 0, Math.sin(t * .63 + i * 2) * .003 * (1 + st * 1.5)); q.glow.visible = q.labels.visible = q.floats.visible = this.xray.children[i].visible = q.rise > .95; q.floats.position.y = Math.sin(t * 1.4 + i) * .006; const f = sstep(-.05, .3, Math.cos(rig.now.yaw)); q.flags.scale.y = Math.max(f, .01); q.flags.visible = f > .02;   /* flags come down when their corner swings in front of the cells */ const u = q.labels.material.uniforms.uTurn; u.value += (Math.round(rig.now.yaw / (Math.PI / 2)) * Math.PI / 2 - u.value) * (1 - Math.exp(-dt * 9)); });
    const a = this.docks[0].userData.rise, b = this.docks[1].userData.rise; S.uBdOn.value.set(sstep(.55, 1, a), sstep(.55, 1, b)); U.uBoards.value = Math.max(a, b);
    const dim = S.uDim.value, focus = this.phase === 'battle' && !this.compact ? this.active : null, dd = 1 - Math.exp(-dt * 5); dim.x += ((focus === 'enemy' ? .80 : 1) - dim.x) * dd; dim.y += ((focus === 'own' ? .74 : 1) - dim.y) * dd;
    for (const o of [...this.ships.own.values(), ...this.ships.enemy.values(), ...(this.ghost ? [this.ghost] : [])]) this.shipFrame(o, dt, t, wave);
    if (this.ret.visible) { this.ret.position.lerp(this.retAt, 1 - Math.exp(-dt * 18)); this.ret.userData.u.uLow.value = 1 - sstep(.5, .95, rig.now.pitch); this.deck.aim(rig.cam, this.retAt.toArray()); }
    this.buoys.position.y = Math.sin(t * 1.9) * .012; this.heroFrame(t); this.fx.step(dt, rig.cam.position); const boat = this.view === 'boat' && this.phase === 'battle' && !(this.compact && this.side === 'own'); this.deck.step(dt, boat, st, t, clamp((1 - rig.now.zoom) * 1.7, 0, .8));
    if (st > .6 && !this.reduced && t > this.nextBolt) { this.nextBolt = t + 8 + Math.random() * 9; this.bolt(); } this.flash *= Math.exp(-dt * 3.4); const fl = this.flash > .02 ? this.flash * (.62 + .38 * Math.sin(t * 47)) : 0; U.uFlash.value = fl * .62; this.sky.bolt.material.uniforms.uBolt.value = this.flash > .30 ? fl * 1.4 : 0;
    const rn = this.rain.material.uniforms.uAmt; rn.value = Math.max(U.uRain.value, st); this.rain.visible = rn.value > .02; this.onFrame?.(dt); if (!draw) return;
    gl.setRenderTarget(null); if (this.hero.group.visible) this.shadow.render(gl, scene, this.hero.group.position.x, -2.2, 3.2, 2.2, 4); else if (this.phase === 'placement') this.shadow.render(gl, scene, -BOARD_X, 0, 5.2, 5.2); else if (this.compact || this.view === 'boat') this.shadow.render(gl, scene, this.side === 'own' && this.compact ? -BOARD_X : BOARD_X, 0, 5.4, 5.4); else this.shadow.render(gl, scene, 0, 0, 10.2, 5.2);
    gl.clear(); gl.render(scene, rig.cam); this.deck.render(gl, rig.cam, this.W, this.H);
  }
  shipFrame(o, dt, t, wave) {
    const e = 1 - Math.exp(-dt * 13), g = o.group; g.position.x += (o.at.x - g.position.x) * e; g.position.z += (o.at.z - g.position.z) * e; g.rotation.y += Math.atan2(Math.sin(o.yaw - g.rotation.y), Math.cos(o.yaw - g.rotation.y)) * e; o.up += (o.lift - o.up) * (1 - Math.exp(-dt * 9)); if (o.sinkTo && o.sink < 1) o.sink = Math.min(1, o.sink + dt / 1.9);
    if (o.sink > .45 && !o.wreck) { /* swap to the broken hull behind a last gust of smoke */ o.wreck = true; o.mesh.geometry = this.geo[o.foe ? `wf${o.len}` : `w${o.id}`]; if (o.sink < 1) for (let i = 0; i < o.len * 5; i++) { const q = (Math.random() - .5) * o.len, side = (Math.random() - .5) * .5, v = o.data.vertical; this.fx.s.add({ k: i % 3 ? FX.SMOKE : FX.FIRE, p: [o.at.x + (v ? side : q), .15 + Math.random() * .3, o.at.z + (v ? q : side)], v: [(Math.random() - .5) * .3, .5 + Math.random() * .6, 0], drag: 1.2, s: .16, e: .42, life: .8 + Math.random() * .7, c: [.30, .27, .29], rot: i }); } }
    /* Far cells are seen at a flatter angle than the camera's own pitch. Each rig is lowered by what the line of sight past this ship allows, so the next cell's centre always shows. */
    const eye = this.rig.cam.position, far = Math.hypot(eye.x - g.position.x, eye.z - g.position.z); o.mesh.scale.y = o.sunk ? 1 : clamp(eye.y / (far + o.len / 2 + .5) / 1.37, .5, 1);
    const k = o.sink, s = k * k * (3 - 2 * k), rock = (1 - s * .7) * (1 + wave * 5), rear = .40 * Math.sin(Math.PI * Math.min(1, k * 1.15)) * (1 - k); /* a wreck settles low and lists to one side, so it never passes for a ship afloat */
    o.mesh.rotation.set(Math.sin(t * 1.05 + o.phase) * .022 * rock + s * .34, 0, Math.sin(t * .83 + o.phase * 2) * .013 * rock + rear + s * .11); o.mesh.position.y = o.up + swellAt(o.at.x, o.at.z, U.uTime.value) * wave * .16 - s * .21 - rear * .28; o.u.uChar.value = Math.max(o.soot, s); o.ring.visible = !o.sunk && o !== this.ghost && o.up < .06;
    /* The badge floats over the wreck; the flatter the line of sight, the closer it sits on the hull and the smaller it gets, or it would cover the centre of the cell behind. */
    if (o.extra.length === 2) { const a = sstep(o.born, o.born + .35, t), [line, spr] = o.extra, slope = eye.y / far; line.userData.u.uK.value = a; const px = (this.compact ? .50 : .56) * clamp(slope * 2.1, .72, 1); spr.scale.setScalar(px * (a < 1 ? a * (1.6 - .6 * a) : 1)); spr.position.y = lerp(.06, .36, sstep(.45, 1, slope)) * (1 + .08 * Math.sin(t * 2 + o.phase)); }
  }
}
const shipCells = ({ id, x, y, vertical }) => Array.from({ length: SHIPS[id].len }, (_, i) => (y + (vertical ? i : 0)) * 8 + x + (vertical ? 0 : i));
