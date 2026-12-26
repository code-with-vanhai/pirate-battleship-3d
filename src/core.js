'use strict';
/* ---------- Core: shared uniforms, rolling-sea fold, noise, toon material, geometry builder ---------- */
const T = THREE, TAU = Math.PI * 2;
const clamp = T.MathUtils.clamp, lerp = T.MathUtils.lerp, sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const V3 = (x, y, z) => new T.Vector3(x, y, z), lin = hex => new T.Color(hex);
const rng = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

/* Every material shares these objects by reference, so weather is one write per frame. */
const U = {
  uTime: { value: 0 }, uCam: { value: V3(0, 0, 0) },
  uBendC: { value: new T.Vector2() }, uBendF: { value: new T.Vector2(0, -1) }, uBend: { value: new T.Vector4(5.2, 3, 0, 1) },
  uGlowDir: { value: V3(-.6, .7, .35).normalize() }, uGlowC: { value: lin(0xffffff) }, uShadowE: { value: 1.15 / 2048 },
  uSun: { value: V3(-.6, .7, .35).normalize() }, uSunC: { value: lin(0xffffff) }, uSky: { value: lin(0xffffff) }, uGnd: { value: lin(0xffffff) },
  uHaze: { value: lin(0xffffff) }, uZen: { value: lin(0xffffff) }, uHazeD: { value: new T.Vector2(24, 90) },
  uStorm: { value: 0 }, uRain: { value: 0 }, uFog: { value: 0 }, uFlash: { value: 0 }, uLamp: { value: 0 }, uWave: { value: .06 },
  uBlast: { value: new T.Vector4(0, 0, 0, 0) }, uBoards: { value: 0 },
  uNoise: { value: null }, uDepth: { value: null }, uShadow: { value: null }, uShadowM: { value: new T.Matrix4() }, uShadowOn: { value: 1 }
};

const GLSL = `
precision highp float;
uniform float uTime,uStorm,uRain,uFog,uFlash,uLamp,uWave,uShadowOn;
uniform vec3 uCam,uSun,uSunC,uSky,uGnd,uHaze,uZen,uGlowDir,uGlowC; uniform vec2 uBendC,uBendF,uHazeD; uniform vec4 uBend,uBlast;
uniform sampler2D uNoise;
/* Rolling sea: past uBend.x along the view the world rolls over a cylinder of radius uBend.y by uBend.z radians.
   Boards stay flat (picking is a plane test); the distance is seen at a low angle, so a steep camera still gets a horizon.
   uBend.w lowers the far shore as it rolls, so cliffs and the skull rock still fit under the top HUD. */
vec3 bendW(vec3 p,out float ang){
  float s=dot(p.xz-uBendC,uBendF),d=max(s-uBend.x,0.); ang=min(d/uBend.y,uBend.z);
  if(d<=0.)return p;
  p.y*=mix(1.,uBend.w,min(d/(uBend.y*uBend.z+.5),1.));
  float ex=max(d-uBend.y*uBend.z,0.),sa=sin(ang),ca=cos(ang);
  float ns=uBend.x+(uBend.y+p.y)*sa+ex*ca;
  p.y=-uBend.y+(uBend.y+p.y)*ca-ex*sa; p.xz+=uBendF*(ns-s); return p;
}
vec3 viewL(vec3 bent,float a){ /* view vector expressed in the un-rolled local frame */
  vec3 v=uCam-bent; float f=dot(v.xz,uBendF),ca=cos(a),sa=sin(a);
  float t=f*ca-v.y*sa,n=f*sa+v.y*ca; v.xz+=uBendF*(t-f); v.y=n; return v;
}
float hazeAt(vec3 w){ float d=length(w.xz-uBendC); return smoothstep(uHazeD.x,uHazeD.y,d); }
vec3 tone(vec3 c){ float m=max(c.r,max(c.g,c.b)); if(m>.72){ float k=.72+.28*(1.-exp((.72-m)/.42)); c=mix(c*(k/m),vec3(k),clamp((m-1.)*.28,0.,.6)); } return c; }
`;
const GLSL_SHADOW = `
uniform float uShadowE;
uniform highp sampler2DShadow uShadow; uniform mat4 uShadowM;
float shadowAt(vec3 w){
  if(uShadowOn<.5)return 1.;
  vec3 q=(uShadowM*vec4(w,1.)).xyz; if(q.x<.004||q.y<.004||q.x>.996||q.y>.996||q.z>1.)return 1.;
  vec2 e=vec2(uShadowE); q.z-=.0016; float s=0.;
  s+=texture(uShadow,vec3(q.xy+e*vec2(-1.2,-.5),q.z)); s+=texture(uShadow,vec3(q.xy+e*vec2(.6,-1.3),q.z));
  s+=texture(uShadow,vec3(q.xy+e*vec2(1.3,.6),q.z)); s+=texture(uShadow,vec3(q.xy+e*vec2(-.5,1.2),q.z)); return s*.25;
}`;

function tiled(data, N, linear = true) { const t = new T.DataTexture(data, N, N, T.RGBAFormat); t.wrapS = t.wrapT = linear ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
/* ---------- Tileable noise (RGBA): fbm, cell edges, fine fbm, cell distance ---------- */
const NOISE = (() => {
  const P = 64, g = new Float32Array(P * P * P), r = rng(7331); for (let i = 0; i < g.length; i++) g[i] = r();
  const f = t => t * t * (3 - 2 * t), m = v => ((v % P) + P) % P;
  /* Value noise in [0,1], 3D, period 64. */
  function n3(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = f(x - xi), v = f(y - yi), w = f(z - zi);
    const x0 = m(xi), x1 = m(xi + 1), y0 = m(yi) * P, y1 = m(yi + 1) * P, z0 = m(zi) * P * P, z1 = m(zi + 1) * P * P;
    const a = g[x0 + y0 + z0], b = g[x1 + y0 + z0], c = g[x0 + y1 + z0], d = g[x1 + y1 + z0], e = g[x0 + y0 + z1], h = g[x1 + y0 + z1], i = g[x0 + y1 + z1], j = g[x1 + y1 + z1];
    const p = a + (b - a) * u, q = c + (d - c) * u, s = e + (h - e) * u, t = i + (j - i) * u, k = p + (q - p) * v; return k + (s + (t - s) * v - k) * w;
  }
  const fbm = (x, y, z, o = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); t += a; x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; z = z * 2.03 + 3.1; a *= .5; } return s / t; };
  return { n3, fbm };
})();

function noiseTexture() {
  const N = 256, data = new Uint8Array(N * N * 4), r = rng(4242);
  const lattice = c => Array.from({ length: c * c }, () => [r(), r()]);
  const tile = (x, y, c, z) => { // periodic value noise with c cells
    const xi = Math.floor(x), yi = Math.floor(y), f = t => t * t * (3 - 2 * t), u = f(x - xi), v = f(y - yi), h = (i, j) => NOISE.n3(((i % c) + c) % c + z * 17, ((j % c) + c) % c, z);
    return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
  };
  const cell = (pts, c, x, y) => { let a = 9, b = 9; const xi = Math.floor(x), yi = Math.floor(y); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = pts[((yi + j + c) % c) * c + (xi + i + c) % c], d = Math.hypot(xi + i + p[0] - x, yi + j + p[1] - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b]; };
  const A = lattice(9), B = lattice(20);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, k = (y * N + x) * 4; let s = 0, w = 0, a = .5, c = 5;
    for (let o = 0; o < 5; o++) { s += a * tile(u * c, v * c, c, o + 1.5); w += a; a *= .52; c *= 2; }
    let q = 0, qw = 0; a = .5; c = 24; for (let o = 0; o < 3; o++) { q += a * tile(u * c, v * c, c, o + 9.5); qw += a; a *= .55; c *= 2; }
    const wx = tile(u * 9, v * 9, 9, 21.5) * .7, wy = tile(u * 9, v * 9, 9, 27.5) * .7;
    const [f1, f2] = cell(A, 9, (u * 9 + wx + 9) % 9, (v * 9 + wy + 9) % 9), [g1] = cell(B, 20, u * 20, v * 20);
    data[k] = clamp((s / w - .5) * 1.9 + .5, 0, 1) * 255; data[k + 1] = clamp(f2 - f1, 0, 1) * 255; data[k + 2] = clamp((q / qw - .5) * 1.7 + .5, 0, 1) * 255; data[k + 3] = clamp(g1, 0, 1) * 255;
  }
  return tiled(data, N);
}

/* ---------- Geometry builder: one merged buffer with colour, uv, material id and sway ---------- */
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.m = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(p, n, c, u, v, mat, sway = 0) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c.r, c.g, c.b); this.u.push(u, v); this.m.push(mat, sway); return this.count - 1; }
  /* Parametric sheet. fn(u,v)->[x,y,z]; colour may be a function of (u,v). */
  grid(nu, nv, fn, color, { mat = 0, uv = (u, v) => [u, v], flip = false, sway = null } = {}) {
    const col = typeof color === 'function' ? color : () => color, e = 1e-3, base = this.count, P = [];
    const nor = (u, v) => { const a = fn(clamp(u + e, 0, 1), v), b = fn(clamp(u - e, 0, 1), v), c = fn(u, clamp(v + e, 0, 1)), d = fn(u, clamp(v - e, 0, 1)); const x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]; const n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1, s = flip ? -1 / l : 1 / l; return n.map(k => k * s); };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, t = uv(u, v); this.vert(fn(u, v), nor(u, v), col(u, v), t[0], t[1], mat, sway ? sway(u, v) : 0); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; flip ? this.i.push(a, c, b, b, c, d) : this.i.push(a, b, c, b, d, c); }
    return this;
  }
  /* Any three.js geometry, transformed. */
  add(geo, color, mtx, { mat = 0, sway = 0, uvs = null } = {}) {
    const g = geo, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, base = this.count, p = V3(0, 0, 0), n = V3(0, 0, 0), nm = new T.Matrix3().getNormalMatrix(mtx), fnc = typeof color === 'function';
    for (let k = 0; k < pos.count; k++) { p.fromBufferAttribute(pos, k); const c = fnc ? color(p, k) : color; const u = uvs ? uvs(p) : uv ? [uv.getX(k), uv.getY(k)] : [0, 0]; p.applyMatrix4(mtx); n.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize(); this.vert([p.x, p.y, p.z], [n.x, n.y, n.z], c, u[0], u[1], mat, sway); }
    const flip = mtx.determinant() < 0; const idx = g.index ? Array.from(g.index.array) : Array.from({ length: pos.count }, (_, k) => k);
    for (let k = 0; k < idx.length; k += 3) flip ? this.i.push(base + idx[k], base + idx[k + 2], base + idx[k + 1]) : this.i.push(base + idx[k], base + idx[k + 1], base + idx[k + 2]);
    return this;
  }
  box(w, h, d, color, x, y, z, o = {}) { // chamfered box: the bevel catches light and keeps props from looking like raw cubes
    const b = Math.min(o.bevel ?? .018, w * .3, h * .3, d * .3), X = w / 2, Y = h / 2, Z = d / 2, M = mtx(x, y, z, o.rx, o.ry, o.rz), base = [];
    const nm = new T.Matrix3().getNormalMatrix(M), q = V3(0, 0, 0), nn = V3(0, 0, 0);
    const face = (pts, n) => { const id = pts.map(([a, c, e], k) => { q.set(a, c, e).applyMatrix4(M); nn.set(...n).applyMatrix3(nm).normalize(); const uv = o.uv ? o.uv(a, c, e, k) : [a + e, c * 3]; return this.vert([q.x, q.y, q.z], [nn.x, nn.y, nn.z], color, uv[0], uv[1], o.mat ?? 0, o.sway ?? 0); }); for (let k = 2; k < id.length; k++) this.i.push(id[0], id[k - 1], id[k]); };
    for (const s of [1, -1]) {
      const r = a => s > 0 ? a : a.reverse();
      face(r([[-X + b, s * Y, Z - b], [X - b, s * Y, Z - b], [X - b, s * Y, -Z + b], [-X + b, s * Y, -Z + b]]), [0, s, 0]);
      face(r([[s * X, -Y + b, Z - b], [s * X, -Y + b, -Z + b], [s * X, Y - b, -Z + b], [s * X, Y - b, Z - b]]), [s, 0, 0]);
      face(r([[-X + b, -Y + b, s * Z], [X - b, -Y + b, s * Z], [X - b, Y - b, s * Z], [-X + b, Y - b, s * Z]]), [0, 0, s]);
      for (const t of [1, -1]) {
        const w3 = s * t > 0 ? a => a : a => a.reverse();
        face(w3([[-X + b, s * Y, t * (Z - b)], [-X + b, s * (Y - b), t * Z], [X - b, s * (Y - b), t * Z], [X - b, s * Y, t * (Z - b)]]), [0, s, t]);
        face(w3([[s * (X - b), t * Y, -Z + b], [s * (X - b), t * Y, Z - b], [s * X, t * (Y - b), Z - b], [s * X, t * (Y - b), -Z + b]]), [s, t, 0]);
        face(w3([[s * X, -Y + b, t * (Z - b)], [s * X, Y - b, t * (Z - b)], [s * (X - b), Y - b, t * Z], [s * (X - b), -Y + b, t * Z]]), [s, 0, t]);
      }
    }
    return this;
  }
  tube(pts, rad, sides, color, o = {}) {
    const P = pts.map(p => V3(...p)), n = P.length, frames = []; let ref = V3(0, 1, 0);
    for (let k = 0; k < n; k++) { const t = P[Math.min(n - 1, k + 1)].clone().sub(P[Math.max(0, k - 1)]).normalize(); if (Math.abs(t.dot(ref)) > .92) ref = V3(1, 0, 0); const a = V3(0, 0, 0).crossVectors(ref, t).normalize(), b = V3(0, 0, 0).crossVectors(t, a); frames.push([a, b]); ref = b.clone(); }
    const base = this.count, rf = typeof rad === 'function' ? rad : () => rad, cf = typeof color === 'function' ? color : () => color;
    for (let k = 0; k < n; k++) for (let s = 0; s <= sides; s++) { const q = s / sides * TAU, [a, b] = frames[k], c = Math.cos(q), d = Math.sin(q), r = rf(k / (n - 1)), N = [a.x * c + b.x * d, a.y * c + b.y * d, a.z * c + b.z * d]; this.vert([P[k].x + N[0] * r, P[k].y + N[1] * r, P[k].z + N[2] * r], N, cf(k / (n - 1)), k / (n - 1) * (o.len ?? 1), s / sides, o.mat ?? 0, o.sway ? o.sway(k / (n - 1)) : 0); }
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < sides; s++) { const a = base + k * (sides + 1) + s, b = a + 1, c = a + sides + 1, d = c + 1; this.i.push(a, b, c, b, d, c); }
    return this;
  }
  geometry() {
    const g = new T.BufferGeometry(), f = (a, n) => new T.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('mat', f(this.m, 2));
    g.setIndex(this.count > 65535 ? new T.BufferAttribute(new Uint32Array(this.i), 1) : new T.BufferAttribute(new Uint16Array(this.i), 1)); return g;
  }
}
const mtx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), V3(sx, sy, sz));

