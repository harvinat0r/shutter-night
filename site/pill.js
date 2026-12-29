// 약 모양을 SVG 글자열로 만든다. 알약은 LOOK의 mm 비율 그대로, 병과 포는 크기를 맞추지 않은 그림이다.
const pill = (look, pxPerMm) => {
  const svg = (w, h, px, body) => `<svg viewBox="0 0 ${w} ${h}" width="${(w * px).toFixed(1)}" height="${(h * px).toFixed(1)}" aria-hidden="true">${body}</svg>`;
  const k = pxPerMm;
  if (!look) return svg(16, 12, k * .82, '<path d="M1 3h10v8H1z" fill="#d9d5ca"/><path d="M1 3l2-2h10l-2 2z" fill="#f1eee5"/><path d="M11 3l2-2v8l-2 2z" fill="#aaa598"/><text x="6" y="9.300" font-size="6.500" font-weight="700" text-anchor="middle" fill="#6d695f">?</text>');
  const { kind, color, mm = [], print } = look, [L, W] = mm;
  const shade = '#3b2a1e';
  if (kind === 'long' || kind === 'gel') {
    const r = W / 2, box = y => `x=".5" y="${y}" width="${L}" height="${W}" rx="${kind === 'gel' ? L / 2 : r}" ry="${r}"`;
    const face = kind === 'long'
      ? `<rect ${box(1.8)} fill="${color}"/><rect ${box(1.8)} fill="${shade}" opacity=".3"/><rect ${box(.5)} fill="${color}" stroke="#fff" stroke-opacity=".7" stroke-width=".35"/>`
      : `<rect ${box(1.2)} fill="${color}"/><rect ${box(1.2)} fill="${shade}" opacity=".28"/><rect ${box(.5)} fill="${color}"/><ellipse cx="${L * .56 + .5}" cy="${W * .66 + .5}" rx="${L * .33}" ry="${W * .22}" fill="#fff" opacity=".42"/>`;
    const text = print ? `<text x="${L / 2 + .5}" y="${W / 2 + 1.55}" font-size="${print.length > 5 ? 2.7 : 3.4}" font-weight="700" letter-spacing=".25" text-anchor="middle" fill="${shade}" opacity=".42" font-family="Arial,sans-serif">${print}</text>` : '';
    return svg(L + 1, W + 2.6, k, face + text + `<path d="M${r * .75 + .5} ${W * .2 + .5}H${L * .62}" stroke="#fff" stroke-width=".8" stroke-linecap="round" opacity=".85"/>`);
  }
  if (kind === 'round') {
    const c = L / 2 + .5;
    return svg(L + 1, L * .8 + 2.8, k, `<ellipse cx="${c}" cy="${L * .4 + 2}" rx="${L / 2}" ry="${L * .4}" fill="${color}"/><ellipse cx="${c}" cy="${L * .4 + 2}" rx="${L / 2}" ry="${L * .4}" fill="${shade}" opacity=".32"/><ellipse cx="${c}" cy="${L * .4 + .5}" rx="${L / 2}" ry="${L * .4}" fill="${color}"/><path d="M${L * .2} ${L * .28}Q${L * .32} ${L * .13} ${L * .6} ${L * .13}" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".8"/>`);
  }
  if (kind === 'tri') {
    const t = (y, f, o = 1) => `<path d="M6.200 ${2.6 + y}L10 ${8.4 + y}H2.400z" fill="${f}" stroke="${f}" stroke-width="3.600" stroke-linejoin="round" opacity="${o}"/>`;
    return svg(12.4, 12.2, k, t(1.5, color) + t(1.5, shade, .3) + t(0, color) + '<path d="M3.400 6.600L5.500 3.200" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".8"/>');
  }
  if (kind === 'bottle') return svg(24, 48, k * .24, `<rect x="6" y="1" width="12" height="8" rx="1.500" fill="#dfe5e8"/><path d="M7 9h10v3c0 3 6 4 6 9v22a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V21c0-5 6-6 6-9z" fill="#7a3f14"/><path d="M1 23h22v16H1z" fill="#fff8ea"/><path d="M1 32h22v7H1z" fill="${color}"/><path d="M18 14c2 2 5 4 5 8v21a4 4 0 0 1-4 4h-1z" fill="#000" opacity=".18"/><path d="M5 19v24" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>`);
  return svg(32, 46, k * .25, `<path d="M1 1h30l-1 5 1 35-1 4H2l-1-4 1-35z" fill="#fff8ea"/><path d="M2 20h28l1 21-1 4H2l-1-4z" fill="${color}"/><path d="M1 1h30l-1 5H2z" fill="#bfc6ca"/><path d="M25 6h5l1 35-1 4h-5z" fill="#000" opacity=".14"/><path d="M6 10v28" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>`);
};
