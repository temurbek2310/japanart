// What answers to you at the pagoda: its five lit floors, the wind bells under the eaves, the maples, the lanterns, a deer in the grass, and the moon.
import * as THREE from 'three';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const PUFFS = 12, LAMPS = [[8.2, -1], [8.2, 1], [14.4, -1], [14.4, 1], [20.8, -1], [20.8, 1]], DEER = [-5.7, 7.6, 1.45];        // x, z, size
const TREES = { treeA: [-7.8, 2.6, 9.4], treeB: [7.6, 3.4, 8.6], treeC: [-8.6, 13.5, 6.4], treeD: [9.2, 15, 6.8] };
export const pagodaUniforms = ground => () => ({ lights: { value: new Array(11).fill(1) }, bells: { value: new THREE.Vector2() }, shake: { value: 0 }, treeC: { value: new THREE.Vector3(0, 0, 1) }, deerP: { value: new THREE.Vector3(DEER[0] + .50 * DEER[2], ground(DEER[0], DEER[1]) + 1.02 * DEER[2], DEER[1]) }, deerT: { value: new THREE.Vector4(-1.95, 0, 0, 0) }, starAge: { value: 99 },
  brush: { value: new THREE.Vector3(9, 9, 0) }, shed: { value: new THREE.Vector4(0, 0, 0, 99) }, shedR: { value: 1 }, puffs: { value: Array.from({ length: PUFFS }, () => new THREE.Vector4()) }, puffA: { value: new Array(PUFFS).fill(99) } });

export const makePagodaPlay = (ground, pathX) => (U, cam) => {
  const spots = { floors: [[0, 8.6, 2], 2.3], bells: [[4.4, 3.95, 4.4], .75], deer: [[DEER[0] + .2, ground(DEER[0], DEER[1]) + 1.15, DEER[1]], 1.15], moon: null }, NAMES = { floors: 'Pagoda: light the floors', bells: 'Wind bells', deer: 'Deer', moon: 'Moon' };
  LAMPS.forEach(([z, s], i) => { const x = pathX(z) + s * 2.55; spots['lamp' + i] = [[x, ground(x, z) + 1.57, z], .55]; NAMES['lamp' + i] = 'Lantern'; });
  for (const id in TREES) { const [x, z, h] = TREES[id]; spots[id] = [[x, ground(x, z) + h * .66, z], h * .27]; NAMES[id] = 'Maple: shake it'; }
  const S = { lamp: LAMPS.map(() => 1), floors: 99, moon: 99, deer: 99, shed: 99, tree: { x: 0, v: 0 }, bell: { x: 0, v: 0, z: 0, w: 0 } }, lit = new Array(11).fill(1), calls = [], say = (...a) => calls.push(a), v = new THREE.Vector3(), cur = { x: 9, y: 9, px: 9, py: 9, t: -1e9, vx: 0, vy: 0 };
  let slot = 0, since = 1, rung = 9;
  const see = p => { v.set(...p).applyMatrix4(cam.matrixWorldInverse); const d = -v.z; if (d < 1) return null; const f = cam.projectionMatrix.elements[5]; return [v.x * f / d, v.y * f / d, f / d]; };
  const at = id => id === 'moon' ? [[cam.position.x + Math.sin(.40) * 900, cam.position.y + .50 * 900, cam.position.z - Math.cos(.40) * 900], 52] : spots[id], pan = id => clamp((see(at(id)[0])?.[0] || 0) * .5, -.8, .8);
  function pick(x, y, k, fat = 1) { let best = null, small = 1e9; for (const id in spots) { const [p, r] = at(id), q = see(p); if (!q) continue; const R = r * q[2]; if (Math.hypot(x - q[0], y - q[1]) < Math.max(R * fat, .035) && R < small) { small = R; best = id; } } return best; }
  const marks = () => Object.keys(spots).map(id => { const q = see(at(id)[0]), lamp = id.startsWith('lamp'); return { id, x: q?.[0], y: q?.[1], on: !!q && Math.abs(q[0]) < cam.aspect * .97 && Math.abs(q[1]) < .95 && !(id === 'floors' && S.floors < 4), say: NAMES[id] + (lamp ? S.lamp[+id[4]] ? ': put out' : ': light' : '') }; });
  const jingle = p => { say('bells', p); rung = 0; };
  function act(id) {
    if (!(id in spots)) return; const p = pan(id);
    if (id.startsWith('lamp')) { const i = +id[4]; S.lamp[i] = S.lamp[i] ? 0 : 1; say(S.lamp[i] ? 'light' : 'puff', p); }
    else if (id.startsWith('tree')) { const [x, z, h] = TREES[id], y = ground(x, z); U.treeC.value.set(x, z, h * .55); U.shed.value.set(x, y + h * .62, z, 0); U.shedR.value = h * .30; S.shed = 0; S.tree.x = 0; S.tree.v = (Math.random() < .5 ? -1 : 1) * 2.6; say('branch'); }
    else if (id === 'bells') { S.bell.v += 2.2; S.bell.w += 1.4; jingle(p); }
    else if (id === 'floors') { if (S.floors < 4) return; S.floors = 0; say('puff', 0); }
    else if (id === 'deer') { if (S.deer < 5) return; S.deer = 0; say('deer', p); }
    else if (id === 'moon') { if (S.moon < 2) return; S.moon = 0; say('star'); }
  }
  const wind = (x, y) => { const t = performance.now(); if (t - cur.t > 250) { cur.px = x; cur.py = y; } cur.x = x; cur.y = y; cur.t = t; };
  function tick(dt) {
    dt = Math.min(dt, .05); if (!dt) return; since += dt; rung += dt; const e = k => 1 - Math.exp(-dt * k), g = e(12); cur.vx += ((cur.x - cur.px) / dt - cur.vx) * g; cur.vy += ((cur.y - cur.py) / dt - cur.vy) * g; cur.px = cur.x; cur.py = cur.y;
    const sp = Math.hypot(cur.vx, cur.vy), A = U.puffA.value; for (let i = 0; i < PUFFS; i++) A[i] += dt;
    if (sp > .35 && since > .24) { since = 0; const k = Math.min(1, 3.2 / sp); U.puffs.value[slot].set(cur.x, cur.y, cur.vx * k, cur.vy * k); A[slot] = 0; slot = (slot + 1) % PUFFS; }
    { const b = U.brush.value; b.x = cur.x; b.y = cur.y; b.z += (clamp(sp * .5) - b.z) * e(sp > .2 ? 9 : 2); }
    // a sweep across the tower is a gust that sets every bell swinging
    const q = see([0, 7.3, 0]), over = q && Math.abs(cur.x - q[0]) < 5.2 * q[2] && Math.abs(cur.y - q[1]) < 8 * q[2] && sp > .5 ? 1 : 0, B = S.bell, T = S.tree, n = Math.max(1, Math.ceil(dt / .012)), h = dt / n;
    for (let i = 0; i < n; i++) { B.v += (-34 * B.x - 1.0 * B.v + over * clamp(cur.vx, -4, 4) * 3.5) * h; B.x = clamp(B.x + B.v * h, -.6, .6); B.w += (-34 * B.z - 1.0 * B.w - over * clamp(cur.vy, -4, 4) * 2.5) * h; B.z = clamp(B.z + B.w * h, -.5, .5); T.v += (-48 * T.x - 3 * T.v) * h; T.x = clamp(T.x + T.v * h, -.4, .4); }
    if (over && rung > 1.6 && Math.abs(B.x) + Math.abs(B.z) > .12) jingle(clamp(cur.x * .5, -.8, .8));
    U.bells.value.set(B.x, B.z); U.shake.value = T.x; U.shed.value.w = S.shed += dt;
    // the lights go out from the top down, then climb again floor by floor
    { const was = S.floors, t = S.floors += dt; for (let i = 0; i < 5; i++) { const on = 1.35 + i * .42, w = t < (4 - i) * .13 || t > on ? 1 : 0; if (was < on && t >= on) say('floor', i); lit[6 + i] += (w - lit[6 + i]) * e(w ? 6 : 14); } }
    S.lamp.forEach((w, i) => { lit[i] += (w - lit[i]) * e(w ? 3.5 : 7); }); for (let i = 0; i < 11; i++) U.lights.value[i] = lit[i];
    // the deer grazes; called, it lifts its head, looks at you a while, and goes back to the grass
    { const t = S.deer += dt, up = ease(t / .7) * ease((5.2 - t) / 1.1), look = ease((t - .45) / .5) * ease((4.6 - t) / .7), c = performance.now() / 1000; U.deerT.value.set((1 - up) * (-1.95 + .07 * Math.sin(c * 1.9) + .05 * Math.sin(c * 5.3)), -.95 * look, up * (Math.sin(t * 9) > .72 ? 1 : 0), 0); }
    U.starAge.value = S.moon += dt;
  }
  return { play: { S, act, calls: () => calls.splice(0) }, spots, pick, marks, wind, tick };
};
