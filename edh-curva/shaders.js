// Shaders compartidos: ruido procedural, relieve, mojado y post-proceso.
export const NOISE = /* glsl */`
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+17.3; a*=.5; } return s; }
float fbm2(vec2 p){ return .65*vnoise(p)+.35*vnoise(p*2.1+9.); }
float voroEdge(vec2 p){ vec2 n=floor(p),f=fract(p); float d1=8.,d2=8.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 o=hash22(n+g); float d=length(g+o-f); if(d<d1){d2=d1;d1=d;}else if(d<d2){d2=d;} }
  return d2-d1; }
`;

// Se inyecta en MeshStandard/Physical. KIND: 0 genérico, 1 asfalto, 2 roca, 3 pasto, 4 mar, 5 vereda, 6 edificio
export function hook(mat, kind, U) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; attribute vec2 rd; varying vec2 vRd;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz; vRd=rd;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
#define KIND ${kind}
varying vec3 vWP; varying vec2 vRd;
uniform float uNoise,uBump,uWet,uTime,uRefl,uMark; uniform sampler2D tRefl; uniform vec2 uRes;
${NOISE}
float gH=0., gWet=0.;
vec3 bumpN(vec3 N, float h, float amt){ vec3 dpdx=dFdx(-vViewPosition), dpdy=dFdy(-vViewPosition); float dhx=dFdx(h), dhy=dFdy(h);
  vec3 r1=cross(dpdy,N), r2=cross(N,dpdx); float det=dot(dpdx,r1); vec3 g=sign(det)*(dhx*r1+dhy*r2); return normalize(abs(det)*N-amt*g); }
`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 c=diffuseColor.rgb; vec2 q=vWP.xz; float dist=length(vViewPosition); float nf=uNoise;
#if KIND==1
  float n=fbm(q*.33), fine=fbm2(q*7.);
  vec3 asf=mix(vec3(.10,.10,.115),vec3(.27,.27,.285),n)*(.8+.4*fine);
  c=mix(c,asf,nf);
  float edge=voroEdge(q*.42+fbm2(q*.9)*.5); float cm=smoothstep(.42,.62,fbm(q*.06+40.));
  float crack=(1.-smoothstep(.0,.03,edge))*cm;
  c*=1.-.6*crack*uBump;
  float u=vRd.x, s=vRd.y; float au=abs(u);
  float worn=mix(1.,smoothstep(.2,.55,fbm2(q*1.7)+.25),nf*.8);
  float yel=step(.09,au)*step(au,.27); float wh=step(3.72,au)*step(au,3.9);
  float dash=step(1.9,au)*step(au,2.02)*step(.5,fract(s/9.))*0.;
  c=mix(c,mix(vec3(.95,.74,.08),vec3(.85,.62,.10),nf),yel*worn*uMark);
  c=mix(c,vec3(.9),(wh+dash)*worn*uMark);
  float wet=smoothstep(.50,.56,fbm(q*.085+3.7)+fine*.03)*uWet; gWet=wet; c*=mix(1.,.24,wet);
  gH=(fine*.6+vnoise(q*19.)*.4)*.007*(1.-wet)-crack*.05*(1.-wet*.7);
#elif KIND==2
  float w=fbm(q*.18+vWP.y*.11); float st=fbm(vec2(vWP.y*1.6+w*3.,dot(q,vec2(.07,.05))));
  vec3 r=mix(vec3(.50,.36,.24),vec3(.80,.66,.47),st); r=mix(r,vec3(.36,.29,.24),smoothstep(.55,.8,fbm(q*.5+vWP.y)));
  c=mix(c,r,nf); gH=(st*.35+fbm2((q+vWP.y)*2.5)*.12);
#elif KIND==3
  float g1=fbm(q*.09), g2=fbm2(q*2.3);
  vec3 gr=mix(vec3(.16,.30,.09),vec3(.42,.52,.18),g1); gr=mix(gr,vec3(.55,.50,.26),smoothstep(.55,.75,fbm(q*.03+9.))*.7); gr*=.8+.4*g2;
  c=mix(c,gr,nf); gH=g2*.08+g1*.3;
#elif KIND==4
  vec2 d1=q*.035+vec2(uTime*.02,uTime*.013); float n=fbm(d1); float n2=fbm(q*.012-uTime*.006);
  vec3 sea=mix(vec3(.03,.16,.24),vec3(.07,.34,.40),n); sea=mix(sea,vec3(.02,.09,.17),n2*.7);
  float foam=smoothstep(.72,.9,fbm(q*.16+vec2(-uTime*.12,uTime*.05))); sea=mix(sea,vec3(.85),foam*.5);
  c=mix(c,sea,nf);
  gH=fbm(q*.22+vec2(uTime*.5,uTime*.22))*.55+fbm2(q*.9-vec2(uTime*.8,-uTime*.3))*.14;
#elif KIND==5
  vec2 t=fract(q*2.5); float joint=step(.94,max(t.x,t.y));
  vec3 v=mix(vec3(.55,.53,.50),vec3(.70,.67,.62),fbm2(q*.8))*(1.-.35*joint);
  c=mix(c,v,nf); gH=-joint*.03+fbm2(q*9.)*.01;
#elif KIND==6
  vec2 uvw=vec2(dot(vWP.xz,vec2(.7071,.7071))*.33, vWP.y*.31); vec2 f=fract(uvw); vec2 id=floor(uvw);
  float win=step(.22,f.x)*step(f.x,.8)*step(.3,f.y)*step(f.y,.78);
  vec3 wc=mix(vec3(.10,.13,.18),vec3(.45,.55,.62),step(.72,hash12(id)));
  vec3 b=c*(.82+.3*fbm2(vWP.xz*.05+vWP.y*.02)); b=mix(b,wc,win*.85);
  c=mix(c,b,nf);
#else
  c*=mix(1.,.82+.36*fbm2(vWP.xz*1.3+vWP.y*1.1),nf);
#endif
  diffuseColor.rgb=c; }
`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
#if KIND==1
  roughnessFactor=mix(roughnessFactor,.06,gWet);
#elif KIND==4
  roughnessFactor=mix(roughnessFactor,.12,uWet);
#endif
`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float fade=1./(1.+pow(length(vViewPosition)/${kind === 4 ? '260.' : '70.'},2.));
  normal=bumpN(normal,gH,uBump*fade*${kind === 4 ? '1.6' : kind === 2 ? '2.2' : '1.'}); }
`)
      .replace('#include <opaque_fragment>', `
#if KIND==1
{ vec2 suv=gl_FragCoord.xy/uRes; vec3 Nw=normalize((vec4(normal,0.)*viewMatrix).xyz);
  float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.2); fr=.38+.62*fr;
  vec2 off=Nw.xz*.035+vec2(0.,(fbm2(vWP.xz*1.4+uTime)-.5)*.012);
  vec3 rf=vec3(0.); for(int i=0;i<4;i++){ rf+=texture2D(tRefl,suv+off+vec2(0.,float(i)*.006)).rgb; } rf*=.25;
  outgoingLight=mix(outgoingLight,rf,gWet*fr*uRefl); }
#endif
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'k' + kind;
  return mat;
}

export const QUAD_VS = /* glsl */`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

// AO en pantalla: normal reconstruida de la profundidad, 12 muestras en hemisferio.
export const AO_FS = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uProj,uProjInv; uniform vec2 uRes; uniform float uRadius;
vec3 vpos(vec2 uv){ float d=texture2D(tDepth,uv).x; vec4 p=uProjInv*vec4(uv*2.-1.,d*2.-1.,1.); return p.xyz/p.w; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ float d=texture2D(tDepth,vUv).x; if(d>=.9999){ gl_FragColor=vec4(1.); return; }
  vec3 P=vpos(vUv); vec2 px=1./uRes;
  vec3 dx1=vpos(vUv+vec2(px.x,0.))-P, dx2=P-vpos(vUv-vec2(px.x,0.)); vec3 dy1=vpos(vUv+vec2(0.,px.y))-P, dy2=P-vpos(vUv-vec2(0.,px.y));
  vec3 dx=abs(dx1.z)<abs(dx2.z)?dx1:dx2, dy=abs(dy1.z)<abs(dy2.z)?dy1:dy2; vec3 N=normalize(cross(dx,dy));
  float a0=ign(gl_FragCoord.xy)*6.2832; float occ=0.; float R=uRadius;
  for(int i=0;i<12;i++){ float fi=float(i); float r=(fi+.5)/12.; float th=a0+fi*2.39996; float z=1.-r; float s=sqrt(1.-z*z);
    vec3 h=vec3(cos(th)*s,sin(th)*s,z); vec3 t=normalize(cross(N,abs(N.y)<.9?vec3(0,1,0):vec3(1,0,0))); vec3 b=cross(N,t);
    vec3 S=P+(t*h.x+b*h.y+N*h.z)*R*mix(.25,1.,r*r); vec4 c=uProj*vec4(S,1.); vec2 suv=c.xy/c.w*.5+.5;
    float sz=vpos(suv).z; float rc=smoothstep(0.,1.,R/abs(P.z-sz)); occ+=(sz>=S.z+.03?1.:0.)*rc; }
  gl_FragColor=vec4(vec3(1.-occ/12.),1.); }`;

export const AOBLUR_FS = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tAO,tDepth; uniform vec2 uRes;
void main(){ float d0=texture2D(tDepth,vUv).x; float s=0.,w=0.; for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ vec2 o=vec2(float(i),float(j))/uRes;
  float d=texture2D(tDepth,vUv+o).x; float k=1./(1.+abs(d-d0)*6000.); s+=texture2D(tAO,vUv+o).x*k; w+=k; } gl_FragColor=vec4(vec3(s/w),1.); }`;

// Composición: AO + niebla volumétrica + rayos de sol.
export const COMP_FS = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tColor,tDepth,tAO; uniform mat4 uProjInv,uCamWorld; uniform vec3 uCamPos,uSunDir,uSunCol,uFogCol;
uniform vec2 uSunUV; uniform float uAO,uFog,uTime,uSeaY,uSunVis;
${NOISE}
void main(){ vec3 col=texture2D(tColor,vUv).rgb; float d=texture2D(tDepth,vUv).x;
  if(uAO>0.){ float ao=texture2D(tAO,vUv).x; col*=mix(1.,d>=.9999?1.:pow(ao,1.6),uAO); }
  if(uFog>0.){ vec4 p=uProjInv*vec4(vUv*2.-1.,d*2.-1.,1.); vec3 vp=p.xyz/p.w; vec3 wp=(uCamWorld*vec4(vp,1.)).xyz; vec3 rd=wp-uCamPos; float L=length(rd); rd/=L; L=min(L,900.);
    float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float T=1.; vec3 sc=vec3(0.); const int N=10; float st=L/float(N);
    float mu=max(dot(rd,uSunDir),0.); float ph=.35+1.6*pow(mu,6.)+6.*pow(mu,40.);
    for(int i=0;i<N;i++){ vec3 q=uCamPos+rd*st*(float(i)+jit); float h=max(q.y-uSeaY,0.);
      float n=.55+.9*vnoise(q.xz*.012+vec2(uTime*.05,0.))*vnoise(q.xz*.04-uTime*.03);
      float dens=uFog*.0016*exp(-h*.05)*n; float a=1.-exp(-dens*st); sc+=T*a*mix(uFogCol,uSunCol,clamp(ph*.3,0.,1.))*(.5+.22*min(ph,3.)); T*=1.-a; }
    col=col*T+sc;
    // rayos: muestreo radial hacia el sol del cielo visible
    vec2 dir=(uSunUV-vUv); float gl=0.; float w=1.; for(int i=0;i<20;i++){ vec2 uv=vUv+dir*(float(i)+jit)/20.*.85; float dd=texture2D(tDepth,uv).x; vec3 c=texture2D(tColor,uv).rgb;
      gl+=w*step(.9999,dd)*smoothstep(1.5,6.,max(c.r,max(c.g,c.b))); w*=.94; }
    col+=uSunCol*gl*.011*uFog*uSunVis; }
  gl_FragColor=vec4(min(col,vec3(9.)),1.); }`;

export const MBLUR_FS = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tColor; uniform vec2 uCenter,uCar; uniform float uAmt,uAspect;
void main(){ vec2 d=vUv-uCenter; float r=length(d*vec2(uAspect,1.)); float k=smoothstep(.10,.75,r);
  vec2 c=(vUv-uCar)*vec2(uAspect*1.25,1.); float m=smoothstep(.13,.30,length(c)); k*=m; k=max(k,smoothstep(.0,.45,uCenter.y-vUv.y)*.6*m);
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 s=vec3(0.); for(int i=0;i<12;i++){ float f=(float(i)+jit)/12.; s+=texture2D(tColor,vUv-d*f*uAmt*k).rgb; } gl_FragColor=vec4(s/12.,1.); }`;

export const FINAL_FS = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D tColor; uniform float uAces,uExpo,uTime,uGrade;
vec3 aces(vec3 x){ x*=.6; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
float h(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
void main(){ vec3 c=texture2D(tColor,vUv).rgb*uExpo; vec3 lin=clamp(c,0.,1.);
  vec3 a=aces(c*1.5); a=mix(a,a*a*(3.-2.*a),.6); a=pow(a,vec3(.97,1.,1.06))*vec3(1.035,1.,.955); float l=dot(a,vec3(.2126,.7152,.0722)); a=mix(vec3(l),a,1.22);
  vec2 q=vUv-.5; a*=1.-dot(q,q)*.55*uGrade; a+=(h(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.035*uGrade;
  gl_FragColor=vec4(srgb(clamp(mix(lin,a,uAces),0.,1.)),1.); }`;
