// The things in the room you can touch: what moves, how it moves, and what the cursor is pointing at. room.js draws them, sound.js gives them a voice.
import * as THREE from 'three';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const PART = { lampL: 2, lampR: 3, tailL: 4, tailR: 5, doorL: 6, doorR: 8, gate: 10, tower: 11, stone: 16, crane: 17, wingL: 18, wingR: 19, kettle: 20, stream: 21, tea: 22, cat: 40, branch: 50 }, PARTS = 22;      // numbers a vertex carries; from 2 on they pick a matrix
export const CUPS = [[.17, .13], [.31, -.10]];            // from the middle of the table
export const shelf = P => { const a = P.A + .10, b = P.B; return { gate: [mix(a, b, .24), 1.1975, .42], tower: [mix(a, b, .70), 1.5375, .42], stone: [mix(a, b, .28), .46, .44], crane: [mix(a, b, .76), .53, .46] }; };
export const panels = (ZB, ZD) => [0, 1, 2, 3].map(i => [mix(ZB + .1, ZD - .1, i / 4), mix(ZB + .1, ZD - .1, (i + 1) / 4)]);
const NAMES = { lampL: 'Lantern', lampR: 'Lantern', doorL: 'Garden doors', doorR: 'Garden doors', gate: 'Little gate', tower: 'Little pagoda', stone: 'Waterfall stone', crane: 'Paper crane', branch: 'Blossoms', cat: 'Cat: stroke me', kettle: 'Kettle: pour tea', andon: 'Paper lamp', window: 'Window', seatL: 'Cushion: sit down', seatR: 'Cushion: sit down' }, SEASONS = ['spring', 'summer', 'autumn', 'winter'];

export function makePlay({ ZB, ZD, TAN, petals, side = 1 }) {
  const V = (...a) => new THREE.Vector3(...a), part = Array.from({ length: PARTS }, () => new THREE.Matrix4()), A = new THREE.Matrix4(), B = new THREE.Matrix4(), E = new THREE.Euler(), Qn = new THREE.Quaternion(), one = V(1, 1, 1), tmp = V();
  // turn about a point, then move
  const pose = (n, at, rx, ry, rz, dx = 0, dy = 0, dz = 0, s = 1) => { E.set(rx, ry, rz, 'YXZ'); return part[n - 2].compose(tmp.set(at[0] + dx, at[1] + dy, at[2] + dz), Qn.setFromEuler(E), one.setScalar(s)).multiply(A.makeTranslation(-at[0], -at[1], -at[2])); };
  const lamp = () => ({ x: 0, z: 0, vx: 0, vz: 0, t: 0, vt: 0, lx: 0, lz: 0, on: 1, want: 1 }), S = { lampL: lamp(), lampR: lamp(), doorL: { v: 0, to: 0, from: 0, t: 1, speed: 0 }, doorR: { v: 0, to: 0, from: 0, t: 1, speed: 0 }, gate: 9, tower: 9, stone: 9, crane: 99, branch: { x: 0, z: 0, vx: 0, vz: 0, f: 0 },
    cat: { joy: 0, hold: -99, yaw: 0, turn: 0, roll: 0, rise: 0, shut: 0, ph: 0, amp: 0 }, seat: { on: null, v: 0, x: 0, to: 0 }, andon: { on: 1, want: 1 }, season: { at: 2, to: 2, t: 1, has: () => false }, tea: { t: 99, cup: 0, level: [.55, .55], full: [0, 0], steam: 1, steamAt: 0 } };
  let P = null, X = null, cam = null, path = null, clock = 0, flap = 0, glint = [0, 0, 0, 0], loose = 0; const calls = [], cur = { x: 0, y: 0, px: 0, py: 0, t: -1e9, vx: 0, vy: 0 };
  const say = (what, ...a) => calls.push([what, ...a]), pan = x => clamp(x / 3, -.8, .8);
  const POUR = 5.7, pet = k => { const c = S.cat; if (c.hold < -6) say('mew', pan(spots.cat[0][0])); c.hold = 3.6; c.joy = Math.min(1, c.joy + k); };
  const spots = {};                                                    // id: [centre, half size]
  function fit(p) {
    P = p; X = shelf(P); const D = panels(ZB, ZD), zc = (D[1][0] + D[2][1]) / 2, lz = ZD + mix(.55, 1, P.up), g = mix(1.12, .92, P.up);
    Object.assign(spots, { lampL: [[-P.lan, P.lanY, lz], [.19 * g, .27 * g, .19 * g]], lampR: [[P.lan, P.lanY, lz], [.19 * g, .27 * g, .19 * g]], doorL: [[-P.B + .05, 1.04, zc], [.05, 1.02, (D[3][1] - D[0][0]) / 2]], doorR: [[P.B - .05, 1.04, zc], [.05, 1.02, (D[3][1] - D[0][0]) / 2]],
      gate: [[X.gate[0], X.gate[1] + .14, X.gate[2]], [.19, .16, .07]], tower: [[X.tower[0], X.tower[1] + .25, X.tower[2]], [.12, .29, .11]], stone: [[X.stone[0], X.stone[1] + .09, X.stone[2]], [.19, .13, .12]], crane: [[X.crane[0], X.crane[1] + .05, X.crane[2]], [.17, .11, .11]], branch: [[P.vase[0], P.vase[1] + mix(.80, .62, P.up), P.vase[2] + .06], [.24 * mix(1, .72, P.up), mix(.62, .45, P.up), .16]],
      seatL: [[P.table[0] - P.table[2] - .36, .05, P.table[1]], [.29, .05, .29]], seatR: [[P.table[0] + P.table[2] + .36, .05, P.table[1]], [.29, .05, .29]], andon: [[P.lamp[0], .42, P.lamp[2]], [.19, .40, .19]], window: [[P.win[0], P.win[1], ZB + .03], [P.win[2], P.win[2], .03]], cat: [[P.cat[0], .33, P.cat[2] - .02], [.16, .28, .17]], kettle: [[P.table[0] - .15, .48, P.table[1]], [.17, .15, .13]], cup0: [[P.table[0] + CUPS[0][0], .40, P.table[1] + CUPS[0][1]], [.06, .05, .06]], cup1: [[P.table[0] + CUPS[1][0], .40, P.table[1] + CUPS[1][1]], [.06, .05, .06]] });
  }
  function act(id, quiet) {
    const c = spots[id]?.[0]; if (!c) return; if (id !== 'doorL' && id !== 'doorR' && id !== 'cat' && id !== 'andon' && id !== 'window' && !id.startsWith('seat')) glint = [...c, 1];
    if (id === 'lampL' || id === 'lampR') { const L = S[id], s = id === 'lampL' ? -1 : 1; L.want = L.want ? 0 : 1; L.vx -= .75; L.vz += s * .45; L.vt += s * 3.4; say(L.want ? 'light' : 'puff', pan(c[0])); }
    else if (id === 'doorL' || id === 'doorR') { const d = S[id]; d.from = d.v; d.to = d.to ? 0 : 1; d.t = 0; }
    else if (id === 'gate') { S.gate = 0; say('gate'); } else if (id === 'tower') { if (S.tower > 1.6) { S.tower = 0; say('tower'); } } else if (id === 'stone') { S.stone = 0; say('stone'); }
    else if (id === 'crane') { if (S.crane < 9) return; S.crane = 0; flap = 0; say('crane'); const z = clamp((cam ? cam.position.z : 5) - 1.9, 1.25, 3.1), k = mix(1, .5, P.up), [x, y, w] = X.crane; path = new THREE.CatmullRomCurve3([[x, y, w], [x - .10, y + .10, w + .55], [x - .55 * k, 1.05, mix(w, z, .75)], [.35 * k, 1.42, z], [-P.A * .80 * k, 1.72, z * .92], [-P.A * .95 * k, 1.55, z * .6], [-.2, 1.30, 1.25], [x - .75 * k, .95, 1.45], [x - .22, y + .16, w + .55], [x, y, w]].map(q => V(...q)), false, 'centripetal'); }
    else if (id.startsWith('seat')) { const s = S.seat; if (s.on === id) return; s.on = id; s.to = c[0]; if (s.v < .01) s.x = c[0]; say('sit', pan(c[0])); }
    else if (id === 'andon') { const L = S.andon; L.want = L.want ? 0 : 1; say(L.want ? 'light' : 'dim', pan(c[0])); }
    else if (id === 'window') { const y = S.season, to = (y.at + 1) % 4; if (y.t < 1 || !y.has(to)) return; y.to = to; y.t = 0; say('season', to); }
    else if (id === 'cat') pet(1);
    else if (id === 'kettle' || id.startsWith('cup')) { const T = S.tea; if (T.t < POUR) return; T.t = 0; T.cup = id === 'cup0' ? 0 : id === 'cup1' ? 1 : T.level[1] < T.level[0] - .02 ? 1 : 0; say('clink', 1); }
    else if (id === 'branch') { S.branch.vx += (Math.random() < .5 ? -1 : 1) * 1.5; S.branch.vz += .5; S.branch.f = 1; petals.shed(P.blooms, 16); say('branch'); }
  }
  const stand = () => { if (S.seat.on) { S.seat.on = null; say('stand'); } };
  // where a point is on the screen: middle 0, half the height 1; null when behind you
  const see = c => { const m = cam.matrixWorldInverse.elements, z = -(m[2] * c[0] + m[6] * c[1] + m[10] * c[2] + m[14]); return z < .35 ? null : [(m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12]) / (z * TAN), (m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13]) / (z * TAN), z]; };
  const wind = (x, y) => { const t = performance.now(); if (t - cur.t > 250) { cur.px = x; cur.py = y; } cur.x = x; cur.y = y; cur.t = t; };
  // the push a stroke of the cursor gives to something at c
  const push = (c, r) => { const sp = Math.hypot(cur.vx, cur.vy); if (sp < .15 || !cam) return null; const q = see(c); if (!q) return null; const w = Math.exp(-((q[0] - cur.x) ** 2 + (q[1] - cur.y) ** 2) / (r * r)); return w < .03 ? null : [clamp(cur.vx, -5, 5) * w, clamp(cur.vy, -5, 5) * w]; };
  function step(dt, view, gap) {
    if (!P || !dt) return; cam = view; clock += dt; const g = 1 - Math.exp(-dt * 12); cur.vx += ((cur.x - cur.px) / dt - cur.vx) * g; cur.vy += ((cur.y - cur.py) / dt - cur.vy) * g; cur.px = cur.x; cur.py = cur.y; glint[3] *= Math.exp(-dt * 1.5);
    for (const [i, id] of ['lampL', 'lampR'].entries()) {
      const L = S[id], [x, y, z] = spots[id][0], f = push(spots[id][0], .30), top = [x, 2.93, z]; let fx = .035 * Math.sin(clock * .7 + i * 2.1) + .02 * Math.sin(clock * 1.9 + i), fz = .03 * Math.sin(clock * .53 + i * 1.3);
      if (f) { fz += f[0] * 2.3; fx -= f[1] * 1.5; L.vt += f[0] * dt * 3.2; }
      const n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (let q = 0; q < n; q++) { L.vx += (fx - 10.5 * L.x - .55 * L.vx) * h; L.vz += (fz - 10.5 * L.z - .55 * L.vz) * h; L.vt += (-2.6 * L.t - .50 * L.vt) * h; L.x = clamp(L.x + L.vx * h, -.55, .55); L.z = clamp(L.z + L.vz * h, -.55, .55); L.t += L.vt * h; }
      const lag = 1 - Math.exp(-dt * 5); L.lx += (L.x - L.lx) * lag; L.lz += (L.z - L.lz) * lag; L.on += (L.want - L.on) * (1 - Math.exp(-dt * (L.want ? 3.2 : 7)));
      pose(PART[id], top, L.x, L.t, L.z); const m = part[PART[id] - 2], a = [x, y - .24 * mix(1.12, .92, P.up), z]; E.set((L.lx - L.x) * 1.5, 0, (L.lz - L.z) * 1.5); B.makeTranslation(...a).multiply(A.makeRotationFromEuler(E)).multiply(A.makeTranslation(-a[0], -a[1], -a[2])); part[PART[i ? 'tailR' : 'tailL'] - 2].multiplyMatrices(m, B);
      L.at = tmp.set(x, y, z).applyMatrix4(m).toArray();
    }
    for (const id of ['doorL', 'doorR']) {
      const d = S[id], was = d.v; if (d.t < 1) { d.t = Math.min(1, d.t + dt / (.35 + 1.15 * Math.abs(d.to - d.from))); d.v = mix(d.from, d.to, ease(d.t)); if (d.t >= 1 && Math.abs(d.to - d.from) > .02) say('stop', pan(spots[id][0][0]), d.to); } d.speed = Math.abs(d.v - was) / dt;
      const D = panels(ZB, ZD), w = (D[1][1] - D[1][0]) * .93; part[PART[id] - 2].makeTranslation(0, 0, 2 * w * d.v); part[PART[id] - 1].makeTranslation(0, 0, Math.max(0, 2 * w * d.v - w));      // the first door picks the second one up on its way
    }
    // the little gate hops; the storeys of the pagoda turn one after another; the stone only trembles while water runs down it
    { const t = S.gate += dt, k = Math.exp(-t * 2.6); pose(PART.gate, X.gate, 0, .30 * k * Math.sin(t * 9), .13 * k * Math.sin(t * 13), 0, .055 * k * Math.abs(Math.sin(t * 6.5))); }
    { const t = S.tower += dt; for (let i = 0; i < 5; i++) { const u = clamp((t - i * .11) / 1.25), up = Math.sin(Math.PI * clamp((t - i * .05) / (.75 + i * .10))); pose(PART.tower + i, X.tower, 0, ease(u) * Math.PI * 2 * (i % 2 ? -1 : 1), 0, 0, .012 * i * Math.max(0, up)); } }
    { const t = S.stone += dt, k = Math.max(0, 1 - t / .5); pose(PART.stone, X.stone, 0, 0, .02 * k * Math.sin(t * 40)); }
    { const t = S.crane += dt, D = 9, c = X.crane, u = clamp(t / D); let beat = 0, spread = 0; if (path && u < 1) { const e = mix(u, ease(u), .8), p = path.getPointAt(e), q = path.getTangentAt(clamp(e, .002, .998)), away = ease(u / .06) * ease((1 - u) / .07); { const f0 = Math.floor(flap / 6.2832); flap += dt * mix(9, 15, clamp(q.y * 2 + .4)); if (Math.floor(flap / 6.2832) > f0) say('flap', away); } beat = Math.sin(flap) * away; spread = away; const yaw = Math.atan2(-q.z, q.x), next = path.getTangentAt(clamp(e + .03, 0, .998)), bank = clamp((Math.atan2(-next.z, next.x) - yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI, -.5, .5);
        E.set(-bank * .9 * away, 0, 0); pose(PART.crane, c, 0, 0, 0, p.x - c[0], p.y - c[1] + .012 * beat, p.z - c[2], 1 + .8 * away); const m = part[PART.crane - 2]; m.copy(A.makeTranslation(p.x, p.y + .012 * beat, p.z)).multiply(A.makeRotationY(yaw * away)).multiply(A.makeRotationZ(q.y * .5 * away)).multiply(A.makeRotationX(-bank * .9 * away)).multiply(A.makeScale(...Array(3).fill(1 + .8 * away))).multiply(A.makeTranslation(-c[0], -c[1], -c[2])); spots.crane[0] = [p.x, p.y + .05, p.z]; }
      else { path = null; part[PART.crane - 2].identity(); spots.crane[0] = [c[0], c[1] + .05, c[2]]; if (t < 60) S.crane = 60; }
      for (const s of [-1, 1]) { B.makeTranslation(...c).multiply(A.makeRotationX(s * (.80 * spread + .62 * beat))).multiply(A.makeTranslation(-c[0], -c[1], -c[2])); part[PART[s < 0 ? 'wingL' : 'wingR'] - 2].multiplyMatrices(part[PART.crane - 2], B); } }
    { const b = S.branch, f = push(spots.branch[0], .24); let fx = .10 * Math.sin(clock * .8), fz = .06 * Math.sin(clock * .6 + 1); if (f) { fx += f[0] * 5; fz -= f[1] * 2.5; const hit = Math.hypot(f[0], f[1]); b.f = Math.max(b.f, clamp(hit * .5)); loose += hit * dt * 3.2; if (loose > 1) { loose = 0; petals.shed(P.blooms, 1); } }
      const n = Math.max(1, Math.ceil(dt / .01)), h = dt / n; for (let q = 0; q < n; q++) { b.vx += (fx - 60 * b.x - 3.2 * b.vx) * h; b.vz += (fz - 60 * b.z - 3.2 * b.vz) * h; b.x = clamp(b.x + b.vx * h, -.3, .3); b.z = clamp(b.z + b.vz * h, -.3, .3); } b.f *= Math.exp(-dt * 1.6); }
    { const s = S.seat; s.v = clamp(s.v + (s.on ? dt : -dt) / 2.5); s.x += (s.to - s.x) * (1 - Math.exp(-dt * 1.8)); }
    S.andon.on += (S.andon.want - S.andon.on) * (1 - Math.exp(-dt * 2.1)); if (Math.abs(S.andon.want - S.andon.on) < .002) S.andon.on = S.andon.want; { const y = S.season; if (y.t < 1) { y.t = Math.min(1, y.t + dt / 2.8); if (y.t >= 1) y.at = y.to; } }
    { // the cat looks round at whoever strokes it, shuts its eyes and purrs; left alone, it watches you a little and goes back to the print
      const c = S.cat, sp = Math.hypot(cur.vx, cur.vy); if (performance.now() - cur.t < 160 && sp > .12 && pick(cur.x, cur.y, gap, 1.05) === 'cat') pet(dt * 1.5 * clamp(sp, .5, 2)); else c.hold -= dt; const e = k => 1 - Math.exp(-dt * k);
      if (c.hold < 3.3) c.joy *= Math.exp(-dt * (c.hold > 0 ? .55 : 1.6)); c.turn += ((c.hold > 0 ? 1 : 0) - c.turn) * e(c.hold > 0 ? 2.6 : 1.5); c.yaw = -side * 2.25 * ease(c.turn); c.roll += ((c.joy * (.13 + .07 * Math.sin(clock * 1.9))) * side - c.roll) * e(4); c.rise += (c.joy * (.012 + .004 * Math.sin(clock * 4.2)) - c.rise) * e(5);
      const blink = c.turn > .7 && (clock % 3.1) < .22 ? 1 : 0; c.shut += (Math.max(blink, c.joy > .42 ? 1 : 0) - c.shut) * e(blink ? 22 : 7); c.ph = (c.ph + dt * c.joy * 1.5) % (Math.PI * 200); c.amp += (c.joy * .035 - c.amp) * e(2); }
    { // tea: lifted off its stand, carried over, tipped, and put back
      const T = S.tea, was = T.t, t = T.t += dt, [tx, zt] = P.table, at = [tx - .17, .448, zt], [cx, cz] = CUPS[T.cup]; if (t < POUR) {
        const lift = ease(t / .8) * ease((POUR - t) / .8), go = ease((t - .3) / 1.1) * ease((5.35 - t) / 1.1), a = .62 * ease((t - 1.2) / .65) * ease((4.35 - t) / .6), c = Math.cos(a), s = Math.sin(a), tipX = .189 * c + .042 * s, tipY = .042 * c - .189 * s;
        const over = cx - .012 - (-.17) - (.189 * .8139 + .042 * .5810), dy = lift * .176; pose(PART.kettle, at, 0, 0, -a, over * go, dy, cz * go); const f = ease((t - 1.75) / .2) * ease((3.85 - t) / .2);
        if (was < 1.75 && t >= 1.75) { say('pour', pan(tx + cx)); if (T.steamAt !== T.cup) { T.steam = 0; T.steamAt = T.cup; } } if (was < POUR - .12 && t >= POUR - .12) say('clink', 0);
        if (f > .5) { T.level[T.cup] = Math.min(1, T.level[T.cup] + dt * .22); T.full[T.cup] = 22; } const top = at[1] + dy + tipY, y0 = .364 + .024 + .024 * T.level[T.cup], fall = ease((t - 1.75) / .22); part[PART.stream - 2].compose(tmp.set(at[0] + over * go + tipX - .003, mix(top, y0, fall), zt + cz * go), Qn.identity(), one.set(f > .01 ? f : 0, Math.max(1e-4, (top - y0) * fall), f > .01 ? f : 0));
      } else { part[PART.kettle - 2].identity(); part[PART.stream - 2].makeScale(0, 0, 0); if (t > 1e4) T.t = 99; }
      CUPS.forEach(([x, z], i) => { T.full[i] -= dt; if (T.full[i] < 0) T.level[i] += (.55 - T.level[i]) * (1 - Math.exp(-dt * .12)); const l = T.level[i], y = .364 + .024 + .026 * l, r = mix(.80, 1, Math.min(1, l * 1.4)); part[PART.tea - 2 + i].compose(tmp.set((tx + x) * (1 - r), y - .414, (zt + z) * (1 - r)), Qn.identity(), one.set(r, 1, r)); });
      T.steam += ((t > 1.75 && t < 14 ? 2.1 : 1) - T.steam) * (1 - Math.exp(-dt * .9)); }
    petals.drop(dt, cam, cur, P, ZB, TAN);
  }
  // what is under a point of the screen. Nearest first; from outside, only what can be seen between the paper doors
  function pick(x, y, gap, fat = 1) {
    if (!P || !cam) return null; const o = cam.position, d = V(x * TAN, y * TAN, -1).transformDirection(cam.matrixWorld); let best = null, far = 1e9;
    for (const [id, [c, h]] of Object.entries(spots)) { let t0 = 0, t1 = 1e9; const f = id[0] === 'd' ? 1 : fat; for (let i = 0; i < 3; i++) { const p = o.getComponent(i), v = d.getComponent(i) || 1e-6; let a = (c[i] - h[i] * f - p) / v, b = (c[i] + h[i] * f - p) / v; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
      if (t1 < t0 || t0 < .3 || t0 > far) continue; if (o.z > ZD && c[2] < ZD) { const t = (ZD - o.z) / d.z; if (Math.abs(o.x + d.x * t) > gap - .02 || o.y + d.y * t > 2.1) continue; } best = id; far = t0; }
    return best;
  }
  // the dot of a pair of doors slides along the wall, so it stays in sight as you walk in
  const doorDot = (x, gap) => { const seen = []; for (let i = 0; i <= 24; i++) { const at = [x, 1.05, mix(ZB + .2, ZD - .2, i / 24)], q = see(at); if (q && Math.abs(q[0]) < cam.aspect * .93 && Math.abs(q[1]) < .9 && pick(q[0], q[1], gap)?.[0] === 'd') seen.push(at); } return seen[Math.floor(seen.length * .55)] || [x, 1.05, mix(ZB, ZD, .42)]; };
  const marks = gap => cam && P ? Object.entries(spots).map(([id, [c, h]]) => { const at = id[0] === 'd' ? doorDot(c[0], gap) : id === 'branch' ? [c[0], c[1] + h[1] * .35, c[2]] : id.startsWith('lamp') ? S[id].at || c : c, q = see(at), on = q && Math.abs(q[0]) < cam.aspect * .97 && Math.abs(q[1]) < .95 && (id === pick(q[0], q[1], gap)); return { id, x: q?.[0], y: q?.[1], on: !!on && id !== S.seat.on && !(id === 'crane' && path) && !id.startsWith('cup') && !(id === 'kettle' && S.tea.t < POUR), say: NAMES[id] + (id[0] === 'd' ? S[id].to ? ': close' : ': open' : id.startsWith('lamp') ? S[id].want ? ': put out' : ': light' : id === 'andon' ? S.andon.want ? ': dim' : ': light' : id === 'window' ? ': ' + SEASONS[((S.season.t < 1 ? S.season.to : S.season.at) + 1) % 4] : '') }; }) : [];
  return { part, S, fit, act, stand, step, wind, pick, marks, spots, get glint() { return glint; }, calls: () => calls.splice(0), get flow() { const t = S.stone; return ease(t / .5) * ease((5.5 - t) / 1.6); }, get flying() { return !!path; }, get flap() { return flap; } };
}
