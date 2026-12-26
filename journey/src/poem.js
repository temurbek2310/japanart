// A haiku at each landmark, brushed into its sky from top to bottom and right to left, with the English beside it
// lines: the brush lines; en: their meaning; side: which edge of a wide sky it hangs from; night: pale ink on a dark sky
export const POEMS = {
  gate: { lines: ['鳥居越し', '花びら渡る', '朝の風'], en: ['Through the gate,', 'petals cross over', 'on the morning wind'], side: 'right' },
  fall: { lines: ['滝の音', '蛍をつれて', '月のぼる'], en: ['The sound of the falls;', 'bringing fireflies with it,', 'the moon rises'], side: 'right', night: true },
  pagoda: { lines: ['塔の鈴', '紅葉の中に', '日が暮れる'], en: ['Bells of the pagoda;', 'among the red maples,', 'the day grows dark'], side: 'left' },
  lake: { lines: ['雪の湖', '鶴舞うかなた', '日の出づる'], en: ['Snow on the lake;', 'beyond the dancing cranes,', 'the sun comes up'], side: 'right' }
};
const STROKE = .19, BREATH = .42;                   // seconds for one character, and the pause before the next line

// box: where it is written; calm: no movement; sound(place, seconds): one line of the brush
export function makePoem({ box, calm, sound }) {
  let here = '', stay = 0, shown = '', wipe = 0, strokes = [];
  function write(id) {
    clearTimeout(wipe); shown = id; const p = POEMS[id]; let at = 0; strokes = [];
    const brush = p.lines.map(l => { strokes.push([at, l.length * STROKE]); const s = [...l].map(c => { const t = at; at += STROKE; return `<i style="animation-delay:${t.toFixed(2)}s">${c}</i>`; }).join(''); at += BREATH; return `<span>${s}</span>`; }).join('');
    box.className = `${id} ${p.side}${p.night ? ' night' : ''}`;
    box.innerHTML = `<p class="ja" lang="ja" aria-label="${p.lines.join(' ')}">${brush}</p><p class="en">${p.en.map((l, i) => `<span style="animation-delay:${(strokes[i][0] + strokes[i][1] + .25).toFixed(2)}s">${l}</span>`).join('')}</p>`;
    void box.offsetWidth; box.classList.add('on'); if (!calm) strokes.forEach(([t, d]) => sound(p.side === 'left' ? -.4 : .4, d, t));
  }
  function clear() { shown = ''; box.classList.remove('on'); clearTimeout(wipe); wipe = setTimeout(() => { box.innerHTML = ''; }, 900); }
  // id: the landmark you are standing at, if any; wait: how long to stay before the brush starts
  return { get shown() { return shown; }, tick(id, dt, wait) { if (id !== here) { here = id; stay = 0; if (shown) clear(); } if (!id || shown) return; stay += dt; if (stay > wait) write(id); } };
}
