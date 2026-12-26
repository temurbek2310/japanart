// The place behind the paper: a real 3D island printed like a woodblock. Shapes come from land.js; here are the inks, the sky and sea, the shadow, and the camera's walk.
import * as THREE from 'three';
import { common } from './shaders.js';
import { makeGatePlay, gateUniforms, PUFFS } from './gateplay.js';
import { smoothF } from './room.js';
import { build, terrain, shoreMap, atlas, seeded, SEA } from './land.js';

export const kit = /* glsl */ `
${common}
uniform float wt;              // seconds
uniform vec4 ink4;             // how far each printing block has gone: red, blue, green, gold and pink
uniform vec4 stage;            // drawing still on the surface, engraving strength, cherry growth, light
uniform vec3 eye;
#ifdef PLAY
uniform vec2 rope, lampG, shake; uniform vec4 foxT, shed; uniform vec3 foxP[2], brush; uniform float shedR, sunAge; uniform vec4 puffs[PLAY]; uniform float puffA[PLAY];
#endif
#ifdef LEAVES
uniform vec4 shed, deerT, puffs[LEAVES]; uniform vec3 brush, deerP, treeC; uniform vec2 bells; uniform float shedR, shake, starAge, puffA[LEAVES], lights[11];
#endif
#ifdef FROST
uniform vec4 shed, puffs[FROST], craneP[3], craneT[3], cracks[CRACKS]; uniform vec3 brush, treeC, treeP[3], bareT, boatP; uniform vec2 boatT, roofC; uniform float craneS[3], shedR, shake, flyAge, puffA[FROST];
#define AIR FROST
#endif
#ifdef PLAY
#define AIR PLAY
#endif
#ifdef LEAVES
#define AIR LEAVES
#endif
#ifdef FALLS
uniform vec4 lure, splash, rip[FALLS]; uniform vec2 lampG, rush; uniform float moonAge; uniform vec3 cut, brush; uniform mat4 koi;
#endif

// colour soaks outward from where the block first touches, along a wandering wet edge
float soak(float k,float d,vec2 q){ return smoothstep(0.,.11,k*1.36-d-.15*vn(q*2.1)-.07*vn(q*9.)); }
vec3 wet(vec3 c,float m){ return c*(1.-.30*m*(1.-m)*4.); }
`;
export const surface = /* glsl */ `
#ifdef SNOW
#define DUSK .38
#define SUNNY vec3(1.10,.98,.95)
#else
#define DUSK .85
#define SUNNY vec3(1.22,1.10,.90)
#endif
${kit}
layout(location=0) out vec4 outC; layout(location=1) out vec4 outG;
uniform float pass; uniform sampler2D drawing, shade; uniform mat4 shadeM; uniform vec4 ref; uniform vec4 rect;
in vec3 vW, vN; in float vD;
// the old engraving gives way to the new in torn flecks, never in grey
float melt(){ return smoothstep(-.035,.035,stage.x*1.2-.1-(.65*vn(vW.xy*1.1+vW.z*.7)+.35*vn(vW.xy*4.+vW.z*2.))); }
// the original drawing, thrown from where the print was seen onto whatever stands there
float drawn(){ if(stage.x<.002) return 0.; float k=ref.z/max(ref.z-vW.z,.5); vec2 q=ref.xy+(vW.xy-ref.xy)*k, a=vec2(180.5+10.*q.x,738.7-10.*q.y), u=(a-rect.xy)/rect.zw; vec3 s=texture(drawing,u).rgb; return s.r*smoothstep(.3,.8,s.b)*step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.); }
float sunlit(vec3 n){ if(stage.w<.002) return 0.;
  float f=dot(n,normalize(RAY)); if(f<.02) return 0.;
  vec4 s=shadeM*vec4(vW+n*.10,1.); vec3 p=s.xyz*.5+.5; if(p.x<0.||p.y<0.||p.x>1.||p.y>1.) return 1.;
  float o=0.; for(int i=0;i<4;i++){ vec2 e=vec2(i&1,i>>1)-.5; o+=step(p.z-.0022,texture(shade,p.xy+e*.0009).r); }
  return smoothstep(.02,.22,f)*o*.25;
}
vec3 snow(float k){ return mix(vec3(.70,.78,.91),vec3(.945,.955,.98),k); }
void done(vec3 c,vec3 n,float id,float weight){
#ifdef NIGHT
  if(id!=8.&&id<59.){ float m=soak(ink4.y,clamp(length(vW-vec3(0,4,0))/34.,0.,1.),vW.xy*.16+vW.z*.1), l=dot(c,vec3(.3,.55,.15)); vec3 d=mix(vec3(l),c,.80)*mix(vec3(.24,.33,.52),vec3(.66,.80,.98),smoothstep(.12,.85,l)); d=mix(d,c*vec3(.88,.80,.90),smoothstep(.27,.46,c.r-c.b)*.75); c=mix(c,d,m); }
#endif
#ifdef AUTUMN
  if(id!=8.){ float m=ink4.y*.5+stage.w*.5, l=dot(c,vec3(.3,.55,.15)); c=mix(c,c*mix(vec3(.66,.52,.72),vec3(1.06,.95,.84),smoothstep(.10,.75,l)),m); }
#endif
  outC=vec4(c,1.); outG=vec4(n.xy*.5+.5,id+clamp(weight,0.,.98),vD); }
// engraved strokes: u runs across them, v along them
float strokes(float u,float v,float dark){ float w=fwidth(u); float line=abs(fract(u)-.5)*2., br=vn(vec2(floor(u)*3.7,v)); float k=dark*1.25-.12+(br-.5)*.75; float s=smoothstep(k+w*1.6,k-w*1.6,line); return mix(s,clamp(dark,0.,1.),smoothstep(.35,.9,w)); }
`;
export const bars = `float ridge(float x,float f,float s){ float a=1.-abs(vn(vec2(x*f+s,s))*2.-1.), b=1.-abs(vn(vec2(x*f*2.7+s,s+9.))*2.-1.), c=vn(vec2(x*f*8.,s)); return a*.62+b*.28+c*.12; }
float cap(vec2 p,vec2 c,float hw,float r){ p-=c; p.x=max(abs(p.x)-hw,0.); return length(p)-r; }
float fuse(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
// drifting Edo mist: long round-ended bars run together
float bank(vec2 p,vec2 c,float s,float w){ c.x+=.035*sin(wt*.05+w)+.012*sin(wt*.13+w*2.); float d=cap(p,c,.26*s,.017*s); d=fuse(d,cap(p,c+vec2(.17,.030)*s,.15*s,.014*s),.012*s); d=fuse(d,cap(p,c+vec2(-.13,.024)*s,.10*s,.012*s),.010*s); return fuse(d,cap(p,c+vec2(-.20,-.028)*s,.16*s,.012*s),.012*s); }
`;
export const vertTail = /* glsl */ `vec4 mv=viewMatrix*vec4(vW,1.); vD=-mv.z; gl_Position=projectionMatrix*mv;`;

const terrainVert = `${kit} out vec3 vW,vN; out float vD; void main(){ vW=position; vN=normal; ${vertTail} }`;
const terrainFrag = /* glsl */ `${surface}
void main(){
  if(vW.y<SEA_) discard; if(pass>.5){ outC=vec4(gl_FragCoord.z); return; }
  vec3 n=normalize(vN); float up=n.y, steep=smoothstep(.80,.60,up);
  float side=smoothstep(.35,.65,abs(n.x)/(abs(n.x)+abs(n.z)+.001));
  vec2 g=vW.xz; float hz=mix(vW.x,vW.z,step(.5,side));
#ifdef FALLS
  // the cliff is broken into blocks, every face turned a little its own way
  vec2 bf=vec2(vW.x*.58+.55*vn(vec2(vW.x*.4,vW.y*.45)),0.); bf.y=vW.y*.30+.8*hash(vec2(floor(bf.x),4.))+.35*vn(vec2(vW.x*.9,vW.y*.3)); vec2 bi=floor(bf), br_=fract(bf); vec2 b2=vec2(bf.x*2.3+hash(bi)*3.,bf.y*1.9+hash(bi+2.)*3.), bj=floor(b2), bs=fract(b2);
  n=normalize(n+steep*(vec3(hash(bi)-.5,(hash(bi+7.)-.5)*.7,.15)*1.35+vec3(hash(bj+3.)-.5,hash(bj+11.)-.5,0.)*.55));
  float fall_=smoothstep(5.2,2.6,abs(vW.x))*steep, joint=max(smoothstep(.045,.0,min(br_.x,1.-br_.x)),smoothstep(.075,.0,min(br_.y,1.-br_.y)))*step(.30,hash(bi+5.)), chip=max(smoothstep(.05,.0,bs.x),smoothstep(.06,.0,bs.y))*step(.62,hash(bj+1.));
#endif
  float form=.5+.5*dot(n,normalize(KEY)), blot=vn(vec2(hz*.55,vW.y*.34)+vW.z*.1), near=smoothstep(60.,14.,vD);
  // cliffs: long strokes that fall with the rock; ledges and turf: short ones that lie along the slope
  float cl=strokes(hz*4.7+1.1*vn(vec2(hz*.8,vW.y*.30))+.25*vn(vec2(hz*3.,vW.y*1.3)),vW.y*.85,clamp(1.14-form*.95+(blot-.5)*1.1,0.,1.));
  cl*=mix(.12,1.,smoothstep(.30,.52,vn(vec2(hz*.62+30.,vW.y*.42))+.25*(vn(vec2(hz*2.4,vW.y*1.6))-.5)));
  cl=max(cl,strokes(vW.y*1.7+1.9*vn(vec2(hz*.45,vW.y*.35))+.4*hz*.3,hz*.8,.62*smoothstep(.52,.74,vn(vec2(hz*.33+8.,vW.y*.48+3.)))));
  float turf=strokes((vW.z*.9+vW.y*1.6)*1.5+1.4*vn(g*.5),vW.x*1.3,.30*smoothstep(.45,.75,vn(g*.9+4.)));
  float ink=mix(turf,cl,steep), crack=smoothstep(.030,.0,abs(vn(vec2(hz*.75,vW.y*.33)+20.)-.5))*steep; ink=max(ink,crack);
#ifdef FALLS
  ink=mix(ink,cl*smoothstep(.62,.30,form)*.9,steep*.75); ink=max(ink,steep*max(joint*.85,chip*.55)*(.55+.45*vn(vW.xy*2.)));
#endif
  float shore=smoothstep(SEA_+1.1,SEA_+.2,vW.y+.5*vn(g*2.)); ink=max(ink,shore*.8);
  vec2 q=vec2(vW.x,vW.y+vW.z)*.16; float d=clamp(length(vW-vec3(0,2,2))/34.,0.,1.);
  float mG=soak(ink4.z,d,q), mB=soak(ink4.y,clamp((vW.y-SEA_)/22.,0.,1.),q), mL=soak(ink4.w,d*.8,q);
  float dr=melt()*(1.-mB)*(1.-mG*(1.-steep))*smoothstep(.05,.35,n.z+.55*n.y); ink=mix(ink,drawn(),dr);
  // blocks: rock in two greys, moss, turf, bare earth by the path
  float tone=smoothstep(.40,.46,form+(blot-.5)*.36), high=smoothstep(.70,.76,form+(blot-.5)*.3);
  vec3 rock=mix(vec3(.36,.36,.46),mix(vec3(.60,.57,.60),vec3(.76,.71,.68),high),tone);
#ifdef FALLS
  rock*=mix(.84,1.14,hash(bi+13.)); rock=mix(rock,vec3(.50,.47,.44),.35*hash(bj+19.)); { float ms=smoothstep(.50,.60,vn(vec2(vW.x*.55+3.,vW.y*.40))*.6+vn(vW.xy*vec2(2.3,1.3))*.4+.10*smoothstep(.6,1.,br_.y)); rock=mix(rock,mix(vec3(.22,.36,.27),vec3(.42,.55,.33),smoothstep(.42,.62,form)),ms*.82*(1.-.6*fall_)); }
  rock=mix(rock,rock*vec3(.55,.66,.80)+vec3(.10,.14,.17)*smoothstep(.60,.72,vn(vec2(vW.x*5.,vW.y*.5+wt*1.1))),fall_);        // wet and dark beside the water
#endif
  vec3 grass=mix(vec3(.38,.53,.36),vec3(.60,.69,.40),smoothstep(.38,.62,vn(g*.28+9.)*.6+vn(g*1.1)*.4));
#ifdef AUTUMN
  grass=mix(vec3(.50,.45,.30),vec3(.74,.62,.34),smoothstep(.38,.62,vn(g*.28+9.)*.6+vn(g*1.1)*.4)); grass=mix(grass,vec3(.76,.34,.18),smoothstep(.60,.68,vn(g*2.7)*.6+vn(g*.5+30.)*.4));
#endif
  float moss=smoothstep(.72,.86,up+.22*(vn(g*1.3)-.5));
#ifdef SNOW
  moss=smoothstep(.50,.62,up+.20*(vn(g*1.7)-.5)); grass=snow(smoothstep(.40,.60,form*.8+.35*(vn(g*.4)-.5))); ink*=1.-moss*.72;
#endif
  float lit=sunlit(n)*stage.w, dusk=stage.w*(1.-lit);
  vec3 c=PAPER; c=mix(c,wet(rock,mB),mB*mix(steep,1.,.55)); c=mix(c,wet(grass,mG),mG*moss);
  c=mix(c,c*mix(vec3(.66,.67,.82),vec3(.80,.78,.90),up),dusk*max(mG,mB)*DUSK); c=mix(c,min(c*SUNNY+vec3(.03,.012,0.),1.),lit*mL);
  float s=max(mB*steep,mG*moss); vec3 K=mix(INK,vec3(.16,.15,.24),s); ink*=mix(1.,mix(.40,.82,steep),s);
  c=mix(c,K,ink*mix(.35,1.,max(near,dr)));
  done(c,n,20.,.30+.25*steep);
}`;

const solidVert = /* glsl */ `${kit}
in vec4 tint, move; out vec3 vW,vN; out float vD; out vec4 vT; out vec4 vM; out vec3 vO;
void main(){ vW=vO=position; vN=normal; vT=tint; vM=move; float s=max(move.y,0.); vW.z+=s*(.16*sin(wt*1.7+position.x*1.3)+.07*sin(wt*3.1+position.x*3.)); vW.x+=s*.06*sin(wt*2.3+position.x*2.);
#ifdef PLAY
  if(move.w>.5&&move.w<1.5){ vW.xz+=rope*s*vec2(1.5,1.7); vW.y+=.4*s*dot(rope,rope); }
  else if(move.w>1.5&&move.w<3.5){ bool R=move.w>2.5; vec3 o=R?foxP[1]:foxP[0], q=vW-o; float a=R?foxT.y:foxT.x, b=R?foxT.w:foxT.z; mat2 A=mat2(cos(a),-sin(a),sin(a),cos(a)), B=mat2(cos(b),sin(b),-sin(b),cos(b)); q.xy=B*q.xy; q.xz=A*q.xz; vN.xy=B*vN.xy; vN.xz=A*vN.xz; vW=o+q; }
  if(abs(move.z-12.)<.5) vW.x+=(position.x>2.?shake.y:shake.x)*smoothstep(1.,7.,position.y)*(position.x>2.||position.y>3.?1.:0.);
#endif

#ifdef LEAVES
  if(move.w>15.5){ vec3 q=vW-deerP; float a=deerT.x, b=deerT.y; mat2 B=mat2(cos(a),sin(a),-sin(a),cos(a)), Y=mat2(cos(b),-sin(b),sin(b),cos(b)); q.xy=B*q.xy; vN.xy=B*vN.xy; q.xz=Y*q.xz; vN.xz=Y*vN.xz; vW=deerP+q; }
  else if(move.w>14.5){ float k=.8+.4*fract(position.x*.7+position.y*1.3); vW.xz+=bells*s*k; vW.y+=.4*s*dot(bells,bells); }
  if(abs(move.z-12.)<.5) vW.x+=shake*smoothstep(1.,7.,position.y)*smoothstep(treeC.z*1.3,treeC.z,length(position.xz-treeC.xy));
#endif
#ifdef FROST
  if(move.w>29.5){ vec3 q=vW-vec3(boatP.x,0.,boatP.y); float cy=cos(boatP.z), sy=sin(boatP.z), a=boatT.x+.022*sin(wt*1.1); vec3 l=vec3(cy*q.x-sy*q.z,q.y,sy*q.x+cy*q.z); mat2 B=mat2(cos(a),sin(a),-sin(a),cos(a)); l.yz=B*l.yz; l.y+=.03*sin(wt*.9)+boatT.y+.02*l.x*sin(wt*.7); vW=vec3(boatP.x+cy*l.x+sy*l.z,l.y,boatP.y-sy*l.x+cy*l.z); }
  else if(move.w>19.5){ int f=int(move.w+.5)-20, i=f%3, g=f/3; vec4 P=craneP[i], T=craneT[i]; float cy=cos(P.w), sy=sin(P.w), S=craneS[i]; vec3 q=vW-P.xyz, l=vec3(cy*q.x-sy*q.z,q.y,sy*q.x+cy*q.z), n=vec3(cy*vN.x-sy*vN.z,vN.y,sy*vN.x+cy*vN.z);
    if(g==2){ float sd=sign(l.z), L=abs(l.z)-.10*S, a=T.y*(.55+.75*L/(1.3*S)); l=vec3(l.x,.10*S+L*sin(a),sd*(.10*S+L*cos(a)))*vec3(1.,1.,1.); l=vec3(.05*S,.08*S,0.)+(l-vec3(.05*S,.08*S,0.))*T.x; n=vec3(0.,cos(a),-sd*sin(a)); }
    if(g!=1){ mat2 B=mat2(cos(T.w),sin(T.w),-sin(T.w),cos(T.w)); l.xy=B*l.xy; n.xy=B*n.xy; }
    l.y+=T.z; vW=P.xyz+vec3(cy*l.x+sy*l.z,l.y,-sy*l.x+cy*l.z); vN=vec3(cy*n.x+sy*n.z,n.y,-sy*n.x+cy*n.z); }
#endif
#ifdef FALLS
  if(move.w>5.5){ vec3 q=position; q.z+=.13*sin(wt*15.+q.x*2.6)*(.75-q.x)*.8; vW=(koi*vec4(q,1.)).xyz; vN=mat3(koi)*normal; }
#endif
  ${vertTail} }`;
const solidFrag = /* glsl */ `${surface}
in vec4 vT, vM; in vec3 vO; uniform sampler2D sign;
void main(){
  float gr=vM.x; if(gr>1.99){ if(abs(vO.x)<2.3*(1.-stage.w*1.05)) discard; } else if(gr>.5&&gr-1.>stage.z) discard;
#ifdef FROST
  if(abs(vM.z-22.)<.4){ float far_=max(abs(vO.x),abs(vO.z))/4.7, lump=vn(vO.xz*1.6)*.6+vn(vO.xz*4.5)*.4; if(far_+.16*(lump-.5)<roofC.x||lump>roofC.y+.05) discard; }
#endif
  if(pass>.5){ outC=vec4(gl_FragCoord.z); return; }
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float id=floor(vM.z+.5), form=.5+.5*dot(n,normalize(KEY)); int cls=int(vT.w+.5);
  vec2 q=vec2(vW.x,vW.y+vW.z)*.22; float d=cls==0?clamp((length(vW-REDC)-.2)/REDR,0.,1.):clamp(length(vW-vec3(0,2,2))/30.,0.,1.);
  float m=soak(ink4[cls],d,q), mL=soak(ink4.w,d,q); if(id>10.5&&id<11.5) m=soak(ink4.z,d,q);
  bool stone=id>8.5&&id<10.5||id==7.||id==2.&&cls==3;
  // cut marks: wood grain along posts and beams, chips on stone, bark on the trees
  float ink=0.; vec3 a=abs(n);
  if(cls==0){ bool post=abs(vO.y-5.4)>.72&&vO.y<6.1||abs(vO.x)<.4&&vO.y>5.4&&vO.y<6.2; float u=post?atan(n.x,n.z)*2.4:vO.y*7.+a.y*vO.z*6., v=post?vO.y*.8:vO.x*.7; ink=strokes(u+.3*vn(vec2(v*2.,u)),v*1.6,clamp(.92-form*1.02,0.,.62)); }
  else if(stone) ink=smoothstep(.60,.74,vn(vec2(vO.x*1.7,vO.z*5.+vO.y*7.)))*.7*smoothstep(50.,12.,vD);
  else if(id>10.5&&id<12.5) ink=strokes(atan(n.x,n.z)*2.+vO.y*1.4+1.2*vn(vO.xy*2.),vO.y*2.,clamp(1.02-form,0.,.8));
  else if(id==5.) ink=smoothstep(.62,.75,abs(fract(vO.x*4.+vO.y*3.-n.z*.5)-.5)*2.);
  if(id==17.) ink=smoothstep(.62,.88,abs(fract((a.x>a.z?vO.z:vO.x)*3.4)-.5)*2.)*.9+.35*smoothstep(.7,.9,abs(fract(vO.y*5.)-.5)*2.); if(id==19.) ink=smoothstep(.35,.6,abs(fract((a.y>.2?(abs(vO.x)>abs(vO.z)?vO.z:vO.x):0.)*3.)-.5)*2.)*.8;
  float bare=ink; if(vT.r<.3&&cls==3) bare=.94;                       // lacquered parts are solid black in the drawing too
  if(cls==0) bare=max(ink,.90);                                       // and the gate is printed in solid ink until the red arrives
  float dr=(1.-m)*melt()*(gr>.5?0.:1.)*smoothstep(-.1,.3,n.z+.8*n.y); bare=mix(bare,drawn(),dr);
  float lit=sunlit(n)*stage.w, tone=smoothstep(.36,.42,form), top=smoothstep(.74,.8,form);
  vec3 base=vT.rgb; base*=mix(vec3(.70,.60,.72),vec3(1.),tone); base=mix(base,min(base*1.10+.03,1.),top);
  base=mix(base,base*vec3(.74,.72,.86),stage.w*(1.-lit)*.75); base=mix(base,min(base*vec3(1.25,1.14,.95)+vec3(.07,.03,0.),1.),lit*mL);
  if(id==4.&&n.z>.5){ float k=texture(sign,vec2(vO.x/.72+.5,(vO.y-5.82)/.84+.5)).r; base=mix(base,vec3(.10,.07,.09),k); bare=mix(bare,1.-k,.0); }
  float burn=1.;
#ifdef LEAVES
  if(vM.w>3.5&&vM.w<14.5) burn=lights[int(vM.w-3.5)];
  if(id>20.5&&id<23.5) ink=0.;
#endif
#if defined(PLAY)||defined(FALLS)
  if(vM.w>4.5) burn=lampG.y; else if(vM.w>3.5) burn=lampG.x;
#endif
  if(vM.y<-.5) base=mix(base,mix(vec3(.23,.22,.29),vec3(1.,.80,.42)*(1.+.05*sin(wt*7.)),burn),stage.w);   // lamplight
#ifdef LEAVES
  if(vM.y<-.5&&vM.w>9.5){ float sh=vn(vec2((abs(n.x)>.5?vO.z:vO.x)*1.3+vM.w*5.,vO.y*.9)); base=mix(base,mix(vec3(.93,.50,.20),vec3(1.,.90,.58),smoothstep(.25,.75,sh)),stage.w*burn*.75); }
#endif
  vec3 K=mix(vT.rgb*.22,vec3(.13,.09,.14),.6);
#ifdef SNOW
  #ifdef FROST
  if(vM.w>19.5&&vM.w<28.5){ ink=0.; base=mix(base,vT.rgb*mix(vec3(.80,.84,.95),vec3(1.02,.99,.97),smoothstep(.25,.62,form)),.72); } if(id==24.&&vM.w<1.) base=mix(vec3(.70,.84,.95),vec3(.97,.99,1.),smoothstep(.35,.7,form));
  if(id!=8.&&id!=17.&&vM.w<19.5&&id!=24.&&id!=11.||vM.w>29.5&&id!=8.){
#else
  if(id!=8.&&id!=17.&&id!=23.&&id!=11.){
#endif
  float sn=id==22.?1.:smoothstep(.55,.66,n.y+.14*(vn(vO.xz*2.3)-.5)); base=mix(base,min(snow(smoothstep(.45,.75,form))*mix(vec3(1.),vec3(1.08,.97,.95),lit),1.),sn); bare*=1.-sn; ink*=1.-sn; m=mix(m,soak(ink4.y,d,q),sn); }
#endif
#ifdef AUTUMN
  if(stone) base*=mix(1.,.80,stage.w);
#endif
  vec3 c=mix(mix(PAPER,INK,bare),mix(wet(base,m),K,ink*(cls==0?.55:.75)),m);
  float weight=gr>.5?.7:.95;
#ifdef PLAY
  if(id>12.5&&id<16.5) weight*=mix(.22,1.,smoothstep(34.,17.,vD));
#endif
  done(c,n,id,weight);
}`;

const cardVert = /* glsl */ `${kit}
in vec4 inst, inst2; out vec2 vU; out vec3 vW,vN; out float vD; out vec3 vK; uniform float cards;
void main(){
  float v=inst2.w, g=floor(v*.1), kd=floor(mod(v,10.)), rnd=fract(v)/.9; vK=vec3(kd,rnd,0.);
  float grow=g>.5?smoothstep(.0,.30,stage.z*1.25-.35-rnd*.55):1., s=inst.w*grow, gust=.6+.4*sin(wt*.7+inst.x*.12+inst.z*.1);
  float a=(rnd-.5)*(kd==1.?6.28:kd==2.?.35:.8)+gust*.07*sin(wt*2.1+rnd*30.+inst.x)*(kd==3.?.5:1.);
  vec3 c=inst.xyz; c.x+=gust*.07*inst.w*sin(wt*1.3+inst.y*.6+inst.z); c.y+=gust*.05*inst.w*sin(wt*1.7+inst.x*.8);
#ifdef AIR
#ifdef FROST
  if(kd==0.) c.x+=shake*.8*smoothstep(1.,7.,c.y)*smoothstep(treeC.z*1.3,treeC.z,length(c.xz-treeC.xy));
#endif
  { if(kd==1.){
#ifdef PLAY
    float S=c.x>2.?shake.y:shake.x;
#else
    float S=shake*smoothstep(treeC.z*1.3,treeC.z,length(c.xz-treeC.xy));
#endif
    c.x+=S*smoothstep(1.,7.,c.y); c.y+=abs(S)*.35*sin(wt*17.+rnd*40.)*smoothstep(1.,4.,c.y); }
    vec4 pc=projectionMatrix*viewMatrix*vec4(c,1.); vec2 q=pc.xy/pc.w*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.)-brush.xy; float b=brush.z*exp(-dot(q,q)*40.)*step(0.,pc.w); a+=b*.45*sin(wt*15.+rnd*30.); c.x+=b*inst.w*.55*sin(wt*11.+rnd*20.); }
#endif
#ifdef FALLS
  { vec4 pc=projectionMatrix*viewMatrix*vec4(c,1.); vec2 q=pc.xy/pc.w*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.)-brush.xy; float b=brush.z*exp(-dot(q,q)*40.)*step(0.,pc.w); a+=b*.35*sin(wt*13.+rnd*30.); c.x+=b*inst.w*.40*sin(wt*10.+rnd*20.); }
#endif
  vec2 p=position.xy*2.*mix(1.,1.15,rnd); p=mat2(cos(a),sin(a),-sin(a),cos(a))*p; if(rnd>.5&&kd!=2.) p.x=-p.x;
  vec4 mv=viewMatrix*vec4(c,1.); mv.xy+=p*s; if(kd==2.) mv.y+=s*.6; vD=-mv.z; vN=inst2.xyz; vW=c+vec3(p.x*s,p.y*s,0.);
  vU=(vec2(mod(kd,2.),floor(kd*.5))+vec2(uv.x,1.-uv.y))*.5; gl_Position=projectionMatrix*mv; if(s<.004) gl_Position=vec4(2.,2.,2.,1.);
}`;
const cardFrag = /* glsl */ `${surface} in vec2 vU; in vec3 vK; uniform sampler2D leaf;
void main(){
  vec4 s=texture(leaf,vU); if(s.a<.5) discard; if(pass>.5){ outC=vec4(gl_FragCoord.z); return; }
  vec3 n=normalize(vN); float kd=vK.x, form=.5+.5*dot(n,normalize(KEY)), d=clamp(length(vW-vec3(0,2,2))/34.,0.,1.); vec2 q=vec2(vW.x,vW.y+vW.z)*.16;
  float m=soak(kd==1.?ink4.w:ink4.z,d,q), lit=sunlit(normalize(n+vec3(0,0,-.6)))*stage.w, k=clamp(form*.85+(s.g-.55)*.75+(vK.y-.5)*.22,0.,1.);
  vec3 a,b,e; if(kd==0.){ a=vec3(.13,.25,.24); b=vec3(.23,.42,.32); e=vec3(.47,.61,.36); } else if(kd==1.){ a=vec3(.90,.55,.62); b=vec3(.985,.77,.78); e=vec3(1.,.92,.90); } else if(kd==2.){ a=vec3(.30,.45,.32); b=vec3(.49,.62,.35); e=vec3(.74,.79,.46); } else { a=vec3(.17,.32,.27); b=vec3(.32,.49,.33); e=vec3(.56,.66,.38); }
#ifdef AUTUMN
  if(kd==1.){ a=vec3(.56,.10,.11); b=vec3(.83,.24,.13); e=vec3(.96,.55,.20); m=soak(ink4.x,d,q); } else if(kd==2.){ a=vec3(.45,.38,.24); b=vec3(.70,.57,.30); e=vec3(.90,.77,.45); } else if(kd==3.){ a=vec3(.30,.27,.20); b=vec3(.52,.45,.25); e=vec3(.76,.62,.32); if(vK.y>.62){ a=vec3(.48,.13,.11); b=vec3(.75,.27,.14); e=vec3(.92,.50,.20); } }
#endif
  vec3 base=mix(mix(a,b,smoothstep(.36,.44,k)),e,smoothstep(.66,.74,k)); if(kd==1.) base=mix(base,vec3(.80,.26,.36),s.b*.8);
  base=mix(base,base*(kd==1.?vec3(.90,.84,.88):vec3(.80,.80,.92)),stage.w*(1.-lit)*.6); base=mix(base,min(base*(kd==1.?vec3(1.08,1.03,1.0):vec3(1.16,1.06,.92))+vec3(.05,.025,0.),1.),lit);
#ifdef PLAY
  if(kd==1.) base=mix(base,base*vec3(.86,.66,.82),smoothstep(.46,.12,form)*.75);
#endif
#ifdef LEAVES
  if(kd==1.){ float hue=vn(vW.xz*.16+vec2(3.,8.)); base=mix(base,base*vec3(1.05,1.30,.95)+vec3(.05,.07,0.),smoothstep(.55,.70,hue)*.8); base=mix(base,base*vec3(.92,.66,.80),smoothstep(.42,.28,hue)*.6); base=mix(base,base*vec3(.60,.40,.55),smoothstep(.50,.14,form)*.80); }
#endif
  float ink=kd==1.?s.r*.5:max(s.r,smoothstep(.62,.44,k)); ink=mix(ink,drawn(),melt()*(1.-m)*(kd==1.?0.:1.));
#ifdef SNOW
  if(kd==2.){ base=mix(vec3(.62,.49,.33),vec3(.92,.80,.57),smoothstep(.40,.72,k)); } else { float sn=smoothstep(.50,.60,n.y*.52+(s.g-.5)*.75+.20+.10*(vK.y-.5));
#ifdef FROST
    if(kd==0.) for(int i=0;i<3;i++) sn*=1.-bareT[i]*smoothstep(treeP[i].z*1.35,treeP[i].z*1.1,length(vW.xz-treeP[i].xy));
#endif
    base=mix(base,snow(smoothstep(.5,.8,k))*mix(vec3(1.),vec3(1.05,.95,.93),lit*.6),sn); ink*=1.-sn*.85; }
#endif
  float after=kd==1.?s.r*
#ifdef PLAY
    .40
#elif defined(LEAVES)
    .42
#else
    .62
#endif
    :s.r*(kd==0.?.55:.42); vec3 K=kd==1.?a*vec3(.69,.44,.58):vec3(.08,.15,.17);
  done(mix(mix(PAPER,INK,ink),mix(wet(base,m),K,after),m),n,30.+kd,kd==1.?.10:kd==2.?.0:.12);
}`;

// ---- petals on the wind
const petalVert = /* glsl */ `${kit} in vec4 inst; uniform vec3 mid; out vec3 vW,vN; out float vD; out vec2 vL;
void main(){
  vec3 box=vec3(34.,17.,30.), v=vec3(-1.5-.8*inst.w,-.62-.5*inst.w,.55); float w=inst.w*40.;
  vec3 c=inst.xyz*box+v*wt+vec3(.9*sin(wt*.9+w),.35*sin(wt*1.7+w),.8*cos(wt*.7+w)); c=mid+mod(c-mid+box*.5,box)-box*.5;
  float size=1.;
#ifdef AIR
  if(inst.w>1.){ float n=fract(inst.w), age=shed.w-n*1.1; c=shed.xyz+(inst.xyz-.5)*vec3(1.9,1.1,1.5)*shedR+vec3(-.8-.8*inst.y,-.55-.75*inst.x,.9)*max(age,0.)+vec3(.6*sin(age*2.+w),.22*sin(age*3.1+w),.45*cos(age*1.7+w)); size=1.15*smoothstep(0.,.25,age)*smoothstep(8.,6.,age); }
#ifdef FROST
  if(inst.w>1.){ float n=shed.w-fract(inst.w)*.55, age=max(n,0.); c=shed.xyz+(inst.xyz-.5)*vec3(1.9,.55,1.0)*shedR+vec3((inst.x-.5)*.8*age,-.3*age-2.3*age*age,(inst.z-.2)*.9*age); size=(1.0+2.0*inst.y*inst.y)*smoothstep(0.,.08,n)*step(0.,c.y); }
#endif
  { vec4 pc=projectionMatrix*viewMatrix*vec4(c,1.); vec2 sp=pc.xy/pc.w*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.), go=vec2(0.); if(pc.w>1.) for(int i=0;i<AIR;i++){ float t=puffA[i]; if(t>2.9) continue; vec2 d=sp-puffs[i].xy; go+=puffs[i].zw*exp(-dot(d,d)*20.)*(1.-exp(-t*6.))*smoothstep(2.9,.7,t); }
    go*=.13*pc.w/max(1.,length(go)*.45); c+=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*go.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*go.y; w+=length(go)*1.4; }
#endif
#ifdef LEAVES
  if(inst.w>1.) size*=1.9;
#endif
  vec3 a=vec3(wt*(1.3+fract(inst.w))+w,wt*1.9+w*2.,w); vec3 p=position*size*(.10+.07*fract(inst.w))*smoothstep(.72+.25*inst.x,1.,stage.z);
  p.yz=mat2(cos(a.x),sin(a.x),-sin(a.x),cos(a.x))*p.yz; p.xz=mat2(cos(a.y),sin(a.y),-sin(a.y),cos(a.y))*p.xz; vL=position.xy; vW=c+p; vN=vec3(0,1,0); ${vertTail}
  if(-(viewMatrix*vec4(c,1.)).z<4.2||stage.z<.72+.25*inst.x) gl_Position=vec4(2.,2.,2.,1.); }`;
const petalFrag = /* glsl */ `${surface} in vec2 vL; void main(){ if(pass>.5) discard; vec3 c=mix(vec3(.98,.80,.82),vec3(.90,.52,.61),smoothstep(.1,1.1,length(vL-vec2(0.,1.))));
#ifdef AUTUMN
  c=mix(vec3(.95,.52,.18),vec3(.76,.20,.12),smoothstep(.1,1.1,length(vL-vec2(0.,1.))));
#endif
#ifdef SNOW
  if(length(vL)>.62) discard; c=vec3(.985,.99,1.);
#endif
  done(gl_FrontFacing?c:c*.9,vec3(0,1,0),40.,0.); }`;

// ---- sky and sea, drawn only where nothing stands in front
const farVert = `${kit} uniform mat4 unproj; out vec3 vR; void main(){ vec4 p=unproj*vec4(position.xy,1.,1.); vR=p.xyz/p.w-eye; gl_Position=vec4(position.xy,.99999,1.); }`;
const farFrag = /* glsl */ `${kit} ${bars}
layout(location=0) out vec4 outC; layout(location=1) out vec4 outG; in vec3 vR; uniform sampler2D shoreT;
void main(){
  vec3 r=normalize(vR); float el=r.y/length(r.xz), az=atan(r.x,-r.z); vec2 p=vec2(az,el), sun=vec2(0.,.092); float px=fwidth(el)+1e-5, R=.098;
  vec2 q=vec2(az*3.,el*5.); vec3 c=PAPER; float ink=0.;
  float sd=length(p-sun), red=soak(ink4.x,clamp(sd/.30,0.,1.),p*6.), lit=ink4.w;
  float gB=soak(ink4.y,clamp(abs(el)*.75+.12*abs(az),0.,1.),q), gG=soak(ink4.w,clamp(sd*.7,0.,1.),q);
  // wiped gradations, with the grain of the block showing through
  float gn=(vn(vec2(az*7.,el*150.+2.*vn(vec2(az*5.,el*9.))))-.5)*.07;
  if(el>-.0005){
    float e=el+gn*.5; vec3 blue=mix(vec3(.93,.92,.86),mix(vec3(.62,.76,.78),vec3(.22,.43,.58),smoothstep(.42,1.05,e)),smoothstep(.13,.46,e));
    c=mix(c,blue,gB*smoothstep(.10,.32,e)); float glow=exp(-sd*sd*5.5);
    c=mix(c,mix(vec3(.985,.86,.66),vec3(.965,.66,.47),smoothstep(.16,.0,e)),gG*smoothstep(.40,.03,e)*(.62+.38*glow)); c=mix(c,vec3(.99,.80,.60),gG*glow*.45);
    // the red sun and its engraved rays
    float th=atan(p.x-sun.x,p.y-sun.y), n=floor(th*30.), h=hash(vec2(n,3.)), w=abs(fract(th*30.)-.5), run=fract(sd*7.-wt*.09+h*4.), seg=smoothstep(.05,.18,run)*smoothstep(.75,.5,run);
    float ray=smoothstep(.20,.07,w*(1.+sd*2.2))*seg*smoothstep(R*1.12,R*1.3,sd)*smoothstep(R*(2.6+2.2*h),R*1.8,sd);
    ink=max(ink,ray*mix(.85,.38,gG)*stage.y);
#ifdef PLAY
    // touched, the sun beats once: rings of gold run out over the sky
    if(sunAge<5.){ float fade=smoothstep(5.,2.2,sunAge); for(int i=0;i<3;i++){ float t=sunAge-float(i)*.42; if(t<0.) continue; float g=R+t*.34, wob=.010*(vn(vec2(th*4.,float(i)*3.+t))-.5); c=mix(c,vec3(1.,.90,.62),smoothstep(.030+.02*t,0.,abs(sd-g+wob))*fade*.58*smoothstep(1.4,.2,t*.45)); }
      c=mix(c,vec3(1.,.84,.55),(1.-smoothstep(R,R*4.5,sd))*.55*smoothstep(0.,.25,sunAge)*smoothstep(3.,.4,sunAge)); }
#endif
    float disc=smoothstep(px,-px,sd-R); vec3 sc=mix(vec3(.88,.20,.15),vec3(.96,.38,.22),smoothstep(sun.y+.02,sun.y-R,el)*.8);
    c=mix(c,sc*(1.+gn*.9),disc*red); ink=mix(ink,(1.-red)*smoothstep(px*2.2,px*.8,abs(sd-R))*stage.y,disc);
    // far mountains, each range paler than the one before, feet lost in mist
    for(int i=0;i<3;i++){ float f=float(i), x=az+f*.7, low=.35+.65*smoothstep(.02,.36,abs(az)); float hgt=(i==0?.105:i==1?.075:.046)*ridge(x,2.3+f*1.2,3.+f*7.)*low;
      if(i==0){ float fz=abs(az-.46); hgt=max(hgt*.7,.175-.35*pow(fz,.86)+.0028*vn(vec2(az*60.,2.))*step(fz,.09)); }
      float in_=smoothstep(px,-px,el-hgt), foot=smoothstep(0.,hgt*.75+.004,el); vec3 mc=i==0?vec3(.52,.62,.71):i==1?vec3(.38,.53,.63):vec3(.24,.41,.50);
      mc=mix(mc,vec3(.95,.78,.66),.30*gG*exp(-az*az*9.)); if(i==0){ float fz=abs(az-.46), snow=smoothstep(.0,.006,el-.112-.022*vn(vec2(az*55.,1.))+.006); mc=mix(mc,vec3(.97,.96,.94),snow*step(fz,.20)); }
      c=mix(c,mix(mix(PAPER,vec3(.985,.86,.72),gG*.8),mc,foot*mix(.0,1.,gB)),in_); ink*=1.-in_;
      float edge=smoothstep(px*1.9,px*.6,abs(el-hgt)), hat=smoothstep(.55,.3,abs(fract((az+el*.35*sign(fract(az*7.+f)-.5))*(150.-f*14.))-.5)*2.)*smoothstep(.5,.72,vn(vec2(az*22.,el*30.+f)))*in_*foot*step(.004,hgt-el);
      ink=max(ink,max(edge*.92,hat*.62*mix(1.,.5,gB))*stage.y*smoothstep(-.002,.014,el)); }
    for(int i=0;i<7;i++){ float f=float(i); vec2 at=i==0?vec2(-.40,.205):i==1?vec2(.36,.255):i==2?vec2(-.78,.36):i==3?vec2(-.44,.052):i==4?vec2(.86,.15):i==5?vec2(-.95,.09):vec2(.62,.50);
      float d=bank(p,at,i==3?.6:i==6?1.35:1.1,f*2.1), in_=smoothstep(px,-px,d); vec3 mc=mix(PAPER,mix(vec3(1.,.95,.86),vec3(.985,.83,.74),smoothstep(at.y+.02,at.y-.05,el)),max(gG,gB*.3));
      c=mix(c,mc,in_*.94); ink*=1.-in_; ink=max(ink,smoothstep(px*1.7,px*.5,abs(d))*stage.y*mix(.9,.62,gG)); ink=max(ink,in_*smoothstep(px*1.2,px*.3,abs(d+.0065-.0015*vn(p*30.)))*smoothstep(.45,.6,vn(vec2(az*26.,f)))*stage.y*.6); }
    outG=vec4(.5,.5,0.,4000.);
  } else {
    float t=(eye.y-SEA_)/-r.y; vec2 w=eye.xz+r.xz*t; float far=smoothstep(60.,900.,t); vec2 su=vec2((w.x+40.)/80.,(w.y+25.)/60.);
    float hs=texture(shoreT,su).r*8.-6., in2=step(0.,su.x)*step(su.x,1.)*step(0.,su.y)*step(su.y,1.), sh=in2>.5?-hs:6.;
    // swell: long broken strokes, closer together with distance on the page, not in the water
    float ls=0.; float lg=log2(max(t,8.)/16.), L=floor(lg), F=lg-L;
    for(int j=0;j<2;j++){ float sc=exp2(-(L+float(j))), u=w.y*sc*1.15+.75*vn(vec2(w.x*sc*.42+wt*.05,w.y*sc*.6))+.32*sin(w.x*sc*.9+wt*.55+float(j))-wt*.10*sc; float row=floor(u), br=vn(vec2(w.x*sc*.42+row*7.3+wt*.07*(hash(vec2(row,1.))-.5),row*3.1)); float wd=smoothstep(.40,.72,br)*.42, dd=abs(fract(u)-.5), aa=fwidth(u)*.8+.01; ls+=smoothstep(wd+aa,wd-aa,dd*1.9)*step(.02,wd)*(j==0?1.-F:F); }
    ls*=smoothstep(.0008,.012,-el);
    float mB=soak(ink4.y,clamp(t/420.,0.,1.),w*.03), mG=soak(ink4.w,clamp(t/300.,0.,1.),w*.03);
    vec3 deep=mix(vec3(.13,.30,.44),vec3(.36,.60,.66),smoothstep(-.42,-.015,el+gn*.3)); deep=mix(deep,vec3(.33,.62,.62),smoothstep(5.,1.,sh)); c=mix(c,wet(deep,mB),mB); c=mix(c,mix(vec3(.97,.78,.62),vec3(.80,.80,.74),smoothstep(.0,.5,abs(az))),max(mG,0.)*far*.72*mB);
    ink=ls*mix(.95,.42,mB); c=mix(c,c*vec3(.52,.60,.74),ls*mB*.5);
    // the sun's road on the water, in broken red and gold
    float wide=.055+.10*smoothstep(-.01,-.30,el), path=exp(-pow(abs(az)/wide,2.2)), rp=vn(vec2(w.x*.5/(1.+t*.02)+3.,log2(t)*44.-wt*.8)), g1=path*smoothstep(.46,.52,rp);
    c=mix(c,vec3(.99,.80,.55),g1*mG*.9); c=mix(c,vec3(.90,.27,.18),path*smoothstep(.62,.67,rp)*soak(ink4.x,clamp(-el*2.,0.,1.),w*.05)); ink*=1.-g1*.7*mG;
    // foam: rings that run in to the rocks
    float fo=sh*.62+.55*vn(w*.55)+.18*sin(wt*.8+vn(w*.2)*6.), rg=abs(fract(fo-wt*.10)-.5)*2., al=smoothstep(3.6,.4,sh)*smoothstep(.30,.55,vn(w*.8+wt*.05)+.25*smoothstep(1.6,.2,sh)), fm=smoothstep(.72,.80,rg)*al, fe=smoothstep(.58,.70,rg)*(1.-smoothstep(.74,.82,rg))*al;
    c=mix(c,vec3(.97,.97,.94),fm); ink=mix(ink,0.,fm); ink=max(ink,fe*.75*stage.y); ink*=stage.y;
    c=mix(c,vec3(.985,.88,.74),smoothstep(-.010,-.001,el)*max(mG,0.)*.6); outG=vec4(.5,1.,1.,t);
  }
  c=mix(c,mix(INK,vec3(.13,.15,.24),gB),clamp(ink,0.,1.)); outC=vec4(c,1.);
}`;

// ---- the key block: outlines wherever one form ends and another begins
const lineFrag = /* glsl */ `${common} uniform sampler2D g0,g1; uniform vec2 px; uniform vec2 line; uniform float sub; varying vec2 vUv;
void main(){ vec2 vV=min(vUv*sub,vec2(sub)-px*2.);
  vec4 g=texture2D(g1,vV); vec3 c=texture2D(g0,vV).rgb; vec2 o=px*line.x*(.82+.36*vn(gl_FragCoord.xy*.05)); float e=0., wm=fract(g.z), idm=floor(g.z);
  vec4 l=texture2D(g1,vV-vec2(o.x,0.)),r=texture2D(g1,vV+vec2(o.x,0.)),u=texture2D(g1,vV+vec2(0.,o.y)),d=texture2D(g1,vV-vec2(0.,o.y));
  float lap=max(abs(l.w+r.w-2.*g.w),abs(u.w+d.w-2.*g.w))/g.w; float near=min(g.w,min(min(l.w,r.w),min(u.w,d.w)));
  // who is in front decides how strong the line is
  vec4 f=g; if(l.w<f.w)f=l; if(r.w<f.w)f=r; if(u.w<f.w)f=u; if(d.w<f.w)f=d; float w=fract(f.z), fid=floor(f.z);
  float idd=step(.5,abs(floor(l.z)-floor(r.z))+abs(floor(u.z)-floor(d.z))), nd=length(l.xy-r.xy)+length(u.xy-d.xy);
  if(fid<1.5&&fid>-.5&&f.w>200.) e=0.; else e=max(smoothstep(.025,.075,lap)*w,max(idd*w,smoothstep(.42,.85,nd)*w*step(fid,19.)));
  float big=smoothstep(.10,.5,lap)*step(29.5,fid)*step(fid,39.)*.55; e=max(e,big);
  e*=smoothstep(130.,30.,near)*line.y;
  // soften the cut edge a little instead of heavier smoothing
  vec3 b=(texture2D(g0,vV+px*vec2(.5,.5)).rgb+texture2D(g0,vV+px*vec2(-.5,.5)).rgb+texture2D(g0,vV+px*vec2(.5,-.5)).rgb+texture2D(g0,vV-px*.5).rgb)*.25; c=mix(c,b,.75);
  vec3 K=mix(INK,c*.16+vec3(.03,.02,.05),.55); gl_FragColor=vec4(mix(c,K,clamp(e,0.,1.)),1.);
}`;

// ---- where paper gives way: the opening spreads like ink dropped on a damp sheet
const openFrag = /* glsl */ `${common} uniform sampler2D from,to; uniform vec4 hole; uniform float wt; varying vec2 vUv;
void main(){
  vec2 d=(vUv-hole.xy)*vec2(hole.w,1.); float r=length(d), a=atan(d.y,d.x);
  vec2 q=d*3.2+vec2(vn(d*5.+wt*.03),vn(d*5.+9.))*.8; float n=(vn(q*1.3+4.)-.5)*.34+(vn(q*3.7)-.5)*.17+(vn(q*11.)-.5)*.07+(vn(q*31.)-.5)*.03;
  float fing=(vn(vec2(a*5.,2.)+vn(d*8.)*.5)-.5)*.16*smoothstep(.02,.3,r); float s=hole.z-(r+(n+fing)*smoothstep(0.,.25,r+hole.z*.4)*1.05);
  float px=fwidth(s)+.0008, in_=smoothstep(0.,.030+px,s); vec3 A=texture2D(from,vUv).rgb, B=texture2D(to,vUv).rgb;
  float damp=smoothstep(-.20,0.,s)*step(.001,hole.z)*(1.-in_), rim=smoothstep(-.012-px,.002,s)*smoothstep(.052,.010,s), feather=(1.-in_)*smoothstep(-.055,-.004,s)*smoothstep(.45,.75,vn(d*46.)*.6+vn(d*17.+3.)*.5);
  A*=mix(vec3(1.),vec3(.90,.885,.86),damp); vec3 c=mix(A,B,in_); c=mix(c,INK,clamp(max(rim*(.62+.38*vn(d*26.)),feather*.8),0.,1.)*smoothstep(0.,.05,hole.z)); gl_FragColor=vec4(c,1.);
}`;

const smooth = x => x * x * (3 - 2 * x), clamp = THREE.MathUtils.clamp, part = (v, a, b) => smooth(clamp((v - a) / (b - a), 0, 1)), mix = (a, b, k) => a + (b - a) * k;
export { part };

// The walk, by how far you have scrolled: j, where the eye is, what it looks at. Starts wherever the print was seen from.
const DAY = { SEA_: `(${SEA.toFixed(1)})`, RAY: 'vec3(.30,.44,-.85)', KEY: 'vec3(-.42,.78,.46)', REDC: 'vec3(0.,5.4,0.)', REDR: '7.5', PLAY: PUFFS };
const WALK = [
  [.46, [7.5, 3.6, 24.5], [.2, 3.2, 0]],
  [.57, [16.5, 5.6, 17.5], [-.4, 2.6, .4]],
  [.68, [13.5, 1.6, 20.5], [-.6, 2.8, 0]],
  [.80, [4.6, .9, 22.5], [-.1, 3.8, 0]],
  [.91, [-.2, 1.5, 20.5], [0, 4.3, 0]],
  [1.0, [0, 1.9, 16.6], [0, 4.35, 0]],
  [1.06, [0, 1.95, 16.0], [0, 4.3, 0]],
  [1.32, [0, 3.0, 4.0], [0, 3.5, -10]],
];
export const gatePlace = q => ({
  land: build(q), far: farFrag, petals: q < 1 ? 150 : 260, defines: DAY, shadow: { dir: [.30, .44, -.85], at: [-1, 0, 5], ext: [22, 17] }, need: [6.4, 16.6], walk: WALK, print: true, play: makeGatePlay, uniforms: gateUniforms, shed: q < 1 ? 70 : 130, thru: 1.1,
  stages: j => ({ stage: [1 - part(j, .40, .53), part(j, .30, .40), clamp((j - .60) / .24, 0, 1), part(j, .70, .86)], ink: [clamp((j - .42) / .13, 0, 1), clamp((j - .51) / .14, 0, 1), clamp((j - .59) / .14, 0, 1), clamp((j - .67) / .16, 0, 1)],
    line: part(j, .39, .52), sub: j < .41 ? .72 : j < 1.2 ? .72 + .28 * part(j, .41, .47) - .34 * part(j, 1.08, 1.14) : .66, alive: part(j, .5, .8) * (1 - part(j, 1.02, 1.12)) }),
});
const START = .37, FOV = 38;
// the gate's name board: 赤日, Red Sun
function sign() {
  const c = document.createElement('canvas'); c.width = 192; c.height = 224; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 192, 224); g.fillStyle = '#fff'; g.font = '96px Yuji,"Yu Mincho","MS Mincho",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('赤', 96, 60); g.fillText('日', 96, 166);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}

const once = {}, keep = (k, f) => once[k] ||= f();
let shared = null;                                  // both places are drawn on the same sheet, one after the other
export function makeWorld({ renderer, NOISE, FRAME, T, drawing, rect, low, index = 0 }, make) {
  const place = make(low ? .7 : 1), land = place.land, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, .5, 3000), v3 = () => new THREE.Vector3();
  const U = { t: T, noise: NOISE, frame: FRAME, wt: { value: 0 }, ink4: { value: new THREE.Vector4() }, stage: { value: new THREE.Vector4(1, 0, 0, 0) }, eye: { value: v3() }, pass: { value: 0 }, drawing: { value: drawing }, rect: { value: new THREE.Vector4(rect.x, rect.y, rect.w, rect.h) },
    shade: { value: null }, shadeM: { value: new THREE.Matrix4() }, ref: { value: new THREE.Vector4(0, 3, 26, 0) }, leaf: { value: keep(place.defines.AUTUMN ? 'maple' : 'atlas', () => atlas(!!place.defines.AUTUMN)) }, sign: { value: keep('sign', sign) }, unproj: { value: new THREE.Matrix4() }, shoreT: { value: place.print ? shoreMap() : null }, sunA: { value: new THREE.Vector4(0, .24, .095, 0) }, mid: { value: v3() }, ...place.uniforms?.() };
  const mat = (vs, fs, more) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: U, defines: place.defines, ...more });
  const put = (geo, m, order) => { const x = new THREE.Mesh(geo, m); x.frustumCulled = false; x.renderOrder = order; scene.add(x); return x; };
  const solids = put(land.solids, mat(solidVert, solidFrag, { side: THREE.DoubleSide }), 0);
  const quad = new THREE.PlaneGeometry(1, 1), many = (geo, attrs, n) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'uv']) if (geo.attributes[k]) g.setAttribute(k, geo.attributes[k]); g.instanceCount = n; for (const [k, a] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); return g; };
  put(land.terrain, mat(terrainVert, terrainFrag), 1);
  put(many(quad, { inst: land.cards.a, inst2: land.cards.b }, land.cards.n), mat(cardVert, cardFrag, { side: THREE.DoubleSide }), 2);
  for (const [g, vs, fs, order] of place.extra || []) put(g, mat(vs, fs, { side: THREE.DoubleSide }), order);
  if (place.petals) { const s = new THREE.Shape(); s.moveTo(0, -1); s.bezierCurveTo(1.1, -.5, .9, .7, .22, 1); s.lineTo(0, .72); s.lineTo(-.22, 1); s.bezierCurveTo(-.9, .7, -1.1, -.5, 0, -1);
  const rnd = seeded(12), N = place.petals, P = Array.from({ length: N * 4 }, rnd); for (let i = 0; i < (place.shed || 0); i++) P.push(rnd(), rnd(), rnd(), 1 + rnd() * .98); put(many(new THREE.ShapeGeometry(s, 5), { inst: P }, N + (place.shed || 0)), mat(petalVert, petalFrag, { side: THREE.DoubleSide }), 3); }
  let glow = null; if (place.glow) { glow = new THREE.Scene(); Object.assign(U, { g1: { value: null }, fit: { value: v3() } }); const g = new THREE.Mesh(many(quad, { inst: place.glow.a, inst2: place.glow.b }, place.glow.a.length / 4), mat(place.glow.vert, place.glow.frag, { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })); g.frustumCulled = false; glow.add(g); }
  const far = put(new THREE.PlaneGeometry(2, 2), mat(farVert, place.far, { depthWrite: false }), 9);

  // the sun does not move, so its shadow is cast once
  let shadeRT = null;
  function castShadow() {
    const size = low ? 1024 : 2048, { ext: [ex, ey], at } = place.shadow, L = new THREE.OrthographicCamera(-ex, ex, ey, -ey, 1, 110), dir = new THREE.Vector3(...place.shadow.dir).normalize(); shadeRT?.dispose();
    L.position.copy(dir).multiplyScalar(55).add(new THREE.Vector3(...at)); L.lookAt(...at); L.updateMatrixWorld(); L.updateProjectionMatrix();
    shadeRT = new THREE.WebGLRenderTarget(size, size, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const old = U.stage.value.clone(); U.stage.value.set(0, 1, 1, 1); U.pass.value = 1; U.shade.value = null; far.visible = false; U.eye.value.copy(L.position);
    const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.setClearColor(0xffffff, 1); renderer.setRenderTarget(shadeRT); renderer.clear(); renderer.render(scene, L); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
    U.pass.value = 0; far.visible = true; U.stage.value.copy(old); U.shade.value = shadeRT.textures[0]; U.shadeM.value.multiplyMatrices(L.projectionMatrix, L.matrixWorldInverse);
  }

  const full = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', flat = (fs, u) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: full, fragmentShader: fs, uniforms: { t: T, noise: NOISE, frame: FRAME, ...u }, depthTest: false, depthWrite: false })), sc = new THREE.Scene(); m.frustumCulled = false; sc.add(m); return { sc, u: m.material.uniforms }; };
  const line = flat(lineFrag, { g0: { value: null }, g1: { value: null }, px: { value: new THREE.Vector2() }, line: { value: new THREE.Vector2(1, 1) }, sub: { value: 1 } }), open = flat(openFrag, { from: { value: null }, to: { value: null }, hole: { value: new THREE.Vector4() }, wt: U.wt }), oc = new THREE.Camera();
  const fine = place.play && flat(smoothF, { g0: { value: null }, px: line.u.px }); let G = null, out = null, mixed = null, W = 1, H = 1, scale = 1;
  function size(w, h, dpr) {
    W = w; H = h; scale = dpr; if (!shared || shared.w !== w || shared.h !== h) { shared?.G.dispose(); shared?.mixed.dispose(); shared?.outs.forEach(o => o.dispose());
    G = new THREE.WebGLRenderTarget(w, h, { count: 2, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); G.textures[1].type = THREE.HalfFloatType; G.textures[1].minFilter = G.textures[1].magFilter = THREE.NearestFilter;
    const o = { depthBuffer: false, minFilter: THREE.LinearFilter }; mixed = new THREE.WebGLRenderTarget(w, h, o); shared = { w, h, G, mixed, outs: [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, o)) }; }
    ({ G, mixed } = shared); out = shared.outs[index % 2];
    line.u.g0.value = G.textures[0]; line.u.g1.value = G.textures[1]; line.u.px.value.set(1 / w, 1 / h);
  }

  const pos = v3(), look = v3(), a = v3(), b = v3(), spline = (K, i, k, f) => { const p = [K[Math.max(0, i - 1)], K[i], K[i + 1], K[Math.min(K.length - 1, i + 2)]], x0 = p[1][0], x1 = p[2][0], h = x1 - x0; return [0, 1, 2].map(n => {
    const y0 = p[1][f][n], y1 = p[2][f][n], m0 = i ? (y1 - p[0][f][n]) / (x1 - p[0][0]) * h : 0, m1 = i + 2 < K.length ? (p[3][f][n] - y0) / (p[3][0] - x0) * h : 0, q = k * k, c = q * k; return (2 * c - 3 * q + 1) * y0 + (c - 2 * q + k) * m0 + (3 * q - 2 * c) * y1 + (c - q) * m1; }); };
  // print: the flat view it all starts from, in world units: { x, y, h } (centre, half height); fix: the same at the moment of crossing
  let sunKey = '';
  function aim(j, print, fix, asp, sun) {
    if (place.rises && sun) { const key = [asp, ...sun].map(v => v.toFixed(4)).join(); if (key !== sunKey) { sunKey = ''; aim(place.rises, null, null, asp); sunKey = key; const ray = (x, y) => { const d = v3().set(x * 2 - 1, y * 2 - 1, .5).unproject(cam).sub(cam.position); return [Math.atan2(d.x, -d.z), d.y / Math.hypot(d.x, d.z)]; }, [az, el] = ray(sun[0], sun[1]); U.sunA.value.set(az, el, (ray(sun[0], sun[1] + sun[2])[1] - ray(sun[0], sun[1] - sun[2])[1]) / 2 / (1 + el * el), 0); } }
    const T2 = Math.tan(FOV / 2 * Math.PI / 180), eyeOf = p => [p.x, p.y, p.h / T2], none = [0, 3, 26], reg = place.print ? eyeOf(j < START ? print : fix) : none, r0 = place.print ? eyeOf(fix) : none; U.ref.value.set(...r0, 0);
    if (place.print && j <= START) { pos.set(...reg); look.set(reg[0], reg[1], 0); }
    else {
      const wide = Math.max(1, place.need[0] / (T2 * asp * place.need[1])), K = [...(place.print ? [[START, reg, [reg[0], reg[1], 0]]] : []), ...place.walk.map(([t, p, l]) => { if (t > place.thru) return [t, p, l]; const q = [0, 1, 2].map(i => l[i] + (p[i] - l[i]) * mix(1, wide, i === 1 ? .55 : 1)); return [t, q, place.rises ? [l[0] * Math.min(1, asp / 1.3), l[1], l[2]] : l]; })];
      let i = 0; while (i < K.length - 2 && j > K[i + 1][0]) i++; const k = clamp((j - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1); pos.set(...spline(K, i, k, 1)); look.set(...spline(K, i, k, 2));
    }
    const s = U.wt.value, alive = place.stages(j).alive; pos.x += alive * .10 * Math.sin(s * .23); pos.y += alive * .07 * Math.sin(s * .31);           // a held breath, never quite still
    cam.position.copy(pos); cam.aspect = asp; cam.up.set(0, 1, 0); cam.lookAt(look); cam.far = 3000; cam.near = clamp(pos.z * .02, .3, 2); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    U.eye.value.copy(pos); U.unproj.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); U.mid.value.set(pos.x * .4, 4.5, pos.z - 13);
  }
  function render(j, wt, ease = 1) {
    U.wt.value = wt; const at = place.stages(j), d = at.line; U.stage.value.set(...at.stage); U.ink4.value.set(...at.ink); U.sunA.value.w = at.sun || 0; line.u.g0.value = G.textures[0]; line.u.g1.value = G.textures[1];
    line.u.line.value.set(clamp(scale * H / scale / 900, .75, 1.5) * Math.max(1, scale * .9), d);
    const bg = renderer.autoClear; const sub = Math.max(.5, at.sub * ease), sw = Math.ceil(W * sub), sh = Math.ceil(H * sub);     // lighter while the paper is still opening: drawn into part of its sheet and enlarged
    G.viewport.set(0, 0, sw, sh); G.scissor.set(0, 0, sw, sh); G.scissorTest = true; line.u.sub.value = sw / W; line.u.line.value.x *= sub;
    renderer.setRenderTarget(G); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(fine ? mixed : out); renderer.render(line.sc, oc); if (fine) { fine.u.g0.value = mixed.texture; renderer.setRenderTarget(out); renderer.render(fine.sc, oc); } if (glow) { U.g1.value = G.textures[1]; U.fit.value.set(1 / W, 1 / H, sw / W); renderer.render(glow, cam); } renderer.autoClear = bg; return out.texture;
  }
  function cross(print, hole, asp, to = out.texture) { open.u.from.value = print; open.u.to.value = to; open.u.hole.value.set(...hole, asp); renderer.setRenderTarget(mixed); renderer.render(open.sc, oc); return mixed.texture; }
  // let the browser prepare the shaders on the side; the place is usable once this is done
  const play = place.play?.(U, cam);
  const ready = Promise.all([[scene, cam], [line.sc, oc], ...(fine ? [[fine.sc, oc]] : []), [open.sc, oc], ...(glow ? [[glow, cam]] : [])].map(([s, c]) => renderer.compileAsync(s, c))).then(() => castShadow());
  return { ready, size, aim, place, play, project: p => v3().set(...p).project(cam), render, cross, castShadow, cam, scene, U, solids, get outTex() { return out.texture; } };
}
