// A cat's voice, worked out sample by sample: the throat gives a pitch with all its overtones and some breath, and the mouth, closed on the m, open on the
// a and rounding again on the ow, lets different overtones through as it moves.
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// points [time 0..1, value], joined smoothly
const curve = pts => u => { let i = 0; while (i < pts.length - 2 && u > pts[i + 1][0]) i++; const [a, x] = pts[i], [b, y] = pts[i + 1], t = clamp((u - a) / (b - a), 0, 1); return x + (y - x) * t * t * (3 - 2 * t); };
// the same, but gliding through the points without resting on them
const glide = pts => u => { let i = 0; while (i < pts.length - 2 && u > pts[i + 1][0]) i++; const s = j => { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }, [a, x] = pts[i], [b, y] = pts[i + 1], h = b - a, t = clamp((u - a) / h, 0, 1), q = t * t, c = q * t; return (2 * c - 3 * q + 1) * x + (c - 2 * q + t) * h * s(i) + (3 * q - 2 * c) * y + (c - q) * h * s(i + 1); };
// three moods: a plain meow, a short hello, a long asking one. pitch in Hz; open: how wide the mouth is
const MOODS = [
  { len: .82, pitch: [[0, 455], [.13, 540], [.36, 685], [.58, 640], [.82, 500], [1, 405]], open: [[0, 0], [.13, .06], [.36, 1], [.56, .88], [.85, .26], [1, .10]] },
  { len: .56, pitch: [[0, 520], [.15, 610], [.42, 760], [.70, 690], [1, 540]], open: [[0, 0], [.15, .10], [.42, .85], [.68, .62], [1, .12]] },
  { len: 1.08, pitch: [[0, 430], [.12, 510], [.30, 640], [.50, 672], [.72, 590], [.88, 470], [1, 380]], open: [[0, 0], [.12, .05], [.32, .95], [.58, 1], [.86, .30], [1, .08]] }
];
export function meow(rate, mood = 0, rnd = Math.random) {
  const M = MOODS[mood % MOODS.length], len = M.len * (.95 + .1 * rnd()), n = Math.ceil((len + .04) * rate), out = new Float32Array(n), key = .96 + .08 * rnd();
  const pitch = glide(M.pitch), open = curve(M.open), back = curve([[0, 0], [.45, 0], [.9, 1], [1, 1]]), loud = curve([[0, 0], [.09, .20], [.17, .34], [.38, 1], [.60, .84], [.84, .34], [1, 0]]), air = curve([[0, .5], [.3, .55], [.6, .8], [1, 1.6]]);
  const phase = Array.from({ length: 40 }, () => rnd() * TAU), amp = new Float32Array(40), goal = new Float32Array(40), STEP = 64;
  let top = 40, ph = 0, wob = 0, wobTo = 0, fl = 0, res = [], peak = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate, u = Math.min(1, t / len);
    if (i % STEP === 0) {                             // the mouth moves slowly: its shape is worked out 700 times a second
      const o = open(u), b = back(u), f0 = pitch(u) * key, nose = 1 - clamp(o * 5, 0, 1); top = Math.min(40, Math.ceil(11600 / f0));
      const F = [[430 + 870 * o - 60 * b, 130 + 90 * o, 1], [1750 + 1050 * o - 620 * b, 210, .62 * (.25 + .75 * o)], [4300 + 500 * o - 500 * b, 380, .34 * o], [6900, 700, .13 * o]];
      for (let k = 1; k < 40; k++) { const f = f0 * k; let a = 0; for (const [c, w, g] of F) { const d = (f - c) / w; a += g / Math.sqrt(1 + d * d); } a += .30 * nose * Math.exp(-f / 520); goal[k] = f > 11000 || f > rate * .45 ? 0 : a * Math.pow(k, -.55 - .75 * (1 - o)) ; }
      res = F.slice(0, 3).map(([c, w, g], j) => { const r = Math.exp(-Math.PI * w * 1.6 / rate); return { a: 2 * r * Math.cos(TAU * c / rate), b: -r * r, g: g * (1 - r) * 1.5, y: res[j]?.y || 0, z: res[j]?.z || 0 }; });
      wobTo = rnd() * 2 - 1;
    }
    wob += (wobTo - wob) * .012; fl += ((rnd() * 2 - 1) - fl) * .02;
    ph += pitch(u) * key * (1 + .012 * wob + .006 * Math.sin(TAU * 6.3 * t)) / rate; const w = ph * TAU, rough = 1 + (.10 + .22 * clamp((u - .72) / .28, 0, 1)) * Math.sin(w * .5 + 1) + .5 * fl;
    let v = 0; for (let k = 1; k < top; k++) { amp[k] += (goal[k] - amp[k]) * .02; if (amp[k] > 1e-4) v += amp[k] * Math.sin(w * k + phase[k]); }
    const puff = (rnd() * 2 - 1) * (.6 + .4 * Math.sin(w)); let br = 0; for (const r of res) { const y = puff * r.g + r.a * r.y + r.b * r.z; r.z = r.y; r.y = y; br += y; }
    out[i] = (v * rough + br * air(u) * .42) * loud(u); peak = Math.max(peak, Math.abs(out[i]));
  }
  for (let i = 0; i < n; i++) out[i] /= peak; return out;
}
