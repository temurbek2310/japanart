// The fourth landmark: a floating pavilion on a snowbound lake, on a winter morning. The water lies at y = 0, the pavilion stands on stilts at the origin.
// The sun rises exactly where the print has its own, so that when the colours lift off again the print can take over: the journey is a circle.
import * as THREE from 'three';
import { Solids, Cards, M, V, tube, pine, lantern, seeded, vn, ss, mix, clamp } from './land.js';
import { kit, bars, surface, vertTail } from './world.js';
import { glowVert, glowFrag } from './fall.js';
import { roof } from './pagoda.js';
import { makeLakePlay, lakeUniforms, PUFFS, CRACKS, CRANES, BOAT, PINES, ICE } from './lakeplay.js';

export function ground(x, z) {
  const wob = (vn(x * .14 + 5, z * .14) - .5) * 7, w2 = (vn(x * .5 + 9, z * .5) - .5) * 1.6, back = ss(-23, -13, z);
  const left = ss(-9.6, -17.5, x + wob + w2 - (z - 8) * .12) * back, right = ss(11.5, 18.5, x + wob * .7 + w2 + (z - 6) * .10) * back, front = ss(27, 36, z + wob * .5) * .55, isle = ss(3.9, 1.1, Math.hypot(x + 8.6, (z + 9) * 1.2) + w2 * .5) * .62;
  const k = Math.max(left, right, front, isle);
  return -1.5 + k * (4.1 + 3.4 * vn(x * .11 + 2, z * .11)) + ss(.2, .6, k) * ((vn(x * .42, z * .42) - .5) * 1.1 + (vn(x * 1.3, z * 1.3) - .5) * .3);
}
function terrain(q) {
  const x0 = -34, x1 = 34, z0 = -23, z1 = 40, nx = Math.round(230 * q), nz = Math.round(200 * q), p = [], ix = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = mix(x0, x1, i / nx), z = mix(z0, z1, j / nz); p.push(x, ground(x, z), z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (Math.max(p[a * 3 + 1], p[b * 3 + 1], p[c * 3 + 1], p[d * 3 + 1]) < -.3) continue; ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

const RED = '#cf4630', WALL = '#f1e6d2', DARK = '#2b2733', GOLD = '#e2b04a', LAMP = '#ffbe55', WOOD = '#8a5a43', DECK = '#a47c5c', WHITE = '#f3f1ee';
// icicles along the eaves, longer where the melt gathers
function icicles(S, y, eave, r) { for (let s = 0; s < 4; s++) { const R = new THREE.Matrix4().makeRotationY(s * Math.PI / 2), n = Math.round(eave * 5.5); for (let i = 0; i < n; i++) { const u = ((i + r() * .8) / n * 2 - 1) * .96, l = mix(.10, .50, Math.pow(r(), 1.8)); if (r() < .25) continue; S.add(new THREE.ConeGeometry(.034 + l * .05, l, 6), '#dcebf7', 1, { at: R.clone().multiply(M(u * eave, y + .55 * Math.pow(Math.abs(u), 3.2) - .19 - l / 2, eave - .02, Math.PI)), id: 24 }); } } }
function pavilion(S) { const ri = seeded(3);
  const box = (w, h, d, x, y, z, c, k, id = 1, sway = 0) => S.add(new THREE.BoxGeometry(w, h, d), c, k, { at: M(x, y, z), id, sway });
  box(8.8, .24, 8.8, 0, 1.12, 0, DECK, 3, 14); box(9.0, .16, 9.0, 0, .94, 0, RED, 0);
  for (const x of [-4, -1.35, 1.35, 4]) for (const z of [-4, -1.35, 1.35, 4]) if (Math.max(Math.abs(x), Math.abs(z)) > 3) S.add(new THREE.CylinderGeometry(.15, .17, 2.4, 9), RED, 0, { at: M(x, -.2, z) });
  let y = 1.24;
  for (const [i, b, h] of [[0, 2.75, 2.55], [1, 1.75, 1.55]]) {
    box(b * 2 - .16, h, b * 2 - .16, 0, y + h / 2, 0, WALL, 3, 20);
    for (let s = 0; s < 4; s++) {
      const R = new THREE.Matrix4().makeRotationY(s * Math.PI / 2), put = (g, x, yy, z, c, k, id = 1, sway = 0) => S.add(g, c, k, { at: R.clone().multiply(M(x, yy, z)), id, sway });
      for (const u of [-1, -.34, .34, 1]) { put(new THREE.CylinderGeometry(.12, .13, h, 9), u * b, y + h / 2, b, RED, 0); put(new THREE.BoxGeometry(.24, .15, .9), u * b, y + h, b + .32, RED, 0, 2); }
      put(new THREE.BoxGeometry(b * 2, .17, .16), 0, y + h * .86, b, RED, 0); put(new THREE.BoxGeometry(b * 2, .14, .16), 0, y + .09, b, RED, 0);
      const win = (x, w, hh, yy) => { put(new THREE.BoxGeometry(w, hh, .05), x, yy, b - .02, LAMP, 3, 8, -1); for (let q = 1; q < 4; q++) put(new THREE.BoxGeometry(.035, hh, .05), x - w / 2 + w * q / 4, yy, b + .02, DARK, 3, 14); for (const q of [.33, .66]) put(new THREE.BoxGeometry(w, .035, .05), x, yy - hh / 2 + hh * q, b + .02, DARK, 3, 14); };
      win(0, b * .56, h * .70, y + h * .44); for (const u of [-.67, .67]) win(u * b, b * .42, h * .40, y + h * .54);
      const w = i ? b + .42 : 4.3, n = i ? 6 : 8, open = !i && s === 1; if (i) put(new THREE.BoxGeometry(w * 2, .09, .6), 0, y - .02, b + .2, WOOD, 0, 2);     // the bridge comes in on the right
      for (const [a, c] of open ? [[-w, -.95], [.95, w]] : [[-w, w]]) for (const [dy, t] of [[.62, .085], [.34, .055]]) put(new THREE.BoxGeometry(c - a, t, t), (a + c) / 2, y + dy, w, RED, 0, 13);
      for (let q = 0; q <= n; q++) { const x = mix(-w, w, q / n); if (open && Math.abs(x) < .9) continue; put(new THREE.BoxGeometry(.075, .72, .075), x, y + .32, w, RED, 0, 13); }
    }
    y += h + .30; icicles(S, y - .06, b + (i ? 1.55 : 2.0), ri); roof(S, y - .06, b + (i ? 1.55 : 2.0), i ? .2 : 1.9, i ? 1.5 : .95, .55, true); y += i ? 1.5 : .85;
  }
  box(.5, .3, .5, 0, y + .06, 0, GOLD, 3, 16); S.add(new THREE.SphereGeometry(.2, 12, 9), GOLD, 3, { at: M(0, y + .42, 0), id: 16 }); S.add(new THREE.ConeGeometry(.12, .5, 9), GOLD, 3, { at: M(0, y + .82, 0), id: 16 });
}
function walkway(S) {
  const r = seeded(18), L = [4.4, 16.5]; for (let x = L[0], i = 0; x < L[1]; x += .5, i++) S.add(new THREE.BoxGeometry(.46, .11, 1.9 + r() * .08), i % 2 ? DECK : '#97704f', 3, { at: M(x + .25, 1.13, 0, 0, 0, (r() - .5) * .02), id: 14 + i % 2 });
  for (const s of [-1, 1]) { for (const [y, t] of [[1.92, .085], [1.6, .055], [.98, .15]]) S.add(new THREE.BoxGeometry(L[1] - L[0], t, t), RED, 0, { at: M((L[0] + L[1]) / 2, y, s * .95), id: 13 }); for (let i = 0; i <= 6; i++) { const x = mix(L[0], L[1], i / 6); S.add(new THREE.CylinderGeometry(.09, .10, 3.6, 9), RED, 0, { at: M(x, .3, s * .95) }); S.add(new THREE.SphereGeometry(.12, 9, 7), GOLD, 3, { at: M(x, 2.16, s * .95), id: 16 }); } }
}
function boat(S, x, z, ry) {
  const n = 22, m = 8, p = [], L = 2.7, at = (i, j, k) => { const u = i / n * 2 - 1, w = (.62 * Math.pow(1 - Math.pow(Math.abs(u), 2.6), .6) + .05) * k, a = (j / m - .5) * Math.PI, up = .34 * u * u * u * u; return [u * L, Math.max(-.12, .42 * (1 - Math.cos(a) * 1.35)) + up + (1 - k) * .3, Math.sin(a) * w]; };
  for (const k of [1, .84]) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = at(i, j, k), B = at(i + 1, j, k), C = at(i + 1, j + 1, k), D = at(i, j + 1, k); p.push(...A, ...B, ...C, ...A, ...C, ...D); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); S.add(g, '#8a5f49', 3, { at: M(x, .02, z, 0, ry), id: 12, part: 30 });
  const seat = new THREE.BoxGeometry(.3, .06, 1.0); for (const u of [-1.1, .9]) S.add(seat.clone(), DECK, 3, { at: M(x, 0, z, 0, ry).multiply(M(u, .36, 0)), id: 14, part: 30 }); S.add(new THREE.CylinderGeometry(.03, .04, 4.2, 7), DARK, 3, { at: M(x, 0, z, 0, ry).multiply(M(.4, .62, .15, 0, .12, 1.45)), id: 15, part: 30 });
  // a paper lantern hung from a bent pole at the stern
  { const o = { id: 15, part: 30 }, B = M(x, 0, z, 0, ry), pole = tube([V(-2.1, .4, 0), V(-2.15, 1.1, 0), V(-2.0, 1.65, 0), V(-1.62, 1.82, 0)], () => .028, 6); pole.index.array.reverse(); S.add(pole, DARK, 3, { ...o, at: B }); const e = new THREE.SphereGeometry(1, 14, 10); e.scale(.17, .22, .17); S.add(e, LAMP, 3, { at: B.clone().multiply(M(-1.6, 1.52, 0)), id: 8, sway: -1, part: 30 }); for (const d of [-.21, .21]) S.add(new THREE.CylinderGeometry(.09, .09, .05, 10), DARK, 3, { ...o, at: B.clone().multiply(M(-1.6, 1.52 + d, 0)) }); }
}
// a red-crowned crane standing in the shallows; bow: head down to feed
function crane(S, i, bow) {
  const [x, z, ry, s] = CRANES[i], W = M(x, 0, z, 0, ry).multiply(new THREE.Matrix4().makeScale(s, s, s)), put = (g, c, id = 23, part = 20 + i, k = 3) => S.add(g, c, k, { at: W, id, part }), egg = (a, b, c, X, Y, Z, rz = 0) => new THREE.SphereGeometry(1, 18, 12).applyMatrix4(new THREE.Matrix4().makeScale(a, b, c)).applyMatrix4(M(X, Y, Z, 0, 0, rz)), pipe = (p, f, n = 9) => { const g = tube(new THREE.CatmullRomCurve3(p.map(q => V(...q))).getPoints(18), f, n); g.index.array.reverse(); return g; };
  put(egg(.40, .20, .185, 0, 1.0, 0, .24), WHITE); put(egg(.20, .15, .13, .24, 1.10, 0, .5), WHITE);
  for (const t of [-1, 1]) put(egg(.36, .15, .05, -.07, 1.02, t * .155, .22), WHITE, 25);                       // the folded wings
  for (let k = 0; k < 7; k++) { const u = k - 3; put(egg(.22, .050, .035, -.40 - .02 * Math.abs(u), .82 - .012 * u * u, u * .036, .85 + .05 * Math.abs(u)), DARK, 26); }        // black plumes that fall over the tail
  const N = bow ? [[.30, 1.12, 0], [.50, 1.16, 0], [.64, 1.0, 0], [.69, .70, 0], [.78, .46, 0]] : [[.26, 1.12, 0], [.42, 1.24, 0], [.45, 1.46, 0], [.39, 1.66, 0], [.48, 1.84, 0]], h = N[4]; put(pipe(N, k => mix(.105, .044, Math.pow(k, .7))), DARK);
  const nape = N.slice(2).map((q, k) => [q[0] + (bow ? .022 : -.024), q[1] + .012, 0]); put(pipe(nape, k => mix(.018, .046, k)), WHITE);
  put(egg(.085, .062, .058, h[0] + .025, h[1] + .005, 0, bow ? -.9 : -.1), WHITE); put(egg(.052, .026, .042, h[0] + (bow ? .055 : .035), h[1] + (bow ? .035 : .052), 0, bow ? -.9 : -.1), '#d9331f', 23, 20 + i, 0); for (const t of [-1, 1]) put(egg(.011, .011, .008, h[0] + (bow ? .055 : .062), h[1] + (bow ? -.01 : .016), t * .052), DARK, 26);
  const beak = new THREE.ConeGeometry(.020, .26, 7).applyMatrix4(M(h[0] + (bow ? .12 : .22), h[1] - (bow ? .13 : .025), 0, 0, 0, bow ? -2.45 : -1.66)); put(beak, '#7d7258', 26);
  for (const t of [-1, 1]) { put(pipe([[.02 + t * .03, .86, t * .06], [-.05 + t * .05, .46, t * .06], [-.045 + t * .05, .43, t * .06], [.03 + t * .07, -.2, t * .07]], k => k < .1 ? .040 : .015, 6), DARK, 26, 23 + i); put(egg(.028, .030, .024, -.045 + t * .05, .45, t * .06), DARK, 26, 23 + i); put(egg(.075, .12, .055, .01, .88, t * .06, .1), WHITE); }
  // the open wings: kept folded away to nothing until the bird dances
  const fr = [.17, .24, .24, .19, .12, .04, -.06], mid = [-.10, -.08, -.08, -.10, -.13, -.17, -.20], back = [-.34, -.42, -.44, -.43, -.38, -.33, -.24], n = 6;
  for (const t of [-1, 1]) { const strip = (A, B, c, a0, a1, jag) => { const p = []; for (let k = a0; k < a1; k++) { const z0 = .10 + k * .21, z1 = z0 + .21, zm = (z0 + z1) / 2, P = (X, Z) => [X, 1.10, t * Z], bm = (B[k] + B[k + 1]) / 2 + (jag ? .07 : 0); p.push(...P(A[k], z0), ...P(B[k], z0), ...P((A[k] + A[k + 1]) / 2, zm), ...P((A[k] + A[k + 1]) / 2, zm), ...P(B[k], z0), ...P(bm, zm), ...P((A[k] + A[k + 1]) / 2, zm), ...P(bm, zm), ...P(B[k + 1], z1), ...P((A[k] + A[k + 1]) / 2, zm), ...P(B[k + 1], z1), ...P(A[k + 1], z1)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); put(g, c, c === DARK ? 26 : 25, 26 + i); };
    strip(fr, mid, WHITE, 0, n); strip(mid, back, DARK, 0, 4, 1); strip(mid, back, WHITE, 4, n, 1); }
}
function growth(C, r) {
  for (let i = 0; i < 2000; i++) {
    const x = mix(-25, 25, r()), z = mix(-17, 31, r()), y = ground(x, z); if (y < .12) continue; const p = vn(x * .3 + 50, z * .3);
    if (y < .75 && r() < .62) { for (let k = 0; k < 2; k++) C.add(V(x + (r() - .5) * .6, y + .25, z + (r() - .5) * .4), V(0, .3, .95), mix(.38, .72, r()), 2, 0, r()); }
    else if (p > .60 && y > .8 && z < 25) { const s = mix(.45, .85, r()); C.add(V(x, y + s * .35, z), V(r() - .5, .8, .4).normalize(), s, 3, 0, r()); }
  }
}

// ---- cranes in flight: one flat bird each, bent at the wings. normal = when, which lane, size
const flyVert = `${kit} out vec3 vW,vN; out float vD; out vec2 vL; void main(){
  float a=abs(position.x)/12.4, b=wt*2.6+normal.x*30.; vec3 p=vec3(-position.z,a*a*7.*sin(b-a*1.2)+1.2*a,position.x*(1.-.12*abs(sin(b))))*.085*normal.z; vL=position.xz;
  vec3 c=vec3(mod(normal.x*70.+wt*1.7,90.)-45.,11.5+normal.y+.5*sin(wt*.4+normal.x*9.),-13.-normal.y*1.5); c.y+=.12*sin(b+1.6); vW=c+p; vN=vec3(0.,.8,.6); ${vertTail} }`;
const callVert = `${kit} uniform vec4 sunA; out vec3 vW,vN; out float vD; out vec2 vL; void main(){
  float a=abs(position.x)/12.4, b=wt*3.4+normal.x*30.; vec3 p=vec3(-position.z,a*a*7.*sin(b-a*1.2)+1.2*a,position.x*(1.-.12*abs(sin(b))))*.17*normal.z; vL=position.xz;
  float t=flyAge-.15; vec3 d=normalize(vec3(sin(sunA.x),sunA.y,-cos(sunA.x))), sd=normalize(vec3(-d.z,0.,d.x)); p=vec3(0.,p.y,0.)+sd*p.x+vec3(d.x,0.,d.z)*p.z*.8+vec3(0.,p.z*.25,0.);
  vec3 c=eye+d*46.+sd*((t-2.7)*7.2-normal.x*24.)+vec3(0.,normal.y*1.15+.5*sin(t*1.3)+(t-2.7)*.55,0.); c.y+=.2*sin(b+1.6); vW=c+p; vN=vec3(0.,.8,.6); ${vertTail} if(t<0.||t>9.) gl_Position=vec4(2.,2.,2.,1.); }`;
const flyFrag = `${surface} in vec2 vL; void main(){ if(pass>.5) discard; float s=abs(vL.x), dark=max(step(.62,s/12.4+.10*step(1.2,vL.y)),max(step(vL.y,-4.4)*step(-7.6,vL.y),step(3.2,vL.y))*step(s,.6)), cr=step(vL.y,-7.6)*step(-8.5,vL.y)*step(s,.6);
  vec3 c=mix(vec3(.985,.97,.95),vec3(.15,.13,.18),dark); c=mix(c,vec3(.86,.18,.12),cr*step(.4,ink4.x)); done(c,vec3(0,1,0),24.,.55); }`;
function flock(many) {
  const lead = [[.4, -2.2], [2.5, -3.0], [5, -3.1], [7.5, -2.3], [10, -.8], [12.4, 1.6]], trail = [[.4, 1.4], [2.5, 2.0], [5, 1.9], [7.5, 2.2], [10, 2.3], [12.4, 2.2]], v = [], N = [];
  const one = (...n) => { const quad = (a, b, c, d) => { for (const q of [a, b, c, a, c, d]) { v.push(q[0], 0, q[1]); N.push(...n); } }; quad([-.28, -9], [.28, -9], [.55, -2.4], [-.55, -2.4]); quad([-.55, -2.4], [.55, -2.4], [.8, 1.4], [-.8, 1.4]); quad([-.8, 1.4], [.8, 1.4], [.16, 7.2], [-.16, 7.2]);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) quad([s * lead[i][0], lead[i][1]], [s * lead[i + 1][0], lead[i + 1][1]], [s * trail[i + 1][0], trail[i + 1][1]], [s * trail[i][0], trail[i][1]]); };
  for (const f of many ? [[0, 0, 1], [.07, .9, .95], [.075, -.8, .92], [.14, 1.9, .9], [.15, -1.7, .95], [.215, 2.8, .88], [.225, -2.7, .9]] : [[.42, 0, 1], [.385, 1.2, .95], [.375, -1.1, 1], [.34, 2.3, .9], [.325, -.2, .92]]) one(...f);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}

// ---- winter dawn over still water. sunA: bearing, height and radius of the sun, and how far it has risen
const dawnFrag = /* glsl */ `${kit} ${bars}
layout(location=0) out vec4 outC; layout(location=1) out vec4 outG; in vec3 vR; uniform vec4 sunA;
${ICE}
// distance to the nearest border between two plates, and the plate's own number
vec2 plates(vec2 p){ vec2 i=floor(p), f=fract(p), g; float a=9., b=9., id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ g=vec2(x,y); vec2 h=vec2(hash(i+g),hash(i+g+31.)); float d=length(g+.15+.7*h-f); if(d<a){ b=a; a=d; id=h.x; } else if(d<b) b=d; } return vec2(b-a,id); }
vec3 air(float e){ return mix(mix(vec3(.985,.80,.72),vec3(.93,.87,.86),smoothstep(.02,.20,e)),mix(vec3(.63,.76,.87),vec3(.30,.49,.70),smoothstep(.45,1.05,e)),smoothstep(.15,.48,e)); }
void main(){
  vec3 r=normalize(vR); float el=r.y/length(r.xz), az=atan(r.x,-r.z), px=fwidth(el)+1e-5, ink=0., R=sunA.z, up=mix(-R*1.3,sunA.y,sunA.w); vec2 p=vec2(az,el), q=vec2(az*3.,el*5.); vec3 c=PAPER;
  vec3 S=normalize(vec3(sin(sunA.x),up,-cos(sunA.x))); float al=dot(r,S), sd=al>.05?length(cross(r,S))/al:9., rise=sunA.w;
  float mB=soak(ink4.y,clamp(abs(el)*.75+.12*abs(az),0.,1.),q), mG=soak(ink4.w,clamp(sd*.6,0.,1.),q), mR=soak(ink4.x,clamp(sd*.5,0.,1.),p*6.), gn=(vn(vec2(az*7.,el*150.+2.*vn(vec2(az*5.,el*9.))))-.5)*.07;
  if(el>-.0005){
    c=mix(c,air(el+gn*.6),mB); c=mix(c,vec3(1.,.74,.58),mG*rise*exp(-sd*sd*7.)*.75); float edge=fwidth(sd)+1e-5;
    // the rays run outward as they do in the print
    vec3 X=normalize(cross(S,vec3(0,1,0))), Y=cross(X,S); float th=atan(dot(r,X),dot(r,Y)), n=floor(th*30.), h=hash(vec2(n,3.)), w=abs(fract(th*30.)-.5), run=fract(sd*7.-wt*.09+h*4.), seg=smoothstep(.05,.18,run)*smoothstep(.75,.5,run);
    ink=smoothstep(.20,.07,w*(1.+sd*2.2))*seg*smoothstep(R*1.12,R*1.3,sd)*smoothstep(R*(2.6+2.2*h),R*1.8,sd)*rise*mix(.85,.45,mB);
    float disc=smoothstep(edge,-edge,sd-R); c=mix(c,vec3(.86,.16,.13)*(1.+gn*.9),disc*mR); ink=mix(ink,(1.-mR)*smoothstep(edge*2.2,edge*.8,abs(sd-R)),disc);
    // snowbound ranges, lit from the left, blue in the folds, their feet in mist
    for(int i=0;i<4;i++){ float f=float(i), x=az+f*.83, k=i==0?.200:i==1?.135:i==2?.080:.034, fr=1.9+f*1.3, sd2=5.+f*7.; float hg=k*ridge(x,fr,sd2), sl=ridge(x+.006,fr,sd2)-ridge(x-.006,fr,sd2); if(i==3) hg+=.0085*vn(vec2(az*95.,3.))+.004*vn(vec2(az*260.,1.));
      float in_=smoothstep(px,-px,el-hg), foot=smoothstep(-.004,hg*.7+.004,el), fold=smoothstep(-.012,.012,sl+.05*(vn(vec2(az*38.,el*44.+f*3.))-.5)); vec3 mc=mix(mix(vec3(.66,.75,.87),vec3(.44,.58,.75),f*.33),mix(vec3(.96,.93,.94),vec3(.90,.93,.97),f*.33),fold); if(i==3) mc=mix(vec3(.23,.36,.47),vec3(.80,.86,.92),smoothstep(.62,.72,vn(vec2(az*150.,el*190.)))); mc=mix(mc,mc*vec3(1.05,.88,.84),mG*rise*.5);
      c=mix(c,mix(mix(PAPER,vec3(.97,.86,.83),mB),mix(PAPER,mc,mB),mix(foot,1.,step(2.5,f)*.6)),in_); ink*=1.-in_; float ed=smoothstep(px*1.9,px*.6,abs(el-hg)), hat=(1.-fold)*smoothstep(.5,.25,abs(fract((az+el*.5)*(150.-f*18.))-.5)*2.)*smoothstep(.42,.66,vn(vec2(az*24.,el*30.+f)))*in_*foot*step(.004,hg-el); ink=max(ink,max(ed*.92,hat*mix(.7,.36,mB))); }
    for(int i=0;i<6;i++){ float f=float(i); vec2 at=i==0?vec2(-.62,.27):i==1?vec2(.55,.33):i==2?vec2(.20,.040):i==3?vec2(-.50,.050):i==4?vec2(.95,.10):vec2(-.20,.66); float d=bank(p,at,i==2||i==3?.8:1.1,f*2.1+.7), in_=smoothstep(px,-px,d); c=mix(c,mix(PAPER,mix(vec3(1.,.97,.96),vec3(.97,.85,.83),smoothstep(at.y+.02,at.y-.05,el)),mB),in_*.94); ink*=1.-in_; ink=max(ink,smoothstep(px*1.7,px*.5,abs(d))*mix(.9,.6,mB)); }
    outG=vec4(.5,.5,0.,4000.);
  } else {
    float t=eye.y/-r.y; vec2 w=eye.xz+r.xz*t; float far=smoothstep(40.,700.,t), ls=0., lg=log2(max(t,8.)/16.), L=floor(lg), F=lg-L;
    for(int j=0;j<2;j++){ float sc=exp2(-(L+float(j))), u=w.y*sc*.80+.55*vn(vec2(w.x*sc*.30+wt*.03,w.y*sc*.6))+.16*sin(w.x*sc*.7+wt*.35+float(j))-wt*.045*sc, row=floor(u), br=vn(vec2(w.x*sc*.30+row*7.3,row*3.1)), wd=smoothstep(.50,.80,br)*.34, aa=fwidth(u)*.8+.01; ls+=smoothstep(wd+aa,wd-aa,abs(fract(u)-.5)*1.9)*step(.02,wd)*(j==0?1.-F:F); }
    ls*=smoothstep(.0008,.012,-el); float mW=soak(ink4.y,clamp(t/420.,0.,1.),w*.03), g=soak(ink4.w,clamp(t/300.,0.,1.),w*.03), wob=.05*sin(w.y*2.1+wt*.9+3.*vn(w*.7))/(1.+t*.03);
    vec3 a=air(-el*1.35+gn)*vec3(.80,.89,.95); a=mix(a,vec3(.22,.42,.56),smoothstep(.10,.75,-el)*.62); float mt=.115*ridge(az+.83+wob*.4,3.2,12.); a=mix(a,a*vec3(.76,.84,.93),smoothstep(.012,-.012,-el-mt));
    // the pavilion, upside down and broken by the ripples
    if(r.z<-.05&&w.y>0.){ float s=-w.y/r.z, y=-r.y*s, x=w.x+r.x*s+wob*7.+.9*(vn(vec2(w.y*2.6-wt*.5,w.x*.25))-.5); float hw=y<1.?4.2:y<3.9?2.8:y<5.2?mix(4.8,2.,(y-3.9)/1.3):y<6.6?1.8:y<8.3?mix(3.3,.1,(y-6.6)/1.7):0., in_=smoothstep(.12,-.12,abs(x)-hw)*smoothstep(.2,.9,abs(fract(w.y*1.4+.4*sin(w.x+wt*.6))-.5)*2.+.55); vec3 pc=y>3.9&&y<5.2||y>6.6?vec3(.80,.85,.92):vec3(.58,.22,.20); if(y<1.) pc=vec3(.42,.22,.24); in_*=smoothstep(.30,.62,vn(vec2(w.x*.7+wt*.08,w.y*2.3-wt*.25))+.32); a=mix(a,pc,in_*.60); ls=mix(ls,ls*.4+in_*(1.-mW)*.55*step(.5,fract(y*3.+w.x*.2)),in_); }
    c=mix(c,wet(a,mW),mW); ink=ls*mix(.92,.34,mW); float da=az-sunA.x, path=exp(-pow(abs(da+wob*.35)/(R*(.75+.9*smoothstep(0.,-.35,el))),2.4))*rise, rp=vn(vec2(w.x*.5/(1.+t*.02)+3.,log2(t)*40.-wt*.5));
    c=mix(c,vec3(1.,.80,.68),path*smoothstep(.40,.47,rp)*g*.9); c=mix(c,vec3(.88,.24,.19),path*smoothstep(.56,.61,rp)*soak(ink4.x,clamp(-el*2.,0.,1.),w*.05)); ink*=1.-path*.6; { float iv=iceAt(w)+.10*(vn(w*1.9)-.5), aw=fwidth(iv)+.015, near=smoothstep(75.,40.,t), on=smoothstep(-aw,aw,iv)*near;
      if(near>0.){ float open=0., an0=.35*vn(w*1.3), rag=.35*(vn(w*3.)-.5), web=smoothstep(.10,.045,plates(w*1.15+7.3).x); vec3 lines=vec3(0.);
        for(int i=0;i<CRACKS;i++){ vec4 k=cracks[i]; if(k.z>7.) continue; float d=length(w-k.xy), gone=smoothstep(7.,3.5,k.z);
          if(on>.01){ float reach=1.25*k.w*(1.-exp(-k.z*7.)); if(d<reach+.4){ float an=atan(w.y-k.y,w.x-k.x), spoke=abs(fract(an*.8+an0+k.x)-.5)*d*1.6; float cr=max(web,smoothstep(.085,.035,spoke)*step(.05,d)); open=max(open,cr*smoothstep(reach+.25,reach-.25,d+rag)*gone); } }
          float rg=0.; for(int m=0;m<3;m++) rg+=smoothstep(.05+.06*k.z,0.,abs(d-(k.z-float(m)*.26)*1.4))*step(float(m)*.26,k.z); lines.x=max(lines.x,min(rg,1.)*min(k.w,1.)*exp(-k.z*1.0)); }
        c=mix(c,vec3(.93,.97,1.),lines.x*(1.-on)*.75*mW);
        if(on>.0){ vec2 pl=plates(w*.42+vec2(.12*sin(wt*.21),0.)); float gap=smoothstep(.085,.045,pl.x)*smoothstep(1.6,.15,iv)+.55*smoothstep(.035,.012,pl.x), dust=smoothstep(.40,.64,vn(mat2(.8,.6,-.6,.8)*w*.9+pl.y*9.)*.55+vn(mat2(.5,.87,-.87,.5)*w*2.3)*.30+vn(w*6.)*.15);
          vec3 ic=mix(mix(vec3(.66,.80,.90),vec3(.78,.88,.95),pl.y),vec3(.95,.97,.995),dust*.85); ic=mix(ic,ic*vec3(1.05,.92,.90)+vec3(.04,.01,0.),g*smoothstep(.0,.9,path+.25)); ic=mix(ic,vec3(1.,.66,.55),path*.38*g); ic=mix(ic,vec3(.24,.45,.60),clamp(gap,0.,1.)*.85); ic=mix(ic,vec3(.13,.32,.50),open);
          c=mix(c,mix(PAPER,ic,mW),on*.94); ink=mix(ink,max(gap*.8,open)*(1.-mW),on); }
        float rim=smoothstep(aw*2.4,aw*.6,abs(iv))*near*smoothstep(60.,20.,t); ink=max(ink,rim*mix(.9,.55,mW)); c=mix(c,vec3(.99,1.,1.),smoothstep(.02,.05,iv)*smoothstep(.13,.08,iv)*near*mW*.8); } }
    c=mix(c,vec3(.985,.86,.80),smoothstep(-.012,-.001,el)*mW*.7); outG=vec4(.5,1.,1.,t);
  }
  c=mix(c,mix(INK,vec3(.13,.17,.29),mB),clamp(ink,0.,1.)*stage.y); outC=vec4(c,1.);
}`;

export function lakePlace(q) {
  const S = new Solids(), C = new Cards(), r = seeded(1212), glow = [], glow2 = []; pavilion(S); walkway(S); boat(S, ...BOAT); crane(S, 0, false); crane(S, 1, true); crane(S, 2, false);
  for (const [x, z, h, l] of [PINES[0], [-17, 14, 6.4, .3], [-19, -4, 6.6, .1], [-14.5, 20, 5.2, .5], PINES[2], [19, 14, 6.2, -.2], [20.5, -6, 6.8, -.1], [15.8, 21, 4.8, -.5], PINES[1]]) pine(S, C, x, z, h, l, r, ground);
  for (const [x, z, a] of [[16.8, 2.4, .2], [-12.8, 10.6, -.2]]) { lantern(S, x, z, a, ground); glow.push(x, ground(x, z) + 1.6, z, 1.5); glow2.push(2, r(), 0, 0); }
  glow.push(0, 2.5, 3.1, 2.4); glow2.push(2, .4, 0, 0); growth(C, r);
  for (let i = 0; i < 22; i++) { glow.push(mix(-15, 15, r()), .1, mix(-14, 12, r()), mix(2.2, 4.2, r())); glow2.push(1, r(), 0, 0); }          // breath of the water
  const k = (j, a, b) => ss(a, b, j), lin = (j, a, b) => clamp((j - a) / (b - a));
  return {
    land: { solids: S.build(), cards: C, terrain: terrain(q) }, far: dawnFrag, extra: [[flock(), flyVert, flyFrag, 3], [flock(true), callVert, flyFrag, 3]], petals: q < 1 ? 220 : 420, shed: q < 1 ? 90 : 170, play: makeLakePlay(ground), uniforms: lakeUniforms(ground), glow: { a: glow, b: glow2, vert: glowVert, frag: glowFrag },
    defines: { SNOW: 1, FROST: PUFFS, CRACKS, SEA_: '(0.02)', RAY: 'vec3(-.42,.40,-.62)', KEY: 'vec3(-.55,.70,.45)', REDC: 'vec3(0.,3.,0.)', REDR: '17.' },
    shadow: { dir: [-.42, .40, -.62], at: [0, 1, 6], ext: [27, 22] }, need: [5.6, 26], thru: 9, rises: 4.45,
    walk: [[3.10, [0, 8.2, 41], [0, 4.4, 0]], [3.31, [0, 7.2, 35], [0, 4.2, 0]], [3.45, [-10.5, 6.2, 25], [.4, 3.6, 0]], [3.58, [-7.2, 2.7, 24.5], [.8, 3.5, 0]], [3.72, [4, 3.4, 22], [.4, 4.0, 0]], [3.86, [6.5, 8.4, 28], [-1, 4.8, 0]], [4.0, [0, 3.5, 26.5], [-2.8, 5.7, 0]], [4.1, [0, 3.5, 26.2], [-2.8, 5.75, 0]], [4.45, [0, 3.6, 25.6], [-2.8, 5.9, 0]]],
    stages: j => { const off = (a, b) => 1 - lin(j, a, b); return { stage: [0, k(j, 3.08, 3.12), lin(j, 3.32, 3.44) * (1 - k(j, 4.1, 4.3)), k(j, 3.66, 3.84) * off(4.02, 4.13)], sun: k(j, 3.60, 3.95),
      ink: [lin(j, 3.34, 3.50), lin(j, 3.42, 3.58) * off(4.05, 4.18), lin(j, 3.52, 3.66) * off(4.03, 4.16), lin(j, 3.60, 3.78) * off(4.02, 4.13)], line: 1, sub: j < 3.31 ? .66 : .66 + .34 * (k(j, 3.31, 3.37) - k(j, 4.08, 4.14)), alive: k(j, 3.6, 3.8) * (1 - k(j, 4.02, 4.12)) }; },
  };
}
