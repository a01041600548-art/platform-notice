"""대시보드 큐레이션(notices/monthly/news/sites JSON)을 홈페이지 data.enc.json에 합친다.
사용: python3 -I sync_homepage.py <repo> <notices.json> <monthly.json> <news.json>
- 공지: 대시보드 공지 + 홈페이지에만 있는 공지(GitHub Actions 수집분)를 합침. 중복 판정은 collector.notice_keys.
- monthly: 홈페이지 목록에 대시보드 항목을 id 기준으로 덮어쓰고 새 id는 뒤에 붙임.
- news: 대시보드 것으로 교체. sites: 홈페이지 것 유지.
"""
import json, sys, subprocess, datetime, os
repo, fn, fm, fw = sys.argv[1:5]
sys.path.insert(0, os.path.join(repo, 'tools'))
from collector import notice_keys, decrypt
home = decrypt('0001', os.path.join(repo, 'data.enc.json'))
dash = json.load(open(fn, encoding='utf-8'))
keys = set()
for n in dash: keys |= notice_keys(n)
extra = [n for n in home['notices'] if not (notice_keys(n) & keys)]
notices = sorted(dash + extra, key=lambda x: x.get('date', ''), reverse=True)
upd = {m['id']: m for m in json.load(open(fm, encoding='utf-8'))}
monthly = [upd.pop(m['id'], m) for m in home['monthly']] + list(upd.values())
tmp = '/tmp/pn_sync'; os.makedirs(tmp, exist_ok=True)
for name, obj in [('notices', notices), ('monthly', monthly), ('sites', home['sites'])]:
    json.dump(obj, open(f'{tmp}/{name}.json', 'w'), ensure_ascii=False)
now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).strftime('%Y-%m-%d %H:%M')
subprocess.run(['python3', 'tools/build_data.py', '0001', f'{tmp}/notices.json', f'{tmp}/monthly.json', f'{tmp}/sites.json', fw, 'data.enc.json', now], cwd=repo, check=True)
print(f'notices {len(notices)} (homepage-only kept {len(extra)}), detail {sum(1 for x in notices if x.get("detail"))}, monthly {len(monthly)}, news {len(json.load(open(fw)))}')
