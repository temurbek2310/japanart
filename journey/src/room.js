// The room you start from: paper doors on a night garden, tatami, a lamp, a sleeping house, and the print hanging alive in its alcove.
// Metres. The print hangs at z = 0 and has the window's own shape, so walking up to it ends exactly on the full-screen picture.
import * as THREE from 'three';
import { common } from './shaders.js';
import { makePetals, ALL } from './petals.js';
import { CUPS, makePlay, panels, PART, PARTS, shelf } from './play.js';
import { catMesh, catShadow, doorShadow, garden, random } from './roomart.js';

const FOV = 44, TAN = Math.tan(FOV / 2 * Math.PI / 180), ZB = .8, ZD = 7.2, EYE = 1.62;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
// what things are made of
const M = { dark: 1, board: 2, tatami: 3, wall: 4, shoji: 5, lacquer: 6, lamp: 7, cloth: 8, glaze: 9, brocade: 10, cat: 11, bark: 12, red: 13, stone: 14, gold: 15, gravel: 16, print: 17, moon: 18, ceil: 19, brass: 20, chochin: 21, white: 22, petal: 23, iron: 24, cup: 25, tea: 26, bloom: 27, leaf: 28, view: 29 };
const SEED = +(location.hash.match(/seed=(\d+)/)?.[1] || 1 + Math.floor(Math.random() * 1e6)), SIDE = SEED % 3 ? 1 : -1;      // every visit has its own shadows and leaves, and the cat its own place
export const doors = k => ss(.05, .40, k);

function plan(asp) {
  const w = Math.min(3.5, 2.15 * asp), h = w / asp, up = clamp((1.25 - asp) / .6), A = w / 2 + .42;       // up: 1 on an upright phone
  return { asp, w, h, up, A, B: A + 1.8, Wd: mix(1.06, .92, up), end: h / 2 / TAN, back: mix(4.5, 4.9, up), lamp: [-A * .92, .47, mix(2.5, 2.2, up)], cat: [SIDE * mix(1.10, .50, up), 0, 5.0], table: [0, 3.35, mix(.68, .44, up), .40], win: [-A - .92, 1.60, .70], lan: mix(2.45, .53, up), lanY: mix(2.02, 2.56, up), vase: [A - .27, .15, .42] };
}

function build(P) {
  P.lan = Math.min(P.lan, Math.max(P.Wd * .5, (P.back - mix(.55, 1, P.up)) * TAN * P.asp - .30));      // the lanterns always hang inside the picture
  const V = [], N = [], Q = [], K = []; const { A, B, Wd, w, h, up } = P;
  const tri = (a, b, c, n, q, k) => { V.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { N.push(...(n[i] || n[0])); Q.push(...q[i]); K.push(...k); } };
  const face = (a, b, c, d, n, q, k) => { tri(a, b, c, [n], [q[0], q[1], q[2]], k); tri(a, c, d, [n], [q[0], q[2], q[3]], k); };
  let seed = 0, part = 0; const kind = (m, door = 0, sway = 0) => [m, (seed = (seed + .377) % 1), door, sway || part], as = (n, f) => { part = n; f(); part = 0; };       // as: everything made inside f moves together
  // a box; the grain (first local coordinate) always runs along its longest side
  const box = (x, y, z, sx, sy, sz, m, door = 0) => {
    const k = kind(m, door), H = [sx / 2, sy / 2, sz / 2], C = [x, y, z], g = H.indexOf(Math.max(...H)), o = [g, (g + 1) % 3, (g + 2) % 3];
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, n = [0, 0, 0]; n[ax] = s;
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = [0, 0, 0]; p[ax] = s * H[ax]; p[u] = a * H[u]; p[v] = b * H[v]; return p; }); if (s < 0) c.reverse();
      face(...c.map(p => p.map((q, i) => q + C[i])), n, c.map(p => o.map(i => p[i])), k);
    }
  };
  const lathe = (x, y, z, prof, m, seg = 20, turn = 0, squash = 1) => {      // prof: [radius, height]...
    const k = kind(m), at = (i, a) => [x + prof[i][0] * Math.cos(a), y + prof[i][1], z + prof[i][0] * Math.sin(a) * squash], L = prof.length;
    const nr = i => { const p = prof[Math.max(0, i - 1)], q = prof[Math.min(L - 1, i + 1)], a = q[1] - p[1], b = p[0] - q[0], l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
    for (let i = 0; i < L - 1; i++) for (let s = 0; s < seg; s++) {
      const a = turn + s / seg * 6.28319, b = turn + (s + 1) / seg * 6.28319, flat = seg < 7, e = (j, t) => { const [r, v] = flat ? (() => { const d = prof[i + 1][1] - prof[i][1], f = prof[i][0] - prof[i + 1][0], l = Math.hypot(d, f) || 1; return [d / l, f / l]; })() : nr(j), T = flat ? (a + b) / 2 : t; return [r * Math.cos(T), v, r * Math.sin(T)]; }, q = (j, t) => [t * .2, prof[j][1], prof[j][0]];
      const p = [at(i, a), at(i + 1, a), at(i + 1, b), at(i, b)], n = [e(i, a), e(i + 1, a), e(i + 1, b), e(i, b)], r = [q(i, a), q(i + 1, a), q(i + 1, b), q(i, b)];
      tri(p[0], p[1], p[2], [n[0], n[1], n[2]], [r[0], r[1], r[2]], k); tri(p[0], p[2], p[3], [n[0], n[2], n[3]], [r[0], r[2], r[3]], k);
    }
  };
  const ball = (x, y, z, rx, ry, rz, m, sway = 0) => { const k = kind(m, 0, sway), S = 16, R = 10, p = (i, j) => { const a = i / S * 6.28319, b = j / R * Math.PI; return [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; };
    for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const c = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], P3 = c.map(q => [x + q[0] * rx, y + q[1] * ry, z + q[2] * rz]), n = c.map(q => { const v = [q[0] / rx, q[1] / ry, q[2] / rz], l = Math.hypot(...v); return v.map(t => t / l); }), q = c.map(u => [u[0] * rx, u[1] * ry, u[2] * rz]); tri(P3[0], P3[1], P3[2], [n[0], n[1], n[2]], [q[0], q[1], q[2]], k); tri(P3[0], P3[2], P3[3], [n[0], n[2], n[3]], [q[0], q[2], q[3]], k); } };
  // a zabuton: square, plump, drawn in at the middle by a knot, a tassel at every corner
  const cushion = (x, z, a, h, yaw, plain) => { const N = 18, c = Math.cos(yaw), s = Math.sin(yaw), k = kind(M.cloth), S = i => Math.sin((i / N - .5) * Math.PI), at = (u, v) => { const w = 1 - .055 * (1 - v * v) * u * u, q = 1 - .055 * (1 - u * u) * v * v, X = u * a * w, Z = v * a * q; return [x + X * c + Z * s, .012 + h * Math.pow(Math.max(0, (1 - u ** 4) * (1 - v ** 4)), .42) * (1 - (plain ? 0 : .30) * Math.exp(-(u * u + v * v) * 26)), z - X * s + Z * c]; };
    const nr = (u, v) => { const e = .02, l = Math.max(-1, u - e), r = Math.min(1, u + e), t = Math.max(-1, v - e), b = Math.min(1, v + e), A = at(l, v), B = at(r, v), C = at(u, t), D = at(u, b), p = [0, 1, 2].map(i => B[i] - A[i]), q = [0, 1, 2].map(i => D[i] - C[i]), n = [q[1] * p[2] - q[2] * p[1], q[2] * p[0] - q[0] * p[2], q[0] * p[1] - q[1] * p[0]], m = Math.hypot(...n) || 1; return n.map(t => t / m); };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = [[i, j + 1], [i + 1, j + 1], [i + 1, j], [i, j]].map(t => t.map(S)), p = q.map(t => at(...t)), n = q.map(t => nr(...t)), l = q.map(t => [t[0] * .3, 0, t[1] * .3]); tri(p[0], p[1], p[2], [n[0], n[1], n[2]], [l[0], l[1], l[2]], k); tri(p[0], p[2], p[3], [n[0], n[2], n[3]], [l[0], l[2], l[3]], k); }
    for (const u of [-1, 1]) for (const v of [-1, 1]) { const [X, , Z] = at(u * .97, v * .97), dx = (X - x) * .24, dz = (Z - z) * .24; tube([[X, .020, Z], [X + dx * .5, .016, Z + dz * .5], [X + dx, .010, Z + dz]], t => t < .28 ? .009 : .006 + .008 * t, M.red, 0, 6); }
    if (!plain) { const y = at(0, 0)[1]; for (const t of [.6, 2.2]) tube([[x - Math.cos(t) * .030, y + .012, z - Math.sin(t) * .030], [x, y + .006, z], [x + Math.cos(t) * .030, y + .012, z + Math.sin(t) * .030]], .0045, M.red, 0, 6); } };
  const tube = (pts, r, m, sway = 0, seg = 7) => { const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = pts.length * 5, F = curve.computeFrenetFrames(n), k0 = kind(m), at = (i, a) => { const c = curve.getPointAt(i / n), d = F.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[i], Math.sin(a)), R = typeof r === 'function' ? r(i / n) : r; return [c.addScaledVector(d, R).toArray(), d.toArray(), [i / n, a * .1, R]]; };
    for (let i = 0; i < n; i++) for (let s = 0; s < seg; s++) { const a = s / seg * 6.28319, b = (s + 1) / seg * 6.28319, p = [at(i, a), at(i + 1, a), at(i + 1, b), at(i, b)], k = sway ? [k0[0], k0[1], 0, sway * i / n] : k0; tri(p[0][0], p[1][0], p[2][0], p.slice(0, 3).map(q => q[1]), p.slice(0, 3).map(q => q[2]), k); tri(p[0][0], p[2][0], p[3][0], [p[0][1], p[2][1], p[3][1]], [p[0][2], p[2][2], p[3][2]], k); } return curve; return curve; };
  const rnd = (s => () => ((s = s * 16807 % 2147483647) / 2147483647))(77);

  // ---- the shell
  const far = 7;
  face([-B, 0, ZD + .06], [B, 0, ZD + .06], [B, 0, ZB], [-B, 0, ZB], [0, 1, 0], [[-B, ZD, 0], [B, ZD, 0], [B, ZB, 0], [-B, ZB, 0]], kind(M.tatami));
  face([-B, 3.12, ZB - .8], [B, 3.12, ZB - .8], [B, 3.12, ZD], [-B, 3.12, ZD], [0, -1, 0], [[0, -B, 0], [0, B, 0], [8, B, 0], [8, -B, 0]], kind(M.ceil)); for (let z = 1.2; z < ZD; z += .62) box(0, 3.10, z, 2 * B, .035, .035, M.dark);
  // back wall left of the alcove, with the round window
  face([-B, 0, ZB], [-A, 0, ZB], [-A, 3.12, ZB], [-B, 3.12, ZB], [0, 0, 1], [[-B, 0, 0], [-A, 0, 0], [-A, 3.12, 0], [-B, 3.12, 0]], kind(M.wall));
  { const [x, y, r] = P.win, S = 48, k = kind(M.moon), k2 = kind(M.lacquer); for (let i = 0; i < S; i++) { const a = i / S * 6.28319, b = (i + 1) / S * 6.28319, p = (t, q, z) => [x + Math.cos(t) * q, y + Math.sin(t) * q, z], z = ZB + .012, z2 = ZB + .045; tri(p(0, 0, z), p(a, r, z), p(b, r, z), [[0, 0, 1]], [[0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(b) * r, Math.sin(b) * r, 0]], k);
      face(p(a, r, z2), p(a, r + .055, z2), p(b, r + .055, z2), p(b, r, z2), [0, 0, 1], [[a, 0, 0], [a, .05, 0], [b, .05, 0], [b, 0, 0]], k2); } }
  // the alcove: raised black-edged floor, natural post, the wall behind the print
  face([-A, .134, ZB], [A, .134, ZB], [A, .134, -.03], [-A, .134, -.03], [0, 1, 0], [[-A, ZB, 0], [A, ZB, 0], [A, 0, 0], [-A, 0, 0]], kind(M.board)); box(0, .071, ZB, 2 * A - .10, .146, .10, M.lacquer);
  face([-A, .14, -.03], [B, .14, -.03], [B, 3.12, -.03], [-A, 3.12, -.03], [0, 0, 1], [[-A, 0, 0], [B, 0, 0], [B, 3, 0], [-A, 3, 0]], kind(M.wall));
  face([-A, 0, ZB], [-A, 0, -.03], [-A, 3.12, -.03], [-A, 3.12, ZB], [1, 0, 0], [[0, 0, 0], [.8, 0, 0], [.8, 3, 0], [0, 3, 0]], kind(M.wall)); face([A + .02, .14, -.03], [A + .02, .14, ZB], [A + .02, 3.12, ZB], [A + .02, 3.12, -.03], [-1, 0, 0], [[0, 0, 0], [.8, 0, 0], [.8, 3, 0], [0, 3, 0]], kind(M.wall));
  face([B, .0, -.03], [B, .0, ZB], [B, 3.12, ZB], [B, 3.12, -.03], [-1, 0, 0], [[0, 0, 0], [.8, 0, 0], [.8, 3, 0], [0, 3, 0]], kind(M.wall));
  box(0, 2.98, ZB, 2 * B, .13, .11, M.dark); box(-A, 1.5, ZB + .01, .11, 3.1, .11, M.dark); lathe(A + .03, 0, ZB + .01, [[.085, 0], [.078, .5], [.083, 1.1], [.074, 1.7], [.08, 2.4], [.075, 3.12]], M.bark, 14);
  // staggered shelves: four small treasures, one for each place in the print
  { const a = A + .10, b = B, m = (a + b) / 2; box(m, .22, .40, b - a, .44, .78, M.dark); for (let i = 0; i < 2; i++) { box(mix(a, b, .25 + .5 * i), .22, .80, (b - a) / 2 - .05, .36, .02, M.gold); lathe(mix(a, b, .5 + (i ? .05 : -.05)), .22, .812, [[.018, -.018], [.018, .018]], M.brass, 10); }
    box(mix(a, b, .30), 1.18, .36, (b - a) * .60, .035, .46, M.board); box(mix(a, b, .70), 1.52, .36, (b - a) * .60, .035, .46, M.board); box(mix(a, b, .50), 1.35, .36, .03, .34, .40, M.dark);
    box(m, 2.36, .36, b - a, .42, .5, M.dark); for (let i = 0; i < 2; i++) box(mix(a, b, .25 + .5 * i), 2.36, .62, (b - a) / 2 - .05, .34, .02, M.gold);
    const T = mix(a, b, .24), t = 1.1975; part = PART.gate; for (const s of [-1, 1]) lathe(T + s * .09, t, .42, [[.013, 0], [.010, .24]], M.red, 8); box(T, t + .185, .42, .25, .017, .017, M.red); box(T, t + .245, .42, .31, .022, .028, M.red); box(T, t + .262, .42, .34, .014, .036, M.lacquer); part = 0;
    const X = mix(a, b, .70), y = 1.5375; for (let i = 0; i < 5; i++) { part = PART.tower + i; const s = 1 - i * .13, q = y + i * .077; box(X, q + .024, .42, .10 * s, .048, .10 * s, M.red); lathe(X, q + .046, .42, [[.105 * s, 0], [.055 * s, .032], [.02, .04]], M.lacquer, 4, .7854); } lathe(X, y + .41, .42, [[.006, 0], [.012, .02], [.004, .05], [.002, .12]], M.brass, 8); part = PART.stone;
    ball(mix(a, b, .30), .50, .44, .15, .10, .10, M.stone); ball(mix(a, b, .24), .55, .43, .07, .13, .07, M.stone); part = 0; box(mix(a, b, .28), .45, .44, .36, .022, .2, M.lacquer);
    // folded paper crane
    const c = [mix(a, b, .76), .53, .46], W = M.white, f = (...p) => { const q = p.map(v => [c[0] + v[0], c[1] + v[1], c[2] + v[2]]), e = [0, 1, 2].map(i => q[1][i] - q[0][i]), g = [0, 1, 2].map(i => q[2][i] - q[0][i]), n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], l = Math.hypot(...n); tri(...q, [n.map(v => v / l)], q, kind(W)); };
    // both sides of every fold are drawn; the wings are hinged along the body
    const g2 = (...p) => { const [e, h] = [1, 2].map(i => p[i].map((v, k) => v - p[0][k])), n = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]], l = Math.hypot(...n) / .0022, to = d => p.map(v => v.map((c, i) => c + d * n[i] / l)); f(...to(1)); f(...to(-1).reverse()); };
    for (const s of [-1, 1]) { part = s < 0 ? PART.wingL : PART.wingR; const w = (x, u) => [x, .012 + u * .150, s * u * .075]; g2(w(-.050, 0), w(.055, 0), w(.040, .55)); g2(w(-.050, 0), w(.040, .55), w(-.030, .58)); g2(w(-.030, .58), w(.040, .55), w(-.012, 1.12));
      part = PART.crane; f([.058, .012, 0], [-.058, .012, 0], [0, -.012, s * .030]); f([.058, .012, 0], [0, -.012, s * .030], [0, -.045, 0]); f([-.058, .012, 0], [0, -.045, 0], [0, -.012, s * .030]);
      f([.045, .010, s * .011], [.050, -.018, 0], [.138, .118, 0]); f([.045, .010, s * .011], [.138, .118, 0], [.052, .016, 0]); f([.128, .118, s * .006], [.140, .120, 0], [.188, .088, 0]); f([.128, .118, s * .006], [.128, .104, 0], [.188, .088, 0]);
      f([-.045, .010, s * .011], [-.050, -.018, 0], [-.172, .108, 0]); f([-.045, .010, s * .011], [-.172, .108, 0], [-.052, .016, 0]); } part = 0; }
  // side walls: gilded sliding doors painted with mountains
  for (const s of [-1, 1]) { const x = s * B, z0 = ZB, z1 = ZD, n = [-s, 0, 0]; const q = (a, b, y0, y1, m, d = 0) => { const p = [[x - s * d, y0, a], [x - s * d, y0, b], [x - s * d, y1, b], [x - s * d, y1, a]]; face(...(s < 0 ? p.reverse() : p), n, p.map(v => [v[2] + (s < 0 ? 40 : 0), v[1], 0]), kind(m)); };
    { const D = panels(ZB, ZD), y = 2.075, o0 = D[0][0], o1 = D[1][1]; q(z0, o0, 0, y, M.wall); q(o1, z1, 0, y, M.wall); q(z0, z1, y, 3.12, M.wall); q(o0, o1, 0, y, M.view); box(x + s * .02, .008, (o0 + o1) / 2, .20, .022, o1 - o0, M.dark); } for (let i = 0; i < 4; i++) { part = i < 2 ? (s < 0 ? PART.doorL : PART.doorR) + i : 0;      // the two nearest the print slide towards you, one in front of the other
      const a = mix(z0 + .1, z1 - .1, i / 4), b = mix(z0 + .1, z1 - .1, (i + 1) / 4), d = [.11, .07, .03, .07][i]; q(a + .03, b - .03, .06, 2.07, M.gold, d); for (const z of [a + .02, b - .02]) box(x - s * d, 1.05, z, .035, 2.06, .035, M.lacquer); for (const y of [.045, 2.05]) box(x - s * d, y, (a + b) / 2, .035, .035, b - a, M.lacquer); lathe(x - s * (d - .012), 1.0, i % 2 ? a + .16 : b - .16, [[.035, -.03], [.035, .03]], M.brass, 12); part = 0; }
    box(x - s * .07, 2.13, (z0 + z1) / 2, .15, .11, z1 - z0, M.dark); }
  // ---- the print: brocade mount, rods, cord
  const T = EYE + h / 2, F = EYE - h / 2, z = .03; face([-w / 2, F, .0], [w / 2, F, .0], [w / 2, T, .0], [-w / 2, T, .0], [0, 0, 1], [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], kind(M.print));
  const band = (x0, x1, y0, y1) => face([x0, y0, .0], [x1, y0, .0], [x1, y1, .0], [x0, y1, .0], [0, 0, 1], [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], kind(M.brocade));
  const e = mix(.13, .10, up); band(-w / 2 - e, w / 2 + e, T, T + .14); band(-w / 2 - e, w / 2 + e, F - .20, F); band(-w / 2 - e, -w / 2, F, T); band(w / 2, w / 2 + e, F, T);
  const rod = (y, r, knob) => { const l = w / 2 + e, k = [[0, -l - .075], [r * 1.5, -l - .07], [r * 1.5, -l - .015], [r, -l], [r, l], [r * 1.5, l + .015], [r * 1.5, l + .07], [0, l + .075]], v0 = V.length, n0 = N.length; lathe(0, 0, 0, knob ? k : [[0, -l], [r, -l], [r, l], [0, l]], M.lacquer, 12); for (const [arr, o, dy, dz] of [[V, v0, y, .02], [N, n0, 0, 0]]) for (let i = o; i < arr.length; i += 3) { const X = arr[i], Y = arr[i + 1], Z = arr[i + 2]; arr[i] = Y; arr[i + 1] = -X + dy; arr[i + 2] = Z + dz; } };
  rod(T + .15, .014, false); rod(F - .22, .026, true); tube([[-w * .22, T + .16, .02], [0, T + .30, .02], [w * .22, T + .16, .02]], .0095, M.red);
  // ---- things in the room
  { const [x, , zl] = P.lamp, s = .15, H = .72; box(x, .03, zl, .40, .05, .40, M.lacquer); for (const a of [-1, 1]) for (const b of [-1, 1]) box(x + a * s, .05 + H / 2, zl + b * s, .022, H, .022, M.lacquer); for (const y of [.20, .46, .74]) for (const a of [-1, 1]) { box(x, y, zl + a * s, 2 * s, .014, .014, M.lacquer); box(x + a * s, y, zl, .014, .014, 2 * s, M.lacquer); } box(x, .46, zl, 2 * s - .02, .52, 2 * s - .02, M.lamp); box(x, .78, zl, .36, .02, .36, M.lacquer); }
  { const [x, zt, a, b] = P.table; box(x, .335, zt, 2 * a, .045, 2 * b, M.lacquer); for (const i of [-1, 1]) for (const j of [-1, 1]) box(x + i * (a - .07), .16, zt + j * (b - .07), .055, .32, .055, M.lacquer);
    const y = .358, tx = x - .17, g = 1.12, pf = q => q.map(v => v.map(t => t * g)); part = PART.kettle;
    lathe(tx, y, zt, pf([[0, .004], [.066, .004], [.070, .008], [.064, .014], [.082, .022], [.103, .040], [.114, .062], [.115, .078], [.108, .096], [.092, .112], [.072, .122], [.060, .126], [.059, .131], [.056, .131]]), M.iron, 56);
    lathe(tx, y, zt, pf([[.0555, .130], [.054, .1345], [.040, .140], [.020, .1435], [.009, .1445], [.0075, .149], [.012, .153], [.0145, .158], [.0125, .163], [.006, .166], [0, .1665]]), M.iron, 40);
    tube([[.088, .066, 0], [.112, .070, 0], [.132, .082, 0], [.146, .101, 0], [.160, .114, 0], [.169, .118, 0]].map(q => [tx + q[0] * g, y + q[1] * g, zt]), u => g * (.021 - .0125 * Math.pow(u, .7)), M.iron, 0, 18);
    for (const s of [-1, 1]) { tube([[s * .070, .112, 0], [s * .078, .124, 0], [s * .080, .136, 0], [s * .072, .140, 0]].map(q => [tx + q[0] * g, y + q[1] * g, zt]), g * .0058, M.iron, 0, 12); }
    { const h = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * Math.PI; h.push([tx + Math.cos(t) * .080 * g * (1 + .10 * Math.sin(t)), y + g * (.130 + .118 * Math.pow(Math.sin(t), .8)), zt]); } tube(h, u => g * (.0050 + .0022 * Math.exp(-Math.pow((u - .5) / .2, 4))), M.iron, 0, 14); const w = h.slice(5, 10); tube(w, g * .0088, M.bark, 0, 14); part = 0; }
    lathe(tx, y + .0035, zt, [[.0, .0], [.098, .0], [.102, .003], [.098, .006], [0, .006]], M.dark, 40);
    part = PART.stream; lathe(0, 0, 0, [[.0058, 0], [.0046, .5], [.0066, 1]], M.tea, 12); part = 0;
    for (const [ci, [cx, cz]] of CUPS.entries()) { lathe(x + cx, y, zt + cz, [[0, 0], [.050, 0], [.066, .005], [.068, .008], [.060, .009], [.030, .006], [0, .006]], M.dark, 36); lathe(x + cx, y + .006, zt + cz, [[.020, 0], [.022, .006], [.031, .012], [.040, .024], [.0435, .044], [.0440, .062], [.0425, .0645], [.0405, .063], [.0395, .048], [.0375, .034], [.030, .022], [0, .018]], M.cup, 40); part = PART.tea + ci; lathe(x + cx, y + .006, zt + cz, [[.0394, .050], [0, .050]], M.tea, 32); part = 0; }
    box(x - a * .62, y + .003, zt + .08, .20, .006, .28, M.white); tube([[x - a * .62 + .16, y + .012, zt + .20], [x - a * .62 + .13, y + .014, zt - .08]], .006, M.bark); box(x - a * .62 - .0, y + .012, zt - .15, .10, .02, .07, M.lacquer);
    for (const s of [-1, 1]) cushion(x + s * (a + .36), zt, .29, .078, s * .06); cushion(P.cat[0], P.cat[2], .29, .072, .1, true); }
  { const [x, , zc] = P.cat, y = .072, C = catMesh(), s = SIDE; part = PART.cat; const k = kind(M.cat); for (const t of C.tris) tri(...t.map(i => { const v = C.V[i]; return [x + v[0] * s, y + v[1], zc + v[2]]; }), t.map(i => [C.N[i][0] * s, C.N[i][1], C.N[i][2]]), t.map(i => C.V[i]), k);
    const T0 = [[.02, .055, .135], [.075, .034, .195], [.155, .028, .215], [.235, .032, .185], [.285, .052, .125], [.292, .092, .085], [.268, .128, .080], [.240, .136, .098]].map(q => [x + q[0] * s, y + q[1], zc + q[2]]); tube(T0, u => u > .985 ? .001 : (.0235 - .0075 * u) * Math.min(1, Math.pow((1 - u) * 9, .5)), M.cat, 1, 18);
    const nk = [x, y + .322, zc - .066], ring = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * 6.28319; ring.push([nk[0] + Math.cos(a) * .0635, nk[1] + Math.sin(a) * .016, nk[2] + Math.sin(a) * .0625]); } tube(ring, .0062, M.red, 0, 10); ball(nk[0], nk[1] - .024, nk[2] - .070, .011, .011, .011, M.brass); part = 0; }
  // vase and a plum branch
  { const [x, y, zv] = P.vase, g = mix(1, .72, up), rr = random(SEED % 977 + 31), J = v => (rr() - .5) * 2 * v; lathe(x, y - .005, zv, [[0, 0], [.046, 0], [.050, .006], [.070, .028], [.090, .070], [.096, .108], [.088, .150], [.066, .195], [.042, .232], [.031, .262], [.030, .288], [.037, .310], [.047, .322], [.049, .327], [.045, .329], [.036, .318], [.027, .292]].map(q => q.map(v => v * g)), M.glaze, 44); part = PART.branch; P.blooms = [];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, frame = n => { const u = unit(cross(Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0], n)); return [u, cross(n, u)]; };
    // a small curved sheet: f(u across -1..1, v along 0..1) -> point
    const sheet = (f, nu, nv, m, lp) => { const k = kind(m), at = (i, j) => { const u = i / nu * 2 - 1, v = j / nv, e = .02, p = f(u, v), a = f(u + e, v), b = f(u, v + e), n = unit(cross([0, 1, 2].map(t => a[t] - p[t]), [0, 1, 2].map(t => b[t] - p[t]))); return [p, n, [u, v, lp]]; }; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; tri(q[0][0], q[1][0], q[2][0], [q[0][1], q[1][1], q[2][1]], [q[0][2], q[1][2], q[2][2]], k); tri(q[0][0], q[2][0], q[3][0], [q[0][1], q[2][1], q[3][1]], [q[0][2], q[2][2], q[3][2]], k); } };
    const thread = (q, w) => { const k = kind(M.white); for (let i = 0; i < 2; i++) for (const d of [[w, 0, 0], [0, w * .7, w * .7]]) { const [a, b] = [q[i], q[i + 1]], P4 = [[a, -1], [b, -1], [b, 1], [a, 1]].map(([v, e]) => v.map((t, j) => t + d[j] * e)); face(...P4, [0, .4, .9], P4, k); } }, tip = (c, w) => { const k = kind(M.brass), D = [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0]]; for (let i = 0; i < 4; i++) for (const z of [-1, 1]) { const n = [D[i], D[(i + 1) % 4], [0, 0, z]]; tri(...n.map(v => v.map((t, j) => c[j] + t * w)), n, n, k); } };
    const bloom = (c, n, s, open) => { P.blooms.push(c); const [a, b] = frame(n), t0 = rr() * 6; for (let i = 0; i < 5; i++) { const t = t0 + i * 1.2566, d = [0, 1, 2].map(q => a[q] * Math.cos(t) + b[q] * Math.sin(t)), e = [0, 1, 2].map(q => -a[q] * Math.sin(t) + b[q] * Math.cos(t)), lift = open + J(.12), tone = rr(); sheet((u, v) => { const w = .56 * Math.pow(Math.sin(Math.PI * Math.min(1, .06 + v * .80)), .75) * (v > .8 ? Math.sqrt(Math.max(0, 1 - Math.pow((v - .8) / .215, 2))) : 1), l = v * (1 - .07 * Math.exp(-u * u * 18) * v), h = lift * v * v + .20 * u * u * w - .10 * v * v * v; return [0, 1, 2].map(q => c[q] + s * (d[q] * l + e[q] * u * w + n[q] * h)); }, 4, 5, M.bloom, tone); } for (let i = 0; i < 9; i++) { const t = rr() * 6.3, l = s * mix(.25, .5, rr()), p = [0, 1, 2].map(q => c[q] + (a[q] * Math.cos(t) + b[q] * Math.sin(t)) * l * .6 + n[q] * l), z = [0, 1, 2].map(q => (c[q] + p[q]) / 2 + n[q] * l * .1); thread([c, z, p], s * .014); tip(p, s * .040); } };
    const bud = (c, s) => ball(...c, s * .42, s * .5, s * .42, M.bloom), leaf = (c, d, n0, s) => { d = unit(d); const e = unit(cross(d, n0)), n = cross(e, d), droop = mix(.15, .5, rr()), tone = rr(); sheet((u, v) => { const w = .24 * Math.pow(Math.sin(Math.PI * Math.pow(v, .78)), .9) * (1 + .05 * Math.sin(v * 46)), h = -droop * v * v + .55 * Math.abs(u) * w + .03 * Math.sin(v * 9 + u * 2); return [0, 1, 2].map(q => c[q] + s * (d[q] * v + e[q] * u * w + n[q] * h)); }, 4, 8, M.leaf, tone); };
    const pt = q => [x + q[0] * g, y + q[1] * g, zv + q[2] * g], lim = q => { q[0] = Math.max(q[0], x - .30 * g); return q; };
    const grow = (pts, r0, r1) => tube(pts, u => g * mix(r0, r1, u) * (1 + .13 * Math.sin(u * 37) * Math.sin(u * 17)), M.bark, 0, 10);
    const main = grow([[.0, .20, 0], [.012, .40, .012], [-.035, .56, .03], [.020, .72, .05], [.075, .85, .05], [.060, 1.02, .08], [.120, 1.17, .10], [.165, 1.33, .11]].map(pt), .0135, .0035), second = grow([[.0, .22, .0], [-.02, .40, .03], [-.075, .55, .07], [-.105, .70, .08], [-.17, .82, .10], [-.19, .95, .12]].map(pt).map(lim), .0095, .0025);
    const face1 = () => unit([J(.8), J(.55) + .15, .75 + rr() * .6]), sprig = (C, u, s) => { const p = C.getPointAt(u).toArray(), a = s * mix(.35, 1.1, rr()), L = g * mix(.11, .22, rr()), d = unit([Math.sin(a), Math.cos(a) * .9, J(.35) + .2]), P2 = [0, .35, .7, 1].map((t, i) => lim([0, 1, 2].map(q => p[q] + d[q] * L * t + (i ? J(.012) : 0) + (q === 1 ? .10 * L * t * t : 0)))), t = grow(P2, .0036, .0014), n = 3 + Math.floor(rr() * 3);
      for (let i = 0; i < n; i++) { const o = t.getPointAt(mix(.25, 1, (i + rr() * .5) / n)).toArray(), k = rr(); if (k < .50) { const N0 = face1(); bloom(o.map((v, q) => v + N0[q] * .006), N0, g * mix(.021, .029, rr()), mix(.15, .55, rr())); } else if (k < .68) bud(o.map((v, q) => v + (q === 1 ? .008 : 0)), g * .020); else for (let j = 0; j < 2; j++) leaf(o, [d[0] + J(1.1), d[1] * .6 + J(.6), .35 + J(.5)], unit([J(.4), .8, .6]), g * mix(.055, .095, rr())); } const e = t.getPointAt(1).toArray(); leaf(e, [d[0] + J(.4), d[1] + J(.3), .2], unit([J(.3), .5, .8]), g * mix(.05, .08, rr())); };
    for (const u of [.42, .50, .57, .64, .70, .77, .83, .89, .95, 1]) sprig(main, u, rr() < .5 ? -1 : 1); for (const u of [.5, .62, .74, .86, 1]) sprig(second, u, u > .8 ? 1 : -1); part = 0; }
  // ---- the doors
  const Hd = 2.15, pane = (cx, zp, d) => { const W = Wd, b = .045, y0 = .03, kick = .36; box(cx - W / 2 + b / 2, Hd / 2, zp, b, Hd - .04, .035, M.dark, d); box(cx + W / 2 - b / 2, Hd / 2, zp, b, Hd - .04, .035, M.dark, d); for (const y of [y0 + .03, kick, Hd - .05]) box(cx, y, zp, W - b, .055, .035, M.dark, d); box(cx, (kick + y0) / 2, zp - .004, W - b, kick - y0, .016, M.board, d);
    const x0 = cx - W / 2, x1 = cx + W / 2; face([x0, kick, zp], [x1, kick, zp], [x1, Hd, zp], [x0, Hd, zp], [0, 0, 1], [[x0, kick, 0], [x1, kick, 0], [x1, Hd, 0], [x0, Hd, 0]], kind(M.shoji, d)); };
  for (const s of [-1, 1]) { pane(s * Wd / 2, ZD + .05, s); pane(s * Wd * 1.5, ZD, 0); }
  box(0, .010, ZD + .02, 2 * B + 2, .030, .16, M.dark); box(0, Hd + .045, ZD + .02, 2 * far, .15, .18, M.dark); box(0, 2.76, ZD + .02, 2 * far, .10, .16, M.dark);
  { const y0 = Hd + .12, y1 = 2.71, W = 2 * Wd; face([-W, y0, ZD], [W, y0, ZD], [W, y1, ZD], [-W, y1, ZD], [0, 0, 1], [[-W, y0, 0], [W, y0, 0], [W, y1, 0], [-W, y1, 0]], kind(M.shoji)); const n = Math.round(W * 2 / .13); for (let i = 0; i <= n; i += 7) box(mix(-W, W, i / n), (y0 + y1) / 2, ZD + .02, .05, y1 - y0, .02, M.dark); }
  for (const s of [-1, 1]) { const x0 = 2 * Wd; box(s * (x0 + .06), 1.5, ZD + .03, .13, 3.1, .15, M.dark); const p = [[s * x0, 0, ZD], [s * far, 0, ZD], [s * far, 3.2, ZD], [s * x0, 3.2, ZD]]; if (s < 0) p.reverse(); face(...p, [0, 0, 1], p, kind(M.wall)); box(s * (x0 + far) / 2, .22, ZD + .02, far - x0, .44, .05, M.dark); box(s * (x0 + 1.75), 1.5, ZD + 1.42, .13, 3.1, .13, M.dark);
    { // a paper lantern: hoops of split bamboo with the paper drawn in between them, lacquered caps, a brass ring, a silk tassel
      const g = mix(1.12, .92, up), lz = ZD + mix(.55, 1.0, up), lx = s * P.lan, ly = P.lanY, H = .212, n = 13, prof = [], wide = t => .078 + .088 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.5)), .62);
      for (let i = 0; i <= n * 4; i++) { const t = i / (n * 4) * 2 - 1, w = (i % 4) / 4; prof.push([(wide(t) - .0060 * Math.sin(Math.PI * w)) * g, t * H * g]); }
      part = s < 0 ? PART.lampL : PART.lampR; lathe(lx, ly, lz, prof, M.chochin, 40);
      for (const e of [-1, 1]) lathe(lx, ly + e * .222 * g, lz, [[0, -.020], [.080, -.020], [.090, -.014], [.093, -.004], [.088, .004], [.090, .010], [.080, .019], [.040, .022], [0, .022]].map(q => q.map(v => v * g)), M.lacquer, 32);
      { const ring = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * 6.283; ring.push([lx + Math.cos(a) * .021, ly + .262 * g + Math.sin(a) * .021, lz + .002 * Math.sin(a)]); } tube(ring, .0042, M.brass, 0, 8); }
      tube([[lx, ly + .278 * g, lz], [lx, 2.75, lz + .001], [lx, 3.0, lz]], .0065, M.bark, 0, 8);
      part = s < 0 ? PART.tailL : PART.tailR; tube([[lx, ly - .235 * g, lz], [lx + .001, ly - .27 * g, lz], [lx, ly - .30 * g, lz]], .0045, M.red, 0, 8); ball(lx, ly - .305 * g, lz, .014, .012, .014, M.brass); tube([[lx, ly - .312 * g, lz], [lx + .001, ly - .37 * g, lz], [lx, ly - .435 * g, lz]], u => .0075 + .0105 * Math.min(1, u * 3) + .003 * u, M.red, 0, 14); part = 0; } }
  // veranda, eaves, garden
  face([-far, 0, ZD + 1.5], [far, 0, ZD + 1.5], [far, 0, ZD], [-far, 0, ZD], [0, 1, 0], [[-far, 1.5, 0], [far, 1.5, 0], [far, 0, 0], [-far, 0, 0]], kind(M.board)); box(0, -.085, ZD + 1.53, 2 * far, .16, .06, M.dark);
  face([-far, -.55, ZD + 6], [far, -.55, ZD + 6], [far, -.55, ZD], [-far, -.55, ZD], [0, 1, 0], [[-far, 6, 0], [far, 6, 0], [far, 0, 0], [-far, 0, 0]], kind(M.gravel));
  face([-far, 3.02, ZD], [far, 3.02, ZD], [far, 2.86, ZD + 2.2], [-far, 2.86, ZD + 2.2], [0, -1, 0], [[0, -far, 0], [0, far, 0], [2, far, 0], [2, -far, 0]], kind(M.ceil)); for (let i = -9; i <= 9; i++) box(i * .55 + .275, 2.90, ZD + 1.1, .06, .09, 2.2, M.dark); box(0, 2.84, ZD + 1.42, 2 * far, .15, .15, M.dark);
  { const zs = ZD + 1.92; ball(0, -.42, zs, .52, .20, .27, M.stone); for (const s of [-1, 1]) { const x = s * .095, y = -.205; box(x, y + .045, zs, .095, .02, .23, M.board); for (const d of [-.055, .05]) box(x, y + .018, zs + d, .09, .045, .02, M.board); tube([[x - .035, y + .056, zs + .02], [x, y + .078, zs - .055], [x + .035, y + .056, zs + .02]], .007, M.red); } ball(-1.5, -.45, ZD + 1.95, .34, .24, .26, M.stone); ball(1.75, -.48, ZD + 2.05, .42, .20, .28, M.stone); }
  const g = new THREE.BufferGeometry(), T3 = [[], [], []]; for (let i = 0; i < V.length / 9; i++) T3[groupOf(K[i * 12])].push(i); const order = T3.flat(), sorted = (a, c) => { const o = new Float32Array(a.length), w = c * 3; order.forEach((t, i) => { for (let j = 0; j < w; j++) o[i * w + j] = a[t * w + j]; }); return o; }; let at0 = 0; T3.forEach((t, i) => { g.addGroup(at0, t.length * 3, i); at0 += t.length * 3; });
  for (const [n, a, c] of [['position', V, 3], ['normal', N, 3], ['lp', Q, 3], ['kd', K, 4]]) g.setAttribute(n, new THREE.Float32BufferAttribute(sorted(a, c), c)); return g;
}

const head = /* glsl */ `${common}
uniform float wt, open, k, Wd, calm; uniform vec3 eye, lamp, cat, lan; uniform vec4 pr, tbl; uniform vec3 win; uniform vec4 vase;      // pr: print width, height, centre; tbl: x, z, half sizes
const float ZB=.8, ZD=7.2;
const vec3 MOON=vec3(.560,-.463,.687);
uniform float clipY; uniform vec2 near2; uniform vec2 lanOn, ajar; uniform vec4 gap2; uniform float flow, snow; uniform vec2 dusk; uniform vec4 falls; uniform vec4 paw;       // dusk: how strongly the paper lamp burns, and how far the moon has taken over; falls: colour and amount of what drifts through the garden (over 1: it glows)
 uniform vec4 glint;        // lanOn: how bright each lantern burns; ajar: how far each pair of side doors is open; gap2: where they are
`;
const vert = /* glsl */ `${head}
in vec3 lp; in vec4 kd; out vec3 vW,vN,vL; out float vD; flat out vec2 vK; invariant gl_Position;
uniform mat4 part[${PARTS}]; uniform vec3 bend; uniform vec2 tailU;
void main(){ vec3 p=position, nn=normal; if(kd.w>39.5&&kd.w<49.5){ // the cat: the neck twists, the head tips, the back rises to the hand
  vec3 pv=cat+vec3(0.,.072+.345,-.07), q=p-pv; float y=q.y+.345, a=paw.x*smoothstep(.215,.345,y), b=paw.y*smoothstep(.29,.36,y), ca=cos(a), sa=sin(a), cb=cos(b), sb=sin(b); q.xz=vec2(q.x*ca-q.z*sa,q.x*sa+q.z*ca); nn.xz=vec2(nn.x*ca-nn.z*sa,nn.x*sa+nn.z*ca); q.xy=vec2(q.x*cb-q.y*sb,q.x*sb+q.y*cb); nn.xy=vec2(nn.x*cb-nn.y*sb,nn.x*sb+nn.y*cb); q.y+=paw.z*smoothstep(.08,.30,y); p=pv+q; }
  else if(kd.w>49.5){ float h=max(p.y-vase.y-.22*vase.w,0.), a=h*h*1.3; p.xz+=bend.xy*a; p.y-=dot(bend.xy,bend.xy)*a*.5; p+=bend.z*h*.012*vec3(sin(wt*17.+p.y*31.),sin(wt*21.+p.x*37.),cos(wt*15.+p.x*29.)); } else if(kd.w>1.5){ mat4 m=part[int(kd.w+.5)-2]; p=(m*vec4(p,1.)).xyz; nn=mat3(m)*nn; } p.x+=kd.z*open*Wd*.955; if(kd.w<1.5){ p.x+=kd.w*(.05+tailU.y)*sin(wt*1.1+tailU.x); p.y+=kd.w*(.05+tailU.y*1.6)*(.5+.5*sin(wt*1.1+tailU.x+1.2)); } vW=p; vN=nn; vL=lp; vK=kd.xy; vec4 mv=viewMatrix*vec4(p,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`;
const frag = /* glsl */ `${head}
uniform float cseed, lanH;
uniform sampler2D hang, full, kanji; uniform float sharp,cside; uniform vec3 tint, sunUV;
in vec3 vW,vN,vL; in float vD; flat in vec2 vK;
layout(location=0) out vec4 outC; layout(location=1) out vec4 outG;
float fbm(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.17; }
// how much of this pixel a line covers: d from its middle, w half its width, f the size of a pixel. It never steps or jumps, however the camera moves
float cover(float d,float w,float f){ f=max(f,1e-6); return clamp((min(d+f*.5,w)-max(d-f*.5,-w))/f,0.,1.); }
float pix(float x){ return length(vec2(dFdx(x),dFdy(x))); }
float line(float d,float w){ float f=pix(d)*1.2; return cover(d,max(w,.62*f),f); }
// a seam between boards or mats: far away it stays one fine line instead of vanishing. x counts the boards
float seam(float x,float w){ float f=pix(x)*1.2; return cover(fract(x+.5)-.5,max(w,.5*f),f)*smoothstep(.55,.25,f); }
// the thin bars on the paper doors and in the panel above them
float bars(vec2 q){ float fx=pix(q.x)*1.15, fy=pix(q.y)*1.15; vec2 s=vec2(Wd*.25,.2175); float x=q.x, y=q.y-.36;
  if(q.y>2.2){ float W=2.*Wd; s=vec2(2.*W/floor(W*2./.13+.5),.1496); x=q.x+W; y=q.y-2.4152; if(y<-.07) y=.07; if(y>s.y+.07) y=.07; }
  float dx=(fract(x/s.x+.5)-.5)*s.x, dy=(fract(y/s.y+.5)-.5)*s.y; return max(cover(dx,max(.0080,.6*fx),fx),cover(dy,max(.0080,.6*fy),fy)); }
uniform sampler2D doorT, winT, catT, mirror; uniform vec2 res;
// the garden's shadow on the doors: a near bough and a far stand, each moving in its own time
float foliage(vec2 p){ vec2 u=vec2((p.x+2.3)/4.6,p.y/2.875), g=vec2(vn(p*1.3+wt*.22),vn(p*1.3+20.-wt*.19))-.5; float a=textureLod(doorT,u+g*.012+.0035*vec2(sin(wt*.7+p.y*1.7),0.)*p.y,0.).r, b=textureLod(doorT,u*vec2(1.,1.)+vec2(.004*sin(wt*.45+p.y),0.)*p.y+g.yx*.006,1.).g; return 1.-(1.-.74*a)*(1.-.44*b); }
// what is seen through the round window: colour of the garden, and how much a near leaf covers
vec4 nearLeaf(vec2 q,float l){ vec2 g=vec2(vn(q*2.6+wt*.30),vn(q*2.6+9.-wt*.26))-.5; vec2 u=q/win.z*.47+.5+g*.022+vec2(.006*sin(wt*.6+q.y*3.),0.); u=clamp(u,.004,.996); return textureLod(winT,vec2(u.x,u.y*.5),l); }
// snow, petals or fireflies, in three depths
vec3 drifting(vec3 c,vec2 q){ float am=min(falls.w,1.); if(am<.01) return c; bool fly=falls.w>1.01; if(fly) am=falls.w-1.; for(int i=0;i<3;i++){ float fi=float(i), z=mix(9.,4.2,fi*.5); vec2 u=q*z+vec2(fi*3.7+.35*sin(wt*.5+fi*2.+q.y*2.),fly?.25*sin(wt*.3+fi):wt*(.34+.16*fi)); vec2 id2=floor(u); float h=hash(id2+fi*17.); if(h>(fly?.30:.62)) continue; vec2 o=vec2(hash(id2+3.1+fi),hash(id2+8.7+fi))*.6+.2+.12*vec2(sin(wt*(.7+h)+h*40.),cos(wt*(.6+h)+h*30.)); vec2 d=fract(u)-o; float l=length(d); if(fly){ float b=pow(.5+.5*sin(wt*(.9+h*2.)+h*50.),3.); c+=am*falls.rgb*b*(smoothstep(.075,.02,l)+.30*exp(-l*l*26.)); } else { float t=wt*(1.+h*2.)+h*60.; d=mat2(cos(t),-sin(t),sin(t),cos(t))*d; d.y*=falls.g<.85?1.9:1.; c=mix(c,falls.rgb,am*.92*smoothstep(.105,.065,length(d)*(1.+.3*h))); } } return c; }
// moonlight that has come through the round window
float beam(vec3 p,float detail){ if(p.z<ZB+.02||p.z>ZD) return 0.; float a=(p.z-ZB)/MOON.z; vec2 d=(p-MOON*a).xy-win.xy; float r=length(d), b=.012+.022*a, m=smoothstep(win.z+b,win.z-b,r); if(m<=0.||detail<.5) return m;
  vec2 g=abs(fract(d/.2333+.5)-.5)*.2333; m*=1.-.80*smoothstep(.014+b*.45,.006,min(g.x,g.y)); return m*(1.-.88*textureLod(winT,vec2(clamp(d.x/win.z*.47+.5+.006*sin(wt*.6+d.y*3.),.004,.996),clamp(d.y/win.z*.47+.5,.004,.996)*.5),1.2+a*.5).a); }
// what stands between a point and the lamp
float seg(vec3 a,vec3 b,vec3 lo,vec3 hi){ vec3 d=b-a, i=1./(d+sign(d)*1e-5+1e-6), u=(lo-a)*i, v=(hi-a)*i, n=min(u,v), f=max(u,v); float t0=max(max(n.x,n.y),max(n.z,.015)), t1=min(min(f.x,f.y),min(f.z,.98)); return smoothstep(.10,0.,t1-t0); }
float blob(vec3 a,vec3 b,vec3 c,float r){ vec3 d=b-a; float u=clamp(dot(c-a,d)/dot(d,d),0.,1.); return smoothstep(r*.75,r*1.25,length(a+d*u-c)); }
float shade(vec3 p,vec3 l){ float s=seg(p,l,vec3(tbl.x-tbl.z,.31,tbl.y-tbl.w),vec3(tbl.x+tbl.z,.36,tbl.y+tbl.w)); s*=blob(p,l,cat+vec3(0,.22,0),.13)*blob(p,l,cat+vec3(0,.44,-.05),.075); return s*blob(p,l,vase.xyz+vec3(0,.12,0)*vase.w,.08*vase.w); }
float edge(vec2 p,vec2 c,vec2 h){ vec2 d=abs(p-c)-h; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float contact(vec3 p){ float a=smoothstep(.0,.30,edge(p.xz,tbl.xy,tbl.zw)+.12); a=mix(a,1.,.45); a*=mix(.45,1.,smoothstep(.10,.42,length(p.xz-cat.xz))); a*=mix(.5,1.,smoothstep(.02,.30,edge(p.xz,lamp.xz,vec2(.2)))); for(int i=-1;i<2;i+=2) a*=mix(.6,1.,smoothstep(.20,.42,length(p.xz-vec2(tbl.x+float(i)*(tbl.z+.36),tbl.y)))); return a*mix(.55,1.,smoothstep(0.,.5,p.z-ZB)); }
vec2 onPrint(vec3 p){ return vec2(p.x/pr.x+.5,(p.y-pr.z)/pr.y+.5); }
vec3 blur(vec2 u,float l){ vec3 c=vec3(0.); float s=0.; for(int i=0;i<9;i++){ vec2 o=vec2(float(i%3)-1.,float(i/3)-1.); vec2 q=u+o*exp2(l)*vec2(.0011*pr.y/pr.x*1.78,.0018)*.8; float m=smoothstep(-.09,.03,min(min(q.x,1.-q.x),min(q.y,1.-q.y))); c+=textureLod(hang,clamp(q,.01,.99+1.),l).rgb*m; s+=1.; } return c/s; }
// light on a surface
bool smoothLight=false;
vec3 lit(vec3 p,vec3 n,out float moon){
  moon=0.; vec3 L;
  if(p.z<ZD-.02){
    L=mix(vec3(.21,.185,.235),vec3(.27,.25,.33),n.y*.5+.5); L=mix(L,L*vec3(.62,.86,1.22),dusk.y);
    vec3 d=lamp-p; float r2=dot(d,d); L+=dusk.x*vec3(2.05,1.22,.56)*(.24+.76*max(dot(n,normalize(d)),0.))/(1.+.34*r2)*shade(p+n*.01,lamp)*(1.+.03*sin(wt*7.3)*sin(wt*3.1));
    vec3 q=vec3(clamp(p.x,-pr.x*.38,pr.x*.38),clamp(p.y,pr.z-pr.y*.38,pr.z+pr.y*.38),0.)-p; float a=pr.x*pr.y; r2=dot(q,q); vec3 e=q/sqrt(r2); L+=tint*(.22+.78*max(dot(n,e),0.))*sqrt(max(-e.z,0.))*a/(a+1.5*r2)*1.15; vec3 w=vec3(win.x*-1.12,2.05,.95)-p; r2=dot(w,w); L+=vec3(1.05,.62,.28)*(.35+.65*max(dot(n,normalize(w)),0.))/(1.+1.1*r2)*.9*(1.-.72*dusk.y);       // a small light in the shelves
    // night air through the side doors
    for(int i=0;i<2;i++){ float a=i==0?ajar.x:ajar.y; if(a<.01) continue; float s=i==0?-1.:1.; vec3 o=vec3(s*gap2.x,clamp(p.y,.1,1.9),clamp(p.z,gap2.y,gap2.y+2.*gap2.z*a))-p; float o2=dot(o,o)+.02; vec3 od=o/sqrt(o2); L+=vec3(.30,.47,.88)*a*(.2+.8*max(dot(n,od),0.))*mix(.35,1.,abs(od.x))/(1.+1.5*o2)*.95; }
    moon=beam(p,1.)*max(dot(n,-MOON),0.); L+=vec3(.70,.95,1.45)*moon*(1.5+1.3*dusk.y); if(dusk.y>.01){ vec3 o=win+vec3(0.,0.,.15)-p; float o2=dot(o,o)+.05; vec3 od=o/sqrt(o2); L+=dusk.y*vec3(.34,.52,.92)*(.25+.75*max(dot(n,od),0.))*(.35+.65*max(-od.z,0.))/(1.+.55*o2); }
  } else {
    L=mix(vec3(.10,.125,.22),vec3(.19,.24,.40),n.y*.5+.5)+vec3(.20,.27,.45)*max(dot(n,normalize(vec3(-.4,.7,.6))),0.);
    float s=exp(-max(p.z-ZD,0.)*.55); L+=vec3(.95,.55,.24)*s*(.35+.65*max(-n.z*.5+.5,n.y))*smoothstep(3.6,1.4,abs(p.x))*.70;
    for(int i=-1;i<2;i+=2){ vec3 d=vec3(lan.x*float(i),lan.y,lan.z)-p; L+=(i<0?lanOn.x:lanOn.y)*vec3(1.3,.62,.24)*(.3+.7*max(dot(n,normalize(d)),0.))/(1.+2.4*dot(d,d)); }
  }
  // a printer has only so many tones: light falls in soft steps
  if(smoothLight) return L; float l=dot(L,vec3(.33)), s=l*5.5, f=floor(s)+smoothstep(.32,.68,fract(s)); return L*mix(1.,(f+.15)/(s+.15),.38);
}
vec3 wood(vec3 q,float s,vec3 a,vec3 b){ vec2 g=vec2(q.x*.55+s*9.,(q.y+q.z*1.3)*9.+s*31.); float r=fract((vn(g*vec2(1.,.55))*3.+g.y*.35)); float f=smoothstep(0.,.55,r)*smoothstep(1.,.75,r), p=vn(vec2(q.x*7.,(q.y+q.z)*210.)+s*50.); return mix(a,b,f*.75+.25*s)*(1.-.16*mix(.5,p,smoothstep(.9,.25,pix((q.y+q.z)*210.)))*smoothstep(4.5,1.,vD)); }
float ridge(float x,float f,float s){ return abs(vn(vec2(x*f+s,s))*2.-1.)*.6+vn(vec2(x*f*3.+s,s+4.))*.3+vn(vec2(x*f*9.,s))*.1; }
void main(){
  float m=vK.x+.5, s=vK.y; int id=int(m); vec3 n=normalize(vN), p=vW, v=normalize(p-eye); if(dot(n,v)>0.&&id>=20) n=-n;
  vec3 c=vec3(.5); float gloss=0., moon=0.; vec3 glow=vec3(0.); float ink=0.;
  outG=vec4(n.xy*.5+.5,id==11||(id>=26&&id<29)?400.:float(id)+s*.5,vD);
  if(id==17){ vec3 a=texture(hang,vL.xy,-.6).rgb, b=texture(full,vL.xy).rgb; c=mix(a,b,sharp); float air=smoothstep(.70,1.,k); c*=mix(vec3(.97,.93,.86),vec3(1.),air); vec2 e=min(vL.xy,1.-vL.xy)*pr.xy; c*=mix(mix(.72,1.,smoothstep(0.,.05,min(e.x,e.y))),1.,air); outC=vec4(c,1.); return; }
  if(id==1) c=wood(vL,s,vec3(.20,.115,.075),vec3(.33,.20,.125));
  else if(id==2){ vec3 q=p.z>ZD+.02&&n.y>.9?vec3(p.x,p.z,floor(p.z/.125)):p.y<.2&&n.y>.9?vec3(p.x,p.z,floor(p.z/.27)):vec3(vL.x,vL.y,s*4.); float w=p.z>ZD+.02?.125:.27, g=p.y<.2&&n.y>.9?seam(p.z/w,.022):0.; c=wood(vec3(q.x+q.z*3.1,q.y,0.),fract(q.z*.37),vec3(.33,.20,.12),vec3(.50,.325,.20))*(1.-.6*g); gloss=n.y>.9?.62:.1; }
  else if(id==3){ vec2 q=p.xz; float col=floor(q.x/.9+.5), z=q.y/1.8+mod(col,2.)*.5; vec2 u=vec2(fract(q.x/.9+.5)-.5,fract(z)-.5)*vec2(.9,1.8); float h=vn(vec2(col*3.3,floor(z)*7.1)), rib=q.y/.0125, w=fwidth(rib); float weave=mix(.5+.5*sin(rib*TAU),.5,smoothstep(.25,.8,w)), warp=smoothstep(.03,.0,abs(fract(q.x/.055)-.5)-.44)*smoothstep(.5,.15,pix(q.x/.055));
    c=mix(vec3(.60,.615,.36),vec3(.71,.665,.42),h)*(.88+.16*weave)*(.93+.12*fbm(q*vec2(9.,2.5)+col*5.))*(1.-.05*warp); float fb=pix(q.x)*1.2, b=cover(.45-abs(u.x),.040,fb); vec2 g=fract(u.yx*vec2(26.,26.)); c=mix(c,vec3(.085,.115,.14)+.10*mix(smoothstep(.32,.20,length(g-.5)),.21,smoothstep(.25,.7,pix(q.y*26.)))*vec3(.9,.7,.3),b); c*=1.-.75*seam(z,.0032); gloss=.05; }
  else if(id==4){ float f=fbm(p.xy*38.+p.z*30.), straw=smoothstep(.80,.88,vn(vec2(p.x*90.+p.y*22.+p.z*70.,p.y*70.-p.x*20.))); c=vec3(.585,.50,.345)*(.90+.18*f)*(1.-.16*straw)*(.9+.14*fbm(p.xy*1.3+p.z)); }
  else if(id==5){ // paper: lit from behind by lamp and print, with the garden's shadow in front
    vec3 warm=vec3(1.,.74,.42); vec2 q0=vL.xy, lq=q0-vec2(lamp.x*1.1,.95); float g=.72-.20*dusk.y+.42*dusk.x*exp(-dot(lq,lq)*.30)+.20*exp(-dot(q0-vec2(0.,1.3),q0-vec2(0.,1.3))*.35);
    float R=mix(.60,.46,step(pr.x,pr.y)); vec2 e0=(q0-vec2(0.,1.36))/R; float rr=length(e0)+.03*(fbm(q0*3.)-.5); vec2 su=sunUV.xy+e0*vec2(sunUV.z*pr.y/pr.x,sunUV.z); vec3 b=blur(su,2.6); float ray=.5+.5*sin(atan(e0.y,e0.x)*46.+2.*vn(q0*3.)), red=smoothstep(1.035,.965,rr), halo=smoothstep(1.9,1.,rr)*(1.-red);
    c=warm*g*(.90+.13*fbm(q0*vec2(30.,60.))+.05*fbm(q0*4.)); c*=mix(1.,.52+.55*smoothstep(.45,.95,b.g),.5*smoothstep(2.6,1.2,rr)*(1.-red)); c=mix(c,vec3(1.,.42,.22)*g*1.1,halo*(.30+.35*ray*smoothstep(1.75,1.05,rr)));
    float cloud=smoothstep(.40,.66,b.g); c=mix(c,vec3(.93,.135,.075)*(.92+.14*fbm(q0*vec2(26.,50.))+.10*(1.-rr)),red*(1.-.55*cloud));
    // someone is waiting inside
    vec3 S=vec3(cat.x*.42+.18*cside,.06,1.4); float u=(cat.z-S.z)/(p.z-S.z); vec2 q=(S+(p-S)*u).xy-cat.xy; q.y-=.072; q.x*=cside; vec2 cu=vec2(q.x/.44+.5,q.y/.55); float in2=step(0.,cu.x)*step(cu.x,1.)*step(0.,cu.y)*step(cu.y,1.), body=0.; body=textureLod(catT,cu,1.7).r*in2;
    float a=wt*1.1, tx=clamp((q.x-.05)/.24,0.,1.); vec2 tq=vec2(q.x-clamp(q.x,.04,.285),q.y-.030-.10*smoothstep(.45,1.,tx)*(1.+.25*sin(a))-.012*sin(a+tx*3.)*tx); body=max(body,smoothstep(.030,.006,length(tq)-.012+.006*tx));
    c*=mix(1.,.17,smoothstep(.12,.88,body)*(1.-smoothstep(0.,.5,open)));
    c*=mix(vec3(1.),vec3(.50,.42,.44),foliage(p.xy)); c*=mix(1.,.80,smoothstep(1.2,2.15,abs(p.x))); c=mix(min(c,1.),vec3(.105,.066,.054),bars(q0)); outC=vec4(c,1.); return; }
  else if(id==6){ c=vec3(.052,.036,.036)*(1.+.3*vn(vL.xy*3.)); gloss=.40; }
  else if(id==7){ float h=vL.x/.26, e=abs(abs(n.x)>.5?vL.z:vL.y)/.14; vec3 q=vec3(1.18,.86,.48)*(1.12-.34*h*h-.20*e*e)*(.94+.10*fbm(p.xy*40.)); { vec3 off=vec3(.235,.25,.33)*(.88+.22*fbm(p.xy*40.))*(1.-.22*e*e)+vec3(.30,.10,.02)*exp(-(h+.55)*(h+.55)*5.-e*e*3.); q=mix(off,q,dusk.x); } outC=vec4(min(q,1.),1.); return; }
  else if(id==8){ vec2 q=p.xz*17.; vec2 f=fract(q)-.5; float o=mod(floor(q.x)+floor(q.y),2.); float w=line(length(f-vec2(0.,-.5))-.36,.05)+line(length(f-vec2(0.,-.5))-.18,.05); c=mix(vec3(.105,.16,.30),vec3(.60,.65,.68),clamp(w,0.,1.)*.62); float ed=max(abs(vL.x),abs(vL.z)); c=mix(c,vec3(.085,.12,.23),smoothstep(.268,.272,ed)); c=mix(c,vec3(.70,.56,.30),line(ed-.268,.004)*.8); }
  else if(id==9){ float an=vL.x*5., f=fbm(vec2(vL.x*14.,vL.y*30.)), run=smoothstep(.01,-.01,vL.y-(.17+.05*vn(vec2(an*2.2,3.))+.022*vn(vec2(an*7.,9.)))); vec3 up1=mix(vec3(.36,.56,.50),vec3(.62,.74,.62),f), lo=mix(vec3(.07,.15,.17),vec3(.16,.27,.27),f); c=mix(up1,lo,run); float cr=min(abs(vn(vL.xy*vec2(90.,60.))-.5),abs(vn(vL.xy*vec2(60.,95.)+7.)-.5)); c*=1.-.22*smoothstep(.030,.0,cr)*(1.-run); gloss=.75; }
  else if(id==24){ // cast iron: hobnails in staggered rows, a dry brown bloom, worn bright on the high places
    float a=vL.x*5.*22./TAU, row=(vL.y-.040)/.0125, on=step(0.,row)*step(row,6.)*step(.085,vL.z); float rw=floor(row); vec2 f=vec2(fract(a*1.6+.5*mod(rw,2.))-.5,fract(row)-.5); float d=length(f*vec2(.82,1.)), bump=smoothstep(.40,.0,d)*on; vec3 tg=normalize(vec3(-n.z,0.,n.x)+1e-4), bt=cross(n,tg); n=normalize(n-(tg*f.x-bt*f.y)*(-2.4)*smoothstep(.42,.25,d)*on*smoothstep(3.6,1.4,vD)); n=normalize(n+(vec3(vn(p.xy*420.),vn(p.yz*420.),vn(p.zx*420.))-.5)*.16*smoothstep(3.,1.,vD));
    float rust=smoothstep(.50,.80,fbm(p.xy*26.+p.z*19.)); c=mix(vec3(.185,.180,.190),vec3(.33,.20,.13),rust*.55)*(1.+.8*bump); gloss=.62*(1.-.6*rust); }
  else if(id==25){ float an=vL.x*5., run=smoothstep(-.0015,.0015,vL.y-(.026+.012*vn(vec2(an*1.6,1.))+.005*vn(vec2(an*5.,4.)))); float sp=smoothstep(.76,.86,vn(p.xy*240.+p.z*200.)); vec3 clay=vec3(.43,.27,.18)*(.85+.3*fbm(p.xy*90.)), gl=mix(vec3(.78,.76,.68),vec3(.56,.66,.62),fbm(vec2(an*3.,vL.y*50.))); gl=mix(gl,vec3(.36,.24,.16),sp*.55+.5*smoothstep(.060,.064,vL.y)); c=mix(clay,gl,run); gloss=.55*run+.04; }
  else if(id==26){ c=vec3(.30,.36,.11)*(1.-.35*smoothstep(.025,.039,vL.z)); if(vL.z>.001&&vL.z<.007&&abs(vN.y)<.5) c=vec3(.62,.70,.30)*(.8+.5*vn(vec2(vL.x*9.,p.y*60.+wt*14.))); n=normalize(vec3(.02*sin(wt*2.+p.x*160.),1.,.02*cos(wt*1.7+p.z*150.))); gloss=.8; }
  else if(id==27){ float vv=vL.y; c=mix(vec3(.93,.50,.60),vec3(1.,.87,.88),smoothstep(.0,.75,vv+.15*(vL.z-.5))); c=mix(c,vec3(.72,.12,.28),smoothstep(.22,.02,vv)); c*=1.-.10*smoothstep(.45,.5,abs(fract(vL.x*4.5+.5)-.5))*(1.-vv*.6); if(dot(n,v)>0.) n=-n; }
  else if(id==28){ vec2 u=vL.xy; float sv=abs(fract((u.y*1.0-abs(u.x)*.16)*9.)-.5); c=mix(vec3(.20,.33,.10),vec3(.42,.53,.19),.25+.6*vL.z)*(1.-.18*abs(u.x)); c=mix(c,vec3(.55,.30,.13),smoothstep(.62,1.05,u.y+abs(u.x)*.35)*.55*vL.z); c=mix(c,c*1.55+.03,max(smoothstep(.10,.03,abs(u.x)),.55*smoothstep(.10,.02,sv)*smoothstep(1.,.3,abs(u.x)))); if(dot(n,v)>0.) n=-n; gloss=.20; }
  else if(id==10){ vec2 q=p.xy*13.; vec2 f=fract(q)-.5; float r=length(f), a=atan(f.y,f.x), w=line(r-.31-.07*cos(a*6.),.035)+smoothstep(.12,.10,r); vec2 e=(abs(p.xy-vec2(0.,pr.z))-pr.xy*.5); float in1=max(e.x,e.y); c=mix(vec3(.085,.135,.235),vec3(.72,.56,.28),clamp(w,0.,1.)*.60); c=mix(c,vec3(.80,.63,.32),step(in1,.018)); c*=.93+.12*vn(p.xy*260.); }
  else if(id==11){ // calico: soft-edged patches, and hair that lies down the body
    vec3 q=vL; bool tail=q.z<.03&&q.z>0.; float sd=cseed; vec2 hr=tail?vec2(q.y*90.,q.x*34.):vec2(atan(q.x,-q.z+.02)*34.,q.y*52.); float hair=vn(hr*vec2(1.,.55)+3.*vn(hr*.13))*.6+vn(hr*vec2(2.3,1.1)+7.)*.4; float w=.045*(hair-.5);
    vec2 pq=tail?vec2(q.x*4.2,sd):q.xy*8.5+q.z*5.+sd; float f1=fbm(pq)+w*2., f2=fbm(pq.yx*.92+31.+sd)+w*2.; vec3 fur=vec3(.93,.885,.81); fur=mix(fur,vec3(.77,.43,.19),smoothstep(.52,.60,f1)); fur=mix(fur,vec3(.115,.095,.095),smoothstep(.545,.61,f2)); if(!tail){ fur=mix(fur,vec3(.95,.92,.86),smoothstep(-.02,-.09,q.z)*smoothstep(.36,.24,q.y)); vec3 h=q-vec3(0.,.405,-.085); float inner=smoothstep(.055,.075,h.y)*smoothstep(.2,-.6,n.z); fur=mix(fur,vec3(.80,.50,.46),inner*.45); }
    if(!tail){ // the face, seen when it looks round
      vec3 e=q-vec3(0.,.405,-.085); vec3 h=vec3(e.x*.9131+e.z*.4078,0.,-e.x*.4078+e.z*.9131); h.y=e.y-h.x*.10; float ax=abs(h.x), front=smoothstep(-.022,-.036,h.z);
      fur=mix(fur,vec3(.95,.92,.87),front*smoothstep(.030,.018,length(vec2(h.x*.8,h.y+.020)))); vec2 g=vec2(ax-.0295,h.y-.010); float lid=1.-paw.w, op=.0118*lid+.0002, el=length(vec2(g.x/.0140,g.y/op));
      if(front>0.){ vec3 eye1=mix(vec3(.78,.62,.16),vec3(.42,.56,.20),smoothstep(.012,.002,length(g))); eye1=mix(eye1,vec3(.02),smoothstep(1.15,.85,length(vec2(g.x/.0046,g.y/.0105)))); eye1=mix(eye1,vec3(1.),smoothstep(.0030,.0018,length(g-vec2(-.0035,.0042)))); float rim=smoothstep(1.35,1.15,el)*front*step(.12,lid); fur=mix(fur,vec3(.05,.04,.04),rim); fur=mix(fur,eye1*1.25,smoothstep(1.05,.92,el)*front*step(.12,lid));
        float arc=abs(g.y+.0035-.0060*(1.-g.x*g.x/.000196)); fur=mix(fur,vec3(.05,.04,.04),smoothstep(.0026,.0014,arc)*step(abs(g.x),.0145)*front*smoothstep(.75,.95,paw.w));
        float nz=step(h.z,-.066); fur=mix(fur,vec3(.82,.42,.42),nz*smoothstep(.0012,-.0006,max(ax-.0085*smoothstep(-.021,-.010,h.y),abs(h.y+.0145)-.0055))); fur=mix(fur,vec3(.16,.10,.10),nz*smoothstep(.0017,.0009,abs(h.y+.0265-.0035*cos(ax*330.)))*step(ax,.0145)); fur=mix(fur,vec3(.16,.10,.10),nz*smoothstep(.0014,.0008,ax)*step(-.024,h.y)*step(h.y,-.019)); } }
    c=fur*(.80+.36*hair); n=normalize(n+vec3(vn(hr+5.)-.5,vn(hr+17.)-.5,0.)*.34); }
  else if(id==12){ float f=fbm(vec2(vL.y*40.+s*9.,vL.x*60.)); c=mix(vec3(.17,.115,.085),vec3(.42,.31,.215),f); c=mix(c,vec3(.50,.52,.42),smoothstep(.70,.82,vn(p.xy*70.+p.z*50.))*.5*step(.02,1.-step(.06,vL.z))); }
  else if(id==13) c=vec3(.74,.13,.085)*(.9+.2*vn(vL.xy*60.));
  else if(id==14){ float f=fbm(p.xy*7.+p.z*6.); c=mix(vec3(.25,.27,.31),vec3(.50,.51,.51),f); if(p.z<ZB) { float fl=line(vL.x-.012*sin(vL.y*60.)-.03,.008+.007*flow); c=mix(c,vec3(.93)+vec3(.15,.55,.95)*flow*(.35+.65*smoothstep(.2,.9,vn(vec2(vL.x*160.,vL.y*70.+wt*9.)))),fl); c+=vec3(.05,.13,.22)*flow*smoothstep(.09,.0,abs(vL.x-.03)); } c=mix(c,vec3(.25,.33,.18),smoothstep(.55,.75,fbm(p.xz*5.+3.))*step(ZD,p.z)*max(n.y,0.)); }
  else if(id==15){ vec2 q=vec2(vL.x,vL.y); if(p.z<.9) q=vec2(p.x*1.1,vL.z+vL.y+1.); vec2 g=floor(q/.105); float h=hash(g+3.); c=mix(vec3(.70,.50,.20),vec3(.90,.69,.32),.35+.4*h+.25*fbm(q*3.)); c*=1.-.16*max(line(fract(q.x/.105)-.5+.5*sign(.5-fract(q.x/.105)),.02),line(fract(q.y/.105)-.5+.5*sign(.5-fract(q.y/.105)),.02));
    for(int i=0;i<3;i++){ float fi=float(i), y=.58-fi*.20+(.85-.12*fi)*ridge(q.x,.85+fi*.35,fi*13.+2.), d=y-q.y; float a=smoothstep(0.,.012,d)*smoothstep(.55+.1*fi,.05,d)*(.45+.22*fi); vec3 t=mix(vec3(.16,.27,.33),vec3(.10,.115,.13),fi*.5); float hs=smoothstep(.55,.2,abs(fract((q.x*1.1+q.y*.55)*22.+2.*vn(q*5.))-.5)*2.); c=mix(c,t,a*(.62+.38*hs)); c=mix(c,vec3(.09),line(d,.004)*.8); }
    float mist=smoothstep(.50,.62,fbm(vec2(q.x*.9,q.y*4.5+3.))); c=mix(c,vec3(.93,.74,.37),mist*.85); gloss=.16; }
  else if(id==16){ vec2 q=p.xz-vec2(0.,ZD+1.92); float r=min(length(q/vec2(1.7,1.))*1.,1.6), w=r<1.1?r*9.:p.z*8.+.3*sin(p.x*1.2); float f=.5+.5*sin(w*TAU*.9); c=vec3(.52,.53,.56)*(.62+.42*f)*(.82+.3*vn(p.xz*110.)); }
  else if(id==18){ vec2 q=vL.xy, par=(eye.xy-win.xy)*.030; float r=length(q)/win.z; vec2 u=clamp((q-par*1.6)/win.z*.455+.5,.004,.996); vec3 a=textureLod(winT,vec2(u.x,.5+u.y*.5),.4).rgb; a*=1.+.10*(vn(q*3.+wt*.1)-.5); vec4 l=nearLeaf(q-par*.4,0.), lb=nearLeaf(q-par*.4+vec2(.018,-.022),2.6); a*=1.-.42*lb.a; vec3 lc=l.rgb*1.15; lc+=lc*vec3(.55,.75,1.1)*(l.a-nearLeaf(q-par*.4+vec2(-.007,-.008),1.).a)*1.3; a=drifting(a,q-par*.8); a=mix(a,max(lc,0.),smoothstep(.15,.85,l.a)); a*=1.+.16*dusk.y;
    vec2 g=abs(fract(q/.2333+.5)-.5)*.2333; float gg=min(g.x,g.y); a*=1.-.30*smoothstep(.026,.006,gg); { float fx=pix(q.x)*1.15, fy=pix(q.y)*1.15; a=mix(a,vec3(.060,.042,.038),max(cover(g.x,max(.0085,.6*fx),fx),cover(g.y,max(.0085,.6*fy),fy))); } a*=1.-.35*smoothstep(.86,1.,r); outC=vec4(min(a,1.),1.); return; }
  else if(id==19){ float w=.30, b=floor(vL.y/w); c=wood(vec3(vL.x+b*3.,vL.y,0.),hash(vec2(b,3.)),vec3(.22,.14,.10),vec3(.34,.22,.145))*(1.-.7*seam(vL.y/w+.5,.02)); }
  else if(id==20){ c=vec3(.72,.53,.24); gloss=.5; }
  else if(id==21){ // lantern paper: a flame behind it, night light on it
    float on=p.x<0.?lanOn.x:lanOn.y, y=vL.y, af=1.5707963-vL.x*5.; af+=p.x<0.?-.42:.42; af=mod(af+3.14159265,6.2831853)-3.14159265; float fc=max(dot(n,-v),0.), rib=abs(fract((y/(lanH)+1.)*6.5)-.5)*2.;
    float hoop=smoothstep(.80,.98,rib), core=exp(-(y+.035)*(y+.035)*38.), fib=fbm(vec2(vL.x*46.,y*130.));
    vec3 lamplit=mix(vec3(.78,.27,.07),vec3(1.34,.98,.60),pow(fc,1.25)*(.45+.62*core))*(.90+.18*fib)*(1.-.30*hoop);
    vec3 paper=vec3(.60,.545,.45)*(.85+.25*fib)*(1.-.22*hoop), sky=mix(vec3(.13,.16,.27),vec3(.34,.42,.66),clamp(dot(n,normalize(vec3(-.45,.75,.65)))*.6+.4,0.,1.)); vec3 q=paper*(sky+vec3(.30,.17,.08)*max(-n.z,0.));
    float ink=0.; vec2 u=vec2(af/1.42+.5,y/.34+.5); if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) ink=texture(kanji,u).r*.92;
    float ab=mod(af+6.2831853,6.2831853)-3.14159265, red=smoothstep(.088,.084,length(vec2(ab*.158,y))); red=max(red,smoothstep(.150,.154,abs(y)));
    vec3 tr=vec3(.92,.16,.09); lamplit*=mix(vec3(1.),tr,red)*(1.-.88*ink); q*=mix(vec3(1.),vec3(.95,.22,.15),red)*(1.-.85*ink); q=q*(1.-.55*on)+lamplit*on; q*=mix(.62,1.,smoothstep(.0,.45,fc)*.6+.4);
    q+=vec3(.55,.65,.9)*pow(max(dot(reflect(v,n),normalize(vec3(-.45,.75,.65))),0.),18.)*.10; outC=vec4(min(q,1.),1.); return; }
  else if(id==29){ // the garden behind the side doors, seen along the eye's own line: boards, pond or gravel, a near bough, the far hills
    float sd=sign(p.x), dx=max(abs(v.x),.02); vec3 h=p+v*(5./dx); vec2 fu=vec2(h.z*.105+.31*sd,(h.y+.9)/5.2); fu.x=abs(mod(fu.x,2.)-1.); fu.y=clamp(fu.y,.02,.98); c=textureLod(winT,vec2(clamp(fu.x,.004,.996),.5+fu.y*.5),1.).rgb*.92;
    float gy=-.42, tg=(gy-p.y)/min(v.y,-1e-3), dg=tg*dx; if(v.y<0.&&dg<5.){ vec3 g=p+v*tg; float mo=fbm(g.xz*2.3); vec3 moss=mix(vec3(.045,.085,.070),vec3(.13,.20,.13),mo)*(1.+.5*vn(g.xz*30.)); float ed=1.7+.55*sin(g.z*1.3+sd)+.3*sin(g.z*2.9); if(sd<0.){ float w=smoothstep(ed,ed+.05,dg)*smoothstep(4.6,4.5,dg+.3*sin(g.z*1.7)); vec3 rv=v; rv.y=-rv.y; vec3 rh=g+rv*((5.-dg)/dx); vec2 ru=vec2(rh.z*.105-.31+.010*sin(g.x*22.+wt*1.3)+.008*sin(g.z*17.-wt),(rh.y+.9)/5.2); ru.x=abs(mod(ru.x,2.)-1.); vec3 wa=textureLod(winT,vec2(clamp(ru.x,.004,.996),.5+clamp(ru.y,.02,.98)*.5),2.).rgb*.62+vec3(.02,.04,.07); moss=mix(moss,wa,w); moss+=vec3(.25,.33,.42)*smoothstep(.05,.0,abs(dg-ed-.04))*.35; } else { float rk=.5+.5*sin(dg*34.+1.5*sin(g.z*1.1)); moss=mix(moss,vec3(.33,.37,.46)*(.62+.40*rk)*(.85+.3*vn(g.xz*70.)),smoothstep(.0,.08,sin(g.z*.9+1.)*.5+1.9-dg)*1.); } moss=mix(moss,vec3(.60,.70,.86)*(.72+.30*mo),snow*.85*(sd<0.?1.-smoothstep(ed,ed+.05,dg)*smoothstep(4.6,4.5,dg+.3*sin(g.z*1.7)):1.)); c=mix(c,moss,smoothstep(5.,3.6,dg)); }
    if(sd>0.){ // a stone lantern among the maples
      vec3 s1=p+v*(2.3/dx); vec2 q=vec2(s1.z-gap2.y-gap2.z+.15,s1.y+.42); float a=abs(q.x), f=pix(q.x)+.004; float st=max(cover(a,mix(.20,.12,smoothstep(0.,.14,q.y)),f)*step(0.,q.y)*step(q.y,.14),cover(a,.062,f)*step(.1,q.y)*step(q.y,.78)); st=max(st,cover(a,.17,f)*step(.76,q.y)*step(q.y,.84)); st=max(st,cover(a,.125,f)*step(.83,q.y)*step(q.y,1.10)); st=max(st,cover(a,mix(.29,.05,smoothstep(1.08,1.27,q.y)),f)*step(1.09,q.y)*step(q.y,1.27)); st=max(st,cover(length(q-vec2(0.,1.31)),.045,f)); vec3 sc=vec3(.20,.22,.27)*(.75+.5*fbm(q*22.))*(1.+.5*smoothstep(.05,-.2,q.x)); float wi=cover(a,.070,f)*step(.89,q.y)*step(q.y,1.04); sc=mix(sc,vec3(1.,.72,.34)*(1.+.05*sin(wt*5.)),wi); c=mix(c,sc,st); c+=vec3(.75,.40,.14)*exp(-dot(q-vec2(0.,.97),q-vec2(0.,.97))*5.)*.55; }
    c=drifting(c,(p+v*(1.9/dx)).zy*.55);
    { vec3 s2=p+v*(1.35/dx); vec2 q=vec2(s2.z*.40+.22*sd+.012*sin(wt*.6+s2.y*2.),(s2.y+.35)/2.6); q.x=abs(mod(q.x,2.)-1.); vec4 l=textureLod(winT,vec2(clamp(q.x,.004,.996),clamp(q.y,.004,.996)*.5),.6); float in1=step(0.,q.y)*step(q.y,1.); c=mix(c,l.rgb*vec3(.95,1.05,1.25)*1.05,smoothstep(.2,.8,l.a)*in1); }
    if(v.y<0.){ float tb=(.0-p.y)/v.y, db=tb*dx; if(db<.75){ vec3 b=p+v*tb; c=wood(vec3(b.z,b.x*1.,0.),.3,vec3(.13,.125,.16),vec3(.24,.23,.28))*(1.-.6*seam(db/.15,.02))*(.75+.5*smoothstep(.75,.0,db)); c+=vec3(.05,.07,.12); } else if(db<.79) c*=.35; }
    if(sd<0.) for(int i=0;i<7;i++){ float fi=float(i), dp=1.+2.4*hash(vec2(fi,3.)); vec3 s3=p+v*(dp/dx); vec2 o=vec2(gap2.y+gap2.z+(hash(vec2(fi,7.))-.5)*4.2+.35*sin(wt*.31+fi*2.),.15+1.1*hash(vec2(fi,11.))+.18*sin(wt*.47+fi)); float d=length(s3.zy-o), b=pow(.5+.5*sin(wt*(.8+.3*hash(vec2(fi,1.)))+fi*1.9),3.); c+=vec3(.75,1.,.35)*b*(smoothstep(.022,.008,d)+.28*exp(-d*d*160.)); }
    outC=vec4(min(c,1.),1.); return; }
  else if(id==22) c=vec3(1.02,.99,.93);
  else if(id==23) c=vec3(1.,.60,.62);
  bool soft=id==11||id>=24||id==9; smoothLight=soft; vec3 L=lit(p,n,moon); if(id==22) L=L*.75+vec3(.46,.44,.41)*(.72+.28*abs(n.y)); if(id==11){ float ed=pow(1.-max(dot(-v,n),0.),2.6); vec3 toP=normalize(vec3(0.,pr.z,0.)-p); L=L*.86+vec3(.085)+vec3(1.05,.86,.70)*ed*(.20+.80*max(dot(n,toP),0.))*.85+vec3(1.3,.72,.34)*ed*max(dot(n,normalize(lamp-p)),0.)*.45*dusk.x; } if(id==27||id==28) L=L*.8+vec3(.26,.21,.19); if(n.y>.9&&p.z<ZD-.02&&p.z>ZB&&p.y<.02) L*=contact(p);
  if(p.z<ZB) L*=.80+.20*smoothstep(0.,.5,p.y-.14); c=c*L;
  // shadows are engraved, not just dark
  float dk=smoothstep(.42,.12,dot(L,vec3(.33))); if(dk>0.&&id!=6&&id!=16&&!soft){ vec2 q=abs(n.y)>.6?p.xz:abs(n.x)>.6?p.zy:p.xy; float h=(q.x+q.y*.6)*26.+.8*vn(q*3.), w=fwidth(h); c*=1.-.24*dk*smoothstep(.62,.35,abs(fract(h)-.5)*2.)*smoothstep(.7,.25,w); }
  // polish: the print and the paper doors swim in lacquer and old boards
  bool glass=id==6&&n.y>.9&&abs(p.y-.3575)<.004&&abs(p.x-tbl.x)<tbl.z+.01&&abs(p.z-tbl.y)<tbl.w+.01;
  if(glass){ vec2 u=gl_FragCoord.xy/res, w=(vec2(vn(p.xz*7.),vn(p.xz*7.+9.))-.5)*.0035; vec3 m0=vec3(0.); u+=w; m0=(textureLod(mirror,u,0.).rgb*2.+textureLod(mirror,u+vec2(.0012,0.),0.).rgb+textureLod(mirror,u-vec2(.0012,0.),0.).rgb+textureLod(mirror,u+vec2(0.,.0016),0.).rgb)*.2; float fr=.40+.55*pow(1.-max(-v.y,0.),3.); vec2 ed=tbl.zw-abs(p.xz-tbl.xy); float rim=smoothstep(.010,.004,min(ed.x,ed.y)); c=mix(c,m0,fr*(1.-.4*rim))+vec3(.10,.07,.05)*rim; vec3 hd=reflect(v,n); c+=vec3(1.,.62,.28)*pow(max(dot(hd,normalize(lamp-p)),0.),220.)*.8*dusk.x; }
  else if(gloss>.02){ vec3 r=reflect(v,n); float fr=gloss*(.10+.90*pow(1.-max(dot(-v,n),0.),3.)); vec3 q=vec3(.05,.06,.10);
    if(r.z<-.01){ float zt=p.z>ZD+.02?ZD:0.; vec3 h=p+r*((zt-p.z)/r.z); h.x+=.02*(vn(p.xz*vec2(40.,8.))-.5); if(zt>1.){ if(abs(h.x)>open*Wd*.955+.02){ q=abs(h.x)<2.*Wd&&h.y>.36&&h.y<2.7?vec3(.95,.62,.30)*.75:vec3(.10,.09,.12); } else { h=p+r*(-p.z/r.z); vec2 u=onPrint(h); q=max(u.x,1.-u.x)<1.&&max(u.y,1.-u.y)<1.?textureLod(hang,u,3.5).rgb*.8:vec3(.20,.13,.08); } }
      else { vec2 u=onPrint(h); if(max(u.x,1.-u.x)<1.&&max(u.y,1.-u.y)<1.) q=textureLod(hang,u,4.).rgb*.95; else { q=vec3(.20,.14,.095); if(p.z>ZB){ vec3 b=p+r*((ZB-p.z)/r.z); q=mix(q,vec3(.45,.60,.85),smoothstep(win.z,win.z-.08,length(b.xy-win.xy))); } } } }
    else if(p.z<ZD) q=mix(vec3(.10,.07,.055),vec3(.30,.20,.12),smoothstep(-.2,.7,r.y));
    vec3 d=normalize(lamp-p); q+=p.z<ZD?dusk.x*vec3(1.4,.8,.35)*pow(max(dot(r,d),0.),40.):vec3(0.); c=mix(c,q,clamp(fr,0.,.8)); }
  // dust in the moonbeam
  { vec3 a=eye, d=p-eye; float t0=eye.z>ZD?(ZD-eye.z)/min(d.z,-1e-3):0.; if(t0<1.&&p.z<ZD&&k<.9&&open>.01){ float g=0.; float j=hash(gl_FragCoord.xy*.37); for(int i=0;i<5;i++){ vec3 q=a+d*mix(t0,1.,(float(i)+j)/5.); g+=beam(q,0.); } c+=vec3(.16,.24,.40)*g/5.*(1.-t0)*min(length(d),6.)*.16*(1.-smoothstep(.55,.9,k)); } }
  c*=1.+glint.w*.9*exp(-dot(p-glint.xyz,p-glint.xyz)*9.);
  c=c/(1.+max(c-.72,0.)*.55); outC=vec4(c,1.);
}`;
// petals: where each one is comes from petals.js
const petalV = /* glsl */ `${head}
in vec4 inst, inst2; out vec3 vN,vW; out vec3 vQ; out float vD;
mat3 rot(vec3 a){ vec3 s=sin(a),c=cos(a); return mat3(c.y*c.z,c.y*s.z,-s.y, s.x*s.y*c.z-c.x*s.z,s.x*s.y*s.z+c.x*c.z,s.x*c.y, c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z-s.x*c.z,c.x*c.y); }
void main(){ float r=inst.w; vec2 q=position.xy; vec3 c=inst.xyz; float near=-(viewMatrix*vec4(c,1.)).z, sz=mix(.0165,.0265,fract(r*7.3))*inst2.w*smoothstep(.55,1.25,near);
  vec3 l=vec3(q.x,q.y,.34*q.x*q.x+.16*q.y*q.y-.10*q.y+.05*sin(q.y*4.+r*9.))*sz; vec3 nn=normalize(vec3(-.68*q.x,-.32*q.y+.10,1.)); mat3 m=rot(inst2.xyz); vW=c+m*l; float fl=c.z>ZD+1.5?-.5:0.; vW.y=max(vW.y,fl+.004+.0015*r); vN=m*nn; vQ=vec3(q,r); vec4 mv=viewMatrix*vec4(vW,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; if(sz<1e-4||vW.y<clipY) gl_Position=vec4(2.,2.,2.,1.); }`;
const petalF = /* glsl */ `${head}
in vec3 vN,vW; in vec3 vQ; in float vD; layout(location=0) out vec4 outC; layout(location=1) out vec4 outG;
void main(){ vec3 n=normalize(vN), v=normalize(vW-eye); if(dot(n,v)>0.) n=-n; float y=vQ.y*.5+.5; vec3 c=mix(vec3(.90,.52,.60),vec3(.99,.86,.87),smoothstep(.0,.62,y)); c=mix(c,vec3(.97,.78,.81),smoothstep(.80,1.,y)*.5); c=mix(c,vec3(.98,.93,.90),fract(vQ.z*5.7)*.45); float ve=abs(fract((vQ.x/(.35+y))*3.2+.5)-.5); c*=1.-.09*smoothstep(.10,.0,ve)*smoothstep(3.,1.5,vD);
  vec3 L; if(vW.z>ZD-.05){ float s=exp(-(vW.z-ZD)*.6); L=vec3(.30,.34,.50)+vec3(.30,.36,.52)*max(dot(n,normalize(vec3(-.4,.7,.6))),0.)+vec3(1.05,.66,.34)*s*(.40+.35*abs(n.z)+.25*max(n.y,0.)); for(int i=-1;i<2;i+=2){ vec3 d=vec3(lan.x*float(i),lan.y,lan.z)-vW; L+=(i<0?lanOn.x:lanOn.y)*vec3(1.1,.62,.32)*(.4+.6*abs(dot(n,normalize(d))))/(1.+2.2*dot(d,d)); } } else { vec3 d=lamp-vW; L=vec3(.38,.33,.36)+dusk.x*vec3(1.5,.95,.5)*(.4+.6*max(dot(n,normalize(d)),0.))/(1.+.34*dot(d,d))+vec3(.35,.27,.22); }
  c*=L; c=c/(1.+max(c-.72,0.)*.55); outC=vec4(c,1.); outG=vec4(.5,.5,400.,vD); }`;
// outlines, lamp haze, steam
// a flat outline cut into a fine grid, so it can curl
function subdivide(geo) { const p = geo.attributes.position, ix = geo.index.array, hull = []; const P = [], out = []; for (let i = 0; i < p.count; i++) hull.push([p.getX(i), p.getY(i)]); const rings = 2, at = (i, r) => [hull[i][0] * r, .05 + (hull[i][1] - .05) * r], n = hull.length; for (let i = 0; i < n; i++) for (let r = 0; r < rings; r++) { const a = at(i, r / rings), b = at((i + 1) % n, r / rings), c = at((i + 1) % n, (r + 1) / rings), d = at(i, (r + 1) / rings); for (const q of [a, b, c, a, c, d]) out.push(q[0], q[1], 0); } return new THREE.Float32BufferAttribute(out, 3); }
const grade = /* glsl */ `uniform sampler2D g0,g1; uniform vec2 px; uniform float sub,wide,wt,k,night; uniform vec4 gl[3]; uniform vec4 cup; uniform float asp; varying vec2 vUv;
vec3 grade(vec3 c){      // lamp haze, steam, darker corners
  float on=1.-smoothstep(.62,.97,k); for(int i=0;i<3;i++){ vec2 q=(vUv-gl[i].xy)*vec2(asp,1.); float r=length(q)/max(gl[i].z,1e-3); c+=(1.-c)*vec3(1.,.56,.22)*gl[i].w*(exp(-r*r*1.1)*.34+.10/(1.+r*r*1.6))*on; }
  if(cup.w>0.){ vec2 q=(vUv-cup.xy)*vec2(asp,1.)/cup.z; if(q.y>0.&&q.y<1.&&abs(q.x)<.6){ float x=q.x+.10*sin(q.y*7.-wt*1.3)*q.y+.16*(vn(vec2(q.y*3.-wt*.5,wt*.12))-.5)*q.y*2.; float s=smoothstep(.10+.10*q.y,0.,abs(x))*smoothstep(0.,.12,q.y)*smoothstep(1.,.25,q.y)*(.5+.6*vn(vec2(x*9.,q.y*6.-wt*.9))); c+=(1.-c)*vec3(.92,.90,.92)*s*.42*cup.w; } }
  vec2 v=(vUv-.5)*vec2(min(asp,1.4),1.); c*=1.-.27*night*smoothstep(.25,.95,length(v));
  return c; }
`;
const comp = /* glsl */ `${common}
${grade}vec4 G(vec2 o){ return texture2D(g1,(vUv+o*px*wide)*sub); }
void main(){
  vec2 u=vUv*sub; vec3 c=texture2D(g0,u).rgb;
  vec4 m=G(vec2(0.)), a=G(vec2(.5,.5)), b=G(vec2(-.5,-.5)), d=G(vec2(.5,-.5)), e=G(vec2(-.5,.5));
  float z=min(min(a.w,b.w),min(min(d.w,e.w),m.w)), dz=(abs(a.w+b.w-2.*m.w)+abs(d.w+e.w-2.*m.w))/max(z,.1), dn=length(a.xy-b.xy)+length(d.xy-e.xy), di=max(abs(a.z-b.z),abs(d.z-e.z));
  float l=max(max(smoothstep(.02,.07,dz),smoothstep(.25,.6,dn)),smoothstep(.02,.09,di)); bool art=m.z>=17.&&m.z<17.6; l*=mix(.86,.42,smoothstep(3.,9.,z)); if(art) l*=1.-smoothstep(.85,1.,k);
  float sf=smoothstep(27.,45.,max(max(m.z,max(a.z,b.z)),max(d.z,e.z))); l*=1.-.86*sf;
  c=mix(c,vec3(.055,.045,.06),l);
  c=grade(c);
  gl_FragColor=vec4(c,1.);
}`;

// The room is drawn a little small and steadied over several frames, which would blur the fine engraving. So the print is laid in last, at the screen's own
// sharpness: every dot looks up where its ray meets the wall, wherever nothing stands in front of it.
const crispF = /* glsl */ `${common}
${grade}
uniform sampler2D hang,full; uniform float sharp,tanH; uniform mat4 here; uniform vec4 pr;
void main(){
  vec3 d=mat3(here)*vec3((vUv*2.-1.)*vec2(tanH*asp,tanH),-1.), o=here[3].xyz; float s=-o.z/d.z; vec2 u=(o.xy+d.xy*s-vec2(0.,pr.z))/pr.xy+.5, gx=dFdx(u), gy=dFdy(u);
  float a=1.-smoothstep(.95,.985,k); vec2 e=min(u,1.-u)*pr.xy; if(a<=0.||s<=0.||min(e.x,e.y)<=0.) discard;
  for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec4 g=texture2D(g1,(vUv+vec2(float(i),float(j))*px/sub)*sub); if(g.z<17.||g.z>=17.6||abs(g.w-s)>.03*s) discard; }
  vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 q=i==0?vec2(.125,.375):i==1?vec2(-.375,.125):i==2?vec2(.375,-.125):vec2(-.125,-.375); q=u+gx*q.x+gy*q.y; c+=mix(texture2D(hang,q,-1.).rgb,texture2D(full,q).rgb,sharp)*.25; }
  float air=smoothstep(.70,1.,k); c*=mix(vec3(.97,.93,.86),vec3(1.),air); c*=mix(mix(.72,1.,smoothstep(0.,.05,min(e.x,e.y))),1.,air);
  gl_FragColor=vec4(grade(c),a);
}`;

let room_samples = 0; export const setSamples = n => { room_samples = n; };
// steady edges: every frame is drawn a fraction of a dot to one side, and laid over the frames before it, moved to where the camera now sees them
const steadyF = /* glsl */ `precision highp float; uniform sampler2D g0,g1,old; uniform vec2 px; uniform float sub,fresh,tanH,asp; uniform mat4 here,was; uniform vec3 slid; varying vec2 vUv;
vec3 before(vec2 u){ vec2 s=1./px, p=u*s, c=floor(p-.5)+.5, f=p-c; vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w=w1+w2, a=(c-1.)*px, b=(c+w2/w)*px, d=(c+2.)*px;
  vec4 r=vec4(texture2D(old,vec2(b.x,a.y)).rgb,1.)*w.x*w0.y+vec4(texture2D(old,vec2(a.x,b.y)).rgb,1.)*w0.x*w.y+vec4(texture2D(old,b).rgb,1.)*w.x*w.y+vec4(texture2D(old,vec2(d.x,b.y)).rgb,1.)*w3.x*w.y+vec4(texture2D(old,vec2(b.x,d.y)).rgb,1.)*w.x*w3.y; return r.rgb/r.a; }
void main(){ vec3 c=texture2D(g0,vUv).rgb; if(fresh>.99){ gl_FragColor=vec4(c,1.); return; }
  vec3 m=vec3(0.), q=vec3(0.); vec2 z=vec2(0.,1e9); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){ vec2 o=vec2(float(i),float(j)); vec3 t=texture2D(g0,vUv+o*px/sub).rgb; m+=t; q+=t*t; if(i*j!=0||i==j){ vec4 g=texture2D(g1,(vUv+o*px)*sub); if(g.w>.01&&g.w<z.y) z=g.zw; } }
  m/=9.; q=sqrt(max(q/9.-m*m,0.)); vec4 p=here*vec4((vUv*2.-1.)*vec2(tanH*asp,tanH)*z.y,-z.y,1.); { float dz=p.z-7.2; if(dz>.028&&dz<.085&&p.y<2.16&&abs(p.x)<slid.x+slid.z+.01&&abs(p.x)>slid.x-.01) p.x-=sign(p.x)*(slid.x-slid.y); } p=was*p; vec2 u=p.xy/p.w*.5+.5; if(z.y>1e8||p.w<=0.||u.x<0.||u.x>1.||u.y<0.||u.y>1.){ gl_FragColor=vec4(c,1.); return; }
  vec3 h=clamp(before(u),m-q*1.25,m+q*1.25); float k=max(fresh,z.x>100.?.45:.10); gl_FragColor=vec4(mix(h,c,k),1.); }`;
export const smoothF = /* glsl */ `precision highp float; uniform sampler2D g0; uniform vec2 px; varying vec2 vUv;
void main(){ vec2 u=vUv; vec3 c=texture2D(g0,u).rgb, W=vec3(.3,.59,.11); vec2 o=px*.5; vec3 A=texture2D(g0,u-o).rgb,B=texture2D(g0,u+vec2(o.x,-o.y)).rgb,D=texture2D(g0,u+vec2(-o.x,o.y)).rgb,E=texture2D(g0,u+o).rgb; float a=dot(A,W),b=dot(B,W),d=dot(D,W),e=dot(E,W),m=dot(c,W),lo=min(m,min(min(a,b),min(d,e))),hi=max(m,max(max(a,b),max(d,e)));
  if(hi-lo>max(.025,hi*.09)){ vec2 g=vec2(-((a+b)-(d+e)),(a+d)-(b+e)); g=clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+d+e)*.03,.004)),-8.,8.)*px; vec3 p=.5*(texture2D(g0,u-g*.1667).rgb+texture2D(g0,u+g*.1667).rgb), q=p*.5+.25*(texture2D(g0,u-g*.5).rgb+texture2D(g0,u+g*.5).rgb); float l=dot(q,W); c=l<lo||l>hi?p:q; }
  gl_FragColor=vec4(c,1.); }`;
// one long program per surface is slow to prepare, so it is cut in three that the graphics driver can prepare side by side: things that glow, the shell of the room, and the objects
const GLOW = new Set([M.shoji, M.lamp, M.print, M.moon, M.chochin, M.view].filter(i => new RegExp('\\n  (?:else )?if\\(id==' + i + '\\)\\{(?:(?!\\n  else if)[^])*return; \\}').test(frag))), THINGS = new Set([M.lacquer, M.glaze, M.iron, M.cup, M.tea, M.bloom, M.leaf, M.cat, M.white]), groupOf = m => GLOW.has(m) ? 0 : THINGS.has(m) ? 2 : 1;
function program(g) {
  const from = frag.indexOf('\n  if(id==1) '), to = frag.indexOf('\n  bool soft='), head1 = frag.slice(0, from), chain = frag.slice(from, to).split(/\n(?=  (?:else )?if\(id==\d+\))/).filter(Boolean), keep = chain.filter(l => groupOf(+l.match(/id==(\d+)/)[1]) === g).map((l, i) => i ? l : l.replace(/^  else if/, '  if'));
  let a = head1, z = frag.slice(to); if (g) a = a.replace(/\n  if\(id==17\)\{[^\n]*/, ''); else z = '\n  outC=vec4(c,1.); }';
  if (g === 1) z = z.replace(/\n  bool soft=[^]*?\n  if\(p\.z<ZB\)/, '\n  const bool soft=false; vec3 L=lit(p,n,moon);\n  if(p.z<ZB)').replace(/\n  bool glass=[^\n]*/, '').replace(/\n  if\(glass\)\{[^\n]*/, '').replace('else if(gloss>.02)', 'if(gloss>.02)');
  return a + '\n' + keep.join('\n') + z;
}
export function makeRoom({ renderer, NOISE, FRAME, T, low }) {
  const v3 = (...a) => new THREE.Vector3(...a), v4 = () => ({ value: new THREE.Vector4() }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, .08, 40);
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const sign = new THREE.CanvasTexture(cv);
  const write = () => { const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '104px Yuji,"Yu Mincho","MS Mincho",serif'; g.fillText('赤', 64, 74); g.fillText('日', 64, 184); sign.needsUpdate = true; }; write();
  const U = { t: T, noise: NOISE, frame: FRAME, wt: { value: 0 }, open: { value: 0 }, k: { value: 0 }, calm: { value: 0 }, Wd: { value: 1 }, eye: { value: v3() }, lamp: { value: v3() }, cat: { value: v3() }, lan: { value: v3() }, pr: v4(), tbl: v4(), win: { value: v3() }, vase: v4(), hang: { value: null }, full: { value: null }, kanji: { value: sign }, sharp: { value: 0 }, clipY: { value: -9 }, lanOn: { value: new THREE.Vector2(1, 1) }, ajar: { value: new THREE.Vector2() }, gap2: v4(), flow: { value: 0 }, snow: { value: 0 }, dusk: { value: new THREE.Vector2(1, 0) }, falls: v4(), glint: v4(), part: { value: Array.from({ length: PARTS }, () => new THREE.Matrix4()) }, bend: { value: v3() }, paw: v4(), tailU: { value: new THREE.Vector2() }, lanH: { value: .23 }, near2: { value: new THREE.Vector2() }, res: { value: new THREE.Vector2(1, 1) }, mirror: { value: null }, doorT: { value: null }, winT: { value: null }, catT: { value: null }, cside: { value: SIDE }, cseed: { value: SEED % 60 }, tint: { value: v3(1.12, .84, .68) }, sunUV: { value: v3(.45, .7, .1) } };
  let petals, play; const api0 = {}, paint = (c, srgb) => { const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.NoColorSpace; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.anisotropy = 4; return x; };
  U.doorT.value = paint(doorShadow(SEED)); const gardens = [null, null, paint(garden(SEED)), null], FALLS = [[.98, .76, .82, 1], [.80, 1, .34, 2], [0, 0, 0, 0], [.93, .96, 1, 1]]; U.winT.value = gardens[2];
  const change = new THREE.WebGLRenderTarget(768, 1536, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), changer = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { a: { value: null }, b: { value: null }, e: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 u; uniform sampler2D a,b; uniform float e; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
      void main(){ vec2 q=vec2(u.x,fract(u.y*2.)); float d=length(q-vec2(.5,.45))*.95+.34*n(q*5.)+.16*n(q*17.); float k=smoothstep(0.,.13,e*1.45-d); gl_FragColor=mix(texture2D(a,u),texture2D(b,u),k); }` })), changeS = new THREE.Scene(); changeS.add(changer); changer.frustumCulled = false;
  const later = n => setTimeout(() => { if (freed) return; const i = [3, 0, 1][n]; const x = gardens[i] = paint(garden(SEED, i)); renderer.initTexture(x); if (n < 2) later(n + 1); }, n ? 500 : 1500); let freed = false; later(0);
  function turnSeason(y) { const k = ss(0, 1, y.t), a = FALLS[y.at], b = FALLS[y.to]; if (y.t < 1) { const m = changer.material.uniforms; m.a.value = gardens[y.at]; m.b.value = gardens[y.to]; m.e.value = y.t; const old = renderer.getRenderTarget(); renderer.setRenderTarget(change); renderer.render(changeS, cam); renderer.setRenderTarget(old); U.winT.value = change.texture; } else U.winT.value = gardens[y.at];
    const f = y.t < 1 ? (y.t < .5 ? a : b) : b, w = y.t < 1 ? Math.abs(1 - 2 * k) : 1; U.falls.value.set(f[0], f[1], f[2], f[3] > 1 ? (w > .02 ? 1.02 + .98 * w : 0) : f[3] * w); U.snow.value = (y.at === 3 ? 1 - k : 0) + (y.to === 3 ? k : 0); if (y.t >= 1) U.snow.value = y.at === 3 ? 1 : 0; } U.catT.value = paint(catShadow());
  const mat = (vs, fs, side) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: U, side });
  const solid = new THREE.Mesh(new THREE.BufferGeometry(), [0, 1, 2].map(g => mat(vert, program(g), THREE.DoubleSide))); for (const m of solid.material) m.depthWrite = false; solid.frustumCulled = false; solid.renderOrder = 1; scene.add(solid);
  const first = new THREE.Mesh(solid.geometry, mat(vert, 'precision highp float; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main(){ a=b=vec4(0.); }', THREE.DoubleSide)); first.material.colorWrite = false; first.frustumCulled = false; first.renderOrder = 0; scene.add(first);
  { const s = new THREE.Shape(); s.moveTo(0, -1); s.bezierCurveTo(1.1, -.5, .9, .7, .22, 1); s.lineTo(0, .72); s.lineTo(-.22, 1); s.bezierCurveTo(-.9, .7, -1.1, -.5, 0, -1); const q = new THREE.ShapeGeometry(s, 4), pg = subdivide(q), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', pg); petals = makePetals(random(SEED + 9), ZD); for (const [n, a] of [['inst', petals.at], ['inst2', petals.turn]]) { const b = new THREE.InstancedBufferAttribute(a, 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); } g.instanceCount = ALL; play = makePlay({ ZB, ZD, TAN, petals, side: SIDE }); play.S.season.has = i => !!gardens[i]; U.part.value = play.part; const m = api0.petals = new THREE.Mesh(g, mat(petalV, petalF, THREE.DoubleSide)); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); }
  const C = { t: T, noise: NOISE, frame: FRAME, g0: { value: null }, g1: { value: null }, px: { value: new THREE.Vector2() }, sub: { value: 1 }, wide: { value: 1 }, wt: U.wt, k: U.k, night: { value: 1 }, gl: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, cup: v4(), asp: { value: 1 } };
  const last = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: comp, uniforms: C, depthTest: false, depthWrite: false })), sc = new THREE.Scene(), oc = new THREE.Camera(); last.frustumCulled = false; sc.add(last);
  const sm = new THREE.Mesh(last.geometry, new THREE.ShaderMaterial({ vertexShader: last.material.vertexShader, fragmentShader: smoothF, uniforms: { g0: { value: null }, px: C.px }, depthTest: false, depthWrite: false })), sc2 = new THREE.Scene(); sm.frustumCulled = false; sc2.add(sm);
  const S = { g0: { value: null }, g1: { value: null }, old: { value: null }, px: C.px, sub: C.sub, fresh: { value: 1 }, tanH: { value: TAN }, asp: C.asp, here: { value: new THREE.Matrix4() }, was: { value: new THREE.Matrix4() }, slid: { value: v3() } }, st = new THREE.Mesh(last.geometry, new THREE.ShaderMaterial({ vertexShader: last.material.vertexShader, fragmentShader: steadyF, uniforms: S, depthTest: false, depthWrite: false })), sc3 = new THREE.Scene(); st.frustumCulled = false; sc3.add(st);
  const cr = new THREE.Mesh(last.geometry, new THREE.ShaderMaterial({ vertexShader: last.material.vertexShader, fragmentShader: crispF, uniforms: { ...C, hang: U.hang, full: U.full, sharp: U.sharp, pr: U.pr, tanH: S.tanH, here: S.here }, transparent: true, depthTest: false, depthWrite: false })), sc4 = new THREE.Scene(); cr.frustumCulled = false; sc4.add(cr);
  const JIT = [[0, -.167], [-.25, .167], [.25, -.389], [-.375, -.056], [.125, .278], [-.125, -.278], [.375, .056], [-.4375, .389]], seen = new THREE.Matrix4(); let past = [null, null], turn = 0, first1 = true;
  const mcam = new THREE.PerspectiveCamera(), flipM = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * .3575, 0, 0, 1, 0, 0, 0, 0, 1), corner = new THREE.Vector3(), nrm = new THREE.Matrix3(), blank = new THREE.DataTexture(new Uint8Array([20, 15, 14, 255]), 1, 1); blank.needsUpdate = true; mcam.matrixAutoUpdate = mcam.matrixWorldAutoUpdate = false;
  let P = null, W = 1, H = 1, scale = 1, G = null, out = null, raw = null, glassT = null, hang = null, dirty = true;
  function size(w, h, dpr) {
    const asp = w / h; W = w; H = h; scale = dpr; dirty = true; if (P && Math.abs(P.asp - asp) < 1e-4) return;
    P = plan(asp); solid.geometry.dispose(); first.geometry = solid.geometry = build(P); const S = U; S.Wd.value = P.Wd; S.lamp.value.set(...P.lamp); S.cat.value.set(...P.cat); S.lan.value.set(P.lan, P.lanY, ZD + mix(.55, 1, P.up)); S.pr.value.set(P.w, P.h, EYE, 0); S.tbl.value.set(...P.table); S.win.value.set(...P.win); S.vase.value.set(...P.vase, mix(1, .72, P.up)); S.lanH.value = .212 * mix(1.12, .92, P.up); { const D = panels(ZB, ZD); S.gap2.value.set(P.B, D[0][0], D[1][1] - D[1][0], 0); } play.fit(P);
  }
  function hold() {                                 // its sheets are only kept while you are in the room
    if (!dirty && G) return; free(); dirty = false; G = new THREE.WebGLRenderTarget(W, H, { count: 2, samples: room_samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); G.textures[1].type = THREE.HalfFloatType; 
    [out, raw] = [0, 1].map(() => new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: THREE.LinearFilter })); past = [0, 1].map(() => new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter })); first1 = true; S.g0.value = raw.texture; glassT = new THREE.WebGLRenderTarget(Math.max(2, W * .6 | 0), Math.max(2, H * .6 | 0), { count: 2, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); glassT.textures[1].type = THREE.HalfFloatType; glassT.textures[1].minFilter = glassT.textures[1].magFilter = THREE.NearestFilter; glassT.scissorTest = true; hang = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }); U.hang.value = hang.texture; C.g0.value = G.textures[0]; C.g1.value = S.g1.value = G.textures[1]; C.px.value.set(1 / W, 1 / H);
  }
  function free() { api.drawn = false;  for (const t of [G, out, raw, glassT, hang, ...past]) t?.dispose(); past = [null, null]; G = out = raw = glassT = hang = null; dirty = true; }
  const q = v3(), spot = (o, x, y, z, r, s) => { q.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); const d = -q.z; q.applyMatrix4(cam.projectionMatrix); d > .15 ? o.set(q.x * .5 + .5, q.y * .5 + .5, r / (2 * TAN * d), s) : o.set(0, 0, 1, 0); };
  // sitting on a cushion: over to it first, then down
  const from = v3(), to = v3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function sit(k, o, wt) { const s = play.S.seat, v = s.v * (1 - ss(.72, .92, k)) * ss(.8, 1, o); if (v < 1e-4) return; const e = ss(0, .92, v), d = ss(.22, 1, v); from.copy(cam.position); qa.copy(cam.quaternion);
    to.set(s.x * mix(1, .92, P.up), .70 + .006 * Math.sin(wt * .9), P.table[1] + mix(1.12, 1.35, P.up)); cam.position.copy(to); cam.lookAt(s.x * mix(.34, .12, P.up), mix(.93, 1.0, P.up), 0); qb.copy(cam.quaternion); cam.position.set(mix(from.x, to.x, e), mix(from.y, to.y, d), mix(from.z, to.z, e)); cam.quaternion.slerpQuaternions(qa, qb, ss(.05, 1, v)); }
  // k: 0 outside the closed doors .. 1 the print fills the window
  function render(k, wt, full, sharp, ease = 1, still = false, sun = null) {
    if (sun) U.sunUV.value.set(...sun);
    const e = mix(k, k * k * (3 - 2 * k), .74), z = mix(ZD + P.back, P.end, e), free = 1 - ss(.72, 1, k), o = doors(k), side = still ? 0 : Math.sin(Math.PI * ss(.30, 1, k)) * mix(.42, .10, P.up);
    cam.position.set(side + free * .012 * Math.sin(wt * .4), mix(mix(1.22, 1.34, P.up), EYE, ss(.15, .95, k)) + free * .010 * Math.sin(wt * .53), z); cam.aspect = W / H; cam.lookAt(side * mix(.25, 0, ss(.6, 1, k)), mix(mix(1.36, 1.40, P.up), EYE, ss(.1, .9, k)), 0); sit(k, o, wt); if (k >= .9995) { cam.position.set(0, EYE, P.end); cam.rotation.set(0, 0, 0); } cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    U.eye.value.copy(cam.position); U.wt.value = wt; U.open.value = o; U.k.value = k; U.full.value = full; U.sharp.value = sharp; C.asp.value = W / H; C.night.value = 1 - ss(.6, 1, k);
    const [lx, ly, lz] = P.lamp, L = U.lan.value, Y = play.S, aL = Y.lampL.at || [-L.x, L.y, L.z], aR = Y.lampR.at || [L.x, L.y, L.z], fl = i => 1 + .025 * Math.sin(wt * 2.3 + i) * Math.sin(wt * 1.1 + i * 2); U.lanOn.value.set(Y.lampL.on * fl(1), Y.lampR.on * fl(4)); U.ajar.value.set(Y.doorL.v, Y.doorR.v); U.flow.value = play.flow; U.glint.value.set(...play.glint); U.bend.value.set(Y.branch.x, Y.branch.z, Y.branch.f); { const c = Y.cat; U.paw.value.set(c.yaw, c.roll, c.rise, c.shut); U.tailU.value.set(c.ph, c.amp); } U.dusk.value.set(Y.andon.on, 1 - Y.andon.on); turnSeason(Y.season); spot(C.gl.value[0], lx, ly, lz, .85, (cam.position.z > ZD ? .9 * o : .9) * Y.andon.on); spot(C.gl.value[1], ...aR, .55, .85 * Y.lampR.on); spot(C.gl.value[2], ...aL, .55, .85 * Y.lampL.on); { const [sx, sz] = CUPS[Y.tea.steamAt]; spot(C.cup.value, P.table[0] + sx, .42, P.table[1] + sz, .50, (cam.position.z > ZD ? ss(.5, .9, o) : 1) * Y.tea.steam); }
    const sub = Math.max(.5, ease * mix(low ? .74 : .77, 1, ss(.86, .97, k))), w = Math.ceil(W * sub), h = Math.ceil(H * sub), bg = renderer.autoClear; G.viewport.set(0, 0, w, h); G.scissor.set(0, 0, w, h); G.scissorTest = true; C.sub.value = sub; C.wide.value = clamp(H / 900, .8, 1.7);
    if (cam.position.z > ZD - 2.7) { petals.step(wt, cam, clamp(TAN * W / H * P.back * 1.15 + .3, 1, 4.6), o, o * P.Wd * .955, still); const a = api0.petals.geometry.attributes; a.inst.needsUpdate = a.inst2.needsUpdate = true; }
    if (petals.busy || petals.was) { const a = api0.petals.geometry.attributes; a.inst.needsUpdate = a.inst2.needsUpdate = true; petals.was = petals.busy; }
    // near the print the picture must lie exactly on the real one, so there the steadying fades out
    const steady = 1 - ss(.86, .95, k), view = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); S.here.value.copy(cam.matrixWorld); S.was.value.copy(seen); S.slid.value.set(o * P.Wd * .955, S.slid.value.x, P.Wd); S.fresh.value = first1 || steady <= 0 ? 1 : 1 - steady; seen.copy(view); turn = (turn + 1) % 8; cam.projectionMatrix.elements[8] += JIT[turn][0] * 2 / w * steady; cam.projectionMatrix.elements[9] += JIT[turn][1] * 2 / h * steady; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    // the table top is a dark mirror: the room once more, seen from below its surface, only where the table is
    { let x0 = 1, x1 = -1, y0 = 1, y1 = -1; const [tx, tz, ta, tb] = P.table, zc = cam.position.z - .1; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { corner.set(tx + sx * ta, .3575, Math.min(tz + sz * tb, zc)).project(cam); x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y); } x0 = Math.max(-1, x0); x1 = Math.min(1, x1); y0 = Math.max(-1, y0); y1 = Math.min(1, y1); U.mirror.value = blank;
      if (o > .02 && x1 > x0 && y1 > y0 && cam.position.z > tz - tb + .15) { const gw = glassT.width, gh = glassT.height; glassT.scissor.set(Math.floor((x0 * .5 + .5) * gw) - 2, Math.floor((y0 * .5 + .5) * gh) - 2, Math.ceil((x1 - x0) * .5 * gw) + 4, Math.ceil((y1 - y0) * .5 * gh) + 4); glassT.scissor.x = Math.max(0, glassT.scissor.x); glassT.scissor.y = Math.max(0, glassT.scissor.y);
        mcam.projectionMatrix.copy(cam.projectionMatrix); mcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mcam.matrixWorldInverse.multiplyMatrices(cam.matrixWorldInverse, flipM); mcam.matrixWorld.copy(mcam.matrixWorldInverse).invert(); { const e = mcam.projectionMatrix.elements, c = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.3595).applyMatrix4(mcam.matrixWorldInverse, nrm.getNormalMatrix(mcam.matrixWorldInverse)), v = new THREE.Vector4(c.normal.x, c.normal.y, c.normal.z, c.constant), q = new THREE.Vector4((Math.sign(v.x) + e[8]) / e[0], (Math.sign(v.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v.multiplyScalar(2 / v.dot(q)); e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w; } U.eye.value.y = 2 * .3575 - cam.position.y; U.clipY.value = .3595; renderer.setRenderTarget(glassT); renderer.clear(); renderer.render(scene, mcam); U.eye.value.copy(cam.position); U.clipY.value = -9; U.mirror.value = glassT.textures[0]; } U.res.value.set(w, h); }
    renderer.setRenderTarget(G); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(raw); renderer.render(sc, oc); first1 = false; const [now, prev] = turn & 1 ? past : [past[1], past[0]]; S.old.value = prev.texture; renderer.setRenderTarget(now); renderer.render(sc3, oc); sm.material.uniforms.g0.value = now.texture; renderer.setRenderTarget(out); renderer.render(sc2, oc); renderer.autoClear = false; renderer.render(sc4, oc); renderer.autoClear = bg; return out.texture;
  }
  const ready = Promise.all([[scene, cam], [sc, oc], [sc2, oc], [sc3, oc], [sc4, oc]].map(([s, c]) => renderer.compileAsync(s, c)));
  const api = { wind: (x, y) => { petals.wind(x, y); play.wind(x, y); }, tick: (dt, k) => play.step(Math.min(dt, .05), cam, doors(k) * P.Wd * .955), pick: (x, y, k, fat) => play.pick(x, y, doors(k) * P.Wd * .955, fat), marks: k => play.marks(doors(k) * P.Wd * .955), play, get petals() { return petals; }, debug: Object.assign(api0, { solid, first }), ready, drawn: false, size, hold, free, render, write, get hang() { return hang; }, get live() { return !!G; }, get plan() { return P; } }; return api;
}
