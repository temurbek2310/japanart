// Bundles three.js, the shaders and the layer images into one self-contained index.html
import { build } from 'esbuild';
import fs from 'node:fs';
const dir = '../src/layers/', LAYERS = {}, IMAGES = {};
for (const f of fs.readdirSync(dir)) {
  const n = f.replace(/\.\w+$/, '');
  if (f.endsWith('.json')) LAYERS[n] = JSON.parse(fs.readFileSync(dir + f));
  else IMAGES[n] = `data:image/${f.endsWith('webp') ? 'webp' : 'png'};base64,` + fs.readFileSync(dir + f, 'base64');
}
fs.writeFileSync('src/layers.gen.js', `export const LAYERS=${JSON.stringify(LAYERS)};\nexport const IMAGES=${JSON.stringify(IMAGES)};\n`);
const poster = n => fs.existsSync(`src/still-${n}.webp`) ? 'data:image/webp;base64,' + fs.readFileSync(`src/still-${n}.webp`, 'base64') : 'data:,';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, target: ['chrome80', 'firefox80', 'safari15'], format: 'iife', write: false, legalComments: 'none' });
fs.rmSync('src/layers.gen.js');
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
fs.writeFileSync('index.html', fs.readFileSync('src/page.html', 'utf8').replace('/*FONT*/', fs.readFileSync('src/scroll-font.woff2', 'base64')).replace('/*WIDE*/', poster('wide')).replace('/*TALL*/', poster('tall')).replace('/*BUNDLE*/', () => js));
console.log('index.html', (fs.statSync('index.html').size / 1048576).toFixed(2) + ' MB');
