// The shape of the first landmark: island, torii, steps, lanterns and trees. 1 unit is about a metre; the gate stands at the origin.
import * as THREE from 'three';

export const SEA = -15.5;
export const seeded = s => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const table = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x < T[i][0]) return mix(T[i - 1][1], T[i][1], ss(T[i - 1][0], T[i][0], x)); return T.at(-1)[1]; };
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
// the same corner is asked for thousands of times: remember it
const LV = new Float64Array(65536), LK = new Int32Array(65536).fill(0x7fffffff), lat = (i, j) => { const s = (i & 255) << 8 | j & 255, k = i << 16 | j & 65535; if (LK[s] === k) return LV[s]; LK[s] = k; return LV[s] = h2(i, j); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(lat(i, j), lat(i + 1, j), u), mix(lat(i, j + 1), lat(i + 1, j + 1), u), v); };

// ground line of the island exactly as it is drawn, left to right
const CREST = [[-30, -19], [-25, -14], [-22, 1], [-17.8, -.2], [-14, 2], [-10.4, 3.4], [-6.7, 2.8], [-3.7, .5], [0, .2], [4.2, .1], [5.8, -.7], [8, -2.6], [8.7, -4.6], [10.7, -4.9], [13.4, -7.2], [16, -8.9], [17, -10.8], [19.7, -10.9], [22.5, -12.6], [27, -15.6], [30, -19]];
const DEPTH = [[-12, -.25], [-9.2, -.02], [-7.4, .45], [-5.6, .9], [-3, 1], [2, 1], [6, .92], [11, .82], [15.5, .73], [17.4, .42], [19.6, .02], [22, -.25]];
const PATH_X = [[1, 0], [4, -.3], [8, -1.7], [12, -2.3], [16, -1.2], [19, 0]], PATH_Y = [[1.6, 0], [4, -.75], [8, -1.9], [12, -3.1], [16, -4.3], [19, -5]];
const pathX = z => table(PATH_X, z), pathY = z => table(PATH_Y, z);
export function ground(x, z) {
  const zz = z + (vn(x * .33 + 3, z * .12) - .5) * 4.2 * ss(3, 8, Math.abs(z)) + (vn(x * 1.05, 7) - .5) * 1.5 * ss(4, 9, Math.abs(z)), xx = x + (vn(z * .4, 40) - .5) * 1.8 * ss(4, 9, Math.abs(x));
  const base = table(CREST, xx) - SEA + 1.5, g = table(DEPTH, zz); let h = SEA - 1.5 + base * g;
  const wild = ss(3.2, 7, Math.hypot(x, z * .8));
  h += wild * ((vn(x * .55 + 9, z * .55) - .5) * 1.5 + (vn(x * 1.5, z * 1.5 + 5) - .5) * .6);
  const step = 1.7, t = h / step, f = t - Math.floor(t); h = mix(h, (Math.floor(t) + ss(.12, .72, f)) * step, .55 * wild * ss(.8, -2.5, h));     // cliffs break into ledges
  h = mix(0, h, ss(3.6, 6, Math.hypot(x, z * 1.15)));                                            // the level place under the gate
  if (z > .5 && z < 19) { const d = Math.abs(x - pathX(z)); h = mix(pathY(z) - .22, h, ss(1.7, 4.2, d) * ss(.5, 2, z) + (1 - ss(.5, 2, z))); }
  return h;
}

export function terrain(q = 1) {
  const x0 = -32, x1 = 31, z0 = -12, z1 = 22.5, nx = Math.round(300 * q), nz = Math.round(170 * q), p = [], ix = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = mix(x0, x1, i / nx), z = mix(z0, z1, j / nz); p.push(x, ground(x, z), z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; const ya = p[a * 3 + 1], yd = p[d * 3 + 1], yb = p[b * 3 + 1], yc = p[c * 3 + 1];
    if (Math.max(ya, yb, yc, yd) < SEA - .3) continue; Math.abs(ya - yd) < Math.abs(yb - yc) ? ix.push(a, c, d, a, d, b) : ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// height of the shore for the foam: 0..1 = 6 units below to 2 above the water
export function shoreMap() {
  const W = 256, H = 160, a = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (const [u, v] of [[0, 0], [.6, 0], [-.6, 0], [0, .6], [0, -.6]]) s += ground(mix(-40, 40, i / (W - 1)) + u, mix(-25, 35, j / (H - 1)) + v); a[j * W + i] = clamp((s / 5 - SEA + 6) / 8) * 255; }
  const t = new THREE.DataTexture(a, W, H, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

// ---- solids: everything built from plain shapes goes into one mesh. Each vertex carries its colour, which printing block colours it (0 red, 1 blue, 2 green, 3 gold/pink), how it sways and when it grows
export { vn, ss, mix, clamp, table };
export class Solids {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; }
  add(geo, col, cls, { grow = 0, sway = 0, id = 1, at, part = 0 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo; if (at) g.applyMatrix4(at); if (!geo.attributes.normal || geo.userData.flat) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, k = new THREE.Color(); k.setStyle(col, THREE.LinearSRGBColorSpace);
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(k.r, k.g, k.b, cls);
      this.m.push(typeof grow === 'function' ? grow(P.getX(i), P.getY(i), P.getZ(i)) : grow, typeof sway === 'function' ? sway(P.getX(i), P.getY(i), P.getZ(i)) : sway, id, part);
    }
  }
  build() { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('tint', F(this.c, 4)); g.setAttribute('move', F(this.m, 4)); return g; }
}
export const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
export function tube(pts, radius, sides = 7) {               // pts: Vector3[], radius(k)
  const n = pts.length, P = [], N = [], ix = [], up = new THREE.Vector3(.13, .2, .97).normalize();
  for (let i = 0; i < n; i++) {
    const t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), a = new THREE.Vector3().crossVectors(t, up).normalize(), b = new THREE.Vector3().crossVectors(a, t), r = radius(i / (n - 1));
    for (let s = 0; s <= sides; s++) { const w = s / sides * Math.PI * 2, v = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)); P.push(pts[i].x + v.x * r, pts[i].y + v.y * r, pts[i].z + v.z * r); N.push(v.x, v.y, v.z); }
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < sides; s++) { const a = i * (sides + 1) + s, b = a + sides + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(ix); return g;
}
const RED = '#d9452c', CAP = '#2a2530', STONE = '#cfc3b0', BARK = '#5a463f', BARK2 = '#6d5552';

// a beam whose ends sweep upward and are cut on the slant, like the drawn one
function beam(len, h, d, lift, slant, y) {
  const g = new THREE.BoxGeometry(1, 1, 1, 36, 1, 1), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const u = P.getX(i) * 2, v = P.getY(i) + .5, k = Math.abs(u); P.setXYZ(i, u * (len / 2 - slant * (1 - v)), y + v * h * (1 + .12 * k * k) + lift * Math.pow(k, 2.6), P.getZ(i) * d); }
  const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
function gate(S) {
  for (const s of [-1, 1]) {
    const a = new THREE.Vector3(s * 2.47, -.2, 0), b = new THREE.Vector3(s * 2.17, 6.35, 0), at = k => a.clone().lerp(b, k);
    S.add(tube([0, .25, .5, .75, 1].map(at), k => mix(.40, .34, k), 18), RED, 0);
    S.add(tube([at(0), at(.075), at(.15)], () => .46, 18), CAP, 3); S.add(new THREE.CylinderGeometry(.455, .455, .02, 18), CAP, 3, { at: M(at(.152).x, at(.152).y, 0) });
    S.add(new THREE.CylinderGeometry(.62, .74, .34, 18), STONE, 3, { at: M(s * 2.48, .02, 0), id: 2 });
    S.add(new THREE.CylinderGeometry(.47, .42, .2, 18), CAP, 3, { at: M(b.x, 6.18, 0) });
    for (const t of [-1, 1]) S.add(new THREE.BoxGeometry(.34, .15, .62), CAP, 3, { at: M(s * 2.2 + t * .5, 5.47, 0, 0, 0, t * -.12) });       // wedges that lock the tie beam
  }
  S.add(new THREE.BoxGeometry(7.75, .58, .36), RED, 0, { at: M(0, 5.1, 0) });
  S.add(new THREE.BoxGeometry(.62, .95, .30), RED, 0, { at: M(0, 5.8, 0) });
  S.add(new THREE.BoxGeometry(.98, 1.1, .16), CAP, 3, { at: M(0, 5.82, .27, .08), id: 3 }); S.add(new THREE.BoxGeometry(.72, .84, .17), '#e2b04a', 3, { at: M(0, 5.82, .285, .08), id: 4 });
  S.add(beam(9.0, .50, .66, .50, .34, 6.24), RED, 0); S.add(beam(9.55, .30, .94, .56, .2, 6.72), RED, 0, { id: 2 }); S.add(beam(9.85, .17, 1.16, .60, .10, 7.04), CAP, 3, { id: 3 });
  // the sacred rope with its paper streamers: hung last
  const cat = u => new THREE.Vector3(u * 2.22, 4.72 - .50 * (1 - u * u), .30 + .06 * (1 - u * u)), pts = Array.from({ length: 27 }, (_, i) => cat(i / 13 - 1)), sw = (x, y) => clamp((4.7 - y) * .5);
  S.add(tube(pts, k => .07 + .15 * Math.pow(Math.sin(k * Math.PI), .7), 9), '#e6cf95', 3, { grow: 2, sway: sw, id: 5, part: 1 });
  for (const s of [-1, 1]) { const e = cat(s * .985); for (let i = 0; i < 3; i++) S.add(new THREE.ConeGeometry(.085 - i * .012, .52, 7), '#e6cf95', 3, { at: M(e.x + (i - 1) * .10, e.y - .36, e.z + .04, 0, 0, (i - 1) * .16), grow: 2, sway: sw, id: 5, part: 1 }); }
  // the bell on the rope
  { const y = 3.86, z = .42, o = { grow: 2, sway: sw, part: 1 }; S.add(new THREE.SphereGeometry(.28, 20, 14), '#e2b04a', 3, { ...o, at: M(0, y, z), id: 14 }); S.add(new THREE.TorusGeometry(.283, .026, 6, 28), '#b98230', 3, { ...o, at: M(0, y + .01, z, Math.PI / 2), id: 15 }); S.add(new THREE.BoxGeometry(.045, .19, .05), CAP, 3, { ...o, at: M(0, y - .15, z + .245, .5), id: 16 }); S.add(new THREE.SphereGeometry(.048, 8, 6), CAP, 3, { ...o, at: M(0, y - .05, z + .270), id: 16 }); S.add(new THREE.TorusGeometry(.06, .02, 6, 12), '#b98230', 3, { ...o, at: M(0, y + .31, z), id: 15 }); }
  for (const u of [-.62, -.21, .21, .62]) {
    const c = cat(u), w = .30, v = []; let x = 0, y = -.15;
    for (let i = 0; i < 4; i++) { const nx = (i % 2 ? -1 : 1) * .10, y2 = y - .21; v.push(...[[x + nx - w / 2, y], [x + nx + w / 2, y], [x + nx + w / 2, y2], [x + nx - w / 2, y], [x + nx + w / 2, y2], [x + nx - w / 2, y2]].flatMap(q => [c.x + q[0], c.y + q[1], c.z + .10 + i * .012])); y = y2 + .02; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); S.add(g, '#fffaf0', 3, { grow: 2, sway: sw, id: 6, part: 1 });
  }
}
// two stone foxes, messengers of the shrine, one on each side of the path
export const FOX = [[-3.75, 2.1], [3.55, 2.0]];
function fox(S, i) {
  const [x, z] = FOX[i], y = ground(x, z) - .12, turn = M(x, y, z, 0, i ? -.30 : .30), W = '#efe6d6', put = (g, c, at, id = 13, part = 0) => S.add(g, c, 3, { at: turn.clone().multiply(at), id, part }), egg = (a, b, c) => new THREE.SphereGeometry(1, 16, 12).applyMatrix4(new THREE.Matrix4().makeScale(a, b, c));
  put(new THREE.BoxGeometry(.98, .34, 1.12), STONE, M(0, .10, 0), 9); put(new THREE.BoxGeometry(.78, .30, .92), STONE, M(0, .42, 0), 10); put(new THREE.BoxGeometry(.88, .09, 1.02), STONE, M(0, .61, 0), 9); const b = .655;
  put(egg(.235, .40, .27), W, M(0, b + .38, -.10, .22)); put(egg(.185, .30, .19), W, M(0, b + .56, .08, -.12)); for (const s of [-1, 1]) { put(egg(.13, .20, .24), W, M(s * .17, b + .18, -.08)); put(new THREE.CylinderGeometry(.062, .052, .50, 10), W, M(s * .095, b + .26, .22, -.10)); put(egg(.072, .05, .11), W, M(s * .095, b + .045, .27)); put(egg(.075, .05, .13), W, M(s * .20, b + .045, .15)); }
  put(tube([V(0, .10, -.30), V(.03, .20, -.50), V(.05, .50, -.60), V(.02, .84, -.54), V(-.03, 1.10, -.40), V(-.05, 1.26, -.34)], k => .045 + .13 * Math.sin(Math.PI * Math.pow(k, .8)), 12), W, M(0, b, 0));
  put(new THREE.ConeGeometry(.24, .30, 14, 1, true), '#d9452c', M(0, b + .72, .11, -.22), 15); put(new THREE.TorusGeometry(.125, .030, 6, 16), '#d9452c', M(0, b + .84, .07, Math.PI / 2 - .2), 16); put(new THREE.SphereGeometry(.036, 8, 6), '#e2b04a', M(0, b + .74, .30), 14);
  const h = 2 + i, H = b + .98; put(egg(.175, .155, .17), W, M(0, H, .10), 14, h); put(new THREE.ConeGeometry(.098, .27, 12), W, M(0, H - .045, .32, Math.PI / 2 + .10), 14, h); put(egg(.026, .022, .022), CAP, M(0, H - .035, .455), 16, h);
  for (const s of [-1, 1]) { put(new THREE.ConeGeometry(.072, .24, 8), W, M(s * .105, H + .20, .06, -.05, 0, -s * .16), 13, h); put(new THREE.ConeGeometry(.040, .15, 6), '#d9452c', M(s * .103, H + .185, .098, -.05, 0, -s * .16), 15, h); put(new THREE.BoxGeometry(.075, .017, .02), CAP, M(s * .082, H + .035, .238, 0, s * .45, s * .42), 16, h); }
}
export function lantern(S, x, z, ry, on = ground, part = 0) {
  const y = on(x, z) - .05, o = { id: 7 }, put = (g, yy, c = STONE, k = 3, e = {}) => { g.applyMatrix4(M(x, y + yy, z, 0, ry)); S.add(g, c, k, { ...o, ...e }); };
  put(new THREE.CylinderGeometry(.42, .5, .22, 6), .11); put(new THREE.CylinderGeometry(.15, .19, 1.05, 10), .72); put(new THREE.CylinderGeometry(.40, .22, .2, 6), 1.32);
  put(new THREE.CylinderGeometry(.27, .27, .42, 6), 1.62); put(new THREE.BoxGeometry(.26, .28, .60), 1.62, '#ffc45e', 3, { id: 8, sway: -1, part });
  put(new THREE.CylinderGeometry(.10, .56, .34, 6), 2.0); put(new THREE.SphereGeometry(.12, 8, 6), 2.24);
}
function steps(S) {
  const r = seeded(77);
  for (let z = 1.9, i = 0; z < 17; z += .82, i++) {
    const x = pathX(z), a = Math.atan2(pathX(z + .5) - pathX(z - .5), 1), g = new THREE.BoxGeometry(2.9 + r() * .5, .5, .92, 5, 1, 2), P = g.attributes.position;
    for (let k = 0; k < P.count; k++) { P.setX(k, P.getX(k) + (h2(P.getX(k) * 3 + i, P.getZ(k)) - .5) * .10); P.setZ(k, P.getZ(k) + (h2(i, P.getX(k) * 5) - .5) * .12); }
    g.computeVertexNormals(); S.add(g, i % 3 ? '#d8ccb8' : '#c8bba9', 3, { at: M(x + (r() - .5) * .12, pathY(z) - .17, z, 0, a * .6, (r() - .5) * .02), id: 9 + i % 2 });
  }
}

// ---- trees. Foliage and flowers are little printed cards: kind 0 pine, 1 blossom, 2 grass, 3 shrub
export class Cards { constructor() { this.a = []; this.b = []; this.n = 0; } add(p, dir, size, kind, grow, rnd) { this.a.push(p.x, p.y, p.z, size); this.b.push(dir.x, dir.y, dir.z, kind + Math.min(.99, rnd) * .9 + grow * 10); this.n++; } }
export function V(x, y, z) { return new THREE.Vector3(x, y, z); }
export function pine(S, C, x, z, h, lean, r, on = ground) {
  const y = on(x, z) - .3, pts = [], n = 9, a0 = r() * 6;
  for (let i = 0; i <= n; i++) { const k = i / n; pts.push(V(x + lean * k * h * .5 + Math.sin(k * 5 + a0) * .13 * h * k, y + h * (k * .92), z + Math.cos(k * 4 + a0) * .10 * h * k)); }
  S.add(tube(pts, k => h * mix(.055, .014, k), 7), BARK, 2, { id: 11 });
  const pads = [[pts[n].clone().add(V(0, .06 * h, 0)), .24 * h]];
  for (let i = 0; i < 6; i++) { const k = .42 + i * .095, o = pts[Math.round(k * n)], w = a0 + i * 2.3, l = h * mix(.46, .20, i / 6), e = o.clone().add(V(Math.cos(w) * l, h * .05, Math.sin(w) * l * .8));
    S.add(tube([o, o.clone().lerp(e, .5).add(V(0, -.03 * h, 0)), e], k2 => h * mix(.018, .006, k2), 5), BARK, 2, { id: 11 }); pads.push([e, h * mix(.23, .17, r())]); }
  for (const [c, R] of pads) for (let i = 0; i < 30; i++) { const u = r() * 6.283, v = Math.pow(r(), .6), s = Math.sqrt(1 - v * v * .75) * (.55 + .45 * r()), d = V(Math.cos(u) * s, v * .42 - .04, Math.sin(u) * s); C.add(c.clone().addScaledVector(d, R), V(d.x * .8, .35 + d.y * 1.6, d.z * .8).normalize(), R * .62, 0, 0, r()); }
}
export function cherry(S, C, x, z, h, lean, r, g0 = 0, on = ground, lush = false) {
  const y = on(x, z) - .4;
  const limb = (o, dir, len, rad, lvl, t0) => {
    const n = 6, pts = [o.clone()], d = dir.clone(); let p = o.clone();
    for (let i = 0; i < n; i++) { d.add(V((r() - .5) * .42, (r() - .5) * .30 + (lvl > 1 ? -.05 : .05), (r() - .5) * .42)).normalize(); p = p.clone().addScaledVector(d, len / n); pts.push(p); }
    const t1 = t0 + .22; let k = 0; const geo = tube(pts, q => rad * mix(1, .52, q), lvl ? 6 : 10), A = geo.attributes.position, ring = (lvl ? 6 : 10) + 1;
    const G = new Float32Array(A.count); for (let i = 0; i < A.count; i++) G[i] = mix(t0, t1, Math.floor(i / ring) / n);
    // growth travels with the vertex: stash it, then read it back in order once the shape is unindexed
    const order = Array.from(geo.index.array, i => G[i]); S.add(geo, BARK2, 3, { grow: () => 1 + g0 + order[k++] * .8, id: 12 });
    if (lvl < 3) { const m = lvl ? 3 : 4; for (let i = 0; i < m; i++) { const q = pts[Math.min(n, Math.round(mix(lvl ? 2.2 : 3.4, n, (i + 1) / m)))], w = i * 2.4 + r() * 1.4, e = d.clone().multiplyScalar(.62).add(V(Math.cos(w) * .85, .22 + r() * .25, Math.sin(w) * .7)).normalize(); limb(q, e, len * mix(.62, .80, r()), rad * .52, lvl + 1, t1); } }
    if (lush && lvl > 1) {                           // clouds of blossom: every spray is round, light on top and shaded below
      const c = pts[4]; for (let i = 1; i <= n; i++) for (let j = 0; j < 4; j++) { const o2 = V(r() - .5, r() - .42, r() - .5).multiplyScalar(h * .135), p2 = pts[i].clone().add(o2), d2 = p2.clone().sub(c).multiplyScalar(2.2 / h).add(o2.multiplyScalar(5 / h)); C.add(p2, d2.add(V(0, .12, .10)).normalize(), h * mix(.030, .058, r()), 1, 1, r()); }
    } else if (lvl > 1) for (let i = 1; i <= n; i++) for (let j = 0; j < 2; j++) { const o2 = V(r() - .5, r() - .35, r() - .5); C.add(pts[i].clone().addScaledVector(o2, h * .10), o2.clone().add(V(0, .45, 0)).normalize(), h * mix(.048, .080, r()), 1, 1, r()); }
  };
  limb(V(x, y, z), V(lean, 1, .12).normalize(), h * .42, h * .046, 0, 0);
}
function undergrowth(C, r) {
  for (let i = 0; i < 1900; i++) {
    const x = mix(-19, 12, r()), z = mix(-6, 16, r()), y = ground(x, z); if (y < -6.5) continue;
    const e = .35, sl = Math.hypot(ground(x + e, z) - ground(x - e, z), ground(x, z + e) - ground(x, z - e)) / (2 * e); if (sl > 1.1) continue;
    if (FOX.some(([u, v]) => Math.hypot(x - u, z - v) < .95)) continue;
    const d = z > .5 ? Math.abs(x - pathX(z)) : 9; if (d < 1.75 || (Math.abs(x) < 3.4 && Math.abs(z) < 1.6)) continue;
    const patch = vn(x * .35 + 50, z * .35), shrub = patch > .60 && d > 2.4 && Math.hypot(x, z) > 4;
    if (shrub) { const s = mix(.5, .95, r()); for (let k = 0; k < 2; k++) C.add(V(x + (r() - .5) * .7, y + s * .42, z + (r() - .5) * .5), V(r() - .5, .8, .5 + r() * .3).normalize(), s, 3, 0, r()); }
    else if (r() < .6) { const t = r(), s = mix(.13, .40, t * t) * mix(.75, 1.15, vn(x * .8, z * .8 + 20)); C.add(V(x, y + s * .55, z), V(0, .8, .6), s, 2, 0, r()); if (vn(x * .6 + 70, z * .6) > .56 && r() < .5) C.add(V(x + r() * .4, y + .10 + r() * .22, z + .15), V(0, .9, .4), mix(.07, .15, r()), 1, 1, r()); }
  }
}

export function build(light = 1) {
  const S = new Solids(), C = new Cards(), r = seeded(2024);
  gate(S); steps(S); lantern(S, -2.75, 4.3, .2, ground, 4); lantern(S, 2.15, 4.3, -.1, ground, 5); fox(S, 0); fox(S, 1);
  pine(S, C, -11.2, -1.4, 4.0, -.12, r); pine(S, C, -7.6, -.6, 3.1, .25, r); pine(S, C, -13.6, 2.5, 3.2, -.3, r); pine(S, C, 12.6, 0, 3.6, .3, r); pine(S, C, -18.6, 0, 3.6, -.2, r); pine(S, C, 9.6, 4.2, 2.6, .5, r);
  cherry(S, C, 8.0, -.8, 10.2, .10, seeded(5), 0, ground, true); cherry(S, C, -7.0, -3.0, 6.4, -.14, seeded(31), .25, ground, true);
  undergrowth(C, r);
  return { solids: S.build(), cards: C, terrain: terrain(light) };
}

// ---- the small printed cards, drawn once: r ink, g light, b spare, a shape
export function atlas(maple) {
  const N = 256, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N * 2; return c; }, A = mk(), B = mk(), a = A.getContext('2d'), b = B.getContext('2d'), r = seeded(9);
  b.fillStyle = '#080'; b.fillRect(0, 0, N * 2, N * 2);
  const cell = (i, f) => { for (const c of [a, b]) { c.save(); c.translate((i % 2) * N + N / 2, (i >> 1) * N + N / 2); c.beginPath(); c.rect(-N / 2 + 5, -N / 2 + 5, N - 10, N - 10); c.clip(); c.lineCap = c.lineJoin = 'round'; } f(); a.restore(); b.restore(); };
  const blob = (c, x, y, R, n, jag) => { c.beginPath(); for (let i = 0; i <= n; i++) { const w = i / n * 6.2832, k = R * (1 - jag * (i % 2)); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(w) * k, y + Math.sin(w) * k); } c.closePath(); };
  cell(0, () => {                               // pine: fans of needles over a dark heart
    for (const [x, y, s] of [[-48, 26, .8], [50, 24, .8], [0, 8, 1.05], [-24, -22, .75], [30, -20, .75]]) for (let i = 0; i < 34; i++) {
      const w = -Math.PI * (.5 + (i / 33 - .5) * 1.5) + (r() - .5) * .1, l = s * (54 + 20 * r()), x2 = x + Math.cos(w) * l, y2 = y + Math.sin(w) * l;
      a.strokeStyle = '#fff'; a.lineWidth = 7; a.beginPath(); a.moveTo(x, y); a.lineTo(x2, y2); a.stroke();
      b.strokeStyle = i % 3 ? '#f20' : `rgb(30,${150 + 90 * r() | 0},0)`; b.lineWidth = i % 3 ? 3.4 : 3; b.beginPath(); b.moveTo(x, y); b.lineTo(x2, y2); b.stroke(); }
  });
  if (maple) cell(1, () => {                    // maple: overlapping pointed leaves
    for (let n = 0; n < 24; n++) { const w = r() * 6.28, q = Math.sqrt(r()) * 82, x = Math.cos(w) * q, y = Math.sin(w) * q, R = 24 + 13 * r(), o = r() * 6.28;
      for (const [c, st] of [[a, '#fff'], [b, `rgb(0,${95 + 150 * r() | 0},0)`]]) { c.beginPath(); for (let i = 0; i <= 14; i++) { const v = o + (i / 14 - .5) * 5.2, k = R * (i % 2 ? .42 : 1 - .38 * Math.abs(i / 14 - .5) * 2); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(v) * k, y + Math.sin(v) * k); } c.closePath(); c.fillStyle = st; c.fill(); if (c === b) { c.strokeStyle = 'rgb(170,60,0)'; c.lineWidth = 2.4; c.stroke(); } } }
  });
  else cell(1, () => {                               // blossom: a loose handful of five-petalled flowers
    const F = [[0, 0, 40], [-52, -26, 34], [48, -34, 35], [-38, 44, 34], [44, 42, 36], [0, -68, 29], [-80, 22, 25], [84, 8, 25], [4, 82, 25]];
    for (const [x, y, R] of F) { const o = r() * 6; for (let i = 0; i < 5; i++) { const w = o + i * 1.2566, px = x + Math.cos(w) * R * .56, py = y + Math.sin(w) * R * .56;
      a.fillStyle = '#fff'; a.beginPath(); a.arc(px, py, R * .47, 0, 7); a.fill(); b.fillStyle = `rgb(0,${185 + 60 * r() | 0},0)`; b.strokeStyle = 'rgb(150,120,0)'; b.lineWidth = 2.6; b.beginPath(); b.arc(px, py, R * .45, 0, 7); b.fill(); b.stroke(); }
      b.fillStyle = 'rgb(20,70,255)'; b.beginPath(); b.arc(x, y, R * .20, 0, 7); b.fill(); for (let i = 0; i < 8; i++) { const w = i * .785; b.strokeStyle = 'rgb(120,60,200)'; b.lineWidth = 1.8; b.beginPath(); b.moveTo(x, y); b.lineTo(x + Math.cos(w) * R * .42, y + Math.sin(w) * R * .42); b.stroke(); } }
  });
  cell(2, () => { for (let i = 0; i < 26; i++) { const x = (r() - .5) * 90, w = x * 1.25 + (r() - .5) * 70, h = 110 + 110 * r(), y = 122; for (const [c, st, l] of [[a, '#fff', 12], [b, i % 3 ? `rgb(20,${130 + 120 * r() | 0},0)` : 'rgb(235,40,0)', i % 3 ? 9 : 4]]) { c.strokeStyle = st; c.lineWidth = l; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w * .15, y - h * .7, x + w * .55, y - h); c.stroke(); } } });
  cell(3, () => { for (let i = 0; i < 46; i++) { const w = r() * 6.28, q = Math.sqrt(r()) * 78, x = Math.cos(w) * q, y = Math.sin(w) * q * .82, R = 20 + 13 * r(); a.fillStyle = '#fff'; blob(a, x, y, R + 2, 14, .16); a.fill(); b.fillStyle = `rgb(${y > 20 ? 70 : 0},${215 - (y + 80) * .75 + 30 * r() | 0},0)`; b.strokeStyle = 'rgb(230,60,0)'; b.lineWidth = 2.6; blob(b, x, y, R, 14, .16); b.fill(); b.stroke(); } });
  const p = a.getImageData(0, 0, N * 2, N * 2).data, q = b.getImageData(0, 0, N * 2, N * 2).data, d = new Uint8Array(q); for (let i = 3; i < d.length; i += 4) d[i] = p[i];
  const t = new THREE.DataTexture(d, N * 2, N * 2); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
