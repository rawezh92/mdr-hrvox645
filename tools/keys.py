"""Master key (encrypts the data file) and entries key (encrypts entries saved online).
Both live in a private key file that is never committed. Create once; keep it safe:
losing it means re-creating every login and losing unread online entries."""
import os, json, base64, secrets
KEYS = os.environ.get('ST_KEYS', '/mnt/project-files/website/.secrets/keys.json')
def load_keys(create=False):
    if not os.path.exists(KEYS):
        if not create: raise SystemExit(f'No key file at {KEYS}. Run tools/users.py once to create it.')
        os.makedirs(os.path.dirname(KEYS), exist_ok=True)
        json.dump({'mk': base64.b64encode(secrets.token_bytes(32)).decode(), 'ek': base64.b64encode(secrets.token_bytes(32)).decode()}, open(KEYS, 'w'))
    k = json.load(open(KEYS))
    return base64.b64decode(k['mk']), base64.b64decode(k['ek'])

def load_rk():
    """Reader key: opens the small meter file (no names or money) and the meter readings and photos.
    Created on first use. Admin and staff get it inside the data file; meter readers get only this key."""
    k = json.load(open(KEYS))
    if 'rk' not in k:
        k['rk'] = base64.b64encode(secrets.token_bytes(32)).decode(); json.dump(k, open(KEYS, 'w'))
    return base64.b64decode(k['rk'])
