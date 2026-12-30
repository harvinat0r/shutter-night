// 약 하나를 HTML 글자열로 만든다. 값은 data.js의 고정 자료만 쓴다.
// 알약은 식약처 사진을 mm 비율대로, 병과 포는 비율을 맞추지 않은 그림으로 보여 준다.
// 하위 주소에서도 사진과 매장 목록을 같은 자리에서 읽는다
const ROOT = typeof document === 'undefined' ? '' : new URL(document.documentElement.dataset.root || './', location.href).href;
const pill = (look, pxPerMm, root = ROOT) => {
  const k = pxPerMm;
  const svg = (w, h, px, body) => `<svg viewBox="0 0 ${w} ${h}" width="${(w * px).toFixed(1)}" height="${(h * px).toFixed(1)}" aria-hidden="true">${body}</svg>`;
  if (look.mm) {
    const [w, h] = look.mm.map(v => (v * k).toFixed(1));
    const side = s => `<img src="${root}pills/${look.seq}-${s}.webp" width="${w}" height="${h}" alt="" draggable="false">`;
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
  // 흰 부직포 파스 한 장. 한쪽 귀퉁이의 박리지가 들려 있다
  if (kind === 'patch') return svg(37, 27, k * .24, `
    <rect x="1" y="1" width="35" height="25" rx="3" fill="#fbf9f3" stroke="#b9b19e" stroke-width=".8"/>
    <path d="M5 7h27M5 12h27M5 17h27M10 4v19M17 4v19M24 4v19M31 4v19" stroke="#d9d3c3" stroke-width=".7"/>
    <path d="M36 14v9a3 3 0 0 1-3 3h-10z" fill="#c9dbe4"/><path d="M36 14L23 26l3-9z" fill="#fff" stroke="#b9b19e" stroke-width=".6"/>`);
  const [W, H, a, b] = kind === 'stick' ? [18, 62, 34, 41] : [32, 46, 25, 33];
  return svg(W, H, k * (kind === 'stick' ? .2 : .26), `
    <path d="M1 1h${W - 2}v${H - 2}H1z" fill="${body}"/><path d="M1 1h${W - 2}v${H * .24}H1z" fill="${top}"/><path d="M1 ${H * .82}h${W - 2}V${H - 1}H1z" fill="${end}"/>
    ${text(a, kind === 'stick' ? 5.5 : 9, words[0])}${text(b, kind === 'stick' ? 5 : 7, words[1])}
    <path d="M1 1h${W - 2}v${H - 2}H1z" fill="url(#round)"/>
    <path d="M1 1h${W - 2}v3H1zM1 ${H - 4}h${W - 2}v3H1z" fill="#000" opacity=".13"/><path d="M2 2.500h${W - 4}M2 ${H - 2.5}h${W - 4}" stroke="#fff" stroke-width=".7" stroke-dasharray="1 .7" opacity=".7"/>`);
};
// 약 상자를 비스듬히 본 그림. w는 화면 폭(px)이다. BOX에 없는 이름은 흰 상자에 그 이름을 쓴다
const crate = (key, w) => {
  const safe = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const [face, band, ink, name, sub] = (Object.hasOwn(BOX, key) && BOX[key]) || ['#f4f1e8', '#8f8a7c', '#3b3a36', key];
  const size = Math.min(16, 50 / name.length);
  const light = hex => [1, 3, 5].reduce((n, i) => n + parseInt(hex.slice(i, i + 2), 16), 0) > 420;
  const pale = light(face), sum = [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 53 % 4;
  // 앞면 띠 모양 네 가지. 옆면 띠는 앞면 띠가 끝난 높이에서 이어진다
  const [wave, y] = [['M1 30.500q29-5 58 1V41H1z', 31.5], ['M1 34L59 27V41H1z', 27], ['M1 31h58v10H1z', 31], ['M1 33.500h58V41H1zM1 30h58v1.800H1z', 33.5]][sum];
  return `<svg class="crate" viewBox="0 0 66 42" width="${w}" height="${(w * 42 / 66).toFixed(1)}" aria-hidden="true">
    <path d="M1 7l6-6h58l-6 6z" fill="${face}"/><path d="M1 7l6-6h58l-6 6z" fill="${pale ? '#000' : '#fff'}" opacity="${pale ? .09 : .3}"/>
    <path d="M59 7l6-6v34l-6 6z" fill="${face}"/><path d="M59 ${y}l6-6V35l-6 6z" fill="${band}"/><path d="M59 7l6-6v34l-6 6z" fill="#000" opacity=".26"/>
    <path d="M1 7h58v34H1z" fill="${face}"/><path d="${wave}" fill="${band}"/>
    <text x="30" y="${19 + size * .2}" font-size="${size}" font-weight="800" text-anchor="middle" fill="${ink}">${safe(name)}</text>
    ${sub ? `<text x="4" y="39.500" font-size="6.500" font-weight="800" fill="${light(band) ? '#1b1b1b' : '#fff'}">${safe(sub)}</text>` : ''}
    <path d="M1 7l6-6h58v34l-6 6H1zM1 7h58v34M59 7l6-6" fill="none" stroke="#000" stroke-opacity=".2" stroke-width=".6"/></svg>`;
};
