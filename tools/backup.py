#!/usr/bin/env python3
"""Nightly backup of everything the website stores online (Supabase): entries, meter readings, cash counts,
share links, receipt numbers, and the encrypted meter photos. Rows are saved exactly as stored. They are
already encrypted in the browser, so a backup can only be read with the site password.
Usage: python3 tools/backup.py OUT_DIR   (reads the public URL and publishable key from docs/config.js)"""
import json, os, re, sys, urllib.request, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = open(os.path.join(ROOT, 'src', 'config.js')).read()   # src, not the minified docs copy (backups failed from 10 Dec 2026 because of that)
URL = re.search(r"url:\s*['\"]([^'\"]+)['\"]", cfg).group(1).rstrip('/'); KEY = re.search(r"key:\s*['\"]([^'\"]+)['\"]", cfg).group(1)
H = {'apikey': KEY, 'Authorization': 'Bearer ' + KEY}
TABLES = {'entries': 'created_at', 'meter_readings': 'created_at', 'shift_counts': 'created_at', 'shares': 'created_at', 'receipt_numbers': 'no'}

def get(path, extra=None, data=None):
    req = urllib.request.Request(URL + path, headers={**H, **(extra or {})}, data=data)
    with urllib.request.urlopen(req, timeout=60) as r: return r.read()

out = sys.argv[1]; os.makedirs(os.path.join(out, 'photos'), exist_ok=True)
tables = {}
for tb, order in TABLES.items():
    rows, start = [], 0
    while True:
        part = json.loads(get(f'/rest/v1/{tb}?select=*&order={order}.asc', {'Range': f'{start}-{start + 999}'}))
        rows += part
        if len(part) < 1000: break
        start += 1000
    tables[tb] = rows
day = datetime.date.today().isoformat()
snap = {'kind': 'service-times-backup', 'v': 1, 'made': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'by': 'nightly', 'tables': tables}
json.dump(snap, open(os.path.join(out, f'{day}.json'), 'w'), separators=(',', ':'))
json.dump(snap, open(os.path.join(out, 'latest.json'), 'w'), separators=(',', ':'))
# meter photos: copy only new ones (each is an encrypted blob)
new = 0
try:
    objs, off = [], 0
    while True:
        part = json.loads(get('/storage/v1/object/list/meter-photos', {'Content-Type': 'application/json'},
                              json.dumps({'prefix': '', 'limit': 1000, 'offset': off, 'sortBy': {'column': 'name', 'order': 'asc'}}).encode()))
        objs += part
        if len(part) < 1000: break
        off += 1000
    def walk(prefix, items):
        global new
        for o in items:
            name = prefix + o['name']
            if o.get('id') is None:   # a folder
                walk(name + '/', json.loads(get('/storage/v1/object/list/meter-photos', {'Content-Type': 'application/json'},
                     json.dumps({'prefix': name + '/', 'limit': 1000}).encode())))
                continue
            dst = os.path.join(out, 'photos', name.replace('/', '__'))
            if not os.path.exists(dst): open(dst, 'wb').write(get('/storage/v1/object/meter-photos/' + name)); new += 1
    walk('', objs)
except Exception as e:
    print('photos skipped:', e)
print(day, {k: len(v) for k, v in tables.items()}, 'new photos', new)
# keep daily files for 60 days; latest.json and photos are always kept
files = sorted(f for f in os.listdir(out) if re.match(r'\d{4}-\d\d-\d\d\.json$', f))
for f in files[:-60]: os.remove(os.path.join(out, f))
