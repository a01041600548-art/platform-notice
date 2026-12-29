/* 플랫폼영업 포털 — 잠금 해제, 화면 이동, 홈·공지·언론보도·월간·게시판 링크 화면.
   자료 화면은 lineup.js·finance.js·insight.js·calendar.js가 그린다. */
(() => {
  if ('serviceWorker' in navigator) { navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {}); }

  const TOPICS = ['수신료·대가산정', '채널평가', '채널개편', '채널 종료·변경', '시청률', 'VOD', '지역채널 커머스', '방미통위', '기타 안내'];
  const KEY = TOPICS.slice(0, 4);
  const GROUPS = ['IPTV', 'MSO', '개별SO', '위성', '협회', '정부'];
  const CATS = ['IPTV', '케이블', '대형 MPP', '수신료 분쟁', '인사이동', '정책·규제'];
  const STORE = 'pn-pass', PAGE = 25;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const kst = (days) => new Date(Date.now() + 9 * 3600e3 + (days || 0) * 864e5).toISOString().slice(0, 10);
  const today = () => kst(0), cutoff = () => kst(-30);
  const fmt = (s) => { const [y, m, d] = String(s).split('-'); return (y === today().slice(0, 4) ? '' : y + '년 ') + Number(m) + '월 ' + Number(d) + '일'; };
  const md = (s) => { const [y, m, d] = String(s).split('-'); return (y === today().slice(0, 4) ? '' : y.slice(2) + '.') + Number(m) + '.' + Number(d); };
  const near = (s) => Number(s.slice(5, 7)) + '.' + Number(s.slice(8, 10)); // 곧 다가올 날짜라 연도를 뗀다
  const byDate = (a, b) => String(b.date).localeCompare(String(a.date));
  const safe = (u) => typeof u === 'string' && /^https:\/\//.test(u);
  const ext = (cls, u, t) => { const a = el('a', cls, t); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: (k) => { try { localStorage.removeItem(k); } catch (e) {} } };

  // 방미통위 공지는 수집 경로가 둘이라 이름이 다르게 들어온다. 화면에서는 하나로 합친다.
  const NAMES = { '방미통위(KMCC)': '방미통위', '방송미디어통신위원회(방미통위)': '방미통위', '한국케이블TV방송협회': '케이블TV협회', 'IPTV방송협회': 'IPTV협회', '아름방송(ABN)': '아름방송' };
  const who = (p) => NAMES[p] || p;
  // 목록에서는 제목 앞의 사업자 이름·공고 번호를 뗀다(전체 제목은 정리 창에 그대로 나온다)
  const shortTitle = (r) => { const s = String(r.title); if ('outlet' in r) return s; const c = s.replace(/^<(.*)>$/, '$1').replace(/^\s*\((?=[^)]*공고)[^)]*\)\s*/, '').replace(/^\s*\[(공지|공통|kt HCN|PP채널|채널변경|서경방송|딜라이브)\]\s*/, '').trim(); return c || s; };
  // 과태료·압류 공시송달 등은 홈과 달력에서 뺀다(공지 목록에는 남는다)
  const NOISE = ['공시송달', '압류', '과태료', '모범공무원'];
  const isNoise = (n) => NOISE.some((k) => n.title.includes(k));
  function dedupe(list) {
    const seen = new Map(), out = [];
    list.forEach((n) => {
      if (who(n.platform) !== '방미통위') { out.push(n); return; }
      const k = n.date + '|' + n.title.replace(/\s/g, ''), old = seen.get(k), r = { ...n, topic: '방미통위' };
      if (old) { ['summary', 'check', 'detail', 'url'].forEach((f) => { if (!old[f] && r[f]) old[f] = r[f]; }); return; }
      seen.set(k, r); out.push(r);
    });
    return out;
  }

  /* ── 자료 불러오기 ── */
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function decrypt(pw, file) {
    const res = await fetch((file || 'data.enc.json') + '?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('load');
    const enc = await res.json();
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(enc.salt), iterations: enc.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(enc.iv) }, key, b64(enc.ct));
    return JSON.parse(new TextDecoder().decode(plain));
  }
  let PW = null, D = null, FIN = null, LU = null, IX = null, CAL = null;
  const failed = (ids) => ids.forEach((k) => $(k).replaceChildren(el('p', 'muted', '자료를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.')));
  async function loadInsight() {
    if (IX || !PW) return;
    try { IX = await decrypt(PW, 'insight.enc.json'); window.renderRatings($('rating'), IX.ratings); window.renderPeople($('people'), IX.people); } catch (e) { failed(['rating', 'people']); }
  }
  async function loadLineup() {
    if (!PW) return;
    try { if (!LU) LU = await decrypt(PW, 'lineup.enc.json'); else if ($('lineup').__q == null) return; window.renderLineup($('lineup'), LU); } catch (e) { failed(['lineup']); }
  }
  async function loadFinance() {
    if (FIN || !PW) return;
    try { FIN = await decrypt(PW, 'finance.enc.json'); window.renderFinance($('finance'), FIN); } catch (e) { failed(['finance']); }
  }
  async function loadCalendar() {
    if (CAL || !PW) return;
    try {
      CAL = await decrypt(PW, 'calendar.enc.json');
      const auto = D.notices.filter((n) => who(n.platform) === '방미통위' && !isNoise(n)).map((n) => ({ category: '방미통위', org: '방미통위', title: shortTitle(n), kind: '공지', date: n.date, url: n.url }));
      const plat = noticeEvents().map((e) => ({ category: '플랫폼', org: who(e.n.platform), title: e.kind + ' · ' + shortTitle(e.n), kind: e.kind, date: e.start, url: e.n.url, note: e.end !== e.start ? fmt(e.start) + ' ~ ' + fmt(e.end) : '' }));
      window.renderCalendar($('calendar'), { updated: CAL.updated, events: (CAL.events || []).concat(auto, plat) });
      drawUpcoming();
    } catch (e) { failed(['calendar']); }
  }

  async function unlock(pw, silent) {
    $('err').textContent = silent ? '' : '확인 중입니다…';
    try {
      D = await decrypt(pw);
      D.notices = dedupe(D.notices);
      PW = pw; ls.set(STORE, pw);
      render();
      $('lock').classList.add('off'); $('app').classList.remove('off');
      go(location.hash.slice(1) || 'homeTab', 'replace');
      loadCalendar();
    } catch (e) {
      ls.del(STORE);
      $('err').textContent = silent ? '' : (e.message === 'load' ? '자료를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' : '비밀번호가 맞지 않습니다.');
    }
  }

  /* ── 목록 한 줄 ── */
  function row(r, compact) {
    const news = 'outlet' in r, tag = news ? r.category : r.topic, name = news ? r.outlet : who(r.platform);
    const d = el('div', 'row' + (compact ? ' compact' : ''));
    const t = btn('r-title', shortTitle(r), () => openItem(r));
    const body = el('div', 'r-body'); body.append(t);
    if (compact) { t.title = r.title; d.append(el('span', 'r-date', md(r.date)), body, el('span', 'r-who', name)); return d; }
    if (r.detail) t.append(el('span', 'r-mark', '내용 정리 보기'));
    if (r.summary) body.append(el('span', 'r-sum', r.summary));
    const act = el('span', 'r-act'); if (safe(r.url)) { const a = ext('', r.url, '원문'); a.setAttribute('aria-label', '원문 새 창: ' + r.title); act.append(a); }
    d.append(el('span', 'r-date', md(r.date)), el('span', 'r-tag' + (KEY.includes(tag) || tag === '수신료 분쟁' ? ' key' : ''), tag), body, el('span', 'r-who', name === tag ? '' : name), act);
    return d;
  }
  function fill(box, rows, st, draw, empty) {
    box.replaceChildren(...(rows.length ? rows.slice(0, st.lim).map((r) => row(r)) : [el('p', 'empty', empty)]));
    if (rows.length > st.lim) box.append(btn('morebtn', '더 보기 (' + (rows.length - st.lim) + '건 남음)', () => { st.lim += PAGE; draw(); }));
  }
  const chip = (label, n, on, fn) => { const b = btn('chip', label, fn); b.append(el('b', '', n)); b.setAttribute('aria-pressed', String(on)); return b; };
  const hit = (r, q) => { const s = [r.platform, who(r.platform || ''), r.group, r.topic, r.outlet, r.category, r.title, r.summary, r.check, r.point].join(' ').toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => s.includes(w)); };

  /* ── 정리 창 ── */
  let LISTS = new Set();
  function openItem(r) {
    const news = 'outlet' in r;
    let dlg = $('nt-dialog');
    if (!dlg) { dlg = el('dialog', 'nt-dialog'); dlg.id = 'nt-dialog'; document.body.append(dlg); dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); }
    const dt = r.detail || {};
    const head = el('div', 'nt-head'), ht = el('div');
    ht.append(el('h3', '', r.title), el('p', '', (news ? [r.outlet, fmt(r.date), r.category] : [who(r.platform), fmt(r.date), r.topic]).filter(Boolean).join(' · ')));
    const x = btn('nt-x', '✕', () => dlg.close()); x.setAttribute('aria-label', '닫기'); head.append(ht, x);
    const body = el('div', 'nt-body');
    body.append(el('p', '', r.summary || '아직 요약 전입니다. 원문에서 확인해 주세요.'));
    const pt = news ? r.point : r.check;
    if (pt) { const p = el('div', 'nt-point'); p.append(el('b', '', '영업 포인트'), pt); body.append(p); }
    if (r.detail) {
      body.append(el('h3', 'nt-sec', '내용 정리'));
      if (dt.intro) body.append(el('p', '', dt.intro));
      (dt.facts || []).forEach((f) => { const o = el('div', 'nt-fact'); o.append(el('span', '', f[0]), el('b', '', f[1])); body.append(o); });
      // 표는 여러 개일 수 있다(예: 신규·종료 표 + 번호 변경 표)
      [dt.table, dt.table2].concat(dt.tables || []).forEach((tbl) => {
        if (!tbl || !tbl.rows || !tbl.rows.length) return;
        if (tbl.caption) body.append(el('div', 'nt-cap', tbl.caption));
        const t = el('table', 'nt-t'), hd = el('thead'), hr = el('tr'), tb = el('tbody');
        (tbl.cols || []).forEach((c) => hr.append(el('th', '', c))); hd.append(hr);
        tbl.rows.forEach((rw) => { const tr = el('tr'); rw.forEach((c) => tr.append(el('td', '', String(c)))); tb.append(tr); });
        t.append(hd, tb); const w = el('div', 'nt-tw'); w.append(t); body.append(w);
      });
      if (dt.note) body.append(el('p', 'nt-note', dt.note));
      body.append(el('p', 'nt-src', '정리 근거: ' + (dt.source || '공지 원문') + (dt.readAt ? ' · 확인 ' + dt.readAt : '')));
    }
    if (safe(r.url)) {
      const list = !news && LISTS.has(r.url);
      body.append(ext('go', r.url, news ? '기사 원문 보기' : list ? '공지 목록에서 찾기' : '공지 원문 보기'));
      if (list) body.append(el('p', 'nt-src', '이 사이트는 공지마다 주소가 따로 없어 목록으로 연결됩니다. 목록에서 같은 제목을 눌러 주세요.'));
    }
    dlg.replaceChildren(head, body); dlg.showModal(); dlg.scrollTop = 0;
  }

  /* ── 다가오는 일정: 공지 정리표의 적용일·종료일·접수기간에서 뽑는다 ── */
  function noticeEvents() {
    const out = [], seen = new Set();
    D.notices.forEach((n) => {
      if (!KEY.includes(n.topic) && !/종료/.test(n.title)) return;
      ((n.detail || {}).facts || []).forEach(([k, v]) => {
        const kind = /접수/.test(k) ? '접수' : /종료/.test(k) ? '종료' : /적용|시행|변경일/.test(k) ? '적용' : /송출/.test(k) ? '송출' : '';
        if (!kind) return;
        // 연도가 없으면 앞에 나온 연도(없으면 공지 연도)를 쓴다
        let y = Number(n.date.slice(0, 4)); const ds = [];
        const add = (yy, m, d) => { if (yy) y = Number(yy); if (m >= 1 && m <= 12 && d >= 1 && d <= 31) ds.push(y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0')); };
        for (const m of String(v).matchAll(/(?:(20\d\d)\s*[년.\-/]\s*)?(\d{1,2})\s*[월.\-/]\s*(\d{1,2})(?!\d)/g)) add(m[1], +m[2], +m[3]);
        if (!ds.length) return;
        ds.sort();
        const kindT = kind === '적용' && n.topic === '채널 종료·변경' && /종료/.test(n.title) ? '종료' : kind;
        const key = who(n.platform) + ds[0] + n.title; if (seen.has(key)) return; seen.add(key);
        out.push({ n, kind: kindT, start: ds[0], end: ds[ds.length - 1] });
      });
    });
    return out;
  }
  function drawUpcoming() {
    const t = today(), days = (d) => Math.round((Date.parse(d) - Date.parse(t)) / 864e5);
    let list = noticeEvents().filter((e) => e.end >= t).map((e) => ({ start: e.start, end: e.end, title: shortTitle(e.n), sub: who(e.n.platform) + ' · ' + e.kind, open: () => openItem(e.n) }));
    if (CAL) list = list.concat((CAL.events || []).filter((e) => e.date >= t).map((e) => ({ start: e.date, end: e.date, title: e.title, sub: (e.category === '방미통위' ? '방미통위' : e.org || e.category) + (e.kind ? ' · ' + e.kind : ''), open: () => go('calendarTab') })));
    list.sort((a, b) => a.start.localeCompare(b.start));
    $('hUp').replaceChildren(...(list.length ? list.slice(0, 5).map((e) => {
      const o = el('div', 'hup'), n = days(e.start), d = el('span', 'up-d' + (n <= 7 ? ' soon' : ''), near(e.start));
      d.append(el('small', '', n > 0 ? n + '일 남음' : n === 0 ? '오늘' : '~' + near(e.end)));
      const b = el('div', 'r-body'); b.append(btn('r-title', e.title, e.open), el('span', 'r-who', e.sub + (e.end !== e.start ? ' ~' + near(e.end) : '')));
      o.append(d, b); return o;
    }) : [el('p', 'empty', '예정된 일정이 없습니다.')]));
  }

  /* ── 공지 ── */
  const N = { topic: '', q: '', plat: '', span: '', lim: PAGE };
  function drawNotices() {
    const all = Boolean(N.span || N.q), cut = cutoff();
    const base = D.notices.filter((r) => (!N.plat || who(r.platform) === N.plat) && (!N.q || hit(r, N.q)));
    const inSpan = base.filter((r) => all || r.date >= cut), assoc = base.filter((r) => r.group === '협회');
    const pick = { '': inSpan, key: inSpan.filter((r) => KEY.includes(r.topic)), assoc };
    TOPICS.forEach((t) => { pick[t] = inSpan.filter((r) => r.topic === t); });
    if (!pick[N.topic].length) N.topic = '';
    const set = (t) => () => { N.topic = t; N.lim = PAGE; drawNotices(); };
    $('topics').replaceChildren(...[['', '전체'], ['key', '핵심'], ...TOPICS.map((t) => [t, t]), ['assoc', '협회']].filter(([k]) => !k || pick[k].length).map(([k, l]) => chip(l, pick[k].length, N.topic === k, set(k))));
    const rows = pick[N.topic].slice().sort(byDate);
    // 협회는 몇 달에 한 번 올라와서 기간을 두지 않는다
    $('nNote').replaceChildren(rows.length + '건 · ' + (all || N.topic === 'assoc' ? '전체 기간' : '최근 1달 (' + md(cut) + '~' + md(today()) + ')') + ' · 최신순');
    if (N.q) {
      const c = D.news.filter((r) => hit(r, N.q)).length;
      if (c) $('nNote').append(' · ', btn('', '‘' + N.q + '’ 기사 ' + c + '건 보기', () => { $('nq').value = W.q = N.q; W.cat = ''; W.lim = PAGE; drawNews(); go('newsTab'); }));
    }
    $('span').disabled = Boolean(N.q); $('span').value = all ? 'all' : '';
    fill($('nList'), rows, N, drawNotices, '조건에 맞는 공지가 없습니다.');
  }
  function openNotices(topic, q) { Object.assign(N, { topic, q: q || '', plat: '', span: '', lim: PAGE }); $('q').value = N.q; $('plat').value = ''; drawNotices(); go('recent'); }

  /* ── 언론보도 ── */
  const W = { cat: '', q: '', lim: PAGE };
  function drawNews() {
    const base = D.news.filter((r) => !W.q || hit(r, W.q));
    if (W.cat && !base.some((r) => r.category === W.cat)) W.cat = '';
    $('cats').replaceChildren(...['', ...CATS].map((c) => [c, base.filter((r) => !c || r.category === c).length]).filter(([c, n]) => !c || n).map(([c, n]) => chip(c || '전체', n, W.cat === c, () => { W.cat = c; W.lim = PAGE; drawNews(); })));
    const rows = base.filter((r) => !W.cat || r.category === W.cat).sort(byDate);
    $('newsNote').textContent = rows.length + '건 · 최신순';
    fill($('newsList'), rows, W, drawNews, '조건에 맞는 기사가 없습니다.');
  }

  /* ── 그리기 ── */
  function render() {
    const cut = cutoff(), recent = D.notices.filter((r) => r.date >= cut);
    LISTS = new Set(D.sites.map((s) => s.url));
    const m = String(D.updated || '').match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
    const stale = !m || (Date.now() - Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5])) / 3600e3 > 30;
    const at = m ? md(m[1] + '-' + m[2] + '-' + m[3]) + ' ' + m[4] + ':' + m[5] : '—';
    $('updated').textContent = at; $('updTxt').textContent = at + (stale ? ' 갱신 지연' : ' 갱신'); $('upd').classList.toggle('stale', stale);
    const strip = (pane, html, long) => { const a = el('span', 'asof' + (long ? ' long' : '')); a.innerHTML = html; const h = $(pane).querySelector('.ph'); const o = h.querySelector('.asof'); if (o) o.remove(); h.append(a); };
    ['recent', 'newsTab', 'monthly'].forEach((id) => strip(id, at + ' 갱신' + (stale ? ' · <em>갱신이 늦어지고 있습니다</em>' : '')));
    strip('financeTab', '<b>자료 기준</b> 2025년도 방송사업자 재산상황 공표집(2025년 실적·2024년 비교) · 2025 방송산업 실태조사 · 2024 채널평가 채널군', true);
    strip('calcTab', '<b>산정 기준</b> IPTV 3사 콘텐츠 사용료 산정 방안(2024.1) · KCTA 2026 SO 대가산정 기준 개정안(2026.8.13) · 실제 금액은 플랫폼 산정서로 확정', true);
    strip('ratingTab', '<b>시청률 자료</b> KT 2026년 1~3분기 · LG유플러스 1~2분기 공시(보정 전 수치) · SK브로드밴드 1~3분기 · 채널군은 2026 PP채널평가 분류', true);
    strip('peopleTab', '<b>확인일</b> 2026.11.2 · 각사 홈페이지 사업자 정보와 언론 보도 대조', true);

    const key = recent.filter((r) => KEY.includes(r.topic)).sort(byDate);
    $('hDate').textContent = fmt(today()) + ' ' + '일월화수목금토'[new Date(today()).getUTCDay()] + '요일';
    $('hSub').innerHTML = '';
    $('hSub').append('최근 1달 공지 ' + recent.length + '건, 핵심 ' + key.length + '건 · ' + at + ' 갱신'); if (stale) $('hSub').append(' (갱신 지연)');
    const seen = new Set(), uniq = (r) => { const k = r.platform + r.title; if (seen.has(k)) return false; seen.add(k); return true; };
    const list = (id, rows, none) => $(id).replaceChildren(...(rows.length ? rows.map((r) => row(r, true)) : [el('p', 'empty', none)]));
    list('hKey', key.filter(uniq).slice(0, 7), '최근 1달 핵심 공지가 없습니다.');
    list('hNews', D.news.slice().sort(byDate).slice(0, 7), '최근 기사가 없습니다.');
    list('hGov', D.notices.filter((r) => (r.group === '협회' || who(r.platform) === '방미통위') && !isNoise(r)).sort(byDate).slice(0, 7), '최근 공지가 없습니다.');
    drawUpcoming();

    const plats = [...new Map(D.sites.map((s) => [who(s.platform), s])).entries()].sort((a, b) => GROUPS.indexOf(a[1].group) - GROUPS.indexOf(b[1].group));
    $('plat').replaceChildren(new Option('전체 사업자', ''), ...GROUPS.map((g) => { const o = el('optgroup'); o.label = g; o.append(...plats.filter(([, s]) => s.group === g).map(([n]) => new Option(n, n))); return o; }).filter((o) => o.children.length));
    drawNotices(); drawNews();

    const months = [...new Set([...D.monthly.map((r) => r.month), ...D.notices.map((r) => String(r.date).slice(0, 7))])].sort().reverse();
    $('months').replaceChildren(...months.map((mo, i) => {
      const ns = D.notices.filter((r) => String(r.date).startsWith(mo)).sort(byDate), order = (t) => (TOPICS.indexOf(t) + 99) % 99;
      const pts = D.monthly.filter((r) => r.month === mo).sort((a, b) => order(a.topic) - order(b.topic));
      const w = el('details', 'card month'); w.open = i === 0;
      const s = el('summary'); s.append(el('h2', '', mo.slice(0, 4) + '년 ' + Number(mo.slice(5)) + '월'), el('span', 'muted', '핵심 ' + pts.length + '건 · 공지 ' + ns.length + '건')); w.append(s);
      if (!pts.length) w.append(el('p', 'empty', '이 달의 핵심 내용은 아직 정리되지 않았습니다.'));
      pts.forEach((p) => { const o = el('div', 'point'), b = el('div'); b.append(el('p', '', p.point), el('small', '', p.platforms)); o.append(el('span', 'r-tag' + (KEY.includes(p.topic) ? ' key' : ''), p.topic), b); w.append(o); });
      if (ns.length) { const d = el('details', 'sub'); d.append(el('summary', '', '이 달 공지 ' + ns.length + '건 모두 보기')); d.addEventListener('toggle', () => { if (d.open && d.children.length === 1) d.append(...ns.map((r) => row(r, true))); }); w.append(d); }
      return w;
    }));

    const cnt = {}; recent.forEach((r) => { cnt[who(r.platform)] = (cnt[who(r.platform)] || 0) + 1; });
    $('sites').replaceChildren(...GROUPS.map((g) => [g, plats.filter(([, s]) => s.group === g)]).filter(([, x]) => x.length).map(([g, items]) => {
      const c = el('section', 'card'), h = el('div', 'card-h'); h.append(el('h2', '', g), el('span', 'muted', items.length + '곳')); c.append(h);
      items.forEach(([n, s]) => { const o = el('div', 'site'); o.append(el('span', '', n), el('span', 'muted', (cnt[n] || 0) + '건'), safe(s.url) ? ext('', s.url, '게시판 열기') : el('span')); c.append(o); });
      return c;
    }));
  }

  /* ── 화면 이동 ── */
  function setMore(open) {
    $('moreSheet').classList.toggle('open', open); $('moreBackdrop').classList.toggle('open', open);
    $('moreToggle').setAttribute('aria-expanded', String(open));
  }
  function go(id, how) {
    const b = document.querySelector('.tab[data-tab="' + CSS.escape(id) + '"]') || document.querySelector('.tab[data-tab]');
    id = b.dataset.tab;
    document.querySelectorAll('.tab[data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.tab === id)));
    document.querySelectorAll('main > .pane').forEach((p) => p.classList.toggle('off', p.id !== id));
    $('moreToggle').setAttribute('aria-pressed', String(b.hasAttribute('data-more')));
    setMore(false);
    if (id === 'financeTab') loadFinance();
    if (id === 'lineupTab') loadLineup();
    if (id === 'ratingTab' || id === 'peopleTab') loadInsight();
    if (id === 'calendarTab') loadCalendar();
    if (id === 'calcTab' && !window.__calcDone) { window.__calcDone = 1; loadFinance().then(() => window.renderCalc($('calc'), FIN)); }
    if (how !== 'pop' && location.hash !== '#' + id) { try { history[how === 'replace' ? 'replaceState' : 'pushState'](null, '', '#' + id); } catch (e) {} }
    window.scrollTo(0, 0);
  }
  window.addEventListener('popstate', () => { if (D) go(location.hash.slice(1) || 'homeTab', 'pop'); });

  /* 우리 회사(재능방송) 표시는 기본 숨김 — 버튼을 눌렀을 때만 이 화면에서 잠시 표시(저장하지 않음) */
  window.pnMineBtn = () => {
    const b = btn('mine-btn', '', () => {
      document.body.classList.toggle('mine');
      if (FIN) window.renderFinance($('finance'), FIN);
      if (LU) window.renderLineup($('lineup'), LU);
      if (IX) window.renderRatings($('rating'), IX.ratings);
    });
    const on = document.body.classList.contains('mine'); b.textContent = on ? '재능방송 숨기기' : '재능방송 보기'; b.setAttribute('aria-pressed', String(on));
    return b;
  };

  /* ── 버튼 연결 ── */
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => go(b.dataset.tab)));
  document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  $('hKeyMore').addEventListener('click', () => openNotices('key'));
  $('hGovMore').addEventListener('click', () => openNotices('방미통위'));
  $('homeFind').addEventListener('submit', (e) => { e.preventDefault(); openNotices('', $('hq').value.trim()); });
  $('homeCh').addEventListener('submit', (e) => { e.preventDefault(); $('lineup').__q = $('hc').value.trim(); go('lineupTab'); });
  const typing = (id, fn) => { let t; $(id).addEventListener('input', () => { clearTimeout(t); t = setTimeout(fn, 150); }); };
  typing('q', () => { N.q = $('q').value.trim(); N.lim = PAGE; drawNotices(); });
  typing('nq', () => { W.q = $('nq').value.trim(); W.lim = PAGE; drawNews(); });
  $('plat').addEventListener('change', () => { N.plat = $('plat').value; N.lim = PAGE; drawNotices(); });
  $('span').addEventListener('change', () => { N.span = $('span').value; N.lim = PAGE; drawNotices(); });
  $('moreToggle').addEventListener('click', () => setMore(!$('moreSheet').classList.contains('open')));
  $('moreBackdrop').addEventListener('click', () => setMore(false));
  $('moreClose').addEventListener('click', () => setMore(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMore(false); });
  const big = (on) => { document.body.classList.toggle('big', on); $('bigBtn').setAttribute('aria-pressed', String(on)); ls.set('pn-big', on ? '1' : '0'); };
  if (ls.get('pn-big') === '1') big(true);
  $('bigBtn').addEventListener('click', () => big(!document.body.classList.contains('big')));
  window.addEventListener('scroll', () => $('totop').classList.toggle('on', window.scrollY > 900), { passive: true });
  $('totop').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  $('logout').addEventListener('click', () => { ls.del(STORE); location.reload(); });
  $('lockForm').addEventListener('submit', (e) => { e.preventDefault(); unlock($('pw').value.trim(), false); });
  const saved = ls.get(STORE); if (saved) unlock(saved, true);
})();
