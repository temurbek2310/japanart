import * as THREE from 'three';
import { layerVert, layerFrag, birdVert, birdFrag, sprayVert, sprayFrag, leafVert, leafFrag, paperFrag, postFrag } from './shaders.js';
import { drawPage, drawRoller } from './scrollart.js';
import { LAYERS, IMAGES } from './layers.gen.js';

const LOOP = 60;               // seconds for one seamless cycle
const D = 1500;                // eye to print, in art px
// The frame follows the window's shape: AW x AH art px, its top edge at TOP, its foot always at 1040.
// q = 0 is the original portrait print, q = 1 the 16:9 landscape; everything slides between the two. ex: extra width past 16:9
let AW = 1849, AH = 1040, TOP = 0, q = 1, ex = 0;
const FRAME = { value: new THREE.Vector4(AW, AH, TOP, q) };
const SKY = 0, MIST = 1, WATER = 2, ROCK = 3, PINE = 4, HAZE = 5;

// The portrait art is taken apart and laid out to fit the window. s, at: scale and position in the 16:9 landscape; tall: the same in the portrait
// print (default: exactly where it was drawn); ex: its share of any width past 16:9; show: the range of q over which it appears.
const L = { s: 1.35, at: [0, -364] };          // left group: the torii island
const R = { at: [1113, 0], ex: 1 };            // right group: pines, cliffs, waterfall
const SUN = { s: 1.3, at: [472, 12], ex: .35 };
const PAGODA = { at: [1050, 0], ex: 1 };
// Back to front. mir: carry on past the art's edge [stretch, bend, bend length, right fold], bend: how the far side differs [fold wander, flattening, about y, slant], win/soft: soft-edged window
const STACK = [
  { n: 'sky', mode: HAZE, haze: true },
  { n: 'sky', mode: SKY, ...SUN, win: [-40, -20, 610, 430], soft: [130, 50, 190, 150], tallWin: [-60, 4, 800, 700], tallSoft: [1, 12, 1, 1] },
  { n: 'skycloud', mode: MIST, s: .95, flip: true, at: [1849, 20], tall: { at: [752, -330] }, ex: 1, seed: 3.1 },
  { birds: true },
  { n: 'skycloud', mode: MIST, ...SUN, seed: 1.3, mir: [.62, 34, 170, 1e4], bend: [84, .75, 300, 0] },
  { n: 'mountains', mode: ROCK, s: .8, at: [1010, 100], tall: { s: .8, at: [-60, 100] }, ex: .8, show: [.30, .60], mir: [.9, 24, 200, 1e4], fade: .62 },
  { n: 'mountains', mode: ROCK, s: 1.25, at: [560, -120], ex: .4, mir: [.8, -40, 260, 1e4], fade: .9 },
  { n: 'farcliff', mode: ROCK, ...R, fade: .95 },
  { n: 'pagoda', mode: ROCK, ...PAGODA },
  { n: 'mist1', mode: MIST, ...R, seed: 2.2, mir: [.8, -52, 300, 1e4], bend: [130, .1, 640, 0] },
  { n: 'mist1', mode: MIST, at: [0, 20], tall: { at: [0, 20] }, ex: .1, show: [.05, .30], seed: 4.9, win: [-60, 380, 640, 800], soft: [1, 1, 260, 1] },
  { n: 'mist3', mode: MIST, seed: 6.4, puff: { win: [148, 860, 352, 964], soft: [40, 1, 1, 34], y: -270, from: [60, 500], to: [480, 1300], phase: .62 } },
  { n: 'water', mode: WATER, s: [1.7, 1], at: [0, 0], wide: true, mir: [1, 0, 1, 600], bend: [0, 0, 0, 1.1] },
  { n: 'midcliff', mode: ROCK, ...R, fall: 1 },
  { spray: true },
  { n: 'mist2', mode: MIST, ...R, seed: 3.7 },
  { n: 'mist2', mode: MIST, s: [1.15, 1], at: [640, -34], tall: { at: [-40, -34] }, ex: .5, show: [.30, .60], seed: 9.2, win: [190, 590, 470, 838], soft: [1, 1, 150, 60], fade: .9 },
  { n: 'mist3', mode: MIST, seed: 8.2, puff: { win: [148, 860, 352, 964], soft: [40, 1, 1, 34], y: -92, from: [40, 420], to: [440, 1150], phase: .34 } },
  { n: 'island', mode: ROCK, ...L },
  { n: 'mist3', mode: MIST, ...L, seed: 4.4 },
  { n: 'nearrock', mode: ROCK, ...L },
  { n: 'toppine', mode: PINE, ...R, seed: 2.0 },
  { leaves: true },
  { n: 'pine', mode: PINE, ...R, seed: 0.0 },
  { n: 'mist4', mode: MIST, ...L, seed: 7.7 },
];
const mix = (a, b, k) => a + (b - a) * k, clamp = THREE.MathUtils.clamp, ramp = (v, a, b) => { const x = clamp((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const pair = v => [v ?? 1].flat().concat(v ?? 1).slice(0, 2);
// where something sits in the current frame
function placed(c) {
  const a = pair(c.tall?.s), b = pair(c.s), t = c.tall?.at || [0, 0], w = c.at || [0, 0];
  return { s: [mix(a[0], b[0], q) * (c.wide && ex ? AW / 1849 : 1), mix(a[1], b[1], q)], at: [mix(t[0], w[0], q) + ex * (c.ex || 0), mix(t[1], w[1], q)] };
}
// choose the frame for a window of this shape. Upright screens get more sky on top (and lose a sliver at the sides), wide ones more room in the middle
function frameFor(asp) {
  if (asp >= 736 / 1040) { AH = 1040; AW = Math.abs(asp - 16 / 9) < .002 ? 1849 : Math.min(asp * 1040, 2427); }
  else { AW = 736; AH = Math.min(mix(650, 736, clamp((asp - .46) / (736 / 1040 - .46), 0, 1)) / asp, 1413); }
  TOP = 1040 - AH; q = clamp((AW - 736) / 1113, 0, 1); ex = Math.max(0, AW - 1849); FRAME.value.set(AW, AH, TOP, q);
}

const canvas = document.querySelector('canvas');
const still = e => { document.documentElement.classList.add('still'); console.warn('Showing the still picture:', e?.message || e); };
if (!document.createElement('canvas').getContext('webgl2')) { still('no WebGL 2'); throw new Error('This browser has no WebGL 2'); }
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // shaders already emit display colours
renderer.autoClear = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color().setRGB(.945, .925, .886, THREE.LinearSRGBColorSpace);
const camera = new THREE.PerspectiveCamera(); camera.matrixAutoUpdate = true;
// one small noise tile shared by every shader
const NOISE = (() => { const a = new Uint8Array(65536); let s = 99; for (let i = 0; i < a.length; i++) a[i] = (s = (s * 16807) % 2147483647) >> 12 & 255;
  const x = new THREE.DataTexture(a, 256, 256, THREE.RedFormat); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.minFilter = x.magFilter = THREE.LinearFilter; x.unpackAlignment = 1; x.needsUpdate = true; return { value: x }; })();
const T = { value: 0 }, PX = { value: 1 }, UD = { value: D };

const loadTex = async (src, mip) => {
  const img = new Image(); img.src = src; await img.decode();
  const x = new THREE.Texture(img);
  x.flipY = false; x.colorSpace = THREE.NoColorSpace; x.premultiplyAlpha = false;
  x.generateMipmaps = mip; x.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  x.anisotropy = 4; x.needsUpdate = true; return x;
};

function layerMesh(cfg, order, tex) {
  const l = LAYERS[cfg.n], E = 18, p = cfg.puff;
  const m = new THREE.ShaderMaterial({
    vertexShader: layerVert, fragmentShader: layerFrag, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    defines: { MODE: cfg.mode, FALL: cfg.fall ? 1 : 0, MIR: cfg.mir ? 1 : 0 },
    uniforms: {
      t: T, noise: NOISE, frame: FRAME, D: UD, map: { value: tex[cfg.n] }, aux: { value: tex[cfg.n + '_a'] }, rect: { value: new THREE.Vector4(l.x, l.y, l.w, l.h) },
      box: { value: new THREE.Vector4() }, depth: { value: new THREE.Vector4(0, 0, 0, 1) }, lump: { value: 0 },
      seed: { value: cfg.seed || 0 }, fade: { value: cfg.fade ?? 1 }, slide: { value: new THREE.Vector2() }, scale: { value: new THREE.Vector2(1, 1) },
      flip: { value: cfg.flip ? 1 : 0 }, mir: { value: new THREE.Vector4(...(cfg.mir || [1, 0, 1, 1e4])) }, bend: { value: new THREE.Vector4(...(cfg.bend || [0, 0, 0, 0])) }, vis: { value: 1 },
      win: { value: new THREE.Vector4() }, winSoft: { value: new THREE.Vector4() },
    },
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 40, 40), m);
  mesh.frustumCulled = false; mesh.renderOrder = order;
  const U = m.uniforms;
  mesh.userData.arrange = () => {               // fit this layer to the current frame
    const k = Math.min(1, q * 3), { s: [sx, sy], at } = placed(cfg), all = [-1e4, -1e4, 2e4, 2e4], one = [1, 1, 1, 1];
    let w = p ? p.win : cfg.win || all, soft = p ? p.soft : cfg.soft || one;
    if (cfg.tallWin) { w = w.map((v, i) => mix(cfg.tallWin[i], v, k)); soft = soft.map((v, i) => mix(cfg.tallSoft[i], v, k)); }
    let x0 = l.x - E, x1 = l.x + l.w + E, y0 = l.y - E, y1 = l.y + l.h + E;
    if (cfg.mir) { y0 -= 60; y1 += 60; x0 = Math.max(-(l.x + l.w) / cfg.mir[0] - E, -at[0] / sx - 40); if (cfg.mir[3] < 1e4) { x1 = (AW - at[0]) / sx + 40; U.mir.value.w = mix(672, cfg.mir[3], k); } }
    if (p || cfg.win) { x0 = Math.max(x0, w[0] - E); y0 = Math.max(y0, w[1] - E); x1 = Math.min(x1, w[2] + E); y1 = Math.min(y1, w[3] + E); }
    if (cfg.haze) { x0 = -20; y0 = TOP - 20; x1 = AW + 21; y1 = 620; }
    if (cfg.bend) { U.bend.value.x = cfg.bend[0] * k; U.bend.value.w = cfg.bend[3] * k; }   // the drawn part of the print stays untouched where nothing has to be carried on
    U.box.value.set(x0, y0, x1 - x0, y1 - y0); U.win.value.set(...w); U.winSoft.value.set(...soft); U.scale.value.set(sx, sy);
    if (!p) { U.slide.value.set(...at); U.vis.value = cfg.show ? ramp(q, ...cfg.show) : 1; mesh.visible = U.vis.value > .004; }
  };
  if (p) mesh.userData.puff = u => {            // gathers, drifts across, thins out again: once per loop
    const k = (u + p.phase) % 1, from = mix(...p.from, q) + ex * .3, to = mix(...p.to, q) + ex * .5;
    U.slide.value.set(from + (to - from) * k - p.win[0], p.y); U.vis.value = ramp(k, 0, .14) * ramp(k, 1, .86);
  };
  return mesh;
}

const seeded = (s => () => ((s = (s * 16807) % 2147483647) / 2147483647))(4242);
function instanced(geo, attrs, vs, fs, order, count) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.attributes.position); g.instanceCount = count;
  for (const [k, [a, n]] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), n));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { t: T, noise: NOISE, frame: FRAME, D: UD }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true }));
  m.frustumCulled = false; m.renderOrder = order; return m;
}
function birds(order) {
  // crane from above, nose toward -z: neck, body, trailing legs, and wings split into strips so they can bend
  const v = [], tri = (...p) => p.forEach(q => v.push(q[0], 0, q[1]));
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  quad([-.28, -7.4], [.28, -7.4], [.55, -2.4], [-.55, -2.4]); tri([-.28, -7.4], [0, -9], [.28, -7.4]);
  quad([-.55, -2.4], [.55, -2.4], [1.0, .2], [-1.0, .2]); quad([-1.0, .2], [1.0, .2], [.5, 3.2], [-.5, 3.2]); quad([-.35, 3.2], [.35, 3.2], [.16, 7.2], [-.16, 7.2]);
  const lead = [[.4, -2.2], [2.5, -3.0], [5, -3.1], [7.5, -2.3], [10, -.8], [12.4, 1.6]], trail = [[.4, 1.4], [2.5, 2.0], [5, 1.9], [7.5, 2.2], [10, 2.3], [12.4, 2.2]];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) quad([s * lead[i][0], lead[i][1]], [s * lead[i + 1][0], lead[i + 1][1]], [s * trail[i + 1][0], trail[i + 1][1]], [s * trail[i][0], trail[i][1]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  const F = [[0, 0, 0, .0, 1.15], [30, -13, 60, .8, 1.02], [36, 17, -40, 1.7, 1.05], [64, -24, 90, 2.9, .92], [73, 31, 30, 3.6, .98], [101, -31, 140, 4.4, .84], [112, 12, 10, 5.3, .88]];
  return instanced(g, { inst: [F.flatMap(f => f.slice(0, 4)), 4], inst2: [F.flatMap(f => [.94, f[4]]), 2] }, birdVert, birdFrag, order, F.length);
}
function leaves(order) {
  const s = new THREE.Shape(); s.moveTo(-4, 0); s.quadraticCurveTo(-.6, 2.3, 4.2, 0); s.quadraticCurveTo(-.6, -2.3, -4, 0);
  const N = 20, a = []; for (let i = 0; i < N; i++) a.push((i + seeded() * .7) / N, seeded(), seeded(), seeded());
  return instanced(new THREE.ShapeGeometry(s, 6), { inst: [a, 4] }, leafVert, leafFrag, order, N);
}
function spray(order) {
  const N = 170, r = []; for (let i = 0; i < N * 4; i++) r.push(seeded());
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('rnd', new THREE.BufferAttribute(new Float32Array(r), 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: sprayVert, fragmentShader: sprayFrag, uniforms: { t: T, noise: NOISE, frame: FRAME, D: UD, px: PX, at: { value: new THREE.Vector2() } }, transparent: true, depthTest: false, depthWrite: false }));
  m.frustumCulled = false; m.renderOrder = order; m.userData.arrange = () => m.material.uniforms.at.value.set(...placed(R).at); return m;
}

// ---- final pass
const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: postFrag,
  uniforms: { t: T, noise: NOISE, frame: FRAME, scene: { value: null }, soft: { value: null }, wave: { value: new THREE.Vector4() }, wave2: { value: new THREE.Vector2() }, paper: { value: null }, view: { value: new THREE.Vector4() } }, depthTest: false, depthWrite: false,
}));
post.frustumCulled = false;
const postScene = new THREE.Scene(); postScene.add(post); const postCam = new THREE.Camera();
function bakePaper() {
  const p = new THREE.WebGLRenderTarget(2816, 1584, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping });
  const q = new THREE.Mesh(post.geometry, new THREE.ShaderMaterial({ vertexShader: post.material.vertexShader, fragmentShader: paperFrag, uniforms: { t: T, noise: NOISE }, depthTest: false }));
  q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); renderer.setRenderTarget(p); renderer.render(s, postCam); renderer.setRenderTarget(null);
  post.material.uniforms.paper.value = p.texture;
}
// quarter-size copy of the picture: the blur seen through the water
const shrink = new THREE.Mesh(post.geometry, new THREE.ShaderMaterial({ vertexShader: post.material.vertexShader, uniforms: { scene: { value: null }, px: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
  fragmentShader: 'precision highp float; uniform sampler2D scene; uniform vec2 px; varying vec2 vUv; void main(){ vec3 c=vec3(0.); for(int j=0;j<4;j++)for(int i=0;i<4;i++) c+=texture2D(scene,vUv+(vec2(float(i),float(j))-1.5)*px*2.).rgb; gl_FragColor=vec4(c/16.,1.); }' }));
shrink.frustumCulled = false; const shrinkScene = new THREE.Scene(); shrinkScene.add(shrink); let small = null;
let SAMPLES = 0;   // silhouettes are antialiased by their textures
// Sharpness: the screen's own, up to 2x, within what a phone or a 4K screen can fill; quality drops further if the device is slow
const touch = matchMedia('(pointer: coarse)').matches, BUDGET = touch ? 1.9e6 : 5e6;
let rt = null, dpr = 1, quality = 1, forced = 0, vw = 1, vh = 1, was = '';
let built = false;
function resize() {
  if (!built) return;
  vw = Math.max(1, canvas.clientWidth || innerWidth); vh = Math.max(1, canvas.clientHeight || innerHeight);
  dpr = forced || Math.max(.6, Math.min(devicePixelRatio || 1, 2, Math.sqrt(BUDGET / (vw * vh))) * quality);
  const key = [vw, vh, dpr, SAMPLES].join(); if (key === was) return; was = key;
  const w = vw, h = vh; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  frameFor(w / h); scene.traverse(o => o.userData.arrange?.()); placeHits();
  rt?.dispose(); rt = new THREE.WebGLRenderTarget(Math.max(1, w * dpr | 0), Math.max(1, h * dpr | 0), { samples: SAMPLES, depthBuffer: false, colorSpace: THREE.NoColorSpace });
  small?.dispose(); small = new THREE.WebGLRenderTarget(Math.max(1, rt.width >> 2), Math.max(1, rt.height >> 2), { depthBuffer: false });
  shrink.material.uniforms.scene.value = post.material.uniforms.scene.value = rt.texture; shrink.material.uniforms.px.value.set(1 / rt.width, 1 / rt.height); post.material.uniforms.soft.value = small.texture;
  placeScroll();
}

// ---- state
const state = { phase: 0, playing: true, wander: 0, wanderTo: 0, at: null, dive: 1, out: true, near: 0, from: 0, clock: 0 };
// Places you can walk up to. art: clickable box in the original art, look: where the view settles, near: half the width/height of that view [portrait, landscape]
const SPOTS = {
  gate: { el: document.getElementById('gate'), say: 'torii gate', on: L, art: [123, 655, 107, 90], look: [185, 707], near: [[96, 80], [165, 130]] },
  pagoda: { el: document.getElementById('pagoda'), say: 'pagoda', on: PAGODA, art: [396, 366, 172, 176], look: [462, 458], near: [[132, 110], [180, 130]] },
};
function placeHits() {
  for (const p of Object.values(SPOTS)) {
    const { s: [sx, sy], at: [x, y] } = placed(p.on), [a, b, c, d] = p.art; p.key = '';
    p.hit = [x + a * sx, y + b * sy, c * sx, d * sy]; p.eye = [x + p.look[0] * sx, y + p.look[1] * sy]; p.half = [0, 1].map(i => mix(p.near[0][i], p.near[1][i], q));
  }
}
const DIVE_IN = 5.6, DIVE_OUT = 3.2, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const smooth = x => x * x * (3 - 2 * x);

function draw() {
  const u = state.phase, W = vw, H = vh, asp = W / H, MY = TOP + AH / 2;
  T.value = u;
  // The picture always covers the whole window: whatever the window's shape, the overflow is trimmed, never padded.
  const k = smooth(state.wander), fit = Math.min(AW / 2 / asp, AH / 2) * .994, a = 2 * Math.PI * u;
  let Hh = fit * Math.pow(1 / 1.75, k), Hw = Hh * asp;
  const rx = Math.max(0, AW / 2 - Hw - 6), ry = Math.max(0, AH / 2 - Hh - 6);
  const lift = Math.min(ry, 70);                                                            // very wide windows lose some height: keep the sun
  let cx = -rx * .96 * Math.cos(a) * k, cy = lift * (1 - k) + ry * .96 * Math.sin(a) * k;      // inside: island, sun, waterfall, lake, and round again
  const spot = SPOTS[state.at], W2 = post.material.uniforms.wave, S2 = post.material.uniforms.wave2;
  let water = 0;
  if (spot) {                                    // walk up to a place: the view closes in on it along a straight line
    const h1 = Math.min(Hh * .8, Math.max(spot.half[0], spot.half[1] / asp)), w1 = h1 * asp, lim = (v, r) => THREE.MathUtils.clamp(v, -Math.max(0, r), Math.max(0, r));
    const tx = lim(spot.eye[0] - AW / 2, AW / 2 - w1 - 6), ty = lim(MY - spot.eye[1], AH / 2 - h1 - 6);
    const h = Hh * Math.pow(h1 / Hh, state.near), q = (h - h1) / (Hh - h1);
    cx = tx + (cx - tx) * q; cy = ty + (cy - ty) * q; Hh = h; Hw = h * asp;
    const v = state.dive, run = (p, q2) => THREE.MathUtils.clamp((v - p) / (q2 - p), 0, 1);
    water = calm || v >= 1 ? 0 : state.out ? .55 : 1;
    W2.value.set((spot.eye[0] - AW / 2 - cx) / (2 * Hw) + .5, (MY - spot.eye[1] - cy) / (2 * Hh) + .5, (state.out ? run(0, .45) : run(.10, .50)) * 2.7, (state.out ? run(.42, 1) : run(.52, 1)) * 2.9);
  }
  S2.value.set(water, state.clock);
  placeSpots(cx, cy, Hw, Hh, W, H);
  camera.position.set(0, 0, D); camera.updateMatrixWorld();
  const n = 200, f = 6000, s = n / D;
  camera.projectionMatrix.makePerspective((cx - Hw) * s, (cx + Hw) * s, (cy + Hh) * s, (cy - Hh) * s, n, f);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  PX.value = H * dpr / (2 * Hh);
  scene.traverse(o => o.userData.puff?.(u));
  post.material.uniforms.view.value.set(cx, cy, Hw, Hh);
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
  if (water) { renderer.setRenderTarget(small); renderer.render(shrinkScene, postCam); }
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);
}

// keep the clickable boxes on top of what they belong to
function placeSpots(cx, cy, Hw, Hh, W, H) {
  for (const [id, s] of Object.entries(SPOTS)) {
    const x = ((s.hit[0] - AW / 2 - cx) / Hw + 1) * W / 2, y = ((s.hit[1] - TOP - AH / 2 + cy) / Hh + 1) * H / 2, w = s.hit[2] / Hw * W / 2, h = s.hit[3] / Hh * H / 2;
    const off = state.at ? state.at !== id : x + w * .6 < 0 || x + w * .4 > W || y + h * .6 < 0 || y + h * .4 > H;
    const key = off ? 'off' : [x, y, w, h].map(v => v.toFixed(1)).join();
    if (key === s.key) continue; s.key = key; s.el.hidden = off;
    if (!off) { s.el.style.transform = `translate(${x}px,${y}px)`; s.el.style.width = w + 'px'; s.el.style.height = h + 'px'; const c = x + w / 2; s.el.style.setProperty('--dx', (Math.max(0, 76 - c) - Math.max(0, c + 76 - W)).toFixed(0) + 'px'); }
  }
}
// the open scroll must leave the pagoda free. In order of preference: right of it, above it (upright phones), left of it
function placeScroll() {
  const W = vw, H = vh, Hh = Math.min(AW / 2 * H / W, AH / 2) * .994, Hw = Hh * W / H, [x, y, w] = SPOTS.pagoda.hit, lift = Math.min(Math.max(0, AH / 2 - Hh - 6), 70);
  const left = ((x - AW / 2) / Hw + 1) * W / 2, right = left + w / Hw * W / 2, top = ((y - TOP - AH / 2 + lift) / Hh + 1) * H / 2;
  const beside = (W - right - 18) / 170, above = (top - 44) / 504, full = (H - 24) / 504; let k, r = 10, mid = H / 2;
  if (beside >= .6) k = Math.min(beside, full); else if (above >= .62) { k = Math.min(above, .95); mid = 20 + 252 * k; } else { k = Math.min((left - 16) / 170, .9, full); r = W - left + 8; }
  if (state.at && !state.out) r = 10;          // up close there is nothing at the edge to keep clear of
  k = clamp(k, .45, 1.15); const set = (n, v) => bar.style.setProperty(n, v);
  set('--k', k.toFixed(3)); set('--r', r.toFixed(0) + 'px'); set('--y', mid.toFixed(0) + 'px'); set('--t', mid < H / 2 - 1 ? 1 : 0);
}

let last = 0, slow = 0, seen = 0;
function tick(now) {
  if (now - last < 12.4) return void requestAnimationFrame(tick);     // 60-75 frames a second is plenty; do not run a 144 Hz screen flat out
  const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
  if (state.playing && !scrubbing) state.phase = (state.phase + dt / LOOP) % 1;
  const step = dt / 2.6; state.wander += THREE.MathUtils.clamp(state.wanderTo - state.wander, -step, step);
  state.clock += dt;
  if (state.at) {                                // the walk itself: a first approach, a held breath at the water, then on through it
    state.dive = Math.min(1, state.dive + dt / (calm ? .8 : state.out ? DIVE_OUT : DIVE_IN)); const v = state.dive, part = (a, b) => smooth(THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));
    state.near = state.out ? state.from * (1 - part(0, 1)) : .30 * part(0, .46) + .70 * part(.34, 1);
    if (state.out && v >= 1) { state.at = null; state.near = 0; label(); }
  }
  draw();
  // step the resolution down if this machine cannot hold a smooth rate
  if (dt > 0 && dt < .1 && ++seen > 40) { slow = slow * .96 + dt * .04; if (slow > 1 / 38 && dpr > .7 && seen > 160) { quality *= .8; seen = 0; slow = 0; resize(); } }
  requestAnimationFrame(tick);
}

// ---- controls: a rolled archive scroll on the right side; click it to open, click a roller to close
const root = document.documentElement, $ = id => document.getElementById(id);
const bar = $('scroll'), page = $('page'), rollT = $('rollT'), rollB = $('rollB'), bView = $('view'), bFull = $('full'), bPlay = $('seal'), time = $('time'), tip = $('tip');
document.fonts.load('20px Yuji', '赤日山水').catch(() => {}).then(() => {
  page.style.backgroundImage = `url(${drawPage().toDataURL()})`; rollT.style.backgroundImage = `url(${drawRoller(false).toDataURL()})`;
  rollB.style.setProperty('--art', `url(${drawRoller(true).toDataURL()})`);
});
let scrubbing = false, open = false;
const showTip = el => {
  tip.classList.toggle('show', !!el); if (!el) return;
  tip.textContent = open ? 'Close scroll' : 'Open scroll';
  tip.style.top = (el === rollT && open ? 32 : open ? 472 : 252) + 'px';
};
const setOpen = v => {
  open = v; bar.classList.toggle('open', v); root.classList.toggle('menu', v); page.inert = !v; showTip(null);
  rollB.setAttribute('aria-expanded', v); rollB.setAttribute('aria-label', v ? 'Close scroll' : 'Open scroll');
};
setOpen(false);
for (const el of [rollT, rollB]) {
  el.onclick = () => { setOpen(!open); wake(); };
  el.addEventListener('pointerenter', () => showTip(el)); el.addEventListener('pointerleave', () => showTip(null));
}
const name = (el, label, on) => { el.setAttribute('aria-label', label); el.toggleAttribute('data-on', on); };
const label = () => {
  const near = !!state.at && !state.out, inside = near || !!state.wanderTo;
  name(bView, inside ? 'Whole print' : 'Step inside', inside); root.classList.toggle('near', !!state.at);
  for (const s of Object.values(SPOTS)) s.el.setAttribute('aria-label', near ? `Step back from the ${s.say}` : `Walk up to the ${s.say}`);
  name(bPlay, state.playing ? 'Pause' : 'Play', !state.playing);
  name(bFull, document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen', !!document.fullscreenElement);
};
const goTo = id => { if (state.at) return leave(); Object.assign(state, { at: id, out: false, dive: 0, near: 0 }); setOpen(false); label(); placeScroll(); };
const leave = () => { if (!state.at || state.out) return; Object.assign(state, { out: true, dive: 0, from: state.near }); label(); placeScroll(); };
for (const [id, s] of Object.entries(SPOTS)) s.el.onclick = () => goTo(id);
canvas.addEventListener('click', leave);
const setView = () => { if (state.at) return leave(); state.wanderTo = state.wanderTo ? 0 : 1; label(); };
const setPlay = () => { state.playing = !state.playing; label(); };
const setFull = () => document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.().catch(() => {});
// Browsers only allow true fullscreen after a click or key press, so the very first one takes it (once; Esc leaves and stays out).
const firstTouch = e => {
  if (e.target === bFull || bFull.contains(e.target) || ['Escape', 'F11', 'f', 'F', 'Tab', 'Control', 'Alt', 'Meta', 'Shift'].includes(e.key)) return;
  removeEventListener('click', firstTouch, true); removeEventListener('keydown', firstTouch, true);
  if (!document.fullscreenElement && (innerHeight < screen.height - 2 || innerWidth < screen.width - 2)) root.requestFullscreen?.().catch(() => {});
};
addEventListener('click', firstTouch, true); addEventListener('keydown', firstTouch, true);
bView.onclick = setView; bPlay.onclick = setPlay; bFull.onclick = setFull;
bFull.hidden = !document.fullscreenEnabled; addEventListener('fullscreenchange', label); label();
time.addEventListener('input', () => { state.phase = (time.value / LOOP) % 1; });
time.addEventListener('pointerdown', () => { scrubbing = true; });
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { scrubbing = false; });
setInterval(() => { if (!scrubbing && root.classList.contains('awake')) time.value = state.phase * LOOP; }, 100);

const canHover = matchMedia('(hover:hover)').matches;
let idle; const rest = () => { if (scrubbing || (canHover && bar.matches(':hover'))) return wake(); setOpen(false); root.classList.remove('awake'); };   // left alone, it rolls itself up and fades
const wake = () => { root.classList.add('awake'); clearTimeout(idle); idle = setTimeout(rest, open ? 6000 : touch ? 5000 : 3000); };
bar.addEventListener('focusin', e => bar.classList.toggle('keys', e.target.matches(':focus-visible'))); bar.addEventListener('focusout', () => bar.classList.remove('keys'));
addEventListener('keydown', e => {
  wake(); if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); setPlay(); }
  if (k === 'escape') { if (open) setOpen(false); else leave(); } if (k === 'o') { setOpen(!open); wake(); }
  if (k === 'f') setFull(); if (k === 'v') setView();
});
addEventListener('pointermove', wake);
addEventListener('pointerdown', wake);
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
canvas.addEventListener('webglcontextrestored', () => { was = ''; bakePaper(); resize(); });      // phones may take the graphics memory away in the background

(async () => {
  const tex = {}; await Promise.all(Object.entries(IMAGES).map(async ([k, v]) => { tex[k] = await loadTex(v, !k.endsWith('_a')); }));
  STACK.forEach((c, i) => scene.add(c.birds ? birds(i) : c.leaves ? leaves(i) : c.spray ? spray(i) : layerMesh(c, i, tex)));
  built = true; bakePaper(); resize(); draw(); performance.mark('print-ready'); root.classList.add('ready'); wake();
  requestAnimationFrame(n => { last = n; tick(n); });
  window.__print = { state, draw, renderer, scene, setDpr: (v, s = SAMPLES) => { forced = v; SAMPLES = s; resize(); }, get frame() { return FRAME.value.toArray(); } };
})().catch(still);
