// What answers to you at the waterfall: fireflies that follow the cursor, water that parts and ripples, a carp that leaps the fall, the lanterns and the moon.
import * as THREE from 'three';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const RIPS = 8, LAMPS = [[-6.0, 7.0], [6.0, 7.2]];
const away = () => new THREE.Matrix4().makeTranslation(0, -60, 0);
export const fallUniforms = () => ({ lure: { value: new THREE.Vector4(0, 2, 10, 0) }, lampG: { value: new THREE.Vector2(1, 1) }, rush: { value: new THREE.Vector2() }, moonAge: { value: 99 }, cut: { value: new THREE.Vector3(0, 0, 0) }, brush: { value: new THREE.Vector3(9, 9, 0) }, koi: { value: away() }, splash: { value: new THREE.Vector4(0, 0, 0, 99) }, rip: { value: Array.from({ length: RIPS }, () => new THREE.Vector4(0, 0, 99, 0)) } });

const NAMES = { lampL: 'Lantern', lampR: 'Lantern', fall: 'Waterfall: call the carp', moon: 'Moon' };
export const makeFallPlay = ground => (U, cam) => {
  const spots = { lampL: [[LAMPS[0][0], ground(...LAMPS[0]) + 1.57, LAMPS[0][1]], .6], lampR: [[LAMPS[1][0], ground(...LAMPS[1]) + 1.57, LAMPS[1][1]], .6], fall: [[0, 7.6, -5], 2.4], moon: null };
  const S = { lampL: 1, lampR: 1, koi: 99, moon: 99, rush: 0 }, lamp = [1, 1], calls = [], say = (...a) => calls.push(a), v = new THREE.Vector3(), w = new THREE.Vector3(), cur = { x: 9, y: 9, px: 9, py: 9, t: -1e9, vx: 0, vy: 0 };
  let slot = 0, since = 1, wet = false; const at0 = new THREE.Vector3(), A = new THREE.Matrix4(), B = new THREE.Matrix4();
  const see = p => { v.set(...p).applyMatrix4(cam.matrixWorldInverse); const d = -v.z; if (d < 1) return null; const f = cam.projectionMatrix.elements[5]; return [v.x * f / d, v.y * f / d, f / d]; };
  const MO = [.02, .25], at = id => id === 'moon' ? [[cam.position.x + Math.sin(MO[0]) * 900, cam.position.y + MO[1] * 900, cam.position.z - Math.cos(MO[0]) * 900], 74] : spots[id], pan = id => clamp((see(at(id)[0])?.[0] || 0) * .5, -.8, .8);
  const ray = (x, y) => { const f = cam.projectionMatrix.elements[5]; return w.set(x / f, y / f, -1).transformDirection(cam.matrixWorld); };
  // where a look at this point of the screen meets the pool; null if rock or the bridge is there
  function pool(x, y) { const d = ray(x, y), o = cam.position; if (d.y > -.02) return null; const t = -o.y / d.y, X = o.x + d.x * t, Z = o.z + d.z * t; if (Z < -1.4 || Z > 21 || ground(X, Z) > -.1) return null; for (let i = 1; i < 14; i++) { const k = t * i / 14; if (ground(o.x + d.x * k, o.z + d.z * k) > o.y + d.y * k) return null; } return [X, Z]; }
  const ripple = (x, z, k) => { U.rip.value[slot].set(x, z, 0, k); slot = (slot + 1) % RIPS; };
  function pick(x, y, k, fat = 1) { let best = null, small = 1e9; for (const id in spots) { const [p, r] = at(id), q = see(p); if (!q) continue; const R = r * q[2]; if (Math.hypot(x - q[0], y - q[1]) < Math.max(R * fat, .035) && R < small) { small = R; best = id; } } if (!best) { wet = pool(x, y); if (wet) return 'water'; } return best; }
  const marks = () => Object.keys(spots).map(id => { const q = see(at(id)[0]); return { id, x: q?.[0], y: q?.[1], on: !!q && Math.abs(q[0]) < cam.aspect * .97 && Math.abs(q[1]) < .96 && !(id === 'fall' && S.koi < 2.4), say: NAMES[id] + (id.startsWith('lamp') ? S[id] ? ': put out' : ': light' : '') }; });
  function act(id) {
    if (id === 'water') { if (wet) { ripple(...wet, 1.4); say('drop', clamp(wet[0] / 6, -.7, .7)); } return; }
    if (!(id in spots)) return; const p = pan(id);
    if (id.startsWith('lamp')) { S[id] = S[id] ? 0 : 1; say(S[id] ? 'light' : 'puff', p); }
    else if (id === 'fall') { if (S.koi < 2.4) return; S.koi = 0; S.rush = 1; say('leap'); }
    else if (id === 'moon') { if (S.moon < 2) return; S.moon = 0; say('moon'); }
  }
  const wind = (x, y) => { const t = performance.now(); if (t - cur.t > 250) { cur.px = x; cur.py = y; } cur.x = x; cur.y = y; cur.t = t; };
  const FLY = 1.75, way = u => at0.set(-2.5 + 4.4 * u, -1 + 31.5 * u * (1 - u), 5.4 - 3.6 * u);
  function tick(dt) {
    dt = Math.min(dt, .05); if (!dt) return; since += dt; const e = k => 1 - Math.exp(-dt * k), g = e(12); cur.vx += ((cur.x - cur.px) / dt - cur.vx) * g; cur.vy += ((cur.y - cur.py) / dt - cur.vy) * g; cur.px = cur.x; cur.py = cur.y; const sp = Math.hypot(cur.vx, cur.vy), idle = (performance.now() - cur.t) / 1000;
    for (const r of U.rip.value) r.z += dt; { const b = U.brush.value; b.x = cur.x; b.y = cur.y; b.z += (clamp(sp * .5) - b.z) * e(sp > .2 ? 9 : 2); }
    // the fireflies gather round the cursor, never quite catching it, and drift home when it rests for long
    { const L = U.lure.value, d = ray(clamp(cur.x, -3, 3), clamp(cur.y, -1, 1)), o = cam.position, t = (o.z - 11) / Math.max(.2, -d.z), k = e(1.7), y = clamp(o.y + d.y * t, .7, 13); if (idle < 5 && cur.x < 5) { if (L.w < .02) L.set(o.x + d.x * t, y, 11, L.w); L.x += (o.x + d.x * t - L.x) * k; L.y += (y - L.y) * k; L.z = 11; } L.w += ((idle < 5 && cur.x < 5 ? 1 : 0) - L.w) * e(idle < 5 ? .9 : .6); }
    // a hand held in the fall parts it; drawn over the pool it leaves rings
    { const C = U.cut.value, d = ray(cur.x, cur.y), o = cam.position, t = (o.z + 4.6) / Math.max(.2, -d.z), X = o.x + d.x * t, Y = o.y + d.y * t, on = idle < 3 && Math.abs(X) < 3.6 && Y > .3 && Y < 12.6; if (on) { const k = C.z < .03 ? 1 : e(9); C.x += (X - C.x) * k; C.y += (Y - C.y) * k; } C.z += ((on ? 1 : 0) - C.z) * e(on ? 6 : 2.5); }
    if (sp > .25 && since > .2) { const q = pool(cur.x, cur.y); if (q) { since = 0; ripple(...q, .7); } }
    [S.lampL, S.lampR].forEach((x, i) => { lamp[i] += (x - lamp[i]) * e(x ? 3.5 : 7); }); U.lampG.value.set(...lamp);
    { const was = S.koi, t = S.koi += dt, u = t / FLY, K = U.koi.value; if (u < 1) { const p = way(u).clone(), q = way(u + .01).sub(p).normalize(), yaw = Math.atan2(-q.z, q.x); K.makeTranslation(p.x, p.y, p.z).multiply(A.makeRotationY(yaw)).multiply(A.makeRotationZ(Math.asin(clamp(q.y, -1, 1)))).multiply(A.makeRotationX(-.35 + 1.1 * u)).multiply(B.makeScale(1.25, 1.25, 1.25)); } else K.copy(away());
      for (const [k, n] of [[.035, 0], [.965, 1]]) if (was / FLY < k && u >= k) { const p = way(k); ripple(p.x, p.z, 1.6); U.splash.value.set(p.x, 0, p.z, 0); say('splash', n); } U.splash.value.w += dt; }
    S.rush *= Math.exp(-dt * .55); U.rush.value.x = S.rush; U.rush.value.y += dt * S.rush * 5; U.moonAge.value = S.moon += dt;
  }
  return { pool, play: { S, act, calls: () => calls.splice(0) }, spots, pick, marks, wind, tick };
};
