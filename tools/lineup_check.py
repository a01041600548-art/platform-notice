#!/usr/bin/env python3
"""공식 채널표를 다시 읽어 지난번 확인한 것과 비교하고, 달라진 칸만 알려 준다.
사용법: python3 tools/lineup_check.py <비밀번호> [--accept] [--json 결과.json]
  기준은 저장소의 lineup_official.enc.json(암호화). --accept 를 붙이면 이번에 읽은 것으로 기준을 바꾼다.
  읽지 못한 표는 '읽기 실패'로 알리고 기준은 예전 것을 그대로 둔다(실패를 '변화 없음'으로 세지 않는다).
  이 도구는 lineup.enc.json 을 바꾸지 않는다. 표에 없는 곳(KT·LG유플러스·HCN·CMB 등)은 사람이 도와야 한다."""
import hashlib, html, json, os, re, subprocess, sys, tempfile, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, 'lineup_official.enc.json')
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36'}
BW = 'https://www.bworld.co.kr/services/channel-lineup/'
SKB = dict(zip(range(3, 49, 2), 'SU02 SU03 KG10 BS03 IC01 SU04 DG01 DG02 SU01 BS02 SU06 IC03 SU07 BS06 IC02 CN03 KG04 KG08 JB01 SU09 CN01 DG05 KG06'.split()))
DLIVE = {'201': 90, '206': 91, '203': 92, '204': 93, '207': 94, '326': 95, '208': 96, '209': 97, '210': 98, '327': 99, '205': 100, '202': 101, '330': 102, '401': 103, '329': 104}
LG = dict(zip('SC40000000 SCB1000000 SCB0000000 SCK0000000 SC70000000 SC91000000 SC60000000 SC50000000 SCC0000000 SCD0000000 SC10000000 SC20000000 SC30000000 SC90000000 SCJ0000000 SCG0000000 SCF0000000 SCM0000000 SCM1000000 SCE0000000 SCN0000000 SCP0000000'.split(), zip([73] + list(range(124, 145)), range(145, 167))))
LG_URL = 'https://www.lghellovision.net/product/tv/'
LG_UA = {'User-Agent': 'channel-lineup-checker/1.0'}
DL_URL = 'https://www.dlive.kr/front/product/channel/prdChannelAction.do?method=view'


def get(url, data=None, enc='utf-8', ua=UA):
    body = urllib.parse.urlencode(data, encoding=enc).encode() if data is not None else None
    for n in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, body, ua), timeout=20) as r:
                return r.read()
        except Exception:
            if n == 2:
                raise
            time.sleep(1 + n)


def text(b):
    try:
        return b.decode('utf-8')
    except UnicodeDecodeError:
        return b.decode('cp949', 'replace')


def digest(b):
    return hashlib.sha256(b).hexdigest()[:12]


def clean(x):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', x))).strip()


def table(rows):
    """[(번호, 채널명, 상품)] -> {번호: '채널명 | 상품들'}"""
    d = {}
    for n, name, prod in rows:
        d.setdefault(str(n), {}).setdefault(clean(name), set()).update(p for p in [prod] if p)
    return {n: ' / '.join(k + (' | ' + ', '.join(sorted(v)) if v else '') for k, v in sorted(m.items())) for n, m in d.items()}


# ---- 읽는 법 (각 함수는 {plat 인덱스: 표})
def skb_flat(i, path):
    r = json.loads(get(BW + path))['result']
    return {i: table((x['chNo'], x['mname'], ','.join(sorted(x['packageName'].split(',')))) for x in r if x['depth'] == '2')}


def skb_cable(i, g, t, prod):
    r = json.loads(get(f'{BW}cable/realtime_list?sidoCd={g[:2]}&gunguCd={g}&chType={t}&prodCd={prod}'))['result']
    return {i: table((c['chNum'], c['chName'], p['packTitleNm']) for p in r['commonPackList'] if p['packTitleNm'] != '오디오' for c in p['channelList'])}


def sky():
    s = text(get('https://www.skylife.co.kr/product/tv/channelNo/goods'))
    t = ''.join(json.loads('"' + m + '"') for m in re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)</script>', s, re.S))
    d, _ = json.JSONDecoder().raw_decode(t[t.index('{"IPTV 베이직":'):])
    return {2: table((x['number'], x['name'], '') for x in d['HD']['sky 베이직'])}


def dlive(i, grp, so, gu):
    rows = []
    for p in ('02,07', '02,08', '03,07', '03,10'):
        m, l = p.split(',')
        s = get(DL_URL, dict(selPrdCd='', lCode=l, mCode=m, ordDivCd='1', bAreaCd=f'{so},{gu}', prdDivCd='D', selProduct=p, areaGrpCd=grp, areaCd=f'{so},{gu}'), 'cp949').decode('cp949', 'replace')
        got = re.findall(r'<td class="op3">\s*(\d[\d-]*)\s*</t[hd]>\s*<td[^>]*>(.*?)</td>', s, re.S)
        if len(got) < 30:
            raise ValueError(f'상품 {p} 표가 비어 있음')
        rows += [(a, b, p) for a, b in got]
    return {i: table(rows)}


def lghv(so, digital, vsb):
    """LG헬로비전 한 구역: 디지털 표, 8VSB(헬로tv Now) 표, 편성표 PDF 파일 이름"""
    r = {}
    for i, t in ((digital, 'P'), (vsb, 'A')):
        s = text(get(f'{LG_URL}getChannelList.do?So_Code={so}&type={t}&tabIdx=1', ua=LG_UA))
        sid = re.search(r'name="So_Id" value="(\d+)"', s).group(1)
        rows = []
        for x in json.loads(get(LG_URL + 'getRealChannelList.do', dict(So_Code=so, So_Id=sid, type=t, PRD_TYPE='', keyword=''), ua=LG_UA))['list']:
            prod = '' if t == 'A' else '유료' if '유료' in x['PRD_TYPE'] else next((n for k, n in (('EC', '이코노미'), ('BS', '베이직'), ('SD', '스탠다드'), ('PR', '뉴베이직')) if x[k + '_HD_YN'] == 'Y'), '')
            rows.append((x['CHN_NUMBER'], x['PP_NAME'], prod))
        r[i] = table(rows)
        for f in re.findall(r"'([^']*편성표_([^'_]*)방송_[^']*\.pdf)'", s):
            r[f'LG헬로비전 {f[1]} {"8VSB" if t == "A" else "디지털"} 편성표'] = f[0]
    return r


def jeju():
    u = 'https://www.kctvjeju.com/product/ajaxGetChannelList.kctv'
    a = json.loads(get(u, {'seq': '', 'ch_type': ''}))['list']
    b = json.loads(get(u, {'seq': '', 'ch_type': '60'}))['list']
    fl = ('hd120_flag', 'hd150_flag', 'hd180_flag', 'uhd_flag', 'charge_flag')
    return {113: table((x['ch_num'], x['ch_nm'], f[:-5]) for x in a for f in fl if x.get(f) == 'Y'), 114: table((x['ch_num'], x['ch_nm'], '') for x in b)}


def kctv(i, page):
    s = re.sub(r'(?s)<!--.*?-->', '', text(get('https://www.kctv.co.kr/channel/' + page)))
    return {i: table((int(a), b, '') for a, b in re.findall(r'<th[^>]*>\s*(\d{3})\s*</th>\s*<td[^>]*>(.*?)</td>', s, re.S))}


def gcs(i, docs):
    rows = []
    for d in docs:
        got = re.findall(r'<td class="bg\d">\s*([\d\-]+)\s*</td>\s*<td[^>]*>(.*?)</td>', text(get('https://www.gcs.co.kr/ch/document/' + d)), re.S)
        if not got:
            raise ValueError(d + ' 표가 비어 있음')
        rows += [(a, b, d) for a, b in got]
    return {i: table(rows)}


def seokyung():
    s = re.sub(r'(?s)<(script|style).*?</\1>|<!--.*?-->', '', text(get('https://iscs.co.kr/service/?bct=02&mct=04')))
    a, b = [], []
    for r in re.findall(r'(?s)<tr.*?</tr>', s):
        c = [clean(x) for x in re.findall(r'(?s)<t[dh][^>]*>(.*?)</t[dh]>', r)]
        for n, name in zip(c, c[1:]):
            n = n.replace('★', '').strip()
            if re.fullmatch(r'\d{1,3}(-\d)?', n) and name and not re.fullmatch(r'[\d-]+', name):
                (b if '-' in n else a).append((n, name, ''))
    return {110: table(b), 111: table(a), 112: table(a)}


# ---- 표가 PDF·그림이라 파일이 바뀌었는지만 보는 곳: {이름: 파일 표시}
def abn():
    r = {}
    for q, n in ((301, '디지털'), (303, '8VSB')):
        r['아름방송 ' + n + ' 채널표'] = json.loads(get('https://www.abn.co.kr/content/checkAbleDownload.do', {'pseq': q}))['info']['file']
    return r


def lgpro():
    s = text(get(LG_URL + 'channelView.do?tabIdx=1', ua=LG_UA))
    return {'LG헬로비전 헬로tv Pro 편성표': re.search(r'[\w-]*hellotvpro_guide[\w-]*\.\w+', s).group(0)}


def iscs():
    f = re.findall(r'/common/download/(cable_bak\d*\.pdf)', text(get('https://iscs.co.kr/my/?bct=07&mct=02&tab=02')))[0]
    return {'서경방송 이용약관': f + ' ' + digest(get('https://iscs.co.kr/common/download/' + f))}


def jcn():
    b = get('https://www.jcntv.co.kr/bbsbb/download.php?table=BBs01&bid=759&num=1')
    if len(b) < 50000:
        raise ValueError('약관 파일이 비어 있음')
    return {'JCN울산중앙방송 이용약관': digest(b)}


FILES = [abn, iscs, jcn, lgpro]


def crypt(tool, pw, a, b):
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', tool), pw, a, b], check=True, stdout=subprocess.DEVNULL)


def jobs():
    J = [('SK브로드밴드 B tv', lambda: skb_flat(1, 'realtime_list')), ('SK브로드밴드 B tv pop', lambda: skb_flat(49, 'pop/realtime_list')), ('KT스카이라이프', sky),
         ('KCTV제주방송', jeju), ('서경방송', seokyung), ('KCTV광주방송 디지털', lambda: kctv(121, 'digital_channel.php')), ('KCTV광주방송 IP', lambda: kctv(122, 'iptv_channel.php')),
         ('푸른방송 디지털', lambda: gcs(119, ['premium', 'economy', 'basic', 'pay'])), ('푸른방송 8VSB', lambda: gcs(120, ['national', 'mandatory']))]
    for i, g in SKB.items():
        J.append((f'SK브로드밴드 {g} 디지털', lambda i=i, g=g: skb_cable(i, g, '3', 'NT00001927')))
        J.append((f'SK브로드밴드 {g} 8VSB', lambda i=i, g=g: skb_cable(i + 1, g, '7', 'NT00001925')))
    for so, (a, b) in LG.items():
        J.append((f'LG헬로비전 {so}', lambda a=(so, a, b): lghv(*a)))
    seen = set()
    for grp in '12':
        r = json.loads(get('https://www.dlive.kr/TransData.do', dict(worker='FrontPrdDigitalService', action='areaCodeAjax', areaGrpCd=grp, lCode='10', mCode='03')).decode('cp949'))
        for so, s, gu in r['AREA_DATA'][1:]:
            if so in DLIVE and so not in seen:
                seen.add(so)
                J.append((f'딜라이브 {gu}', lambda a=(DLIVE[so], grp, so, gu): dlive(*a)))
    return J, [so for so in DLIVE if so not in seen]


def main():
    pw = sys.argv[1]
    accept = '--accept' in sys.argv
    out = sys.argv[sys.argv.index('--json') + 1] if '--json' in sys.argv else None
    tmp = tempfile.mkdtemp()
    old = {'tables': {}, 'files': {}, 'read': {}}
    if os.path.exists(BASE):
        crypt('decrypt_json.py', pw, BASE, tmp + '/o.json')
        old = json.load(open(tmp + '/o.json', encoding='utf-8'))
    crypt('decrypt_json.py', pw, os.path.join(ROOT, 'lineup.enc.json'), tmp + '/l.json')
    D = json.load(open(tmp + '/l.json', encoding='utf-8'))
    P = D['plats']
    label = lambda i: ' '.join(x for x in (P[int(i)]['op'], P[int(i)]['region'], P[int(i)]['type']) if x)
    today = time.strftime('%Y-%m-%d', time.gmtime(time.time() + 9 * 3600))
    fail, new, files = [], {}, {}

    def run(j):
        try:
            return j[0], j[1](), None
        except Exception as e:
            return j[0], None, f'{type(e).__name__}: {e}'
    try:
        J, miss = jobs()
        fail += [('딜라이브 ' + s, '지역 목록에 없음') for s in miss]
    except Exception as e:
        print('시작 실패(딜라이브 지역 목록):', e)
        raise
    with ThreadPoolExecutor(12) as ex:
        res = list(ex.map(run, J + [(f.__name__, f) for f in FILES]))
    for name, r, err in res:
        if err:
            fail.append((name, err))
            continue
        for k, v in r.items():
            if isinstance(v, dict):
                was = old['tables'].get(str(k))
                # 표가 갑자기 크게 줄면 개편이 아니라 읽기 실패로 본다
                if not v or was and len(v) < 0.7 * len(was):
                    fail.append((label(k), f'읽은 칸이 {len(v)}개뿐(지난번 {len(was or [])}개)'))
                else:
                    new[str(k)] = v
            else:
                files[k] = v
    diff = []
    for i, v in sorted(new.items(), key=lambda x: int(x[0])):
        w = old['tables'].get(i)
        if w is None:
            continue
        for n in sorted(set(v) | set(w), key=lambda x: [int(y) for y in re.findall(r'\d+', x)]):
            if v.get(n) != w.get(n):
                diff.append({'plat': int(i), 'where': label(i), 'no': n, 'before': w.get(n), 'after': v.get(n)})
    # 우리 자료와 번호가 있고 없음이 다른 칸(이미 알고 있는 것은 빼고)
    ours = {i: {c['c'][i][0] for c in D['chans'] if i in c['c']} for i in new}
    gap = {i: sorted(set(v) ^ ours[i]) for i, v in new.items()}
    known = old.get('gap', {})
    gdiff = [(i, n) for i in gap if i in known for n in gap[i] if n not in known[i]]
    fdiff = [{'name': k, 'before': old['files'].get(k), 'after': v} for k, v in files.items() if k in old['files'] and old['files'][k] != v]
    print(f'{today} 읽은 라인업 {len(new)}개, {sum(map(len, new.values()))}칸 / 달라진 칸 {len(diff)} / 바뀐 파일 {len(fdiff)} / 읽기 실패 {len(fail)}')
    grp = {}
    for d in diff:
        grp.setdefault((d['no'], d['before'], d['after']), []).append(d['where'])
    for (n, a, b), w in grp.items():
        print(f'- {n}번: {a or "(없음)"} -> {b or "(없음)"}  [{len(w)}곳: {", ".join(w[:4])}{" 등" if len(w) > 4 else ""}]')
    for i, n in gdiff:
        print(f'- 우리 자료와 다름: {label(i)} {n}번: ' + ('공식 표에만 있음(' + new[i][n] + ')' if n in new[i] else '우리 자료에만 있음'))
    for d in fdiff:
        print(f'- 파일 바뀜: {d["name"]}: {d["before"]} -> {d["after"]}')
    for a, b in fail:
        print(f'- 읽기 실패: {a}: {b}')
    if out:
        json.dump({'date': today, 'cells': {i: len(v) for i, v in new.items()}, 'diff': diff, 'gap': gdiff, 'files': fdiff, 'fail': fail}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    if accept:
        old['tables'].update(new)
        old['files'].update(files)
        old.setdefault('gap', {}).update(gap)
        old['read'].update({k: today for k in list(new) + list(files)})
        json.dump(old, open(tmp + '/n.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        crypt('encrypt_json.py', pw, tmp + '/n.json', BASE)
        print('기준을 이번에 읽은 것으로 바꿈')


if __name__ == '__main__':
    main()
