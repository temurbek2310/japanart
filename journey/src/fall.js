// The second landmark: a waterfall on a summer night. The pool lies at y = 0, the fall drops behind it, the stream runs toward us under a red bridge.
import * as THREE from 'three';
import { Solids, Cards, M, V, tube, pine, lantern, seeded, vn, ss, mix, clamp, table } from './land.js';
import { makeFallPlay, fallUniforms, RIPS, LAMPS } from './fallplay.js';
import { surface, kit, vertTail, bars } from './world.js';

const TOP = [[-38, 11], [-26, 15], [-15, 18.5], [-8, 17], [-3, 13.6], [0, 13.2], [3, 13.0], [6, 12.6], [11, 10.6], [17, 9], [25, 12], [38, 9]];
const bend = z => Math.sin(z * .17 + .4) * 1.5 * ss(4, 12, z);
export function ground(x, z) {
  const wob = (vn(x * .32 + 11, z * .10) - .5) * 5 * ss(2, 7, Math.abs(x)) + (vn(x * 1.1, 3) - .5) * 1.5 * ss(1.5, 4, Math.abs(x));
  const face = -5.8 + Math.pow(Math.abs(x) / 9, 2.1) * 3.1 + wob, up = ss(0, 1, (face - z) / 3.0);          // the cliff curves round the pool like cupped hands
  const pool = Math.hypot(x / 8.2, (z - .6) / 6.4), stream = Math.abs(x - bend(z)) / (2.7 + .5 * vn(z * .4, 1)), wet = z > 3 ? Math.min(pool, stream) : pool;
  let low = mix(-1.3, .75 + 1.1 * vn(x * .22, z * .22) + .5 * vn(x * .9, z * .9) + 5 * ss(12, 22, Math.abs(x)), ss(.86, 1.22, wet));
  let h = mix(low, table(TOP, x + (vn(z * .3, 5) - .5) * 2) + 1.6 * (vn(x * .4, z * .4) - .5) + ss(-8, -16, z) * 1.2, up);
  const step = 2.3, t = h / step + vn(x * .2, 9), f = t - Math.floor(t); h = mix(h, h + (ss(.15, .75, f) - f) * step, .6 * ss(1, 4, h));
  h += up * (vn(x * 1.4, z * 1.4) - .5) * .7;
  if (Math.abs(x) < 4.5) {                                                                                 // the bed of the fall: a notch above, a wide sill half way down
    const n = ss(2.9, 1.5, Math.abs(x)); if (z < -7) h = mix(h, Math.min(h, 12.15), n);
    const sill = -1.3 + 6.05 * ss(-2.0, -2.9, z + .35 * Math.abs(x) + (vn(x * 1.3, 2) - .5) * .6), k = ss(4.4, 3.2, Math.abs(x)); h = Math.max(h, mix(h, sill, k)); }
  return h;
}
function terrain(q) {
  const x0 = -38, x1 = 38, z0 = -17, z1 = 40, nx = Math.round(300 * q), nz = Math.round(220 * q), p = [], ix = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = mix(x0, x1, i / nx), z = mix(z0, z1, j / nz); p.push(x, ground(x, z), z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (Math.max(p[a * 3 + 1], p[b * 3 + 1], p[c * 3 + 1], p[d * 3 + 1]) < -.4) continue; Math.abs(p[a * 3 + 1] - p[d * 3 + 1]) < Math.abs(p[b * 3 + 1] - p[c * 3 + 1]) ? ix.push(a, c, d, a, d, b) : ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// the falling sheet: profile from the lip over the sill into the pool; uv = metres across and down
function sheet() {
  const P = [[-11, 12.75, 1.5], [-8, 12.65, 1.5], [-6.6, 12.4, 1.45], [-5.75, 11.6, 1.45], [-5.35, 9.6, 1.55], [-5.15, 7.2, 1.7], [-5.05, 5.4, 1.9], [-4.6, 5.0, 2.3], [-3.4, 4.95, 2.8], [-2.4, 4.75, 3.0], [-1.85, 3.9, 3.05], [-1.6, 2, 3.15], [-1.5, -.15, 3.3]];
  const c = new THREE.CatmullRomCurve3(P.map(p => V(0, p[1], p[0]))), n = 90, m = 14, pos = [], uv = [], ix = []; let run = 0, was = null;
  for (let i = 0; i <= n; i++) { const k = i / n, q = c.getPoint(k); if (was) run += q.distanceTo(was); was = q; const s = k * (P.length - 1), a = Math.min(P.length - 2, Math.floor(s)), w = mix(P[a][2], P[a + 1][2], s - a);
    for (let j = 0; j <= m; j++) { const u = j / m * 2 - 1; pos.push(u * w, q.y + .10 * Math.sin(u * 7) * ss(-7, -5, q.z), q.z - .5 * u * u + .12 * Math.sin(u * 11 + 1)); uv.push(u, run); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

// where the cliff stands at this height, coming from the pool
const wall = (x, y) => { for (let z = 3; z > -15; z -= .12) if (ground(x, z) >= y) return z; return null; };
// thin side streams that feel their way down the rock
function trickle(x0, width, seed) {
  const pts = [], pos = [], uv = [], ix = []; let run = 0; const top = table(TOP, x0) - .5; for (let y = top; y > -.2; y -= .28) { const x = x0 + (vn(y * .45, seed) - .5) * 1.3, z = wall(x, Math.max(y, .1)); if (z !== null) pts.push(V(x, y, z + .20)); }
  for (let i = 2; i < pts.length; i++) pts[i].z = Math.max(pts[i].z, pts[i - 1].z);
  pts.forEach((p, i) => { if (i) run += p.distanceTo(pts[i - 1]); const w = width * mix(.75, 1.5, i / pts.length); for (let j = 0; j <= 4; j++) { const u = j / 2 - 1; pos.push(p.x + u * w, p.y, p.z + .10 * (1 - u * u)); uv.push(u, run); } });
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; ix.push(a, b, a + 1, a + 1, b, b + 1); } return { pos, uv, ix };
}
function streams() { const pos = [], uv = [], ix = []; for (const t of [trickle(-8.6, .34, 3), trickle(7.4, .42, 8), trickle(9.0, .20, 15)]) { const n = pos.length / 3; pos.push(...t.pos); uv.push(...t.uv); ix.push(...t.ix.map(i => i + n)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
// the carp that would be a dragon: head toward +x, moved by the matrix koi
function carp(S) {
  const W = '#f6efe2', O = '#e8562a', o = { id: 18, part: 6 }, egg = (a, b, c, x, y, z) => new THREE.SphereGeometry(1, 16, 12).applyMatrix4(new THREE.Matrix4().makeScale(a, b, c)).applyMatrix4(M(x, y, z));
  S.add(egg(.98, .28, .235, 0, 0, 0), W, 3, o); S.add(egg(.46, .115, .085, -.74, 0, 0), W, 3, o);
  S.add(egg(.27, .19, .19, .60, .06, 0), O, 3, o); S.add(egg(.33, .16, .242, -.05, .14, 0), O, 3, o); S.add(egg(.20, .12, .16, -.62, .06, 0), O, 3, o); for (const s of [-1, 1]) { S.add(new THREE.SphereGeometry(.036, 8, 6), CAP, 3, { ...o, at: M(.80, .07, s * .175) }); S.add(tube([V(.97, -.05, s * .05), V(1.04, -.13, s * .12), V(1.0, -.22, s * .15)], () => .012, 5), O, 3, o); }
  const fin = (c, ...p) => { const v = []; for (let i = 1; i < p.length - 1; i++) v.push(...p[0], ...p[i], ...p[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); S.add(g, c, 3, o); };
  fin(O, [-.86, 0, 0], [-1.22, .34, .03], [-1.52, .42, .05], [-1.34, .10, .02], [-1.26, 0, 0]); fin(O, [-.86, 0, 0], [-1.26, 0, 0], [-1.34, -.10, .02], [-1.50, -.38, .05], [-1.20, -.32, .03]); fin(O, [.36, .24, 0], [.16, .50, 0], [-.16, .44, 0], [-.46, .22, 0]); for (const s of [-1, 1]) { fin(W, [.52, -.12, s * .18], [.38, -.28, s * .56], [.14, -.26, s * .58], [.26, -.16, s * .22]); fin(W, [-.20, -.20, s * .12], [-.36, -.36, s * .32], [-.52, -.30, s * .26]); }
}
const RED = '#d9452c', CAP = '#2a2530', GOLD = '#e2b04a', STONE = '#b9b2a8';
function boulder(S, x, z, r, seed, squash = .7) {
  const g = new THREE.IcosahedronGeometry(r, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = V(P.getX(i), P.getY(i), P.getZ(i)).normalize(), k = .72 + .55 * vn(v.x * 1.7 + seed, v.y * 1.7 + v.z * 1.3 + seed); P.setXYZ(i, v.x * r * k * 1.15, v.y * r * k * squash, v.z * r * k); }
  g.computeVertexNormals(); S.add(g, STONE, 3, { at: M(x, Math.max(ground(x, z), -.25) + r * .12, z, 0, seed, 0), id: 7 });
}
function bridge(S, z) {
  const L = 4.7, arc = x => .95 + 1.45 * (1 - (x / L) ** 2), N = 25;
  for (let i = 0; i < N; i++) { const x = mix(-L, L, (i + .5) / N), t = Math.atan(-2 * 1.45 * x / L / L); S.add(new THREE.BoxGeometry(2 * L / N * .93 / Math.cos(t), .12, 2.3), i % 2 ? '#a98360' : '#9b7755', 3, { at: M(x, arc(x), z, 0, 0, t), id: 14 + i % 2 }); }
  for (const s of [-1, 1]) {
    const zz = z + s * 1.12, line = (dy, r, c, k) => { const pts = Array.from({ length: 25 }, (_, i) => { const x = mix(-L, L, i / 24); return V(x, arc(x) + dy, zz); }); S.add(tube(pts, () => r, 8), c, k, { id: 13 }); };
    line(-.22, .17, RED, 0); line(.86, .085, RED, 0); line(.48, .055, RED, 0);
    for (let i = 0; i <= 6; i++) { const x = mix(-L * .97, L * .97, i / 6), big = i % 6 === 0 || i === 3, h = big ? 1.28 : .92; S.add(new THREE.CylinderGeometry(big ? .13 : .075, big ? .13 : .075, h + .2, 10), RED, 0, { at: M(x, arc(x) + h / 2 - .1, zz) });
      if (big) { S.add(new THREE.CylinderGeometry(.15, .15, .10, 10), CAP, 3, { at: M(x, arc(x) + h + .02, zz), id: 3 }); S.add(new THREE.SphereGeometry(.15, 10, 8), GOLD, 3, { at: M(x, arc(x) + h + .18, zz), id: 5 + 11 }); S.add(new THREE.ConeGeometry(.07, .16, 8), GOLD, 3, { at: M(x, arc(x) + h + .36, zz), id: 16 }); } }
  }
}
function growth(C, r) {
  // ferns and little bushes that hold on to the ledges
  for (let i = 0; i < 330; i++) { const x = mix(-20, 20, r()), y = mix(1.2, table(TOP, x) - 1, r()); if (Math.abs(x) < 3.9 || vn(x * .5 + 7, y * .7) < .50) continue; const z = wall(x, y); if (z === null) continue; const s = mix(.24, .62, r()); if (r() < .6) for (let k = 0; k < 2; k++) C.add(V(x + (r() - .5) * .7, y + (r() - .5) * .3, z + .22), V((r() - .5) * .6, .55, .8).normalize(), s, 3, 0, r()); else C.add(V(x, y + .1, z + .18), V(0, .7, .7), s * .9, 2, 0, r()); }
  for (let i = 0; i < 2600; i++) {
    const x = mix(-19, 19, r()), z = mix(-14, 27, r()), y = ground(x, z); if (y < .15) continue; const e = .3, sl = Math.hypot(ground(x + e, z) - ground(x - e, z), ground(x, z + e) - ground(x, z - e)) / (2 * e); if (sl > 1.3) continue;
    if (Math.abs(z - 9) < 1.5 && Math.abs(x) < 5.2 || (Math.abs(x) < 3.6 && z < 0)) continue; const p = vn(x * .35 + 50, z * .35);
    if (p > .52 && !(z > 13 && Math.abs(x) < 7)) { const s = mix(.5, 1.0, r()) * (y > 5 ? 1.3 : 1); for (let k = 0; k < 2; k++) C.add(V(x + (r() - .5) * .8, y + s * .4, z + (r() - .5) * .5), V(r() - .5, .8, .5 + r() * .3).normalize(), s, 3, 0, r()); }
    else if (r() < .55) C.add(V(x, y + .2, z), V(0, .8, .6), mix(.24, .46, r()), 2, 0, r());
  }
}

// ---- water that falls, and water that lies
const sheetVert = `${kit} out vec3 vW,vN; out float vD; out vec2 vS; void main(){ vW=position; vN=normal; vS=uv; vW.z+=.05*sin(uv.y*2.-wt*6.+uv.x*4.); ${vertTail} }`;
const sheetFrag = /* glsl */ `${surface} in vec2 vS;
void main(){
  float drop=wt*5.2+rush.y, e=abs(vS.x), rag=.80+.20*vn(vec2(vS.y*.8-drop*.6,sign(vS.x)*4.))+.10*vn(vec2(vS.y*3.-drop*1.7,2.)); if(e>rag) discard; float lip=0.; if(cut.z>.02&&abs(vW.x)<4.5){ vec2 q=vW.xy-cut.xy; float fall_=max(-q.y,0.), w=cut.z*(.42*smoothstep(.22,-.25,q.y)*smoothstep(5.5,.6,fall_)+.0*fall_), a=abs(q.x+.16*(vn(vec2(vW.y*2.2+drop*1.4,3.))-.5)*smoothstep(0.,1.5,fall_)); if(a<w-.05) discard; lip=smoothstep(w+.26,w,a)*smoothstep(.30,.05,q.y)*step(.02,w)*smoothstep(5.5,1.,fall_); }
  if(pass>.5){ outC=vec4(gl_FragCoord.z); return; }
  float u=vW.x*2.6, sway=.8*vn(vec2(vW.x*1.1,vS.y*.22-drop*.10)), fast=vn(vec2(floor((u+sway)*2.)*3.1,vS.y*.42-drop*.9)), thin=vn(vec2((u+sway)*6.,vS.y*.30-drop*1.1));
  float ink=strokes((u+sway)*1.6,vS.y*.5-drop,clamp(.20+.42*(1.-fast)+.4*smoothstep(.75,1.,e),0.,.72));
  float m=soak(ink4.y,clamp(length(vW-vec3(0,4,0))/34.,0.,1.),vW.xy*.16);
  vec3 c=mix(vec3(.80,.90,.96),vec3(.45,.64,.80),smoothstep(.56,.62,thin)); c=mix(c,vec3(.27,.45,.64),smoothstep(.66,.74,1.-fast)*.8); c=mix(c,vec3(.97,.985,.98),smoothstep(.60,.66,fast));
  float foam=smoothstep(.55,.0,abs(vW.y-5.05))+smoothstep(.9,.0,vW.y); c=mix(c,vec3(.95,.98,1.),clamp(foam,0.,1.)*smoothstep(.35,.5,vn(vW.xy*3.-vec2(0.,wt*2.)))); c=mix(c,vec3(.38,.56,.74),smoothstep(.70,1.,e/rag)*.55); c=mix(c,vec3(.98,1.,1.),max(lip,rush.x*.45*smoothstep(.45,.6,fast))); c*=mix(1.,.84,stage.w*.5);
  done(mix(mix(PAPER,INK,ink*.95),mix(c,vec3(.12,.22,.38),ink*.35),m),normalize(vN),60.,.75);
}`;
const poolVert = `${kit} out vec3 vW,vN; out float vD; void main(){ vW=position; vN=vec3(0,1,0); ${vertTail} }`;
const poolFrag = /* glsl */ `${surface}
void main(){
  if(pass>.5) discard; vec2 p=vW.xz; vec2 f=p-vec2(clamp(p.x,-2.8,2.8),-1.5); float r=length(f), n=vn(p*.8+wt*.12), px=fwidth(p.y);
  float m=soak(ink4.y,clamp(length(vW-vec3(0,4,0))/34.,0.,1.),p*.16), g=soak(ink4.w,clamp(length(p)/30.,0.,1.),p*.16);
  // rings from the foot of the fall, long strokes further out
  float rg=r*1.25-wt*.55+.7*n, ring=abs(fract(rg)-.5)*2., rb=vn(vec2(floor(rg)*2.3,atan(f.x,f.y+.01)*5.)), a1=fwidth(r)*2.5+.05, ink=smoothstep(.70+a1,.70-a1*0.,1.-ring+.55*rb-.25)*0.;
  ink=smoothstep(.80-a1,.80+a1*.5,ring)*smoothstep(.40,.52,rb)*smoothstep(11.,4.,r);
  float u=p.y*1.5+.9*vn(vec2(p.x*.45+wt*.10,p.y*.7))+.2*sin(p.x*1.2+wt)-wt*.22, br=vn(vec2(p.x*.5+floor(u)*7.3,floor(u)*3.1)), aa=fwidth(u)+.02, wd=smoothstep(.42,.75,br)*.40; ink=max(ink,smoothstep(wd+aa,wd-aa,abs(fract(u)-.5)*1.9)*step(.02,wd)*smoothstep(3.,8.,r)*smoothstep(1.4,.5,aa));
  vec3 d=normalize(vW-eye); d.y=-d.y; d.x+=.05*sin(p.y*3.1+wt*1.6+3.*n)+.03*sin(p.y*7.-wt*2.3); float az=atan(d.x,-d.z), el=d.y/length(d.xz);
  vec3 c=mix(vec3(.045,.13,.25),vec3(.12,.33,.45),smoothstep(.60,.05,el)); c=mix(c,vec3(.20,.42,.52),smoothstep(6.,1.,r)*.7);
  float br2=vn(vec2(p.x*1.1,p.y*2.6+wt*.7)), pale=smoothstep(.50,.58,br2)*exp(-pow(abs(p.x+.4*sin(p.y*2.+wt))/2.6,3.))*smoothstep(12.,0.,r); c=mix(c,vec3(.62,.78,.88),pale*.75);
  float mx=(az-MOONAZ)/.10, moon=exp(-mx*mx)*smoothstep(.02,.16,el)*smoothstep(.85,.45,el); c=mix(c,vec3(.98,.93,.74),moon*smoothstep(.50,.55,vn(vec2(p.x*.9,p.y*4.+wt*.9)))*g);
  float fo=smoothstep(2.4,.2,r+1.6*(vn(p*1.6+vec2(0.,-wt*.9))-.5)); c=mix(c,vec3(.93,.97,1.),smoothstep(.42,.55,fo)); for(int i=0;i<FALLS;i++){ float a=rip[i].z; if(a>4.) continue; float q=length(p-rip[i].xy), w=.05+.06*a, on=0.; for(int k=0;k<3;k++) on+=smoothstep(w,0.,abs(q-(a-float(k)*.24)*1.5))*step(float(k)*.24,a); c=mix(c,vec3(.80,.92,1.),min(on,1.)*rip[i].w*exp(-a*.9)*.8*g); } ink*=1.-smoothstep(.3,.5,fo);
  done(mix(mix(PAPER,INK,ink*stage.y),mix(c,mix(c*.35,vec3(.55,.75,.85),.35),ink*.7),m),vec3(0,1,0),61.,.55);
}`;

// ---- the night sky: a big pale moon with engraved rings, stars, thin bars of mist
const nightFrag = /* glsl */ `${kit} ${bars}
layout(location=0) out vec4 outC; layout(location=1) out vec4 outG; in vec3 vR;
void main(){
  vec3 r=normalize(vR); float el=r.y/length(r.xz), az=atan(r.x,-r.z), px=fwidth(el)+1e-5; vec2 p=vec2(az,el), mo=vec2(MOONAZ,MOONEL); float R=.082, d=length(p-mo);
  float m=soak(ink4.y,clamp(d*.55,0.,1.),p*3.), g=soak(ink4.w,clamp(d*.6,0.,1.),p*3.), gn=(vn(vec2(az*7.,el*150.+2.*vn(vec2(az*5.,el*9.))))-.5)*.08, ink=0.;
  vec3 c=mix(PAPER,mix(vec3(.20,.42,.52),mix(vec3(.10,.24,.42),vec3(.045,.10,.23),smoothstep(.45,1.0,el+gn)),smoothstep(.0,.45,el+gn)),m);
  c=mix(c,vec3(.52,.68,.70),g*exp(-d*d*16.)*.62);
  vec2 sg=floor(p*24.), sf=fract(p*24.)-.5, so=vec2(hash(sg),hash(sg+9.))-.5; float st=step(.80,hash(sg+31.)), tw=.65+.35*sin(wt*(1.+2.*hash(sg+5.))+hash(sg)*40.); c=mix(c,vec3(.96,.95,.84),st*tw*smoothstep(.10,.03,length(sf-so*.7))*g*smoothstep(R*1.4,R*2.2,d));
  float ring=abs(fract(d*34.-wt*.03)-.5)*2., th=atan(p.x-mo.x,p.y-mo.y), brk=vn(vec2(th*4.+floor(d*34.)*3.,floor(d*34.))); ink=smoothstep(.80,.94,ring)*smoothstep(.42,.55,brk)*smoothstep(R*1.15,R*1.5,d)*smoothstep(.62,.16,d)*.75;
  if(moonAge<6.){ float fade=smoothstep(6.,2.5,moonAge); for(int i=0;i<3;i++){ float t=moonAge-float(i)*.5; if(t<0.) continue; c=mix(c,vec3(.93,.95,.84),smoothstep(.022+.018*t,0.,abs(d-R-t*.26+.010*(vn(vec2(th*4.,float(i)*3.+t))-.5)))*fade*.60*smoothstep(3.2,.4,t)); } c+=vec3(.95,.95,.80)*st*smoothstep(.17,.03,length(sf-so*.7))*fade*smoothstep(0.,.6,moonAge-d*2.)*.8*smoothstep(R*1.4,R*2.2,d); c=mix(c,vec3(.75,.84,.80),exp(-d*d*20.)*.40*smoothstep(0.,.3,moonAge)*smoothstep(4.,.6,moonAge)); }
  float disc=smoothstep(px,-px,d-R); vec3 mc=mix(vec3(1.,.95,.78),vec3(.90,.84,.68),smoothstep(.55,.62,vn((p-mo)*32.+4.))*.55); c=mix(c,mix(PAPER,mc,g),disc); ink=mix(ink,(1.-m)*smoothstep(px*2.2,px*.8,abs(d-R)),disc);
  for(int i=0;i<5;i++){ float f=float(i); vec2 at=i==0?vec2(MOONAZ-.27,MOONEL-.035):i==1?vec2(MOONAZ+.30,MOONEL+.10):i==2?vec2(-.62,.60):i==3?vec2(.70,.34):vec2(-.10,.86); float b=bank(p,at,i==0?.75:1.1,f*2.7+1.), in_=smoothstep(px,-px,b);
    c=mix(c,mix(PAPER,mix(vec3(.30,.47,.58),vec3(.50,.64,.70),smoothstep(at.y-.03,at.y+.05,el)),m),in_*.92); ink*=1.-in_; ink=max(ink,smoothstep(px*1.7,px*.5,abs(b))*.85); }
  c=mix(c,mix(INK,vec3(.035,.07,.16),m),clamp(ink,0.,1.)*stage.y*mix(1.,.75,m)); outC=vec4(c,1.); outG=vec4(.5,.5,0.,4000.);
}`;

// ---- lights and spray, laid over the finished print. kind 0 firefly, 1 mist, 2 lamplight, 3 droplet
export const glowVert = /* glsl */ `${kit} in vec4 inst, inst2; out vec2 vL; out vec4 vK; out float vD;
void main(){
  float k=inst2.x, h=inst2.y, f=1.; vec3 c=inst.xyz; float s=inst.w;
  if(k<.5){ c+=vec3(1.3*sin(wt*.31+h*40.)+.5*sin(wt*.83+h*90.),.55*sin(wt*.47+h*70.)+.2*sin(wt*1.3+h*20.),1.1*cos(wt*.27+h*55.)); f=pow(.5+.5*sin(wt*(.9+.7*h)+h*60.),2.)*smoothstep(h*.6,h*.6+.4,ink4.w);
#ifdef FALLS
    float near=lure.w*smoothstep(.95,.45,h)*smoothstep(15.,5.,length(c.xy-lure.xy)); float a=wt*(.8+1.3*fract(h*13.))*(fract(h*29.)<.5?-1.:1.)+h*50., q=.35+1.5*fract(h*47.); c=mix(c,lure.xyz+vec3(cos(a)*q*1.25,sin(a*1.13+h*9.)*q*.85,1.6*sin(a*.7)),near*.93); f=mix(f,.55+.45*f,near);
#endif
  }
  else if(k<1.5){ float u=fract(wt*(.045+.03*h)+h*7.); c+=vec3(1.6*sin(h*50.+wt*.1),u*3.2,u*2.4); s*=.6+u; f=smoothstep(0.,.25,u)*smoothstep(1.,.5,u)*ink4.y; }
  else if(k<2.5){ f=stage.w*(.94+.06*sin(wt*7.+h*9.));
#ifdef FALLS
    f*=inst2.z>1.5?lampG.y:lampG.x;
#endif
#ifdef LEAVES
    f*=lights[int(inst2.z+.5)];
#endif
  }
#ifdef FALLS
  else if(k>3.5){ float a=splash.w; c=splash.xyz+vec3((inst2.z-.5)*4.2*a,(2.6+4.6*inst2.w)*a-4.9*a*a,(h-.5)*4.2*a); f=step(0.,c.y+.1)*smoothstep(1.7,.9,a)*ink4.y; }
#endif
  else { float u=fract(wt*(.55+.4*h)+h*13.); c+=vec3((fract(h*37.)-.5)*3.6*u,(2.2+2.6*fract(h*17.))*u-4.4*u*u,1.6*u*fract(h*91.));
#ifdef FALLS
    c+=rush.x*vec3((fract(h*37.)-.5)*3.*u,3.4*u*(1.-u),1.8*u);
#endif
    f=smoothstep(1.,.6,u)*ink4.y; }
  vec4 mv=viewMatrix*vec4(c,1.); mv.xy+=position.xy*2.*s; vL=position.xy*2.; vD=-mv.z; vK=vec4(k,h,f,0.); gl_Position=projectionMatrix*mv; if(f<.004) gl_Position=vec4(2.,2.,2.,1.);
}`;
export const glowFrag = /* glsl */ `precision highp float;
#ifdef NIGHT
#define MISTY .15
#define LAMPS .50
#else
#define MISTY .10
#define LAMPS .27
#endif
 uniform sampler2D g1; uniform vec3 fit; in vec2 vL; in vec4 vK; in float vD; layout(location=0) out vec4 o;
void main(){ float z=texture(g1,gl_FragCoord.xy*fit.xy*fit.z).w, r=length(vL); if(r>1.) discard; float vis=smoothstep(-.1,vK.x>.5&&vK.x<1.5?2.2:.1,z-vD+(vK.x>1.5&&vK.x<2.5?.6:0.)); vec3 c; float a;
  if(vK.x<.5){ a=smoothstep(.16,.09,r)+.42*pow(1.-r,2.6); c=mix(vec3(.72,.95,.28),vec3(1.,1.,.72),smoothstep(.2,.05,r)); }
  else if(vK.x<1.5){ a=MISTY*pow(1.-r*r,2.); c=vec3(.72,.86,.96); } else if(vK.x<2.5){ a=LAMPS*pow(1.-r,2.); c=vec3(1.,.66,.28); } else { a=.55*smoothstep(1.,.3,r); c=vec3(.85,.94,1.); }
  o=vec4(c*a*vK.z*vis,1.); }`;

export function fallPlace(q) {
  const S = new Solids(), C = new Cards(), r = seeded(707), glow = [], glow2 = []; bridge(S, 9);
  for (const [x, z, s] of [[-4.4, 1.2, 1.25], [-5.6, 3.2, 1.0], [4.9, 0, 1.5], [6.1, 2.6, 1.1], [3.4, 2.4, .55], [-2.9, 4.2, .6], [-3.9, -1.4, 1.1], [3.9, -1.7, 1.2], [2.9, 6.2, .7], [-3.5, 6.9, .8], [-2.4, 12.3, .75], [3.9, 12.6, 1.0], [4.6, 15.4, 1.3], [-3.7, 16, 1.1], [2.9, 18.2, .7], [-6.4, 14, 1.4], [6.9, 11.8, .9], [-2.2, -2.7, .7], [1.9, -2.3, .5], [-1.4, 19.5, .5], [-1.55, -2.95, .62], [1.25, -2.7, .52], [-4.7, -2.6, .9], [4.8, -2.9, 1.0]]) boulder(S, x, z, s, x * 3 + z);
  LAMPS.forEach(([x, z], i) => { lantern(S, x, z, i ? -.2 : .3, ground, 4 + i); glow.push(x, ground(x, z) + 1.6, z, 1.9); glow2.push(2, r(), i + 1, 0); }); carp(S);
  for (const [x, z, h, l] of [[-7.5, -9, 4.6, .3], [-13, -9, 5.2, .2], [-19, -8, 5, .1], [6.5, -10.5, 4.2, -.4], [11.5, -10, 4.6, -.2], [19, -9, 5.4, .1], [-9.4, 5.6, 4.4, .55], [10.5, 5, 5.0, -.5], [-11.5, 13, 5.2, .4], [12.3, 14.5, 4.6, -.3], [27, -6, 5, 0], [-26, -6, 5, 0]]) pine(S, C, x, z, h, l, r, ground);
  growth(C, r);
  const flies = q < 1 ? 60 : 110; for (let i = 0; i < flies; i++) { const x = mix(-9, 9, r()), z = mix(0, 19, r()); glow.push(x, Math.max(ground(x, z), 0) + .5 + 2.6 * r() * r(), z, mix(.26, .48, r())); glow2.push(0, r(), 0, 0); }
  for (let i = 0; i < 46; i++) { const low = i > 13; glow.push(mix(-3.2, 3.2, r()), low ? .2 : 5.0, low ? mix(-1.6, .8, r()) : -4.2, mix(1.5, 3.1, r()) * (low ? 1 : .7)); glow2.push(1, r(), 0, 0); }
  for (let i = 0; i < 190; i++) { const low = i > 50; glow.push(mix(-2.9, 2.9, r()), low ? 0 : 5.0, low ? -1.4 : -4.4, mix(.025, .085, r() * r())); glow2.push(3, r(), 0, 0); }
  for (let i = 0; i < 90; i++) { glow.push(0, 0, 0, mix(.04, .13, r() * r())); glow2.push(4, r(), r(), r()); }                         // thrown up where the carp leaves and enters the water
  const pool = new THREE.PlaneGeometry(26, 44, 1, 1); pool.rotateX(-Math.PI / 2); pool.translate(0, 0, 18);
  const k = (j, a, b) => ss(a, b, j), lin = (j, a, b) => clamp((j - a) / (b - a));
  return {
    land: { solids: S.build(), cards: C, terrain: terrain(q) }, far: nightFrag, extra: [[sheet(), sheetVert, sheetFrag, 3], [streams(), sheetVert, sheetFrag, 3], [pool, poolVert, poolFrag, 4]],
    glow: { a: glow, b: glow2, vert: glowVert, frag: glowFrag },
    play: makeFallPlay(ground), uniforms: fallUniforms, defines: { NIGHT: 1, FALLS: RIPS, SEA_: '(0.02)', RAY: 'vec3(.42,.72,.52)', KEY: 'vec3(-.50,.70,.50)', REDC: 'vec3(0.,1.5,9.)', REDR: '7.5', MOONAZ: '(.02)', MOONEL: '(.25)' },
    shadow: { dir: [.42, .72, .52], at: [0, 3, 4], ext: [30, 24] }, need: [5.4, 24.5], thru: 2.1,
    walk: [[1.10, [.2, 6.2, 33], [0, 6.4, -4]], [1.30, [.2, 5.4, 28.5], [0, 6.6, -4]], [1.44, [-4.6, 6.4, 23], [.4, 5.8, -3]], [1.58, [-4.8, 3.6, 16.5], [1.0, 5.8, -4]], [1.72, [-.6, 2.7, 18], [.7, 6.8, -4]], [1.87, [2.6, 5.2, 25.0], [.6, 7.0, -4]], [2.0, [1.2, 7.0, 27.0], [.35, 6.7, -4]], [2.06, [1.0, 6.9, 26.0], [.3, 6.7, -4]], [2.32, [0, 5.2, 5.5], [0, 6.2, -8]]],
    stages: j => ({ stage: [0, k(j, 1.08, 1.12), 1, k(j, 1.66, 1.84)], ink: [lin(j, 1.47, 1.60), lin(j, 1.32, 1.50), lin(j, 1.54, 1.70), lin(j, 1.62, 1.82)], line: 1, sub: j < 1.31 ? .66 : .66 + .34 * (k(j, 1.31, 1.37) - k(j, 2.08, 2.14)), alive: k(j, 1.6, 1.8) * (1 - k(j, 2.02, 2.12)) }),
  };
}
