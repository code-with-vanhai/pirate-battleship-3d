/* ---------- Light and colour per weather. Every value is interpolated, so switching is one 1.5 s blend ---------- */
const sunAt = (az, el) => V3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));   // az 0 = north, clockwise
/* sun = key light (lights and shadows); glowDir = where the disc sits in the sky and glitters on the water. */
const WEATHER = {
  sun:   { sun: sunAt(-2.20, .80), glowDir: sunAt(-2.20, .80), sunC: [0xffe6b8, 1.42], sky: [0xbfe4ff, .74], gnd: [0x9fbdb8, .46], glow: [0xffdf9e, 1], haze: 0xc4ecfb, zen: 0x1277d6, cl: 0xffffff, clS: 0x8fb4e6, shal: 0x86f2dc, mid: 0x14b0c6, deep: 0x0a6cb0, own: 0x1290b8, foe: 0x1b5a98, line: 0xf2ffff, foam: 0xffffff, storm: 0, rain: 0, fog: 0, lamp: 0, wave: .055, d0: 26, d1: 118, disc: 1, stars: 0 },
  gold:  { sun: sunAt(-2.05, .52), glowDir: sunAt(.055, .085), sunC: [0xffc27a, 1.50], sky: [0xb9b2e6, .70], gnd: [0xd98a6a, .40], glow: [0xffb45a, 1.25], haze: 0xffc98a, zen: 0x3a6fc4, cl: 0xffe2b8, clS: 0xb07aa8, shal: 0x8fe6cf, mid: 0x1c93a8, deep: 0x17588f, own: 0x1f86a8, foe: 0x2a5590, line: 0xfff3dc, foam: 0xfff1dc, storm: 0, rain: 0, fog: 0, lamp: .45, wave: .085, d0: 22, d1: 112, disc: 1, stars: 0 },
  dusk:  { sun: sunAt(-2.05, .52), glowDir: sunAt(.06, .02), sunC: [0xffb08a, .86], sky: [0x7d74c8, .62], gnd: [0x7a4a78, .40], glow: [0xff8a4a, 1.0], haze: 0xe8877e, zen: 0x1c1f5c, cl: 0xe59aa0, clS: 0x4b3a7c, shal: 0x5fb8bd, mid: 0x1c5f86, deep: 0x142f5c, own: 0x1f86a8, foe: 0x2a5590, line: 0xfff3dc, foam: 0xf3d8dc, storm: 0, rain: 0, fog: 0, lamp: .9, wave: .085, d0: 22, d1: 112, disc: .5, stars: .9 },
  rain:  { sun: sunAt(-1.95, .95), glowDir: sunAt(-1.95, .95), sunC: [0xd4e2ec, .50], sky: [0xb4c8d6, .80], gnd: [0x5f8590, .44], glow: [0xd8e4ec, 1], haze: 0xa3b8c4, zen: 0x4d687e, cl: 0xbccad5, clS: 0x5c7387, shal: 0x74c9bd, mid: 0x2c8d9f, deep: 0x1f5f7f, own: 0x1e7596, foe: 0x274f7c, line: 0xeaf7fb, foam: 0xf0f7fa, storm: 0, rain: 1, fog: .10, lamp: .35, wave: .10, d0: 16, d1: 78, disc: .12, stars: 0 },
  fog:   { sun: sunAt(-1.75, .42), glowDir: sunAt(-.62, .17), sunC: [0xffd9b4, .72], sky: [0xdcd8e6, .84], gnd: [0x8fa6a8, .46], glow: [0xffd0a0, 1], haze: 0xf0dfd2, zen: 0xa9bfd4, cl: 0xfff3e4, clS: 0xcdbfd0, shal: 0xa6e2d2, mid: 0x5cafb4, deep: 0x3d8799, own: 0x2e8ba3, foe: 0x3a6590, line: 0xffffff, foam: 0xfffaf2, storm: 0, rain: 0, fog: 1, lamp: .62, wave: .035, d0: 9, d1: 47, disc: .85, stars: 0 },
  storm: { sun: sunAt(-1.75, .62), glowDir: sunAt(-.55, .42), sunC: [0xa9c2ff, .42], sky: [0x4a62a4, .56], gnd: [0x1d3a5a, .42], glow: [0x9fb9ff, 1], haze: 0x2f416e, zen: 0x0c1433, cl: 0x5a6fa6, clS: 0x161f42, shal: 0x3f8f9c, mid: 0x1a4a6e, deep: 0x0f2c52, own: 0x1b567f, foe: 0x232f66, line: 0xbfeaff, foam: 0xd6ecff, storm: 1, rain: .55, fog: .05, lamp: 1, wave: .25, d0: 18, d1: 92, disc: .30, stars: 0 }
};
const COLOR_SINKS = { sunC: U.uSunC, sky: U.uSky, gnd: U.uGnd, glow: U.uGlowC, haze: U.uHaze, zen: U.uZen, cl: SKY.uCl, clS: SKY.uClS, shal: S.uShal, mid: S.uMid, deep: S.uDeepC, own: S.uOwnC, foe: S.uFoeC, line: S.uLineC, foam: S.uFoamC };
const NUM_SINKS = { storm: U.uStorm, rain: U.uRain, fog: U.uFog, lamp: U.uLamp, wave: U.uWave, disc: SKY.uDisc, stars: SKY.uStars }, DIR_SINKS = { sun: U.uSun, glowDir: U.uGlowDir };
for (const w of Object.values(WEATHER)) for (const k in COLOR_SINKS) w[k] = Array.isArray(w[k]) ? lin(w[k][0]).multiplyScalar(w[k][1]) : lin(w[k]);
function applyWeather(from, to, t) { // from: snapshot, t: 0..1
  for (const k in COLOR_SINKS) COLOR_SINKS[k].value.copy(from[k]).lerp(to[k], t);
  for (const k in NUM_SINKS) NUM_SINKS[k].value = lerp(from[k], to[k], t);
  for (const k in DIR_SINKS) DIR_SINKS[k].value.copy(from[k]).lerp(to[k], t).normalize(); U.uHazeD.value.set(lerp(from.d0, to.d0, t), lerp(from.d1, to.d1, t));
}
function snapshotWeather() { const o = { d0: U.uHazeD.value.x, d1: U.uHazeD.value.y }; for (const k in COLOR_SINKS) o[k] = COLOR_SINKS[k].value.clone(); for (const k in DIR_SINKS) o[k] = DIR_SINKS[k].value.clone(); for (const k in NUM_SINKS) o[k] = NUM_SINKS[k].value; return o; }

/* ---------- Shadow pass: one directional map around the action, casters on layer 1 ---------- */
class Shadow {
  constructor(size) {
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 60); this.cam.layers.set(1); this.rt = new T.WebGLRenderTarget(size, size, { depthBuffer: true });
    const d = new T.DepthTexture(size, size, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; this.rt.depthTexture = d; U.uShadow.value = d; U.uShadowE.value = 1.15 / size;
    this.mat = new T.ShaderMaterial({ uniforms: { ...U, uSway: { value: 1 } }, side: T.DoubleSide, colorWrite: false, vertexShader: GLSL + `attribute vec2 mat; uniform float uSway; void main(){
      #ifdef USE_INSTANCING
        mat4 M=modelMatrix*instanceMatrix;
      #else
        mat4 M=modelMatrix;
      #endif
      vec4 w=M*vec4(position,1.); if(mat.y>0.){ float g=1.+uStorm*1.7,q=uTime*(2.1+uStorm*1.6)+w.x*1.7+w.z*1.3+position.y*2.2; w.xyz+=mat.y*uSway*g*vec3(sin(q),.35*sin(q*1.7+1.),cos(q*.83)); } gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' });
  }
  render(gl, scene, cx, cz, hw, hd, top = 1.8) {
    const c = this.cam, s = U.uSun.value, L = V3(s.x, Math.max(s.y, .42), s.z).normalize(); c.position.set(cx, 0, cz).addScaledVector(L, 28); c.up.set(0, 1, 0); c.lookAt(cx, 0, cz); c.updateMatrixWorld(); const inv = c.matrixWorldInverse.copy(c.matrixWorld).invert(), q = V3(0, 0, 0); let x = 0, y = 0;
    for (const a of [-hw, hw]) for (const b of [-hd, hd]) for (const h of [0, top]) { q.set(cx + a, h, cz + b).applyMatrix4(inv); x = Math.max(x, Math.abs(q.x)); y = Math.max(y, Math.abs(q.y)); }
    c.left = -x; c.right = x; c.top = y; c.bottom = -y; c.updateProjectionMatrix(); U.uShadowM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(inv);
    const o = scene.overrideMaterial, rt = gl.getRenderTarget(); scene.overrideMaterial = this.mat; gl.setRenderTarget(this.rt); gl.clear(); gl.render(scene, c); gl.setRenderTarget(rt); scene.overrideMaterial = o;
  }
}
