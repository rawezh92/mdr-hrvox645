#!/usr/bin/env python3
"""Put back rows from a backup file into Supabase. Only rows that are missing are added; nothing is overwritten
or deleted. Needs the Supabase SECRET key, typed at the prompt (never saved), because the website's key
cannot add reviewed meter readings or receipt numbers.
Usage: python3 tools/restore.py BACKUP.json [--dry-run]"""
import json, os, re, sys, getpass, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = re.search(r"""url:\s*["']([^"']+)["']""", open(os.path.join(ROOT, 'docs', 'config.js')).read()).group(1).rstrip('/')
snap = json.load(open(sys.argv[1])); dry = '--dry-run' in sys.argv
assert snap.get('kind') == 'service-times-backup', 'not a Service Time backup file'
key = None if dry else getpass.getpass('Supabase secret key (not saved): ').strip()
for tb, rows in snap['tables'].items():
    pk = 'no' if tb == 'receipt_numbers' else 'id'
    if dry: print(tb, len(rows), 'rows in the backup'); continue
    H = {'apikey': key, 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'}
    have = {r[pk] for r in json.loads(urllib.request.urlopen(urllib.request.Request(f'{URL}/rest/v1/{tb}?select={pk}', headers={**H, 'Range': '0-99999'})).read())}
    miss = [r for r in rows if r[pk] not in have]
    for i in range(0, len(miss), 200):
        body = json.dumps(miss[i:i + 200]).encode()
        urllib.request.urlopen(urllib.request.Request(f'{URL}/rest/v1/{tb}', data=body, method='POST',
            headers={**H, 'Prefer': 'resolution=ignore-duplicates,return=minimal'}))
    print(tb, 'added', len(miss), 'of', len(rows))
