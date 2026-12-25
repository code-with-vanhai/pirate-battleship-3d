/* ---------- Ships: one parametric galleon, three lengths. Local space: bow at +x, waterline at y=0, footprint len x 1 ---------- */
const WOOD = { hull: lin(0xb0602f), tar: lin(0x54301f), deck: lin(0xcf9450), rail: lin(0x6e3a20), mast: lin(0x7d4726), gold: lin(0xffc04a), iron: lin(0x39404d), dark: lin(0x1c1218), glow: lin(0xffb03a), white: lin(0xfff3dc) };
const FOE = { hull: lin(0x4b3a46), tar: lin(0x1f1720), deck: lin(0x8d7462), rail: lin(0x2a1d28), mast: lin(0x32242c), gold: lin(0xb8424a), iron: lin(0x2b2d36), dark: lin(0x0e090e), glow: lin(0xff4a2a), white: lin(0xd8c9b4) };
/* L hull length, B half beam, H deck height, castle extra height aft of uq, mu mast positions, tall mast heights, wide sail width.
   Rule for every board ship: at 0.95 rad (the lowest pitch where intact ships are on show) no vertex may cover a neighbouring cell's centre, from any yaw:
   (y - .05) / tan(.95) < distance to that centre. Taller masts or wider sails break it. "hero" is the intro flagship and ignores the grid. */
const DIM = {
  2: { n: 2, x0: -.85, L: 1.52, B: .300, H: .20, castle: .13, uq: .31, mu: [.60], tall: [1.06], wide: .88, brace: .62, rake: .23 },
  3: { n: 3, x0: -1.35, L: 2.50, B: .335, H: .22, castle: .18, uq: .29, mu: [.71, .43], tall: [.98, 1.10], wide: .87, brace: .62, rake: .23 },
  4: { n: 4, x0: -1.84, L: 3.48, B: .365, H: .25, castle: .23, uq: .27, mu: [.775, .53, .235], tall: [1.01, 1.17, .95], wide: .88, brace: .62, rake: .23 },
  hero: { n: 4, x0: -1.45, L: 2.75, B: .475, H: .36, castle: .40, uq: .30, mu: [.775, .52, .20], tall: [1.95, 2.35, 1.72], wide: 1.50, brace: .30, rake: .08 }
};
/* wreck: the same hull with snapped masts and no canvas, so even from the deck it stays below the cell behind it. */
function shipGeometry(id, foe = false, hero = false, wreck = false) {
  const D = hero ? DIM.hero : DIM[SHIPS[id].len], { n, x0, L, B, H, castle, uq } = D, hi = hero, w = foe ? FOE : WOOD, paint = foe ? lin(0x8a1c2c) : lin(SHIPS[id].css), sailTile = foe ? 6 : id, b = new Build(), nu = hi ? 34 : 18;
  const X = u => x0 + L * u, beam = u => B * (u < .42 ? lerp(.80, 1, sstep(0, .42, u)) : Math.pow(Math.max(0, 1 - Math.pow((u - .42) / .58, 2.5)), .60));
  const top = u => H + .03 * Math.pow(Math.max(0, 1 - u / .5), 2) + castle * (1 - sstep(uq - .01, uq + .075, u)) + .125 * Math.pow(Math.max(0, (u - .58) / .42), 2);
  const side = (u, v, s, out = 0) => [X(u) + .15 * sstep(.55, 1, u) * (v - .35) - .06 * (1 - sstep(0, .2, u)) * v, lerp(-.10, top(u), v), s * (beam(u) * (.66 + .42 * Math.sin(.25 + v * 1.95)) + out)];
  const U1 = a => 1 - Math.pow(1 - a, 1.45), along = (v, s, out, lo = 0, hiU = 1, k = nu) => Array.from({ length: k + 1 }, (_, i) => side(U1(lerp(lo, hiU, i / k)), v, s, out));
  /* hull: sharp colour bands, shared curvature */
  const bands = [[0, .26, w.tar, 1], [.26, .60, w.hull, 1], [.60, .83, paint, 0], [.83, 1, w.hull, 1]];
  for (const s of [-1, 1]) {
    for (const [v0, v1, col, mat] of bands) b.grid(nu, 2, (a, c) => side(U1(a), lerp(v0, v1, c), s), col, { mat, flip: s < 0, uv: (a, c) => [X(U1(a)) * 1.3, lerp(v0, v1, c) * 8 + .5] });
    b.grid(nu, 1, (a, c) => side(U1(a), lerp(1, .74, c), s, -.030), w.rail, { flip: s < 0 });   // inner bulwark
    b.tube(along(.60, s, .004), .0105, hi ? 6 : 4, w.gold); b.tube(along(.83, s, .004), .0105, hi ? 6 : 4, w.gold); b.tube(along(1, s, -.010), .026, hi ? 7 : 5, paint);
    const ports = [0, 0, 2, 4, 5][n]; for (let k = 0; k < ports; k++) { const u = lerp(uq * .55, .74, ports === 1 ? .5 : k / (ports - 1)), [px, py, pz] = side(u, .715, s, .0), a = Math.atan2(side(u + .02, .715, 1)[2] - side(u - .02, .715, 1)[2], .04 * L) * s; b.box(.066, .062, .020, w.dark, px, py, pz, { ry: -a, bevel: .004 }); b.box(.076, .014, .036, w.gold, px, py + .040, pz + s * .012, { ry: -a, rx: s * .5, bevel: .003 }); b.tube([[px, py, pz], [px, py + .004, pz + s * .062]], t => lerp(.022, .019, t) + (t > .8 ? .005 : 0), 7, w.iron, { mat: 4 }); }
  }
  b.tube([[X(1) - .055, -.10, 0], [X(1) - .01, .06, 0], [X(1) + .055, top(1) * .72, 0], [X(1) + .105, top(1) + .035, 0]], t => .026 - .006 * t, 6, w.rail);   // stem
  /* transom with stern windows */
  const tw = v => beam(0) * (.66 + .42 * Math.sin(.25 + v * 1.95)), tx = v => X(0) - .06 * v; b.grid(4, 6, (a, c) => [tx(c) - .016 * (1 - (2 * a - 1) ** 2), lerp(-.10, top(0), c), (2 * a - 1) * tw(c)], (a, c) => c < .34 ? w.tar : paint);
  const wy = lerp(-.10, top(0), .66), cnt = n > 2 ? 3 : 2; for (let k = 0; k < cnt; k++) { const z = (k - (cnt - 1) / 2) * tw(.66) * .56; b.box(.022, .082, .082, w.gold, tx(.66) - .012, wy, z, { bevel: .01 }); b.box(.022, .056, .056, w.glow, tx(.66) - .020, wy, z, { mat: 3, bevel: .006 }); }
  b.tube([-1, -.6, 0, .6, 1].map(a => [tx(1) - .01, top(0) + .045 * (1 - a * a), a * tw(1)]), .022, 6, w.gold); if (n > 2) b.add(new T.SphereGeometry(.042, 8, 6), w.gold, mtx(tx(1) - .01, top(0) + .075, 0));
  /* decks */
  const deckY = u => top(u) - .070 - castle * (1 - sstep(uq - .01, uq + .075, u)), qy = H + castle - .020;
  b.grid(10, 4, (a, c) => { const u = lerp(uq - .01, .965, a); return [X(u) + .05 * sstep(.55, 1, u), deckY(u), (2 * c - 1) * beam(u) * .955]; }, w.deck, { flip: true, mat: 1, uv: (a, c) => [a * L, (2 * c - 1) * B * 15 + .5] });
  b.grid(4, 4, (a, c) => { const u = lerp(.01, uq + .02, a); return [X(u) - .05 * (1 - a), qy, (2 * c - 1) * beam(u) * .96]; }, w.deck, { flip: true, mat: 1, uv: (a, c) => [a * L * .3, (2 * c - 1) * B * 15 + .5] });
  { const u = uq + .03, y1 = deckY(uq + .1), h = qy - y1 + .016, z = beam(u) * 1.86; b.box(.026, h, z, w.hull, X(u), y1 + h / 2, 0, { mat: 1, bevel: .004, uv: (a, c, e) => [e, c * 16] }); b.box(.014, h * .72, .085, w.tar, X(u) + .016, y1 + h * .36, 0, { bevel: .004 }); for (const s of [-1, 1]) b.box(.014, .044, .044, w.glow, X(u) + .017, y1 + h * .58, s * z * .30, { mat: 3, bevel: .004 }); b.box(.032, .020, z, w.gold, X(u) + .006, qy + .012, 0, { bevel: .006 }); }
  /* deck furniture */
  const mu = D.mu, my = u => u < uq + .02 ? qy : deckY(u), hx = X(n === 2 ? .44 : n === 3 ? .57 : .655);
  b.box(.13, .026, .15, w.rail, hx, deckY(.5) + .010, 0, { bevel: .006 }); b.box(.10, .012, .12, w.dark, hx, deckY(.5) + .024, 0, { bevel: .003 });
  const wx = X(uq * .74), wheel = w.mast; b.box(.016, .07, .016, wheel, wx - .02, qy + .035, 0); b.add(new T.TorusGeometry(.044, .008, 5, 12), w.gold, mtx(wx, qy + .078, 0, 0, Math.PI / 2, 0)); for (let k = 0; k < 4; k++) b.box(.006, .116, .008, wheel, wx, qy + .078, 0, { rx: k * Math.PI / 4, bevel: .001 });
  const barrel = (x, z, y, s = 1) => { b.tube([0, .25, .5, .75, 1].map(t => [x, y + t * .074 * s, z]), t => (.026 + .010 * Math.sin(t * Math.PI)) * s, 8, t => t === .25 || t === .75 ? w.iron : w.hull); b.add(new T.CircleGeometry(.026 * s, 8), w.rail, mtx(x, y + .074 * s, z, -Math.PI / 2)); };
  barrel(X(.86), .055, deckY(.86)); if (n > 2) { barrel(X(.86) - .05, -.05, deckY(.84)); barrel(X(uq + .09), -.15, deckY(uq + .1)); } if (n > 3) { barrel(X(uq + .09), .16, deckY(uq + .1)); b.box(.085, .07, .085, w.hull, X(.645), deckY(.6) + .035, .17, { mat: 1, ry: .3 }); }
  /* stern lantern */
  if (!wreck) { b.tube([[tx(1) - .005, top(0) + .03, 0], [tx(1) - .045, top(0) + .12, 0]], .008, 4, w.iron); b.add(new T.CylinderGeometry(.030, .022, .058, 6), w.glow, mtx(tx(1) - .045, top(0) + .148, 0), { mat: 3 }); b.add(new T.ConeGeometry(.040, .036, 6), w.gold, mtx(tx(1) - .045, top(0) + .194, 0)); }
  /* bowsprit, figurehead, jib */
  const bow = [X(1) + .06, top(1) - .01, 0], tip = [hero ? X(1) + .78 : n / 2 - .03, top(1) + (hero ? .36 : .135), 0]; b.tube([bow, wreck ? [bow[0] + .12, bow[1] + .05, .03] : tip], t => lerp(.020, .011, t), 6, w.mast); if (!foe && n === 4) { b.add(new T.IcosahedronGeometry(.050, 1), w.white, mtx(X(1) + .135, top(1) - .040, 0, 0, 0, 0, 1.1, 1, .92)); for (const s of [-1, 1]) b.add(new T.SphereGeometry(.015, 6, 5), w.dark, mtx(X(1) + .172, top(1) - .032, s * .020)); } else b.add(new T.IcosahedronGeometry(.036, 1), w.gold, mtx(X(1) + .120, top(1) - .020, 0, 0, 0, .5, 1.6, 1, 1));
  /* masts and sails: braced and raked so canvas faces a camera above and to the south, whichever way the ship lies */
  const { brace, rake, tall, wide } = D, cb = Math.cos(brace), sb = Math.sin(brace), seg = hi ? 12 : 8;
  const sail = (mx, y, h, W, tile, v0 = 0, v1 = 1, fat = .17) => {
    const P = (a, c) => { const q = 2 * a - 1, half = W / 2 * lerp(1, .84, c), lx = .030 + fat * h * 1.15 * (1 - q * q * .82) * Math.sin(Math.PI * (.10 + .80 * c)) - c * h * rake, lz = q * half; return [mx + lx * cb - lz * sb, y + c * h + .055 * h * (1 - q * q) * (1 - c), lz * cb + lx * sb]; };
    b.grid(seg, seg - 2, P, w.white, { mat: 2, uv: (a, c) => tileUV(tile, a, lerp(v0, v1, c)), sway: (a, c) => .010 * Math.sin(Math.PI * a) * (1 - c * .7), flip: true });
    for (const [c, e] of [[0, 1.10], [1, .96]]) { const half = W / 2 * lerp(1, .84, c) * e, lx = .018 - c * h * rake; b.tube([[mx + lx * cb + half * sb, y + c * h, -half * cb + lx * sb], [mx + lx * cb, y + c * h + .004, lx * sb], [mx + lx * cb - half * sb, y + c * h, half * cb + lx * sb]], t => .010 + .007 * Math.sin(Math.PI * t), 5, w.mast); }
  };
  if (wreck) mu.forEach((u, k) => { /* stumps, a fallen yard and loose planks across the deck */
    const x = X(u), y = my(u), s = k % 2 ? -1 : 1; b.tube([[x, y - .02, 0], [x - .02, y + .13, .015 * s]], t => .027 - .004 * t, 7, w.mast); for (let q = 0; q < 4; q++) b.box(.012, .055, .012, w.deck, x - .02 + .012 * (q % 2 ? 1 : -1), y + .145, .012 * (q > 1 ? 1 : -1) + .015 * s, { rz: (q - 1.5) * .3, bevel: .002 });
    b.tube([[x - .20, y + .045, -.30 * s], [x + .22, y + .055, .36 * s]], t => .020 - .008 * t, 6, w.mast); b.box(.26, .018, .06, w.deck, x + .20, y + .03, -.10 * s, { ry: .7 * s, bevel: .004 });
  });
  else mu.forEach((u, k) => {
    const mx = X(u), y0 = my(u), h = tall[k], lean = -h * .07; b.tube([[mx, y0 - .02, 0], [mx + lean * .5, h * .5, 0], [mx + lean, h, 0]], t => lerp(.027, .013, t), 7, w.mast); b.add(new T.SphereGeometry(.022, 7, 6), w.gold, mtx(mx + lean, h + .008, 0));
    const main = k === (n === 4 ? 1 : n === 3 ? 1 : 0), mizzen = n === 4 && k === 2, base = y0 + (hero ? .34 : mizzen ? .18 : .155), room = h - base - .05, lower = mizzen ? room * .92 : room * .60, W = wide * (main ? 1 : mizzen ? .72 : .90);
    sail(mx, base, lower, W, sailTile); if (!mizzen) sail(mx - lower * rake * .55, base + lower + .030, room * .36, W * .78, 7, 0, 1, .20);
    if (main || n === 2) { const cy = base + lower + .012; b.tube([[mx + lean * .75, cy, 0], [mx + lean * .75, cy + .052, 0]], t => lerp(.046, .060, t), 9, w.hull); b.add(new T.CircleGeometry(.054, 9), w.rail, mtx(mx + lean * .75, cy + .030, 0, -Math.PI / 2)); }
    /* pennant */
    const fx = mx + lean, L2 = main ? .26 : .19; b.grid(6, 1, (a, c) => [fx + .008 + a * L2 * .92, h - .012 - (c - .5) * .085 * (1 - a * .82) + .012 * Math.sin(a * 5), a * L2 * .38 + .014 * Math.sin(a * 6)], paint, { sway: a => a * .035 });
  });
  if (!wreck) { const u = mu[0], fy = tall[0] * .78, A = tip, C = [X(u) - tall[0] * .05, fy, 0], D = [X(1) - .06, top(1) + .055, 0]; b.grid(6, 5, (a, c) => { const p = [0, 1, 2].map(k => lerp(lerp(A[k], C[k], c), lerp(D[k], C[k], c), a)); p[2] += .075 * Math.sin(Math.PI * a) * Math.sin(Math.PI * Math.min(1, c + .12)); return p; }, w.white, { mat: 2, uv: (a, c) => tileUV(7, a * .8, c), sway: (a, c) => .012 * a * (1 - c) }); }
  /* ensign on the stern */
  if (!wreck) { const k = hero ? 1.9 : 1, fx = tx(1) + .05, fy = top(0) + .02, h = .28 * k; b.tube([[fx, fy, 0], [fx - .03, fy + h, 0]], .008 * k, 4, w.gold); b.grid(7, 4, (a, c) => [fx - .028 - a * .10 * k, fy + h + (-.150 + c * .145 - a * .018) * k, (.022 * Math.sin(a * 5.5) + a * .17) * k], w.white, { mat: 2, uv: (a, c) => tileUV(foe ? 9 : 8, 1 - a, c), sway: a => a * .030 }); }
  if (hi) { /* standing rigging, only where it can be resolved */
    const rope = lin(0x4a3222); mu.forEach((u, k) => { const mx = X(u), h = tall[k]; for (const s of [-1, 1]) { const foot = [-.10, -.045, .01, .065].map(d => { const p = side(clamp(u + d / L * 1.2, .02, .95), 1, s, .008); return p; }), hd = [mx - h * .05, h * .74, 0]; for (const f of foot) b.tube([f, hd], .0042, 3, rope); for (let q = 1; q < 9; q++) { const t = q / 9.6, at = f => [0, 1, 2].map(i => lerp(f[i], hd[i], t)); b.tube([at(foot[0]), at(foot[3])], .0030, 3, rope); } } if (k) b.tube([[mx - h * .06, h * .95, 0], [X(mu[k - 1]) - tall[k - 1] * .05, tall[k - 1] * .70, 0]], .0042, 3, rope); });
    b.tube([[X(mu[0]) - tall[0] * .06, tall[0] * .95, 0], tip], .0042, 3, rope); }
  return b.geometry();
}
/* Ring of foam hugging the hull; uv.x runs around, uv.y outward. */
function foamRing(n) {
  const { x0, L, B: B0 } = DIM[n], b = new Build(), B = B0 * (n === 'hero' ? .80 : .92), m = 64, P = k => { const t = (k % m) / m, s = t < .5 ? 1 : -1, a = t < .5 ? t * 2 : 2 - t * 2, u = 1 - Math.pow(1 - a, 1.3); return [x0 + L * u + .02, s * B * (u < .42 ? lerp(.80, 1, sstep(0, .42, u)) : Math.pow(Math.max(0, 1 - Math.pow((u - .42) / .58, 2.5)), .60))]; };
  for (let k = 0; k <= m; k++) { const [x, z] = P(k), [xa, za] = P((k + m - 1) % m), [xb, zb] = P((k + 1) % m); let nx = zb - za, nz = -(xb - xa); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (nx * x + nz * z < 0) { nx = -nx; nz = -nz; } b.vert([x - nx * .05, .022, z - nz * .05], [0, 1, 0], WOOD.white, k / m, 0, 0); b.vert([x + nx * .15, .022, z + nz * .15], [0, 1, 0], WOOD.white, k / m, 1, 0); if (k < m) { const q = k * 2; b.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  return b.geometry();
}
function foamMaterial() {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...U, uFoamC: S.uFoamC, uAmt: { value: 1 } }, vertexShader: GLSL + 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); w.y=.024+max(0.,uWave-.02)*.30*step(1.2,length(modelMatrix[0].xyz)); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: GLSL + `varying vec2 vUv; varying vec3 vW; uniform vec3 uFoamC; uniform float uAmt; void main(){ vec4 n=texture2D(uNoise,vW.xz*.34+vec2(uTime*.018,-uTime*.012)); float b=.5+.5*sin(uTime*1.5+vUv.x*18.8),e=.30+.22*b+(n.r-.5)*.8,a=smoothstep(e+.16,e-.06,vUv.y); a*=.62+.38*smoothstep(.02,.16,n.g); gl_FragColor=vec4(tone(uFoamC*(uSky*.62+uSunC*.44)),a*.80*uAmt);
      #include <colorspace_fragment>
    }` });
}
