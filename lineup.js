/* 채널 라인업 화면 v3 — 상품 유형(디지털·8VSB·IP) · 방송구역별 · 검증 상태·근거 패널
   window.renderLineup(root, data)
   data = { plats:[{op,kind,type,region,src,basis,date,prods}],
            chans:[{n,g,corp,al,c:{platIdx:[no,tier]}}],
            evidence:{ "<platIdx>|<채널명>": {status, sourceId, sourceUrl, pdfPage, tableLabel,
                       effectiveDate, collectedAt, verifiedAt, regionalCondition, reviewNote,
                       extractionMethod, conflictWith, ...} },
            evidenceMeta:{...} }

   ---- 데이터 모델 어댑터 (지시문 E) ----
   기존 lineup.enc.json의 c/evidence 포맷은 그대로 유지한다(로딩·암호화 방식 불변).
   evRecord()가 지시문 E의 필드 목록(operatorId, serviceType, regionId, channelNumber(string),
   productIds/paidOption, status, sourceId/sourceUrl/sourceFileHash/pdfPage/printedPage/
   sourceQuote, effectiveDate/publishedDate/collectedAt/verifiedAt, reviewNote 등)을 담은
   정규화된 레코드로 "조회 시점에" 변환해 돌려준다. 실제로 갖고 있지 않은 근거(원문 해시,
   인쇄본 페이지 등)는 null로 두고 지어내지 않는다. evidence에 없는 셀은 기본값 status:'unknown'
   (빈 셀) 또는 'present_unverified'(값은 있으나 원문 재검증 전)로 취급해, 값이 있다고 해서
   자동으로 검증된 것처럼 보이지 않게 한다. */
(function () {
  // 홈쇼핑은 생방송 TV홈쇼핑(7개사)과 데이터홈쇼핑(T커머스, 10개사)이 승인 근거·규제가 서로 달라 나눠 둔다
  const GC = { '종교': '#7c3aed', '영화': '#dc2626', '해외드라마': '#db2777', '국내드라마': '#ea580c', '음악': '#c026d3', '스포츠': '#16a34a', '시사·경제': '#0891b2', '교양·생활정보': '#0d9488', '예능·오락': '#d97706', '취미·레저': '#65a30d', '어린이·교육': '#2563eb', '기타': '#64748b', 'TV홈쇼핑': '#a16207', '데이터홈쇼핑': '#ca8a04', '홈쇼핑': '#a16207', '지상파·종편·보도': '#334155', '유료채널': '#9333ea', '평가 외·해외': '#94a3b8' };
  const GORDER = ['지상파·종편·보도', 'TV홈쇼핑', '데이터홈쇼핑', '홈쇼핑', '국내드라마', '해외드라마', '예능·오락', '영화', '스포츠', '시사·경제', '교양·생활정보', '어린이·교육', '취미·레저', '음악', '종교', '기타', '유료채널', '평가 외·해외'];
  const TC = { '디지털': '#2563eb', '8VSB': '#ea580c', 'IP': '#7c3aed', 'IPTV': '#0f766e', '위성': '#0369a1' };
  const ME = /JEI|재능/;
  const MINE = () => document.body.classList.contains('mine');
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const CSS = `
  /* --lu-* 토큰은 보통 #lineupTab 안에서만 정의된다. 근거 패널·상세 다이얼로그는
     document.body에 직접 붙어(#lineupTab 바깥) 그 값을 상속받지 못해 배경이
     투명해지는 문제가 있었다 — :root에 동일한 기본값을 둬서 해결한다. */
  :root { --lu-bg: var(--bg); --lu-card: var(--card); --lu-ink: var(--ink); --lu-muted: var(--ink2); --lu-line: var(--line); --lu-accent: var(--navy, var(--c0)); }
  .lu { display: flex; flex-direction: column; gap: 1.3em; position: relative; }
  .lu-card { background: var(--lu-card); border: 1px solid var(--lu-line); border-radius: 18px; box-shadow: 0 1px 2px rgba(16,24,40,.05), 0 8px 24px rgba(16,24,40,.05); }
  .lu-seg { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 4px; background: color-mix(in srgb, var(--lu-ink) 6%, var(--lu-card)); border-radius: 14px; width: fit-content; max-width: 100%; }
  .lu-seg button { font: inherit; font-weight: 800; min-height: 42px; padding: 0 1.05em; border-radius: 10px; border: 0; background: transparent; color: var(--lu-muted); cursor: pointer; transition: background .15s, color .15s; }
  .lu-seg button[aria-pressed="true"] { background: var(--lu-card); color: var(--lu-ink); box-shadow: 0 1px 3px rgba(0,0,0,.12); }
  .lu-type { display: flex; flex-wrap: wrap; gap: .45em; }
  .lu-type button { font: inherit; font-weight: 800; font-size: .92em; min-height: 40px; padding: 0 1em; border-radius: 999px; cursor: pointer; border: 1.5px solid color-mix(in srgb, var(--tc) 40%, transparent); color: var(--tc); background: color-mix(in srgb, var(--tc) 8%, var(--lu-card)); }
  .lu-type button[aria-pressed="true"] { background: var(--tc); color: #fff; border-color: var(--tc); }
  .tb { display: inline-flex; align-items: center; font-size: .72em; font-weight: 800; padding: .12em .55em; border-radius: 6px; color: #fff; background: var(--tc); letter-spacing: .02em; white-space: nowrap; }
  .rb { display: inline-flex; align-items: center; gap: .25em; font-size: .78em; font-weight: 700; color: var(--lu-muted); white-space: nowrap; }
  .rb::before { content: '📍'; font-size: .9em; }
  .lu-me { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 26em), 1fr)); gap: 1em; }
  .lu-mecard { padding: 1.2em 1.3em; display: flex; flex-direction: column; gap: .8em; background: linear-gradient(160deg, color-mix(in srgb, var(--lu-accent) 10%, var(--lu-card)) 0%, var(--lu-card) 55%); }
  .lu-mecard h3 { margin: 0; font-size: 1.25em; font-weight: 800; display: flex; align-items: center; gap: .45em; }
  .lu-mecard h3 small { font-size: .62em; font-weight: 700; color: var(--lu-muted); }
  .lu-merow { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .2em .8em; align-items: center; padding: .55em 0; border-top: 1px dashed var(--lu-line); }
  .lu-merow:first-of-type { border-top: 0; }
  .lu-merow .who { display: flex; align-items: center; gap: .45em; flex-wrap: wrap; font-weight: 800; }
  .lu-merow .num { font-size: 1.45em; font-weight: 800; font-variant-numeric: tabular-nums; text-align: right; }
  .lu-merow .num.na { font-size: .95em; color: var(--lu-muted); font-weight: 700; }
  .lu-merow small { grid-column: 1 / -1; color: var(--lu-muted); font-size: .82em; }
  .lu-bar { padding: 1em 1.1em; display: flex; flex-direction: column; gap: .8em; }
  .lu-row { display: flex; flex-wrap: wrap; gap: .6em; align-items: center; }
  .lu-row > b { font-size: .85em; color: var(--lu-muted); min-width: 4.5em; }
  .lu-in { font: inherit; min-height: 46px; padding: 0 1em; border-radius: 12px; border: 1.5px solid var(--lu-line); background: var(--lu-bg); color: var(--lu-ink); min-width: 0; }
  input.lu-in { flex: 1 1 15em; }
  select.lu-in { font-weight: 700; }
  .lu-regs { display: flex; flex-wrap: wrap; gap: .6em; }
  .lu-regs label { display: inline-flex; align-items: center; gap: .45em; font-weight: 800; font-size: .9em; padding: .25em .35em .25em .8em; border-radius: 12px; background: color-mix(in srgb, var(--lu-ink) 5%, var(--lu-card)); }
  .lu-regs select { font: inherit; font-weight: 700; min-height: 38px; border-radius: 9px; border: 1.5px solid var(--lu-line); background: var(--lu-card); color: var(--lu-ink); padding: 0 .6em; }
  .lu-g { display: flex; flex-wrap: wrap; gap: .4em; }
  .lu-g button { font: inherit; font-size: .86em; font-weight: 800; min-height: 34px; padding: 0 .8em; border-radius: 999px; cursor: pointer; color: var(--gc); background: color-mix(in srgb, var(--gc) 9%, var(--lu-card)); border: 1.5px solid color-mix(in srgb, var(--gc) 35%, transparent); }
  .lu-g button[aria-pressed="true"] { background: var(--gc); color: #fff; border-color: var(--gc); }
  .lu-g button small { opacity: .7; margin-left: .3em; }
  .lu-wrap { overflow: auto; max-height: 72vh; }
  .lu-t { border-collapse: separate; border-spacing: 0; width: max-content; min-width: 100%; font-variant-numeric: tabular-nums; }
  .lu-t th, .lu-t td { padding: .7em .75em; border-bottom: 1px solid var(--lu-line); text-align: center; white-space: nowrap; font-size: .97em; }
  .lu-t.dense th, .lu-t.dense td { padding: .4em .6em; font-size: .9em; }
  .lu-t thead th { position: sticky; top: 0; z-index: 2; background: var(--lu-card); font-size: .85em; font-weight: 800; color: var(--lu-ink); border-bottom: 2px solid var(--lu-line); vertical-align: bottom; line-height: 1.35; }
  .lu-t thead th .tb { margin-bottom: .3em; }
  .lu-t thead th .rb { display: flex; justify-content: center; margin-top: .2em; }
  .lu-t th.ch, .lu-t td.ch { position: sticky; left: 0; z-index: 1; background: var(--lu-card); text-align: left; min-width: 11.5em; max-width: 15em; white-space: normal; border-right: 1px solid var(--lu-line); }
  .lu-t thead th.ch { z-index: 3; }
  .lu-t td.ch { font-weight: 800; box-shadow: inset 4px 0 0 var(--gc); padding-left: 1em; }
  .lu-t td.ch small { display: block; font-weight: 600; font-size: .78em; color: var(--lu-muted); margin-top: .1em; }
  .lu-t tr.me td { background: color-mix(in srgb, var(--lu-accent) 8%, var(--lu-card)); }
  .lu-t td.no { font-weight: 800; font-size: 1.02em; cursor: pointer; }
  .lu-t td.no:hover, .lu-t td.na:hover { outline: 1.5px dashed color-mix(in srgb, var(--lu-accent) 50%, transparent); outline-offset: -1.5px; }
  .lu-t td.no.t1 { color: #2563eb; } .lu-t td.no.t2 { color: #7c3aed; } .lu-t td.no.t3 { color: #db2777; }
  .lu-t td.na { color: var(--lu-muted); font-size: .82em; font-weight: 700; cursor: pointer; }
  .lu-t td.na.st-va { color: #15803d; } .lu-t td.na.st-ef, .lu-t td.na.st-ff { color: var(--bad, #c2410c); } .lu-t td.na.st-vc { color: var(--warn, #a16207); }
  .lu-t tbody tr:hover td { background: color-mix(in srgb, var(--lu-ink) 3.5%, var(--lu-card)); }
  .lu-t .gl { border-left: 1px solid var(--lu-line); }
  .lu-leg { display: flex; flex-wrap: wrap; gap: .35em 1.1em; font-size: .84em; color: var(--lu-muted); align-items: center; }
  .lu-leg i { font-style: normal; font-weight: 800; }
  .lu-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 15.5em), 1fr)); gap: .5em; }
  .lu-item { display: grid; grid-template-columns: 3.6em minmax(0, 1fr); gap: .1em .6em; align-items: center; background: var(--lu-card); border: 1px solid var(--lu-line); border-radius: 12px; padding: .55em .7em; box-shadow: inset 4px 0 0 var(--gc); }
  .lu-item b { font-size: 1.15em; font-weight: 800; text-align: right; font-variant-numeric: tabular-nums; grid-row: span 2; }
  .lu-item span { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lu-item small { font-size: .74em; color: var(--lu-muted); }
  .lu-item.me { background: color-mix(in srgb, var(--lu-accent) 10%, var(--lu-card)); border-color: color-mix(in srgb, var(--lu-accent) 45%, var(--lu-line)); }
  .lu-sub { margin: .4em 0 0; font-size: 1.02em; font-weight: 800; display: flex; align-items: center; gap: .5em; }
  .lu-sub::before { content: ''; width: .75em; height: .75em; border-radius: 4px; background: var(--gc); }
  .lu-info { padding: .9em 1.1em; display: flex; flex-wrap: wrap; gap: .4em 1.3em; font-size: .9em; align-items: center; }
  .lu-note { margin: 0; font-size: .86em; color: var(--lu-muted); line-height: 1.65; }
  .lu-rg { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 19em), 1fr)); gap: 1em; }
  .lu-rgcard { padding: 1em 1.1em; display: flex; flex-direction: column; gap: .6em; }
  .lu-rgcard h4 { margin: 0; display: flex; align-items: center; gap: .5em; font-size: 1.05em; }
  details.lu-rgcard { padding: .85em 1.1em; }
  details.lu-rgcard summary { cursor: pointer; display: flex; align-items: center; flex-wrap: wrap; gap: .5em; font-size: 1.05em; font-weight: 800; list-style: revert; }
  details.lu-rgcard summary::marker { color: var(--lu-muted); }
  details.lu-rgcard[open] summary { margin-bottom: .6em; }
  .lu-rgstat { margin-left: auto; font-size: .78em; font-weight: 700; color: var(--lu-muted); }
  .lu-rgl { display: grid; grid-template-columns: 1fr auto; gap: 0; }
  .lu-rgl div { padding: .38em .2em; border-bottom: 1px solid var(--lu-line); font-size: .92em; }
  .lu-rgl div:nth-child(2n) { text-align: right; font-weight: 800; font-variant-numeric: tabular-nums; }
  .lu-rgl div.diff { color: var(--lu-accent); }
  .lu-more { font: inherit; font-weight: 800; min-height: 46px; border-radius: 12px; border: 1.5px solid var(--lu-line); background: var(--lu-card); color: var(--lu-ink); cursor: pointer; }

  .lu-mesum { padding: 1.1em 1.2em; display: flex; flex-direction: column; gap: .8em; background: linear-gradient(160deg, color-mix(in srgb, var(--lu-accent) 8%, var(--lu-card)) 0%, var(--lu-card) 45%); }
  .lu-mesum-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: .3em 1em; }
  .lu-mesum-h h3 { margin: 0; font-size: 1.2em; font-weight: 800; }
  .lu-mesum-h span { font-size: .85em; color: var(--lu-muted); }
  .lu-wrap2 { overflow-x: auto; }
  .lu-mt { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  .lu-mt th { text-align: right; font-size: .85em; color: var(--lu-muted); font-weight: 800; padding: .5em .7em; border-bottom: 2px solid var(--lu-line); white-space: nowrap; }
  .lu-mt th:first-child { text-align: left; }
  .lu-mt td { padding: .55em .7em; border-bottom: 1px solid var(--lu-line); vertical-align: middle; }
  .lu-mt td.lw { font-weight: 800; white-space: nowrap; }
  @media (max-width: 720px) { .lu-mt { font-size: .9em; } .lu-mt td.lw { white-space: normal; } .lu-mt td, .lu-mt th { padding-left: .4em; padding-right: .4em; } .lu-mt td.n b { font-size: 1.2em; } }
  .lu-mt td.n em.lu-prod { display: block; font-style: normal; font-size: .72em; font-weight: 700; color: var(--lu-muted); margin-top: .1em; white-space: nowrap; }
  td.gl small.lu-cp { display: block; font-size: .66em; font-weight: 600; opacity: .85; white-space: nowrap; line-height: 1.2; }
  .lu-mt td.lw small { display: block; font-weight: 600; font-size: .78em; color: var(--lu-muted); margin-top: .15em; }
  .lu-mt td.n { text-align: right; white-space: nowrap; }
  .lu-mt td.n b { font-size: 1.35em; font-weight: 800; }
  .lu-mt td.n small { display: block; font-size: .76em; color: var(--lu-muted); font-weight: 700; }
  .lu-mt td.na { color: color-mix(in srgb, var(--lu-muted) 50%, transparent); text-align: right; font-weight: 800; }
  .lu-mt tr.det td { padding: 0 .7em .6em; border-bottom: 1px solid var(--lu-line); }
  .lu-mt details summary { cursor: pointer; font-size: .85em; font-weight: 800; color: var(--lu-accent); padding: .2em 0; }
  .lu-detg { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.5em, 1fr)); gap: .35em; margin-top: .4em; }
  .lu-detg div { display: flex; gap: .5em; align-items: baseline; background: color-mix(in srgb, var(--lu-ink) 4%, var(--lu-card)); border-radius: 8px; padding: .3em .55em; font-size: .85em; }
  .lu-detg span { flex: 1; color: var(--lu-muted); font-weight: 700; }
  .lu-detg b { font-variant-numeric: tabular-nums; } .lu-detg b.df { color: var(--lu-accent); } .lu-detg b.na { color: var(--lu-muted); }
  .lu-fold { display: flex; justify-content: space-between; align-items: center; gap: .6em; }
  .lu-fold button { font: inherit; font-size: .85em; font-weight: 800; border: 0; background: transparent; color: var(--lu-muted); cursor: pointer; }
  .lu-ev { display: inline-block; margin-left: .25em; font-size: .78em; font-weight: 800; cursor: help; vertical-align: top; }
  .lu-ev.vp { color: #16a34a; } .lu-ev.vc { color: var(--warn, #a16207); } .lu-ev.va { color: var(--lu-muted); } .lu-ev.ef, .lu-ev.ff { color: var(--bad, #c2410c); }
  .lu-tu { display: inline-block; margin-left: .2em; font-size: .72em; font-weight: 800; color: var(--lu-muted); cursor: help; vertical-align: top; }
  @media (max-width: 720px) {
    .lu-seg button { min-height: 38px; padding: 0 .8em; font-size: .92em; }
    .lu-in { min-height: 42px; } input.lu-in, select.lu-in { flex: 1 1 100%; }
    .lu-t th, .lu-t td { padding: .45em .5em; }
    .lu-t th.ch, .lu-t td.ch { min-width: 8.5em; }
    .lu-wrap { max-height: 70vh; }
    .lu-row > b { min-width: 100%; }
  }
  /* 가독성 보강 — 숫자가 많은 표를 더 쉽게 훑어볼 수 있도록 */
  .lu-t tbody tr:nth-child(even) td { background: color-mix(in srgb, var(--lu-ink) 2%, var(--lu-card)); }
  .lu-t tbody tr:nth-child(even):hover td { background: color-mix(in srgb, var(--lu-ink) 4.5%, var(--lu-card)); }
  .lu-t tr.me td { box-shadow: inset 0 1px 0 color-mix(in srgb, var(--lu-accent) 25%, transparent); }
  .lu-t tr.me td.ch { box-shadow: inset 4px 0 0 var(--lu-accent); }
  .lu-t thead th { letter-spacing: .01em; }
  .lu-t thead th .tb { font-size: .76em; }
  .lu-leg { padding: .7em 0 0; border-top: 1px dashed var(--lu-line); margin-top: .2em; line-height: 1.7; }
  .lu-leg i { margin-right: .15em; }
  .lu-mecard, .lu-mesum { border: 1px solid color-mix(in srgb, var(--lu-accent) 22%, var(--lu-line)); }
  @media (max-width: 720px) { .lu-leg { font-size: .78em; gap: .3em .8em; } }
  .lu-t td.ch:hover { background: color-mix(in srgb, var(--lu-accent) 6%, var(--lu-card)); }
  .lu-t td.ch::after { content: '상세 ›'; display: block; font-size: .72em; font-weight: 700; color: var(--lu-accent); margin-top: .25em; opacity: .85; }
  dialog.lu-dialog { border: 0; border-radius: 18px; padding: 0; width: min(92vw, 42em); max-height: 85vh; color: var(--lu-ink); background: var(--lu-card); box-shadow: 0 24px 60px rgba(0,0,0,.3); }
  dialog.lu-dialog::backdrop { background: rgba(10,10,10,.5); }
  .lu-dialog-h { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 1em; padding: 1em 1.2em; border-bottom: 1px solid var(--lu-line); background: var(--lu-card); }
  .lu-dialog-h h3 { margin: 0; font-size: 1.2em; font-weight: 800; }
  .lu-dialog-x { font: inherit; min-width: 36px; min-height: 36px; border-radius: 10px; border: 1.5px solid var(--lu-line); background: var(--lu-bg); color: var(--lu-ink); cursor: pointer; }
  .lu-dialog-body { padding: .4em 1.2em 1.3em; overflow-y: auto; }
  .lu-cd-op { padding: .9em 0; border-bottom: 1px solid var(--lu-line); }
  .lu-cd-op:last-child { border-bottom: 0; }
  .lu-cd-op h4 { margin: 0 0 .5em; font-size: .98em; font-weight: 800; }
  .lu-cd-t { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  .lu-cd-t td { padding: .35em .3em; border-bottom: 1px dashed var(--lu-line); vertical-align: middle; font-size: .92em; }
  .lu-cd-t tr:last-child td { border-bottom: 0; }
  .lu-cd-t td.n { font-weight: 800; font-size: 1.05em; text-align: center; white-space: nowrap; }
  .lu-cd-t td.tier { text-align: right; color: var(--lu-muted); white-space: nowrap; }
  .lu-cd-t td.tier b { color: var(--lu-accent); font-weight: 800; }
  .lu-cd-sum { display: flex; flex-wrap: wrap; gap: .4em; margin: 0 0 .2em; }
  .lu-cd-chip { font-size: .82em; font-weight: 800; padding: .25em .7em; border-radius: 999px; background: color-mix(in srgb, var(--lu-accent) 12%, var(--lu-card)); color: var(--lu-accent); }
  .lu-cd-t td.nums { display: flex; flex-wrap: wrap; gap: .4em; justify-content: flex-end; padding: .5em .2em; }
  .lu-cd-unit { display: inline-flex; align-items: baseline; gap: .3em; padding: .2em .6em; border-radius: 8px; background: color-mix(in srgb, var(--lu-ink) 5%, var(--lu-card)); white-space: nowrap; }
  .lu-cd-unit .lu-cd-t2 { font-style: normal; font-size: .72em; font-weight: 800; color: var(--lu-muted); }
  .lu-cd-unit b { font-size: 1.02em; font-weight: 800; font-variant-numeric: tabular-nums; }
  .lu-cd-unit small { font-size: .72em; color: var(--lu-muted); }
  .lu-cd-unit small.unk { color: var(--warn, #a16207); }
  .lu-pg { display: inline-block; font-size: .68em; font-weight: 800; padding: .1em .5em; border-radius: 999px; color: #fff; background: var(--pgc, #64748b); }
  .lu-regs label.lu-reg1 { padding-right: .7em; }
  .lu-regs label.lu-reg1 span { font-weight: 700; color: var(--lu-muted); }
  .lu-reg1-q { font-style: normal; display: inline-flex; align-items: center; justify-content: center; width: 1.25em; height: 1.25em; border-radius: 50%; font-size: .78em; font-weight: 800; background: color-mix(in srgb, var(--lu-muted) 22%, transparent); color: var(--lu-muted); cursor: help; }
  .lu-empty-list { font-variant-numeric: tabular-nums; word-break: break-all; }

  /* ---- F. 업무 화면 개편 — 상단 바 ---- */
  .lu-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .7em; padding: .2em 0; }
  .lu-top .scope { font-size: .92em; color: var(--lu-muted); font-weight: 700; }
  .lu-top .scope b { color: var(--lu-ink); font-variant-numeric: tabular-nums; }
  .lu-export { font: inherit; font-weight: 800; font-size: .88em; min-height: 42px; padding: 0 1.1em; border-radius: 10px; border: 1.5px solid var(--lu-accent); background: color-mix(in srgb, var(--lu-accent) 10%, var(--lu-card)); color: var(--lu-accent); cursor: pointer; }
  .lu-export:hover { background: color-mix(in srgb, var(--lu-accent) 18%, var(--lu-card)); }

  /* ---- 상태 요약 바 ---- */
  .lu-stat { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5em, 1fr)); gap: .6em; padding: 1em 1.1em; }
  .lu-stat button { font: inherit; text-align: left; border-radius: 12px; border: 1.5px solid var(--lu-line); background: var(--lu-bg); cursor: pointer; padding: .7em .9em; display: flex; flex-direction: column; gap: .15em; }
  .lu-stat button[aria-pressed="true"] { border-color: var(--lu-accent); background: color-mix(in srgb, var(--lu-accent) 10%, var(--lu-bg)); }
  .lu-stat button b { font-size: 1.5em; font-weight: 800; font-variant-numeric: tabular-nums; }
  .lu-stat button span { font-size: .84em; font-weight: 700; color: var(--lu-muted); display: flex; align-items: center; gap: .35em; }
  .lu-stat .dot { width: .6em; height: .6em; border-radius: 50%; display: inline-block; flex: none; }
  .lu-stat .d-vp { background: #15803d; } .lu-stat .d-vc { background: var(--warn, #a16207); } .lu-stat .d-ef { background: var(--bad, #c2410c); } .lu-stat .d-ff { background: #6b7280; }
  .lu-stat .cap { font-size: .72em; color: var(--lu-muted); font-weight: 600; }
  .lu-hid { color: var(--lu-muted); font-size: .9em; font-weight: 600; }
  .lu-stat-cap { grid-column: 1 / -1; margin: 0 0 .1em; font-size: .83em; color: var(--lu-muted); font-weight: 600; line-height: 1.5; }

  /* ---- 도구막대 2행 + 칩 ---- */
  .lu-tool2 { display: flex; flex-wrap: wrap; gap: .6em 1em; align-items: flex-start; }
  .lu-fld { display: flex; flex-direction: column; gap: .3em; min-width: 9em; flex: 1 1 11em; }
  .lu-fld-wide { flex: 2 1 22em; }
  .lu-fld > span { font-size: .78em; font-weight: 800; color: var(--lu-muted); }
  .lu-chips { display: flex; flex-wrap: wrap; gap: .4em; align-items: center; padding-top: .2em; }
  .lu-chip { display: inline-flex; align-items: center; gap: .35em; font-size: .82em; font-weight: 700; padding: .3em .35em .3em .8em; border-radius: 999px; background: color-mix(in srgb, var(--lu-accent) 12%, var(--lu-card)); color: var(--lu-accent); border: 1px solid color-mix(in srgb, var(--lu-accent) 35%, transparent); }
  .lu-chip button { font: inherit; width: 1.4em; height: 1.4em; border-radius: 50%; border: 0; background: color-mix(in srgb, var(--lu-accent) 18%, transparent); color: inherit; cursor: pointer; line-height: 1; }
  .lu-reset { font: inherit; font-weight: 800; font-size: .82em; border: 0; background: transparent; color: var(--lu-muted); text-decoration: underline; cursor: pointer; padding: .3em .2em; }

  /* ---- 비교 플랫폼 선택 ---- */
  .lu-colsel { position: relative; }
  .lu-colsel > summary { list-style: none; cursor: pointer; font: inherit; font-weight: 800; font-size: .88em; min-height: 46px; display: inline-flex; align-items: center; padding: 0 1em; border-radius: 12px; border: 1.5px solid var(--lu-line); background: var(--lu-bg); color: var(--lu-ink); }
  .lu-colsel > summary::-webkit-details-marker { display: none; }
  .lu-colsel[open] > summary { border-color: var(--lu-accent); }
  .lu-colsel-pop { position: absolute; z-index: 5; top: calc(100% + .4em); left: 0; width: min(26em, 90vw); max-height: 60vh; overflow: auto; background: var(--lu-card); border: 1.5px solid var(--lu-line); border-radius: 14px; box-shadow: 0 16px 40px rgba(0,0,0,.18); padding: .7em; }
  .lu-colsel-pop label { display: flex; align-items: center; gap: .6em; padding: .5em .4em; border-radius: 8px; font-size: .92em; cursor: pointer; }
  .lu-colsel-pop label:hover { background: color-mix(in srgb, var(--lu-ink) 5%, transparent); }
  .lu-colsel-pop .all { font-weight: 800; border-bottom: 1px dashed var(--lu-line); margin-bottom: .3em; padding-bottom: .6em; }
  .lu-mine-btn { font: inherit; font-weight: 800; font-size: .88em; min-height: 46px; padding: 0 1.1em; border-radius: 12px; border: 1.5px solid var(--lu-line); background: var(--lu-bg); color: var(--lu-ink); cursor: pointer; }
  .lu-mine-btn[aria-pressed="true"] { border-color: var(--lu-accent); background: color-mix(in srgb, var(--lu-accent) 14%, var(--lu-bg)); color: var(--lu-accent); }
  .lu-dens { display: inline-flex; gap: 2px; padding: 2px; border-radius: 10px; background: color-mix(in srgb, var(--lu-ink) 6%, var(--lu-card)); }
  .lu-dens button { font: inherit; font-size: .82em; font-weight: 700; min-height: 38px; padding: 0 .8em; border-radius: 8px; border: 0; background: transparent; color: var(--lu-muted); cursor: pointer; }
  .lu-dens button[aria-pressed="true"] { background: var(--lu-card); color: var(--lu-ink); }

  /* ---- 근거 패널(셀 선택 시 오른쪽) ---- */
  .lu-panel-ov { position: fixed; inset: 0; background: rgba(10,10,10,.35); z-index: 59; display: none; }
  .lu-panel-ov.open { display: block; }
  .lu-panel { position: fixed; top: 0; right: 0; height: 100vh; width: min(26em, 100vw); background: var(--lu-card); color: var(--lu-ink); border-left: 1px solid var(--lu-line); box-shadow: -18px 0 40px rgba(0,0,0,.18); z-index: 60; transform: translateX(100%); transition: transform .2s ease; display: flex; flex-direction: column; }
  .lu-panel.open { transform: translateX(0); }
  .lu-panel-h { display: flex; align-items: flex-start; justify-content: space-between; gap: .8em; padding: 1.1em 1.2em .8em; border-bottom: 1px solid var(--lu-line); }
  .lu-panel-h h3 { margin: 0; font-size: 1.15em; font-weight: 800; }
  .lu-panel-h p { margin: .2em 0 0; font-size: .85em; color: var(--lu-muted); }
  .lu-panel-x { font: inherit; min-width: 36px; min-height: 36px; border-radius: 10px; border: 1.5px solid var(--lu-line); background: var(--lu-bg); color: var(--lu-ink); cursor: pointer; flex: none; }
  .lu-panel-b { padding: 1em 1.2em 1.6em; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 1.1em; }
  .lu-pf { display: flex; flex-direction: column; gap: .25em; }
  .lu-pf > span { font-size: .76em; font-weight: 800; color: var(--lu-muted); letter-spacing: .02em; }
  .lu-pf > div, .lu-pf > a { font-size: .97em; font-weight: 700; word-break: break-word; }
  .lu-pf > a { color: var(--lu-accent); text-decoration: underline; }
  .lu-pbig { font-size: 1.9em; font-weight: 800; font-variant-numeric: tabular-nums; }
  .lu-pbadge { display: inline-flex; align-items: center; gap: .4em; font-size: .85em; font-weight: 800; padding: .3em .7em; border-radius: 999px; }
  .lu-pbadge.vp { background: color-mix(in srgb, #15803d 15%, transparent); color: #15803d; }
  .lu-pbadge.vc { background: color-mix(in srgb, var(--warn, #a16207) 18%, transparent); color: var(--warn, #a16207); }
  .lu-pbadge.va { background: color-mix(in srgb, var(--lu-muted) 18%, transparent); color: var(--lu-muted); }
  .lu-pbadge.ef, .lu-pbadge.ff { background: color-mix(in srgb, var(--bad, #c2410c) 15%, transparent); color: var(--bad, #c2410c); }
  .lu-pbadge.un { background: color-mix(in srgb, var(--lu-ink) 10%, transparent); color: var(--lu-muted); }
  .lu-pconf { border: 1.5px dashed var(--warn, #a16207); border-radius: 10px; padding: .7em .8em; background: color-mix(in srgb, var(--warn, #a16207) 8%, transparent); font-size: .9em; }
  @media (max-width: 480px) { .lu-panel { width: 100vw; } }

  /* ---- 모바일 카드형 비교(≤480px) ---- */
  .lu-cards { display: flex; flex-direction: column; gap: .6em; }
  .lu-cardrow { background: var(--lu-card); border: 1px solid var(--lu-line); border-radius: 14px; padding: .9em 1em; box-shadow: inset 4px 0 0 var(--gc); }
  .lu-cardrow h5 { margin: 0 0 .5em; font-size: 1em; font-weight: 800; display: flex; align-items: center; justify-content: space-between; gap: .5em; }
  .lu-cardrow h5 small { font-weight: 600; color: var(--lu-muted); font-size: .78em; }
  .lu-cardgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(8em, 1fr)); gap: .5em; }
  .lu-cardcell { border-radius: 10px; background: color-mix(in srgb, var(--lu-ink) 4%, var(--lu-card)); padding: .5em .6em; min-height: 44px; display: flex; flex-direction: column; justify-content: center; gap: .1em; cursor: pointer; border: 0; text-align: left; font: inherit; }
  .lu-cardcell b { font-size: 1.1em; font-variant-numeric: tabular-nums; }
  .lu-cardcell small { color: var(--lu-muted); font-size: .72em; }

  /* ---- 한눈에 보기(v4): 채널 한 개 = 한 줄, 사업자 전체가 가로 한 화면 ---- */
  #app .lu { gap: 1em; }
  #app .lu-bar { gap: .6em; padding: .8em 1em; }
  #app .lu-bar .lu-in, #app .lu-more2 { min-height: 42px; }
  #app .lu-bar .lu-row { flex-wrap: wrap; } #app .lu-bar input.lu-in { flex: 1 1 16em; }
  #app .lu-more2 { font: inherit; font-weight: 700; padding: 0 1em; border: 1px solid var(--lu-line); border-radius: 4px; background: var(--lu-card); color: var(--lu-ink); cursor: pointer; }
  #app .lu-more2[aria-expanded="true"] { background: var(--lu-ink); color: var(--lu-card); }
  #app .lu-quick { display: flex; flex-wrap: wrap; gap: .4em; align-items: center; }
  #app .lu-quick span { font-size: .84em; font-weight: 700; color: var(--lu-muted); } #app .lu-quick span:not(:first-child) { margin-left: .8em; }
  #app .lu-quick button { font: inherit; font-size: .88em; font-weight: 600; min-height: 34px; padding: 0 .8em; border: 1px solid var(--lu-line); border-radius: 3px; background: var(--lu-card); color: var(--lu-ink); cursor: pointer; }
  #app .lu-quick button[aria-pressed="true"] { background: var(--lu-ink); border-color: var(--lu-ink); color: var(--lu-card); }
  #app .lu-key { display: flex; flex-wrap: wrap; gap: .3em 1.1em; align-items: center; font-size: .84em; color: var(--lu-muted); }
  #app .lu-key i { display: inline-grid; place-items: center; min-width: 2.6em; height: 1.7em; border: 1px solid var(--lu-line); font-style: normal; color: var(--lu-ink); margin-right: .4em; }
  #app .lu-key i.v { font-weight: 800; background: var(--lu-card); } #app .lu-key i.u, #app .lu-g1 td.u { background: color-mix(in srgb, var(--lu-ink) 7%, var(--lu-card)); }
  #app .lu-wrap.lu-gw { max-height: calc(100vh - 90px); }
  .lu-panel:not(.open) { box-shadow: none !important; }
  #app .lu-top { justify-content: flex-start; gap: .4em 1.2em; margin-bottom: -.4em; } #app .lu-top .lu-export { margin-left: auto; min-height: 34px; padding: 0 .8em; border: 1px solid var(--lu-line); border-radius: 4px; background: var(--lu-card); color: var(--lu-ink); font-weight: 700; }
  #app .lu-bar select.lu-in { padding: 0 .6em; } #app .lu-bar .lu-row > select.lu-in { flex: 0 1 12em; }
  #app .lu-g1 { width: 100%; min-width: calc(8.6em + var(--n) * 2.95em); table-layout: fixed; }
  #app .lu-g1 th, #app .lu-g1 td { padding: .42em .3em; font-size: .88em; line-height: 1.35; }
  #app .lu-g1 th.ch, #app .lu-g1 td.ch { width: 9.8em; min-width: 0; max-width: none; padding-left: .9em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; box-shadow: none; }
  #app .lu-g1 td.ch::after { content: none; } #app .lu-g1 td.ch:hover { text-decoration: underline; text-underline-offset: 4px; }
  #app .lu-g1 th:not(.ch), #app .lu-g1 td:not(.ch) { min-width: 0; padding-left: .1em; padding-right: .1em; }
  #app .lu-g1 thead tr.op th > div { white-space: nowrap; letter-spacing: -.03em; }
  #app .lu-g1 thead th { font-size: .8em; border-bottom: 1px solid var(--lu-ink); vertical-align: top; }
  #app .lu-g1 thead tr.pg th { top: 0; height: 28px; padding: 0 .3em; vertical-align: middle; border-bottom: 1px solid var(--lu-line); color: var(--lu-muted); }
  #app .lu-g1 thead tr.op th { top: 28px; vertical-align: middle; }
  #app .lu-g1 thead th.ch { top: 0; vertical-align: middle; }
  #app .lu-g1 .g0 { border-left: 2px solid color-mix(in srgb, var(--lu-ink) 30%, var(--lu-line)); } #app .lu-g1 .gl:not(.g0) { border-left: 0; }
  #app .lu-g1 th small { display: block; font-weight: 500; color: var(--lu-muted); font-size: .92em; }
  #app .lu-g1 th small.ok { color: #15803d; } #app .lu-g1 th small.no { color: var(--lu-muted); }
  #app .lu-g1 th select { font: inherit; font-weight: 600; font-size: .92em; width: 100%; max-width: 5.4em; min-height: 24px; padding: 0; border: 1px solid var(--lu-line); border-radius: 3px; background: var(--lu-card); color: var(--lu-ink); }
  #app .lu-g1 td.no { font-weight: 800; } #app .lu-g1 td.no.u { font-weight: 500; }
  #app .lu-g1 td.na { opacity: .5; font-weight: 400; }
  #app .lu-g1 tr.gh td { position: static; text-align: left; background: color-mix(in srgb, var(--lu-ink) 4%, var(--lu-card)); padding: .5em .9em; font-weight: 800; }
  #app .lu-g1 tr.gh.first { display: none; } #app .lu-g1 thead th.ch { color: var(--lu-ink) !important; font-size: .88em !important; font-weight: 800 !important; padding-left: .8em; white-space: normal; word-break: keep-all; line-height: 1.3; }
  #app .lu-g1 tr.gh span { position: sticky; left: .9em; } #app .lu-g1 tr.gh small { font-weight: 500; color: var(--lu-muted); margin-left: .4em; }
  #app .lu-g1 tbody tr:nth-child(even) td:not(.u) { background: var(--lu-card); } #app .lu-g1 tbody tr.gh td { background: color-mix(in srgb, var(--lu-ink) 4%, var(--lu-card)) !important; }
  #app .lu-g1 tbody tr:not(.gh):hover td { background: color-mix(in srgb, var(--c2, #2563eb) 9%, var(--lu-card)); }
  #app .lu-g1 tr.me td { background: color-mix(in srgb, #b08d57 14%, var(--lu-card)) !important; }
  #app .lu-leg { border-top: 0; padding-top: 0; margin: 0; }
  #app .lu-g1 th .opn { display: block; width: 100%; padding: 0; border: 0; background: none; font: inherit; color: inherit; white-space: nowrap; letter-spacing: -.03em; cursor: pointer; } #app .lu-g1 th .opn:hover { text-decoration: underline; text-underline-offset: 3px; }
  /* 채널별 송출 플랫폼 */
  #app .lu-quick[hidden] { display: none; }
  .lu-casth { margin: 0 0 .1em; font-size: 1.35em; } .lu-casth small { font-size: .62em; font-weight: 500; color: var(--lu-muted); margin-left: .6em; } .lu-castsum { margin: 0 0 .7em; color: var(--lu-muted); } .lu-castsum b { color: var(--lu-ink); }
  .lu-castg { margin-top: .9em; } .lu-castg h4 { margin: 0; padding-bottom: .3em; font-size: .92em; font-weight: 800; color: var(--lu-muted); border-bottom: 1px solid var(--lu-ink); } .lu-castg h4 small { margin-left: .6em; font-weight: 500; }
  .lu-castr { display: grid; grid-template-columns: 9em 5em minmax(8em, 15em) minmax(0, 1fr); gap: 0 .9em; align-items: baseline; padding: .42em .2em; border-bottom: 1px solid var(--lu-line); } .lu-castr.u { background: color-mix(in srgb, var(--lu-ink) 6%, transparent); }
  .lu-castr .no { font-weight: 800; font-variant-numeric: tabular-nums; } .lu-castr .w { color: var(--lu-muted); font-size: .92em; } .lu-castr .q { color: var(--lu-muted); } .lu-castr small { grid-column: 2 / -1; color: #b45309; font-size: .82em; }
  .lu-castoff { display: flex; flex-wrap: wrap; gap: .4em; padding-top: .6em; } .lu-castoff > span { padding: .25em .7em; border: 1px dashed var(--lu-line); border-radius: 3px; color: var(--lu-muted); font-weight: 600; font-size: .92em; } .lu-castoff small { font-weight: 500; }
  @media (max-width: 720px) { .lu-castr { grid-template-columns: 7.4em 3.8em minmax(0, 1fr); gap: 0 .6em; } .lu-castr .w { grid-column: 2 / -1; } .lu-castr .w:empty { display: none; } }
  /* 상품 구성 */
  .lu-pcards { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5em, 1fr)); gap: .6em; }
  .lu-pcard { display: flex; flex-direction: column; align-items: flex-start; gap: .1em; font: inherit; text-align: left; padding: .8em 1em; border: 1px solid var(--lu-line); border-radius: 4px; background: var(--lu-card); color: var(--lu-ink); cursor: pointer; } .lu-pcard span { font-weight: 700; } .lu-pcard b { font-size: 1.5em; font-weight: 800; } .lu-pcard small { color: var(--lu-muted); font-size: .82em; } .lu-pcard[aria-pressed="true"] { border-color: var(--lu-ink); box-shadow: inset 0 3px 0 var(--lu-ink); }
  .lu-prow { display: grid; grid-template-columns: 8.5em minmax(0, 1fr); gap: 1em; padding: .4em 0; border-top: 1px solid var(--lu-line); } .lu-prow .g { font-weight: 700; font-size: .92em; padding-top: .35em; } .lu-prow .g small { display: block; font-weight: 500; color: var(--lu-muted); }
  .lu-pch { display: grid; grid-template-columns: repeat(auto-fill, minmax(11.5em, 1fr)); column-gap: 1em; } #app .lu-pch .lu-chn { border-bottom: 0; grid-template-columns: 2.6em minmax(0, 1fr); padding: .28em .2em; }
  @media (max-width: 720px) { .lu-pcards { grid-template-columns: 1fr 1fr; } .lu-prow { grid-template-columns: minmax(0, 1fr); gap: .2em; } .lu-prow .g small { display: inline; margin-left: .4em; } .lu-pch { grid-template-columns: 1fr 1fr; } }
  /* 변경 이력 */
  .lu-plan { font-size: .62em; font-weight: 800; color: #b45309; margin-left: .25em; line-height: 1; } .lu-pconf.plan { background: color-mix(in srgb, #2563eb 9%, transparent); color: inherit; border-color: transparent; }
  .lu-hr { display: grid; grid-template-columns: 5.6em minmax(8em, 13em) minmax(8em, 12em) minmax(0, 1fr) auto; gap: .1em .8em; align-items: baseline; padding: .45em .2em; border-top: 1px solid var(--lu-line); }
  .lu-hr .k { font-size: .82em; font-weight: 800; color: var(--lu-muted); } .lu-hr .k-add { color: #15803d; } .lu-hr .k-end { color: #b91c1c; } .lu-hr .k-move { color: #2563eb; }
  .lu-hr .n { font: inherit; font-weight: 700; padding: 0; border: 0; background: none; color: inherit; text-align: left; } .lu-hr button.n { cursor: pointer; } .lu-hr button.n:hover { text-decoration: underline; text-underline-offset: 3px; }
  .lu-hr .m { font-weight: 800; font-variant-numeric: tabular-nums; } .lu-hr em { font-style: normal; font-size: .82em; color: #b45309; } .lu-hr .w { color: var(--lu-muted); font-size: .92em; }
  .lu-hr .s { font-size: .84em; color: var(--lu-muted); max-width: 13em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .lu-hr .s a { color: inherit; text-underline-offset: 3px; } .lu-hr small { grid-column: 2 / -1; color: var(--lu-muted); font-size: .82em; }
  .lu-hs { display: grid; grid-template-columns: 6.5em 9em minmax(0, 1fr) auto; gap: .8em; padding: .45em .2em; border-top: 1px solid var(--lu-line); } .lu-hs .c { font-weight: 800; } .lu-hs span:first-child { white-space: nowrap; }
  .lu-hb { margin-top: 1em; } .lu-hb h4 { margin: 0 0 .3em; font-size: 1em; } .lu-hb time { font-size: .82em; font-weight: 700; color: var(--lu-muted); } .lu-hb .lu-hd { border-top: 1px solid var(--lu-line); padding: .4em 0; } .lu-hb .lu-hr { display: flex; flex-wrap: wrap; border: 0; padding: .1em 0; } .lu-hb .lu-hr small { flex: 1 0 100%; }
  @media (max-width: 720px) { .lu-hr { grid-template-columns: 4.6em minmax(0, 1fr) auto; } .lu-hr .w { grid-column: 2 / 3; } .lu-hr .s { max-width: 7em; } .lu-hs { grid-template-columns: max-content minmax(0, 1fr) auto; } .lu-hs span:nth-child(3) { grid-column: 1 / 3; } }
  /* 플랫폼별 채널: 번호와 채널명이 위에서 아래로 */
  #app .lu-opsel { display: none; }
  #app .lu-ops { display: flex; flex-wrap: wrap; gap: .5em 1.4em; }
  #app .lu-bar .lu-row > .lu-seg { padding: 3px; } #app .lu-bar .lu-row > .lu-seg button { min-height: 36px; }
  #app .lu-sec { padding: .8em 1em .9em; } #app .lu-sec h4 { margin: 0 0 .4em; font-size: 1em; font-weight: 800; } #app .lu-sec h4 small { margin-left: .5em; font-weight: 500; color: var(--lu-muted); }
  #app .lu-chs { columns: 4 13em; column-gap: 1.4em; }
  #app .lu-chn { display: grid; grid-template-columns: 3em minmax(0, 1fr) auto; gap: .6em; align-items: baseline; width: 100%; break-inside: avoid; padding: .36em .3em; border: 0; border-bottom: 1px solid var(--lu-line); background: none; font: inherit; color: var(--lu-ink); text-align: left; cursor: pointer; }
  #app .lu-chn b { text-align: right; white-space: nowrap; font-weight: 800; font-variant-numeric: tabular-nums; } #app .lu-chn span { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } #app .lu-chn em { font-style: normal; color: #b45309; }
  #app .lu-chn small { font-size: .74em; color: var(--lu-muted); max-width: 6.5em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #app .lu-chn.u { background: color-mix(in srgb, var(--lu-ink) 7%, var(--lu-card)); } #app .lu-chn.u b { font-weight: 500; }
  #app .lu-chn:hover { background: color-mix(in srgb, #2563eb 9%, var(--lu-card)); } #app .lu-chn.me { background: color-mix(in srgb, #b08d57 14%, var(--lu-card)); }
  #app .lu-rgl { grid-template-columns: minmax(0, 1fr) auto; }
  @media (max-width: 720px) {
    #app .lu-bar input.lu-in { flex: 1 1 100%; } #app .lu-bar .lu-row > select.lu-in { flex: 1 1 28%; font-size: .92em; } #app .lu-quick { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; } #app .lu-quick > * { flex: none; }
    #app .lu-g1 th.ch, #app .lu-g1 td.ch { width: 8.4em; padding-left: .7em; }
    #app .lu-g1 { min-width: calc(7.4em + var(--n) * 3.3em); }
    #app .lu-ops { display: none; } #app select.lu-in.lu-opsel { display: block; width: 100%; }
    #app .lu-sec { padding: .7em .7em .8em; } #app .lu-chs { columns: 2; column-gap: .8em; } #app .lu-chn { grid-template-columns: 2.7em minmax(0, 1fr); gap: .45em; font-size: .92em; padding: .5em .1em; } #app .lu-chn small { display: none; }
    #app .lu-bar .lu-seg + input.lu-in { flex: 1 1 8em; padding: 0 .7em; }
    #app .lu-key { order: 3; flex: 1 0 100%; gap: .3em .8em; font-size: .78em; flex-wrap: nowrap; white-space: nowrap; } #app .lu-key i { min-width: 2.2em; } #app .lu-key .pct { display: none; }
    #lineupTab > .sec > div:first-child > .muted { display: none; }
    #app .lu > .lu-seg { display: flex; flex-wrap: nowrap; overflow-x: auto; width: 100%; scrollbar-width: none; } #app .lu > .lu-seg button { flex: none; }
    #app .lu-wrap.lu-gw { max-height: calc(100vh - 190px); }
  }
  `;
  function addStyle() { if (document.getElementById('lu-style')) return; const s = el('style'); s.id = 'lu-style'; s.textContent = CSS; document.head.appendChild(s); }
  const tlabel = (p) => p.kind === '케이블' ? p.type : p.kind;
  // 사업자 구분 — 케이블은 MSO(복수 방송구역을 거느린 5개사)와 개별SO로 나눈다
  const MSO = ['LG헬로비전', 'SK브로드밴드', '딜라이브', 'CMB', 'HCN'];
  const GORDER_PG = ['IPTV', 'MSO', '개별SO', '위성'];
  const platGroup = (p) => p.kind === 'IPTV' ? 'IPTV' : p.kind === '위성' ? '위성' : (MSO.includes(p.op) ? 'MSO' : '개별SO');
  const PGC = { 'IPTV': '#2563eb', 'MSO': '#7c3aed', '개별SO': '#0d9488', '위성': '#d97706' };
  const tbadge = (p) => { const b = el('span', 'tb', tlabel(p)); b.style.setProperty('--tc', TC[tlabel(p)] || '#64748b'); return b; };
  // 표 머리글용 짧은 이름(전체 이름은 마우스를 올리면 나온다)
  const SHORT_OP = { 'SK브로드밴드': 'SKB', 'LG유플러스': 'LGU+', 'KT스카이라이프': '스카이', 'LG헬로비전': '헬로', 'CCS충북방송': 'CCS', 'NIB남인천방송': '남인천', 'KCTV제주방송': '제주', 'KCTV광주방송': '광주', '아름방송(ABN)': '아름', 'JCN울산중앙방송': '울산', 'KCN금강방송': '금강', '서경방송': '서경', '푸른방송': '푸른' };
  const shortOp = (o) => SHORT_OP[o] || o;
  const shortReg = (r) => (r || '').replace(/방송$/, '');
  const numv = (v) => { if (!v) return 1e9; const m = String(v[0]).match(/^(\d+)(?:-(\d+))?/); return m ? +m[1] + (m[2] ? +m[2] / 100 : 0) : 1e9; };

  function groupsOf(D) { // 운영사·유형별 세트 묶음
    const g = []; const map = {};
    D.plats.forEach((p, i) => { const k = p.op + '|' + tlabel(p); if (!map[k]) { map[k] = { key: k, op: p.op, p, type: tlabel(p), kind: p.kind, idx: [] }; g.push(map[k]); } map[k].idx.push(i); });
    const order = { 'IPTV': 0, '위성': 1, '디지털': 2, '8VSB': 3, 'IP': 4 };
    // 열 순서: 사업자 구분(IPTV → MSO → 개별SO → 위성) → 상품 유형 → 사업자명
    const pgo = (x) => GORDER_PG.indexOf(platGroup(x.p));
    return g.sort((a, b) => pgo(a) - pgo(b) || order[a.type] - order[b.type] || a.op.localeCompare(b.op, 'ko'));
  }
  const pick = (D, gr, state) => { if (gr.idx.length === 1) return gr.idx[0]; const r = state.reg[gr.op]; const f = gr.idx.find((i) => D.plats[i].region === r); return f != null ? f : gr.idx[0]; };

  const sp = (s) => String(s || '').replace(/^(B tv |tv |지니 TV |U\+tv |iTV |UHD |헬로tv )/i, '').trim();
  const prodOf = (p, v) => (v && p && p.prods && v[1] >= 0 && p.prods[v[1]]) ? sp(p.prods[v[1]]) : '';
  // 상품 단계: v[1] === -1 → 상품 미확인(최저 상품 포함 여부를 원문에서 특정하지 못함, 추정 금지)
  //           v[1] === 0  → 최저 상품에 포함되는 것까지 확인됨
  //           v[1]  >  0  → 해당 색인 상품부터 포함(prods[v[1]])
  const tierKind = (v) => !v ? 'none' : (v[1] === -1 ? 'unk' : (v[1] === 0 ? 'base' : 'higher'));
  const tierText = (p, v) => { const k = tierKind(v); if (k === 'unk') return '상품 미확인 — 어느 상품부터 포함되는지 원문 미확인'; if (k === 'base') return '최저 상품에 포함'; if (k === 'higher') return (prodOf(p, v) || ('상품 ' + (v[1] + 1) + '단계')) + '부터 포함'; return ''; };

  // ---- E. 근거 레코드 어댑터 ----
  // 지시문 E의 필드 목록으로 정규화한다. evidence에 실제로 있는 값만 옮기고,
  // 갖고 있지 않은 근거(파일 해시, 인쇄 쪽수, 원문 발췌 좌표 등)는 null로 둔다.
  // 플랫폼 단위 원문 대조 결과(verified/verifiedSrc) 조회용 — 매번 배열을 훑지 않도록 Set으로 캐시
  let VSET = null;
  function verifiedSet(D, platIdx) {
    if (!VSET) {
      VSET = {};
      Object.keys(D.verified || {}).forEach((k) => { VSET[k] = new Set(D.verified[k]); });
    }
    return VSET[platIdx] || null;
  }
  function evRecord(D, platIdx, chan, v) {
    const p = D.plats[platIdx] || {};
    const raw = (D.evidence && D.evidence[platIdx + '|' + chan.n]) || null;
    // 셀 단위 예외 기록이 우선, 없으면 플랫폼 단위 원문 대조 결과를 본다
    const vs = verifiedSet(D, platIdx);
    const vsrc = (D.verifiedSrc && D.verifiedSrc[platIdx]) || null;
    const byList = !raw && v && vs && vs.has(chan.n) ? vsrc : null;
    const status = raw ? raw.status : (byList ? 'verified_present' : (v ? 'present_unverified' : 'unknown'));
    if (byList) {
      return {
        operatorId: p.op || null, serviceType: tlabel(p) || null, regionId: p.region || null,
        audienceType: null, channelId: chan.n, canonicalName: chan.n, rawName: chan.n,
        channelNumber: String(v[0]),
        quality: null,
        productIds: tierKind(v) === 'unk' ? null : [v[1]],
        paidOption: null, regionalCondition: null, status,
        sourceId: byList.sourceId || null, sourceUrl: /^https?:\/\//.test(byList.sourceUrl || '') ? byList.sourceUrl : null,
        sourceFileHash: byList.sourceFileHash || null,
        pdfPage: (byList.pdfPages || []).join(', ') || null,
        printedPage: null, tableLabel: byList.tableLabel || null, sourceQuote: null,
        effectiveDate: byList.effectiveDate || null, publishedDate: null,
        collectedAt: p.date || null, verifiedAt: byList.verifiedAt || null,
        extractionMethod: byList.extractionMethod || null,
        reviewNote: byList.scopeLabel || null, conflictWith: null,
      };
    }
    return {
      operatorId: p.op || null,
      serviceType: tlabel(p) || null,
      regionId: p.region || null,
      audienceType: null, // 원문에서 가정용/사업장용 구분 근거를 확보하지 못함 — 지어내지 않음
      channelId: chan.n, // 정규 채널 ID 체계가 없어 채널명을 키로 사용(별칭은 chan.al 참고)
      canonicalName: chan.n,
      rawName: chan.n,
      channelNumber: v ? String(v[0]) : null,
      quality: /HD|UHD|SD/.test(chan.n) ? (chan.n.match(/UHD|HD|SD/) || [null])[0] : null,
      productIds: v ? (tierKind(v) === 'unk' ? null : [v[1]]) : null,
      paidOption: null,
      regionalCondition: (raw && raw.regionalCondition) || null,
      status,
      sourceId: (raw && raw.sourceId) || null,
      sourceUrl: (raw && raw.sourceUrl) || null,
      sourceFileHash: null, // 검증대장.json에 파일 단위 SHA-256은 있으나 셀 단위로 연결된 값은 없음
      pdfPage: (raw && raw.pdfPage) || null,
      printedPage: null, // 인쇄 쪽번호는 PDF 뷰어 쪽수와 다를 수 있어 별도 확인 전 비워둠
      tableLabel: (raw && raw.tableLabel) || null,
      sourceQuote: null,
      effectiveDate: (raw && raw.effectiveDate) || null,
      publishedDate: null,
      collectedAt: (raw && raw.collectedAt) || p.date || null,
      verifiedAt: (raw && raw.verifiedAt) || null,
      extractionMethod: (raw && raw.extractionMethod) || null,
      reviewNote: (raw && raw.reviewNote) || null,
      conflictWith: (raw && raw.conflictWith) || null,
    };
  }
  const STATUS_META = {
    verified_present: { label: '확인완료', short: '확인됨', icon: '✓', cls: 'vp' },
    source_conflict: { label: '자료 충돌', short: '충돌', icon: '⚠', cls: 'vc' },
    verified_absent: { label: '미편성 확인', short: '미편성', icon: '○', cls: 'va' },
    extraction_failed: { label: '인식 필요', short: '인식필요', icon: '!', cls: 'ef' },
    fetch_failed: { label: '수집 실패', short: '수집실패', icon: '×', cls: 'ff' },
    present_unverified: { label: '값 있음 · 원문 미검증', short: '', icon: '', cls: 'un' },
    // '미확인'이라는 단어만 셀에 그대로 찍으면 "미편성"과 헷갈린다는 피드백이 있어
    // 표 안에서는 대시(─)로만 보여주고, 실제 뜻("아직 원문 대조를 못 했다 — 없는 게 확정된 게 아니다")은
    // 툴팁(aria-label/title)과 범례에서 풀어서 설명한다.
    unknown: { label: '미확인 — 원문 대조 전', short: '─', icon: '', cls: 'un' },
  };
  function statusCounts(D) {
    const c = { verified_present: 0, source_conflict: 0, extraction_failed: 0, fetch_failed: 0 };
    Object.values(D.evidence || {}).forEach((e) => { if (c[e.status] !== undefined) c[e.status]++; });
    // 플랫폼 단위 원문 대조로 확인된 셀도 함께 센다(셀 단위 예외 기록과 중복되지 않게 제외)
    Object.keys(D.verified || {}).forEach((pi) => {
      (D.verified[pi] || []).forEach((n) => { if (!(D.evidence || {})[pi + '|' + n]) c.verified_present++; });
    });
    return c;
  }
  // 특정 검증상태를 가진 (채널명) 집합 — 상태 요약 바 클릭 시 행 필터용
  function namesWithStatus(D, status) {
    const s = new Set();
    Object.entries(D.evidence || {}).forEach(([k, e]) => { if (e.status === status) s.add(k.split('|').slice(1).join('|')); });
    if (status === 'verified_present') {
      Object.keys(D.verified || {}).forEach((pi) => (D.verified[pi] || []).forEach((n) => s.add(n)));
    }
    return s;
  }

  // 채널 하나가 어디에 송출되는지 — 사업자군(IPTV→MSO→개별SO→위성) 순으로,
  // 송출되는 곳만, 한 사업자·구역을 한 줄로 묶어 디지털/8VSB/IP 번호를 나란히 보여준다.
  const CT = ['디지털', '8VSB', 'IP'];
  function showDialog(title, bodyEl) {
    let dlg = document.getElementById('lu-dialog');
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.id = 'lu-dialog'; dlg.className = 'lu-dialog';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    }
    dlg.replaceChildren();
    const head = el('div', 'lu-dialog-h'); head.append(el('h3', '', title));
    const x = el('button', 'lu-dialog-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', () => dlg.close());
    head.append(x);
    dlg.append(head, bodyEl);
    dlg.showModal();
  }

  function openChannelDetail(D, c) { const b = el('div', 'lu-dialog-body'); b.append(castBody(D, c)); const hl = hist(D).filter((h) => h.ch === c.n); if (hl.length) b.append(histBlock(D, hl)); showDialog(c.n, b); }

  // ---- 근거 패널(셀 선택 시 오른쪽) ----
  let panelTrigger = null;
  function getPanelEls() {
    let ov = document.getElementById('lu-panel-ov'), pn = document.getElementById('lu-panel');
    if (!pn) {
      ov = el('div', 'lu-panel-ov'); ov.id = 'lu-panel-ov';
      pn = el('div', 'lu-panel'); pn.id = 'lu-panel'; pn.setAttribute('role', 'dialog'); pn.setAttribute('aria-modal', 'false'); pn.setAttribute('aria-label', '채널 근거 정보');
      document.body.append(ov, pn);
      ov.addEventListener('click', closePanel);
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pn.classList.contains('open')) closePanel(); });
    }
    return { ov, pn };
  }
  function closePanel() {
    const { ov, pn } = getPanelEls();
    pn.classList.remove('open'); ov.classList.remove('open');
    if (panelTrigger && panelTrigger.isConnected) panelTrigger.focus();
    panelTrigger = null;
  }
  function row(label, val) { const d = el('div', 'lu-pf'); d.append(el('span', '', label)); const v = el('div', '', val == null ? '—' : val); d.append(v); return d; }
  function openCellPanel(D, platIdx, c, v, triggerEl) {
    panelTrigger = triggerEl || null;
    const { ov, pn } = getPanelEls();
    const p = D.plats[platIdx]; const r = evRecord(D, platIdx, c, v); const meta = STATUS_META[r.status] || STATUS_META.unknown;
    pn.replaceChildren();
    const head = el('div', 'lu-panel-h');
    const htxt = el('div'); htxt.append(el('h3', '', c.n), el('p', '', p.op + ' · ' + tlabel(p) + (p.region ? ' · ' + p.region : '')));
    head.append(htxt);
    const x = el('button', 'lu-panel-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', '근거 패널 닫기'); x.addEventListener('click', closePanel);
    head.append(x); pn.append(head);
    const body = el('div', 'lu-panel-b');
    const cur = el('div', 'lu-pf'); cur.append(el('span', '', '현재 값'));
    const curBox = el('div'); curBox.append(el('span', 'lu-pbig', v ? v[0] + '번' : '미확인'));
    curBox.append(document.createTextNode(' ')); const bd = el('span', 'lu-pbadge ' + meta.cls); bd.append((meta.icon ? meta.icon + ' ' : '') + meta.label); curBox.append(bd);
    cur.append(curBox); body.append(cur);
    const pl = planned(D, platIdx, c.n); if (pl) body.append(el('div', 'lu-pconf plan', planText(pl)));
    body.append(row('상품 조건', v ? tierText(p, v) : '편성되지 않음(또는 미확인)'));
    body.append(row('지역 조건', r.regionalCondition || (p.region ? p.region + ' 기준 대표값' : '지역 구분 없음 / 추가 확인 없음')));
    if (r.conflictWith) { const cf = el('div', 'lu-pconf'); cf.append('⚠ 충돌 값: ' + r.conflictWith); body.append(cf); }
    body.append(row('원문 자료', r.sourceId ? r.sourceId + (r.pdfPage ? ' · ' + r.pdfPage + '쪽' : '') : '연결된 원문 없음(원문 전수 대조 전)'));
    if (r.sourceUrl) { const a = el('div', 'lu-pf'); a.append(el('span', '', '원문 링크')); const l = el('a', '', '공식 자료 열기 ↗'); l.href = r.sourceUrl; l.target = '_blank'; l.rel = 'noopener'; a.append(l); body.append(a); }
    if (r.tableLabel) body.append(row('표 명칭', r.tableLabel));
    body.append(row('시행일 / 확인일', [r.effectiveDate ? '시행 ' + r.effectiveDate : null, r.verifiedAt ? '검수 ' + r.verifiedAt : (r.collectedAt ? '수집 ' + r.collectedAt : null)].filter(Boolean).join(' · ') || null));
    if (r.extractionMethod) body.append(row('추출 방식', r.extractionMethod));
    if (r.reviewNote) body.append(row('검수 메모', r.reviewNote));
    const hl = hist(D).filter((h) => h.ch === c.n && h.state !== 'planned' && (h.plats || []).includes(platIdx)); if (hl.length) body.append(histBlock(D, hl.map((h) => Object.assign({}, h, { plats: [platIdx] }))));
    body.append(row('별칭', c.al || null));
    pn.append(body);
    ov.classList.add('open'); pn.classList.add('open');
    x.focus();
  }

  function meCards(D) {
    const G = groupsOf(D);
    const mine = D.chans.filter((c) => ME.test(c.n)).sort((a, b) => (/English/i.test(a.n) ? 1 : 0) - (/English/i.test(b.n) ? 1 : 0));
    const card = el('div', 'lu-card lu-mesum');
    const h = el('div', 'lu-mesum-h'); h.append(el('h3', '', '재능방송 채널 번호'), el('span', '', '구역별로 다르면 가장 많은 번호를 표시 · ▸ 구역별 보기')); card.append(h);
    const wrap = el('div', 'lu-wrap2'); const t = el('table', 'lu-mt'); const hr = el('tr'); hr.append(el('th', '', '라인업'));
    mine.forEach((c) => hr.append(el('th', '', c.n.replace(/^JEI\s*/, '')))); const th = el('thead'); th.append(hr); t.append(th);
    const tb = el('tbody');
    G.forEach((gr) => {
      const tr = el('tr'); const td0 = el('td', 'lw'); td0.append(tbadge(gr.p), document.createTextNode(' ' + gr.op)); const pl = gr.idx.map((i) => D.plats[i]); const dt = pl.map((x) => x.date || '').sort().pop(); const srcK = pl.some((x) => /약관/.test(x.src || '')) ? '이용약관' : '홈페이지';
      td0.append(el('small', '', [gr.idx.length > 1 ? '방송구역 ' + gr.idx.length + '곳' : '', srcK + (dt ? ' · ' + dt.slice(2).replace(/-/g, '.') : '')].filter(Boolean).join(' · '))); tr.append(td0);
      const details = [];
      mine.forEach((c) => {
        const vals = gr.idx.map((i) => ({ i, v: c.c[i] })).filter((x) => x.v);
        const td = el('td', 'n');
        if (!vals.length) { td.classList.add('na'); td.textContent = '—'; tr.append(td); return; }
        const cnt = {}; vals.forEach((x) => { cnt[x.v[0]] = (cnt[x.v[0]] || 0) + 1; });
        const mode = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
        td.append(el('b', '', mode));
        const mv = vals.find((x) => x.v[0] === mode); const pn2 = mv ? prodOf(D.plats[mv.i], mv.v) : '';
        if (pn2) td.append(el('em', 'lu-prod', pn2 + (mv.v[1] > 0 ? '부터' : ' 포함')));
        if (gr.idx.length > 1) {
          const diff = vals.filter((x) => x.v[0] !== mode).length, miss = gr.idx.length - vals.length;
          if (diff || miss) td.append(el('small', '', [diff ? '다름 ' + diff : '', miss ? '없음 ' + miss : ''].filter(Boolean).join(' · ')));
          else td.append(el('small', '', '전 구역'));
          details.push({ c, vals, mode });
        }
        tr.append(td);
      });
      tb.append(tr);
      if (details.some((d) => d.vals.some((x) => x.v[0] !== d.mode) || d.vals.length < gr.idx.length)) {
        const dr = el('tr', 'det'); const dd = el('td'); dd.colSpan = mine.length + 1;
        const det = el('details'); det.append(el('summary', '', '구역별 번호 보기'));
        const grid = el('div', 'lu-detg');
        gr.idx.forEach((i) => { const box = el('div'); box.append(el('span', '', shortReg(D.plats[i].region))); mine.forEach((c) => { const v = c.c[i]; const m = details.find((d) => d.c === c); box.append(el('b', v && m && v[0] !== m.mode ? 'df' : (v ? '' : 'na'), v ? v[0] : '—')); }); grid.append(box); });
        det.append(grid); dd.append(det); dr.append(dd); tb.append(dr);
      }
    });
    t.append(tb); wrap.append(t); card.append(wrap);
    return card;
  }

  function regionPickers(D, G, state, rerender, onlyOps) {
    const wrap = el('div', 'lu-regs');
    // 방송구역이 여럿인 사업자는 고를 수 있게, 한 구역만 수집한 곳(LG헬로비전 등)은
    // 선택지 없이 그 구역을 밝혀 둔다 — 조용히 빠지면 누락처럼 보인다
    let ops = [...new Set(G.filter((g) => g.idx.length > 1).map((g) => g.op))];
    if (onlyOps) ops = ops.filter((op) => onlyOps.has(op));
    let single = [...new Set(G.filter((g) => g.idx.length === 1 && g.kind === '케이블'
      && D.plats[g.idx[0]].region && D.plats[g.idx[0]].region !== 'SO 공통').map((g) => g.op))]
      .filter((op) => !ops.includes(op));
    if (onlyOps) single = single.filter((op) => onlyOps.has(op));
    ops.forEach((op) => {
      const regs = [...new Set(D.plats.filter((p) => p.op === op && p.kind === '케이블' && p.region && p.region !== 'SO 공통').map((p) => p.region))];
      const lab = el('label'); lab.append(op);
      const s = el('select'); regs.forEach((r) => s.append(new Option(r, r))); s.value = state.reg[op] || regs[0];
      s.addEventListener('change', () => { state.reg[op] = s.value; rerender(); });
      lab.append(s); wrap.append(lab);
    });
    single.forEach((op) => {
      const p = D.plats.find((x) => x.op === op && x.kind === '케이블' && x.region);
      if (!p) return;
      const lab = el('label', 'lu-reg1'); lab.append(op);
      const s = el('span', '', p.region + ' 기준');
      s.title = op + '은(는) 방송구역별 채널표가 공개되지 않아 ' + p.region + ' 구역 하나만 수집했습니다. 다른 구역은 번호가 다를 수 있습니다.';
      lab.append(s, el('i', 'lu-reg1-q', '?')); wrap.append(lab);
    });
    return wrap;
  }

  // 비교 플랫폼 선택(기본 3~5개 열 + 전체 보기)
  function colSelector(D, G, state, rerender) {
    const det = el('details', 'lu-colsel'); det.open = Boolean(state.colOpen);
    det.addEventListener('toggle', () => { state.colOpen = det.open; });
    const shown = state.allCols ? G.length : Math.min(G.length, (state.cols || []).length || 0);
    const sum = el('summary', '', `비교 플랫폼 선택 (${state.allCols ? G.length : shown}/${G.length})`);
    det.append(sum);
    const pop = el('div', 'lu-colsel-pop');
    const allLab = el('label', 'all'); const allCb = el('input'); allCb.type = 'checkbox'; allCb.checked = Boolean(state.allCols);
    allCb.addEventListener('change', () => { state.allCols = allCb.checked; rerender(); });
    allLab.append(allCb, document.createTextNode(' 전체 보기 (' + G.length + '개)')); pop.append(allLab);
    G.forEach((g) => {
      const lab = el('label'); const cb = el('input'); cb.type = 'checkbox';
      cb.checked = state.allCols || (state.cols || []).includes(g.key);
      cb.disabled = Boolean(state.allCols);
      cb.addEventListener('change', () => {
        const set = new Set(state.cols || []);
        if (cb.checked) set.add(g.key); else set.delete(g.key);
        state.cols = [...set]; rerender();
      });
      const txt = el('span'); txt.append(tbadge(g.p), document.createTextNode(' ' + g.op + (g.idx.length > 1 ? ' (' + g.idx.length + '구역)' : '')));
      lab.append(cb, txt); pop.append(lab);
    });
    det.append(pop);
    return det;
  }

  function chipsBar(state, rerender, cols, G) {
    const wrap = el('div', 'lu-chips');
    const items = [];
    if (state.q) items.push(['검색 "' + state.q + '"', () => { state.q = ''; }]);
    if (state.pg) items.push(['사업자 ' + state.pg, () => { state.pg = ''; state.cols = null; }]);
    if (state.k) items.push(['케이블 ' + state.k, () => { state.k = ''; state.cols = null; }]);
    if (state.g) items.push(['장르 ' + state.g, () => { state.g = ''; }]);
    if (state.pf) items.push([state.pf === 'known' ? '상품 단계 확인됨만' : '상품 미확인만', () => { state.pf = ''; }]);
    if (state.vf) items.push(['검증상태 ' + (STATUS_META[state.vf] || {}).label, () => { state.vf = ''; }]);
    if (!state.allCols && cols && G && cols.length < G.length) items.push(['비교 ' + cols.length + '개 열', () => { state.allCols = true; }]);
    if (!items.length) return null;
    items.forEach(([label, clear]) => {
      const c = el('span', 'lu-chip'); c.append(document.createTextNode(label));
      const x = el('button', '', '✕'); x.type = 'button'; x.setAttribute('aria-label', label + ' 조건 해제'); x.addEventListener('click', () => { clear(); rerender(); });
      c.append(x); wrap.append(c);
    });
    const reset = el('button', 'lu-reset', '전체 초기화'); reset.type = 'button';
    reset.addEventListener('click', () => { state.q = ''; state.k = ''; state.pg = ''; state.g = ''; state.pf = ''; state.vf = ''; state.allCols = false; state.cols = null; rerender(); });
    wrap.append(reset);
    return wrap;
  }

  function statusBar(D, state, rerender) {
    const counts = statusCounts(D);
    const checked = Object.values(counts).reduce((a, b) => a + b, 0);
    const platDone = Object.keys(D.verified || {}).length;
    const platAll = D.plats.length;
    const card = el('div', 'lu-card lu-stat'); card.setAttribute('role', 'group'); card.setAttribute('aria-label', '검증 상태 요약 — 클릭하면 해당 상태로 걸러 봅니다');
    card.append(el('p', 'lu-stat-cap', `라인업 ${platAll}개 가운데 ${platDone}개를 각사 이용약관 원문(PDF)과 번호 단위로 대조했고, 그 결과 ${checked.toLocaleString()}칸이 확인됐습니다. 아직 대조하지 않은 칸은 표에 "─"로 비어 보입니다 — 확인이 안 됐다는 뜻이지 그 채널이 없다는 뜻이 아닙니다.`));
    [['verified_present', 'd-vp'], ['source_conflict', 'd-vc'], ['extraction_failed', 'd-ef'], ['fetch_failed', 'd-ff']].forEach(([key, dot]) => {
      const meta = STATUS_META[key];
      const b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(state.vf === key));
      b.append(el('b', '', String(counts[key] || 0)));
      const sp2 = el('span'); sp2.append(el('i', 'dot ' + dot), meta.label); b.append(sp2);
      b.append(el('span', 'cap', key === 'verified_present' ? '원문 재검증됨' : key === 'source_conflict' ? '원문·현황 상충' : key === 'extraction_failed' ? '이미지 표 등 재판독 필요' : '다운로드·접속 실패'));
      b.addEventListener('click', () => { state.vf = state.vf === key ? '' : key; rerender(); });
      card.append(b);
    });
    return card;
  }

  function matrix(D, state, rerender) {
    const box = el('div', 'lu');
    const G = groupsOf(D);
    const cols0 = G.filter((g) => (!state.k || g.type === state.k) && (!state.pg || platGroup(g.p) === state.pg));
    // 기본 비교 열: 사업자마다 한 열씩(디지털 우선) — 구분을 고르면 그 구분의 모든 사업자가 빠짐없이 나온다
    if (!state.cols) { const seen = new Set(); state.cols = cols0.filter((g) => { const k = platGroup(g.p) + '|' + g.op; if (seen.has(k)) return false; seen.add(k); return true; }).map((g) => g.key); state.cols0 = state.cols.join(); }
    const cols1 = state.allCols ? cols0 : cols0.filter((g) => (state.cols || []).includes(g.key));
    const cols = (cols1.length ? cols1 : cols0.slice(0, 5)).map((g) => ({ g, i: pick(D, g, state) }));
    const colOps = new Set(cols.map(({ g }) => g.op));
    // 선택 범위 / 전체 등록 — 분모를 명확히 표시
    const topbar = el('div', 'lu-top');
    topbar.append(el('div', 'scope', ''));
    const exportBtn = el('button', 'lu-export', 'CSV 내보내기'); exportBtn.type = 'button';
    topbar.append(exportBtn);
    box.append(topbar);

    const bar = el('div', 'lu-card lu-bar');

    // 도구막대 1행 — 채널 검색 · 우리 채널 · 비교 플랫폼 선택
    const r1 = el('div', 'lu-row');
    const inp = el('input', 'lu-in'); inp.type = 'search'; inp.placeholder = '채널 이름·별칭 검색 (예: 투니버스, tvN, OCN)'; inp.value = state.q; inp.setAttribute('aria-label', '채널 이름 또는 별칭 검색');
    inp.addEventListener('input', () => { clearTimeout(state.t); state.t = setTimeout(() => { state.q = inp.value.trim(); updateBody(); }, 150); });
    r1.append(inp);
    const sort = el('select', 'lu-in'); sort.setAttribute('aria-label', '정렬');
    bar.append(r1);

    // 도구막대 2행 — 방식 · 지역 · 상품 · 검증상태
    const r2 = el('div', 'lu-tool2'); const quick = el('div', 'lu-quick');
    const fCol = el('div', 'lu-fld'); fCol.append(el('span', '', '표에 넣을 사업자'), colSelector(D, cols0, state, rerender)); r2.append(fCol);
    // 사업자 구분(IPTV·MSO·개별SO·위성)과 케이블 상품 유형(디지털·8VSB·IP)을 축으로 나눈다
    quick.append(el('span', '', '사업자')); const gt = quick;
    [['', '전체'], ...GORDER_PG.map((g) => [g, g])].forEach(([k, l]) => {
      const n = k ? new Set(D.plats.filter((p) => platGroup(p) === k).map((p) => p.op)).size : 0;
      const b = el('button', '', l + (n ? ' ' + n : '')); b.type = 'button'; b.style.setProperty('--tc', PGC[k] || '#334155');
      b.setAttribute('aria-pressed', String(state.pg === k));
      b.addEventListener('click', () => { state.pg = k; state.cols = null; rerender(); }); gt.append(b);
    });
    quick.append(el('span', '', '케이블')); const tt = quick;
    [['', '전체'], ['디지털', '디지털'], ['8VSB', '8VSB'], ['IP', 'IP']].forEach(([k, l]) => { const b = el('button', '', l); b.type = 'button'; b.style.setProperty('--tc', TC[k] || '#334155'); b.setAttribute('aria-pressed', String(state.k === k)); b.addEventListener('click', () => { state.k = k; state.cols = null; rerender(); }); tt.append(b); });
    const fProd = el('div', 'lu-fld'); fProd.append(el('span', '', '상품'));
    const pSel = el('select', 'lu-in'); pSel.setAttribute('aria-label', '상품 단계 필터');
    [['', '전체'], ['known', '상품 단계 확인된 값만'], ['unk', '상품 미확인만']].forEach(([k, l]) => pSel.append(new Option(l, k)));
    pSel.value = state.pf || ''; pSel.addEventListener('change', () => { state.pf = pSel.value; rerender(); });
    fProd.append(pSel); r2.append(fProd);
    const fVer = el('div', 'lu-fld'); fVer.append(el('span', '', '검증 상태'));
    const vSel = el('select', 'lu-in'); vSel.setAttribute('aria-label', '검증 상태 필터');
    [['', '전체'], ['verified_present', '확인완료'], ['source_conflict', '자료 충돌'], ['extraction_failed', '인식 필요'], ['fetch_failed', '수집 실패']].forEach(([k, l]) => vSel.append(new Option(l, k)));
    vSel.value = state.vf || ''; vSel.addEventListener('change', () => { state.vf = vSel.value; rerender(); });
    fVer.append(vSel); r2.append(fVer);
    const fDens = el('div', 'lu-fld'); fDens.append(el('span', '', '표 밀도'));
    const dens = el('div', 'lu-dens'); [['comfy', '보통'], ['dense', '좁게']].forEach(([k, l]) => { const b = el('button', '', l); b.type = 'button'; b.setAttribute('aria-pressed', String((state.dense ? 'dense' : 'comfy') === k)); b.addEventListener('click', () => { state.dense = k === 'dense'; rerender(); }); dens.append(b); });
    fDens.append(dens); r2.append(fDens);
    bar.append(r2);

    sort.append(new Option('정렬: 장르별', 'g'), new Option('정렬: 이름순', 'n'), new Option('정렬: 편성 많은 순', 'cnt'));
    cols.forEach(({ g, i }) => sort.append(new Option('정렬: ' + g.op + ' ' + tlabel(g.p) + ' 번호순', 'p' + i)));
    if (![...sort.options].some((o) => o.value === state.s)) state.s = 'g';
    sort.value = state.s; sort.addEventListener('change', () => { state.s = sort.value; rerender(); });
    r1.append(sort);

    const counts = {}; D.chans.forEach((c) => { if (cols.some(({ i }) => c.c[i])) counts[c.g] = (counts[c.g] || 0) + 1; });
    const gSel = el('select', 'lu-in'); gSel.setAttribute('aria-label', '장르'); gSel.append(new Option('전체 장르', ''));
    GORDER.forEach((g) => { if (counts[g]) gSel.append(new Option(g + ' ' + counts[g], g)); });
    gSel.value = state.g; gSel.addEventListener('change', () => { state.g = gSel.value; rerender(); }); r1.insertBefore(gSel, sort);
    const nf = [state.pf, state.vf, state.cols0 && !state.allCols && state.cols.join() !== state.cols0].filter(Boolean).length;
    const fb = el('button', 'lu-more2', '상세 조건' + (nf ? ' ' + nf : '')); fb.type = 'button'; fb.setAttribute('aria-expanded', String(!state.fold)); fb.addEventListener('click', () => { state.fold = !state.fold; rerender(); });
    r1.append(fb);
    if (nf || state.pg || state.k || state.g || state.allCols) { const rs = el('button', 'lu-reset', '조건 초기화'); rs.type = 'button'; rs.addEventListener('click', () => { Object.assign(state, { q: '', g: '', pg: '', k: '', pf: '', vf: '', allCols: false, cols: null }); rerender(); }); r1.append(rs); }
    bar.insertBefore(quick, r2); if (state.fold) r2.remove();
    box.prepend(bar);

    const bodyBox = el('div');

    function matchesFilters(c) {
      if (state.g && c.g !== state.g) return false;
      const q = state.q.toLowerCase();
      if (q && !(c.n + ' ' + (c.corp || '') + ' ' + (c.al || '')).toLowerCase().includes(q)) return false;
      if (!cols.some(({ i }) => c.c[i])) return false;
      if (state.pf) {
        const ok = cols.some(({ i }) => { const v = c.c[i]; if (!v) return false; const k = tierKind(v); return state.pf === 'known' ? k !== 'unk' : k === 'unk'; });
        if (!ok) return false;
      }
      if (state.vf) {
        const names = namesWithStatus(D, state.vf);
        if (!names.has(c.n)) return false;
      }
      return true;
    }

    function updateBody() {
      bodyBox.replaceChildren(); const ok0 = topbar.querySelector('.lu-key'); if (ok0) ok0.remove();
      // 비교 중인 열 어디에도 번호가 없는 채널은 빈 줄만 이어져 표가 비어 보이므로 숨긴다(검색할 때는 '미편성' 확인용으로 보여 준다)
      const rows0 = D.chans.filter(matchesFilters);
      const rows = state.q ? rows0 : rows0.filter((c) => cols.some(({ i }) => c.c[i]));
      const hiddenN = rows0.length - rows.length;
      const gix = (g) => { const k = GORDER.indexOf(g); return k < 0 ? 999 : k; }; // 장르 미지정은 맨 뒤로
      if (state.s === 'n') rows.sort((a, b) => a.n.localeCompare(b.n, 'ko'));
      else if (state.s === 'cnt') rows.sort((a, b) => cols.filter(({ i }) => b.c[i]).length - cols.filter(({ i }) => a.c[i]).length || a.n.localeCompare(b.n, 'ko'));
      else if (state.s[0] === 'p') { const pi = +state.s.slice(1); rows.sort((a, b) => numv(a.c[pi]) - numv(b.c[pi])); }
      else rows.sort((a, b) => gix(a.g) - gix(b.g) || cols.filter(({ i }) => b.c[i]).length - cols.filter(({ i }) => a.c[i]).length || a.n.localeCompare(b.n, 'ko'));

      topbar.querySelector('.scope').replaceChildren('채널 ', el('b', '', String(rows.length)), '개 · 라인업 ', el('b', '', String(cols.length)), '개', hiddenN ? el('span', 'lu-hid', ' · 비교 열에 번호 없는 ' + hiddenN + '개 숨김') : '');

      if (!rows.length) {
        const empty = el('div', 'lu-card'); const p1 = el('p', 'lu-note', state.q || state.g || state.pf || state.vf ? '현재 선택 결과 없음 — 검색어·필터 조건을 확인하세요.' : '현재 조건에 맞는 채널이 없습니다.');
        const rb = el('button', 'lu-reset', '필터 초기화'); rb.type = 'button'; rb.addEventListener('click', () => { state.q = ''; state.g = ''; state.pf = ''; state.vf = ''; rerender(); });
        empty.style.padding = '1.6em 1.3em'; empty.append(p1, rb); bodyBox.append(empty);
        return;
      }

      // 표 위 한 줄 설명
      const key = el('div', 'lu-key');
      [['v', '65', '공식 채널표와 대조함'], ['u', '65', '아직 대조 전'], ['', '─', '번호 못 찾음']].forEach(([c, n, l]) => { const s1 = el('span'); s1.append(el('i', c, n), l); key.append(s1); });
      topbar.insertBefore(key, exportBtn);
      const card = el('div', 'lu-card lu-wrap lu-gw'); const t = el('table', 'lu-t lu-g1' + (state.dense ? ' dense' : '')); t.style.setProperty('--n', cols.length);
      const h1 = el('tr', 'pg'), hr = el('tr', 'op'); const c0 = el('th', 'ch', '채널'); // 장르순이면 지금 보고 있는 장르를 이 칸에 보여 준다
       c0.rowSpan = 2; h1.append(c0);
      const first = cols.map(({ i }, k) => !k || platGroup(D.plats[i]) !== platGroup(D.plats[cols[k - 1].i]));
      cols.forEach(({ g, i }, k) => { const p = D.plats[i];
        if (first[k]) { const th1 = el('th', 'g0', platGroup(p)); let n = 1; while (k + n < cols.length && !first[k + n]) n++; th1.colSpan = n; h1.append(th1); }
        const th = el('th', 'gl' + (first[k] ? ' g0' : '')); th.title = p.op + ' ' + tlabel(p) + (p.region ? ' · ' + p.region : '') + (p.date ? ' · ' + p.date + ' 기준' : '');
        const nb = el('button', 'opn', shortOp(g.op)); nb.type = 'button'; nb.setAttribute('aria-label', p.op + ' 채널을 번호순으로 보기'); nb.addEventListener('click', () => { state.v = 'pl'; state.pgk = groupsOf(D).findIndex((x) => x.key === g.key); rerender(); }); th.append(nb);
        if (p.kind === '케이블' && (state.allCols || state.k || cols.filter((x) => x.g.op === g.op && platGroup(D.plats[x.i]) === platGroup(p)).length > 1 || tlabel(p) !== '디지털')) th.append(el('small', '', tlabel(p)));
        const vs = verifiedSet(D, i); let tot = 0, ok = 0; D.chans.forEach((c) => { if (c.c[i]) { tot++; if (vs && vs.has(c.n)) ok++; } });
        const r = tot ? Math.floor(ok / tot * 100) : 0; th.title += ' · 번호 ' + tot + '개 중 ' + ok + '개 대조(' + r + '%)';
        if (g.idx.length > 1) { const s1 = el('select'); s1.setAttribute('aria-label', g.op + ' 방송구역'); g.idx.forEach((x) => s1.append(new Option(shortReg(D.plats[x].region), D.plats[x].region))); s1.value = p.region; s1.addEventListener('change', () => { state.reg[g.op] = s1.value; rerender(); }); th.append(s1); }
        else if (p.region && p.region !== 'SO 공통') th.append(el('small', '', shortReg(p.region)));
        hr.append(th); });
      const thd = el('thead'); thd.append(h1, hr); t.append(thd);
      const tb = el('tbody'); let lastG = null; const gn = {}; rows.forEach((c) => { gn[c.g] = (gn[c.g] || 0) + 1; });
      rows.slice(0, state.lim).forEach((c) => {
        if (state.s === 'g' && c.g !== lastG) { lastG = c.g; const gr = el('tr', 'gh' + (tb.firstChild ? '' : ' first')); gr.dataset.g = c.g || '장르 미지정'; gr.dataset.n = gn[c.g] + '개'; const gd = el('td'); gd.colSpan = cols.length + 1; const s1 = el('span', '', c.g || '장르 미지정'); s1.append(el('small', '', gn[c.g] + '개')); gd.append(s1); gr.append(gd); tb.append(gr); }
        const tr = el('tr', ME.test(c.n) && MINE() ? 'me' : '');
        const td0 = el('td', 'ch'); td0.style.setProperty('--gc', GC[c.g] || '#94a3b8'); td0.append(c.n); td0.tabIndex = 0; td0.setAttribute('role', 'button'); td0.title = [c.n, c.g, c.corp].filter(Boolean).join(' · ') + ' — 누르면 전체 사업자 번호를 봅니다'; td0.addEventListener('click', () => openChannelDetail(D, c)); td0.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openChannelDetail(D, c); } }); tr.append(td0);
        cols.forEach(({ i }, k0) => {
          const p = D.plats[i]; const v = c.c[i];
          const r = evRecord(D, i, c, v); const meta = STATUS_META[r.status] || STATUS_META.unknown;
          const td = el('td', 'gl ' + (first[k0] ? 'g0 ' : '') + (v ? ('no' + (r.status === 'verified_present' ? '' : ' u') + (v[1] > 0 ? ' t' + Math.min(3, v[1]) : '')) : ('na st-' + meta.cls)));
          td.tabIndex = 0; td.setAttribute('role', 'button');
          td.setAttribute('aria-label', c.n + ' · ' + p.op + ' ' + tlabel(p) + ' · ' + (v ? v[0] + '번' : meta.label) + ' · 근거 보기');
          td.textContent = v ? v[0] : meta.short || '미확인';
          if (meta.icon && r.status !== 'verified_present') { const ic = el('sup', 'lu-ev ' + meta.cls, meta.icon); ic.title = meta.label + (r.reviewNote ? ' · ' + r.reviewNote : ''); td.append(ic); }
          if (v) td.title = p.op + ' ' + v[0] + '번 · ' + tierText(p, v) + ' · ' + meta.label;
          const pl = planned(D, i, c.n); if (pl) { td.append(planMark(pl)); td.title = (td.title ? td.title + ' · ' : '') + planText(pl); }
          td.addEventListener('click', () => openCellPanel(D, i, c, v, td));
          td.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCellPanel(D, i, c, v, td); } });
          tr.append(td);
        });
        tb.append(tr);
      });
      t.append(tb); card.append(t); bodyBox.append(card);
      if (state.s === 'g') {
        const heads = [...tb.querySelectorAll('tr.gh')]; let now = null;
        const mark = () => { const y = card.getBoundingClientRect().top + thd.offsetHeight; let cur = heads[0]; heads.forEach((h) => { if (h !== heads[0] && h.getBoundingClientRect().top < y + 4) cur = h; }); if (cur && cur !== now) { now = cur; c0.replaceChildren(cur.dataset.g, el('small', '', cur.dataset.n)); } };
        card.addEventListener('scroll', mark, { passive: true }); c0.replaceChildren(heads[0].dataset.g, el('small', '', heads[0].dataset.n));
      }
      if (rows.length > state.lim) { const more = el('button', 'lu-more', `더 보기 (${rows.length - state.lim}개 더)`); more.type = 'button'; more.addEventListener('click', () => { state.lim += 100; updateBody(); }); bodyBox.append(more); }
      const leg = el('div', 'lu-leg'); leg.append(el('span', '', '번호를 누르면 근거가 열립니다'));
      [['#2563eb', '2단계 상품부터'], ['#7c3aed', '3단계 상품부터'], ['#db2777', '4단계 이상']].forEach(([cl, l]) => { const s = el('i', '', '■ ' + l); s.style.color = cl; leg.append(s); });
      bodyBox.append(leg);
    }
    updateBody();
    box.append(bodyBox);

    exportBtn.addEventListener('click', () => exportCsv(D, state, cols));
    return box;
  }

  function csvCell(s) { s = String(s == null ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function exportCsv(D, state, cols) {
    const rows = D.chans.filter((c) => {
      if (state.g && c.g !== state.g) return false;
      const q = (state.q || '').toLowerCase();
      if (q && !(c.n + ' ' + (c.corp || '') + ' ' + (c.al || '')).toLowerCase().includes(q)) return false;
      return cols.some(({ i }) => c.c[i]);
    });
    const condTxt = [state.k ? (state.k === 'IPTV' || state.k === '위성' ? state.k : '케이블 ' + state.k) : '전체 방식', state.g || '전체 장르', state.q ? '검색:' + state.q : '', state.pf === 'known' ? '상품 단계 확인됨만' : state.pf === 'unk' ? '상품 미확인만' : '', state.vf ? '검증상태:' + ((STATUS_META[state.vf] || {}).label || state.vf) : ''].filter(Boolean).join(' / ');
    const lines = [];
    lines.push('# 필터 조건: ' + condTxt);
    lines.push('# 내보낸 시각: ' + new Date().toISOString());
    lines.push('# 열별 원문 기준일(src/basis/date)은 각 플랫폼 열 옆 괄호 참고. 빈 칸은 미편성이 아니라 미확인일 수 있습니다.');
    const head = ['채널명', '장르'];
    cols.forEach(({ g, i }) => { const p = D.plats[i]; head.push(g.op + ' ' + tlabel(g.p) + (p.region ? ' ' + p.region : '') + ' (' + (p.date || '기준일 미기재') + ') 번호', g.op + ' ' + tlabel(g.p) + ' 검증상태'); });
    lines.push(head.map(csvCell).join(','));
    rows.forEach((c) => {
      const line = [c.n, c.g];
      cols.forEach(({ i }) => { const v = c.c[i]; const r = evRecord(D, i, c, v); const meta = STATUS_META[r.status] || STATUS_META.unknown; line.push(v ? v[0] : '', meta.label); });
      lines.push(line.map(csvCell).join(','));
    });
    const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '채널라인업_' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.append(a); a.click(); a.remove();
  }

  function emptyNumbersFor(D, i) {
    const nums = [];
    D.chans.forEach((c) => { const v = c.c[i]; if (v) { const m = String(v[0]).match(/^(\d+)$/); if (m) nums.push(+m[1]); } });
    if (!nums.length) return { min: 0, max: 0, used: 0, runs: [] };
    const min = Math.min(...nums), max = Math.max(...nums), set = new Set(nums), runs = [];
    let i2 = min;
    while (i2 <= max) {
      if (set.has(i2)) { i2++; continue; }
      let j = i2; while (j <= max && !set.has(j)) j++;
      runs.push([i2, j - 1]); i2 = j;
    }
    return { min, max, used: nums.length, runs };
  }

  function emptyView(D, state, rerender) {
    const box = el('div', 'lu');
    box.append(el('p', 'lu-note', '사업자가 "비어 있다"고 공시한 번호가 아니라, 이 사이트에 등록된 채널번호로 계산한 값입니다. 플랫폼별로 실제 쓰이는 번호의 최소~최대 구간 안에서 어느 채널에도 배정되지 않은 번호를 빈 자리로 봅니다("26-2"처럼 복수 피드로 붙는 번호는 제외).'));
    box.append(el('p', 'lu-note', '※ 약관에 안 나오는 오디오채널(예: SK브로드밴드 600~639번)이나 사업자 내부 예약 번호도 빈 자리로 잡히고, 아직 원문 대조를 못 한 라인업은 실제보다 빈 자리가 많게 나옵니다. 후보를 추리는 용도로만 쓰고, 제안 전에 해당 사업자 편성표로 다시 확인하세요.'));
    const r1 = el('div', 'lu-row'); r1.append(el('b', '', '상품 유형'));
    const tt = el('div', 'lu-type');
    [['', '전체'], ['IPTV', 'IPTV'], ['위성', '위성'], ['디지털', '케이블 디지털'], ['8VSB', '케이블 8VSB'], ['IP', '케이블 IP']].forEach(([k, l]) => { const b = el('button', '', l); b.type = 'button'; b.style.setProperty('--tc', TC[k] || '#334155'); b.setAttribute('aria-pressed', String(state.ek === k)); b.addEventListener('click', () => { state.ek = k; rerender(); }); tt.append(b); });
    r1.append(tt); const ebar = el('div', 'lu-card lu-bar'); ebar.append(r1);
    // 124개 카드가 한 번에 쫙 나열되면 보기 번거롭다는 피드백 반영 —
    // 사업자 검색으로 좁히고, 카드는 기본 접어서 요약(사용/빈자리 개수)만 먼저 보여준다
    const r2 = el('div', 'lu-row'); r2.append(el('b', '', '사업자 검색'));
    const einp = el('input', 'lu-in'); einp.type = 'search'; einp.placeholder = '사업자 이름 (예: 딜라이브, HCN)'; einp.value = state.eq || ''; einp.setAttribute('aria-label', '사업자 검색');
    einp.addEventListener('input', () => { clearTimeout(state.et); state.et = setTimeout(() => { state.eq = einp.value.trim(); rerender(); }, 150); });
    r2.append(einp); ebar.append(r2);
    box.append(ebar);
    const G = groupsOf(D).filter((g) => !state.ek || g.type === state.ek);
    const eq = (state.eq || '').toLowerCase();
    const cards = [];
    G.forEach((gr) => {
      if (eq && !gr.op.toLowerCase().includes(eq)) return;
      gr.idx.forEach((i) => {
        const p = D.plats[i];
        const data = emptyNumbersFor(D, i);
        const det = el('details', 'lu-card lu-rgcard'); det.open = Boolean(eq);
        const sum = el('summary'); sum.append(tbadge(p), document.createTextNode(' ' + p.op)); if (p.region) sum.append(el('span', 'rb', shortReg(p.region)));
        const emptyCnt = data.runs.reduce((a, r) => a + (r[1] - r[0] + 1), 0);
        sum.append(el('span', 'lu-rgstat', data.max ? `사용 ${data.used}개 · 빈자리 ${emptyCnt}개` : '데이터 없음'));
        det.append(sum);
        if (!data.max) det.append(el('p', 'lu-note', '데이터 없음'));
        else if (!data.runs.length) det.append(el('p', 'lu-note', `${data.min}~${data.max}번 구간(사용 ${data.used}개)에 빈 번호 없음`));
        else {
          const short = data.runs.filter((r) => r[1] - r[0] < 5);
          const long = data.runs.filter((r) => r[1] - r[0] >= 5);
          det.append(el('p', 'lu-note', `${data.min}~${data.max}번 구간 · 사용 ${data.used}개`));
          if (short.length) {
            const nums = short.flatMap((r) => { const a = []; for (let n = r[0]; n <= r[1]; n++) a.push(n); return a; });
            det.append(el('p', '', ''), el('p', '', '영업 후보 (짧게 빈 자리)'));
            det.append(el('p', 'lu-note lu-empty-list', nums.join(', ') + '번'));
          }
          if (long.length) {
            det.append(el('p', '', '통째로 빈 블록'));
            det.append(el('p', 'lu-note lu-empty-list', long.map((r) => `${r[0]}~${r[1]}번 (${r[1] - r[0] + 1}개)`).join(' · ')));
          }
        }
        cards.push(det);
      });
    });
    const grid = el('div', 'lu-rg');
    if (!cards.length) grid.append(el('p', 'lu-note', '검색 결과가 없습니다.'));
    else cards.forEach((c) => grid.append(c));
    box.append(grid);
    return box;
  }

  // ---- 변경 이력 ----
  // D.history = [{date, checked, kind:move|add|end|tier|rename, type:change|fix, state:done|planned|withdrawn, plats:[idx], ch, from:[no,tier], to:[no,tier], src, url, note}]
  const KIND = { move: '번호 이동', add: '신규', end: '종료', tier: '상품 변경', rename: '이름 변경' };
  const hist = (D) => (Array.isArray(D.history) ? D.history : []);
  const planned = (D, i, ch) => { // 시행 전 개편을 칸 단위로 찾는다
    if (!D.__plan) { const m = new Map(); hist(D).forEach((h) => { if (h.state === 'planned') (h.plats || []).forEach((x) => m.set(x + '|' + h.ch, h)); }); Object.defineProperty(D, '__plan', { value: m }); }
    return D.__plan.get(i + '|' + ch) || null;
  };
  const noOf = (v) => (v ? v[0] + '번' : '');
  const moveText = (h) => {
    if (h.kind === 'add') return '신규 ' + noOf(h.to); if (h.kind === 'end') return (noOf(h.from) + ' 종료').trim();
    if (h.kind === 'tier') return noOf(h.to || h.from) + ' 상품 변경'; if (h.kind === 'rename') return noOf(h.to || h.from) + ' 이름 변경';
    return (noOf(h.from) || '번호 미상') + ' → ' + (noOf(h.to) || '번호 미상'); };
  const planText = (h) => (h.date ? h.date + ' ' : '') + '변경 예정: ' + moveText(h);
  const planMark = (h) => { const m = el('sup', 'lu-plan', '예정'); m.title = planText(h); return m; };
  function whereText(D, h) { // 사업자·상품별로 묶고, 구역이 많으면 개수로 줄인다
    const m = new Map(); (h.plats || []).forEach((i) => { const p = D.plats[i]; if (!p) return; const k = shortOp(p.op) + (p.kind === '케이블' ? ' ' + tlabel(p) : ''); if (!m.has(k)) m.set(k, []); if (p.region) m.get(k).push(shortReg(p.region)); });
    return [...m].map(([k, r]) => k + (r.length > 2 ? ' ' + r.length + '개 구역' : r.length ? ' ' + r.join('·') : '')).join(', ');
  }
  const safeUrl = (u) => (/^https?:\/\//.test(u || '') ? u : null);
  function histRow(D, h, noName) {
    const r = el('div', 'lu-hr'); r.append(el('span', 'k k-' + h.kind, KIND[h.kind] || h.kind));
    if (!noName) { const c = D.chans.find((x) => x.n === h.ch); const n = el(c ? 'button' : 'b', 'n', h.ch); if (c) { n.type = 'button'; n.title = '누르면 전체 플랫폼 번호를 봅니다'; n.addEventListener('click', () => openChannelDetail(D, c)); } r.append(n); }
    const mv = el('span', 'm', h.kind === 'add' ? noOf(h.to) : h.kind === 'end' ? noOf(h.from) : h.kind === 'tier' || h.kind === 'rename' ? noOf(h.to || h.from) : moveText(h)); if (h.state === 'withdrawn') mv.append(el('em', '', ' 철회됨')); r.append(mv);
    const w = el('span', 'w', whereText(D, h)); w.title = (h.plats || []).map((i) => D.plats[i]).filter(Boolean).map((p) => p.op + ' ' + tlabel(p) + (p.region ? ' ' + p.region : '')).join(', '); r.append(w);
    const s1 = el('span', 's'); const u = safeUrl(h.url);
    if (u) { const a = el('a', '', '근거 ↗'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.title = h.src || ''; s1.append(a); } else if (h.src) { s1.append('근거: ' + h.src); s1.title = h.src; }
    r.append(s1);
    const notes = [];
    if (h.state === 'done' && h.type !== 'fix' && h.from && (h.kind === 'move' || h.kind === 'end')) { // 떠난 자리가 지금 비었는지(등록 자료 기준)
      const free = (h.plats || []).filter((i) => D.plats[i] && !D.chans.some((c) => c.c[i] && String(c.c[i][0]) === String(h.from[0]))).length;
      if (free) notes.push(h.from[0] + '번은 등록 자료상 지금 비어 있음' + (free < h.plats.length ? '(' + free + '개 구역)' : ''));
    }
    if (h.note) notes.push(h.note); if (h.state !== 'planned' && h.type !== 'fix' && !h.checked) notes.push('공식 채널표 확인 전');
    if (notes.length) r.append(el('small', '', notes.join(' · ')));
    return r;
  }
  function historyView(D, state, rerender) {
    const box = el('div', 'lu'); const all = hist(D);
    const cat = (h) => (h.state === 'planned' ? 'plan' : h.state === 'withdrawn' ? 'off' : h.type === 'fix' ? 'fix' : 'change');
    const sums = Array.isArray(D.historySummary) ? D.historySummary : [];
    const n = { plan: 0, change: 0, off: 0, fix: sums.length }; all.forEach((h) => { n[cat(h)]++; });
    if (!state.hc) state.hc = n.change ? 'change' : n.plan ? 'plan' : 'fix';
    const bar = el('div', 'lu-card lu-bar'), q = el('div', 'lu-quick');
    [['change', '실제 개편'], ['plan', '변경 예정'], ...(n.off ? [['off', '철회']] : []), ['fix', '자료 정정']].forEach(([k, l]) => { const b = el('button', '', l + ' ' + n[k]); b.type = 'button'; b.setAttribute('aria-pressed', String(state.hc === k)); b.addEventListener('click', () => { state.hc = k; rerender(); }); q.append(b); });
    const r = el('div', 'lu-row');
    const inp = el('input', 'lu-in'); inp.type = 'search'; inp.placeholder = '채널 이름이나 번호'; inp.setAttribute('aria-label', '이력에서 채널 이름이나 번호 찾기'); inp.value = state.hq || '';
    const os = el('select', 'lu-in'); os.setAttribute('aria-label', '플랫폼'); os.append(new Option('전체 플랫폼', '')); [...new Set(groupsOf(D).map((g) => g.op))].forEach((o) => os.append(new Option(o, o))); os.value = state.ho || '';
    const ks = el('select', 'lu-in'); ks.setAttribute('aria-label', '변경 종류'); ks.append(new Option('전체 종류', '')); Object.keys(KIND).forEach((k) => { if (all.some((h) => h.kind === k)) ks.append(new Option(KIND[k], k)); }); ks.value = state.hk || '';
    r.append(inp, os, ks); bar.append(q, r); box.append(bar);
    box.append(el('p', 'lu-note', state.hc === 'fix' ? '사업자가 바꾼 것이 아니라, 이 사이트에 잘못 적혀 있던 번호를 공식 채널표에 맞춰 고친 기록입니다.' : state.hc === 'plan' ? '공지로 알려졌지만 시행 전이거나 공식 채널표에서 아직 확인하지 못한 변경입니다. 확인되면 실제 개편으로 옮깁니다.' : state.hc === 'off' ? '공지했다가 거둬들인 변경입니다. 채널은 원래 번호 그대로입니다.' : '사업자가 실제로 바꾼 번호와 편성입니다.'));
    const out = el('div', 'lu'); box.append(out);
    const draw = () => {
      out.replaceChildren(); const s1 = (state.hq || '').trim().toLowerCase().replace(/\s/g, '');
      const hit = all.filter((h) => cat(h) === state.hc && (!state.hk || h.kind === state.hk) && (!state.ho || (h.plats || []).some((i) => D.plats[i] && D.plats[i].op === state.ho))
        && (!s1 || h.ch.toLowerCase().replace(/\s/g, '').includes(s1) || [h.from, h.to].some((v) => v && String(v[0]) === s1)));
      const by = new Map(); hit.sort((a, b) => (state.hc === 'plan' ? 1 : -1) * String(a.date || (state.hc === 'plan' ? '9' : '')).localeCompare(String(b.date || (state.hc === 'plan' ? '9' : ''))) || a.ch.localeCompare(b.ch, 'ko')).forEach((h) => { const k = h.date || (h.type === 'fix' && h.checked ? h.checked + ' 고침' : '시행일 미상'); if (!by.has(k)) by.set(k, []); by.get(k).push(h); });
      if (state.hc === 'fix' && !s1 && !state.hk) { const ss = sums.filter((x) => !state.ho || x.op === state.ho); if (ss.length) { const card = el('section', 'lu-card lu-sec'); card.append(el('h4', '', '한꺼번에 고친 내역')); ss.forEach((x) => { const d = el('div', 'lu-hs'); d.append(el('span', '', x.date || ''), el('b', '', x.op || ''), el('span', '', x.text || ''), el('span', 'c', x.count ? x.count + '칸' : '')); card.append(d); }); out.append(card); } }
      by.forEach((list, k) => { const card = el('section', 'lu-card lu-sec'); const h4 = el('h4', '', k); h4.append(el('small', '', list.length + '건')); card.append(h4); list.forEach((h) => card.append(histRow(D, h))); out.append(card); });
      if (!out.firstChild) out.append(el('p', 'lu-note', '조건에 맞는 이력이 없습니다.'));
    };
    os.addEventListener('change', () => { state.ho = os.value; draw(); }); ks.addEventListener('change', () => { state.hk = ks.value; draw(); }); inp.addEventListener('input', () => { state.hq = inp.value; draw(); });
    draw(); return box;
  }
  function histBlock(D, list) { const b = el('div', 'lu-hb'); b.append(el('h4', '', '변경 이력')); list.slice().sort((a, c) => String(c.date || '').localeCompare(String(a.date || ''))).forEach((h) => { const w = el('div', 'lu-hd'); w.append(el('time', '', h.type === 'fix' ? (h.checked || h.date || '') + ' 자료 정정' : (h.date || '시행일 미상') + (h.state === 'planned' ? ' 예정' : '')), histRow(D, h, true)); b.append(w); }); return b; }

  const segBtn = (label, on, fn) => { const b = el('button', '', label); b.type = 'button'; b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', fn); return b; };
  // 플랫폼·상품 유형·구역 고르기(플랫폼별 채널, 상품 구성이 함께 쓴다)
  function platBar(D, state, rerender) {
    const G = groupsOf(D); const g = G[state.pgk] || G[0]; const pg = platGroup(g.p);
    const btn = (label, on, fn, title) => { const b = el('button', '', label); b.type = 'button'; if (title) b.title = title; b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', () => { fn(); rerender(); }); return b; };
    const bar = el('div', 'lu-card lu-bar');
    // 1줄: 플랫폼
    const ops = el('div', 'lu-ops'); const osel = el('select', 'lu-in lu-opsel'); osel.setAttribute('aria-label', '플랫폼'); // 휴대폰에서는 버튼 대신 선택 상자
    GORDER_PG.forEach((name) => {
      const seen = []; G.forEach((x) => { if (platGroup(x.p) === name && !seen.includes(x.op)) seen.push(x.op); });
      if (!seen.length) return;
      const q = el('div', 'lu-quick'); q.append(el('span', '', name));
      seen.forEach((op) => q.append(btn(shortOp(op), g.op === op && pg === name, () => { state.pgk = G.findIndex((x) => x.op === op && platGroup(x.p) === name); }, op)));
      ops.append(q);
      const og = el('optgroup'); og.label = name; seen.forEach((op) => { const k = G.findIndex((x) => x.op === op && platGroup(x.p) === name); const o = new Option(op, String(k)); o.selected = g.op === op && pg === name; og.append(o); }); osel.append(og);
    });
    osel.addEventListener('change', () => { state.pgk = +osel.value; rerender(); });
    bar.append(ops, osel);
    // 2줄: 상품 · 구역 · 정렬 · 검색
    const r = el('div', 'lu-row');
    const types = G.map((x, k) => ({ x, k })).filter(({ x }) => x.op === g.op && platGroup(x.p) === pg);
    if (types.length > 1) { const q = el('div', 'lu-quick'); types.forEach(({ x, k }) => q.append(btn(tlabel(x.p), x === g, () => { state.pgk = k; }))); r.append(q); }
    if (g.idx.length > 1) { const rs = el('select', 'lu-in'); rs.setAttribute('aria-label', '방송구역'); g.idx.forEach((i) => rs.append(new Option(D.plats[i].region, D.plats[i].region))); rs.value = D.plats[pick(D, g, state)].region; rs.addEventListener('change', () => { state.reg[g.op] = rs.value; rerender(); }); r.append(rs); }
    bar.append(r); return { bar, r, g, btn };
  }

  function chBtn(D, pi, c, v, st, small) {
    const p = D.plats[pi];
    const it = el('button', 'lu-chn' + (st === 'verified_present' ? '' : ' u') + (ME.test(c.n) && MINE() ? ' me' : '')); it.type = 'button';
    it.title = c.n + ' · ' + tierText(p, v) + ' · ' + (STATUS_META[st] || STATUS_META.unknown).label + ' — 누르면 다른 플랫폼 번호를 봅니다';
    const nm = el('span', '', c.n); if (st === 'source_conflict') nm.append(el('em', '', ' ⚠')); const pl = planned(D, pi, c.n); if (pl) { nm.append(planMark(pl)); it.title += ' · ' + planText(pl); }
    it.append(el('b', '', v[0]), nm);
    if (small) it.append(el('small', '', small));
    it.addEventListener('click', () => openChannelDetail(D, c)); return it;
  }

  // 플랫폼별 보기: 플랫폼 하나를 고르면 채널이 번호순(100번 단위) 또는 장르순으로 나온다
  function byPlat(D, state, rerender) {
    const box = el('div', 'lu'); const { bar, r, g, btn } = platBar(D, state, rerender);
    const tg = el('div', 'lu-seg'); tg.append(btn('번호순', !state.grp, () => { state.grp = 0; }), btn('장르순', !!state.grp, () => { state.grp = 1; })); r.append(tg);
    const inp = el('input', 'lu-in'); inp.type = 'search'; inp.placeholder = '채널 이름이나 번호'; inp.setAttribute('aria-label', '채널 이름이나 번호 찾기'); inp.value = state.pq || ''; r.append(inp);
    box.append(bar);

    const pi = pick(D, g, state), p = D.plats[pi];
    const list = D.chans.filter((c) => c.c[pi]).map((c) => ({ c, v: c.c[pi], st: evRecord(D, pi, c, c.c[pi]).status })).sort((x, y) => numv(x.v) - numv(y.v) || x.c.n.localeCompare(y.c.n, 'ko'));
    const ok = list.filter((x) => x.st === 'verified_present').length;
    const top = el('div', 'lu-top'); const sc = el('div', 'scope'); sc.append(el('b', '', p.op + (p.kind === '케이블' ? ' ' + tlabel(p) : '') + (p.region ? ' ' + p.region : '')), ' · 채널 ', el('b', '', String(list.length)), '개');
    const key = el('div', 'lu-key');
    [['v', '공식 채널표와 대조함 ' + ok], ['u', '아직 대조 전 ' + (list.length - ok)]].forEach(([c, l]) => { const s1 = el('span'); s1.append(el('i', c, '65'), l); key.append(s1); });
    const src = el('span', 'pct', '마지막 대조 ' + (((D.verifiedSrc || {})[pi] || {}).verifiedAt || '아직 없음') + ' · ' + p.src); src.title = '기준: ' + p.basis; key.append(src);
    top.append(sc, key); box.append(top);

    const out = el('div', 'lu'); box.append(out);
    const draw = () => {
      out.replaceChildren();
      const q = (state.pq || '').trim().toLowerCase().replace(/\s/g, '');
      const hit = list.filter(({ c, v }) => !q || (/^\d+(-\d*)?$/.test(q) ? String(v[0]).startsWith(q) : [c.n].concat(c.al || []).some((n) => String(n).toLowerCase().replace(/\s/g, '').includes(q))));
      if (!hit.length) { out.append(el('p', 'lu-note', '이 플랫폼에서 찾는 채널이 없습니다.')); return; }
      const secs = new Map();
      const band = (v) => { const n = numv(v); if (n >= 1e9) return '번호 형식 확인 필요'; const h = Math.floor(n / 100) * 100; return h + '~' + (h + 99) + '번'; };
      hit.forEach((x) => { const k = state.grp ? (x.c.g || '장르 미지정') : band(x.v); if (!secs.has(k)) secs.set(k, []); secs.get(k).push(x); });
      let ks = [...secs.keys()]; if (state.grp) { const o = (k) => { const i = GORDER.indexOf(k); return i < 0 ? 999 : i; }; ks.sort((x, y) => o(x) - o(y)); }
      ks.forEach((k) => {
        const card = el('section', 'lu-card lu-sec'); const h = el('h4', '', k); h.append(el('small', '', secs.get(k).length + '개')); card.append(h);
        const ol = el('div', 'lu-chs');
        secs.get(k).forEach(({ c, v, st }) => {
          const it = chBtn(D, pi, c, v, st, state.grp ? (v[1] > 0 && p.prods && p.prods[v[1]] ? p.prods[v[1]] + '부터' : '') : c.g); ol.append(it);
        });
        card.append(ol); out.append(card);
      });
    };
    inp.addEventListener('input', () => { state.pq = inp.value; draw(); }); draw();
    return box;
  }

  // ---- 채널별 송출 플랫폼: 나오는 곳과 안 나오는 곳을 한 표에 ----
  function castBody(D, c) {
    const wrap = el('div', 'lu-cast'); const G = groupsOf(D); const on = [], off = [], unk = [];
    G.forEach((g) => {
      const m = new Map(), no = [], ask = [];
      g.idx.forEach((i) => {
        const v = c.c[i], r = evRecord(D, i, c, v);
        if (v) { const k = v[0] + '|' + v[1] + '|' + r.status; if (!m.has(k)) m.set(k, { g, v, st: r.status, idx: [] }); m.get(k).idx.push(i); }
        else if (r.status === 'verified_absent' || (r.status === 'unknown' && (D.verifiedSrc || {})[i])) no.push(i); else ask.push(i);
      });
      [...m.values()].sort((a, b) => b.idx.length - a.idx.length).forEach((x) => on.push(x));
      if (no.length) off.push({ g, idx: no }); if (ask.length) unk.push({ g, idx: ask });
    });
    const nm = (g) => shortOp(g.op) + (g.kind === '케이블' ? ' ' + tlabel(g.p) : '');
    const regs = (g, idx) => (g.idx.length === 1 ? shortReg(D.plats[idx[0]].region || '') : idx.length === g.idx.length ? '전체 ' + idx.length + '개 구역' : idx.length > 6 ? idx.length + '개 구역' : idx.map((i) => shortReg(D.plats[i].region || '')).join(', '));
    const nOn = new Set(on.map((x) => x.g.key)).size; const offAll = off.filter((x) => x.idx.length === x.g.idx.length);
    const sum = el('p', 'lu-castsum'); sum.append('라인업 ' + G.length + '개 중 ', el('b', '', nOn + '개에서 송출'), offAll.length ? ' · 채널표에서 찾지 못한 곳 ' + offAll.length + '개' : ''); wrap.append(sum);
    GORDER_PG.forEach((pg) => {
      const rows = on.filter((x) => platGroup(x.g.p) === pg); if (!rows.length) return;
      const sec = el('section', 'lu-castg'); sec.append(el('h4', '', pg)); let last = '';
      rows.forEach(({ g, v, st, idx }) => {
        const p = D.plats[idx[0]]; const row = el('div', 'lu-castr' + (st === 'verified_present' ? '' : ' u')); const name = nm(g);
        row.append(el('b', 'o', name === last ? '' : name), el('span', 'no', v[0] + '번')); last = name;
        const pr = v[1] < 0 ? '별도 가입 또는 상품 미확인' : prodOf(p, v) ? fullProd(p.prods[v[1]]) + (v[1] < p.prods.length - 1 ? ' 이상' : '') : '최저 상품부터'; row.append(el('span', 'p' + (v[1] < 0 ? ' q' : ''), pr));
        const w = el('span', 'w', regs(g, idx)); w.title = idx.map((i) => D.plats[i].region).filter(Boolean).join(', '); row.append(w);
        const pl = planned(D, idx[0], c.n); if (pl) row.append(el('small', '', planText(pl))); if (st !== 'verified_present') row.append(el('small', '', (STATUS_META[st] || STATUS_META.unknown).label));
        sec.append(row);
      });
      wrap.append(sec);
    });
    const list = (title, arr, note) => { if (!arr.length) return; const sec = el('section', 'lu-castg noair'); const h = el('h4', '', title); h.append(el('small', '', note)); sec.append(h); const l = el('div', 'lu-castoff'); arr.forEach(({ g, idx }) => { const s1 = el('span', '', nm(g)); if (idx.length < g.idx.length) { s1.append(el('small', '', ' ' + regs(g, idx))); } const vs = (D.verifiedSrc || {})[idx[0]]; if (vs) { const old = vs.effectiveDate && Date.parse(vs.verifiedAt || '') - Date.parse(vs.effectiveDate) > 120 * 864e5; if (old) s1.append(el('small', '', ' ' + vs.effectiveDate.slice(0, 7) + ' 표 기준')); s1.title = [idx.map((i) => D.plats[i].region).filter(Boolean).join(', '), vs.effectiveDate ? '채널표 기준일 ' + vs.effectiveDate : '', vs.verifiedAt ? '대조일 ' + vs.verifiedAt : ''].filter(Boolean).join(' · '); } l.append(s1); }); sec.append(l); wrap.append(sec); };
    list('공식 채널표에서 찾지 못한 곳', off, '송출하지 않거나 표에 다른 이름으로 실렸을 수 있음'); list('확인이 필요한 곳', unk, '아직 확인하지 못했거나 자료가 서로 다름');
    return wrap;
  }
  function castView(D, state, rerender) {
    const box = el('div', 'lu'); const bar = el('div', 'lu-card lu-bar'), r = el('div', 'lu-row');
    const inp = el('input', 'lu-in'); inp.type = 'search'; inp.placeholder = '채널 이름을 적으면 바로 찾습니다'; inp.setAttribute('aria-label', '채널 찾기');
    const sel = el('select', 'lu-in'); sel.setAttribute('aria-label', '채널 선택');
    const by = {}; D.chans.forEach((c) => { const g = c.g || '장르 미지정'; (by[g] = by[g] || []).push(c); });
    GORDER.filter((g) => by[g]).concat(Object.keys(by).filter((g) => !GORDER.includes(g))).forEach((g) => { const og = el('optgroup'); og.label = g; by[g].sort((a, b) => a.n.localeCompare(b.n, 'ko')).forEach((c) => og.append(new Option(c.n, c.n))); sel.append(og); });
    if (!state.rc) { try { state.rc = localStorage.getItem('pn-lu-ch') || ''; } catch (e) { /* 저장이 막힌 브라우저 */ } } // 지난번에 본 채널을 기억한다
    if (!D.chans.some((c) => c.n === state.rc)) state.rc = sel.options[0].value; sel.value = state.rc;
    const hits = el('div', 'lu-quick'); hits.hidden = true; r.append(inp, sel); bar.append(r, hits); box.append(bar);
    const out = el('section', 'lu-card lu-sec'); box.append(out);
    const show = (n) => { state.rc = n; try { localStorage.setItem('pn-lu-ch', n); } catch (e) { /* 저장이 막힌 브라우저 */ } sel.value = n; const c = D.chans.find((x) => x.n === n); const h = el('h3', 'lu-casth', c.n); h.append(el('small', '', [c.g, c.corp].filter(Boolean).join(' · '))); out.replaceChildren(h, castBody(D, c)); const hl = hist(D).filter((x) => x.ch === c.n); if (hl.length) out.append(histBlock(D, hl)); };
    const norm = (t) => String(t).toLowerCase().replace(/\s/g, '');
    inp.addEventListener('input', () => { const q = norm(inp.value); const f = q ? D.chans.filter((c) => norm(c.n).includes(q) || norm(c.al || '').includes(q)).sort((a, b) => norm(b.n).startsWith(q) - norm(a.n).startsWith(q) || a.n.length - b.n.length).slice(0, 12) : []; hits.hidden = !q; hits.replaceChildren(...(f.length ? f.map((c) => segBtn(c.n, c === f[0], () => { inp.value = ''; hits.hidden = true; show(c.n); })) : [el('span', '', '찾는 채널이 없습니다.')])); if (f.length) show(f[0].n); });
    sel.addEventListener('change', () => { inp.value = ''; hits.hidden = true; show(sel.value); });
    show(state.rc); return box;
  }

  const fullProd = (n) => String(n || '').replace(/^tv /, '지니 TV ').trim(); // 상품명은 줄이지 않고 그대로
  // ---- 상품 구성: 상품마다 새로 추가되는 채널 ----
  function prodView(D, state, rerender) {
    const box = el('div', 'lu'); const { bar, r, g } = platBar(D, state, rerender); box.append(bar);
    const pi = pick(D, g, state), p = D.plats[pi];
    const all = D.chans.filter((c) => c.c[pi]).map((c) => ({ c, v: c.c[pi], st: evRecord(D, pi, c, c.c[pi]).status })).sort((x, y) => numv(x.v) - numv(y.v));
    const prods = p.prods || []; const unk = all.filter((x) => x.v[1] < 0 || (prods.length && x.v[1] >= prods.length)); const known = all.filter((x) => !unk.includes(x));
    if (!prods.length || !known.length) { const e = el('section', 'lu-card lu-sec'); e.append(el('h4', '', p.op + (p.kind === '케이블' ? ' ' + tlabel(p) : '') + ' 상품 구성은 아직 확인하지 못했습니다'), el('p', 'lu-note', '채널 ' + all.length + '개의 번호는 있지만, 어느 상품부터 나오는지는 확인되지 않았습니다. 확인되면 이 화면에 나옵니다.')); box.append(e); return box; }
    const seg = el('div', 'lu-seg'); seg.append(segBtn('추가되는 채널', !state.pall, () => { state.pall = false; rerender(); }), segBtn('상품 전체 채널', !!state.pall, () => { state.pall = true; rerender(); })); r.append(seg);
    const id = pi + ''; if (state.pfor !== id) { state.pfor = id; state.psel = -1; }
    const approx = p.op === '딜라이브'; // 공식 자료에서 일부 채널이 상위 상품에 빠져 있어 포함 관계가 정확하지 않다
    const cards = el('div', 'lu-pcards'); let cum = 0;
    prods.forEach((n, k) => {
      const add = known.filter((x) => x.v[1] === k).length; cum += add;
      const b = el('button', 'lu-pcard'); b.type = 'button'; b.setAttribute('aria-pressed', String(state.psel === k)); b.append(el('span', '', fullProd(n)), el('b', '', (approx ? '약 ' : '') + cum + '개'), el('small', '', k === 0 ? '가장 낮은 상품' : add ? '아래 상품보다 ' + add + '개 추가' : '추가 확인된 채널 없음'));
      b.addEventListener('click', () => { state.psel = state.psel === k ? -1 : k; rerender(); }); cards.append(b);
    });
    box.append(cards);
    box.append(el('p', 'lu-note', p.op + (p.region ? ' ' + p.region : '') + ' 채널 ' + all.length + '개 기준입니다. 낮은 상품의 채널은 높은 상품에도 들어갑니다. 상품을 누르면 그 상품만 봅니다.' + (approx ? ' 다만 딜라이브는 공식 자료에서 일부 채널이 높은 상품에 빠져 있어 실제와 몇 개 다를 수 있습니다.' : '') + (unk.length ? ' 별도 가입 채널이거나 상품을 확인하지 못한 ' + unk.length + '개는 개수에서 빼고 맨 아래에 따로 적었습니다.' : '')));
    const sec = (title, sub, items) => { const card = el('section', 'lu-card lu-sec'); const h = el('h4', '', title); h.append(el('small', '', sub)); card.append(h);
      const by = new Map(); items.forEach((x) => { const k = x.c.g || '장르 미지정'; if (!by.has(k)) by.set(k, []); by.get(k).push(x); });
      const o = (k) => { const i = GORDER.indexOf(k); return i < 0 ? 999 : i; };
      [...by.keys()].sort((a, b) => o(a) - o(b)).forEach((k) => { const line = el('div', 'lu-prow'); const t = el('div', 'g', k); t.append(el('small', '', by.get(k).length + '개')); const ol = el('div', 'lu-pch'); by.get(k).forEach(({ c, v, st }) => ol.append(chBtn(D, pi, c, v, st, ''))); line.append(t, ol); card.append(line); });
      if (!items.length) card.append(el('p', 'lu-note', '이 상품에서 새로 추가되는 것으로 확인된 채널이 없습니다.'));
      box.append(card); };
    prods.forEach((n, k) => { if (state.psel >= 0 && state.psel !== k) return; const items = known.filter((x) => (state.pall ? x.v[1] <= k : x.v[1] === k)); sec(fullProd(n), state.pall ? '전체 ' + items.length + '개' : (k ? '추가 ' : '기본 ') + items.length + '개', items); });
    if (unk.length) sec('별도 가입 또는 상품 미확인', unk.length + '개 · 유료채널·선택팩이거나, 어느 상품부터 나오는지 확인하지 못한 채널', unk);
    return box;
  }

  window.renderLineup = function (root, D) {
    addStyle();
    const state = root.__lu || (root.__lu = { v: 'pl', pq: '', q: '', k: '', s: 'g', g: '', lim: 100, pg: '', grp: 0, pgk: 0, reg: {}, rc: '', cols: null, allCols: false, pf: '', vf: '', dense: false, fold: true });
    const rerender = () => window.renderLineup(root, D);
    const wrap = el('div', 'lu');
    if (MINE()) wrap.append(meCards(D));
    const seg = el('div', 'lu-seg');
    [['pl', '플랫폼별 채널'], ['pd', '상품 구성'], ['mx', '채널별 번호 비교'], ['cs', '채널별 송출 플랫폼'], ...(hist(D).length || (D.historySummary || []).length ? [['hs', '변경 이력']] : []), ['em', '빈 채널번호']].forEach(([k, l]) => { const b = el('button', '', l); b.type = 'button'; b.setAttribute('aria-pressed', String(state.v === k)); b.addEventListener('click', () => { state.v = k; rerender(); }); seg.append(b); });
    if (window.pnMineBtn) seg.append(window.pnMineBtn());
    wrap.append(seg);
    wrap.append(state.v === 'mx' ? matrix(D, state, rerender) : state.v === 'pd' ? prodView(D, state, rerender) : state.v === 'cs' ? castView(D, state, rerender) : state.v === 'hs' ? historyView(D, state, rerender) : state.v === 'em' ? emptyView(D, state, rerender) : byPlat(D, state, rerender));
    root.replaceChildren(wrap);
  };
})();
