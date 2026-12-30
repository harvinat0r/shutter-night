// answers.js와 data.js로 진열장을 계산한다. 브라우저(app.js)와 tools/build_pages.mjs가 함께 쓴다.
const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
// 이름이 달라도 같은 제품이면 답이 많은 이름 하나만, 최대 12개를 진열한다
const SHELF = Object.fromEntries(Object.entries(ANSWERS.symptoms).map(([k, { items }]) => {
  const seen = new Set();
  return [k, items.map(([name, count]) => [name, count, ...(NAMES[name] || [])]).filter(([, , look]) => {
    if (look && seen.has(look)) return false;
    return seen.add(look);
  }).slice(0, 12)];
}));
const day = s => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };
const week = s => day(s).replace(/^\d+년 /, '') + ' 주';
// 받침에 맞춰 은/는을 붙인다
const topic = w => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c < 0 || c > 11171 ? '은(는)' : c % 28 ? '은' : '는'); };
const sourceUrl = k => 'https://www.genrank.com/ko-kr/q/' + ANSWERS.symptoms[k].slug;
const sourceText = k => `출처: GenRank.com ${PAGES[k].what} 질문, ${week(ANSWERS.to)}까지 4주`;
const soldOf = k => SHELF[k].filter(m => m[3]);
// 이름만으로 제품을 가릴 수 없는 약의 수
const vagueOf = k => SHELF[k].filter(m => !m[2] && m[4] !== NOT_SOLD).length;
// 상자 앞에 알약 한 알이나 병, 포를 놓고, 제품을 가릴 수 없는 이름은 상자만 놓는다
const drugHTML = (look, name, px, w, root) => {
  const item = LOOK[look];
  return `<div class="drug">${crate(look || name, w)}${item ? pill(item, px * (item.mm ? .62 : 1), root) : ''}</div>`;
};
const shelfHTML = (k, root) => {
  const cells = SHELF[k].map(([name, count, look]) => `<div class="item" role="listitem">${drugHTML(look, name, 2.9, 54, root)}<div class="tag"><b${name.length > 8 ? ' class="long"' : ''}>${esc(name)}</b><span class="sr">, AI 답 </span><i>${count}</i><span class="sr">개에 나옴</span></div></div>`);
  // 빈 칸에도 선반을 잇는다
  while (cells.length % 3) cells.push('<div class="item" aria-hidden="true"></div>');
  return cells.join('');
};
const leftHTML = k => SHELF[k].filter(m => !m[3]).map(m => `<li><b>${esc(m[0])}</b><span>${esc(m[4] || (m[2] ? NOT_SOLD : '이름만으로는 모름'))}</span></li>`).join('');
// 이번 주 답 가운데 편의점을 말한 답의 수. 약국이라고 물은 질문은 세지 않아 빈 글이다
const storeFact = k => {
  const [n, said] = ANSWERS.symptoms[k].store || [];
  return !n ? '' : said ? `이번 주 답 ${n}개 중 ${said}개만 편의점을 말해요` : `이번 주 답 ${n}개 모두 편의점 말이 없어요`;
};
const asked = Object.keys(PAGES).filter(k => ANSWERS.symptoms[k].store);
const storeSum = asked.reduce(([n, s], k) => [n + ANSWERS.symptoms[k].store[0], s + ANSWERS.symptoms[k].store[1]], [0, 0]);
const factHTML = () => asked.map(k => {
  const [n, said] = ANSWERS.symptoms[k].store;
  return `<li><a href="${sourceUrl(k)}" target="_blank" rel="noopener">${k}</a><span class="dots" aria-hidden="true">${'<i class="on"></i>'.repeat(said)}${'<i></i>'.repeat(n - said)}</span><span>${n}개 중 ${said}개</span></li>`;
}).join('');
// 가족이나 친구에게 보낼 글
const shareOf = k => {
  const sold = soldOf(k), { what } = PAGES[k], top = SHELF[k][0];
  return (sold.length ? `약국 닫았을 때 편의점에서 파는 ${what}: ${sold.map(m => SOLD[m[3]].name).join(', ')}.` : `${topic(what)} 편의점에 없어. 문 연 약국을 찾아야 해.`)
    + (sold.length && !top[3] ? ` AI가 가장 많이 답한 ${topic(top[0])} 편의점에서 안 팔아.` : '');
};
const paperOf = k => {
  const items = SHELF[k], sold = soldOf(k).length, vague = vagueOf(k);
  return {
    top: `AI가 답한 약 ${items.length}개 중`, n: sold + '개', word: sold ? '편의점에서 팔아요' : '편의점에는 없어요',
    first: `가장 많이 나온 ${topic(items[0][0])} ${items[0][3] ? '팔아요' : '안 팔아요'}`,
    fact: storeFact(k), vague: vague ? `${vague}개는 이름만으로 알 수 없어요` : '',
  };
};
// 지난 집계와 달라진 약. 지난 집계를 아직 보관하지 않았으면 빈 글
const changeOf = (k, answers = ANSWERS) => {
  const old = answers.prev?.symptoms[k];
  if (!old) return '';
  const was = new Map(old), lines = [];
  for (const [name, count] of answers.symptoms[k].items) {
    if (!was.has(name)) lines.push([99, `${name} 새로 나옴`]);
    else if (count !== was.get(name)) lines.push([Math.abs(count - was.get(name)), `${name} ${was.get(name)}→${count}`]);
  }
  lines.sort((a, b) => b[0] - a[0]);
  return `${week(answers.prev.to)}와 비교: ${lines.slice(0, 2).map(l => l[1]).join(', ') || '달라진 약 없음'}`;
};
const titleOf = k => {
  const sold = soldOf(k).map(m => SOLD[m[3]].name), { what } = PAGES[k];
  return `${sold.length ? `편의점에서 파는 ${topic(what)}? ${sold.slice(0, 2).join(', ')}` : `${topic(what)} 편의점에 없어요`} | 셔터 내린 밤`;
};
