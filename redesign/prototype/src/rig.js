/* ---------- Camera rig: fits a box into the HUD-safe rectangle and places the horizon by rolling the sea ---------- */
class Rig {
  constructor() {
    this.cam = new T.PerspectiveCamera(30, 1, .4, 700);
    /* hw/hd/hy: half size of what must fit; l/r/t/b: HUD margins in px; hz: wanted horizon height in NDC; eye: least height over the far sea; tall: height scale of the far shore once it is fully rolled; lip: flat margin beyond the box; roll: radius of the roll. */
    this.now = { x: 0, y: 0, z: 0, yaw: 0, pitch: .98, fov: 30, zoom: 1, hw: 10, hd: 4.7, hy: .3, l: 0, r: 0, t: 0, b: 0, hz: .7, eye: 1.4, dist: 0, tall: .62, lip: .35, roll: 5.2 }; this.goal = { ...this.now }; this.D = 20; this.shake = 0; this.tw = null;
  }
  /* Animate to a preset; user orbiting edits goal directly. */
  go(p, ms = 700) { this.goal = { ...this.goal, ...p }; const w = a => Math.atan2(Math.sin(a), Math.cos(a)); this.now.yaw = this.goal.yaw + w(this.now.yaw - this.goal.yaw); this.tw = ms ? { from: { ...this.now }, t: 0, ms } : null; if (!ms) Object.assign(this.now, this.goal); }
  update(dt, W, H, time) {
    const n = this.now, g = this.goal; if (this.tw) { this.tw.t += dt * 1000; const k = clamp(this.tw.t / this.tw.ms, 0, 1), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; for (const q in g) n[q] = lerp(this.tw.from[q], g[q], e); if (k >= 1) this.tw = null; } else { const e = 1 - Math.exp(-dt * 14); for (const q in g) n[q] += (g[q] - n[q]) * e; }
    const c = this.cam, tv = Math.tan(n.fov * Math.PI / 360), asp = W / H, th = tv * asp, cp = Math.cos(n.pitch), sp = Math.sin(n.pitch), f = [Math.sin(n.yaw) * cp, sp, Math.cos(n.yaw) * cp], r = [Math.cos(n.yaw), 0, -Math.sin(n.yaw)], u = [-Math.sin(n.yaw) * sp, cp, -Math.cos(n.yaw) * sp];
    const mx = Math.max(.1, (W - n.l - n.r) / W), my = Math.max(.1, (H - n.t - n.b) / H); let D = n.dist, ext = 0;
    for (const x of [-n.hw, n.hw]) for (const z of [-n.hd, n.hd]) for (const y of [0, n.hy]) { const a = x * f[0] + y * f[1] + z * f[2], b = Math.abs(x * r[0] + z * r[2]), e = Math.abs(x * u[0] + y * u[1] + z * u[2]); if (!n.dist) D = Math.max(D, a + b / (mx * th), a + e / (my * tv)); ext = Math.max(ext, -(x * Math.sin(n.yaw) + z * Math.cos(n.yaw))); }
    D *= n.zoom; this.D = D; const sx = (n.l - n.r) / W, sy = (n.b - n.t) / H;
    c.fov = n.fov; c.aspect = asp; c.near = Math.max(.25, D * .02); c.updateProjectionMatrix(); c.projectionMatrix.elements[8] = -sx; c.projectionMatrix.elements[9] = -sy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const s = this.shake, q = s > .001 ? [Math.sin(time * 61) * s, Math.sin(time * 47 + 1) * s] : [0, 0]; this.shake *= Math.exp(-dt * 6);
    c.position.set(n.x + f[0] * D + r[0] * q[0], n.y + f[1] * D + q[1], n.z + f[2] * D + r[2] * q[0]); c.up.set(0, 1, 0); c.lookAt(n.x + r[0] * q[0], n.y + q[1], n.z + r[2] * q[0]); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    /* fold angle that puts the horizon at n.hz (NDC), limited so the far sea still faces the camera */
    const s0 = ext + n.lip, R = n.roll, far = a => D * Math.sin(n.pitch - a) + n.y - s0 * Math.sin(a) - R * (1 - Math.cos(a)); let want = Math.max(0, n.pitch - Math.atan((n.hz - sy) * tv)), lo = 0, hi = want; if (far(want) < n.eye) { for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; far(m) < n.eye ? hi = m : lo = m; } want = lo; }
    U.uBendC.value.set(n.x, n.z); U.uBendF.value.set(-Math.sin(n.yaw), -Math.cos(n.yaw)); U.uBend.value.set(s0, R, want, lerp(1, n.tall, sstep(.12, .62, want))); U.uCam.value.copy(c.position); this.th = th; this.tv = tv;
    SKY.uInv.value.copy(c.projectionMatrixInverse).premultiply(new T.Matrix4().extractRotation(c.matrixWorld));   // clip -> world direction
  }
}
