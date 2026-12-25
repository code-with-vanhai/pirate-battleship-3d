/* ---------- Effects: one instanced pool of toon sprites (one draw call), a debris pool, burning cells ---------- */
const FX = { SMOKE: 0, DROP: 1, SPARK: 2, RING: 3, FLAME: 4, STAR: 5, COLUMN: 6, FIRE: 7 };
const SPRITE_VS = GLSL + `attribute vec4 aP,aC,aD; varying vec2 q; varying vec4 vC,vD;
void main(){ float a,k=aD.x,c=cos(aD.z),s=sin(aD.z); vec3 b=bendW(aP.xyz,a),r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  q=position.xy*2.; vec2 p=mat2(c,-s,s,c)*q;
  if(k>2.5&&k<3.5){ r=vec3(1.,0.,0.); u=vec3(0.,0.,-1.); }                                   /* rings lie on the water */
  if((k>3.5&&k<4.5)||(k>5.5&&k<6.5)){ p=vec2(q.x*(k>5.?.62:.78),q.y+1.); u=normalize(mix(u,vec3(0.,1.,0.),.55)); }   /* flames and jets stand on their base */
  if(k>3.5&&k<4.5) b+=normalize(uCam-b)*.55;                                                       /* flames win over the sail in front of them */
  vC=aC; vD=aD; gl_Position=projectionMatrix*viewMatrix*vec4(b+(r*p.x+u*p.y)*aP.w,1.); }`;
const SPRITE_FS = GLSL + `varying vec2 q; varying vec4 vC,vD;
void main(){ float k=vD.x,age=vD.y,sd=vD.w,r=length(q),a=0.,add=0.; vec3 c=vC.rgb,li=uSky*.62+uGnd*.25+uSunC*.42+uFlash*.3; vec4 n=texture2D(uNoise,q*.15+sd*.371),m=texture2D(uNoise,q*.31+sd*.713); float w=fwidth(r)*1.2+.004;
  if(k<.5){ float e=r+(n.r-.5)*.62+smoothstep(.40,1.,age)*(.35+m.r*1.1); a=smoothstep(.80+w,.80-w,e); float l=smoothstep(-.55,.55,dot(q,vec2(-.42,.80))+(n.b-.5)*1.1); c=mix(c*.50,c*1.10,l)*(li+.04); if(uBlast.w>.02)c+=vec3(1.,.42,.10)*uBlast.w*.10; }
  else if(k<1.5){ a=smoothstep(.96,max(0.,.92-2.*w),r); c=mix(vec3(.42,.80,.93),vec3(1.),smoothstep(.1,.7,dot(q,vec2(-.4,.75))+.45))*(li+.08); }
  else if(k<2.5){ float f=pow(max(0.,1.-r),2.)*.7+smoothstep(.40,.16,r); c=mix(c,vec3(1.),smoothstep(.20,.0,r)*.55)*min(f,1.); a=min(f,1.); add=.55; }
  else if(k<3.5){ float wd=mix(.26,.07,age),e=abs(r-(.86-wd*.5))+(n.r-.5)*.16; a=smoothstep(wd*.5+w,wd*.5-w,e)*smoothstep(1.,.55,age)*smoothstep(1.,.92,r); c*=mix(li*1.15,vec3(1.),step(1.5,c.r)); }
  else if(k<4.5){ float y=q.y*.5+.5; vec2 p=q; p.x+=(texture2D(uNoise,vec2(sd*.19,y*.22-uTime*.55+sd)).r-.5)*1.5*y*y+.10*sin(uTime*9.+sd*7.+y*5.)*y; float ww=1.18*pow(y+.015,.42)*pow(max(0.,1.-y),.80),d=abs(p.x)/max(ww,.001),e=fwidth(d)+.02; a=smoothstep(1.+e,1.-e,d)*step(y,.985);
    c=vec3(1.,.27,.05); c=mix(c,vec3(1.,.62,.10),smoothstep(.72+e,.72-e,d+y*.42)); c=mix(c,vec3(1.,.93,.52),smoothstep(.46+e,.46-e,d+y*.85)); }
  else if(k<5.5){ float an=atan(q.y,q.x)+sd,sp=pow(.5+.5*cos(an*9.),1.6)*.45+pow(.5+.5*cos(an*5.+1.7),2.)*.30,o=(.30+sp)*mix(.75,1.05,age); a=smoothstep(o+w,o-w,r); c=mix(vec3(1.,.42,.06),vec3(1.,.97,.72),smoothstep(o*.80+w,o*.80-w,r)); a*=1.-smoothstep(.75,1.,age); }
  else if(k<6.5){ float y=q.y*.5+.5,grow=sin(min(age*1.9,1.)*1.5708)*(1.-smoothstep(.55,1.,age)*.75),fing=(texture2D(uNoise,vec2(q.x*.42+sd,sd+age*.12)).r-.5)*.55; float hgt=grow*(.92+fing)-abs(q.x)*.20,ww=.26+.52*pow(y,1.5)+.10*sin(y*9.+sd*5.); float d=abs(q.x)/ww; a=smoothstep(hgt+.02,hgt-.02,y)*smoothstep(1.+w*2.,1.-w*2.,d+(m.r-.5)*.22); a*=1.-smoothstep(.78,1.,age)*step(m.b,.55+(1.-age));
    float st=smoothstep(.44,.56,texture2D(uNoise,vec2(q.x*.55+sd,y*.16-uTime*.45)).r); c=mix(vec3(.38,.78,.92),vec3(1.),max(st,smoothstep(.55,.85,max(d,y/max(hgt,.01)))))*(li*1.16+.12); }
  else { float h=1.22-age*1.55+(n.r-.5)*.85-r*.42,e=r+(n.b-.5)*.40+smoothstep(.55,1.,age)*(.25+m.r); a=smoothstep(.84+w,.84-w,e); vec3 dark=mix(vec3(.10,.075,.085),vec3(.30,.25,.26),smoothstep(-.5,.6,dot(q,vec2(-.4,.8))))*(li+.12);
    c=mix(dark,vec3(.86,.17,.045),smoothstep(.08,.16,h)); c=mix(c,vec3(1.,.52,.07),smoothstep(.34,.41,h)); c=mix(c,vec3(1.,.90,.45),smoothstep(.62,.70,h)); c=mix(c,vec3(1.15,1.1,.95),smoothstep(.88,.98,h)); }
  a*=vC.a; if(a<.004)discard; gl_FragColor=vec4(tone(c)*mix(a,vC.a,add),a*(1.-add));
  #include <colorspace_fragment>
}`;
class Sprites {
  constructor(max) {
    this.max = max; this.list = []; const base = new T.PlaneGeometry(1, 1), g = this.geo = new T.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
    for (const k of ['aP', 'aC', 'aD']) { const a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0;
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 40;
  }
  /* k kind; p,v position and velocity; s,[end] size; life s; g gravity; drag; c colour; a alpha; rot, spin; wait delay; loop: lives until removed */
  add(o) { if (this.list.length >= this.max) return null; const n = { t: -(o.wait ?? 0), life: 1, g: 0, drag: 0, a: 1, rot: 0, spin: 0, m: 1, v: [0, 0, 0], c: [1, 1, 1], e: o.s, seed: Math.random() * 17, ...o, p: [...o.p] }; this.list.push(n); return n; }
  step(dt) {
    const { aP, aC, aD } = this.geo.attributes, P = aP.array, C = aC.array, D = aD.array, L = this.list; let n = 0, w = 0;
    for (const o of L) {
      o.t += dt; if (o.dead || (!o.loop && o.t >= o.life)) continue; L[w++] = o; if (o.t < 0) continue;
      const f = Math.exp(-o.drag * dt); o.v[0] *= f; o.v[1] = o.v[1] * f - o.g * dt; o.v[2] *= f; for (let i = 0; i < 3; i++) o.p[i] += o.v[i] * dt; o.rot += o.spin * dt; if (o.g && o.p[1] < 0) { o.dead = true; if (o.k === FX.DROP && o.s > .035) this.queue.push({ k: FX.RING, p: [o.p[0], .03, o.p[2]], s: .03, e: .16, life: .45, a: .8 }); continue; }
      const q = o.loop ? 0 : o.t / o.life, grow = o.loop ? Math.min(1, o.t * 3) : 1, size = lerp(o.s, o.e, 1 - (1 - q) ** 2) * grow * o.m, i = n++ * 4, fade = o.loop ? 1 : Math.min(1, (1 - q) * 5);
      P[i] = o.p[0]; P[i + 1] = o.p[1]; P[i + 2] = o.p[2]; P[i + 3] = size; C[i] = o.c[0]; C[i + 1] = o.c[1]; C[i + 2] = o.c[2]; C[i + 3] = o.a * (o.k === FX.SPARK || o.k === FX.DROP ? fade : 1); D[i] = o.k; D[i + 1] = q; D[i + 2] = o.rot; D[i + 3] = o.seed;
    }
    L.length = w; for (const o of this.queue.splice(0)) this.add(o); this.geo.instanceCount = n; aP.needsUpdate = aC.needsUpdate = aD.needsUpdate = true;
  }
  queue = [];
}
class Debris {
  constructor(max) { const g = new Build().box(.30, .035, .085, lin(0xffffff), 0, 0, 0, { bevel: .01, mat: 1, uv: (a, c, e) => [a * 2, .5] }).geometry(); this.m = new T.InstancedMesh(g, toon(), max); this.m.count = 0; this.m.frustumCulled = false; this.m.layers.enable(1); this.max = max; this.list = []; this.col = [0xb0602f, 0x7d4726, 0x3a2a28].map(lin); this.m.setColorAt(0, this.col[0]); }
  add(p, n, power) { for (let k = 0; k < n && this.list.length < this.max; k++) { const a = Math.random() * TAU, q = power * (.45 + Math.random() * .75); this.list.push({ p: [...p], v: [Math.cos(a) * q, 1.7 + Math.random() * 2.3 * power, Math.sin(a) * q], r: [Math.random() * 6, Math.random() * 6, Math.random() * 6], w: [(Math.random() - .5) * 14, (Math.random() - .5) * 14, (Math.random() - .5) * 14], s: .6 + Math.random() * .7, t: 0, col: Math.floor(Math.random() * 3) }); } }
  step(dt, splash) {
    let w = 0; for (const o of this.list) { o.t += dt; if (!o.wet) { o.v[1] -= 6.5 * dt; for (let i = 0; i < 3; i++) { o.p[i] += o.v[i] * dt; o.r[i] += o.w[i] * dt; } if (o.p[1] < 0) { o.wet = o.t; o.r = [0, o.r[1], 0]; splash(o.p); } } else { o.p[1] = .012 + .012 * Math.sin(o.t * 3 + o.r[1]); }
      const left = o.wet ? 1 - sstep(1.6, 2.6, o.t - o.wet) : 1; if (left <= 0) continue; this.m.setMatrixAt(w, mtx(o.p[0], o.p[1], o.p[2], o.r[0], o.r[1], o.r[2], o.s * left)); this.m.setColorAt(w, this.col[o.col]); this.list[w++] = o; }
    this.list.length = w; this.m.count = w; this.m.instanceMatrix.needsUpdate = true; if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true;
  }
}
class Effects {
  constructor(scene, low) { this.low = low; this.s = new Sprites(low ? 420 : 900); this.d = new Debris(low ? 28 : 56); this.fires = new Map(); this.blast = 0; this.shake = () => { }; scene.add(this.s.mesh, this.d.m); }
  n(k) { return this.low ? Math.ceil(k * .6) : k; }
  light(p, k) { U.uBlast.value.set(p[0], p[1] + .5, p[2], k); this.blast = k; }
  muzzle(p, dir) {   // dir: unit xz
    const s = this.s; s.add({ k: FX.STAR, p, s: .20, e: .42, life: .12 }); this.light(p, .8);
    for (let k = 0; k < this.n(9); k++) { const q = .35 + Math.random() * 1.5, j = () => (Math.random() - .5) * .5; s.add({ k: k < 3 ? FX.FIRE : FX.SMOKE, p, v: [dir[0] * q + j(), .15 + Math.random() * .5, dir[1] * q + j()], drag: 2.4, s: .08, e: .20 + Math.random() * .12, life: .5 + Math.random() * .6, c: [.86, .84, .84], rot: Math.random() * 6 }); }
  }
  splash(p) {
    const s = this.s, [x, , z] = p; s.add({ k: FX.COLUMN, p: [x, 0, z], s: .74, e: .82, life: 1.0 }); s.add({ k: FX.COLUMN, p: [x - .13, 0, z + .05], s: .46, e: .54, life: .8, wait: .05 }); s.add({ k: FX.COLUMN, p: [x + .15, 0, z + .04], s: .40, e: .48, life: .85, wait: .09 });
    for (let k = 0; k < this.n(40); k++) { const a = Math.random() * TAU, q = .30 + Math.random() * .95; s.add({ k: FX.DROP, p: [x + Math.cos(a) * .10, .10, z + Math.sin(a) * .10], v: [Math.cos(a) * q, 1.7 + Math.random() * 2.3, Math.sin(a) * q], g: 5.6, s: .026 + Math.random() * .044, e: .022, life: 1.6, wait: Math.random() * .12 }); }
    for (let k = 0; k < 3; k++) s.add({ k: FX.RING, p: [x, .03 + k * .004, z], s: .12, e: .62 + k * .26, life: .9 + k * .35, wait: k * .16, a: .95 });
    for (let k = 0; k < this.n(7); k++) { const a = k / 7 * TAU + Math.random() * .5; s.add({ k: FX.SMOKE, p: [x + Math.cos(a) * .20, .05, z + Math.sin(a) * .20], v: [Math.cos(a) * .8, .12, Math.sin(a) * .8], drag: 2.6, s: .06, e: .15, life: .6, c: [.80, .95, 1], a: .55, rot: a, wait: .10 }); }
  }
  explode(p, big = 1) {
    const s = this.s, [x, , z] = p, y = .20; this.light([x, y, z], 2.0 * big); this.shake(.045 * big);
    s.add({ k: FX.STAR, p: [x, y + .12, z], s: .55 * big, e: .98 * big, life: .16, rot: Math.random() * 6 }); s.add({ k: FX.RING, p: [x, .05, z], s: .2, e: 1.15 * big, life: .5, c: [2, .75, .25], a: .9 }); s.add({ k: FX.RING, p: [x, .03, z], s: .2, e: .95 * big, life: 1.1, wait: .06 });
    for (let k = 0; k < this.n(15); k++) { const a = Math.random() * TAU, q = Math.random() * .95 * big; s.add({ k: FX.FIRE, p: [x + Math.cos(a) * .10, y + Math.random() * .16, z + Math.sin(a) * .10], v: [Math.cos(a) * q, .35 + Math.random() * 1.25 * big, Math.sin(a) * q], drag: 2.7, s: .14 * big, e: (.26 + Math.random() * .22) * big, life: .65 + Math.random() * .65, rot: Math.random() * 6, spin: Math.random() - .5, wait: Math.random() * .10 }); }
    for (let k = 0; k < this.n(8); k++) { const a = Math.random() * TAU; s.add({ k: FX.SMOKE, p: [x, y + .1, z], v: [Math.cos(a) * .35 + .15, .7 + Math.random() * .7, Math.sin(a) * .35 - .1], drag: .9, s: .15, e: .38 * big, life: 1.4 + Math.random() * 1.1, c: [.32, .28, .30], rot: Math.random() * 6, spin: (Math.random() - .5) * .8, wait: .18 + Math.random() * .3 }); }
    for (let k = 0; k < this.n(18); k++) { const a = Math.random() * TAU, q = 1 + Math.random() * 2.2; s.add({ k: FX.SPARK, p: [x, y, z], v: [Math.cos(a) * q, 1.2 + Math.random() * 2.6, Math.sin(a) * q], g: 5, drag: .6, s: .075, e: .03, life: .6 + Math.random() * .6, c: [1, .62, .18] }); }
    this.d.add([x, y, z], this.n(Math.round(7 * big)), big);
  }
  /* A burning cell: standing flames plus a thin, wind-blown smoke column. Kept under .75 high so the next row stays readable. */
  burn(key, p, k = 1) {
    if (this.fires.has(key)) return; const f = { p, k, next: 0, sprites: [[0, 0, .30], [-.15, .06, .20], [.16, .05, .22]].map(([dx, dz, s]) => this.s.add({ k: FX.FLAME, p: [p[0] + dx * k, p[1], p[2] + dz * k], at: [p[0] + dx * k, p[2] + dz * k], s: s * k, loop: true })) }; this.fires.set(key, f);
  }
  /* Flames obey the rule for rigs (Stage.shipFrame): the flatter the line of sight, the nearer to the front of their cell they burn and the lower, so the centre of the cell behind always shows.
     A tip .59 high on a base at .06, leaning .12 back with the billboard, may cover at most .84 of the way to that centre. */
  lean(f, eye) { const dx = eye.x - f.p[0], dz = eye.z - f.p[2], d = Math.hypot(dx, dz), slope = eye.y / d, near = .30 * (1 - sstep(.6, .95, slope)), m = clamp((.84 + near - .06 / slope) / (.59 / slope + .12), .4, 1); for (const o of f.sprites) if (o) { o.m = m; o.p[0] = o.at[0] + dx / d * near; o.p[2] = o.at[1] + dz / d * near; } }
  douse(key) { const f = this.fires.get(key); if (f) { f.sprites.forEach(o => { if (o) { o.loop = false; o.life = o.t + .3; o.e = 0; } }); this.fires.delete(key); } }
  clear() { for (const k of [...this.fires.keys()]) this.douse(k); this.s.list.length = 0; this.d.list.length = 0; U.uBlast.value.w = this.blast = 0; }
  bubbles(p, len, vertical) { for (let k = 0; k < this.n(len * 12); k++) { const t = (Math.random() - .5) * len, w = (Math.random() - .5) * .7, at = [p[0] + (vertical ? w : t), .03, p[2] + (vertical ? t : w)]; this.s.add({ k: k % 3 ? FX.DROP : FX.RING, p: at, v: k % 3 ? [0, .3 + Math.random() * .7, 0] : [0, 0, 0], g: k % 3 ? 2.6 : 0, s: k % 3 ? .03 + Math.random() * .04 : .05, e: k % 3 ? .02 : .30, life: k % 3 ? 1.2 : 1.1, wait: Math.random() * 1.7, a: .9 }); } }
  firework(p, c) { this.light([p[0], p[1] - 2, p[2]], 1.2); for (let k = 0; k < this.n(84); k++) { const u = Math.random() * 2 - 1, a = Math.random() * TAU, w = Math.sqrt(1 - u * u), q = 2.5 + Math.random() * .7; this.s.add({ k: FX.SPARK, p, v: [Math.cos(a) * w * q, u * q, Math.sin(a) * w * q], g: .9, drag: 1.1, s: .17, e: .05, life: 1.2 + Math.random() * .8, c: k % 6 ? c : [1, .95, .7] }); } this.s.add({ k: FX.SPARK, p, s: 1.3, e: .3, life: .3, c }); }
  step(dt, eye) {
    this.blast *= Math.exp(-dt * 5); U.uBlast.value.w = this.blast < .01 ? 0 : this.blast; for (const [key, f] of this.fires) if (!key.startsWith('hero')) this.lean(f, eye);
    for (const f of this.fires.values()) if ((f.next -= dt) < 0) { f.next = (this.low ? .55 : .34) * (.8 + Math.random() * .4); this.s.add({ k: FX.SMOKE, p: [f.p[0] + (Math.random() - .5) * .12, f.p[1] + .34 * f.k, f.p[2]], v: [.13 + Math.random() * .08, .34 + Math.random() * .10, -.10], s: .055, e: .17 * f.k, life: 1.7, c: [.24, .21, .24], a: .82, rot: Math.random() * 6, spin: .4 }); }
    this.d.step(dt, p => this.s.add({ k: FX.RING, p: [p[0], .03, p[2]], s: .04, e: .26, life: .6 })); this.s.step(dt);
  }
}
