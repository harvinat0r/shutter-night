// 약 하나를 HTML 글자열로 만든다. 값은 data.js의 고정 자료만 쓴다.
// 알약은 식약처 사진을 mm 비율대로, 병과 포는 비율을 맞추지 않은 그림으로 보여 준다.
const pill = (look, pxPerMm) => {
  const k = pxPerMm;
  const svg = (w, h, px, body) => `<svg viewBox="0 0 ${w} ${h}" width="${(w * px).toFixed(1)}" height="${(h * px).toFixed(1)}" aria-hidden="true">${body}</svg>`;
  if (!look) return svg(16, 12, k * .82, '<path d="M1 3h10v8H1z" fill="#d9d5ca"/><path d="M1 3l2-2h10l-2 2z" fill="#f1eee5"/><path d="M11 3l2-2v8l-2 2z" fill="#aaa598"/><text x="6" y="9.300" font-size="6.500" font-weight="700" text-anchor="middle" fill="#6d695f">?</text>');
  if (look.mm) {
    const [w, h] = look.mm.map(v => (v * k).toFixed(1));
    const side = s => `<img src="pills/${look.seq}-${s}.webp" width="${w}" height="${h}" alt="" draggable="false">`;
    return `<span class="flip" style="width:${w}px;height:${h}px">${side('f')}${side('b')}</span>`;
  }
  const { kind, top, body, end, ink, words } = look;
  const text = (y, size, t) => `<text x="50%" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${ink}" textLength="${Math.min(t.length * size * .92, kind === 'stick' ? 13 : 23)}" lengthAdjust="spacingAndGlyphs">${t}</text>`;
  if (kind === 'bottle') return svg(30, 62, k * .2, `
    <path d="M9 12h12v4c0 4 8 5 8 12v29a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V28c0-7 8-8 8-12z" fill="url(#glass)"/>
    <path d="M10 16c0 4-7 6-7 12" fill="none" stroke="#fff" stroke-width="1.200" opacity=".45" stroke-linecap="round"/>
    <path d="M1 28h28v28H1z" fill="${body}"/><path d="M1 28h28v7H1z" fill="${top}"/><path d="M1 51h28v5H1z" fill="${end}"/>
    ${text(43, 8.5, words[0])}${text(49.6, 6, words[1])}
    <path d="M1 28h28v28H1z" fill="url(#round)"/>
    <rect x="7.500" y="1" width="15" height="11" rx="1.500" fill="url(#cap)"/><path d="M10 2v8M12.500 2v8M15 2v8M17.500 2v8M20 2v8" stroke="#7a5a12" stroke-width=".5" opacity=".6"/><path d="M7.500 10h15v2h-15z" fill="#8c6a1c" opacity=".55"/>`);
  const [W, H, a, b] = kind === 'stick' ? [18, 62, 34, 41] : [32, 46, 25, 33];
  return svg(W, H, k * (kind === 'stick' ? .2 : .26), `
    <path d="M1 1h${W - 2}v${H - 2}H1z" fill="${body}"/><path d="M1 1h${W - 2}v${H * .24}H1z" fill="${top}"/><path d="M1 ${H * .82}h${W - 2}V${H - 1}H1z" fill="${end}"/>
    ${text(a, kind === 'stick' ? 5.5 : 9, words[0])}${text(b, kind === 'stick' ? 5 : 7, words[1])}
    <path d="M1 1h${W - 2}v${H - 2}H1z" fill="url(#round)"/>
    <path d="M1 1h${W - 2}v3H1zM1 ${H - 4}h${W - 2}v3H1z" fill="#000" opacity=".13"/><path d="M2 2.500h${W - 4}M2 ${H - 2.5}h${W - 4}" stroke="#fff" stroke-width=".7" stroke-dasharray="1 .7" opacity=".7"/>`);
};
