/* ---------- Sky dome, baked cumulus, mist, lightning, rain ---------- */
const FULL = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };   // one screen-covering triangle
const SKY = { uCl: { value: lin(0xffffff) }, uClS: { value: lin(0xa9c4e8) }, uInv: { value: new T.Matrix4() }, uDisc: { value: 1 }, uStars: { value: 0 } };
/* Looked up in the un-rolled frame, so the dome's horizon is always the sea's apparent horizon. */
function skyMesh() {
  const m = new T.Mesh(FULL(), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...U, ...SKY }, vertexShader: `uniform mat4 uInv; varying vec3 vD; void main(){ vec4 p=uInv*vec4(position.xy,1.,1.); vD=p.xyz/p.w; gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader: GLSL + `varying vec3 vD; uniform vec3 uCl; uniform float uDisc,uStars;
    void main(){ vec3 d=normalize(vD); float f=dot(d.xz,uBendF),ca=cos(uBend.z),sa=sin(uBend.z),t=f*ca-d.y*sa,n=f*sa+d.y*ca; d.xz+=uBendF*(t-f); d.y=n;
      float y=max(d.y,0.); vec3 c=mix(uHaze,uZen,pow(smoothstep(-.01,.50,y),.62)); float s=max(dot(normalize(d),uGlowDir),0.); c+=uGlowC*(pow(s,6.)*.26+pow(s,60.)*.45)*uDisc; c=mix(c,uGlowC*.6+vec3(.95,.92,.80),smoothstep(.9982,.9988,s)*uDisc);
      vec2 q=d.xz/(d.y+.22); float ci=smoothstep(.52,.84,texture2D(uNoise,q*vec2(.10,.26)+uTime*.0009).r)*smoothstep(.07,.30,y); c=mix(c,uCl,ci*.42*(1.-uFog));
      vec4 st=texture2D(uNoise,q*1.3); c+=uStars*smoothstep(.055,.0,st.a)*smoothstep(.50,.72,st.r)*smoothstep(.05,.25,y)*.9; c+=uFlash*vec3(.22,.28,.44)*(1.-y*.6);
      gl_FragColor=vec4(tone(c),1.);
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = -10; return m;
}
/* Eight cumulus shapes baked once on the GPU: towers with cauliflower cells, lit as a relief. R = light, A = shape; weather recolours them. */
function bakeClouds(gl, size) {
  const rt = new T.WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, depthBuffer: false });
  const m = new T.Mesh(FULL(), new T.ShaderMaterial({ depthTest: false, uniforms: { uNoise: U.uNoise }, vertexShader: 'varying vec2 q; void main(){ q=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `precision highp float; varying vec2 q; uniform sampler2D uNoise;
    float H(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
    float dome(vec2 p){ float d=texture2D(uNoise,p).a; return sqrt(max(0.,1.-d*d*1.9)); }
    /* x: signed inside distance, y: relief height. Puffs piled on a flat base, then two octaves of small round bumps. */
    vec2 rel(vec2 u,float k){
      vec2 v=u+(texture2D(uNoise,u*.21+k*.31).rb-.5)*.07; float f=-1.,h=0.,wide=.60+.24*H(k*5.+1.),tall=.26+.30*H(k*9.+2.),lean=(H(k*4.+7.)-.5)*.8;
      for(int i=0;i<18;i++){ float q=float(i),a=mod(q*.618+H(k),1.)*2.-1.; float e=pow(max(0.,1.-pow(abs(a-lean*.5)/1.25,2.)),1.2); float r=(.085+.085*H(k*3.+q*5.1))*(.55+.75*e); vec2 c=vec2(a*wide,.13+r*.5+e*tall*pow(H(k*11.+q*2.3),.6)); vec2 d=v-c; float g=r-length(d); f=max(f,g); h=max(h,sqrt(max(0.,r*r-dot(d,d)))+r*.5); }
      float sk=.115*sqrt(max(0.,1.-pow(abs(v.x)/(wide+.12),2.))); f=max(f,sk-abs(v.y-.17)); h=max(h,sqrt(max(0.,sk*sk-(v.y-.17)*(v.y-.17))));
      float b=dome(v*.43+k*.17),b2=dome(v*.95+k*.41); return vec2(f+(b-.66)*.040+(b2-.66)*.012,h+(b-.6)*.030+(b2-.6)*.008); }
    void main(){ vec2 c=vec2(q.x*2.,q.y*4.),i=floor(c),u=fract(c); float k=i.x+i.y*2.; u.x=u.x*2.-1.; float e=.010; vec2 r=rel(u,k),rx=rel(u+vec2(e,0.),k),ry=rel(u+vec2(0.,e),k);
      vec3 n=normalize(vec3(-(rx.y-r.y)/e,-(ry.y-r.y)/e,1.15)); float l=clamp(dot(n,normalize(vec3(-.50,.74,.46))),0.,1.); l=.34+.66*smoothstep(-.05,.90,l); l*=mix(.58,1.05,smoothstep(.10,.50,u.y));
      float al=smoothstep(.0,.014,r.x)*smoothstep(.05,.20,u.y+(texture2D(uNoise,u*vec2(.5,.2)+k*.2).r-.5)*.14)*smoothstep(1.,.94,abs(u.x)); gl_FragColor=vec4(clamp(l,0.,1.),0.,0.,al); }` }));
  m.frustumCulled = false; const s = new T.Scene(); s.add(m); const old = gl.getRenderTarget(); gl.setRenderTarget(rt); gl.render(s, new T.Camera()); gl.setRenderTarget(old); m.geometry.dispose(); m.material.dispose(); return rt.texture;
}
const BILL_VS = GLSL + `attribute vec4 aPos,aBox; attribute vec3 aX; varying vec2 vUv; varying vec4 vX; uniform float uDrift; varying float vHz;
  void main(){ vec3 w=aPos.xyz; float an=uTime*uDrift*aPos.w; float cs=cos(an),sn=sin(an); w.xz=mat2(cs,-sn,sn,cs)*w.xz; float a; vec3 b=bendW(w,a);
  vec3 rgt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); b+=rgt*position.x*aBox.x+up*position.y*aBox.y*mix(1.,uBend.w,step(.001,a)); vUv=uv; vX=vec4(aX,aBox.z); vHz=aBox.w; gl_Position=projectionMatrix*viewMatrix*vec4(b,1.); }`;
function billboards(list, fragment, uniforms, opt = {}) { // list: [x,y,z,speed, w,h,index,extra, a,b,c]
  const base = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(), at = (n, f) => new T.InstancedBufferAttribute(new Float32Array(list.flatMap(f)), n); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
  g.setAttribute('aPos', at(4, q => q.slice(0, 4))); g.setAttribute('aBox', at(4, q => q.slice(4, 8))); g.setAttribute('aX', at(3, q => [q[8] ?? 0, q[9] ?? 0, q[10] ?? 0])); g.instanceCount = list.length;
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: BILL_VS, fragmentShader: GLSL + 'varying vec2 vUv; varying vec4 vX; varying float vHz;' + fragment, uniforms: { ...U, uDrift: { value: 0 }, ...uniforms }, ...opt })); m.frustumCulled = false; return m;
}
/* Blended but sorted with the opaque pass, so the islands paint over them. */
const BEHIND = { transparent: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false };
function buildSky(gl, scene, low) {
  const r = rng(1551), clouds = [];
  for (let i = 0; i < 30; i++) { const a = i / 30 * TAU + r() * .16, big = i % 3 === 0, R = 205 + r() * 50, w = big ? 92 + r() * 46 : 34 + r() * 34; clouds.push([Math.sin(a) * R, w * .235 - 3 + (big ? 0 : r() * 7), -Math.cos(a) * R, .6 + r() * .6, w, w * .5, i % 8, r()]); }
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + r() * .4, R = 210; clouds.push([Math.sin(a) * R, 62 + r() * 46, -Math.cos(a) * R, 1.2, 52 + r() * 50, 20 + r() * 9, Math.floor(r() * 8), r()]); }
  const cloud = billboards(clouds, `uniform sampler2D uTex; uniform vec3 uCl,uClS; void main(){ float i=vX.w; vec2 u=vec2((vUv.x*.98+.01+mod(i,2.))*.5,(floor(i/2.)+vUv.y*.98+.01)*.25); vec4 t=texture2D(uTex,u); float L=smoothstep(.20,.86,t.r); vec3 c=mix(uClS,uCl,L)+uFlash*vec3(.5,.62,.95)*L; c=mix(c,uHaze,.10+.42*smoothstep(.55,.12,vUv.y)); gl_FragColor=vec4(tone(c),t.a*(1.-uFog*.82));
    #include <colorspace_fragment>
  }`, { uTex: { value: bakeClouds(gl, low ? 1024 : 2048) }, uCl: SKY.uCl, uClS: SKY.uClS, uDrift: { value: .0022 } }, BEHIND); cloud.renderOrder = -9;
  const mist = []; for (let i = 0; i < (low ? 20 : 34); i++) { const a = r() * TAU, R = 15 + Math.pow(r(), .8) * 44, w = 18 + r() * 20; mist.push([Math.sin(a) * R, .7 + r() * 1.9, -Math.cos(a) * R, r() < .5 ? 1 : -1, w, 2.6 + r() * 3.6, r(), 0]); }
  const bank = billboards(mist, `void main(){ vec2 q=vUv*2.-1.; float n=texture2D(uNoise,vec2(vUv.x*.30+vX.w*3.+uTime*.006,vUv.y*.16+vX.w)).r; float a=(1.-smoothstep(.15,1.,abs(q.x)))*(1.-smoothstep(.0,.95,abs(q.y+.15)))*smoothstep(.26,.66,n); a*=uFog*.60+uRain*.20+uStorm*.10; if(a<.004)discard; gl_FragColor=vec4(tone(mix(uHaze,uSky,.12)*1.02+uFlash*.12),a);
    #include <colorspace_fragment>
  }`, { uDrift: { value: .008 } }); bank.renderOrder = 20;
  const bolt = billboards([[0, 23, -150, 0, 34, 52, 0, 0]], `uniform sampler2D uTex; uniform float uBolt; void main(){ float a=texture2D(uTex,vUv).r; gl_FragColor=vec4(vec3(.75,.86,1.)*uBolt*(.5+a),a*uBolt); }`, { uTex: { value: boltTexture(3) }, uBolt: { value: 0 } }, { ...BEHIND, blendDst: T.OneFactor }); bolt.renderOrder = -8;
  scene.add(skyMesh(), cloud, bank, bolt); return { cloud, bank, bolt };
}
function boltTexture(seed) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), r = rng(seed); g.lineCap = 'round'; g.lineJoin = 'round';
  const path = (x, y, y1, w, d) => { const p = [[x, y]]; let kink = (r() - .5) * 20; while (y < y1) { y += 12 + r() * 26; x += kink + (r() - .5) * 34; if (r() < .35) kink = (r() - .5) * 26; p.push([x, y]); if (d < 2 && r() < .24) path(x, y, y + 60 + r() * 120, w * .5, d + 1); } for (const [W, a] of [[w * 9, .06], [w * 5, .12], [w * 2.6, .3], [w, 1]]) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = W; g.beginPath(); p.forEach(([u, v], i) => i ? g.lineTo(u, v) : g.moveTo(u, v)); g.stroke(); } };
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 512); path(128, 4, 480, 4.6, 0); return new T.CanvasTexture(c);
}
/* Rain is a screen-space overlay: three depths of streaks, identical in every camera. */
function rainMesh() {
  const m = new T.Mesh(FULL(), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { ...U, uAsp: { value: 1 }, uAmt: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: GLSL + `varying vec2 q; uniform float uAsp,uAmt; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
    float layer(vec2 p,float n,float sp,float len){ p.x+=p.y*(.11+.17*uStorm); p.x*=n; float id=floor(p.x),r=h(vec2(id,n)); float y=p.y*len+uTime*sp*(.8+.4*r)+r*17.; float k=floor(y); float a=h(vec2(id,k)); float x=fract(p.x)-.5-(a-.5)*.6; float f=fract(y); return step(.52-.22*uStorm,a)*smoothstep(.07,.0,abs(x))*smoothstep(0.,.55,f)*smoothstep(1.,.86,f); }
    void main(){ vec2 p=vec2(q.x*uAsp,q.y); float a=layer(p,34.,3.6,1.15)*.50+layer(p*1.0+3.,64.,3.1,1.9)*.34+layer(p+7.,110.,2.6,2.8)*.22; a*=uAmt; if(a<.004)discard; gl_FragColor=vec4(mix(vec3(.78,.88,.96),vec3(.62,.74,.92),uStorm)+uFlash*.3,a*.62); }` }));
  m.frustumCulled = false; m.renderOrder = 60; return m;
}
