// A pilgrim's stamps: every landmark you stay at presses its own vermilion seal, first over its name slip, then onto the parchment, which remembers it between visits.
const RED = '#b8241c', CREAM = '#f6e8c4', TAU = Math.PI * 2, KEY = 'journey-seals';
const ring = (n, r) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU - Math.PI / 2, q = r(a + Math.PI / 2); p.push((50 + Math.cos(a) * q).toFixed(1) + ' ' + (50 + Math.sin(a) * q).toFixed(1)); } return 'M' + p.join('L') + 'Z'; };
const poly = (n, R) => ring(n * 12, a => { const w = TAU / n, t = ((a % w) + w) % w - w / 2; return Math.min(R, R * .985 * Math.cos(w / 2) / Math.cos(t)); });
const line = (d, w = 4) => `<path d="${d}" fill="none" stroke="${CREAM}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, fill = d => `<path d="${d}" fill="${CREAM}"/>`;
// outline of each seal, its season, and the picture cut into it
const CUT = {
  gate: [ring(120, a => 48 * (.79 + .21 * Math.pow(Math.abs(Math.cos(a * 2.5)), .55))), '春', fill('M25 24Q50 31 75 24L72.500 32Q50 36.500 27.500 32ZM32 40H68V44.500H32ZM36 33H42L40.500 63H34ZM58 33H64L66 63H59.500ZM47.500 34H52.500V41H47.500Z')],      // a cherry blossom
  fall: [ring(90, () => 47), '夏', line('M41 21Q38 32 42 41T40 58M50 19Q47 31 51 41T50 60M59 21Q56 32 60 41T60 58', 4.6) + fill('M20 40Q23 28 33 24L34 58 22 56ZM80 40Q77 28 67 24L66 58 78 56Z') + line('M28 65Q34 60.500 39 65T50 65 61 65 72 65', 3.4)],                                      // the full moon
  pagoda: [poly(6, 49), '秋', fill('M48.500 11H51.500V20H48.500ZM50 18 67 28 64 30H36L33 28ZM41 31H59V36H41ZM50 32 71 42 68 44.500H32L29 42ZM38 45.500H62V50H38ZM50 46 75 56 72 58.500H28L25 56ZM36 59.500H47V67H36ZM53 59.500H64V67H53Z')],
  lake: [ring(120, a => 48 * (.84 + .16 * Math.pow(Math.abs(Math.cos(a * 3)), .6))), '冬', `<circle cx="50" cy="33" r="13.500" fill="${CREAM}"/>` + line('M24 52Q30.500 47 37 52T50 52 63 52 76 52M31 61Q36 56.500 41 61T50 61 59 61 69 61', 3.8)],      // a ring of snow
};
const art = id => { const [shape, kanji, cut] = CUT[id]; return `<svg viewBox="0 0 100 100" aria-hidden="true"><g filter="url(#worn)"><path d="${shape}" fill="${RED}"/><path class="rim" d="${shape}" fill="none" stroke="${CREAM}" stroke-width="1.700" transform="translate(50 50) scale(.89) translate(-50 -50)"/>${cut}<text x="50" y="86" text-anchor="middle" font-size="19" fill="${CREAM}" font-family="Yuji,'Yu Mincho','MS Mincho','Hiragino Mincho ProN',serif">${kanji}</text></g></svg>`; };
const blank = id => `<svg class="blank" viewBox="0 0 100 100" aria-hidden="true"><path d="${CUT[id][0]}" fill="none" stroke="#4a2f1a" stroke-width="4" stroke-dasharray="7 6"/><text x="50" y="62" text-anchor="middle" font-size="34" fill="#4a2f1a" font-family="Yuji,'Yu Mincho','MS Mincho',serif">${CUT[id][1]}</text></svg>`;

// tray: where they sit on the parchment. bar: the scroll. slip: the name card. say(text): a word beside the scroll. isOpen(), wake(), sound
export function makeSeals({ order, tray, bar, slip, isOpen, wake, say, sound, calm, names }) {
  const slots = {}, turn = { gate: -7, fall: 5, pagoda: -4, lake: 8 }; let held = [], pressed = new Set(), wet = [], here = '', stay = 0, timer = 0, flying = null;
  try { held = JSON.parse(localStorage.getItem(KEY) || '[]').filter(id => order.includes(id)); } catch { held = []; }
  for (const id of order) { const s = slots[id] = document.createElement('span'); s.className = 'slot'; s.style.setProperty('--a', turn[id] + 'deg'); s.innerHTML = blank(id) + art(id); tray.append(s); if (held.includes(id)) s.classList.add('has'); }
  const label = () => tray.setAttribute('aria-label', held.length ? `Seals collected: ${held.map(id => names[id][2]).join(', ')}` : 'No seals collected yet'); label();
  const middle = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; };
  const mark = id => { const s = slots[id]; s.classList.add('has'); if (!calm) s.lastChild.animate([{ transform: `rotate(${turn[id] * 2.4}deg) scale(2)`, opacity: 0 }, { transform: `rotate(${turn[id]}deg) scale(.92)`, opacity: 1, offset: .55 }, { transform: `rotate(${turn[id]}deg)`, opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.5,0,.9,.6)' }); sound.touch('press', .3, .6); };
  function show() { clearTimeout(timer); if (!wet.length || !isOpen()) return; const id = wet.shift(); mark(id); timer = setTimeout(show, 480); }
  async function press(id) {
    pressed.add(id); const fresh = !held.includes(id); if (fresh) { held.push(id); wet.push(id); try { localStorage.setItem(KEY, JSON.stringify(held)); } catch { } label(); }
    const el = flying = document.createElement('div'); el.className = 'press'; el.innerHTML = art(id); document.body.append(el);
    const r = slip.getBoundingClientRect(), flat = r.width > r.height, size = flat ? 92 : 124, x = Math.min(innerWidth - size * .6, flat ? r.right + size * .16 : r.right - 6), y = flat ? r.top - size * .12 : r.bottom + 40, a = turn[id]; el.style.width = el.style.height = size + 'px';
    const pose = (X, Y, s, b = a) => `translate(${X - size / 2}px,${Y - size / 2}px) rotate(${b}deg) scale(${s})`; el.style.transform = pose(x, y, 1);
    if (!calm) { el.animate([{ transform: pose(x + 26, y - 40, 1.9, a * 3), opacity: 0 }, { opacity: .9, offset: .5 }, { transform: pose(x, y, .95), opacity: 1, offset: .82 }, { transform: pose(x, y, 1), opacity: 1 }], { duration: 430, easing: 'cubic-bezier(.6,0,.9,.5)' }); }
    setTimeout(() => sound.touch('press', -.4, 1), calm ? 0 : 330); await new Promise(f => setTimeout(f, 1900)); wake(); await new Promise(f => setTimeout(f, 350));
    const [tx, ty, tw] = middle(isOpen() ? slots[id] : bar), end = isOpen() ? tw / size : .2, lift = Math.min(y, ty) - innerHeight * .10;
    if (!calm) { const n = 24, k = []; for (let i = 0; i <= n; i++) { const t = i / n, e = t * t * (3 - 2 * t), u = 1 - e; k.push({ transform: pose(u * u * x + 2 * u * e * (x + tx) / 2 + e * e * tx, u * u * y + 2 * u * e * lift + e * e * ty, 1 + (end - 1) * e, a * (1 - e) + a * e), opacity: t > .9 ? 1 - (t - .9) * 8 : 1 }); } await el.animate(k, { duration: 1250, fill: 'forwards' }).finished.catch(() => { }); }
    el.remove(); flying = null; if (!isOpen() && !calm) bar.animate([{ rotate: '0deg' }, { rotate: '-2.5deg', offset: .3 }, { rotate: '1.4deg', offset: .65 }, { rotate: '0deg' }], { duration: 620, easing: 'ease-out' });
    wake(); say(held.length === order.length ? 'All four seals' : `Seal ${held.length} of ${order.length}`); if (fresh && held.length === order.length) sound.touch('complete'); if (isOpen()) show();
  }
  return { get held() { return held; }, get wet() { return wet; }, get busy() { return !!flying; }, done: id => pressed.has(id),
    opened(v, after) { clearTimeout(timer); if (v && wet.length) timer = setTimeout(show, calm ? 50 : after); },
    // id: the landmark you are standing at, if any. Only a real stay counts, not a passage on the way back
    tick(id, dt) { if (id !== here) { here = id; stay = 0; } if (!id || pressed.has(id) || flying) return; stay += dt; if (stay > 1.3) press(id); } };
}
