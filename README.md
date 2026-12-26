<div align="center">

# Red Sun, Living Print

**赤日山水図**

An interactive journey through a Japanese ink print.<br>
Slide open the paper doors, step into the picture, and watch it turn into a world of colour.

[**Open the live site →**](https://japanart-theta.vercel.app)

![Three.js](https://img.shields.io/badge/Three.js-0.188-1b1918?logo=threedotjs&logoColor=white)
![WebGL 2](https://img.shields.io/badge/WebGL-2-d02c26)
![Web Audio](https://img.shields.io/badge/Web_Audio-synthesised-1b1918)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-1b1918?logo=vercel&logoColor=white)

<a href="https://japanart-theta.vercel.app"><img src="docs/journey.webp" width="100%" alt="The journey: paper doors open on a Japanese room, the camera enters the print, and four landscapes gain their colours"></a>

</div>

## The journey

You begin outside a house at night, with a red sun glowing behind its paper doors. Inside, a living ink print hangs on the wall. Scroll into it and each landmark starts as a black ink drawing, then receives its colours one at a time, the way a woodblock print is made. After the last landmark, the sunrise becomes the print again and the circle closes.

| | |
|:---:|:---:|
| <img src="docs/doors.webp" alt="Closed paper doors at night with a red sun and the shadow of a cat"><br>**The doors** | <img src="docs/room.webp" alt="A tatami room with a lamp, a tea table, a cat and the print on the wall"><br>**The room** |
| <img src="docs/gate.webp" alt="A red torii gate among cherry trees at sunrise"><br>**Torii gate** · spring dawn | <img src="docs/waterfall.webp" alt="A moonlit waterfall behind a red wooden bridge"><br>**Waterfall** · summer night |
| <img src="docs/pagoda.webp" alt="A five-storey pagoda among red maples under a thin moon"><br>**Pagoda** · autumn evening | <img src="docs/lake.webp" alt="A snowy pavilion on a frozen lake with cranes and a red sun"><br>**Lake** · winter morning |

## Features

- **One continuous scroll** from the doors, through the print and all four seasons, and back to the start.
- **Things to touch everywhere.** Stroke the cat, pour the tea, dim the lamp, ring the pagoda's bells, or make a carp leap from the pool. Small red dots mark what responds.
- **Wind from your cursor** that moves petals, maple leaves, snow and fireflies.
- **Sound made in the browser.** The breeze, water, temple bell, koto, flute and even the cat are synthesised live, with no audio files.
- **Four seals to collect.** Each landmark stamps your parchment, and the page remembers them.
- **A haiku in every sky**, brushed character by character with an English translation.
- **A little different each visit.** The cat's place, the shadows on the doors and the leaves in the window change.
- **Fits any window**, from a narrow phone shape to an ultrawide screen, and lowers its own sharpness on slower devices to stay smooth.

## Controls

| Input | Action |
|---|---|
| Scroll | Travel forwards or back |
| Click a red dot | Visit a landmark or use an object |
| <kbd>O</kbd> | Open or close the parchment |
| <kbd>Space</kbd> | Pause or play |
| <kbd>V</kbd> | Step inside |
| <kbd>M</kbd> | Sound on or off |
| <kbd>+</kbd> <kbd>-</kbd> | Volume |
| <kbd>F</kbd> | Full screen |
| <kbd>Esc</kbd> | Go back |

Browsers keep pages silent until you interact with them, so click once to hear the sound.

## Run it locally

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/temurbek2310/japanart.git
cd japanart
npm install
node journey/serve.mjs
```

Then open <http://localhost:4173>. The finished page is a single file, so you can also open `journey/index.html` directly, even offline.

After changing anything in `journey/src`, rebuild the page:

```bash
cd journey
npm run build
```

## How it works

- **The print** is cut into layers, placed at different depths and animated with GLSL shaders.
- **The room and landmarks** are built entirely in code, with no 3D model files. Ink outlines come from a pass that finds edges in depth, direction and material.
- **The crossing** lines up the 3D gate with the drawn one, then opens the paper around it with a ragged ink edge.
- **The build** uses esbuild to pack the code, artwork and brush font into one self-contained HTML file of about 3.6 MB.

```text
japanart/
├── journey/            the full experience, and what the live site shows
│   ├── index.html      the finished page (generated)
│   ├── build.mjs       bundles everything into index.html
│   ├── serve.mjs       small local server
│   └── src/
│       ├── main.js     scroll, camera, controls and the print
│       ├── room.js     the Japanese room
│       ├── land.js     torii gate        fall.js    waterfall
│       ├── pagoda.js   pagoda            lake.js    lake
│       ├── world.js    lighting, ink outlines and colouring
│       ├── sound.js    all the sound     meow.js    the cat's voice
│       └── seals.js    collected seals   poem.js    the haiku
├── src/                the first version, and the artwork layers both share
├── docs/               pictures for this page
└── vercel.json         deployment settings
```

## Credits

- [Three.js](https://threejs.org) for 3D rendering and [esbuild](https://esbuild.github.io) for bundling
- [Yuji Syuku](https://github.com/Kinutafontfactory/Yuji) brush font, used under the [SIL Open Font License](journey/src/scroll-font-LICENSE.txt)
- Built with [Claude Code](https://claude.com/claude-code)

## Licence

The code is available under the [MIT License](LICENSE).

The licence does not cover the artwork: the print and its layers in `src/layers`, the still images in `src` and `journey/src`, the pictures in `docs`, and the copies of the artwork packed inside the `index.html` files. The brush font keeps its own [SIL Open Font License](journey/src/scroll-font-LICENSE.txt).
