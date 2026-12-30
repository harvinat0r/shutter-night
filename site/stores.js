{
  // 편의점은 [이름, 주소, 위도, 경도, 전화], 약국은 뒤에 시간이 붙는다. 시군구마다 파일이 하나씩 있다
  const $ = id => document.getElementById(id);
  const STEP = 5;
  const files = new Map();
  const KINDS = {
    stores: { title: '가까운 등록 편의점', about: n => `보건소에 약 판매를 등록한 전국 ${n}곳이에요. 약이 남아 있는지는 매장에 물어보세요.`, none: '50km 안에 등록된 매장이 없어요.' },
    pharmacies: { title: '지금 문 연 약국', about: n => `전국 약국 ${n}곳의 등록된 운영시간으로 찾아요. 실제와 다를 수 있으니 가기 전에 꼭 전화하세요.`, none: '50km 안에 지금 문 연 약국이 없어요. 위의 ‘편의점’에서 약 파는 곳을 볼 수 있어요. 급하면 119에 전화하세요.' },
  };
  const indexes = {};
  let kind = 'stores', index = null, all = [], shown = STEP, turn = 0;
  // 마지막으로 찾은 내 위치. 편의점과 약국을 바꿔도 같은 자리에서 찾는다
  let spot = null;

  const get = path => fetch(ROOT + path).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const open = code => {
    const path = `${kind}/${code}.json`;
    if (!files.has(path)) files.set(path, get(path).catch(e => { files.delete(path); throw e; }));
    return files.get(path);
  };
  const remember = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
  // 간판에 적힌 이름으로 보여 준다
  const sign = name => name.replace(/\((주|유)\)|㈜|주식회사/g, '').trim()
    .replace(/^비지에프(리테일|휴먼넷)\s*(?=씨유|CU)/i, '')
    .replace(/^(지에스|GS)\s*25\s*\((GS|지에스)\s*25\)\s*/i, 'GS25 ')
    .replace(/^(지에스|GS)[\s(]*(GS|지에스)?[\s)]*25\)?\s*/i, 'GS25 ')
    .replace(/^(씨유|CU)\s*(\((씨유|CU)\))?\s*/i, 'CU ')
    .replace(/^(코리아\s*세븐|세븐일레븐)\s*(\(?세븐일레븐\)?)?\s*/, '세븐일레븐 ')
    .replace(/\s+/g, ' ').trim();
  const road = addr => addr.replace(/[,(].*$/, '').trim();
  const meters = (a, b, c, d) => Math.hypot((a - c) * 111000, (b - d) * 111000 * Math.cos(a * Math.PI / 180));
  const far = m => m < 1000 ? Math.max(10, Math.round(m / 10) * 10) + 'm' : (m / 1000).toFixed(1) + 'km';
  // 지역을 두른 네모까지의 거리. 네모 안이면 0
  const toBox = (lat, lng, [s, w, n, e]) => meters(lat, lng, Math.min(n, Math.max(s, lat)), Math.min(e, Math.max(w, lng)));

  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };

  // 약국은 볼 때마다 지금 열려 있는 곳만 남긴다
  const live = list => kind === 'stores' ? list : list.filter(s => (s.until = openUntil(s.hours)) != null);

  function draw() {
    const here = live(all);
    const word = $('q').hidden ? '' : $('q').value.replace(/\s/g, '').toLowerCase();
    const hits = word ? here.filter(s => (s.name + s.addr).replace(/\s/g, '').toLowerCase().includes(word)) : here;
    $('st').replaceChildren(...hits.slice(0, shown).map(({ name, addr, sido, tel, dist, until }) => {
      const li = el('li'), a = el('a', null, 'map'), b = el('b', name);
      if (dist != null) b.append(el('small', far(dist)));
      a.href = 'https://map.naver.com/p/search/' + encodeURIComponent(`${sido} ${road(addr)} ${kind === 'stores' ? name.split(' ')[0] : name}`);
      a.target = '_blank'; a.rel = 'noopener';
      a.append(b, el('span', addr), el('em', '지도'));
      if (until != null) b.append(el('small', untilText(until), 'until')); li.append(a);
      if (tel) { const t = el('a', '전화', 'tel'); t.href = 'tel:' + tel; t.setAttribute('aria-label', name + '에 전화'); li.append(t); }
      return li;
    }));
    $('more').hidden = hits.length <= shown;
    return hits.length;
  }
  const rows = (region, list) => list.map(([name, addr, lat, lng, tel, hours]) => ({ name: kind === 'stores' ? sign(name) : name, addr, lat, lng, tel, hours, sido: region[1] }));
  const say = text => { $('stMsg').textContent = text; };
  const count = () => { const n = draw(); say(n ? (kind === 'stores' ? `${n.toLocaleString()}곳` : `지금 문 연 곳 ${n.toLocaleString()}곳, 늦게까지 여는 순서`)
    : $('q').value ? '맞는 곳이 없어요. 다른 낱말로 찾아보세요.' : '이 지역에는 지금 문 연 약국이 없어요. 옆 지역이나 내 위치로 찾거나, 위의 ‘편의점’을 눌러 보세요.'); };

  async function pick(code) {
    const mine = ++turn, region = index.regions.find(r => r[0] === +code);
    if (!region) return;
    spot = null;
    say('불러오는 중이에요.');
    try {
      const list = await open(region[0]);
      if (mine !== turn) return;
      all = rows(region, list); shown = STEP;
      if (kind === 'pharmacies') all = live(all).sort((a, b) => b.until - a.until);
      $('q').hidden = false; $('q').value = '';
      remember('region', region[0]);
      count();
    } catch { if (mine === turn) say('목록을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 골라 주세요.'); }
  }

  function options(select, first, list) {
    select.replaceChildren(new Option(first, ''), ...list.map(([v, t]) => new Option(t, v)));
  }
  function towns(sido) {
    const list = index.regions.filter(r => r[1] === sido);
    options($('gu'), '시군구', list.map(r => [r[0], r[2] || '전체']));
    $('gu').disabled = !list.length;
    return list;
  }

  async function nearest(lat, lng) {
    const mine = ++turn;
    spot = [lat, lng]; say('가까운 곳을 찾고 있어요.');
    const order = index.regions.filter(r => r[4]).map(r => [toBox(lat, lng, r[4]), r]).sort((a, b) => a[0] - b[0]);
    let found = [];
    // 다섯 번째로 가까운 매장보다 먼 지역은 볼 필요가 없다
    for (const [i, [d, region]] of order.entries()) {
      if (d > 50000 || (found.length >= STEP && found[STEP - 1].dist <= d)) break;
      // 밤에는 여러 지역을 봐야 하므로 다음 지역도 미리 받아 둔다
      order.slice(i + 1, i + 4).forEach(([, r]) => open(r[0]).catch(() => {}));
      const list = live(rows(region, await open(region[0]))).filter(s => s.lat != null);
      if (mine !== turn) return;
      list.forEach(s => { s.dist = meters(lat, lng, s.lat, s.lng); s.addr = `${s.sido} ${s.addr}`; s.sido = ''; });
      found = found.concat(list).sort((a, b) => a.dist - b.dist).slice(0, 20);
    }
    all = found.filter(s => s.dist <= 50000); shown = STEP;
    $('q').hidden = true; $('sido').value = ''; options($('gu'), '시군구', []); $('gu').disabled = true;
    draw();
    say(!all.length ? KINDS[kind].none : '지금 위치에서 가까운 순서예요. 직선거리라 걷는 길은 더 멀 수 있어요.');
  }

  $('near').onclick = () => {
    if (!navigator.geolocation) return say('이 브라우저에서는 위치를 쓸 수 없어요. 아래에서 지역을 골라 주세요.');
    $('near').disabled = true; say('위치를 확인하고 있어요.');
    const done = () => { $('near').disabled = false; };
    navigator.geolocation.getCurrentPosition(
      p => nearest(p.coords.latitude, p.coords.longitude).catch(() => say('목록을 불러오지 못했어요. 다시 눌러 주세요.')).finally(done),
      e => { say(e.code === 1 ? '위치 사용이 꺼져 있어요. 아래에서 지역을 골라 주세요.' : '위치를 찾지 못했어요. 아래에서 지역을 골라 주세요.'); done(); },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  };
  $('sido').onchange = () => {
    turn++; spot = null; all = []; $('q').hidden = true; draw(); say('');
    const list = towns($('sido').value);
    if (list.length === 1) { $('gu').value = list[0][0]; pick(list[0][0]); }
  };
  $('gu').onchange = () => pick($('gu').value);
  $('q').oninput = () => { shown = STEP; count(); };
  $('more').onclick = () => { const n = $('st').children.length; shown += 10; draw(); $('st').children[n]?.querySelector('a').focus({ preventScroll: true }); };

  async function show(next) {
    const mine = ++turn;
    kind = next; index = null; all = []; draw(); say('');
    document.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === kind));
    $('whereT').textContent = KINDS[kind].title;
    $('whereP').textContent = KINDS[kind].about(kind === 'stores' ? '4만여 ' : '2만 5천여 ');
    $('q').placeholder = kind === 'stores' ? '동, 도로, 매장 이름' : '동, 도로, 약국 이름';
    $('q').hidden = true; $('egen').hidden = kind === 'stores';
    options($('sido'), '시도', []); options($('gu'), '시군구', []);
    $('near').disabled = $('sido').disabled = $('gu').disabled = true;
    try {
      const d = await (indexes[kind] ||= get(kind + '/index.json').catch(e => { delete indexes[next]; throw e; }));
      if (mine !== turn) return;
      index = d;
      $('whereP').textContent = KINDS[kind].about(d.total.toLocaleString());
      if (kind === 'stores') { const [y, m, day] = d.date.split('-').map(Number); $('storeD').textContent = `${y}년 ${m}월 ${day}일`; }
      options($('sido'), '시도', [...new Set(d.regions.map(r => r[1]))].map(s => [s, s]));
      $('near').disabled = $('sido').disabled = false;
      if (spot) { nearest(...spot).catch(() => say('목록을 불러오지 못했어요. 다시 눌러 주세요.')); return; }
      const last = d.regions.find(r => r[0] === +remember('region'));
      if (last) { $('sido').value = last[1]; towns(last[1]); $('gu').value = last[0]; pick(last[0]); }
    } catch { if (mine === turn) say('목록을 불러오지 못했어요. 새로고침해 주세요.'); }
  }
  document.querySelectorAll('[data-kind]').forEach(b => { b.onclick = () => show(b.dataset.kind); });
  $('goPh').onclick = () => { show('pharmacies'); $('whereT').focus({ preventScroll: true }); $('where').scrollIntoView(); };
  $('go').addEventListener('click', () => { if (kind !== 'stores') show('stores'); });
  // 화면을 켜 둔 사이 닫은 약국을 목록에서 뺀다
  setInterval(() => {
    if (kind !== 'pharmacies' || !all.length) return;
    const n = all.length;
    all = live(all);
    // 바뀐 때만 다시 그려야 목록에 있던 초점이 사라지지 않는다
    if (all.length !== n) { if ($('q').hidden) draw(); else count(); }
  }, 60000);
  show('stores');
}
