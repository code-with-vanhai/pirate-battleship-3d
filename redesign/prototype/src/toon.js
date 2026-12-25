/* ---------- Toon material. mat.x: 0 plain, 1 planks, 2 cloth (atlas), 3 glow, 4 metal, 5 rock, 6 leaf card (atlas), 7 sand; mat.y: wind sway ---------- */
const TOON_VS = GLSL + `
attribute vec3 color; attribute vec2 mat; varying vec3 vC,vN,vW,vV,vO; varying vec2 vUv; varying float vMat,vHz; uniform float uSway;
void main(){
  vC=color; vUv=uv; vMat=mat.x; vO=position;
  #ifdef USE_INSTANCING
    mat4 M=modelMatrix*instanceMatrix;
    #ifdef USE_INSTANCING_COLOR
      vC*=instanceColor;
    #endif
  #else
    mat4 M=modelMatrix;
  #endif
  vec4 w=M*vec4(position,1.);
  if(mat.y>0.){ float g=1.+uStorm*1.7,q=uTime*(2.1+uStorm*1.6)+w.x*1.7+w.z*1.3+position.y*2.2; w.xyz+=mat.y*uSway*g*vec3(sin(q),.35*sin(q*1.7+1.),cos(q*.83)); }
  vW=w.xyz; vN=normalize(mat3(M)*normal); float a; vec3 b=bendW(vW,a); vV=viewL(b,a); vHz=hazeAt(vW);
  gl_Position=projectionMatrix*viewMatrix*vec4(b,1.);
}`;
const TOON_FS = GLSL + GLSL_SHADOW + `
varying vec3 vC,vN,vW,vV,vO; varying vec2 vUv; varying float vMat,vHz;
uniform sampler2D uAtlas; uniform float uChar,uAlpha,uBoards; uniform vec3 uTint; uniform vec4 uFlat;
#define IS(k) (abs(vMat-k)<.5)
#ifdef ROCK
/* Cliff relief: vertical flutes plus blocky ledges, differentiated over a fixed world step so it never shimmers. */
float cliff(vec3 P){ return texture2D(uNoise,vec2((P.x+P.z*.7)*.115,P.y*.026)).r*.95+texture2D(uNoise,vec2((P.x-P.z)*.075,P.y*.085)).r*.55; }
#endif
void main(){
  vec3 V=normalize(vV),N=normalize(vN),alb=vC; if(!gl_FrontFacing&&!IS(6.))N=-N; float wr=0.,ao=1.,alpha=uAlpha,id=floor(vUv.y);
  /* all reads happen outside the branches, so derivatives stay defined on every driver */
  vec2 ua=vO.xz*.7+vO.y*.5,ub=ua;
  if(IS(1.)) ua=vec2(vUv.x*.22+id*.37,vUv.y*.5+id*.13); else if(IS(2.)){ ua=vO.xy*.9+vO.z; ub=vO.xz*.34+vO.y*.41; }
  else if(IS(5.)){ ua=vec2((vW.x+vW.z*.7)*.120,vW.y*.030); ub=vec2((vW.x-vW.z)*.21,vW.y*.23); } else if(IS(7.)){ ua=vW.xz*.11; ub=vW.xz*.47; }
  vec4 a=texture2D(uNoise,ua),b=texture2D(uNoise,ub),t=texture2D(uAtlas,vUv); float fw=clamp(fwidth(vUv.y)*1.2,0.,.5),ta=(t.a-.5)/max(fwidth(t.a),.02)+.5; vec3 tr=vec3(0.);
  #ifdef ROCK
    if(IS(5.)){ vec3 tn=normalize(vec3(N.z,0.,-N.x)+vec3(1e-4,0.,0.)),bn=cross(tn,N); float h0=cliff(vW); N=normalize(N-(tn*(cliff(vW+tn*.16)-h0)+bn*(cliff(vW+bn*.16)-h0))*2.6); }
  #endif
  if(IS(1.)){ /* planks: uv.x runs along the grain, uv.y counts boards */
    float k=fract(vUv.y),seam=smoothstep(.07+fw,.02,min(k,1.-k))*(1.-smoothstep(.35,.9,fw)); alb*=(.84+.32*a.b)*mix(1.,.80+.40*fract(id*.618+.2),.5)*(1.-.55*seam);
  } else if(IS(2.)){ alb=mix(alb,t.rgb,t.a); wr=.5; alb*=.94+.1*a.b; if(uChar>.01){ if(b.r<.47*uChar)discard; alb=mix(alb,vec3(.03),smoothstep(.62,.44,b.r)*uChar); }
    tr=alb*(uSunC*max(-dot(N,uSun),0.)*.34+uGlowC*max(-dot(N,uGlowDir),0.)*.40); }
  else if(IS(5.)){ /* limestone: drip stains, strata, moss on the ledges, a dark wet notch at the waterline */
    alb*=.80+.40*a.r; alb=mix(alb,alb*vec3(.44,.47,.56),smoothstep(.50,.72,a.b)*.80); alb=mix(alb,alb*vec3(1.18,1.0,.72),smoothstep(.55,.8,b.r)*.55); alb*=1.-.30*smoothstep(.13,.01,abs(fract(vW.y*.8+b.r*1.5)-.5))*(.4+.6*b.b);
    float m=smoothstep(.34,.66,vN.y+(b.b-.5)*.9+(a.r-.5)*.6)*smoothstep(.5,1.3,vW.y)*(1.-vUv.x); alb=mix(alb,mix(vec3(.050,.150,.035),vec3(.24,.42,.075),clamp(b.r*1.1+vN.y*.25-.1,0.,1.)),m); alb*=mix(.36,1.,smoothstep(.02,.46,vW.y+(b.r-.5)*.25)); ao=.72+.28*b.r; }
  else if(IS(6.)){ alpha=clamp(ta,0.,1.); if(alpha<.35)discard; alb*=.50+.80*t.r; wr=.42; tr=alb*uGlowC*max(dot(-V,uGlowDir),0.)*.25; }
  else if(IS(7.)){ float y=vW.y+(a.r-.5)*.16; alb=mix(vec3(.93,.75,.44),vec3(.98,.86,.60),a.r)*(.90+.20*b.b); alb=mix(alb,mix(vec3(.13,.27,.055),vec3(.30,.46,.10),b.r),smoothstep(.34,.52,y)*smoothstep(.25,.6,a.r+b.r*.35)); alb*=mix(.58,1.,smoothstep(.02,.15,y)); wr=.2; }
  alb*=uTint; alb=mix(alb,vec3(.028,.026,.034)+alb*.16*texture2D(uNoise,vO.xz*.7+vO.y*.5).b,uChar);
  float nl=dot(N,uSun),sh=vHz<.02?shadowAt(vW+vN*.02):1.,l=smoothstep(-.02-wr*.5,.34+wr*.2,nl)*sh; vec3 c=alb*(mix(uGnd,uSky,N.y*.5+.5)*ao+uSunC*l)+tr;
  c+=alb*uFlash*vec3(.75,.9,1.35)*(.35+.65*max(N.y,0.));
  float rim=pow(1.-clamp(dot(N,V),0.,1.),3.); c+=rim*(uSky*.30*(.4+.6*max(N.y+.3,0.))+uGlowC*.85*max(dot(N,uGlowDir)+.15,0.))*(alb+.10);
  if(IS(4.)){ c+=uSunC*pow(max(dot(N,normalize(V+uSun)),0.),38.)*.6*sh+uSky*.12+uGlowC*pow(max(dot(N,normalize(V+uGlowDir)),0.),24.)*.4; }
  if(uBoards*uLamp>.01){ vec2 q=abs(vec2(abs(vW.x)-${5.1},vW.z))-4.4; c+=alb*vec3(1.,.55,.20)*uBoards*uLamp*1.25/(1.+2.6*dot(q,q)+2.*max(vW.y-.5,0.)); }
  if(uBlast.w>.001){ vec3 q=uBlast.xyz-vW; c+=alb*vec3(1.,.48,.14)*uBlast.w*max(dot(N,normalize(q))*.7+.3,0.)*2.6/(1.+dot(q,q)*1.5); }
  if(IS(3.)) c=vC*uTint*(.78+uLamp*.62)*(1.-uChar);
  c=mix(c,uHaze+uFlash*vec3(.10,.13,.2),vHz*(IS(3.)?.35:1.)); c=mix(c,uFlat.rgb,uFlat.a); gl_FragColor=vec4(tone(c),alpha);
  #include <colorspace_fragment>
}`;
let WHITE_ATLAS = null;
function toon(extra = {}, opt = {}) {
  WHITE_ATLAS ??= (() => { const t = new T.DataTexture(new Uint8Array([255, 255, 255, 0]), 1, 1); t.needsUpdate = true; return t; })();
  return new T.ShaderMaterial({ vertexShader: TOON_VS, fragmentShader: TOON_FS, uniforms: { ...U, uAtlas: { value: WHITE_ATLAS }, uSway: { value: 1 }, uChar: { value: 0 }, uAlpha: { value: 1 }, uTint: { value: lin(0xffffff) }, uFlat: { value: new T.Vector4(0, 0, 0, 0) }, ...extra }, ...opt });
}
