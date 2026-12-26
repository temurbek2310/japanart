// What answers to you at the lake: cranes that dance, a boat that rocks, ice that cracks and heals, snow that slides from pines and roof, and the sun, which calls a flight of cranes.
import * as THREE from 'three';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const PUFFS = 12, CRACKS = 8, CRANES = [[-5.4, 13.6, -.3, 1.5], [-3.6, 10.6, .5, 1.45], [3.0, 14.6, 2.7, 1.35]], BOAT = [6.5, 10.4, .42], PINES = [[-13.6, 6, 7.2, .35], [-8.8, -9.2, 4.6, .3], [17.4, 5.5, 7.4, -.35]];    // x, z, turn, size; pines: x, z, height, lean
// where the lake is frozen; the same sum is done in the sky-and-water shader
export const ICE = `float iceAt(vec2 w){ float v=max((abs(w.x+1.)-6.5)/3.,(w.y-14.2)/3.)+.35*sin(w.x*.55+1.7*sin(w.y*.37))+.25*sin(w.y*.81+w.x*.43); return min(v-.35,(length(w)-6.6)*.5); }`;
const iceAt = (x, z) => Math.min(Math.max((Math.abs(x + 1) - 6.5) / 3, (z - 14.2) / 3) + .35 * Math.sin(x * .55 + 1.7 * Math.sin(z * .37)) + .25 * Math.sin(z * .81 + x * .43) - .35, (Math.hypot(x, z) - 6.6) * .5);
const crown = ([x, z, h, l], ground) => [x + l * h * .4, ground(x, z) + h * .72, z];
export const lakeUniforms = ground => () => ({ craneP: { value: CRANES.map(([x, z, a, s]) => new THREE.Vector4(x, s, z, a)) }, craneT: { value: CRANES.map(() => new THREE.Vector4()) }, craneS: { value: CRANES.map(c => c[3]) }, boatP: { value: new THREE.Vector3(...BOAT) }, boatT: { value: new THREE.Vector2() },
  cracks: { value: Array.from({ length: CRACKS }, () => new THREE.Vector4(0, 0, 99, 0)) }, treeP: { value: PINES.map(p => { const c = crown(p, ground); return new THREE.Vector3(c[0], c[2], p[2] * .55); }) }, bareT: { value: new THREE.Vector3() }, treeC: { value: new THREE.Vector3(0, 0, 1) }, shake: { value: 0 }, roofC: { value: new THREE.Vector2(-1, 2) }, flyAge: { value: 99 },
  brush: { value: new THREE.Vector3(9, 9, 0) }, shed: { value: new THREE.Vector4(0, 0, 0, 99) }, shedR: { value: 1 }, puffs: { value: Array.from({ length: PUFFS }, () => new THREE.Vector4()) }, puffA: { value: new Array(PUFFS).fill(99) } });

export const makeLakePlay = ground => (U, cam) => {
  const spots = { boat: [[BOAT[0], .35, BOAT[1]], 1.5], roof: [[0, 4.9, 2.4], 2.1], sun: null }, NAMES = { boat: 'Boat: rock it', roof: 'Pavilion: shake off the snow', sun: 'Red sun: call the cranes' };
  CRANES.forEach(([x, z, , s], i) => { spots['crane' + i] = [[x, 1.15 * s, z], .85]; NAMES['crane' + i] = 'Crane'; });
  PINES.forEach((p, i) => { spots['pine' + i] = [crown(p, ground), p[2] * .30]; NAMES['pine' + i] = 'Pine: shake off the snow'; });
  const S = { crane: CRANES.map(() => 99), pine: PINES.map(() => 99), roof: 99, sun: 99, shed: 99, boat: { x: 0, v: 0 }, tree: { x: 0, v: 0 } }, calls = [], say = (...a) => calls.push(a), v = new THREE.Vector3(), w = new THREE.Vector3(), cur = { x: 9, y: 9, px: 9, py: 9, t: -1e9, vx: 0, vy: 0 };
  let slot = 0, since = 1, mark = 0, walked = 1, ticked = 9, creak = 9, spot = null;
  const see = p => { v.set(...p).applyMatrix4(cam.matrixWorldInverse); const d = -v.z; if (d < 1) return null; const f = cam.projectionMatrix.elements[5]; return [v.x * f / d, v.y * f / d, f / d]; };
  const at = id => { if (id !== 'sun') return spots[id]; const s = U.sunA.value; return [[cam.position.x + Math.sin(s.x) * 900, cam.position.y + s.y * 900, cam.position.z - Math.cos(s.x) * 900], s.z * 900]; }, pan = id => clamp((see(at(id)[0])?.[0] || 0) * .5, -.8, .8);
  function water(x, y) { const f = cam.projectionMatrix.elements[5], d = w.set(x / f, y / f, -1).transformDirection(cam.matrixWorld), o = cam.position; if (d.y > -.02) return null; const t = -o.y / d.y, X = o.x + d.x * t, Z = o.z + d.z * t; if (t > 60 || ground(X, Z) > -.05 || (Math.abs(X) < 4.3 && Math.abs(Z) < 4.3)) return null; for (let i = 1; i < 14; i++) { const k = t * i / 14; if (ground(o.x + d.x * k, o.z + d.z * k) > o.y + d.y * k) return null; } return [X, Z]; }
  const touch = (x, z, k) => { U.cracks.value[mark].set(x, z, 0, k); mark = (mark + 1) % CRACKS; };
  function pick(x, y, k, fat = 1) { let best = null, small = 1e9; for (const id in spots) { const [p, r] = at(id), q = see(p); if (!q) continue; const R = r * q[2]; if (Math.hypot(x - q[0], y - q[1]) < Math.max(R * fat, .035) && R < small) { small = R; best = id; } } if (!best) { spot = water(x, y); if (spot) return 'water'; } return best; }
  const marks = () => Object.keys(spots).map(id => { const q = see(at(id)[0]); return { id, x: q?.[0], y: q?.[1], on: !!q && Math.abs(q[0]) < cam.aspect * .97 && Math.abs(q[1]) < .95 && !(id === 'roof' && S.roof < 8) && !(id.startsWith('pine') && S.pine[+id[4]] < 8), say: NAMES[id] }; });
  function act(id) {
    if (id === 'water') { if (spot) { const ice = iceAt(...spot) > 0; touch(...spot, ice ? 1.9 : 1.4); say(ice ? 'ice' : 'drop', clamp(spot[0] / 9, -.7, .7), 1); } return; }
    if (!(id in spots)) return; const p = pan(id);
    if (id.startsWith('crane')) { const i = +id[5]; if (S.crane[i] < 4.6) return; S.crane[i] = 0; [1, 2].forEach(n => { const o = (i + n) % 3; if (S.crane[o] > 4.6) S.crane[o] = -.45 - .5 * n; }); say('dance', p); }        // where one dances the others join in
    else if (id.startsWith('pine')) { const i = +id[4]; if (S.pine[i] < 8) return; const c = crown(PINES[i], ground); S.pine[i] = 0; U.treeC.value.set(c[0], c[2], PINES[i][2] * .55); U.shed.value.set(...c, 0); U.shedR.value = PINES[i][2] * .34; S.shed = 0; S.tree.x = 0; S.tree.v = 2.4; say('snowfall', p); }
    else if (id === 'roof') { if (S.roof < 8) return; S.roof = 0; U.shed.value.set(0, 4.5, 3.9, 0); U.shedR.value = 3.6; S.shed = -.35; say('slide'); }
    else if (id === 'boat') { S.boat.v += (S.boat.x > 0 ? -1 : 1) * 1.5; touch(BOAT[0], BOAT[1], 2); say('boat', p); }
    else if (id === 'sun') { if (S.sun < 6) return; S.sun = 0; say('flight'); }
  }
  const wind = (x, y) => { const t = performance.now(); if (t - cur.t > 250) { cur.px = x; cur.py = y; } cur.x = x; cur.y = y; cur.t = t; };
  function tick(dt) {
    dt = Math.min(dt, .05); if (!dt) return; since += dt; walked += dt; ticked += dt; creak += dt; const e = k => 1 - Math.exp(-dt * k), g = e(12); cur.vx += ((cur.x - cur.px) / dt - cur.vx) * g; cur.vy += ((cur.y - cur.py) / dt - cur.vy) * g; cur.px = cur.x; cur.py = cur.y;
    const sp = Math.hypot(cur.vx, cur.vy), A = U.puffA.value; for (let i = 0; i < PUFFS; i++) A[i] += dt; for (const c of U.cracks.value) c.z += dt;
    if (sp > .35 && since > .24) { since = 0; const k = Math.min(1, 3.2 / sp); U.puffs.value[slot].set(cur.x, cur.y, cur.vx * k, cur.vy * k); A[slot] = 0; slot = (slot + 1) % PUFFS; }
    { const b = U.brush.value; b.x = cur.x; b.y = cur.y; b.z += (clamp(sp * .5) - b.z) * e(sp > .2 ? 9 : 2); }
    if (sp > .2 && walked > .26) { const q = water(cur.x, cur.y); if (q) { walked = 0; const ice = iceAt(...q) > 0; touch(...q, ice ? .9 : .6); if (ice && ticked > .55) { ticked = 0; say('ice', clamp(q[0] / 9, -.7, .7), 0); } } }
    const q = see(spots.boat[0]), near = q && Math.hypot(cur.x - q[0], (cur.y - q[1]) * 1.6) < 1.7 * q[2] && sp > .3 ? 1 : 0, B = S.boat, T = S.tree, n = Math.max(1, Math.ceil(dt / .012)), h = dt / n;
    for (let i = 0; i < n; i++) { B.v += (-9 * B.x - .75 * B.v + near * clamp(cur.vx, -3, 3) * 1.1) * h; B.x = clamp(B.x + B.v * h, -.36, .36); T.v += (-48 * T.x - 3 * T.v) * h; T.x = clamp(T.x + T.v * h, -.4, .4); }
    if (near && creak > 1.8 && Math.abs(B.x) > .07) { creak = 0; touch(BOAT[0], BOAT[1], 1.2); say('boat', clamp(q[0] * .5, -.8, .8)); }
    U.boatT.value.set(B.x, Math.abs(B.v) * .05); U.shake.value = T.x; U.shed.value.w = S.shed += dt;
    CRANES.forEach(([x, z, , s], i) => { const was = S.crane[i], t = S.crane[i] += dt, open = ease(t / .55) * ease((4.3 - t) / .7), hop = t > .7 && t < 3.6 ? Math.max(0, Math.sin((t - .7) * 2 * Math.PI / 1.45)) : 0; U.craneT.value[i].set(open, .30 + .72 * Math.sin(t * 8.5), hop * .55 * s, open * (.16 + .16 * Math.sin(t * 4.3))); for (const m of [1.42, 2.87]) if (was < m && t >= m) touch(x, z, 1); });
    { const b = S.pine.map(t => ease(t / .5) * (1 - ease((t - 7) / 9))); S.pine = S.pine.map(t => t + dt); U.bareT.value.set(...b); }
    { const t = S.roof += dt; U.roofC.value.set(t < 6 ? -.15 + 1.4 * Math.pow(clamp(t / 1.0), 1.7) : -1, t < 6 ? 2 : (t - 6) / 9 * 1.2); }
    U.flyAge.value = S.sun += dt;
  }
  return { play: { S, act, calls: () => calls.splice(0) }, spots, pick, marks, wind, tick, water };
};
