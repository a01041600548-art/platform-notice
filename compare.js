/* PP·플랫폼 비교 화면
   window.renderCompare(root, fin, lu) — fin: finance.enc.json, lu: lineup.enc.json (둘 다 읽기만 한다)
   재산상황은 법인 단위, 라인업은 채널 단위라서 lu.chans[].corp(법인명)로 잇고,
   이름이 바뀌었거나 표기가 다른 채널은 아래 LINK/SAME 표로 잇는다. 확인하지 못한 채널은 잇지 않는다. */
(function () {
  const Y = '2025', P = '2024', MAX = 3;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const nm = (s) => String(s || '').replace(/주식회사|\(주\)|\(재\)|\(유\)|\(사\)|[\s·.\-_()&!]/g, '').toLowerCase();

  // 라인업에 법인이 비어 있는 채널 → 재산상황 법인 id. 근거: 채널명 변경 보도·공지 또는 법인명과 같은 채널명
  const LINK = {
    'ENA SPORTS': 'P-45', // 구 skySports, 2025-10-01 변경
    'CINETREE': 'P-127', // 구 인디필름
    'NXT': 'P-131', // 구 AXN, 2025-02-01 변경
    'THE M': 'P*채널더무비', // 구 SBS M 채널을 인수해 2025-05 개국
    'SBS NEX': 'P-24', // 구 SBS F!L UHD, 2026-07 변경
    'SPOTV PLUS': 'P-65', 'SPOTV ON': 'P-65',
    'MBC ON': 'P*엠비씨플러스', '캐치온1': 'P-4', '캐치온2': 'P-4', '캐치온플러스': 'P-4',
    '한국낚시방송': 'P-134', 'FTV': 'P-135', '트로트아이TV': 'P-124', '유교TV방송': 'P-160',
    '토마토리빙': 'P*토마토리빙', '디마TV': 'P*동아방송예술대학교산학협력단', '디자이어TV': 'P*디자이어티비',
    'RTV': 'P*(재)시민방송', 'WBS원음방송': 'P*(재)원음방송', '사회안전방송': 'P*사회안전방송',
  };
  // 같은 채널이 사업자마다 다른 이름으로 적힌 행 → 대표 이름(같은 라인업에 함께 나오는 경우가 없을 때만)
  const SAME = {
    'tvN 드라마': 'tvN DRAMA', 'ENA 드라마': 'ENA DRAMA', '채널 Ching': '채널칭', 'ApleDrama': '에이플드라마', '토마토TV': 'TomatoTV',
    'DesireTV': '디자이어TV', '세이프TV': '사회안전방송', '해피독TV': '해피독티비', '뉴스Y': '연합뉴스TV',
    'SBS드라마PLUS': 'SBS Plus', '한국정책방송KTV': 'KTV', '국민방송': 'KTV', '애니멀 플래닛': 'Animal Planet', '디스커버리': 'Discovery Channel',
    'KNN': 'SBS', 'TBC': 'SBS', 'TJB': 'SBS', 'JTV': 'SBS', 'KBC(SBS)': 'SBS', 'TV바나나': '바나나TV', 'Channel MX': 'MX', '채널MX(채널엠엑스)': 'MX', 'Channel NOW': '채널나우',
  };
  // 같은 채널로 보이지만 공개 자료로 확정하지 못한 행 — 그 칸은 '확인 필요'로만 둔다
  const MAYBE = { 'I.NET': ['inet'] };
  // 실태조사 채널명 → 지금 라인업 이름(표기 차이·개명)
  const FINNAME = {
    'CatchOn1': '캐치온1', 'CatchOn2': '캐치온2', 'OCN Thrills(SUPER ACTION)': 'OCN Thrills', 'TVCHOSUN 2': 'TV조선2', 'TVCHOSUN 3': 'TV조선3',
    'SBS LIFE (舊 SBS F!L)': 'SBS LIFE', 'SBS F!L UHD': 'SBS NEX', 'MBC 온': 'MBC ON', 'iHQ show': 'i show', 'IHQ play': 'i play', '채널S PLUS': '채널s 플러스',
    '서울경제TV(SEN)': '서울경제TV', '유맥스(U-max)': 'UMAX', '에이엑스엔(AXN)': 'NXT', 'skySports': 'ENA SPORTS', 'JTBC GOLF&SPORTS': 'JTBC SPORTS',
    '인디필름': 'CINETREE', '더 무비(THE MOVIE)': 'THE MOVIE', '한국바둑방송(K바둑)': 'K바둑', '토마토증권통': 'TomatoTV', 'HQ+': 'HQplus', '마운틴 티브이': '마운틴TV',
    '채널유': 'CH.U', '토마토집통': '토마토리빙', '씨지엔(CGN)': 'CGN', '디자이어티비': '디자이어TV', '디마티비': '디마TV', 'A+Drama': '에이플드라마', 'ORFEO(오르페오)': 'ORFEO',
    'SAFETV': '사회안전방송', '스포츠서울엔터TV': '엔터TV', 'HoneyTV': '허니TV', '딜사이트경제티브이': 'DealSite경제TV', '무비플러스': '무비+', '이엔에이(ENA)': 'ENA', '이엔에이 드라마(ENA DRAMA)': 'ENA DRAMA', '이엔에이 플레이(ENA PLAY)': 'ENA PLAY',
    '이엔에이 스토리(ENA STORY)': 'ENA STORY', '오라이프(OLIFE)': 'OLIFE', '원스 (ONCE)': 'ONCE', '채널칭(Channel Ching, 請)': '채널칭', '오앤티(ONT)': 'ONT',
    '헬스메디TV(Health Medi tv)': '헬스메디tv', '스카이유에이치디(skyUHD)': 'Sky UHD', '비키(VIKI)': 'viki', '키즈톡톡플러스(Kids TalkTalk Plus)': '키즈톡톡플러스',
  };
  const ENDED = { 'SBS M': 1 }; // 방송 종료가 확인된 채널(2025-05-13)
  const LOCAL = /지역채널|^양천방송$/;

  // 플랫폼(사업자) → 재산상황 법인·가입자 공표 단위
  const PF = [
    ['KT', 'IPTV', 'IPTV', { n: '케이티' }, 'KT'], ['SK브로드밴드', 'IPTV', 'IPTV', { n: '에스케이브로드밴드' }, 'SK브로드밴드 (IPTV)'], ['LG유플러스', 'IPTV', 'IPTV', { n: '엘지유플러스' }, 'LG유플러스'],
    ['KT스카이라이프', '위성', '위성', { n: '케이티스카이라이프' }, 'KT스카이라이프'],
    ['SK브로드밴드', '케이블', 'MSO', { g: 'SKBB계열' }, 'SK브로드밴드 (SO)'], ['LG헬로비전', '케이블', 'MSO', { g: 'LG계열' }, 'LG헬로비전'], ['딜라이브', '케이블', 'MSO', { g: '딜라이브계열' }, '딜라이브'],
    ['CMB', '케이블', 'MSO', { g: 'CMB계열' }, 'CMB'], ['HCN', '케이블', 'MSO', { g: 'HCN계열' }, 'KT HCN'],
    ['푸른방송', '케이블', '개별SO', { n: '한국케이블티브이푸른방송' }], ['NIB남인천방송', '케이블', '개별SO', { n: '남인천방송' }], ['KCTV광주방송', '케이블', '개별SO', { n: 'KCTV광주방송' }],
    ['JCN울산중앙방송', '케이블', '개별SO', { n: '제이씨엔울산중앙방송' }], ['아름방송(ABN)', '케이블', '개별SO', { n: '아름방송네트워크' }], ['CCS충북방송', '케이블', '개별SO', { n: '씨씨에스충북방송' }],
    ['KCN금강방송', '케이블', '개별SO', { n: '금강방송' }], ['서경방송', '케이블', '개별SO', { n: '서경방송' }], ['KCTV제주방송', '케이블', '개별SO', { n: 'KCTV제주방송' }],
  ];
  const TYPES = ['', '디지털', '8VSB', 'IP'];

  // ── 자료 준비 ──
  function build(fin, lu) {
    const cos = fin.companies, byName = {};
    cos.forEach((c) => { byName[c.name] = c; });
    const corpKey = {}; cos.forEach((c) => { [c.full, c.name].forEach((k) => { if (!corpKey[nm(k)]) corpKey[nm(k)] = c; }); });
    const raw = {}; lu.chans.forEach((c) => { raw[c.n] = c; });
    // 채널 행 합치기: 칸이 겹치면 합치지 않는다
    const rows = {};
    lu.chans.forEach((c) => { if (!(SAME[c.n] && raw[SAME[c.n]])) rows[c.n] = { n: c.n, g: c.g || '', corp: c.corp, al: [].concat(c.al || []).join(' '), c: { ...c.c }, src: {} }; });
    lu.chans.forEach((c) => {
      const t = SAME[c.n] && rows[SAME[c.n]]; if (!t) return;
      if (Object.keys(c.c).some((i) => t.c[i])) { rows[c.n] = { n: c.n, g: c.g || '', corp: c.corp, al: '', c: { ...c.c }, src: {} }; return; }
      Object.keys(c.c).forEach((i) => { t.c[i] = c.c[i]; t.src[i] = c.n; }); t.al += ' ' + c.n;
    });
    const chOf = {};
    Object.values(rows).forEach((r) => {
      const k = LINK[r.n]; let co = r.corp ? corpKey[nm(r.corp)] : null;
      if (!co && k) co = k.startsWith('P*') ? byName[k.slice(2)] : cos.find((c) => c.id === k);
      if (!co) return; r.co = co.id; (chOf[co.id] = chOf[co.id] || []).push(r);
    });
    const list = cos.filter((c) => c.media === 'PP' || chOf[c.id]).map((c) => {
      const chs = (chOf[c.id] || []).slice().sort((a, b) => Object.keys(b.c).length - Object.keys(a.c).length || a.n.localeCompare(b.n, 'ko'));
      const known = new Set(); chs.forEach((r) => { known.add(nm(r.n)); r.al.split(/\s+/).forEach((a) => a && known.add(nm(a))); });
      // 실태조사(2024년 말)에는 있었지만 라인업에서 찾지 못한 채널 — 0으로 세지 않고 따로 알린다
      const lost = (c.ch || []).filter((x) => x.tx && !ENDED[x.n] && !known.has(nm(x.n)) && !known.has(nm(FINNAME[x.n]))).map((x) => x.n);
      const gs = {}; chs.forEach((r) => { if (r.g) gs[r.g] = (gs[r.g] || 0) + 1; });
      const mg = Object.keys(gs).sort((a, b) => gs[b] - gs[a])[0] || ((c.ch || [])[0] || {}).gn || '';
      return { id: c.id, c, chs, lost, mg, key: nm(c.name + c.full + (c.mpp ? c.mpp.g : '')), ckey: chs.map((r) => nm(r.n + r.al)).concat((c.ch || []).map((x) => nm(x.n))) };
    });
    const plats = PF.map(([op, kind, grp, fk, sub]) => {
      const idx = lu.plats.map((p, i) => i).filter((i) => lu.plats[i].op === op && lu.plats[i].kind === kind);
      const types = TYPES.map((t) => [t, idx.filter((i) => (lu.plats[i].type || '') === t)]).filter((x) => x[1].length);
      return { key: op + '|' + kind, op, kind, grp, name: op === 'SK브로드밴드' ? (kind === 'IPTV' ? 'SK브로드밴드 IPTV' : 'SK브로드밴드 케이블') : op, idx, types,
        cos: cos.filter((c) => (fk.n ? c.name === fk.n && ['IPTV', 'SO', '위성방송'].includes(c.media) : c.media === 'SO' && c.group === fk.g)), sub: fin.subs && sub ? fin.subs.ops.find((o) => o.n === sub) : null };
    }).filter((p) => p.idx.length);
    return { fin, lu, list, byId: Object.fromEntries(list.map((x) => [x.id, x])), rows, plats, all: plats.reduce((t, p) => t.concat(p.idx), []) };
  }
  // 칸 상태: 'on' 나옴 · 'none' 대조한 공식 채널표에서 찾지 못함 · 'unk' 확인 필요
  function cell(B, r, i) {
    if (r.c[i]) return 'on';
    if ((MAYBE[r.n] || []).some((m) => B.rows[m] && B.rows[m].c[i])) return 'unk';
    const ev = (B.lu.evidence || {})[i + '|' + r.n];
    if (ev) return ev.status === 'verified_absent' ? 'none' : 'unk';
    return (B.lu.verifiedSrc || {})[i] ? 'none' : 'unk';
  }
  const conflict = (B, r, i) => { const ev = (B.lu.evidence || {})[i + '|' + (r.src[i] || r.n)]; return !!(ev && ev.status === 'source_conflict'); };

  // ── 표기 ──
  const v = (c, y, k) => (c.y[y] || {})[k];
  const money = (m) => {
    if (m == null || isNaN(m)) return '—';
    const e = m / 100, a = Math.abs(e), s = e < 0 ? '-' : '';
    if (a >= 10000) return s + (a / 10000).toFixed(a >= 100000 ? 1 : 2).replace(/\.?0+$/, '') + '조';
    if (a >= 100) return s + Math.round(a).toLocaleString('ko-KR') + '억';
    if (a >= 1) return s + a.toFixed(1).replace(/\.0$/, '') + '억';
    return a === 0 ? '0' : s + (Math.round(Math.abs(m)) * 100).toLocaleString('ko-KR') + '만';
  };
  const chg = (a, b) => { const s = el('small', 'cmp-chg'); if (!a || !b || b < 0 || a < 0) return s; const p = (a - b) / b * 100; s.textContent = (p > 0 ? '▲' : p < 0 ? '▼' : '') + Math.abs(p).toFixed(1) + '%'; s.classList.add(p > 0 ? 'cmp-up' : 'cmp-dn'); s.title = '전년(2024년) ' + money(b); return s; };
  const times = (a, b) => { const r = a / b; return r >= 10 ? Math.round(r).toLocaleString('ko-KR') + '배' : r.toFixed(1) + '배'; };
  const J = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + ((c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : 0) ? a : b); };

  const CSS = `
  .cmp { display: flex; flex-direction: column; gap: 1.1em; }
  .cmp-card { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 1em 1.1em; }
  .cmp-seg { display: flex; gap: 0; border-bottom: 1px solid var(--line); overflow-x: auto; scrollbar-width: none; }
  .cmp-seg button { font: inherit; font-weight: 700; min-height: 44px; padding: 0 1.05em; border: 0; border-bottom: 2px solid transparent; background: transparent; color: var(--ink2); cursor: pointer; white-space: nowrap; flex: none; }
  .cmp-seg button[aria-pressed="true"] { color: var(--ink); border-bottom-color: var(--ink); }
  .cmp-slots { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15em), 1fr)); gap: .8em; }
  .cmp-slot { position: relative; border: 1px solid var(--line); border-top: 3px solid var(--k); border-radius: 8px; padding: .7em .85em; display: flex; flex-direction: column; gap: .4em; min-width: 0; }
  .cmp-slot > span { font-size: .8em; font-weight: 700; color: var(--ink2); }
  .cmp-slot .cmp-nm { display: flex; justify-content: space-between; align-items: flex-start; gap: .5em; }
  .cmp-slot .cmp-nm b { font-size: 1.15em; font-weight: 800; line-height: 1.35; word-break: keep-all; }
  .cmp-x { font: inherit; font-size: .82em; font-weight: 700; min-height: 32px; padding: 0 .7em; border: 1px solid var(--line); border-radius: 5px; background: transparent; color: var(--ink2); cursor: pointer; flex: none; }
  .cmp-in { font: inherit; width: 100%; box-sizing: border-box; min-height: 44px; padding: 0 .8em; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--ink); min-width: 0; }
  .cmp-wr { position: relative; }
  .cmp-in:focus { outline: 2px solid var(--ink); outline-offset: 1px; }
  .cmp-ac { position: absolute; z-index: 30; left: 0; right: 0; top: calc(100% + 4px); margin: 0; padding: .3em; list-style: none; background: var(--card); border: 1px solid var(--line); border-radius: 8px; box-shadow: 0 10px 28px rgba(0,0,0,.18); max-height: 19em; overflow-y: auto; }
  .cmp-ac li { padding: .5em .6em; border-radius: 5px; cursor: pointer; display: flex; flex-direction: column; line-height: 1.35; }
  .cmp-ac li:hover, .cmp-ac li[aria-selected="true"] { background: var(--bg); }
  .cmp-ac small, .cmp-sm { color: var(--ink2); font-size: .82em; }
  .cmp-chips { display: flex; flex-wrap: wrap; gap: .4em; align-items: center; }
  .cmp-chips > span { font-size: .85em; font-weight: 700; color: var(--ink2); margin-right: .2em; }
  .cmp-chip { font: inherit; font-size: .88em; font-weight: 600; min-height: 34px; padding: 0 .75em; border: 1px solid var(--line); border-radius: 4px; background: var(--card); color: var(--ink); cursor: pointer; }
  .cmp-chip:hover { border-color: var(--ink); }
  .cmp-chip[aria-pressed="true"] { background: var(--ink); color: var(--card); border-color: var(--ink); }
  .cmp-say { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: .45em; line-height: 1.6; word-break: keep-all; }
  .cmp-say b { font-weight: 800; }
  .cmp-t { width: 100%; border-collapse: collapse; table-layout: fixed; font-variant-numeric: tabular-nums; }
  .cmp-t th, .cmp-t td { padding: .62em .6em; border-bottom: 1px solid var(--line); vertical-align: top; text-align: left; line-height: 1.45; overflow-wrap: anywhere; word-break: keep-all; }
  .cmp-t tr:last-child > * { border-bottom: 0; }
  .cmp-t thead th { font-size: .92em; font-weight: 800; border-bottom: 1px solid var(--ink); }
  .cmp-t thead th i { display: inline-block; width: .7em; height: .7em; border-radius: 2px; background: var(--k); margin-right: .4em; }
  .cmp-t tbody th { font-weight: 600; color: var(--ink2); font-size: .93em; width: 27%; }
  .cmp-t thead th:first-child { width: 27%; }
  .cmp-t td b { font-weight: 700; } .cmp-t td.cmp-top b { font-weight: 900; }
  .cmp-t tbody th small { display: block; font-weight: 500; font-size: .86em; }
  .cmp-chg { font-size: .8em; font-weight: 700; margin-left: .45em; white-space: nowrap; }
  .cmp-up { color: var(--ok); } .cmp-dn { color: var(--bad); }
  .cmp-bar { height: 6px; border-radius: 2px; background: var(--k); margin-top: .3em; min-width: 2px; }
  .cmp-t tr.cmp-h th { font-size: .82em; font-weight: 800; color: var(--ink); background: var(--bg); padding: .4em .6em; width: auto; }
  .cmp-t tr.cmp-go { cursor: pointer; } .cmp-t tr.cmp-go:hover > * { background: var(--bg); }
  .cmp-t tr.cmp-go button { font: inherit; font-weight: 700; color: var(--ink); background: none; border: 0; padding: 0; text-align: left; cursor: pointer; }
  .cmp-t tr.cmp-go button::after { content: ' ▾'; color: var(--ink2); } .cmp-t tr.cmp-go button[aria-expanded="true"]::after { content: ' ▴'; }
  .cmp-no { color: var(--bad); font-weight: 700; } .cmp-q { color: var(--ink2); }
  .cmp-ln { display: inline-block; margin-right: 1em; } .cmp-ln b { white-space: nowrap; } .cmp-ln small { color: var(--ink2); font-size: .82em; margin-right: .35em; }
  .cmp-t tr.cmp-d > * { background: var(--bg); font-size: .9em; }
  .cmp-dl { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: .3em; max-height: 21em; overflow-y: auto; }
  .cmp-dl small { color: var(--ink2); display: block; font-size: .88em; }
  .cmp-gap { display: flex; flex-direction: column; gap: .75em; }
  .cmp-gap h4 { margin: 0 0 .35em; font-size: 1em; font-weight: 800; }
  .cmp-tags { display: flex; flex-wrap: wrap; gap: .35em; }
  .cmp-tag { font-size: .88em; padding: .22em .6em; border: 1px solid var(--line); border-left: 3px solid var(--k); border-radius: 4px; background: var(--card); }
  .cmp-note { margin: 0; font-size: .86em; color: var(--ink2); line-height: 1.6; word-break: keep-all; }
  .cmp-bar2 { display: flex; justify-content: space-between; align-items: center; gap: .6em; flex-wrap: wrap; }
  @media (max-width: 720px) {
    .cmp-ln { display: block; margin-right: 0; }
    .cmp-card { padding: .85em .8em; } .cmp-t th, .cmp-t td { padding: .55em .35em; font-size: .92em; } .cmp-t tbody th, .cmp-t thead th:first-child { width: 28%; }
    .cmp-chg { display: block; margin-left: 0; } .cmp-slots { grid-template-columns: 1fr; gap: .6em; }
    .cmp-slot.cmp-full { padding: .55em .75em; gap: .25em; }
  }`;
  const COL = ['var(--navy2, #2f5d9b)', '#b8862f', '#0f766e'];
  const paint = (e, i) => { e.style.setProperty('--k', COL[i]); return e; };

  // ── 회사 고르기 ──
  function picker(B, st, i, redo) {
    const id = st.ids[i], it = id && B.byId[id];
    const s = paint(el('div', 'cmp-slot' + (it ? ' cmp-full' : '')), i);
    s.append(el('span', '', i === 0 ? '기준 회사 (내 채널)' : '비교할 PP' + (i > 1 ? ' ' + i : '')));
    if (it) {
      const h = el('div', 'cmp-nm'); h.append(el('b', '', it.c.name));
      const x = el('button', 'cmp-x', '바꾸기'); x.type = 'button'; x.setAttribute('aria-label', it.c.name + ' 바꾸기');
      x.addEventListener('click', () => { st.ids[i] = null; st.ch[i] = ''; st.focus = i; redo(); }); h.append(x); s.append(h);
      if (it.chs.length > 1) {
        const sel = el('select', 'cmp-in'); sel.setAttribute('aria-label', it.c.name + ' 채널'); sel.append(new Option('채널 ' + it.chs.length + '개 모두', ''));
        it.chs.forEach((r) => sel.append(new Option(r.n + (r.g ? ' · ' + r.g : ''), r.n))); sel.value = st.ch[i] || '';
        sel.addEventListener('change', () => { st.ch[i] = sel.value; st.open = {}; redo(); }); s.append(sel);
      } else s.append(el('small', 'cmp-sm', it.chs.length ? '채널 1개 · ' + it.chs[0].n + (it.mg ? ' · ' + it.mg : '') : '라인업에서 채널을 찾지 못함'));
      return s;
    }
    const inp = el('input', 'cmp-in'); inp.type = 'search'; inp.placeholder = '회사나 채널 이름 입력'; inp.setAttribute('aria-label', (i === 0 ? '기준 회사' : '비교할 PP') + ' 이름'); inp.autocomplete = 'off';
    inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-expanded', 'false'); inp.setAttribute('aria-controls', 'cmp-ac' + i); inp.setAttribute('aria-autocomplete', 'list');
    const ul = el('ul', 'cmp-ac'); ul.id = 'cmp-ac' + i; ul.setAttribute('role', 'listbox'); ul.hidden = true; let hit = [], cur = -1;
    const pick = (h) => { st.ids[i] = h.it.id; st.ch[i] = ''; st.open = {}; const n = st.ids.findIndex((x, k) => !x && k < 2); st.focus = n; redo(); };
    const mark = () => [...ul.children].forEach((li, k) => { li.setAttribute('aria-selected', String(k === cur)); if (k === cur) li.scrollIntoView({ block: 'nearest' }); });
    const draw = () => {
      const q = nm(inp.value); ul.replaceChildren(); cur = -1; hit = [];
      if (q) {
        B.list.forEach((x) => {
          if (st.ids.includes(x.id)) return;
          const a = x.key.includes(q), k = x.ckey.findIndex((n) => n.includes(q)); if (!a && k < 0) return;
          const exact = x.ckey.includes(q) || x.key.startsWith(q) || x.ckey.some((n) => n.startsWith(q)); hit.push({ it: x, s: (exact ? 1e9 : 0) + (v(x.c, Y, 'brev') || 0) });
        });
        hit.sort((a, b) => b.s - a.s); hit = hit.slice(0, 8);
        hit.forEach((h) => {
          const li = el('li'); li.setAttribute('role', 'option'); li.append(el('b', '', h.it.c.name));
          const names = h.it.chs.map((r) => r.n); const m = names.filter((n) => nm(n).includes(q)); const show = [...new Set(m.concat(names))].slice(0, 4);
          li.append(el('small', '', show.length ? show.join(', ') + (names.length > show.length ? ' 외 ' + (names.length - show.length) + '개' : '') : '라인업에 채널 없음'));
          li.addEventListener('mousedown', (e) => { e.preventDefault(); pick(h); }); ul.append(li);
        });
        if (!hit.length) { const li = el('li'); li.append(el('small', '', '찾는 이름이 없습니다. 회사 이름이나 채널 이름의 일부만 넣어 보세요.')); ul.append(li); }
      }
      ul.hidden = !q; inp.setAttribute('aria-expanded', String(!!q));
    };
    inp.addEventListener('input', draw); inp.addEventListener('blur', () => { ul.hidden = true; }); inp.addEventListener('focus', () => { if (inp.value) draw(); });
    inp.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hit.length) { cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + hit.length) % hit.length; mark(); } } else if (e.key === 'Enter' && hit.length) { e.preventDefault(); pick(hit[Math.max(0, cur)]); } else if (e.key === 'Escape') ul.hidden = true;
    });
    const wr = el('div', 'cmp-wr'); wr.append(inp, ul); s.append(wr);
    if (i === 2) { const x = el('button', 'cmp-x', '취소'); x.type = 'button'; x.addEventListener('click', () => { st.ids.length = 2; redo(); }); s.append(x); }
    if (st.focus === i) setTimeout(() => inp.focus({ preventScroll: true }), 0);
    return s;
  }
  // 장르가 같고 매출 규모가 가까운 회사
  function similar(B, st, a) {
    const m = Math.max(v(a.c, Y, 'brev') || 1, 1);
    return B.list.filter((x) => x.mg && x.mg === a.mg && x.chs.length && !st.ids.includes(x.id)).map((x) => [x, Math.abs(Math.log(Math.max(v(x.c, Y, 'brev') || 1, 1) / m))]).sort((p, q) => p[1] - q[1]).slice(0, 5).map((x) => x[0]);
  }

  // ── 표 공통 ──
  function table(names) {
    const t = el('table', 'cmp-t'), th = el('thead'), r = el('tr'); r.append(el('th', '', ''));
    names.forEach((n, i) => { const h = paint(el('th'), i); h.scope = 'col'; h.append(el('i'), n); r.append(h); });
    th.append(r); t.append(th); const tb = el('tbody'); t.append(tb); return [t, tb];
  }
  const head = (tb, n, x) => { const r = el('tr', 'cmp-h'), h = el('th', '', x); h.colSpan = n + 1; r.append(h); tb.append(r); };
  function numRow(tb, label, sub, vals, fmt, prev, bar) {
    if (vals.every((x) => x == null)) return;
    const r = el('tr'), h = el('th', '', label); h.scope = 'row'; if (sub) h.append(el('small', '', sub)); r.append(h);
    const ok = vals.filter((x) => x != null), max = Math.max(...ok), abs = Math.max(...ok.map(Math.abs), 0);
    vals.forEach((x, i) => {
      const td = paint(el('td', ok.length > 1 && x === max && ok.filter((q) => q === max).length === 1 ? 'cmp-top' : ''), i);
      td.append(el('b', x < 0 ? 'cmp-dn' : '', x == null ? '—' : fmt(x))); if (prev && prev[i] != null && x != null) td.append(chg(x, prev[i]));
      if (bar && x > 0 && abs) { const b = el('div', 'cmp-bar'); b.style.width = Math.max(1, x / abs * 100) + '%'; td.append(b); }
      r.append(td);
    });
    tb.append(r);
  }

  // ── PP: 매출 ──
  const SHOP = /홈쇼핑/;
  const nonShop = (it) => it.chs.filter((r) => !SHOP.test(r.g)).length;
  const perCh = (it) => { const s = v(it.c, Y, 'progsupply'), n = nonShop(it); return s && n ? s / n : null; };
  function sales(its) {
    const [t, tb] = table(its.map((x) => x.c.name)); const C = its.map((x) => x.c);
    const g = (label, k, sub, bar) => { const a = C.map((c) => v(c, Y, k)); if (a.some((x) => x)) numRow(tb, label, sub, a.map((x) => (x == null ? (k === 'op' || k === 'net' ? null : 0) : x)), money, C.map((c) => v(c, P, k)), bar); };
    g('방송사업매출', 'brev', '회사 전체', true);
    head(tb, its.length, '방송사업매출의 내역');
    g('프로그램제공매출', 'progsupply', '플랫폼에서 받은 수신료 몫', true); g('광고매출', 'ad', '', true); g('협찬매출', 'sponsor', '', true); g('프로그램판매', 'progsale', '', true); g('홈쇼핑방송매출', 'hsrev', '', true);
    head(tb, its.length, '규모를 맞춰 보기');
    numRow(tb, '채널 1개당 프로그램제공매출', '제공매출 ÷ 홈쇼핑 뺀 채널 수(계산값)', its.map(perCh), money, null, true);
    numRow(tb, '라인업에 있는 채널', '', its.map((x) => x.chs.length || null), (x) => x + '개');
    head(tb, its.length, '손익과 투자');
    g('영업손익', 'op'); g('당기순손익', 'net'); g('프로그램 제작·구입비', 'progcost');
    return t;
  }

  // ── PP: 런칭 ──
  const chosen = (it, ch) => (ch ? it.chs.filter((r) => r.n === ch) : it.chs);
  const cnt = (B, rs, idx) => idx.reduce((t, i) => t + rs.filter((r) => r.c[i]).length, 0);
  const any = (rs, i) => rs.some((r) => r.c[i]);
  function stat(B, rs) { return { pf: B.plats.filter((p) => p.idx.some((i) => any(rs, i))).length, lu: B.all.filter((i) => any(rs, i)).length, sum: cnt(B, rs, B.all), avg: rs.length ? cnt(B, rs, B.all) / rs.length : 0 }; }
  const typeName = (p, t) => (t ? t : p.kind);
  const nos = (rs, idx) => [...new Set(idx.map((i) => rs[0].c[i]).filter(Boolean).map((x) => x[0] + '번'))];
  function platCell(B, p, rs) {
    const td = el('td'); if (!rs.length) { td.append(el('span', 'cmp-q', '확인 못 함')); return td; }
    p.types.forEach(([t, idx]) => {
      const ln = el('span', 'cmp-ln'); if (t) ln.append(el('small', '', t));
      const on = idx.filter((i) => any(rs, i)).length;
      if (!on) { const unk = idx.some((i) => rs.some((r) => cell(B, r, i) === 'unk')); ln.append(el('span', unk ? 'cmp-q' : 'cmp-no', unk ? '확인 필요' : '없음')); } else if (rs.length === 1) {
        const n = nos(rs, idx); ln.append(el('b', '', n.length === 1 ? n[0] : '번호 ' + n.length + '가지')); if (idx.length > 1) ln.append(el('small', '', ' ' + on + '/' + idx.length + '구역'));
      } else {
        const per = idx.map((i) => rs.filter((r) => r.c[i]).length), lo = Math.min(...per), hi = Math.max(...per);
        ln.append(el('b', '', (lo === hi ? hi : lo + '~' + hi) + '개')); if (on < idx.length) ln.append(el('small', '', ' ' + on + '/' + idx.length + '구역'));
      }
      td.append(ln);
    });
    return td;
  }
  function platDetail(B, p, rs) {
    const td = el('td'), ul = el('ul', 'cmp-dl');
    const add = (r, t, idx) => {
      const on = idx.filter((i) => r.c[i]); if (!on.length) return false;
      const li = el('li'), by = {}; on.forEach((i) => { const k = r.c[i][0] + '번'; (by[k] = by[k] || []).push(i); });
      const ks = Object.keys(by).sort((a, b) => by[b].length - by[a].length);
      li.append(el('b', '', r.n), ' ' + (t ? t + ' ' : '') + (ks.length === 1 ? ks[0] : ''));
      if (on.some((i) => conflict(B, r, i))) li.append(' ', el('small', '', '⚠ 자료끼리 다른 곳이 있어 확인 중'));
      if (ks.length > 1) li.append(el('small', '', ks.map((k) => k + '(' + (by[k].length > 3 ? by[k].length + '개 구역' : by[k].map((i) => B.lu.plats[i].region.replace(/방송$/, '')).join('·')) + ')').join(', ')));
      const pr = [...new Set(on.map((i) => { const q = B.lu.plats[i].prods || []; const x = r.c[i][1]; return x >= 0 && q[x] ? q[x] + '부터' : ''; }))];
      if (pr.length === 1 && pr[0]) li.append(el('small', '', pr[0])); else if (pr.length === 1) li.append(el('small', '', '별도 가입 또는 상품 미확인'));
      const off = idx.filter((i) => !r.c[i]);
      if (off.length && idx.length > 1) li.append(el('small', '', '채널표에 없는 구역: ' + (off.length > 6 ? off.length + '곳' : off.map((i) => B.lu.plats[i].region.replace(/방송$/, '')).join(', '))));
      ul.append(li); return true;
    };
    const none = [];
    rs.forEach((r) => { let any1 = false; p.types.forEach(([t, idx]) => { if (add(r, t, idx)) any1 = true; }); if (!any1) none.push(r.n); });
    if (none.length) { const li = el('li'); li.append(el('small', '', '채널표에서 찾지 못한 채널: ' + none.join(', '))); ul.append(li); }
    td.append(ul); return td;
  }
  // 한쪽만 나오는 곳 — 사업자·상품 유형별로 묶는다
  function onlyIn(B, a, b) {
    const out = [];
    B.plats.forEach((p) => p.types.forEach(([t, idx]) => {
      const x = idx.filter((i) => any(a, i) && !any(b, i) && b.every((r) => cell(B, r, i) === 'none'));
      if (x.length) out.push(p.name + (t ? ' ' + t : '') + (idx.length > 1 ? (x.length === idx.length ? ' 전 구역(' + idx.length + ')' : ' ' + (x.length <= 2 ? x.map((i) => B.lu.plats[i].region.replace(/방송$/, '')).join('·') : x.length + '개 구역')) : ''));
    }));
    return out;
  }
  function gapBlock(title, i, items, st, key, redo) {
    const d = el('div'); d.append(el('h4', '', title + ' ' + (items.length ? items.length + '곳' : '없음'))); if (!items.length) return d;
    const w = paint(el('div', 'cmp-tags'), i), full = st.more[key], n = full ? items.length : 8;
    items.slice(0, n).forEach((x) => w.append(el('span', 'cmp-tag', x)));
    if (items.length > 8) { const b = el('button', 'cmp-chip', full ? '접기' : '외 ' + (items.length - 8) + '곳 보기'); b.type = 'button'; b.addEventListener('click', () => { st.more[key] = !full; redo(); }); w.append(b); }
    d.append(w); return d;
  }
  function launch(B, its, st, redo) {
    const box = el('div', 'cmp'); const R = its.map((it) => chosen(it, st.chx[it.id])); const names = its.map((it, i) => (R[i].length === 1 ? R[i][0].n : it.c.name));
    const S = R.map((r) => stat(B, r));
    const c1 = el('div', 'cmp-card'); const [t, tb] = table(names);
    const nn = (k) => S.map((s, i) => (R[i].length ? s[k] : null));
    numRow(tb, '나오는 플랫폼', '전체 ' + B.plats.length + '개 사업자', nn('pf'), (x) => x + '곳', null, true);
    numRow(tb, '나오는 구역·상품', '채널표 ' + B.all.length + '개 기준', nn('lu'), (x) => x + '개', null, true);
    if (R.some((r) => r.length > 1)) numRow(tb, '채널 1개당 구역·상품', '채널 수가 다를 때 견주는 평균(계산값)', nn('avg'), (x) => x.toFixed(1) + '개', null, true);
    c1.append(t); box.append(c1);
    if (R[0].length) {
      const c2 = el('div', 'cmp-card cmp-gap');
      its.slice(1).forEach((it, k) => { const j = k + 1; if (!R[j].length) return;
        c2.append(gapBlock(names[j] + '만 나오는 곳', j, onlyIn(B, R[j], R[0]), st, 'b' + j, redo), gapBlock(names[0] + '만 나오는 곳' + (its.length > 2 ? ' (' + names[j] + '와 견줘)' : ''), 0, onlyIn(B, R[0], R[j]), st, 'a' + j, redo)); });
      if (c2.children.length) box.append(c2);
    }
    // 플랫폼별
    const diff = (p) => { const k = p.types.map(([, idx]) => R.map((r) => cnt(B, r, idx))); return k.some((a) => a.some((x) => x !== a[0])); };
    const nd = B.plats.filter(diff).length; const GF = [['a', 'IPTV·위성', ['IPTV', '위성']], ['b', 'MSO', ['MSO']], ['c', '개별SO', ['개별SO']]]; const f = st.f || 'a'; const inG = (p) => { const q = GF.find((x) => x[0] === f); return q ? q[2].includes(p.grp) : f === 'all' || diff(p); };
    const bar = el('div', 'cmp-chips'); bar.append(el('span', '', '플랫폼별'));
    [...GF.map((x) => [x[0], x[1] + ' ' + B.plats.filter((p) => x[2].includes(p.grp)).length]), ...(nd && nd < B.plats.length ? [['diff', '차이 나는 곳만 ' + nd]] : []), ['all', '전체 ' + B.plats.length]].forEach(([k, l]) => { const b = el('button', 'cmp-chip', l); b.type = 'button'; b.setAttribute('aria-pressed', String(f === k)); b.addEventListener('click', () => { st.f = k; redo(); }); bar.append(b); });
    const c3 = el('div', 'cmp-card'); const [t2, tb2] = table(names); let g = '';
    B.plats.filter(inG).forEach((p) => {
      if (p.grp !== g && f !== 'b' && f !== 'c') { g = p.grp; head(tb2, its.length, g); }
      const r = el('tr', 'cmp-go'), h = el('th'); h.scope = 'row'; const b = el('button', '', p.name); b.type = 'button'; const op = !!st.open[p.key]; b.setAttribute('aria-expanded', String(op)); h.append(b);
      if (p.op === 'LG헬로비전' && p.idx.length < 5) h.append(el('small', '', p.idx.map((i) => B.lu.plats[i].region.replace(/방송$/, '')).join('·') + ' 구역만 확인'));
      r.append(h); R.forEach((x) => r.append(platCell(B, p, x))); r.addEventListener('click', () => { st.open[p.key] = !op; redo(); }); tb2.append(r);
      if (op) { const d = el('tr', 'cmp-d'); const dh = el('th', '', '번호와 상품'); dh.scope = 'row'; d.append(dh); R.forEach((x) => d.append(platDetail(B, p, x))); tb2.append(d); }
    });
    if (tb2.children.length) c3.append(t2); else c3.append(el('p', 'cmp-note', '고른 회사들은 모든 플랫폼에서 나오는 구역 수가 같습니다.'));
    box.append(bar, c3); return box;
  }

  function summary(B, its, st) {
    const ul = el('ul', 'cmp-say'); const a = its[0]; const ra = chosen(a, st.chx[a.id]);
    const li = (...x) => { const e = el('li'); x.forEach((q) => e.append(Array.isArray(q) ? el('b', '', q[0]) : q)); ul.append(e); };
    its.slice(1).forEach((b) => {
      const x = v(a.c, Y, 'brev'), y = v(b.c, Y, 'brev');
      if (x > 0 && y > 0) { const [p, q, m, n] = x >= y ? [a, b, x, y] : [b, a, y, x]; const r = m / n; if (r < 1.05) li('방송사업매출은 ' + J(a.c.name, '과', '와') + ' ' + J(b.c.name, '이', '가') + ' ', ['비슷합니다'], ' (' + money(x) + ', ' + money(y) + ').'); else li('방송사업매출은 ' + J(p.c.name, '이', '가') + ' ' + q.c.name + '의 ', [times(m, n)], '입니다 (' + money(m) + ', ' + money(n) + ').'); }
      const pa = perCh(a), pb = perCh(b); if (pa && pb && nonShop(a) !== nonShop(b)) li('채널 수가 달라(' + nonShop(a) + '개, ' + nonShop(b) + '개) 채널 1개당 프로그램제공매출로 보면 ', [money(pa) + ' 대 ' + money(pb)], '입니다.');
      const rb = chosen(b, st.chx[b.id]); if (!ra.length || !rb.length) return;
      const n1 = ra.length === 1 ? ra[0].n : a.c.name, n2 = rb.length === 1 ? rb[0].n : b.c.name; const s1 = stat(B, ra), s2 = stat(B, rb);
      const g1 = onlyIn(B, rb, ra).length, g2 = onlyIn(B, ra, rb).length;
      li('런칭은 플랫폼 ' + B.plats.length + '개 가운데 ' + n1 + ' ', [s1.pf + '곳'], ', ' + n2 + ' ', [s2.pf + '곳'], '이고, 구역·상품별 채널표 ' + B.all.length + '개 가운데서는 ', [s1.lu + '개 대 ' + s2.lu + '개'], '입니다.' + (g1 ? ' ' + n2 + '만 들어간 상품이 ' + g1 + '곳 있습니다.' : g2 ? ' ' + n1 + '만 들어간 상품이 ' + g2 + '곳 있습니다.' : ''));
    });
    return ul;
  }

  function ppView(B, st, redo) {
    const box = el('div', 'cmp'); const n = Math.max(2, Math.min(MAX, st.ids.length)); const slots = el('div', 'cmp-slots');
    for (let i = 0; i < n; i++) slots.append(picker(B, st, i, redo));
    const card = el('div', 'cmp-card cmp'); card.append(slots);
    const its = st.ids.filter(Boolean).map((id) => B.byId[id]).filter(Boolean); st.chx = {}; st.ids.forEach((id, i) => { if (id) st.chx[id] = st.ch[i] || ''; });
    const chips = el('div', 'cmp-chips'); const put = (id) => { let k = [0, 1].findIndex((j) => !st.ids[j]); if (k < 0) k = 2; st.ids[k] = id; st.ch[k] = ''; st.open = {}; st.focus = -1; redo(); };
    if (its.length) {
      const base = B.byId[st.ids[0]] || its[0], sim = its.length < MAX ? similar(B, st, base) : [];
      if (sim.length) { chips.append(el('span', '', base.mg + ' 장르에서 매출이 가까운 PP')); sim.forEach((x) => { const b = el('button', 'cmp-chip', x.c.name); b.type = 'button'; b.addEventListener('click', () => put(x.id)); chips.append(b); }); }
      if (its.length === 2 && st.ids.length === 2) { const b = el('button', 'cmp-chip', '+ PP 하나 더'); b.type = 'button'; b.addEventListener('click', () => { st.ids.push(null); st.focus = 2; redo(); }); chips.append(b); }
      if (chips.children.length) card.append(chips);
    } else card.append(el('p', 'cmp-note', '회사 이름이나 채널 이름을 넣어 두 곳을 고르면 매출과 런칭 현황이 나란히 나옵니다. 고른 회사는 이 기기에만 기억됩니다.'));
    box.append(card); if (its.length < 2 || !st.ids[0]) return box;
    const c0 = el('div', 'cmp-card'); c0.append(summary(B, its, st)); box.append(c0);
    const seg = el('div', 'cmp-seg'); [['sale', '매출'], ['launch', '런칭 현황']].forEach(([k, l]) => { const b = el('button', '', l); b.type = 'button'; b.setAttribute('aria-pressed', String(st.tab === k)); b.addEventListener('click', () => { st.tab = k; redo(); }); seg.append(b); }); box.append(seg);
    if (st.tab === 'sale') {
      const c = el('div', 'cmp-card'); c.append(sales(its)); box.append(c, el('p', 'cmp-note', '2025년 실적이며 옆의 증감률은 2024년 대비입니다. 공표집은 회사 단위라 채널별 매출과 플랫폼별로 받은 금액은 나오지 않습니다. 채널 하나를 골라도 매출은 회사 전체 금액입니다.'));
    } else {
      box.append(launch(B, its, st, redo));
      const lost = its.filter((x) => x.lost.length).map((x) => x.c.name + ': ' + x.lost.join(', '));
      if (lost.length) box.append(el('p', 'cmp-note', '라인업에서 이름을 찾지 못해 세지 않은 채널 — ' + lost.join(' / ') + '. 2024년 말 실태조사에는 있었으나 이름이 바뀌었거나 방송이 끝났을 수 있습니다.'));
      box.append(el('p', 'cmp-note', '회사 전체를 볼 때 플랫폼별 칸의 ‘개’는 나오는 채널 수입니다. ‘없음’은 대조한 공식 채널표에서 채널 이름을 찾지 못했다는 뜻입니다. LG헬로비전은 일부 구역, 딜라이브는 디지털만 자료가 있어 실제 런칭보다 적게 보일 수 있습니다.'));
    }
    return box;
  }

  // ── 플랫폼끼리 ──
  function platView(B, st, redo) {
    const box = el('div', 'cmp'), card = el('div', 'cmp-card'), slots = el('div', 'cmp-slots'); card.append(slots); box.append(card);
    const ps = st.pf.map((k) => B.plats.find((p) => p.key === k) || B.plats[0]);
    const pi = ps.map((p, i) => (p.idx.includes(st.pi[i]) ? st.pi[i] : p.idx[0]));
    ps.forEach((p, i) => {
      const s = paint(el('div', 'cmp-slot'), i); s.append(el('span', '', i ? '비교할 플랫폼' : '플랫폼'));
      const sel = el('select', 'cmp-in'); sel.setAttribute('aria-label', '플랫폼 ' + (i + 1)); let g = null, og;
      B.plats.forEach((q) => { if (q.grp !== g) { g = q.grp; og = el('optgroup'); og.label = g; sel.append(og); } og.append(new Option(q.name, q.key)); }); sel.value = p.key;
      sel.addEventListener('change', () => { st.pf[i] = sel.value; st.pi[i] = null; st.more = {}; redo(); }); s.append(sel);
      if (p.idx.length > 1) { const s2 = el('select', 'cmp-in'); s2.setAttribute('aria-label', '채널표 ' + (i + 1)); p.types.forEach(([t, idx]) => idx.forEach((x) => s2.append(new Option([B.lu.plats[x].region, t].filter(Boolean).join(' '), String(x))))); s2.value = String(pi[i]); s2.addEventListener('change', () => { st.pi[i] = +s2.value; st.more = {}; redo(); }); s.append(s2); }
      slots.append(s);
    });
    const seg = el('div', 'cmp-seg'); [['fee', '가입자·사용료'], ['ch', '채널 구성']].forEach(([k, l]) => { const b = el('button', '', l); b.type = 'button'; b.setAttribute('aria-pressed', String(st.ptab === k)); b.addEventListener('click', () => { st.ptab = k; redo(); }); seg.append(b); }); box.append(seg);
    const c = el('div', 'cmp-card');
    if (st.ptab === 'fee') {
      const [t, tb] = table(ps.map((p) => p.name)); const sum = (p, y, ks) => p.cos.length ? p.cos.reduce((q, x) => q + ks.reduce((w, k) => w + (v(x, y, k) || 0), 0), 0) : null;
      const g = (l, ks, sub) => numRow(tb, l, sub, ps.map((p) => sum(p, Y, ks)), money, ps.map((p) => sum(p, P, ks)), true);
      const pct = (p, a, b) => { const x = sum(p, Y, a), y = sum(p, Y, b); return y ? x / y * 100 : null; };
      numRow(tb, '가입자', B.fin.subs.asOf, ps.map((p) => (p.sub ? p.sub.subs : null)), (x) => Math.round(x / 10000).toLocaleString('ko-KR') + '만', null, true);
      numRow(tb, '가입자 점유율', '유료방송 전체 중', ps.map((p) => (p.sub ? p.sub.share : null)), (x) => x.toFixed(2) + '%');
      head(tb, 2, '2025년 매출과 사용료'); g('수신료매출', ['subfee']); g('PP 사용료', ['basicprog', 'payprog'], '기본+유료채널'); g('기본채널 사용료', ['basicprog']); g('홈쇼핑 송출수수료', ['hsfee']); g('지상파 재송신비용', ['retranscost']);
      head(tb, 2, 'PP에게 돌아가는 비율(계산값)'); numRow(tb, '수신료 대비 PP 사용료', '', ps.map((p) => pct(p, ['basicprog', 'payprog'], ['subfee'])), (x) => x.toFixed(1) + '%', null, true);
      numRow(tb, '가입자당 월 PP 사용료', '연간 사용료 ÷ 가입자 ÷ 12', ps.map((p) => (p.sub ? sum(p, Y, ['basicprog', 'payprog']) * 1e6 / p.sub.subs / 12 : null)), (x) => Math.round(x).toLocaleString('ko-KR') + '원', null, true);
      c.append(t); box.append(c, el('p', 'cmp-note', '증감률은 2024년 대비입니다. 케이블 MSO는 계열 SO 법인을 모두 더했습니다. 가입자는 ' + B.fin.subs.asOf + ' 기준이라 연간 매출과 시점이 다르고, 개별SO는 사업자별 가입자가 공표되지 않아 ‘—’로 둡니다. KT 결합상품으로 보는 스카이라이프 가입자는 두 회사에 절반씩 나뉘어 있습니다.'));
    } else {
      const lab = pi.map((i, k) => [ps[k].name, B.lu.plats[i].region, B.lu.plats[i].type].filter(Boolean).join(' ')); const on = pi.map((i) => Object.values(B.rows).filter((r) => r.c[i] && !LOCAL.test(r.n)));
      const [t, tb] = table(lab); numRow(tb, '채널 수', '지역채널 제외', on.map((x) => x.length), (x) => x + '개', null, true);
      const gs = {}; on.forEach((x, k) => x.forEach((r) => { const g = r.g || '장르 미지정'; (gs[g] = gs[g] || [0, 0])[k]++; }));
      if (st.gx) Object.keys(gs).sort((a, b) => gs[b][0] + gs[b][1] - gs[a][0] - gs[a][1]).forEach((g) => numRow(tb, g, '', gs[g], (x) => x + '개', null, true));
      c.append(t); const b = el('button', 'cmp-chip', st.gx ? '장르별 접기' : '장르별로 보기'); b.type = 'button'; b.addEventListener('click', () => { st.gx = !st.gx; redo(); }); c.append(b); box.append(c);
      const c2 = el('div', 'cmp-card cmp-gap'); const only = (a, i) => a.filter((r) => cell(B, r, i) === 'none').sort((x, y) => Object.keys(y.c).length - Object.keys(x.c).length).map((r) => r.n);
      if (pi[0] !== pi[1]) c2.append(gapBlock(lab[0] + '에만 있는 채널', 0, only(on[0], pi[1]), st, 'p0', redo), gapBlock(lab[1] + '에만 있는 채널', 1, only(on[1], pi[0]), st, 'p1', redo)); else c2.append(el('p', 'cmp-note', '서로 다른 채널표를 골라 주세요.'));
      c2.querySelectorAll('h4,button').forEach((h) => { h.textContent = h.textContent.replace(/(\d+)곳/, '$1개'); });
      box.append(c2, el('p', 'cmp-note', '공식 채널표에 적힌 이름으로 견줍니다. 사업자마다 이름을 다르게 적는 해외 채널은 같은 채널이 양쪽에 따로 나올 수 있습니다.'));
    }
    return box;
  }

  const LS = 'pn-cmp';
  window.renderCompare = function (root, fin, lu) {
    if (!document.getElementById('cmp-style')) { const s = el('style'); s.id = 'cmp-style'; s.textContent = CSS; document.head.append(s); }
    const B = root.__cmpB && root.__cmpB.lu === lu ? root.__cmpB : (root.__cmpB = build(fin, lu)); let sv = {}; try { sv = JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) {}
    const st = root.__cmp || (root.__cmp = { v: 'pp', ids: (Array.isArray(sv.ids) ? sv.ids : []).slice(0, MAX).map((x) => (B.byId[x] ? x : null)), ch: [], chx: {}, tab: 'sale', ptab: 'fee', open: {}, more: {}, pf: ['KT|IPTV', 'SK브로드밴드|IPTV'], pi: [null, null], focus: -1 });
    while (st.ids.length < 2) st.ids.push(null); if (st.ids.length === 3 && !st.ids[2] && st.focus !== 2) st.ids.length = 2;
    try { localStorage.setItem(LS, JSON.stringify({ ids: st.ids })); } catch (e) {}
    const redo = () => window.renderCompare(root, fin, lu); const w = el('div', 'cmp'), seg = el('div', 'cmp-seg');
    [['pp', 'PP끼리 비교'], ['pf', '플랫폼끼리 비교']].forEach(([k, l]) => { const b = el('button', '', l); b.type = 'button'; b.setAttribute('aria-pressed', String(st.v === k)); b.addEventListener('click', () => { st.v = k; st.more = {}; redo(); }); seg.append(b); });
    w.append(seg, st.v === 'pp' ? ppView(B, st, redo) : platView(B, st, redo)); root.replaceChildren(w); st.focus = -1;
  };
  window.__cmpBuild = build; // 검증용
})();
