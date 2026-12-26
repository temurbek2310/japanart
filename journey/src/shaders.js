// The frame changes with the window: frame = (width, height, top, how wide 0..1). Its foot is always y = 1040; tall frames start above 0. Each layer keeps the pixel coordinates of the original 736 x 1040 art (vP)
// and is placed in the frame by slide + scale (vW).
// t is the loop phase 0..1. Every time term uses a whole number of cycles per loop, so frame 1 == frame 0.
export const common = /* glsl */ `
precision highp float;
#define TAU 6.28318530718
uniform float t; uniform sampler2D noise; uniform vec4 frame;
#define MID vec2(frame.x*.5,frame.z+frame.y*.5)
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return texture2D(noise,(i+f+.5)/256.).r; }
// noise that wanders through time on a circle, so it loops
float ln(vec2 p,float cycles,float r){ float a=TAU*t*cycles; return vn(p+r*vec2(cos(a),sin(a))); }
const vec3 PAPER=vec3(.945,.925,.886), INK=vec3(.098,.09,.086), RED=vec3(.835,.18,.155);
vec3 print(float ink,float red){ return mix(mix(PAPER,RED,clamp(red,0.,1.)),INK,clamp(ink,0.,1.)); }
`;

export const layerVert = /* glsl */ `
uniform vec4 box; uniform vec4 depth; uniform float lump; uniform float D; uniform vec2 slide, scale; uniform float flip;
varying vec2 vP, vW;
${common}
void main(){
  vec2 a = box.xy + uv*box.zw;                       // art position of this vertex
  vP = a;
  vec2 q = vec2(flip>.5 ? -a.x : a.x, a.y)*scale + slide; vW = q;
  float d = mix(depth.x, depth.y, smoothstep(depth.z, depth.w, a.y));
  d += lump*(vn(a*.011+3.)-.5)*2.;                   // relief: the sheet is not flat
  vec3 w = vec3(q.x-MID.x, MID.y-q.y, 0.)*((D+d)/D);   // counter-scale so it lines up from the home viewpoint
  gl_Position = projectionMatrix*viewMatrix*vec4(w.xy,-d,1.);
}`;

export const layerFrag = /* glsl */ `
${common}
uniform sampler2D map, aux; uniform vec4 rect; uniform float seed, fade; uniform vec4 win; uniform vec4 winSoft; uniform vec4 mir; uniform vec4 bend; uniform float vis;
varying vec2 vP, vW;
// Carry a layer past the edge of the original art: fold along a wandering line near x=0 (and at mir.w). The far side is stretched,
// bent and flattened so it does not read as a mirror image. bend: fold wander, flattening, its centre line, slant
vec2 fold(vec2 p){
#if MIR==1
  p.x+=bend.w*(p.y-812.);
  float g=bend.x*(.5+.42*sin(p.y*.029+1.)+.08*sin(p.y*.083));
  if(p.x<g){ float s=g-p.x, k=smoothstep(0.,mir.z,s); p.x=g+s*mir.x; p.y+=mir.y*k; p.y+=(p.y-bend.z)*bend.y*k; }
  if(p.x>mir.w) p.x=2.*mir.w-p.x;
#endif
  return p; }
vec3 tex(vec2 p){ p=fold(p); vec2 u=(p-rect.xy)/rect.zw; return texture2D(map,u).rgb*step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.); }
vec3 ax(vec2 p){ vec2 f=fold(p); vec3 a=texture2D(aux,(f-rect.xy)/rect.zw).rgb; a.rg=a.rg*2.-1.;
#if MIR==1
  if(p.x<0.||p.x>mir.w) a.r=-a.r;
#endif
  if(length(a.rg)<.02)a.rg=vec2(0.); return a; }
// Slide the engraving along its own strokes: two half-offset copies cross-fade, so it streams forever without drifting away.
vec2 stream(vec2 p,vec2 dir,float amp,float cycles){
  float ph=fract(t*cycles+vn(p*.021+seed)*1.0), ph2=fract(ph+.5);
  vec3 a=tex(p-dir*(ph-.5)*amp), b=tex(p-dir*(ph2-.5)*amp);
  float w=abs(2.*ph-1.);
  vec2 m=mix(a.rg,b.rg,w); return m;
}
float crisp(float k,float thr){ return smoothstep(thr-.3,thr+.3,k); }

void main(){
  vec2 p=vP; float ink=0.,red=0.,al=1.;

#if MODE==0            // ---------- sky and sun
  vec2 c=vec2(252.,198.5), d=p-c; float r=length(d); vec2 rd=d/max(r,.001);
  vec3 a=ax(p);
  float beat=.5+.5*sin(TAU*(t*12.-r*.0085));                 // slow pulse travelling outward
  // outside the disc
  float ph=fract(t*20.+vn(p*.021)*1.), ph2=fract(ph+.5), w=abs(2.*ph-1.);
  float near=smoothstep(330.,130.,r), amp=mix(12.,20.,near);
  vec2 q1=p-a.rg*(ph-.5)*amp, q2=p-a.rg*(ph2-.5)*amp;
  q1=c+normalize(q1-c)*max(length(q1-c),113.); q2=c+normalize(q2-c)*max(length(q2-c),113.);
  vec2 o=mix(tex(q1).rg,tex(q2).rg,w);
  ink=crisp(o.x,mix(.44,.35,near)-.14*near*(beat-.5));
  red=o.y*.85+(.02+.08*beat)*exp(-max(r-108.,0.)/60.);
  // inside the disc: pale rays run from the core to the rim
  float i1=fract(t*15.+hash(vec2(floor(atan(d.y,d.x)*28.),2.))), i2=fract(i1+.5), iw=abs(2.*i1-1.);
  float k1=clamp(r-(i1-.5)*30.,4.,104.), k2=clamp(r-(i2-.5)*30.,4.,104.);
  float disc=mix(tex(c+rd*k1).g,tex(c+rd*k2).g,iw);
  disc=smoothstep(.35,.96,disc); disc=mix(1.,disc,.70+.30*beat); 
  float grain=vn(p*vec2(.35,1.1))*vn(p*.09+7.);
  float edge=r+ (vn(d*.45)-.5)*1.1;
  float inD=smoothstep(108.9,107.7,edge);
  ink=mix(ink,.16*smoothstep(.45,.8,grain),inD); red=mix(red,mix(.34,1.,disc),inD);
  ink*=mix(.93,1.,inD);

#elif MODE==5          // ---------- the added sky: loose engraved strokes gathered into bands of haze
  p.x+=26.*sin(TAU*t); p.y+=2.5*sin(p.x*.013+TAU*t*2.)+5.*(vn(p*vec2(.008,.004)+20.)-.5);
  float row=floor(p.y/5.6), jit=hash(vec2(row,3.)), ly=abs(fract(p.y/5.6)-.5-(jit-.5)*.35)*5.6;
  float band=vn(vec2(p.x*.0065+4.,p.y*.017+11.))*.65+vn(vec2(p.x*.015,p.y*.04+40.))*.35;
  float dash=vn(vec2(p.x*.034+jit*91.,row*5.+.5)), brk=vn(vec2(p.x*.16+jit*37.,row*3.+.5));
  float on=smoothstep(.50,.62,band)*smoothstep(.36,.46,dash)*smoothstep(.20,.32,brk);
  float wd=(.42+.42*vn(vec2(p.x*.07,row+.5)))*on;
  ink=smoothstep(wd+.38,wd-.38,ly)*step(.02,on)*.93;
  { float k=min(1.,frame.w*3.); ink*=smoothstep(mix(34.,600.,k),mix(6.,400.,k),vP.y); }
  al=ink; 

#elif MODE==1          // ---------- cloud and mist
  float s=seed*1.7;
  p.x-=7.*sin(TAU*(t*2.)+s)+3.*sin(TAU*(t*5.)+s*2.3);
  p.y-=2.2*sin(TAU*(t*3.)+s*1.3);
  vec2 bil=vec2(ln(p*.017+s,4.,.9),ln(p*.017+s+31.,4.,.9))-.5;
  vec2 b2=vec2(ln(p*.05+s,7.,.7),ln(p*.05+s+17.,7.,.7))-.5;
  p-=bil*13.+b2*3.2;
  if(tex(p).b<.004) discard;
  vec3 a=ax(p); vec2 m=stream(p,a.rg,13.,14.);
  al=tex(p).b; ink=crisp(m.x,.46); red=m.y*step(abs(seed-1.3),.01)*step(0.,p.x);     // only the bank in front of the sun is tinted by it

#elif MODE==2          // ---------- lake
  float n=clamp((p.y-812.)/228.,0.,1.);                       // 0 at the far shore, 1 at our feet
  float f=mix(.55,.13,n);
  p.x+=mix(.6,5.,n)*sin(p.y*f-TAU*t*22.+p.x*.012)+mix(.3,2.,n)*sin(p.y*f*1.9+TAU*t*17.);
  p.y+=mix(.25,1.7,n)*sin(p.x*mix(.05,.02,n)+TAU*t*19.+p.y*.09);
  vec2 m=stream(p,vec2(1.,0.),mix(14.,34.,n),16.);
  float glint=ln(p*vec2(.022,.16),9.,1.6);
  ink=crisp(m.x,.45+(glint-.5)*.55);
  al=tex(vP).b;
  // the sun's broken reflection
  float px_=(vW.x-mix(300.,815.,frame.w)-.35*max(0.,frame.x-1849.)-16.*sin(p.y*.12+TAU*t*14.))/mix(mix(26.,58.,n),mix(44.,88.,n),frame.w), y0_=mix(884.,836.,frame.w), path=exp(-px_*px_)*smoothstep(y0_,y0_+32.,p.y);
  float rip=ln(vec2(vW.x*.024,p.y*.30)+9.,13.,1.5);
  red=path*smoothstep(.44,.62,rip)*.62;

#elif MODE==3          // ---------- rock (and the waterfall, wherever aux.b says so)
  vec3 a=ax(p); vec3 s=tex(p); al=s.b; ink=s.r; red=s.g;
#if MIR==1
  { vec2 h=(p-vec2(0.,524.))/vec2(62.,46.); float v=exp(-dot(h,h)), y=p.y+7.*vn(p*vec2(.03,.05))+.35*p.x;
    float ln_=smoothstep(.62,.30,abs(fract(y/4.6)-.5)*2.)*smoothstep(.25,.6,vn(vec2(p.x*.09,floor(y/4.6)*3.7))); ink=mix(ink,ln_*.8,smoothstep(.25,.7,v)*min(1.,frame.w*3.)); }
#endif
  if(FALL==1) al*=smoothstep(804.,796.,p.y);                  // cliff foot is lost in the mist
  if(FALL==1 && a.b>.01){
    float y0=667., fall=smoothstep(655.,700.,p.y);
    float ph=fract(t*110.+hash(vec2(floor(p.x*.45),1.))*1.), ph2=fract(ph+.5), w=abs(2.*ph-1.);
    vec2 q1=p,q2=p; q1.y=max(p.y-ph*46.*fall,min(p.y,y0)); q2.y=max(p.y-ph2*46.*fall,min(p.y,y0));
    // strands lean outward near the lip exactly like the drawn ones
    float f1=mix(tex(q1).r,tex(q2).r,w);
    float col=floor(p.x/1.55), h=hash(vec2(col,5.));
    float run=fract(p.y/(34.+30.*h)-t*(90.+floor(h*5.)*12.)+h*7.);
    float dash=step(.80,hash(vec2(col,9.)))*smoothstep(0.,.08,run)*smoothstep(.55,.35,run)*fall;
    float gap=smoothstep(.62,.95,vn(vec2(p.x*.55,p.y*.045-t*256.)));          // pale water torn through the dark strands
    float k=crisp(f1,.5)*(1.-.55*gap)+dash*.85*(1.-f1);
    k*=1.-.8*smoothstep(768.,797.,p.y);                                          // dissolves into spray
    ink=mix(ink,k,smoothstep(0.,.5,a.b));
  }

#elif MODE==4          // ---------- pines: branches bob, needles shiver
  float w=ax(p).b;
  float gust=.55+.45*sin(TAU*t*4.+p.x*.006-p.y*.002);
  float ph=p.x*.011+p.y*.004+seed;
  vec2 sw=vec2(1.7*sin(TAU*t*9.+ph)+.8*sin(TAU*t*16.-ph*2.1), 3.6*sin(TAU*t*8.+ph*1.25)+1.4*sin(TAU*t*15.+ph*2.));
  float cl=vn(p*.045+seed)*TAU;
  vec2 fl=vec2(sin(TAU*t*41.+cl*2.),cos(TAU*t*37.+cl*2.+1.))*.62;
  p-=w*(sw*gust+fl*(.35+.9*gust));
  vec3 s=tex(p); al=s.b; ink=s.r;
#endif

  // drifting puffs show only a soft-edged window of their source texture
  vec2 e0=(vP-win.xy)/winSoft.xy, e1=(win.zw-vP)/winSoft.zw;
  al*=smoothstep(0.,1.,e0.x)*smoothstep(0.,1.,e1.x)*smoothstep(0.,1.,e0.y)*smoothstep(0.,1.,e1.y);
  al*=vis;
  if(al<.004) discard;
#if MODE==1
  ink=smoothstep(.05,.5,ink-(1.-smoothstep(.0,.92,al))*(.75+.9*vn(vP*.5)));
#endif
  ink*=fade;
  gl_FragColor=vec4(print(ink,red),al);
}`;

// ---- birds: real 3D silhouettes, wings hinged at the body and at the wrist
export const birdVert = /* glsl */ `
attribute vec4 inst; attribute vec2 inst2; uniform float D;
${common}
void main(){
  float u=fract(t*1.+inst2.x);                              // one crossing per loop
  float k=clamp(u/.86,0.,1.);                               // from behind the pine, over the sun, away to the left
  vec3 P=vec3(mix(frame.x+141.,-190.,k), mix(mix(330.,400.,frame.w),mix(96.,150.,frame.w),k)-60.*sin(k*3.1416), 0.)+vec3(inst.xy,0.);
  P.y+=5.*sin(TAU*(t*11.)+inst.w*6.);
  float d=1500.+inst.z;
  float fl=sin(TAU*(t*58.)+inst.w*5.+.0*k), glide=smoothstep(-.2,.6,sin(TAU*t*7.+inst.w*3.));
  float ang=mix(.12,fl*.72+.14,glide);
  vec3 v=position; float s=sign(v.x), x=abs(v.x);
  float in_=min(x,5.), out_=max(x-5.,0.), a2=ang-(cos(TAU*(t*58.)+inst.w*5.)*.55+.12)*glide;
  vec3 b=vec3(s*(in_*cos(ang)+out_*cos(a2)), in_*sin(ang)+out_*sin(a2), v.z);
  float pit=-.50, yaw=1.05;                                 // heading left and away, seen from a little below
  b.xz=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw))*b.xz;
  b.yz=mat2(cos(pit),sin(pit),-sin(pit),cos(pit))*b.yz;
  b*=inst2.y*1.45;
  vec3 w=vec3((P.x+b.x-MID.x),MID.y-P.y+b.y,0.)*((D+d)/D);
  gl_Position=projectionMatrix*viewMatrix*vec4(w.xy,-d+b.z,1.);
  if(u>.86) gl_Position=vec4(2.,2.,2.,1.);
}`;
export const birdFrag = /* glsl */ `${common} void main(){ gl_FragColor=vec4(INK,1.); }`;

// ---- spray: stippled dots thrown up where the waterfall lands
export const sprayVert = /* glsl */ `
attribute vec4 rnd; uniform float D, px; uniform vec2 at; varying float vI;
${common}
void main(){
  float u=fract(t*(26.+floor(rnd.z*5.)*4.)+rnd.w);
  float side=(rnd.x-.5);
  vec2 a=vec2(456.+side*34.+side*46.*u, 794.-(26.+30.*rnd.y)*u*(1.-.62*u)*1.7);
  a.x+=3.*sin(TAU*(t*9.)+rnd.w*20.); a+=at;
  float d=430.; vec3 w=vec3(a.x-MID.x,MID.y-a.y,0.)*((D+d)/D);
  gl_Position=projectionMatrix*viewMatrix*vec4(w.xy,-d,1.);
  gl_PointSize=px*(1.1+1.5*rnd.y)*sin(3.1416*pow(u,.6)); vI=step(.42,rnd.z);
}`;
export const sprayFrag = /* glsl */ `${common} varying float vI;
void main(){ float r=length(gl_PointCoord-.5); if(r>.5)discard; gl_FragColor=vec4(mix(PAPER,INK,vI),smoothstep(.5,.35,r)); }`;

// ---- leaves: a few red ones let go of the upper branches and tumble through the depth of the scene
export const leafVert = /* glsl */ `
attribute vec4 inst; uniform float D; varying vec2 vL; varying float vS;
${common}
mat3 rot(vec3 a){ vec3 s=sin(a),c=cos(a);
  return mat3(c.y*c.z,c.y*s.z,-s.y, s.x*s.y*c.z-c.x*s.z,s.x*s.y*s.z+c.x*c.z,s.x*c.y, c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z-s.x*c.z,c.x*c.y); }
void main(){
  float n=2.+floor(inst.w*2.), u=fract(t*n+inst.x);
  float d=mix(-60.,620.,inst.y);
  vec2 a=vec2(mix(frame.x+231.,frame.x*.16,u)+ (inst.z-.5)*frame.x*.49, mix(frame.z-60.,1100.,u*.80+inst.z*.20));
  a+=vec2(26.*sin(TAU*(t*n*4.)+inst.x*40.),15.*sin(TAU*(t*n*6.)+inst.z*40.));
  vec3 A=vec3(TAU*(t*n*5.+inst.x),TAU*(t*n*4.+inst.y),TAU*(t*n*2.+inst.z));
  vec3 b=position; b.z+=.05*b.x*b.x; b=rot(A)*b*1.55; vec3 nn=rot(A)*vec3(0,0,1);
  vL=position.xy; vS=abs(nn.z);
  vec3 w=vec3(a.x-MID.x,MID.y-a.y,0.)*((D+d)/D);
  gl_Position=projectionMatrix*viewMatrix*vec4(w+vec3(0,0,-d)+b*1.15,1.);
}`;
export const leafFrag = /* glsl */ `${common} varying vec2 vL; varying float vS;
void main(){ float vein=smoothstep(.55,.2,abs(vL.x))*.0+smoothstep(.34,.12,abs(vL.y));
  gl_FragColor=vec4(print(.16+.22*(1.-vS)+vein*.35,1.),1.); }`;

// ---- the sheet itself, computed once: r tooth+fibre shading, g dry patches, b deckled edge offset, a warm unevenness
export const paperFrag = /* glsl */ `
${common}
varying vec2 vUv;
float fbm(vec2 p){ return vn(p)*.5+vn(p*2.03+5.)*.25+vn(p*4.1+9.)*.125+vn(p*8.2)*.125; }
void main(){
  vec2 a=vUv*vec2(1849.,1040.);
  float fib=vn(vec2(a.x*.11+vn(a*.05)*6.,a.y*1.15))*.5+vn(vec2(a.x*1.2,a.y*.13+vn(a*.04)*6.))*.5, tooth=fbm(a*.62);
  gl_FragColor=vec4(.5+(tooth-.5)*.42+(fib-.5)*.30, smoothstep(.62,.9,vn(a*1.35)*.6+tooth*.55), vn(a*.35), smoothstep(.25,.95,fbm(a*.006)));
}`;

// ---- final pass: lay the moving ink onto one still sheet of paper that covers the whole window
export const postFrag = /* glsl */ `
${common}
uniform sampler2D scene, paper, soft; uniform vec4 view; varying vec2 vUv;
uniform vec4 wave;      // centre (uv), how far the water has spread, how far it has cleared again
uniform vec2 wave2;     // strength, seconds
uniform float dust;
// height of the water: rings running out from the centre over a slow cross-swell
float level(vec2 p){
  float r=length(p), T=wave2.y;
  float ring=sin(r*34.-T*5.6+.9*vn(p*2.4+T*.2))*exp(-r*1.25)*smoothstep(0.,.14,r);
  vec2 q=p+.05*vec2(vn(p*3.+T*.3),vn(p*3.+7.-T*.25));
  float swell=.42*sin(dot(q,vec2(3.5,15.))+T*1.5)+.30*sin(dot(q,vec2(-7.,24.))-T*1.9+1.7)+.17*sin(dot(q,vec2(12.,39.))+T*2.6+.6)+.10*sin(dot(q,vec2(-21.,58.))-T*3.3);
  return ring*.44+swell*.55;
}
void main(){
  float asp=view.z/view.w, w=0.; vec2 uv=vUv, sl=vec2(0.);
  if(wave2.x>.001){
    vec2 d=(vUv-wave.xy)*vec2(asp,1.); float r=length(d)+.10*(vn(d*4.+wave2.y*.4)-.5);
    w=wave2.x*smoothstep(0.,.42,wave.z-r)*(1.-smoothstep(0.,.55,wave.w-r));       // spreads outward from the place, then clears from it
    if(w>.001){
      float e=.006, h0=level(d); sl=vec2(level(d+vec2(e,0.))-h0,level(d+vec2(0.,e))-h0)/e;
      uv=clamp(vUv+sl*w*.0013/vec2(asp,1.),.001,.999);
    }
  }
  vec2 a=MID+vec2(view.x,-view.y)+(uv-.5)*vec2(2.,-2.)*view.zw;    // frame px under this fragment
  vec4 g=texture2D(paper,a/vec2(1849.,1040.));
  vec3 c=texture2D(scene,uv).rgb;
  if(w>.001){
    vec2 q=vec2(1./asp,1.)*(.0035+.0050*w); vec3 b=texture2D(soft,uv).rgb*2.;
    for(int i=0;i<8;i++){ float k=float(i)*.7854+.3; b+=texture2D(soft,uv+q*vec2(cos(k),sin(k))*(mod(float(i),2.)<.5?1.:.6)).rgb; }
    b/=10.;
    c=mix(c,b,min(1.,w*1.25));
    float lit=clamp(dot(sl,normalize(vec2(-.35,.94)))*.045,-1.,1.);                 // light from the upper left on the slopes
    c=mix(c,c*vec3(.855,.925,.93)+vec3(.02,.034,.038),w*.8);                       // pale, greenish depth
    c*=1.+w*lit*.20;
    c=mix(c,vec3(.985,.99,.975),w*smoothstep(.34,.85,lit)*.38);                     // soft light along the crests
  }
  float dark=1.-dot(c,vec3(.333));
  c+=(1.-c)*g.g*.17*dust*smoothstep(.35,.8,dark);             // dry patches in solid ink
  c*=1.+(g.r-.5)*.20;
  c*=mix(vec3(1.),vec3(.985,.965,.93),g.a);
  gl_FragColor=vec4(c,1.);
}`;
