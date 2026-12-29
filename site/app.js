{
  const $ = id => document.getElementById(id);
  const GRIP = 50;
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  // 이름이 달라도 같은 제품이면 답이 많은 이름 하나만, 최대 12개를 진열한다
  const SHELF = Object.fromEntries(Object.entries(ANSWERS.symptoms).map(([k, { items }]) => {
    const seen = new Set();
    return [k, items.map(([name, count]) => [name, count, ...(NAMES[name] || [])]).filter(([, , look]) => {
      if (look && seen.has(look)) return false;
      return seen.add(look);
    }).slice(0, 12)];
  }));
  const day = s => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };
  // 받침에 맞춰 은/는을 붙인다
  const topic = w => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c < 0 || c > 11171 ? '은(는)' : c % 28 ? '은' : '는'); };
  let symptom = SHELF[store.get('symptom')] ? store.get('symptom') : '감기';
  let town = STORES[store.get('dong')] ? store.get('dong') : '신장동';
  let pos = 0, drag = null, cells = [], shown = null;

  const el = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  // pill()은 data.js의 고정 값으로만 SVG를 만든다
  const drug = (look, px) => { const d = el('div', null, 'drug'); d.innerHTML = pill(LOOK[look], px); return d; };
  const press = (box, v) => [...box.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  const chips = (box, keys, fn) => box.append(...keys.map(k => {
    const b = el('button', k); b.type = 'button'; b.dataset.v = k; b.onclick = () => fn(k); return b;
  }));

  function load() {
    press($('pick'), symptom);
    const { slug, answers } = ANSWERS.symptoms[symptom], items = SHELF[symptom], sold = items.filter(m => m[3]).length;
    $('total').textContent = answers;
    $('src').href = 'https://www.genrank.com/ko-kr/q/' + slug;
    $('shelf').replaceChildren(...items.map(([name, count, look]) => {
      const c = el('div', null, 'item'), t = el('div', null, 'tag');
      t.append(el('b', name, name.length > 8 ? 'long' : ''), el('i', count)); c.append(drug(look, 2.9), t); return c;
    }));
    cells = [...$('shelf').children];
    $('paperT').textContent = `AI가 부른 약 ${items.length}개 중`;
    $('paperN').textContent = sold + '개';
    $('paperP').textContent = `가장 많이 부른 ${topic(items[0][0])} ${items[0][3] ? '있어요' : '없어요'}`;
    $('leftN').textContent = items.length - sold + '개';
    $('left').replaceChildren(...items.filter(m => !m[3]).map(m => {
      const l = el('li'); l.append(el('b', m[0]), el('span', m[4] || (m[2] ? '편의점 목록에 없음' : '이름만으로는 모름'))); return l;
    }));
    shown = null;
    move(pos, true);
  }

  function move(p, ease) {
    pos = Math.max(0, Math.min(1, p));
    const h = $('front').clientHeight, edge = GRIP + pos * (h - GRIP), s = $('shutter');
    s.classList.toggle('ease', !!ease);
    s.style.transform = `translateY(${edge - h}px)`;
    const items = SHELF[symptom], top = $('shelf').offsetTop;
    const fell = items.filter((m, i) => {
      const hit = !!m[3] && edge > top + cells[i].offsetTop + 20;
      cells[i].classList.toggle('gone', hit);
      return hit;
    }).map(m => m[3]);
    const shut = pos > .97;
    s.setAttribute('aria-valuenow', Math.round(pos * 100));
    s.setAttribute('aria-valuetext', shut ? '닫힘' : pos < .03 ? '열림' : '일부 내림');
    $('bld').classList.toggle('shut', shut);
    $('bld').classList.toggle('open', fell.length > 0);
    $('hour').textContent = shut ? '영업 끝' : '영업 중';
    $('grip').textContent = shut ? '셔터 올리기' : '셔터를 내려 보세요';
    $('auto').textContent = shut ? '셔터 올리기' : '셔터 내리기';
    $('cvT').textContent = fell.length ? '눌러서 크게 보기' : '24시간';
    const say = shut ? `${symptom}. AI가 부른 약 ${items.length}개 중 편의점에 있는 약은 ${fell.length}개: ${fell.map(k => SOLD[k].name).join(', ')}` : '';
    if ($('say').textContent !== say) $('say').textContent = say;
    const key = fell.join();
    if (key === shown) return;
    if (drag && shown !== null && key.length > shown.length) navigator.vibrate?.(18);
    shown = key;
    const have = new Map([...$('got').children].map(b => [b.dataset.k, b]));
    $('got').replaceChildren(...fell.map(k => {
      if (have.has(k)) return have.get(k);
      const b = el('button'), { name, look } = SOLD[k], t = el('b');
      b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-label', name + ' 크게 보기');
      // 긴 이름은 뜻이 끊기는 자리에서만 줄을 바꾼다
      name.split(/(?<=훼스탈|닥터|판콜에이|타이레놀정)/).forEach((part, i) => { if (i) t.append(el('wbr')); t.append(part); });
      b.append(drug(look, 4), t); b.onclick = () => show(k); return b;
    }));
  }

  function show(k) {
    const { name, look, n, unit, type, ing } = SOLD[k], { mm } = LOOK[look];
    $('dn').textContent = name;
    $('dp').textContent = `${type} · ${n}${unit}`;
    $('db').innerHTML = pill(LOOK[look], mm ? (n > 6 ? 3.7 : 4.4) : 7).repeat(n);
    $('ds').textContent = mm ? `실제 알약 크기 ${mm[0]} × ${mm[1]}mm` : '병 모양은 실제와 다를 수 있어요';
    $('di').textContent = ing ? `${ing}이 든 약이에요. 같은 성분이 든 다른 약과 함께 먹지 않도록 약사에게 물어보세요.` : '';
    $('dlg').showModal(); $('dlg').scrollTop = 0;
  }

  function stores() {
    press($('dong'), town);
    $('st').replaceChildren(...STORES[town].map(([name, addr]) => {
      const l = el('li'), a = el('a');
      a.href = 'https://map.naver.com/p/search/' + encodeURIComponent(`하남시 ${addr} ${name.split(' ')[0]}`);
      a.target = '_blank'; a.rel = 'noopener';
      a.append(el('b', name), el('span', addr), el('em', '지도 보기')); l.append(a); return l;
    }));
  }

  chips($('pick'), Object.keys(SHELF), k => { symptom = k; store.set('symptom', k); load(); });
  chips($('dong'), Object.keys(STORES), k => { town = k; store.set('dong', k); stores(); });

  // 끌기는 손잡이에서만 받는다. 셔터 면에서는 화면이 그대로 스크롤된다
  const s = $('shutter'), g = s.querySelector('.grip'), calm = () => s.classList.remove('nudge');
  const toggle = () => { calm(); move(pos > .5 ? 0 : 1, true); };
  g.onpointerdown = e => { calm(); drag = { y: e.clientY, from: pos, moved: false }; g.setPointerCapture(e.pointerId); };
  g.onpointermove = e => {
    if (!drag) return;
    const d = e.clientY - drag.y;
    if (Math.abs(d) > 4) drag.moved = true;
    move(drag.from + d / ($('front').clientHeight - GRIP));
  };
  g.onpointerup = () => {
    if (!drag) return;
    const { moved, from } = drag;
    drag = null;
    if (!moved) toggle();
    else move(pos > from ? (pos > .8 ? 1 : pos) : (pos < .2 ? 0 : pos), true);
  };
  g.onpointercancel = () => { if (drag) { const { from } = drag; drag = null; move(from, true); } };
  s.onkeydown = e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); return; }
    const step = { ArrowDown: .1, ArrowRight: .1, ArrowUp: -.1, ArrowLeft: -.1, End: 1, Home: -1 }[e.key];
    if (step) { e.preventDefault(); calm(); move(pos + step, true); }
  };
  $('auto').onclick = () => { calm(); move(pos > .97 ? 0 : 1, true); };
  $('close').onclick = () => $('dlg').close();
  $('go').onclick = () => { $('dlg').close(); $('whereT').focus({ preventScroll: true }); $('where').scrollIntoView(); };
  $('dlg').onclick = e => { if (e.target === $('dlg')) $('dlg').close(); };

  const h = new Date().getHours();
  $('now').textContent = h >= 9 && h < 19 ? '지금은 낮이라 문 연 약국이 있을 수 있어요. 먼저 찾아보세요.' : '늦은 시간에도 여는 약국이 있어요. 가기 전에 전화해 보세요.';
  $('span').textContent = `${day(ANSWERS.from)} 주부터 ${day(ANSWERS.to)} 주까지`;
  $('least').textContent = ANSWERS.min;
  load(); stores(); s.classList.add('nudge');
}
