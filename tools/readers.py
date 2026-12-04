#!/usr/bin/env python3
"""Meter reader logins (phone page meter.html). A reader can only add meter readings and photos.
  python3 tools/readers.py set "Musaab" 123456 ckb     # name, 6-digit PIN, language (ckb, ar, en)
  python3 tools/readers.py remove "Musaab"
  python3 tools/readers.py list
Each login stores the reader key encrypted with that person's PIN in docs/readers.json.
The reader key opens only docs/meter.enc.json (apartment numbers and last readings: no names, phones or money)
and the readings and photos they upload. Commit and push docs/readers.json afterwards."""
import sys, os, json, base64, secrets
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes
sys.path.insert(0, os.path.dirname(__file__))
from keys import load_rk
F = os.path.join(os.path.dirname(__file__), '..', 'docs', 'readers.json')
ITER = 600_000
users = json.load(open(F)) if os.path.exists(F) else {}
b64 = lambda x: base64.b64encode(x).decode()
cmd = sys.argv[1] if len(sys.argv) > 1 else 'list'
if cmd == 'set':
    name, pin = sys.argv[2], sys.argv[3]
    lang = sys.argv[4] if len(sys.argv) > 4 else 'ckb'
    assert pin.isdigit() and len(pin) >= 6, 'PIN must be at least 6 digits'
    rk = load_rk()
    salt, iv = secrets.token_bytes(16), secrets.token_bytes(12)
    kek = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITER).derive(pin.encode())
    body = json.dumps({'rk': b64(rk), 'role': 'reader', 'name': name, 'lang': lang}).encode()
    users[name] = {'salt': b64(salt), 'iter': ITER, 'iv': b64(iv), 'ct': b64(AESGCM(kek).encrypt(iv, body, None))}
elif cmd == 'remove':
    users.pop(sys.argv[2], None)
json.dump(users, open(F, 'w'), indent=1, ensure_ascii=False)
print('Meter readers:', ', '.join(users) or 'none')
