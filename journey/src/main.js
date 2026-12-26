import { makeSeals } from './seals.js';
import { makePoem } from './poem.js';
import * as THREE from 'three';
import { layerVert, layerFrag, birdVert, birdFrag, sprayVert, sprayFrag, leafVert, leafFrag, paperFrag, postFrag } from './shaders.js';
import { drawPage, drawRoller } from './scrollart.js';
import { LAYERS, IMAGES } from './layers.gen.js';
import { makeWorld, gatePlace } from './world.js';
import { fallPlace } from './fall.js';
import { pagodaPlace } from './pagoda.js';
import { lakePlace } from './lake.js';
import { makeRoom, doors, setSamples } from './room.js';
import { makeSound } from './sound.js';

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
renderer.debug.checkShaderErrors = location.hash.startsWith('#check');     // reading the compiler's log makes the page wait for it: about 7 seconds in all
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
  uniforms: { t: T, noise: NOISE, frame: FRAME, scene: { value: null }, soft: { value: null }, wave: { value: new THREE.Vector4() }, wave2: { value: new THREE.Vector2() }, paper: { value: null }, dust: { value: 1 }, view: { value: new THREE.Vector4() } }, depthTest: false, depthWrite: false,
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
shrink.frustumCulled = false; const shrinkScene = new THREE.Scene(); shrinkScene.add(shrink);
const same = new THREE.Mesh(post.geometry, new THREE.ShaderMaterial({ vertexShader: post.material.vertexShader, uniforms: { scene: shrink.material.uniforms.scene }, depthTest: false, depthWrite: false, fragmentShader: 'precision highp float; uniform sampler2D scene; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(scene,vUv).rgb,1.); }' })), sameScene = new THREE.Scene(); same.frustumCulled = false; sameScene.add(same);       // a plain copy, for the hanging print
 let small = null;
let SAMPLES = 0;   // silhouettes are antialiased by their textures
// Sharpness: the screen's own, up to 2x, within what a phone or a 4K screen can fill; quality drops further if the device is slow
const touch = matchMedia('(pointer: coarse)').matches, BUDGET = touch ? 1.9e6 : 5e6;
let rt = null, dpr = 1, quality = 1, forced = 0, vw = 1, vh = 1, was = '';
let built = false, world = null, hall = null;                   // hall: the room the print hangs in, before the journey (j from -1 to 0)
const ROOM = 1, REST = .24; const places = [];                // the 3D places in the order you reach them
function resize() {
  if (!built) return;
  vw = Math.max(1, canvas.clientWidth || innerWidth); vh = Math.max(1, canvas.clientHeight || innerHeight);
  dpr = forced || Math.max(.6, Math.min(devicePixelRatio || 1, 2, Math.sqrt(BUDGET / (vw * vh))) * quality);
  const key = [vw, vh, dpr, SAMPLES].join(); if (key === was) return; was = key;
  const w = vw, h = vh; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  frameFor(w / h); scene.traverse(o => o.userData.arrange?.()); placeHits();
  rt?.dispose(); rt = new THREE.WebGLRenderTarget(Math.max(1, w * dpr | 0), Math.max(1, h * dpr | 0), { samples: SAMPLES, depthBuffer: false, colorSpace: THREE.NoColorSpace });
  for (const p of places) p.size(rt.width, rt.height, dpr);
  hall?.size(rt.width, rt.height, dpr);
  small?.dispose(); small = new THREE.WebGLRenderTarget(Math.max(1, rt.width >> 2), Math.max(1, rt.height >> 2), { depthBuffer: false });
  shrink.material.uniforms.scene.value = post.material.uniforms.scene.value = rt.texture; shrink.material.uniforms.px.value.set(1 / rt.width, 1 / rt.height); post.material.uniforms.soft.value = small.texture;
  placeScroll();
}

// ---- state
// j: how far the journey has gone, 0 the whole print .. 1 standing before the gate; it follows the scroll bar with some weight
const state = { j: -1, hold: null, wclock: 0, phase: 0, playing: true, wander: 0, wanderTo: 0, at: null, dive: 1, out: true, near: 0, from: 0, clock: 0, open: 0 };     // open: how far the paper has given way round a place you clicked
// Places you can walk up to. art: clickable box in the original art, look: where the view settles, near: half the width/height of that view [portrait, landscape]
const SPOTS = {
  gate: { el: document.getElementById('gate'), say: 'torii gate', on: L, art: [123, 655, 107, 90], look: [185, 707], near: [[96, 80], [165, 130]] },
  pagoda: { el: document.getElementById('pagoda'), say: 'pagoda', on: PAGODA, art: [396, 366, 172, 176], look: [462, 458], near: [[132, 110], [180, 130]], to: 3 },
  fall: { el: document.getElementById('fall'), say: 'waterfall', on: R, art: [412, 640, 92, 142], look: [458, 712], near: [[120, 100], [165, 120]], to: 2 },
  lake: { el: document.getElementById('lake'), say: 'lake', on: { s: [1.3, 1], at: [472, 0], tall: { at: [0, 0] }, ex: .35 }, art: [205, 868, 112, 84], look: [262, 905], near: [[150, 110], [210, 135]], to: 4 },
};
// the paper starts to open at the first of these, and is gone just after the second
const CROSS = [.255, .37], NEXT = [.10, .31], DOOR = [[0, 3.6, -1], [0, 5.6, -4.6], [0, 2.6, 2.6]], END = 4.45;     // NEXT: the same between places, counted from each arrival, and DOOR: the point each opening grows from; END: how far the journey goes
let holeAt = [.5, .5], hallTurn = false;        // far away, the hanging print is refreshed every other frame
function placeHits() {
  for (const p of Object.values(SPOTS)) {
    const { s: [sx, sy], at: [x, y] } = placed(p.on), [a, b, c, d] = p.art; p.key = ''; p.scale = { s: [sx, sy], at: [x, y] };
    p.hit = [x + a * sx, y + b * sy, c * sx, d * sy]; p.eye = [x + p.look[0] * sx, y + p.look[1] * sy]; p.half = [0, 1].map(i => mix(p.near[0][i], p.near[1][i], q));
  }
}
const DIVE_IN = 5.6, DIVE_OUT = 3.2, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const smooth = x => x * x * (3 - 2 * x);

const HOME = new THREE.Vector4(); let ease = 1;       // ease: the 3D places are drawn a little smaller and enlarged if the machine cannot keep up; the print stays sharp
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
  const at0 = [cx, cy, Hw, Hh], sp = placed(SUN), sunAt = [(sp.at[0] + 252.3 * sp.s[0] - AW / 2 - cx) / Hw / 2 + .5, (MY - sp.at[1] - 198.5 * sp.s[1] - cy) / Hh / 2 + .5, 108 * sp.s[1] / Hh / 2];     // where the print has its sun
  const j = state.j, turn = j > 4, gate = SPOTS.gate, near = gate.scale, lim2 = (v, r) => clamp(v, -Math.max(0, r), Math.max(0, r));
  const h9 = Math.max(gate.half[0], gate.half[1] / asp), at = h => [lim2(gate.eye[0] - AW / 2, AW / 2 - h * asp - 6), lim2(MY - gate.eye[1], AH / 2 - h - 6)], end = h9 * .86;
  const units = (x, y, h) => ({ x: ((AW / 2 + x - near.at[0]) / near.s[0] - 180.5) / 10, y: (738.7 - (MY - y - near.at[1]) / near.s[1]) / 10, h: h / near.s[1] / 10 });
  let hole = 0, inside = turn && places.length > 3;
  if (j > 0 && !turn) {                                   // the flight: slow to leave, quick in the middle, and still moving when the paper gives way
    const e = clamp(j / CROSS[1], 0, 1), g = e * e * (1.9 - .9 * e), h = Hh * Math.pow(end / Hh, g), [tx, ty] = at(end), r = (h - end) / (Hh - end || 1);
    cx = tx + (cx - tx) * r; cy = ty + (cy - ty) * r; Hh = h; Hw = h * asp;
    const [fx, fy] = at(end); if (world && j > CROSS[0] - .06 && j < 1 + NEXT[0]) { world.aim(j, units(cx, cy, Hh), units(fx, fy, end), asp); }
    const gx = (gate.eye[0] - AW / 2 - cx) / (2 * Hw) + .5, gy = (MY - gate.eye[1] - cy) / (2 * Hh) + .5, o = clamp((j - CROSS[0]) / (CROSS[1] + .035 - CROSS[0]), 0, 1);
    hole = o * o * (.55 + .45 * o) * (Math.hypot(asp * Math.max(gx, 1 - gx), Math.max(gy, 1 - gy)) + .55); inside = j > CROSS[0] && !!world; holeAt = [gx, gy];
    const wIn = clamp((j - .13) / .20, 0, 1), wOut = clamp((j - .27) / .17, 0, 1);
    water = calm || j > .45 || j < .13 ? 0 : 1; W2.value.set(gx, gy, wIn * 2.7, wOut * 2.9);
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
  const through = inside && j >= CROSS[1] + .035;
  const back = clamp((j - 4 - NEXT[0]) / .30, 0, 1);          // the last crossing: from the lake into the print again
  const near0 = !hall || j >= 0 || j > -.47;
  if ((!through || back) && near0) { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); }
  let page = rt.texture; post.material.uniforms.dust.value = hall && j < 0 ? .18 + .82 * smooth(clamp((j + .2) / .2, 0, 1)) : 1;
  if (hall && j < 0) {                             // in the room: the living print hangs on the wall, drawn at full size however far away it is
    hall.hold(); const k = 1 + j / ROOM;
    if (near0) { shrink.material.uniforms.scene.value = rt.texture; renderer.setRenderTarget(hall.hang); renderer.render(sameScene, postCam); }
    else if (!hall.drawn || !(hallTurn = !hallTurn)) { hall.drawn = true; renderer.setRenderTarget(hall.hang); renderer.clear(); renderer.render(scene, camera); }
    page = hall.render(k, state.wclock, rt.texture, near0 ? smooth(clamp((k - .54) / .10, 0, 1)) : 0, ease, calm, sunAt); post.material.uniforms.view.value.set(0, 0, 520 * asp * .9, 520 * .9).lerp(HOME.set(...at0), smooth(clamp((k - .8) / .2, 0, 1)));
  } else if (hall?.live && j > .5) hall.free();
  const nth = Math.min(places.length - 1, Math.floor(j - NEXT[0]));
  if (inside && nth > 0) {                         // through one place into the next: it opens inside the first while we walk on
    const here = places[nth], old = places[nth - 1], k = j - nth; here.aim(j, null, null, asp, sunAt); const last = k >= NEXT[1];
    if (!last) { old.aim(j, units(cx, cy, Hh), units(...at(end), end), asp); old.render(j, state.wclock, ease); } page = here.render(j, state.wclock, ease);
    if (!last) { const p = old.project(DOOR[nth - 1]), x = clamp(p.x * .5 + .5, 0, 1), y = clamp(p.y * .5 + .5, 0, 1), o = clamp((k - NEXT[0]) / (NEXT[1] - NEXT[0]), 0, 1); page = here.cross(old.outTex, [x, y, o * (.45 + .55 * o) * (Math.hypot(asp * Math.max(x, 1 - x), Math.max(y, 1 - y)) + .55)], asp); }
    post.material.uniforms.view.value.set(0, 0, 520 * asp * .9, 520 * .9);
    if (back >= 1) page = rt.texture; else if (back) page = here.cross(page, [sunAt[0], sunAt[1], back * (.45 + .55 * back) * (Math.hypot(asp * Math.max(sunAt[0], 1 - sunAt[0]), Math.max(sunAt[1], 1 - sunAt[1])) + .55)], asp, rt.texture);
    if (back) post.material.uniforms.view.value.lerp(HOME.set(...at0), smooth(back));
  } else if (inside) { page = world.render(j, state.wclock, ease); if (!through) page = world.cross(rt.texture, [...holeAt, hole], asp); post.material.uniforms.view.value.set(0, 0, 520 * asp * .9, 520 * .9); }
  if (spot?.to && state.open > 0) {              // a place clicked in the print: its world opens out of the drawing
    const p = places[spot.to - 1], o = state.open, jj = spot.to - 1 + .25 + .062 * o, [x, y] = W2.value.toArray(); p.aim(jj, null, null, asp, sunAt); p.render(jj, state.wclock, ease);
    page = p.cross(rt.texture, [x, y, o * (.45 + .55 * o) * (Math.hypot(asp * Math.max(x, 1 - x), Math.max(y, 1 - y)) + .55)], asp); post.material.uniforms.view.value.lerp(HOME.set(0, 0, 520 * asp * .9, 520 * .9), smooth(o));
  }
  shrink.material.uniforms.scene.value = post.material.uniforms.scene.value = page;
  if (water) { renderer.setRenderTarget(small); renderer.render(shrinkScene, postCam); }
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);
}

// keep the clickable boxes on top of what they belong to
function placeSpots(cx, cy, Hw, Hh, W, H) {
  for (const [id, s] of Object.entries(SPOTS)) {
    const x = ((s.hit[0] - AW / 2 - cx) / Hw + 1) * W / 2, y = ((s.hit[1] - TOP - AH / 2 + cy) / Hh + 1) * H / 2, w = s.hit[2] / Hw * W / 2, h = s.hit[3] / Hh * H / 2;
    const off = Math.abs(state.j) > .02 ? true : state.at ? state.at !== id : x + w * .6 < 0 || x + w * .4 > W || y + h * .6 < 0 || y + h * .4 > H;
    const key = off ? 'off' : [x, y, w, h].map(v => v.toFixed(1)).join();
    if (key === s.key) continue; s.key = key; s.el.hidden = off;
    if (!off) { s.el.style.transform = `translate(${x}px,${y}px)`; s.el.style.width = w + 'px'; s.el.style.height = h + 'px'; const c = x + w / 2; s.el.style.setProperty('--dx', (Math.max(0, 76 - c) - Math.max(0, c + 76 - W)).toFixed(0) + 'px'); }
  }
}
// the open scroll must leave the pagoda free. In order of preference: right of it, above it (upright phones), left of it
function placeScroll() {
  const W = vw, H = vh, upright = W <= H; isSmall = upright || W < 600 || H < 560 || matchMedia('(hover:none) and (pointer:coarse)').matches; bar.classList.toggle('small', isSmall); bar.classList.toggle('three', bFull.hidden); dress();
  if (isSmall) {                                  // always the top right corner, in the sky; only a phone on its side moves it left of the pagoda while the whole print is showing
    const Hh = Math.min(AW / 2 * H / W, AH / 2) * .994, Hw = Hh * W / H, [x, y] = SPOTS.pagoda.hit, lift = Math.min(Math.max(0, AH / 2 - Hh - 6), 70), left = ((x - AW / 2) / Hw + 1) * W / 2, top = ((y - TOP - AH / 2 + lift) / Hh + 1) * H / 2;
    const k = W >= 700 && H >= 700 ? .86 : clamp(Math.min(W, H) * .59 / 330, .68, .74), print = !(state.at && !state.out) && Math.abs(state.j) <= .02, r = !upright && print && left > 330 * k + 20 ? W - left + 8 : 8, set = (n, v) => bar.style.setProperty(n, v);
    set('--k', k.toFixed(3)); set('--r', r.toFixed(0) + 'px'); set('--y', (5 + 128 * k).toFixed(0) + 'px'); set('--t', 1); return;
  }
  const Hh = Math.min(AW / 2 * H / W, AH / 2) * .994, Hw = Hh * W / H, [x, y, w] = SPOTS.pagoda.hit, lift = Math.min(Math.max(0, AH / 2 - Hh - 6), 70);
  const left = ((x - AW / 2) / Hw + 1) * W / 2, right = left + w / Hw * W / 2, top = ((y - TOP - AH / 2 + lift) / Hh + 1) * H / 2;
  const beside = (W - right - 18) / 170, above = (top - 44) / 592, full = (H - 24) / 592; let k, r = 10, mid = H / 2;
  if (beside >= .6) k = Math.min(beside, full); else if (above >= .62) { k = Math.min(above, .95); mid = 20 + 296 * k; } else { k = Math.min((left - 16) / 170, .9, full); r = W - left + 8; }
  if (state.at && !state.out || Math.abs(state.j) > .02) { r = 10; mid = H / 2; k = Math.min(k, .9); if (wasIn) mid = 14 + 296 * k; }          // up close there is nothing at the edge to keep clear of
  k = clamp(k, .45, 1.15); const set = (n, v) => bar.style.setProperty(n, v);
  set('--k', k.toFixed(3)); set('--r', r.toFixed(0) + 'px'); set('--y', mid.toFixed(0) + 'px'); set('--t', mid < H / 2 - 1 ? 1 : 0);
}

// ---- the journey: scrolling is the walk. It follows with weight and never runs faster than the scene can be read
let card = 'gate'; const NAMES = { gate: ['鳥居', '春暁', 'Torii gate', 'Spring dawn'], fall: ['滝', '夏夜', 'Waterfall', 'Summer night'], pagoda: ['塔', '秋夕', 'Pagoda', 'Autumn evening'], lake: ['湖', '冬朝', 'Lake', 'Winter morning'] }, ORDER = ['gate', 'fall', 'pagoda', 'lake'];
let auto = null; const room = () => Math.max(1, document.documentElement.scrollHeight - innerHeight), LONG = ROOM + REST + END, along = s => s < ROOM ? s - ROOM : Math.max(0, s - ROOM - REST), whereIs = j => (j < 0 ? j + ROOM : j > 0 ? j + ROOM + REST : ROOM + REST / 2) / LONG,      // how far down the page each moment is; the print has a resting place of its own
  want = () => state.hold ?? along(clamp(scrollY / room(), 0, 1) * LONG);
const PACE = .17;                                 // most of the way per second
let span = 0, held = 0;                            // when the window changes shape, stay at the same place in the journey
function follow(dt) {
  const now = room(); if (span && Math.abs(now - span) > 1 && !auto) scrollTo(0, held * now); span = now; held = clamp(scrollY / now, 0, 1);
  if (auto) { auto.t += dt; const k = clamp(auto.t / auto.d, 0, 1), e = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k); auto.y = mix(auto.from, auto.to, mix(k, e, .55)); scrollTo(0, whereIs(Math.abs(auto.y) < .001 ? 0 : auto.y) * room()); if (k >= 1) auto = null; }
  const ready = root.classList.contains('all') ? END : places.length ? places.length + .09 : .2;           // never walk past what has been prepared
  const goal = auto ? auto.y : want(), g = Math.max(Math.min(goal, ready), Math.min(state.j, goal)) - state.j, step = g * (1 - Math.exp(-dt * 3.4)); state.j += clamp(step, -PACE * (state.j > 1.1 ? 2.4 : 1.6) * dt, PACE * dt); if (Math.abs(g) < 2e-5 && goal <= ready) state.j = goal;
  if (state.j > END - .0015 && state.hold === null) { state.j = 0; auto = null; held = whereIs(0); scrollTo(0, held * room()); }              // full circle: the print again, ready for another round
  if (Math.abs(state.j) > .01) { if (state.at && !state.out) leave(); state.wanderTo = 0; }
  root.classList.toggle('gone', state.j > .02); const stop = Math.round(state.j), spot = stop && state.j > stop - .10 && state.j < stop + .07 ? ORDER[stop - 1] : ''; root.classList.toggle('there', !!spot); { const s = !auto || Math.round(auto.to) === stop ? spot : '', first = seals && s && !seals.done(s); seals?.tick(s, dt); poem?.tick(s, dt, first || seals?.busy ? 9 : 1.1); }
  if (spot && spot !== card) { card = spot; const [a, b, c, d] = NAMES[spot]; $('name').innerHTML = `<b lang="ja">${a}</b><u lang="ja">${b}</u><span>${c}<br>${d}</span>`; }
  const rest = !auto && stop > 0 && stop < END && Math.abs(state.j - stop) < .025; const down = seated(); hint.firstChild.data = down ? 'Scroll to stand up' : state.j > .5 ? 'Scroll to go on' : state.j < -.5 ? 'Scroll to open the doors' : 'Scroll to enter'; hint.style.opacity = Math.abs(state.j) < .03 || state.j < .03 - ROOM || rest || down ? '' : 0; root.classList.toggle('hall', state.j < -.02);
  const away = Math.abs(state.j) > .02; const inside = state.j < -.02 && state.j > -.74; if (away !== wasAway || inside !== wasIn) { wasAway = away; wasIn = inside; label(); placeScroll(); }
}
let wasAway = false, wasIn = false;
function travel(to, sitting) { if (!sitting) hall?.play.stand(); if (!to && state.j > 3.9) to = END;           // from the lake the print is nearer onward than back
  auto = { from: state.j, to, t: 0, d: calm ? 1 : Math.max(2, state.j < 0 ? (Math.min(to, 0) - state.j) * 10 + Math.max(0, to) * 17 : to ? Math.abs(to - state.j) * 17 : Math.min(13, state.j * 8)) }; }
for (const e of ['wheel', 'touchmove']) addEventListener(e, () => { if (auto) { auto = null; } if (state.at) leave(); }, { passive: true });
addEventListener('keydown', e => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key) && e.target !== time) auto = null; });

function arrive(n) { Object.assign(state, { at: null, near: 0, open: 0, out: true, dive: 1, j: n - 1 + .312 }); held = whereIs(state.j); scrollTo(0, held * room()); travel(n); label(); }
let last = 0, slow = 0, seen = 0, lifts = 6, cuts = 0, cap = 0, base = null;
function tick(now) {
  if (now - last < 12.4) return void requestAnimationFrame(tick);     // 60-75 frames a second is plenty; do not run a 144 Hz screen flat out
  const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
  if (state.playing && !scrubbing) state.phase = (state.phase + dt / LOOP) % 1;
  const step = dt / 2.6; state.wander += THREE.MathUtils.clamp(state.wanderTo - state.wander, -step, step);
  state.clock += dt; if (state.playing) state.wclock += dt; follow(dt); seat(); if (hall && state.j < -.02) { hall.tick(dt, 1 + state.j); for (const c of hall.play.calls()) sound.touch(...c); } for (let n = 0; n < places.length; n++) { const g = places[n].play; if (g && state.j > n + .55 && state.j < n + 1.35) { g.tick(dt); for (const c of g.play.calls()) sound.touch(...c); } } touchables(); sound.hall(state.j < -.02 ? doors(1 + state.j) : -1, state.playing, hall && state.j < -.02 ? hall.play.S : null); sound.frame(state.j, (SPOTS[state.at]?.to || 1) - .69, state.at ? state.open : 0, root.classList.contains('there') ? card : '', state.wclock, state.playing);
  { const n = clamp(Math.floor(state.j - NEXT[0]), 0, 3), p = places[n]; if (p && state.j > CROSS[0]) sound.paint(n, p.place.stages(state.j).ink, state.j, state.playing); else sound.paint(-1, [0, 0, 0, 0], state.j, state.playing); }
  if (state.at) {                                // the walk itself: a first approach, a held breath at the water, then on through it
    state.dive = Math.min(1, state.dive + dt / (calm ? .8 : state.out ? DIVE_OUT : DIVE_IN)); const v = state.dive, part = (a, b) => smooth(THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));
    const s = SPOTS[state.at]; if (s.to && places[s.to - 1]) { state.open = clamp(state.open + (state.out ? -dt / 1.1 : v > .48 ? dt / 2.7 : 0), 0, 1); if (state.open >= 1) { arrive(s.to); draw(); return void requestAnimationFrame(tick); } }
    state.near = state.out ? state.from * (1 - part(0, 1)) : .30 * part(0, .46) + .70 * part(.34, 1);
    if (state.out && v >= 1) { state.at = null; state.near = 0; label(); }
  }
  draw();
  // step the resolution down if this machine cannot hold a smooth rate
  if (dt > 0 && dt < .1 && root.classList.contains('all') && ++seen > 40) {
    slow = slow * .96 + dt * .04; const deep = state.j > .2 || state.j < -.02 || state.open > 0;
    // cut the sharpness only while it helps: on battery many computers hold the rate at 30 whatever is drawn, and then it is given back
    if (cap && slow < cap * .7 && seen > 160) cap = 0;
    if (slow > Math.max(1 / 38, cap * 1.25) && seen > 160) {
      if (!cuts) base = { ease, quality, slow };
      if (cuts >= 3 && slow > base.slow * .93) { cap = slow; cuts = 0; ease = base.ease; if (quality !== base.quality) { quality = base.quality; resize(); } }
      else { cuts = slow > base.slow * .93 ? cuts + 1 : 1; if (cuts === 1) base = { ease, quality, slow }; if (deep && ease > .62) ease *= .88; else if (dpr > .7) { quality *= .85; resize(); } }
      seen = 0; slow = 0;
    } else if (seen > 160 && slow <= 1 / 38) cuts = 0;
    if (slow && slow < 1 / 57 && lifts && seen > 420 && (deep ? ease : quality) < 1) { if (deep) ease = Math.min(1, ease * 1.1); else { quality = Math.min(1, quality * 1.18); ease = Math.min(1, ease * 1.1); resize(); } lifts--; seen = 0; }       // a slow spell may pass: try sharper again, a few times
  }
  requestAnimationFrame(tick);
}

// ---- controls: a rolled archive scroll on the right side; click it to open, click a roller to close
const root = document.documentElement, $ = id => document.getElementById(id);
const sound = makeSound(), bSound = $('sound'), bars = [...document.querySelectorAll('#vol i')];
const hint = $('hint'), bar = $('scroll'), page = $('page'), rollT = $('rollT'), rollB = $('rollB'), bView = $('view'), bFull = $('full'), bPlay = $('seal'), time = $('time'), tip = $('tip');
document.fonts.load('20px Yuji', '赤日山水滝湖').catch(() => {}).then(() => {
  inked = true; dress();
});
// two cuts of the same document: long and narrow, or (small) short and wide
let inked = false, isSmall = null, worn = null; const sheets = {};
function dress() {
  if (!inked || isSmall === null || worn === isSmall) return; worn = isSmall;
  const c = sheets[isSmall] ||= (isSmall ? [drawPage(192, 252), drawRoller('plain', 60), cordOnly(drawRoller(true, 60))] : [drawPage(528, 92), drawRoller(false, 92), drawRoller(true, 92)]).map(x => `url(${x.toDataURL()})`);
  bar.style.setProperty('--rod', c[1]); page.style.backgroundImage = c[0]; rollT.style.backgroundImage = isSmall ? 'none' : c[1]; rollB.style.setProperty('--art', c[2]);
}
function cordOnly(c) { const o = document.createElement('canvas'), s = c.width / 138; o.width = 44 * s; o.height = c.height; const g = o.getContext('2d'); g.drawImage(c, -49 * s, 0); g.globalCompositeOperation = 'destination-in'; const f = g.createLinearGradient(0, 0, o.width, 0); f.addColorStop(0, 'transparent'); f.addColorStop(.10, '#000'); f.addColorStop(.86, '#000'); f.addColorStop(1, 'transparent'); g.fillStyle = f; g.fillRect(0, 0, o.width, o.height); return o; }       // the middle of the roll: cord and tassel
let scrubbing = false, open = false, seals = null, poem = null, told;
const showTip = el => {
  tip.classList.toggle('show', !!el); if (!el) return;
  tip.textContent = open ? 'Close scroll' : 'Open scroll';
  tip.style.top = (el === rollT && open ? 32 : open ? bar.offsetHeight - 32 : isSmall ? 32 : 296) + 'px';
};
const setOpen = v => {
  open = v; bar.classList.toggle('open', v); root.classList.toggle('menu', v); page.inert = !v; showTip(null); seals?.opened(v, 2250);
  rollB.setAttribute('aria-expanded', v); rollB.setAttribute('aria-label', v ? 'Close scroll' : 'Open scroll');
};
setOpen(false);
for (const el of [rollT, rollB]) {
  el.onclick = () => { setOpen(!open); wake(); };
  el.addEventListener('pointerenter', () => showTip(el)); el.addEventListener('pointerleave', () => showTip(null));
}
const name = (el, label, on) => { el.setAttribute('aria-label', label); el.toggleAttribute('data-on', on); };
const label = () => {
  const near = !!state.at && !state.out, inside = near || !!state.wanderTo || state.j > .02;
  name(bView, inside ? 'Whole print' : 'Step inside', inside); root.classList.toggle('near', !!state.at);
  for (const s of Object.values(SPOTS)) s.el.setAttribute('aria-label', near ? `Step back from the ${s.say}` : `Travel to the ${s.say}`);
  name(bPlay, state.playing ? 'Pause' : 'Play', !state.playing);
  name(bSound, sound.audible ? 'Mute' : 'Sound on', !sound.audible);
  bars.forEach((b, i) => b.toggleAttribute('data-full', sound.audible && i < sound.volume)); $('less').disabled = sound.volume <= 1; $('more').disabled = sound.audible && sound.volume >= 6;
  name(bFull, document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen', !!document.fullscreenElement);
};
const goTo = id => { if (state.at) return leave(); Object.assign(state, { open: 0, at: id, out: false, dive: 0, near: 0 }); setOpen(false); label(); placeScroll(); };
const leave = () => { if (!state.at || state.out) return; Object.assign(state, { out: true, dive: 0, from: state.near }); label(); placeScroll(); };
for (const [id, s] of Object.entries(SPOTS)) s.el.onclick = () => id === 'gate' ? (state.at ? leave() : (setOpen(false), travel(1))) : goTo(id);
canvas.addEventListener('click', e => { if (open && isSmall) return setOpen(false); const id = under(e.clientX, e.clientY, touch ? 1.5 : 1.1); if (id) use(id); else if (seated()) hall.play.stand(); else if (state.j < -.02) travel(0); else leave(); });      // on a small screen a tap beside the scroll puts it away
const setView = () => { if (state.j < -.02) return travel(0); if (state.j > .02) return travel(0); if (state.at) return leave(); state.wanderTo = state.wanderTo ? 0 : 1; label(); };
const setPlay = () => { state.playing = !state.playing; label(); };
const setFull = () => document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.().catch(() => {});
// the first click, tap or key lets the sound in; the button then turns it off and on
const setSound = () => sound.toggle().then(label), firstSound = e => { if (e.target.closest?.('#sound,#more') || ['+', '='].includes(e.key) || e.key?.toLowerCase() === 'm') return; sound.wake().then(() => { label(); if (sound.audible || sound.muted) for (const n of ['pointerup', 'click', 'keydown']) removeEventListener(n, firstSound, true); }); };
for (const n of ['pointerup', 'click', 'keydown']) addEventListener(n, firstSound, true);
document.addEventListener('visibilitychange', () => sound.hush(document.hidden));
let said; const setVolume = d => sound.louder(d).then(() => { label(); if (!open) { tip.textContent = `Volume ${sound.volume} of 6`; tip.style.top = isSmall ? '32px' : '296px'; tip.classList.add('show'); clearTimeout(said); said = setTimeout(() => showTip(null), 1300); } });
$('less').onclick = () => setVolume(-1); $('more').onclick = () => setVolume(1); $('vol').hidden = !sound.available;
bSound.onclick = setSound; bSound.hidden = !sound.available; bView.onclick = setView; bPlay.onclick = setPlay; bFull.onclick = setFull;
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
  if (k === 'escape') { if (open) setOpen(false); else if (seated()) hall.play.stand(); else if (state.j > .02) travel(0); else leave(); } if (k === 'o') { setOpen(!open); wake(); }
  if (k === 'm') setSound(); if (k === '+' || k === '=') setVolume(1); if (k === '-' || k === '_') setVolume(-1); if (k === 'f') setFull(); if (k === 'v') setView();
});
addEventListener('pointermove', wake);
poem = makePoem({ box: $('poem'), calm, sound: (p, d, t) => sound.touch('stroke', p, d, t) });
seals = makeSeals({ order: ORDER, tray: $('seals'), bar, slip: $('name'), isOpen: () => open, wake, sound, calm, names: NAMES, say: t => { tip.textContent = t; tip.style.top = open ? bar.offsetHeight - 32 + 'px' : isSmall ? '32px' : '296px'; tip.classList.add('show', 'told'); clearTimeout(told); told = setTimeout(() => { tip.classList.remove('told'); showTip(null); }, 2400); } });
// moving the cursor, or a finger, stirs the air among the petals
const stir = e => { const p = e.touches ? e.touches[0] : e; const who = p && (state.j < 0 ? hall : places[Math.round(state.j) - 1]?.play); who?.wind((p.clientX * 2 - vw) / vh, 1 - p.clientY * 2 / vh); };
addEventListener('pointermove', stir, { passive: true }); addEventListener('touchmove', stir, { passive: true });
addEventListener('pointerdown', wake);
// the things in the room that answer to a touch: a red dot marks each one, and its name shows when you point at it
const things = $('things'), dots = {}; let hover = null, mouse = null;
let marks = [];
// who is listening: the room, or the landmark you have arrived at
const host = () => hall && state.j < -.02 && state.j > -1.01 ? hall : Math.abs(state.j - Math.round(state.j) + .015) < .105 ? places[Math.round(state.j) - 1]?.play || null : null;
function under(x, y, fat = 1) {
  const who = host(); if (!who) return null; const id = who.pick((x * 2 - vw) / vh, 1 - y * 2 / vh, 1 + state.j, fat); if (id && !id.startsWith('door')) return id;
  let best = id, far = touch ? 30 : 22; for (const s of marks) if (s.on) { const d = Math.hypot((s.x * vh + vw) / 2 - x, (1 - s.y) * vh / 2 - y); if (d < far) { far = d; best = s.id; } } return best;      // close to a red dot is near enough
}
addEventListener('pointermove', e => { mouse = e.pointerType === 'touch' || e.target !== canvas ? null : [e.clientX, e.clientY]; }); document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
const seated = () => hall && state.j < -.02 && hall.play.S.seat.on;
let sitAt = null;                                  // where in the scroll you sat down: scrolling on gets you up
function seat() { if (!seated()) { sitAt = null; hall?.play.stand(); return; } if (auto) sitAt = null; else if (sitAt === null) sitAt = want(); else if (Math.abs(want() - sitAt) > .02) hall.play.stand(); }
const use = id => { auto = null; host()?.play.act(id); if (id.startsWith('seat')) { sitAt = null; if (state.j < -.6) travel(-.58, true); } const b = dots[id]; if (!b) return; b.classList.add('hush'); clearTimeout(b.later); b.later = setTimeout(() => b.classList.remove('hush'), 2600); };      // its label steps aside while it moves
let lastHost = null;
function touchables() {
  const here = host(); if (here !== lastHost) { lastHost = here; for (const id in dots) dots[id].hidden = true; marks = []; } things.hidden = !here; const h = here && mouse ? under(...mouse, 1.1) : null; if (h !== hover) { hover = h; canvas.style.cursor = h ? 'pointer' : ''; } if (!here) return;
  marks = here.marks(1 + state.j); for (const s of marks) { let b = dots[s.id]; if (!b) { b = dots[s.id] = document.createElement('button'); b.append(document.createElement('span')); b.onclick = () => use(s.id); things.append(b); }
    const x = (s.x * vh + vw) / 2, y = (1 - s.y) * vh / 2; b.hidden = !s.on; if (!s.on) continue; b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; b.classList.toggle('on', s.id === hover); if (s.id === 'cat' && here === hall) b.classList.toggle('hush', hall.play.S.cat.hold > 0); b.classList.toggle('left', x < 80); b.classList.toggle('right', x > vw - 80); if (b.firstChild.textContent !== s.say) { b.firstChild.textContent = s.say; b.setAttribute('aria-label', s.say); } }
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
canvas.addEventListener('webglcontextrestored', () => { was = ''; bakePaper(); for (const p of places) p.castShadow(); resize(); });      // phones may take the graphics memory away in the background

(async () => {
  const tex = {}; await Promise.all(Object.entries(IMAGES).map(async ([k, v]) => { tex[k] = await loadTex(v, !k.endsWith('_a')); }));
  STACK.forEach((c, i) => scene.add(c.birds ? birds(i) : c.leaves ? leaves(i) : c.spray ? spray(i) : layerMesh(c, i, tex)));
  built = true; bakePaper(); resize();
  history.scrollRestoration = 'manual'; scrollTo(0, 0);
  try { const r = makeRoom({ renderer, NOISE, FRAME, T, low: touch }); r.size(rt.width, rt.height, dpr); await r.ready; hall = r; document.fonts.load('20px Yuji', '赤日').then(() => r.write()).catch(() => {}); } catch (e) { console.error(e); state.j = 0; scrollTo(0, whereIs(0) * room()); }
  draw(); performance.mark('print-ready'); root.classList.add('ready'); wake();
  requestAnimationFrame(n => { last = n; tick(n); });
  // the 3D place is built just after the print is up, so the first picture never waits for it
  setTimeout(async () => { await Promise.race([document.fonts.load('20px Yuji', '赤日').catch(() => {}), new Promise(r => setTimeout(r, 1500))]); try { const w = makeWorld({ renderer, NOISE, FRAME, T, drawing: tex.island, rect: LAYERS.island, low: touch }, gatePlace); await w.ready; world = places[0] = w; if (rt) world.size(rt.width, rt.height, dpr); world.scene.updateMatrixWorld(); for (const j of [.3, .9]) { const s = state.j; state.j = j; draw(); state.j = s; } draw(); } catch (e) { console.error(e); } root.classList.add('deep');
    // the next place is prepared while the first one waits
    for (const make of [fallPlace, pagodaPlace, lakePlace]) {
      await new Promise(r => setTimeout(r, 120));
      try { const f = makeWorld({ renderer, NOISE, FRAME, T, drawing: tex.island, rect: LAYERS.island, low: touch, index: places.length }, make); await f.ready; if (rt) f.size(rt.width, rt.height, dpr); places.push(f); if (state.j < .02) { const s = state.j; state.j = places.length - .1; draw(); state.j = s; draw(); } } catch (e) { console.error(e); break; }
    }
    root.classList.add('all'); }, 250);
  window.__print = { state, get hall() { return hall; }, setSamples: n => { setSamples(n); hall.free(); }, draw, renderer, scene, get world() { return world; }, places, get all() { return root.classList.contains('all'); }, get cost() { return slow; }, get ease() { return ease; }, sound, setDpr: (v, s = SAMPLES) => { forced = v; SAMPLES = s; resize(); }, get frame() { return FRAME.value.toArray(); } };
})().catch(still);
