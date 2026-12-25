/* ---------- World: the karst lagoon "Vinh Dau Lau". One terrain function feeds the beach meshes and the sea's depth map ---------- */
const { n3, fbm } = NOISE;
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };
/* Sand coves: x, z, radius, stretch, rotation, hill height. */
const COVES = [
  [-12.4, -26.0, 4.1, 1.5, .22, 1.0], [-6.2, -22.6, 1.35, 1.8, -.3, .20], [8.2, -27.6, 4.0, 1.45, -.10, .5], [15.4, -24.0, 1.9, 1.9, .45, .25],   // north: the backdrop of every default camera
  [-31, -12, 6.0, 1.3, 1.2, 1.4], [-26, -3, 2.4, 1.9, 1.0, .3], [33, -14, 5.6, 1.4, -.9, 1.3], [27.5, -5, 2.2, 2.0, -1.2, .3], [-15.5, -10.5, 1.15, 1.7, .5, .16], [18.4, -9.0, 1.0, 1.5, -.4, .14],
  [-15, 31, 5.4, 1.5, -.2, 1.2], [13, 34, 6.0, 1.4, .3, 1.3], [33, 19, 5.4, 1.4, 1.0, 1.2], [-33, 17, 5.4, 1.4, -1.0, 1.2], [-1, -46, 5.0, 1.8, .06, 1.0]
];
const coveDist = (x, z) => {
  const wx = (fbm(x * .11 + 9, 3.3, z * .11, 3) - .5) * 7 + (n3(x * .62, 7.7, z * .62) - .5), wz = (fbm(x * .11 + 31, 8.1, z * .11, 3) - .5) * 7 + (n3(x * .62 + 9, 2.2, z * .62) - .5);
  let d = 60; for (const [cx, cz, r, s, a] of COVES) { const dx = x + wx - cx, dz = z + wz - cz, c = Math.cos(a), t = Math.sin(a), u = (dx * c + dz * t) / s, v = -dx * t + dz * c; d = smin(d, Math.sqrt(u * u + v * v) * (1 + .12 * s) - r, 1.6); }
  return -d; // positive on land
};
const landY = (x, z, sd) => {
  if (sd < 0) return -Math.min(2.6, -sd * .20 + Math.max(0, -sd - 3.5) * .5);
  let hill = 0; for (const [cx, cz, r, , , h] of COVES) { const q = 1 - Math.hypot(x - cx, z - cz) / (r * 1.25); if (q > 0) hill = Math.max(hill, h * q * q * (3 - 2 * q)); }
  return Math.min(sd, 2.2) * .13 + hill * sstep(.5, 3, sd) * (.55 + .9 * n3(x * .5, 4.4, z * .5));
};

/* Naive surface nets over an SDF: overhangs, undercuts, arches and caves come for free. */
function surfaceNets(sdf, min, max, h) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1, D = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[at(i, j, k)] = sdf(min[0] + i * h, min[1] + j * h, min[2] + k * h);
  const id = new Int32Array(D.length).fill(-1), P = [], I = [], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0, neg = 0;
    for (let q = 0; q < 8; q++) { v[q] = D[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (v[q] < 0) neg++; } if (!neg || neg === 8) continue;
    for (const [a, b] of surfaceNets.E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += (a & 1) + t * ((b & 1) - (a & 1)); y += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); c++; }
    id[at(i, j, k)] = P.length / 3; P.push(min[0] + (i + x / c) * h, min[1] + (j + y / c) * h, min[2] + (k + z / c) * h);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = D[at(i, j, k)] < 0;
    if (s !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s);
    if (s !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s);
    if (s !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s);
  }
  return { P, I };
}
surfaceNets.E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

const ellip = (x, y, z, a, b, c) => { const k = Math.hypot(x / a, y / b, z / c); return (k - 1) * Math.min(a, b, c) * (.55 + .45 / Math.max(k, .5)); };
/* Limestone tower group: pillars [x,z,r,h]; optional arch. */
function karstSDF(pillars, arch) {
  return (x, y, z) => {
    const w1 = (fbm(x * .42 + 3, y * .13, z * .42, 3) - .5) * 2.5, w2 = (n3(x * 1.5, y * .42, z * 1.5 + 7) - .5) * .62, led = Math.sin(y * 2.1 + n3(x * .6, 1, z * .6) * 6) * .075;
    let d = 90;
    for (const [px, pz, r, h] of pillars) {
      const t = clamp(y / h, 0, 1), R = r * (1 - .58 * Math.pow(t, 2.6)) * (.80 + .20 * sstep(.0, .75, y)) * (1 + .10 * Math.sin(t * 9 + px));
      const q = Math.hypot(x - px - (n3(px, t * 2.2, pz) - .5) * r * 1.1 * t, z - pz - (n3(pz, t * 2.2, px) - .5) * r * 1.1 * t) - R, top = y - h;
      d = smin(d, q > 0 && top > -.6 ? Math.hypot(Math.max(q, 0), Math.max(top + .6, 0)) - .6 * (top > 0 ? 1 : 0) : Math.max(q, top), .7);
    }
    d += w1 * .62 + w2 + led; if (arch) d = Math.max(d, -(Math.hypot((x - arch[0]) * arch[5] + (z - arch[2]) * arch[6], (y - arch[1]) * arch[3] / arch[4]) - arch[3] + w2 * .8));
    return d * .8;
  };
}
/* The bay's landmark, facing +z in local space. */
function skullSDF(x, y, z) {
  const n = (fbm(x * .55 + 40, y * .3, z * .55, 3) - .5), f = (n3(x * 1.8, y * .7, z * 1.8) - .5), ax = Math.abs(x);
  let d = ellip(x, y - 5.0, z + .5, 3.15, 2.75, 3.3);                                   // cranium
  d = smin(d, ellip(x, y - 2.5, z - .75, 2.15, 1.7, 2.0), .8);                            // face
  d = smin(d, Math.hypot(ax - 1.72, y - 3.0, z - 1.35) - .78, .45);                       // cheekbones
  d = smin(d, Math.hypot(Math.max(ax - 1.75, 0), y - 4.72 + ax * .10, z - 2.05) - .46, .38);   // brow
  d = smin(d, Math.hypot(x, z + .3) - 3.0 - Math.max(0, .8 - y) * .5 + Math.max(0, y - 1.0) * 2.2, .7);  // rock foot
  d += n * .85 + f * .16;
  const eye = ellip(ax - 1.14, y - 3.66 + (ax - 1.12) * .25, z - 2.75, .94, .90, 1.75), nose = Math.max(ellip(x, y - 2.40, z - 2.9, .55, .78, 1.2), -(y - 1.90 + ax * -.9) * .7);
  d = -smin(-d, eye, .14); d = -smin(-d, nose, .10);
  if (y < 1.75 && z > .6) { const tooth = Math.abs(((x + 4.2) % .68) - .34); d = Math.max(d, -Math.max(tooth * -1 + .25, y - 1.50 - .1 * Math.cos(x * 2), .9 - z, ax - 1.6)); }  // gaps between teeth
  const cave = ellip(x, y - .15, z - 2.8, 1.0, .72, 2.1); d = -smin(-d, cave, .15);
  return d * .75;
}
const TOWERS = [ // origin x,z ; pillars ; arch ; voxel
  [-16.0, -29.6, [[0, 0, 2.3, 8.4], [3.4, -.6, 1.6, 5.6], [-3.1, .9, 1.5, 4.6], [1.2, 2.3, .8, 2.2]], null, .31], [-3.6, -32.5, [[0, 0, .95, 3.8], [1.4, .4, .5, 1.6]], null, .24], [17.2, -31, [[0, 0, 1.9, 6.8], [2.9, .5, 1.5, 4.7], [-2.2, 1.4, .8, 2.3]], null, .31],
  [-29.5, -33, [[0, 0, 3.0, 10.5], [4.6, .6, 2.3, 7.4], [-4.4, -.6, 2.1, 6.2], [8.0, 1.5, 1.4, 3.6]], null, .46], [30.5, -35, [[0, 0, 2.7, 9.4], [-4.0, .8, 2.1, 6.6], [4.2, .2, 2.0, 5.4], [-7.2, 1.6, 1.1, 3.0]], null, .46],
  [-34, -13.5, [[0, 0, 2.8, 9.0], [1.2, 4.6, 2.0, 5.8], [.6, -4.6, 2.2, 6.6]], null, .46], [35.5, -13.5, [[-1.8, 3.2, 1.7, 6.4], [1.4, -2.4, 2.0, 7.6], [0, .4, 1.6, 6.2]], [0, 1.1, .5, 1.25, 2.7, .52, .85], .42],
  [-3.5, -52, [[0, 0, 2.8, 8.0], [5.2, .4, 2.1, 5.6], [-5.6, .3, 2.0, 5.0]], null, .56], [-21.5, -54, [[0, 0, 2.7, 12.5], [4.2, -1, 2.1, 8.0]], null, .6], [21, -56, [[0, 0, 3.1, 11.0], [-4.6, 0, 2.2, 7.0], [5, 1, 1.9, 5.4]], null, .6],
  [47, -38, [[0, 0, 3.2, 12], [5, 2, 2.4, 7.6]], null, .6], [-49, -30, [[0, 0, 3.4, 12.6], [2, 6, 2.3, 8]], null, .6],
  [-17, 34, [[0, 0, 2.6, 8.6], [4.0, 1, 1.9, 5.8], [-3.6, 1.4, 1.6, 4.4]], null, .46], [15, 37, [[0, 0, 2.8, 9.4], [-4.4, .6, 2.0, 6.0], [4.2, 1, 1.7, 4.2]], null, .46], [36, 21, [[0, 0, 2.6, 8.8], [-.6, 4.2, 1.9, 5.6]], null, .46], [-36, 19, [[0, 0, 2.7, 9.2], [.8, 4.4, 1.9, 5.4]], null, .46],
  [-10.6, -14.6, [[0, 0, .42, 1.1], [.8, .3, .28, .55]], null, .2], [20.6, -12.6, [[0, 0, .6, 2.1], [-.9, .5, .36, .9]], null, .2], [-20.5, -6.0, [[0, 0, .55, 1.7]], null, .2]
];
const SKULL = { x: 7.6, z: -30.4, yaw: -.06, s: 1.0 }, inView = (x, z) => Math.abs(x - SKULL.x) < 2.5 && z > SKULL.z + 1;   // keep the face clear of plants

function depthTexture() {
  const N = 384, W = 128, d = new Uint8Array(N * N * 4), feet = TOWERS.flatMap(([ox, oz, ps]) => ps.map(([x, z, r]) => [ox + x, oz + z, r])); feet.push([SKULL.x, SKULL.z, 3]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) / N * W - W / 2, z = (j + .5) / N * W - W / 2, k = (j * N + i) * 4, sd = coveDist(x, z); let rk = 99; for (const [fx, fz, r] of feet) { const e = Math.sqrt((x - fx) ** 2 + (z - fz) ** 2) - r * .9; if (e < rk) rk = e; }
    const y = landY(x, z, sd), bar = fbm(x * .062 + 20, 1.5, z * .062 + 4, 4); let dep = Math.min(clamp(-y / 2.6, 0, 1), .20 + .80 * sstep(.34, .62, bar)); dep = Math.min(dep, .30 + .7 * sstep(0, 3.2, rk));
    /* boards float over a deep pool with a ragged rim: calm, dark, readable */
    const wob = (fbm(x * .23 + 3, 6.1, z * .23, 3) - .5) * 5; for (const bx of [-BOARD_X, BOARD_X]) dep = lerp(1, dep, sstep(-.3, 2.6, Math.hypot(Math.max(Math.abs(x - bx) - 3.6, 0), Math.max(Math.abs(z) - 3.6, 0)) - 1.0 + wob * .5));
    dep = lerp(dep, 1, sstep(48, 62, Math.max(Math.abs(x), Math.abs(z))));
    d[k] = dep * 255; d[k + 1] = clamp(Math.min(-sd, rk + .25) / 8, 0, 1) * 255; d[k + 2] = sstep(.50, .66, fbm(x * .33, 9.1, z * .33 + 12, 4)) * sstep(.95, .5, dep) * 255; d[k + 3] = 255;
  }
  return tiled(d, N, false);
}

/* ---------- Plants ---------- */
function leafTexture() {   // a sprig of pointed leaves; R = light, A = shape
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = rng(88); g.translate(N / 2, N / 2);
  for (let k = 0; k < 74; k++) { const ring = 1 - k / 74, a = r() * TAU, q = ring * 92 + r() * 10, L = 30 + r() * 20, w = 9 + r() * 5, v = 105 + (1 - ring) * 70 + r() * 80; g.save(); g.rotate(a); g.translate(q - L * .5, 0); g.rotate((r() - .5) * 1.5); g.fillStyle = `rgb(${v | 0},0,0)`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .45, -w, L, 0); g.quadraticCurveTo(L * .45, w, 0, 0); g.fill(); g.strokeStyle = `rgb(${v * .72 | 0},0,0)`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(2, 0); g.lineTo(L * .85, 0); g.stroke(); g.restore(); }
  const px = g.getImageData(0, 0, N, N).data, d = new Uint8Array(px.length); for (let k = 0; k < px.length; k += 4) { d[k] = px[k + 3] > 8 ? px[k] : 150; d[k + 3] = px[k + 3]; } return tiled(d, N, false);
}
/* A shrub or tree crown: leaf cards on a lumpy dome, shaded by the dome's normal so the mass reads as one soft volume. */
function crownGeometry(seed, cards, core) {
  const b = new Build(), r = rng(seed); b.add(new T.IcosahedronGeometry(.66, core), p => lin(0xffffff).multiplyScalar(.10 + .16 * clamp(p.y + .3, 0, 1)), mtx(0, .02, 0, 0, 0, 0, 1, .80, 1));
  for (let k = 0; k < cards; k++) {
    const y = 1 - (k + .5) / cards * 1.28, a = k * 2.39996 + r() * .6, q = Math.sqrt(Math.max(0, 1 - y * y)), n = V3(Math.cos(a) * q, y, Math.sin(a) * q), R = (.62 + .30 * r()) * (.85 + .3 * n3(n.x * 1.6 + seed, n.y * 1.6, n.z * 1.6)), s = .40 + .17 * r();
    const f = n.clone().add(V3((r() - .5) * .9, (r() - .3) * .7, (r() - .5) * .9)).normalize(), t = V3(0, 0, 0).crossVectors(f, Math.abs(f.y) > .9 ? V3(1, 0, 0) : V3(0, 1, 0)).normalize(), w = V3(0, 0, 0).crossVectors(f, t), roll = r() * TAU, cr = Math.cos(roll), sr = Math.sin(roll), shade = lin(0xffffff).multiplyScalar(.42 + .58 * clamp(y * .6 + .5, 0, 1));
    const id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const e = t.clone().multiplyScalar((u * cr - v * sr) * s).addScaledVector(w, (u * sr + v * cr) * s), P = n.clone().multiplyScalar(R).add(e).addScaledVector(n, -.10 * s); P.y *= .86; const N = n.clone().addScaledVector(e, .7).normalize(); return b.vert(P.toArray(), N.toArray(), shade, u * .5 + .5, v * .5 + .5, 6, .012); }); b.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
  }
  return b.geometry();
}
function palmGeometry(seed, h, lean, fronds) {
  const b = new Build(), r = rng(seed), bark = [lin(0xa07a52), lin(0x6b4a31)], pts = []; for (let k = 0; k <= 7; k++) { const t = k / 7; pts.push([lean * t * t, h * t, lean * .22 * Math.sin(t * 3)]); }
  b.tube(pts, t => .115 * (1 - t * .45) + (t < .12 ? .05 : 0) + .012 * Math.sin(t * 44), 6, t => bark[Math.floor(t * 15) % 2]);
  const top = pts.at(-1), green = [lin(0x2a6f30), lin(0x4c9a35), lin(0x8fbf3e)];
  for (let f = 0; f < fronds; f++) {
    const a = f / fronds * TAU + r() * .5, up = .34 + r() * .5 - (f % 3) * .20, L = 1.35 + r() * .5, ca = Math.cos(a), sa = Math.sin(a), spine = t => [L * t * (1 - .18 * t), up * Math.sin(t * 2.2) - t * t * (.62 + (f % 3) * .22)];
    for (const s of [-1, 1]) b.grid(9, 1, (t, v) => { const [q, y] = spine(t), saw = Math.round(t * 9) % 2 ? 1 : .58, w = v * s * .30 * Math.pow(Math.sin(Math.PI * Math.min(1, t * .93 + .07)), .7) * saw, dr = -Math.abs(w) * (.55 + t * .5); return [top[0] + q * ca - w * sa, top[1] + y + dr, top[2] + q * sa + w * ca]; },
      (t, v) => green[0].clone().lerp(green[f % 2 ? 1 : 2], t * .65 + .2 * v), { flip: s < 0, sway: t => t * t * .06 });
  }
  for (let k = 0; k < 3; k++) b.add(new T.IcosahedronGeometry(.085, 0), lin(0x5b3a1f), mtx(top[0] + Math.cos(k * 2.1) * .12, top[1] - .10, top[2] + Math.sin(k * 2.1) * .12));
  return b.geometry();
}

function buildWorld(scene, low) {
  const group = new T.Group(), rock = toon({}, { side: T.DoubleSide, defines: { ROCK: 1 } }), plain = toon({}, { side: T.DoubleSide }), leaf = toon({ uAtlas: { value: leafTexture() } }, { side: T.DoubleSide, alphaToCoverage: true }), r = rng(90211), sites = [], bushes = [], palms = []; scene.add(group);
  const put = (geo, mat) => { const m = new T.Mesh(geo, mat); m.frustumCulled = false; group.add(m); return m; };
  const white = new T.Color(1, 1, 1), stone = [lin(0xcdc6ba), lin(0xbdb6ab), lin(0xd2c6b2)];
  const mesh = ({ P, I }, sdf, ox, oz, tint, scale = 1, yaw = 0, plantsAbove = 1.1, bare = () => 0) => {
    const b = new Build(), c = Math.cos(yaw), s = Math.sin(yaw), e = .12;
    for (let k = 0; k < P.length; k += 3) { const x = P[k], y = P[k + 1], z = P[k + 2]; let a = sdf(x + e, y, z) - sdf(x - e, y, z), q = sdf(x, y + e, z) - sdf(x, y - e, z), w = sdf(x, y, z + e) - sdf(x, y, z - e); const l = Math.hypot(a, q, w) || 1; a /= l; q /= l; w /= l;
      const X = (x * c + z * s) * scale + ox, Z = (-x * s + z * c) * scale + oz, Y = y * scale, N = [a * c + w * s, q, -a * s + w * c]; b.vert([X, Y, Z], N, tint, bare(y), 0, 5); if (N[1] > .45 && Y > plantsAbove) sites.push([X, Y, Z, N[1]]); }
    b.i = I; return b.geometry();
  };
  TOWERS.forEach(([ox, oz, ps, arch, h], k) => {
    const sdf = karstSDF(ps, arch), pad = 1.7, x0 = Math.min(...ps.map(p => p[0] - p[2])) - pad, x1 = Math.max(...ps.map(p => p[0] + p[2])) + pad, z0 = Math.min(...ps.map(p => p[1] - p[2])) - pad, z1 = Math.max(...ps.map(p => p[1] + p[2])) + pad, H = Math.max(...ps.map(p => p[3])) + 1.4;
    put(mesh(surfaceNets(sdf, [x0, -.5, z0], [x1, H, z1], h * (low ? 1.3 : 1)), sdf, ox, oz, stone[k % 3]), rock);
  });
  put(mesh(surfaceNets(skullSDF, [-4.6, -.5, -4.8], [4.6, 8.6, 4.8], low ? .30 : .21), skullSDF, SKULL.x, SKULL.z, lin(0xe6dcc6), SKULL.s, SKULL.yaw, 6.7, y => 1 - sstep(5.4, 6.6, y)), rock);
  /* Embers in the skull's eyes: only lit when the lanterns are. */
  const glow = new Build(); for (const s of [-1, 1]) glow.add(new T.SphereGeometry(.30, 12, 9), lin(0xff6a14), mtx(s * 1.12, 3.50, 1.40, 0, 0, 0, 1, .85, .5), { mat: 3 }); glow.add(new T.SphereGeometry(.5, 10, 8), lin(0xff7a12), mtx(0, .30, 1.2, 0, 0, 0, 1, .55, .5), { mat: 3 });
  const eyes = put(glow.geometry(), toon()); eyes.position.set(SKULL.x, 0, SKULL.z); eyes.rotation.y = SKULL.yaw; eyes.scale.setScalar(SKULL.s); const c = Math.cos(SKULL.yaw), q = Math.sin(SKULL.yaw), halo = billboards([[-1.12, 3.5, 1.9], [1.12, 3.5, 1.9], [0, .4, 2.2]].map(([x, y, z], k) => [SKULL.x + x * c + z * q, y, SKULL.z - x * q + z * c, 0, 3.4, 3.0, k, 0]), 'uniform sampler2D uTex; void main(){ gl_FragColor=vec4(vec3(1.,.38,.08)*texture2D(uTex,vUv).r*uLamp*uLamp*(.70+.12*sin(uTime*3.1+vX.w*2.)),1.);\n#include <colorspace_fragment>\n}', { uTex: { value: glowTexture() } }, { blending: T.AdditiveBlending }); halo.renderOrder = 21; group.add(halo);

  /* Beaches: only land cells of a local grid become triangles. */
  const st = low ? .52 : .36;
  for (const [cx, cz, cr, cs, , hill] of COVES) {
    const R = cr * cs + 5, n = Math.ceil(2 * R / st), b = new Build(), H = new Float32Array((n + 1) ** 2), A = new Float32Array((n + 1) ** 2);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = cx - R + i * st, z = cz - R + j * st, sd = coveDist(x, z); A[j * (n + 1) + i] = sd; H[j * (n + 1) + i] = landY(x, z, sd); }
    const id = new Int32Array((n + 1) ** 2).fill(-1), v = (i, j) => { const k = j * (n + 1) + i; if (id[k] < 0) { const x = cx - R + i * st, z = cz - R + j * st, gx = (H[j * (n + 1) + Math.min(n, i + 1)] - H[j * (n + 1) + Math.max(0, i - 1)]) / (2 * st), gz = (H[Math.min(n, j + 1) * (n + 1) + i] - H[Math.max(0, j - 1) * (n + 1) + i]) / (2 * st), l = Math.hypot(gx, 1, gz); id[k] = b.vert([x, H[k], z], [-gx / l, 1 / l, -gz / l], white, 0, 0, 7); } return id[k]; };
    const mine = (x, z) => COVES.every(([a, c, q, s]) => a === cx && c === cz || Math.hypot(x - cx, z - cz) / (cr * cs) <= Math.hypot(x - a, z - c) / (q * s));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * (n + 1) + i, x = cx - R + i * st, z = cz - R + j * st; if (Math.max(A[k], A[k + 1], A[k + n + 1], A[k + n + 2]) < -.7 || !mine(x, z)) continue; const a = v(i, j), q = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); b.i.push(a, c, q, q, c, d); if (inView(x, z)) continue;
      if (A[k] > 1.15 && r() < .20 * (.35 + .65 * Math.min(1, hill))) bushes.push([x + r() * st, H[k] + .02, z + r() * st, .40 + r() * .46 + Math.min(.45, A[k] * .09)]);
      else if (A[k] > .55 && A[k] < 2.8 && r() < (hill < .3 ? .07 : .034)) palms.push([x, H[k] - .06, z]); }
    if (b.count) put(b.geometry(), rock);
  }
  for (const [x, y, z, ny] of sites) if (r() < (low ? .14 : .22) * (ny - .30)) bushes.push([x, y - .10, z, .42 + r() * .52]);
  const greens = [0x4fa03a, 0x6db23c, 0x3a8a40, 0x9cc444, 0x57a24c].map(lin), inst = (geo, list, fn, mat) => { const m = new T.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length; list.forEach((q, k) => { const [M, c] = fn(q, k); m.setMatrixAt(k, M); m.setColorAt(k, c); }); m.frustumCulled = false; group.add(m); return m; };
  /* Three detail bands: beyond 40 units a crown is a few pixels wide and needs a third of the cards. */
  const band = ([x, , z]) => { const d = Math.hypot(x, z); return d > 40 ? 2 : d > 27 ? 1 : 0; }, crowns = (low ? [[14, 0], [11, 0], [8, 0]] : [[32, 1], [22, 1], [12, 0]]).map(([n, core], k) => [crownGeometry(3 + k * 5, n, core), crownGeometry(17 + k * 5, n + 1, core)]);
  for (const s of [0, 1]) for (const lod of [0, 1, 2]) inst(crowns[lod][s], bushes.filter((q, k) => k % 2 === s && band(q) === lod), ([x, y, z, q]) => [mtx(x, y, z, 0, r() * TAU, 0, q * (.9 + r() * .4), q * (.8 + r() * .5), q * (.9 + r() * .4)), greens[Math.floor(r() * 5)].clone().multiplyScalar(.85 + r() * .4)], leaf);
  const PG = [palmGeometry(5, 2.3, .75, low ? 8 : 11), palmGeometry(9, 1.8, -.55, low ? 8 : 10), palmGeometry(21, 2.7, .35, low ? 8 : 11)];
  for (const s of [0, 1, 2]) inst(PG[s], palms.filter((_, k) => k % 3 === s), ([x, y, z]) => [mtx(x, y, z, 0, r() * TAU, 0, .8 + r() * .45), white.clone().multiplyScalar(.85 + r() * .3)], plain);
  return { group, eyes, bushes: bushes.length, palms: palms.length };
}
