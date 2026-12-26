/* ---------- Water: depth-tinted sea, lace foam, shore wash, and the two framed boards drawn into the surface ---------- */
const BOARD_X = 5.1;   // board centres sit at -BOARD_X (ours) and +BOARD_X (enemy); one cell = one unit
const S = {            // sea-only uniforms
  uDepth: U.uDepth, uNormal: { value: null }, uBdOn: { value: new T.Vector2(0, 0) }, uCells: { value: null }, uGlowMap: { value: null },
  uSel: { value: new T.Vector4(0, 0, -1, 0) }, uHov: { value: new T.Vector4(0, 0, -1, 0) }, uShal: { value: lin(0x7ff0dc) }, uMid: { value: lin(0x14a9c4) }, uDeepC: { value: lin(0x0a69ad) },
  uFoamC: { value: lin(0xffffff) }, uOwnC: { value: lin(0x0f86b4) }, uFoeC: { value: lin(0x14528f) }, uLineC: { value: lin(0xffffff) }, uDim: { value: new T.Vector2(1, 1) }
};
/* Three crossing swells with sharpened crests. swellAt() is the same function in JS, for anything that floats. */
const SWELL = [[.52, .30, 1.05, 0, .46], [-.27, .74, 1.32, 1.3, .30], [1.05, -.62, 1.9, 4, .24]];
const WAVE = `
float boardD(vec2 p){ vec2 a=abs(p-vec2(-${BOARD_X},0.)),b=abs(p-vec2(${BOARD_X},0.)); return min(max(a.x,a.y),max(b.x,b.y)); }
vec3 swell(vec2 p){ vec3 r=vec3(0.); float x,e; ${SWELL.map(([a, b, w, o, h]) => `x=dot(p,vec2(${a},${b}))-uTime*${w.toFixed(2)}+${o.toFixed(1)}; e=exp(sin(x)-1.)*2.31; r+=vec3((e-1.31),e*cos(x)*vec2(${a},${b}))*${h.toFixed(2)};`).join(' ')} return r; }
`;
const swellAt = (x, z, t) => { let h = 0; for (const [a, b, w, o, k] of SWELL) h += (Math.exp(Math.sin(a * x + b * z - t * w + o) - 1) * 2.31 - 1.31) * k; return h; };
const SEA_VS = GLSL + WAVE + `
varying vec3 vW,vV; varying float vHz,vH,vAng,vCalm; uniform vec2 uBdOn;
void main(){
  vec2 rgt=vec2(-uBendF.y,uBendF.x),p=uBendC+uBendF*position.z+rgt*position.x; float calm=mix(1.,smoothstep(4.6,7.4,boardD(p)),max(uBdOn.x,uBdOn.y)); vCalm=.12+.88*calm; float h=swell(p).x; vH=h;
  vec3 w=vec3(p.x,h*uWave*vCalm*smoothstep(170.,40.,length(p-uBendC)),p.y); vW=w; float a; vec3 b=bendW(w,a); vAng=a; vV=viewL(b,a); vHz=hazeAt(w); gl_Position=projectionMatrix*viewMatrix*vec4(b,1.);
}`;
const SEA_FS = GLSL + GLSL_SHADOW + WAVE + `
varying vec3 vW,vV; varying float vHz,vH,vAng,vCalm; uniform sampler2D uDepth,uNormal,uCells,uGlowMap;
uniform vec2 uBdOn,uDim; uniform vec4 uSel,uHov; uniform vec3 uShal,uMid,uDeepC,uFoamC,uOwnC,uFoeC,uLineC;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float drops(vec2 p,float t){ vec2 i=floor(p),f=fract(p)-.5; float h=hash(i),q=fract(t*(.8+.5*h)+h*7.); vec2 o=vec2(hash(i+3.1),hash(i+7.7))*.5-.25; float r=length(f-o); return smoothstep(.05,.0,abs(r-q*.42))*(1.-q)*step(.35,h); }
/* Foam as lace: th sets how much of each cell wall is covered, so patches thicken in the middle and dissolve into strands. */
float lace(float e,float th){ return smoothstep(th*.44+.012,th*.44-.075,e)*smoothstep(0.,.12,th); }
void main(){
  vec2 p=vW.xz; float t=uTime,dist=length(vV); vec3 V=vV/dist; vec2 fp=fwidth(p); float near=1.-smoothstep(.05,.30,max(fp.x,fp.y));  /* world units per pixel, so long lenses keep detail */
  vec4 D=texture2D(uDepth,p/128.+.5); float dep=D.r,sd=D.g*8.;
  vec4 a=texture2D(uNormal,p*.043+vec2(t*.0075,t*.0045)),b=texture2D(uNormal,p*.131+vec2(-t*.015,t*.011));
  vec2 rp=(a.xy-.5)*.62+(b.zw-.5)*1.05,sl=rp*(.24+uStorm*.36+uRain*.10)*(.4+.6*near)+swell(p).yz*uWave*vCalm*1.25; vec3 N=normalize(vec3(-sl.x,1.,-sl.y));
  vec4 n1=texture2D(uNoise,p*.0185+vec2(t*.0016,0.)),n2=texture2D(uNoise,p*.197+rp*.05+vec2(t*.008,-t*.006)),n3=texture2D(uNoise,p*.43-rp*.06-vec2(t*.012,t*.004));
  vec2 wd=vec2(p.x*.83+p.y*.56,p.y*.83-p.x*.56); vec4 m1=texture2D(uNoise,wd*vec2(.013,.037)+vec2(t*.0045,-t*.0012),3.2);   /* biased mip: only the broad shapes */
  /* body colour */
  float d2=clamp(dep+(n1.r-.5)*.22,0.,1.); vec3 c=mix(uShal,uMid,smoothstep(.02,.42,d2)); c=mix(c,uDeepC,smoothstep(.36,1.,d2)); c*=.90+.22*n1.b;
  float shal=smoothstep(.55,.05,dep),lit=-dot(rp,normalize(uSun.xz)); c=mix(c,c*vec3(.40,.70,.66)*(.8+.5*n3.b),D.b*.78*(1.-uFog*.4));
  float body=mix(.86,1.12,smoothstep(-.16,.17,lit))+.16*smoothstep(.10,.34,lit)*near-(n2.r-.5)*.05; c*=mix(1.,body,.55+.45*near);   /* painted facets: lee side, sun side, crest accent */
  c=mix(c,uShal*.8,clamp(vH*vCalm,0.,1.)*smoothstep(.04,.24,uWave)*.34);                                                   /* light through the crests */
  float ca=pow(clamp(1.-min(n2.g,n3.g)*1.7,0.,1.),6.); c+=ca*shal*vec3(.30,.38,.28)*near*(1.-uStorm)*(1.-uRain*.6);
  /* foam */
  float edge=n2.g*.86+(n3.g-.28)*.22,th=smoothstep(.50-.08*uStorm,.74,m1.r)*.50;
  th=max(th,smoothstep(.42,1.05,vH+(m1.b-.5)*1.1)*smoothstep(.08,.24,uWave)*vCalm*.95); float foam=lace(edge,th*smoothstep(.12,.9,vCalm))*(.35+.65*near)*mix(.50,.90,max(uStorm,smoothstep(.45,.9,th)));
  float w=sd+(n2.r-.5)*.9+(n1.b-.5)*.5,lip=smoothstep(.36,.10,w),k=fract(w*.60+t*.085),roll=smoothstep(0.,.06,k)*smoothstep(.30,.10,k)*smoothstep(4.2,.6,w); foam=max(foam,max(lip,roll*(.35+.65*smoothstep(.55,.15,n3.g))*.85));
  /* light */
  float sh=(vAng<.01&&vHz<.05)?shadowAt(vec3(p.x,.04,p.y)):1.; float cs=smoothstep(.46,.66,texture2D(uNoise,p*.0068+t*vec2(.0016,.0006)).r)*(1.-uStorm)*(1.-uFog)*(1.-uRain); c*=1.-.20*cs;
  vec3 li=uGnd*.95+uSky*.42+uSunC*.46*mix(.30,1.,sh); c*=li;
  float nv=max(dot(N,V),0.),F=min(.02+.98*pow(1.-nv,5.),.62)*mix(1.,.62,smoothstep(0.,.6,vAng)); vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 sky=mix(uHaze,uZen,pow(R.y,.55)); c=mix(c,sky,F);
  float rs=max(dot(R,uGlowDir),0.); vec3 spk=uGlowC*(pow(rs,420.)*2.2+pow(rs,60.)*.26)*(1.-uFog*.6);
  /* sky glints ride ahead of the camera, so the default view always has moving light on the water */
  vec3 G=normalize(vec3(uBendF.x*.60+uBendF.y*.30,.80,uBendF.y*.60-uBendF.x*.30)); vec4 pin=texture2D(uNoise,p*.83+rp*.3); float gs=max(dot(reflect(-V,normalize(vec3(-rp.x*.55,1.,-rp.y*.55))),G),0.); spk+=(uSunC*.7+uSky*.5)*(1.-uStorm)*smoothstep(.945,.995,gs)*smoothstep(.24,.09,pin.a)*step(.88,fract(pin.r*7.+t*.35))*near*smoothstep(.005,.014,max(fp.x,fp.y))*(1.-uFog*.5);
  spk*=mix(1.,.42,uStorm); c+=spk*mix(.25,1.,sh);
  if(uRain+uStorm>.02){ float rr=(drops(p*1.7,t*1.7)+drops(p*2.6+4.,t*1.9+.4))*near; c+=rr*(uSky*.26+.02)*max(uRain,uStorm*.8); }
  c=mix(c,uFoamC*(uSky*.60+uSunC*.44*mix(.45,1.,sh)),clamp(foam,0.,.94));
  /* boards: calm framed water, rope grid, cell states (derivatives are taken before the branch) */
  vec2 q=p-vec2(p.x<0.?-${BOARD_X}:${BOARD_X},0.),g=q+4.,fw=fwidth(g);
  float on=p.x<0.?uBdOn.x:uBdOn.y,m=max(abs(q.x),abs(q.y)),in1=smoothstep(4.05,4.0,m)*on;
  if(in1>.001){
    float foe=step(0.,p.x),dim=foe>.5?uDim.y:uDim.x; vec2 ce=floor(g),f=fract(g)-.5; float ck=mod(ce.x+ce.y,2.),r=length(f),lum=dot(uSky+uSunC*.4,vec3(.33));
    vec3 bc=mix(uOwnC,uFoeC,foe)*mix(.94,1.06,ck)*(.88+.24*n1.b)*(1.+(body-1.)*.8)*li*1.06; bc+=ca*.018*lum; bc=mix(bc,sky,F*.8); bc+=spk*.8*mix(.25,1.,sh);
    vec4 st=texture2D(uCells,vec2((ce.x+.5+8.*foe)/16.,(ce.y+.5)/8.)); vec4 gw=texture2D(uGlowMap,vec2((clamp(g.x,.5,7.5)+8.*foe)/16.,g.y/8.));
    if(uSel.z>-.5&&abs(uSel.z-foe)<.5){ vec2 s=abs(ce-uSel.xy); float lane=(s.x<.5||s.y<.5)?1.:0.,here=(s.x<.5&&s.y<.5)?1.:0.; bc+=uSel.w*(lane*.075+here*.26)*vec3(1.,.76,.26)*(.35+lum); }
    if(uHov.z>-.5&&abs(uHov.z-foe)<.5&&abs(ce.x-uHov.x)<.5&&abs(ce.y-uHov.y)<.5) bc+=uHov.w*vec3(.75,.95,1.)*(.10+.22*lum);
    vec2 ed=.5-abs(f); float wob=n3.r; vec2 lw=vec2(.010+.012*wob); vec2 l2=1.-smoothstep(lw,lw+fw*1.2,ed); float line=max(l2.x,l2.y);
    vec2 e2=.5-abs(fract(g-vec2(.018,.045))-.5); vec2 l3=1.-smoothstep(vec2(.02),vec2(.02)+fw*1.8,e2); bc*=1.-.26*max(l3.x,l3.y);                 /* soft shadow under the rope */
    bc=mix(bc,uLineC*(.55+.45*lum/(lum+.25)),line*.74);
    float rq=fract(t*.22+hash(ce)),ring=smoothstep(.058,.022,abs(r-.255+.02*(wob-.5)))+.5*smoothstep(.030,.0,abs(r-.22-.26*rq))*(1.-rq); bc=mix(bc,uFoamC*(uLineC*.4+.6),clamp(ring*st.r,0.,1.));
    bc=mix(bc,vec3(.10,.018,.012),st.g*smoothstep(.52,.12,r)*.80); bc+=vec3(1.,.34,.06)*gw.g*(.16+.05*sin(t*7.+ce.x*3.)+uLamp*.12); bc=mix(bc,vec3(.105,.018,.035),st.b*.62);
    bc*=dim; c=mix(c,bc,in1);
  }
  c+=on*uLamp*vec3(1.,.50,.14)*.40/(1.+2.4*dot(abs(q)-4.4,abs(q)-4.4));
  if(uBlast.w>.001){ vec2 e=uBlast.xz-p; c+=vec3(1.,.42,.10)*uBlast.w*.95/(1.+dot(e,e)*1.9); }
  c+=uFlash*vec3(.16,.22,.34)*(.4+.6*F+foam);
  c=mix(c,uHaze+uFlash*vec3(.10,.13,.2),vHz); gl_FragColor=vec4(tone(c),1.);
  #include <colorspace_fragment>
}`;

function normalTexture() {   // RG: long waves, BA: short chop. Both tile; crests lie across the wind, as on a real sea.
  const N = 256, d = new Uint8Array(N * N * 4);
  const field = (seed, lo, hi, n) => { const r = rng(seed), w = Array.from({ length: n }, (_, i) => { const k = lo * Math.pow(hi / lo, i / (n - 1)), q = 1.02 + (r() + r() + r() - 1.5) * 1.5, kx = Math.round(Math.cos(q) * k), ky = Math.round(Math.sin(q) * k) || 1; return [kx, ky, r() * TAU, Math.pow(Math.hypot(kx, ky), -.85)]; }); return (x, y) => { let gx = 0, gy = 0; for (const [a, b, p, m] of w) { const s = (a * x + b * y) * TAU + p, c = Math.exp(Math.sin(s) - 1) * Math.cos(s) * m; gx += a * c; gy += b * c; } return [gx, gy]; }; };
  const A = field(5, 4, 18, 18), B = field(77, 6, 30, 28), raw = new Float32Array(N * N * 4), rms = [0, 0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const [a, b] = A(x / N, y / N), [c, e] = B(x / N, y / N), k = (y * N + x) * 4; raw.set([a, b, c, e], k); rms[0] += a * a + b * b; rms[1] += c * c + e * e; }
  for (let k = 0; k < raw.length; k++) d[k] = clamp(raw[k] / Math.sqrt(rms[k % 4 >> 1] / (2 * N * N)) / 6.8 + .5, 0, 1) * 255;   // 3.4 sigma fills the byte, so nothing clips
  return tiled(d, N);
}
function seaMesh(low) {   // rows are dense where the sea rolls over, and grow with distance
  const k = low ? 1.7 : 1, zs = [], xs = [0]; for (let z = -46; z < -13; z += 3 * k) zs.push(z); for (let z = -13; z < 20; z += .36 * k) zs.push(z); for (let z = 20, d = .5 * k; z < 420; d *= 1.13, z += d) zs.push(z); zs.push(420);
  for (let x = 0, d = .62 * k; x < 330; d *= x > 13 ? 1.24 : 1) { x += d; xs.push(x); xs.unshift(-x); }
  const P = [], I = [], w = xs.length; for (const z of zs) for (const x of xs) P.push(x * (z > 60 ? 1 + (z - 60) / 200 : 1), 0, z);
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const m = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: SEA_VS, fragmentShader: SEA_FS, uniforms: { ...U, ...S }, side: T.DoubleSide })); m.frustumCulled = false; m.renderOrder = -5; return m;
}
