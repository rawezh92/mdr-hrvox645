/* Service Time portal: encrypted static app. All numbers are calculated here from the
   normalised tables in data.enc.json plus any entries typed on this device. */
'use strict';
(() => {
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => v == null ? '' : String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = v => v == null || v === '' || isNaN(v) ? '—' : Math.round(v).toLocaleString('en-US');
const fmtK = v => { const a = Math.abs(v); return a >= 1e6 ? (v/1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.?0+$/,'') + 'M' : a >= 1e3 ? (v/1e3).toFixed(a < 1e4 ? 1 : 0).replace(/\.0$/,'') + 'k' : String(Math.round(v)); };
const pct = v => isFinite(v) ? Math.round(v * 100) + '%' : '—';
const store0 = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let LANG = ['en','ckb','ar'].includes(store0('st_lang')) ? store0('st_lang') : 'en';
const DICT = () => (window.I18N && window.I18N[LANG]) || {};
const t = (k, v) => { let s = (LANG !== 'en' && DICT()[k]) || k; if (v) for (const [a, b] of Object.entries(v)) s = s.split('{' + a + '}').join(b); return s; };
const MNAMES = () => (window.I18N && window.I18N.months[LANG]) || window.I18N.months.en;
const kd = s => String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);   // Kurdish digits, used for month numbers
const mLabel = k => !k ? '—' : k === 'old' ? t('Old debt (before June)') : k === 'adj' ? t('Agreed balance adjustment') : LANG === 'ckb' ? `مانگی ${kd(+k.slice(5,7))}ی ${kd(k.slice(0,4))}` : MNAMES()[+k.slice(5,7)-1] + ' ' + k.slice(0,4);
const mShort = k => k === 'old' ? t('Old debt') : k === 'adj' ? t('Adjustment') : LANG === 'ckb' ? 'مانگی ' + kd(+k.slice(5,7)) : LANG === 'en' ? MNAMES()[+k.slice(5,7)-1].slice(0,3) : MNAMES()[+k.slice(5,7)-1];
const RTL = () => LANG !== 'en';
/* translate fixed text already in the DOM (headings, labels, buttons, table heads, categories) */
const ATTRS = ['placeholder','title','aria-label'];
function trNode(root) {   // remembers the English so the language can change back and forth
  if (!window.I18N || !root) return;
  const d = DICT();
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n._en === undefined) { const k = n.nodeValue.trim(); if (!k || !(k in (window.I18N.ckb || {}))) continue; n._en = n.nodeValue; }
    const k = n._en.trim(), v = LANG === 'en' ? k : (d[k] || k);
    const next = n._en.replace(k, v); if (n.nodeValue !== next) n.nodeValue = next;
  }
  if (root.querySelectorAll) for (const el of [root, ...root.querySelectorAll('[placeholder],[title],[aria-label]')]) for (const a of ATTRS) {
    if (!el.getAttribute) continue; const key = '_en_' + a;
    if (el[key] === undefined) { const v = el.getAttribute(a); if (!v || !(v in (window.I18N.ckb || {}))) continue; el[key] = v; }
    const v = LANG === 'en' ? el[key] : (d[el[key]] || el[key]); if (el.getAttribute(a) !== v) el.setAttribute(a, v);
  }
}
new MutationObserver(ms => { for (const m of ms) for (const nd of m.addedNodes) trNode(nd.nodeType === 1 ? nd : nd.parentNode || nd); }).observe(document.documentElement, {childList:true, subtree:true});
function applyLang() {
  document.documentElement.lang = LANG; document.documentElement.dir = RTL() ? 'rtl' : 'ltr';
  document.querySelectorAll('.lang-pick').forEach(s => { s.value = LANG; });
  trNode(document.body);
}
const nearYM = (mo, ref) => { const y0 = +ref.slice(0,4) || new Date().getFullYear(), m0 = +ref.slice(5,7) || 1; const y = [y0 - 1, y0, y0 + 1].sort((a, b) => Math.abs(a*12 + mo - y0*12 - m0) - Math.abs(b*12 + mo - y0*12 - m0))[0]; return `${y}-${String(mo).padStart(2,'0')}`; };
const addM = (k, n) => { let y = +k.slice(0,4), m = +k.slice(5,7) - 1 + n; y += Math.floor(m/12); m = ((m%12)+12)%12; return `${y}-${String(m+1).padStart(2,'0')}`; };
const mRange = (a, b) => { const o = []; for (let k = a; k <= b; k = addM(k, 1)) o.push(k); return o; };
const TZ = 'Asia/Baghdad';   // all times on the site are Baghdad / Erbil time, whatever the computer is set to (Rawezh, 5 Dec 2026)
const iqDay = d => new Date(new Date(d).getTime() + 3 * 3600e3).toISOString().slice(0, 10);
const todayISO = () => iqDay(Date.now());
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
/* price list with history (Rawezh, 4 Dec 2026). The price on the entry's date is used.
   Dates marked "?" are not confirmed yet. */
const PRICES = {
  sticker:   {ku:q => `${kd(q)} ستیکەری ئۆتۆمبێل`, cat:'Car sticker', label:'Car sticker', unit:'stickers', short:'sticker', hist:[['2000-01-01', 5000], ['2026-10-01', 20000]]},   // 5,000 to end Sep, 20,000 from Oct (cash book)
  lpg:       {ku:q => `${kd(q)} مەتر LPG`, cat:'LPG gas & gas card', label:'LPG gas', unit:'m³', short:'LPG', dec:true, hist:[['2000-01-01', 4000], ['2026-07-01', 6000], ['2026-11-29', 7000], ['2026-12-12', 5000]]},  // 6,000 from July; 7,000 from 29 Nov 2026; 5,000 (market price) from 12 Dec 2026 (Rawezh, 15 Dec 2026)
  cardLpg:   {cat:'LPG gas & gas card', label:'Gas card + LPG (new resident)', unit:'m³', dec:true, base:'gasCard', per:'lpg', ku:q => `کارتی غاز + ${kd(q)} مەتر LPG`},
  evNew:     {ku:q => q > 1 ? `${kd(q)} کارتی شەحنی ئۆتۆمبێل (نوێ)` : 'کارتی شەحنی ئۆتۆمبێل (نوێ)', cat:'EV charging card', label:'Charging card, new (first time)', unit:'cards', hist:[['2000-01-01', 40000]]},
  evSmall:   {ku:q => q > 1 ? `${kd(q)} کارتی شەحنی ئۆتۆمبێل (گۆڕینەوەی کارتی بەتاڵ)` : 'کارتی شەحنی ئۆتۆمبێل (گۆڕینەوەی کارتی بەتاڵ)', cat:'EV charging card', label:'Charging card, refill (empty card returned)', unit:'cards', hist:[['2000-01-01', 25000]]},
  evBigNew:  {ku:q => q > 1 ? `${kd(q)} کارتی شەحنی گەورە (نوێ)` : 'کارتی شەحنی گەورە (نوێ)', cat:'EV charging card', label:'Big charging card, new (first time)', unit:'cards', hist:[['2000-01-01', 90000]]},   // Rawezh "I think 90,000"; unconfirmed
  evBig:     {ku:q => q > 1 ? `${kd(q)} کارتی شەحنی گەورە (گۆڕینەوەی کارتی بەتاڵ)` : 'کارتی شەحنی گەورە (گۆڕینەوەی کارتی بەتاڵ)', cat:'EV charging card', label:'Big charging card, refill (empty card returned)', unit:'cards', hist:[['2000-01-01', 75000]]},   // one 75,000 sale in the cash book (16 Nov 2026)
  gasCard:   {ku:q => q > 1 ? `${kd(q)} کارتی غاز` : 'کارتی غاز', cat:'LPG gas & gas card', label:'Gas card (new)', unit:'cards', short:'gas card', hist:[['2000-01-01', 40000]]},   // one-time purchase; refills go through the Zenner app as LPG m³
  gasCardLost:{ku:() => 'کارتی غاز (لەبری کارتی ونبوو)', cat:'LPG gas & gas card', label:'Gas card (replacement for a lost card)', unit:'cards', short:'gas card (lost)', hist:[['2000-01-01', 20000]]},
  entryCard: {ku:q => q > 1 ? `${kd(q)} کارتی زیرەکی چوونەژوورەوە` : 'کارتی زیرەکی چوونەژوورەوە', cat:'Entrance smart card', label:'Entrance smart card (new or lost, same price)', unit:'cards', short:'entrance card', hist:[['2000-01-01', 3000]]},   // Rawezh, 5 Dec 2026: 3,000 each, no cheaper price for lost cards
  hdInstall: {ku:q => `${q > 1 ? kd(q) + ' ' : ''}HD بۆکس لەگەڵ دانان`, cat:'HD Box', label:'HD Box with installation', unit:'boxes', short:'HD box (installation)', hist:[['2000-01-01', 50000]]},
  hdOnly:    {ku:q => `${q > 1 ? kd(q) + ' ' : ''}HD بۆکس بەبێ دانان`, cat:'HD Box', label:'HD Box without installation', unit:'boxes', short:'HD box', hist:[['2000-01-01', 40000]]},
};
// LPG or a car sticker written on the same cash-book line as a service fee (e.g. "xadamat + 10m LPG bo B608"): that part is not service money
const otherItems = z => { const d0 = String(z.desc || ''), out = {amt:0, parts:[]};
  const lm = /lpg|غاز|gaz/i.test(d0) && d0.match(/(\d+(?:\.\d+)?)\s*(?:m³|m3|m\b|M(?=\s*LPG)|مەتر)/i);
  if (lm) { const q = +lm[1], x = itemTotal('lpg', q, z.date); out.amt += x; out.parts.push(t('LPG gas') + ' ' + q + ' m³ ' + fmt(x)); }
  if (/stic?ker|ستیکەر|stikar/i.test(d0)) { const x = priceOn('sticker', z.date); out.amt += x; out.parts.push(t('Car sticker') + ' ' + fmt(x)); }
  return out; };
const itemTotal = (k, q, date) => { const x = PRICES[k]; return x.base ? priceOn(x.base, date) + Math.round(q * priceOn(x.per, date)) : Math.round(q * priceOn(k, date)); };
const priceOn = (k, date) => { if (PRICES[k].base) return priceOn(PRICES[k].per, date); let v = 0; for (const [d, x] of PRICES[k].hist) if ((date || todayISO()) >= d) v = x; return v; };
const OLD_WAIVED = {B905:'the resident swore they did not move in right after the receive date (Rawezh, 4 Dec 2026)'};
const WRITE_OFF_MAX = 1000;   // IQD: a smaller shortfall is not chased (Rawezh, 4 Dec 2026)
const DEV = String.fromCharCode(67, 108, 97, 117, 100, 101);
const OVER_IGNORE = 1500;     // IQD: paying this much more or less is ignored; more becomes a credit for the resident (Rawezh, 9 Dec 2026)
/* the cash book had stickers and EV charging cards in one category; they are different things (Rawezh, 4 Dec 2026) */
const EV_RE = /card|kart|karty|karti|cardi|carti|charg|sha7n|shahn/i;
/* corrections Rawezh gave for single cash-book lines (shown as a note; the spreadsheet is not changed) */
const LINE_NOTES = {
  936: 'Gas card + 5 m³ LPG (40,000 + 35,000). The card was not written. Rawezh 95% sure, 4 Dec 2026; still to check.',
  298: 'AC split for C801, fixed free by the company (Rawezh, 4 Dec 2026). Moved from wages.',
  362: 'Probably AC materials (e.g. refrigerant gas) bought by Musaab with receipts, not wages (Rawezh, 4 Dec 2026).',
};
const LINE_CATS = {298:'Installation & small jobs', 362:'Installation & small jobs'};
function splitCat(t) {
  if (LINE_NOTES[t.id] && !t.local) t = {...t, note:[t.note, LINE_NOTES[t.id]].filter(Boolean).join(' · ')};
  if (LINE_CATS[t.id] && !t.local) t = {...t, cat:LINE_CATS[t.id], oldCat:t.cat};
  if (t.cat !== 'Car sticker & charging card') return t;
  const out = t.dir === 'Out' || (t.exp && !t.inc), d = t.desc || '';
  // money out filed under stickers by mistake (Rawezh, 4 Dec 2026): sand for the gardens, staff car trips, a PC charger
  const cat = out ? (/qum|xol|krma|liqa/i.test(d) ? 'Garden & landscaping' : /safar|trip/i.test(d) ? 'Fuel & transport' : /computer|pc/i.test(d) ? 'Office, equipment & supplies' : 'Other (check)') : EV_RE.test(t.desc || '') ? 'EV charging card' : 'Car sticker';
  return {...t, cat, oldCat:t.cat};
}
const UNIT_CATS = ['Service fee','Electricity','LPG gas & gas card','Car sticker','EV charging card','Entrance smart card','Installation & small jobs','Cleaning & laundry'];
const CAT_COLORS = {}; // assigned in fixed order on first use

/* ---------------- crypto ---------------- */
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function decrypt(env, key) {
  const buf = await crypto.subtle.decrypt({name:'AES-GCM', iv:b64(env.iv)}, key, b64(env.ct));
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text());
}
const u8b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
let EKEY = null;   // key for entries shared online
let ME = null;     // {name, role}
let ENV, USERS;
let SLOTS = {user:{}, reader:{}}, SLOT_ROWS = [], SLOT_STATE = 'off';   // logins added from the Admin page (Supabase login_slots), newest first
let ADMINK = null;   // the admin's own keys, kept in memory only, to make new logins
async function loadSlots() {
  const sy = window.ST_SYNC; if (!sy || !sy.url) return;
  try {
    const r = await fetch(sy.url.replace(/\/+$/, '') + '/rest/v1/login_slots?select=id,created_at,kind,name,slot&order=created_at.desc', {headers:{apikey:sy.key, Authorization:'Bearer ' + sy.key}, cache:'no-store'});
    if (!r.ok) { SLOT_STATE = r.status === 404 ? 'missing' : 'error'; return; }
    SLOT_ROWS = await r.json(); SLOTS = {user:{}, reader:{}};
    for (const x of SLOT_ROWS) if (SLOTS[x.kind]) (SLOTS[x.kind][x.name] = SLOTS[x.kind][x.name] || []).push(x.slot);
    SLOT_STATE = 'ok';
  } catch { SLOT_STATE = 'error'; }
}
async function loadEnv() {
  if (!ENV) { const [a, b] = await Promise.all([fetch('data.enc.json', {cache:'no-cache'}), fetch('users.json', {cache:'no-cache'}), loadSlots()]); ENV = await a.json(); USERS = await b.json(); }
  return ENV;
}
const GONE = ['Shekh Azad'];   // logins removed by the admin (10 Dec 2026); also blocks any copy saved online
const userNames = () => [...new Set([...Object.keys(USERS || {}), ...Object.keys(SLOTS.user)])].filter(n => !GONE.includes(n));
async function unwrapSlot(slot, pw) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  const kek = await crypto.subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', salt:b64(slot.salt), iterations:slot.iter}, base, {name:'AES-GCM', length:256}, false, ['decrypt']);
  const pt = await crypto.subtle.decrypt({name:'AES-GCM', iv:b64(slot.iv)}, kek, b64(slot.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}
async function unwrap(name, pw) {   // a person's password opens their copy of the keys; a newer password set by the admin is tried first
  const slots = GONE.includes(name) ? [] : [...(SLOTS.user[name] || []), USERS[name]].filter(Boolean), err = Object.assign(new Error('no user'), {name:'OperationError'});
  for (const slot of slots) { try { const k = await unwrapSlot(slot, pw); if (k && k.mk && k.name === name) return k; } catch (e) { if (!e || e.name !== 'OperationError') throw e; } }
  throw err;
}
async function makeSlot(secret, body, iter) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveKey']);
  const kek = await crypto.subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', salt, iterations:iter}, base, {name:'AES-GCM', length:256}, false, ['encrypt']);
  const ct = await crypto.subtle.encrypt({name:'AES-GCM', iv}, kek, new TextEncoder().encode(JSON.stringify(body)));
  return {salt:u8b64(salt), iter, iv:u8b64(iv), ct:u8b64(new Uint8Array(ct))};
}
async function open(k, remember) {
  const env = await loadEnv();
  const mk = await crypto.subtle.importKey('raw', b64(k.mk), 'AES-GCM', false, ['decrypt']);
  const data = await decrypt(env, mk);
  EKEY = await crypto.subtle.importKey('raw', b64(k.ek), 'AES-GCM', false, ['encrypt','decrypt']);
  ME = {name:k.name, role:k.role || 'staff'};
  ADMINK = ME.role === 'admin' ? {mk:k.mk, ek:k.ek} : null;
  CURK = k; if (remember) store.set('st_key', k);
  const pref = store.get('st_lang_' + ME.name) || k.lang; if (pref && pref !== LANG) setLang(pref, false);
  start(data);
}
let CURK = null;
async function tryRemembered() {
  let k = store.get('st_key');
  if (!k || !k.mk) { try { k = JSON.parse(sessionStorage.getItem('st_skey') || 'null'); sessionStorage.removeItem('st_skey'); } catch { k = null; } }
  else { try { sessionStorage.removeItem('st_skey'); } catch {} } if (!k || !k.mk) return false;
  try { await loadEnv(); if (!userNames().includes(k.name)) throw 0; await open(k, false); return true; } catch { store.del('st_key'); return false; }
}
async function fillNames() {
  try { await loadEnv(); } catch { return; }
  const sel = $('#who'); const last = store.get('st_last_user');
  sel.innerHTML = userNames().map(n => `<option ${n === last ? 'selected' : ''}>${esc(n)}</option>`).join('');
}
$('#lockForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('#unlockBtn'), msg = $('#lockMsg');
  btn.disabled = true; btn.textContent = t('Opening…'); msg.textContent = '';
  try {
    await loadEnv();
    const pw = $('#pw').value, who = $('#who').value;
    // common slips on phones and Kurdish/Arabic keyboards: extra spaces, Eastern digits, Caps Lock, auto-capitalised first letter
    const east = x => x.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    const flip = x => x.replace(/[a-zA-Z]/g, c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase());
    const t0 = east(pw.trim());
    const tries = [...new Set([pw, t0, flip(t0), t0.charAt(0).toLowerCase() + t0.slice(1), t0.charAt(0).toUpperCase() + t0.slice(1)])];
    let k = null, last;
    for (const x of tries) { try { k = await unwrap(who, x); break; } catch (err) { last = err; if (!err || err.name !== 'OperationError') throw err; } }
    if (!k) throw last;
    store.set('st_last_user', k.name);
    $('#pw').value = '';
    await open(k, $('#remember').checked);
  } catch (err) {
    msg.textContent = t(err && err.name === 'OperationError' ? 'Wrong name or password.' : 'Could not open the data file. Check your connection and try again.');
    console.error(err);
  } finally { btn.disabled = false; btn.textContent = t('Open'); }
});
$('#pwShow').addEventListener('click', () => { const i = $('#pw'), on = i.type === 'password'; i.type = on ? 'text' : 'password'; $('#pwShow').textContent = on ? '🙈' : '👁'; i.focus(); });
$('#pw').addEventListener('keyup', e => { if (e.getModifierState) $('#capsMsg').hidden = !e.getModifierState('CapsLock'); });
/* install as a PC app (Chrome / Edge): the button shows only when the browser offers it (Rawezh, 5 Dec 2026) */
let INSTALL = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL = e; const b = $('#installBtn'); if (b) { b.textContent = t('Install on this PC'); b.hidden = false; } });
window.addEventListener('appinstalled', () => { INSTALL = null; const b = $('#installBtn'); if (b) b.hidden = true; });
$('#installBtn').addEventListener('click', async () => { if (!INSTALL) return; INSTALL.prompt(); await INSTALL.userChoice.catch(() => {}); INSTALL = null; $('#installBtn').hidden = true; });
$('#refreshBtn').addEventListener('click', async e => { e.currentTarget.disabled = true; try { await Promise.race([syncNow(), new Promise(r => setTimeout(r, 4000))]); } catch {} try { if (CURK && !store.get('st_key')) sessionStorage.setItem('st_skey', JSON.stringify(CURK)); } catch {} location.reload(); });
$('#lockBtn').addEventListener('click', () => { store.del('st_key'); location.hash = ''; location.reload(); });
function setLang(l, rerender = true) {
  LANG = l; store.set('st_lang', l); if (ME) store.set('st_lang_' + ME.name, l);
  applyLang();
  if (rerender && D) { build(); updateBadges(); render(); $('#builtAt').textContent = t('Data built {d}', {d:D.config.built}); $('#whoAmI').textContent = t('Signed in as {name}', {name:ME.name}); }
}
document.addEventListener('change', e => { if (e.target.classList && e.target.classList.contains('lang-pick')) setLang(e.target.value); });

/* ---------------- theme ---------------- */
function applyTheme(t) { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
applyTheme(store.get('st_theme'));
$('#themeBtn').addEventListener('click', () => {
  const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const nx = cur === 'dark' ? 'light' : 'dark'; store.set('st_theme', nx); applyTheme(nx); render();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => render());

/* ---------------- model ---------------- */
let D, M; // D = raw data, M = derived model
const S = { // UI state
  dueThrough: (() => { store.del('st_due'); try { return sessionStorage.getItem('st_due'); } catch { return null; } })(),
  includeEmpty: store.get('st_incEmpty', false),
  period: 'all',
  units: {b:'all', status:'all', q:'', sort:'owed', dir:-1},
  ledger: {q:'', month:'all', cat:'all', dir:'all', flagged:false, page:0, sort:'date', sdir:-1},
};
/* entries typed on the site: kept in this browser, and shared online when config.js names a database */
const SYNC = window.ST_SYNC && window.ST_SYNC.url && window.ST_SYNC.key ? window.ST_SYNC : null;
let ENTRIES = store.get('st_entries', []);
const atTxt = x => new Date(x).toLocaleString(LANG === 'en' ? 'en-GB' : 'ar-IQ', {dateStyle:'medium', timeStyle:'short', timeZone:TZ});
let ADJ = [];   // the manager's decisions on owed months (forgive, or charge only some days), kept online with the entries (Rawezh, 16 Dec 2026)
let SYNC_STATE = SYNC ? 'connecting' : 'local';
const entries = () => ENTRIES.slice();
/* "Clear after copying" only marks entries as copied into the cash book; they keep counting in every total (25 Dec 2026).
   The mark is saved online (kind 'copied') so every device hides the same entries from the to-copy list. */
let COPIED = new Set(store.get('st_copied', []));
const eKeys = e => [e.cid, e._rid, e.saved].filter(Boolean).map(String);
const pending = () => ENTRIES.filter(e => !eKeys(e).some(k => COPIED.has(k)));
const persist = () => store.set('st_entries', ENTRIES);
function saveEntries(next) {
  const keep = new Set(next), gone = ENTRIES.filter(e => !keep.has(e) && e._rid);
  ENTRIES = next.slice(); persist(); updateBadges();
  if (SYNC) { const q = store.get('st_arch', []).concat(gone.map(e => e._rid)); store.set('st_arch', q); syncNow(); }
}
async function api(method, path, body) {
  const r = await fetch(SYNC.url.replace(/\/+$/, '') + '/rest/v1/' + path, {method, headers:{apikey:SYNC.key, Authorization:'Bearer ' + SYNC.key, 'Content-Type':'application/json', Prefer:'return=representation'}, body:body ? JSON.stringify(body) : undefined});
  if (!r.ok) throw new Error(r.status + ' ' + await r.text());
  return r.status === 204 ? null : r.json();
}
const BACKUP_TABLES = ['entries', 'meter_readings', 'shift_counts', 'shares', 'receipt_numbers'];
async function fullBackup() {   // raw rows exactly as stored (already encrypted), same format as the nightly backup
  const tables = {};
  for (const tb of BACKUP_TABLES) { let all = [], from = 0;
    for (;;) { const r = await fetch(SYNC.url.replace(/\/+$/, '') + `/rest/v1/${tb}?select=*&order=created_at.asc`.replace('created_at', tb === 'receipt_numbers' ? 'no' : 'created_at'),
        {headers:{apikey:SYNC.key, Authorization:'Bearer ' + SYNC.key, Range:`${from}-${from + 999}`}});
      if (!r.ok) throw new Error(tb + ' ' + r.status); const rows = await r.json(); all = all.concat(rows); if (rows.length < 1000) break; from += 1000; }
    tables[tb] = all; }
  return {kind:'service-times-backup', v:1, made:new Date().toISOString(), by:ME && ME.name, tables};
}
async function encEntry(e) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), clean = {...e}; delete clean._rid;
  const ct = await crypto.subtle.encrypt({name:'AES-GCM', iv}, EKEY, new TextEncoder().encode(JSON.stringify(clean)));
  return {iv:u8b64(iv), payload:u8b64(new Uint8Array(ct))};
}
async function decRow(r) {
  try { const pt = await crypto.subtle.decrypt({name:'AES-GCM', iv:b64(r.iv)}, EKEY, b64(r.payload)); return {...JSON.parse(new TextDecoder().decode(pt)), _rid:r.id}; }
  catch { return null; }   // written with another password
}
let syncing = null;
function syncNow() { if (!SYNC || !EKEY) return Promise.resolve(); return syncing || (syncing = doSync().finally(() => { syncing = null; })); }
async function getAllRows() {
  let all = [], from = 0;
  for (;;) { const r = await fetch(SYNC.url.replace(/\/+$/, '') + '/rest/v1/entries?select=id,iv,payload,created_at,archived&order=created_at.asc,id.asc',
      {headers:{apikey:SYNC.key, Authorization:'Bearer ' + SYNC.key, Range:`${from}-${from + 999}`}});
    if (!r.ok) throw new Error(r.status + ' ' + await r.text());
    const rows = await r.json(); all = all.concat(rows); if (rows.length < 1000) break; from += 1000; }
  return all;
}
async function doSync() {
  const before = JSON.stringify(ENTRIES.map(e => e._rid || e.saved)), adjBefore = ADJ.map(e => e._rid).join();
  try {
    const arch = store.get('st_arch', []);
    if (arch.length) { await api('PATCH', 'entries?id=in.(' + arch.join(',') + ')', {archived:true}); store.set('st_arch', []); }
    /* Read first, then upload only what is not online yet (25 Dec 2026): if the reply to an earlier upload was lost, the entry is
       already there (same cid) and is not saved a second time. Rows are read in pages of 1,000 (the database's limit per request). */
    let rows = await getAllRows(), dec = await Promise.all(rows.map(decRow));
    const live = dec.map((e, i) => e && !rows[i].archived ? Object.assign(e, {_rid:rows[i].id}) : null).filter(Boolean);
    const same = (a, b) => a.cid ? a.cid === b.cid : !b.cid && a.saved === b.saved && a.by === b.by && (+a.inc || 0) === (+b.inc || 0) && (+a.exp || 0) === (+b.exp || 0) && (a.unit || null) === (b.unit || null);
    let posted = false;
    for (const e of ENTRIES.filter(e => !e._rid)) { const hit = live.find(r => same(e, r)); if (hit) { e._rid = hit._rid; continue; }
      const [row] = await api('POST', 'entries', await encEntry(e)); e._rid = row.id; posted = true; }
    if (posted) { rows = await getAllRows(); dec = await Promise.all(rows.map(decRow)); }
    let remote = dec.filter((e, i) => e && !rows[i].archived);
    /* The same payment saved twice (a retried upload, or two manager devices copying a cash-sheet line at the same moment):
       keep the first copy and archive the later one, so it is counted once. Only the manager's device tidies this up. */
    const seen = new Map(), twice = [];
    for (const e of remote) { const k = e.cid ? 'c:' + e.cid : e.src ? 's:' + e.src : null; if (!k) continue; if (seen.has(k)) twice.push(e); else seen.set(k, e); }
    if (twice.length) { remote = remote.filter(e => !twice.includes(e));
      if (ME && ME.role === 'admin') { try { await api('PATCH', 'entries?id=in.(' + twice.map(e => e._rid).join(',') + ')', {archived:true}); } catch (err) { console.error('archive repeats', err); } } }
    const unreadable = dec.filter((e, i) => !e && !rows[i].archived).length;
    for (const e of dec) if (e && e.src) MIGR.add(e.src);
    ADJ = remote.filter(e => e.kind === 'adj');
    for (const c of remote.filter(e => e.kind === 'copied')) for (const k of c.ids || []) COPIED.add(String(k));
    store.set('st_copied', [...COPIED]);
    ENTRIES = remote.filter(e => e.kind !== 'adj' && e.kind !== 'copied').concat(ENTRIES.filter(e => !e._rid));
    SYNC_STATE = unreadable ? 'ok-partial:' + unreadable : 'ok';
  } catch (err) { console.error(err); SYNC_STATE = 'offline'; }
  persist();
  if (D && (JSON.stringify(ENTRIES.map(e => e._rid || e.saved)) !== before || ADJ.map(e => e._rid).join() !== adjBefore)) { build(); updateBadges(); const r = location.hash.replace(/^#\/?/, '').split('/')[0]; if (r !== 'entry') render(); }
  const el = document.getElementById('syncState'); if (el) el.outerHTML = syncPill();
  if (String(SYNC_STATE).startsWith('ok')) migrateChat();
}
/* Payments Rawezh gave in chat become normal website entries (Rawezh, 5 Dec 2026): same list, receipt number, print button,
   his name and the real time he sent them. Done once, by the first admin who opens the site; each carries src so it is never added twice. */
const MIGR = new Set(store.get('st_migr', []));
const chatKey = x => `chat:${x.unit}:${x.cat}:${x.inc}:${x.at || x.date}` + (x.receipt ? `:${x.receipt}:${x.exp || 0}` : +x.exp ? `::${x.exp}` : '');   // money out with no receipt: the amount keeps two such lines apart (18 Dec 2026)
const chatTx = () => (D ? D.transactions : []).filter(x => x.sheet === 'chat' && !MIGR.has(chatKey(x)) && !DEC_TYPED.has(chatKey(x)));
/* A December cash-sheet line that staff already typed on the website (same apartment, receipt no., category, amount within 1,000)
   is the same payment: it is counted once, as the website entry, and is never copied in again (Rawezh, 15 Dec 2026). */
let DEC_TYPED = new Set();
function decTyped(ents) {
  const out = new Set(), used = new Set(), hit = new Set();
  for (const x of (D ? D.transactions : [])) {
    if (x.sheet !== 'chat' || x.flags !== 'from the December cash sheet' || !x.receipt || MIGR.has(chatKey(x))) continue;
    const i = ents.findIndex((e, j) => !used.has(j) && e.unit === x.unit && String(e.receipt || '') === String(x.receipt) && e.cat === x.cat
      && Math.abs((+e.inc || 0) - (+x.inc || 0)) <= 1000 && Math.abs((+e.exp || 0) - (+x.exp || 0)) <= 1000);
    if (i >= 0) { used.add(i); hit.add(i); out.add(chatKey(x)); }
  }
  return {keys:out, hit};
}
let migrating = false;
async function migrateChat() {
  if (migrating || !D || !ME || ME.role !== 'admin' || !EKEY) return;
  DEC_TYPED = decTyped(entries().map(splitCat)).keys;
  const todo = chatTx(); if (!todo.length) return;
  migrating = true;
  try {
    for (const x of todo) {
      const key = chatKey(x); if (MIGR.has(key)) continue;
      const receipt = x.receipt || await nextReceiptNo();   // the paper receipt number when the sheet has one
      const e = {date:x.date, cat:x.cat, dir:x.dir || 'In', inc:+x.inc || 0, exp:+x.exp || 0, unit:x.unit || null, months:x.months || [], desc:x.desc || x.cat, note:(x.flags === 'from the December cash sheet' ? x.note : null) || t('Recorded by the manager'),
        item:x.item || null, qty:x.qty || null, receipt:receipt || null, writeOff:x.writeOff || null, party:x.party || null, warn:null, by:x.by || 'Rawezh',
        biz:x.biz || null, bizSheets:x.bizSheets || null, exact:x.exact || null,
        saved:x.at && x.at.length > 10 ? new Date(x.at).toISOString() : x.at || x.date, src:key};   // no time on the sheet: keep only the date
      const [row] = await api('POST', 'entries', await encEntry(e)); e._rid = row.id;
      ENTRIES.push(e); MIGR.add(key);
    }
    store.set('st_migr', [...MIGR]); persist(); build(); updateBadges(); render();
  } catch (err) { console.error('moving chat payments', err); }
  finally { migrating = false; }
}
function syncPill() {
  const waiting = ENTRIES.filter(e => !e._rid).length;
  if (SYNC_STATE === 'local') return '<span id="syncState" class="pill warn">Saved in this browser only</span>';
  if (SYNC_STATE === 'connecting') return '<span id="syncState" class="pill">Connecting…</span>';
  if (SYNC_STATE === 'offline') return `<span id="syncState" class="pill bad">${t('Offline: {n} waiting to upload', {n:waiting})}</span>`;
  if (SYNC_STATE.startsWith('ok-partial')) return `<span id="syncState" class="pill warn">Shared online · ${SYNC_STATE.split(':')[1]} entries made with an older password</span>`;
  return '<span id="syncState" class="pill good">Shared online, all devices</span>';
}
setInterval(() => { if (D) { syncNow(); loadReadings(); } }, 60000);
window.addEventListener('online', () => syncNow());


/* ---------------- meter readings sent from phones (meter.html) ----------------
   Encrypted with the reader key, which the data file carries for admin and staff. A reading becomes a bill
   only after someone approves it here; the meter sheet wins when it already has that month. */
let RKEY = null, READINGS = [], READ_STATE = 'off';
const RD_FLAGS = {lower:'Lower than the previous reading', zero:'No use since the previous reading', high:'Much higher than usual', low:'Much lower than usual', gap:'Covers more than one month', nophoto:'No photo'};
async function rkImport() { if (!RKEY && D && D.readerKey) RKEY = await crypto.subtle.importKey('raw', b64(D.readerKey), 'AES-GCM', false, ['encrypt','decrypt']); return RKEY; }
async function rDec(iv, p) { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:b64(iv)}, RKEY, b64(p)))); }
async function rEnc(o) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({name:'AES-GCM', iv}, RKEY, new TextEncoder().encode(JSON.stringify(o))); return {iv:u8b64(iv), payload:u8b64(new Uint8Array(ct))}; }
async function loadReadings(rerender = true) {
  if (!SYNC || !await rkImport()) return;
  try {
    const rows = await api('GET', 'meter_readings?select=id,iv,payload,status,review_iv,review_payload,created_at&order=created_at.asc');
    const out = [];
    for (const r of rows) {
      try {
        const p = await rDec(r.iv, r.payload), rv = r.review_payload ? await rDec(r.review_iv, r.review_payload) : null;
        out.push({...p, ...((rv && rv.fix) || {}), orig:p, review:rv, _id:r.id, status:r.status, created:r.created_at || p.at});
      } catch {}
    }
    const sig = x => JSON.stringify(x.map(r => r._id + r.status + r.cur + r.month)), before = sig(READINGS);
    READINGS = out; READ_STATE = 'ok';
    if (rerender && D && sig(READINGS) !== before) { build(); updateBadges(); const r = location.hash.replace(/^#\/?/, '').split('/')[0]; if (!['entry', 'readings'].includes(r)) render(); }
  } catch (err) { console.error(err); READ_STATE = /PGRST205|42P01|does not exist|404/.test(String(err)) ? 'missing' : 'offline'; }
  updateBadges();
}
const billOf = kwh => { let left = kwh, amt = 0; for (const [w, p] of D.config.tariff) { const q = w == null ? left : Math.min(left, w); amt += q * p; left -= q; if (left <= 0) break; } return Math.round(amt); };
function prevReading(unit, month, skipId) {   // last known meter number before this month (meter sheet, then approved phone readings)
  let best = null;
  for (const b of D.meter) if (b.unit === unit && b.cur != null && b.month < month && (!best || b.month >= best.month)) best = {cur:b.cur, month:b.month};
  for (const r of READINGS) if (r.unit === unit && r.status === 'approved' && r._id !== skipId && r.month < month && (!best || r.month >= best.month)) best = {cur:r.cur, month:r.month};
  return best;
}
function onlineBills() {
  const sheet = new Map(D.meter.map(b => [b.unit + b.month, b]));
  const pick = new Map(); for (const r of READINGS) if (r.status === 'approved') pick.set(r.unit + r.month, r);   // newest approved wins
  const out = [], clash = [];
  for (const r of [...pick.values()].sort((a, b) => a.month.localeCompare(b.month))) {
    const sb = sheet.get(r.unit + r.month);
    if (sb) { if (sb.cur != null && Math.abs(sb.cur - r.cur) > 1) clash.push({unit:r.unit, month:r.month, phone:r.cur, sheet:sb.cur}); continue; }
    const p = prevReading(r.unit, r.month, r._id), prev = p ? p.cur : r.prev;
    const kwh = prev != null ? Math.round((r.cur - prev) * 10) / 10 : null, ok = kwh != null && kwh >= 0;
    out.push({unit:r.unit, month:r.month, prev, cur:r.cur, kwh, bill:ok ? billOf(kwh) : null, billable:ok, online:true, rid:r._id,
      flags:ok ? null : kwh == null ? 'phone reading with no previous reading' : 'phone reading is lower than the previous one'});
  }
  return {out, clash};
}
async function photoURL(ph) {
  const r = await fetch(`${SYNC.url.replace(/\/+$/, '')}/storage/v1/object/meter-photos/${ph.path}`, {headers:{apikey:SYNC.key, Authorization:'Bearer ' + SYNC.key}});
  if (!r.ok) throw new Error('photo ' + r.status);
  const pt = await crypto.subtle.decrypt({name:'AES-GCM', iv:b64(ph.iv)}, RKEY, new Uint8Array(await r.arrayBuffer()));
  return URL.createObjectURL(new Blob([pt], {type:'image/jpeg'}));
}
const PHOTOS = new Map();
async function review(r, status, fix) {
  const at = new Date().toISOString();
  const e = await rEnc({by:ME.name, at, status, fix:fix || null});
  await api('PATCH', 'meter_readings?id=in.(' + r._id + ')', {status, review_iv:e.iv, review_payload:e.payload, reviewed_at:at});
}
function readingsView(v) {
  const can = ME && ME.role !== 'viewer';
  v.append(h(`<div class="head"><div><h1>Meter readings</h1><p>Readings sent from phones by the meter readers. A reading becomes an electricity bill only after it is approved. If the meter sheet already has that month, the sheet is used.</p></div>
    <div class="toolbar"><a class="btn sm" href="meter.html" target="_blank" rel="noopener">📱 ${t('Open the phone page')}</a><button class="btn sm" id="rdReload" type="button">${t('Refresh')}</button></div></div>`));
  $('#rdReload', v).onclick = async () => { await loadReadings(false); build(); updateBadges(); render(); };
  if (!SYNC) { v.append(h(`<p class="msg warn">${t('Online store is not set up.')}</p>`)); return; }
  if (READ_STATE === 'missing') { v.append(h(`<div class="msg warn">${t('The meter readings table is not set up yet. Run supabase/meter.sql in Supabase (SQL Editor > New query > Run).')}</div>`)); return; }
  if (READ_STATE === 'offline') v.append(h(`<p class="msg bad">${t('Could not reach the online store. Showing what was loaded before.')}</p>`));
  const newest = new Map(); for (const r of READINGS) newest.set(r.unit + r.month, r._id);
  const pend = READINGS.filter(r => r.status === 'pending').reverse();
  const done = READINGS.filter(r => r.status !== 'pending').reverse().slice(0, 60);
  const monthOpts = m => { const ks = [addM(m, -1), m, addM(m, 1)]; return ks.map(k => `<option value="${k}" ${k === m ? 'selected' : ''}>${esc(mLabel(k))}</option>`).join(''); };
  const card = r => {
    const p = prevReading(r.unit, r.month, r._id), prev = p ? p.cur : r.prev, kwh = prev != null ? Math.round((r.cur - prev) * 10) / 10 : null;
    const fl = (r.flags || []).map(f => f.k).filter(k => RD_FLAGS[k]);
    if (kwh != null && kwh < 0 && !fl.includes('lower')) fl.unshift('lower');
    const old = newest.get(r.unit + r.month) !== r._id;
    return `<div class="card rd" data-id="${r._id}">
      <div class="rd-photo" ${r.photo ? `data-ph="${esc(r.photo.path)}"` : ''}>${r.photo ? '<span class="faint">…</span>' : `<span class="faint">📷 ${t('No photo')}</span>`}</div>
      <div class="rd-body">
        <div class="rd-top"><a href="#/unit/${r.unit}"><b>${r.unit}</b></a> <span class="pill">${esc(mLabel(r.month))}</span> <span class="faint small">${esc(r.by || '')} · ${esc(new Date(r.at || r.created).toLocaleString(LANG === 'en' ? 'en-GB' : 'ar-IQ', {dateStyle:'medium', timeStyle:'short', timeZone:TZ}))}</span></div>
        <div class="rd-nums"><div><span>${t('Previous')}</span><b>${fmt(prev)}</b><small>${p ? esc(mLabel(p.month)) : t('none on file')}</small></div><div><span>${t('New')}</span><b>${(+r.cur).toLocaleString('en-US', {maximumFractionDigits:1})}</b></div><div><span>kWh</span><b class="${kwh < 0 ? 'neg' : ''}">${kwh == null ? '—' : kwh.toLocaleString('en-US', {maximumFractionDigits:1})}</b></div><div><span>${t('Bill')}</span><b>${kwh != null && kwh >= 0 ? fmt(billOf(kwh)) : '—'}</b><small>IQD</small></div></div>
        ${fl.length ? `<div class="rd-flags">${fl.map(k => `<span class="pill ${k === 'lower' ? 'bad' : 'warn'}">${t(RD_FLAGS[k])}${k === 'high' || k === 'low' ? '' : ''}</span>`).join(' ')}</div>` : ''}
        ${old && r.status === 'pending' ? `<p class="small warn-text">${t('A newer reading was sent for this apartment and month.')}</p>` : ''}
        ${r.review && r.review.fix ? `<p class="small faint">${t('Corrected by {name} (sent: {x})', {name:esc(r.review.by), x:esc(String(r.orig.cur) + ', ' + mLabel(r.orig.month))})}</p>` : ''}
        ${r.status !== 'pending' ? `<p class="small"><span class="pill ${r.status === 'approved' ? 'good' : 'bad'}">${t(r.status === 'approved' ? 'Approved' : 'Rejected')}</span> <span class="faint">${esc((r.review && r.review.by) || '')}</span>${can ? ` <button class="btn ghost sm" data-act="undo" type="button">${t('Undo')}</button>` : ''}</p>`
          : can ? `<div class="rd-act"><label>${t('Reading')} <input class="rd-cur" type="number" step="0.1" value="${r.cur}" dir="ltr"></label><label>${t('Month')} <select class="rd-m">${monthOpts(r.month)}</select></label>
            <button class="btn primary" data-act="approved" type="button">✓ ${t('Approve')}</button><button class="btn danger" data-act="rejected" type="button">✕ ${t('Reject')}</button></div>` : ''}
      </div></div>`;
  };
  if (D.smart) { const sv = Object.values(D.smart), c = k => sv.filter(x => x === k).length;
    v.append(h(`<p class="note small">${t('Smart meters (file of 5 Dec 2026): {a} installed, {b} not labelled, {c} in progress.', {a:c('installed'), b:c('not labelled'), c:c('in progress')})}</p>`)); }
  v.append(h(`<h2 class="sec-h">${t('Waiting for approval')} <span class="pill">${pend.length}</span></h2>`));
  v.append(h(pend.length ? `<div class="rd-list">${pend.map(card).join('')}</div>` : `<p class="muted">${t('Nothing waiting. New readings from the phones appear here.')}</p>`));
  if (done.length) { v.append(h(`<details class="card" style="margin-top:16px"><summary><b>${t('Reviewed')}</b> <span class="pill">${done.length}</span></summary><div class="rd-list" style="margin-top:12px">${done.map(card).join('')}</div></details>`)); }
  v.querySelectorAll('[data-ph]').forEach(async el => {
    const r = READINGS.find(x => x._id === el.closest('.rd').dataset.id);
    try {
      const url = PHOTOS.get(r.photo.path) || await photoURL(r.photo); PHOTOS.set(r.photo.path, url);
      el.innerHTML = `<img src="${url}" alt="${esc(r.unit)} meter">`; el.onclick = () => el.classList.toggle('zoom');
    } catch (err) { console.error(err); el.innerHTML = `<span class="faint">${t('Photo could not be loaded')}</span>`; }
  });
  v.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
    const box = b.closest('.rd'), r = READINGS.find(x => x._id === box.dataset.id), act = b.dataset.act;
    b.disabled = true;
    try {
      if (act === 'undo') await api('PATCH', 'meter_readings?id=in.(' + r._id + ')', {status:'pending', review_iv:null, review_payload:null, reviewed_at:null});
      else {
        const cur = +$('.rd-cur', box).value, month = $('.rd-m', box).value;
        const fix = cur !== +r.orig.cur || month !== r.orig.month ? {cur, month} : null;
        await review(r, act, fix);
      }
      await loadReadings(false); build(); updateBadges(); render();
      toast(t(act === 'approved' ? 'Approved: now counted as an electricity bill' : act === 'rejected' ? 'Rejected: the reader sees it in red and can read it again' : 'Back to waiting'));
    } catch (err) { console.error(err); b.disabled = false; toast(t('Could not save. Check the connection and try again.')); }
  });
}

/* ---------------- end-of-shift cash count ----------------
   Expected cash = what was left in the drawer at the last count + cash taken in − cash paid out since then
   (entries typed on this site, paid in cash; FIB and transfers are left out). Counts are encrypted like entries
   and can't be changed or deleted afterwards. */
let COUNTS = [], COUNT_STATE = 'off';
const NOTES = [50000, 25000, 10000, 5000, 1000, 500, 250];
const USD_NOTES = [100, 50, 20, 10, 5, 1];
async function loadCounts() {
  if (!SYNC || !EKEY) return;
  try {
    const rows = await api('GET', 'shift_counts?select=id,iv,payload,created_at&order=created_at.asc');
    COUNTS = (await Promise.all(rows.map(decRow))).filter(Boolean).map(c =>   // a dollars-only count leaves the dinars as they were (15 Dec 2026)
      !c.counted && !Object.keys(c.notes || {}).length && !c.other && c.usd != null ? {...c, counted:null, diff:null, keep:c.expected} : c);
    const cs = D && D.config.countStart;
    if (cs) { COUNTS = COUNTS.concat([{at:cs.at, by:cs.by, counted:cs.counted, notes:{}, other:0, expected:null, diff:null, start:null, out:0, keep:cs.counted, note:cs.note, usd:cs.usd, usdExpected:null, usdDiff:null, usdOut:0, usdKeep:cs.usd, fixed:true}]).sort((a, b) => a.at.localeCompare(b.at)); }
    COUNT_STATE = 'ok';
  } catch (err) { console.error(err); COUNT_STATE = /PGRST205|42P01|does not exist|404/.test(String(err)) ? 'missing' : 'offline'; }
}
const isCash = e => !/paid by (?!(نەقد|نقداً|Cash)(\s|·|$))/.test(e.note || '');   // before 20 Dec 2026 the Kurdish/Arabic form saved cash as 'paid by نەقد'
function shiftSince(at) {
  const es = entries().filter(e => isCash(e) && (!at || (e.saved || '') > at)).sort((a, b) => (a.saved || '').localeCompare(b.saved || ''));
  return {es, cin:es.reduce((a, e) => a + (+e.inc || 0), 0), cout:es.reduce((a, e) => a + (+e.exp || 0), 0)};
}
function countView(v) {
  const can = ME && ME.role !== 'viewer';
  const UADM = !!(ME && ME.role === 'admin');   // dollars are for the manager only (Rawezh, 15 Dec 2026)
  v.append(h(`<div class="head"><div><h1>Cash count</h1><p>At the end of each shift, count the cash in the drawer. The site compares it with the cash entries typed since the last count.</p></div></div>`));
  if (!SYNC) { v.append(h(`<p class="msg warn">${t('Online store is not set up.')}</p>`)); return; }
  if (COUNT_STATE === 'missing') { v.append(h(`<div class="msg warn">${t('The cash count table is not set up yet. Run supabase/meter.sql in Supabase (SQL Editor > New query > Run).')}</div>`)); return; }
  if (COUNT_STATE === 'off') { v.append(h(`<p class="muted">${t('Loading…')}</p>`)); loadCounts().then(() => { if (location.hash.startsWith('#/count')) render(); }); return; }
  if (COUNT_STATE === 'offline') v.append(h(`<p class="msg bad">${t('Could not reach the online store. Showing what was loaded before.')}</p>`));
  const last = COUNTS[COUNTS.length - 1] || null;
  const sh = shiftSince(last && last.at), start = last ? (last.keep || 0) : null, expected = last ? start + sh.cin - sh.cout : null;
  const tm = x => esc(new Date(x).toLocaleString(LANG === 'en' ? 'en-GB' : 'ar-IQ', {dateStyle:'medium', timeStyle:'short', timeZone:TZ}));
  v.append(h(`<div class="grid cols-2 cc">
    <div class="card"><h2>${t('Since the last count')}</h2>
      ${last ? `<p class="muted small">${t('Last count: {t} by {name}', {t:tm(last.at), name:esc(last.by || '')})}</p>` : `<p class="msg">${t('This is the first count. It sets the starting amount; the next count will be compared with it.')}</p>`}
      <div class="cc-sum">
        <div><span>${t('Left in the drawer')}</span><b>${last ? fmt(start) : '—'}</b></div>
        <div class="in"><span>↓ ${t('Cash in')}</span><b>+${fmt(sh.cin)}</b></div>
        <div class="out"><span>↑ ${t('Cash out')}</span><b>−${fmt(sh.cout)}</b></div>
        <div class="tot"><span>${t('Should be in the drawer')}</span><b>${last ? fmt(expected) : '—'}</b></div>
      </div>
      <details><summary class="small">${t('{n} cash entries', {n:sh.es.length})}</summary><div class="tbl-wrap"><table class="small"><tbody>${sh.es.map(e => `<tr class="${e.inc ? 'row-in' : 'row-out'}"><td>${esc(e.unit || '')}</td><td>${esc(e.desc || e.cat)}</td><td class="n">${e.inc ? '+' + fmt(e.inc) : '−' + fmt(e.exp)}</td><td class="faint">${esc(e.by || '')}</td></tr>`).join('') || `<tr><td class="faint">${t('None')}</td></tr>`}</tbody></table></div></details>
      <p class="note small">${t('Payments by FIB or transfer are not counted. Entries must be typed on this site to be included.')}</p>
    </div>
    ${can ? `<form class="card" id="ccf"><h2>${t('Count the drawer')}</h2>
      <div class="cc-notes" dir="ltr">${NOTES.map(n => `<label><span>${fmt(n)}</span><input type="number" min="0" step="1" inputmode="numeric" data-n="${n}" placeholder="0"><em data-x="${n}">0</em></label>`).join('')}
        <label><span>${t('Other')}</span><input type="number" min="0" step="250" inputmode="numeric" id="ccOther" placeholder="0"><em></em></label></div>
      <div class="cc-total"><span>${t('Counted')}</span><b id="ccTot">0</b></div>
      <div id="ccDiff"></div>
      ${UADM ? `<h3 style="margin:14px 0 6px">${t('US dollars')} ($)</h3>
      <div class="cc-notes" dir="ltr">${USD_NOTES.map(n => `<label><span>$${n}</span><input type="number" min="0" step="1" inputmode="numeric" data-u="${n}" placeholder="0"><em data-ux="${n}">$0</em></label>`).join('')}</div>
      <div class="cc-total"><span>${t('Dollars counted')}</span><b id="ccUsd">$0</b></div>
      <div id="ccUsdDiff"></div>
      <label class="small">${t('Dollars taken out now (handed to HQ, bank)')}<input type="number" min="0" step="1" id="ccUsdOut" placeholder="0"></label>` : ''}
      <label class="small">${t('Dinars taken out now (handed to HQ, bank)')}<input type="number" min="0" step="250" id="ccOut" placeholder="0"></label>
      <label class="small">${t('Note')} <span class="faint" id="ccNoteReq"></span><input id="ccNote" autocomplete="off"></label>
      <button class="btn primary" type="submit" id="ccSave">${t('Save the count')}</button>
    </form>` : ''}
  </div>`));
  if (COUNTS.length) v.append(h(`<div class="card flush" style="margin-top:14px"><h2>${t('Earlier counts')}</h2><div class="tbl-wrap"><table><thead><tr><th>${t('When')}</th><th>${t('By')}</th><th class="n">${t('Expected')}</th><th class="n">${t('Counted')}</th><th class="n">${t('Difference')}</th><th class="n">${t('Taken out')}</th>${UADM ? `<th class="n">${t('Dollars')}</th>` : ''}<th>${t('Note')}</th></tr></thead><tbody>
    ${COUNTS.slice().reverse().slice(0, 40).map(c => `<tr><td style="white-space:nowrap">${tm(c.at)}</td><td>${esc(c.by || '')}</td><td class="n">${c.expected == null ? '—' : fmt(c.expected)}</td><td class="n">${c.counted == null ? '<span class="faint">' + t('dollars only') + '</span>' : fmt(c.counted)}</td>
      <td class="n">${c.counted == null ? '' : c.fixed ? '<span class="pill info">' + t('starting point') + '</span>' : c.diff == null ? '<span class="faint">' + t('first count') + '</span>' : c.diff === 0 ? '<span class="pill good">0</span>' : `<span class="pill ${Math.abs(c.diff) <= WRITE_OFF_MAX ? 'warn' : 'bad'}">${c.diff > 0 ? '+' : '−'}${fmt(Math.abs(c.diff))}</span>`}</td>
      <td class="n">${c.out ? fmt(c.out) : ''}</td>${UADM ? `<td class="n">${c.usd != null ? '$' + fmt(c.usd) + (c.usdDiff ? ` <span class="pill bad">${c.usdDiff > 0 ? '+' : '−'}$${fmt(Math.abs(c.usdDiff))}</span>` : '') + (c.usdOut ? ` <span class="faint small">${t('out')} $${fmt(c.usdOut)}</span>` : '') : ''}</td>` : ''}<td>${esc(t(c.note || ''))}</td></tr>`).join('')}</tbody></table></div></div>`));
  const f = $('#ccf', v); if (!f) return;
  const usdTotal = () => !UADM ? 0 : USD_NOTES.reduce((a, n) => a + n * (+$(`[data-u="${n}"]`, f).value || 0), 0);
  const usdBase = last && last.usdKeep != null ? last.usdKeep : null;
  const usdMoves = entries().filter(e => e.usd && (!last || (e.saved || '') > last.at));   // payments made or received in dollar bills (20 Dec 2026)
  const usdLast = usdBase == null ? null : usdBase + usdMoves.reduce((a, e) => a + (e.inc ? +e.usd : -e.usd), 0);   // dollars are counted on their own, never converted (Rawezh, 15 Dec 2026)
  const uTyped = () => UADM && [...f.querySelectorAll('[data-u]')].some(i => i.value !== '');
  const total = () => NOTES.reduce((a, n) => a + n * (+$(`[data-n="${n}"]`, f).value || 0), 0) + (+$('#ccOther', f).value || 0);
  const draw = () => {
    for (const n of NOTES) $(`[data-x="${n}"]`, f).textContent = fmt(n * (+$(`[data-n="${n}"]`, f).value || 0));
    const c = total(); $('#ccTot', f).textContent = fmt(c);
    const typed = [...f.querySelectorAll('.cc-notes input')].some(i => i.value !== ''), d = expected == null || !typed ? null : c - expected, box = $('#ccDiff', f);
    box.className = 'cc-diff ' + (d == null ? '' : d === 0 ? 'good' : Math.abs(d) <= WRITE_OFF_MAX ? 'warn' : 'bad');
    box.innerHTML = d == null ? '' : d === 0 ? `✓ ${t('Matches')}` : `${d > 0 ? t('Over by {x} IQD', {x:fmt(d)}) : t('Short by {x} IQD', {x:fmt(-d)})}`;
    let ud = null;
    if (UADM) {
    for (const n of USD_NOTES) $(`[data-ux="${n}"]`, f).textContent = '$' + fmt(n * (+$(`[data-u="${n}"]`, f).value || 0));
    const u = usdTotal(); $('#ccUsd', f).textContent = '$' + fmt(u);
    ud = usdLast == null || !uTyped() ? null : u - usdLast; const ub = $('#ccUsdDiff', f);
    ub.className = 'cc-diff ' + (ud == null ? '' : ud === 0 ? 'good' : 'bad');
    ub.innerHTML = ud == null ? (usdLast == null ? `<span class="small faint">${t('First dollar count: it sets the starting amount.')}</span>` : '') : ud === 0 ? `✓ ${t('Matches')} ($${fmt(usdLast)})` : (ud > 0 ? t('Over by ${x}', {x:fmt(ud)}) : t('Short by ${x}', {x:fmt(-ud)})) + ` <span class="small">(${t('expected')} $${fmt(usdLast)})</span>`;
    }
    $('#ccNoteReq', f).textContent = d || ud ? t('(required: explain the difference)') : '';
  };
  f.addEventListener('input', draw); draw();
  f.onsubmit = async e => {
    e.preventDefault();
    const iqdT = [...f.querySelectorAll('[data-n], #ccOther')].some(i => i.value !== ''), usdOnly = !iqdT && uTyped() && last;
    const counted = total(), d = expected == null || usdOnly ? null : counted - expected, note = $('#ccNote', f).value.trim(), out = +$('#ccOut', f).value || 0;
    const usd = usdTotal(), usdOut = UADM ? +$('#ccUsdOut', f).value || 0 : 0, ut = uTyped(), ud = usdLast == null || !ut ? null : usd - usdLast;
    if (usdOut > usd) { toast(t('You cannot take out more than was counted.')); return; }
    const usdNotes = {}; for (const n of USD_NOTES) { const q = +$(`[data-u="${n}"]`, f).value || 0; if (q) usdNotes[n] = q; }
    if ((d || ud) && !note) { toast(t('Write a note explaining the difference, then save.')); $('#ccNote', f).focus(); return; }
    if (out > counted) { toast(t('You cannot take out more than was counted.')); return; }
    const notes = {}; for (const n of NOTES) { const q = +$(`[data-n="${n}"]`, f).value || 0; if (q) notes[n] = q; }
    const rec = {at:new Date().toISOString(), by:ME.name, counted:usdOnly ? null : counted, notes, other:+$('#ccOther', f).value || 0, expected, diff:d, start, cashIn:sh.cin, cashOut:sh.cout, entries:sh.es.length, out:usdOnly ? 0 : out, keep:usdOnly ? expected : counted - out, note:note || null, usd:ut ? usd : null, usdNotes, usdExpected:usdLast, usdDiff:ud, usdOut, usdKeep:ut ? usd - usdOut : usdLast};
    const btn = $('#ccSave', f); btn.disabled = true;
    try { await api('POST', 'shift_counts', await encEntry(rec)); await loadCounts(); render(); toast(t('Count saved')); }
    catch (err) { console.error(err); btn.disabled = false; toast(t('Could not save. Check the connection and try again.')); }
  };
}

/* ---------------- follow-up: apartments owing more than one month ---------------- */
const waPhone = p => { const d = String(p || '').replace(/\D/g, '').replace(/^(00)?964/, '').replace(/^0/, ''); return /^7\d{9}$/.test(d) ? '964' + d : null; };   // Iraqi mobiles: 7xx xxx xxxx
function owingList() {
  return M.unitList.filter(u => !u.special || u.special.type !== 'free').map(u => {
    const sm = u.billable ? u.svcUnpaidMonths.slice().sort() : [], em = u.elecUnpaidMonths.slice().sort();
    const months = new Set([...sm, ...em]);
    return {u, sm, em, n:months.size, svc:u.billable ? Math.max(0, u.svcOwed) : 0, el:Math.max(0, u.elecBal), cr:u.credit || 0};
  }).filter(x => x.n >= 2 && x.svc + x.el - x.cr > 0).sort((a, b) => (b.svc + b.el) - (a.svc + a.el));
}
function waText(x) {   // Kurdish, polite (the team is generous with residents)
  const u = x.u, ml = ms => ms.filter(m => /^\d{4}-\d\d$/.test(m)).map(m => kd(+m.slice(5, 7))).join('، ');
  const parts = [];
  if (x.svc) parts.push(`خزمەتگوزاری (مانگی ${ml(x.sm)}): ${kd(fmt(x.svc))} دینار`);
  if (x.el) parts.push(`کارەبا${x.em.filter(m => /^\d{4}-\d\d$/.test(m)).length ? ` (مانگی ${ml(x.em)})` : ''}${x.em.includes('old') ? ' + قەرزی کۆنی پێش مانگی ٦' : ''}: ${kd(fmt(x.el))} دینار`);
  return `سڵاو${u.resident ? ' بەڕێز ' + u.resident : ''}،\nئێمە سێرڤیس تایمین لە قەیوان میرادۆر. بۆ شوقەی ${u.id} ئەم بڕانە ماون:\n${parts.join('\n')}\nکۆی گشتی: ${kd(fmt(x.svc + x.el))} دینار.\nتکایە کاتێک بۆت گونجا سەردانی ئۆفیسی سێرڤیس تایم بکە. ئەگەر پێشتر پارەت داوە، تکایە ئاگادارمان بکەرەوە بۆ ئەوەی ڕاستی بکەینەوە. سوپاس.`;
}
function followUp(v) {
  const all = owingList(), F = S.follow || (S.follow = {b:'all', what:'all'});
  const list = all.filter(x => (F.b === 'all' || x.u.building === F.b) && (F.what === 'all' || (F.what === 'svc' ? x.svc > 0 : F.what === 'el' ? x.el > 0 : !waPhone(x.u.phone))));
  const tot = list.reduce((a, x) => a + x.svc + x.el, 0);
  // the number shown follows the filter: Electricity shows only electricity, Service fee only service (Rawezh saw 25.5M under "Electricity", 15 Dec 2026)
  const part = F.what === 'el' ? list.reduce((a, x) => a + x.el, 0) : F.what === 'svc' ? list.reduce((a, x) => a + x.svc, 0) : tot;
  const partLabel = F.what === 'el' ? t('Electricity owed by them') : F.what === 'svc' ? t('Service fee owed by them') : t('Owed by them (service + electricity)');
  v.append(h(`<div class="head"><div><h1>Follow up</h1><p>Apartments that owe more than one month (service fee and electricity together). Call or send a WhatsApp message; the message is written in Kurdish and you can change it before sending.</p></div><div class="toolbar" id="tb"></div></div>`));
  const tb = $('#tb', v);
  tb.append(seg([['all', t('All')], ['B', 'B'], ['C', 'C']], F.b, x => { F.b = x; render(); }));
  tb.append(seg([['all', t('Everything')], ['svc', t('Service fee')], ['el', t('Electricity')], ['nophone', t('No phone')]], F.what, x => { F.what = x; render(); }));
  v.append(h(`<div class="grid kpis cols-3"><div class="card kpi"><div class="label">${t('Apartments')}</div><div class="value">${list.length}</div><div class="sub">${t('{n} have no usable phone number', {n:list.filter(x => !waPhone(x.u.phone)).length})}</div></div>
    <div class="card kpi"><div class="label">${partLabel}</div><div class="value" style="color:var(--bad-text)">${fmtK(part)}<small>IQD</small></div><div class="sub">${part !== tot ? t('Service + electricity together: {x}', {x:fmtK(tot)}) + ' · ' : ''}${t('Only apartments owing 2 months or more')}</div></div>
    <div class="card kpi"><div class="label">${t('Months owed')}</div><div class="value">${list.reduce((a, x) => a + x.n, 0)}</div></div></div>`));
  if (!list.length) { v.append(h(`<p class="muted" style="margin-top:14px">${t('Nobody here.')}</p>`)); return; }
  v.append(h(`<div class="card flush" style="margin-top:14px"><div class="tbl-wrap"><table class="fu"><thead><tr><th>${t('Apt')}</th><th>${t('Resident')}</th><th>${t('Months owed')}</th><th class="n">${t('Service owed')}</th><th class="n">${t('Electricity owed')}</th><th class="n">${t('Total')}</th><th>${t('Contact')}</th></tr></thead><tbody>
    ${list.map(x => { const ph = waPhone(x.u.phone); return `<tr><td><a href="#/unit/${x.u.id}"><b>${x.u.id}</b></a></td><td class="rtl">${esc(x.u.resident || '—')}<div class="faint small" dir="ltr">${esc(x.u.phone || '')}</div></td>
      <td class="small">${x.sm.length ? `<span class="pill">${t('Service')}: ${x.sm.map(mShort).join(', ')}</span> ` : ''}${x.em.length ? `<span class="pill">⚡ ${x.em.map(mShort).join(', ')}</span>` : ''}</td>
      <td class="n">${x.svc ? fmt(x.svc) : '—'}</td><td class="n">${x.el ? fmt(x.el) : '—'}</td><td class="n"><b>${fmt(x.svc + x.el)}</b></td>
      <td class="fu-act">${ph ? `<a class="btn sm" href="tel:+${ph}" title="${esc(t('Call'))}">📞 ${t('Call')}</a><a class="btn sm wa" href="https://wa.me/${ph}?text=${encodeURIComponent(waText(x))}" target="_blank" rel="noopener" title="WhatsApp">💬 WhatsApp</a>` : `<span class="pill warn">${t(x.u.phone ? 'Check the phone number' : 'No phone')}</span>`}</td></tr>`; }).join('')}
    </tbody></table></div></div>
    <p class="note small">${t('Check the apartment page before calling: payments typed today are already counted, but receipts not yet entered are not. Free and VIP apartments are not listed.')}</p>`));
}

/* ---------------- gas use and run-out estimate (Rawezh, 9 Dec 2026) ----------------
   Each refill is assumed to be used up by the next one. Use changes with the season (boilers in winter):
   cfg.gasSeason.idx holds one factor per month (1 = yearly average), fitted from all Zenner refills by tools/gas_season.py.
   Refills: the Zenner export up to cfg.zennerAsOf, then LPG lines typed in the cash book after that day.
   Refills before the security clearance date are left out (may be an earlier resident). */
const isoAdd = (iso, n) => { const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const isoDays = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
function gasKpi(u) {
  const gi = u.gasInfo, gu = u.gasUse; if (!gi && !gu) return '';
  const l1 = t('{n} refills', {n:gi ? gi.n : gu.n});
  const gm = gasMonth(u);
  const l0 = gm ? (gm.stale ? `<span class="pill">${t('No recent refill')}</span>` : t('About {m} m³ expected in {mo}', {m:fmt1(Math.round(gm.m3 * 10) / 10), mo:mLabel(gm.m)}) + ` <span class="faint small">(${t('estimate from {s}', {s:t(gm.src)})})</span>`) : '';
  const l2 = [l0, gu && gu.out ? (gu.late ? `<span class="pill warn">${t('should have run out by {d}: refill not recorded?', {d:gu.out})}</span>` : t('likely to run out around {d} (± {p} days)', {d:gu.out, p:gu.pm})) : ''].filter(Boolean).join(' · ');
  const src = gi ? t('Source: Zenner exports of 9 Dec 2026 · linked by {h} · name in Zenner: {nm}', {h:t(u.gas[0].how || 'name'), nm:u.gas.map(g => g.name).join(', ')}) : t('From {n} refills in the cash book (no Zenner card linked)', {n:gu.n});
  return `<div class="card kpi kpi-wide" title="${esc(src)}"><div class="label">${t('Gas used')} <a class="faint small" href="#/gas">↗</a></div><div class="value">${gi && gi.m3 != null ? fmt1(gi.m3) : '—'}<small>m³</small></div><div class="sub">${l1}${l2 ? '<br>' + l2 : ''}</div></div>`;
}
function gasModel(u) {
  const G = D.config.gasSeason; if (!G || !G.idx) return null;
  const f = iso => G.idx[+iso.slice(5, 7) - 1], asOf = D.config.zennerAsOf || '';
  const by = {};
  for (const r of u.gasRech || []) if (r.m3 > 0 && (!u.handover || r.d >= u.handover)) by[r.d] = (by[r.d] || 0) + r.m3;
  const zen = !!(u.gas && u.gas.length);
  for (const x of u.tx) if (x.date && (zen ? x.date > asOf : (!u.handover || x.date >= u.handover))) for (const [k, q] of soldOf(x)) if (k === 'lpg' && q > 0) by[x.date] = (by[x.date] || 0) + q;
  const ev = Object.entries(by).sort((a, b) => a[0] < b[0] ? -1 : 1);
  if (!ev.length) return null;
  const expo = (a, b) => { let x = 0; for (let d = a; d < b; d = isoAdd(d, 1)) x += f(d); return x; };
  const iv = [];
  for (let i = 1; i < ev.length; i++) { const n = isoDays(ev[i - 1][0], ev[i][0]); if (n >= 3 && n <= 200) iv.push({q:ev[i - 1][1], from:ev[i - 1][0], to:ev[i][0], e:expo(ev[i - 1][0], ev[i][0])}); }
  const use = iv.slice(-4), last = ev[ev.length - 1];
  if (!use.length) return {n:ev.length, intervals:0, last:last[0], lastM3:last[1], zen, gaps:iv};
  const base = use.reduce((a, x) => a + x.q, 0) / use.reduce((a, x) => a + x.e, 0);
  let rem = last[1], d = last[0], k = 0;
  while (rem > 0 && k++ < 400) { rem -= base * f(d); d = isoAdd(d, 1); }
  const sure = use.length >= 3 ? 'good' : use.length === 2 ? 'fair' : 'rough';
  const pm = (G.accDays || {})[String(Math.min(3, use.length))] || 10;
  const today = todayISO();
  return {n:ev.length, intervals:use.length, since:use[0].from, last:last[0], lastM3:last[1], base, now:base * f(today), summer:base * Math.min(...G.idx), winter:base * Math.max(...G.idx),
    out:d, pm, sure, late:isoDays(d, today) > 21, zen, gaps:iv};
}
/* use expected this month (Rawezh, 24 Dec 2026: follow each apartment's pattern): the apartment's last 4 refill gaps blended with
   the average for its size (weight 40 season-days); an open last refill counts if it lowers the rate; nothing after 120 days. */
const GAS_W = 40, GAS_STALE = 120;
function gasExpo(a, b) { const G = D.config.gasSeason; let x = 0; for (let d = a; d < b; d = isoAdd(d, 1)) x += G.idx[+d.slice(5, 7) - 1]; return x; }
function gasSizeRates() {
  if (M._gsr) return M._gsr;
  const today = todayISO(), us = M.unitList.filter(u => u.gasUse);
  const grp = {}; for (const u of us) { const k = u.size || 'all'; (grp[k] = grp[k] || []).push(u); }
  const rate = list => { let r = null;
    const gq = list.reduce((a, u) => a + u.gasUse.gaps.reduce((b, x) => b + x.q, 0), 0), ge = list.reduce((a, u) => a + u.gasUse.gaps.reduce((b, x) => b + x.e, 0), 0);
    r = ge ? gq / ge : null; if (r == null) return null;
    for (let i = 0; i < 8; i++) { let q = gq, e = ge;
      for (const u of list) { const g = u.gasUse; if (isoDays(g.last, today) > GAS_STALE) continue; const se = g._se ?? (g._se = gasExpo(g.last, today)); if (r * se > g.lastM3) { q += g.lastM3; e += se; } }
      r = q / e; }
    return r; };
  const out = {all:rate(us)}; for (const [k, list] of Object.entries(grp)) if (k !== 'all') out[k] = rate(list) ?? out.all;
  return M._gsr = out;
}
function gasMonth(u) {
  const g = u.gasUse, G = D.config.gasSeason; if (!g || !G || !G.idx) return null;
  const today = todayISO(); if (isoDays(g.last, today) > GAS_STALE) return {stale:true};
  const R = gasSizeRates(), sr = R[u.size] ?? R.all; if (sr == null) return null;
  const use = g.gaps.slice(-4), q = use.reduce((a, x) => a + x.q, 0), e = use.reduce((a, x) => a + x.e, 0);
  const se = g._se ?? (g._se = gasExpo(g.last, today));
  const rate = Math.min((q + GAS_W * sr) / (e + GAS_W), (q + g.lastM3 + GAS_W * sr) / (e + se + GAS_W));
  const m = today.slice(0, 7), dim = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
  return {m, m3:rate * G.idx[+m.slice(5, 7) - 1] * dim, rate, src:use.length >= 3 ? 'own refills' : use.length ? 'own refills and similar apartments' : 'similar apartments'};
}
function gasRefine() {   // run-out date from the blended rate (tested on 197 refills: typical miss 6 days; 15 with no gap yet), 24 Dec 2026
  const G = D.config.gasSeason; if (!G || !G.idx) return; const today = todayISO();
  for (const u of M.unitList) { const g = u.gasUse, gm = gasMonth(u); if (!g || !gm || gm.stale) continue;
    let rem = g.lastM3, d = g.last, k = 0; while (rem > 0 && k++ < 400) { rem -= gm.rate * G.idx[+d.slice(5, 7) - 1]; d = isoAdd(d, 1); }
    Object.assign(g, {base:gm.rate, now:gm.rate * G.idx[+today.slice(5, 7) - 1], summer:gm.rate * Math.min(...G.idx), winter:gm.rate * Math.max(...G.idx), out:d, pm:g.intervals ? 6 : 15,
      sure:g.intervals >= 3 ? 'good' : g.intervals ? 'fair' : 'rough', late:isoDays(d, today) > 21, month:gm}); }
}
function nextFriday(iso) { const wd = new Date(iso + 'T12:00:00Z').getUTCDay(); return isoAdd(iso, (5 - wd + 7) % 7); }
function gasSoonList() {   // apartments with an estimate, sorted by run-out date
  return M.unitList.filter(u => u.gasUse && u.gasUse.out && u.lived).map(u => ({u, g:u.gasUse})).sort((a, b) => a.g.out < b.g.out ? -1 : 1);
}
function fridayList() {   // likely to run out on the coming Friday (office closed): remind them on Thursday
  const fr = nextFriday(todayISO());
  return {fr, list:gasSoonList().filter(x => x.g.intervals > 0 && !x.g.late && isoDays(x.g.out, fr) <= x.g.pm && isoDays(fr, x.g.out) <= x.g.pm && x.g.out >= isoAdd(todayISO(), -3))
    .sort((a, b) => Math.abs(isoDays(a.g.out, fr)) - Math.abs(isoDays(b.g.out, fr)))};
}
function gasWaText(u, fr) {
  return `سڵاو${u.resident ? ' بەڕێز ' + u.resident : ''}،\nئێمە سێرڤیس تایمین لە قەیوان میرادۆر. بەپێی پڕکردنەوەکانی پێشووت، لەوانەیە غازی شوقەی ${u.id} نزیکەی ڕۆژی هەینی (${kd(+fr.slice(8, 10))}/${kd(+fr.slice(5, 7))}) تەواو بێت. هەینی ئۆفیسەکەمان داخراوە، بۆیە تکایە ئەمڕۆ یان پێش هەینی سەردانمان بکە بۆ پڕکردنەوەی کارتەکەت. ئەگەر پێشتر پڕت کردۆتەوە، ئەم نامەیە پشتگوێ بخە. سوپاس.`;
}
function gasView(v) {
  const {fr, list} = fridayList(), all = gasSoonList(), today = todayISO(), G = D.config.gasSeason || {};
  const W = S.gasW || (S.gasW = 'soon');
  v.append(h(`<div class="head"><div><h1>${t('Gas use')}</h1><p>${t('Estimated from each apartment\'s gas card refills. Gas use is about three times higher in winter (boilers) than in summer (cooking), so the estimate follows the month. The office is closed on Friday: remind these residents on Thursday.')}</p></div><div class="toolbar" id="tb"></div></div>`));
  $('#tb', v).append(seg([['soon', t('Friday')], ['all', t('All estimates')], ['late', t('Should have run out')]], W, x => { S.gasW = x; render(); }));
  const sureTxt = g => `<span class="pill ${g.sure === 'good' ? 'ok' : g.sure === 'fair' ? '' : 'warn'}">${t('sure: ' + g.sure)}</span>`;
  const row = (x, wa) => { const u = x.u, g = x.g, ph = waPhone(u.phone); return `<tr><td><a href="#/unit/${u.id}"><b>${u.id}</b></a></td><td class="rtl">${esc(u.resident || '—')}<div class="faint small" dir="ltr">${esc(u.phone || '')}</div></td>
    <td>${g.out} <span class="faint small">± ${g.pm} ${t('days')}</span></td><td class="n">${fmt1(Math.round(g.now * 100) / 100)}</td><td class="small">${t('{m} m³ on {d}', {m:fmt1(g.lastM3), d:g.last})}<br><span class="faint">${t('{n} refills', {n:g.n})}</span></td><td>${sureTxt(g)}</td>
    <td class="fu-act">${ph ? `<a class="btn sm" href="tel:+${ph}">📞 ${t('Call')}</a>${wa ? `<a class="btn sm wa" href="https://wa.me/${ph}?text=${encodeURIComponent(gasWaText(u, fr))}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}` : `<span class="pill warn">${t(u.phone ? 'Check the phone number' : 'No phone')}</span>`}</td></tr>`; };
  const head = `<thead><tr><th>${t('Apt')}</th><th>${t('Resident')}</th><th>${t('Likely to run out')}</th><th class="n">${t('m³ per day now')}</th><th>${t('Last refill')}</th><th>${t('How sure')}</th><th>${t('Contact')}</th></tr></thead>`;
  const rows = W === 'soon' ? list : W === 'late' ? all.filter(x => x.g.late) : all.filter(x => !x.g.late);
  v.append(h(`<div class="grid kpis cols-3"><div class="card kpi"><div class="label">${t('May run out on Friday {d}', {d:fr})}</div><div class="value">${list.length}</div><div class="sub">${t('remind them on Thursday {d}', {d:isoAdd(fr, -1)})}</div></div>
    <div class="card kpi"><div class="label">${t('Apartments with an estimate')}</div><div class="value">${all.length}</div><div class="sub">${t('{n} with only one refill (estimate from similar apartments)', {n:all.filter(x => !x.g.intervals).length})}</div></div>
    <div class="card kpi"><div class="label">${t('Should have run out')}</div><div class="value">${all.filter(x => x.g.late).length}</div><div class="sub">${t('3 weeks past the estimate: refill not recorded, away, or another card')}</div></div></div>`));
  v.append(h(rows.length ? `<div class="card flush" style="margin-top:14px"><div class="tbl-wrap"><table class="fu">${head}<tbody>${rows.map(x => row(x, W === 'soon')).join('')}</tbody></table></div></div>` : `<p class="muted" style="margin-top:14px">${t('Nobody here.')}</p>`));
  v.append(h(`<p class="note small">${t('How it works: the gas bought at one refill is taken as used up by the next refill, and the last 4 refill gaps are averaged after adjusting for the month. People often refill before the card is empty, so the real run-out is usually a little later. "Good" = 3 or more gaps, "fair" = 2; one gap is too rough for the Friday list. ± is the typical error when this was tested on past refills. Refills before the security clearance date are not used. Source: {s}; refills typed in the cash book after {d} are added.', {s:esc(G.source || 'Zenner'), d:D.config.zennerAsOf || ''})}</p>
    <p class="note small">${t('Use by month (1 = yearly average)')}: ${(G.idx || []).map((x, i) => `${mShort('2026-' + String(i + 1).padStart(2, '0'))} ${fmt1(x)}`).join(' · ')}</p>`));
}

/* ---------------- monthly close: one-page report for head office ---------------- */
function monthSnap(m) {   // amounts and apartment counts only, no names or phones (safe for a share link)
  const o = M.byMonth[m] || {inc:0, exp:0, incCat:{}, expCat:{}};
  const cats = obj => Object.entries(obj).filter(([k, v]) => v > 0 && !/carry-over|Head office/.test(k)).sort((a, b) => b[1] - a[1]);
  const sv = M.unitList.filter(u => u.billable && u.svc[m] && u.svcDue.includes(m));
  const el = M.unitList.filter(u => u.el[m]);
  const cnt = COUNTS.filter(c => (c.at || '').slice(0, 7) === m);
  const tx = M.tx.filter(x => x.month === m);
  const owe = owingList();
  return {kind:'month', v:1, month:m, asof:todayISO(), by:ME && ME.name,
    inc:cats(o.incCat), exp:cats(o.expCat), carry:o.incCat['Monthly carry-over'] || 0, hq:o.incCat['Head office transfer'] || 0,
    svc:{n:sv.length, paid:sv.filter(u => u.svc[m].status !== 'due').length, billed:sv.reduce((a, u) => a + u.svc[m].exp, 0), unpaid:sv.filter(u => u.svc[m].status === 'due').reduce((a, u) => a + u.svc[m].exp, 0)},
    el:{n:el.length, paid:el.filter(u => u.el[m].status !== 'due').length, billed:el.reduce((a, u) => a + u.el[m].exp, 0), unpaid:el.filter(u => u.el[m].status === 'due').reduce((a, u) => a + u.el[m].exp, 0), est:el.filter(u => u.el[m].est).length,
      kwh:el.reduce((a, u) => a + (u.el[m].kwh || 0), 0), phone:READINGS.filter(r => r.month === m && r.status === 'approved').length},
    owed:{svc:M.unitList.reduce((a, u) => a + (u.billable ? Math.max(0, u.svcOwed) : 0), 0), el:M.unitList.reduce((a, u) => a + Math.max(0, u.elecBal), 0), more1:owe.length, more1Amt:owe.reduce((a, x) => a + x.svc + x.el, 0)},
    counts:{n:cnt.length, short:cnt.filter(c => c.diff < 0).reduce((a, c) => a - c.diff, 0), over:cnt.filter(c => c.diff > 0).reduce((a, c) => a + c.diff, 0), out:cnt.reduce((a, c) => a + (c.out || 0), 0)},
    writeOff:tx.reduce((a, x) => a + (+x.writeOff || 0), 0), notInBook:tx.filter(x => x.local).length, flagged:tx.filter(x => x.flags && !x.local).length,
    lived:M.unitList.filter(u => u.lived).length};
}
function drawMonth(box, st) {
  const inc = st.inc.reduce((a, x) => a + x[1], 0), exp = st.exp.reduce((a, x) => a + x[1], 0), net = inc - exp;
  const rows = (list, sign) => list.map(([k, v]) => `<tr><td>${esc(t(k))}</td><td class="n">${sign}${fmt(v)}</td></tr>`).join('') || `<tr><td class="faint">${t('None')}</td><td></td></tr>`;
  const r = (a, b) => b ? pct(a / b) : '—';
  box.innerHTML = `<article class="mrep">
    <header class="mrep-h"><span class="logo" aria-hidden="true"></span><span class="qm-logo" aria-hidden="true"></span><div><h1>${t('Monthly report')} · ${esc(mLabel(st.month))}</h1><p class="muted small">${t('Service Time')} · ${t('Qaiwan Mirador')} · ${t('Prepared {d}', {d:st.asof})}${st.by ? ' · ' + esc(st.by) : ''}</p></div></header>
    <section class="mrep-kpi">
      <div><span>${t('Income')}</span><b>${fmt(inc)}</b></div><div><span>${t('Expenses')}</span><b>${fmt(exp)}</b></div>
      <div class="${net < 0 ? 'neg' : 'pos'}"><span>${t('Net')}</span><b>${net < 0 ? '−' : '+'}${fmt(Math.abs(net))}</b></div>
      <div><span>${t('Owed now (all months)')}</span><b>${fmt(st.owed.svc + st.owed.el)}</b></div>
    </section>
    <div class="mrep-2">
      <section><h2>${t('Income')}</h2><table>${rows(st.inc, '')}<tr class="tot"><td>${t('Total')}</td><td class="n">${fmt(inc)}</td></tr></table>
        ${st.carry || st.hq ? `<p class="small faint">${t('Not counted as income')}: ${st.carry ? t('carry-over {x}', {x:fmt(st.carry)}) : ''}${st.carry && st.hq ? ' · ' : ''}${st.hq ? t('from head office {x}', {x:fmt(st.hq)}) : ''}</p>` : ''}</section>
      <section><h2>${t('Expenses')}</h2><table>${rows(st.exp, '')}<tr class="tot"><td>${t('Total')}</td><td class="n">${fmt(exp)}</td></tr></table></section>
    </div>
    <div class="mrep-2">
      <section><h2>${t('Service fees for this month')}</h2><table>
        <tr><td>${t('Apartments charged')}</td><td class="n">${st.svc.n}</td></tr>
        <tr><td>${t('Paid')}</td><td class="n">${st.svc.paid} (${r(st.svc.paid, st.svc.n)})</td></tr>
        <tr><td>${t('Billed')}</td><td class="n">${fmt(st.svc.billed)}</td></tr>
        <tr><td>${t('Still unpaid')}</td><td class="n bad">${fmt(st.svc.unpaid)}</td></tr></table></section>
      <section><h2>${t('Electricity for this month')}</h2><table>
        <tr><td>${t('Bills')}</td><td class="n">${st.el.n}${st.el.est ? ' (' + t('{n} estimated', {n:st.el.est}) + ')' : ''}</td></tr>
        <tr><td>${t('Paid')}</td><td class="n">${st.el.paid} (${r(st.el.paid, st.el.n)})</td></tr>
        <tr><td>${t('Billed')}</td><td class="n">${fmt(st.el.billed)} · ${fmt(st.el.kwh)} kWh</td></tr>
        <tr><td>${t('Still unpaid')}</td><td class="n bad">${fmt(st.el.unpaid)}</td></tr></table></section>
    </div>
    <div class="mrep-2">
      <section><h2>${t('Owed now')}</h2><table>
        <tr><td>${t('Service fees')}</td><td class="n">${fmt(st.owed.svc)}</td></tr>
        <tr><td>${t('Electricity')}</td><td class="n">${fmt(st.owed.el)}</td></tr>
        <tr><td>${t('Apartments owing more than one month')}</td><td class="n">${st.owed.more1} · ${fmt(st.owed.more1Amt)}</td></tr></table></section>
      <section><h2>${t('Checks')}</h2><table>
        <tr><td>${t('Shift cash counts')}</td><td class="n">${st.counts.n}${st.counts.short ? ' · ' + t('short {x}', {x:fmt(st.counts.short)}) : ''}${st.counts.over ? ' · ' + t('over {x}', {x:fmt(st.counts.over)}) : ''}</td></tr>
        <tr><td>${t('Cash handed over (from counts)')}</td><td class="n">${fmt(st.counts.out)}</td></tr>
        <tr><td>${t('Small remainders written off')}</td><td class="n">${fmt(st.writeOff)}</td></tr>
        <tr><td>${t('Entries not yet in the cash book')}</td><td class="n">${st.notInBook}</td></tr>
        <tr><td>${t('Cash book lines flagged')}</td><td class="n">${st.flagged}</td></tr></table></section>
    </div>
    <footer class="mrep-sign"><div>${t('Prepared by')}<i></i><b>${esc(st.by || '')}</b></div><div>${t('Checked by')}<i></i><b>&nbsp;</b></div><div>${t('Head office')}<i></i><b>&nbsp;</b></div></footer>
  </article>`;
}
function closeView(v) {
  const ms = M.months.filter(m => M.byMonth[m] && (M.byMonth[m].inc || M.byMonth[m].exp));
  if (!S.closeM || !ms.includes(S.closeM)) S.closeM = ms[ms.length - 1];
  v.append(h(`<div class="head no-print"><div><h1>Monthly report</h1><p>A one-page summary of the month for head office: money in and out, collection, what is still owed, and checks. Print it or send a private link.</p></div><div class="toolbar" id="tb"></div></div>`));
  const tb = $('#tb', v), sel = document.createElement('select'); sel.className = 'btn sm';
  sel.innerHTML = ms.map(m => `<option value="${m}" ${m === S.closeM ? 'selected' : ''}>${esc(mLabel(m))}</option>`).join('');
  sel.onchange = () => { S.closeM = sel.value; render(); };
  tb.append(sel, h(`<button class="btn sm" id="mrPrint" type="button">🖨 ${t('Print')}</button><button class="btn primary sm" id="mrShare" type="button">${t('Link for head office')}</button>`));
  const sh = document.createElement('div'); sh.className = 'no-print'; v.append(sh);
  const box = document.createElement('div'); v.append(box);
  const st = monthSnap(S.closeM); drawMonth(box, st);
  if (S.closeM >= todayISO().slice(0, 7)) box.prepend(h(`<p class="msg warn no-print">${t('This month is not over yet. Numbers will change.')}</p>`));
  $('#mrPrint', v).onclick = () => window.print();
  $('#mrShare', v).onclick = async e => {
    e.target.disabled = true;
    try { shareCard(sh, t('Private link for head office'), t('Anyone with this link sees this report (amounts and counts only, no names or phone numbers). The numbers stay as they are today.'), await putShare(st)); }
    catch (err) { console.error(err); toast(t('Could not make the link. Check the connection.')); }
    e.target.disabled = false;
  };
}

/* ---------------- business (real estate) area: ground-floor shops and Texas Chicken ----------------
   Electricity only for now; the office service fee is not decided yet (Rawezh, 5 Dec 2026).
   Shops are matched by owner name because the shop numbers in the file change between sheets. */
const bizKey = o => String(o || '').toLowerCase().replace(/\s+/g, ' ').trim();
const BIZ_CAT = 'Ground-floor businesses (aqarat)';
const shopKey = x => normDigits(x).toUpperCase().replace(/[^A-Z0-9]/g, '');
const bizName = b => `${b.owner || t('Shop')} (${t('shop')} ${[...b.shops].join(', ')})`;
// find a business shop from what was typed: owner name, "Owner (shop 10)", or the shop number (10, C10, G10)
function bizFind(q, list) {
  const raw = String(q || '').trim(); if (!raw || !(D.biz || []).length) return null;
  list = list || bizModel().list; const k = bizKey(raw), sk = shopKey(raw);
  return list.find(b => bizName(b) === raw || b.key === k) || (sk ? list.find(b => [...b.shops].some(x => [shopKey(x), 'C' + shopKey(x), 'G' + shopKey(x)].includes(sk))) : null)
    || (k.length >= 4 ? list.find(b => b.key.includes(k)) : null);
}
function bizModel() {
  const rows = (D.biz || []).slice(), by = new Map(), order = [...new Set(rows.map(r => r.sheet))];
  for (const r of rows) { const k = bizKey(r.owner) || 'shop ' + r.shop; if (!by.has(k)) by.set(k, {key:k, owner:r.owner, shops:new Set(), rows:[], flags:[]}); const b = by.get(k); if (r.shop) b.shops.add(r.shop); b.rows.push(r); }
  const pay = M.tx.filter(t => /aqarat/i.test(t.cat) || /Ground-floor businesses/.test(t.cat));
  for (const b of by.values()) {
    b.rows.sort((x, y) => order.indexOf(x.sheet) - order.indexOf(y.sheet));
    let last = null;
    for (const r of b.rows) {
      if (r.cur == null) { b.flags.push(t('Sheet {s}: no meter reading', {s:r.sheet})); continue; }
      if (last && last.cur != null && r.prev != null && Math.abs(r.prev - last.cur) > 0.5)
        b.flags.push(t('Sheet {s}: starts from {a}, but the last reading was {b}. New meter, or a typing error?', {s:r.sheet, a:fmt1(r.prev), b:fmt1(last.cur)}));
      if (r.prev && r.cur && Math.abs(r.prev * 10 - r.cur) < 0.5) b.flags.push(t('Sheet {s}: previous reading {a} is exactly one tenth of the current {b}. A misplaced decimal point?', {s:r.sheet, a:fmt1(r.prev), b:fmt1(r.cur)}));
      if (r.fromD && r.toD && r.fromD > r.toD) b.flags.push(t('Sheet {s}: the previous-reading date {d} is after the current one. Typing error.', {s:r.sheet, d:r.fromD}));
      if (r.fromD && r.toD && (Date.parse(r.toD) - Date.parse(r.fromD)) / 864e5 > 75) b.flags.push(t('Sheet {s}: one bill covers {n} days ({a} to {b}).', {s:r.sheet, n:Math.round((Date.parse(r.toD) - Date.parse(r.fromD)) / 864e5), a:r.fromD, b:r.toD}));
      if (r.colM) b.flags.push(t('Sheet {s}: unlabelled amount {x} IQD in column M. What is it?', {s:r.sheet, x:fmt(r.colM)}));
      if (r.cur != null) last = r;
    }
    if (b.shops.size > 1) b.flags.push(t('Shop number written differently between sheets: {x}', {x:[...b.shops].join(', ')}));
    b.billed = b.rows.reduce((a, r) => a + (r.bill || 0), 0);
    b.paidSheet = b.rows.filter(r => r.paid).reduce((a, r) => a + (r.bill || 0), 0);
    b.kwh = b.rows.reduce((a, r) => a + (r.kwh || 0), 0);
    const nm = bizKey(b.owner);   // whole owner name must appear ("aqarat" or "zone" alone would match the wrong shop)
    b.cash = pay.filter(x => x.inc && (x.biz ? x.biz === b.key : nm.length > 3 && bizKey(x.desc + ' ' + (x.note || '')).includes(nm)));
    for (const r of b.rows) r.paidBy = b.cash.filter(x => (x.bizSheets || []).includes(r.sheet)).map(x => x.receipt || x.id);
    b.cashIn = b.cash.reduce((a, x) => a + x.inc, 0);
    b.owed = Math.max(0, b.billed - b.paidSheet - b.cashIn);
    const tick = b.cash.filter(x => (x.bizSheets || []).length), named = b.rows.filter(r => tick.some(x => x.bizSheets.includes(r.sheet))).reduce((a, r) => a + (r.bill || 0), 0);
    const extra = tick.reduce((a, x) => a + x.inc, 0) - named;
    if (tick.length && extra > WRITE_OFF_MAX) b.flags.push(t('Paid {x} IQD more than the bills the receipt names ({b}).', {x:fmt(extra), b:fmt(named)}) + ((D.config.elecExtraWhy || {})[b.key] ? ' ' + D.config.elecExtraWhy[b.key] : ''));
    if (b.cashIn && !b.billed) b.flags.push(t('Cash book shows {x} IQD from this shop, but no electricity was used. What was it for?', {x:fmt(b.cashIn)}));
  }
  const list = [...by.values()];
  const keys = list.map(b => b.key);
  for (const b of list) { const k2 = b.key.replace(/y\b/g, 'i'); for (const o of list) if (o !== b && o.key.replace(/y\b/g, 'i') === k2 && b.key < o.key) b.flags.push(t('Possibly the same owner as "{x}" (another shop?)', {x:o.owner})); }
  const matched = new Set(list.flatMap(b => b.cash.map(x => x.id)));
  const loose = pay.filter(x => x.inc && !matched.has(x.id));
  return {list, loose, sheets:order};
}
const fmt1 = v => v == null ? '—' : (+v).toLocaleString('en-US', {maximumFractionDigits:2});
function bizView(v, arg) {
  if (!(D.biz || []).length) { v.append(h(`<div class="head"><div><h1>Business area</h1></div></div><p class="muted">${t('No business-area file in the data yet.')}</p>`)); return; }
  const B = bizModel();
  if (arg) {
    const b = B.list.find(x => x.key === arg); if (!b) { location.hash = '#/biz'; return; }
    v.append(h(`<div class="head"><div><a href="#/biz" class="small">← ${t('Business area')}</a><h1>${esc(b.owner || '—')}</h1><p>${t('Shop')} ${esc([...b.shops].join(', ') || '—')} · ${t('Electricity at {r} IQD per kWh (flat, from the file)', {r:b.rows[0].rate})}</p></div><div class="toolbar"><a class="btn primary sm" href="#/entry/${encodeURIComponent(bizName(b))}">${t('Record payment')}</a></div></div>`));
    v.append(h(`<div class="grid kpis cols-3"><div class="card kpi"><div class="label">${t('Electricity billed')}</div><div class="value">${fmt(b.billed)}<small>IQD</small></div><div class="sub">${fmt1(b.kwh)} kWh</div></div>
      <div class="card kpi"><div class="label">${t('Paid')}</div><div class="value">${fmt(b.paidSheet + b.cashIn)}<small>IQD</small></div><div class="sub">${t('green in the sheet {a} · cash book {b}', {a:fmt(b.paidSheet), b:fmt(b.cashIn)})}</div></div>
      <div class="card kpi"><div class="label">${t('Electricity owed')}</div><div class="value" style="${b.owed ? 'color:var(--bad-text)' : ''}">${fmt(b.owed)}<small>IQD</small></div><div class="sub">${t('Service fee: not decided yet')}</div></div></div>`));
    if (b.flags.length) v.append(h(`<div class="card" style="margin-top:14px"><h2>${t('To check')}</h2><ul class="flag-list">${b.flags.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>`));
    v.append(h(`<div class="card flush" style="margin-top:14px"><h2>${t('Meter readings')}</h2><div class="tbl-wrap"><table><thead><tr><th>${t('Sheet')}</th><th>${t('Shop')}</th><th>${t('From')}</th><th>${t('To')}</th><th class="n">${t('Previous')}</th><th class="n">${t('Current')}</th><th class="n">kWh</th><th class="n">${t('Bill')}</th><th>${t('Status')}</th></tr></thead><tbody>
      ${b.rows.map(r => `<tr><td>${esc(r.sheet)}</td><td>${esc(r.shop || '—')}</td><td>${esc(r.fromD || '—')}</td><td>${esc(r.toD || '—')}</td><td class="n">${fmt1(r.prev)}</td><td class="n">${fmt1(r.cur)}</td><td class="n">${fmt1(r.kwh)}</td><td class="n">${r.bill == null ? '—' : fmt(r.bill)}</td><td>${r.cur == null ? '<span class="pill">' + t('no reading') + '</span>' : r.paid ? '<span class="pill good">' + t('paid (green)') + '</span>' : r.paidBy && r.paidBy.length ? '<span class="pill good">' + t('paid, receipt {r}', {r:esc(r.paidBy.join(', '))}) + '</span>' : r.bill ? '<span class="pill bad">' + t('not marked paid') + '</span>' : ''}</td></tr>`).join('')}
      </tbody></table></div></div>`));
    if (b.cash.length) v.append(h(`<div class="card flush" style="margin-top:14px"><h2>${t('Cash book')}</h2><div class="tbl-wrap"><table><tbody>${b.cash.map(x => `<tr><td>${esc(x.date)}</td><td>${descCell(x.desc)}</td><td class="n">${fmt(x.inc)}</td></tr>`).join('')}</tbody></table></div></div>`));
    return;
  }
  const tot = k => B.list.reduce((a, b) => a + b[k], 0);
  v.append(h(`<div class="head"><div><h1>Business area</h1><p>${t('Ground-floor real estate offices and Texas Chicken. Electricity only: the service fee for offices is not decided yet. From the electricity file Rawezh sent on 5 Dec 2026; nothing in it has been corrected, problems are listed under each shop.')}</p></div></div>`));
  v.append(h(`<div class="grid kpis cols-3"><div class="card kpi"><div class="label">${t('Shops')}</div><div class="value">${B.list.length}</div><div class="sub">${t('{n} with something to check', {n:B.list.filter(b => b.flags.length).length})}</div></div>
    <div class="card kpi"><div class="label">${t('Electricity billed')}</div><div class="value">${fmtK(tot('billed'))}<small>IQD</small></div><div class="sub">${t('{a} sheets: {b}', {a:B.sheets.length, b:B.sheets.join(', ')})}</div></div>
    <div class="card kpi"><div class="label">${t('Not marked paid')}</div><div class="value" style="color:var(--bad-text)">${fmtK(tot('owed'))}<small>IQD</small></div><div class="sub">${t('Only green cells and cash book lines count as paid')}</div></div></div>`));
  v.append(h(`<div class="card flush" style="margin-top:14px"><div class="tbl-wrap"><table><thead><tr><th>${t('Owner')}</th><th>${t('Shop')}</th><th class="n">kWh</th><th class="n">${t('Billed')}</th><th class="n">${t('Paid')}</th><th class="n">${t('Owed')}</th><th class="n">${t('To check')}</th></tr></thead><tbody>
    ${B.list.sort((a, b) => b.owed - a.owed || b.billed - a.billed).map(b => `<tr class="click" onclick="location.hash='#/biz/${encodeURIComponent(b.key)}'"><td><a href="#/biz/${encodeURIComponent(b.key)}"><b>${esc(b.owner || '—')}</b></a></td><td>${esc([...b.shops].join(', ') || '—')}</td><td class="n">${fmt(b.kwh)}</td><td class="n">${fmt(b.billed)}</td><td class="n">${fmt(b.paidSheet + b.cashIn)}</td><td class="n" style="${b.owed ? 'color:var(--bad-text);font-weight:600' : ''}">${fmt(b.owed)}</td><td class="n">${b.flags.length ? `<span class="pill warn">${b.flags.length}</span>` : ''}</td></tr>`).join('')}
    </tbody></table></div></div>`));
  if (B.loose.length) v.append(h(`<div class="card" style="margin-top:14px"><h2>${t('Cash book payments from the business area not matched to a shop')}</h2><ul class="flag-list">${B.loose.map(x => `<li>${esc(x.date)} · ${fmt(x.inc)} IQD · ${descCell(x.desc)}</li>`).join('')}</ul></div>`));
}

/* one flag type at a time (Rawezh, 5 Dec 2026): only the apartments with that flag, biggest debt first */
function flagView(v, kind) {
  const rows = M.unitList.map(u => ({u, xs:u.issues.filter(x => x.kind === kind)})).filter(r => r.xs.length)
    .sort((a, b) => (b.u.owed || 0) - (a.u.owed || 0) || a.u.id.localeCompare(b.u.id, undefined, {numeric:true}));
  v.append(h(`<div class="head"><div><a href="#/dashboard" class="small">← ${t('Dashboard')}</a><h1>${esc(t(kind))}</h1><p>${t('{n} apartments. Biggest amount owed first.', {n:rows.length})}</p></div></div>`));
  if (!rows.length) { v.append(h(`<p class="muted">${t('Nobody here.')}</p>`)); return; }
  v.append(h(`<div class="card flush"><div class="tbl-wrap"><table><thead><tr><th>${t('Apt')}</th><th>${t('Resident')}</th><th>${t('What to check')}</th><th class="n">${t('Owed')}</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td><a href="#/unit/${r.u.id}"><b>${r.u.id}</b></a></td><td class="rtl">${esc(r.u.resident || '—')}${r.u.phone ? `<div class="faint small" dir="ltr">${esc(r.u.phone)}</div>` : ''}</td>
      <td>${r.xs.map(x => `<div class="${x.bad ? 'bad-text' : ''}">${esc(t(x.text))}</div>`).join('')}</td><td class="n">${r.u.owed > 0 ? fmt(r.u.owed) : '—'}</td></tr>`).join('')}
    </tbody></table></div></div>`));
}

/* ---------------- activity: everything done on the website, day by day (shift handover, tracing mistakes) ---------------- */
function activityList() {
  const ev = [], ua = u => u ? `<a href="#/unit/${esc(u)}"><b>${esc(u)}</b></a>` : '';
  for (const e of entries()) {
    const isIn = (+e.inc || 0) > 0, amt = isIn ? e.inc : e.exp;
    ev.push({at:e.saved || e.date, by:e.by, ic:isIn ? '↓' : '↑', cls:isIn ? 'in' : 'out',
      html:`${ua(e.unit)} ${esc(t(e.cat))} · <b>${fmt(amt)}</b> IQD${e.receipt ? ' · ' + esc(e.receipt) : ''}${e.writeOff ? ' · ' + t('{x} written off', {x:fmt(e.writeOff)}) : ''}${e.desc && e.desc !== e.cat ? ' · ' + descCell(e.desc) : ''}`});
  }
  for (const x of chatTx())
    ev.push({at:x.at || x.date, by:x.by ? x.by + ' (' + t('manager\'s list') + ')' : t('Rawezh'), ic:'↓', cls:'in', html:`${ua(x.unit)} ${esc(x.desc)} · <b>${fmt(x.inc)}</b> IQD${x.writeOff ? ' · ' + t('{x} written off', {x:fmt(x.writeOff)}) : ''}`});
  for (const [u, amt] of Object.entries(D.config.oldDebtOverride || {})) {
    const c0 = D.transactions.find(x => x.sheet === 'chat' && x.unit === u) || {}, d = c0.at || c0.date;
    const od = (D.oldDebt || []).find(x => x.unit === u);
    if (d) ev.push({at:d, by:t('Rawezh'), ic:'✂', cls:'cut', html:`${ua(u)} ${t('Old debt cut from {a} to {b} IQD by the team.', {a:fmt(od ? od.amount : 0), b:fmt(amt)})}`});
  }
  for (const c of D.config.charges || [])
    ev.push({at:c.at || c.date, by:c.by || t('Rawezh'), ic:'⏳', cls:'out', html:`${ua(c.unit)} ${t('{q} × {c} taken on {d}, not paid yet: {x} IQD.', {q:c.qty || 1, c:esc(t(c.cat)), d:c.date, x:fmt(c.amount)})}${c.who ? ' (' + esc(c.who) + ')' : ''}`});
  for (const [u, sw] of Object.entries(D.config.svcWaive || {}))
    ev.push({at:sw.at || sw.date, by:t('Rawezh'), ic:'✂', cls:'cut', html:`${ua(u)} ${t(sw.svcOnly ? 'Service fees before {m} are not charged.' : 'Service fees, electricity and old debt before {m} are not charged.', {m:esc(mLabel(sw.before))})}`});
  for (const [u, ee] of Object.entries(D.config.elecEst || {}))
    ev.push({at:ee.at || ee.date, by:t('Rawezh'), ic:'⚡', cls:'cut', html:`${ua(u)} ${t('Electricity for {m} is estimated at {x} IQD a month, agreed by the team.', {m:esc(ee.months.map(mLabel).join(', ')), x:fmt(ee.amount)})}`});
  for (const [u, ec] of Object.entries(D.config.elecCredit || {}))
    ev.push({at:ec.at || ec.date, by:t('Rawezh'), ic:'⇄', cls:'cut', html:`${ua(u)} ${t('{x} IQD paid for {m} service fee by mistake was moved to electricity, oldest bills first.', {x:fmt(ec.amount), m:(ec.fromMonths || []).map(mLabel).join(' + ')})}`});
  for (const r of READINGS) {
    ev.push({at:r.at || r.created, by:r.by, ic:'⚡', cls:'meter', html:`${ua(r.orig ? r.orig.unit : r.unit)} ${t('Meter reading sent')}: ${(+(r.orig || r).cur).toLocaleString('en-US')} (${esc(mLabel((r.orig || r).month))})${(r.orig || r).photo ? ' 📷' : ''}`});
    if (r.review && r.review.at) ev.push({at:r.review.at, by:r.review.by, ic:r.status === 'approved' ? '✓' : '✕', cls:r.status === 'approved' ? 'in' : 'out',
      html:`${ua(r.unit)} ${t(r.status === 'approved' ? 'Meter reading approved' : 'Meter reading rejected')}${r.review.fix ? ' · ' + t('corrected to {x}', {x:esc(String(r.review.fix.cur) + ', ' + mLabel(r.review.fix.month))}) : ''}`});
  }
  for (const c of COUNTS) ev.push({at:c.at, by:c.by, ic:'💵', cls:c.diff ? 'out' : 'in',
    html:`${t('Cash count')}: <b>${fmt(c.counted)}</b> IQD${c.diff == null ? '' : c.diff === 0 ? ' · ' + t('Matches') : ' · ' + (c.diff > 0 ? t('Over by {x} IQD', {x:fmt(c.diff)}) : t('Short by {x} IQD', {x:fmt(-c.diff)}))}${c.out ? ' · ' + t('{x} handed over', {x:fmt(c.out)}) : ''}${c.note ? ' · ' + esc(c.note) : ''}`});
  const ts = x => Date.parse(String(x).length > 10 ? x : x + 'T00:00:00+03:00') || 0;   // compare real moments, whatever format each time is in
  return ev.filter(e => e.at).sort((a, b) => ts(b.at) - ts(a.at));
}
function activityView(v) {
  if (COUNT_STATE === 'off') loadCounts().then(() => { if (location.hash.startsWith('#/activity')) render(); });
  const all = activityList(), A = S.act || (S.act = {who:'all'});
  const people = [...new Set(all.map(e => e.by).filter(Boolean))].sort();
  const list = all.filter(e => A.who === 'all' || e.by === A.who);
  v.append(h(`<div class="head"><div><h1>Activity</h1><p>${t('Everything done on the website, newest first: payments entered, debt changes, meter readings and approvals, and cash counts. Use it for shift handover and to trace mistakes.')}</p></div><div class="toolbar" id="tb"></div></div>`));
  if (people.length > 1) $('#tb', v).append(seg([['all', t('Everyone')], ...people.map(p => [p, p])], A.who, x => { A.who = x; render(); }));
  if (!list.length) { v.append(h(`<p class="muted">${t('Nothing yet.')}</p>`)); return; }
  const days = new Map(); for (const e of list) { const d = String(e.at).length > 10 ? iqDay(e.at) : String(e.at).slice(0, 10); if (!days.has(d)) days.set(d, []); days.get(d).push(e); }
  const dayName = d => { const today = todayISO(), y = iqDay(Date.now() - 864e5);
    return d === today ? t('Today') : d === y ? t('Yesterday') : new Date(d + 'T12:00').toLocaleDateString(LANG === 'en' ? 'en-GB' : LANG === 'ckb' ? 'ckb-IQ' : 'ar-IQ', {weekday:'long', day:'numeric', month:'long'}); };
  const tm = a => String(a).length > 10 ? new Date(a).toLocaleTimeString(LANG === 'en' ? 'en-GB' : 'ar-IQ', {hour:'2-digit', minute:'2-digit', timeZone:TZ}) : '';
  for (const [d, es] of [...days].slice(0, 60))
    v.append(h(`<div class="card act-day"><h2>${esc(dayName(d))} <span class="faint small">${esc(d)} · ${es.length}</span></h2><ul class="act">${es.map(e => `<li class="${e.cls}"><span class="act-ic">${e.ic}</span><span class="act-t">${tm(e.at)}</span><span class="act-b">${e.html}</span><span class="act-by">${esc(e.by || '—')}</span></li>`).join('')}</ul></div>`));
  v.append(h(`<p class="note small">${t('Entries already moved into the cash book are not shown here; they are in the Cash book page.')}</p>`));
}

/* ---------------- admin panel (Rawezh, 5 Dec 2026): people and logins, system status, prices, special cases, backups ----------------
   Logins added here are stored online (login_slots) locked with the new password, so they work on every device at once.
   Everything is per client (config.client) so more buildings can be added later. */
function adminView(v) {
  if (!ME || ME.role !== 'admin') { v.append(h(`<p class="muted">${t('Only admins can open this page.')}</p>`)); return; }
  if (COUNT_STATE === 'off') loadCounts().then(() => { if (location.hash.startsWith('#/admin')) render(); });
  const c = D.config, cl = c.client || {name:'Qaiwan Mirador'};
  const acts = activityList(), lastBy = n => (acts.find(e => e.by === n || (e.by || '').startsWith(n + ' (')) || {}).at;
  const ago = a => { if (!a) return '—'; const d = String(a).length > 10 ? iqDay(a) : String(a).slice(0, 10), td = todayISO(); return d === td ? t('Today') + (String(a).length > 10 ? ' ' + new Date(a).toLocaleTimeString(LANG === 'en' ? 'en-GB' : 'ar-IQ', {hour:'2-digit', minute:'2-digit', timeZone:TZ}) : '') : d; };
  const pending = READINGS.filter(r => r.status === 'pending').length, open = pending().length, lastCount = COUNTS[COUNTS.length - 1];
  const ver = ((document.querySelector('script[src^="app.js"]') || {}).getAttribute ? document.querySelector('script[src^="app.js"]').getAttribute('src').split('v=')[1] : '') || '—';
  v.append(h(`<div class="head"><div><h1>${t('Admin')}</h1><p>${t('People and logins, system status, prices, special cases and backups.')} <span class="pill">${esc(cl.name)}</span></p></div></div>`));
  // status
  const online = String(SYNC_STATE).startsWith('ok');
  v.append(h(`<div class="grid kpis cols-4 adm-kpis">
    <div class="card kpi"><div class="label">${t('Online store')}</div><div class="value" style="font-size:20px;color:${online ? 'var(--good-text)' : 'var(--bad-text)'}">${online ? t('Connected') : t('Not connected')}</div><div class="sub">${t('Data built {d}', {d:esc(String(c.built || '').slice(0, 16).replace('T', ' '))})}</div></div>
    <div class="card kpi"><div class="label">${t('Not in the cash book yet')}</div><div class="value">${fmt(open)}</div><div class="sub">${t('entries typed on the website')}</div></div>
    <div class="card kpi"><div class="label">${t('Meter readings waiting')}</div><div class="value" style="${pending ? 'color:var(--warn-text)' : ''}">${fmt(pending)}</div><div class="sub"><a href="#/readings">${t('Meter readings')} →</a></div></div>
    <div class="card kpi"><div class="label">${t('Last cash count')}</div><div class="value" style="font-size:20px">${lastCount ? esc(ago(lastCount.at)) : '—'}</div><div class="sub">${lastCount ? esc(lastCount.by || '') + (lastCount.diff ? ' · ' + (lastCount.diff > 0 ? t('Over by {x} IQD', {x:fmt(lastCount.diff)}) : t('Short by {x} IQD', {x:fmt(-lastCount.diff)})) : '') : ''}</div></div>
  </div>`));
  // people
  const web = userNames().map(n => ({n, kind:'user', online:!!SLOTS.user[n], file:!!(USERS || {})[n]}));
  const readers = [...new Set([...(D.config.readers || []), ...Object.keys(SLOTS.reader)])].map(n => ({n, kind:'reader', online:!!SLOTS.reader[n]}));
  const row = p => `<tr><td><b>${esc(p.n)}</b>${p.n === ME.name ? ' <span class="faint small">(' + t('you') + ')</span>' : ''}</td><td>${t(p.kind === 'user' ? 'Website' : 'Meter reader (phone)')}</td>
    <td class="small">${p.online ? t('Changed on this page') : t('Set up by {dev}', {dev:DEV})}</td><td class="small">${esc(ago(lastBy(p.n)))}</td>
    <td class="n"><button class="btn sm" type="button" data-set="${esc(p.kind)}|${esc(p.n)}">${t(p.kind === 'user' ? 'New password' : 'New PIN')}</button></td></tr>`;
  v.append(h(`<div class="card flush adm-people"><div class="card-head" style="padding:14px 16px 0"><h2>${t('People and logins')}</h2><div class="toolbar"><button class="btn sm primary" type="button" id="admAdd">${t('Add a person')}</button></div></div>
    ${SLOT_STATE === 'missing' ? `<p class="msg warn" style="margin:10px 16px">${t('To change passwords from here, run supabase/admin.sql once in Supabase (SQL Editor). Until then, ask {dev}.', {dev:DEV})}</p>` : ''}
    <div class="tbl-wrap"><table><thead><tr><th>${t('Name')}</th><th>${t('Login')}</th><th>${t('Set up')}</th><th>${t('Last activity')}</th><th></th></tr></thead><tbody>${web.concat(readers).map(row).join('')}</tbody></table></div>
    <div id="admForm"></div>
    <p class="note small" style="margin:0 16px 14px">${t('A new password works on every device straight away. The old one keeps working too, so to lock someone out completely, ask {dev} to change the site keys. Give passwords in person, never by message.', {dev:DEV})}</p></div>`));
  const form = (kind, name) => {
    const box = $('#admForm', v), isU = kind === 'user';
    box.innerHTML = `<form class="adm-form" autocomplete="off"><h3>${esc(name ? t(isU ? 'New password for {n}' : 'New PIN for {n}', {n:name}) : t('Add a person'))}</h3><div class="form-grid">
      ${name ? '' : `<div class="field"><label>${t('Login')}</label><select id="aKind"><option value="user" ${isU ? 'selected' : ''}>${t('Website')}</option><option value="reader" ${isU ? '' : 'selected'}>${t('Meter reader (phone)')}</option></select></div>
      <div class="field"><label>${t('Name')}</label><input id="aName" maxlength="40" required></div>`}
      <div class="field" id="aRoleF" ${isU ? '' : 'hidden'}><label>${t('Role')}</label><select id="aRole"><option value="staff">${t('Staff: enter payments')}</option><option value="viewer">${t('Viewer: look only')}</option><option value="admin">${t('Admin: everything')}</option></select></div>
      <div class="field"><label>${t('Language')}</label><select id="aLang"><option value="ckb">کوردی</option><option value="ar">العربية</option><option value="en">English</option></select></div>
      <div class="field"><label id="aPwL">${t(isU ? 'New password (8 or more characters)' : 'New PIN (6 digits)')}</label><input id="aPw" type="password" ${isU ? 'minlength="8"' : 'inputmode="numeric" pattern="[0-9]{6}" maxlength="6"'} required></div>
      <div class="field"><label>${t('Type it again')}</label><input id="aPw2" type="password" required></div>
      </div><div class="toolbar"><button class="btn primary" type="submit">${t('Save')}</button><button class="btn" type="button" id="aCancel">${t('Cancel')}</button><span class="small faint" id="aMsg"></span></div></form>`;
    const f = $('form', box), kindNow = () => name ? kind : $('#aKind', f).value;
    if (!name) $('#aKind', f).onchange = () => form($('#aKind', f).value, null);
    $('#aCancel', f).onclick = () => { box.innerHTML = ''; };
    f.onsubmit = async e => {
      e.preventDefault(); const k = kindNow(), nm = name || $('#aName', f).value.trim(), pw = $('#aPw', f).value, msg = $('#aMsg', f);
      if (!nm) return; if (pw !== $('#aPw2', f).value) { msg.textContent = t('The two do not match.'); return; }
      if (k === 'user' && pw.length < 8) { msg.textContent = t('Use 8 or more characters.'); return; }
      if (k === 'reader' && !/^\d{6}$/.test(pw)) { msg.textContent = t('The PIN must be 6 digits.'); return; }
      if (k === 'reader' && !D.readerKey) { msg.textContent = t('Meter key missing. Ask {dev}.', {dev:DEV}); return; }
      msg.textContent = t('Working…');
      try {
        const body = k === 'user' ? {mk:ADMINK.mk, ek:ADMINK.ek, role:$('#aRole', f).value, name:nm, lang:$('#aLang', f).value} : {rk:D.readerKey, role:'reader', name:nm, lang:$('#aLang', f).value};
        const slot = await makeSlot(pw, body, k === 'user' ? 310000 : 600000);
        await api('POST', 'login_slots', {kind:k, name:nm, slot, client:cl.id || 'qaiwan-mirador'});
        await loadSlots(); toast(t('Saved. {n} can log in with the new {w} now.', {n:nm, w:t(k === 'user' ? 'password' : 'PIN')})); render();
      } catch (err) { console.error(err); msg.textContent = SLOT_STATE === 'missing' || /404|PGRST/.test(String(err)) ? t('To change passwords from here, run supabase/admin.sql once in Supabase (SQL Editor). Until then, ask {dev}.', {dev:DEV}) : t('Could not save. Check the internet and try again.'); }
    };
    (name ? $('#aPw', f) : $('#aName', f)).focus();
  };
  $('#admAdd', v).onclick = () => form('user', null);
  $$('[data-set]', v).forEach(b => b.onclick = () => { const [k, n] = b.dataset.set.split('|'); form(k, n); });
  // special cases
  const sc = [];
  for (const [u, x] of Object.entries(c.oldDebtOverride || {})) sc.push([u, t('Old debt cut to {x} IQD', {x:fmt(x)})]);
  for (const [u, x] of Object.entries(c.elecCredit || {})) sc.push([u, t('{x} IQD moved from service fee to electricity', {x:fmt(x.amount)}) + (x.agreed ? ' · ' + t('agreed balance {b} IQD', {b:fmt(x.target)}) : '')]);
  for (const [u, x] of Object.entries(c.elecEst || {})) sc.push([u, t('Electricity for {m} is estimated at {x} IQD a month, agreed by the team.', {m:x.months.map(mLabel).join(', '), x:fmt(x.amount)})]);
  for (const [u, x] of Object.entries(c.svcWaive || {})) sc.push([u, t('Charged only from {m}', {m:mLabel(x.before)})]);
  for (const [u, x] of Object.entries(OLD_WAIVED)) sc.push([u, t('Old debt not charged')]);
  for (const u of M.unitList.filter(u => u.vip)) sc.push([u.id, t('No charge (VIP / owner)')]);
  for (const x of c.charges || []) sc.push([x.unit, t('{q} × {c} taken on {d}, not paid yet: {x} IQD.', {q:x.qty || 1, c:t(x.cat), d:x.date, x:fmt(x.amount)})]);
  for (const [u, x] of Object.entries(c.family || {})) sc.push([u, t('Family members') + ': ' + x.map(esc).join('، ')]);
  const chat = chatTx();
  v.append(h(`<div class="grid cols-2"><div class="card flush"><h2 style="padding:14px 16px 0">${t('Special cases')}</h2><div class="tbl-wrap"><table><tbody>${sc.sort((a, b) => a[0].localeCompare(b[0], undefined, {numeric:true})).map(([u, x]) => `<tr><td><a href="#/unit/${esc(u)}"><b>${esc(u)}</b></a></td><td>${x}</td></tr>`).join('')}</tbody></table></div>
      <p class="note small" style="margin:8px 16px 14px">${t('{n} payments recorded by the manager are waiting to be copied into the cash book.', {n:chat.length})} <a href="#/activity">${t('Activity')} →</a></p></div>
    <div class="card flush"><h2 style="padding:14px 16px 0">${t('Price list')}</h2><div class="tbl-wrap"><table><tbody>${Object.values(PRICES).filter(x => x.hist).map(x => `<tr><td>${esc(t(x.label))}</td><td class="n">${fmt(x.hist[x.hist.length - 1][1])}</td></tr>`).join('')}</tbody></table></div>
      <p class="note small" style="margin:8px 16px 14px">${t('To change a price or add a special case, tell {dev}. Every change is dated and shows on the Activity page.', {dev:DEV})}</p></div></div>`));
  // backup
  BACKUP_CARD(v);
  v.append(h(`<p class="faint small" style="margin-top:14px">${t('Version {v}', {v:esc(ver)})} · ${t('Client')}: ${esc(cl.name)}</p>`));
}
function BACKUP_CARD(v) {
  if (SYNC && ME && ME.role === 'admin') {   // full backup of everything stored online (Rawezh, 5 Dec 2026)
    v.append(h(`<div class="card" style="margin-top:14px"><h2>${t('Backup')}</h2><p class="muted">${t('A copy of everything saved online is made automatically every night. You can also download one now and keep it on this PC or a USB stick. The file stays encrypted: it can only be read with the site password.')}</p><button class="btn" id="bkBtn" type="button">${t('Download full backup')}</button> <span class="small faint" id="bkMsg"></span></div>`));
    $('#bkBtn', v).onclick = async () => {
      const msg = $('#bkMsg', v); msg.textContent = t('Working…');
      try { const out = await fullBackup(); const n = Object.values(out.tables).reduce((a, x) => a + x.length, 0);
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], {type:'application/json'}));
        a.download = `service-time-backup-${todayISO()}.json`; document.body.append(a); a.click(); a.remove();
        msg.textContent = t('{n} records saved.', {n:fmt(n)}); }
      catch (e) { msg.textContent = t('Could not make the backup. Check the internet and try again.'); console.error(e); }
    };
  }
}

/* ---------------- reports: one page for day, week, month and year (Rawezh, 5 Dec 2026) ----------------
   Money received and spent, by category, and how many of each thing was sold. Visual, with icons, and printable. */
const SOLD = [   // [key, icon, label, unit]
  ['entryCard', '🪪', 'Entrance smart cards', 'cards'], ['sticker', '🚗', 'Car stickers', 'stickers'], ['lpg', '🔥', 'LPG gas', 'm³'],
  ['gasCard', '💳', 'Gas cards', 'cards'], ['ev', '⚡', 'EV charging cards', 'cards'], ['hd', '📺', 'HD boxes', 'boxes'],
  ['svc', '🏢', 'Service fee payments', 'payments'], ['el', '💡', 'Electricity payments', 'payments']];
function catLabel(x) {   // gas refills and gas cards shown apart (Rawezh, 24 Dec 2026); the stored category stays the same
  if (x.cat !== 'LPG gas & gas card') return x.cat;
  const k = soldOf(x).map(y => y[0]), c = k.includes('gasCard'), l = k.includes('lpg') || /lpg/i.test(x.desc || '');
  return c && l ? 'Gas card + LPG' : c ? 'Gas card' : l || /lpg|غاز/i.test(x.desc || '') ? 'LPG gas' : x.cat;
}
function soldOf(x) {   // what one income line sold: [[key, qty, sure]]
  const d = x.desc || '', q = +x.qty || 0, it = x.item;
  if (it === 'cardLpg') return [['gasCard', 1, true], ['lpg', q || 0, true]];
  if (it === 'gasCard' || it === 'gasCardLost') return [['gasCard', q || 1, true]];
  if (it === 'lpg') return [['lpg', q, true]];
  if (it === 'sticker') return [['sticker', q || 1, true]];
  if (it === 'entryCard') return [['entryCard', q || 1, true]];
  if (it && /^ev/.test(it)) return [['ev', q || 1, true]];
  if (it && /^hd/.test(it)) return [['hd', q || 1, true]];
  switch (x.cat) {
    case 'Service fee': return [['svc', 1, true]];
    case 'Electricity': return [['el', 1, true]];
    case 'Entrance smart card': return [['entryCard', Math.max(1, Math.round(x.inc / 3000)), false]];
    case 'Car sticker': return [['sticker', Math.max(1, Math.round(x.inc / (priceOn('sticker', x.date) || x.inc))), false]];
    case 'EV charging card': return [['ev', 1, false]];
    case 'HD Box': return [['hd', 1, false]];
    case 'LPG gas & gas card': {
      const m = /\[?\s*(\d+(?:[.,]\d+)?)\s*m\b\]?/i.exec(d), card = /card|kart|karti|karty|کارت/i.test(d);
      const out = card ? [['gasCard', 1, true]] : [];
      if (m) out.push(['lpg', +m[1].replace(',', '.'), true]);
      else if (!card && x.inc) out.push(['lpg', Math.round(x.inc / (priceOn('lpg', x.date) || x.inc) * 10) / 10, false]);
      return out;
    }
  }
  return [];
}
function reportsView(v) {
  const R = S.rep || (S.rep = {kind:'day', d:todayISO()});
  const add = (iso, n) => { const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const range = () => {   // [from, to] inclusive, Baghdad dates; the week starts on Saturday
    const d = R.d;
    if (R.kind === 'day') return [d, d];
    if (R.kind === 'week') { const wd = new Date(d + 'T12:00:00Z').getUTCDay(), from = add(d, -((wd + 1) % 7)); return [from, add(from, 6)]; }
    if (R.kind === 'month') { const m = d.slice(0, 7); return [m + '-01', add(addM(m, 1) + '-01', -1)]; }
    return [d.slice(0, 4) + '-01-01', d.slice(0, 4) + '-12-31'];
  };
  const step = n => { R.d = R.kind === 'day' ? add(R.d, n) : R.kind === 'week' ? add(R.d, 7 * n) : R.kind === 'month' ? addM(R.d.slice(0, 7), n) + '-15' : (+R.d.slice(0, 4) + n) + '-06-15'; render(); };
  const [from, to] = range();
  const loc = LANG === 'en' ? 'en-GB' : LANG === 'ckb' ? 'ckb-IQ' : 'ar-IQ';
  const dl = (iso, o) => new Date(iso + 'T12:00:00Z').toLocaleDateString(loc, {timeZone:'UTC', ...o});
  const title = R.kind === 'day' ? (R.d === todayISO() ? t('Today') + ' · ' : '') + dl(R.d, {weekday:'long', day:'numeric', month:'long', year:'numeric'})
    : R.kind === 'week' ? dl(from, {day:'numeric', month:'short'}) + ' – ' + dl(to, {day:'numeric', month:'short', year:'numeric'})
    : R.kind === 'month' ? mLabel(from.slice(0, 7)) : from.slice(0, 4);
  const all = M.tx.map(splitCat).filter(x => x.date && x.date >= from && x.date <= to);
  const special = c => /carry-over|Head office/.test(c || '');
  const ins = all.filter(x => +x.inc > 0 && !special(x.cat)), outs = all.filter(x => +x.exp > 0), other = all.filter(x => +x.inc > 0 && special(x.cat));
  const sum = (a, f) => a.reduce((s, x) => s + (+f(x) || 0), 0);
  const inSum = sum(ins, x => x.inc), outSum = sum(outs, x => x.exp);
  const byCat = (a, f) => { const o = {}; for (const x of a) o[x.cat] = (o[x.cat] || 0) + (+f(x) || 0); return Object.entries(o).sort((p, q) => q[1] - p[1]); };
  const sold = {}; for (const x of ins) for (const [k, q, sure] of soldOf(x)) { const o = sold[k] || (sold[k] = {q:0, amt:0, sure:true, n:0}); o.q += q; o.n++; if (!sure) o.sure = false; }
  for (const x of ins) { const ks = soldOf(x); if (ks.length) sold[ks[ks.length - 1][0]].amt += +x.inc || 0; }
  const bars = (rows, total, cls) => rows.length ? rows.map(([c, a]) => `<div class="rp-bar ${cls}"><div class="rp-bl"><span>${esc(t(c))}</span><b>${fmt(a)}</b></div><i style="width:${total ? Math.max(2, a / total * 100) : 0}%"></i></div>`).join('') : `<p class="muted small">${t('Nothing')}</p>`;
  v.append(h(`<div class="head"><div><h1>${t('Reports')}</h1><p>${t('Money received and spent, and what was sold, for a day, a week, a month or a year.')}</p></div>
    <div class="toolbar no-print" id="rpTb"></div></div>`));
  const tb = $('#rpTb', v);
  tb.append(seg([['day', t('Day')], ['week', t('Week')], ['month', t('Month')], ['year', t('Year')]], R.kind, k => { R.kind = k; render(); }));
  tb.append(h(`<span class="rp-nav"><button class="btn sm" type="button" id="rpPrev" aria-label="${t('Earlier')}">◀</button><input type="date" id="rpDate" value="${R.d}" max="${todayISO()}"><button class="btn sm" type="button" id="rpNext" aria-label="${t('Later')}">▶</button><button class="btn sm" type="button" id="rpToday">${t('Today')}</button><button class="btn sm" type="button" id="rpPrint">🖨 ${t('Print')}</button></span>`));
  $('#rpPrev', v).onclick = () => step(-1); $('#rpNext', v).onclick = () => step(1); $('#rpToday', v).onclick = () => { R.d = todayISO(); render(); };
  $('#rpDate', v).onchange = e => { if (e.target.value) { R.d = e.target.value; render(); } }; $('#rpPrint', v).onclick = () => window.print();
  v.append(h(`<div class="rp-title"><span class="logo" aria-hidden="true"></span><div><h2>${esc(title)}</h2><p class="faint small">${t('Service Time')} · ${t('Qaiwan Mirador')} · ${t('Printed {d}', {d:todayISO()})}${ME ? ' · ' + esc(ME.name) : ''}</p></div></div>`));
  v.append(h(`<div class="grid kpis cols-3 rp-kpis">
    <div class="card kpi"><div class="label">↓ ${t('Money received')}</div><div class="value" style="color:var(--good-text)">${fmt(inSum)}<small>IQD</small></div><div class="sub">${t('{n} payments', {n:ins.length})}</div></div>
    <div class="card kpi"><div class="label">↑ ${t('Money spent')}</div><div class="value" style="color:var(--bad-text)">${fmt(outSum)}<small>IQD</small></div><div class="sub">${t('{n} payments', {n:outs.length})}</div></div>
    <div class="card kpi"><div class="label">= ${t('Left over')}</div><div class="value">${fmt(inSum - outSum)}<small>IQD</small></div><div class="sub">${other.length ? t('Not counted as income') + ': ' + fmt(sum(other, x => x.inc)) : '&nbsp;'}</div></div></div>`));
  const soldRows = SOLD.filter(([k]) => sold[k]).map(([k, ic, lab, un]) => `<div class="rp-sold"><span class="rp-ic" aria-hidden="true">${ic}</span><div><b>${sold[k].sure ? '' : '≈ '}${fmt1(sold[k].q)}</b> <span class="faint">${esc(t(un))}</span><div class="small">${esc(t(lab))}</div></div><div class="n small faint">${fmt(sold[k].amt)} IQD</div></div>`).join('');
  v.append(h(`<div class="card"><h2>${t('What was sold')}</h2>${soldRows ? `<div class="rp-solds">${soldRows}</div>` : `<p class="muted small">${t('Nothing')}</p>`}
    ${Object.values(sold).some(o => !o.sure) ? `<p class="note small">${t('≈ means the number was worked out from the amount, because the cash book line does not say how many.')}</p>` : ''}</div>`));
  v.append(h(`<div class="grid cols-2"><div class="card"><h2>↓ ${t('Received by category')}</h2>${bars(byCat(ins, x => x.inc), inSum, 'in')}</div><div class="card"><h2>↑ ${t('Spent by category')}</h2>${bars(byCat(outs, x => x.exp), outSum, 'out')}</div></div>`));
  const rows = all.filter(x => +x.inc > 0 || +x.exp > 0).sort((a, b) => String(b.saved || b.date).localeCompare(String(a.saved || a.date)));
  if (rows.length) v.append(h(`<details class="card flush rp-list" ${R.kind === 'day' ? 'open' : ''}><summary><h2 style="display:inline">${t('Every payment')} <span class="faint">(${rows.length})</span></h2></summary><div class="tbl-wrap"><table><thead><tr><th>${t('Date')}</th><th>${t('Apt')}</th><th>${t('Description')}</th><th>${t('By')}</th><th class="n">${t('In')}</th><th class="n">${t('Out')}</th></tr></thead><tbody>
    ${rows.map(x => `<tr><td style="white-space:nowrap">${esc(x.date)}${String(x.saved || '').length > 10 ? ' <span class="faint small">' + esc(new Date(x.saved).toLocaleTimeString('en-GB', {hour:'2-digit', minute:'2-digit', timeZone:TZ})) + '</span>' : ''}</td><td>${x.unit ? `<a href="#/unit/${esc(x.unit)}">${esc(x.unit)}</a>` : ''}</td><td class="wrap">${esc(t(catLabel(x)))}${x.desc && x.desc !== x.cat ? ' · ' + descCell(x.desc) : ''}</td><td class="small">${esc(x.by || '')}</td><td class="n">${+x.inc ? fmt(x.inc) : ''}</td><td class="n">${+x.exp ? fmt(x.exp) : ''}</td></tr>`).join('')}
    </tbody></table></div></details>`));
  if (R.kind === 'month') v.append(h(`<p class="no-print"><a class="btn" href="#/close">📄 ${t('Monthly report for head office')} →</a></p>`));
}

// an entry warning "Higher than the fee table by X" is replaced by the credit rule (Rawezh, 9 Dec 2026)
function cleanWarn(w) {
  if (!w) return '';
  const key = 'Higher than the fee table by {x} IQD. Check the amount, or explain in the note.';
  let out = w;
  for (const L of [null, 'ckb', 'ar']) { const tm = L ? (window.I18N[L] || {})[key] : key; if (!tm) continue;
    out = out.replace(new RegExp(tm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('\\{x\\}', '[\\d,٠-٩٬]+'), 'g'), ''); }
  return out.trim();
}
function feeFor(u) {
  if (u.fee) return u.fee;
  const d = u.id.slice(-1); return D.config.feeByLastDigit[d] || null;
}
function build() {
  const cfg = D.config;
  // the December cash sheet is a cash book; entrance smart cards never get a paper receipt (Rawezh, 9 Dec 2026)
  const gone = new Set(cfg.decReplaced || []);   // website copies of cash-sheet lines that were corrected later
  const raw = entries().filter(e => !gone.has(e.src)).map(splitCat), dt = decTyped(raw); DEC_TYPED = dt.keys;
  const ents = raw.map((e, i) => { if (/^(Sent in chat|لە چات نێردرا|أُرسل في المحادثة)$/.test(e.note || '')) e = {...e, note:t('Recorded by the manager')}; const inBook = /From the December cash sheet/.test(e.note || '') || dt.hit.has(i) || (cfg.decBook || []).includes(`${e.unit}:${e.receipt}`), w = cleanWarn(e.warn);
    return {...e, id:'N' + (i+1), local:true, inBook, month:e.date.slice(0,7),
      flags:[inBook || e.cat === 'Entrance smart card' ? '' : 'entered on the website, not yet in the cash book', w].filter(Boolean).join('; ') || null}; });
  const tx = D.transactions.filter(x => !(x.sheet === 'chat' && (MIGR.has(chatKey(x)) || DEC_TYPED.has(chatKey(x))))).concat(ents);
  for (let i = 0; i < tx.length; i++) { const fx = (cfg.monthsFix || {})[`${tx[i].unit}:${tx[i].receipt}`];   // months the receipt covers, per the manager
    if (fx && tx[i].cat === fx.cat) tx[i] = {...tx[i], months:fx.months, note:[tx[i].note, fx.why].filter(Boolean).join(' · ')}; }
  const units = new Map(D.units.map(u => [u.id, {...u, tx:[], bills:[], issues:[], stickers:[]}]));
  for (const t of tx) if (t.unit && units.has(t.unit)) units.get(t.unit).tx.push(t);
  // a payment given in chat may also have been typed on the site: flag it, never drop either one (Rawezh, 5 Dec 2026)
  for (const c of chatTx().filter(x => x.unit && units.has(x.unit)))
    for (const e of ents) if (e.unit === c.unit && e.cat === c.cat && Math.abs((+e.inc || 0) - (+c.inc || 0)) < 1 && (e.date || '') >= c.date)
      units.get(c.unit).issues.push({kind:'Possibly entered twice', bad:true, text:t('{c} {x} IQD on {d} was recorded by the manager and also typed on the website. Delete one of them.', {c:t(c.cat), x:fmt(c.inc), d:e.date})});
  const ob = onlineBills();
  for (const b of D.meter.concat(ob.out)) if (units.has(b.unit)) units.get(b.unit).bills.push(b);
  for (const c of ob.clash) if (units.has(c.unit)) units.get(c.unit).issues.push({kind:'Meter reading problem', text:t('{m}: phone reading {a} differs from the meter sheet {b}. The sheet is used.', {m:mLabel(c.month), a:fmt(c.phone), b:fmt(c.sheet)})});
  for (const s of D.stickers) if (units.has(s.unit)) units.get(s.unit).stickers.push(s);
  const colour = new Map(D.colour.map(c => [c.unit, c]));
  const months = [...new Set(tx.map(t => t.month).filter(Boolean))].sort();
  // fees are collected for the month before: in January, December is due even if the master cash book still ends in November (25 Dec 2026)
  const lastM = D.transactions.filter(t => t.sheet !== 'chat').map(t => t.month).filter(Boolean).concat([addM(todayISO().slice(0, 7), -1)]).sort().pop();
  const METER_SPAN = {};   // first and last month of the meter sheets, per building
  for (const b of D.meter) { const k = b.unit[0], x = METER_SPAN[k] || (METER_SPAN[k] = [b.month, b.month]); if (b.month < x[0]) x[0] = b.month; if (b.month > x[1]) x[1] = b.month; }
  const dueThrough = S.dueThrough && S.dueThrough <= addM(todayISO().slice(0,7), 1) ? S.dueThrough : lastM;

  for (const u of units.values()) {
    u.fee = feeFor(u);
    u.special = (cfg.special || {})[u.id] || null;
    u.vip = cfg.vipNoFee.includes(u.id) || /VIP/i.test(u.sold || '') || (u.special && u.special.type === 'free');
    u.lived = u.inhabited === 'Yes' || u.inhabited === 'Likely';
    // Zenner gas card system (9 Dec 2026): recharges counted there vs LPG lines in our cash book. The cash book starts in July,
    // so only accounts opened from July can be compared. Gas bought in an apartment we count as empty is flagged.
    if (u.gas && u.gas.length) {
      const opened = u.gas.map(g => g.opened).sort()[0], rech = u.gasRech || [];
      const miss = rech.filter(r => r.st === 'missing'), early = u.handover ? rech.filter(r => r.d < u.handover) : [];
      const m3 = a => Math.round(a.reduce((x, r) => x + r.m3, 0) * 10) / 10, list = a => a.map(r => `${r.d} ${fmt1(r.m3)} m³`).join(', ');
      u.gasInfo = {opened, n:rech.length || u.gas.reduce((a, g) => a + (g.times || 0), 0), m3:m3(rech), miss, early, list};
      if (miss.length) u.issues.push({kind:'Gas not in the cash book', bad:true, text:t('{n} gas recharges ({m} m³) in the Zenner system do not exist in the cash book: {l}', {n:miss.length, m:fmt1(m3(miss)), l:list(miss)})});
      // not an accusation: the card may belong to an earlier resident or another person (Rawezh, 9 Dec 2026)
      if (early.length) u.issues.push({kind:'To check: gas before the security clearance', text:t('The gas card linked to this apartment (by {h}, name in Zenner: {nm}) was recharged {n} times ({m} m³) before the security clearance date {d}, from {f}. It may be an earlier resident or another person: check before acting.', {h:t(u.gas[0].how || 'name'), nm:u.gas.map(g => g.name).join(', '), n:early.length, m:fmt1(m3(early)), d:u.handover, f:early[0].d})});
      if (!u.lived && !u.vip) u.issues.push({kind:'Gas bought but counted as empty', bad:true, text:t('This apartment has a gas card account (opened {d}), but the site counts it as empty, so no service fee is charged.', {d:opened})});
    }
    u.gasUse = gasModel(u);
    // fees are charged from the security clearance (Asayish) date; the Received Date column is that date (Rawezh, 9 Dec 2026)
    if (u.signs) u.issues.push({kind:'Signs of living, to confirm', text:t('Counted as empty (no fee), but: {x}.', {x:u.signs.map(x => t(x.t)).join('; ')})});
    if (u.lived && !u.vip && !u.handover && u.building !== 'G') u.issues.push({kind:'No security clearance date', text:t('Lived in, but no security clearance (Asayish) date is on file. Fees start at the building start month until the date is known.')});
    u.paidTotal = u.tx.reduce((a, t) => a + (t.inc || 0) - (t.dir === 'Out' && UNIT_CATS.includes(t.cat) ? 0 : 0), 0);
    u.last = u.tx.filter(t => t.inc).map(t => t.date).filter(Boolean).sort().pop() || null;
    // ---- service fee months
    const start0 = cfg.serviceStart[u.building];
    let startM = u.feeStart ? u.feeStart.slice(0,7) : null;
    if (startM && start0 && startM < start0) startM = start0;
    u.billable = !!(startM && u.fee && !u.vip && u.sold !== 'Admin floor' && (u.lived || S.includeEmpty));
    const due = u.billable && startM <= dueThrough ? mRange(startM, dueThrough) : [];
    const exp = m => Math.round(u.fee * (1 - discOf(u.building, m)));
    // VIP / no-charge apartments: what the fee would be, shown but never counted as debt (Rawezh, 4 Dec 2026)
    const wStart = startM || start0;
    u.svcWaivedMonths = u.vip && u.fee && u.sold !== 'Admin floor' && wStart && wStart <= dueThrough ? mRange(wStart, dueThrough) : [];
    u.svcWaived = u.svcWaivedMonths.reduce((a, m) => a + exp(m), 0);
    const st = {}; // month -> {status, by:[tx ids], exp}
    for (const m of due) st[m] = {status:'due', exp:exp(m), by:[]};
    // first month: about a week to move in after the security clearance, then only the days left are charged (Rawezh, 16 Dec 2026)
    if (u.handover && st[u.handover.slice(0, 7)] && u.handover.slice(0, 7) === startM) {
      const fm = u.handover.slice(0, 7), dim = new Date(+fm.slice(0, 4), +fm.slice(5, 7), 0).getDate(), left = Math.max(0, dim - +u.handover.slice(8, 10) - 6), x = st[fm];
      x.was = x.exp; x.days = left; x.first = true; x.exp = Math.round(x.was * left / dim / 250) * 250;
      if (!x.exp) x.status = 'waived';
    }
    const svc = u.tx.filter(t => t.cat === 'Service fee' && t.inc > 0).sort((a,b) => (a.date||'').localeCompare(b.date||''));
    u.svcPaid = svc.reduce((a, t) => a + t.inc, 0);
    u.doublePaid = [];
    for (const t of svc) {
      if (!t.months || !t.months.length) continue;
      for (const m of t.months) {
        if (!st[m]) st[m] = {status:'na', exp:u.fee ? exp(m) : 0, by:[]};
        if (st[m].by.length) u.doublePaid.push({m, a:st[m].by[0], b:t.id});
        st[m].status = 'paid'; st[m].by.push(t.id);
      }
    }
    const c = colour.get(u.id);
    u.colour = c || null;
    // other records (old colour sheet, October service list) also show payments the cash book lacks
    const sheetSvc = new Set(c ? c.servOrange : []);
    if (c && /^Paid/i.test(c.octList || '')) sheetSvc.add('2026-10');
    const prefer = (list, fav) => list.slice().sort((x, y) => (fav.has(y) - fav.has(x)) || x.localeCompare(y));
    for (const t of svc) {  // payments with no months written: months the sheets mark paid first, then earliest unpaid
      if (t.months && t.months.length) continue;
      let left = t.inc - otherItems(t).amt, used = 0;   // LPG or sticker on the same line is not service money (B608, 18 Dec 2026)
      // too little for the earliest unpaid month but exactly one month's fee (a discounted month, e.g. 50% in September): that month
      const open0 = prefer(due, sheetSvc).filter(m => st[m].status === 'due');
      const exact = open0.length && left < st[open0[0]].exp - WRITE_OFF_MAX ? open0.find(m => Math.abs(st[m].exp - left) <= WRITE_OFF_MAX) : null;
      if (exact) { st[exact].status = 'inferred'; st[exact].by.push(t.id); t._alloc = 1; continue; }
      for (const m of prefer(due, sheetSvc)) {
        if (st[m].status !== 'due') continue;
        if (used && left < st[m].exp * 0.5) break;
        st[m].status = 'inferred'; st[m].by.push(t.id); left -= st[m].exp; used++;
        if (left <= 0) break;
      }
      t._alloc = used;
    }
    for (const m of sheetSvc) if (st[m] && st[m].status === 'due') st[m].status = 'sheet';
    const sw = (cfg.svcWaive || {})[u.id];   // months the team forgave (Rawezh, 5 Dec 2026)
    if (sw && (!u.feeStart || u.feeStart < sw.before + '-01')) u.feeStart = sw.before + '-01';
    if (sw) { for (const m of Object.keys(st)) if (m < sw.before && st[m].status === 'due') { delete st[m]; const i = due.indexOf(m); if (i >= 0) due.splice(i, 1); }   // removed from the page (Rawezh, 5 Dec 2026)
      u.issues.push({kind:'Forgiven by the team', text:t(sw.svcOnly ? 'Service fees before {m} are not charged.' : 'Service fees, electricity and old debt before {m} are not charged.', {m:mLabel(sw.before)}) + ' ' + sw.why}); }
    const sf = (cfg.svcForgive || {})[u.id];
    if (sf) for (const m of sf.months) if (st[m] && st[m].status === 'due') { st[m].status = 'forgiven'; u.issues.push({kind:'Forgiven by the team', text:t('{m} service fee ({x} IQD) forgiven.', {m:mLabel(m), x:fmt(st[m].exp)}) + ' ' + sf.why}); }
    for (const a of ADJ.filter(a => a.unit === u.id && a.what === 'svc')) {   // saved with who and when (Rawezh, 16 Dec 2026)
      const x = st[a.month]; if (!x || x.status !== 'due') continue;
      const who = ' (' + a.why + ' · ' + a.by + ', ' + atTxt(a.at) + ')';
      const base = x.first ? x.was : x.exp;
      if (a.charge > 0 && a.charge < base) { const before = x.exp; if (!x.first) x.was = x.exp; x.exp = a.charge; x.days = a.days;
        u.issues.push({kind:'Forgiven by the team', text:t('{m} service fee: only {n} days charged ({x} IQD instead of {y}).', {m:mLabel(a.month), n:a.days, x:fmt(a.charge), y:fmt(before)}) + who}); }
      else { u.issues.push({kind:'Forgiven by the team', text:t('{m} service fee ({x} IQD) forgiven.', {m:mLabel(a.month), x:fmt(x.exp)}) + who}); x.status = 'forgiven'; }
    }
    const ec = (cfg.elecCredit || {})[u.id];   // fees charged by mistake, their money moved to electricity (Rawezh, 5 Dec 2026)
    if (ec) for (const m of ec.fromMonths || []) if (st[m]) { st[m].status = 'moved'; st[m].exp = 0; }
    u.svc = st; u.svcDue = due;
    u.svcExpected = due.reduce((a, m) => a + st[m].exp, 0);
    u.svcUnpaidMonths = due.filter(m => st[m].status === 'due');
    u.svcOwed = u.svcUnpaidMonths.reduce((a, m) => a + st[m].exp, 0);
    // ---- electricity: month by month, like the service fee
    u.bills.sort((a, b) => a.month.localeCompare(b.month));
    const bills = u.bills.filter(b => b.billable);
    const el = {}; for (const b of bills) el[b.month] = {status:'due', exp:b.bill || 0, kwh:b.kwh, by:[]};
    // Building C had no meters before October 2026: each month from the receive (handover) date to September
    // is charged the average of the October and November bills (Rawezh, 4 Dec 2026). No receive date = no estimate.
    // estimated months (Rawezh, 16 Dec 2026): apartment size x average kWh per m2 x season factor, billed on the normal tariff.
    // Without a size or model, the old way: average of the October and November bills (4 Dec 2026).
    const EM = cfg.elecModel;
    if (u.building === 'C' && u.handover && ((EM && u.size) || el['2026-10'] || el['2026-11'])) {
      const ref = ['2026-10', '2026-11'].filter(m => el[m]).map(m => el[m].exp);
      const avg = ref.length ? Math.round(ref.reduce((a, b) => a + b, 0) / ref.length) : 0;
      // first month: about a week to move in after the clearance, then the days left (Rawezh, 16 Dec 2026; was 1-12 full, 13-24 half, 25+ none)
      const day = +u.handover.slice(8, 10), hm = u.handover.slice(0, 7), hdim = new Date(+hm.slice(0, 4), +hm.slice(5, 7), 0).getDate(), first = Math.max(0, hdim - day - 6) / hdim;
      for (const m of mRange(hm, '2026-09')) {
        const f = m === hm ? first : 1;
        if (!f || el[m]) continue;
        if (EM && u.size) { const kwh = Math.round(u.size * EM.base * (EM.f[m] || 1) * f); el[m] = {status:'due', exp:Math.round(kwh * cfg.tariff[0][1]), kwh, by:[], est:true, model:true, part:f < 1}; }   // estimates use the lowest rate only (Rawezh, 16 Dec 2026)
        else el[m] = {status:'due', exp:Math.round(avg * f), kwh:null, by:[], est:true, part:f < 1};
      }
    }
    for (const f of (cfg.elecForce || {})[u.id] || []) if (!el[f.month]) el[f.month] = {status:'due', exp:f.bill, kwh:f.kwh, by:[], forced:true};
    if ((cfg.elecForce || {})[u.id]) u.issues.push({kind:'Billed by team decision', text:t('{m}: whole-meter readings billed on the team\'s decision (Rawezh, 8 Dec 2026).', {m:cfg.elecForce[u.id].map(f => mLabel(f.month) + ' ' + fmt(f.bill)).join(', ')})});
    const ee = (cfg.elecEst || {})[u.id];   // agreed estimate per month, replaces the meter bill (Rawezh, 5 Dec 2026)
    if (ee) { for (const m of ee.months) el[m] = {status:'due', exp:ee.amount, kwh:null, by:[], est:true};
      u.issues.push({kind:'Estimated electricity', text:t('Electricity for {m} is estimated at {x} IQD a month, agreed by the team.', {m:ee.months.map(mLabel).join(', '), x:fmt(ee.amount)}) + (ee.why ? ' ' + ee.why : '')}); }
    // months with no meter yet after the clearance: estimated gently (Rawezh, 16 Dec 2026: the project was slow installing meters,
    // it is not the residents' fault). Size x season, or the apartment's own metered use x season if that is less.
    const span = METER_SPAN[u.building];
    if (span && EM && u.size && u.handover && u.lived && !u.vip) {
      const hm = u.handover.slice(0, 7), hdim = new Date(+hm.slice(0, 4), +hm.slice(5, 7), 0).getDate(), first = Math.max(0, hdim - +u.handover.slice(8, 10) - 6) / hdim;
      const own = bills.filter(b => b.kwh > 0 && EM.f[b.month]).map(b => b.kwh / EM.f[b.month]), ownLvl = own.length ? own.reduce((a, b) => a + b, 0) / own.length : null;
      const late = [];
      for (const m of mRange(hm < span[0] ? span[0] : hm, span[1])) {   // before June: the old size-based debt covers it
        const f = m === hm ? first : 1;
        if (!f || el[m] || (sw && m < sw.before)) continue;
        const row = u.bills.find(b => b.month === m);
        if (row && !/no previous reading/.test(row.flags || '')) continue;   // carried over, meter changed and so on: not estimated
        const pb = bills.filter(b => b.month < m).pop(), nb = bills.find(b => b.month > m);
        if (pb && nb && nb.prev != null && pb.cur != null && Math.abs(nb.prev - pb.cur) < 0.5) continue;   // the next reading already counts it
        let kwh = Math.round(u.size * EM.base * (EM.f[m] || 1) * f), how = 'size';
        if (ownLvl != null) { const k2 = Math.round(ownLvl * (EM.f[m] || 1) * f); if (k2 < kwh) { kwh = k2; how = 'own'; } }
        el[m] = {status:'due', exp:Math.round(kwh * cfg.tariff[0][1]), kwh, by:[], est:true, model:true, late:true, how, part:f < 1};
        late.push(m);
      }
      if (late.length) u.issues.push({kind:'Estimated: meter installed late', text:t('No meter reading for {m}, so electricity is estimated: {x} IQD in all. The lower of apartment size x season and its own metered use x season, at the lowest rate only.', {m:late.map(m => mLabel(m) + ' ' + fmt(el[m].exp)).join(', '), x:fmt(late.reduce((a, m) => a + el[m].exp, 0))})});
    }
    const sheetEl = new Set(c ? c.elecGreen : []);
    const eo = (cfg.elecOverride || {})[u.id];   // the manager's word beats the old colour sheet (B1502, 10 Dec 2026)
    if (eo) for (const m of eo.notPaid || []) sheetEl.delete(m);
    const cG = (D.cGreen || []).filter(x => x.unit === u.id).map(x => x.month);   // green in the Tower C sheet
    for (const m of cG) sheetEl.add(m);
    const etx = u.tx.filter(t => t.cat === 'Electricity' && t.dir !== 'Out').sort((x, y) => (x.date || '').localeCompare(y.date || ''));
    // old estimated debt before June (Qarzi karaba). Rawezh, 4 Dec 2026: only green in the old sheet means paid; anything else is owed
    // unless the cash book shows the payment (the cash book wins). OLD_WAIVED: debts the team decided not to charge.
    const od0 = (D.oldDebt || []).find(x => x.unit === u.id), odo = (cfg.oldDebtOverride || {})[u.id];
    const od = od0 && odo != null ? {...od0, amount:odo, cut:od0.amount} : od0;
    if (od && od.cut) u.issues.push((cfg.oldDebtDiscount || []).includes(u.id) ? {kind:'Discount', text:t('Discount {x}', {x:fmt(od.cut - od.amount)}) + ' · ' + t('Old debt (before June)')} : {kind:'Old electricity debt', text:t('Old debt cut from {a} to {b} IQD by the team.', {a:fmt(od.cut), b:fmt(od.amount)})});
    if (od) el.old = OLD_WAIVED[u.id] ? {status:'waived', exp:od.amount, kwh:null, by:[], est:true, why:OLD_WAIVED[u.id]}
      : {status:od.status === 'paid' ? 'sheet' : 'due', exp:od.amount, kwh:null, by:[], est:true};
    // a cash book line with no amount never marks a bill paid; it is only flagged (B1804 #222, Rawezh, 5 Dec 2026)
    for (const z of etx) if (!(+z.inc > 0) && ((z.months || []).length || z.allMonths)) u.issues.push({kind:'Not in the cash book', bad:true, text:t('Cash book line #{id} ({d}) names electricity months but has no amount, so they are not counted as paid.', {id:z.id, d:z.date || '?'})});
    u.credits = [];
    // months ticked on a receipt: paid in full only if the money covers them (Rawezh, 25 Dec 2026: show a part payment, the team may
    // record the rest as a discount). Receipts listed in cfg.elecPartKeep are kept as before until Rawezh checks them.
    for (const z of etx.filter(x => +x.inc > 0)) {
      const ms = (z.months || []).filter(m => el[m] && el[m].status === 'due').sort((x, y) => (x === 'old' ? '0' : x).localeCompare(y === 'old' ? '0' : y));
      for (const m of (z.months || [])) if (el[m] && !ms.includes(m)) el[m].by.push(z.id);
      if (!ms.length) continue;
      const need = ms.reduce((a, m) => a + el[m].exp, 0), short = need - (+z.inc) - (+z.writeOff || 0);
      if (short <= WRITE_OFF_MAX || (cfg.elecPartKeep || []).includes(u.id + ':' + z.receipt)) {
        for (const m of ms) { el[m].status = 'paid'; el[m].by.push(z.id); }
        if (short > WRITE_OFF_MAX) u.issues.push({kind:'To check: paid less than the bills', text:t('Receipt {r} ({d}): paid {x} IQD for {m}; the bills come to {y}. Counted as paid until the manager checks it ({z} IQD less).', {r:z.receipt || z.id, d:z.date || '?', x:fmt(z.inc), m:ms.map(mShort).join('+'), y:fmt(need), z:fmt(short)})});
        continue;
      }
      let left = +z.inc + (+z.writeOff || 0);
      for (const m of ms) { const x = el[m], use = Math.min(left, x.exp); left -= use; x.by.push(z.id);
        if (use >= x.exp) x.status = 'paid'; else { if (use > 0) { x.was = x.exp; x.exp -= use; x.part = (x.part || 0) + use; } } }
      u.issues.push({kind:'Part paid', bad:true, text:t('Receipt {r} ({d}): paid {x} IQD for {m}; the bills come to {y}. {z} IQD is still owed. If the team agreed a discount, record it with "Forgive a month" below.', {r:z.receipt || z.id, d:z.date || '?', x:fmt(z.inc), m:ms.map(mShort).join('+'), y:fmt(need), z:fmt(short)})});
    }
    for (const z of etx.filter(x => +x.inc > 0 && (x.months || []).length && x.months.every(m => el[m]))) {
      const extra = +z.inc - z.months.reduce((a, m) => a + (el[m].was || el[m].exp), 0);
      if (extra > OVER_IGNORE) u.credits.push({amt:extra, date:z.date, r:z.receipt || z.id, what:t('Electricity') + ' ' + z.months.map(mShort).join('+')});
    }
    const xWhy = (cfg.elecExtraWhy || {})[u.id] || ''; const tr = t;
    // paid months with no meter bill on file (estimates, no meter yet): shown as paid, never dropped (Rawezh, 15 Dec 2026)
    for (const z of etx.filter(x => +x.inc > 0 && (x.months || []).length && !x.months.some(m => el[m]))) {
      for (const m of z.months) el[m] = {status:'paid', exp:Math.round(z.inc / z.months.length), kwh:null, by:[z.id], est:true, nobill:true};
      u.issues.push({kind:'Paid without a meter bill', text:t('Receipt {r} ({d}): {x} IQD electricity for {m}, but there is no meter bill on file for that.', {r:z.receipt || z.id, d:z.date, x:fmt(z.inc), m:z.months.map(mLabel).join(', ')}) + (xWhy ? ' ' + xWhy : '')});
    }
    for (const t of etx) {
      if (t.months && t.months.length) continue;
      if (!(+t.inc > 0)) continue;
      if (t.exact) { let left = +t.inc;
        for (const m of Object.keys(el).filter(m => el[m].status === 'due').sort((x, y) => (x === 'old' ? '0' : x).localeCompare(y === 'old' ? '0' : y))) {
          if (left <= 0) break; const x = el[m], use = Math.min(left, x.exp); left -= use; x.by.push(t.id);
          if (use === x.exp) x.status = 'paid'; else { x.was = x.exp; x.exp -= use; x.cr = use; } }
        if (left > OVER_IGNORE) u.credits.push({amt:left, date:t.date, r:t.receipt || t.id, what:tr('Electricity'), why:xWhy || null});
        continue; }
      if (t.allMonths && !t.inc) { for (const m of Object.keys(el)) if (m <= (t.date || '').slice(0,7) && el[m].status === 'due') { el[m].status = 'inferred'; el[m].by.push(t.id); } continue; }
      const open = Object.keys(el).filter(m => m <= (t.date || '9').slice(0,7) && el[m].status === 'due');
      const kw = /(\d+(?:\.\d+)?)\s*kw/i.exec(t.desc || '');   // e.g. "340.3KW" names the bill it pays
      let hit = kw && open.find(m => Math.abs((el[m].kwh || 0) - +kw[1]) < 1);
      if (!hit) { const near = open.filter(m => Math.abs(el[m].exp - t.inc) <= Math.max(500, el[m].exp * 0.03)); if (near.length === 1) hit = near[0]; }
      if (hit) { el[hit].status = 'inferred'; el[hit].by.push(t.id); continue; }
      let left = t.inc, used = 0;   // otherwise: earliest unpaid bills the old sheet does not already mark paid
      for (const m of open.sort((x, y) => (sheetEl.has(x) - sheetEl.has(y)) || x.localeCompare(y))) {
        if (used && left < el[m].exp * 0.5) break;
        if (!used && left < el[m].exp * 0.5) { const x = el[m]; x.was = x.exp; x.exp -= left; x.part = (x.part || 0) + left; x.by.push(t.id); break; }   // a small payment only covers part of a bill (B1502, 10 Dec 2026)
        el[m].status = 'inferred'; el[m].by.push(t.id); left -= el[m].exp; used++;
        if (left <= 0) break;
      }
    }
    for (const m of sheetEl) if (el[m] && el[m].status === 'due') el[m].status = 'sheet';
    if (eo) for (const m of eo.paid || []) if (el[m]) { const x = el[m]; if (x.was) x.exp = x.was; x.part = 0; x.status = 'told'; }
    if (sw && !sw.svcOnly) for (const m of Object.keys(el)) if ((m === 'old' || m < sw.before) && el[m].status === 'due') delete el[m];
    if (ec) { let left = ec.amount;   // oldest unpaid bills first; the last one may be covered only in part
      for (const m of Object.keys(el).filter(m => el[m].status === 'due').sort((x, y) => (x === 'old' ? '0' : x).localeCompare(y === 'old' ? '0' : y))) {
        if (left <= 0) break;
        const x = el[m], use = Math.min(left, x.exp); left -= use;
        if (use === x.exp) x.status = 'credit'; else { x.was = x.exp; x.exp -= use; x.cr = use; }
      }
    }
    if (ec && ec.agreed && ec.target != null) {   // agreed balance: charge the gap as one adjustment line (Rawezh, 5 Dec 2026)
      const cur = u.svcOwed + Object.values(el).filter(x => x.status === 'due').reduce((a, x) => a + x.exp, 0);
      if (ec.target > cur) el.adj = {status:'due', exp:ec.target - cur, kwh:null, by:[], adj:true};
    }
    for (const a of ADJ.filter(a => a.unit === u.id && a.what === 'el')) {   // estimated months the manager forgave or cut (Rawezh, 16 Dec 2026)
      const x = el[a.month]; if (!x || x.status !== 'due') continue;
      const who = ' (' + a.why + ' · ' + a.by + ', ' + atTxt(a.at) + ')';
      if (a.charge > 0 && a.charge < x.exp) { x.was = x.exp; x.exp = a.charge; x.days = a.days;
        u.issues.push({kind:'Forgiven by the team', text:t('{m} electricity: only {n} days charged ({x} IQD instead of {y}).', {m:mLabel(a.month), n:a.days, x:fmt(a.charge), y:fmt(x.was)}) + who}); }
      else { u.issues.push({kind:'Forgiven by the team', text:t('{m} electricity ({x} IQD) forgiven.', {m:mLabel(a.month), x:fmt(x.exp)}) + who}); x.status = 'forgiven'; }
    }
    u.el = el;
    // lived-in months with no meter reading on file: maybe no meter yet (Rawezh, 16 Dec 2026)
    const mb = METER_SPAN[u.building];
    if (mb && u.lived && !u.vip && (u.handover || u.feeStart)) {
      let s0 = (u.handover || u.feeStart).slice(0, 7); if (s0 < mb[0]) s0 = mb[0];
      if (sw && s0 < sw.before) s0 = sw.before;
      const have = new Set(u.bills.map(b => b.month).concat(Object.keys(el).filter(m => !el[m].late)));
      const since0 = u.handover || u.feeStart, sm0 = since0.slice(0, 7), sd0 = new Date(+sm0.slice(0, 4), +sm0.slice(5, 7), 0).getDate() - +since0.slice(8, 10) - 6;
      const miss = s0 <= mb[1] ? mRange(s0, mb[1]).filter(m => !have.has(m) && !(m === sm0 && sd0 <= 0)) : [];   // a first month with no days left after the move-in week is not missing
      if (miss.length) { const none = !u.bills.length, ml = miss.map(mLabel).join(', '), since = u.handover || u.feeStart; u.noMeter = miss;
        // a meter installed recently gets its first reading a month or so later (Rawezh, 16 Dec 2026): red only after 3 months
        if (none && miss.length < 3) u.issues.push({kind:'Waiting for the first meter reading', text:t('Lived in since {d}; no meter reading yet ({m}). A newly installed meter is read at the end of the month or the next month.', {d:since, m:ml})});
        else u.issues.push(none ? {kind:'No meter reading', bad:true, text:t('Lived in since {d}, but no meter reading is on file for any month ({m}). The apartment may not have a meter yet; electricity is estimated.', {d:since, m:ml})}
          : {kind:'Months without a meter reading', text:t('No meter reading for {m}, although lived in since {d}. Those months are estimated; the first reading may have been taken later.', {d:since, m:ml})}); }
    }
    u.elecBilled = Object.values(el).reduce((a, x) => a + (x.was || x.exp), 0);
    u.elecPaid = etx.reduce((a, t) => a + (t.inc || 0), 0);
    u.elecUnpaidMonths = Object.keys(el).filter(m => el[m].status === 'due');
    u.elecBal = u.elecUnpaidMonths.reduce((a, m) => a + el[m].exp, 0);
    u.writeOffs = u.tx.filter(t => t.writeOff > 0);
    if (ec) { const left = u.svcOwed + u.elecBal, gap = ec.target != null ? ec.target - left : 0;
      u.issues.push({kind:'Money moved', bad:!!gap && !ec.agreed, text:t('{x} IQD paid for {m} service fee by mistake was moved to electricity, oldest bills first.', {x:fmt(ec.amount), m:(ec.fromMonths || []).map(mLabel).join(' + ')})
        + (ec.agreed && u.el.adj ? ' ' + t('Agreed balance {b} IQD set by Rawezh: {c} IQD added as an adjustment.', {b:fmt(ec.target), c:fmt(u.el.adj.exp)}) : '')
        + (gap ? ' ' + t('Now owes {a} IQD, but the team said {b} IQD. Difference {c} IQD: check it. No charge was added.', {a:fmt(left), b:fmt(ec.target), c:fmt(Math.abs(gap))}) : '')}); }
    for (const m of cG) if (el[m] && el[m].status === 'sheet') u.issues.push({kind:'Not in the cash book', text:t('{m}: electricity marked paid (green) in the Tower C sheet, but no payment is in the cash book.', {m:mLabel(m)})});
    u.smart = (D.smart || {})[u.id] || null;
    if (u.smart && u.smart !== 'installed' && u.lived) u.issues.push({kind:'Smart meter not labelled', text:t('Smart meter: {s}', {s:t(u.smart)})});
    // a first reading from 0 far above a normal month may be a reused meter (Rawezh, 4 Dec 2026). Flag only; the bill is not changed.
    const NORMAL_KWH = {64:165, 98:178, 102:197, 160:288, 201:461};
    for (const b of u.bills) if (b.prev === 0 && b.billable && NORMAL_KWH[u.size] && b.kwh > 2 * NORMAL_KWH[u.size] && u.building === 'C')
      u.issues.push({kind:'Possibly used meter', text:t('{m}: first reading {k} kWh from 0, more than twice a normal month ({n} kWh). Possibly a used meter.', {m:mLabel(b.month), k:fmt(b.kwh), n:NORMAL_KWH[u.size]})});
    if (el.old && el.old.status === 'waived') u.issues.push({kind:'Old electricity debt', text:t('{x} IQD old debt (before June) not charged: {why}', {x:fmt(el.old.exp), why:t(el.old.why)})});
    for (const w of u.writeOffs) u.issues.push({kind:'Small remainder written off', text:t('{x} IQD not collected on receipt {r} ({c}, {d})', {x:fmt(w.writeOff), r:w.receipt || '—', c:t(w.cat), d:w.date || '?'})});
    u.kwh = bills.reduce((a, b) => a + (b.kwh || 0), 0);
    // things taken but not paid yet (config.charges): owed until a later payment of the same kind covers them
    u.charges = (cfg.charges || []).filter(c => c.unit === u.id).map(c => ({...c}));
    if (u.charges.length) { const pool = {};
      for (const x of u.tx) if (+x.inc > 0) for (const c of u.charges) if (x.cat === c.cat && (x.date || '') >= c.date) { pool[c.cat] = (pool[c.cat] || 0) + (+x.inc || 0); break; }
      for (const c of u.charges.sort((a, b) => a.date.localeCompare(b.date))) { const use = Math.min(pool[c.cat] || 0, c.amount); pool[c.cat] = (pool[c.cat] || 0) - use; c.left = c.amount - use;
        const p0 = use ? u.tx.filter(x => +x.inc > 0 && x.cat === c.cat && (x.date || '') >= c.date).sort((a, b) => (a.date || '').localeCompare(b.date || ''))[0] : null; if (p0) c.paidBy = p0.id; } }
    u.chargesOwed = u.charges.reduce((a, c) => a + (c.left || 0), 0);
    for (const c of u.charges) if (c.left > 0) u.issues.push({kind:'Not paid yet', bad:true, text:t('{q} × {c} taken on {d}, not paid yet: {x} IQD.', {q:c.qty || 1, c:t(c.cat), d:c.date, x:fmt(c.left)}) + (c.who ? ' (' + c.who + ')' : '')});
    for (const z of u.tx.filter(x => (x.local || x.flags === 'from the December cash sheet') && +x.inc > 0)) {
      let exp = 0;
      if (z.cat === 'Service fee' && (z.months || []).length) exp = z.months.reduce((a, m) => a + (st[m] ? st[m].exp : 0), 0);
      else if (z.item && PRICES[z.item]) exp = itemTotal(z.item, +z.qty || 1, z.date);
      if (!exp) continue;
      exp += u.charges.filter(c => c.paidBy === z.id).reduce((a, c) => a + c.amount - (c.left || 0), 0);   // the same receipt also paid something taken earlier (C701, 24 Dec 2026)
      const tag = (z.months || []).length ? z.months.map(mShort).join('+') : t(z.cat);
      if (+z.inc < exp - WRITE_OFF_MAX) u.issues.push({kind:'Paid less', text:t('Receipt {r} ({d}): paid {x} IQD for {m}; the fee table says {e}. {g} IQD less (discount or deduction).', {r:z.receipt || z.id, d:z.date, x:fmt(z.inc), m:tag, e:fmt(exp), g:fmt(exp - z.inc)})});
      else if (z.cat === 'Service fee' && +z.inc > exp + OVER_IGNORE) u.credits.push({amt:+z.inc - exp, date:z.date, r:z.receipt || z.id, what:t('Service fee') + ' ' + tag});
      else if (z.item && +z.inc > exp + OVER_IGNORE) u.issues.push({kind:'Paid more than the price list', bad:true, text:t('Receipt {r} ({d}): paid {x} IQD for {m}; the price list says {e}. {g} IQD more: check what else was sold.', {r:z.receipt || z.id, d:z.date, x:fmt(z.inc), m:tag, e:fmt(exp), g:fmt(z.inc - exp)})});
    }
    for (const [m, x] of Object.entries(st)) if (x.first && x.was > x.exp && (x.status === 'paid' || x.status === 'sheet')) {
      const src = x.by.map(id => u.tx.find(z => z.id === id)).filter(Boolean);
      if (src.some(z => z.local || z.flags === 'from the December cash sheet')) continue;   // already checked against the fee table above
      if (x.was - x.exp > OVER_IGNORE) u.credits.push({amt:x.was - x.exp, date:src[0] ? src[0].date : null, r:src[0] ? src[0].receipt || src[0].id : t('old sheet'), what:t('Service fee') + ' ' + mShort(m) + ' · ' + t('{n} days only (was {x})', {n:x.days, x:fmt(x.was)})});
    }
    u.credit = u.credits.reduce((a, c) => a + c.amt, 0);
    u.feeDiffs = [];
    let refund = u.tx.filter(x => x.cat === 'Service fee' && x.dir === 'Out').reduce((a, x) => a + (+x.exp || 0), 0);   // service money given back (C1803, 1 Oct 2026)
    for (const z of u.tx.filter(x => x.cat === 'Service fee' && +x.inc > 0)) {
      const ms = Object.keys(st).filter(m => st[m].by.includes(z.id)).sort();
      const svcExp = ms.reduce((a, m) => a + (st[m].exp || 0), 0);
      const oi = otherItems(z), other = oi.amt, parts = [ms.length ? t('Service fee') + ' ' + ms.map(mShort).join('+') + ' ' + fmt(svcExp) : t('no month matched')].concat(oi.parts);
      let diff = +z.inc - svcExp - other;
      if (diff > 0 && refund > 0) { const back = Math.min(refund, diff); refund -= back; diff -= back; parts.push(t('given back') + ' ' + fmt(back)); }
      if (Math.abs(diff) <= WRITE_OFF_MAX) continue;
      let cr = !!u.credits.find(c => String(c.r) === String(z.receipt || z.id));
      // paid more than the site charges: the extra is the resident's credit (overpayment rule, Rawezh 9 Dec 2026), unless the line is marked to check
      if (!cr && diff > OVER_IGNORE && !/check/i.test(z.flags || '')) { u.credits.push({amt:diff, date:z.date, r:z.receipt || z.id, what:t('Service fee') + ' ' + (ms.map(mShort).join('+') || '?') + ' · ' + t('paid more than the site charges')}); cr = true; }
      u.feeDiffs.push({unit:u.id, tx:z, months:ms, paid:+z.inc, exp:svcExp + other, diff, parts, credit:cr});
    }
    u.credit = u.credits.reduce((a, c) => a + c.amt, 0);
    u.owed = Math.max(0, Math.max(0, u.svcOwed) + Math.max(0, u.elecBal) + u.chargesOwed - u.credit);
    // ---- issues
    if (c && c.check) c.check.split(' | ').forEach(x => u.issues.push({kind:'Not in the cash book', text:x}));
    { const bb = u.bills.filter(b => b.billable); for (let i = 1; i < bb.length; i++) { const a = bb[i - 1], b = bb[i];   // readings that do not follow on (10 Dec 2026)
      if (a.prev === b.prev && a.cur === b.cur) continue;
      else if (b.prev != null && b.prev !== 0 && a.cur > 0 && Math.abs(a.cur - b.prev) > 0.5) u.issues.push({kind:'Readings do not follow on', bad:true, text:t('{m1} ends at {a} but {m2} starts at {b} ({d} kWh {w}). One of the readings is probably wrong.', {m1:mLabel(a.month), m2:mLabel(b.month), a:fmt1(a.cur), b:fmt1(b.prev), d:fmt1(Math.abs(a.cur - b.prev)), w:t(b.prev < a.cur ? 'counted twice' : 'never billed')})}); } }
    for (const b of u.bills) if (b.flags) u.issues.push({kind:'Meter reading problem', text:`${mLabel(b.month)}: ${b.flags}` + (b.billable ? '' : ' (not billed)'), bad:!b.billable});
    for (const f of u.feeDiffs) u.issues.push({kind:'Fee difference', bad:f.diff > 0 && !f.credit, text:t('{d} receipt {r}: paid {x}, the site charges {e} ({p}): {g}.', {d:f.tx.date || '?', r:f.tx.receipt || f.tx.id, x:fmt(f.paid), e:fmt(f.exp), p:f.parts.join(' + '), g:(f.diff > 0 ? '+' : '') + fmt(f.diff)}) + (f.credit ? ' ' + t('Kept as credit.') : '')});
    for (const p of u.doublePaid) u.issues.push({kind:'Paid twice?', text:`${mLabel(p.m)} service fee appears in payments #${p.a} and #${p.b}`, bad:true});
    for (const t of u.tx) if (t.flags && !t.local) u.issues.push({kind:'Cash book', text:`#${t.id} ${t.desc}: ${flagTxt(t.flags)}`});
    if (u.tx.some(t => t.inc) && u.sold === 'No') u.issues.push({kind:'Status', text:'Payments recorded but the sales list says not sold'});
    if (u.lived && !u.phone && u.owed > 0) u.issues.push({kind:'Contact', text:'Owes money but has no phone number on file'});
    if (u.notes) u.notes.split(';').map(x => x.trim()).filter(Boolean).forEach(x => /missing|fixed|future|check/i.test(x) && u.issues.push({kind:'Units sheet', text:x}));
  }
  // month aggregates
  const byMonth = {};
  for (const m of months) byMonth[m] = {inc:0, exp:0, incCat:{}, expCat:{}};
  for (const t of tx) {
    if (!t.month || !byMonth[t.month]) continue;
    const o = byMonth[t.month];
    if (t.inc) { o.inc += t.inc; o.incCat[t.cat] = (o.incCat[t.cat] || 0) + t.inc; }
    if (t.exp) { o.exp += t.exp; o.expCat[t.cat] = (o.expCat[t.cat] || 0) + t.exp; }
  }
  M = {tx, units, months, lastM, dueThrough, byMonth, unitList:[...units.values()]};
  gasRefine();
  M.issueCount = countIssues();
}
function countIssues() {
  let n = M.unitList.reduce((a, u) => a + u.feeDiffs.length, 0) + D.meter.filter(b => b.flags).length + D.colour.filter(c => c.check).length;
  n += M.unitList.reduce((a, u) => a + u.doublePaid.length, 0);
  n += M.tx.filter(t => t.flags && !t.local).length;
  return n;
}

/* ---------------- charts ---------------- */
const charts = [];
function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
function killCharts() { while (charts.length) charts.pop().destroy(); }
function chartBase(opts = {}) {
  const txt = css('--text-2'), grid = css('--grid');
  Chart.defaults.font.family = 'Inter, system-ui, sans-serif'; Chart.defaults.font.size = 12; Chart.defaults.color = txt;
  return {
    responsive:true, maintainAspectRatio:false, animation:matchMedia('(prefers-reduced-motion: reduce)').matches ? false : {duration:250},
    interaction:{mode:opts.horizontal ? 'nearest' : 'index', intersect:false, axis:opts.horizontal ? 'y' : 'x'},
    indexAxis:opts.horizontal ? 'y' : 'x', locale:'en-US',
    plugins:{
      legend:{rtl:RTL(), textDirection:RTL() ? 'rtl' : 'ltr', display:!!opts.legend, position:'top', align:'start', labels:{boxWidth:10, boxHeight:10, useBorderRadius:true, borderRadius:3, padding:14}},
      tooltip:{rtl:RTL(), textDirection:RTL() ? 'rtl' : 'ltr', backgroundColor:css('--surface'), titleColor:css('--text'), bodyColor:css('--text'), borderColor:css('--line-2'), borderWidth:1, padding:10, boxPadding:4, usePointStyle:true,
        callbacks:{label:c => ` ${c.dataset.label ? c.dataset.label + ': ' : ''}${opts.unit === 'kWh' ? fmt(c.parsed[opts.horizontal ? 'x' : 'y']) + ' ' + t('kWh') : fmt(c.parsed[opts.horizontal ? 'x' : 'y']) + ' ' + t('IQD')}`}},
    },
    scales:{
      x:{reverse:!!opts.horizontal && RTL(), stacked:!!opts.stacked, grid:{display:!!opts.horizontal, color:grid, drawTicks:false}, border:{display:false}, ticks:opts.horizontal ? {padding:6, callback:v => fmtK(v)} : {padding:6}, beginAtZero:true},
      y:{position:opts.horizontal && RTL() ? 'right' : 'left', stacked:!!opts.stacked, grid:{display:!opts.horizontal, color:grid, drawTicks:false}, border:{display:false}, ticks:opts.horizontal ? {padding:8} : {padding:8, callback:v => fmtK(v)}, beginAtZero:true},
    },
    onClick:opts.onClick,
  };
}
function mkChart(el, type, data, opts) { const c = new Chart(el, {type, data, options:chartBase(opts)}); charts.push(c); return c; }
const bar = (label, data, color, extra = {}) => ({label, data, backgroundColor:color, borderColor:css('--surface'), borderWidth:extra.stacked ? {top:2} : 0, borderRadius:extra.stacked ? 0 : 4, borderSkipped:'start', maxBarThickness:extra.thick || 34, categoryPercentage:.7, barPercentage:.9, ...extra});

/* ---------------- private share links ---------------- */
const b64url = u => u8b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = s => b64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
const discOf = (b, m) => { const o = (D.config.discountsBld || {})[b] || {}; return m in o ? o[m] : (D.config.discounts[m] || 0); };   // per building (Building C December 2026: 50%, Rawezh 24 Dec)
async function makeShare(u) {
  const disc = D.config.discounts;
  const st = {v:1, unit:u.id, resident:u.resident, asof:todayISO(), through:M.dueThrough, fee:u.fee, size:u.size, special:u.special, vip:u.vip, by:ME && ME.name,
    svc:u.svcDue.map(m => [m, u.svc[m].exp, u.svc[m].status === 'due' ? 0 : 1, discOf(u.building, m)]),
    el:Object.keys(u.el).sort().map(m => [m, u.el[m].exp, u.el[m].kwh, u.el[m].status === 'due' ? 0 : 1]),
    svcOwed:u.svcOwed, elOwed:u.elecBal};
  return putShare(st);
}
function dashSnap() {   // whole-period dashboard summary for a share link: amounts and apartment numbers only, no names or phones
  const months = M.months.filter(m => m >= '2026-07');
  const incOf = o => o.inc - (o.incCat['Monthly carry-over'] || 0) - (o.incCat['Head office transfer'] || 0);
  const billable = M.unitList.filter(u => u.billable);
  const dm = mRange('2026-08', M.dueThrough);
  const owedBy = b => dm.map(m => M.unitList.filter(u => u.building === b && u.svc[m] && u.svc[m].status === 'due').reduce((a, u) => a + u.svc[m].exp, 0));
  const catAgg = key => { const o = {}; for (const m of months) for (const [k, val] of Object.entries(M.byMonth[m]?.[key] || {})) if (!/carry-over|Head office/.test(k)) o[k] = (o[k] || 0) + val; return Object.entries(o).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]); };
  const km = [...new Set(D.meter.map(b => b.month))].sort();
  const kwh = b => km.map(m => D.meter.filter(x => x.month === m && x.billable && x.unit[0] === b).reduce((a, x) => a + (x.kwh || 0), 0) || null);
  return {v:1, kind:'dash', asof:todayISO(), through:M.dueThrough, by:ME && ME.name, built:D.config.built,
    months, inc:months.map(m => incOf(M.byMonth[m])), exp:months.map(m => M.byMonth[m].exp), lpg:months.map(m => M.byMonth[m].incCat['LPG gas & gas card'] || 0),
    dueMonths:billable.reduce((a, u) => a + u.svcDue.length, 0), paidMonths:billable.reduce((a, u) => a + u.svcDue.filter(m => u.svc[m].status !== 'due').length, 0),
    svcOwed:billable.reduce((a, u) => a + u.svcOwed, 0), svcOwers:billable.filter(u => u.svcOwed > 0).length,
    elOwed:M.unitList.reduce((a, u) => a + Math.max(0, u.elecBal), 0), elOwers:M.unitList.filter(u => u.elecBal > 0).length,
    lived:M.unitList.filter(u => u.lived).length, sold:M.unitList.filter(u => u.sold === 'Yes' || /VIP/.test(u.sold || '')).length, units:M.unitList.length,
    dm, owedB:owedBy('B'), owedC:owedBy('C'), incCat:catAgg('incCat'), expCat:catAgg('expCat'), km, kwhB:kwh('B'), kwhC:kwh('C'),
    top:M.unitList.filter(u => u.owed > 0).sort((a, b) => b.owed - a.owed).slice(0, 10).map(u => [u.id, u.svcOwed, Math.max(0, u.elecBal)])};
}
async function nextReceiptNo() {   // short running number shared by every device: ST-0001, ST-0002 ...
  if (!SYNC) return null;
  try { const [r] = await api('POST', 'receipt_numbers', {}); return r && r.no ? 'ST-' + String(r.no).padStart(4, '0') : null; }
  catch (err) { console.warn('receipt number', err); return null; }
}
async function putShare(st) {
  if (!SYNC) throw new Error('no online store');
  const key = await crypto.subtle.generateKey({name:'AES-GCM', length:256}, true, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({name:'AES-GCM', iv}, key, new TextEncoder().encode(JSON.stringify(st)));
  const [row] = await api('POST', 'shares', {iv:u8b64(iv), payload:u8b64(new Uint8Array(ct))});
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key));
  return location.origin + location.pathname + '#s=' + row.id + '.' + b64url(raw);
}
function shareCard(box, title, note, link) {
  box.innerHTML = `<div class="card" style="margin-bottom:14px"><h2>${esc(title)}</h2><p class="note">${note}</p><div class="toolbar"><input readonly value="${esc(link)}" style="flex:1;min-width:0;direction:ltr"><button class="btn primary sm" type="button">${t('Copy')}</button><a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener">${t('Open')}</a></div></div>`;
  const inp = $('input', box);
  $('button', box).onclick = async () => { try { await navigator.clipboard.writeText(link); toast(t('Copied')); } catch { inp.select(); } };
}
function drawDash(box, st) {
  killCharts();
  const inc = st.inc.reduce((a, b) => a + b, 0), exp = st.exp.reduce((a, b) => a + b, 0), rate = st.dueMonths ? st.paidMonths / st.dueMonths : NaN;
  const span = mShort(st.months[0]) + '–' + mShort(st.months[st.months.length - 1]);
  box.innerHTML = `<div class="st-head"><div class="brand"><span class="logo" aria-hidden="true"></span><div><b>${t('Service Time')}</b><small>${t('Qaiwan Mirador')}</small></div><span class="qm-logo" aria-hidden="true"></span></div>
    <select class="lang-pick" aria-label="Language"><option value="en">English</option><option value="ckb">کوردی</option><option value="ar">العربية</option></select></div>
    <h1>${t('Dashboard summary')}</h1><p class="muted">${t('As of {d}', {d:st.asof})} · ${t('Fees owed up to {m}', {m:mLabel(st.through)})}${st.by ? ' · ' + t('Shared by {n}', {n:esc(st.by)}) : ''}</p>
    <div class="grid kpis" style="margin:14px 0">
      <div class="card kpi"><div class="label">${t('Income')}</div><div class="value">${fmtK(inc)}<small>${t('IQD')}</small></div><div class="sub">${fmt(inc)} · ${span}</div></div>
      <div class="card kpi"><div class="label">${t('Expenses')}</div><div class="value">${fmtK(exp)}<small>${t('IQD')}</small></div><div class="sub">${fmt(exp)} · ${span}</div></div>
      <div class="card kpi"><div class="label">${t('Net')}</div><div class="value" style="color:${inc - exp < 0 ? 'var(--bad-text)' : 'var(--good-text)'}">${inc - exp < 0 ? '−' : '+'}${fmtK(Math.abs(inc - exp))}<small>${t('IQD')}</small></div><div class="sub">${t(inc - exp < 0 ? 'Spent more than collected' : 'Collected more than spent')}</div></div>
      <div class="card kpi"><div class="label">${t('Service fee collection')}</div><div class="value">${pct(rate)}</div><div class="sub">${t('{a} of {b} apartment-months paid, to {m}', {a:st.paidMonths, b:st.dueMonths, m:mLabel(st.through)})}</div><div class="bar"><i style="width:${(rate*100)||0}%"></i></div></div>
      <div class="card kpi"><div class="label">${t('Service fees owed')}</div><div class="value" style="color:var(--bad-text)">${fmtK(st.svcOwed)}<small>${t('IQD')}</small></div><div class="sub">${t('{n} apartments', {n:st.svcOwers})}</div></div>
      <div class="card kpi"><div class="label">${t('Electricity owed')}</div><div class="value" style="color:var(--bad-text)">${fmtK(st.elOwed)}<small>${t('IQD')}</small></div><div class="sub">${t('{n} apartments', {n:st.elOwers})}</div></div>
      <div class="card kpi"><div class="label">${t('Apartments lived in')}</div><div class="value">${st.lived}</div><div class="sub">${t('of {a} sold, {b} in B and C', {a:st.sold, b:st.units})}</div></div>
    </div>
    <div class="grid cols-2">
      <div class="card"><h2>${t('Income and expenses by month')}</h2><div class="chart-box"><canvas id="d1"></canvas></div></div>
      <div class="card"><h2>${t('Service fees owed by month')}</h2><div class="chart-box"><canvas id="d2"></canvas></div></div>
      <div class="card"><h2>${t('Income by category')}</h2><div class="chart-box tall"><canvas id="d3"></canvas></div></div>
      <div class="card"><h2>${t('Expenses by category')}</h2><div class="chart-box tall"><canvas id="d4"></canvas></div></div>
      <div class="card"><h2>${t('LPG gas sales')}</h2><div class="chart-box" style="height:220px"><canvas id="d5"></canvas></div></div>
      <div class="card"><h2>${t('Electricity used (kWh billed)')}</h2><div class="chart-box" style="height:220px"><canvas id="d6"></canvas></div></div>
    </div>
    <div class="card flush" style="margin-top:14px"><h2>${t('Largest balances')}</h2><div class="tbl-wrap"><table><thead><tr><th>${t('Apartment')}</th><th class="n">${t('Service')}</th><th class="n">${t('Electricity')}</th></tr></thead><tbody>
      ${st.top.map(x => `<tr><td>${esc(x[0])}</td><td class="n">${x[1] ? fmt(x[1]) : '—'}</td><td class="n">${x[2] ? fmt(x[2]) : '—'}</td></tr>`).join('')}</tbody></table></div></div>
    <p class="note" style="margin-top:14px">${t('A read-only snapshot made from the Service Time portal. It does not change when new payments are entered.')}</p>`;
  applyLang();
  const c1 = css('--s1'), c2 = css('--s2'), c3 = css('--s3');
  mkChart($('#d1', box), 'bar', {labels:st.months.map(mShort), datasets:[bar(t('Income'), st.inc, c1), bar(t('Expenses'), st.exp, c2)]}, {legend:true});
  mkChart($('#d2', box), 'bar', {labels:st.dm.map(mShort), datasets:[bar(t('Building B'), st.owedB, c1, {stacked:true}), bar(t('Building C'), st.owedC, c3, {stacked:true})]}, {legend:true, stacked:true});
  mkChart($('#d3', box), 'bar', {labels:st.incCat.map(x => t(x[0])), datasets:[bar('', st.incCat.map(x => x[1]), c1, {thick:22})]}, {horizontal:true});
  mkChart($('#d4', box), 'bar', {labels:st.expCat.map(x => t(x[0])), datasets:[bar('', st.expCat.map(x => x[1]), c2, {thick:22})]}, {horizontal:true});
  mkChart($('#d5', box), 'bar', {labels:st.months.map(mShort), datasets:[bar('LPG', st.lpg, c1)]}, {});
  const ln = (label, data, c) => ({label, data, borderColor:c, backgroundColor:c, borderWidth:2, pointRadius:4, pointBorderColor:css('--surface'), pointBorderWidth:2, tension:.25});
  mkChart($('#d6', box), 'line', {labels:st.km.map(mShort), datasets:[ln(t('Building B'), st.kwhB, c1), ln(t('Building C'), st.kwhC, c3)]}, {legend:true, unit:'kWh'});
}
async function statementView(code) {
  $('#lock').hidden = true; $('#app').hidden = true;
  const box = document.createElement('main'); box.className = 'statement'; document.body.append(box);
  let st;
  try {
    const [id, k] = code.split('.');
    const rows = await api('GET', 'shares?select=iv,payload&id=eq.' + encodeURIComponent(id));
    const key = await crypto.subtle.importKey('raw', unb64url(k), 'AES-GCM', false, ['decrypt']);
    st = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:b64(rows[0].iv)}, key, b64(rows[0].payload))));
  } catch (err) { console.error(err); box.innerHTML = `<div class="card empty">${t('This link is not valid.')}</div>`; return; }
  if (st.kind === 'dash' || st.kind === 'month') box.classList.add('wide');
  const draw = () => {
    if (st.kind === 'dash') return drawDash(box, st);
    if (st.kind === 'month') { drawMonth(box, st); box.querySelector('.mrep-h').append(h(`<select class="lang-pick no-print" aria-label="Language"><option value="en">English</option><option value="ckb">کوردی</option><option value="ar">العربية</option></select>`)); box.append(h(`<p class="no-print" style="text-align:center"><button class="btn sm" onclick="print()">🖨 ${t('Print')}</button></p>`)); applyLang(); return; }
    const total = st.svcOwed + st.elOwed;
    const months = [...new Set([...st.svc.map(x => x[0]), ...st.el.map(x => x[0])])].sort();
    const S1 = Object.fromEntries(st.svc.map(x => [x[0], x])), E1 = Object.fromEntries(st.el.map(x => [x[0], x]));
    const cell = (x, sub) => !x ? '<td class="faint">—</td>' : `<td class="n"><b style="color:${x[x.length === 4 && sub === 'svc' ? 2 : 3] ? 'var(--good-text)' : 'var(--bad-text)'}">${fmt(x[1])}</b><br><span class="small faint">${(sub === 'svc' ? x[2] : x[3]) ? t('paid') : t('owed')}${sub === 'svc' && x[3] ? ' · ' + t('discount {p}', {p:'<bdi>' + pct(x[3]) + '</bdi>'}) : ''}${sub === 'el' && x[2] ? ' · ' + fmt(x[2]) + ' ' + t('kWh') : ''}</span></td>`;
    box.innerHTML = `<div class="st-head"><div class="brand"><span class="logo" aria-hidden="true"></span><div><b>${t('Service Time')}</b><small>${t('Qaiwan Mirador')}</small></div><span class="qm-logo" aria-hidden="true"></span></div>
      <select class="lang-pick" aria-label="Language"><option value="en">English</option><option value="ckb">کوردی</option><option value="ar">العربية</option></select></div>
      <h1>${t('Statement for {u}', {u:st.unit})}</h1><p class="muted rtl">${esc(st.resident || '')} · ${t('As of {d}', {d:st.asof})}</p>
      ${st.special && st.special.type !== 'pending' ? `<div class="msg ${st.special.type === 'free' ? 'info' : 'warn'}"><b>${t(st.special.type === 'free' ? 'Not charged' : 'Special arrangement')}:</b> ${esc(t(st.special.reason))}</div>` : ''}
      <div class="card kpi" style="margin:14px 0"><div class="label">${t('Amount due')}</div><div class="value" style="color:${total ? 'var(--bad-text)' : 'var(--good-text)'}">${total ? fmt(total) + '<small>' + t('IQD') + '</small>' : t('Nothing is owed. Thank you.')}</div>
        ${total ? `<div class="sub">${t('Service fee')}: ${fmt(st.svcOwed)} · ${t('Electricity')}: ${fmt(st.elOwed)}</div>` : ''}</div>
      <div class="card flush"><div class="tbl-wrap"><table><thead><tr><th>${t('Month')}</th><th class="n">${t('Service fee')}</th><th class="n">${t('Electricity')}</th></tr></thead>
      <tbody>${months.map(m => `<tr><td style="white-space:nowrap">${mLabel(m)}</td>${cell(S1[m], 'svc')}${cell(E1[m], 'el')}</tr>`).join('')}</tbody></table></div></div>
      <p class="note" style="margin-top:14px">${st.fee ? t('fee {x} IQD/month', {x:fmt(st.fee)}) + ' · ' : ''}${t('This link is private to your apartment. Questions: call the Service Time office.')}</p>`;
    applyLang();
  };
  document.addEventListener('change', e => { if (e.target.classList && e.target.classList.contains('lang-pick')) draw(); });
  draw();
}

/* ---------------- printed invoices: 3 copies on one A4 page, in Kurdish ---------------- */
function kuWords(n) {   // whole numbers to Sorani words, e.g. 115000 -> سەد و پازدە هەزار
  n = Math.round(Math.abs(n));
  if (!n) return 'سفر';
  const one = ['', 'یەک', 'دوو', 'سێ', 'چوار', 'پێنج', 'شەش', 'حەوت', 'هەشت', 'نۆ', 'دە', 'یازدە', 'دوازدە', 'سێزدە', 'چواردە', 'پازدە', 'شازدە', 'حەڤدە', 'هەژدە', 'نۆزدە'];
  const ten = ['', '', 'بیست', 'سی', 'چل', 'پەنجا', 'شەست', 'حەفتا', 'هەشتا', 'نەوەد'];
  const hun = ['', 'سەد', 'دووسەد', 'سێسەد', 'چوارسەد', 'پێنسەد', 'شەشسەد', 'حەوتسەد', 'هەشتسەد', 'نۆسەد'];
  const under1000 = x => { const p = []; if (x >= 100) p.push(hun[Math.floor(x / 100)]); x %= 100; if (x >= 20) { p.push(ten[Math.floor(x / 10)]); if (x % 10) p.push(one[x % 10]); } else if (x) p.push(one[x]); return p.join(' و '); };
  const parts = [];
  for (const [v, w] of [[1e9, 'ملیار'], [1e6, 'ملیۆن'], [1e3, 'هەزار']]) {
    const c = Math.floor(n / v); n %= v;
    if (c) parts.push(c === 1 && v === 1e3 ? w : under1000(c) + ' ' + w);
  }
  if (n) parts.push(under1000(n));
  return parts.join(' و ');
}
/* Kurdish written in Latin letters in old cash-book descriptions, shown in Kurdish script (the data itself is not changed) */
const KU_WORDS = {bo:'بۆ',ba:'بە',la:'لە',w:'و',aw:'ئەو',awe:'ئەوە',yak:'یەک',hamu:'هەموو',kak:'کاک',xadamat:'خزمەتگوزاری',xadamaty:'خزمەتگوزاری',xzmat:'خزمەت',xzmatguzari:'خزمەتگوزاری',karaba:'کارەبا',karabay:'کارەبای',kareba:'کارەبا',mangi:'مانگی',mangy:'مانگی',mange:'مانگی',mang:'مانگ',mangakan:'مانگەکان',paray:'پارەی',para:'پارە',qarz:'قەرز',qarzi:'قەرزی',kon:'کۆن',hazar:'هەزار',kart:'کارت',karty:'کارتی',karti:'کارتی',cardi:'کارتی',carti:'کارتی',xaz:'غاز',ghaz:'غاز',gaz:'غاز',gass:'غاز',sayara:'سەیارە',sticker:'ستیکەر',stekary:'ستیکەری',stikar:'ستیکەر',krekar:'کرێکار',krekari:'کرێکاری',krey:'کرێی',kreyi:'کرێی',rozh:'ڕۆژ',xol:'خۆڵ',xoll:'خۆڵ',baxawan:'باخەوان',baxcha:'باخچە',hadeqa:'حەدیقە',hadiqa:'حەدیقە',xawen:'خاوەن',shuqa:'شوقە',shuqay:'شوقەی',banzin:'بەنزین',banzen:'بەنزین',bastani:'بەستنی',bastany:'بەستنی',bastn:'بەستن',bastni:'بەستنی',bastny:'بەستنی',ghasala:'غەسالە',gasala:'غەسالە',xzmatguzary:'خزمەتگوزاری',wasl:'وەسڵ',xwardn:'خواردن',xwardnawa:'خواردنەوە',pedaweste:'پێداویستی',pedawesty:'پێداویستی',pedawesti:'پێداویستی',xalat:'خەڵات',pak:'پاک',pakrdnawa:'پاککردنەوە',pakkrdnawa:'پاککردنەوە',krdnaway:'کردنەوەی',krdni:'کردنی',alaga:'عەلاگە',alagay:'عەلاگەی',shex:'شێخ',darga:'دەرگا',daftar:'دەفتەر',tankari:'تانکەری',companyay:'کۆمپانیای',jyawaz:'جیاواز',kesy:'کیسی',kisi:'کیسی'};
const kuDesc = s => String(s || '').replace(/[A-Za-z]+/g, w => KU_WORDS[w.toLowerCase()] || w);
// English / Arabic reading of the cash book's Latin-typed Kurdish (Rawezh, 9 Dec 2026: show "Car sticker", with the real text in quotes)
const DESC_PHRASES = [[/\b(sticker|stikar|stekar|stekary|stickery)(\s+y)?\s+(sayara|sayarah)\b/gi, 'car sticker'], [/\bcar\s+sticker\b/gi, 'car sticker'], [/\b(xadamat|xzmat|xzmatguzari|xadamaty|xzmatguzary)\b/gi, 'service fee'],
  [/\b(paray|para)\s+(karaba|kareba|karabay)\b/gi, 'electricity'], [/\b(elctricity|electricty)\b/gi, 'electricity'], [/\b(krekari|krekar)\s+(yak\s+)?rozh\b/gi, 'day worker'], [/\bxawen\s+krdnaway\b/gi, 'cleaning'], [/\b(pakrdnawa|pakkrdnawa)\b/gi, 'cleaning']];
const EN_WORDS = {sticker:'car sticker', stikar:'car sticker', stekary:'car sticker', bo:'for', ba:'with', la:'from', w:'and', aw:'water', awe:'water', yak:'one', hamu:'all', karaba:'electricity', kareba:'electricity', karabay:'electricity', mangi:'month', mangy:'month', mange:'month', mang:'month', mangakan:'months',
  paray:'payment', para:'payment', qarz:'debt', qarzi:'debt', kon:'old', kart:'card', karty:'card', karti:'card', cardi:'card', carti:'card', xaz:'gas', ghaz:'gas', gaz:'gas', xazi:'gas', sayara:'car', krekar:'worker', krekari:'worker', rozh:'day', xol:'soil', xoll:'soil', baxawan:'gardener', baxcha:'garden', shuqa:'apartment', shuqay:'apartment',
  banzin:'petrol', banzen:'petrol', xwardn:'food', xwardnawa:'drinks', pedaweste:'supplies', pedawesty:'supplies', pedawesti:'supplies', xalat:'gift', darga:'door', daftar:'notebook', tankari:'tanker', kesy:'bag', kisi:'bag', alaga:'bags', alagay:'bags', ofiece:'office', ashya:'items', wasl:'receipt', bastn:'install', hdbox:'HD box'};
function enDesc(s) {
  let x = String(s || '');
  for (const [re, w] of DESC_PHRASES) x = x.replace(re, w);
  x = x.replace(/[A-Za-z]+/g, w => EN_WORDS[w.toLowerCase()] || w).replace(/\s+y\s+/gi, ' ').replace(/\b(car )+car sticker/gi, 'car sticker').replace(/\b(car sticker)( car sticker)+/gi, '$1');
  return x.charAt(0).toUpperCase() + x.slice(1);
}
const flagTxt = f => String(f || '').split('; ').map(p => /^date fixed: /.test(p) ? t('Date corrected (the cash book says "{x}")', {x:p.slice(12).trim()}) : t(p)).join('; ');
const descCell = s => {
  const o = String(s || '');
  if (LANG !== 'en') { const k = kuDesc(o).replace(/(\S)\s+y\s+(?=\S)/gi, '$1ی '); return k === o ? esc(o) : `<span title="${esc(o)}">${esc(k)}</span>`; }
  if (/[؀-ۿ]/.test(o) && !/[A-Za-z]{3}/.test(o)) return esc(o);
  const e = enDesc(o);
  return e.toLowerCase().replace(/\s+/g, ' ') === o.toLowerCase().replace(/\s+/g, ' ') ? esc(o) : `${esc(e)} <span class="faint small">"${esc(o.trim())}"</span>`;
};
const KU = k => (window.I18N.ckb && window.I18N.ckb[k]) || k;
function invoiceHTML(e) {
  const u = e.unit && M.units.get(e.unit);
  const isIn = (e.dir || (e.inc ? 'In' : 'Out')) === 'In', amt = isIn ? e.inc : e.exp;
  const no = e.receipt || ('W-' + String(e.saved || '').replace(/\D/g, '').slice(2, 12));
  const C = isIn ? '#13803a' : '#c62828', Csoft = isIn ? '#e6f4ea' : '#fdecea';
  const n = v => kd(fmt(v));
  const mn = (e.months || []).filter(m => m !== 'old').map(m => +m.slice(5, 7));
  const months = mn.length > 2 && mn.every((x, i) => !i || x === mn[i - 1] + 1) ? kd(mn[0]) + ' تا ' + kd(mn[mn.length - 1]) : mn.map(kd).join(' + ');
  const oldDebt = (e.months || []).includes('old');
  const party = e.party || (u && u.resident) || '';
  const staff = e.by || '', other = party;
  const pay = /paid by (\w[\w ]*)/.exec(e.note || ''); const payTxt = pay ? (pay[1] === 'FIB' ? 'FIB' : 'گواستنەوە') : 'نەختینە (کاش)';
  const note = (e.note || '').replace(/\s*·?\s*paid by [^·]+/, '').trim().replace(/^(Sent in chat|لە چات نێردرا|أُرسل في المحادثة)$/, 'تۆمارکراوە لەلایەن بەڕێوەبەر');
  const copies = isIn ? ['کۆپی پارەدەر (کرێچی)', 'کۆپی سێرڤیس تایم'] : ['کۆپی وەرگر', 'کۆپی سێرڤیس تایم'];   // A4 torn in half: two equal copies
  const row = (k, v, full) => v ? `<div class="r${full ? ' f' : ''}"><span>${k}</span><b>${v}</b></div>` : '';
  const one = copy => `<section class="inv">
    <header><img class="logo img" src="${new URL('logo-service-time.svg', location.href).href}" alt="Service Time">
      <div class="ttl"><h1><span class="ic">${isIn ? '↓' : '↑'}</span> ${isIn ? 'پسوولەی پارەوەرگرتن' : 'پسوولەی پارەدان'}</h1><div class="sub">سێرڤیس تایم · قەیوان میرادۆر</div><div class="copy">${copy}</div></div>
      <img class="logo img qm" src="${new URL('qaiwan-mirador.svg', location.href).href}" alt="Qaiwan Mirador"></header>
    <div class="meta"><div>ژمارەی پسوولە: <b dir="ltr">${esc(kd(no))}</b></div><div>بەروار: <b dir="ltr">${esc(kd(String(e.date || '').split('-').reverse().join('/')))}</b></div></div>
    <div class="grid">
      ${row(isIn ? 'وەرگیرا لە بەڕێز' : 'درا بە بەڕێز', esc(party) || '<i class="line"></i>')}
      ${row('شوقە', esc(e.unit || ''))}
      ${row('بڕی پارە', n(amt) + ' دینار')}
      ${row('شێوازی پارەدان', payTxt)}
      ${row('بە نووسین', kuWords(amt) + ' دینار', 1)}
      ${row('بابەت', esc(KU(e.item && PRICES[e.item] ? PRICES[e.item].label : e.cat)) + (e.item && e.qty ? ' · ' + kd(e.qty) + ' ' + KU(PRICES[e.item].unit) : '') + (oldDebt ? ' · قەرزی کۆن (پێش مانگی ٦)' : '') + (months ? ' · مانگی ' + months : ''), 1)}
      ${row('باقی وەرنەگیراو', e.writeOff ? n(e.writeOff) + ' دینار (لێخۆشبوون)' : '', 1)}
      ${row('وردەکاری', esc(e.desc && e.desc !== e.cat ? kuDesc(e.desc) : ''), 1)}
      ${row('تێبینی', esc(note), 1)}
    </div>
    <footer><div>${isIn ? 'وەرگر (سێرڤیس تایم)' : 'پارەدەر (سێرڤیس تایم)'}<i></i><b>${esc(staff)}</b></div><div>${isIn ? 'پارەدەر' : 'وەرگر'}<i></i><b>${esc(other) || '&nbsp;'}</b></div><div>مۆر<i></i><b>&nbsp;</b></div></footer>
  </section>`;
  return `<!doctype html><html lang="ckb" dir="rtl"><head><meta charset="utf-8"><title>${esc(no)}</title>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;600;700&display=swap" rel="stylesheet">
<style>
@page{size:A4;margin:0}
*{box-sizing:border-box}
html,body{margin:0;line-height:1.45;background:#fff;color:#111;font-family:'Noto Sans Arabic',Tahoma,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:210mm;height:297mm;display:flex;flex-direction:column}
.inv{height:148.5mm;padding:9mm 12mm 8mm;display:flex;flex-direction:column;gap:2.6mm;border-bottom:1px dashed #bbb;font-size:11.5pt;overflow:hidden}
.inv:last-child{border-bottom:0}
header{display:flex;align-items:center;justify-content:space-between;gap:6mm;border-bottom:2.5px solid ${C};padding-bottom:1.5mm}
.logo.img{border:0;border-radius:0;object-fit:contain;height:21mm}.logo.img.qm{height:19mm;width:auto}
.logo{width:30mm;height:18mm;border:1px dashed #9aa5b1;border-radius:2mm;display:flex;align-items:center;justify-content:center;text-align:center;font-size:7pt;color:#7b8794;line-height:1.3}
.ttl{text-align:center;flex:1}
h1{margin:0;font-size:16pt;color:${C};line-height:1.25}
h1 .ic{display:inline-flex;align-items:center;justify-content:center;width:7mm;height:7mm;border-radius:50%;background:${C};color:#fff;font-size:12pt;vertical-align:middle}
.sub{font-size:8.5pt;color:#555}
.copy{display:inline-block;margin-top:1mm;font-size:8pt;background:${Csoft};color:${C};border-radius:10px;padding:0 3mm}
.meta{display:flex;justify-content:space-between;font-size:11.5pt}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:2mm 8mm;align-content:start}
.r{display:flex;align-items:baseline;gap:2mm;border-bottom:1px dotted #bbb;padding:0 0 .3mm;min-width:0;line-height:1.55}
.r span{color:#555;white-space:nowrap}
.r b{font-weight:600;overflow:hidden;text-overflow:ellipsis}
.r.f{grid-column:1/-1}
.line{display:inline-block;width:40mm}
footer{margin-top:auto;display:grid;grid-template-columns:1fr 1fr 1fr;gap:8mm;font-size:10pt;color:#555;text-align:center}
footer i{display:block;border-bottom:1px solid #666;height:12mm}
footer b{display:block;font-size:9.5pt;color:#111;font-weight:600;margin-top:.5mm;min-height:1.3em}
@media screen{body{background:#e5e7eb}.page{margin:10px auto;background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.15)}}
</style></head><body><div class="page">${copies.map(one).join('')}</div></body></html>`;
}
function printInvoice(e) {
  const fr = document.createElement('iframe');
  fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.append(fr);
  const d = fr.contentDocument; d.open(); d.write(invoiceHTML(e)); d.close();
  const go = () => { fr.contentWindow.focus(); fr.contentWindow.print(); setTimeout(() => fr.remove(), 60000); };
  const ready = () => Promise.race([Promise.all([d.fonts ? d.fonts.ready : 0, ...[...d.images].map(i => i.decode().catch(() => 0))]), new Promise(r => setTimeout(r, 2500))]).then(() => setTimeout(go, 150));
  if (d.readyState === 'complete') ready(); else fr.onload = ready;
}

/* ---------------- quick search (front desk) ---------------- */
const normDigits = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
const normTxt = s => normDigits(s).toLowerCase().replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[ةه]/g, 'ە').replace(/\s+/g, ' ').trim();
const phoneKey = s => normDigits(s).replace(/\D/g, '').replace(/^(00)?964/, '').replace(/^0/, '');
function quickFind(q) {
  q = normTxt(q); if (!q || !M) return [];
  const qid = q.replace(/[\s-]/g, '').toUpperCase().replace(/^ب/, 'B').replace(/^س/, 'C');
  const qd = phoneKey(q), digitsOnly = /^[\d\s+-]+$/.test(q);
  const out = [];
  for (const u of M.unitList) {
    let score = 0;
    if (u.id === qid) score = 100;
    else if (/^\d+$/.test(qid) && u.id.slice(1) === qid) score = 90;
    else if (u.id.startsWith(qid)) score = 70;
    else if (digitsOnly && (qd.length >= 4 || /^0/.test(q)) && [u.phone, u.phoneOld].some(p => p && phoneKey(p).includes(qd))) score = 60;
    else if (!digitsOnly && q.length >= 2 && u.resident && normTxt(u.resident).includes(q)) score = normTxt(u.resident).startsWith(q) ? 55 : 50;
    else if (!digitsOnly && q.length >= 2 && [u.owner, u.tenant].some(n => n && normTxt(n).includes(q))) score = 48;
    else if (!digitsOnly && q.length >= 2 && (D.config.family || {})[u.id] && D.config.family[u.id].some(n => normTxt(n).includes(q))) score = 45;
    else if (q.length >= 3 && u.stickers.some(s => normTxt(s.plate).replace(/\s/g, '').includes(q.replace(/\s/g, '')))) score = 40;
    if (score) out.push([score, u]);
  }
  if ((D.biz || []).length) { const sk = shopKey(q), k = bizKey(q);
    for (const b of bizModel().list) { const sh = [...b.shops].map(shopKey);
      const sc = sh.some(x => [x, 'C' + x, 'G' + x].includes(sk)) ? 95 : q.length >= 2 && b.key.includes(k) ? 52 : 0;
      if (sc) out.push([sc, {biz:b, id:bizName(b)}]); } }
  return out.sort((a, b) => b[0] - a[0] || a[1].id.localeCompare(b[1].id, 'en', {numeric:true})).slice(0, 10).map(x => x[1]);
}
(() => {
  const inp = $('#qs'), list = $('#qsList'); if (!inp) return;
  let hits = [], sel = 0;
  const close = () => { list.hidden = true; inp.setAttribute('aria-expanded', 'false'); };
  const go = u => { if (!u) return; close(); inp.value = ''; inp.blur(); location.hash = u.biz ? '#/biz/' + encodeURIComponent(u.biz.key) : '#/unit/' + u.id; };
  const draw = () => {
    hits = quickFind(inp.value); sel = 0;
    if (!inp.value.trim()) return close();
    list.innerHTML = hits.length ? hits.map((u, i) => {
      if (u.biz) return `<a href="#/biz/${encodeURIComponent(u.biz.key)}" role="option" data-i="${i}" class="${i === sel ? 'on' : ''}"><b>${esc([...u.biz.shops].join(', '))}</b><span class="who"><span>${esc(u.biz.owner || '—')}</span><small>${t('Business area')}</small></span>${u.biz.owed > 0 ? `<span class="pill bad">${t('Owes {x}', {x:fmt(u.biz.owed)})}</span>` : `<span class="pill good">${t('Paid up')}</span>`}</a>`;
      const owed = (u.billable ? u.svcOwed : 0) + Math.max(0, u.elecBal);
      const tag = u.special && u.special.type !== 'pending' ? `<span class="pill info">${t(u.special.type === 'free' ? 'Not charged' : 'Special arrangement')}</span>` : owed > 0 ? `<span class="pill bad">${t('Owes {x}', {x:fmt(owed)})}</span>` : u.lived ? `<span class="pill good">${t('Paid up')}</span>` : `<span class="pill">${t('Not lived in')}</span>`;
      return `<a href="#/unit/${u.id}" role="option" data-i="${i}" class="${i === sel ? 'on' : ''}"><b>${u.id}</b><span class="who"><span class="rtl">${esc(u.resident || '—')}</span><small>${esc(u.phone || '')}${u.stickers.length ? ' · ' + esc(u.stickers.map(s => s.plate).filter(Boolean).join(', ')) : ''}</small></span>${tag}</a>`;
    }).join('') : `<div class="empty">${t('No apartment matches.')}</div>`;
    list.hidden = false; inp.setAttribute('aria-expanded', 'true');
  };
  const mark = () => $$('a', list).forEach((a, i) => a.classList.toggle('on', i === sel));
  inp.addEventListener('input', draw);
  inp.addEventListener('focus', () => inp.value.trim() && draw());
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, hits.length - 1); mark(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); mark(); e.preventDefault(); }
    else if (e.key === 'Enter') { go(hits[sel]); e.preventDefault(); }
    else if (e.key === 'Escape') { close(); inp.blur(); }
  });
  list.addEventListener('mousedown', e => { const a = e.target.closest('a'); if (a) { e.preventDefault(); go(hits[+a.dataset.i]); } });
  inp.addEventListener('blur', () => setTimeout(close, 120));
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !$('#app').hidden) { e.preventDefault(); inp.focus(); inp.select(); } });
})();

/* ---------------- router ---------------- */
const routes = {dashboard, units:unitsView, unit:unitView, ledger, entry, readings:readingsView, count:countView, follow:followUp, gas:gasView, close:closeView, biz:bizView, flag:flagView, activity:activityView, admin:adminView, reports:reportsView, issues, settings};
function render() {
  if (!D) return;
  const [r, arg] = (location.hash.replace(/^#\/?/, '') || 'dashboard').split('/');
  const fn = routes[r] || dashboard;
  applyLang();
  killCharts();
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === (r === 'unit' ? 'units' : r)));
  const v = $('#view');
  v.innerHTML = '';
  fn(v, arg && decodeURIComponent(arg));
}
window.addEventListener('hashchange', () => { render(); $('#view').focus({preventScroll:true}); window.scrollTo(0, 0); });
function start(data) {
  D = data;
  D.transactions = D.transactions.map(splitCat);
  $('#lock').hidden = true; $('#app').hidden = false;
  $('#builtAt').textContent = t('Data built {d}', {d:D.config.built});
  $('#whoAmI').textContent = t('Signed in as {name}', {name:ME ? ME.name : ''});
  document.body.dataset.role = ME ? ME.role : 'staff';
  build(); updateBadges(); render();
  syncNow(); loadReadings(); loadCounts();
}
function updateBadges() {
  const n = pending().length, b = $('#pendingBadge');
  b.hidden = !n; b.textContent = n;
  const rb = $('#readBadge'), rn = READINGS.filter(r => r.status === 'pending').length; if (rb) { rb.hidden = !rn; rb.textContent = rn; }
  if (M) { const ib = $('#issuesBadge'); ib.hidden = !M.issueCount; ib.textContent = M.issueCount > 999 ? '999+' : M.issueCount; }
}
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), 2600); }
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content; };
function seg(opts, cur, onPick) {
  const el = document.createElement('div'); el.className = 'seg'; el.setAttribute('role', 'group');
  for (const [v, l] of opts) { const b = document.createElement('button'); b.type = 'button'; b.textContent = l; b.className = v === cur ? 'on' : ''; b.setAttribute('aria-pressed', v === cur); b.onclick = () => onPick(v); el.append(b); }
  return el;
}
function dueSelect() {
  const sel = document.createElement('select'); sel.title = 'Count fees owed up to this month';
  const opts = mRange('2026-08', addM(todayISO().slice(0,7), 1));
  sel.innerHTML = opts.map(m => `<option value="${m}" ${m === M.dueThrough ? 'selected' : ''}>${t('Owed up to {m}', {m:mLabel(m)})}</option>`).join('');
  if (M.dueThrough !== M.lastM) { sel.style.borderColor = '#c0392b'; sel.style.color = '#c0392b'; sel.title = t('Not the usual month: chosen on this computer until the app is closed'); }
  sel.onchange = () => { S.dueThrough = sel.value === M.lastM ? null : sel.value; try { S.dueThrough ? sessionStorage.setItem('st_due', sel.value) : sessionStorage.removeItem('st_due'); } catch {} build(); updateBadges(); render(); };
  return sel;
}

/* ---------------- dashboard ---------------- */
function dashboard(v) {
  const months = M.months.filter(m => m >= '2026-07');
  const per = S.period === 'all' ? months : [S.period];
  const sum = (f) => per.reduce((a, m) => a + (M.byMonth[m] ? f(M.byMonth[m]) : 0), 0);
  const inc = sum(o => o.inc - (o.incCat['Monthly carry-over'] || 0) - (o.incCat['Head office transfer'] || 0));
  const exp = sum(o => o.exp);
  const billable = M.unitList.filter(u => u.billable);
  const dueMonths = billable.reduce((a, u) => a + u.svcDue.length, 0);
  const paidMonths = billable.reduce((a, u) => a + u.svcDue.filter(m => u.svc[m].status !== 'due').length, 0);
  const svcOwed = billable.reduce((a, u) => a + u.svcOwed, 0);
  const elecOwed = M.unitList.reduce((a, u) => a + Math.max(0, u.elecBal), 0);
  const elecOwers = M.unitList.filter(u => u.elecBal > 0).length;
  const bizOwed = (D.biz || []).length ? bizModel().list.reduce((a, b) => a + (b.owed || 0), 0) : 0;
  const elB = M.unitList.filter(u => u.building === 'B').reduce((a, u) => a + Math.max(0, u.elecBal), 0), elC = elecOwed - elB;
  const lived = M.unitList.filter(u => u.lived).length, sold = M.unitList.filter(u => u.sold === 'Yes' || /VIP/.test(u.sold || '')).length;
  const rate = dueMonths ? paidMonths / dueMonths : NaN;

  v.append(h(`<div class="head"><div><h1>Dashboard</h1><p>Cash book July–November 2026, meter bills, and fee rules. Income excludes the carry-over and head-office transfers.</p></div><div class="toolbar" id="tb"></div></div>`));
  const tb = $('#tb', v);
  tb.append(seg([['all',t('All months')], ...months.map(m => [m, mShort(m)])], S.period, p => { S.period = p; render(); }), dueSelect());
  v.append(h('<div id="dashShare"></div>'));
  if (ME && ME.role === 'admin') {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = t('Share dashboard'); tb.append(b);
    b.onclick = async () => {
      b.disabled = true; b.textContent = t('Making link…');
      try { shareCard($('#dashShare', v), t('Dashboard link'), t('Anyone with this link sees a read-only summary of this dashboard as of today (totals, charts and apartment numbers, no names or phones). Send it privately.'), await putShare(dashSnap())); }
      catch (err) { console.error(err); toast(t('Could not make the link. Check the connection.')); }
      b.disabled = false; b.textContent = t('Share dashboard');
    };
  }
  // flags: moved to the bottom of the page below (Rawezh, 16 Dec 2026)
  const fl = {}; for (const u of M.unitList) for (const x of u.issues) { const k = x.kind; fl[k] = fl[k] || {n:0, bad:0, units:new Set()}; fl[k].n++; if (x.bad) fl[k].bad++; fl[k].units.add(u.id); }
  const flags = Object.entries(fl).sort((a, b) => b[1].bad - a[1].bad || b[1].n - a[1].n);
  if (flags.length) v.append(h(`<div class="card flags" style="margin-bottom:14px"><div class="card-head"><h2>⚑ ${t('Flags to check')} <span class="faint">(${flags.reduce((a, x) => a + x[1].n, 0)})</span></h2><a class="btn sm" href="#/issues">${t('Open the Issues page')}</a></div>
    <div class="flag-chips">${(() => { const ow = owingList(); return ow.length ? `<a class="flag-chip bad" href="#/follow"><b>${ow.length}</b> ${t('Owe 2 months or more')} <span class="small">· ${fmtK(ow.reduce((a, x) => a + x.svc + x.el, 0))} IQD</span></a>` : ''; })()}${(() => { const f = fridayList(); return f.list.length ? `<a class="flag-chip" href="#/gas"><b>${f.list.length}</b> 🔥 ${t('May run out on Friday {d}', {d:f.fr})}</a>` : ''; })()}${flags.map(([k, x]) => `<a class="flag-chip ${x.bad ? 'bad' : ''}" href="#/flag/${encodeURIComponent(k)}"><b>${x.units.size}</b> ${esc(t(k))}</a>`).join('')}</div></div>`));
  v.append(h(`<div class="grid kpis">
    <div class="card kpi"><div class="label">Income</div><div class="value">${fmtK(inc)}<small>IQD</small></div><div class="sub">${fmt(inc)} ${t('IQD')}</div></div>
    <div class="card kpi"><div class="label">Expenses</div><div class="value">${fmtK(exp)}<small>IQD</small></div><div class="sub">${fmt(exp)} ${t('IQD')}</div></div>
    <div class="card kpi"><div class="label">Net</div><div class="value" style="color:${inc - exp < 0 ? 'var(--bad-text)' : 'var(--good-text)'}">${inc - exp < 0 ? '−' : '+'}${fmtK(Math.abs(inc - exp))}<small>IQD</small></div><div class="sub">${inc - exp < 0 ? 'Spent more than collected' : 'Collected more than spent'}</div></div>
    <div class="card kpi"><div class="label">Service fee collection</div><div class="value">${pct(rate)}</div><div class="sub">${t('{a} of {b} apartment-months paid, to {m}', {a:paidMonths, b:dueMonths, m:mLabel(M.dueThrough)})}</div><div class="bar"><i style="width:${(rate*100)||0}%"></i></div></div>
    <a class="card kpi" href="#/units" style="text-decoration:none;color:inherit"><div class="label">Service fees owed</div><div class="value" style="color:var(--bad-text)">${fmtK(svcOwed)}<small>IQD</small></div><div class="sub">${t('{n} apartments · after the August, September and October discounts', {n:billable.filter(u => u.svcOwed > 0).length})}${(w => w.length ? '<br>' + t('Not included: {x} IQD not charged to {n} VIP apartments', {x:fmt(w.reduce((a, u) => a + u.svcWaived, 0)), n:w.length}) : '')(M.unitList.filter(u => u.svcWaived > 0))}</div></a>
    <a class="card kpi" href="#/units" style="text-decoration:none;color:inherit"><div class="label">Electricity owed</div><div class="value" style="color:var(--bad-text)">${fmtK(elecOwed + bizOwed)}<small>IQD</small></div><div class="sub">${t('Building B {b} · Building C {c} · Business area {z}', {b:fmtK(elB), c:fmtK(elC), z:fmtK(bizOwed)})}<br>${t('{n} apartments · unpaid meter bills June–November, plus unpaid old debt from before June', {n:elecOwers})}</div></a>
    <div class="card kpi"><div class="label">Apartments lived in</div><div class="value">${lived}</div><div class="sub">${t('of {a} sold, {b} in B and C', {a:sold, b:M.unitList.length})}${M.unitList.some(u => u.signs) ? `<br><a href="#/units" onclick="sessionStorage.setItem('st_ustat','signs')">${t('+{n} new signs of living, to confirm', {n:M.unitList.filter(u => u.signs).length})}</a>` : ''}</div></div>
  </div>`));

  const g = h(`<div class="grid cols-2">
    <div class="card"><div class="card-head"><h2>Income and expenses by month</h2></div><div class="chart-box"><canvas id="c1" role="img" aria-label="Income and expenses by month"></canvas></div></div>
    <div class="card"><div class="card-head"><h2>Service fees owed by month</h2></div><p class="note">Unpaid apartment-months at the table fee after discounts. Click a bar to see who owes.</p><div class="chart-box" style="height:232px"><canvas id="c2" role="img" aria-label="Unpaid service fees by month and building"></canvas></div></div>
    <div class="card"><div class="card-head"><h2>Income by category</h2><span class="faint small">${S.period === 'all' ? mShort('2026-07') + '–' + mShort(M.lastM) : mLabel(S.period)}</span></div><div class="chart-box tall"><canvas id="c3" role="img" aria-label="Income by category"></canvas></div></div>
    <div class="card"><div class="card-head"><h2>Expenses by category</h2><span class="faint small">${S.period === 'all' ? mShort('2026-07') + '–' + mShort(M.lastM) : mLabel(S.period)}</span></div><div class="chart-box tall"><canvas id="c4" role="img" aria-label="Expenses by category"></canvas></div></div>
    <div class="card"><div class="card-head"><h2>LPG gas sales</h2></div><p class="note">Income from LPG and gas cards in the cash book.</p><div class="chart-box" style="height:220px"><canvas id="c5" role="img" aria-label="LPG income by month"></canvas></div></div>
    <div class="card"><div class="card-head"><h2>Electricity used (kWh billed)</h2></div><p class="note">From meter readings. Building C readings start in October. Flagged readings are left out.</p><div class="chart-box" style="height:220px"><canvas id="c6" role="img" aria-label="Electricity kWh billed by month and building"></canvas></div></div>
  </div>`);
  v.append(g);
  const c1 = css('--s1'), c2 = css('--s2'), c3 = css('--s3');
  mkChart($('#c1', v), 'bar', {labels:months.map(mShort), datasets:[
    bar(t('Income'), months.map(m => M.byMonth[m].inc - (M.byMonth[m].incCat['Monthly carry-over']||0) - (M.byMonth[m].incCat['Head office transfer']||0)), c1),
    bar(t('Expenses'), months.map(m => M.byMonth[m].exp), c2)]}, {legend:true});
  // owed by month
  const dm = mRange('2026-08', M.dueThrough);
  const owedBy = b => dm.map(m => M.unitList.filter(u => u.building === b && u.svc[m] && u.svc[m].status === 'due').reduce((a, u) => a + u.svc[m].exp, 0));
  mkChart($('#c2', v), 'bar', {labels:dm.map(mShort), datasets:[bar(t('Building B'), owedBy('B'), c1, {stacked:true}), bar(t('Building C'), owedBy('C'), c3, {stacked:true})]},
    {legend:true, stacked:true, onClick:(e, el) => { if (el.length) { S.units.status = 'svc'; location.hash = '#/units'; } }});
  const catAgg = key => { const o = {}; for (const m of per) for (const [k, val] of Object.entries(M.byMonth[m]?.[key] || {})) if (!/carry-over|Head office/.test(k)) o[k] = (o[k] || 0) + val; return Object.entries(o).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]); };
  const ic = catAgg('incCat'), ec = catAgg('expCat');
  mkChart($('#c3', v), 'bar', {labels:ic.map(x => t(x[0])), datasets:[bar('', ic.map(x => x[1]), c1, {thick:22})]}, {horizontal:true});
  mkChart($('#c4', v), 'bar', {labels:ec.map(x => t(x[0])), datasets:[bar('', ec.map(x => x[1]), c2, {thick:22})]}, {horizontal:true});
  mkChart($('#c5', v), 'bar', {labels:months.map(mShort), datasets:[bar('LPG', months.map(m => M.byMonth[m].incCat['LPG gas & gas card'] || 0), c1)]}, {});
  const km = [...new Set(D.meter.map(b => b.month))].sort();
  const kwh = b => km.map(m => D.meter.filter(x => x.month === m && x.billable && x.unit[0] === b).reduce((a, x) => a + (x.kwh || 0), 0) || null);
  mkChart($('#c6', v), 'line', {labels:km.map(mShort), datasets:[
    {label:t('Building B'), data:kwh('B'), borderColor:c1, backgroundColor:c1, borderWidth:2, pointRadius:4, pointHoverRadius:6, pointBorderColor:css('--surface'), pointBorderWidth:2, tension:.25},
    {label:t('Building C'), data:kwh('C'), borderColor:c3, backgroundColor:c3, borderWidth:2, pointRadius:4, pointHoverRadius:6, pointBorderColor:css('--surface'), pointBorderWidth:2, tension:.25, spanGaps:false}]}, {legend:true, unit:'kWh'});

  // top debtors
  const top = M.unitList.filter(u => u.owed > 0).sort((a, b) => b.owed - a.owed).slice(0, 8);
  v.append(h(`<div class="grid cols-2" style="margin-top:14px">
    <div class="card flush"><h2>Largest balances</h2><div class="tbl-wrap"><table><thead><tr><th>Apartment</th><th>Resident</th><th class="n">Service</th><th class="n">Electricity</th></tr></thead><tbody>
    ${top.map(u => `<tr class="click" data-u="${u.id}"><td><a href="#/unit/${u.id}">${u.id}</a></td><td class="rtl">${esc(u.resident || '—')}</td><td class="n">${u.svcOwed ? fmt(u.svcOwed) : '—'}</td><td class="n">${u.elecBal > 0 ? fmt(u.elecBal) : '—'}</td></tr>`).join('')}
    </tbody></table></div></div>
    <div class="card"><h2>Needs attention</h2>
      <div class="msgs">
        <a class="msg bad" href="#/issues">${t('{n} service amounts are higher than the fee table', {n:M.unitList.reduce((a, u) => a + u.feeDiffs.filter(f => f.diff > 0 && !f.credit).length, 0)})}</a>
        ${(n => n ? `<a class="msg bad" href="#/issues">${t('{n} apartment-months look paid twice', {n})}</a>` : '<div class="msg good">No service-fee month is paid twice</div>')(M.unitList.reduce((a, u) => a + u.doublePaid.length, 0))}
        <a class="msg warn" href="#/issues">${t('{n} meter bills held back (meter changed, missing or duplicate readings)', {n:D.meter.filter(b => !b.billable).length})}</a>
        <a class="msg warn" href="#/issues">${t('{n} Building B apartments where the old colour sheet and the cash book disagree', {n:D.colour.filter(c => c.check).length})}</a>
        <a class="msg info" href="#/issues">${t('{n} items on the missing-data checklist', {n:D.missing.filter(m => m.priority !== 'Info').length})}</a>
        ${pending().length ? `<a class="msg info" href="#/entry">${t('{n} new entries are not yet copied into the cash book', {n:pending().length})}</a>` : ''}
      </div></div>
  </div>`));
  $$('tr[data-u]', v).forEach(tr => tr.onclick = () => location.hash = '#/unit/' + tr.dataset.u);
  const fc = $('.card.flags', v); if (fc) { fc.style.margin = '14px 0 0'; v.append(fc); }   // flags at the bottom of the dashboard (Rawezh, 16 Dec 2026)
}

/* ---------------- apartments list ---------------- */
function unitsView(v) {
  const st = S.units;
  try { const q0 = sessionStorage.getItem('st_ustat'); if (q0) { st.status = q0; sessionStorage.removeItem('st_ustat'); } } catch {}
  v.append(h(`<div class="head"><div><h1>Apartments</h1><p>Service fees owed are counted from each apartment's fee start, after the August, September and October discounts. Electricity owed is unpaid meter bills.</p></div><div class="toolbar" id="tb"></div></div>`));
  const tb = $('#tb', v);
  const q = document.createElement('input'); q.type = 'search'; q.placeholder = 'Search apartment, name, phone'; q.className = 'search'; q.value = st.q; q.setAttribute('aria-label', 'Search apartments');
  tb.append(q, seg([['all',t('All')],['B','B'],['C','C']], st.b, b => { st.b = b; render(); }));
  const sel = document.createElement('select'); sel.setAttribute('aria-label', 'Filter');
  sel.innerHTML = [['all','Every apartment'],['lived','Lived in'],['owes','Owes money'],['svc','Owes service fee'],['elec','Owes electricity'],['issues','Has issues'],['signs','Signs of living, to confirm'],['empty','Sold, no sign of living'],['nophone','Lived in, no phone']].map(([a, b]) => `<option value="${a}" ${st.status === a ? 'selected' : ''}>${b}</option>`).join('');
  sel.onchange = () => { st.status = sel.value; draw(); };
  tb.append(sel, dueSelect());
  const card = h(`<div class="card flush"><div class="tbl-wrap" id="tw"></div></div>`); v.append(card);
  const cols = [['id','Apt'],['floor','Floor','n'],['size','m²','n'],['resident','Resident'],['inhabited','Status'],['svcOwed','Service owed','n'],['elecBal','Electricity owed','n'],['paidTotal','Paid July–November','n'],['last','Last payment'],['issues','Issues','n']];
  function rowsF() {
    const s = st.q.trim().toLowerCase();
    return M.unitList.filter(u => {
      if (u.sold === 'Admin floor') return false;
      if (st.b !== 'all' && u.building !== st.b) return false;
      if (s && ![u.id, u.resident, u.phone].some(x => x && String(x).toLowerCase().includes(s))) return false;
      switch (st.status) {
        case 'lived': return u.lived; case 'owes': return u.owed > 0; case 'svc': return u.svcOwed > 0; case 'elec': return u.elecBal > 0;
        case 'issues': return u.issues.length > 0; case 'signs': return !!u.signs; case 'empty': return u.sold === 'Yes' && !u.lived && !u.signs; case 'nophone': return u.lived && !u.phone;
      }
      return true;
    });
  }
  function val(u, k) { if (k === 'issues') return u.issues.length; if (k === 'owed') return u.owed; if (k === 'id') return u.building + String(u.id.slice(1)).padStart(5, '0'); return u[k]; }
  function draw() {
    const list = rowsF().sort((a, b) => { const x = val(a, st.sort), y = val(b, st.sort); return (x == null) - (y == null) || (x > y ? 1 : x < y ? -1 : 0) * st.dir; });
    const tot = k => list.reduce((a, u) => a + Math.max(0, u[k] || 0), 0);
    const status = u => u.special && u.special.type === 'discount' ? '<span class="pill warn">' + t('Discount') + '</span>' : u.vip ? '<span class="pill info">VIP</span>' : u.inhabited === 'Yes' ? '<span class="pill good">Lived in</span>' : u.inhabited === 'Likely' ? '<span class="pill warn">Likely</span>' : u.sold === 'Yes' ? '<span class="pill">Sold, empty?</span>' : '<span class="pill">Not sold</span>';
    $('#tw', v).innerHTML = `<table><thead><tr>${cols.map(([k, l, c]) => `<th data-sort="${k}" class="${c || ''}" aria-sort="${st.sort === k ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'}">${l}${st.sort === k ? `<span class="arr">${st.dir > 0 ? '▲' : '▼'}</span>` : ''}</th>`).join('')}</tr></thead>
      <tbody>${list.map(u => `<tr class="click" data-u="${u.id}"><td><a href="#/unit/${u.id}"><b>${u.id}</b></a></td><td class="n">${u.floor ?? ''}</td><td class="n">${u.size ?? ''}</td>
        <td class="rtl">${esc(u.resident || '')}${u.ownerTenant ? ` <span class="faint small">${t(u.ownerTenant)}</span>` : ''}</td><td>${status(u)}</td>
        <td class="n" style="${u.svcOwed > 0 ? 'color:var(--bad-text);font-weight:600' : ''}">${u.billable ? (u.svcOwed ? fmt(u.svcOwed) : '<span class="pill good">Paid</span>') : u.svcWaived ? `<span class="faint" title="${esc(t('Not charged (VIP). Shown in case it is collected one day.'))}">(${fmt(u.svcWaived)})</span>` : '<span class="faint">—</span>'}</td>
        <td class="n" style="${u.elecBal > 0 ? 'color:var(--bad-text);font-weight:600' : u.elecBal < 0 ? 'color:var(--good-text)' : ''}">${u.bills.length || u.elecPaid ? (u.elecBal > 0 ? fmt(u.elecBal) : '<span class="pill good">Paid</span>') : '<span class="faint">—</span>'}</td>
        <td class="n">${u.paidTotal ? fmt(u.paidTotal) : ''}</td><td>${u.last || ''}</td><td class="n">${u.issues.length ? `<span class="pill warn">${u.issues.length}</span>` : ''}</td></tr>`).join('') || `<tr><td colspan="10" class="empty">No apartments match.</td></tr>`}</tbody>
      <tfoot><tr><td colspan="5">${t('{n} apartments', {n:list.length})}</td><td class="n">${fmt(tot('svcOwed'))}</td><td class="n">${fmt(tot('elecBal'))}</td><td class="n">${fmt(tot('paidTotal'))}</td><td colspan="2"></td></tr></tfoot></table>`;
    $$('th[data-sort]', v).forEach(th => th.onclick = () => { const k = th.dataset.sort; if (st.sort === k) st.dir *= -1; else { st.sort = k; st.dir = ['id','floor','resident','last'].includes(k) ? 1 : -1; } draw(); });
    $$('tr[data-u]', v).forEach(tr => tr.onclick = e => { if (e.target.tagName !== 'A') location.hash = '#/unit/' + tr.dataset.u; });
  }
  q.oninput = () => { st.q = q.value; draw(); };
  draw();
}

/* ---------------- one apartment ---------------- */
function unitView(v, id) {
  const u = M.units.get((id || '').toUpperCase());
  if (!u) { v.append(h(`<div class="empty">No apartment called ${esc(id)}. <a href="#/units">Back to the list</a></div>`)); return; }
  const ids = M.unitList.filter(x => x.building === u.building && x.sold !== 'Admin floor').map(x => x.id);
  const i = ids.indexOf(u.id);
  v.append(h(`<div class="head"><div><a href="#/units" class="small">← Apartments</a><h1 style="margin-top:4px">${u.id} <span class="rtl" style="font-weight:500;color:var(--text-2)">${esc(u.resident || '')}</span></h1>
    <p>${t('Floor {f}', {f:u.floor ?? '?'})} · ${u.size ? u.size + ' ' + t('m²') : t('size unknown')} · ${u.fee ? t('fee {x} IQD/month', {x:fmt(u.fee)}) : t('no fee set')}${u.vip ? ' · ' + t('VIP, no service fee') : ''}</p></div>
    <div class="toolbar">${ME && ME.role === 'admin' ? '<button class="btn sm" id="shareBtn" type="button">' + t('Share link') + '</button>' : ''}${i > 0 ? `<a class="btn sm" href="#/unit/${ids[i-1]}">← ${ids[i-1]}</a>` : ''}${i < ids.length - 1 ? `<a class="btn sm" href="#/unit/${ids[i+1]}">${ids[i+1]} →</a>` : ''}<a class="btn primary sm" href="#/entry/${u.id}">Record payment</a></div></div>`));
  if (u.special) v.append(h(`<div class="msg ${u.special.type === 'free' ? 'info' : 'warn'}" style="margin-bottom:14px"><b>${t(u.special.type === 'free' ? 'Not charged' : u.special.type === 'pending' ? 'Not decided yet' : 'Special arrangement')}:</b> ${esc(t(u.special.reason))}</div>`));
  v.append(h('<div id="shareBox"></div>'));
  const sb = $('#shareBtn', v);
  if (sb) sb.onclick = async () => {
    sb.disabled = true; sb.textContent = t('Making link…');
    try {
      const link = await makeShare(u);
      $('#shareBox', v).innerHTML = `<div class="card" style="margin-bottom:14px"><h2>${t('Link for {u}', {u:u.id})}</h2><p class="note">${t("Anyone with this link sees this apartment's statement only, as of today. Send it privately.")}</p><div class="toolbar"><input id="shareUrl" readonly value="${esc(link)}" style="flex:1;min-width:0;direction:ltr"><button class="btn primary sm" id="copyBtn" type="button">${t('Copy')}</button><a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener">${t('Open')}</a></div></div>`;
      $('#copyBtn', v).onclick = async () => { try { await navigator.clipboard.writeText(link); toast(t('Copied')); } catch { $('#shareUrl', v).select(); } };
    } catch (err) { console.error(err); toast(t('Could not make the link. Check the connection.')); }
    sb.disabled = false; sb.textContent = t('Share link');
  };
  v.append(h(`<div class="grid kpis">
    <div class="card kpi"><div class="label">Service fee owed</div><div class="value" style="${u.svcOwed ? 'color:var(--bad-text)' : u.svcWaived ? 'color:var(--text-3)' : ''}">${u.billable ? fmt(u.svcOwed) : u.svcWaived ? '(' + fmt(u.svcWaived) + ')' : '—'}<small>${u.billable || u.svcWaived ? 'IQD' : ''}</small></div><div class="sub">${u.billable ? t('{a} unpaid of {b} months to {m}', {a:u.svcUnpaidMonths.length, b:u.svcDue.length, m:mLabel(M.dueThrough)}) : u.vip ? (u.svcWaived ? t('Not charged (VIP). Would be {x} IQD for {n} months to {m}.', {x:fmt(u.svcWaived), n:u.svcWaivedMonths.length, m:mLabel(M.dueThrough)}) : t('VIP: no fee')) : !u.lived ? t('Not counted: no sign anyone lives here') : t('No fee start date')}</div></div>
    <div class="card kpi"><div class="label">Electricity owed</div><div class="value" style="${u.elecBal > 0 ? 'color:var(--bad-text)' : ''}">${fmt(u.elecBal)}<small>IQD</small></div><div class="sub">${t('{a} unpaid of {b} meter bills · {c} paid in cash book', {a:u.elecUnpaidMonths.length, b:Object.keys(u.el).length, c:fmt(u.elecPaid)})}</div></div>
    <div class="card kpi"><div class="label">Paid in total</div><div class="value">${fmt(u.paidTotal)}<small>IQD</small></div><div class="sub">${t('{n} payments, last {d}', {n:u.tx.filter(x => x.inc).length, d:u.last || t('never')})}</div></div>
    <div class="card kpi"><div class="label">Electricity used</div><div class="value">${fmt(u.kwh)}<small>kWh</small></div><div class="sub">${t('{n} meter readings', {n:u.bills.length})}${u.smart ? ' · ' + t('Smart meter: {s}', {s:t(u.smart)}) : ''}</div></div>
    ${gasKpi(u)}
  </div>`));
  if (u.credit > 0) v.append(h(`<details class="card" style="margin-top:14px"><summary><b style="color:var(--good-text)">${t('Credit: {x} IQD', {x:fmt(u.credit)})}</b> <span class="faint small">${t('paid more than billed; used against what they owe')}</span></summary>
    <table style="margin-top:8px"><thead><tr><th>${t('Date')}</th><th>${t('Receipt')}</th><th>${t('For')}</th><th class="n">${t('Extra')}</th></tr></thead><tbody>${u.credits.map(c => `<tr><td>${esc(c.date || '?')}</td><td>${esc(String(c.r))}</td><td>${esc(c.what)}${c.why ? `<div class="faint small">${esc(c.why)}</div>` : ''}</td><td class="n">${fmt(c.amt)}</td></tr>`).join('')}</tbody></table>
    <p class="note small">${t('Extra payments of {x} IQD or less are ignored.', {x:fmt(OVER_IGNORE)})}</p></details>`));
  const g = h(`<div class="grid cols-2">
    <div class="card"><h2>Resident</h2><dl class="kv">
      <dt>Name</dt><dd class="rtl">${esc(u.resident || '—')}</dd>
      <dt>Phone</dt><dd>${u.phone ? `<a href="tel:${/^\+/.test(u.phone) ? '' : '+964'}${esc(String(u.phone).replace(/^0/, ''))}">${esc(u.phone)}</a>` : '—'}</dd>
      <dt>Owner / tenant</dt><dd>${esc(t(u.ownerTenant || '—'))}${u.single ? ' · ' + t('single') : ''}</dd>
      ${u.owner ? `<dt>${t('Owner (sale list)')}</dt><dd class="rtl">${esc(u.owner)}</dd>` : ''}
      ${u.phoneOld || u.phoneList ? `<dt>${t('Other phone')}</dt><dd>${u.phoneOld ? `<a href="tel:+964${esc(String(u.phoneOld).replace(/^0/, ''))}">${esc(u.phoneOld)}</a> <span class="faint small">${t('older')}</span>` : ''}${u.phoneList ? ` ${esc(u.phoneList)} <span class="faint small">${t('incomplete, from the contact list')}</span>` : ''}</dd>` : ''}
      ${u.gasInfo ? `<dt>${t('Gas card (Zenner)')}</dt><dd>${t('card bought {d}', {d:u.gasInfo.opened})} · ${t('{n} recharges', {n:u.gasInfo.n})}${u.gasInfo.m3 ? ' · ' + t('{m} m³ in total', {m:fmt1(u.gasInfo.m3)}) : ''}<br><span class="small faint">${t('Source: Zenner exports of 9 Dec 2026 · linked by {h} · name in Zenner: {nm}', {h:t(u.gas[0].how || 'name'), nm:esc(u.gas.map(g => g.name).join(', '))})}</span>${u.gasInfo.miss.length ? `<br><span class="small" style="color:var(--bad-text)">${t('Not in the cash book')}: ${esc(u.gasInfo.list(u.gasInfo.miss))}</span>` : ''}</dd>` : ''}
      ${u.movedTo ? `<dt>${t('Moved')}</dt><dd>${t('Moved to {u}', {u:esc(u.movedTo.unit)})} · <span class="small muted">${esc(t(u.movedTo.when))} (${esc(u.movedTo.said)})</span></dd>` : ''}
      ${u.movedFrom ? `<dt>${t('Moved')}</dt><dd>${t('Moved here from {u}', {u:esc(u.movedFrom.unit)})} · <span class="small muted">${esc(t(u.movedFrom.when))} (${esc(u.movedFrom.said)})</span></dd>` : ''}
      ${u.contactCheck ? `<dt>${t('Contact list')}</dt><dd class="small">${esc(u.contactCheck)}</dd>` : ''}
      <dt>Nationality</dt><dd class="rtl">${esc(u.nationality || '—')}</dd>
      <dt>Sold</dt><dd>${esc(t(u.sold || '—'))}</dd><dt>Security clearance (Asayish)</dt><dd>${u.handover ? esc(u.handover) : '—'}${u.dateNote ? `<br><span class="small faint">${esc(u.dateNote)}</span>` : ''}</dd>
      <dt>Lived in?</dt><dd>${esc(t(u.inhabited || '—'))}${u.evidence ? ` <span class="faint small">(${esc(u.evidence)})</span>` : ''}</dd>
      <dt>Service fee from</dt><dd>${u.feeStart || '—'}</dd>
      ${(D.config.family || {})[u.id] ? `<dt>${t('Family members')}</dt><dd class="rtl">${D.config.family[u.id].map(esc).join('، ')}</dd>` : ''}
      <dt>Car stickers</dt><dd>${u.stickers.length ? u.stickers.map(s => `${esc(s.plate || '')} ${esc(s.car || '')}`).join('<br>') : '—'}</dd>
    </dl></div>
    <div class="card"><h2>Issues to check <span class="faint">(${u.issues.length})</span></h2>${u.issues.length ? u.issues.map(x => `<div class="issue ${x.bad ? 'bad' : ''}"><b>${esc(t(x.kind))}:</b> ${esc(x.text)}</div>`).join('') : '<p class="muted">Nothing flagged.</p>'}</div>
  </div>`);
  v.append(g);
  const grid = (title, st, months) => `<div class="card"><div class="card-head"><h2>${title}</h2></div><div class="months">${months.map(m => { const x = st[m];
      const cls = x.status === 'due' ? 'due' : x.status === 'na' || x.status === 'check' || x.status === 'waived' || x.status === 'moved' || x.status === 'forgiven' ? 'na' : 'paid';
      const lab = t({due:'owed', inferred:'paid · month assumed', sheet:'paid · per old sheet', na:'paid, before start', paid:'paid', check:'not marked · to check', waived:'not charged', moved:'not owed · money moved to electricity', credit:'paid · with moved money', told:'paid · per manager', forgiven:'forgiven'}[x.status]) + (x.was && x.days ? ' · ' + t('{n} days only (was {x})', {n:x.days, x:fmt(x.was)}) : '') + (x.nobill ? ' · ' + t('no meter bill on file') : '') + (x.part ? ' · ' + t('{x} paid so far', {x:fmt(x.part)}) : '') + (x.cr ? ' · ' + t('{x} paid with moved money', {x:fmt(x.cr)}) : '');
      return `<div class="mon ${cls}" ${x.status === 'inferred' || x.status === 'sheet' ? 'style="border-style:dashed"' : ''}><b>${mLabel(m)}</b><span>${fmt(x.exp)}</span><i>${lab}${x.est ? ' · ' + t('estimated') + (x.model ? ' (' + t(x.how === 'own' ? '{k} kWh by its own use and season' : '{k} kWh by size and season', {k:fmt(x.kwh)}) + ')' + (x.late ? ' · ' + t('meter installed late') : '') : '') : ''}${x.by.length > 1 ? ' · ' + t('twice?') : ''}</i></div>`; }).join('')}</div></div>`;
  const sm = [...new Set([...u.svcDue, ...Object.keys(u.svc)])].sort(), em = Object.keys(u.el).sort();
  if (sm.length || em.length) v.append(h(`<p class="legend" style="margin-top:14px"><span><i style="background:var(--good)"></i>Paid in cash book</span><span><i style="background:var(--good);opacity:.5"></i>Dashed: paid per the old colour sheet or service list, or month not written on the receipt</span><span><i style="background:var(--bad)"></i>Owed</span></p><div class="grid cols-2">${sm.length ? grid(t('Service fee by month'), u.svc, sm) : ''}${em.length ? grid(t('Electricity by month'), u.el, em) : ''}</div>`));
  if (ME && ME.role === 'admin' && SYNC) {   // forgive a month, or charge only the days left (Rawezh, 16 Dec 2026)
    const opts = sm.filter(m => u.svc[m] && u.svc[m].status === 'due').map(m => ({k:'svc:' + m, what:'svc', m, x:u.svc[m]}))
      .concat(em.filter(m => u.el[m] && u.el[m].status === 'due' && (u.el[m].est || u.el[m].part)).map(m => ({k:'el:' + m, what:'el', m, x:u.el[m]})));
    const mine = ADJ.filter(a => a.unit === u.id);
    const kindTxt = (w, m) => w === 'el' ? (m && u.el[m] && u.el[m].part && !u.el[m].est ? t('Electricity (rest after a part payment)') : t('Electricity (estimate)')) : t('Service fee');
    // gas card evidence for a month: did anyone refill gas then? (Rawezh, 16 Dec 2026: the team checks the gas card when someone says they were not living there)
    const gasIn = m => { const z = (u.gasRech || []).filter(r => r.d.slice(0, 7) === m && r.m3 > 0), c = u.tx.filter(x => x.cat === 'LPG gas & gas card' && (x.date || '').slice(0, 7) === m && +x.inc > 0);
      const opened = (u.gas || []).map(g => g.opened).filter(Boolean).sort()[0];
      const parts = [];
      if (z.length) parts.push(t('Zenner: {n} gas refills in {m} ({q} m³, {d})', {n:z.length, m:mLabel(m), q:fmt1(z.reduce((a, r) => a + r.m3, 0)), d:z.map(r => r.d.slice(8, 10) + '/' + r.d.slice(5, 7)).join(', ')}));
      if (c.length) parts.push(t('Cash book: {n} gas lines in {m}', {n:c.length, m:mLabel(m)}));
      if (!parts.length) parts.push((u.gas || []).length ? t('No gas refill in {m}.', {m:mLabel(m)}) : t('No gas card linked to this apartment.'));
      if (opened) parts.push(t('Gas card opened {d}', {d:opened}));
      return parts.join(' · '); };
    if (opts.length || mine.length) {
      v.append(h(`<div class="card" style="margin-top:14px"><h2>${t('Forgive a month')}</h2>
        ${mine.map((a, i) => `<div class="issue"><b>${kindTxt(a.what)} · ${mLabel(a.month)}</b>: ${a.charge ? t('{n} days charged ({x} IQD)', {n:a.days, x:fmt(a.charge)}) : t('forgiven')} · ${esc(a.why)} · <span class="faint small">${esc(a.by)}, ${esc(atTxt(a.at))}</span> <button class="btn ghost sm" data-undo="${i}" type="button">${t('Undo')}</button></div>`).join('')}
        ${opts.length ? `<form id="fgf" style="display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin-top:8px">
          <label class="small">${t('Month')}<select id="fgM">${opts.map(o => `<option value="${o.k}">${kindTxt(o.what, o.m)} · ${mLabel(o.m)} · ${fmt(o.x.exp)}</option>`).join('')}</select></label>
          <label class="small">${t('Decision')}<select id="fgK"><option value="all">${t('Forgive the whole month')}</option><option value="days">${t('Charge only the days left')}</option></select></label>
          <label class="small" id="fgDL" hidden>${t('Days to charge')}<input type="number" id="fgD" min="1" max="30" style="width:80px"></label>
          <label class="small" style="flex:1;min-width:200px">${t('Reason')}<input id="fgW" autocomplete="off"></label>
          <button class="btn primary sm" type="submit">${t('Save')}</button></form><p class="small" id="fgG"></p><p class="small faint" id="fgX"></p>` : ''}</div>`));
      const f = $('#fgf', v);
      const dim = m => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
      const cur = () => opts.find(o => o.k === $('#fgM', f).value);
      const calc = () => { const o = cur(), n = +$('#fgD', f).value || 0;
        return {o, m:o.m, n, charge:n > 0 && n < dim(o.m) ? Math.round((o.x.first ? o.x.was : o.x.exp) * n / dim(o.m) / 250) * 250 : 0}; };
      const draw = () => { const days = $('#fgK', f).value === 'days'; $('#fgDL', f).hidden = !days; const c = calc();
        $('#fgG', v).textContent = '⛽ ' + gasIn(c.m);
        $('#fgX', v).textContent = !days ? t('{m}: {x} IQD will not be charged.', {m:mLabel(c.m), x:fmt(c.o.x.exp)}) : c.charge ? t('{m}: {n} of {d} days, {x} IQD instead of {y}.', {m:mLabel(c.m), n:c.n, d:dim(c.m), x:fmt(c.charge), y:fmt(c.o.x.exp)}) : ''; };
      const preset = () => {   // first month: days left after about a week to move in
        const m = cur().m, fs = u.handover || u.feeStart || '';
        $('#fgD', f).value = fs.slice(0, 7) === m ? Math.max(0, dim(m) - (+fs.slice(8, 10) + 7) + 1) || '' : ''; };
      if (f) { preset(); draw();
        $('#fgM', f).onchange = () => { preset(); draw(); }; f.addEventListener('input', draw);
        f.onsubmit = async e => { e.preventDefault();
          const why = $('#fgW', f).value.trim(), days = $('#fgK', f).value === 'days', c = calc();
          if (!why) { toast(t('Write the reason, then save.')); $('#fgW', f).focus(); return; }
          if (days && !c.charge) { toast(t('Type the number of days to charge.')); $('#fgD', f).focus(); return; }
          const rec = {kind:'adj', what:c.o.what, unit:u.id, month:c.m, days:days ? c.n : null, charge:days ? c.charge : 0, why, gas:gasIn(c.m), by:ME.name, at:new Date().toISOString()};
          try { await api('POST', 'entries', await encEntry(rec)); await syncNow(); toast(t('Saved')); render(); }
          catch (err) { console.error(err); toast(t('Could not save. Check the connection and try again.')); } }; }
      $$('[data-undo]', v).forEach(b => b.onclick = async () => { const a = mine[+b.dataset.undo];
        try { await api('PATCH', 'entries?id=in.(' + a._rid + ')', {archived:true}); await syncNow(); render(); }
        catch (err) { console.error(err); toast(t('Could not save. Check the connection and try again.')); } });
    }
  }
  // electricity
  if (u.bills.length) {
    v.append(h(`<div class="grid cols-2" style="margin-top:14px"><div class="card flush"><h2>Meter readings</h2><div class="tbl-wrap"><table><thead><tr><th>Month</th><th class="n">Previous</th><th class="n">Current</th><th class="n">kWh</th><th class="n">Bill</th><th>Note</th></tr></thead><tbody>
      ${u.bills.map(b => `<tr><td style="white-space:nowrap">${mLabel(b.month)}${b.online ? ' <span title="' + esc(t('Read on the phone and approved')) + '">📱</span>' : ''}</td><td class="n">${fmt(b.prev)}</td><td class="n">${fmt(b.cur)}</td><td class="n">${fmt(b.kwh)}</td><td class="n">${b.billable ? fmt(b.bill) : `<s class="faint">${fmt(b.bill)}</s>`}</td><td>${b.flags ? `<span class="flag">${esc(b.flags)}</span>` : ''}${b.note ? `<span class="faint small">${esc(t(b.note))}</span>` : ''}</td></tr>`).join('')}
      </tbody></table></div></div><div class="card"><h2>kWh per month</h2><div class="chart-box" style="height:220px"><canvas id="ck" role="img" aria-label="kWh per month"></canvas></div></div></div>`));
    const bb = u.bills.filter(b => b.billable);
    mkChart($('#ck', v), 'bar', {labels:bb.map(b => mShort(b.month)), datasets:[bar(t('kWh'), bb.map(b => b.kwh), css('--s1'))]}, {unit:'kWh'});
  }
  // payments
  const tx = u.tx.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  v.append(h(`<div class="card flush" style="margin-top:14px"><h2>Cash book lines</h2><div class="tbl-wrap"><table><thead><tr><th>Date</th><th>#</th><th>Description</th><th>Category</th><th>Months</th><th class="n">In</th><th class="n">Out</th></tr></thead><tbody>
    ${tx.map(x => `<tr><td>${x.date || '?'}</td><td class="faint">${x.inBook ? esc(x.receipt || '') : x.local ? '<span class="pill info">new</span>' : x.id}</td><td class="wrap rtl">${descCell(x.desc)}${x.note ? `<br><span class="faint small">${esc(x.note)}</span>` : ''}${x.discount ? `<br><span class="pill ok">${t('Discount {x}', {x:fmt(x.discount)})}</span>` : ''}${x.flags ? `<br><span class="flag">${esc(flagTxt(x.flags))}</span>` : ''}</td><td>${esc(t(catLabel(x)))}</td><td>${(x.months || []).map(mShort).join(', ') || (x.allMonths ? t('all months') : '')}</td><td class="n">${x.inc ? fmt(x.inc) : ''}</td><td class="n">${x.exp ? fmt(x.exp) : ''}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">No cash book lines for this apartment.</td></tr>'}
  </tbody></table></div></div>`));
}

/* ---------------- cash book ---------------- */
function ledger(v) {
  const st = S.ledger;
  v.append(h(`<div class="head"><div><h1>Cash book</h1><p>Every line of the daily cash book, cleaned, plus new entries made on the website.</p></div><div class="toolbar" id="tb"></div></div>`));
  const tb = $('#tb', v);
  const q = document.createElement('input'); q.type = 'search'; q.className = 'search'; q.placeholder = 'Search description or apartment'; q.value = st.q; q.setAttribute('aria-label', 'Search cash book');
  const ms = document.createElement('select'); ms.innerHTML = `<option value="all">All months</option>` + M.months.map(m => `<option value="${m}" ${st.month === m ? 'selected' : ''}>${mLabel(m)}</option>`).join('');
  const cats = [...new Set(M.tx.map(t => t.cat))].sort();
  const cs = document.createElement('select'); cs.innerHTML = `<option value="all">All categories</option>` + cats.map(c => `<option value="${esc(c)}" ${st.cat === c ? 'selected' : ''}>${esc(t(c))}</option>`).join('');
  const ds = document.createElement('select'); ds.innerHTML = [['all','In and out'],['in','Money in'],['out','Money out'],['none','No amount']].map(([a, b]) => `<option value="${a}" ${st.dir === a ? 'selected' : ''}>${b}</option>`).join('');
  const fl = h(`<label class="check"><input type="checkbox" ${st.flagged ? 'checked' : ''}> Flagged only</label>`).firstChild;
  const ex = document.createElement('button'); ex.className = 'btn sm'; ex.textContent = 'Download Excel';
  tb.append(q, ms, cs, ds, fl, ex);
  const card = h(`<div class="card flush"><div id="tsum" class="pager" style="justify-content:flex-start;gap:18px"></div><div class="tbl-wrap" id="tw"></div><div class="pager" id="pg"></div></div>`); v.append(card);
  const PAGE = 100;
  let list = [];
  function filt() {
    const s = st.q.trim().toLowerCase();
    list = M.tx.filter(t => (st.month === 'all' || t.month === st.month) && (st.cat === 'all' || t.cat === st.cat)
      && (st.dir === 'all' || (st.dir === 'in' ? t.inc > 0 : st.dir === 'out' ? t.exp > 0 : !t.inc && !t.exp))
      && (!st.flagged || t.flags) && (!s || (t.desc + ' ' + (t.unit || '') + ' ' + (t.note || '') + ' ' + (t.receipt || '')).toLowerCase().includes(s)));
    list.sort((a, b) => { const x = a[st.sort] ?? '', y = b[st.sort] ?? ''; return (x > y ? 1 : x < y ? -1 : 0) * st.sdir || String(a.id).localeCompare(String(b.id), undefined, {numeric:true}) * st.sdir; });
  }
  function draw() {
    const inc = list.reduce((a, t) => a + (t.inc || 0), 0), exp = list.reduce((a, t) => a + (t.exp || 0), 0);
    $('#tsum', v).innerHTML = `<span><b>${t('{n} lines', {n:list.length})}</b></span><span>${t('In')} <b class="num">${fmt(inc)}</b></span><span>${t('Out')} <b class="num">${fmt(exp)}</b></span><span>${t('Net')} <b class="num">${fmt(inc - exp)}</b></span>`;
    const pages = Math.max(1, Math.ceil(list.length / PAGE)); st.page = Math.min(st.page, pages - 1);
    const rows = list.slice(st.page * PAGE, st.page * PAGE + PAGE);
    const th = (k, l, c = '') => `<th data-sort="${k}" class="${c}">${l}${st.sort === k ? `<span class="arr">${st.sdir > 0 ? '▲' : '▼'}</span>` : ''}</th>`;
    $('#tw', v).innerHTML = `<table><thead><tr>${th('id','#')}${th('date','Date')}${th('desc','Description')}${th('cat','Category')}${th('unit','Apt')}<th>Months</th>${th('inc','In','n')}${th('exp','Out','n')}<th>Source</th></tr></thead><tbody>
      ${rows.map(x => `<tr><td class="faint">${x.inBook ? esc(x.receipt || '') : x.local ? '<span class="pill info">new</span>' : x.id}</td><td style="white-space:nowrap">${x.date || '?'}</td><td class="wrap rtl">${descCell(x.desc)}${x.note ? `<br><span class="faint small">${esc(x.note)}</span>` : ''}${x.discount ? `<br><span class="pill ok">${t('Discount {x}', {x:fmt(x.discount)})}</span>` : ''}${x.flags ? `<br><span class="flag">${esc(flagTxt(x.flags))}</span>` : ''}</td><td>${esc(t(catLabel(x)))}</td><td>${x.unit ? (M.units.has(x.unit) ? `<a href="#/unit/${x.unit}">${x.unit}</a>` : x.unit) : ''}</td><td>${(x.months || []).map(mShort).join(', ')}</td><td class="n">${x.inc ? fmt(x.inc) : ''}</td><td class="n">${x.exp ? fmt(x.exp) : ''}</td><td class="faint small">${x.local ? t('website') + (x.by ? ' · ' + esc(x.by) : '') : `${esc(x.sheet)} r${x.row}`}</td></tr>`).join('') || '<tr><td colspan="9" class="empty">No lines match.</td></tr>'}
    </tbody></table>`;
    $('#pg', v).innerHTML = pages > 1 ? `<button class="btn sm" ${st.page ? '' : 'disabled'} data-p="-1">${t('Previous page')}</button><span>${t('Page {a} of {b}', {a:st.page + 1, b:pages})}</span><button class="btn sm" ${st.page < pages - 1 ? '' : 'disabled'} data-p="1">Next</button>` : '';
    $$('#pg button', v).forEach(b => b.onclick = () => { st.page += +b.dataset.p; draw(); card.scrollIntoView({block:'start'}); });
    $$('th[data-sort]', v).forEach(th => th.onclick = () => { const k = th.dataset.sort; if (st.sort === k) st.sdir *= -1; else { st.sort = k; st.sdir = ['inc','exp','date'].includes(k) ? -1 : 1; } filt(); draw(); });
  }
  const upd = () => { st.page = 0; filt(); draw(); };
  q.oninput = () => { st.q = q.value; upd(); };
  ms.onchange = () => { st.month = ms.value; upd(); }; cs.onchange = () => { st.cat = cs.value; upd(); }; ds.onchange = () => { st.dir = ds.value; upd(); };
  fl.querySelector('input').onchange = e => { st.flagged = e.target.checked; upd(); };
  ex.onclick = () => xlsx(list.map(t => ({'#':t.local ? 'new' : t.id, Date:t.date, Description:t.desc, Note:t.note, Category:t.cat, Apartment:t.unit, Months:(t.months || []).map(mShort).join(','), In:t.inc || null, Out:t.exp || null, Receipt:t.receipt, Flags:t.flags, Source:t.local ? 'this device' : `${t.sheet} row ${t.row}`})), 'cash-book.xlsx', 'Cash book');
  filt(); draw();
}
function xlsx(rows, name, sheet) {
  if (!window.XLSX) { toast('Excel library still loading. Try again in a moment.'); return; }
  const wb = XLSX.utils.book_new(); const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, sheet); XLSX.writeFile(wb, name);
}

/* ---------------- new entry ---------------- */
function entry(v, preUnit) {
  const cats = [...new Set([...D.transactions.map(t => t.cat), 'HD Box', 'Entrance smart card'])].filter(c => !/carry-over/.test(c)).sort();
  const unitIds = M.unitList.filter(u => u.sold !== 'Admin floor').map(u => u.id);
  const BZ = (D.biz || []).length ? bizModel().list : [];
  const dm = mRange('2026-08', addM(todayISO().slice(0,7), 2));
  v.append(h(`<div class="head"><div><h1>New entry</h1><p>${t('Type each receipt as it happens; it is counted straight away.')} ${SYNC ? t('Entries are encrypted and saved online, so every device sees them.') : t('Entries live only in this browser. Download them before you leave.')}</p></div><div class="toolbar">${syncPill()}</div></div>
  <div class="grid cols-2" style="align-items:start">
  <form class="card form" id="ef" novalidate>
    <div class="field full"><div id="dirSeg" class="dirpick" role="group" aria-label="Type"></div></div>
    <div class="field"><label for="fDate">${t('Date paid')}</label><div class="date-row"><input id="fDate" type="date" required value="${todayISO()}" max="${todayISO()}"><button type="button" class="btn sm" id="dToday">${t('Today')}</button><button type="button" class="btn sm" id="dYest">${t('Yesterday')}</button></div><div class="small" id="dNote"></div></div>
    <div class="field"><label for="fCat">Category</label><select id="fCat" required>${cats.map(c => `<option value="${esc(c)}" ${c === 'Service fee' ? 'selected' : ''}>${esc(t(c))}</option>`).join('')}</select></div>
    <div class="field" id="aptField"><label for="fUnit">Apartment</label><input id="fUnit" list="unitList" autocomplete="off" placeholder="e.g. B1004" value="${esc(preUnit || '')}"><datalist id="unitList">${unitIds.map(i => `<option value="${i}">`).join('')}${BZ.map(b => `<option value="${esc(bizName(b))}" label="${esc(t('Business area'))}">`).join('')}</datalist><small id="unitInfo"></small></div>
    <div class="field" id="itemField" hidden><label for="fItem">Item</label><select id="fItem"></select></div>
    <div class="field" id="qtyField" hidden><label for="fQty" id="fQtyLab">Quantity</label><input id="fQty" inputmode="decimal" autocomplete="off" value="1"></div>
    <div class="field"><label for="fAmt">Amount (IQD)</label><input id="fAmt" inputmode="numeric" required placeholder="0" autocomplete="off"><small id="amtHint"></small></div>
    <div class="field full" id="bizField" hidden><label>${t('Electricity bills paid for')}</label><div class="chips" id="fBiz"></div><small>${t('Tick every bill this payment covers. Bills already paid are crossed out.')}</small></div>
    <div class="field full" id="monField"><label>Months paid for</label><div class="chips" id="fMonths"></div><small>Tick every month this payment covers. Months already paid are crossed out.</small></div>
    <div class="field"><label for="fRec">Receipt no.</label><input id="fRec" autocomplete="off"></div>
    <div class="field"><label for="fPay">Paid by</label><select id="fPay"><option value="Cash">Cash</option><option value="FIB">FIB</option><option value="Other transfer">Other transfer</option>${ME && ME.role === 'admin' ? '<option value="USD">Dollars ($)</option>' : ''}</select></div>
    <div class="field" id="usdField" hidden><label for="fUsd">${t('Dollar amount ($)')}</label><input id="fUsd" inputmode="decimal" autocomplete="off" placeholder="0"><small>${t('Real dollar bills. Write the IQD value in Amount for the books.')}</small></div>
    <div class="field full"><label for="fWho" id="fWhoLab">Received from</label><input id="fWho" autocomplete="off" placeholder="Name for the printed receipt"></div>
    <div class="field full"><label for="fDesc">Description</label><input id="fDesc" autocomplete="off" placeholder="Filled in for you; edit if needed"></div>
    <div class="field full"><label for="fNote">Note</label><input id="fNote" autocomplete="off" placeholder="Why the amount differs, who paid, etc."></div>
    <div class="msgs full" id="fMsgs" aria-live="polite"></div>
    <div class="full toolbar"><button class="btn primary save" type="submit" id="fSave">Save entry</button><button class="btn" type="reset">Clear</button></div>
  </form>
  <div class="card flush"><div class="card-head" style="padding:14px 16px 0"><h2>${SYNC ? 'Not yet in the cash book' : 'Saved on this device'}</h2><div class="toolbar"><button class="btn sm" id="exBtn">Download for cash book</button><label class="btn sm" for="imFile">Load saved file</label><input type="file" id="imFile" accept=".xlsx" hidden><button class="btn sm danger" id="clrBtn">Clear after copying</button></div></div><div class="tbl-wrap" id="pend"></div></div>
  </div>`));
  let dir = 'In';
  const dirSeg = $('#dirSeg', v);
  const ICON_IN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 3h2v10.2l3.6-3.6 1.4 1.4-6 6-6-6 1.4-1.4 3.6 3.6zM4 19h16v2H4z"/></svg>';
  const ICON_OUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 17h-2V6.8l-3.6 3.6L6 9l6-6 6 6-1.4 1.4L13 6.8zM4 19h16v2H4z"/></svg>';
  const drawSeg = () => {
    dirSeg.innerHTML = `<button type="button" class="in ${dir === 'In' ? 'on' : ''}" data-d="In" aria-pressed="${dir === 'In'}">${ICON_IN}<span>${t('Money in')}<small>${t('We receive money')}</small></span></button>`
      + `<button type="button" class="out ${dir === 'Out' ? 'on' : ''}" data-d="Out" aria-pressed="${dir === 'Out'}">${ICON_OUT}<span>${t('Money out')}<small>${t('We pay money')}</small></span></button>`;
    $$('button', dirSeg).forEach(b => b.onclick = () => { dir = b.dataset.d; drawSeg(); update(); });
    const ef = $('#ef', v); ef.classList.toggle('dir-in', dir === 'In'); ef.classList.toggle('dir-out', dir === 'Out');
    const sv = $('#fSave', v); if (sv) sv.innerHTML = (dir === 'In' ? ICON_IN : ICON_OUT) + t(dir === 'In' ? 'Save money in' : 'Save money out');
  };
  drawSeg();
  const f = id => $('#' + id, v);
  function selMonths() { return $$('#fMonths input:checked', v).map(i => i.value); }
  function drawMonths() {
    const u = M.units.get(f('fUnit').value.trim().toUpperCase());
    const cat = f('fCat').value, keep = new Set(selMonths());
    const isEl = cat === 'Electricity';
    const paid = m => { if (!u) return false; if (cat === 'Service fee') return u.svc[m] && u.svc[m].status !== 'due'; if (isEl && u.el[m]) return u.el[m].status !== 'due'; return u.tx.some(t => t.cat === cat && (t.months || []).includes(m)); };
    const list = isEl ? ['old', ...(u ? Object.keys(u.el).filter(k => k !== 'old').sort() : [])] : dm;
    const amtOf = m => isEl && u && u.el[m] ? `<small class="chip-amt">${fmt(u.el[m].exp)}</small>` : '';
    f('fMonths').innerHTML = list.map(m => `<label class="${paid(m) ? 'paid' : ''} ${m === 'old' ? 'old' : ''}" title="${paid(m) ? 'already paid' : ''}"><input type="checkbox" value="${m}" ${keep.has(m) ? 'checked' : ''}>${mLabel(m)}${amtOf(m)}</label>`).join('')
      + (isEl && u && u.elecUnpaidMonths.length ? `<button type="button" class="btn sm" id="allUnpaid">${t('Tick all unpaid bills')}</button>` : '')
      + (isEl && !u ? `<small class="faint">${t('Enter the apartment to see its meter bills.')}</small>` : '');
    const au = f('allUnpaid'); if (au) au.onclick = () => { $$('#fMonths input', v).forEach(i => { if (u.elecUnpaidMonths.includes(i.value) ) i.checked = true; }); update(); };
  }
  const bizOf = () => M.units.get(f('fUnit').value.trim().toUpperCase()) ? null : bizFind(f('fUnit').value, BZ);
  const bizSel = () => $$('#fBiz input:checked', v).map(i => i.value);
  function drawBiz(b) {
    const keep = new Set(bizSel());
    f('fBiz').innerHTML = b.rows.filter(r => r.bill > 0).map(r => { const pd = r.paid || (r.paidBy || []).length;
      return `<label class="${pd ? 'paid' : ''}"><input type="checkbox" value="${esc(r.sheet)}" ${keep.has(r.sheet) ? 'checked' : ''}>${esc(r.fromD || '?')} → ${esc(r.toD || '?')}<small class="chip-amt">${fmt(r.bill)}</small></label>`; }).join('');
  }
  let lastBiz = null;
  function update() {
    const bz = dir === 'In' ? bizOf() : null;
    if (bz && bz !== lastBiz) f('fCat').value = BIZ_CAT;   // a business shop pays its electricity under the business category
    if (bz !== lastBiz) f('fBiz').innerHTML = ''; lastBiz = bz;
    f('bizField').hidden = !(bz && f('fCat').value === BIZ_CAT); if (!f('bizField').hidden) drawBiz(bz);
    const cat = f('fCat').value, uid = f('fUnit').value.trim().toUpperCase(), u = M.units.get(uid);
    const needsUnit = dir === 'In' && UNIT_CATS.includes(cat);
    f('monField').hidden = !(dir === 'In' && (cat === 'Service fee' || cat === 'Electricity'));
    f('fWhoLab').textContent = t(dir === 'In' ? 'Received from' : 'Paid to');
    if (!f('fWho').dataset.touched) f('fWho').value = dir === 'In' && u && u.resident ? u.resident : bz ? bz.owner || '' : '';
    f('aptField').querySelector('label').textContent = t(needsUnit ? 'Apartment or shop' : 'Apartment or shop (optional)');
    f('unitInfo').innerHTML = bz ? `${t('Business area')} · <b>${esc(bz.owner || '—')}</b> · ${t('shop')} ${esc([...bz.shops].join(', '))}${bz.owed > 0 ? ' · ' + t('{x} electricity not marked paid', {x:fmt(bz.owed)}) : ''}` : u ? `<span class="rtl">${esc(u.resident || t('no resident on file'))}</span>${u.billable ? ' · ' + t('owes {x} service', {x:fmt(u.svcOwed)}) : ''}${u.elecBal > 0 ? ' · ' + t('{x} electricity', {x:fmt(u.elecBal)}) : ''}` : uid ? `<span style="color:var(--bad-text)">${t('Not a known apartment')}</span>` : '';
    const ms = selMonths();
    let hint = '';
    // price-list items: sticker, LPG per m³, HD box
    const items = Object.entries(PRICES).filter(([, x]) => x.cat === cat);
    f('itemField').hidden = !items.length;
    if (items.length) {
      const keepItem = f('fItem').dataset.cat === cat ? f('fItem').value : items[0][0]; f('fItem').dataset.cat = cat;
      const opts = items.map(([k, x]) => [k, t(x.label) + ' · ' + (x.base ? fmt(priceOn(x.base, f('fDate').value)) + ' + ' + fmt(priceOn(x.per, f('fDate').value)) + '/' + t('m³') : fmt(priceOn(k, f('fDate').value))) + ' ' + t('IQD')]).concat(['HD Box', 'Car sticker', 'EV charging card', 'Entrance smart card'].includes(cat) ? [] : [['', t('Other (card, etc.)')]]);
      f('fItem').innerHTML = opts.map(([k, l]) => `<option value="${k}" ${k === keepItem ? 'selected' : ''}>${esc(l)}</option>`).join('');
    }
    const item = items.length && f('fItem').value ? f('fItem').value : null, bs = bz && !f('bizField').hidden ? bizSel() : [];
    f('qtyField').hidden = !item;
    if (item) f('fQtyLab').textContent = t('How many?') + ' (' + t(PRICES[item].unit) + ')';
    if (item) {
      const qty = +String(f('fQty').value).replace(',', '.') || 0, price = priceOn(item, f('fDate').value), exp = itemTotal(item, qty, f('fDate').value);
      hint = (PRICES[item].base ? fmt(priceOn(PRICES[item].base, f('fDate').value)) + ' + ' : '') + t('{q} × {p} = {x} IQD', {q:qty, p:fmt(price), x:fmt(exp)});
      f('fAmt').dataset.exp = exp || '';
      if (!f('fAmt').dataset.touched && exp) f('fAmt').value = exp;
    } else if (bs.length) {
      const exp = bz.rows.filter(r => bs.includes(r.sheet)).reduce((a, r) => a + (r.bill || 0), 0);
      hint = t('Bills ticked: {x} IQD', {x:fmt(exp)}); f('fAmt').dataset.exp = exp;
    } else
    if (u && cat === 'Service fee' && ms.length) {
      const exp = ms.reduce((a, m) => a + Math.round(u.fee * (1 - discOf(u.building, m))), 0);
      hint = t('Table amount for {m}: {x} IQD', {m:ms.map(mShort).join(', '), x:fmt(exp)});
      f('fAmt').dataset.exp = exp;
    } else if (u && cat === 'Electricity' && ms.some(m => u.el[m])) {
      const exp = ms.filter(m => u.el[m]).reduce((a, m) => a + u.el[m].exp, 0);
      hint = t('Meter bills ticked: {x} IQD', {x:fmt(exp)}) + (ms.includes('old') && !u.el.old ? ' + ' + t('old debt') : '');
      f('fAmt').dataset.exp = ms.includes('old') && !u.el.old ? '' : exp;
    } else if (u && cat === 'Electricity' && u.elecBal > 0) { hint = t('Electricity owed: {x} IQD', {x:fmt(u.elecBal)}); f('fAmt').dataset.exp = ''; }
    else f('fAmt').dataset.exp = '';
    f('amtHint').textContent = hint;
    if (!f('fDesc').dataset.touched) {
      const short = item ? PRICES[item].ku(+String(f('fQty').value).replace(',', '.') || 1) : {'Service fee':'خزمەتگوزاری', 'Electricity':'کارەبا', 'LPG gas & gas card':'LPG', 'Car sticker':'ستیکەری ئۆتۆمبێل', 'EV charging card':'کارتی شەحنی ئۆتۆمبێل', 'Entrance smart card':'کارتی زیرەکی چوونەژوورەوە'}[cat] || KU(cat);
      f('fDesc').value = bz ? `کارەبای ${bz.owner || ''} (شۆپ ${[...bz.shops].join(', ')})${bs.length ? ' ' + bz.rows.filter(r => bs.includes(r.sheet)).map(r => (r.fromD || '?') + ' → ' + (r.toD || '?')).join(' + ') : ''}`
        : dir === 'In' ? `${short}${!f('monField').hidden && ms.length ? ' مانگی ' + ms.map(m => m === 'old' ? 'قەرزی کۆن' : kd(+m.slice(5))).join('+') : ''}${uid ? ' بۆ ' + uid : ''}` : '';
    }
    drawMonths(); validate(false);
  }
  function validate(strict) {
    const out = [], cat = f('fCat').value, uid = f('fUnit').value.trim().toUpperCase(), u = M.units.get(uid);
    const amt = +String(f('fAmt').value).replace(/[,\s]/g, '');
    const ms = selMonths();
    if (strict && !(amt > 0)) out.push(['bad', t('Enter an amount greater than zero.'), 'block']);
    if (amt && amt % 250) out.push(['warn', t('Amount is not a multiple of 250 IQD. Check for a typo.')]);
    if (amt > 5e6) out.push(['warn', t('That is {x} IQD. Check the number of zeros.', {x:fmt(amt)})]);
    const bz = dir === 'In' ? bizOf() : null;
    if (bz && !f('bizField').hidden && !bizSel().length) out.push([strict ? 'bad' : 'warn', t('Tick the bill(s) this payment covers.'), 'block']);
    if (bz && !f('bizField').hidden) { const dupB = bz.rows.filter(r => bizSel().includes(r.sheet) && (r.paid || (r.paidBy || []).length));
      if (dupB.length) out.push(['bad', t('{u} already paid the bill for {m}. Check before saving: this would be a double payment.', {u:bz.owner, m:dupB.map(r => r.fromD + ' → ' + r.toD).join(', ')}), 'dup']); }
    if (dir === 'In' && UNIT_CATS.includes(cat) && !u && !bz) out.push([strict ? 'bad' : 'warn', uid ? t('{u} is not a known apartment.', {u:uid}) : t('Enter the apartment: income for this category must name one.'), 'block']);
    if (!f('monField').hidden && !ms.length) out.push([strict ? 'bad' : 'warn', t('Tick the month(s) this payment covers.'), 'block']);
    if (u && ms.length) {
      const dup = ms.filter(m => cat === 'Service fee' ? u.svc[m] && u.svc[m].status !== 'due' : u.tx.some(t => t.cat === cat && (t.months || []).includes(m)));
      if (dup.length) out.push(['bad', t('{u} already paid {c} for {m}. Check before saving: this would be a double payment.', {u:u.id, c:t(cat), m:dup.map(mLabel).join(', ')}), 'dup']);
    }
    const exp = +f('fAmt').dataset.exp;
    if (exp && amt) {
      if (amt > exp && amt - exp <= OVER_IGNORE) out.push(['info', t('{x} IQD more than the fee table. This small amount is ignored.', {x:fmt(amt - exp)})]);
      else if (amt > exp) out.push(['warn', t('{x} IQD more than the fee table. It will be kept as a credit for this apartment.', {x:fmt(amt - exp)})]);
      else if (amt < exp && exp - amt <= WRITE_OFF_MAX) out.push(['info', t('{x} IQD short. This small remainder is written off (not counted as debt) and shown on the apartment page.', {x:fmt(exp - amt)}), 'wo']);
      else if (amt < exp && cat === 'Electricity') out.push(['warn', t('{x} IQD less than the bills. The rest stays owed (part payment). If the team gave a discount, record it on the apartment page with "Forgive a month".', {x:fmt(exp - amt)})]);
      else if (amt < exp) out.push(['warn', t('Lower than the table by {x} IQD. That is fine for a discount or part month: write the reason in the note.', {x:fmt(exp - amt)})]);
      else out.push(['good', t('Matches the fee table.')]);
    }
    const rec = f('fRec').value.trim();
    const same = rec && M.tx.find(t => t.receipt && String(t.receipt) === rec && (t.unit || null) === (u ? u.id : (uid || null)) && t.cat === cat && (+(dir === 'In' ? t.inc : t.exp) || 0) === amt);
    if (same) out.push(['bad', t('This payment is already saved: receipt {r}, {u}, {x} IQD, on {d}. It will not be saved twice.', {r:rec, u:same.unit || '', x:fmt(amt), d:same.date}), 'block']);
    else if (rec && M.tx.some(t => t.receipt && String(t.receipt) === rec)) out.push(['bad', t('Receipt no. {r} is already in the cash book.', {r:rec}), 'rec']);
    if (u && !f('itemField').hidden && f('fItem').value === 'gasCard' && u.tx.some(x => x.cat === 'LPG gas & gas card' && /card|kart|karty|karti/i.test(x.desc || '')))
      out.push(['info', t('{u} already bought a gas card. If it was lost, the replacement price is 20,000 IQD.', {u:u.id})]);
    if (u && u.vip && cat === 'Service fee') out.push(['warn', t('{u} is marked VIP (no service fee).', {u:u.id})]);
    if (u && !u.lived && u.sold !== 'Yes') out.push(['warn', t('{u} is not on the sales list. Check the apartment number.', {u:u.id})]);
    f('fMsgs').innerHTML = out.map(([c, t]) => `<div class="msg ${c}">${esc(t)}</div>`).join('');
    const writeOff = out.some(o => o[2] === 'wo') ? exp - amt : 0;
    return {bz, writeOff, ok:!out.some(o => o[0] === 'bad' && o[2] === 'block'), warns:out.filter(o => o[0] !== 'good').map(o => o[1]), serious:out.filter(o => ['dup','high','rec'].includes(o[2])).map(o => o[1]), amt, u, uid, ms, cat};
  }
  ['fCat','fUnit','fAmt','fRec','fQty','fItem','fDate'].forEach(id => f(id).addEventListener('input', update));
  const dNote = () => { const d = f('fDate').value; f('dNote').innerHTML = d && d !== todayISO() ? `<span class="pill warn">${t('Earlier date: counted on {d} in Reports', {d:esc(d)})}</span>` : ''; };
  f('dToday').onclick = () => { f('fDate').value = todayISO(); dNote(); update(); };
  f('dYest').onclick = () => { f('fDate').value = iqDay(Date.now() - 864e5); dNote(); update(); };
  f('fDate').addEventListener('input', dNote); f('fDate').addEventListener('change', dNote);
  f('fAmt').addEventListener('input', () => { f('fAmt').dataset.touched = '1'; });
  f('fPay').addEventListener('change', () => { f('usdField').hidden = f('fPay').value !== 'USD'; });
  f('fMonths').addEventListener('change', update);
  f('fBiz').addEventListener('change', update);
  f('fDesc').addEventListener('input', () => f('fDesc').dataset.touched = '1');
  f('fWho').addEventListener('input', () => f('fWho').dataset.touched = '1');
  f('ef').addEventListener('reset', () => setTimeout(() => { f('usdField').hidden = true; delete f('fDesc').dataset.touched; delete f('fWho').dataset.touched; delete f('fAmt').dataset.touched; f('fQty').value = '1'; f('fDate').value = todayISO(); dNote(); update(); }));
  f('ef').addEventListener('submit', async e => {
    e.preventDefault();
    const r = validate(true);
    if (!r.ok) { toast('Fix the red messages first.'); return; }
    if (f('fPay').value === 'USD' && !(+String(f('fUsd').value).replace(',', '.') > 0)) { toast(t('Write the dollar amount.')); f('fUsd').focus(); return; }
    const serious = r.serious;
    if (serious.length && !f('fNote').value.trim()) { toast('Write a note explaining the red warning, then save.'); f('fNote').focus(); return; }
    const sv = f('fSave'); if (sv.disabled) return; sv.disabled = true; setTimeout(() => { sv.disabled = false; }, 1500);
    const recNo = f('fRec').value.trim() || await nextReceiptNo();
    const all = entries();
    all.push({date:f('fDate').value, cat:r.cat, dir, inc:dir === 'In' ? r.amt : 0, exp:dir === 'Out' ? r.amt : 0, unit:r.u ? r.u.id : r.bz ? null : (r.uid || null), biz:r.bz ? r.bz.key : null, bizSheets:r.bz && !f('bizField').hidden ? bizSel() : null,
      months:f('monField').hidden ? [] : r.ms, desc:f('fDesc').value.trim() || r.cat, note:[f('fNote').value.trim(), f('fPay').value !== 'Cash' ? 'paid by ' + f('fPay').value : ''].filter(Boolean).join(' · ') || null, usd:f('fPay').value === 'USD' ? +String(f('fUsd').value).replace(',', '.') || null : null,
      item:f('itemField').hidden ? null : (f('fItem').value || null), qty:f('qtyField').hidden ? null : +String(f('fQty').value).replace(',', '.') || null, receipt:recNo || null, writeOff:r.writeOff || null, party:f('fWho').value.trim() || null, warn:serious.join(' ') || null, by:ME ? ME.name : null, saved:new Date().toISOString(), cid:crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)});
    const saved = all[all.length - 1];
    saveEntries(all); build(); updateBadges(); f('ef').reset(); drawPend();
    setTimeout(() => {
      f('fMsgs').innerHTML = `<div class="msg good" style="display:flex;align-items:center;justify-content:space-between;gap:10px">${t('Saved')}<button class="btn primary sm" type="button" id="printLast">🖨 ${t('Print receipt')}${saved.receipt ? ' · ' + esc(saved.receipt) : ''}</button></div>`;
      f('printLast').onclick = () => printInvoice(saved);
    }, 30);
  });
  function drawPend() {
    const all = pending();
    f('pend').innerHTML = all.length ? `<table><thead><tr><th>Date</th><th>Apt</th><th>Description</th><th>By</th><th class="n">In</th><th class="n">Out</th><th></th></tr></thead><tbody>
      ${all.map((e, i) => `<tr class="${e.inc ? 'row-in' : 'row-out'}"><td style="white-space:nowrap">${e.inc ? '<span class="dir-dot in">↓</span>' : '<span class="dir-dot out">↑</span>'} ${e.date}</td><td>${e.unit || ''}</td><td class="wrap rtl">${descCell(e.desc)}${e.note ? `<br><span class="faint small">${esc(/^(Sent in chat|لە چات نێردرا|أُرسل في المحادثة)$/.test(e.note) ? t('Recorded by the manager') : e.note)}</span>` : ''}${e.warn ? `<br><span class="flag">${esc(e.warn)}</span>` : ''}</td><td><span class="pill info">${esc(e.by || '?')}</span></td><td class="n">${e.inc ? fmt(e.inc) : ''}</td><td class="n">${e.exp ? fmt(e.exp) : ''}</td><td style="white-space:nowrap"><button class="btn ghost sm" data-print="${i}" type="button" title="${t('Print receipt')}" aria-label="${t('Print receipt')}">🖨</button>${ME && (ME.role === 'admin' || ME.name === e.by) ? `<button class="btn ghost sm danger" data-del="${i}" aria-label="Delete entry">✕</button>` : ''}</td></tr>`).join('')}
      </tbody><tfoot><tr><td colspan="4">${t('{n} entries', {n:all.length})}</td><td class="n">${fmt(all.reduce((a, e) => a + e.inc, 0))}</td><td class="n">${fmt(all.reduce((a, e) => a + e.exp, 0))}</td><td></td></tr></tfoot></table>` : '<div class="empty">Nothing saved yet.</div>';
    // act on the exact entry that was drawn, not its row position: the list can change under the user after a sync (25 Dec 2026)
    $$('[data-print]', v).forEach(b => b.onclick = () => { const e = all[+b.dataset.print]; if (e && ENTRIES.includes(e)) printInvoice(e); else drawPend(); });
    $$('[data-del]', v).forEach(b => b.onclick = () => { const e = all[+b.dataset.del];
      if (!e || !ENTRIES.includes(e)) { drawPend(); return; }
      if (ME.role !== 'admin' && e.by && e.by !== ME.name) { alert(t('Only {u} or the manager can delete this entry.', {u:e.by})); return; }
      if (!confirm(t('Delete this entry? {d} · {u} · {x} IQD · receipt {r}', {d:e.date, u:e.unit || '', x:fmt(e.inc || e.exp), r:e.receipt || '-'}))) return;
      saveEntries(ENTRIES.filter(x => x !== e)); build(); drawPend(); });
  }
  f('exBtn').onclick = () => { const all = pending(); if (!all.length) return toast('Nothing to download.');
    xlsx(all.map((e, i) => ({'ORD#':i + 1, Item:e.desc, Date:e.date, 'Inv#':e.receipt, 'Apt#':e.unit, Category:e.cat, Months:(e.months || []).map(m => m === 'old' ? 'old' : +m.slice(5)).join(','), 'Cash in':e.inc || null, 'Cash out':e.exp || null, Note:e.note, Warning:e.warn, By:e.by})), `entries-${todayISO()}.xlsx`, 'Entries'); };
  f('imFile').onchange = async e => {
    const file = e.target.files[0]; if (!file || !window.XLSX) return;
    try {
      const wb = XLSX.read(await file.arrayBuffer()); const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
      const have = new Set(entries().map(x => [x.date, x.unit, x.inc, x.exp, x.desc].join('|')));
      const add = rows.filter(r => r.Date && r.Item).map(r => ({date:String(r.Date).slice(0,10), cat:r.Category || 'Other (check)', dir:r['Cash out'] ? 'Out' : 'In', inc:+r['Cash in'] || 0, exp:+r['Cash out'] || 0,
        unit:r['Apt#'] || null, months:String(r.Months || '').split(',').filter(Boolean).map(m => m === 'old' ? 'old' : nearYM(+m, String(r.Date).slice(0,10))), desc:r.Item, note:r.Note || null, receipt:r['Inv#'] ? String(r['Inv#']) : null, warn:r.Warning || null, by:r.By || (ME && ME.name), saved:new Date().toISOString()}))
        .filter(x => !have.has([x.date, x.unit, x.inc, x.exp, x.desc].join('|')));
      saveEntries(entries().concat(add)); build(); drawPend(); toast(t('Loaded {n} entries', {n:add.length}));
    } catch (err) { console.error(err); toast('Could not read that file. Use one downloaded from this page.'); }
    e.target.value = '';
  };
  async function markCopied() {
    const ids = [...new Set(pending().flatMap(eKeys))]; if (!ids.length) return;
    if (SYNC && EKEY) await api('POST', 'entries', await encEntry({kind:'copied', ids, by:ME ? ME.name : null, at:new Date().toISOString()}));
    ids.forEach(k => COPIED.add(k)); store.set('st_copied', [...COPIED]);
  }
  f('clrBtn').onclick = async () => { if (!pending().length) return; if (f('clrBtn').dataset.sure) { try { await markCopied(); } catch (err) { console.error(err); toast(t('Could not save. Check the connection and try again.')); return; } updateBadges(); drawPend(); delete f('clrBtn').dataset.sure; f('clrBtn').textContent = 'Clear after copying'; toast('Cleared'); } else { f('clrBtn').dataset.sure = 1; f('clrBtn').textContent = 'Tap again to clear'; setTimeout(() => { delete f('clrBtn').dataset.sure; f('clrBtn').textContent = 'Clear after copying'; }, 3000); } };
  update(); drawPend();
}

/* ---------------- issues ---------------- */
function issues(v) {
  v.append(h(`<div class="head"><div><h1>Issues</h1><p>Every place the numbers disagree. Money is sensitive, so nothing here is silently corrected.</p></div></div>`));
  const sec = (title, n, body, open, tone = 'warn') => `<details class="sec" ${open ? 'open' : ''}><summary>${title}<span class="pill ${tone}">${n}</span></summary><div class="body">${body}</div></details>`;
  const tbl = (head, rows) => `<div class="tbl-wrap"><table><thead><tr>${head.map(x => `<th class="${/IQD|Diff|Paid|Table|kWh|Bill/.test(x) ? 'n' : ''}">${x}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="empty">None.</td></tr>`}</tbody></table></div>`;
  const ua = id => id && M.units.has(id) ? `<a href="#/unit/${id}">${id}</a>` : esc(id || '');
  const dbl = M.unitList.flatMap(u => u.doublePaid.map(p => ({u, ...p})));
  const fc = M.unitList.flatMap(u => u.feeDiffs).sort((a, b) => b.diff - a.diff);
  const mf = D.meter.filter(b => b.flags);
  const cc = D.colour.filter(c => c.check);
  const tf = M.tx.filter(t => t.flags && !t.local);
  let html = '';
  html += sec('Service fee paid twice for the same month', dbl.length, `<p class="note">Two cash-book lines name the same month for the same apartment. Could be a double charge, or a typo in the month.</p>` + tbl(['Apartment','Month','Line A','Line B'], dbl.map(d => `<tr><td>${ua(d.u.id)}</td><td>${mLabel(d.m)}</td><td>${lineTxt(d.a)}</td><td>${lineTxt(d.b)}</td></tr>`)), dbl.length > 0, dbl.length ? 'bad' : 'good');
  html += sec('Service amounts that differ from the fee table', fc.length, `<p class="note">${t('Each service payment compared with what the site charges for the months it paid, after discounts and the first-month days, plus any LPG or sticker named on the same line. Remainders of 1,000 or less are written off and not listed.')}</p>` + tbl(['Apartment','Date','Receipt','Paid','Site charges','Diff','Made of','Cash book text'], fc.map(f => `<tr><td>${ua(f.unit)}</td><td style="white-space:nowrap">${f.tx.date || '?'}</td><td class="faint">${esc(String(f.tx.receipt || f.tx.id))}</td><td class="n">${fmt(f.paid)}</td><td class="n">${fmt(f.exp)}</td><td class="n"><span class="pill ${f.diff > 0 && !f.credit ? 'bad' : 'warn'}">${f.diff > 0 ? '+' : ''}${fmt(f.diff)}</span>${f.credit ? ' <span class="faint small">' + t('credit') + '</span>' : ''}</td><td class="small">${esc(f.parts.join(' + '))}</td><td class="wrap rtl">${descCell(f.tx.desc)}</td></tr>`)), true);
  html += sec('Meter readings with problems', mf.length, `<p class="note">Struck-out bills are not charged until the meter is checked.</p>` + tbl(['Apartment','Month','Previous','Current','kWh','Bill','Problem'], mf.map(b => `<tr><td>${ua(b.unit)}</td><td>${mLabel(b.month)}</td><td class="n">${fmt(b.prev)}</td><td class="n">${fmt(b.cur)}</td><td class="n">${fmt(b.kwh)}</td><td class="n">${b.billable ? fmt(b.bill) : `<s class="faint">${fmt(b.bill)}</s>`}</td><td>${esc(b.flags)}</td></tr>`)), false);
  html += sec('Old colour sheet disagrees with the cash book (Building B)', cc.length, `<p class="note">The cash book wins unless a receipt says otherwise.</p>` + tbl(['Apartment','What to check'], cc.map(c => `<tr><td>${ua(c.unit)}</td><td>${esc(c.check).replace(/ \| /g, '<br>')}</td></tr>`)), false);
  html += sec('Cash book lines flagged', tf.length, tbl(['#','Date','Description','Apt','In','Out','Flag'], tf.map(t => `<tr><td class="faint">${t.id}</td><td style="white-space:nowrap">${t.date || '?'}</td><td class="wrap rtl">${descCell(t.desc)}</td><td>${ua(t.unit)}</td><td class="n">${t.inc ? fmt(t.inc) : ''}</td><td class="n">${t.exp ? fmt(t.exp) : ''}</td><td><span class="flag">${esc(flagTxt(t.flags))}</span></td></tr>`)), false);
  const nop = M.unitList.filter(u => u.lived && !u.phone);
  html += sec('Lived in but no resident name or phone', nop.length, tbl(['Apartment','Why we think it is lived in'], nop.map(u => `<tr><td>${ua(u.id)}</td><td>${esc(u.evidence || '')}</td></tr>`)), false);
  html += sec('Missing-data checklist', D.missing.length, tbl(['#','Priority','What is missing','Details','How to find it'], D.missing.map(m => `<tr><td>${m.no}</td><td><span class="pill ${m.priority === 'High' ? 'bad' : m.priority === 'Medium' ? 'warn' : ''}">${esc(m.priority)}</span></td><td class="wrap">${esc(m.what)}</td><td class="wrap small">${esc(m.details || '')}</td><td class="small">${esc(m.how || '')}</td></tr>`)), false, 'info');
  v.append(h(html));
}
function lineTxt(id) { const t = M.tx.find(x => String(x.id) === String(id)); return t ? `<span class="faint">#${t.id}</span> ${t.date || ''} · ${descCell(t.desc)} · <b>${fmt(t.inc)}</b>` : id; }

/* ---------------- rules ---------------- */
function settings(v) {
  const c = D.config;
  const fees = [['5, 9', 64, 51200], ['7', 98, 78400], ['2, 3', 102, 81600], ['1, 4', 160, 115000], ['6, 8', 201, 135000]];
  let prev = 0;
  const tiers = c.tariff.map(([w, p]) => { const a = prev + 1, b = w ? prev + w : null; prev = b || prev; return `<tr><td>${fmt(a)} – ${b ? fmt(b) : t('and up')}</td><td class="n">${p}</td></tr>`; }).join('');
  v.append(h(`<div class="head"><div><h1>Rules</h1><p>How the numbers on this site are calculated. Change these in the build script, then rebuild the data file.</p></div><div class="toolbar"><label class="check"><input type="checkbox" id="incEmpty" ${S.includeEmpty ? 'checked' : ''}> Also charge sold apartments with no sign of living</label></div></div>
  <div class="grid cols-3">
    <div class="card flush"><h2>Service fee (Buildings B and C)</h2><div class="tbl-wrap"><table><thead><tr><th>Last digit</th><th class="n">m²</th><th class="n">IQD / month</th></tr></thead><tbody>${fees.map(f => `<tr><td>${f[0]}</td><td class="n">${f[1]}</td><td class="n">${fmt(f[2])}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="card flush"><h2>${t('Price list')}</h2><div class="tbl-wrap"><table><thead><tr><th>${t('Item')}</th><th>${t('From')}</th><th class="n">${t('Price (IQD)')}</th></tr></thead><tbody>${Object.values(PRICES).filter(x => x.hist).flatMap(x => x.hist.map(([d, v], i) => `<tr><td>${i ? '' : esc(t(x.label)) + ' <span class="faint small">/ ' + esc(t(x.unit)) + '</span>'}</td><td>${d < '2001' ? '—' : d}</td><td class="n">${fmt(v)}</td></tr>`)).join('')}</tbody></table></div></div>
    <div class="card flush"><h2>Discounts</h2><div class="tbl-wrap"><table><thead><tr><th>Month</th><th class="n">Discount</th></tr></thead><tbody>${Object.entries(c.discounts).map(([m, d]) => `<tr><td>${mLabel(m)}</td><td class="n">${pct(d)}</td></tr>`).join('')}<tr><td>${t('{m} onward', {m:mLabel('2026-11')})}</td><td class="n">0%</td></tr>${Object.entries(c.discountsBld || {}).flatMap(([b, o]) => Object.entries(o).map(([m, d]) => `<tr><td>${t('Building {b}', {b})} · ${mLabel(m)}</td><td class="n">${pct(d)}</td></tr>`)).join('')}</tbody></table></div></div>
    <div class="card flush"><h2>Electricity tariff</h2><div class="tbl-wrap"><table><thead><tr><th>kWh in the month</th><th class="n">IQD / kWh</th></tr></thead><tbody>${tiers}</tbody></table></div></div>
  </div>
  <div class="card" style="margin-top:14px"><h2>Calculation rules</h2><ul style="margin:0;padding-left:18px;line-height:1.7">
    <li>The daily cash book is the source of truth for money in and out, together with the old colour sheet and the October service list for payments that never reached the cash book.</li>
    <li>Service fees start in August 2026 for Building B and December 2026 for Building C, or at the apartment's security clearance (Asayish) date if later.</li>
    <li>Only apartments that are lived in (resident list, payments or electricity use) are charged, unless the box above is ticked. Sold is not the same as lived in.</li>
    <li>VIP rooms (B201, B207, and apartments marked VIP in the sales list) have no service fee.</li>
    <li>A month counts as paid when a payment names it. Payments that do not name a month fill the earliest unpaid months; these show as "assumed".</li>
    <li>Payments below the table are accepted (discount or part month) and the month counts as paid. Every difference still appears under Issues.</li>
    <li>Electricity owed = unpaid meter bills. Bills with meter problems are left out. Old estimated debt from before June (Qarzi karaba, Building B) is owed unless the old sheet marks it green (paid) or the cash book shows the payment. Debts the team decided not to charge are shown but not counted.</li>
    <li>Building C electricity is metered from October 2026. Months from the security clearance date to September are estimated as the average of the October and November bills. </li>
    <li>Recommendation only (nothing is charged from it): electricity and LPG use move in opposite directions. Summer electricity is about 3 times Oct/Nov (AC; Building B 720–881 kWh a month in summer vs 212–297 in Oct/Nov), and LPG rises in winter (boilers). Keep this in mind when estimating or planning.</li>
    <li>Floors 21 and up are penthouses with no fee in the fee sheet; the normal table is used for now.</li>
  </ul></div>
  <div class="card" style="margin-top:14px"><h2>Data</h2><p class="muted" style="margin:0">Built ${esc(c.built)} from <b>${esc(c.source)}</b>: ${D.units.length} apartments, ${D.transactions.length} cash-book lines, ${D.meter.length} meter readings, ${D.stickers.length} car stickers.</p></div>`));
  $('#incEmpty', v).onchange = e => { S.includeEmpty = e.target.checked; store.set('st_incEmpty', S.includeEmpty); build(); updateBadges(); toast(S.includeEmpty ? 'Sold but empty apartments are now charged' : 'Only lived-in apartments are charged'); };
}

/* ---------------- boot ---------------- */
applyLang();
if (/^#s=/.test(location.hash)) statementView(location.hash.slice(3));
else { fillNames(); tryRemembered().then(ok => { if (!ok) $('#pw').focus(); }); }
})();
