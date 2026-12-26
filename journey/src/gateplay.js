// What answers to you at the torii gate: lanterns, the bell on the rope, two stone foxes, the cherry trees, the sun, and the petals in the air.
import * as THREE from 'three';
import { ground, FOX } from './land.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const PUFFS = 12;
export const gateUniforms = () => ({ rope: { value: new THREE.Vector2() }, foxT: { value: new THREE.Vector4() }, foxP: { value: FOX.map(([x, z]) => new THREE.Vector3(x, ground(x, z) + 1.45, z)) }, lampG: { value: new THREE.Vector2(1, 1) }, shake: { value: new THREE.Vector2() }, brush: { value: new THREE.Vector3(9, 9, 0) }, shed: { value: new THREE.Vector4(0, 0, 0, 99) }, shedR: { value: 1 }, sunAge: { value: 99 },
  puffs: { value: Array.from({ length: PUFFS }, () => new THREE.Vector4()) }, puffA: { value: new Array(PUFFS).fill(99) } });

const NAMES = { lampL: 'Lantern', lampR: 'Lantern', bell: 'Bell: ring it', foxL: 'Stone fox', foxR: 'Stone fox', treeL: 'Cherry tree: shake it', treeR: 'Cherry tree: shake it', sun: 'Red sun' };
export function makeGatePlay(U, cam) {
  const spots = { lampL: [[-2.75, ground(-2.75, 4.3) + 1.57, 4.3], .55], lampR: [[2.15, ground(2.15, 4.3) + 1.57, 4.3], .55], bell: [[0, 4.0, .4], .55], foxL: [[FOX[0][0], ground(...FOX[0]) + 1.25, FOX[0][1]], .72], foxR: [[FOX[1][0], ground(...FOX[1]) + 1.25, FOX[1][1]], .72], treeL: [[-7.6, 6.3, -3], 2.1], treeR: [[7.4, 3.2, -.6], 2.9], sun: null };
  const S = { lampL: 1, lampR: 1, bell: { x: 0, v: 0, z: 0, w: 0 }, fox: [9, 9], tree: [{ x: 0, v: 0 }, { x: 0, v: 0 }], sun: 99, shed: 99 }, lamp = [1, 1];
  const calls = [], say = (...a) => calls.push(a), v = new THREE.Vector3(), cur = { x: 9, y: 9, px: 9, py: 9, t: -1e9, vx: 0, vy: 0 }; let slot = 0, since = 1, clock = 0;
  const see = p => { v.set(...p).applyMatrix4(cam.matrixWorldInverse); const d = -v.z; if (d < 1) return null; const f = cam.projectionMatrix.elements[5]; return [v.x * f / d, v.y * f / d, f / d]; };
  const at = id => id === 'sun' ? [[cam.position.x, cam.position.y + .092 * 900, cam.position.z - 900], 72] : spots[id], pan = id => clamp((see(at(id)[0])?.[0] || 0) * .5, -.8, .8);
  function pick(x, y, k, fat = 1) { let best = null, small = 1e9; for (const id in spots) { const [p, r] = at(id), q = see(p); if (!q) continue; const R = r * q[2], g = Math.max(R * fat, .035); if (Math.hypot(x - q[0], y - q[1]) < g && R < small) { small = R; best = id; } } return best; }
  const marks = () => Object.keys(spots).map(id => { const q = see(at(id)[0]); if (q && id === 'sun') q[1] -= .055 * q[2] * 900; return { id, x: q?.[0], y: q?.[1], on: !!q && Math.abs(q[0]) < cam.aspect * .97 && Math.abs(q[1]) < .93, say: NAMES[id] + (id.startsWith('lamp') ? S[id] ? ': put out' : ': light' : '') }; });
  function act(id) {
    if (!(id in spots)) return; const p = pan(id);
    if (id.startsWith('lamp')) { S[id] = S[id] ? 0 : 1; say(S[id] ? 'light' : 'puff', p); }
    else if (id === 'bell') { S.bell.v += (S.bell.x > 0 ? -1 : 1) * 1.6; S.bell.w += 1.1; say('suzu', p); }
    else if (id.startsWith('fox')) { S.fox[id === 'foxL' ? 0 : 1] = 0; say('fox', p, id === 'foxL' ? 0 : 1); }
    else if (id.startsWith('tree')) { const i = id === 'treeL' ? 0 : 1, [c, r] = spots[id]; S.tree[i].v += (Math.random() < .5 ? -1 : 1) * 2.6; U.shed.value.set(...c, 0); U.shedR.value = r; S.shed = 0; say('branch'); }
    else if (id === 'sun') { if (S.sun < 2) return; S.sun = 0; say('sun'); }
  }
  const wind = (x, y) => { const t = performance.now(); if (t - cur.t > 250) { cur.px = x; cur.py = y; } cur.x = x; cur.y = y; cur.t = t; };
  function tick(dt) {
    dt = Math.min(dt, .05); if (!dt) return; clock += dt; since += dt; const g = 1 - Math.exp(-dt * 12); cur.vx += ((cur.x - cur.px) / dt - cur.vx) * g; cur.vy += ((cur.y - cur.py) / dt - cur.vy) * g; cur.px = cur.x; cur.py = cur.y;
    const sp = Math.hypot(cur.vx, cur.vy), A = U.puffA.value; for (let i = 0; i < PUFFS; i++) A[i] += dt;
    if (sp > .35 && since > .24) { since = 0; const k = Math.min(1, 3.2 / sp); U.puffs.value[slot].set(cur.x, cur.y, cur.vx * k, cur.vy * k); A[slot] = 0; slot = (slot + 1) % PUFFS; }        // each stroke leaves a puff of air behind that carries petals along and fades
    { const b = U.brush.value; b.x = cur.x; b.y = cur.y; b.z += (clamp(sp * .5) - b.z) * (1 - Math.exp(-dt * (sp > .2 ? 9 : 2))); }
    const near = id => { const q = see(spots[id][0]); if (!q) return 0; const d = Math.hypot(cur.x - q[0], cur.y - q[1]) / (spots[id][1] * q[2] * 1.5); return sp > .15 ? Math.exp(-d * d) : 0; };
    const n = Math.max(1, Math.ceil(dt / .012)), h = dt / n, B = S.bell, nb = near('bell'), nt = ['treeL', 'treeR'].map(near);
    for (let i = 0; i < n; i++) { B.v += (-22 * B.x - 1.1 * B.v + nb * clamp(cur.vx, -4, 4) * 3) * h; B.x = clamp(B.x + B.v * h, -.45, .45); B.w += (-22 * B.z - 1.1 * B.w - nb * clamp(cur.vy, -4, 4) * 2) * h; B.z = clamp(B.z + B.w * h, -.4, .4); S.tree.forEach((T, j) => { T.v += (-48 * T.x - 3 * T.v + nt[j] * clamp(cur.vx, -4, 4) * 1.6) * h; T.x = clamp(T.x + T.v * h, -.4, .4); }); }
    U.rope.value.set(B.x, B.z); U.shake.value.set(S.tree[0].x, S.tree[1].x);
    [S.lampL, S.lampR].forEach((w, i) => { lamp[i] += (w - lamp[i]) * (1 - Math.exp(-dt * (w ? 3.5 : 7))); }); U.lampG.value.set(...lamp);
    // a fox looks up at you, tips its head and nods, then turns back to stone
    S.fox = S.fox.map(t => t + dt); const F = S.fox.map((t, i) => [ease(t / .5) * ease((3.4 - t) / .8), t, i ? 1 : -1]); U.foxT.value.set(F[0][0] * .55, F[1][0] * -.55, F[0][0] * (.24 + .10 * Math.sin(F[0][1] * 5)), F[1][0] * -(.24 + .10 * Math.sin(F[1][1] * 5)));
    U.shed.value.w = S.shed += dt; U.sunAge.value = S.sun += dt;
  }
  const play = { S, act, calls: () => calls.splice(0) };
  return { play, spots, pick, marks, wind, tick };
}
