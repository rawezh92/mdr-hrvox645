#!/usr/bin/env python3
"""Manage personal logins.
  python3 tools/users.py set "Gulala" 'her-password' staff ckb   # add or change (roles: admin, staff, viewer; language: en, ckb, ar)
  python3 tools/users.py remove "Gulala"
  python3 tools/users.py list
Each login stores the master and entries keys encrypted with that person's password (PBKDF2-SHA256 + AES-GCM)
in docs/users.json. Commit and push docs/users.json afterwards."""
import sys, os, json, base64, secrets
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes
sys.path.insert(0, os.path.dirname(__file__))
from keys import load_keys
F = os.path.join(os.path.dirname(__file__), '..', 'docs', 'users.json')
ITER = 310_000
users = json.load(open(F)) if os.path.exists(F) else {}
b64 = lambda x: base64.b64encode(x).decode()
cmd = sys.argv[1] if len(sys.argv) > 1 else 'list'
if cmd == 'set':
    name, pw, role = sys.argv[2], sys.argv[3], (sys.argv[4] if len(sys.argv) > 4 else 'staff')
    lang = sys.argv[5] if len(sys.argv) > 5 else 'ckb'   # default language: en, ckb or ar
    assert role in ('admin', 'staff', 'viewer')
    mk, ek = load_keys(create=True)
    salt, iv = secrets.token_bytes(16), secrets.token_bytes(12)
    kek = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITER).derive(pw.encode())
    body = json.dumps({'mk': b64(mk), 'ek': b64(ek), 'role': role, 'name': name, 'lang': lang}).encode()
    users[name] = {'salt': b64(salt), 'iter': ITER, 'iv': b64(iv), 'ct': b64(AESGCM(kek).encrypt(iv, body, None))}
elif cmd == 'remove':
    users.pop(sys.argv[2], None)
json.dump(users, open(F, 'w'), indent=1, ensure_ascii=False)
print('Logins:', ', '.join(users) or 'none')
