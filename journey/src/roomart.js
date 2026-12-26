// Things in the room that need more than boxes: the cat's body, blossoms and leaves, and the foliage painted for the doors and the round window.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
export const random = s => () => ((s = s * 16807 % 2147483647) / 2147483647);

// ---- the cat: soft volumes melted together, then skinned. Sits on y = 0, looks toward -z with its head turned a little
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const ell = (x, y, z, cx, cy, cz, a, b, c) => { x -= cx; y -= cy; z -= cz; const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / a / a, y / b / b, z / c / c); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(a, b, c); };
const cone = (x, y, z, ax, ay, az, bx, by, bz, r1, r2) => { const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az, h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); return Math.hypot(px - dx * h, py - dy * h, pz - dz * h) - mix(r1, r2, h); };
const TURN = .42, CT = Math.cos(TURN), ST = Math.sin(TURN);
function catAt(x, y, z) {
  const m = Math.abs(x);
  let d = ell(x, y, z, 0, .118, .035, .128, .120, .142);                                  // haunches
  d = smin(d, cone(x, y, z, 0, .15, .02, 0, .285, -.055, .112, .070), .07);               // back and shoulders
  d = smin(d, ell(x, y, z, 0, .225, -.085, .070, .085, .058), .05);                       // chest
  d = smin(d, ell(m, y, z, .092, .085, -.005, .052, .086, .098), .035);                   // thighs
  d = smin(d, cone(m, y, z, .080, .022, -.06, .072, .018, -.135, .026, .021), .03);       // hind feet
  d = smin(d, cone(m, y, z, .036, .19, -.095, .034, .022, -.128, .028, .021), .03);       // front legs
  d = smin(d, cone(x, y, z, 0, .29, -.058, 0, .365, -.075, .055, .044), .04);             // neck
  const hx = x * CT + (z + .085) * ST, hz = -x * ST + (z + .085) * CT, hy = y - .405 - hx * .10, a = Math.abs(hx);     // the head, turned and tipped
  let h = ell(hx, hy, hz, 0, 0, 0, .069, .058, .064); h = smin(h, ell(a, hy, hz, .034, -.018, -.022, .034, .028, .034), .03); h = smin(h, ell(hx, hy, hz, 0, -.018, -.056, .024, .019, .026), .03);
  // ears: thin, hollowed shells with rounded tips
  const ear = Math.max(cone(a, hy, hz * 1.55, .041, .030, .010, .058, .108, .012, .031, .0035), -cone(a, hy, hz * 1.55, .043, .036, -.030, .059, .101, -.012, .024, .0015)); h = smin(h, ear, .016);
  return smin(d, h, .020);
}
let CAT = null;
export function catMesh() {                    // surface nets over a fine grid
  if (CAT) return CAT; const c = .0092, o = [-.166, -.004, -.196], n = [37, 59, 43], id = (i, j, k) => i + n[0] * (j + n[1] * k), F = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[id(i, j, k)] = catAt(o[0] + i * c, o[1] + j * c, o[2] + k * c);
  const V = [], Nn = [], at = new Int32Array(F.length).fill(-1), tris = [];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let s = 0, x = 0, y = 0, z = 0; const v = q => F[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))];
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const p = v(a), q = v(a | b); if (p < 0 !== q < 0) { const t = p / (p - q); s++; x += (a & 1) + (b === 1 ? t : 0); y += (a >> 1 & 1) + (b === 2 ? t : 0); z += (a >> 2) + (b === 4 ? t : 0); } }
    if (!s) continue; const P = [o[0] + (i + x / s) * c, o[1] + (j + y / s) * c, o[2] + (k + z / s) * c]; for (let it = 0; it < 2; it++) { const e = .002, f = catAt(...P), g = [catAt(P[0] + e, P[1], P[2]) - f, catAt(P[0], P[1] + e, P[2]) - f, catAt(P[0], P[1], P[2] + e) - f], l = Math.hypot(...g) || 1; for (let a = 0; a < 3; a++) P[a] -= g[a] / l * f * .8; }
    const e = .004, g = [0, 1, 2].map(a => { const p = P.slice(), q = P.slice(); p[a] += e; q[a] -= e; return catAt(...p) - catAt(...q); }), l = Math.hypot(...g) || 1; at[id(i, j, k)] = V.length; V.push(P); Nn.push(g.map(t => t / l));
  }
  const D = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) for (let a = 0; a < 3; a++) { const p = F[id(i, j, k)], q = F[id(i + D[a][0], j + D[a][1], k + D[a][2])]; if (p < 0 === q < 0) continue; const u = D[(a + 1) % 3], w = D[(a + 2) % 3], g = (s, t) => at[id(i - s * u[0] - t * w[0], j - s * u[1] - t * w[1], k - s * u[2] - t * w[2])], Q = [g(0, 0), g(1, 0), g(1, 1), g(0, 1)]; if (Q.some(t => t < 0)) continue; tris.push([Q[0], Q[1], Q[2]], [Q[0], Q[2], Q[3]]); }
  return CAT = { V, N: Nn, tris };
}
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
export function catShadow() { const { V, tris } = catMesh(), [c, g] = sheet(256, 320), X = x => (x + .22) / .44 * 256, Y = y => 320 - y / .55 * 320; g.fillStyle = '#000'; g.fillRect(0, 0, 256, 320); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 1.5; for (const t of tris) { g.beginPath(); g.moveTo(X(V[t[0]][0]), Y(V[t[0]][1])); g.lineTo(X(V[t[1]][0]), Y(V[t[1]][1])); g.lineTo(X(V[t[2]][0]), Y(V[t[2]][1])); g.closePath(); g.fill(); g.stroke(); } return c; }

// ---- leaves, drawn one by one
const blade = (g, x, y, a, len, wid, bend = 0) => { const c = Math.cos(a), s = Math.sin(a), p = (u, v) => [x + (c * u - s * v) * len, y + (s * u + c * v) * len], w = wid / len; g.beginPath(); g.moveTo(...p(0, 0)); g.bezierCurveTo(...p(.10, -w * .9), ...p(.55, -w * .75 + bend), ...p(1, bend * 1.6)); g.bezierCurveTo(...p(.50, w * .60 + bend), ...p(.12, w * .75), ...p(0, 0)); g.fill(); };
const vein = (g, x, y, a, len, bend, col, lw) => { const c = Math.cos(a), s = Math.sin(a), p = (u, v) => [x + (c * u - s * v) * len, y + (s * u + c * v) * len]; g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(...p(0, 0)); g.quadraticCurveTo(...p(.5, bend * .5), ...p(.94, bend * 1.4)); g.stroke(); };
// a Japanese maple leaf: seven saw-edged fingers
function maple(g, x, y, r, a, lines) {
  const L = [.42, .74, .94, 1, .92, .72, .40], A = [-2.05, -1.28, -.62, 0, .60, 1.25, 2.0]; g.save(); g.translate(x, y); g.rotate(a); g.beginPath();
  A.forEach((t, i) => { const l = L[i] * r, w = l * .155, c = Math.cos(t), s = Math.sin(t), p = (u, v) => [c * u - s * v, s * u + c * v], side = d => { const o = []; for (let q = 0; q <= 5; q++) { const u = .16 + q * .155, e = w * Math.sin(Math.PI * Math.min(1, (u + .16) * .80)) * d; o.push(p(l * u, e), p(l * (u + .035), e * .72)); } return o; }; const m = [p(0, 0), ...side(-1), p(l, 0), ...side(1).reverse()]; g.moveTo(...m[0]); for (const q of m.slice(1)) g.lineTo(...q); g.closePath(); });
  g.fill(); if (lines) { g.strokeStyle = lines; g.lineWidth = Math.max(.5, r * .022); g.beginPath(); A.forEach((t, i) => { g.moveTo(0, 0); g.lineTo(Math.cos(t) * L[i] * r * .85, Math.sin(t) * L[i] * r * .85); }); g.stroke(); } g.restore();
}
const limb = (g, pts, w0, w1) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]]; g.lineWidth = mix(w0, w1, i / (pts.length - 1)); g.lineCap = 'round'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } };
const wander = (R, x, y, a, len, steps, curl) => { const p = [[x, y]]; let c = (R() - .5) * curl; for (let i = 0; i < steps; i++) { a += c + (R() - .5) * curl * 1.4; if (R() < .25) c = (R() - .5) * curl; x += Math.cos(a) * len / steps; y += Math.sin(a) * len / steps; p.push([x, y]); } return p; };
// col(k): a fresh colour for each leaf; k: how much light it catches
function bamboo(g, R, x, y0, y1, w, col, rib, dens = 1) {
  const lean = (R() - .5) * .14, px = y => x + (y0 - y) * lean + Math.sin(y * .006 + x) * w; let y = y0; const nodes = [];
  while (y > y1) { const l = w * mix(9, 15, R()), n = Math.max(y1 - 5, y - l); g.strokeStyle = col(.5); g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(px(y), y); g.lineTo(px(n), n + w * .16); g.stroke(); g.lineWidth = w * 1.22; g.beginPath(); g.moveTo(px(n), n + w * .26); g.lineTo(px(n), n + w * .10); g.stroke(); y = n; nodes.push(y); }
  for (const n of nodes) if (R() < .80 * dens) { const s = R() < .5 ? -1 : 1, len = w * mix(7, 17, R()), tw = wander(R, px(n), n, -Math.PI / 2 + s * mix(.6, 1.25, R()), len, 7, .28); g.strokeStyle = col(.45); limb(g, tw, w * .16, w * .06);
    for (const at of [3, 5, 7]) if (R() < .85) { const [a, b] = tw[at], base = Math.PI / 2 - s * mix(.1, .9, R()), c = 2 + Math.floor(R() * 4); for (let i = 0; i < c; i++) { const t = base + (i - (c - 1) / 2) * mix(.34, .55, R()) + (R() - .5) * .3, l = w * mix(4.2, 8.5, R()), bd = (R() - .5) * .12; g.fillStyle = col(R()); blade(g, a, b, t, l, l * mix(.075, .125, R()), bd); if (rib) vein(g, a, b, t, l, bd, rib, .7); } } }
}
function mapleBough(g, R, x, y, a, len, w, col, rib, size, leaf = maple) {
  const go = (x, y, a, len, w, d) => { const p = wander(R, x, y, a, len, 9, .42); g.strokeStyle = col(.1); limb(g, p, w, w * .4); for (let i = 2; i < p.length; i++) { if (d && R() < .55) go(...p[i], a + (R() < .5 ? -1 : 1) * mix(.4, 1.0, R()), len * mix(.35, .6, R()), w * .5, d - 1); if (R() < (d > 1 ? .35 : .85)) { const r = size * mix(.55, 1.15, R()), t = Math.PI / 2 + (R() - .5) * 2.2, st = r * .5, q = [p[i][0] + Math.cos(t) * st, p[i][1] + Math.sin(t) * st]; g.strokeStyle = col(.3); limb(g, [p[i], q], Math.max(.6, w * .1), Math.max(.5, w * .08)); g.fillStyle = col(R()); g.save(); g.translate(...q); g.rotate((R() - .5) * .8); g.scale(mix(.55, 1, R()), 1); leaf(g, 0, 0, r, t + (R() - .5) * .5, rib, R); g.restore(); } } }; go(x, y, a, len, w, 2);
}
function pine(g, R, x, y, a, len, w, col, size) { const p = wander(R, x, y, a, len, 8, .30); g.strokeStyle = col(.1); limb(g, p, w, w * .45); for (let i = 2; i < p.length; i++) for (let t = 0; t < 2; t++) { const q = wander(R, ...p[i], a + (R() < .5 ? -1 : 1) * mix(.2, .9, R()), size * 1.2, 3, .3); g.strokeStyle = col(.2); limb(g, q, w * .35, w * .2); const [cx, cy] = q[3]; for (let k = 0; k < 34; k++) { const b = a + (R() - .5) * 3.6, l = size * mix(.6, 1.05, R()); g.strokeStyle = col(R()); g.lineWidth = Math.max(.8, size * .035); g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(b) * l * .5, cy + Math.sin(b) * l * .5, cx + Math.cos(b + .12) * l, cy + Math.sin(b + .12) * l); g.stroke(); } } }
const soften = (c, k) => { const [s, g] = sheet(c.width / k, c.height / k), [d, h] = sheet(c.width, c.height); g.imageSmoothingQuality = h.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height); h.drawImage(s, 0, 0, d.width, d.height); return d; };

// the garden's shadow on the doors, new at every visit. red: near and sharp, green: far and soft
export function doorShadow(seed) {
  const R = random(seed), W = 1536, H = 960, [near, a] = sheet(W, H), [mid, b] = sheet(W, H), w = () => '#fff'; for (const g of [a, b]) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
  const flip = R() < .5, side = x => flip ? W - x : x;
  for (let i = 0; i < 5; i++) bamboo(b, R, W * (i + .15 + .7 * R()) / 5, H + 10, H * mix(-.1, .3, R()), mix(9, 24, R()), w, null, .8);          // far stand
  bamboo(a, R, side(W * mix(.03, .13, R())), H + 10, -10, mix(15, 22, R()), w, null, 1); bamboo(a, R, side(W * mix(.17, .27, R())), H + 10, H * mix(0, .4, R()), mix(9, 14, R()), w, null, 1);
  mapleBough(a, R, side(W * 1.02), H * mix(.02, .22, R()), flip ? mix(-.1, .35, R()) : Math.PI - mix(-.1, .35, R()), W * mix(.30, .40, R()), 11, w, null, mix(38, 54, R()));
  if (R() < .6) pine(b, R, side(W * mix(.6, .9, R())), -10, mix(1.2, 1.9, R()), H * .42, 12, w, 74); if (R() < .7) mapleBough(b, R, W * R(), -10, mix(1, 2, R()), H * .4, 8, w, null, 46);
  for (let i = 0; i < 7; i++) { a.fillStyle = '#fff'; maple(a, W * R(), H * mix(.1, .9, R()), mix(12, 24, R()), R() * 6.3); }                                                                    // leaves caught in the air
  const [c, g] = sheet(W, H), f = soften(mid, 6), n = soften(near, 2.2); const N = n.getContext('2d').getImageData(0, 0, W, H), Fm = f.getContext('2d').getImageData(0, 0, W, H).data; for (let i = 0; i < Fm.length; i += 4) { N.data[i + 1] = Fm[i]; N.data[i + 2] = 0; } g.putImageData(N, 0, 0); return c;
}
// the garden behind the round window. top half: moon, hills and a far bamboo stand; lower half: a maple bough, bamboo and pine close by, on clear ground
// a cluster of cherry blossom, and what winter leaves on a bough: snow and red berries
function cherry(g, x, y, r, a, lines, R) { for (let k = 0; k < 4; k++) { const cx = (R() - .5) * r * 1.5, cy = (R() - .5) * r * 1.5, s = r * mix(.42, .62, R()), t = R() * 6; for (let i = 0; i < 5; i++) { const b = t + i * 1.2566; g.fillStyle = `hsl(${mix(338, 350, R())},${mix(55, 78, R())}%,${mix(78, 93, R())}%)`; g.beginPath(); g.ellipse(cx + Math.cos(b) * s * .5, cy + Math.sin(b) * s * .5, s * .52, s * .34, b, 0, 7); g.fill(); } g.fillStyle = '#c4476a'; g.beginPath(); g.arc(cx, cy, s * .15, 0, 7); g.fill(); } }
function berry(g, x, y, r, a, lines, R) { if (R() < .38) { g.fillStyle = '#e4ecf6'; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse((i - 1.5) * r * .26, -r * .1 + (R() - .5) * r * .1, r * .22, r * .10, 0, 0, 7); g.fill(); } } else for (let i = 0; i < 6; i++) { const cx = (R() - .5) * r * 1.5, cy = (R() - .2) * r * 1.2; g.fillStyle = `hsl(${mix(352, 364, R())},76%,${mix(34, 46, R())}%)`; g.beginPath(); g.arc(cx, cy, r * .115, 0, 7); g.fill(); g.fillStyle = 'rgba(255,225,215,.8)'; g.beginPath(); g.arc(cx - r * .05, cy - r * .05, r * .04, 0, 7); g.fill(); } }
const SKIES = [['#2a2450', '#7b689d', '#dfb0bd'], ['#0c2138', '#1f5663', '#78b39b'], ['#16284f', '#3f6496', '#8fb0cd'], ['#1d2a45', '#5d7694', '#c9d6e2']], HILLS = [['rgba(150,126,168,.75)', 'rgba(104,92,140,.8)', 'rgba(62,60,98,.9)'], ['rgba(70,128,128,.75)', 'rgba(38,92,92,.8)', 'rgba(18,54,56,.9)'], ['rgba(96,130,170,.75)', 'rgba(62,92,130,.8)', 'rgba(36,58,86,.9)'], ['rgba(186,202,220,.8)', 'rgba(204,218,232,.85)', 'rgba(226,236,246,.92)']];
// season: 0 spring, 1 summer, 2 autumn, 3 winter
export function garden(seed, season = 2) {
  const R = random(seed + 5), S = 768, [c, g] = sheet(S, S * 2), [far, f] = sheet(S, S), [mid, m] = sheet(S, S), [near, n] = sheet(S, S);
  const sky = f.createLinearGradient(0, 0, 0, S); SKIES[season].forEach((c, i) => sky.addColorStop([0, .6, 1][i], c)); f.fillStyle = sky; f.fillRect(0, 0, S, S);
  const mx = S * .64, my = S * .30, r = S * .125; let q = f.createRadialGradient(mx, my, r * .8, mx, my, r * 4.2); q.addColorStop(0, 'rgba(236,243,255,.75)'); q.addColorStop(.3, 'rgba(190,214,244,.30)'); q.addColorStop(1, 'rgba(160,190,230,0)'); f.fillStyle = q; f.fillRect(0, 0, S, S);
  f.fillStyle = '#fbf8ea'; f.beginPath(); f.arc(mx, my, r, 0, 7); f.fill(); f.save(); f.clip(); for (let i = 0; i < 22; i++) { f.fillStyle = `rgba(160,172,190,${.05 + .10 * R()})`; f.beginPath(); f.ellipse(mx + (R() - .6) * r * 1.4, my + (R() - .5) * r * 1.5, r * mix(.08, .42, R()), r * mix(.06, .3, R()), R() * 3, 0, 7); f.fill(); } f.restore();
  for (let i = 0; i < 3; i++) { f.fillStyle = HILLS[season][i]; f.beginPath(); f.moveTo(0, S); for (let x = 0; x <= S; x += 6) f.lineTo(x, S * (.66 + i * .08) - S * .06 * (Math.sin(x * .011 * (1 + i * .4) + i * 2.4 + seed) + .5 * Math.sin(x * .027 + i) + .18 * Math.sin(x * .09 + i * 5))); f.lineTo(S, S); f.fill(); }
  const tint = (h, s, a, b, al = 1) => k => `hsla(${h + (R() - .5) * 16},${s}%,${mix(a, b, k)}%,${al})`;
  for (let i = 0; i < 7; i++) bamboo(m, R, S * (i + R()) / 7, S + 10, S * mix(-.1, .35, R()), mix(7, 13, R()), tint(200, 30, 25, 39), null, .75); f.globalAlpha = .85; f.drawImage(soften(mid, 3), 0, 0); f.globalAlpha = 1;
  bamboo(n, R, S * .13, S + 10, -10, 21, tint(118, 32, 13, 33), 'rgba(205,228,190,.22)', 1); bamboo(n, R, S * .27, S + 10, S * .28, 13, tint(108, 34, 14, 35), 'rgba(205,228,190,.2)', 1);
  pine(n, R, S * 1.04, S * .93, Math.PI + .35, S * .42, 15, tint(150, 28, 10, 25), 70);
  if (season === 3) { n.globalCompositeOperation = 'source-atop'; n.fillStyle = 'rgba(226,236,248,.34)'; n.fillRect(0, 0, S, S); n.globalCompositeOperation = 'source-over'; n.fillStyle = '#eef4fb'; for (let i = 0; i < 26; i++) { const x = S * mix(.60, 1, R()), y = S * mix(.70, .97, R()); if (n.getImageData(x, y, 1, 1).data[3] > 120) { n.beginPath(); n.ellipse(x, y - 6, mix(14, 34, R()), mix(5, 10, R()), 0, 0, 7); n.fill(); } } }
  if (season !== 2) mapleBough(n, R, S * 1.03, S * .10, Math.PI - .30, S * .66, 13, season === 1 ? k => k < .12 ? '#1d1a12' : `hsl(${mix(88, 128, R())},${mix(42, 58, R())}%,${mix(18, 42, k)}%)` : () => '#231714', 'rgba(220,240,190,.24)', season === 1 ? 52 : 46, [cherry, maple, maple, berry][season]);
  else mapleBough(n, R, S * 1.03, S * .10, Math.PI - .30, S * .66, 13, k => k < .12 ? '#1d1312' : `hsl(${mix(2, 24, R())},${mix(58, 74, R())}%,${mix(20, 44, k)}%)`, 'rgba(255,196,150,.26)', 52);
  g.drawImage(far, 0, 0); g.drawImage(near, 0, S); return c;
}
