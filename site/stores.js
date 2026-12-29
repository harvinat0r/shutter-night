{
  // 매장 한 곳은 [이름, 주소, 위도, 경도, 전화]. 시군구마다 파일이 하나씩 있다
  const $ = id => document.getElementById(id);
  const STEP = 5;
  const files = new Map();
  let index = null, all = [], shown = STEP, turn = 0;

  const get = path => fetch('stores/' + path).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const open = code => {
    if (!files.has(code)) files.set(code, get(code + '.json').catch(e => { files.delete(code); throw e; }));
    return files.get(code);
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

  function draw() {
    const word = $('q').hidden ? '' : $('q').value.replace(/\s/g, '').toLowerCase();
    const hits = word ? all.filter(s => (s.name + s.addr).replace(/\s/g, '').toLowerCase().includes(word)) : all;
    $('st').replaceChildren(...hits.slice(0, shown).map(({ name, addr, sido, tel, dist }) => {
      const li = el('li'), a = el('a', null, 'map'), b = el('b', name);
      if (dist != null) b.append(el('small', far(dist)));
      a.href = 'https://map.naver.com/p/search/' + encodeURIComponent(`${sido} ${road(addr)} ${name.split(' ')[0]}`);
      a.target = '_blank'; a.rel = 'noopener';
      a.append(b, el('span', addr), el('em', '지도')); li.append(a);
      if (tel) { const t = el('a', '전화', 'tel'); t.href = 'tel:' + tel; t.setAttribute('aria-label', name + '에 전화'); li.append(t); }
      return li;
    }));
    $('more').hidden = hits.length <= shown;
    return hits.length;
  }
  const rows = (region, list) => list.map(([name, addr, lat, lng, tel]) => ({ name: sign(name), addr, lat, lng, tel, sido: region[1] }));
  const say = text => { $('stMsg').textContent = text; };
  const count = () => { const n = draw(); say(n ? `${n.toLocaleString()}곳` : '맞는 매장이 없어요. 다른 낱말로 찾아보세요.'); };

  async function pick(code) {
    const mine = ++turn, region = index.regions.find(r => r[0] === +code);
    if (!region) return;
    say('불러오는 중이에요.');
    try {
      const list = await open(region[0]);
      if (mine !== turn) return;
      all = rows(region, list); shown = STEP;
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
    const order = index.regions.filter(r => r[4]).map(r => [toBox(lat, lng, r[4]), r]).sort((a, b) => a[0] - b[0]);
    let found = [];
    // 다섯 번째로 가까운 매장보다 먼 지역은 볼 필요가 없다
    for (const [d, region] of order) {
      if (found.length >= STEP && found[STEP - 1].dist <= d) break;
      const list = rows(region, await open(region[0])).filter(s => s.lat != null);
      if (mine !== turn) return;
      list.forEach(s => { s.dist = meters(lat, lng, s.lat, s.lng); s.addr = `${s.sido} ${s.addr}`; s.sido = ''; });
      found = found.concat(list).sort((a, b) => a.dist - b.dist).slice(0, 20);
    }
    all = found.filter(s => s.dist <= 50000); shown = STEP;
    $('q').hidden = true; $('sido').value = ''; options($('gu'), '시군구', []); $('gu').disabled = true;
    draw();
    say(!all.length ? '50km 안에 등록된 매장이 없어요.' : '지금 위치에서 가까운 순서예요. 직선거리라 걷는 길은 더 멀 수 있어요.');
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
    turn++; all = []; $('q').hidden = true; draw(); say('');
    const list = towns($('sido').value);
    if (list.length === 1) { $('gu').value = list[0][0]; pick(list[0][0]); }
  };
  $('gu').onchange = () => pick($('gu').value);
  $('q').oninput = () => { shown = STEP; count(); };
  $('more').onclick = () => { shown += 10; draw(); };

  options($('sido'), '시도', []); options($('gu'), '시군구', []);
  $('near').disabled = $('sido').disabled = true;
  get('index.json').then(d => {
    index = d;
    const [y, m, day] = d.date.split('-').map(Number);
    $('storeN').textContent = d.total.toLocaleString();
    $('storeD').textContent = `${y}년 ${m}월 ${day}일`;
    options($('sido'), '시도', [...new Set(d.regions.map(r => r[1]))].map(s => [s, s]));
    $('near').disabled = $('sido').disabled = false;
    const last = d.regions.find(r => r[0] === +remember('region'));
    if (last) { $('sido').value = last[1]; towns(last[1]); $('gu').value = last[0]; pick(last[0]); }
  }).catch(() => say('매장 목록을 불러오지 못했어요. 새로고침해 주세요.'));
}
