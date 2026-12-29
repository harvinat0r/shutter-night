{
  const $ = id => document.getElementById(id);
  const COLORS = ['#c23a2e', '#1f6f9c', '#a85a12', '#5b4490', '#2f7a46', '#a03562'];
  const GRIP = 52;
  let symptom = '감기', pos = 0, drag = null, cells = [], shown = null, town = '신장동';
  try { const t = localStorage.getItem('dong'); if (STORES[t]) town = t; } catch {}

  const el = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  const press = (box, v) => [...box.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  const chips = (box, keys, fn) => box.append(...keys.map(k => {
    const b = el('button', k); b.type = 'button'; b.dataset.v = k; b.onclick = () => fn(k); return b;
  }));
  const carton = (tag, i, name, foot) => {
    const b = el(tag, null, 'box k' + i % 3);
    b.style.setProperty('--c', COLORS[i % COLORS.length]);
    b.append(el('b', name), el('span', foot));
    return b;
  };

  function load() {
    press($('pick'), symptom);
    const { slug, items, note } = DRUGS[symptom], ok = items.filter(m => m[2]).length;
    $('src').href = 'https://www.genrank.com/ko-kr/q/' + slug;
    $('shelf').replaceChildren(...items.map((m, i) => {
      const c = el('div', null, 'cell'); c.append(carton('div', i, m[0], `AI 답 ${m[1]}개`)); return c;
    }));
    cells = [...$('shelf').children];
    $('paperT').textContent = `AI가 부른 약 ${items.length}개 중 편의점에 있는 건 ${ok}개`;
    $('paperP').textContent = note;
    $('leftN').textContent = items.length - ok + '개';
    $('left').replaceChildren(...items.filter(m => !m[2]).map(m => {
      const l = el('li'); l.append(el('b', m[0]), el('span', m[3])); return l;
    }));
    shown = null;
    move(0, true);
  }

  function move(p, ease) {
    pos = Math.max(0, Math.min(1, p));
    const h = $('front').clientHeight, edge = GRIP + pos * (h - GRIP), s = $('shutter');
    s.classList.toggle('ease', !!ease);
    s.style.transform = `translateY(${edge - h}px)`;
    s.setAttribute('aria-valuenow', Math.round(pos * 100));
    const items = DRUGS[symptom].items, top = $('shelf').offsetTop;
    const fell = items.filter((m, i) => {
      const hit = !!m[2] && edge > top + cells[i].offsetTop + 34;
      cells[i].firstChild.classList.toggle('gone', hit);
      return hit;
    });
    const shut = pos > .97;
    $('bld').classList.toggle('shut', shut);
    $('bld').classList.toggle('open', fell.length > 0);
    $('hour').textContent = shut ? '영업 끝' : '영업 중';
    $('grip').textContent = shut ? '위로 올리기' : '아래로 끌어내리기';
    $('auto').textContent = shut ? '셔터 올리기' : '셔터 내리기';
    const key = fell.map(m => m[2]).join();
    if (key === shown) return;
    const more = shown !== null && key.length > shown.length;
    shown = key;
    if (more && drag) navigator.vibrate?.(18);
    const have = new Map([...$('got').children].map(b => [b.dataset.n, b]));
    $('got').replaceChildren(...fell.map(m => {
      if (have.has(m[2])) return have.get(m[2]);
      const b = carton('button', items.indexOf(m), m[2], '크게 보기');
      b.type = 'button'; b.dataset.n = m[2];
      b.onclick = () => { $('dn').textContent = m[2]; $('dp').textContent = m[3] + ' 포장'; $('dlg').showModal(); };
      return b;
    }));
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

  chips($('pick'), Object.keys(DRUGS), k => { symptom = k; load(); });
  chips($('dong'), Object.keys(STORES), k => { town = k; try { localStorage.setItem('dong', k); } catch {} stores(); });

  const s = $('shutter'), calm = () => s.classList.remove('nudge');
  s.onpointerdown = e => { calm(); drag = { y: e.clientY, from: pos, moved: false }; s.setPointerCapture(e.pointerId); };
  s.onpointermove = e => {
    if (!drag) return;
    const d = e.clientY - drag.y;
    if (Math.abs(d) > 4) drag.moved = true;
    move(drag.from + d / ($('front').clientHeight - GRIP));
  };
  s.onpointerup = () => {
    if (!drag) return;
    const { moved, from } = drag;
    const to = !moved ? (pos > .5 ? 0 : 1) : pos > from ? (pos > .8 ? 1 : pos) : (pos < .2 ? 0 : pos);
    move(to, true); drag = null;
  };
  s.onpointercancel = () => { drag = null; };
  s.onkeydown = e => {
    const step = { ArrowDown: .1, ArrowRight: .1, ArrowUp: -.1, ArrowLeft: -.1, End: 1, Home: -1 }[e.key];
    if (step) { e.preventDefault(); calm(); move(pos + step, true); }
  };
  $('auto').onclick = () => { calm(); move(pos > .97 ? 0 : 1, true); };
  $('close').onclick = () => $('dlg').close();
  $('go').onclick = () => { $('dlg').close(); $('where').scrollIntoView(); };
  $('dlg').onclick = e => { if (e.target === $('dlg')) $('dlg').close(); };

  const h = new Date().getHours();
  $('now').textContent = h >= 9 && h < 19 ? '지금은 낮이라 문 연 약국이 있을 수 있어요. 먼저 찾아보세요.' : '늦은 시간에도 여는 약국이 있어요. 가기 전에 전화해 보세요.';
  load(); stores(); s.classList.add('nudge');
}
