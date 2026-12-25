/* ---------- Boards: a floating timber dock around 8x8 cells of real sea, plaques, floats, reticle and cell markers ---------- */
const HALF = 4, TEAM = [lin(0x1f7f9c), lin(0xb0283a)];
const cellX = (foe, c) => (foe ? BOARD_X : -BOARD_X) - HALF + .5 + c % 8, cellZ = c => -HALF + .5 + (c >> 3);

/* side: dock width left/right, end: dock width top/bottom (portrait phones use a slim side so cells keep 40 px). */
function dockGeometry(foe, side, end) {
  const b = new Build(), flags = new Build(), r = rng(foe ? 71 : 29), tint = foe ? [0x8a6a5c, 0x755648, 0x9a7a68] : [0xc98f55, 0xb67a42, 0xdaa368], woods = tint.map(lin), dark = lin(foe ? 0x3a2630 : 0x6a3f24), rope = lin(0xe6cf9c), iron = lin(0x39404d), team = TEAM[+foe], gold = lin(0xffc04a);
  const X = HALF + .06 + side, Z = HALF + .06 + end, plank = (w, d, x, z, alongX) => { const k = Math.floor(r() * 9); b.box(w, .055, d, woods[Math.floor(r() * 3)].clone().multiplyScalar(.86 + r() * .26), x + (r() - .5) * .012, .105 + (r() - .5) * .014, z + (r() - .5) * .02, { ry: (r() - .5) * .014, bevel: .012, mat: 1, uv: (a, c, e) => [(alongX ? a : e) * 1.6 + k, k + .5] }); };
  for (const s of [-1, 1]) {
    const nx = Math.round(2 * X / .27), nz = Math.round(2 * HALF / .27);
    for (let k = 0; k < nx; k++) plank(2 * X / nx - .018, end, -X + (k + .5) * 2 * X / nx, s * (HALF + .06 + end / 2), false);
    for (let k = 0; k < nz; k++) plank(side, 2 * HALF / nz - .018, s * (HALF + .06 + side / 2), -HALF + (k + .5) * 2 * HALF / nz, true);
    /* rim beams: painted inside edge, tarred outside edge */
    b.box(2 * HALF + .20, .16, .085, team, 0, .085, s * (HALF + .055), { bevel: .02 }); b.box(.085, .16, 2 * HALF + .20, team, s * (HALF + .055), .085, 0, { bevel: .02 });
    b.box(2 * X + .06, .13, .09, dark, 0, .050, s * Z, { bevel: .02 }); b.box(.09, .13, 2 * Z + .06, dark, s * X, .050, 0, { bevel: .02 });
    b.box(2 * HALF + .16, .022, .030, gold, 0, .172, s * (HALF + .055), { bevel: .006 }); b.box(.030, .022, 2 * HALF + .16, gold, s * (HALF + .055), .172, 0, { bevel: .006 });
  }
  /* floats under the outer edge */
  const keg = (x, z, along) => b.tube([0, .2, .5, .8, 1].map(t => along ? [x + (t - .5) * .62, .01, z] : [x, .01, z + (t - .5) * .62]), t => .115 + .035 * Math.sin(t * Math.PI), 9, t => Math.abs(t - .5) > .2 && Math.abs(t - .5) < .4 ? iron : dark);
  for (const s of [-1, 1]) { for (const x of [-3, 0, 3]) keg(x, s * (Z + .10), true); for (const z of [-3, 0, 3]) keg(s * (X + .10), z, false); }
  /* bollards with swagged rope on the outer edge */
  const post = (x, z, h) => { b.tube([[x, .06, z], [x, .13 + h, z]], t => .046 - .006 * t, 7, dark); b.add(new T.SphereGeometry(.050, 8, 5), foe ? team : gold, mtx(x, .14 + h, z, 0, 0, 0, 1, .6, 1)); };
  const swag = (x0, z0, x1, z1, h) => b.tube([0, .2, .4, .6, .8, 1].map(t => [lerp(x0, x1, t), .11 + h - .07 * Math.sin(Math.PI * t), lerp(z0, z1, t)]), .016, 5, rope);
  for (const s of [-1, 1]) { const zs = [-3, -1, 1, 3], h = .11, ox = X - .055, oz = Z - .055; zs.forEach((q, i) => { post(q, s * oz, h); if (i) swag(zs[i - 1], s * oz, q, s * oz, h); if (side > .5) { post(s * ox, q, h); if (i) swag(s * ox, zs[i - 1], s * ox, q, h); } }); }
  /* corner posts: lantern on ours, iron fire basket on theirs; low enough that a corner cell stays visible over them even from the deck */
  const lamps = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (HALF + .06 + side * .5), z = sz * (HALF + .06 + end * .5), H = .36; b.box(.30, .07, .30, dark, x, .145, z, { bevel: .02, ry: .785 }); b.tube([[x, .10, z], [x, H * .5, z], [x, H, z]], t => .072 - .016 * t, 8, t => t > .55 && t < .7 ? rope : dark); b.tube([[x, H * .34, z], [x, H * .46, z]], .078, 8, rope);
    if (foe) { b.tube([[x, H, z], [x, H + .05, z], [x, H + .14, z]], t => .035 + .055 * t, 8, iron, { mat: 4 }); b.add(new T.IcosahedronGeometry(.070, 1), lin(0xff5a24), mtx(x, H + .15, z, 0, 0, 0, 1, .9, 1), { mat: 3 }); }
    else { b.add(new T.CylinderGeometry(.078, .062, .026, 6), iron, mtx(x, H + .013, z), { mat: 4 }); b.add(new T.CylinderGeometry(.056, .050, .115, 6), lin(0xffb84a), mtx(x, H + .083, z), { mat: 3 }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; b.tube([[x + Math.cos(a) * .060, H + .02, z + Math.sin(a) * .060], [x + Math.cos(a) * .066, H + .145, z + Math.sin(a) * .066]], .006, 3, iron); } b.add(new T.ConeGeometry(.094, .075, 6), iron, mtx(x, H + .178, z), { mat: 4 }); }
    lamps.push([x, H + .10, z]);
    if (sz < 0) { /* team flags on the far corners */ const top = 1.42, fx = x + .02; flags.tube([[x, H + .1, z], [x, top, z]], .013, 5, foe ? iron : gold); flags.grid(8, 3, (a, c) => [fx + a * .52, top - .02 - .24 + c * .24 - a * .03, z + .035 * Math.sin(a * 6) + a * .08], lin(0xffffff), { mat: 2, uv: (a, c) => tileUV(foe ? 9 : 8, a, c), sway: a => a * .04 }); }
  }
  /* cargo: small props that make each dock its own place */
  const barrel = (x, z, s) => { b.tube([0, .25, .5, .75, 1].map(t => [x, .13 + t * .21 * s, z]), t => (.072 + .024 * Math.sin(t * Math.PI)) * s, 9, t => t === .25 || t === .75 ? iron : woods[1]); b.add(new T.CircleGeometry(.070 * s, 9), dark, mtx(x, .13 + .21 * s, z, -Math.PI / 2)); };
  if (side > .5) { /* a jetty on the outer side, so cargo never sits on a plaque */
    const o = foe ? 1 : -1, x0 = o * (X + .06), W = .92, z0 = 1.35, N = 7; for (let k = 0; k < N; k++) plank(W, 1.72 / N - .018, x0 + o * W / 2, z0 + (k - (N - 1) / 2) * 1.72 / N, true); b.box(W, .12, .08, dark, x0 + o * W / 2, .05, z0 - .88, { bevel: .02 }); b.box(W, .12, .08, dark, x0 + o * W / 2, .05, z0 + .88, { bevel: .02 }); b.box(.08, .12, 1.84, dark, x0 + o * W, .05, z0, { bevel: .02 }); keg(x0 + o * (W + .10), z0 - .5, false); keg(x0 + o * (W + .10), z0 + .5, false);
    const x = x0 + o * .50; barrel(x + .16, z0 - .52, 1.15); barrel(x - .09, z0 - .62, 1.05); barrel(x + .06, z0 - .34, .95); b.box(.34, .28, .34, woods[2], x + .10, .27, z0 + .16, { ry: .35, mat: 1, bevel: .02, uv: (a, c, e) => [a + e, c * 12] }); b.box(.22, .19, .22, woods[0], x + .08, .505, z0 + .15, { ry: -.3, mat: 1, bevel: .02, uv: (a, c, e) => [a + e, c * 14] }); for (let k = 0; k < 3; k++) b.add(new T.TorusGeometry(.125 - k * .014, .028, 5, 16), rope, mtx(x - .02, .150 + k * .042, z0 + .62, Math.PI / 2)); }
  return { geometry: b.geometry(), flags: flags.geometry(), lamps };
}

/* Plaques A-H / 1-8. Quads spin in quarter turns with the camera, so they are never upside down. */
function labelAtlas(font) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.textAlign = 'center';
  [...'ABCDEFGH12345678'].forEach((ch, k) => { g.save(); g.translate(k % 4 * 128 + 64, (k >> 2) * 128 + 64); g.beginPath(); g.roundRect(-55, -55, 110, 110, 22); g.fillStyle = '#4a2a1a'; g.fill(); g.beginPath(); g.roundRect(-47, -49, 94, 92, 17); g.fillStyle = '#ffeec8'; g.fill(); g.fillStyle = '#2a1726'; g.font = `88px ${font}`; g.fillText(ch, 0, 29); g.restore(); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
/* Built around the board centre and parented to its dock. Slim docks (phones) carry the row numbers inside column A, chess-app style. */
function labelMesh(atlas, side, end, slim) {
  const at = []; for (let k = 0; k < 8; k++) { for (const s of [-1, 1]) at.push([k - 3.5, .142, s * (HALF + .06 + end / 2), .54, k]); if (slim) at.push([-3.835, .06, k - 3.82, .34, k + 8]); else for (const s of [-1, 1]) at.push([s * (HALF + .06 + side / 2), .142, k - 3.5, .54, k + 8]); }
  const base = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv); g.setAttribute('aP', new T.InstancedBufferAttribute(new Float32Array(at.flatMap(q => q.slice(0, 4))), 4)); g.setAttribute('aK', new T.InstancedBufferAttribute(new Float32Array(at.map(q => q[4])), 1)); g.instanceCount = at.length;
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: !slim, side: T.DoubleSide, uniforms: { ...U, uTex: { value: atlas }, uTurn: { value: 0 } },
    vertexShader: GLSL + `attribute vec4 aP; attribute float aK; uniform float uTurn; varying vec2 vUv; varying vec3 vW; void main(){ float c=cos(uTurn),s=sin(uTurn); vec2 q=mat2(c,-s,s,c)*vec2(position.x,-position.y)*aP.w; vec3 w=(modelMatrix*vec4(aP.xyz+vec3(q.x,0.,q.y),1.)).xyz; vUv=(vec2(mod(aK,4.),3.-floor(aK/4.))+uv)*.25; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: GLSL + GLSL_SHADOW + `uniform sampler2D uTex; varying vec2 vUv; varying vec3 vW; void main(){ vec4 t=texture2D(uTex,vUv); if(t.a<.02)discard; vec3 c=t.rgb*max(uGnd*.4+uSky*.85+uSunC*.5*mix(.4,1.,shadowAt(vW)),vec3(.46,.44,.48))+t.rgb*uFlash*.4; gl_FragColor=vec4(tone(c),t.a);
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = 4; return m;
}

/* Cork floats at the net's crossings. */
function floatsMesh(low) {
  const g = new Build().add(new T.IcosahedronGeometry(1, low ? 0 : 1), p => p.y > -.1 ? lin(0xfff0cf) : lin(0xc86a3a), mtx()).geometry(), m = new T.InstancedMesh(g, toon(), 49); let k = 0;
  for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) m.setMatrixAt(k++, mtx(i - 4, .022, j - 4, 0, i * j, 0, .058, .045, .058)); m.frustumCulled = false; return m;
}
/* Miss: a white buoy with a navy belt. Hit on unknown water: crossed, smouldering planks. */
function buoyGeometry() {
  const b = new Build(), white = lin(0xffffff), navy = lin(0x1c3b5e); b.add(new T.SphereGeometry(.150, 14, 10), p => Math.abs(p.y - .012) < .036 ? navy : white, mtx(0, .035, 0)); b.tube([[0, .17, 0], [0, .235, 0]], .022, 6, navy); b.add(new T.SphereGeometry(.036, 8, 6), lin(0xffc04a), mtx(0, .25, 0)); return b.geometry();
}
function wreckageGeometry() {
  const b = new Build(), char = lin(0x3a221c), ember = lin(0xff5a1c); for (const s of [-1, 1]) { b.box(.80, .060, .150, char, 0, .062 + s * .012, 0, { ry: s * .785, bevel: .02, mat: 1, uv: (a, c, e) => [a * 2, e * 9] }); for (const e of [-1, 1]) b.box(.050, .064, .154, ember, e * .372 * Math.cos(.785), .063 + s * .012, -e * s * .372 * Math.sin(.785), { ry: s * .785, bevel: .012, mat: 3 }); } return b.geometry();
}

const FLAT_VS = GLSL + 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
const flatPlane = (w = 1, h = w) => new T.PlaneGeometry(w, h).rotateX(-Math.PI / 2);
/* Grid lines seen through hulls and sails: the depth test is inverted, so this only paints where a ship covers the net. */
function xrayMesh() {
  const g = new T.Group(); for (const bx of [-BOARD_X, BOARD_X]) { const m = new T.Mesh(flatPlane(8), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthFunc: T.GreaterDepth, uniforms: { ...U, uLineC: S.uLineC }, vertexShader: FLAT_VS, fragmentShader: GLSL + 'varying vec2 vUv; varying vec3 vW; uniform vec3 uLineC; void main(){ vec2 g=vUv*8.,e=.5-abs(fract(g)-.5),f=fwidth(g); vec2 l=1.-smoothstep(vec2(.012),vec2(.012)+f*1.3,e); gl_FragColor=vec4(uLineC,max(l.x,l.y)*.42);\n#include <colorspace_fragment>\n}' })); m.position.set(bx, .05, 0); m.renderOrder = 6; g.add(m); } return g;
}
/* Aim: gold brackets, a turning dashed ring, and a shaft of light that stays visible from the deck. */
function reticle() {
  const g = new T.Group(), u = { ...U, uCol: { value: lin(0xffa400) }, uK: { value: 1 }, uLow: { value: 0 } };
  const flat = new T.Mesh(flatPlane(1.36), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: u, vertexShader: FLAT_VS, fragmentShader: GLSL + `varying vec2 vUv; varying vec3 vW; uniform vec3 uCol; uniform float uK;
    void main(){ vec2 p=(vUv-.5)*1.36; float br=.5+.5*sin(uTime*4.6),o=.485+.035*br; vec2 a=abs(p); float w=fwidth(p.x)+.001;
      float bx=max(a.x,a.y),ed=smoothstep(o+.042+w,o+.042,bx)*smoothstep(o-.034-w,o-.034,bx)*step(.24,min(a.x,a.y)),sd=smoothstep(o+.070+w,o+.070,bx)*smoothstep(o-.062-w,o-.062,bx)*step(.21,min(a.x,a.y));
      float r=length(p),an=atan(p.y,p.x)+uTime*.8,rg=smoothstep(.030+w,.030,abs(r-.265))*smoothstep(.30,.36,abs(fract(an*8./6.2832)-.5)*2.*.9+.12),dt=smoothstep(.052+w,.052,r); float cr=max(smoothstep(.017+w,.017,a.x)*step(.10,a.y)*step(a.y,.20),smoothstep(.017+w,.017,a.y)*step(.10,a.x)*step(a.x,.20));
      float k=max(ed,max(rg,max(dt,cr))),rs=smoothstep(.062+w,.062,abs(r-.265)); float al=max(k,max(sd*.92,rs*.60)); vec3 c=mix(vec3(.06,.025,.04),mix(uCol,vec3(1.,.80,.25),br*.30),k); gl_FragColor=vec4(c,al*uK);
      #include <colorspace_fragment>
    }` })); flat.position.y = .07; flat.renderOrder = 30;
  const pil = new T.Mesh(new T.CylinderGeometry(.40, .46, 1.05, 28, 1, true).translate(0, .53, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: u, vertexShader: FLAT_VS, fragmentShader: GLSL + 'varying vec2 vUv; varying vec3 vW; uniform vec3 uCol; uniform float uK,uLow; void main(){ float s=.65+.35*sin(vUv.x*37.7+uTime*1.6); gl_FragColor=vec4(uCol,pow(1.-vUv.y,2.2)*.42*uLow*s*uK);\n#include <colorspace_fragment>\n}' })); pil.renderOrder = 31;
  g.add(flat, pil); g.visible = false; g.userData.u = u; return g;
}
/* Rounded rectangle around a footprint: dashed red for a sunk ship, solid green/red for placement. */
function outlineMesh(len, vertical) {
  const u = { ...U, uCol: { value: lin(0xff4a3a) }, uSize: { value: new T.Vector2(vertical ? 1 : len, vertical ? len : 1) }, uDash: { value: 1 }, uFill: { value: 0 }, uK: { value: 1 } };
  const m = new T.Mesh(flatPlane(1).scale(u.uSize.value.x + .3, 1, u.uSize.value.y + .3), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: u, vertexShader: FLAT_VS, fragmentShader: GLSL + `varying vec2 vUv; varying vec3 vW; uniform vec3 uCol; uniform vec2 uSize; uniform float uDash,uFill,uK;
    void main(){ vec2 p=(vUv-.5)*(uSize+.3),h=uSize*.5-.055; vec2 d=abs(p)-h+.16; float s=length(max(d,0.))+min(max(d.x,d.y),0.)-.16,w=fwidth(s)+.001; float line=smoothstep(.034+w,.034,abs(s)),halo=smoothstep(.068+w,.068,abs(s));
      float run=abs(p.x)/h.x>abs(p.y)/h.y?p.y*sign(p.x):-p.x*sign(p.y); float da=mix(1.,smoothstep(.40,.46,abs(fract(run*2.8-uTime*.35)-.5)+.16),uDash); float in1=smoothstep(w,-w,s); vec3 c=mix(vec3(.08,.02,.04),uCol,line); float a=max(halo*.8*da,line*da); a=max(a,in1*uFill); if(line*da<.01&&in1*uFill>halo*.8*da)c=uCol; gl_FragColor=vec4(c,a*uK);
      #include <colorspace_fragment>
    }` })); m.renderOrder = 26; m.position.y = .055; m.userData.u = u; return m;
}
/* Skull badge that hovers over a wreck and always faces the camera. */
function badgeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#1b1020'; g.beginPath(); g.arc(64, 64, 60, 0, TAU); g.fill(); g.fillStyle = '#e23a3f'; g.beginPath(); g.arc(64, 64, 53, 0, TAU); g.fill(); emblem(g, 'skull', 64, 66, 41, '#fff4dc', '#9a1626'); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
function glowTexture() { const N = 64, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x - 31.5, y - 31.5) / 31.5, v = Math.pow(Math.max(0, 1 - r), 2.2) * 255; d.set([v, v, v, 255], (y * N + x) * 4); } return tiled(d, N, false); }
function lampGlows(points) {   // [x,y,z] world; warm halo, only while lanterns burn
  const m = billboards(points.map(([x, y, z], k) => [x, y, z, 0, 1.25, 1.25, k * .37, 0]), 'uniform sampler2D uTex; void main(){ float g=texture2D(uTex,vUv).r,f=.88+.12*sin(uTime*(7.+vX.w)+vX.w*9.); gl_FragColor=vec4(vec3(1.,.55,.18)*g*uLamp*f*.85,1.);\n#include <colorspace_fragment>\n}', { uTex: { value: glowTexture() } }, { blending: T.AdditiveBlending }); m.renderOrder = 22; return m;
}
