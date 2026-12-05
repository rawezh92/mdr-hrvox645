/* Service Times: meter readings from the phone (Musaab, Muhammed).
   A reader logs in with a 6-digit PIN that opens only the reader key: apartment numbers and last readings
   (no names, phones or money), plus the readings and photos they upload. Everything sent online is encrypted
   in the phone first. Readings count only after Rawezh or Qandil approves them on the main site. */
'use strict';
(() => {
const $ = (s, el = document) => el.querySelector(s);
const esc = v => v == null ? '' : String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = v => v == null || isNaN(v) ? '—' : Math.round(v).toLocaleString('en-US');
const fmt1 = v => v == null || isNaN(v) ? '—' : (+v).toLocaleString('en-US', {maximumFractionDigits:1});
const kd = s => String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const latin = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٫,،]/g, '.').replace(/[^\d.]/g, '');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
const SYNC = window.ST_SYNC && window.ST_SYNC.url ? {url:window.ST_SYNC.url.replace(/\/+$/, ''), key:window.ST_SYNC.key} : null;

/* ---------- words (Kurdish first; Arabic and English for anyone who prefers them) ---------- */
const W = {
  ckb: {title:'خوێندنەوەی میتەر', who:'ناوت هەڵبژێرە', pin:'ژمارەی نهێنی (PIN)', wrong:'ژمارەی نهێنی هەڵەیە', net:'ئینتەرنێت نییە. دووبارە هەوڵ بدەرەوە', opening:'دەکرێتەوە…',
    find:'ژمارەی شوقە', floor:'نهۆمی', done:'خوێنراوەتەوە', of:'لە', month:'بۆ', last:'خوێندنەوەی پێشوو', none:'یەکەم خوێندنەوە', newR:'خوێندنەوەی نوێ',
    photo:'وێنەی میتەر بگرە', photoAgain:'وێنەی تر', used:'بەکارهێنان', bill:'پسوولە', save:'پاشەکەوتکردن', saved:'پاشەکەوت کرا', back:'گەڕانەوە',
    lower:'لە خوێندنەوەی پێشوو کەمترە. ژمارەکە بپشکنە (یان میتەر گۆڕاوە)', zero:'هیچ بەکارنەهاتووە', high:'زۆر زیاترە لە ئاسایی (ناوەند {a})', low:'زۆر کەمترە لە ئاسایی (ناوەند {a})',
    gap:'{n} مانگ پێکەوە', noPhoto:'وێنە نییە', already:'ئەم مانگە خوێنراوەتەوە: {r}', pending:'چاوەڕێی پەسەندکردن', approved:'پەسەندکرا', rejected:'ڕەتکرایەوە، دووبارە بیخوێنەرەوە',
    waiting:'{n} چاوەڕێی ئینتەرنێتن', sending:'دەنێردرێت…', allSent:'هەموو نێردران', outAgain:'دووبارە دابگرە بۆ چوونەدەرەوە', enterNum:'ژمارەی میتەر بنووسە', kwh:'کیلۆوات', iqd:'دینار',
    bldg:'باڵەخانە', notFound:'ئەم شوقەیە نەدۆزرایەوە', check:'دڵنیایت؟ دووبارە دابگرە بۆ پاشەکەوتکردن', sheet:'لە شیتی میتەردا هەیە', queued:'چاوەڕێی ئینتەرنێتە'},
  ar: {title:'قراءة العدادات', who:'اختر اسمك', pin:'الرقم السري', wrong:'الرقم السري خطأ', net:'لا يوجد إنترنت. حاول مرة أخرى', opening:'جارٍ الفتح…',
    find:'رقم الشقة', floor:'الطابق', done:'تمت القراءة', of:'من', month:'لشهر', last:'القراءة السابقة', none:'أول قراءة', newR:'القراءة الجديدة',
    photo:'صوّر العداد', photoAgain:'صورة أخرى', used:'الاستهلاك', bill:'الفاتورة', save:'حفظ', saved:'تم الحفظ', back:'رجوع',
    lower:'أقل من القراءة السابقة. تحقق من الرقم (أو تم تغيير العداد)', zero:'لا يوجد استهلاك', high:'أعلى بكثير من المعتاد (المتوسط {a})', low:'أقل بكثير من المعتاد (المتوسط {a})',
    gap:'{n} أشهر معاً', noPhoto:'لا توجد صورة', already:'تمت قراءة هذا الشهر: {r}', pending:'بانتظار الموافقة', approved:'تمت الموافقة', rejected:'مرفوضة، اقرأها مرة أخرى',
    waiting:'{n} بانتظار الإنترنت', sending:'جارٍ الإرسال…', allSent:'تم إرسال الكل', outAgain:'اضغط مرة أخرى للخروج', enterNum:'اكتب رقم العداد', kwh:'كيلوواط', iqd:'دينار',
    bldg:'البناية', notFound:'لم يتم العثور على الشقة', check:'هل أنت متأكد؟ اضغط مرة أخرى للحفظ', sheet:'موجودة في جدول العدادات', queued:'بانتظار الإنترنت'},
  en: {title:'Meter readings', who:'Choose your name', pin:'PIN', wrong:'Wrong PIN', net:'No internet. Try again', opening:'Opening…',
    find:'Apartment no.', floor:'Floor', done:'read', of:'of', month:'for', last:'Last reading', none:'First reading', newR:'New reading',
    photo:'Take a photo of the meter', photoAgain:'Another photo', used:'Used', bill:'Bill', save:'Save', saved:'Saved', back:'Back',
    lower:'Lower than the last reading. Check the number (or the meter was changed)', zero:'No use since last reading', high:'Much higher than usual (average {a})', low:'Much lower than usual (average {a})',
    gap:'{n} months together', noPhoto:'No photo', already:'Already read this month: {r}', pending:'waiting for approval', approved:'approved', rejected:'rejected, read it again',
    waiting:'{n} waiting for internet', sending:'Sending…', allSent:'All sent', outAgain:'Tap again to sign out', enterNum:'Type the meter number', kwh:'kWh', iqd:'IQD',
    bldg:'Building', notFound:'Apartment not found', check:'Are you sure? Tap again to save', sheet:'already in the meter sheet', queued:'waiting for internet'},
};
let LANG = store.get('mr_lang', 'ckb');
const t = (k, v) => { let s = (W[LANG] || W.ckb)[k] || W.en[k] || k; if (v) for (const [a, b] of Object.entries(v)) s = s.split('{' + a + '}').join(b); return s; };
const setDir = () => { document.documentElement.lang = LANG; document.documentElement.dir = LANG === 'en' ? 'ltr' : 'rtl'; $('#title').textContent = t('title'); };
const mLabel = m => !m ? '' : LANG === 'en' ? new Date(m + '-15').toLocaleString('en', {month:'short', year:'numeric'}) : (LANG === 'ckb' ? 'مانگی ' : 'شهر ') + kd(+m.slice(5, 7));
/* a reading taken in the first half of a month closes the previous month (to confirm with Rawezh) */
const readMonth = (d = new Date()) => { const x = new Date(d.getFullYear(), d.getMonth() - (d.getDate() <= 15 ? 1 : 0), 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
const monthsBetween = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));

/* ---------- crypto ---------- */
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const u8b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
let RK = null, ME = null, DATA = null, READS = [];
async function unwrap(slot, pin) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  const kek = await crypto.subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', salt:b64(slot.salt), iterations:slot.iter}, base, {name:'AES-GCM', length:256}, false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:b64(slot.iv)}, kek, b64(slot.ct))));
}
async function encBytes(bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return {iv:u8b64(iv), ct:new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM', iv}, RK, bytes))};
}
async function decJSON(iv, payload) {
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:b64(iv)}, RK, b64(payload))));
}

/* ---------- online store ---------- */
async function api(method, path, body) {
  const r = await fetch(SYNC.url + '/rest/v1/' + path, {method, headers:{apikey:SYNC.key, Authorization:'Bearer ' + SYNC.key, 'Content-Type':'application/json', Prefer:'return=representation'}, body:body ? JSON.stringify(body) : undefined});
  if (!r.ok) throw new Error(r.status + ' ' + await r.text());
  return r.status === 204 ? null : r.json();
}
async function upPhoto(path, bytes) {
  const r = await fetch(`${SYNC.url}/storage/v1/object/meter-photos/${path}`, {method:'POST', headers:{apikey:SYNC.key, Authorization:'Bearer ' + SYNC.key, 'Content-Type':'application/octet-stream', 'x-upsert':'false'}, body:bytes});
  if (!r.ok) throw new Error('photo ' + r.status + ' ' + await r.text());
}
/* readings wait in the phone (IndexedDB) until they are uploaded, so a basement with no signal loses nothing */
const idb = () => new Promise((res, rej) => { const q = indexedDB.open('st-meter', 1); q.onupgradeneeded = () => q.result.createObjectStore('queue', {keyPath:'qid', autoIncrement:true}); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
async function qAll() { const db = await idb(); return new Promise((res, rej) => { const r = db.transaction('queue').objectStore('queue').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function qPut(x) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('queue', 'readwrite'); tx.objectStore('queue').put(x); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
async function qDel(id) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('queue', 'readwrite'); tx.objectStore('queue').delete(id); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
let QUEUE = [], flushing = null;
function flush() { return flushing || (flushing = doFlush().finally(() => { flushing = null; })); }
async function doFlush() {
  QUEUE = await qAll().catch(() => []); netPill();
  if (!SYNC || !QUEUE.length || !navigator.onLine && QUEUE.length) { netPill(); return; }
  for (const q of QUEUE) {
    try {
      const rec = {...q.rec};
      if (q.photo) {
        const e = await encBytes(new Uint8Array(await q.photo.arrayBuffer()));
        const path = `${rec.month}/${rec.unit}-${Date.parse(rec.at)}-${Math.random().toString(36).slice(2, 8)}.bin`;
        await upPhoto(path, e.ct); rec.photo = {path, iv:e.iv};
      }
      const e = await encBytes(new TextEncoder().encode(JSON.stringify(rec)));
      const [row] = await api('POST', 'meter_readings', {iv:e.iv, payload:u8b64(e.ct)});
      READS.push({...rec, _id:row.id, status:'pending'});
      await qDel(q.qid);
    } catch (err) { console.error(err); break; }
  }
  QUEUE = await qAll().catch(() => []); netPill();
}
async function loadReads() {
  if (!SYNC) return;
  const since = new Date(Date.now() - 120 * 864e5).toISOString();
  const rows = await api('GET', `meter_readings?select=id,iv,payload,status,created_at&created_at=gte.${since}&order=created_at.asc`);
  READS = (await Promise.all(rows.map(async r => { try { return {...await decJSON(r.iv, r.payload), _id:r.id, status:r.status}; } catch { return null; } }))).filter(Boolean);
}

/* ---------- bill and checks (same tariff as the main site) ---------- */
const billOf = kwh => { let left = kwh, amt = 0; for (const [w, p] of DATA.tariff) { const q = w == null ? left : Math.min(left, w); amt += q * p; left -= q; if (left <= 0) break; } return Math.round(amt); };
function lastFor(u, month) {   // latest reading before this month: the data file, then approved or waiting readings from phones
  let best = null;
  for (const [m, cur] of u.h || []) if (cur != null && m < month && (!best || m >= best.month)) best = {cur, month:m};
  for (const r of READS.concat(QUEUE.map(q => q.rec))) if (r.unit === u.id && r.status !== 'rejected' && r.month < month && (!best || r.month >= best.month)) best = {cur:r.cur, month:r.month};
  return best;
}
function thisMonth(u, month) {   // newest reading of this month for the apartment (phone, or already in the meter sheet)
  const q = QUEUE.filter(x => x.rec.unit === u.id && x.rec.month === month);
  if (q.length) return {...q[q.length - 1].rec, status:'queued'};
  const r = READS.filter(x => x.unit === u.id && x.month === month); if (r.length) return r[r.length - 1];
  const s = (u.h || []).find(([m]) => m === month); return s ? {unit:u.id, month, cur:s[1], status:'sheet', flags:[]} : null;
}
function checks(u, cur, prev, hasPhoto) {
  const f = [];
  if (prev && cur < prev.cur) f.push({bad:true, k:'lower', text:t('lower')});
  const kwh = prev ? cur - prev.cur : null;
  if (prev && kwh === 0) f.push({k:'zero', text:t('zero')});
  if (prev && kwh > 0 && u.avg && kwh > Math.max(3 * u.avg, u.avg + 500)) f.push({k:'high', text:t('high', {a:fmt(u.avg)})});
  if (prev && kwh > 0 && u.avg > 100 && kwh < u.avg * 0.15) f.push({k:'low', text:t('low', {a:fmt(u.avg)})});
  if (prev && prev.month && monthsBetween(prev.month, readMonth()) > 1) f.push({k:'gap', text:t('gap', {n:LANG === 'en' ? monthsBetween(prev.month, readMonth()) : kd(monthsBetween(prev.month, readMonth()))})});
  if (!hasPhoto) f.push({k:'nophoto', text:t('noPhoto')});
  return f;
}

/* ---------- screens ---------- */
const V = () => $('#view');
let toastT;
function toast(s, bad) { const el = $('#toast'); el.textContent = s; el.className = 'toast show' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => { el.className = 'toast'; }, 2600); }
function netPill() {
  const b = $('#netBtn'); if (!ME) { b.hidden = true; return; }
  const n = QUEUE.length; b.hidden = !n; b.textContent = n ? '⏳ ' + (LANG === 'en' ? n : kd(n)) : '';
  b.title = t('waiting', {n});
}
$('#netBtn').onclick = () => { toast(t('sending')); flush().then(() => { toast(QUEUE.length ? t('waiting', {n:QUEUE.length}) : t('allSent'), !!QUEUE.length); if (location.hash === '' || location.hash === '#') home(); }); };
let outArm = 0;
$('#outBtn').onclick = () => { if (Date.now() - outArm < 3000) { store.del('mr_key'); location.reload(); } else { outArm = Date.now(); toast(t('outAgain')); } };
const langBar = () => `<div class="langs">${[['ckb', 'کوردی'], ['ar', 'العربية'], ['en', 'English']].map(([k, n]) => `<button data-lang="${k}" class="${k === LANG ? 'on' : ''}">${n}</button>`).join('')}</div>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (!b) return; LANG = b.dataset.lang; store.set('mr_lang', LANG); store.set('mr_lang_set', true); setDir(); route(); });

async function login() {
  $('#outBtn').hidden = true; $('#sub').textContent = 'Service Times';
  let readers;
  try { readers = await (await fetch('readers.json', {cache:'no-cache'})).json(); } catch { V().innerHTML = `<p class="msg bad">${t('net')}</p>`; return; }
  const online = {};   // PINs set on the website's Admin page, newest first
  if (SYNC) try { const r = await fetch(SYNC.url + '/rest/v1/login_slots?select=name,slot&kind=eq.reader&order=created_at.desc', {headers:{apikey:SYNC.key, Authorization:'Bearer ' + SYNC.key}, cache:'no-store'});
    if (r.ok) for (const x of await r.json()) (online[x.name] = online[x.name] || []).push(x.slot); } catch {}
  const names = [...new Set([...Object.keys(readers), ...Object.keys(online)])];
  const tryAll = async (who, pin) => { let last; for (const sl of [...(online[who] || []), readers[who]].filter(Boolean)) { try { const k = await unwrap(sl, pin); if (k && k.rk && k.name === who) return k; } catch (e) { last = e; if (!e || e.name !== 'OperationError') throw e; } } throw last || Object.assign(new Error('no'), {name:'OperationError'}); };
  let who = store.get('mr_last', names[0]), pin = '';
  const draw = () => {
    V().innerHTML = `<section class="login">
      <h2>${t('who')}</h2>
      <div class="names">${names.map(n => `<button class="name ${n === who ? 'on' : ''}" data-n="${esc(n)}"><span class="av">${esc(n[0])}</span>${esc(n)}</button>`).join('')}</div>
      <h2>${t('pin')}</h2>
      <div class="dots" dir="ltr">${[0, 1, 2, 3, 4, 5].map(i => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div>
      <p class="msg bad" id="lmsg"></p>
      <div class="pad" dir="ltr">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, ''].map(k => k === '' ? '<span></span>' : `<button data-k="${k}">${k}</button>`).join('')}</div>
      ${langBar()}</section>`;
    V().querySelectorAll('[data-n]').forEach(b => b.onclick = () => { who = b.dataset.n; pin = ''; draw(); });
    V().querySelectorAll('[data-k]').forEach(b => b.onclick = async () => {
      const k = b.dataset.k; if (k === '⌫') pin = pin.slice(0, -1); else if (pin.length < 6) pin += k;
      draw();
      if (pin.length === 6) {
        $('#lmsg').textContent = t('opening'); $('#lmsg').className = 'msg';
        try { const k = await tryAll(who, pin); store.set('mr_last', who); store.set('mr_key', k); if (!store.get('mr_lang_set', false) && k.lang) { LANG = k.lang; store.set('mr_lang', LANG); setDir(); } await start(k); }
        catch (err) { console.error(err); pin = ''; draw(); $('#lmsg').textContent = t(err && err.name === 'OperationError' ? 'wrong' : 'net'); if (navigator.vibrate) navigator.vibrate(200); }
      }
    });
  };
  draw();
}
async function start(k) {
  ME = k; RK = await crypto.subtle.importKey('raw', b64(k.rk), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const env = await (await fetch('meter.enc.json', {cache:'no-cache'})).json();
  const buf = await crypto.subtle.decrypt({name:'AES-GCM', iv:b64(env.iv)}, RK, b64(env.ct));
  DATA = JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  $('#outBtn').hidden = false; $('#sub').textContent = ME.name;
  QUEUE = await qAll().catch(() => []);
  try { await loadReads(); } catch (err) { console.error(err); }
  flush();
  route();
}
let B = store.get('mr_b', 'B');
function home() {
  const month = readMonth();
  const us = DATA.units.filter(u => u.b === B);
  const floors = [...new Set(us.map(u => u.f))].sort((a, b) => a - b);
  const done = us.filter(u => thisMonth(u, month)).length, known = us.filter(u => u.cur != null || thisMonth(u, month)).length;
  V().innerHTML = `<section class="home">
    <div class="bar">
      <div class="seg">${['B', 'C'].map(b => `<button data-b="${b}" class="${b === B ? 'on' : ''}">${t('bldg')} ${b}</button>`).join('')}</div>
      <div class="mon">${t('month')} ${mLabel(month)}</div>
    </div>
    <div class="prog"><div style="width:${known ? Math.round(done / known * 100) : 0}%"></div><span>✓ ${done} / ${known}</span></div>
    <input id="find" class="find" inputmode="numeric" placeholder="🔍 ${t('find')}" autocomplete="off" dir="ltr">
    ${floors.map(f => `<div class="floor"><div class="fl">${t('floor')} ${LANG === 'en' ? f : kd(f)}</div><div class="apts">${us.filter(u => u.f === f).map(u => {
      const r = thisMonth(u, month), st = !r ? (u.cur == null ? 'new' : '') : r.status === 'rejected' ? 'rej' : r.status === 'queued' ? 'q' : (r.flags || []).some(x => x.bad) ? 'warn' : 'done';
      return `<a class="apt ${st}" href="#/u/${u.id}" data-id="${u.id}">${u.id.slice(1)}${st === 'done' ? '<i>✓</i>' : st === 'q' ? '<i>⏳</i>' : st === 'rej' || st === 'warn' ? '<i>!</i>' : ''}</a>`; }).join('')}</div></div>`).join('')}
    ${langBar()}</section>`;
  V().querySelectorAll('[data-b]').forEach(b => b.onclick = () => { B = b.dataset.b; store.set('mr_b', B); home(); });
  const f = $('#find');
  f.oninput = () => {
    const q = latin(f.value);
    V().querySelectorAll('.apt').forEach(a => a.classList.toggle('dim', !!q && !a.dataset.id.slice(1).startsWith(q)));
    V().querySelectorAll('.floor').forEach(fl => fl.hidden = !!q && !fl.querySelector('.apt:not(.dim)'));
  };
  f.onkeydown = e => { if (e.key === 'Enter') { const q = latin(f.value), u = DATA.units.find(u => u.id === B + q) || DATA.units.find(u => u.id.slice(1) === q); if (u) location.hash = '#/u/' + u.id; else toast(t('notFound'), true); } };
  window.scrollTo(0, store.get('mr_scroll_' + B, 0));
}
window.addEventListener('scroll', () => { if (!location.hash.startsWith('#/u/')) store.set('mr_scroll_' + B, window.scrollY); }, {passive:true});

async function shrink(file) {   // phone photos are 3–8 MB; 1600 px JPEG keeps the digits readable at ~250 KB
  try {
    const bmp = await createImageBitmap(file, {imageOrientation:'from-image'});
    const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.72));
  } catch { return file; }
}
function unitView(id) {
  const u = DATA.units.find(x => x.id === id); if (!u) return home();
  const month = readMonth(), prev = lastFor(u, month), now = thisMonth(u, month);
  let photo = null, armed = 0;
  V().innerHTML = `<section class="unit">
    <div class="uh"><a class="back" href="#">${LANG === 'en' ? '←' : '→'} ${t('back')}</a><h1 dir="ltr">${u.id}</h1><span class="mon">${t('month')} ${mLabel(month)}</span></div>
    ${now ? `<p class="msg ${now.status === 'rejected' ? 'bad' : 'ok'}">${t('already', {r:fmt1(now.cur)})} · ${t(now.status)}</p>` : ''}
    <div class="lastbox"><span>${t('last')}</span><b dir="ltr">${prev ? fmt1(prev.cur) : '—'}</b><small>${prev ? mLabel(prev.month) : t('none')}</small></div>
    <label class="big-in"><span>${t('newR')}</span><input id="cur" inputmode="decimal" autocomplete="off" dir="ltr" placeholder="0000.0"></label>
    <label class="cam"><input id="ph" type="file" accept="image/*" capture="environment" hidden><span class="ci">📷</span><span id="phTxt">${t('photo')}</span><img id="phImg" alt="" hidden></label>
    <div class="calc" id="calc" hidden></div>
    <button class="save" id="save" disabled>✓ ${t('save')}</button>
  </section>`;
  const inp = $('#cur'), calc = $('#calc'), save = $('#save');
  const val = () => { const s = latin(inp.value); return s && !isNaN(+s) ? +s : null; };
  const draw = () => {
    const cur = val(); save.disabled = cur == null; armed = 0; save.textContent = '✓ ' + t('save');
    if (cur == null) { calc.hidden = true; return; }
    const kwh = prev ? Math.round((cur - prev.cur) * 10) / 10 : null, fl = checks(u, cur, prev, !!photo);
    calc.hidden = false;
    calc.innerHTML = (kwh != null && kwh >= 0 ? `<div class="nums"><div><span>⚡ ${t('used')}</span><b dir="ltr">${fmt1(kwh)}</b><small>${t('kwh')}</small></div><div><span>🧾 ${t('bill')}</span><b dir="ltr">${fmt(billOf(kwh))}</b><small>${t('iqd')}</small></div></div>` : '')
      + fl.map(f => `<p class="flag ${f.bad ? 'bad' : ''}">${f.bad ? '⛔' : '⚠️'} ${esc(f.text)}</p>`).join('');
    save.classList.toggle('warn', fl.some(f => f.k !== 'nophoto'));
  };
  inp.oninput = () => { const s = inp.value.replace(/[٠-٩۰-۹٫،]/g, c => latin(c) || '.'); if (s !== inp.value) inp.value = s; draw(); };
  $('#ph').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    photo = await shrink(f);
    const img = $('#phImg'); img.src = URL.createObjectURL(photo); img.hidden = false; $('#phTxt').textContent = t('photoAgain'); $('.cam').classList.add('has');
    draw();
  };
  save.onclick = async () => {
    const cur = val(); if (cur == null) return toast(t('enterNum'), true);
    const fl = checks(u, cur, prev, !!photo);
    if (fl.length && Date.now() - armed > 4000) { armed = Date.now(); save.textContent = t('check'); if (navigator.vibrate) navigator.vibrate(80); return; }
    save.disabled = true;
    const kwh = prev ? Math.round((cur - prev.cur) * 10) / 10 : null;
    const rec = {unit:u.id, month, cur, prev:prev ? prev.cur : null, prevMonth:prev ? prev.month : null, kwh, bill:kwh != null && kwh >= 0 ? billOf(kwh) : null,
      flags:fl.map(({k, bad}) => ({k, bad:!!bad})), by:ME.name, at:new Date().toISOString(), photo:null};
    await qPut({rec, photo});
    QUEUE = await qAll(); toast('✓ ' + t('saved')); if (navigator.vibrate) navigator.vibrate(40);
    location.hash = '';
    flush().then(() => { if (!location.hash.startsWith('#/u/')) home(); });
  };
  setTimeout(() => inp.focus(), 50);
}
function route() {
  if (!DATA) return;
  const m = /^#\/u\/(\w+)/.exec(location.hash);
  if (m) { window.scrollTo(0, 0); unitView(m[1]); } else home();
}
window.addEventListener('hashchange', route);
window.addEventListener('online', () => flush().then(() => { if (!location.hash.startsWith('#/u/')) home(); }));
setInterval(() => { if (ME && QUEUE.length) flush(); }, 60000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('meter-sw.js').catch(() => {});

setDir();
const k0 = store.get('mr_key');
if (k0 && k0.rk) start(k0).catch(err => { console.error(err); if (!navigator.onLine) { V().innerHTML = `<p class="msg bad">${t('net')}</p>`; } else { store.del('mr_key'); login(); } });
else login();
})();
