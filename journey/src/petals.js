// The petals outside the doors: light things with drag, moved by the air. A faint breeze, the draught of the opening doors, and the wind your cursor (or finger) makes.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, PI = Math.PI;
export const MANY = 100, SHED = 44, ALL = MANY + SHED;         // SHED: petals that can come loose from the branch in the vase
export function makePetals(R, ZD) {
  const at = new Float32Array(ALL * 4), turn = new Float32Array(ALL * 4), p = [];                    // at: place, own number; turn: three angles, size
  for (let i = 0; i < MANY; i++) p.push({ r: R(), q: R(), x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, c: 0, wa: 0, wb: 0, wc: 0, ph: R() * 7, s: 0, down: false, life: 0, wait: 0, on: false, gx: 0, gy: 0, gz: 0 });
  let X = 0, n = 0, was = 0, last = null; const cur = { x: 0, y: 0, vx: 0, vy: 0, px: 0, py: 0, live: false, t: -1e9 };
  const flat = f => { f.a = -PI / 2 + (R() - .5) * .3; f.b = (R() - .5) * .3; f.c = R() * 6.3; };
  const fall = (f, any) => { f.x = (R() * 2 - 1) * X - .3; f.y = any ? .1 + R() * 2.9 : 3 + R() * .5; f.z = ZD + .25 + R() * 2; f.vx = f.vz = f.gx = f.gy = f.gz = 0; f.vy = -.35; f.a = R() * 6; f.b = R() * 6; f.c = R() * 6; f.down = false; f.s = 0; f.wait = 0; f.out = false; };
  function sow(half) {
    X = half; n = Math.round(clamp(MANY * X / 4.6, 30, MANY)); const heaps = Array.from({ length: 5 }, () => [(R() * 2 - 1) * X, ZD + .2 + R() * .9]);
    p.forEach((f, i) => { f.on = i < n; if (i < n * .16) { fall(f, true); f.s = 1; return; } const h = heaps[i % 5], loose = R() < .45; f.x = loose ? (R() * 2 - 1) * X : clamp(h[0] + (R() + R() - 1) * .55, -X, X); f.z = loose ? ZD + .14 + R() * 1.3 : clamp(h[1] + (R() + R() - 1) * .28, ZD + .14, ZD + 1.44); f.y = 0; flat(f); f.down = true; f.s = 1; f.out = false; f.wait = 0; f.life = 5 + R() * 45; });
  }
  // the pointer, in screen units: middle is 0, half the height is 1
  const wind = (x, y) => { const t = performance.now(); if (t - cur.t > 250) { cur.px = x; cur.py = y; } cur.x = x; cur.y = y; cur.t = t; };
  function step(wt, cam, half, open, gap, still) {
    if (!X || Math.abs(half - X) > .25) { sow(half); last = wt; }
    let dt = last === null ? 0 : clamp(wt - last, 0, .05); last = wt; if (still) dt = 0;
    if (dt > 0) {
      let ix = (cur.x - cur.px) / dt, iy = (cur.y - cur.py) / dt; const sp = Math.hypot(ix, iy), m = sp > 5 ? 5 / sp : 1; ix *= m; iy *= m; const x0 = cur.px, y0 = cur.py, sx = cur.x - x0, sy = cur.y - y0, sl = sx * sx + sy * sy; cur.px = cur.x; cur.py = cur.y;
      const g = 1 - Math.exp(-dt * (Math.hypot(ix, iy) > Math.hypot(cur.vx, cur.vy) ? 14 : 3.2)); cur.vx += (ix - cur.vx) * g; cur.vy += (iy - cur.vy) * g; const speed = Math.hypot(cur.vx, cur.vy);
      const V = cam.matrixWorldInverse.elements, M = cam.matrixWorld.elements, pr = cam.projectionMatrix.elements, asp = pr[5] / pr[0], tan = 1 / pr[5], pull = clamp((open - was) / dt, 0, .8) * 2.6;
      for (let i = 0; i < n; i++) {
        const f = p[i]; if (f.wait > 0) { f.wait -= dt; if (f.wait <= 0) fall(f, false); continue; }
        // the air here
        const gust = Math.pow(.5 + .5 * Math.sin(wt * .42 - f.x * .55 - f.z * .3), 6) * (.5 + .5 * Math.sin(wt * .13 + 1)); let ax = .05 + .42 * gust, ay = 0, az = .06 * Math.sin(wt * .5 + f.x), hit = 0;
        if (pull > 0 && f.z > ZD - .6) { const q = pull * Math.exp(-Math.pow(f.x / (gap + .55), 2) - Math.max(0, f.z - ZD) * .8); az -= q; ay += q * .22; hit += q; }
        if (speed > .05) {
          const cx = V[0] * f.x + V[4] * f.y + V[8] * f.z + V[12], cy = V[1] * f.x + V[5] * f.y + V[9] * f.z + V[13], d = -(V[2] * f.x + V[6] * f.y + V[10] * f.z + V[14]);
          if (d > .3) {
            const u = cx / (d * tan), v = cy / (d * tan), k = sl > 1e-9 ? clamp(((u - x0) * sx + (v - y0) * sy) / sl, 0, 1) : 1, du = u - x0 - sx * k, dv = v - y0 - sy * k, w = Math.exp(-(du * du + dv * dv) / .062);
            if (w > .02) {
              const S = Math.min(d * tan, 1.5) * .85 * w, wx = cur.vx * S, wy = cur.vy * S, a = Math.hypot(wx, wy), low = clamp(1 - f.y * 2.5, 0, 1), side = (f.r - .5) * 1.1;       // on the boards, a stroke up the screen drives them away from you, and any stroke lifts them
              const e = 1 - Math.exp(-dt * 16); f.gx += (M[0] * wx + M[4] * wy - wy * side - f.gx) * e; f.gy += ((M[1] * wx + M[5] * wy) * (1 - low * .8) + a * mix(.18, .62, f.q) * (.35 + low) - f.gy) * e; f.gz += (M[2] * wx + M[6] * wy - low * wy * .9 + wx * side - f.gz) * e; hit += a;
            }
          }
        }
        // a petal keeps some of the gust that caught it, so it floats on a little after the hand has passed
        ax += f.gx; ay += f.gy; az += f.gz; const fade = Math.exp(-dt * mix(1.1, 2.4, f.r)); f.gx *= fade; f.gy *= Math.exp(-dt * mix(1.0, 1.9, f.q)); f.gz *= fade;
        const am = Math.hypot(ax, ay, az), lim = am > 3.4 ? 3.4 / am : 1; ax *= lim; ay *= lim; az *= lim;
        const sill = f.z > ZD + 1.5 ? -.5 : 0; f.ph += dt * mix(2.2, 3.6, f.q);
        if (f.down) {
          if (hit > .22 + .30 * f.r) { f.down = false; f.vy = Math.max(f.vy, ay * .6 + .12); f.wa = (R() - .5) * 9; f.wb = (R() - .5) * 7; }
          else { // lying: held by the wood, it only creeps and turns with a gust
            const slip = clamp((Math.hypot(ax, az) - .16) * 2.2, 0, 1) * .55, e = 1 - Math.exp(-dt * 7); f.vx += (ax * slip - f.vx) * e; f.vz += (az * slip - f.vz) * e; f.vy = 0; f.y = sill; f.c += f.vx * dt * 5 * (f.r - .5); const ea = 1 - Math.exp(-dt * 6), ga = -PI / 2 + Math.round((f.a + PI / 2) / PI) * PI + (f.q - .5) * .3 + slip * .35 * Math.sin(f.ph * 2), gb = Math.round(f.b / PI) * PI + (f.r - .5) * .28; f.a += (ga - f.a) * ea; f.b += (gb - f.b) * ea; f.life -= dt; if (f.life < 0) f.out = true;
          }
        }
        if (!f.down) { // falling: it glides from side to side, and hangs for a moment at each end
          const c = 1 - Math.exp(-dt * 4.2), sw = Math.sin(f.ph), ty = -mix(.34, .52, f.r) - .16 * Math.cos(f.ph * 2); f.vx += (ax + .34 * sw - f.vx) * c; f.vy += (ay + ty - f.vy) * c; f.vz += (az + .20 * Math.cos(f.ph * .8 + f.r * 6) - f.vz) * c;
          const e = 1 - Math.exp(-dt * 2.2), v = Math.hypot(f.vx, f.vz); f.wa += (1.3 * sw + v * (f.q - .3) * 5 - f.wa) * e; f.wb += (1.1 * Math.cos(f.ph * .9) + v * (f.r - .5) * 6 - f.wb) * e; f.wc += (.7 * (f.r - .5) + v * (f.q - .5) * 3 - f.wc) * e; f.a += f.wa * dt; f.b += f.wb * dt; f.c += f.wc * dt;
        }
        const zb = f.z; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
        const through = Math.abs(f.x) < gap - .03; if (zb >= ZD + .09 && f.z < ZD + .10 && !through) { f.z = ZD + .10; f.vz = Math.abs(f.vz) * .2; } else if (zb < ZD && f.z > ZD - .1 && !through) { f.z = ZD - .1; f.vz = 0; } if (f.z < ZD - 2.7) { f.z = ZD - 2.7; f.vz = 0; } if (f.z > ZD + 3) f.z = ZD + 3;
        const floor = f.z > ZD + 1.5 ? -.5 : 0; if (!f.down && f.y <= floor && f.vy <= .05) { f.y = floor; if (floor < 0) f.out = true; f.down = true; f.vy = 0; f.life = 22 + R() * 40; }
        if (Math.abs(f.x) > X + .5 || f.y > 4 || (open < .03 && f.z < ZD)) f.out = true;
        f.s = clamp(f.s + (f.out ? -dt * 1.1 : dt * 1.6), 0, 1); if (f.out && f.s <= 0) { f.wait = .3 + R() * 9; }
      }
    }
    was = open;
    for (let i = 0; i < MANY; i++) { const f = p[i], j = i * 4; at[j] = f.x; at[j + 1] = f.y + .006; at[j + 2] = f.z; at[j + 3] = f.r; turn[j] = f.a; turn[j + 1] = f.b; turn[j + 2] = f.c; turn[j + 3] = i < n && f.wait <= 0 ? f.s : 0; }
  }
  // ---- petals of the vase: they come loose, drift down, lie a while and are gone
  const free = Array.from({ length: SHED }, () => ({ s: 0, on: false, wait: 0 })); let turnTo = 0, busy = false;
  function shed(from, many) { if (!from?.length) return; for (let i = 0; i < many; i++) { const f = free[turnTo = (turnTo + 1) % SHED], c = from[Math.floor(R() * from.length)]; Object.assign(f, { on: true, wait: many > 1 ? R() * .9 : 0, x: c[0], y: c[1], z: c[2] + .01, vx: (R() - .5) * .5, vy: R() * .12, vz: .10 + R() * .35, a: R() * 6, b: R() * 6, c: R() * 6, ph: R() * 6, r: R(), q: R(), s: 0, life: 9 + R() * 8, down: false }); } }
  function drop(dt, cam, w, P, ZB, TAN) {
    busy = false; const V = cam.matrixWorldInverse.elements, speed = Math.hypot(w.vx, w.vy), [tx, tz, ta, tb] = P.table;
    free.forEach((f, i) => { const j = (MANY + i) * 4; if (f.on) { busy = true; if (f.wait > 0) f.wait -= dt; else {
      let ax = .03, az = .05, ay = 0; if (speed > .3) { const d = -(V[2] * f.x + V[6] * f.y + V[10] * f.z + V[14]); if (d > .3) { const u = (V[0] * f.x + V[4] * f.y + V[8] * f.z + V[12]) / (d * TAN) - w.x, v = (V[1] * f.x + V[5] * f.y + V[9] * f.z + V[13]) / (d * TAN) - w.y, k = Math.exp(-(u * u + v * v) / .05); ax += clamp(w.vx, -5, 5) * k * .8; az -= clamp(w.vy, -5, 5) * k * .4; ay = clamp(speed, 0, 5) * k * .4; } }
      const table = Math.abs(f.x - tx) < ta && Math.abs(f.z - tz) < tb && f.y > .33, floor = table ? .362 : f.z < ZB + .05 ? .148 : 0;
      if (f.down && Math.hypot(ax, az, ay) > .35) { f.down = false; f.vy = .25; }
      if (f.down) { f.vx = f.vz = 0; const e = 1 - Math.exp(-dt * 7); f.a += (-PI / 2 + Math.round((f.a + PI / 2) / PI) * PI + (f.q - .5) * .3 - f.a) * e; f.b += (Math.round(f.b / PI) * PI - f.b) * e; }
      else { f.ph += dt * mix(2.4, 3.8, f.q); const e = 1 - Math.exp(-dt * 3.6), sw = Math.sin(f.ph); f.vx += (ax + .30 * sw - f.vx) * e; f.vz += (az + .16 * Math.cos(f.ph * .8 + f.r * 6) - f.vz) * e; f.vy += (ay - mix(.30, .46, f.r) - .14 * Math.cos(f.ph * 2) - f.vy) * e; f.a += (1.6 * sw + .6) * dt; f.b += 1.4 * Math.cos(f.ph * .9) * dt; f.c += (f.r - .5) * 1.6 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z = Math.max(.02, f.z + f.vz * dt); if (f.y <= floor && f.vy < .05) { f.y = floor; f.down = true; } }
      f.life -= dt; f.s = clamp(f.s + (f.life < 0 ? -dt * .7 : dt * 5), 0, 1); if (f.life < 0 && f.s <= 0) f.on = false; } }
      at[j] = f.x || 0; at[j + 1] = (f.y || 0) + .005; at[j + 2] = f.z || 0; at[j + 3] = f.r || 0; turn[j] = f.a || 0; turn[j + 1] = f.b || 0; turn[j + 2] = f.c || 0; turn[j + 3] = f.on && f.wait <= 0 ? f.s * .72 : 0; });
  }
  return { shed, drop, get busy() { return busy; }, free, at, turn, step, wind, list: p, get count() { return n; } };
}
