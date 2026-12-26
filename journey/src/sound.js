// Wind, water and a temple bell, all made here from noise and sine waves: no recordings, nothing to download.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;

// How each part of the journey sounds: [how far, wind, how bright the wind is, falling water, lapping water]
const MIX = [
  [-1, .20, .30, 0, .10], [-.55, .12, .18, 0, .05], [-.02, .26, .30, .03, .18],     // a night garden, then indoors
  [0, .34, .35, .05, .26], [.5, .40, .45, .03, .38], [1, .34, .45, .04, .46],       // the print; the gate above the sea
  [1.3, .20, .30, .50, .14], [1.6, .13, .25, .92, .10], [2, .15, .25, .78, .12], [2.15, .16, .3, .95, .06],     // the waterfall
  [2.36, .46, .60, .08, 0], [2.7, .54, .75, 0, 0], [3, .42, .70, 0, 0],             // wind in the maples
  [3.33, .28, .15, 0, .30], [4, .20, .10, 0, .40], [4.45, .34, .35, .05, .26],      // still water in the snow, and the print again
];
export function levels(j) {
  let i = 0; while (i < MIX.length - 2 && j > MIX[i + 1][0]) i++; const a = MIX[i], b = MIX[i + 1], k = clamp((j - a[0]) / (b[0] - a[0]));
  return [1, 2, 3, 4].map(n => mix(a[n], b[n], k));
}
// four notes for the four colours of each place: spring, summer, autumn, winter
const TUNES = [[293.66, 392, 440, 587.33], [220, 293.66, 311.13, 440], [293.66, 311.13, 392, 466.16], [392, 440, 466.16, 587.33]];
export const STEPS = [0, .10, .22, .42, .70, 1, 1.5];           // volume, 1..6
// slow, never quite repeating movement, 0..1
const drift = (t, s) => clamp(.5 + .30 * Math.sin(t * .13 + s) + .18 * Math.sin(t * .29 + s * 2.3));

// works on a live or an offline context, so it can be checked without speakers
export function orchestra(ctx) {
  const rate = ctx.sampleRate, gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 5; 
  const round = ctx.createWaveShaper(), curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, m = Math.abs(x); curve[i] = Math.sign(x) * (m < .6 ? m : .6 + .34 * Math.tanh((m - .6) / .34)); }      // peaks are rounded off, never cut
  round.curve = curve; const half = gain(.5, round); round.connect(ctx.destination); limit.connect(half);
  const master = gain(0, limit);
  // softened noise whose end is folded into its beginning, so the loop has no seam
  const N = Math.floor(rate * 9), F = Math.floor(rate * .8), pink = ctx.createBuffer(2, N, rate);
  for (let c = 0; c < 2; c++) {
    const raw = new Float32Array(N + F), out = pink.getChannelData(c); let a = 0, b = 0, d = 0;
    for (let i = 0; i < raw.length; i++) { const w = Math.random() * 2 - 1; a = .99765 * a + w * .0990460; b = .96300 * b + w * .2965164; d = .57000 * d + w * 1.0526913; raw[i] = (a + b + d + w * .1848) * .16; }
    for (let i = 0; i < N; i++) { const k = i / F; out[i] = i < F ? raw[i] * Math.sqrt(k) + raw[N + i] * Math.sqrt(1 - k) : raw[i]; }
  }
  const noise = (speed, at) => { const s = ctx.createBufferSource(); s.buffer = pink; s.loop = true; s.playbackRate.value = speed; s.start(0, at); return s; };
  const filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };

  const wind = gain(0, master), low = filter('highpass', 110, .3, wind), body = filter('lowpass', 380, .2, low), high = gain(0, wind), leaves = filter('lowpass', 4200, .2, high), air = filter('highpass', 1700, .2, leaves);
  const w1 = noise(.8, 0), w2 = noise(1, 3); w1.connect(body); w2.connect(air);
  const fall = gain(0, master), roar = filter('lowpass', 620, .3, gain(1.15, fall)), hiss = filter('highpass', 1500, .3, gain(.42, fall)); noise(.62, 1).connect(roar); noise(1.13, 5).connect(hiss);
  const lap = gain(0, master), l1 = gain(0, lap), l2 = gain(0, lap); noise(.71, 2).connect(filter('lowpass', 480, .6, l1)); noise(.9, 6).connect(filter('bandpass', 1300, .5, l2));

  // the valley answers the bell
  const len = Math.floor(rate * 3.6), hall = ctx.createBuffer(2, len, rate);
  for (let c = 0; c < 2; c++) { const h = hall.getChannelData(c); let s = 0; for (let i = 0; i < len; i++) { s += ((Math.random() * 2 - 1) - s) * mix(.5, .08, i / len); h[i] = s * Math.pow(1 - i / len, 2.6) * Math.min(1, i / (rate * .03)); } }
  const echo = ctx.createConvolver(); echo.buffer = hall; const bells = gain(1, master); echo.connect(gain(.55, master));

  // a big bronze bell struck with a hanging beam: a soft knock, then a long hum that swells and fades as close tones beat together
  function bell(at = ctx.currentTime + .05, loud = 1) {
    const out = gain(.27 * loud, bells); out.connect(echo); const f = 116;
    for (const [r, a, len, beat] of [[1, 1, 13, .42], [2.01, .72, 9, .63], [2.42, .34, 6, .9], [3.02, .36, 4.6, 1.3], [4.17, .20, 2.8, 0], [5.43, .13, 1.7, 0], [6.81, .07, 1, 0]])
      for (const off of beat ? [-beat / 2, beat / 2] : [0]) { const o = ctx.createOscillator(), g = gain(0, out); o.frequency.value = f * r + off; o.connect(g); const v = a * (beat ? .5 : 1); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .012 + .02 / r); g.gain.exponentialRampToValueAtTime(v * .012, at + len); g.gain.linearRampToValueAtTime(0, at + len + .8); o.start(at); o.stop(at + len + .9); }
    const k = ctx.createBufferSource(), kg = gain(0, out); k.buffer = pink; k.connect(filter('lowpass', 420, .8, kg)); kg.gain.setValueAtTime(2.2, at); kg.gain.exponentialRampToValueAtTime(.002, at + .16); k.start(at, 4, .2);
  }
  // a plucked koto string: a burst of noise going round a short loop, losing its edge each time
  const strings = {};
  function string(f) {
    if (strings[f]) return strings[f]; const n = Math.floor(rate * 3.2), b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0), p = rate / f - .5, L = Math.floor(p), fr = p - L, ring = new Float32Array(L + 2);
    let y = 0; for (let i = 0; i < L + 2; i++) { y += ((Math.random() * 2 - 1) - y) * .55; ring[i] = y; } const src = ring.slice(); for (let i = 0; i < ring.length; i++) ring[i] = src[i] - .8 * src[(i + Math.floor(L * .82)) % L];      // plucked near the bridge
    const keep = Math.pow(.001, 1 / (f * 3.4)); for (let i = 0; i < n; i++) { const at = k => k < 0 ? 0 : k < L + 2 && i < L + 2 ? ring[k] : d[k]; d[i] = i < L + 2 ? ring[i] : keep * .5 * ((1 - fr) * (at(i - L) + at(i - L - 1)) + fr * (at(i - L - 1) + at(i - L - 2))); }
    let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / (rate * .4)) / pk; return strings[f] = b;
  }
  const paint = gain(1, master), room = gain(.30, echo); paint.connect(room);
  function pluck(f, loud, at) { const s = ctx.createBufferSource(), g = gain(loud, paint); s.buffer = string(f); s.playbackRate.setValueAtTime(1.012, at); s.playbackRate.exponentialRampToValueAtTime(1, at + .09); s.connect(filter('lowpass', 3400, .3, g)); s.start(at); }
  // a bamboo flute: one player, so a new note takes over from the last. It slides up into the note, and the vibrato comes late
  let blown = null;
  function flute(f, loud, len, at) {
    if (blown) { blown.gain.cancelScheduledValues(at); blown.gain.setTargetAtTime(0, at, .14); }
    const g = blown = gain(0, paint), end = at + len, vib = ctx.createOscillator(), depth = ctx.createGain(); vib.frequency.value = 4.6; vib.connect(depth); depth.gain.setValueAtTime(0, at); depth.gain.setValueAtTime(0, at + .7); depth.gain.linearRampToValueAtTime(f * .011, at + 1.7);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + .38); g.gain.linearRampToValueAtTime(loud * .72, at + len * .6); g.gain.setTargetAtTime(0, at + len * .6, len * .13);
    for (const [r, a] of [[1, 1], [2, .20], [3, .09], [4, .025]]) { const o = ctx.createOscillator(); o.frequency.setValueAtTime(f * r * .965, at); o.frequency.exponentialRampToValueAtTime(f * r, at + .30); if (r === 1) depth.connect(o.frequency); else { const d = gain(r, o.frequency); depth.connect(d); } o.connect(gain(a, g)); o.start(at); o.stop(end + .8); }
    const breath = ctx.createBufferSource(); breath.buffer = pink; breath.loop = true; breath.connect(filter('bandpass', f * 2.1, 1.4, gain(.55, g))); breath.start(at, 1.5); breath.stop(end + .8); vib.start(at); vib.stop(end + .8);
  }
  // a glass wind chime: a few light touches, never evenly spaced
  function chime(hits, loud, at) {
    for (let i = 0; i < hits; i++) { const t = at + (i ? i * .17 + .13 * Math.random() : 0), f = [2349.3, 2637, 3136, 3520][(i * 3 + Math.floor(Math.random() * 2)) % 4], v = loud * (1 - .11 * i);
      for (const [r, a, len] of [[1, 1, 1.7], [2.74, .32, .7], [5.12, .10, .25]]) { if (f * r > rate * .45) continue; const o = ctx.createOscillator(), g = gain(0, paint); o.frequency.value = f * r; g.gain.setValueAtTime(.00001, t); g.gain.exponentialRampToValueAtTime(v * a, t + .004); g.gain.exponentialRampToValueAtTime(v * a * .001, t + len); o.connect(g); o.start(t); o.stop(t + len + .02); } }
  }
  // Every sound has its own moment: the block taps, the string is plucked, the flute holds while the colour spreads, the chime answers as it settles.
  // n: which colour of the four has just touched the paper; lift: the colour is leaving again
  function colour(place, n, lift = false, at = ctx.currentTime + .02) {
    const tune = TUNES[place] || TUNES[0], f = lift ? tune[3 - n] : tune[n], loud = lift ? .30 : .56; pluck(f, loud, at + .07);
    if (n === 3 && !lift) { pluck(tune[1], loud * .55, at + .19); pluck(tune[3] * 1.5, loud * .42, at + .31); }                         // the last one opens into a small chord
    if (lift) { chime(1, .028, at + .5); return; }
    flute(f, .115, n === 3 ? 4.6 : 3.2, at + .30); chime(n === 3 ? 5 : 1 + n % 2, n === 3 ? .060 : .040, at + (n === 3 ? 1.0 : 1.15));
    const k = ctx.createOscillator(), g = gain(0, paint); k.frequency.setValueAtTime(330, at); k.frequency.exponentialRampToValueAtTime(170, at + .07); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(.30, at + .004); g.gain.exponentialRampToValueAtTime(.0004, at + .13); k.connect(g); k.start(at); k.stop(at + .15);
  }
  const slideG = gain(0, paint), groove = filter('bandpass', 420, .8, slideG); noise(.8, 5).connect(groove);
  const slide = (v, now = ctx.currentTime) => { slideG.gain.setTargetAtTime(v * .55, now, .07); groove.frequency.setTargetAtTime(340 + 260 * v, now, .1); };
  function knock(loud, at = ctx.currentTime + .02) { for (const [f, a, len] of [[612, 1, .16], [1290, .45, .07], [2480, .18, .03]]) { const o = ctx.createOscillator(), g = gain(0, paint); o.frequency.setValueAtTime(f * 1.04, at); o.frequency.exponentialRampToValueAtTime(f, at + .03); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(loud * a, at + .003); g.gain.exponentialRampToValueAtTime(loud * a * .001, at + len * 2.2); o.connect(g); o.start(at); o.stop(at + len * 2.3); } }
  // ---- things you touch in the room
  const beside = (p, v = 1) => { const g = gain(v, paint); if (!ctx.createStereoPanner) return g; const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(g); return n; };
  const puffOf = (type, f0, f1, q, v, len, at, to = paint, rise = .02) => { const b = ctx.createBufferSource(), g = gain(0, to), f = filter(type, f0, q, g); b.buffer = pink; b.loop = true; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + len); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(v, at + rise); g.gain.exponentialRampToValueAtTime(.0004, at + len); b.connect(f); b.start(at, Math.random() * 7); b.stop(at + len + .05); };
  const wood = (f, v, len, at, to = paint) => { for (const [r, a, l] of [[1, 1, 1], [2.32, .36, .5], [4.1, .12, .25]]) { const o = ctx.createOscillator(), g = gain(0, to); o.frequency.setValueAtTime(f * r * 1.05, at); o.frequency.exponentialRampToValueAtTime(f * r, at + .025); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(v * a, at + .003); g.gain.exponentialRampToValueAtTime(v * a * .001, at + len * l); o.connect(g); o.start(at); o.stop(at + len * l + .03); } };
  // a paper-covered door in its waxed groove: a hollow wooden rumble, a dry hiss on top, and small unevennesses as it runs
  const runs = [-.7, .7].map((p, i) => { const g = gain(0, beside(p)), low = filter('bandpass', 210, 1.1, gain(1.5, g)), mid = filter('bandpass', 560, 1.4, gain(.75, g)), top = filter('bandpass', 2300, .7, gain(.16, g)), shake = ctx.createOscillator(), depth = gain(0, g.gain), n = noise(.74 + i * .05, 2 + i * 3); for (const f of [low, mid, top]) n.connect(f); shake.type = 'triangle'; shake.frequency.value = 17 + i * 2; shake.connect(depth); shake.start(); return { g, depth, mid }; });
  const fusuma = (i, v, now = ctx.currentTime) => { const r = runs[i]; r.g.gain.setTargetAtTime(v * .34, now, .045); r.depth.gain.setTargetAtTime(v * .09, now, .045); r.mid.frequency.setTargetAtTime(470 + 260 * v, now, .08); };
  // bell crickets in the garden, heard while a side door stands open
  const field = gain(0, paint); { const n = Math.floor(rate * 5.3), b = ctx.createBuffer(2, n, rate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (const [f, t0, len, v] of c ? [[4180, .5, 1.1, .7], [3890, 2.9, 1.3, 1]] : [[4180, .5, 1.1, 1], [3890, 2.9, 1.3, .55], [4420, 4.4, .6, .4]]) for (let i = 0; i < len * rate; i++) { const t = i / rate, k = Math.floor(t0 * rate) + i; if (k < n) d[k] += v * Math.sin(6.28318 * f * t) * Math.pow(.5 + .5 * Math.sin(6.28318 * 23 * t - 1.57), 2) * Math.sin(Math.PI * t / len); } } const q = ctx.createBufferSource(); q.buffer = b; q.loop = true; q.connect(field); q.start(); }
  const garden = (v, now = ctx.currentTime) => field.gain.setTargetAtTime(v * .020, now, .5);
  // a purr: soft low noise, fluttering, breathing in and out
  const purrG = gain(0, paint), breathe = gain(.75, purrG), flut = gain(.5, breathe), pl = ctx.createOscillator(), pb = ctx.createOscillator(); pl.type = 'sawtooth'; pl.frequency.value = 25; pl.connect(gain(.5, flut.gain)); pb.frequency.value = .55; pb.connect(gain(.25, breathe.gain)); pl.start(); pb.start(); noise(.7, 4).connect(filter('lowpass', 330, .7, flut)); noise(1, 1).connect(filter('bandpass', 620, 1, gain(.35, flut)));
  const purr = (v, now = ctx.currentTime) => purrG.gain.setTargetAtTime(v * .36, now, .35);
  const touch = {
    sit(p, at) { const to = beside(p); puffOf('bandpass', 1300, 500, .5, .22, .55, at + .7, to, .22); puffOf('lowpass', 420, 150, .6, .85, .42, at + 1.55, to, .05); puffOf('bandpass', 1900, 900, .6, .09, .35, at + 1.62, to, .06); },
    stand(at) { puffOf('bandpass', 700, 1500, .5, .17, .5, at + .05, beside(0), .16); },
    suzu(p, at) { const to = beside(p); for (let i = 0; i < 9; i++) { const t = at + i * .085 + .02 * Math.random(), v = .125 * Math.exp(-i * .22); for (const f of [2190, 3310, 4720]) { const o = ctx.createOscillator(), g = gain(0, to); o.frequency.value = f * (1 + .012 * (Math.random() - .5)); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * (f > 4000 ? .4 : 1), t + .004); g.gain.exponentialRampToValueAtTime(.0002, t + .34); o.connect(g); o.start(t); o.stop(t + .36); } } },
    fox(p, i, at) { wood(i ? 520 : 460, .10, .12, at); [[TUNES[0][2], .12], [TUNES[0][i ? 3 : 1], .34]].forEach(([f, t]) => pluck(f, .22, at + t)); chime(1, .028, at + .62); },
    sun(at) { TUNES[0].forEach((f, i) => pluck(f / 2, .24, at + i * .055)); chime(3, .034, at + .5); },
    drop(p, at) { const to = beside(p); for (const [f, t, v] of [[620, 0, .30], [880, .10, .14], [1240, .17, .07]]) { const o = ctx.createOscillator(), g = gain(0, to); o.frequency.setValueAtTime(f, at + t); o.frequency.exponentialRampToValueAtTime(f * 1.9, at + t + .09); g.gain.setValueAtTime(.0001, at + t); g.gain.exponentialRampToValueAtTime(v, at + t + .008); g.gain.exponentialRampToValueAtTime(.0003, at + t + .16); o.connect(g); o.start(at + t); o.stop(at + t + .18); } },
    leap(at) { puffOf('bandpass', 500, 1700, .5, .34, 1.5, at, beside(0), .5); [0, 1, 2, 3].forEach(i => pluck(TUNES[1][i], .26, at + .10 + i * .17)); },
    splash(n, at) { const to = beside(n ? .3 : -.3); puffOf('lowpass', 1500, 300, .5, .62, .45, at, to, .012); puffOf('highpass', 2200, 3400, .4, .16, .7, at + .05, to, .05); if (n) chime(2, .036, at + .35); },
    moon(at) { pluck(TUNES[1][0] / 2, .30, at); pluck(TUNES[1][2] / 2, .20, at + .28); chime(4, .036, at + .55); },
    bells(p, at) { const to = beside(p); for (let i = 0; i < 6; i++) { const t = at + i * .16 + .10 * Math.random(), f0 = [1318, 1568, 1760, 2093, 1175, 1976][i], v = .060 * Math.exp(-i * .16); for (const [r, a, l] of [[1, 1, 1.5], [2.76, .35, .7], [5.4, .12, .3]]) { const o = ctx.createOscillator(), g = gain(0, to); o.frequency.value = f0 * r; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * a, t + .005); g.gain.exponentialRampToValueAtTime(.0002, t + l); o.connect(g); o.start(t); o.stop(t + l + .02); } } },
    floor(i, at) { wood(300 + i * 46, .16, .12, at); pluck([293.66, 311.13, 392, 466.16, 587.33][i], .24, at + .03); if (i === 4) chime(3, .040, at + .25); },
    deer(p, at) { flute(466.16, .10, .9, at + .15); flute(587.33, .09, 1.4, at + .95); },
    star(at) { [1174.66, 932.33, 783.99, 622.25, 587.33].forEach((f, i) => pluck(f / 2, .17, at + i * .09)); chime(5, .040, at + .30); },
    ice(p, big, at) { const to = beside(p); for (const [f, t, v] of big ? [[2300, 0, .17], [1700, .05, .12], [2900, .11, .08], [1300, .19, .10]] : [[2500, 0, .055], [3300, .04, .03]]) { const o = ctx.createOscillator(), g = gain(0, to); o.frequency.setValueAtTime(f, at + t); o.frequency.exponentialRampToValueAtTime(f * .22, at + t + .11); g.gain.setValueAtTime(.0001, at + t); g.gain.exponentialRampToValueAtTime(v, at + t + .003); g.gain.exponentialRampToValueAtTime(.0002, at + t + .15); o.connect(g); o.start(at + t); o.stop(at + t + .17); } puffOf('highpass', 3200, 5200, .7, big ? .10 : .035, .07, at, to, .004); },
    dance(p, at) { flute(783.99, .085, .35, at + .05); flute(932.33, .085, .55, at + .38); flute(783.99, .06, .5, at + 1.25); for (let i = 0; i < 4; i++) puffOf('lowpass', 700, 260, .5, .26, .26, at + .45 + i * .74, beside(p), .07); },
    boat(p, at) { const to = beside(p); wood(128, .11, .22, at, to); wood(150, .07, .20, at + .62, to); puffOf('lowpass', 900, 320, .6, .22, .55, at + .10, to, .12); puffOf('lowpass', 760, 300, .6, .14, .55, at + .85, to, .14); },
    snowfall(p, at) { const to = beside(p); puffOf('bandpass', 2600, 1200, .5, .20, .5, at, to, .03); puffOf('lowpass', 520, 150, .6, .50, .30, at + .85, to, .02); },
    slide(at) { puffOf('bandpass', 700, 1900, .5, .24, 1.0, at, beside(0), .35); puffOf('lowpass', 460, 110, .6, .62, .5, at + 1.15, beside(0), .02); puffOf('lowpass', 420, 120, .6, .34, .4, at + 1.42, beside(.2), .02); },
    flight(at) { TUNES[3].forEach((f, i) => pluck(f / 2, .24, at + i * .10)); flute(783.99, .05, .4, at + 1.0); flute(932.33, .05, .6, at + 1.4); chime(2, .034, at + .6); },
    stroke(p, d, wait, at) { const to = beside(p); puffOf('bandpass', 1500, 850, .6, .55, d + .15, at + wait, to, d * .35); },      // one line of a poem
    press(p, v, at) { const to = beside(p); wood(92, .34 * v, .17, at, to); puffOf('lowpass', 460, 130, .7, .42 * v, .15, at, to, .003); puffOf('bandpass', 2300, 1300, .6, .05 * v, .14, at + .20, to, .03); },
    complete(at) { [293.66, 440, 587.33, 880].forEach((f, i) => pluck(f, .22, at + .15 + i * .13)); chime(4, .034, at + .75); },
    dim(p, at) { const to = beside(p); puffOf('lowpass', 900, 260, .5, .55, .9, at, to, .1); pluck(220, .16, at + .35); chime(1, .020, at + .9); },
    season(n, at) { puffOf('bandpass', 700, 1500, .4, .20, 2.4, at, beside(-.5), 1.0); TUNES[n].slice(0, 3).forEach((f, i) => pluck(f, .26 - .03 * i, at + .35 + i * .42)); chime(n === 3 ? 3 : 2, .036, at + 1.7); },
    mew(p, at) { const g = gain(0, beside(p, 2.2)), f1 = filter('bandpass', 1050, 2.2, g), f2 = filter('bandpass', 2300, 3, gain(.4, g)), o = ctx.createOscillator(); o.type = 'sawtooth'; for (const [t, f] of [[0, 480], [.10, 640], [.24, 690], [.48, 510]]) t ? o.frequency.linearRampToValueAtTime(f, at + t) : o.frequency.setValueAtTime(f, at); f1.frequency.setValueAtTime(700, at); f1.frequency.linearRampToValueAtTime(1350, at + .2); f1.frequency.linearRampToValueAtTime(760, at + .48); g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(.13, at + .09); g.gain.linearRampToValueAtTime(.09, at + .3); g.gain.linearRampToValueAtTime(.0001, at + .5); o.connect(f1); o.connect(f2); o.start(at); o.stop(at + .55); },
    clink(up, at) { wood(up ? 1240 : 980, .05, .30, at); wood(up ? 2150 : 1720, .025, .22, at + .01); if (!up) wood(190, .22, .12, at); },
    pour(p, at) { const to = beside(p, 2.6); puffOf('bandpass', 620, 1250, 1.6, .42, 2.25, at, to, .12); puffOf('highpass', 2600, 3400, .4, .035, 2.1, at + .05, to, .2); for (let i = 0; i < 16; i++) { const t = at + .1 + i * .125 + Math.random() * .06, f = mix(480, 1050, i / 16) * (.9 + .25 * Math.random()), o = ctx.createOscillator(), g = gain(0, to); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.45, t + .06); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.06, t + .008); g.gain.exponentialRampToValueAtTime(.0002, t + .09); o.connect(g); o.start(t); o.stop(t + .1); } },
    stop(p, open, at) { const to = beside(p, .5); wood(open ? 148 : 128, open ? .30 : .42, .20, at, to); wood(open ? 395 : 340, open ? .10 : .16, .09, at + .004, to); puffOf('lowpass', 500, 160, .5, open ? .22 : .34, .14, at, to, .004); if (!open) wood(132, .12, .14, at + .085, to); },
    puff(p, at) { const to = beside(p, 1.6); puffOf('bandpass', 1500, 420, .7, .42, .34, at, to, .04); puffOf('highpass', 2600, 3600, .4, .05, .5, at + .12, to); wood(720, .035, .06, at + .3, to); },
    light(p, at) { const to = beside(p); puffOf('bandpass', 3200, 1700, .8, .20, .22, at, to, .012); puffOf('lowpass', 380, 900, .5, .42, .60, at + .08, to, .16); chime(1, .022, at + .30); },
    gate(at) { wood(410, .16, .12, at); wood(455, .10, .10, at + .24); TUNES[0].forEach((f, i) => pluck(f, .34 - .03 * i, at + .10 + i * .15)); },
    tower(at) { for (let i = 0; i < 5; i++) { wood([330, 392, 440, 523, 587][i], .19, .16, at + i * .13); wood([330, 392, 440, 523, 587][i] * .5, .08, .1, at + .95 + i * .11); } chime(2, .045, at + 1.55); },
    stone(at) { puffOf('bandpass', 900, 1500, .5, .34, 4.6, at, paint, .7); for (let i = 0; i < 15; i++) { const t = at + .25 + i * .24 + Math.random() * .16, f = mix(620, 1500, Math.random()), o = ctx.createOscillator(), g = gain(0, paint); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.7, t + .06); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.11, t + .006); g.gain.exponentialRampToValueAtTime(.0002, t + .10); o.connect(g); o.start(t); o.stop(t + .12); } },
    crane(at) { flute(587.33, .07, 3.4, at + .5); chime(2, .030, at + 7.6); },
    flap(v, at) { puffOf('bandpass', 1900, 1100, .9, .15 * v, .11, at, paint, .018); },
    branch(at) { for (let i = 0; i < 4; i++) puffOf('bandpass', 3600 - i * 300, 2600, .8, (.085 - .014 * i) * 2, .20, at + i * .12, paint, .03); chime(3, .046, at + .22); },
  };
  const brush = gain(0, paint), wetB = filter('bandpass', 1500, .6, brush); noise(1.21, 7).connect(wetB);
  const wash = (v, now = ctx.currentTime) => { brush.gain.setTargetAtTime(v * .16, now, .16); wetB.frequency.setTargetAtTime(950 + 1100 * v, now, .3); };
  // t: seconds of wind, now: the moment to change at
  function set([wi, br, fa, la], t, now = ctx.currentTime, ease = .25) {
    const to = (p, v) => p.setTargetAtTime(v, now, ease), g = drift(t, 0), h = drift(t * 1.3, 5), swell = Math.pow(.5 + .5 * Math.sin(t * .72 + 1.2 * Math.sin(t * .19)), 2);
    to(wind.gain, wi * (.50 + .42 * g)); to(body.frequency, 300 + 130 * g); to(high.gain, br * (.12 + .26 * h));
    to(fall.gain, fa * .62); to(lap.gain, la * .72); to(l1.gain, .30 + 1.0 * swell); to(l2.gain, .04 + .34 * Math.pow(swell, 1.6));
  }
  return { ctx, master, set, bell, colour, wash, string, flute, chime, slide, knock, fusuma, garden, purr, touch };
}

// what the page uses. Browsers keep a page silent until the first click, tap or key press.
export function makeSound() {
  const AC = window.AudioContext || window.webkitAudioContext; let O = null, muted = false, last = '', next = 0, was = 0, vol = 4, seen = -1, inks = [0, 0, 0, 0], jWas = 0, notes = 0, up = false, door = -1, tap = 0; const touched = [];
  try { muted = localStorage.getItem('journey-muted') === '1'; vol = clamp(Math.round(+(localStorage.getItem('journey-volume') || 4)) || 4, 1, 6); } catch { }
  const audible = () => !!O && !muted && O.ctx.state === 'running';
  function start() { if (!AC) return Promise.resolve(); try { if (!O) O = orchestra(new AC()); return O.ctx.resume().catch(() => {}); } catch (e) { console.warn('No sound:', e); return Promise.resolve(); } }
  return {
    available: !!AC, get muted() { return muted; }, get audible() { return audible(); }, get rung() { return was; }, get master() { return O ? O.master.gain.value : 0; }, get state() { return O ? O.ctx.state : 'none'; },
    wake: () => muted ? Promise.resolve() : start(),
    async toggle() { muted = audible(); try { localStorage.setItem('journey-muted', muted ? '1' : '0'); } catch { } if (!muted) await start(); },
    get volume() { return vol; }, get notes() { return notes; },
    async louder(d) { if (d > 0 && !audible()) { muted = false; await start(); } else vol = clamp(vol + d, 1, 6); try { localStorage.setItem('journey-volume', vol); localStorage.setItem('journey-muted', muted ? '1' : '0'); } catch { } },
    // which: the place being coloured, ink: how far each of its four colours has spread
    paint(which, ink, j, playing) {
      const go = audible() && playing && !document.hidden, on = j > jWas; if (which !== seen) { seen = which; inks = ink.slice(); }
      let flow = 0; ink.forEach((v, i) => { const w = inks[i]; flow += Math.abs(v - w); if (!go || !on) return;
        if (w <= .02 && v > .02) { O.colour(which, Math.min(3, ink.filter(x => x > .02).length - 1)); notes++; } else if (w >= .7 && v < .7) { O.colour(which, Math.min(3, ink.filter(x => x < .7).length - 1), true); notes++; } });
      if (O) O.wash(go && on ? clamp(flow * 55) : 0); inks = ink.slice(); jWas = j;
    },
    // the room: how far its doors are open (-1: you are not there)
    // room: the things in it that make a sound for as long as they move
    hall(o, playing, room = null) { if (!O || O.ctx.state !== 'running') { door = o; return; } const go = audible() && playing && !document.hidden && o >= 0, now = O.ctx.currentTime, live = audible() && !document.hidden && room;
      ['doorL', 'doorR'].forEach((id, i) => O.fusuma(i, live ? clamp(room[id].speed * .85) : 0)); O.purr(live ? room.cat.joy : 0); O.garden(live ? Math.max(room.doorL.v, room.doorR.v * .8) : 0);
      O.slide(go && door >= 0 ? clamp(Math.abs(o - door) * 95) : 0); if (go && door >= 0 && door < 1 && o === 1) O.knock(.10); door = o;
      if (go && now > tap) { if (tap) { O.knock(.17); tap = now + 11 + 6 * Math.random(); } else tap = now + 3; } },
    // one touch of one thing. Returns whether it could be heard
    touch(what, ...a) { if (!audible() || document.hidden || !O.touch[what]) return false; touched.push(what); if (touched.length > 40) touched.shift(); O.touch[what](...a, O.ctx.currentTime + .015); return true; }, get touched() { return touched; },
    // each frame. place: the landmark you are standing at, or ''
    frame(j, blend, open, place, t, playing) {
      if (!O || O.ctx.state !== 'running') return; const now = O.ctx.currentTime, on = !muted && playing && !document.hidden;
      O.master.gain.setTargetAtTime(on ? STEPS[vol] * 1.2 : 0, now, on ? (up ? .12 : .9) : .18); if (O.master.gain.value > .05) up = true; if (!on) up = false;
      const a = levels(j), b = open > 0 ? levels(blend) : a; O.set(a.map((v, i) => mix(v, b[i], open)), t);
      if (on && place && place !== last) { O.bell(now + .15, place === 'pagoda' ? 1 : .72); was++; next = now + 24; }                 // you have arrived
      else if (on && place === 'pagoda' && now > next) { O.bell(now + .1, .8); was++; next = now + 21 + 9 * Math.random(); }          // and at the pagoda it keeps ringing the evening in
      if (on || !place) last = place;
    },
    hush: hidden => { if (O) (hidden ? O.ctx.suspend() : muted ? Promise.resolve() : O.ctx.resume()).catch(() => {}); },
  };
}
