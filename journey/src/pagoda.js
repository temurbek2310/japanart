// The third landmark: a five-storey pagoda on an autumn evening. It stands on a levelled hilltop at the origin; stone steps climb to it from our side.
import * as THREE from 'three';
import { Solids, Cards, M, V, tube, pine, cherry, lantern, seeded, vn, ss, mix, clamp } from './land.js';
import { makePagodaPlay, pagodaUniforms, PUFFS, LAMPS, DEER } from './pagodaplay.js';
import { kit, bars } from './world.js';
import { glowVert, glowFrag } from './fall.js';

const FLOOR = -13, pathX = z => 1.3 * Math.sin((z - 8) * .16) * ss(8, 13, z), pathY = z => -5.2 * ss(7, 31, z) * (.75 + .25 * ss(7, 31, z));
export function ground(x, z) {
  const r = Math.hypot(x / 1.35, (z - 6) / 1.55), wob = (vn(x * .16 + 3, z * .16) - .5) * 7;
  let h = -15.5 * ss(11.5, 25, r + wob * .8) - 1.2 * ss(6, 12, z) + 2.6 * (vn(x * .13 + 20, z * .13) - .5) * ss(7, 13, Math.hypot(x, z)) + 3.4 * ss(7, 14, Math.hypot(x + 2, z)) * ss(-1, -9, z);
  h += (vn(x * .6, z * .6) - .5) * .8; const st = 1.9, t = h / st, f = t - Math.floor(t); h = mix(h, (Math.floor(t) + ss(.15, .75, f)) * st, .5 * ss(-1.5, -4, h));
  h = mix(0, h, ss(6.2, 9.5, Math.hypot(x, z * .95)));
  if (z > 5) { const d = Math.abs(x - pathX(z)); h = mix(pathY(z) - .2, h, mix(1, ss(1.8, 4.4, d), ss(5, 7.5, z))); }
  return h;
}
function terrain(q) {
  const x0 = -36, x1 = 36, z0 = -24, z1 = 40, nx = Math.round(270 * q), nz = Math.round(230 * q), p = [], ix = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = mix(x0, x1, i / nx), z = mix(z0, z1, j / nz); p.push(x, ground(x, z), z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (Math.max(p[a * 3 + 1], p[b * 3 + 1], p[c * 3 + 1], p[d * 3 + 1]) < FLOOR) continue; ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

const RED = '#c9432c', WALL = '#f0e4cc', SLATE = '#46536a', DARK = '#2b2733', GOLD = '#e2b04a', STONE = '#cbbfae', LAMP = '#ffbe55', WOOD = '#8a5a43';
// one tiled roof: four curved slopes that sweep up at the corners
export function roof(S, y, eave, top, rise, lift, snowy) {
  const at = (s, u, v, dy = 0) => { const k = Math.pow(1 - v, 1.35), w = mix(top, eave, k), a = u * w, Y = y + rise * (1 - Math.pow(1 - v, .72)) + lift * Math.pow(Math.abs(u), 3.2) * (1 - v) * (1 - v) + dy; return s === 0 ? [a, Y, w] : s === 1 ? [w, Y, -a] : s === 2 ? [-a, Y, -w] : [-w, Y, a]; };
  const skin = (f, nu, nv) => { const p = []; for (let s = 0; s < 4; s++) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const A = f(s, i / nu, j / nv), B = f(s, (i + 1) / nu, j / nv), C = f(s, (i + 1) / nu, (j + 1) / nv), D = f(s, i / nu, (j + 1) / nv); p.push(...A, ...B, ...C, ...A, ...C, ...D); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
  S.add(skin((s, u, v) => at(s, u * 2 - 1, v), 16, 7), SLATE, 1, { id: 17 });
  if (snowy) S.add(skin((s, u, v) => { const e = mix(.035, 1, v), a = at(s, (u * 2 - 1) * (v < .08 ? .97 : 1), e, .20 * Math.min(1, v * 9)); return a; }, 18, 12), '#f3f4f8', 1, { id: 22 });
  S.add(skin((s, u, v) => at(s, u * 2 - 1, 0, -.20 * (1 - v)), 16, 1), DARK, 1, { id: 18 });                 // the tiled lip
  S.add(skin((s, u, v) => { const a = at(s, 1 - u * 2, 0, -.20), k = mix(1, top * .92 / eave, v); return [a[0] * k, mix(a[1], y - .34, v), a[2] * k]; }, 16, 2), WOOD, 0, { id: 19 });
  for (let s = 0; s < 4; s++) S.add(tube(Array.from({ length: 9 }, (_, i) => { const a = at(s, 1, i / 8, .06); return V(...a); }), k => mix(.13, .09, k), 6), DARK, 1, { id: 18 });
}
// round tile ends along the lip, a gilded cap and a wind bell at each corner
function trim(S, y, eave, lift) {
  for (let s = 0; s < 4; s++) {
    const R = new THREE.Matrix4().makeRotationY(s * Math.PI / 2), n = Math.round(eave * 4.4), edge = u => y + lift * Math.pow(Math.abs(u), 3.2);
    for (let i = 0; i < n; i++) { const u = ((i + .5) / n * 2 - 1) * .97; S.add(new THREE.CylinderGeometry(.088, .088, .09, 8), '#7486a3', 1, { at: R.clone().multiply(M(u * eave, edge(u) - .08, eave + .02, Math.PI / 2)), id: 18 }); }
    const c = V(eave, edge(1), eave).applyMatrix4(R), top = c.y - .20, sway = (a, b) => Math.max(0, top - b) * 1.0, o = { id: 16, part: 15, sway };
    S.add(new THREE.ConeGeometry(.12, .34, 8), GOLD, 3, { at: M(c.x, c.y + .16, c.z), id: 16 });
    S.add(new THREE.CylinderGeometry(.014, .014, .16, 5), DARK, 3, { ...o, at: M(c.x, top - .08, c.z) }); S.add(new THREE.CylinderGeometry(.085, .17, .30, 12), GOLD, 3, { ...o, at: M(c.x, top - .30, c.z) }); S.add(new THREE.SphereGeometry(.085, 10, 6), GOLD, 3, { ...o, at: M(c.x, top - .15, c.z) });
    S.add(new THREE.CylinderGeometry(.012, .012, .26, 5), DARK, 3, { ...o, at: M(c.x, top - .55, c.z) }); S.add(new THREE.BoxGeometry(.13, .24, .025), '#d9452c', 3, { ...o, at: M(c.x, top - .76, c.z, 0, .4) });
  }
}
// a stag at the edge of the path; its neck and head are part 16 and turn about the shoulder
function deer(S) {
  const [x, z, k] = DEER, at = new THREE.Matrix4().makeTranslation(x, ground(x, z) - .04, z).multiply(new THREE.Matrix4().makeScale(k, k, k)), B = '#b5703c', L = '#ecd6b0', put = (g, c, id = 21, part = 0, m) => { if (m) g.applyMatrix4(m); if (g.type === 'BufferGeometry') g.index.array.reverse(); S.add(g, c, 3, { at, id, part }); }, egg = (a, b, c, X, Y, Z, rz = 0) => new THREE.SphereGeometry(1, 16, 12).applyMatrix4(new THREE.Matrix4().makeScale(a, b, c)).applyMatrix4(M(X, Y, Z, 0, 0, rz));
  put(egg(.50, .235, .20, 0, .92, 0, .05), B); put(egg(.25, .27, .205, -.36, .92, 0), B); put(egg(.22, .255, .175, .36, .93, 0, .3), B); put(egg(.40, .13, .15, .02, .79, 0), L);
  const leg = (X, Z, back) => { const p = back ? [[X, .92], [X + .07, .66], [X - .07, .42], [X - .02, .20], [X, .03]] : [[X, .88], [X + .01, .62], [X + .02, .42], [X, .22], [X + .01, .03]]; const P = p.map(([a, b]) => V(a, b, Z)); P.reverse(); put(tube(P, q => mix(.030, back ? .10 : .078, Math.pow(q, 2.2)), 8), B); put(new THREE.CylinderGeometry(.030, .042, .07, 8), DARK, 22, 0, M(P[0].x + .01, .035, Z)); };
  leg(-.42, .11, 1); leg(-.36, -.11, 1); leg(.36, .10, 0); leg(.44, -.10, 0); put(egg(.055, .11, .06, -.60, .95, 0, -.4), L, 22); const r = seeded(6);
  for (let i = 0; i < 26; i++) { const a = mix(-.48, .38, r()), b = mix(.93, 1.10, r()); for (const s of [-1, 1]) { const e = 1 - (a / .56) ** 2 - ((b - .92) / .25) ** 2; if (e > .08) put(egg(.026, .020, .012, a, b, s * (.205 * Math.sqrt(e) + .002)), L); } }
  const h = 16; put(tube([V(.86, 1.62, 0), V(.78, 1.44, 0), V(.66, 1.24, 0), V(.50, 1.04, 0), V(.36, .90, 0)], q => mix(.075, .165, q * q), 12), B, 21, h); put(egg(.145, .098, .088, .90, 1.63, 0, -.18), B, 21, h); put(egg(.125, .055, .055, 1.05, 1.585, 0, -.25), B, 21, h); put(egg(.10, .032, .045, 1.03, 1.545, 0, -.25), L, 21, h); put(egg(.026, .024, .030, 1.165, 1.56, 0), CAPN, 23, h);
  for (const s of [-1, 1]) { put(egg(.020, .020, .012, .945, 1.655, s * .080), CAPN, 23, h); put(egg(.105, .045, .022, .765, 1.725, s * .125, -.55).applyMatrix4(M(0, 0, 0)), B, 22, h);
    const a = (...p) => put(tube(p.map(q => V(q[0], q[1], s * q[2])), q => mix(.024, .009, q), 6), '#e8dcc2', 23, h); a([.84, 1.70, .045], [.76, 1.90, .13], [.72, 2.10, .22], [.78, 2.30, .25]); a([.78, 1.86, .115], [.89, 1.96, .16], [.97, 2.08, .17]); a([.725, 2.08, .21], [.63, 2.20, .27], [.62, 2.30, .29]); }
}
const CAPN = '#2b2733';
function pagoda(S, glow, glow2) {
  const box = (w, h, d, x, y, z, c, k, id = 1, sway = 0) => S.add(new THREE.BoxGeometry(w, h, d), c, k, { at: M(x, y, z), id, sway });
  box(8.4, .55, 8.4, 0, .20, 0, STONE, 3, 9); box(7.4, .55, 7.4, 0, .70, 0, '#d8ccb8', 3, 10); for (let i = 0; i < 4; i++) box(2.4, .26, .5, 0, .84 - i * .25, 3.9 + i * .42, STONE, 3, 9 + i % 2);
  const B = [2.55, 2.22, 1.94, 1.68, 1.44], H = [2.7, 1.75, 1.62, 1.5, 1.4]; let y = .97;
  for (let i = 0; i < 5; i++) {
    const b = B[i], h = H[i], floor = y; box(b * 2 - .16, h, b * 2 - .16, 0, y + h / 2, 0, WALL, 3, 20.5 | 0);
    for (let s = 0; s < 4; s++) {
      const R = new THREE.Matrix4().makeRotationY(s * Math.PI / 2), put = (g, x, yy, z, c, k, id = 1, sway = 0) => S.add(g, c, k, { at: R.clone().multiply(M(x, yy, z)), id, sway, part: sway < 0 ? 10 + i : 0 });
      for (const u of [-1, -.36, .36, 1]) put(new THREE.CylinderGeometry(.115, .125, h, 9), u * b, y + h / 2, b, RED, 0);
      put(new THREE.BoxGeometry(b * 2, .17, .16), 0, y + h * .84, b, RED, 0); put(new THREE.BoxGeometry(b * 2, .14, .16), 0, y + .10, b, RED, 0);
      const win = (x, w, hh, yy) => { put(new THREE.BoxGeometry(w, hh, .05), x, yy, b - .02, LAMP, 3, 8, -1); for (let q = 1; q < 4; q++) put(new THREE.BoxGeometry(.035, hh, .05), x - w / 2 + w * q / 4, yy, b + .02, DARK, 3, 14); put(new THREE.BoxGeometry(w, .035, .05), x, yy, b + .02, DARK, 3, 14); put(new THREE.BoxGeometry(w + .12, .07, .08), x, yy - hh / 2, b, RED, 0); };
      win(0, b * .60, h * (i ? .56 : .66), y + h * (i ? .46 : .44)); for (const u of [-.68, .68]) win(u * b, b * .40, h * .36, y + h * .54);
      // brackets that step out to carry the eaves
      for (const u of [-1, -.36, .36, 1]) { put(new THREE.BoxGeometry(.30, .15, .62), u * b, y + h - .02, b + .20, RED, 0); put(new THREE.BoxGeometry(.24, .14, 1.05), u * b, y + h + .13, b + .42, RED, 0, 2); }
      if (i) { const w = b + .46; put(new THREE.BoxGeometry(w * 2, .09, .62), 0, y - .02, b + .22, WOOD, 0, 2); put(new THREE.BoxGeometry(w * 2 + .1, .06, .06), 0, y + .46, w, RED, 0, 13); put(new THREE.BoxGeometry(w * 2, .045, .05), 0, y + .25, w, RED, 0, 13); for (let q = 0; q <= 6; q++) put(new THREE.BoxGeometry(.05, .48, .05), mix(-w, w, q / 6), y + .22, w, RED, 0, 13); }
    }
    glow.push(0, floor + h * .5, b + .5, i ? 1.7 : 2.5); glow2.push(2, i * .19, 6 + i, 0);
    const last = i === 4; y += h + .42; trim(S, y - .10, b + (i ? 1.62 : 1.85), .52); roof(S, y - .10, b + (i ? 1.62 : 1.85), last ? .22 : B[i + 1] + .12, last ? 1.55 : .80, .52); y += last ? 1.40 : .66;
  }
  // the bronze spire with its nine rings
  box(.62, .34, .62, 0, y + .14, 0, GOLD, 3, 16); S.add(new THREE.CylinderGeometry(.05, .08, 4.2, 8), GOLD, 3, { at: M(0, y + 2.2, 0), id: 16 });
  for (let i = 0; i < 9; i++) S.add(new THREE.TorusGeometry(mix(.38, .22, i / 8), .045, 6, 16), GOLD, 3, { at: M(0, y + .75 + i * .27, 0, Math.PI / 2), id: 16 + i % 2 * 2 });
  S.add(new THREE.SphereGeometry(.14, 10, 8), GOLD, 3, { at: M(0, y + 3.75, 0), id: 16 }); S.add(new THREE.ConeGeometry(.10, .45, 8), GOLD, 3, { at: M(0, y + 4.3, 0), id: 16 });
}
function steps(S) {
  const r = seeded(91); for (let z = 7.2, i = 0; z < 32; z += .86, i++) { const g = new THREE.BoxGeometry(3.1 + r() * .4, .46, .95, 4, 1, 1); S.add(g, i % 3 ? '#d3c5ae' : '#c0b19c', 3, { at: M(pathX(z) + (r() - .5) * .12, pathY(z) - .13, z, 0, (r() - .5) * .06, (r() - .5) * .02), id: 9 + i % 2 }); }
}
function growth(C, r) {
  for (let i = 0; i < 2300; i++) {
    const x = mix(-21, 21, r()), z = mix(-15, 31, r()), y = ground(x, z); if (y < -9 || Math.max(Math.abs(x), Math.abs(z)) < 5) continue; const e = .3, sl = Math.hypot(ground(x + e, z) - ground(x - e, z), ground(x, z + e) - ground(x, z - e)) / (2 * e); if (sl > 1.2) continue;
    const d = z > 5 ? Math.abs(x - pathX(z)) : 9; if (d < 2.0) continue; const p = vn(x * .3 + 50, z * .3);
    if (Math.hypot(x - DEER[0], z - DEER[1]) < 1.7 || (z > DEER[1] && z < 25 && x < -1.6 && x > -6.6 + (z - DEER[1]) * .2)) { if (r() < .5) C.add(V(x, y + .08, z), V(0, .8, .6), mix(.10, .20, r()), 2, 0, r()); continue; }
    if (vn(x * .22 + 9, z * .22) > .42 && r() < .55) C.add(V(x + r(), y + .07, z + r() * .5), V(0, .9, .4), mix(.10, .22, r()), 1, 1, r());          // leaves that have already come down
    if (p > .60 && d > 2.8 && z < 22) { const s = mix(.5, .95, r()); for (let k = 0; k < 2; k++) C.add(V(x + (r() - .5) * .8, y + s * .4, z + (r() - .5) * .5), V(r() - .5, .8, .5 + r() * .3).normalize(), s, 3, 0, r()); }
    else if (r() < .55) C.add(V(x, y + .18, z), V(0, .8, .6), mix(.20, .40, r()), 2, 0, r());
  }
}

// ---- dusk: orange low down, violet above; ridge behind ridge standing in valley mist, a thin moon, geese going home
const duskFrag = /* glsl */ `${kit} ${bars}
layout(location=0) out vec4 outC; layout(location=1) out vec4 outG; in vec3 vR;
float seg(vec2 p,vec2 a,vec2 b){ p-=a; b-=a; return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.)); }
void main(){
  vec3 r=normalize(vR); float el=r.y/length(r.xz), az=atan(r.x,-r.z), px=fwidth(el)+1e-5, ink=0.; vec2 p=vec2(az,el), sun=vec2(-.55,.02), q=vec2(az*3.,el*5.); float d=length((p-sun)*vec2(.7,1.));
  float mB=soak(ink4.y,clamp((1.1-el)*.7,0.,1.),q), mR=soak(ink4.x,clamp(d*.6,0.,1.),q), mG=soak(ink4.w,clamp(d*.5,0.,1.),q), gn=(vn(vec2(az*7.,el*150.+2.*vn(vec2(az*5.,el*9.))))-.5)*.08, e=el+gn*.6;
  vec3 c=PAPER; c=mix(c,mix(vec3(.93,.73,.62),mix(vec3(.62,.47,.62),vec3(.20,.22,.42),smoothstep(.50,1.05,e)),smoothstep(.10,.55,e)),mB*smoothstep(-.02,.16,e));
  c=mix(c,mix(vec3(.93,.45,.24),vec3(.97,.70,.42),smoothstep(0.,.20,e)),mR*smoothstep(.42,.02,e)*(.55+.45*exp(-d*d*2.2))); c=mix(c,vec3(1.,.82,.50),mG*exp(-d*d*5.)*.6);
  // long engraved strokes in the upper air
  float row=floor(el*70.), jt=hash(vec2(row,3.)), dash=vn(vec2(az*5.+jt*91.+wt*.01,row*5.)); ink=smoothstep(.30,.12,abs(fract(el*70.)-.5))*smoothstep(.60,.72,dash)*smoothstep(.12,.30,el)*.6;
  float md=length(p-vec2(.40,.50)), m2=length(p-vec2(.418,.512)), cres=smoothstep(px,-px,md-.045)*smoothstep(-px,px,m2-.042); c=mix(c,vec3(1.,.95,.80),cres*max(mG,.0));
  if(starAge<7.){ float fd=smoothstep(7.,3.,starAge), gl=smoothstep(0.,.5,starAge)*smoothstep(5.,1.,starAge); c=mix(c,vec3(1.,.93,.78),exp(-md*md*70.)*.55*gl); vec2 sg=floor(p*26.), sf=fract(p*26.)-.5, so=vec2(hash(sg),hash(sg+9.))-.5; c=mix(c,vec3(1.,.97,.86),step(.72,hash(sg+31.))*smoothstep(.13,.03,length(sf-so*.7))*(.6+.4*sin(wt*4.+hash(sg)*40.))*smoothstep(0.,.5,starAge-md*1.4)*fd*smoothstep(.22,.40,el));
    for(int i=0;i<3;i++){ float t=(starAge-.15-float(i)*.55)/.85; if(t<0.||t>1.6) continue; vec2 A=vec2(.62-.42*float(i),.70-.05*float(i)), D=vec2(-.62,-.23), hd=A+D*min(t,1.), tl=A+D*clamp(t-.42,0.,1.); float w=clamp(dot(p-tl,hd-tl)/max(dot(hd-tl,hd-tl),1e-6),0.,1.); c=mix(c,vec3(1.,.97,.84),smoothstep(.0045*w+px,0.,length(p-mix(tl,hd,w)))*w*smoothstep(1.6,1.,t)); } } ink=max(ink*(1.-cres),(1.-mG)*smoothstep(px*2.,px*.6,abs(md-.045))*step(.042,m2)*.8);
  float star=smoothstep(.0065,.002,length(p-vec2(.27,.60)))+.8*smoothstep(.005,.0015,length(p-vec2(-.30,.72)))+.7*smoothstep(.0045,.0015,length(p-vec2(.75,.66))); c=mix(c,vec3(1.,.97,.86),clamp(star,0.,1.)*mG);
  for(int i=0;i<9;i++){ float f=float(i), s=mod(f,2.)<.5?1.:-1., k=ceil(f*.5); vec2 g=vec2(mod(wt*.012+.55,2.6)-1.3,.33+.02*sin(wt*.05))-vec2(k*.034,-s*k*.015); float fl=.007*sin(wt*4.5+f*1.3); float b=min(seg(p,g,g+vec2(-.0085,.003+fl*.7)),seg(p,g,g+vec2(.007,.0045+fl*.7))); ink=max(ink,smoothstep(.0009+px,.0009-px*.3,b)); }
  for(int i=0;i<4;i++){ float f=float(i); vec2 at=i==0?vec2(-.42,.27):i==1?vec2(.52,.20):i==2?vec2(-.95,.40):vec2(.95,.42); float b=bank(p,at,1.15,f*2.3+2.), in_=smoothstep(px,-px,b); c=mix(c,mix(PAPER,mix(vec3(.93,.62,.48),vec3(.99,.86,.70),smoothstep(at.y+.02,at.y-.05,el)),max(mR,mB*.5)),in_*.93); ink*=1.-in_; ink=max(ink,smoothstep(px*1.7,px*.5,abs(b))*mix(.9,.6,mR)); }
  // ridges, the near ones darker and redder, each fading into the mist at its foot
  for(int i=0;i<5;i++){ float f=float(i), base=.055-.095*f, h=base+(.13-.012*f)*ridge(az+f*.9,1.7+f*.5,4.+f*6.), in_=smoothstep(px,-px,el-h), foot=smoothstep(base-.085,base+.055,el);
    vec3 far=mix(vec3(.60,.47,.62),vec3(.32,.24,.38),f*.25), leaf=mix(far,mix(vec3(.62,.27,.20),vec3(.80,.45,.20),smoothstep(.4,.6,vn(vec2(az*26.,el*60.+f)))),smoothstep(1.,3.5,f)*.62*mR); vec3 mist=mix(PAPER,mix(vec3(.96,.73,.57),vec3(.80,.64,.68),smoothstep(.0,-.35,el)),max(mR,mB));
    c=mix(c,mix(mist,mix(PAPER,leaf,mB),foot),in_); ink*=1.-in_; float tr=smoothstep(.5,.3,abs(fract(az*(110.-f*12.)+el*20.)-.5)*2.)*smoothstep(.5,.7,vn(vec2(az*20.,el*34.+f)))*in_*foot*step(.004,h-el); ink=max(ink,max(smoothstep(px*1.9,px*.6,abs(el-h))*foot*.9,tr*.55)); }
  c=mix(c,mix(INK,vec3(.20,.11,.20),mB),clamp(ink,0.,1.)*stage.y*mix(1.,.62,mB)); outC=vec4(c,1.); outG=vec4(.5,.5,0.,4000.);
}`;

export function pagodaPlace(q) {
  const S = new Solids(), C = new Cards(), r = seeded(515), glow = [], glow2 = []; pagoda(S, glow, glow2); steps(S);
  LAMPS.forEach(([z, s], i) => { const x = pathX(z) + s * 2.55; lantern(S, x, z, s * .2, ground, 4 + i); glow.push(x, ground(x, z) + 1.6, z, 1.6); glow2.push(2, r(), i, 0); }); deer(S);
  cherry(S, C, 7.6, 3.4, 8.6, .10, seeded(5), 0, ground, true); cherry(S, C, -7.8, 2.6, 9.4, -.12, seeded(31), .1, ground, true); cherry(S, C, -8.6, 13.5, 6.4, -.10, seeded(77), .2, ground, true); cherry(S, C, 9.2, 15, 6.8, .14, seeded(12), .15, ground, true); cherry(S, C, 5.5, -8.5, 8, .1, seeded(44), .2, ground, true);
  for (const [x, z, h, l] of [[-12.5, -5, 6.0, -.1], [13, -5.5, 6.2, .1], [-4.5, -10.5, 6.6, 0], [-14.5, 8, 5, -.3], [15, 8.5, 5, .3]]) pine(S, C, x, z, h, l, r, ground);
  growth(C, r); const k = (j, a, b) => ss(a, b, j), lin = (j, a, b) => clamp((j - a) / (b - a));
  return {
    land: { solids: S.build(), cards: C, terrain: terrain(q) }, far: duskFrag, petals: q < 1 ? 90 : 150, shed: q < 1 ? 70 : 130, play: makePagodaPlay(ground, pathX), uniforms: pagodaUniforms(ground), glow: { a: glow, b: glow2, vert: glowVert, frag: glowFrag },
    defines: { AUTUMN: 1, LEAVES: PUFFS, SEA_: `(${FLOOR.toFixed(1)})`, RAY: 'vec3(-.66,.42,.50)', KEY: 'vec3(-.55,.62,.55)', REDC: 'vec3(0.,6.,0.)', REDR: '17.' },
    shadow: { dir: [-.66, .42, .50], at: [0, 2, 5], ext: [28, 24] }, need: [6.0, 31], thru: 3.0,
    walk: [[2.10, [0, 6.5, 40], [0, 8.2, 0]], [2.31, [0, 6.0, 35], [0, 8.2, 0]], [2.45, [12.5, 6.5, 28], [0, 7.6, 0]], [2.58, [22, 11, 19], [0, 7.6, 0]], [2.70, [17, 15.5, 24], [0, 7.8, 0]], [2.86, [4.5, 6.5, 32], [0, 8.6, 0]], [3.0, [.3, 1.6, 32], [0, 9.2, 0]], [3.06, [.3, 1.8, 30.5], [0, 8.2, 0]], [3.32, [0, 2.7, 9.5], [0, 2.5, 0]]],
    stages: j => ({ stage: [0, k(j, 2.08, 2.12), lin(j, 2.34, 2.54), k(j, 2.66, 2.84)], ink: [lin(j, 2.34, 2.50), lin(j, 2.44, 2.59), lin(j, 2.54, 2.68), lin(j, 2.62, 2.80)], line: 1, sub: j < 2.31 ? .66 : .66 + .34 * (k(j, 2.31, 2.37) - k(j, 3.08, 3.14)), alive: k(j, 2.6, 2.8) * (1 - k(j, 3.02, 3.12)) }),
  };
}
