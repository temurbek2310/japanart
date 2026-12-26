// Paints the archive handscroll used for the controls: aged parchment, rolled paper, lathe-turned rods, silk cord.
// Each roller is shaded as a true surface of revolution, lit from the upper left.
// The sheet hangs vertically: LEN down the page, WID across it. Rods lie across the top and bottom.
const ROLL_T = 64, S = 2.5;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const T = new Float32Array(65536); { let s = 77; for (let i = 0; i < T.length; i++) T[i] = (s = s * 16807 % 2147483647) / 2147483647; }
const at = (x, y) => T[(y & 255) << 8 | (x & 255)];
const n2 = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return mix(mix(at(X, Y), at(X + 1, Y), u), mix(at(X, Y + 1), at(X + 1, Y + 1), u), v); };
const fbm = (x, y) => n2(x, y) * .5 + n2(x * 2.1 + 9, y * 2.1) * .27 + n2(x * 4.3, y * 4.3 + 5) * .15 + n2(x * 9, y * 9) * .08;
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

function paint(w, h, px) {          // px(x,y) -> [r,g,b,a] in 0..255 / 0..1, coordinates in css px
  const c = document.createElement('canvas'); c.width = Math.round(w * S); c.height = Math.round(h * S);
  const g = c.getContext('2d'), im = g.createImageData(c.width, c.height), d = im.data;
  for (let j = 0, i = 0; j < c.height; j++) for (let k = 0; k < c.width; k++, i += 4) { const o = px((k + .5) / S, (j + .5) / S); if (o) { d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = o[3] * 255; } }
  g.putImageData(im, 0, 0); g.scale(S, S); return [c, g];
}
// kihada-dyed mulberry paper: warm yellow, cloudy, with long fibres and foxing
function parchment(x, y) {
  let c = lerp3([205, 172, 112], [231, 207, 154], ss(.25, .72, fbm(x * .018, y * .022 + 4)));
  const mot = fbm(x * .09 + 30, y * .09) - .5, tooth = n2(x * 1.6, y * 1.6) - .5;
  const fib = ss(.80, .93, n2(x * .10 + n2(x * .05, y * .05) * 5, y * 1.5 + 60)) + ss(.84, .95, n2(x * 1.3 + 90, y * .09 + n2(x * .06, y * .06) * 5));
  const fox = ss(.70, .84, n2(x * .13 + 140, y * .13 + 20)) * ss(.45, .75, n2(x * .5, y * .5 + 80));
  const k = 1 + mot * .20 + tooth * .07 - fib * .07; c = c.map(v => v * k);
  return lerp3(c, [138, 88, 40], fox * .42);
}

export function drawPage(LEN, WID) {
  const W = LEN, H = WID;
  const bump = (x, y) => 5 * n2(x * .021, y * .008 + 3) + 1.6 * n2(x * .05 + 8, y * .035);
  const [c, g] = paint(H, W, (y, x) => {                       // x runs down the sheet, y across it
    const top = 2.2 + 2.2 * n2(x * .07, 1) + 1.1 * n2(x * .5, 2), bot = H - 2.2 - 2.2 * n2(x * .06, 7) - 1.1 * n2(x * .55, 9);
    // a couple of small tears, as handled documents have
    const rag = n2(x * .9, y * .9) * 2.4, tear = Math.max(5.5 * ss(3.2, 0, Math.abs(x - 201 - y * .35 + rag)), 3.4 * ss(6, 0, Math.abs(x - 392 + rag))), tearB = Math.max(5 * ss(3, 0, Math.abs(x - 318 + (H - y) * .4 + rag)), 3 * ss(7, 0, Math.abs(x - 140 + rag)));
    const e = Math.min(y - top - tear, bot - tearB - y); if (e < -.6) return null;
    let p = parchment(x, y);
    const sl = (bump(x + .8, y) - bump(x - .8, y)) * .9 + (bump(x, y + .8) - bump(x, y - .8)) * .7;     // never quite flat again
    let l = 1 + clamp(sl, -.4, .4) * .62;
    l *= 1 - .34 * Math.exp(-e / 5) - .10 * Math.exp(-e / 22);                                          // handled, darkened margins
    for (const f of [74, 186, 298, 410]) { const q = x - f - n2(2, y * .05) * 1.4; l *= 1 - .15 * Math.exp(-q * q / .5) + .07 * Math.exp(-(q - 1.5) * (q - 1.5) / 1.2); }  // old flattening creases
    const side = Math.min(x, W - x); l *= mix(.50, 1, ss(0, 26, side)); l *= 1 + .10 * Math.exp(-Math.pow((side - 34) / 13, 2));    // paper lifting off the rolls
    p = p.map(v => v * l); return [p[0], p[1], p[2], ss(-.6, .5, e)];
  });
  // ruled columns, as in court registers
  g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(70,45,25,.34)'; g.lineWidth = .7;
  g.beginPath(); for (const y of [30, W - 30]) { g.moveTo(12, y); g.lineTo(H - 12, y + .5); } for (let x = 12; x <= H - 11; x += 17) { g.moveTo(x, 30); g.lineTo(x + .5, W - 30); } g.stroke();
  // worn vermilion seals pressed across the sheet to guard it from alteration
  const stamp = (x, y, s, r, a) => {
    const q = document.createElement('canvas'); q.width = q.height = s * 4; const k = q.getContext('2d'); k.scale(4, 4); k.strokeStyle = k.fillStyle = '#b3261d'; k.lineWidth = 2.4; k.strokeRect(2, 2, s - 4, s - 4);
    k.font = `400 ${s * .43}px Yuji,"Yu Mincho","BIZ UDMincho","MS Mincho","Hiragino Mincho ProN","Noto Serif JP",serif`; k.textAlign = 'center'; k.textBaseline = 'middle';
    [['赤', .71, .30], ['日', .71, .72], ['山', .29, .30], ['水', .29, .72]].forEach(([t, u, v]) => k.fillText(t, s * u, s * v));
    k.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { k.globalAlpha = T[i + 500] * .9; k.fillRect(T[i] * s, T[i + 2000] * s, .5 + T[i + 4000] * 1.5, .5 + T[i + 6000]); }
    g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(r); g.drawImage(q, -s / 2, -s / 2, s, s); g.restore();
  };
  stamp(WID - 30, LEN * .22, 44, -.05, .17); stamp(30, LEN * .54, 44, .04, .16); stamp(WID - 30, LEN * .80, 44, .02, .17);
  return c;
}

const L = (() => { const v = [-.46, -.42, .78], m = Math.hypot(...v); return v.map(a => a / m); })();
export function drawRoller(corded, WID) {
  const ROLL_L = WID + 78;
  const W = ROLL_T, H = ROLL_L, cx = W / 2, t0 = 38, t1 = t0 + WID + 1, R = corded ? 15.5 : 13.5;
  // rod profile above the roll, measured outwards from the paper: neck, collar, waist, bulb, cap
  const P = [[0, 5.6], [4, 5.6], [5, 8.6], [7.5, 9.3], [9.5, 8.4], [11, 5.4], [13.5, 4.9], [16.5, 7.4], [20.5, 9.6], [25, 9.0], [28.5, 6.4], [30.5, 5.2], [31.5, 5.6], [33.2, 4.2], [34.2, 0]];
  const rod = s => { if (s > 34.2) return 0; for (let i = 1; i < P.length; i++) if (s <= P[i][0]) { const u = (s - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return mix(P[i - 1][1], P[i][1], u * u * (3 - 2 * u)); } return 0; };
  const roll = y => R + .5 * n2(3, y * .06) - (y - t0 < 5 ? (5 - Math.floor(y - t0)) * .55 : 0) - (t1 - y < 5 ? (5 - Math.floor(t1 - y)) * .55 : 0);
  const plain = corded === 'plain', mid = H / 2, wraps = corded && !plain ? [[mid - 10, 4.2], [mid - 1.5, 4.2], [mid + 7, 4.2]] : [];
  const [c, g] = paint(H, W + (corded && !plain ? 54 : 0), (y, x) => {   // axis of revolution runs left to right
    const paper = y >= t0 && y <= t1, s = y < t0 ? t0 - y : y - t1, r = paper ? roll(y) : rod(s); let u = x - cx; if (!r || Math.abs(u) > r + .5) return null;
    const a = ss(r + .5, r - .5, Math.abs(u)); u = clamp(u / r, -.999, .999); const th = Math.asin(u);
    const slope = paper ? 0 : (rod(s + .4) - rod(Math.max(0, s - .4))) / .8 * (y < t0 ? 1 : -1), nn = 1 / Math.hypot(1, slope);
    let N = [u * nn, -slope * nn, Math.sqrt(1 - u * u) * nn], col, gloss, amb = .30;
    if (paper) {
      let cord = 0; for (const [cy, hw] of wraps) { const q = (y - cy - u * 2.2) / hw; if (Math.abs(q) < 1) cord = q || 1e-4; }
      if (cord) {           // braided silk
        const br = Math.sin((th * R + cord * 4) * 2.5) * Math.sin((th * R - cord * 4) * 2.5);
        col = lerp3([116, 22, 20], [190, 52, 38], .5 + .5 * br); gloss = .35; N = [N[0], cord * .75, N[2]]; const m = Math.hypot(...N); N = N.map(v => v / m);
      } else {
        col = parchment(th * R + (corded ? 500 : 260), y - t0).map(v => v * .97); gloss = .05;
        const lap = th * R - 5 - n2(9, y * .08) * 1.2;                                     // free edge of the outermost turn
        if (!corded) col = col.map(v => v * (1 - .38 * Math.exp(-Math.pow(Math.max(0, lap), 2) / 3) * (lap > -.3 ? 1 : 0) + .10 * Math.exp(-lap * lap * 2)));
        const e = Math.min(y - t0, t1 - y); col = col.map(v => v * (1 - .30 * Math.exp(-e / 5)) * (e < 5 && (e % 1) < .34 ? .68 : 1)); // stacked turns at the rims
        for (const [cy, hw] of wraps) { const q = y - cy - hw - 1.2 - u * 2.2; col = col.map(v => v * (1 - .34 * Math.exp(-q * q / 5) * (q > -1.6 ? 1 : 0))); }
      }
    } else {                // dark rosewood, waxed by centuries of hands
      const gr = n2(th * 2.6 + 40 + (y < t0 ? 0 : 60), y * .035) * 2.6 + th * 1.1; const ring = .5 + .5 * Math.sin(gr * 5), pore = ss(.62, .92, n2(th * 11, y * .55 + 200));
      col = lerp3([62, 26, 14], [128, 62, 32], ring * .5 + .14 + .2 * n2(x, y)); col = col.map(v => v * (1 - pore * .22)); gloss = .75; amb = .24;
      if (Math.abs(s - 7.4) < .9 || Math.abs(s - 30.4) < .6) { col = [186, 142, 66]; gloss = 1.1; }       // brass fillets
      col = col.map(v => v * (1 - .5 * Math.exp(-s / 2.4)));                                          // sunk into the roll
    }
    const dif = Math.max(0, N[0] * L[0] + N[1] * L[1] + N[2] * L[2]), hz = Math.hypot(L[0], L[1], L[2] + 1), sp = Math.pow(Math.max(0, (N[0] * L[0] + N[1] * L[1] + N[2] * (L[2] + 1)) / hz), paper ? 14 : 46);
    const rim = Math.pow(1 - N[2], 3) * .12, k = amb + dif * .92 + rim;
    return [clamp(col[0] * k + 255 * sp * gloss * .55, 0, 255), clamp(col[1] * k + 238 * sp * gloss * .55, 0, 255), clamp(col[2] * k + 205 * sp * gloss * .5, 0, 255), a];
  });
  if (corded && !plain) {             // loose end of the tie, with a tassel
    const cord = (x0, y0, x1, y1, x2, y2, x3, y3) => { for (const [w, col] of [[4, '#5c1210'], [2.9, '#a32a20'], [1, 'rgba(226,120,92,.55)']]) { g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x1, y1, x2, y2, x3, y3); g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.stroke(); } };
    g.save(); g.translate(mid - 117, 0);
    cord(122, 38, 134, 50, 140, 28, 126, 37); cord(119, 40, 122, 56, 112, 70, 117, 86);
    g.fillStyle = '#7a1814'; g.beginPath(); g.ellipse(117, 88, 3.4, 3.8, 0, 0, 7); g.fill(); g.fillStyle = '#c08f42'; g.fillRect(114, 90.5, 6, 1.8);
    for (let i = 0; i < 26; i++) { const u = i / 25 - .5; g.beginPath(); g.moveTo(117 + u * 4.6, 92); g.quadraticCurveTo(117 + u * 7, 102, 117 + u * 9.5, 111 + T[i + 30] * 4); g.lineWidth = .7; g.strokeStyle = ['#6b1411', '#96251c', '#b8392a'][i % 3]; g.stroke(); }
    g.restore();
  }
  return c;
}
