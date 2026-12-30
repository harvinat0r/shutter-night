// tools/page.html에 자료를 채워 첫 화면과 증상별 화면, sitemap.xml을 만든다.
//
//     node tools/build_pages.mjs         화면만
//     node tools/build_pages.mjs --og    공유 그림까지 (Chrome이 있는 Mac에서)
//
// 진열한 약과 결과를 첫 HTML에 넣어 자바스크립트를 실행하지 않는 검색 로봇도 읽게 한다.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';

const site = new URL('../site/', import.meta.url).pathname;
const URL_ = 'https://harvinat0r.github.io/shutter-night/';
const read = f => readFileSync(join(site, f), 'utf8');
const names = 'ANSWERS,PAGES,SHELF,SOLD,LOOK,esc,day,topic,week,sourceUrl,sourceText,soldOf,shelfHTML,leftHTML,paperOf,changeOf,titleOf,drugHTML,storeSum,factHTML';
const D = vm.runInNewContext(['answers.js', 'data.js', 'pill.js', 'shelf.js'].map(read).join('\n') + `\n;({${names}})`);
const template = readFileSync(new URL('page.html', import.meta.url), 'utf8');

function render(k, home) {
  const root = home ? './' : '../', { what, path } = D.PAGES[k], paper = D.paperOf(k), items = D.SHELF[k], sold = D.soldOf(k);
  const list = sold.map(m => D.SOLD[m[3]].name).join(', ');
  const text = {
    root, title: home ? '셔터 내린 밤 | 약국 닫힌 밤, 편의점에서 살 수 있는 약' : D.titleOf(k),
    desc: home ? 'AI가 추천한 감기약, 두통약, 소화제, 파스, 비염약 가운데 편의점에서 살 수 있는 것을 셔터를 내려 확인하고, 가까운 편의점과 지금 문 연 약국을 찾으세요.'
      : `AI가 답한 ${what} ${items.length}개 중 편의점에서 파는 것은 ${sold.length}개${list && ` (${list})`}. ${paper.first.replace(/요$/, '요.')} GenRank.com ${D.week(D.ANSWERS.to)}, AI 답 ${D.ANSWERS.symptoms[k].answers}개 기준.`,
    url: URL_ + (home ? '' : path + '/'), image: `${URL_}og/${home ? 'home' : path}.png`,
    what: D.topic(what), total: D.ANSWERS.symptoms[k].answers, source: D.sourceUrl(k), sourceText: D.sourceText(k), change: D.changeOf(k),
    paperT: paper.top, paperN: paper.n, paperB: paper.word, paperP: paper.first, paperU: paper.fact || paper.vague, factN: D.storeSum[0], factS: D.storeSum[1], factWeek: D.week(D.ANSWERS.to), leftN: items.length - sold.length + '개',
  };
  const html = {
    symptom: home ? '' : ` data-symptom="${k}"`, shelf: D.shelfHTML(k, root), left: D.leftHTML(k), fact: D.factHTML(),
    pick: Object.keys(D.PAGES).map(s => `<a href="${root}${D.PAGES[s].path}/" data-v="${s}"${s === k ? ' aria-current="page"' : ''}>${s}</a>`).join(''),
  };
  return template.replace(/\{\{(\w+)\}\}/g, (all, key) => {
    if (key in html) return html[key];
    if (key in text) return D.esc(text[key]);
    throw new Error('채울 값이 없습니다: ' + all);
  });
}

const css = `*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;background:radial-gradient(circle at 1070px 105px,#fff6dc 0 44px,#fff6dc33 46px,#fff6dc00 150px),linear-gradient(#10243a,#2b4a63);color:#fff;font:700 82px/1.16 "IBM Plex Sans KR","Apple SD Gothic Neo",sans-serif;letter-spacing:-.03em}
h1{font-size:inherit;margin:58px 0 0 76px}.b{position:absolute;inset:300px 0 0;background:#1d3230}.s{height:82px;background:#0f7360;display:flex;align-items:center;padding:0 76px;font:50px "Black Han Sans";letter-spacing:0}.s i{margin-left:auto;font:600 27px "IBM Plex Sans KR"}
.g{height:248px;background:linear-gradient(#fff,#d9f3ea);display:flex;justify-content:center;align-items:flex-end;gap:54px;padding-bottom:36px;letter-spacing:0}.none .g{background:#1d3230;color:#b3c8c3;font-size:44px;align-items:center;padding:0}.none .s{background:#2c4a47;color:#b9cdc8}
.drug{display:flex;align-items:flex-end}.drug svg{display:block;overflow:visible}.crate+.flip{margin-left:-40px}.crate+svg{margin-left:-14px}.flip{position:relative;display:block}.flip img{position:absolute;inset:0}.flip img+img{display:none}`;
function og(k, home) {
  const keys = home ? ['타이레놀정', '판콜에이', '베아제', '신신파스아렉스'] : D.soldOf(k).map(m => m[3]);
  const w = keys.length > 2 ? 150 : 250, defs = template.match(/<svg class="sr"[\s\S]*?<\/svg>/)[0].replace('class="sr"', 'width="0" height="0" style="position:absolute"');
  const goods = keys.map(s => D.drugHTML(D.SOLD[s].look, D.SOLD[s].name, w / 17, w, 'file://' + site)).join('') || '지금 문 연 약국을 찾아보세요';
  const html = `<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=IBM+Plex+Sans+KR:wght@400;600;700&display=swap"><style>${css}</style><body class="${keys.length ? '' : 'none'}">${defs}<h1>약국 닫힌 밤,<br>편의점에 있는 ${home ? '약은' : D.topic(D.PAGES[k].what)}?</h1><div class="b"><div class="s">편의점<i>셔터 내린 밤</i></div><div class="g">${goods}</div></div>`;
  const file = join(mkdtempSync(join(tmpdir(), 'og-')), 'og.html');
  writeFileSync(file, html);
  mkdirSync(site + 'og', { recursive: true });
  execFileSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--hide-scrollbars', '--allow-file-access-from-files', '--window-size=1200,630', '--virtual-time-budget=6000', '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'chrome-')), `--screenshot=${site}og/${home ? 'home' : D.PAGES[k].path}.png`, 'file://' + file], { stdio: 'ignore', timeout: 40000 });
}

const keys = Object.keys(D.PAGES);
writeFileSync(site + 'index.html', render(keys[0], true));
for (const k of keys) {
  mkdirSync(site + D.PAGES[k].path, { recursive: true });
  writeFileSync(`${site}${D.PAGES[k].path}/index.html`, render(k, false));
}
const urls = ['', ...keys.map(k => D.PAGES[k].path + '/')];
writeFileSync(site + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${URL_}${u}</loc><lastmod>${D.ANSWERS.fetched.slice(0, 10)}</lastmod></url>`).join('\n')}\n</urlset>\n`);
if (process.argv.includes('--og')) { og(keys[0], true); keys.forEach(k => og(k, false)); }
console.log('만든 화면', urls.length);
