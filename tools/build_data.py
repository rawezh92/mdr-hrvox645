#!/usr/bin/env python3
"""Build the website's data file from the master workbook.

Usage:
  python3 tools/build_data.py "Service Times - Master Data.xlsx" docs/data.enc.json
  (needs the key file named by ST_KEYS, default /mnt/project-files/website/.secrets/keys.json)

Reads the master workbook, turns each tab into a normalised table (see schema.sql),
then gzips and encrypts it with AES-256-GCM. The key is derived from the password
with PBKDF2-SHA256, so the published file is unreadable without the password.
"""
import sys, os, json, re, gzip, base64, datetime, getpass, secrets
import openpyxl
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

SRC, OUT = sys.argv[1], sys.argv[2]
ITER = 310_000
MON = {'Jan':1,'Feb':2,'Mar':3,'Apr':4,'May':5,'Jun':6,'Jul':7,'Aug':8,'Sep':9,'Oct':10,'Nov':11,'Dec':12}
YEAR = 2026

def d(v):
    if isinstance(v, datetime.datetime): return v.strftime('%Y-%m-%d')
    if isinstance(v, datetime.date): return v.isoformat()
    return None
def s(v):
    if v is None: return None
    v = str(v).strip()
    return v or None
def n(v):
    if v is None or v == '': return None
    try: return round(float(v), 2) if not float(v).is_integer() else int(float(v))
    except Exception: return None
def near_ym(mo, ref=None):   # month number -> 'YYYY-MM' in the year closest to the reference date (no fixed year, 25 Dec 2026)
    if not ref: return f'{YEAR + (1 if mo < 6 else 0)}-{mo:02d}'   # the project started in June 2026: Jan-May belong to 2027
    y0, m0 = int(ref[:4]), int(ref[5:7])
    y = min((y0 - 1, y0, y0 + 1), key=lambda y: abs((y * 12 + mo) - (y0 * 12 + m0)))
    return f'{y}-{mo:02d}'
def mkey(m, ref=None):  # 'Aug' -> '2026-08'
    return near_ym(MON[m], ref) if m in MON else None
def months_list(txt, ref=None):
    if not txt: return []
    out = []
    for p in re.split(r'[,\s+]+', str(txt)):
        if p.isdigit() and 1 <= int(p) <= 12: out.append(near_ym(int(p), ref))
        elif p[:3] in MON: out.append(mkey(p[:3], ref))
    return out

wb = openpyxl.load_workbook(SRC, data_only=True)
def rows(name, start):
    return [r for r in wb[name].iter_rows(min_row=start, values_only=True) if any(x is not None for x in r)]

# ---- units + residents
units = []
for r in rows('Units', 2):
    b = 'B' if r[0] == 'Building B' else 'C' if r[0] == 'Building C' else r[0]
    units.append(dict(id=r[1], building=b, floor=n(r[2]), size=n(r[3]), fee=n(r[4]),
        sold=s(r[5]), inhabited=s(r[6]), evidence=s(r[7]), handover=d(r[8]), feeStart=d(r[9]),
        resident=s(r[10]), phone=s(r[11]), ownerTenant=s(r[12]), single=s(r[13]), nationality=s(r[14]),
        notes=s(r[17])))

# corrections from Rawezh that the uploaded file lacks (5 Dec 2026). B901: Maria lives there, but the file has no resident, handover date
# or meter reading. The fee start is left empty until the move-in date is known, so nothing is charged by guess.
FIX = {'B901': dict(resident='ماریا (Maria)', inhabited='Yes', evidence='Rawezh, 5 Dec 2026: Maria is a resident', feeStart=None),
       # Rawezh, 9 Dec 2026: C307 has its handover and clearance (dates not on file), so it is lived in; Building C fees start in December
       # Rawezh, 9 Dec 2026: the clearance date 17/12/2026 in Due Payments of Building B is a typo for 12/07/2026
       'B1207': dict(handover='2026-07-12', feeStart='2026-07-12', dateNote='Was 2026-12-17 in "Due Payments of Building B" (Received Date); a typo for 2026-07-12, corrected on Rawezh\'s word, 9 Dec 2026.'),
       'C307': dict(inhabited='Yes', evidence='Rawezh, 9 Dec 2026: has handover and security clearance', feeStart='2026-12-01')}
for u in units:
    if u['id'] in FIX: u.update(FIX[u['id']])
# Building B contact list (4 handwritten pages, Rawezh, 8 Dec 2026): owner from the sale list, tenant, phone. Read from the file so
# personal data stays out of the code. A newer phone becomes the main one; the older one is kept and shown.
CONTACTS = os.environ.get('ST_CONTACTS', '/mnt/project-files/website/contacts/Building B contacts.xlsx|/mnt/project-files/website/contacts/Building C contacts.xlsx').split('|')
CNOTES = os.environ.get('ST_CONTACT_NOTES', '/mnt/project-files/website/.secrets/contacts-notes.json')
# Floors 22-24 have fewer apartments (22: 6, 23: 3, 24: 2 penthouses); old lists put some residents a floor too high (Rawezh, 9 Dec 2026)
MOVE = {'C2403': 'C2303'}
for frm, to in MOVE.items():
    A = next(u for u in units if u['id'] == frm); B = next(u for u in units if u['id'] == to)
    A['id'], B['id'] = to, frm; A['floor'], B['floor'] = B['floor'], A['floor']
    ia, ib = units.index(A), units.index(B); units[ia], units[ib] = B, A
# Apartments that don't exist: floor 22 has 2201-2206, floor 23 has 2301-2303, floor 24 has 2401-2402, in B and C (Rawezh, 9 Dec 2026).
# Their rows are kept in website/archive/Removed records.xlsx.
NOT_REAL = {f'{b}{f}{n:02d}' for b in 'BC' for f, last in ((22, 6), (23, 3), (24, 2)) for n in range(last + 1, 10)}
REMOVED_UNITS = [u for u in units if u['id'] in NOT_REAL]
units = [u for u in units if u['id'] not in NOT_REAL]
UB = {u['id']: u for u in units}
CN = json.load(open(CNOTES)) if os.path.exists(CNOTES) else {}
for k, v in CN.items():   # resident typed under the wrong apartment in the old list (Rawezh)
    if v.get('clear') and k in UB:
        for f in ('resident', 'phone', 'ownerTenant'): UB[k].pop(f, None)
        UB[k]['inhabited'] = 'No'; UB[k]['feeStart'] = None; UB[k]['evidence'] = 'duplicate line in the old resident list'
        UB[k]['contactCheck'] = v.get('check')
# Hawder is C2303; the contact list still writes C2403, which does not exist (Rawezh, 9 Dec 2026)
CMOVE = {'C2403': 'C2303'}
for cf in [f for f in CONTACTS if os.path.exists(f)]:
    for r in openpyxl.load_workbook(cf, data_only=True).active.iter_rows(min_row=2, values_only=True):
        if not r[0]: continue
        r = list(r); r[0] = str(r[0]).strip().upper(); r[0] = CMOVE.get(r[0], r[0])
        if isinstance(r[3], (int, float)): r[3] = '0' + str(int(r[3]))   # typed as a number, leading 0 lost
        if r[0] not in UB: continue
        if CN.get(r[0], {}).get('skip'): UB[r[0]]['contactCheck'] = CN[r[0]]['check']; continue
        u = UB[r[0]]; owner, tenant, ph = r[1], r[2], str(r[3] or '').strip()
        if owner: u['owner'] = owner
        u['tenant'] = tenant if tenant and tenant != owner else None
        if not u.get('resident') and 'VIP' not in str(u.get('sold') or ''): u['resident'] = u['tenant'] or owner
        if CN.get(r[0], {}).get('resFix') and u['tenant']: u['resident'] = u['tenant']   # name corrected by Rawezh
        if u['tenant'] and not u.get('ownerTenant'): u['ownerTenant'] = 'Tenant'
        if owner and not u['tenant']: u['ownerTenant'] = 'Owner'   # owner lives there himself (Rawezh, 9 Dec 2026)
        dig = re.sub(r'\D', '', ph)
        ok = '?' not in ph and (ph.startswith('+') or len(dig) == 11)
        new = ph if ph.startswith('+') else dig.lstrip('0')
        if ph and ok and new != str(u.get('phone') or ''):
            if u.get('phone') and re.sub(r'\D', '', str(u['phone'])) != dig.lstrip('0'): u['phoneOld'] = u['phone']
            u['phone'] = new
        elif ph and not ok: u['phoneList'] = ph
        if CN.get(r[0], {}).get('check'): u['contactCheck'] = CN[r[0]]['check']
# Residents who moved to another apartment (Rawezh, 24 Dec 2026). The old apartment keeps its history and what it owes;
# the new one shows the same resident. No fee start in the new one until it is decided (nothing charged by guess).
MOVED = {'B1807': dict(to='B1707', said='Rawezh, 24 Dec 2026', when='about 13 Dec 2026 (moving cost paid 13 Dec, cash out receipt 286)')}
UM = {u['id']: u for u in units}
for frm, m in MOVED.items():
    A, B = UM[frm], UM[m['to']]
    for k in ('resident', 'tenant', 'phone', 'phoneOld', 'ownerTenant', 'nationality', 'single'):
        if A.get(k) and not B.get(k): B[k] = A[k]
    B.update(inhabited='Yes', feeStart=None, evidence=f"Resident moved here from {frm} ({m['said']})")
    A['movedTo'] = dict(unit=m['to'], said=m['said'], when=m['when'])
    B['movedFrom'] = dict(unit=frm, said=m['said'], when=m['when'])

# ---- cash book ledger
tx = []
for r in rows('Transactions', 2):
    (i, dt, bm, sh, srow, no, rec, desc, note, cat, dr, inc, exp, bld, unit, mc, fl) = r[:17]
    tx.append(dict(id=i, date=d(dt), month=mkey(bm) if bm else None, sheet=s(sh), row=n(srow), no=s(no),
        receipt=s(rec), desc=s(desc) or '', note=s(note), cat=cat, dir=s(dr),
        inc=n(inc) or 0, exp=n(exp) or 0, unit=s(unit), months=months_list(mc, d(dt)),
        allMonths=(mc == 'all months up to payment'), flags=s(fl)))

# ---- meter readings / electricity bills
meter = []
for r in rows('Meter bills', 2):
    meter.append(dict(unit=r[1], month=mkey(r[2]), prev=n(r[3]), cur=n(r[4]), kwh=n(r[5]), bill=n(r[6]),
        billable=(r[7] == 'Yes'), flags=s(r[8])))
# Repeated readings are not errors (Rawezh, 12 Dec 2026): either nobody lives there (no usage), or the reading list was copied
# and the old reading stays until the new one replaces it. A month that repeats the previous month's readings is not billed again.
_last = {}
for b in sorted(meter, key=lambda b: (b['unit'], b['month'] or '')):
    if b['cur'] is not None and b['prev'] is not None and b['cur'] == b['prev']: b['note'] = 'no usage (empty unit)'
    p = _last.get(b['unit'])
    if p and b['billable'] and p['month'] != b['month'] and p['cur'] == b['cur'] and p['prev'] == b['prev'] and (b['kwh'] or 0) > 0:
        b.update(billable=False, note='old reading carried over, waiting for the new one'); continue
    if b['billable']: _last[b['unit']] = b

# ---- old colour sheet (Building B) for reconciliation
colour = []
for r in rows('Building B check', 2):
    colour.append(dict(unit=r[0], elecGreen=months_list(r[1]), servOrange=months_list(r[5]),
        check=s(r[9]), octList=s(r[10])))

stickers = [dict(unit=s(r[0]), code=s(r[1]), plate=s(r[2]), owner=s(r[3]), doc=s(r[4]), car=s(r[5]),
                 date=d(r[6]), flags=s(r[8])) for r in rows('Car stickers', 2)]
# Since 24 Dec 2026 the sticker form itself is read (Rawezh sends it updated): apartment typed as "B 504", "C2403" and so on
STICK = os.environ.get('ST_STICKERS', '/mnt/project-files/Files/sticker form.xlsx')
if os.path.exists(STICK):
    stickers = []
    for r in openpyxl.load_workbook(STICK, data_only=True)['tower B'].iter_rows(min_row=2, values_only=True):
        if not any(r[:6]): continue
        raw = s(r[0]) or ''; u = re.sub(r'\s+', '', raw).upper(); u = CMOVE.get(u, u)
        fl = None if re.fullmatch(r'[BC]\d+', u) and u in UB else ('apartment not written' if not raw else 'villa' if re.match(r'V', u) else f'apartment "{raw}" is not on the list')
        stickers.append(dict(unit=u if re.fullmatch(r'[BC]\d+', u) else raw or None, code=s(r[1]), plate=s(r[2]), owner=s(r[3]), doc=s(r[4]), car=s(r[5]), date=d(r[6]), flags=fl))
feeChecks = [dict(source=s(r[0]), unit=s(r[1]), months=s(r[2]), feeWritten=n(r[3]), tableFee=n(r[4]),
                  paid=n(r[5]), tableAmount=n(r[6]), diff=n(r[7]), note=s(r[8]))
             for r in rows('Fee checks', 3) if r[1]]
missing = [dict(no=n(r[0]), priority=s(r[1]), what=s(r[2]), where=s(r[3]), details=s(r[4]), how=s(r[5]), status=s(r[6]))
           for r in rows('Missing data', 2)]

config = dict(
    built=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),
    source=os.path.basename(SRC),
    feeByLastDigit={'5':51200,'9':51200,'7':78400,'2':81600,'3':81600,'1':115000,'4':115000,'6':135000,'8':135000},
    sizeByLastDigit={'5':64,'9':64,'7':98,'2':102,'3':102,'1':160,'4':160,'6':201,'8':201},
    discounts={'2026-08':0.25,'2026-09':0.50,'2026-10':0.25},
    discountsBld={'C': {'2026-12': 0.50}},   # Building C's first month (December 2026) at half price, billed in January 2027 (Rawezh, 24 Dec 2026)
    serviceStart={'B':'2026-08','C':'2026-12'},
    tariff=[[400,72],[400,108],[400,175],[400,265],[None,350]],
    vipNoFee=['B201','B207'],
    # apartments that pay nothing or have a special arrangement (to confirm with Rawezh)
    special={
        'B201': {'type':'free', 'reason':'VIP guest room'},
        'B207': {'type':'free', 'reason':'VIP guest room'},
        'B1501': {'type':'free', 'reason':'Owner / manager (VIP in sales list)'},
        'B2401': {'type':'free', 'reason':'Owner / manager (VIP in sales list)'},
        'C2004': {'type':'free', 'reason':'Owner / manager (VIP in sales list)'},
        # Fee waiver not decided yet (Rawezh, 24 Dec 2026): nothing forgiven, only shown to staff
        'B1807': {'type':'pending', 'reason':'Moved to B1707 because the apartment had issues; service fee waiver not decided yet (Rawezh, 24 Dec 2026)'},
        'B1707': {'type':'pending', 'reason':'Resident moved here from B1807 because that apartment had issues; service fee waiver not decided yet (Rawezh, 24 Dec 2026)'},
        # B308 and B408 had Shekh Mahmud's discount until November 2026; full fee from December (Rawezh, 4 Dec 2026)
    },
)
# Old electricity debt before June 2026 (Qarzi karaba: estimate by apartment size before meters were read).
# From the Building B report; cell colour: green = paid, red = not paid, grey = not marked in the original sheet.
OLD_DEBT = os.environ.get('ST_OLD_DEBT', '/mnt/project-files/Files/Building B - Electricity incl. Debt before June.xlsx')
oldDebt = []
if os.path.exists(OLD_DEBT):
    ws = openpyxl.load_workbook(OLD_DEBT).active
    for r in ws.iter_rows(min_row=5):
        u, amt = s(r[0].value), r[1].value
        if not u or not re.fullmatch(r'[BC]\d+', u) or not isinstance(amt, (int, float)) or amt <= 0: continue
        rgb = (r[1].fill.fgColor.rgb or '').upper()
        oldDebt.append(dict(unit=u, amount=round(amt), status='paid' if rgb.endswith('C6EFCE') else 'unpaid' if rgb.endswith('FFC7CE') else 'unmarked'))
# Business (real estate) area on the ground floors: electricity only, flat 185 IQD/kWh in the file (Rawezh, 5 Dec 2026).
# One sheet per reading period; green fill on the shop name = paid (same colour rule as the other sheets).
BIZ = os.environ.get('ST_BIZ', '/mnt/project-files/Files/Business area - Electricity (عقارات).xlsx')
biz = []
def dd(v):
    if isinstance(v, datetime.datetime): return f'{v.year}-{v.day:02d}-{v.month:02d}'   # typed d/m, stored by Excel as m/d
    m = re.fullmatch(r'\s*(\d{1,2})/(\d{1,2})/(\d{4})\s*', str(v or ''))
    return f'{m.group(3)}-{int(m.group(2)):02d}-{int(m.group(1)):02d}' if m else None
if os.path.exists(BIZ):
    bw = openpyxl.load_workbook(BIZ); bv = openpyxl.load_workbook(BIZ, data_only=True)
    for name in bw.sheetnames:
        wf, wv = bw[name], bv[name]
        for i, (rf, rv) in enumerate(zip(wf.iter_rows(min_row=2), wv.iter_rows(min_row=2, values_only=True)), start=2):
            shop, owner = rv[0], rv[1]
            if s(owner) and s(owner).lower() == 'location' and str(shop).strip() == '15': owner = 'VAN STYLE'   # shop 15 "location" is Van Style barbershop (Rawezh, 21 Dec 2026)
            if shop is None and not owner: continue
            rate = None
            f = rf[5].value
            if isinstance(f, str):
                m = re.search(r'\*\s*(\d+(?:\.\d+)?)', f); rate = float(m.group(1)) if m else None
            prev, cur = n(rv[2]), n(rv[3])
            kwh = round(cur - prev, 2) if cur is not None and prev is not None else None
            rgb = (rf[1].fill.fgColor.rgb or '') if rf[1].fill and rf[1].fill.fgColor and isinstance(rf[1].fill.fgColor.rgb, str) else ''
            biz.append(dict(sheet=name, row=i, shop=str(shop).strip() if shop is not None else None, owner=s(owner) if owner not in (0, '0') else None,
                prev=prev, cur=cur, kwh=kwh, rate=rate or 185, bill=round(kwh * (rate or 185)) if kwh is not None else None,
                fromD=dd(rv[6]), toD=dd(rv[7]), paid=rgb.upper().endswith('C6EFCE'), colM=n(rv[12]) if len(rv) > 12 else None))
# Tower C electricity sheet: green fill on the apartment number = paid (Rawezh's colour rule). Sheet "Tower C" = Oct 2026, "NOV 11" = Nov 2026.
TC = os.environ.get('ST_TOWER_C', '/mnt/project-files/Files/Tower C.xlsx')
cGreen = []
if os.path.exists(TC):
    for name, mon in (('Tower C', '2026-10'), ('NOV 11', '2026-11')):
        tw = openpyxl.load_workbook(TC)
        if name not in tw.sheetnames: continue
        for r in tw[name].iter_rows(min_row=2):
            u = s(r[0].value); rgb = r[0].fill.fgColor.rgb if isinstance(r[0].fill.fgColor.rgb, str) else ''
            if u and re.fullmatch(r'C\d+', u) and rgb.upper().endswith('C6EFCE'): cGreen.append(dict(unit=u, month=mon))
# Smart meters (Towers B and C): grid floor x apartment position, colour = status (legend in the file, 5 Dec 2026).
SM = os.environ.get('ST_SMART', '/mnt/project-files/Files/Tower BC smart meter.xlsx')
smart = {}
if os.path.exists(SM):
    sw = openpyxl.load_workbook(SM); ST = {'FF00B050': 'installed', 'FFFF0000': 'not labelled', 'FFFFFF00': 'in progress'}
    for name, pre in (('Tower B', 'B'), ('Tower C', 'C')):
        if name not in sw.sheetnames: continue
        for row in sw[name].iter_rows(min_row=2):
            f = row[0].value
            if not isinstance(f, int): continue
            for x in row[1:10]:
                rgb = x.fill.fgColor.rgb if isinstance(x.fill.fgColor.rgb, str) else None
                if rgb in ST: smart[f'{pre}{f}{x.column - 1:02d}'] = ST[rgb]
# Payments and debt changes Rawezh gave in chat that are not in the cash book yet (kept in the encrypted data, not the public code).
# Each is flagged on the site so it is not entered twice.
MANUAL = [
    # B1107, 5 Dec 2026: paid $100 = 167,000 IQD (rate 1,670). Covers Oct+Nov service fee and the old debt, which the team cut from 60,000 to 30,000.
    # The 200 short is written off (1,000 rule). Aug+Sep fees were already paid. Approved by Rawezh in chat.
    dict(unit='B1107', date='2026-12-05', at='2026-12-05T13:50:00+03:00', cat='Service fee', inc=137200, months=['2026-10', '2026-11'], desc='$100 (167,000 IQD) part 1: service fee Oct + Nov'),
    dict(unit='B1107', date='2026-12-05', at='2026-12-05T13:50:00+03:00', cat='Electricity', inc=29800, months=['old'], writeOff=200, desc='$100 (167,000 IQD) part 2: old debt before June (cut to 30,000)'),
    # B1001, 5 Dec 2026: receive date March, but the resident proved they moved in only 2 months ago. The team forgave everything before
    # October. Paid 201,000 for Oct (25% off, 86,250) + Nov (115,000) = 201,250 -> 250 written off; 16,500 for Oct + Nov electricity
    # (11,153 + 5,443 = 16,596) -> 96 written off (1,000 rule). Approved by Rawezh in chat.
    dict(unit='B1001', date='2026-12-05', at='2026-12-05T14:27:00+03:00', cat='Service fee', inc=201000, months=['2026-10', '2026-11'], writeOff=250, desc='Service fee Oct + Nov (earlier months forgiven)'),
    dict(unit='B1001', date='2026-12-05', at='2026-12-05T14:27:00+03:00', cat='Electricity', inc=16500, months=['2026-10', '2026-11'], writeOff=96, desc='Electricity Oct + Nov'),
    # Entrance smart cards entered by Rawezh (handwritten list on Qandil's sheet, sent by Rawezh, 5 Dec 2026), 3,000 each. Names on the list that differ
    # from the site's resident were confirmed by Rawezh as family members (see config['family']).
    dict(unit='B401', date='2026-12-05', at='2026-12-05T15:40:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='د. مهدی', by='Rawezh', desc='2 entrance smart cards (د. مهدی)'),
    dict(unit='B1107', date='2026-12-05', at='2026-12-05T15:40:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='سیڤان', by='Rawezh', desc='2 entrance smart cards (سیڤان)'),
    dict(unit='B906', date='2026-12-05', at='2026-12-05T15:40:00+03:00', cat='Entrance smart card', item='entryCard', qty=1, inc=3000, party='ئیسراء', by='Rawezh', desc='1 entrance smart card (ئیسراء)'),
    dict(unit='B1109', date='2026-12-05', at='2026-12-05T15:40:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='هیام', by='Rawezh', desc='2 entrance smart cards (هیام)'),
    dict(unit='B204', date='2026-12-05', at='2026-12-05T15:40:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='لەندی', by='Rawezh', desc='2 entrance smart cards (لەندی)'),
    dict(unit='B1207', date='2026-12-05', at='2026-12-05T15:40:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='کاک میران', by='Rawezh', desc='2 entrance smart cards (کاک میران)'),
    dict(unit='B2102', date='2026-12-05', at='2026-12-05T15:40:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='کاک فاتح', by='Rawezh', desc='2 entrance smart cards (کاک فاتح)'),
    dict(unit='B1603', date='2026-12-05', at='2026-12-05T15:40:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='پەخشان', by='Rawezh', desc='2 entrance smart cards (پەخشان)'),
    dict(unit='B1704', date='2026-12-05', at='2026-12-05T15:40:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='یادگار', by='Rawezh', desc='2 entrance smart cards (یادگار)'),
    dict(unit='B1007', date='2026-12-05', at='2026-12-05T15:40:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='محمد', by='Rawezh', desc='2 entrance smart cards (محمد)'),
    # Second entrance card sheet, entered by Rawezh (photo sent 5 Dec 2026), 3,000 each. C306 crossed out on the sheet: not recorded.
    dict(unit='B709', date='2026-12-05', at='2026-12-05T17:00:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='کاک سەردار', by='Rawezh', desc='2 entrance smart cards (کاک سەردار)'),
    dict(unit='B809', date='2026-12-05', at='2026-12-05T17:00:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='علی ولید', by='Rawezh', desc='2 entrance smart cards (علی ولید)'),
    dict(unit='B704', date='2026-12-05', at='2026-12-05T17:00:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='شاهێن', by='Rawezh', desc='2 entrance smart cards (شاهێن)'),
    dict(unit='B905', date='2026-12-05', at='2026-12-05T17:00:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='فاتیمە', by='Rawezh', desc='2 entrance smart cards (فاتیمە)'),
    dict(unit='B702', date='2026-12-05', at='2026-12-05T17:00:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='لێزان', by='Rawezh', desc='2 entrance smart cards (لێزان)'),
    dict(unit='B2101', date='2026-12-05', at='2026-12-05T17:00:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party=None, by='Rawezh', desc='2 entrance smart cards'),
    dict(unit='B202', date='2026-12-05', at='2026-12-05T17:00:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='ڕۆژان خان', by='Rawezh', desc='2 entrance smart cards (ڕۆژان خان)'),
    dict(unit='B1502', date='2026-12-05', at='2026-12-05T17:00:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='هۆشەنگ', by='Rawezh', desc='2 entrance smart cards (هۆشەنگ)'),
    dict(unit='B1001', date='2026-12-05', at='2026-12-05T17:03:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party=None, by='Rawezh', desc='2 entrance smart cards'),   # from the second photo, count confirmed by Rawezh
    dict(unit='B1708', date='2026-12-05', at='2026-12-05T17:00:00+03:00', cat='Entrance smart card', item='entryCard', qty=1, inc=3000, party=None, by='Rawezh', desc='1 entrance smart card'),
    # Third entrance card sheet, entered by Rawezh (photo sent 17:39, 5 Dec 2026). B1304 and B901 took cards but did not pay: see config['charges'].
    # The sheet says B2009 or B2005; B2005's resident is Lezan (the name on the sheet), so B2005 is used and flagged to Rawezh.
    dict(unit='B403', date='2026-12-05', at='2026-12-05T17:39:00+03:00', cat='Entrance smart card', item='entryCard', qty=1, inc=3000, party='خاتوو نیان', by='Rawezh', desc='1 entrance smart card (خاتوو نیان)'),
    dict(unit='B503', date='2026-12-05', at='2026-12-05T17:39:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='کاک ئەکرەم', by='Rawezh', desc='2 entrance smart cards (کاک ئەکرەم)'),
    dict(unit='B802', date='2026-12-05', at='2026-12-05T17:39:00+03:00', cat='Entrance smart card', item='entryCard', qty=1, inc=3000, party='کاک فەرەج', by='Rawezh', desc='1 entrance smart card (کاک فەرەج)'),
    dict(unit='B506', date='2026-12-05', at='2026-12-05T17:39:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='کاک هۆگر', by='Rawezh', desc='2 entrance smart cards (کاک هۆگر)'),
    dict(unit='B2005', date='2026-12-05', at='2026-12-05T17:39:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, inc=6000, party='کاک لزان', by='Rawezh', desc='2 entrance smart cards (کاک لزان)'),
    # B708, 16 Dec 2026 (Rawezh, sent 20:02 Baghdad time): paid in person. Service Oct (25% off, 101,250) + Nov (135,000) = 236,250 -> 236,000, 250 written off.
    # Electricity: Sep and Oct agreed at 50,000 each (the estimate at the time), Nov 55,000 (bill 55,768). Site estimates now Sep 71,640 + Oct 28,584 = 100,224,
    # so the two months together differ by 224; with Nov the shortfall is 992 -> written off (1,000 rule). Gas 5 m3 at 5,000.
    dict(unit='B708', date='2026-12-16', at='2026-12-16T20:02:00+03:00', cat='Service fee', inc=236000, months=['2026-10', '2026-11'], writeOff=250, by='Rawezh', desc='Service fee Oct + Nov'),
    dict(unit='B708', date='2026-12-16', at='2026-12-16T20:02:00+03:00', cat='LPG gas & gas card', item='lpg', qty=5, inc=25000, by='Rawezh', desc='LPG 5 m³'),
    dict(unit='B708', date='2026-12-16', at='2026-12-16T20:02:00+03:00', cat='Electricity', inc=155000, months=['2026-09', '2026-10', '2026-11'], writeOff=992, by='Rawezh', desc='Electricity Sep 50,000 + Oct 50,000 (estimated, agreed) + Nov 55,000'),
]
# ---- December 2026 cash sheet (the new Cash In / Out file), sent by Rawezh on 8 Dec 2026; merged file (two copies of the sheet, to 15 Dec) on 15 Dec 2026. Read from the file so names stay out of the code.
# Each row becomes an entry like one typed on the site: the paper receipt number and the name in "Recorded by" are kept.
DEC = os.environ.get('ST_DEC', '/mnt/project-files/master/December 2026 - Cash In Out.xlsx')
# rows already on the site (typed there, or given in chat on 5 Dec): sheet -> receipt numbers
DEC_BOOK = []   # 'unit:receipt' of site entries that the December cash sheet also has
DEC_SKIP = {'Services': {268, 283, 425, 449}, 'Electricity': {268, 273, 278, 281, 285, 254, 426}, 'LPG': {424}}   # 424-426: B708 of 16 Dec, already recorded by the manager (with write-offs)
# notes for rows whose amount differs from the price list or the bills (flagged to Rawezh, 8 Dec 2026; amounts kept as written)
DEC_NOTE = {
    ('Services', 'B2005'): 'Changing the door lock (filed under service fees in the sheet).',
    ('Services', 'B207'): 'Worker for cleaning the apartment (filed under service fees in the sheet). B207 is a VIP guest room.',
    ('Services', 'B1905'): 'Only 2 weeks of service: one week in November and one in December; the apartment is empty now (Rawezh, 8 Dec 2026).',
    ('Electricity', 'C1107'): 'C1107: the 1 Dec meter reading (192.7) is the same as the 1 Nov one, so the November bill is 0. Needs a new reading.',
    ('Electricity', 'B303'): 'No meter readings on file for B303. Rawezh, 8 Dec 2026: may be an estimate for months without a meter.',
    ('Electricity', 'B1102'): 'Bills on file since the receive date add up to 88,844. Rawezh, 8 Dec 2026: may cover 2 months without a meter.',
    # merged sheet of 15 Dec 2026: (sheet, apartment, receipt) -> note; amounts kept as written and asked about
    ('LPG', 'C903', 280): 'Written as 102 IQD in the cash sheet; corrected to 17 m³ × 7,000 = 119,000 (Rawezh, 15 Dec 2026). Receipt 280 is also B1303 on 5 Dec.',
    ('LPG', 'C1307', 384): 'Also written as C307 with the same receipt, name and amount; kept as C1307. To check on the paper receipt.',
    ('LPG', 'C2203', 412): 'Written as B2203 in the cash sheet; Inzar lives in C2203 (Rawezh, 15 Dec 2026).',
    ('LPG', 'B1706', 265): '3 m³ for 18,000 (6,000 per m³); the price from 29 Nov 2026 is 7,000.',
    ('Services', 'B705', 297): 'Written as B205 in the cash sheet; Sarwar is B705 (Rawezh, 15 Dec 2026).',
    ('Services', 'B1304', None): 'Written as 135,000 in the cash sheet; a typo, the November fee is 115,000 (Rawezh, 18 Dec 2026). No receipt number on the sheet.',
    ('Electricity', 'B503', 237): 'Paid under the name Omed; the amount matches B503\'s November bill (17,266). The resident is Sarwar; Omed may be a family member.',
    ('LPG', None, 423): 'No apartment on the sheet, only the name Muhammed. To check.',
    ('LPG', 'C408', 401): 'Written as 4 m³; 25,000 is 5 m³ at 5,000 (Rawezh, 15 Dec 2026).',
    ('Others', 'B1203', 414): 'Receipt 414 was 49,000 for 2 car stickers and the entrance cards; the note said 4 cards, Rawezh (15 Dec 2026): probably 3 cards (9,000).',
    # copy (4) of 24 Dec 2026
    ('LPG', 'C701', 456): '48,000 = 4 m³ today at 5,000 (20,000) + the earlier unpaid 4 m³ at the old price of 7,000 (28,000), as the sheet note says (Rawezh, 24 Dec 2026).',
    ('LPG', None, 465): 'No apartment on the sheet, only the name Ali Dler Xalid. To check.',
    ('LPG', 'C2009', 446): 'New gas card 40,000 plus 10,000 for installation.',
    ('Services', 'C404', 483): 'December fee paid in advance.',
    ('Electricity', 'B305', 387): 'The same payment was also written with receipt 378 (377 is the service fee, so 378 is probably the real number; 387 is also B2108 on 9 Dec).',
}
DEC_CHARGES = []   # lines marked "not paid" in the cash sheet: owed, not cash in
CAT_OUT = {'Maintenance': 'Office, equipment & supplies', 'Gas': 'LPG gas & gas card'}
def dec_rows():
    if not os.path.exists(DEC): return []
    wb = openpyxl.load_workbook(DEC, data_only=True); out = []
    def ms(v):
        v = str(v or '').replace(' ', '')
        return [near_ym(int(x), ms.ref) for x in v.split('+') if x.isdigit() and 1 <= int(x) <= 12] if re.fullmatch(r'[\d+]+', v) else []
    for sheet in ('Services', 'LPG', 'Electricity', 'Others', 'Cash out'):
        if sheet not in wb.sheetnames: continue
        for r in wb[sheet].iter_rows(min_row=5, values_only=True):
            if not isinstance(r[1], datetime.datetime): continue
            date = r[1].date().isoformat(); ms.ref = date
            if sheet == 'Cash out':
                what, to, cat, amt, rec, by, note = r[2], r[3], r[4], r[5], r[6], r[7], r[8]
                if not amt: continue
                c = 'Office, equipment & supplies' if 'سپلیت' in str(what or '') else CAT_OUT.get(cat) or ('Wages & staff' if 'موکافەئە' in str(note or '') or 'dinner' in str(what or '').lower() or 'خواردن' in str(what or '') else 'Cleaning & laundry' if 'clean' in str(what or '').lower() else 'Fuel & transport' if 'Delivery' in str(what or '') else 'Other (check)')
                if c == 'Other (check)':   # categories first seen in the merged sheet of 15 Dec 2026
                    w_ = f'{what or ""} {to or ""} {cat or ""} {note or ""}'
                    c = ('Garden & landscaping' if re.search(r'باخچە|حدیقە|حديقة|garden|jcb|دار', w_, re.I) else 'Cleaning & laundry' if re.search(r'سەرچەف|wash', w_, re.I)
                         else 'LPG gas & gas card' if 'unigas' in w_.lower() else 'Wages & staff' if re.search(r'workers|krekar|reward', w_, re.I)
                         else 'Office, equipment & supplies' if re.search(r'supplies|buy|internet|ftth', w_, re.I) else 'Other (check)')
                out.append(dict(unit=None, date=date, cat=c, dir='Out', inc=0, exp=amt, receipt=str(rec) if rec else None, by=by or 'Rawezh', party=to,
                    desc=' · '.join(str(x).strip() for x in (what, note) if x) or c, sheetName=sheet)); continue
            b, u, name = str(r[2] or '').strip(), r[3], r[4]
            if sheet in ('LPG', 'Others'): item, qty, amt, rec, by, note = r[5], r[6], r[7], r[8], r[9], r[10]
            else: item, qty, (mo, amt, rec, by, note) = None, None, r[5:10]
            m0 = re.search(r'not paid\W*([\d,]+)', str(note or ''), re.I)
            if m0 and sheet == 'LPG' and b and isinstance(u, int):   # taken, not paid: owed on the apartment page (Rawezh's rule of 5 Dec 2026)
                q = float(re.sub(r'[^\d.]', '', str(qty))) if qty else 1
                DEC_CHARGES.append(dict(unit=f'{b}{u}', date=date, at=date, cat='LPG gas & gas card', item='lpg', qty=q, amount=int(m0.group(1).replace(',', '')), who=name, by=by or 'Rawezh',
                    note=f'Receipt {rec}, December cash sheet: not paid'))
                continue
            if not amt or (rec is None and not by): continue   # e.g. a stray 222 in Services with no unit, receipt or name
            unit = f'{b}{u}' if b and isinstance(u, int) else None
            if rec in DEC_SKIP.get(sheet, ()):   # typed on the site already: that entry is in the cash book (Rawezh, 9 Dec 2026)
                if unit: DEC_BOOK.append(f'{unit}:{rec}')
                continue
            e = dict(unit=unit, date=date, dir='In', inc=amt, exp=0, receipt=str(rec) if rec else None, by=by or 'Rawezh', party=name, sheetName=sheet)
            n = DEC_NOTE.get((sheet, unit, rec)) or DEC_NOTE.get((sheet, unit)); n0 = str(note or '').strip()
            if sheet == 'Services':
                if 'kelon' in n0: e.update(cat='Installation & small jobs', desc='گۆڕینی کیلۆنی دەرگا')
                elif 'xawen' in n0: e.update(cat='Cleaning & laundry', desc='کرێکار بۆ خاوێنکردنەوەی شوقە')
                else: e.update(cat='Service fee', months=ms(mo) or (['2026-11'] if unit == 'B1905' else []), desc='خزمەتگوزاری' + (' مانگی ' + '+'.join(str(int(m[5:])) for m in ms(mo)) if ms(mo) else ''))
            elif sheet == 'Electricity':
                if str(u).lower().replace('-', '').lstrip('c0') == '10' and 'rost' in str(name).lower():   # Rost Valley, business area shop C10
                    e.update(unit=None, cat='Ground-floor businesses (aqarat)', biz='rost valy', bizSheets=['7', '9'], desc='کارەبای ROST VALY (شۆپ 10) هەموو مانگەکان تا 20/10/2026')
                else: e.update(cat='Electricity', months=ms(mo), exact=not ms(mo), desc='کارەبا' + (' مانگی ' + '+'.join(str(int(m[5:])) for m in ms(mo)) if ms(mo) else ''))
            elif sheet == 'LPG':
                q = float(re.sub(r'[^\d.]', '', str(qty))) if qty else 1
                k = {'LPG refill': 'lpg', 'New gas card': 'gasCard', 'New gas card + LPG': 'cardLpg', 'Lost gas card': 'gasCardLost'}.get(item)   # card + LPG on one receipt (Rawezh, 18 Dec 2026)
                e.update(cat='LPG gas & gas card', item=k, qty=q if k in ('lpg', 'cardLpg') else 1,
                         desc=f'LPG {q:g} m³' if k == 'lpg' else f'New gas card + LPG {q:g} m³' if k == 'cardLpg' else str(item))
            else:
                k = {'EV card small swap': 'evSmall', 'EV card small new': 'evNew', 'EV card big new': 'evBigNew', 'EV card big swap': 'evBig', 'HD Box installed': 'hdInstall',
                     'HD Box no install': 'hdOnly', 'Car sticker': 'sticker', 'Entrance card': 'entryCard'}.get(item)
                q = int(qty) if isinstance(qty, (int, float)) and qty else 1
                if k: e.update(cat='EV charging card' if k.startswith('ev') else 'HD Box' if k.startswith('hd') else 'Car sticker' if k == 'sticker' else 'Entrance smart card',
                               item=k, qty=1 if k in ('evSmall', 'hdInstall') else q, desc=str(item) + (f' × {q}' if q > 1 else ''))
                elif 'Dinner' in n0: e.update(cat='Other (check)', desc='Staff dinner (in the income sheet)')
                else: e.update(cat='Installation & small jobs', desc=n0 or 'Other')
            if n0 and n0 not in e['desc']: e['desc'] += ' · ' + n0
            if n: e['note'] = n
            out.append(e)
    return out
for m in dec_rows():
    m.setdefault('note', None)
    m['note'] = ' '.join(x for x in [m['note'], f'From the December cash sheet ({m.pop("sheetName")} sheet).'] if x)
    m['flags'] = 'from the December cash sheet'
    MANUAL.append(m)
for i, m in enumerate(MANUAL):
    t0 = dict(id=f'M{i+1}', month=m['date'][:7], sheet='chat', row=None, no=None, receipt=None, note=f'Recorded by Rawezh, {m["date"]}; not in the cash book yet. Do not enter it again.',
        dir='In', exp=0, allMonths=False, flags='recorded by the manager, not yet in the cash book'); t0.update(m); tx.append(t0)
config['oldDebtOverride'] = {'B1107': 30000, 'B1804': 50000, 'B1502': 100000}
# B1502: discount, old debt 200,000 -> 100,000; Rawezh's total 483,750 on 10 Dec 2026 (site 483,662, 88 apart). Shown only as a discount.
config['oldDebtDiscount'] = ['B1502']   # team decisions; B1804 cut from 150,000 by earlier staff (found by Rawezh, 5 Dec 2026)
# B1804, cash book #222 (24 Aug) had no amount. Rawezh, 5 Dec 2026: it was 150,000 for the old debt (cut to 50,000) + June (98,058), rounded up.
for t in tx:
    # garbage bags, bins and bed sheets were filed under Garden because "xol" (rubbish) looks like "xoll" (soil). Checked line by line, 18 Dec 2026 (#772, 55,000 for "1 kes" with garden buys, is a sack of soil: kept).
    if t.get('cat') == 'Garden & landscaping' and t['id'] != 772 and re.search(r'k[ie]{1,2}s[iy]\s*(satl\w*\s*)?xol|satl+[iy]?\s*xol|alagay\s*xol|laylone\s*zbl|sarchaf|klens', t.get('desc') or '', re.I):
        t['note'] = ((t.get('note') or '') + ' Filed under Garden in the cash book; it is cleaning supplies (rubbish bags, bins, bed sheets). Category corrected 18 Dec 2026.').strip()
        t['cat'] = 'Cleaning & laundry'
    if t['id'] == 760 and t.get('unit') == 'B1502':   # "[143.2KW]" is C1502's October bill (143.2 kWh); moved on Rawezh's word, 10 Dec 2026
        t.update(unit='C1502', note=((t.get('note') or '') + ' Written as B1502 in the cash book; the 143.2 kWh is C1502\'s October bill. Corrected by Rawezh, 10 Dec 2026.').strip())
    if t['id'] == 524 and not t.get('unit'):   # "bo pwri shex mahmwd" = Shekh Mahmud's aunt = B605 (Rawezh, 24 Dec 2026)
        t.update(unit='B605', flags=None, note=((t.get('note') or '') + ' No apartment in the cash book ("for Shekh Mahmud\'s aunt", paid by FIB to Rawezh); she is B605, confirmed by Rawezh, 24 Dec 2026.').strip())
    if t['id'] == 456 and t.get('unit') == 'B2102':   # flagged on Rawezh's request, 15 Dec 2026
        t['flags'] = '; '.join(f for f in (t.get('flags'), 'To check: paid 81,000 for September, but the fee table says 40,800 (40,200 more)') if f)
    if t['id'] == 222 and t.get('unit') == 'B1804' and not t['inc']:
        t.update(inc=150000, months=['old', '2026-06'], note=((t.get('note') or '') + ' Amount 150,000 added by Rawezh, 5 Dec 2026: old debt (cut to 50,000) + June 98,058, rounded up.').strip(),
                 flags='amount added by the manager; the cash book line has no amount')
# things taken but not paid yet: owed on the apartment page until a payment of the same kind is entered (Rawezh, 5 Dec 2026)
config['charges'] = [
    dict(unit='B1304', date='2026-12-05', at='2026-12-05T17:39:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, amount=6000, who='کاک هۆگر', by='Rawezh'),
    dict(unit='B901', date='2026-12-05', at='2026-12-05T17:39:00+03:00', cat='Entrance smart card', item='entryCard', qty=2, amount=6000, who='ماریا', by='Rawezh'),
]
# electricity receipts that paid less than the ticked months: kept as paid until Rawezh checks them (25 Dec 2026); new ones show as part paid
config['elecPartKeep'] = ['B208:144', 'B302:227', 'B1207:385', 'C303:454']
config['charges'] += DEC_CHARGES
for c in config['charges']:   # C701's unpaid 4 m³ (sheet 13 Dec, receipt 235) was at the old price of 7,000 per m³: 28,000, paid with receipt 456 on 20 Dec (Rawezh, 24 Dec 2026)
    if c['unit'] == 'C701' and c['date'] == '2026-12-13' and c['amount'] == 20000:
        c.update(amount=28000, note=c.get('note', '') + '; 4 m³ at the old price of 7,000 per m³ = 28,000 (Rawezh, 24 Dec 2026)')
# cash-sheet lines corrected after they were uploaded (Rawezh, 15 Dec 2026): the old website copy is hidden, the corrected line counts
config['decReplaced'] = ['chat:C903:LPG gas & gas card:102:2026-12-07:280:0', 'chat:B2203:LPG gas & gas card:25000:2026-12-15:412:0',
    'chat:B1203:Car sticker:49000:2026-12-15:414:0', 'chat:B205:Service fee:51000:2026-12-06:297:0', 'chat:B1304:Service fee:135000:2026-12-16',
    'chat:C2003:LPG gas & gas card:10000:2026-12-18',   # receipt 442 given in the copy of 24 Dec 2026
    'chat:null:Wages & staff:0:2026-12-18',   # Qandil's December rent: first recorded on 18 Dec, paid on 12 Dec (receipt 272)
    # gas card + LPG lines joined into one 'New gas card + LPG' line (Rawezh, 18 Dec 2026)
    'chat:B2104:LPG gas & gas card:40000:2026-12-02:256:0',
    'chat:B2104:LPG gas & gas card:21000:2026-12-02:256:0',
    'chat:C1805:LPG gas & gas card:40000:2026-12-06:352:0',
    'chat:C1805:LPG gas & gas card:35000:2026-12-06:352:0',
    'chat:C1503:LPG gas & gas card:40000:2026-12-06:354:0',
    'chat:C1503:LPG gas & gas card:70000:2026-12-06:354:0',
    'chat:C1303:LPG gas & gas card:35000:2026-12-06:355:0',
    'chat:C1303:LPG gas & gas card:40000:2026-12-06:355:0',
    'chat:C2101:LPG gas & gas card:40000:2026-12-12:214:0',
    'chat:C2101:LPG gas & gas card:14000:2026-12-12:214:0',
    'chat:C506:LPG gas & gas card:40000:2026-12-12:394:0',
    'chat:C506:LPG gas & gas card:7000:2026-12-12:394:0',
    'chat:B1202:LPG gas & gas card:40000:2026-12-16:422:0',
    'chat:B1202:LPG gas & gas card:25000:2026-12-16:422:0',
    'chat:B502:LPG gas & gas card:40000:2026-12-17:428:0',
    'chat:B502:LPG gas & gas card:15000:2026-12-17:428:0',
    'chat:C1008:LPG gas & gas card:40000:2026-12-17:430:0',
    'chat:C1008:LPG gas & gas card:20000:2026-12-17:430:0',
    # cash out with no receipt: the key now carries the amount, so two lines on one day no longer clash (18 Dec 2026)
    'chat:null:Fuel & transport:0:2026-12-17', 'chat:null:Wages & staff:0:2026-12-17', 'chat:null:Cleaning & laundry:0:2026-12-18']
config['client'] = dict(id='qaiwan-mirador', name='Qaiwan Mirador')   # one client for now; ready for more buildings later
try: config['readers'] = sorted(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs', 'readers.json'))))
except Exception: config['readers'] = []
# family members of the resident (Rawezh, 5 Dec 2026, from the entrance card list); searchable on the site
config['family'] = {'B1107': ['سیڤان'], 'B906': ['ئیسراء'], 'B1109': ['هیام'], 'B204': ['لەندی (probably Shwan\'s daughter)'], 'B704': ['شاهێن'], 'B905': ['فاتیمە'], 'B702': ['لێزان']}
# months the team forgave (not charged); the site shows them as "not charged" with the reason
config['svcWaive'] = {'B1001': dict(date='2026-12-05', at='2026-12-05T14:27:00+03:00', before='2026-10', why='Moved in only 2 months ago (proved to the team), although the receive date is March 2026. Everything before October 2026 forgiven.')}
# B1107: the Aug + Sep service fees (98,000) were charged by mistake. Rawezh, 5 Dec 2026: move that money to electricity, oldest bills first.
# Rawezh expects 365,000 left; the site shows the gap as a flag and does not add any charge to close it.
config['elecCredit'] = {'B1107': dict(amount=98000, date='2026-12-05', at='2026-12-05T13:58:00+03:00', agreedAt='2026-12-05T14:01:00+03:00', fromMonths=['2026-08', '2026-09'], target=365000, agreed=True,   # Rawezh, 5 Dec 2026: "record it", charge the 6,860 gap
   
    why='Aug + Sep service fees were charged by mistake; the 98,000 paid for them is moved to electricity')}
# estimated electricity for months with no usable meter bill (Rawezh, 5 Dec 2026): a fixed amount per month replaces the meter bill
# B1004, Rawezh 8 Dec 2026: bill the July and September rows too (whole-meter rows), so the debt is the 917K the team uses
config['elecForce'] = {'B1004': [dict(month='2026-07', bill=319855, kwh=1805.3), dict(month='2026-09', bill=207508, kwh=1447.2)]}
# payments above the bills on file: kept visible, with Rawezh's explanation (8 Dec 2026)
config['elecExtraWhy'] = {'B1102': 'Rawezh: may cover 2 months that had no meter.', 'B303': 'Rawezh: may be an estimate for months without a meter.',
    'rost valy': 'Rawezh: may be for an older electricity debt or a month with no meter.'}
# B1905: the resident stayed 2 weeks (one in November, one in December) and left; service fee only for November, paid 20,000 (Rawezh, 8 Dec 2026)
config['svcWaive']['B1905'] = dict(date='2026-12-08', at='2026-12-08T15:53:00+03:00', before='2026-11', svcOnly=True,
    why='The resident stayed only 2 weeks (one in November, one in December) and paid 20,000. The apartment is empty now.')
# single service-fee months the team forgave (shown as forgiven, never as debt)
# Cash count starting point (Rawezh, chat 18 Dec 2026, about 13:55 Baghdad): there is no 1 Dec opening balance, so this count is the start.
config['countStart'] = dict(at='2026-12-18T10:55:00Z', by='Rawezh', counted=3109250, usd=1150, fib=248650,
    note='Starting point (Rawezh, 18 Dec 2026): 3,109,250 IQD cash in the drawer, 248,650 IQD on FIB (not in the drawer), $1,150 company money. Between 15 and 18 Dec $100 and 15,000 IQD were found in another drawer (Rawezh, 20 Dec).')
config['svcForgive'] = {'B2102': dict(months=['2026-08'], date='2026-12-12', at='2026-12-12T18:06:00+03:00', why='(Rawezh, 12 Dec 2026)'),
                       'B1304': dict(months=['2026-09'], date='2026-12-16', at='2026-12-16T16:41:00+03:00', why='Security clearance 23 Sep 2026; a few days are needed to move in (Rawezh, 16 Dec 2026)')}
config['elecEst'] = {'B305': dict(date='2026-12-08', at='2026-12-07', months=['2026-09', '2026-10'], amount=15000,
    why='From the December cash sheet (receipt 387): "Estimated 2 months; each 15K"; the October meter row billed the whole meter'),
  'B1201': dict(date='2026-12-05', at='2026-12-05T21:09:00+03:00', months=['2026-08', '2026-09', '2026-10'], amount=25000,
    why='The meter rows for these months billed the whole meter from zero, so the team agreed an estimate of 25,000 per month')}
for frm, to in MOVE.items():
    for x in missing:
        if isinstance(x, dict) and x.get('details'): x['details'] = re.sub(r'\b' + frm + r'\b', to, x['details'])
# Zenner gas card accounts matched to apartments by phone or name (exports of 9 Dec 2026). Accounts we could not match
# (family members, earlier residents, tests) stay only in the private file, never on the site (Rawezh, 9 Dec 2026).
ZEN = os.environ.get('ST_ZENNER', '/mnt/project-files/website/zenner/zenner-accounts.json')
if os.path.exists(ZEN):
    UZ = {u['id']: u for u in units}; zj = json.load(open(ZEN))
    for x in zj['matched']:
        if x['apt'] in UZ: UZ[x['apt']].setdefault('gas', []).append({k: x[k] for k in ('no', 'name', 'opened', 'times', 'how')})
    # A card that has been recharged means someone lives there (Rawezh, 9 Dec 2026): count it as lived in; with no clearance date on
    # file, the fee starts at the card date (never before the building start month).
    for u in units:
        g = [x for x in u.get('gas', []) if x['times']]
        if g and u.get('inhabited') not in ('Yes', 'Likely') and 'VIP' not in str(u.get('sold') or ''):
            first = min(x['opened'] for x in g)
            u['inhabited'] = 'Yes'; u['evidence'] = f'buys gas (Zenner card from {first})'
            if not u.get('feeStart'): u['feeStart'] = first
    config['zennerAsOf'] = '2026-12-09'
    GS = os.path.join(os.path.dirname(ZEN), 'gas-season.json')   # month factors for gas use (tools/gas_season.py)
    if os.path.exists(GS): config['gasSeason'] = {k: v for k, v in json.load(open(GS)).items() if k in ('idx', 'accDays', 'source')}
    ZR = os.path.join(os.path.dirname(ZEN), 'recharges-by-apartment.json')   # each Zenner recharge, matched to cash book lines (+-3 days)
    if os.path.exists(ZR):
        for k, v in json.load(open(ZR)).items():
            if k in UZ: UZ[k]['gasRech'] = v
        # gas lines with no amount in the cash book: worked out from the Zenner recharge of the same apartment (within 3 days) at the price
        # of that day, plus 40,000 when the line also names a card (Rawezh, 24 Dec 2026: "there must be the money")
        LPGP = [('2000-01-01', 4000), ('2026-07-01', 6000), ('2026-11-29', 7000), ('2026-12-12', 5000)]
        for t in tx:
            if t.get('cat') != 'LPG gas & gas card' or t['inc'] or not str(t.get('dir', '')).startswith('In') or t.get('unit') not in UZ or not t.get('date'): continue
            day = datetime.date.fromisoformat(t['date']); best = None
            for r in UZ[t['unit']].get('gasRech', []):
                dd_ = abs((datetime.date.fromisoformat(r['d']) - day).days)
                if r.get('st') == 'missing' and r.get('m3') and dd_ <= 3 and (best is None or dd_ < best[0]): best = (dd_, r)
            if not best: continue
            r = best[1]; p = [x for d0, x in LPGP if r['d'] >= d0][-1]; card = bool(re.search(r'card|kart', t['desc'], re.I))
            t.update(inc=r['m3'] * p + (40000 if card else 0), dir='In', desc=f"{t['desc']} [{r['m3']}M]",
                     flags=f"AMOUNT INFERRED; worked out from the Zenner recharge of {r['d']} ({r['m3']} m³ × {p:,}" + (' + gas card 40,000' if card else '') + ')')
            r['st'] = 'cash'
        for t in tx:   # quantity written in the text, no amount: "2 M LPG BO B 208"
            m_ = re.match(r'\s*(\d+(?:\.\d+)?)\s*M\s*LPG', t.get('desc') or '', re.I)
            if t.get('cat') == 'LPG gas & gas card' and not t['inc'] and m_ and t.get('unit') and t.get('date'):
                q = float(m_.group(1)); p = [x for d0, x in LPGP if t['date'] >= d0][-1]
                t.update(inc=round(q * p), dir='In', flags='; '.join(f for f in (t.get('flags'), f'AMOUNT INFERRED; {q:g} m³ written in the line × {p:,}') if f and 'NO AMOUNT' not in f))
# discounts agreed per cash book line; the reason stays in the private file, only the amount goes on the site (Rawezh, 9 Dec 2026)
DISC = os.environ.get('ST_DISCOUNTS', '/mnt/project-files/website/.secrets/discounts.json')
if os.path.exists(DISC):
    dj = json.load(open(DISC))
    for t in tx:
        x = dj.get(str(t.get('id')))
        if not x: continue
        if x.get('discount'): t['discount'] = x['discount']
        if x.get('check'): t['flags'] = '; '.join(f for f in (t.get('flags'), x['check']) if f)
config['decBook'] = DEC_BOOK
# receipts whose months are written short (unit:receipt -> months), on Rawezh's word
config['monthsFix'] = {'B303:276': dict(cat='Electricity', months=['2026-10', '2026-11'], why='October (estimate) + November (Rawezh, 15 Dec 2026)')}
# the manager's word on which electricity months are paid, over the old colour sheet
config['elecOverride'] = {
    'B1502': dict(paid=['2026-06'], notPaid=['2026-07', '2026-10'], why='Rawezh, 10 Dec 2026: only June electricity is paid; July and October were green in the old colour sheet by mistake.'),
}

# electricity estimate for months without a meter (Rawezh, 16 Dec 2026): apartment size x average kWh per m2 x season factor
# (AC makes summer use 3-4x higher). Built from Building B meter months that have real use.
import statistics as _st
_sz = {u['id']: u.get('size') for u in units}
_byM = {}
for _b in meter:
    if _b['billable'] and (_b['kwh'] or 0) > 0 and _b['unit'].startswith('B') and _sz.get(_b['unit']):
        _byM.setdefault(_b['month'], []).append(_b['kwh'] / _sz[_b['unit']])
if _byM:
    _med = {m: _st.median(v) for m, v in _byM.items()}
    _avg = _st.mean(_med.values())
    _f = {m: round(v / _avg, 3) for m, v in _med.items()}
    _base = _st.median([_b['kwh'] / _sz[_b['unit']] / _f[_b['month']] for _b in meter
                        if _b['billable'] and (_b['kwh'] or 0) > 0 and _b['unit'].startswith('B') and _sz.get(_b['unit'])])
    config['elecModel'] = dict(base=round(_base, 3), f=_f, n={m: len(v) for m, v in _byM.items()},
                               source='Building B meter readings (median kWh per m2 per month)', said='Rawezh, 16 Dec 2026')
# Signs that someone lives in an apartment the site counts as empty (dashboard asked by Rawezh, 24 Dec 2026). Shown only;
# not counted as lived in and not billed until Rawezh decides. An owner-only line with no phone in the contact list is not a sign.
_cl = {}
for cf in [f for f in CONTACTS if os.path.exists(f)]:
    for r in openpyxl.load_workbook(cf, data_only=True).active.iter_rows(min_row=2, values_only=True):
        if r[0]: k = str(r[0]).strip().upper(); _cl[CMOVE.get(k, k)] = r
for u in units:
    if u.get('inhabited') in ('Yes', 'Likely') or 'VIP' in str(u.get('sold') or ''): continue
    sg = []; r = _cl.get(u['id'])
    if r and (r[2] or r[3]): sg.append(dict(k='contacts', d=None, t='In the contact list of 24 Dec 2026' + (' with a tenant' if r[2] and r[2] != r[1] else '')))
    for t in tx:
        if t.get('unit') == u['id'] and t['inc'] > 0 and t['cat'] in ('LPG gas & gas card', 'Car sticker & charging card', 'Car sticker', 'Service fee', 'Electricity'):
            sg.append(dict(k='pay', d=t['date'], t=f"{t['cat']} {t['inc']:,} on {t['date']}" + (f" (receipt {t['receipt']})" if t.get('receipt') else ''))); 
    if any(x['times'] for x in u.get('gas', [])): sg.append(dict(k='gas', d=min(x['opened'] for x in u['gas']), t='Gas card recharged (Zenner)'))
    if any(s0['unit'] == u['id'] for s0 in stickers): sg.append(dict(k='sticker', d=None, t='Car in the sticker form'))
    if sg: u['signs'] = sg
data = dict(config=config, units=units, transactions=tx, meter=meter, colour=colour,
            stickers=stickers, feeChecks=feeChecks, missing=missing, oldDebt=oldDebt, biz=biz, cGreen=cGreen, smart=smart)
raw = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode()
if os.environ.get('ST_PLAIN_OUT'):
    open(os.environ['ST_PLAIN_OUT'], 'wb').write(raw)

# Data is encrypted with a long-lived master key (see tools/keys.py). Each person's password
# unlocks that key through docs/users.json, so rebuilding the data needs no passwords.
sys.path.insert(0, os.path.dirname(__file__))
from keys import load_keys
from keys import load_rk
mk, _ek = load_keys()
rk = load_rk()
data['readerKey'] = base64.b64encode(rk).decode()   # lets admin and staff open meter readings and photos
raw = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode()
iv = secrets.token_bytes(12)
ct = AESGCM(mk).encrypt(iv, gzip.compress(raw, 9), None)
b64 = lambda x: base64.b64encode(x).decode()
json.dump(dict(v=2, iv=b64(iv), gz=True, ct=b64(ct)), open(OUT, 'w'))
print(f'units={len(units)} tx={len(tx)} meter={len(meter)} raw={len(raw)//1024}KB -> {OUT} ({os.path.getsize(OUT)//1024}KB)')

# ---- small file for the meter readers' phone page (meter.html), encrypted with the reader key.
# Apartment numbers, floors and last readings only: no names, phones or money.
last = {}
for b in meter:
    if b['cur'] is None or not b['month']: continue
    x = last.setdefault(b['unit'], {'hist': []})
    x['hist'].append(b)
mu = []
for u in units:
    h = sorted(last.get(u['id'], {'hist': []})['hist'], key=lambda b: b['month'])
    good = [b['kwh'] for b in h if b['billable'] and b['kwh'] is not None][-3:]
    lt = h[-1] if h else None
    mu.append(dict(id=u['id'], b=u['building'], f=u['floor'], m=lt['month'] if lt else None, cur=lt['cur'] if lt else None,
                   h=[[x['month'], x['cur']] for x in h[-3:]],
                   avg=round(sum(good) / len(good)) if good else None))
mraw = json.dumps(dict(built=config['built'], tariff=config['tariff'], units=mu), separators=(',', ':')).encode()
miv = secrets.token_bytes(12)
MOUT = os.path.join(os.path.dirname(OUT), 'meter.enc.json')
json.dump(dict(v=1, iv=b64(miv), gz=True, ct=b64(AESGCM(rk).encrypt(miv, gzip.compress(mraw, 9), None))), open(MOUT, 'w'))
print(f'meter units={len(mu)} -> {MOUT} ({os.path.getsize(MOUT)//1024}KB)')
