{
  const $ = id => document.getElementById(id);
  const GRIP = 50;
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const page = document.documentElement.dataset.symptom;
  let symptom = page || (SHELF[store.get('symptom')] ? store.get('symptom') : '감기');
  let pos = 0, goal = 0, raf = 0, wasShut = false, drag = null, cells = [], shown = null;
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const put = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; };

  const el = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  const drug = (look, name, px, w) => {
    const d = el('div'); d.innerHTML = drugHTML(look, name, px, w);
    return d.firstChild;
  };
  const wide = matchMedia('(min-width:900px)');

  function load() {
    [...$('pick').children].forEach(b => b.dataset.v === symptom ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    const items = SHELF[symptom], paper = paperOf(symptom), change = changeOf(symptom);
    document.title = titleOf(symptom);
    $('sent').textContent = ''; $('send').textContent = '보내기';
    $('what').textContent = topic(PAGES[symptom].what);
    $('total').textContent = ANSWERS.symptoms[symptom].answers;
    $('src').href = $('srcTop').href = $('srcDlg').href = sourceUrl(symptom);
    $('srcTop').textContent = sourceText(symptom);
    $('change').textContent = change;
    $('shelf').innerHTML = shelfHTML(symptom);
    cells = [...$('shelf').children].slice(0, items.length);
    $('paperT').textContent = paper.top; $('paperN').textContent = paper.n; $('paperB').textContent = paper.word;
    $('paperP').textContent = paper.first; $('paperU').textContent = paper.fact || paper.vague;
    $('leftN').textContent = items.length - soldOf(symptom).length + '개';
    $('left').innerHTML = leftHTML(symptom);
    shown = null;
    move(pos);
  }

  // 셔터를 실제로 움직이며 매 프레임 move를 부른다. 약은 셔터 끝이 닿을 때 떨어진다
  function glide(to, hand) {
    cancelAnimationFrame(raf); raf = 0;
    goal = Math.max(0, Math.min(1, to));
    const from = pos, gap = goal - from;
    if (still.matches || Math.abs(gap) < .005) return move(goal);
    const ms = 240 + 560 * Math.abs(gap), t0 = performance.now();
    const curve = gap > 0 ? (hand ? t => t * (.7 + .3 * t) : t => t * t * (1.6 - .6 * t))
      : (hand ? t => 1 - (1 - t) ** 2 : t => t * t * (3 - 2 * t));
    const step = now => {
      const t = Math.max(0, Math.min(1, (now - t0) / ms));
      move(t < 1 ? from + gap * curve(t) : goal);
      raf = t < 1 ? requestAnimationFrame(step) : 0;
    };
    raf = requestAnimationFrame(step);
  }

  // 진열장에 있던 자리에서 편의점 자리까지 한 물체로 떨어뜨린다. 상자와 알약은 따로 튄다
  const FALL = 'cubic-bezier(.33,0,.67,.33)', RISE = 'cubic-bezier(.33,.67,.67,1)';
  function drop(b, src, wait, swap) {
    [...b.querySelector('.drug').children].forEach((n, i) => {
      const a = src.children[i].getBoundingClientRect(), z = n.getBoundingClientRect(), chip = n.matches('.flip');
      const dx = swap ? 0 : a.left + a.width / 2 - z.left - z.width / 2;
      const dy = swap ? -70 : a.top + a.height / 2 - z.top - z.height / 2;
      const k = swap ? 1 : a.width / z.width, hop = chip ? 12 : 4;
      const fall = 26 * Math.sqrt(Math.abs(dy)), up = 26 * Math.sqrt(hop), all = fall + up * 2;
      const at = (x, y, s, turn) => `translate(${x}px,${y}px) scale(${s}) ${chip ? `rotateX(${turn}deg)` : `rotate(${turn}deg)`}`;
      if (!i) { b.style.setProperty('--fall', fall + 'ms'); b.style.setProperty('--wait', wait + 'ms'); }
      n.animate([
        { transform: at(dx, dy, k, chip ? -360 : 0), easing: FALL },
        { transform: at(0, 0, 1, chip ? -180 : 5), offset: fall / all, easing: RISE },
        { transform: at(0, -hop, 1, chip ? -90 : 2), offset: (fall + up) / all, easing: FALL },
        { transform: at(0, 0, 1, 0) },
      ], { duration: all, delay: wait + (chip ? 50 : 0), fill: 'backwards' });
    });
  }

  function move(p) {
    pos = Math.max(0, Math.min(1, p));
    if (!raf) goal = pos;
    const h = $('front').clientHeight, edge = GRIP + pos * (h - GRIP), s = $('shutter');
    s.style.transform = `translateY(calc(${1 - pos} * (${GRIP}px - 100%)))`;
    const items = SHELF[symptom], top = $('shelf').offsetTop;
    const fell = items.filter((m, i) => {
      const hit = !!m[3] && edge > top + cells[i].offsetTop + 20;
      cells[i].classList.toggle('gone', hit);
      return hit;
    }).map(m => m[3]);
    const shut = pos > .97, swap = shown === null;
    s.setAttribute('aria-valuenow', Math.round(goal * 100));
    s.setAttribute('aria-valuetext', goal > .97 ? '닫힘' : goal < .03 ? '열림' : '일부 내림');
    $('bld').classList.toggle('shut', shut);
    $('bld').classList.toggle('open', fell.length > 0);
    put('hour', shut ? '영업 끝' : '영업 중');
    put('grip', shut ? '셔터 올리기' : '셔터를 내려 보세요');
    // 편의점에서 파는 약이 없는 증상은 문 연 약국으로 보낸다
    const none = !soldOf(symptom).length;
    put('auto', !shut ? '셔터 내리기' : wide.matches || none ? '셔터 올리기' : '가까운 편의점 찾기');
    $('send').hidden = !shut;
    put('hint', shut && none ? '편의점에는 없어요. 지금 문 연 약국을 찾아보세요' : '셔터를 내리면 여기서 파는 약만 떨어져요');
    $('auto').classList.toggle('main', !(shut && none));
    $('goPh').classList.toggle('main', shut && none);
    $('shelf').inert = shut;
    put('cvT', fell.length ? '눌러서 크게 보기' : '24시간');
    put('say', shut ? `${symptom}. AI가 답한 약 ${items.length}개 중 편의점에서 파는 약은 ${fell.length}개${fell.length ? ': ' + fell.map(k => SOLD[k].name).join(', ') : ''}.${vagueOf(symptom) ? ` ${vagueOf(symptom)}개는 이름만으로 알 수 없음` : ''}` : '');
    if (shut && (!wasShut || swap) && !still.matches) {
      s.querySelector('.paper').animate(swap
        ? [{ transform: 'translateY(-16px) rotate(-4deg)', opacity: 0 }, { transform: 'none', opacity: 1 }]
        : [{ transform: 'rotate(2.5deg)' }, { transform: 'rotate(-1.2deg)', offset: .5 }, { transform: 'none' }],
      { duration: swap ? 220 : 360, easing: 'ease-out' });
      $('paperN').animate([{ transform: 'scale(1.22)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' });
      if (!wasShut) {
        s.animate([{ translate: '0 0' }, { translate: '0 -5px' }, { translate: '0 0' }], { duration: 170, easing: 'ease-out' });
        navigator.vibrate?.(30);
      }
    }
    wasShut = shut;
    const key = fell.join();
    if (key === shown) return;
    if (drag && !swap && key.length > shown.length) navigator.vibrate?.(18);
    shown = key;
    // 파는 약이 둘 이하인 증상은 크게 놓는다
    const big = items.filter(m => m[3]).length <= 2;
    const got = $('got'), old = [...got.children], have = new Map(old.map(b => [b.dataset.k, b]));
    const was = old.map(b => b.getBoundingClientRect().left), fresh = [];
    old.forEach(b => { if (!fell.includes(b.dataset.k)) b.remove(); });
    // 이미 놓인 약은 DOM에서 빼지 않는다. 뺐다 넣으면 애니메이션이 처음부터 다시 돈다
    fell.forEach((k, i) => {
      let b = have.get(k);
      if (!b) {
        b = el('button'); fresh.push(b);
        const { name, look } = SOLD[k], t = el('b');
        b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-label', name + ' 크게 보기');
        // 긴 이름은 뜻이 끊기는 자리에서만 줄을 바꾼다
        name.split(/(?<=훼스탈|닥터|판콜에이|타이레놀정)/).forEach((part, j) => { if (j) t.append(el('wbr')); t.append(part); });
        b.append(drug(look, name, big ? 4.6 : 3.6, big ? 84 : 58), t); b.onclick = () => show(k);
      }
      if (got.children[i] !== b) got.insertBefore(b, got.children[i] || null);
    });
    if (still.matches) return;
    old.forEach((b, i) => {
      if (!b.isConnected) return;
      b.getAnimations().forEach(a => a.cancel());
      const d = was[i] - b.getBoundingClientRect().left;
      if (Math.abs(d) > 1) b.animate([{ transform: `translateX(${d}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    fresh.forEach((b, i) => drop(b, cells[items.findIndex(m => m[3] === b.dataset.k)].firstChild, i * 70, swap));
  }

  function show(k) {
    const { name, look, n, unit, type, ing, warn } = SOLD[k], { mm } = LOOK[look];
    $('dn').textContent = name;
    $('dp').textContent = `${type} · ${n}${unit}`;
    $('dbox').innerHTML = crate(look, 104);
    $('db').innerHTML = pill(LOOK[look], mm ? (n > 6 ? 4.2 : 5) : 7).repeat(n);
    $('db').classList.remove('back'); $('db').disabled = !mm;
    $('db').setAttribute('aria-label', mm ? '알약 뒤집기' : name + ' 그림');
    if (mm) $('db').setAttribute('aria-pressed', 'false'); else $('db').removeAttribute('aria-pressed');
    $('ds').textContent = mm ? `알약 크기 ${mm[0]} × ${mm[1]}mm · 누르면 뒤집혀요` : LOOK[look].kind === 'patch' ? '상자와 파스는 모양만 그린 그림이에요' : '상자와 병은 색만 맞춘 그림이에요';
    $('di').textContent = ing ? `${ing}이 든 약이에요. 같은 성분이 든 다른 약과 함께 먹지 않도록 약사에게 물어보세요.` : warn || '';
    const [said, count] = SHELF[symptom].find(m => m[3] === k);
    $('srcDlg').textContent = `AI 답 ${ANSWERS.symptoms[symptom].answers}개 중 ${count}개에 ‘${said}’로 나옴. ${sourceText(symptom)}`;
    $('dlg').showModal(); $('dlg').scrollTop = 0;
  }

  // 증상마다 주소가 있다. 셔터를 내린 채로 바꿀 수 있게 화면은 새로 열지 않는다
  $('pick').onclick = e => {
    const a = e.target.closest('a');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (a.dataset.v === symptom) return;
    symptom = a.dataset.v; store.set('symptom', symptom);
    history.pushState(null, '', `${ROOT}${PAGES[symptom].path}/`);
    load();
  };
  const first = symptom;
  addEventListener('popstate', () => {
    symptom = Object.keys(PAGES).find(k => location.pathname.includes(`/${PAGES[k].path}/`)) || first;
    load();
  });

  // 끌기는 손잡이에서만 받는다. 셔터 면에서는 화면이 그대로 스크롤된다
  const s = $('shutter'), g = s.querySelector('.grip'), calm = () => s.classList.remove('nudge');
  const toggle = () => { calm(); glide(goal > .5 ? 0 : 1); };
  g.onpointerdown = e => {
    calm(); cancelAnimationFrame(raf); raf = 0;
    drag = { y: e.clientY, from: pos, moved: false, ly: e.clientY, t: e.timeStamp, v: 0 };
    g.setPointerCapture(e.pointerId);
  };
  g.onpointermove = e => {
    if (!drag) return;
    const d = e.clientY - drag.y, dt = e.timeStamp - drag.t;
    if (Math.abs(d) > 4) drag.moved = true;
    if (dt > 0) { drag.v = .7 * (e.clientY - drag.ly) / dt + .3 * drag.v; drag.ly = e.clientY; drag.t = e.timeStamp; }
    move(drag.from + d / ($('front').clientHeight - GRIP));
  };
  g.onpointerup = e => {
    if (!drag) return;
    const { moved, from, v, t } = drag;
    drag = null;
    if (!moved) return toggle();
    // 튕긴 속도로 160ms 더 간 자리를 보고 닫을지 정한다. 멈췄다 놓으면 속도는 0
    const aim = pos + (e.timeStamp - t > 80 ? 0 : v) * 160 / ($('front').clientHeight - GRIP);
    // 튕겼으면 튕긴 쪽, 아니면 끌어온 쪽으로 본다
    const flick = aim - pos, down = Math.abs(flick) > .1 ? flick > 0 : pos > from;
    glide(aim > (down ? .6 : .9) ? 1 : aim < (down ? .1 : .4) ? 0 : pos, true);
  };
  g.onpointercancel = () => { if (drag) { const { from } = drag; drag = null; glide(from, true); } };
  s.onkeydown = e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); return; }
    const step = { ArrowDown: .1, ArrowRight: .1, ArrowUp: -.1, ArrowLeft: -.1, End: 1, Home: -1 }[e.key];
    if (step) { e.preventDefault(); calm(); glide(goal + step); }
  };
  const goStores = () => { $('whereT').focus({ preventScroll: true }); $('where').scrollIntoView(); };
  $('auto').onclick = () => { calm(); if (pos > .97 && !wide.matches && soldOf(symptom).length) { $('go').click(); return; } glide(pos > .97 ? 0 : 1); };
  // 휴대폰은 공유 창을 열고, 없으면 글과 주소를 복사한다
  $('send').onclick = async () => {
    const text = shareOf(symptom), url = `${ROOT}${PAGES[symptom].path}/`;
    if (navigator.share) { try { await navigator.share({ text, url }); } catch { /* 보내지 않고 닫음 */ } return; }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); $('sent').textContent = '복사했어요. 대화창에 붙여 넣으세요.'; $('send').textContent = '복사했어요'; }
    catch { $('sent').textContent = `복사하지 못했어요. 주소: ${url}`; }
  };
  $('db').onclick = () => $('db').setAttribute('aria-pressed', $('db').classList.toggle('back'));
  $('close').onclick = () => $('dlg').close();
  $('go').onclick = () => { $('dlg').close(); goStores(); };
  wide.onchange = () => move(pos);
  // 창 높이에 따라 진열장 높이가 바뀌면 떨어질 약을 다시 센다
  new ResizeObserver(() => move(pos)).observe($('front'));
  $('dlg').onclick = e => { if (e.target === $('dlg')) $('dlg').close(); };

  const h = new Date().getHours();
  $('now').textContent = h >= 9 && h < 19 ? '지금은 낮이라 문 연 약국이 있을 수 있어요. 먼저 찾아보세요.' : '늦은 시간에도 여는 약국이 있어요. 가기 전에 전화해 보세요.';
  $('span').textContent = `${day(ANSWERS.from)} 주부터 ${day(ANSWERS.to)} 주까지`;
  $('least').textContent = ANSWERS.min;
  document.addEventListener('touchstart', () => {}, { passive: true }); // 구형 iOS에서 :active를 켠다
  load(); s.classList.add('nudge');
}
