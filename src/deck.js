/* ---------- Boat view foreground: the bow of your own ship, drawn in a second pass with its own lens so it looks the same on every screen ---------- */
class Deck {
  constructor(compact) {
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(46, 1, .1, 30); this.scene.add(this.cam); this.root = new T.Group(); this.cam.add(this.root); this.amt = 0; this.guns = []; this.compact = compact; this.kick = 0; this.next = 0;
    const kx = compact ? .40 : 1, b = new Build(), w = WOOD, red = lin(SHIPS[5].css), rail = t => [t * 2.35 * kx, -.585 - (compact ? .03 : 0), -(2.75 - 1.45 * Math.pow(Math.abs(t), 1.7))], N = 28, pts = Array.from({ length: N + 1 }, (_, i) => rail(i / N * 2 - 1)), drop = (p, y) => [p[0], y, p[2]];
    b.tube(pts, .062, 10, red); b.tube(pts.map(p => [p[0], p[1] - .068, p[2] + .008]), .024, 7, w.gold); b.tube(pts.map(p => [p[0], p[1] - .335, p[2]]), .034, 7, w.rail);
    for (let i = 1; i < N; i++) { const p = pts[i]; b.tube([0, .25, .5, .75, 1].map(t => drop(p, p[1] - .07 - t * .26)), t => .024 + .016 * Math.sin(t * Math.PI * 2 + .6), 7, w.hull); }
    b.grid(N, 1, (a, c) => { const p = rail(a * 2 - 1); return [p[0], p[1] - .335 - c * .5, p[2] + .02]; }, w.hull, { mat: 1, uv: (a, c) => [a * 5, c * 4], flip: true });
    b.grid(N, 6, (a, c) => { const p = rail(a * 2 - 1); return [p[0] * lerp(1, 1.05, c), -.965, lerp(p[2], -.3, c)]; }, w.deck, { mat: 1, uv: (a, c) => { const p = rail(a * 2 - 1); return [lerp(p[2], -.3, c) * 1.4, p[0] * 7 + .5]; }, flip: true });
    /* lantern, rope coil, shot rack */
    const lamp = (x, z, y = -.40) => { b.tube([[x, -.62, z], [x, y, z]], .018, 6, w.iron); b.add(new T.CylinderGeometry(.050, .040, .10, 6), w.glow, mtx(x, y + .06, z), { mat: 3 }); b.add(new T.CylinderGeometry(.062, .062, .016, 6), w.iron, mtx(x, y + .005, z), { mat: 4 }); b.add(new T.ConeGeometry(.078, .060, 6), w.iron, mtx(x, y + .138, z), { mat: 4 }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; b.tube([[x + Math.cos(a) * .055, y + .01, z + Math.sin(a) * .055], [x + Math.cos(a) * .058, y + .115, z + Math.sin(a) * .058]], .005, 3, w.iron); } };
    /* lanterns stand at the edges of the frame, outside the board's silhouette */
    if (compact) lamp(-.40, -2.30, -.575); else { lamp(-1.40, -2.13); lamp(1.40, -2.13); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.add(new T.TorusGeometry(.13 - k * .016, .026, 6, 18), lin(0xe0c48e), mtx(s * .74, -.93 + k * .044, -1.98, Math.PI / 2)); }
    for (const s of compact ? [] : [-1, 1]) for (const [x, y] of [[0, 0], [.11, 0], [.055, .09]]) b.add(new T.IcosahedronGeometry(.056, 2), w.iron, mtx(s * 1.60 + x, -.90 + y, -1.52), { mat: 4 });
    this.mat = toon({}, { side: T.DoubleSide }); const mesh = new T.Mesh(b.geometry(), this.mat); mesh.frustumCulled = false; this.root.add(mesh);
    for (const x of compact ? [0] : [-1.14, 1.14]) this.guns.push(this.gun(x, compact ? -1.92 : -1.86, compact ? .78 : 1));
    this.fx = new Sprites(80); this.scene.add(this.fx.mesh);
  }
  gun(x, z, s) {
    const c = new Build(), w = WOOD, iron = lin(0x3d4656), red = lin(0x9c2a26), base = new T.Group(), tube = new T.Group(), R = t => t < .05 ? .085 : t < .10 ? .135 : t < .14 ? .118 : t < .36 ? .112 : t < .40 ? .125 : t < .66 ? .100 : t < .70 ? .112 : t < .90 ? .084 : t < .965 ? .108 : .098;
    for (const q of [-1, 1]) { c.box(.075, .15, .60, red, q * .135, -.10, .02, { bevel: .02 }); c.box(.075, .10, .30, red, q * .135, .01, .13, { bevel: .02 }); for (const zz of [-.18, .22]) { c.add(new T.CylinderGeometry(.095, .095, .055, 14), w.hull, mtx(q * .205, -.155, zz, 0, 0, Math.PI / 2)); c.add(new T.CylinderGeometry(.030, .030, .066, 8), w.gold, mtx(q * .208, -.155, zz, 0, 0, Math.PI / 2)); } } c.box(.24, .05, .52, w.rail, 0, -.14, .02);
    const carriage = new T.Mesh(c.geometry(), this.mat), b = new Build(), n = 40; b.tube(Array.from({ length: n + 1 }, (_, i) => [0, 0, .32 - i / n * 1.02]), R, 18, t => (t > .055 && t < .10) || (t > .36 && t < .40) || (t > .66 && t < .70) || (t > .92 && t < .965) ? w.gold : iron, { mat: 4 }); b.add(new T.SphereGeometry(.050, 10, 8), iron, mtx(0, 0, .37), { mat: 4 }); b.add(new T.CircleGeometry(.092, 18), lin(0x08060a), mtx(0, 0, -.692, 0, Math.PI, 0));
    const barrel = new T.Mesh(b.geometry(), this.mat); barrel.frustumCulled = carriage.frustumCulled = false; tube.add(barrel); tube.position.y = .075; tube.rotation.x = .16; base.add(carriage, tube); base.position.set(x, -.735, z); base.scale.setScalar(s); this.root.add(base); return { base, tube, barrel, kick: 0, z };
  }
  /* Point the guns at a world position. */
  aim(cam, p) { const q = V3(p[0], 0, p[2]).applyMatrix4(cam.matrixWorldInverse), a = Math.atan2(q.x, -q.z); for (const g of this.guns) g.goal = clamp(-a * 1.5 - g.base.position.x * -.10, -.42, .42); }
  fire() {
    const g = this.guns[this.next++ % this.guns.length], p = g.tube.localToWorld(V3(0, 0, -.80)), f = V3(0, .12, -1).transformDirection(this.cam.matrixWorld), s = this.fx; g.kick = 1; s.add({ k: FX.STAR, p: p.toArray(), s: .34, e: .62, life: .13 });
    for (let k = 0; k < 16; k++) { const q = .4 + Math.random() * 1.9, j = () => (Math.random() - .5) * .55; s.add({ k: k < 5 ? FX.FIRE : FX.SMOKE, p: p.toArray(), v: [f.x * q + j(), f.y * q + j() * .6 + .12, f.z * q + j()], drag: 2.6, s: .10, e: .24 + Math.random() * .20, life: .6 + Math.random() * .8, c: [.88, .86, .86], rot: Math.random() * 6 }); }
  }
  /* duck: how far the rail drops out of frame as the player zooms in, so it never covers cells */
  step(dt, on, storm, time, duck = 0) {
    this.amt += ((on ? 1 : 0) - this.amt) * (1 - Math.exp(-dt * 7)); if (Math.abs(this.amt - on) < .002) this.amt = +on; this.root.position.set(0, (this.amt - 1) * 1.1 - duck + Math.sin(time * .9) * .010 * (1 + storm * 2), 0); this.root.rotation.z = Math.sin(time * .7) * .010 * (1 + storm * 2.2);
    for (const g of this.guns) { g.kick *= Math.exp(-dt * 5); g.base.position.z = g.z + .26 * g.kick * (1 - Math.exp(-(1 - g.kick) * 30 - 1)); g.base.rotation.y += ((g.goal ?? 0) - g.base.rotation.y) * (1 - Math.exp(-dt * 6)); }
    this.fx.step(dt);
  }
  /* Parked just behind the board, above the shadow map and in front of the roll, so the shared shader treats it as plain foreground. */
  render(gl, main, W, H) {
    if (this.amt < .01) return; const c = this.cam; c.quaternion.copy(main.quaternion); c.position.set(U.uBendC.value.x - U.uBendF.value.x * 7, 300, U.uBendC.value.y - U.uBendF.value.y * 7); c.aspect = W / H; c.updateProjectionMatrix(); c.updateMatrixWorld(); const keep = U.uCam.value.clone(), boards = U.uBoards.value; U.uCam.value.copy(c.position); U.uBoards.value = 0; gl.clearDepth(); gl.render(this.scene, c); U.uCam.value.copy(keep); U.uBoards.value = boards;
  }
}
