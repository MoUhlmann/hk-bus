'use strict';
{
/* ---------- Grundlagen ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem('hkb.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('hkb.' + k, JSON.stringify(v)); } catch (e) { /* egal */ } }
};
const TZ = 'Asia/Hong_Kong';
const fT = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
const clock = t => fT.format(new Date(t));
const pad = n => (n < 10 ? '0' : '') + n;
function hkParts(t) { const d = new Date(t + 8 * 3600e3); return { wd: d.getUTCDay(), ymd: '' + d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()), hm: d.getUTCHours() * 100 + d.getUTCMinutes() }; } // Hongkong: UTC+8, keine Sommerzeit
const toM = x => Math.floor(x / 100) * 60 + x % 100;
const money = n => 'HK$ ' + n.toFixed(2).replace('.', ',');
const mins = t => Math.round((t - Date.now()) / 60000);
const DAY = 864e5, H8 = 8 * 3600e3;

const KEEP = new Set(['MTR', 'HK', 'HKU', 'HKUST', 'PTI', 'BBI', 'KMB', 'AEL', 'HZMB', 'II', 'III', 'IV', 'YMCA', 'HSBC', 'IFC', 'ICC', 'AIA', 'CUHK', 'IVE', 'GPO', 'LRT', 'TST']);
function tidy(s) {
  s = String(s || '').trim();
  if (s !== s.toUpperCase()) return s;
  return s.replace(/[A-Za-z][A-Za-z']*/g, w => KEEP.has(w) ? w : w[0] + w.slice(1).toLowerCase());
}

const ICON = {
  walk: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="13" cy="4" r="2"/><path d="M10.6 7.2 7 9v4h2v-2.7l1.3-.6-1.6 8.3H11l1-4.4 2 2V21h2v-6.4l-2-2 .6-3A6 6 0 0 0 19 12v-2a4 4 0 0 1-3.4-2l-1-1.6A2 2 0 0 0 12 5.6z"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.8 6.6 19.6l1.1-6-4.5-4.2 6.1-.8z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6" y="3" width="12" height="9" rx="2"/><path d="M12 12v9M9 7h6"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  me: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 3 3 10.5l7.5 2.9L13.5 21z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>'
};

/* Betreiber und MTR-Linien */
const OPS = { ctb: { n: 'Citybus' }, kmb: { n: 'KMB' }, nlb: { n: 'NLB · Lantau' }, mtr: { n: 'MTR' }, sunferry: { n: 'Sun Ferry', f: 1 }, hkkf: { n: 'HKKF', f: 1 }, fortuneferry: { n: 'Fortune Ferry', f: 1 } };
const MTRL = {
  AEL: ['Airport Express', '#00888a', 1300], TCL: ['Tung Chung Line', '#f7943e', 950], DRL: ['Disneyland Resort Line', '#f173ac', 600],
  ISL: ['Island Line', '#0075c2', 550], TWL: ['Tsuen Wan Line', '#e2231a', 600], KTL: ['Kwun Tong Line', '#00ab4e', 550],
  TKL: ['Tseung Kwan O Line', '#7d499d', 650], EAL: ['East Rail Line', '#5eb6e4', 800], TML: ['Tuen Ma Line', '#9a3b26', 700], SIL: ['South Island Line', '#cbd300', 650]
};
const isFerry = v => !!OPS[v.co].f;
const isBus = v => v.co === 'ctb' || v.co === 'kmb' || v.co === 'nlb';
const isLoop = v => v.co !== 'mtr' && /^(OI|IO)$/.test(v.b);
const lbl = v => isFerry(v) ? 'Fähre' : v.route;
function lineColor(v) {
  if (v.co === 'mtr') return (MTRL[v.route] || [0, '#777'])[1];
  if (isFerry(v)) return '#0b4f7c';
  if (v.co === 'kmb') return '#e1251b';
  if (v.co === 'nlb') return '#1d7fc4';
  return '#e0a800';
}
const opName = v => v.co === 'mtr' ? 'MTR ' + ((MTRL[v.route] || [v.route])[0]) : isFerry(v) ? 'Fähre · ' + OPS[v.co].n : OPS[v.co].n + (v.kb ? ' + KMB' : '');

const settings = { lang: LS.get('lang', 'en') };
const nm = s => settings.lang === 'zh' ? (s.zh || s.en) : (s.en || s.zh);
const nm2 = s => settings.lang === 'zh' ? s.en : s.zh;
const dest = v => (settings.lang === 'zh' ? v.dzh : v.den) + (isLoop(v) ? ' (Rundkurs)' : '');
const orig = v => settings.lang === 'zh' ? v.ozh : v.oen;
const vehicle = v => v.co === 'mtr' ? 'Zug' : isFerry(v) ? 'Fähre' : 'Bus';

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600); }

/* ---------- Daten ---------- */
let S = [], R = [], byStop = [], SID = new Map(), DAYS = {}, HOL = new Set(), VER = '';
const ROUTES = new Map();
const grid = new Map(), CELL = 0.004;
function dist(a, b) { const x = (b.lng - a.lng) * Math.cos((a.lat + b.lat) * Math.PI / 360) * 111320, y = (b.lat - a.lat) * 110574; return Math.hypot(x, y); }
const walkMin = d => Math.max(1, Math.round(d * 1.3 / 75));
const fmtDist = d => d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km';

function near(pt, r) {
  const out = [], dl = r / 110574, dg = r / (111320 * Math.cos(pt.lat * Math.PI / 180));
  for (let a = Math.floor((pt.lat - dl) / CELL); a <= Math.floor((pt.lat + dl) / CELL); a++)
    for (let b = Math.floor((pt.lng - dg) / CELL); b <= Math.floor((pt.lng + dg) / CELL); b++) {
      const c = grid.get(a + ':' + b);
      if (c) for (const i of c) { const d = dist(pt, S[i]); if (d <= r) out.push([i, d]); }
    }
  return out.sort((x, y) => x[1] - y[1]);
}

async function loadDB() {
  const d = await (await fetch('data/hk.json')).json();
  S = d.s.map((a, i) => ({ i, id: a[0], lat: a[1], lng: a[2], en: a[3], zh: a[4], lc: a[3].toLowerCase() }));
  R = d.r.map((a, i) => {
    const v = { i, co: a[0], route: a[1], b: a[2], oen: a[3], ozh: a[4], den: a[5], dzh: a[6], st: a[7], stops: a[8], jt: a[9], fare: a[10], freq: a[11] || null };
    const x = a[12];
    if (x && typeof x === 'object') { v.kb = x.kb; v.kstops = x.ks; } else if (v.co === 'nlb') v.nlb = x;
    v.key = v.co + ':' + v.route;
    return v;
  });
  DAYS = d.d; HOL = new Set(d.h); VER = d.v;
  byStop = S.map(() => []);
  for (const v of R) {
    v.stops.forEach((s, p) => { byStop[s].push([v.i, p]); if (!isBus(v)) S[s].hub = v.co === 'mtr' ? 'mtr' : 'ferry'; });
    if (!ROUTES.has(v.key)) ROUTES.set(v.key, []);
    ROUTES.get(v.key).push(v);
  }
  for (const list of ROUTES.values()) list.sort((x, y) => (/^(O|UT|DT)/.test(x.b) ? 0 : 1) - (/^(O|UT|DT)/.test(y.b) ? 0 : 1) || x.st - y.st);
  for (const s of S) {
    SID.set(s.id, s.i);
    const k = Math.floor(s.lat / CELL) + ':' + Math.floor(s.lng / CELL);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(s.i);
  }
}

function badge(v, sm) {
  let c = 'rb', st = '';
  if (v.co === 'mtr') { c += ' mt'; st = ` style="background:${lineColor(v)}${v.route === 'SIL' ? ';color:#1b1d00' : ''}"`; }
  else if (isFerry(v)) c += ' fe';
  else if (v.co === 'kmb') c += ' km';
  else if (v.co === 'nlb') c += ' nl';
  else { if (/^N/.test(v.route)) c += ' n'; else if (/^[AE]\d/.test(v.route)) c += ' a'; if (v.kb) c += ' j'; }
  return `<span class="${c}${sm ? ' sm' : ''}"${st}>${esc(lbl(v))}</span>`;
}

/* Fahrzeit, Takt, Fahrplan */
function cum(v) {
  if (v._c) return v._c;
  const c = [0];
  for (let i = 1; i < v.stops.length; i++) c.push(c[i - 1] + dist(S[v.stops[i - 1]], S[v.stops[i]]));
  return (v._c = c);
}
function rideMin(v, p, k) {
  const c = cum(v), d = c[k] - c[p], L = c[c.length - 1];
  if (v.co === 'mtr') return Math.max(2, d / ((MTRL[v.route] || [0, 0, 600])[2]) + (k - p) * 0.6);
  if (isFerry(v)) { const m = ferryDur.get(v.key + '|' + v.b); if (m && p === 0 && k === v.stops.length - 1) return m; return Math.max(5, d / 420 + 3); }
  let m = d / 280 + (k - p) * 0.25;
  if (v.jt > 0 && L > 0) { const sp = L / v.jt; if (sp > 120 && sp < 900) m = v.jt * d / L; }
  return Math.max(1, m);
}
function service(v, t) {
  if (!v.freq) return { known: false };
  const P = hkParts(t), wd = HOL.has(P.ymd) ? 0 : P.wd;
  let next = null;
  for (const code in v.freq) {
    const days = DAYS[code];
    if (!days || days[wd] !== '1') continue;
    for (const [s, e, hw] of v.freq[code]) {
      const a = +s, b = +e, inR = a <= b ? (P.hm >= a && P.hm <= b) : (P.hm >= a || P.hm <= b);
      if (inR) return { known: true, run: true, hw: hw ? hw / 60 : null };
      if (a > P.hm) { const m = toM(a) - toM(P.hm); if (next == null || m < next) next = m; }
    }
  }
  return { known: true, run: false, next };
}
/* Abfahrten nach Fahrplan (Fähren): alle Zeiten zwischen from und from+horizon Minuten */
function timetable(v, from, horizon) {
  if (!v.freq) return [];
  const out = new Set(), mid0 = Math.floor((from + H8) / DAY) * DAY - H8;
  for (const mid of [mid0 - DAY, mid0, mid0 + DAY]) {
    const P = hkParts(mid + 3600e3), wd = HOL.has(P.ymd) ? 0 : P.wd;
    for (const code in v.freq) {
      const days = DAYS[code];
      if (!days || days[wd] !== '1') continue;
      for (const [s, e, hw] of v.freq[code]) {
        const a = toM(+s); let b = toM(+e); if (b < a) b += 1440;
        if (!hw) out.add(mid + a * 60000);
        else for (let m = a; m <= b; m += hw / 60) out.add(mid + Math.round(m) * 60000);
      }
    }
  }
  return [...out].filter(t => t >= from && t <= from + horizon * 60000).sort((a, b) => a - b);
}
function waitMin(v, t) {
  if (isFerry(v)) { const n = timetable(v, t, 240)[0]; return n ? (n - t) / 60000 : 999; }
  const s = service(v, t);
  if (!s.known) return v.co === 'mtr' ? (v.route === 'AEL' ? 6 : 3) : v.co === 'nlb' ? 10 : 7;
  if (!s.run) return s.next != null && s.next < 40 ? s.next + 1 : 40;
  return s.hw ? Math.min(20, Math.max(2, s.hw / 2)) : 10;
}
function todayInfo(v) {
  if (!v.freq) return null;
  const P = hkParts(Date.now()), wd = HOL.has(P.ymd) ? 0 : P.wd;
  let first = null, last = null, hmin = 1e9, hmax = 0;
  for (const code in v.freq) {
    const days = DAYS[code];
    if (!days || days[wd] !== '1') continue;
    for (const [s, e, hw] of v.freq[code]) {
      if (first == null || s < first) first = s;
      if (last == null || e > last) last = e;
      if (hw) { hmin = Math.min(hmin, hw / 60); hmax = Math.max(hmax, hw / 60); }
    }
  }
  if (first == null) return { none: true };
  const hh = x => x.slice(0, 2) + ':' + x.slice(2);
  return { span: hh(first) + '–' + hh(last), hw: hmax ? (Math.round(hmin) === Math.round(hmax) ? Math.round(hmin) + '' : Math.round(hmin) + '–' + Math.round(hmax)) : null };
}
const fareAt = (v, p) => Array.isArray(v.fare) ? (v.fare[p] ?? v.fare[v.fare.length - 1] ?? 0) : (v.fare || 0);

/* ---------- Live-Daten ---------- */
let active = 0; const queue = [];
function pump() { while (active < 6 && queue.length) { const [fn, ok, no] = queue.shift(); active++; fn().then(ok, no).finally(() => { active--; pump(); }); } }
const limit = (fn, hi) => new Promise((ok, no) => { queue[hi ? 'unshift' : 'push']([fn, ok, no]); pump(); });
/* iPhone/Safari (alle iPhone-Browser nutzen WebKit): Bei cache:'no-store' schickt Safari zusätzliche Kopfzeilen,
   die Citybus, NLB, MTR, Sun Ferry und HKKF ablehnen (geprüft am 9.12.2026). Deshalb dort normal abrufen und
   mit Zeitstempel in der Adresse dafür sorgen, dass keine alten Zeiten aus dem Zwischenspeicher kommen.
   KMB beantwortet die Safari-Anfrage korrekt, speichert aber 5 Min zwischen: dort no-store. */
const UA = navigator.userAgent || '';
const WEBKIT = (/Safari\//.test(UA) && !/Chrome\/|Chromium\/|Edg\//.test(UA)) || /iPhone|iPad|iPod/.test(UA) || LS.get('wk', 0) === 1;
const EMULATE_SAFARI = LS.get('wk', 0) === 1; // nur zum Testen am PC: verhält sich wie Safari
function fetchPlan(url) {
  const kmb = /data\.etabus\.gov\.hk/.test(url), live = /rt\.data\.gov\.hk|sunferry\.com\.hk|hkkfeta\.com/.test(url);
  if (!WEBKIT) return { url, opt: { cache: 'no-store' } };
  if (kmb) return { url, opt: { cache: 'no-store' } };
  if (live) return { url: url + (url.includes('?') ? '&' : '?') + '_t=' + Math.floor(Date.now() / 15000), opt: {} };
  return { url, opt: {} };
}
function getJSON(url, ms = 10000) {
  return limit(async () => { // eine offene Detailansicht hat Vorrang vor der Startseite
    const ac = new AbortController(), h = setTimeout(() => ac.abort(), ms);
    const plan = fetchPlan(url), opt = { ...plan.opt, signal: ac.signal };
    if (EMULATE_SAFARI && opt.cache === 'no-store') opt.headers = { 'Cache-Control': 'no-cache', Pragma: 'no-cache' };
    try { const r = await fetch(plan.url, opt); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    finally { clearTimeout(h); }
  }, stack.length > 0);
}
const cache = new Map();
function cached(key, fn, ttl = 20000) {
  const c = cache.get(key);
  if (c && Date.now() - c.t < ttl) return c.p;
  const p = fn(); cache.set(key, { t: Date.now(), p });
  p.catch(() => cache.delete(key));
  return p;
}
const hkTime = s => Date.parse(String(s).replace(' ', 'T') + '+08:00');
const ctbRaw = (stop, route) => cached('c' + stop + '/' + route, () => getJSON(`https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/${stop}/${encodeURIComponent(route)}`).then(j => j.data || []));
const kmbStopRaw = stop => cached('ks' + stop, () => getJSON(`https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/${stop}`).then(j => j.data || []));
const kmbRaw = (stop, route, st) => cached('k' + stop + '/' + route + '/' + st, () => getJSON(`https://data.etabus.gov.hk/v1/transport/kmb/eta/${stop}/${encodeURIComponent(route)}/${st}`).then(j => j.data || []));
const nlbRaw = (rid, stop) => cached('n' + rid + '/' + stop, () => getJSON(`https://rt.data.gov.hk/v2/transport/nlb/stop.php?action=estimatedArrivals&routeId=${rid}&stopId=${stop}&language=en`).then(j => j.estimatedArrivals || []));
const mtrRaw = (line, sta) => cached('m' + line + sta, () => getJSON(`https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=${line}&sta=${sta}`).catch(() => getJSON(`https://mtr.hkbus.app/?line=${line}&sta=${sta}`)));
function bestSeq(list, seq) {
  if (!list.length) return [];
  let best = list[0];
  for (const e of list) if (Math.abs(+e.seq - seq) < Math.abs(+best.seq - seq)) best = e;
  return list.filter(e => +e.seq === +best.seq);
}
function mkEta(e, co) {
  const r = (e.rmk_en || '').trim();
  return { t: e.eta ? Date.parse(e.eta) : 0, co, sched: /schedul/i.test(r), rmk: /last|final/i.test(r) ? 'letzte Fahrt' : '', dest: settings.lang === 'zh' ? (e.dest_tc || '') : tidy(e.dest_en) };
}
async function kmbList(stop, route, bound, st, seq, strict) {
  let d;
  try { d = (await kmbStopRaw(stop)).filter(e => e.route === route); }
  catch (e) { d = await kmbRaw(stop, route, st); }
  d = d.filter(e => bound.includes(e.dir));
  if (strict) { const m = d.filter(e => +e.service_type === +st); if (m.length) d = m; }
  return bestSeq(d, seq).map(e => mkEta(e, 'kmb'));
}
const stName = code => { const i = SID.get(code); return i != null ? nm(S[i]) : code; };

/* Fähren live: Sun Ferry und HKKF melden jede Fahrt, die gerade unterwegs ist, mit Ankunftszeit und Position */
function hhmmNear(s, ref) {
  if (!s) return null;
  s = String(s).trim();
  if (/\d{4}-\d{2}-\d{2}/.test(s)) { const iso = s.replace(' ', 'T'); const t = Date.parse(/([+-]\d{2}:?\d{2}|Z)$/.test(iso) ? iso : iso + '+08:00'); return isNaN(t) ? null : t; }
  const m = /^(\d{1,2}):(\d{2})/.exec(s);
  if (!m) return null;
  const mid = Math.floor((ref + H8) / DAY) * DAY - H8;
  let best = null;
  for (const d of [-DAY, 0, DAY]) { const t = mid + d + (+m[1] * 60 + +m[2]) * 60000; if (best == null || Math.abs(t - ref) < Math.abs(best - ref)) best = t; }
  return best;
}
const ferryDur = new Map(); // gemessene Fahrzeit je Fährlinie (Minuten), aus den Live-Daten
function ferryLive(v) {
  let url;
  if (v.co === 'sunferry') url = `https://www.sunferry.com.hk/eta/?route=${encodeURIComponent(v.route)}`;
  else if (v.co === 'hkkf') url = `https://www.hkkfeta.com/opendata/eta/${v.route.replace(/^KF/, '')}/${v.b === 'I' ? 'inbound' : 'outbound'}`;
  else return Promise.resolve(null); // Fortune Ferry: keine verlässlichen Live-Daten
  return cached('f' + url, () => getJSON(url, 8000).then(j => {
    const now = Date.now(), zh = settings.lang === 'zh';
    const list = (j && Array.isArray(j.data) ? j.data : []).map(x => ({
      dep: hhmmNear(x.depart_time || x.Depart_Time || x.departTime, now),
      eta: hhmmNear(x.eta || x.ETA || x.Eta, now),
      lat: +x.lat || +x.Lat || null, lng: +x.lng || +x.Lng || null,
      rmk: String((zh ? (x.rmk_tc || x.Remark_TC) : (x.rmk_en || x.Remark_EN)) || '').trim(),
      vessel: x.vesselcode || '',
      fast: /H$/.test(x.routecode || '') // Sun Ferry: Routencode mit H = Schnellfähre
    })).filter(x => x.eta || x.dep);
    for (const x of list) if (x.dep && x.eta && x.eta > x.dep) { const m = (x.eta - x.dep) / 60000; if (m > 5 && m < 120) ferryDur.set(v.key + '|' + v.b, m); }
    return list;
  }), 45000);
}
const boatText = x => x.rmk || ((x.fast ? 'Schnellfähre' : 'Fähre') + ' unterwegs' + (x.vessel ? ' (' + x.vessel + ')' : ''));
/* Live-Fahrt der passenden Fahrplan-Abfahrt zuordnen (nächste Abfahrt, höchstens 8 Min daneben) */
function matchFerry(live, tts) {
  const m = new Map();
  if (live) for (const x of live) {
    if (!x.dep) continue;
    let best = null;
    for (const t0 of tts) if (Math.abs(t0 - x.dep) <= 480000 && !m.has(t0) && (best == null || Math.abs(t0 - x.dep) < Math.abs(best - x.dep))) best = t0;
    if (best != null) m.set(best, x);
  }
  return m;
}
/* Live-Daten der Fähren nicht abwarten, wenn der Server hängt (am 9.12. brachen Anfragen nach 11 s ab):
   nach 2,5 s mit dem Fahrplan weiter, die Live-Daten kommen beim nächsten Auffrischen dazu */
const soon = (p, ms) => Promise.race([p.catch(() => null), new Promise(r => setTimeout(() => r(null), ms))]);
async function ferryEta(v, p) {
  const incP = p === 0 ? incomingBoats(v) : null; // gleichzeitig abfragen, nicht nacheinander
  const live = await soon(ferryLive(v), 2500);
  const now = Date.now(), last = p === v.stops.length - 1;
  const off = p ? rideMin(v, 0, p) : 0, out = [], used = new Set();
  const tts = timetable(v, now - (off + 90) * 60000, 300), match = matchFerry(live, tts);
  for (const t0 of tts) {
    const x = match.get(t0);
    if (x) used.add(x);
    if (p === 0) out.push({ t: t0, co: v.co, sched: true, ferry: true, rmk: x && x.rmk ? x.rmk : '', dest: '' });
    else if (x && x.eta) out.push({ t: x.eta, co: v.co, sched: false, ferry: true, arr: last, rmk: boatText(x), dest: '', boat: x });
    // schon abgelegt laut Fahrplan, aber die Live-Daten melden kein Schiff: angekommen oder ausgefallen, also nicht mehr zeigen
    else if (live && t0 < now - 2 * 60000 && v.co === 'sunferry') continue;
    else out.push({ t: t0 + off * 60000, co: v.co, sched: true, ferry: true, arr: last, rmk: '', dest: '', t0 });
  }
  if (p > 0 && live) for (const x of live) {
    if (used.has(x) || !x.eta) continue;
    // Live-Fahrt ohne Abfahrtszeit (z. B. HKKF): die schon abgefahrene Fahrplan-Fahrt mit der nächsten Ankunft ersetzen
    let rep = -1;
    out.forEach((e, n) => { if (e.sched && e.t0 != null && e.t0 < now && Math.abs(e.t - x.eta) < 25 * 60000 && (rep < 0 || Math.abs(e.t - x.eta) < Math.abs(out[rep].t - x.eta))) rep = n; });
    if (rep >= 0) out.splice(rep, 1);
    out.push({ t: x.eta, co: v.co, sched: false, ferry: true, arr: last, rmk: boatText(x), dest: '', boat: x });
  }
  if (p === 0) assignIncoming(out, now, await incP);
  const res = out.filter(e => e.t > now - 30000).sort((a, b) => a.t - b.t);
  res.liveOk = live !== null || v.co === 'fortuneferry';
  return res;
}
/* Gegenrichtung: Fähren, die gerade zum Abfahrtsanleger von v fahren (z. B. Central → Mui Wo für die Abfahrt ab Mui Wo) */
const revCache = new Map();
function reverseFerries(v) {
  if (!revCache.has(v.i)) {
    const a = S[v.stops[0]], z = S[v.stops[v.stops.length - 1]];
    revCache.set(v.i, R.filter(x => x.co === v.co && x !== v && dist(S[x.stops[x.stops.length - 1]], a) < 150 && dist(S[x.stops[0]], z) < 400));
  }
  return revCache.get(v.i);
}
async function incomingBoats(v) {
  const lists = await Promise.all(reverseFerries(v).map(x => soon(ferryLive(x), 2500)));
  const seen = new Set(), out = [];
  for (const l of lists) for (const b of l || []) {
    const k = (b.vessel || '') + '|' + b.eta;
    if (!b.eta || b.eta < Date.now() - 2 * 60000 || seen.has(k)) continue;
    seen.add(k); out.push(b);
  }
  return out.sort((a, b) => a.eta - b.eta);
}
/* Fähre, die gerade zum Abfahrtsanleger unterwegs ist, an die erste Abfahrt hängen, die sie schaffen kann.
   Die Abfahrtszeit bleibt der Fahrplan: welches Schiff welche Fahrt übernimmt, meldet Sun Ferry nicht
   (Gegenprobe 9.12.: die 17:20 ab Central fuhr nicht mit dem Schiff, das erst 17:27 ankam). */
function assignIncoming(deps, now, inc) {
  if (!inc || !inc.length) return;
  const up = deps.filter(e => e.t > now - 30000).sort((a, b) => a.t - b.t);
  for (const b of inc) {
    const e = up.find(d => !d.incoming && d.t >= b.eta + 3 * 60000 && d.t <= b.eta + 90 * 60000);
    if (!e) continue;
    e.incoming = b;
    e.rmk = (b.fast ? 'Schnellfähre' : 'Fähre') + (b.vessel ? ' ' + b.vessel : '') + ' kommt ' + clock(b.eta) + ' an';
  }
}
async function etaFor(v, p) {
  const stop = S[v.stops[p]].id;
  const jobs = [];
  if (isFerry(v)) return ferryEta(v, p);
  if (v.co === 'mtr') jobs.push(mtrRaw(v.route, stop).then(j => {
    const blk = j && j.status !== 0 && j.data && j.data[v.route + '-' + stop];
    if (!blk) return [];
    return (blk[v.b.endsWith('UT') ? 'UP' : 'DOWN'] || []).filter(x => x.time).map(x => ({ t: hkTime(x.time), co: 'mtr', sched: false, rmk: 'Gleis ' + x.plat, dest: stName(x.dest) }));
  }));
  else if (v.co === 'nlb') jobs.push(nlbRaw(v.nlb, stop).then(d => d.filter(e => e.estimatedArrivalTime).map(e => ({ t: hkTime(e.estimatedArrivalTime), co: 'nlb', sched: +e.departed !== 1, rmk: +e.departed === 1 ? '' : 'noch nicht abgefahren', dest: '' }))));
  else if (v.co === 'kmb') jobs.push(kmbList(stop, v.route, v.b, v.st, p + 1, true));
  else {
    jobs.push(ctbRaw(stop, v.route).then(d => bestSeq(d.filter(e => v.b.includes(e.dir)), p + 1).map(e => mkEta(e, 'ctb'))));
    if (v.kb && v.kstops) jobs.push(kmbList(v.kstops[p], v.route, v.kb, v.st, p + 1, false));
  }
  const rs = await Promise.allSettled(jobs);
  if (rs.every(r => r.status === 'rejected')) return null;
  const from = Date.now() - 30000;
  return rs.flatMap(r => r.status === 'fulfilled' ? r.value : []).filter(e => e.t > from).sort((a, b) => a.t - b.t);
}

/* ---------- Standort ---------- */
const HK = { lat: 22.35, lng: 114.12 };
const DEMO = { lat: 22.2836, lng: 114.1585, src: 'demo', name: 'Central' };
let pos = null, gpsPos = null, gpsNote = '';
function startGeo() {
  if (!navigator.geolocation) { gpsNote = 'Kein GPS verfügbar'; setPos(null); return; }
  navigator.geolocation.watchPosition(p => {
    const g = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, src: 'gps' };
    if (dist(g, HK) > 60000) { gpsNote = 'Du bist gerade nicht in Hongkong'; gpsPos = null; if (!pos || pos.src !== 'manual') setPos(null); return; }
    gpsPos = g; gpsNote = '';
    if (pos && pos.src === 'manual') return;
    if (!pos || pos.src !== 'gps' || dist(pos, g) > 60) setPos(g); else pos = g;
  }, () => { gpsNote = 'Standort nicht freigegeben'; if (!pos || pos.src === 'gps') setPos(null); }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 25000 });
}
function setPos(p) {
  const old = pos; pos = p || (gpsPos || DEMO);
  if (!old || old.src !== pos.src || dist(old, pos) > 60) renderNear();
  else { const w = document.querySelector('#nearBody .where'); if (w) w.outerHTML = whereHTML(); }
  if (curTab === 'trip' && tripFrom.type === 'me') paintOD();
}
const here = () => pos || DEMO;

/* ---------- Haltestellen-Gruppen (eine "Station" = gleicher Name, wenige Meter auseinander) ---------- */
const STN = new Map();
function mkStation(ids) {
  ids = [...new Set(ids)];
  const key = ids.map(i => S[i].id).sort()[0], rep = S[SID.get(key)];
  const st = { key, ids, en: rep.en, zh: rep.zh, lat: ids.reduce((a, i) => a + S[i].lat, 0) / ids.length, lng: ids.reduce((a, i) => a + S[i].lng, 0) / ids.length, hub: ids.map(i => S[i].hub).find(Boolean) || '' };
  STN.set(key, st);
  return st;
}
const sameName = (a, b) => S[a].lc === S[b].lc || S[a].zh === S[b].zh;
function stationAt(i) { return mkStation([i, ...near(S[i], 100).filter(([j]) => sameName(i, j)).map(([j]) => j)]); }
function stationsNear(pt, r, only) {
  const used = new Set(), out = [];
  for (const [i, d] of near(pt, r)) {
    if (used.has(i) || (only && !only(S[i]))) continue;
    const g = [i, ...near(S[i], 100).filter(([j]) => !used.has(j) && sameName(i, j)).map(([j]) => j)];
    g.forEach(j => used.add(j));
    const st = mkStation(g); st.d = d; out.push(st);
  }
  return out;
}
const getStation = key => STN.get(key) || (SID.has(key) ? stationAt(SID.get(key)) : null);
const dirKey = v => v.co === 'mtr' ? (v.b.endsWith('UT') ? 'U' : 'D') : v.co === 'nlb' ? 'n' + v.nlb : v.b;
function stationLines(st) {
  const m = new Map();
  for (const i of st.ids) for (const [vi, p] of byStop[i]) {
    const v = R[vi];
    if (p === v.stops.length - 1) continue;
    const k = v.key + '|' + dirKey(v);
    const ex = m.get(k);
    if (!ex || v.st < ex.v.st) m.set(k, { v, p, i });
  }
  const out = [...m.values()];
  // Rundkurs-Variante weglassen, wenn dieselbe Linie hier auch als normale Richtung hält
  return out.filter(x => !isLoop(x.v) || !out.some(y => y !== x && y.v.key === x.v.key && !isLoop(y.v)));
}
async function stationDeps(st) {
  return Promise.all(stationLines(st).map(async L => ({ ...L, list: await etaFor(L.v, L.p) })));
}
const hubLabel = st => st.hub === 'mtr' ? ' · MTR-Station' : st.hub === 'ferry' ? ' · Fähranleger' : '';

/* ---------- Favoriten & Verlauf ---------- */
const fixKey = k => k.includes(':') ? k : 'ctb:' + k;
let favSt = LS.get('favSt', []), favRt = LS.get('favRt', []).map(fixKey), recentRt = LS.get('recentRt', []).map(fixKey), recentPl = LS.get('recentPl', []);
function toggleFavSt(key) {
  favSt = favSt.includes(key) ? favSt.filter(k => k !== key) : [...favSt, key];
  LS.set('favSt', favSt);
  document.querySelectorAll(`[data-fav="${CSS.escape(key)}"]`).forEach(b => b.classList.toggle('on', favSt.includes(key)));
  toast(favSt.includes(key) ? 'Als Favorit gespeichert' : 'Favorit entfernt');
}
function toggleFavRt(key) {
  favRt = favRt.includes(key) ? favRt.filter(k => k !== key) : [...favRt, key];
  LS.set('favRt', favRt);
  document.querySelectorAll(`[data-favrt="${CSS.escape(key)}"]`).forEach(b => b.classList.toggle('on', favRt.includes(key)));
  toast(favRt.includes(key) ? 'Linie gemerkt' : 'Linie entfernt');
  if (curTab === 'lines') renderLines();
}
const starBtn = key => `<button class="star${favSt.includes(key) ? ' on' : ''}" data-fav="${esc(key)}" aria-label="Favorit">${ICON.star}</button>`;

/* ---------- Abfahrts-Darstellung ---------- */
function minsHTML(list) {
  if (list === null) return '<div class="mins"><small>keine Live-Daten</small></div>';
  if (!list.length) return '<div class="mins"><small>nichts gemeldet</small></div>';
  const a = list[0], m = mins(a.t);
  const main = m <= 0 ? 'jetzt' : m + ' Min';
  const sub = list[1] ? 'dann ' + Math.max(0, mins(list[1].t)) + (list[2] ? ', ' + Math.max(0, mins(list[2].t)) : '') : '';
  return `<div class="mins"><b class="${a.sched ? '' : 'live'}">${main}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
}
function depRow(v, p, list, stat, mine) {
  const a = list && list[0];
  const d = (a && a.dest) || dest(v);
  const sub = a ? (a.sched ? (isFerry(v) ? 'Fahrplan · ' : 'planmäßig · ') : '<span class="dot"></span>') + (a.arr ? 'Ankunft ' : '') + clock(a.t) + (a.rmk ? ' · ' + (a.incoming ? '<span class="dot"></span>' : '') + esc(a.rmk) : '') + (a.co === 'kmb' && v.co === 'ctb' ? ' · KMB' : '') : '';
  const tag = stat ? 'div' : 'button', attr = stat ? '' : ` data-route="${v.i}" data-p="${p}"`;
  return `<${tag} class="dep${mine ? ' mine' : ''}"${attr}>${badge(v)}<span class="to">${esc(d)}${sub ? `<small>${sub}</small>` : ''}</span>${minsHTML(list)}</${tag}>`;
}
/* Fähren-Check: kommt ein Schiff rechtzeitig zum Anleger? */
function ferryCheck(v, l, depT) {
  if (!isFerry(v)) return '';
  if (l === null || l === undefined) return `<div class="infobox">Live-Daten der Fähre nicht erreichbar – Abfahrt laut Fahrplan.</div>`;
  const nx = depT ? l.find(e => Math.abs(e.t - depT) < 90000) : l[0];
  if (!nx) return '';
  if (nx.incoming) return `<div class="okbox">${ICON.check}<span><b>Mit der Fähre um ${clock(nx.t)} kannst du rechnen.</b> ${esc(nx.rmk)} – rechtzeitig vor der Abfahrt.</span></div>`;
  if (v.co === 'fortuneferry') return `<div class="infobox">Für diese Fähre gibt es keine Live-Daten, nur den Fahrplan.</div>`;
  if (l.liveOk === false) return `<div class="infobox">Live-Daten der Fähren gerade nicht erreichbar – Abfahrt ${clock(nx.t)} laut Fahrplan.</div>`;
  if (nx.t - Date.now() > 100 * 60000) return `<div class="infobox">Abfahrt ${clock(nx.t)} laut Fahrplan. Ob eine Fähre unterwegs ist, zeigt sich etwa eine Stunde vorher.</div>`;
  return `<div class="infobox">Noch keine Fähre auf dem Weg hierher gemeldet. Das Schiff kann schon am Anleger liegen – Abfahrt ${clock(nx.t)} laut Fahrplan.</div>`;
}

/* ---------- Reiter "Abfahrten" ---------- */
let nearList = [], nearFavs = [];
const visible = new Set();
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  for (const e of es) {
    const k = e.target.dataset.card;
    if (e.isIntersecting) { if (!visible.has(k)) { visible.add(k); const st = STN.get(k); if (st) fillCard(st); } }
    else visible.delete(k);
  }
}, { rootMargin: '150px' }) : null;
function whereHTML() {
  const p = here();
  let txt;
  if (p.src === 'gps') txt = `Standort: <b>${p.acc && p.acc > 80 ? 'ungenau (±' + Math.round(p.acc) + ' m)' : 'GPS'}</b>`;
  else if (p.src === 'manual') txt = `Gewählt: <b>${esc(p.name)}</b>`;
  else txt = `${esc(gpsNote || 'Suche Standort …')} · Beispiel: <b>Central</b>`;
  return `<div class="where">${ICON.pin.replace('<svg', '<svg width="16" height="16"')}<span>${txt}</span><button data-act="pickloc">Ort wählen</button></div>`;
}
function cardHTML(st, showDist) {
  const d = showDist ? `<span class="ds">${fmtDist(st.d)} · ${walkMin(st.d)} Min</span>` : '';
  return `<div class="card" data-card="${esc(st.key)}"><div class="st"><button class="nm" data-open="${esc(st.key)}" style="text-align:left"><div class="en">${esc(nm(st))}</div><div class="zh">${esc(nm2(st))}${hubLabel(st)}</div></button>${d}${starBtn(st.key)}</div><div class="deps"><div class="skel"></div></div></div>`;
}
function renderNear() {
  if (!S.length) return;
  const p = here();
  let sts = stationsNear(p, 450);
  if (sts.length < 4) sts = stationsNear(p, 1200);
  sts = sts.slice(0, 8);
  // MTR-Stationen und Fähranleger in Laufweite immer zeigen
  for (const h of stationsNear(p, 900, s => s.hub).slice(0, 3)) if (!sts.some(s => s.key === h.key || s.ids.some(i => h.ids.includes(i)))) sts.push(h);
  nearList = sts.sort((a, b) => a.d - b.d);
  const favs = favSt.map(getStation).filter(Boolean).filter(f => !nearList.some(s => s.key === f.key));
  for (const f of favs) f.d = dist(p, f);
  nearFavs = favs;
  visible.clear();
  $('#nearBody').innerHTML = whereHTML() +
    (favs.length ? '<div class="h2">Favoriten</div>' + favs.map(s => cardHTML(s, true)).join('') : '') +
    '<div class="h2">In der Nähe</div>' +
    (nearList.length ? nearList.map(s => cardHTML(s, true)).join('') : '<div class="empty"><b>Nichts in der Nähe</b>Im Umkreis von 1,2 km gibt es keine Haltestelle. Wähle einen anderen Ort.</div>');
  if (io) { io.disconnect(); document.querySelectorAll('#nearBody [data-card]').forEach(el => io.observe(el)); }
  else refreshNear();
}
function refreshNear() {
  for (const st of [...nearFavs, ...nearList]) if (!io || visible.has(st.key)) fillCard(st);
}
async function fillCard(st) {
  const deps = await stationDeps(st);
  const els = document.querySelectorAll(`[data-card="${CSS.escape(st.key)}"] .deps`);
  if (!els.length) return;
  let html;
  if (deps.length && deps.every(d => d.list === null)) html = '<div class="note">Live-Daten gerade nicht erreichbar. Prüfe die Internetverbindung.</div>';
  else {
    const seen = new Set();
    const rows = deps.filter(d => d.list && d.list.length).sort((a, b) => a.list[0].t - b.list[0].t)
      .filter(d => { const k = d.v.key + '|' + (d.list[0].dest || dest(d.v)); if (seen.has(k)) return false; seen.add(k); return true; });
    html = rows.slice(0, 5).map(d => depRow(d.v, d.p, d.list)).join('') || '<div class="note">Gerade keine Abfahrt gemeldet.</div>';
    html += `<button class="more" data-open="${esc(st.key)}">Alle Abfahrten · ${deps.length} ${deps.length === 1 ? 'Linie' : 'Linien'}</button>`;
  }
  els.forEach(e => { e.innerHTML = html; });
}
function nearSearch() {
  const q = $('#nearQ').value.trim(), box = $('#nearResults');
  if (!q) { box.innerHTML = ''; $('#nearBody').style.display = ''; return; }
  const res = searchStops(q, 12);
  $('#nearBody').style.display = 'none';
  box.innerHTML = '<div class="h2">Haltestellen und Stationen</div>' + (res.length ? '<div class="card">' + res.map(st => `<button class="row" data-open="${esc(st.key)}"><span class="ic">${ICON.stop}</span><span class="tx"><div>${esc(nm(st))}</div><small>${esc(nm2(st))}${hubLabel(st)}${st.d != null ? ' · ' + fmtDist(st.d) : ''}</small></span></button>`).join('') + '</div>' : '<div class="empty">Keine Haltestelle gefunden.</div>');
}

/* ---------- Suche ---------- */
const norm = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9㐀-鿿]+/g, ' ').trim();
let normCache = null;
function searchStops(q, max) {
  q = norm(q);
  if (!q) return [];
  if (!normCache) normCache = S.map(s => ' ' + norm(s.en) + ' ' + s.zh);
  const p = here(), seen = new Set(), hits = [];
  S.forEach((s, i) => {
    const t = normCache[i], at = t.indexOf(q);
    if (at < 0) return;
    const score = (t.startsWith(' ' + q) ? 0 : t.includes(' ' + q) ? 1 : 2) - (s.hub ? 0.6 : 0) + dist(p, s) / 20000;
    hits.push([score, i]);
  });
  hits.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [, i] of hits) {
    const k = S[i].lc + '|' + S[i].zh;
    if (seen.has(k)) continue;
    seen.add(k);
    const st = stationAt(i); st.d = dist(p, st); out.push(st);
    if (out.length >= max) break;
  }
  return out;
}
/* HK1980-Gitter -> WGS84 (für die Ortssuche der Regierung) */
function hk80(E, N) {
  const a = 6378388, f = 1 / 297, e2 = 2 * f - f * f, e4 = e2 * e2, e6 = e4 * e2, E0 = 836694.05, N0 = 819069.80;
  const lat0 = (22 + 18 / 60 + 43.68 / 3600) * Math.PI / 180, lon0 = (114 + 10 / 60 + 42.80 / 3600) * Math.PI / 180;
  const A0 = 1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256;
  const M = q => a * (A0 * q - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * q) + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * q) - (35 * e6 / 3072) * Math.sin(6 * q));
  const mu = (M(lat0) + (N - N0)) / (a * A0), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
  const ep2 = e2 / (1 - e2), s = Math.sin(p1), c = Math.cos(p1), t = Math.tan(p1);
  const C1 = ep2 * c * c, T1 = t * t, N1 = a / Math.sqrt(1 - e2 * s * s), R1 = a * (1 - e2) / Math.pow(1 - e2 * s * s, 1.5), D = (E - E0) / N1;
  const lat = p1 - (N1 * t / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6 / 720);
  const lon = lon0 + (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5 / 120) / c;
  return { lat: lat * 180 / Math.PI - 5.5 / 3600, lng: lon * 180 / Math.PI + 8.8 / 3600 };
}
/* Adresse aufbereiten: Abkürzungen ausschreiben, Bezirks-Zusätze weglassen, Varianten ohne Hausnummer */
const AREA = /^(hong ?kong|hk|h\.k\.|new territories|n\.?t\.?|kowloon|lantau|lantau island|islands district|china|sar)$/i;
function addrVariants(q) {
  const parts = q.split(',').map(x => x.trim()).filter(x => x && !AREA.test(x)).map(x => x
    .replace(/\s+st\.?$/i, ' Street').replace(/\s+rd\.?$/i, ' Road').replace(/\s+ave?\.?$/i, ' Avenue')
    .replace(/\s+bldg\.?$/i, ' Building').replace(/\s+ctr\.?$/i, ' Centre').replace(/\s+ln\.?$/i, ' Lane'));
  if (!parts.length) return [q.trim()];
  const all = parts.join(', '), first = parts[0], firstNoNum = first.replace(/^(no\.?\s*)?\d+[a-z]?[\s,-]+/i, '').trim();
  return [...new Set([all, first, firstNoNum, firstNoNum + (parts[1] ? ', ' + parts[1] : '')])].filter(x => x.length >= 2);
}
async function geoGov(q) {
  try {
    const j = await getJSON('https://geodata.gov.hk/gs/api/v1.0.0/locationSearch?q=' + encodeURIComponent(q), 6000);
    if (!Array.isArray(j)) return null;
    return j.slice(0, 8).map(x => ({ type: 'place', ...hk80(+x.x, +x.y), name: settings.lang === 'zh' ? (x.nameZH || tidy(x.nameEN)) : (tidy(x.nameEN) || x.nameZH), sub: settings.lang === 'zh' ? x.addressZH : tidy(x.addressEN || x.districtEN || '') }));
  } catch (e) { return null; }
}
async function geoPhoton(q) {
  try {
    const j = await getJSON('https://photon.komoot.io/api/?limit=8&lang=en&bbox=113.8,22.13,114.45,22.57&q=' + encodeURIComponent(q), 6000);
    return (j.features || []).map(f => {
      const p = f.properties || {}, c = f.geometry.coordinates;
      const name = p.name || [p.street, p.housenumber].filter(Boolean).join(' ') || q;
      return { type: 'place', lat: c[1], lng: c[0], name, sub: [p.name && p.street ? [p.street, p.housenumber].filter(Boolean).join(' ') : '', p.district || p.locality || p.city].filter(Boolean).join(', ') };
    });
  } catch (e) { return null; }
}
async function geoOSM(q) {
  try {
    const j = await getJSON('https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=hk&limit=8&accept-language=en&q=' + encodeURIComponent(q), 6000);
    return j.map(x => ({ type: 'place', lat: +x.lat, lng: +x.lon, name: x.name || x.display_name.split(',')[0], sub: x.display_name.split(',').slice(1, 3).join(',').trim() }));
  } catch (e) { return null; }
}
async function searchPlaces(q) {
  const vs = addrVariants(q);
  let reached = false;
  for (const src of [geoGov, geoPhoton, geoOSM]) {
    for (const v of vs) {
      const r = await src(v);
      if (r === null) break;          // Dienst nicht erreichbar: nächsten probieren
      reached = true;
      if (r.length) return r;
    }
  }
  return reached ? [] : null;
}

/* ---------- Auswahl-Overlay (Start, Ziel, Ort) ---------- */
let pickCb = null, pickItems = [], pickMode = '', pickTimer = 0, pickSeq = 0;
function openPicker(mode, cb) {
  pickMode = mode; pickCb = cb;
  $('#pickQ').value = '';
  $('#pickQ').placeholder = mode === 'loc' ? 'Wo bist du? Hotel, Ort, Haltestelle' : 'Haltestelle, Station, Ort, Adresse';
  $('#pick').classList.add('on');
  history.pushState({ pick: 1 }, '');
  renderPick();
  setTimeout(() => $('#pickQ').focus(), 60);
}
function closePicker() { $('#pick').classList.remove('on'); pickCb = null; }
function pickRow(item, icon, title, sub) {
  pickItems.push(item);
  return `<button class="row" data-pk="${pickItems.length - 1}"><span class="ic${icon === 'me' ? ' me' : ''}">${ICON[icon]}</span><span class="tx"><div>${esc(title)}</div>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
}
function renderPick(places) {
  const q = $('#pickQ').value.trim();
  pickItems = [];
  let h = '';
  if (!q) {
    const top = [pickRow({ type: 'map' }, 'map', 'Auf der Karte wählen', 'Pin genau setzen, z. B. auf ein Haus')];
    if (pickMode !== 'loc' || gpsPos) top.push(pickRow({ type: 'me' }, 'me', pickMode === 'loc' ? 'GPS-Standort verwenden' : 'Mein Standort', pickMode === 'loc' ? '' : (here().src === 'demo' ? 'unbekannt – Beispiel Central' : '')));
    if (top.length) h += '<div class="card">' + top.join('') + '</div>';
    const fav = favSt.map(getStation).filter(Boolean);
    if (fav.length) h += '<div class="h2">Favoriten</div><div class="card">' + fav.map(st => pickRow({ type: 'stop', key: st.key, name: nm(st), lat: st.lat, lng: st.lng }, 'star', nm(st), nm2(st))).join('') + '</div>';
    if (recentPl.length) h += '<div class="h2">Zuletzt</div><div class="card">' + recentPl.map(p => pickRow(p, p.type === 'stop' ? 'stop' : 'pin', p.name, p.sub)).join('') + '</div>';
  } else {
    const st = searchStops(q, 6);
    h += '<div class="h2">Haltestellen und Stationen</div>' + (st.length ? '<div class="card">' + st.map(s => pickRow({ type: 'stop', key: s.key, name: nm(s), sub: nm2(s), lat: s.lat, lng: s.lng }, 'stop', nm(s), nm2(s) + hubLabel(s) + ' · ' + fmtDist(s.d))).join('') + '</div>' : '<div class="note">Keine Haltestelle mit diesem Namen.</div>');
    h += '<div class="h2">Orte und Adressen</div>';
    if (places === undefined) h += '<div class="card"><div class="skel"></div></div>';
    else if (places === null) h += '<div class="note">Ortssuche gerade nicht erreichbar.</div>';
    else if (!places.length) h += '<div class="note">Kein Ort gefunden. Tipp: nur Straße und Ort eingeben oder den Punkt auf der Karte setzen.</div>';
    else h += '<div class="card">' + places.map(p => pickRow(p, 'pin', p.name, p.sub)).join('') + '</div>';
    h += '<div class="card" style="margin-top:12px">' + pickRow({ type: 'map' }, 'map', 'Auf der Karte wählen', 'Pin genau setzen') + '</div>';
  }
  $('#pickList').innerHTML = h;
}
function onPickInput() {
  renderPick();
  clearTimeout(pickTimer);
  const q = $('#pickQ').value.trim();
  if (q.length < 2) return;
  const my = ++pickSeq;
  pickTimer = setTimeout(async () => { const pl = await searchPlaces(q); if (my === pickSeq && $('#pickQ').value.trim() === q) renderPick(pl); }, 450);
}
function remember(item) { if (item.type !== 'me') { recentPl = [item, ...recentPl.filter(p => p.name !== item.name || dist(p, item) > 30)].slice(0, 8); LS.set('recentPl', recentPl); } }
function choosePick(i) {
  const item = pickItems[i];
  if (!item) return;
  if (item.type === 'map') {
    const c = pickMode === 'to' && tripTo ? placePt(tripTo) : pickMode === 'from' && tripFrom.type !== 'me' ? tripFrom : here();
    return openMapPick(c);
  }
  remember(item);
  const cb = pickCb;
  history.back();
  cb && cb(item);
}

/* ---------- Punkt auf der Karte wählen ---------- */
let mpMap = null;
async function openMapPick(c) {
  $('#mpName').value = '';
  $('#mapPick').classList.add('on');
  history.pushState({ mp: 1 }, '');
  let L;
  try { L = await leaflet(); } catch (e) { $('#mpNear').textContent = 'Karte nicht verfügbar (offline).'; return; }
  if (!mpMap) {
    mpMap = L.map('mpMap', { zoomControl: false });
    mpMap.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mpMap);
    mpMap.on('moveend', mpUpdate);
  }
  mpMap.setView([c.lat, c.lng], 16);
  setTimeout(() => { mpMap.invalidateSize(); mpUpdate(); }, 60);
}
function mpUpdate() {
  if (!mpMap) return;
  const c = mpMap.getCenter(), n = near({ lat: c.lat, lng: c.lng }, 800)[0];
  $('#mpNear').innerHTML = n ? `Nächste Haltestelle: <b>${esc(nm(S[n[0]]))}</b> · ${fmtDist(n[1])}` : 'Keine Haltestelle im Umkreis von 800 m.';
}
function mpChoose() {
  if (!mpMap) return;
  const c = mpMap.getCenter(), n = near({ lat: c.lat, lng: c.lng }, 800)[0];
  const item = { type: 'place', lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6), name: $('#mpName').value.trim() || 'Punkt auf der Karte', sub: n ? 'bei ' + nm(S[n[0]]) : '' };
  remember(item);
  const cb = pickCb;
  $('#mapPick').classList.remove('on');
  history.go(-2);
  cb && cb(item);
}

/* ---------- Detailseiten (Stapel, Zurück-Taste von Android schließt) ---------- */
const stack = [];
let maps = [];
function killMaps() { maps.forEach(m => { try { m.remove(); } catch (e) { /* egal */ } }); maps = []; }
function pushSheet(view) { stack.push(view); history.pushState({ s: stack.length }, ''); showTop(); }
function showTop() {
  const v = stack[stack.length - 1], sh = $('#sheet');
  killMaps();
  if (!v) { sh.classList.remove('on'); $('#sheetBody').innerHTML = ''; return; }
  sh.classList.add('on');
  $('#sheetTitle').textContent = v.title;
  $('#sheetAct').innerHTML = v.act ? v.act() : '';
  const b = $('#sheetBody');
  b.scrollTop = 0;
  v.render(b);
  if (v.update) v.update();
}
const topView = () => stack[stack.length - 1];

/* Karte (Leaflet, wird erst bei Bedarf geladen) */
let leafletP = null;
function leaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletP) leafletP = new Promise((ok, no) => {
    const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'vendor/leaflet.css'; document.head.appendChild(c);
    const s = document.createElement('script'); s.src = 'vendor/leaflet.js'; s.onload = () => ok(window.L); s.onerror = () => { leafletP = null; no(); }; document.head.appendChild(s);
  });
  return leafletP;
}
async function drawMap(el, spec) {
  let L;
  try { L = await leaflet(); } catch (e) { el.innerHTML = '<div class="note">Karte nicht verfügbar (offline).</div>'; el.style.height = 'auto'; return null; }
  if (!el.isConnected) return null;
  const m = L.map(el, { zoomControl: false, attributionControl: true });
  m.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  maps.push(m);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
  const h = { m, L, grp: L.layerGroup().addTo(m) };
  paintMap(h, spec);
  setTimeout(() => m.invalidateSize(), 260);
  return h;
}
function paintMap(h, spec) {
  const { m, L, grp } = h, pts = [];
  grp.clearLayers();
  for (const ln of spec.lines || []) { L.polyline(ln.pts, { color: ln.color || '#e0a800', weight: ln.w || 6, opacity: ln.op || .95, dashArray: ln.dash || null }).addTo(grp); if (ln.fit !== false) pts.push(...ln.pts); }
  for (const d of spec.dots || []) {
    const c = L.circleMarker([d.lat, d.lng], { radius: d.r || 5, color: d.stroke || '#1a1400', weight: 2, fillColor: d.fill || '#ffc72c', fillOpacity: 1 }).addTo(grp);
    if (d.tip) c.bindTooltip(d.tip);
    if (d.fit !== false) pts.push([d.lat, d.lng]);
  }
  for (const b of spec.boats || []) L.circleMarker([b.lat, b.lng], { radius: 9, color: '#fff', weight: 3, fillColor: '#0b4f7c', fillOpacity: 1 }).addTo(grp).bindTooltip(b.tip, { permanent: true, direction: 'top', offset: [0, -8] });
  if (spec.me) L.circleMarker([spec.me.lat, spec.me.lng], { radius: 7, color: '#fff', weight: 3, fillColor: '#2f7bf5', fillOpacity: 1 }).addTo(grp);
  if (spec.center) m.setView(spec.center, spec.zoom || 17);
  else if (pts.length > 1) m.fitBounds(pts, { padding: [24, 24], maxZoom: 17 });
  else if (pts.length) m.setView(pts[0], 17);
}

/* ---------- Popup: Abfahrten an einer Haltestelle prüfen, ohne die Verbindung zu verlassen ---------- */
let popView = null, popThen = null;
function openPop(view) {
  popView = view;
  $('#pop').classList.add('on');
  history.pushState({ pop: 1 }, '');
  view.render($('#popIn'));
  $('#popIn').scrollTop = 0;
  view.update();
}
function closePop() {
  $('#pop').classList.remove('on');
  popView = null; $('#popIn').innerHTML = '';
  const t = popThen; popThen = null;
  if (t) setTimeout(t, 30);
}
function openStopPop(si, vi, p, depT, k) {
  const st = stationAt(si), v = vi != null ? R[vi] : null;
  const alts = v && k != null && isBus(v) ? equivLegs({ v, p, k }) : v ? [{ v, p, k }] : [];
  const names = [...new Set(alts.map(a => lbl(a.v)))].join(', ');
  openPop({
    st,
    render(b) {
      b.innerHTML = `<div class="pophd"><div><div class="en">${esc(nm(st))}</div><div class="zh">${esc(nm2(st))}${hubLabel(st)}</div></div><button class="ib" data-act="popclose" aria-label="Schließen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
        ${v ? `<div class="h2">Deine Verbindung: ${esc(names)} → ${esc(k != null ? nm(S[v.stops[k]]) : dest(v))}</div><div id="popMine"><div class="card"><div class="skel"></div></div></div>` : ''}
        ${st.hub === 'ferry' ? '<div id="popInc"></div>' : ''}
        <div class="h2">Alle Abfahrten hier</div><div class="card" id="popAll"><div class="skel"></div><div class="skel"></div></div>
        <button class="btn ghost" data-act="popfull" style="width:100%;margin-top:12px">Haltestelle mit Karte öffnen</button>`;
    },
    async update() {
      const self = this;
      if (v) Promise.all(alts.map(a => etaFor(a.v, a.p).then(l => ({ a, l })))).then(res => {
        if (popView !== self) return;
        const fail = res.every(r => r.l === null);
        const all = res.flatMap(r => (r.l || []).map(e => ({ a: r.a, e }))).sort((x, y) => x.e.t - y.e.t);
        const mine = depT ? all.reduce((b, x) => (x.a.v === v && (!b || Math.abs(x.e.t - depT) < Math.abs(b.e.t - depT)) ? x : b), null) : null;
        const rows = fail ? '<div class="note">Live-Daten gerade nicht erreichbar.</div>' : all.length ? all.slice(0, 6).map(x => depRow(x.a.v, x.a.p, [x.e], true, x === mine)).join('') : '<div class="note">Gerade keine Abfahrt gemeldet.</div>';
        const l0 = (res.find(r => r.a.v === v) || res[0]).l;
        $('#popMine').innerHTML = ferryCheck(v, l0, mine ? mine.e.t : null) + '<div class="card">' + rows + '</div>';
      });
      if (st.hub === 'ferry') incomingHere(st).then(h => { if (popView === self && $('#popInc')) $('#popInc').innerHTML = h; });
      const deps = await stationDeps(st);
      if (popView !== self) return;
      const all = [];
      for (const d of deps) if (d.list) d.list.forEach(e => all.push({ d, e }));
      all.sort((a, b) => a.e.t - b.e.t);
      $('#popAll').innerHTML = deps.length && deps.every(d => d.list === null) ? '<div class="note">Live-Daten gerade nicht erreichbar.</div>' : all.slice(0, 20).map(x => depRow(x.d.v, x.d.p, [x.e], true, v && alts.some(a => a.v.key === x.d.v.key) && depT && Math.abs(x.e.t - depT) < 90000)).join('') || '<div class="note">Gerade keine Abfahrt gemeldet.</div>';
    }
  });
}
/* Fähren, die gerade zu diesem Anleger unterwegs sind (für Popup) */
async function incomingHere(st) {
  const jobs = [];
  for (const i of st.ids) for (const [vi, p] of byStop[i]) { const v = R[vi]; if (isFerry(v) && p === v.stops.length - 1) jobs.push(ferryEta(v, p).then(list => ({ v, list }))); }
  const rows = []; let fail = false;
  for (const { v, list } of await Promise.all(jobs)) { if (list.liveOk === false && v.co !== 'fortuneferry') fail = true; for (const e of list.filter(e => !e.sched)) rows.push({ v, e }); }
  rows.sort((a, b) => a.e.t - b.e.t);
  if (!rows.length) return `<div class="h2">Unterwegs hierher</div><div class="note card">${fail ? 'Live-Daten der Fähren gerade nicht erreichbar.' : 'Gerade ist keine Fähre hierher unterwegs.'}</div>`;
  return `<div class="h2">Unterwegs hierher</div><div class="card">${rows.map(({ v, e }) => `<div class="dep">${badge(v)}<span class="to">aus ${esc(orig(v))}<small><span class="dot"></span>Ankunft ${clock(e.t)}${e.rmk ? ' · ' + esc(e.rmk) : ''}</small></span><div class="mins"><b class="live">${mins(e.t) <= 0 ? 'jetzt' : mins(e.t) + ' Min'}</b></div></div>`).join('')}</div>`;
}

/* ---------- Haltestellen-Ansicht ---------- */
function openStation(key) {
  const st = getStation(key);
  if (!st) return;
  let filter = '';
  pushSheet({
    title: 'Abfahrten', act: () => starBtn(st.key),
    render(b) {
      const lines = stationLines(st);
      const keys = [...new Map(lines.map(l => [l.v.key, l.v])).values()];
      b.innerHTML = `<div class="map" id="stMap"></div><div class="hd"><div class="en">${esc(nm(st))}</div><div class="zh">${esc(nm2(st))}${hubLabel(st)}</div></div>
        <div class="chips" id="stChips"><button class="chip on" data-flt="">Alle</button>${keys.map(v => `<button class="chip" data-flt="${esc(v.key)}">${esc(v.co === 'mtr' ? (MTRL[v.route] || [v.route])[0] : isFerry(v) ? 'Fähre ' + dest(v) : v.route)}</button>`).join('')}</div>
        <div id="stArr"></div><div class="card" id="stDeps"><div class="skel"></div><div class="skel"></div></div><div id="stRest"></div>
        <div class="small">Grün heißt live: Busse per GPS, MTR-Zugdaten, Fähren auf dem Wasser mit echter Ankunftszeit. „planmäßig“ und „Fahrplan“ heißen: nur Fahrplanzeit. Fähren fahren nach Fahrplan ab, live wird es, sobald sie abgelegt haben.</div>`;
      const me = here();
      drawMap($('#stMap'), { dots: st.ids.map(i => ({ lat: S[i].lat, lng: S[i].lng, r: 7, tip: nm(S[i]) })), me: me.src === 'demo' ? null : me, center: [st.lat, st.lng], zoom: 17 });
    },
    async update() {
      if (st.hub === 'ferry') this.arrivals();
      const deps = await stationDeps(st);
      if (!$('#stDeps') || topView() !== this) return;
      this.deps = deps;
      this.paint();
    },
    async arrivals() {
      const rows = [];
      let fail = false;
      this.nextPlan = null;
      const jobs = [];
      for (const i of st.ids) for (const [vi, p] of byStop[i]) {
        const v = R[vi];
        if (isFerry(v) && p === v.stops.length - 1) jobs.push(ferryEta(v, p).then(list => ({ v, list })));
      }
      for (const { v, list } of await Promise.all(jobs)) {
        if (list.liveOk === false && v.co !== 'fortuneferry') fail = true;
        for (const e of list.filter(e => !e.sched)) rows.push({ v, e });
        const nx = list.find(e => e.sched);
        if (nx && (!this.nextPlan || nx.t < this.nextPlan.t)) this.nextPlan = { t: nx.t, v };
      }
      const box = $('#stArr');
      if (!box || topView() !== this) return;
      rows.sort((a, b) => a.e.t - b.e.t);
      box.innerHTML = rows.length ? `<div class="h2">Unterwegs hierher</div><div class="card">${rows.map(({ v, e }) => { const m = mins(e.t); return `<button class="dep" data-route="${v.i}" data-p="${v.stops.length - 1}">${badge(v)}<span class="to">aus ${esc(orig(v))}<small>${e.sched ? 'Fahrplan · ' : '<span class="dot"></span>'}Ankunft ${clock(e.t)}${e.rmk ? ' · ' + esc(e.rmk) : ''}</small></span><div class="mins"><b class="${e.sched ? '' : 'live'}">${m <= 0 ? 'jetzt' : m + ' Min'}</b></div></button>`; }).join('')}</div><div class="h2">Abfahrten</div>` : `<div class="h2">Unterwegs hierher</div><div class="note card">${fail ? 'Live-Daten der Fähren gerade nicht erreichbar – unten steht der Fahrplan.' : 'Gerade ist keine Fähre hierher unterwegs.'}${this.nextPlan ? ' Nächste Ankunft laut Fahrplan: ' + clock(this.nextPlan.t) + ' aus ' + esc(orig(this.nextPlan.v)) + '.' : ''}</div><div class="h2">Abfahrten</div>`;
    },
    paint() {
      const deps = this.deps || [], box = $('#stDeps');
      if (!box) return;
      if (deps.length && deps.every(d => d.list === null)) { box.innerHTML = '<div class="note">Live-Daten gerade nicht erreichbar.</div>'; return; }
      const all = [];
      for (const d of deps) if (d.list && (!filter || d.v.key === filter)) d.list.forEach(e => all.push({ d, e }));
      all.sort((a, b) => a.e.t - b.e.t);
      box.innerHTML = all.slice(0, 40).map(x => depRow(x.d.v, x.d.p, [x.e])).join('') || '<div class="note">Gerade keine Abfahrt gemeldet.</div>';
      const none = deps.filter(d => d.list && !d.list.length && (!filter || d.v.key === filter));
      $('#stRest').innerHTML = none.length ? `<div class="h2">Ohne gemeldete Abfahrt</div><div class="card">${none.map(d => `<button class="row" data-route="${d.v.i}" data-p="${d.p}">${badge(d.v)}<span class="tx"><div>${esc(dest(d.v))}</div><small>${serviceText(d.v)}</small></span></button>`).join('')}</div>` : '';
    },
    filter(f) { filter = f; document.querySelectorAll('#stChips .chip').forEach(c => c.classList.toggle('on', c.dataset.flt === f)); this.paint(); }
  });
}
function serviceText(v) {
  if (isFerry(v)) { const n = timetable(v, Date.now(), 24 * 60)[0]; return n ? 'nächste Fähre ' + clock(n) : 'heute keine Fahrt mehr'; }
  const s = service(v, Date.now()), t = todayInfo(v);
  if (!s.known) return v.co === 'mtr' ? 'kein Zug gemeldet' : 'Betriebszeiten unbekannt';
  if (!t || t.none) return 'fährt heute nicht';
  if (!s.run) return 'jetzt kein Betrieb · heute ' + t.span;
  return 'heute ' + t.span;
}

/* ---------- Linien-Ansicht ---------- */
/* Offizielle Sun-Ferry-Seite mit Spalte „Ferry Status“ (z. B. „Sailing“ für bestätigte Abfahrten) */
function sunLink(v) {
  if (v.co !== 'sunferry' || !/^[A-Z]{4}$/.test(v.route)) return '';
  const d = new Date(Date.now() + H8), date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  const url = `https://www.sunferry.com.hk/en/route-and-fare?origin=${v.route.slice(0, 2)}&destination=${v.route.slice(2)}&departure_date=${date}&departure_time=${encodeURIComponent(time)}&vessel_type=any`;
  return `<div class="small" style="padding:0 4px 12px;font-size:14px"><a href="${esc(url)}" target="_blank" rel="noopener" style="color:var(--act);font-weight:600">Status bei Sun Ferry ansehen</a> · dort steht „Sailing“, wenn eine Abfahrt bestätigt ist.</div>`;
}
const routeTitle = v => v.co === 'mtr' ? (MTRL[v.route] || [v.route])[0] : isFerry(v) ? 'Fähre' : 'Linie ' + v.route;
function openRoute(vi, p) {
  const v0 = R[vi];
  recentRt = [v0.key, ...recentRt.filter(r => r !== v0.key)].slice(0, 8); LS.set('recentRt', recentRt);
  const view = {
    title: routeTitle(v0), v: v0, open: new Set(), focus: p,
    act: () => `<button class="star${favRt.includes(v0.key) ? ' on' : ''}" data-favrt="${esc(v0.key)}" aria-label="Linie merken">${ICON.star}</button>`,
    render(b) {
      const v = this.v, variants = ROUTES.get(v.key) || [v], me = here();
      if (this.focus == null) {
        let best = null;
        v.stops.forEach((s, k) => { const d = dist(me, S[s]); if (k < v.stops.length - 1 && (!best || d < best[1])) best = [k, d]; });
        this.focus = best && best[1] < 1500 ? best[0] : null;
        this.meStop = this.focus;
      }
      if (this.focus != null) this.open.add(this.focus);
      const info = todayInfo(v), f = fareAt(v, 0);
      const facts = [`<b>${esc(opName(v))}</b>`];
      if (isFerry(v)) {
        const n = timetable(v, Date.now(), 24 * 60).slice(0, 6);
        facts.push(n.length ? `nächste Abfahrten ab ${esc(orig(v))}: <b>${n.map(clock).join(', ')}</b>` : 'heute keine Fahrt mehr');
      } else if (info && !info.none) { facts.push(`heute <b>${info.span}</b>`); if (info.hw) facts.push(`alle <b>${info.hw} Min</b>`); }
      else if (info && info.none) facts.push('<b>fährt heute nicht</b>');
      if (v.jt) facts.push(`Fahrzeit <b>ca. ${v.jt} Min</b>`);
      if (f) facts.push(`ab <b>${money(f)}</b>`);
      if (v.kb) facts.push('mit KMB (rot markiert)');
      b.innerHTML = `<div class="map tall" id="rtMap"></div>
        <div class="hd">${badge(v)} <span class="en" style="font-size:18px">&nbsp;→ ${esc(dest(v))}</span><div class="zh">ab ${esc(orig(v))}</div></div>
        ${variants.length > 1 ? `<div class="chips">${variants.map(x => `<button class="chip${x === v ? ' on' : ''}" data-var="${x.i}">→ ${esc(dest(x))}${x.st > 1 && isBus(x) ? ' · Sonderfahrt' : ''}</button>`).join('')}</div>` : ''}
        <div class="facts">${facts.map(f => `<span>${f}</span>`).join('')}</div>
        ${isFerry(v) ? '<div class="small" id="rtLive" style="padding:0 4px 10px;font-size:14px">Live-Daten werden geladen …</div>' : ''}
        ${sunLink(v)}
        <div class="card sl" id="rtStops" style="--lc:${lineColor(v)}">${v.stops.map((s, k) => this.stopHTML(k)).join('')}</div>
        <div class="small">Tippe auf eine Haltestelle für die nächsten Abfahrten.</div>`;
      const pts = v.stops.map(s => [S[s].lat, S[s].lng]), col = lineColor(v);
      const spec = { lines: [{ pts, color: col }], dots: v.stops.map((s, k) => ({ lat: S[s].lat, lng: S[s].lng, r: k === this.focus ? 8 : 4, fill: k === this.focus ? '#2f7bf5' : '#fff', stroke: k === this.focus ? '#fff' : col, tip: (k + 1) + '. ' + nm(S[s]) })), me: me.src === 'demo' ? null : me };
      this.spec = spec; this.h = null;
      drawMap($('#rtMap'), spec).then(h => { this.h = h; if (isFerry(v)) this.boats(); });
      if (this.focus != null) setTimeout(() => { const el = document.querySelector(`#rtStops [data-stop="${this.focus}"]`); if (el) el.scrollIntoView({ block: 'center' }); }, 300);
    },
    stopHTML(k) {
      const s = S[this.v.stops[k]], last = k === this.v.stops.length - 1;
      return `<button class="s${k === this.meStop ? ' me' : ''}" data-stop="${k}"><span class="tx">${esc(nm(s))}<small>${esc(nm2(s))}${k === this.meStop ? ' · in deiner Nähe' : ''}</small></span><span class="q">${last ? 'Endstation' : ''}</span></button>` +
        (this.open.has(k) && !last ? `<div class="eta" id="eta${k}"><span class="small" style="padding:0">lädt …</span></div>` : '');
    },
    async update() { for (const k of this.open) this.fillEta(k); if (isFerry(this.v)) this.boats(); },
    async boats() {
      const v = this.v;
      let live = null;
      try { live = await ferryLive(v); } catch (e) { live = null; }
      if (topView() !== this || this.v !== v) return;
      const box = $('#rtLive');
      const sail = (live || []).filter(x => x.eta && x.eta > Date.now() - 60000);
      let inc = [];
      try { inc = (await incomingBoats(v)).slice(0, 2); } catch (e) { inc = []; }
      if (topView() !== this || this.v !== v) return;
      if (box) box.innerHTML = live === null ? (v.co === 'fortuneferry' ? 'Für diese Fähre gibt es keine Live-Daten, nur den Fahrplan.' : 'Live-Daten der Fähre gerade nicht erreichbar.')
        : sail.length ? sail.map(x => `<span class="live">● live</span> ${x.fast ? 'Schnellfähre ' : ''}${x.vessel ? esc(x.vessel) + ' · ' : ''}${x.dep ? 'ab ' + clock(x.dep) + ' · ' : ''}Ankunft <b>${clock(x.eta)}</b>${x.rmk ? ' · ' + esc(x.rmk) : ''}`).join('<br>')
        : 'Gerade ist keine Fähre dieser Linie unterwegs.';
      if (box && inc.length) box.innerHTML += '<br>' + inc.map(x => `<span class="live">● live</span> auf dem Weg nach ${esc(orig(v))}: ${x.fast ? 'Schnellfähre ' : ''}${x.vessel ? esc(x.vessel) + ' · ' : ''}Ankunft <b>${clock(x.eta)}</b>`).join('<br>');
      if (this.h) paintMap(this.h, { ...this.spec, boats: [...sail, ...inc].filter(x => x.lat && x.lng).map(x => ({ lat: x.lat, lng: x.lng, tip: (x.vessel ? x.vessel + ' · ' : '') + (inc.includes(x) ? 'nach ' + orig(v) + ' ' : 'an ') + clock(x.eta) })) });
    },
    async fillEta(k) {
      const list = await etaFor(this.v, k), el = document.getElementById('eta' + k);
      if (!el || topView() !== this) return;
      const key = stationAt(this.v.stops[k]).key;
      let h;
      if (list === null) h = '<span>Live-Daten nicht erreichbar</span>';
      else if (!list.length) h = `<span style="color:var(--mut)">nichts gemeldet · ${esc(serviceText(this.v))}</span>`;
      else h = list.slice(0, 3).map(e => { const m = mins(e.t); return `<span class="${e.sched ? '' : 'live'}">${m <= 0 ? 'jetzt' : m + ' Min'} <small style="color:var(--mut);font-weight:400">${clock(e.t)}${e.sched ? ' plan' : ''}${e.co === 'kmb' && this.v.co === 'ctb' ? ' KMB' : ''}</small></span>`; }).join('');
      el.innerHTML = h + `<button style="color:var(--act);font-weight:600" data-open="${esc(key)}">Alles hier</button>`;
    },
    toggle(k) {
      if (k === this.v.stops.length - 1) return;
      if (this.open.has(k)) this.open.delete(k); else this.open.add(k);
      const btn = document.querySelector(`#rtStops [data-stop="${k}"]`), nxt = btn && btn.nextElementSibling;
      if (nxt && nxt.classList.contains('eta')) nxt.remove();
      if (this.open.has(k) && btn) { btn.insertAdjacentHTML('afterend', `<div class="eta" id="eta${k}"><span class="small" style="padding:0">lädt …</span></div>`); this.fillEta(k); }
    },
    variant(i) { killMaps(); this.v = R[i]; this.open = new Set(); this.focus = null; this.meStop = null; this.render($('#sheetBody')); this.update(); }
  };
  pushSheet(view);
}

/* ---------- Reiter "Linien" ---------- */
const LFILT = [['', 'Alle'], ['ctb', 'Citybus'], ['kmb', 'KMB'], ['nlb', 'NLB · Lantau'], ['mtr', 'MTR'], ['ferry', 'Fähren']];
let lineFilt = LS.get('lineFilt', '');
const inFilt = v => !lineFilt || (lineFilt === 'ferry' ? isFerry(v) : v.co === lineFilt);
function renderLines() {
  const raw = $('#lineQ').value.trim(), q = raw.toUpperCase().replace(/\s+/g, ''), ql = norm(raw);
  const firsts = [...ROUTES.values()].map(l => l[0]).filter(inFilt);
  const match = v => !q || (isBus(v) ? v.route.startsWith(q) : (v.route.startsWith(q) || norm((MTRL[v.route] || [''])[0] + ' ' + v.oen + ' ' + v.den).includes(ql)));
  const buses = firsts.filter(v => isBus(v) && match(v)), rails = firsts.filter(v => v.co === 'mtr' && match(v)), ferries = firsts.filter(v => isFerry(v) && match(v));
  let h = `<div class="chips" style="margin-top:8px">${LFILT.map(([k, t]) => `<button class="chip${k === lineFilt ? ' on' : ''}" data-lfilt="${k}">${t}</button>`).join('')}</div>`;
  if (!q) {
    const fav = favRt.map(k => ROUTES.get(k)).filter(Boolean).map(l => l[0]);
    if (fav.length) h += '<div class="h2">Gemerkte Linien</div>' + routeRows(fav, true);
    const rec = recentRt.map(k => ROUTES.get(k)).filter(Boolean).map(l => l[0]);
    if (rec.length) h += '<div class="h2">Zuletzt angesehen</div><div class="grid">' + rec.map(v => `<button data-line="${esc(v.key)}">${badge(v)}</button>`).join('') + '</div>';
  }
  if (rails.length) h += '<div class="h2">MTR</div>' + routeRows(rails, false);
  if (ferries.length) h += '<div class="h2">Fähren</div>' + routeRows(ferries, false);
  if (buses.length) {
    if (q && buses.length <= 8) h += '<div class="h2">Richtungen</div>' + routeRows(buses, true);
    h += `<div class="h2">Busse</div><div class="grid">${buses.map(v => `<button data-line="${esc(v.key)}">${badge(v)}</button>`).join('')}</div>`;
  }
  if (!buses.length && !rails.length && !ferries.length) h += '<div class="empty"><b>Nichts gefunden</b>Keine Linie passt zu deiner Eingabe.</div>';
  h += '<div class="small" style="margin-top:14px">Gelb = Citybus, Rot = KMB, Blau = NLB (Lantau). Bei Citybus: rot markiert = gemeinsam mit KMB, Dunkelblau = Nachtbus, Türkis = Flughafen.</div>';
  $('#lineBody').innerHTML = h;
}
function routeRows(list, bothDirs) {
  const rows = bothDirs ? list.flatMap(v => (ROUTES.get(v.key) || [v]).filter((x, n, a) => a.findIndex(y => dirKey(y) === dirKey(x)) === n)) : list;
  return '<div class="card">' + rows.map(v => {
    const title = v.co === 'mtr' && !bothDirs ? esc((MTRL[v.route] || [v.route])[0]) : '→ ' + esc(dest(v));
    const sub = v.co === 'mtr' && !bothDirs ? esc(orig(v)) + ' ⇄ ' + esc(dest(v)) : (isFerry(v) ? esc(OPS[v.co].n) + ' · ' : '') + 'ab ' + esc(orig(v));
    return `<button class="row" data-route="${v.i}">${badge(v)}<span class="tx"><div>${title}</div><small>${sub}</small></span></button>`;
  }).join('') + '</div>';
}

/* ---------- Verbindungssuche ---------- */
let tripFrom = { type: 'me' }, tripTo = LS.get('tripTo', null), trips = [], tripGen = 0, tripAt = null, tripPlanned = false;
const fW = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TZ });
const hkInput = t => { const d = new Date(t + H8); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
function paintWhen() { $('#vWhen').textContent = tripAt ? fW.format(new Date(tripAt)) : 'jetzt'; }
function openWhen() {
  const base = tripAt || Date.now() + 3600e3, rounded = Math.ceil(base / 900000) * 900000;
  $('#whenIn').innerHTML = `<h2>Wann soll es losgehen?</h2>
    <div class="seg2"><button data-when="now" class="${tripAt ? '' : 'on'}">Jetzt</button><button data-when="later" class="${tripAt ? 'on' : ''}">Später</button></div>
    <input type="datetime-local" class="dt" id="whenDt" value="${hkInput(tripAt || rounded)}" step="300">
    <p>Uhrzeit in Hongkong. Für spätere Fahrten rechnet die App mit Fahrplan und Takt statt mit Live-Daten.</p>
    <div class="qk"><button class="chip" data-wq="30">in 30 Min</button><button class="chip" data-wq="60">in 1 Std</button><button class="chip" data-wq="m8">morgen 8:00</button><button class="chip" data-wq="m18">morgen 18:00</button></div>
    <div style="display:flex;gap:8px;margin-top:16px"><button class="btn ghost" data-act="closeset" style="flex:1">Abbrechen</button><button class="btn" data-act="whenok" style="flex:1">Übernehmen</button></div>`;
  $('#whenSheet').classList.add('on');
  history.pushState({ when: 1 }, '');
}
function whenQuick(q) {
  let t;
  if (q === 'm8' || q === 'm18') { const d = new Date(Date.now() + H8); t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, q === 'm8' ? 8 : 18, 0) - H8; }
  else t = Math.ceil((Date.now() + +q * 60000) / 300000) * 300000;
  $('#whenDt').value = hkInput(t);
  document.querySelectorAll('[data-when]').forEach(b => b.classList.toggle('on', b.dataset.when === 'later'));
}
function whenApply(now) {
  if (now) tripAt = null;
  else { const v = $('#whenDt').value; const t = v ? Date.parse(v + ':00+08:00') : NaN; tripAt = isNaN(t) || t < Date.now() + 5 * 60000 ? null : t; }
  paintWhen();
  history.back();
  if (tripTo) runTrip();
}

/* ---------- Verlauf und gemerkte Strecken ---------- */
let routesH = LS.get('routes', []);
const pkey = p => p.type === 'me' ? 'me' : (p.key || (+p.lat).toFixed(4) + ',' + (+p.lng).toFixed(4));
function addHist(f, t, fav) {
  const k = pkey(f) + '>' + pkey(t), ex = routesH.find(r => r.k === k);
  if (ex) { ex.ts = Date.now(); ex.f = f; ex.t = t; if (fav) ex.fav = true; }
  else routesH.unshift({ k, f, t, fav: !!fav, ts: Date.now() });
  routesH.sort((a, b) => b.ts - a.ts);
  routesH = [...routesH.filter(r => r.fav), ...routesH.filter(r => !r.fav).slice(0, 10)];
  LS.set('routes', routesH);
  renderHist();
}
function renderHist() {
  const row = r => { const n = routesH.indexOf(r); return `<div class="hrow"><button class="row" data-hist="${n}"><span class="ic">${r.fav ? ICON.star : ICON.clock}</span><span class="tx"><div>${esc(placeName(r.f))} → ${esc(placeName(r.t))}</div><small>${esc(r.t.sub || 'Verbindungen anzeigen')}</small></span></button><button class="star${r.fav ? ' on' : ''}" data-hfav="${n}" aria-label="Strecke merken">${ICON.star}</button><button class="x" data-hdel="${n}" aria-label="Entfernen">×</button></div>`; };
  const favs = routesH.filter(r => r.fav), rec = routesH.filter(r => !r.fav);
  $('#tripHist').innerHTML = (favs.length ? '<div class="h2">Gemerkte Strecken</div><div class="card">' + favs.map(row).join('') + '</div>' : '') +
    (rec.length ? '<div class="h2">Zuletzt gesucht</div><div class="card">' + rec.map(row).join('') + '</div>' : '') +
    (!routesH.length ? '<div class="small">Gesuchte Strecken erscheinen hier. Mit dem Stern merkst du sie dir dauerhaft.</div>' : '');
}
function useHist(n) { const r = routesH[n]; if (!r) return; tripFrom = r.f; tripTo = r.t; LS.set('tripTo', tripTo); paintOD(); runTrip(); $('#main').scrollTop = 0; }
function favHist(n) { const r = routesH[n]; if (!r) return; r.fav = !r.fav; LS.set('routes', routesH); renderHist(); toast(r.fav ? 'Strecke gemerkt' : 'Nicht mehr gemerkt'); }
function delHist(n) { routesH.splice(n, 1); LS.set('routes', routesH); renderHist(); }
/* Strecke als Link teilen (z. B. per WhatsApp) */
function routeLink(f, t) {
  const enc = p => p.type === 'me' ? { m: 1 } : { n: p.name, s: p.sub || '', a: +(+p.lat).toFixed(5), o: +(+p.lng).toFixed(5), k: p.key || undefined };
  return location.origin + location.pathname + '?r=' + encodeURIComponent(JSON.stringify({ f: enc(f), t: enc(t) }));
}
async function shareRoute() {
  if (!tripTo) return;
  const url = routeLink(tripFrom, tripTo), text = placeName(tripFrom).replace(/ \(Beispiel Central\)/, '') + ' → ' + placeName(tripTo);
  try { if (navigator.share) { await navigator.share({ title: 'HK Unterwegs', text, url }); return; } }
  catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Link kopiert – jetzt in WhatsApp einfügen'); }
  catch (e) { toast('Teilen nicht möglich'); }
}
function fromLink() {
  try {
    const q = new URLSearchParams(location.search).get('r');
    if (!q) return false;
    const o = JSON.parse(q);
    const dec = x => x.m ? { type: 'me' } : { type: x.k ? 'stop' : 'place', name: x.n, sub: x.s, lat: x.a, lng: x.o, key: x.k };
    tripFrom = dec(o.f); tripTo = dec(o.t); LS.set('tripTo', tripTo);
    addHist(tripFrom, tripTo, true);
    history.replaceState(null, '', location.pathname);
    return true;
  } catch (e) { return false; }
}
const placeName = p => !p ? '' : p.type === 'me' ? (here().src === 'demo' ? 'Mein Standort (Beispiel Central)' : 'Mein Standort') : p.name;
const placePt = p => p.type === 'me' ? here() : p;
function paintOD() {
  $('#vFrom').textContent = placeName(tripFrom);
  const t = $('#vTo');
  t.textContent = tripTo ? placeName(tripTo) : 'Ziel suchen';
  t.classList.toggle('ph', !tripTo);
}
function candStops(place) {
  const out = new Map(), pt = placePt(place);
  if (place.type === 'stop') { const st = getStation(place.key); if (st) st.ids.forEach(i => out.set(i, { w: 0, d: 0 })); }
  let list = near(pt, 600);
  if (list.length < 2) list = near(pt, 1000);
  for (const [i, d] of list.slice(0, 45)) if (!out.has(i)) out.set(i, { w: walkMin(d), d });
  for (const [i, d] of near(pt, 900)) if (S[i].hub && !out.has(i)) out.set(i, { w: walkMin(d), d });
  return out;
}
const TRANSFER_R = 200;
const pen = v => (v.st > 1 && isBus(v) ? 1 : 0) + (isLoop(v) ? 0.5 : 0); // Sonderfahrten und Rundkurse nur, wenn klar besser
const nearCache = new Map();
function transfersAt(i) {
  // normal 200 m; zu oder von einer MTR-Station bis 600 m (Ausgänge liegen oft weit auseinander)
  if (!nearCache.has(i)) nearCache.set(i, near(S[i], 600).filter(([j, d]) => d <= TRANSFER_R || S[i].hub === 'mtr' || S[j].hub === 'mtr').map(([j, d]) => [j, j === i ? 0 : walkMin(d), d]));
  return nearCache.get(i);
}
const XFER = 5; // Umstieg kostet in der Bewertung extra, damit Direktfahrten bevorzugt werden
const WF = 1.5; // Fußweg zählt bei der Bewertung stärker (Hongkong ist hügelig, Luftlinie täuscht)
function plan(from, to, any, at) {
  const now = at || Date.now(), oc = candStops(from), dc = candStops(to);
  const runC = new Map();
  const runs = v => {
    if (any) return true;
    if (!runC.has(v.i)) {
      let r;
      if (isFerry(v)) r = timetable(v, now, 180).length > 0;
      else { const a = service(v, now), b = service(v, now + 25 * 60000); r = !a.known || a.run || b.run; }
      runC.set(v.i, r);
    }
    return runC.get(v.i);
  };
  const best = new Map();
  const add = (key, t) => { const ex = best.get(key); if (!ex || t.tot < ex.tot) best.set(key, t); };
  const waitC = new Map();
  const wait = (v, t) => { const k = v.i + ':' + Math.round(t / 300000); if (!waitC.has(k)) waitC.set(k, waitMin(v, t)); return waitC.get(k); };
  // direkt
  for (const [o, ow] of oc) for (const [vi, p] of byStop[o]) {
    const v = R[vi];
    if (!runs(v)) continue;
    for (let k = p + 1; k < v.stops.length; k++) {
      const dw = dc.get(v.stops[k]);
      if (!dw) continue;
      const w1 = wait(v, now + ow.w * 60000), ride = rideMin(v, p, k);
      add('d' + v.key, { legs: [{ v, p, k, ride, wait: w1 }], ow, dw, tot: (ow.w + dw.w) * WF + w1 + ride + pen(v) });
    }
  }
  // mit einem Umstieg
  const reach = new Map();
  for (const [d, dw] of dc) for (const [vi, k] of byStop[d]) {
    const v = R[vi];
    if (!runs(v)) continue;
    for (let p = 0; p < k; p++) {
      const t = v.stops[p], c = rideMin(v, p, k) + dw.w * WF;
      let arr = reach.get(t);
      if (!arr) reach.set(t, arr = []);
      const ex = arr.find(x => x.v.key === v.key);
      if (!ex) arr.push({ v, p, k, c, dw }); else if (c < ex.c) Object.assign(ex, { v, p, k, c, dw });
    }
  }
  for (const [o, ow] of oc) for (const [vi, p] of byStop[o]) {
    const v = R[vi];
    if (!runs(v)) continue;
    const w1 = wait(v, now + ow.w * 60000);
    for (let k = p + 1; k < v.stops.length; k++) {
      const ride1 = rideMin(v, p, k);
      const base = ow.w * WF + w1 + ride1;
      for (const [t2, tw, td] of transfersAt(v.stops[k])) {
        const arr = reach.get(t2);
        if (!arr) continue;
        for (const x of arr) {
          if (x.v.key === v.key) continue;
          const w2 = wait(x.v, now + (base + tw) * 60000);
          const tot = base + tw * WF + XFER + w2 + x.c + pen(v) + pen(x.v);
          add('t' + v.key + '|' + x.v.key, { legs: [{ v, p, k, ride: ride1, wait: w1 }, { v: x.v, p: x.p, k: x.k, ride: x.c - x.dw.w * WF, wait: w2, tw: { w: tw, d: td } }], ow, dw: x.dw, tot });
        }
      }
    }
  }
  let res = [...best.values()].sort((a, b) => a.tot - b.tot);
  const direct = res.filter(t => t.legs.length === 1), bestD = direct.length ? direct[0].tot : Infinity;
  const xf = res.filter(t => t.legs.length === 2);
  res = [...direct.slice(0, 6), ...xf.filter(t => t.tot < bestD - 3).slice(0, 5), ...xf.filter(t => t.tot >= bestD - 3 && t.tot < bestD + 12).slice(0, 2)];
  // Umstiege weglassen, wenn eine ihrer Linien auch direkt (fast) genauso gut ans Ziel fährt
  res = res.filter(t => t.legs.length === 1 || !direct.some(d => t.legs.some(L => L.v.key === d.legs[0].v.key) && d.tot <= t.tot + 5));
  const best1 = res.length ? res[0].tot : Infinity;
  for (const t of raptor(oc, dc, now, runs, wait)) if (t.legs.length === 3 && (t.tot < best1 - 5 || res.length < 2 && t.tot < best1 + 15)) res.push(t);
  // kein Umstieg nach ein, zwei Haltestellen, wenn man das Stück auch laufen könnte
  const fp = placePt(from), tp = placePt(to);
  res = res.filter(t => {
    if (t.legs.length < 2) return true;
    const a = t.legs[0], z = t.legs[t.legs.length - 1];
    if (a.k - a.p <= 2 && a.ride < 5 && dist(fp, S[a.v.stops[a.k]]) < 700) return false;
    if (z.k - z.p <= 2 && z.ride < 5 && dist(tp, S[z.v.stops[z.p]]) < 700) return false;
    return true;
  });
  if (!res.length && !any) return plan(from, to, true, at);
  const wd = dist(placePt(from), placePt(to));
  if (wd < 1200) res.push({ walk: true, tot: walkMin(wd) * WF, wmin: walkMin(wd), d: wd, legs: [] });
  res.sort((a, b) => a.tot - b.tot);
  return res.slice(0, 8).map(t => ({ ...t, start: now, est: true }));
}
/* Runden-Suche (wie RAPTOR, mit geschätzten Zeiten): findet die beste Fahrt mit bis zu zwei Umstiegen */
function raptor(oc, dc, now, runs, wait) {
  const bestAt = new Map();
  let prevRound = new Map();
  for (const [o, ow] of oc) { prevRound.set(o, { c: ow.w * WF, ow }); bestAt.set(o, ow.w * WF); }
  const found = [];
  for (let r = 1; r <= 3 && prevRound.size; r++) {
    const cur = new Map(), qv = new Map();
    for (const s of prevRound.keys()) for (const [vi, p] of byStop[s]) { if (!runs(R[vi])) continue; const e = qv.get(vi); if (e == null || p < e) qv.set(vi, p); }
    for (const [vi, p0] of qv) {
      const v = R[vi];
      let bk = -1, bc = 0, bl = null;
      for (let k = p0; k < v.stops.length; k++) {
        const s = v.stops[k];
        let onC = Infinity;
        if (bk >= 0) {
          const ride = rideMin(v, bk, k);
          onC = bc + ride;
          const b = bestAt.get(s);
          if (b == null || onC < b - 0.01) { bestAt.set(s, onC); cur.set(s, { c: onC, leg: { v, p: bk, k, ride, wait: bl.w }, prev: bl.L }); }
        }
        const L = prevRound.get(s);
        if (L && !(L.leg && L.leg.v.key === v.key) && k < v.stops.length - 1) {
          const w = wait(v, now + L.c * 60000), c = L.c + w + (r > 1 ? XFER : 0);
          if (c < onC) { bk = k; bc = c; bl = { L, w }; }
        }
      }
    }
    for (const [d, dw] of dc) {
      const L = cur.get(d);
      if (!L || !L.leg) continue;
      const legs = []; let x = L, ow = null;
      while (x && x.leg) {
        const leg = { ...x.leg }, pv = x.prev;
        if (pv.walk) { leg.tw = pv.walk; x = pv.prev; } else if (pv.leg) { leg.tw = { w: 0, d: 0 }; x = pv; } else { ow = pv.ow; x = null; }
        legs.unshift(leg);
      }
      if (ow && legs.length === r) found.push({ legs, ow, dw, tot: L.c + dw.w * WF });
    }
    const walked = new Map();
    for (const [s, L] of cur) for (const [t, tw, td] of transfersAt(s)) {
      if (t === s) continue;
      const c = L.c + tw * WF, b = bestAt.get(t);
      if (b == null || c < b - 0.01) { bestAt.set(t, c); walked.set(t, { c, walk: { w: tw, d: td }, prev: L }); }
    }
    for (const [t, L] of walked) cur.set(t, L);
    prevRound = cur;
  }
  const out = new Map();
  for (const t of found.sort((a, b) => a.tot - b.tot)) { const k = t.legs.map(L => L.v.key).join('|'); if (!out.has(k)) out.set(k, t); }
  return [...out.values()].slice(0, 3);
}
function estimate(t) {
  t.dep = t.start;
  if (t.walk) { t.arr = t.dep + t.wmin * 60000; return; }
  let x = t.start + t.ow.w * 60000;
  t.legs.forEach((L, n) => { if (n) x += (L.tw.w + 2) * 60000; L.dep = x + L.wait * 60000; x = L.dep + L.ride * 60000; });
  t.arr = x + t.dw.w * 60000;
}
/* Gleichwertige Linien: Busse, die an derselben Haltestelle abfahren und dieselbe Ausstiegshaltestelle erreichen
   (z. B. NLB 1, 2 und 4 von Butterfly Crest zum Mui Wo Ferry Pier). Die Verbindung nimmt dann die nächste davon. */
function equivLegs(L) {
  const out = [{ v: L.v, p: L.p, k: L.k }];
  if (!isBus(L.v)) return out;
  const z = S[L.v.stops[L.k]], base = rideMin(L.v, L.p, L.k), seen = new Set([L.v.key + '|' + dirKey(L.v)]);
  for (const i of stationAt(L.v.stops[L.p]).ids) for (const [vi, p] of byStop[i]) {
    const v = R[vi], key = v.key + '|' + dirKey(v);
    if (!isBus(v) || seen.has(key) || isLoop(v)) continue;
    for (let k = p + 1; k < v.stops.length; k++) {
      if (dist(S[v.stops[k]], z) > 120) continue;
      if (rideMin(v, p, k) <= base * 1.6 + 5) { out.push({ v, p, k }); seen.add(key); }
      break;
    }
  }
  return out;
}
async function refine(t) {
  if (t.walk) { t.dep = Date.now(); t.arr = t.dep + t.wmin * 60000; return; }
  const now = Date.now();
  let x = now + t.ow.w * 60000;
  t.noBus = false;
  for (let n = 0; n < t.legs.length; n++) {
    const L = t.legs[n], ready = n ? x + (L.tw.w + 1) * 60000 : x - 30000;
    let e, nx;
    if (isBus(L.v)) {
      const alts = equivLegs(L);
      const res = await Promise.all(alts.map(async a => ({ a, e: await etaFor(a.v, a.p) })));
      let best = null;
      for (const r of res) {
        const z = r.e && r.e.find(q => q.t >= ready);
        if (!z) continue;
        const arr = z.t + rideMin(r.a.v, r.a.p, r.a.k) * 60000;
        if (!best || arr < best.arr - 30000 || (Math.abs(arr - best.arr) <= 30000 && !z.sched && best.z.sched)) best = { ...r, z, arr };
      }
      if (best && best.a.v !== L.v) { L.v = best.a.v; L.p = best.a.p; L.k = best.a.k; L.ride = rideMin(L.v, L.p, L.k); }
      e = best ? best.e : (res[0].e === null && res.every(r => r.e === null) ? null : res.flatMap(r => r.e || []));
      nx = best ? best.z : null;
      L.alts = alts.map(a => a.v);
    } else {
      e = await etaFor(L.v, L.p);
      nx = e && e.find(z => z.t >= ready);
    }
    L.live = nx ? !nx.sched : false;
    L.inc = nx && nx.incoming ? nx.rmk : '';
    L.list = e; L.ok = !!(nx && nx.incoming);
    L.known = !!nx;
    if (n === 0) t.e1 = e;
    if (e && !e.length && !isFerry(L.v)) t.noBus = true;
    L.dep = nx ? nx.t : ready + L.wait * 60000;
    if (isFerry(L.v)) {
      let live = null;
      try { live = await ferryLive(L.v); } catch (e) { live = null; }
      const x = live && live.filter(l => l.dep && l.eta && Math.abs(l.dep - L.dep) <= 480000).sort((a, b) => Math.abs(a.dep - L.dep) - Math.abs(b.dep - L.dep))[0];
      if (x) { L.ride = Math.max(1, (x.eta - L.dep) / 60000); L.live = true; L.boat = x; }
      else if (L.p === 0 && L.k === L.v.stops.length - 1) L.ride = rideMin(L.v, L.p, L.k);
    }
    x = L.dep + L.ride * 60000;
  }
  t.live1 = t.legs[0].live;
  t.dep = Math.max(now, t.legs[0].dep - t.ow.w * 60000);
  t.arr = x + t.dw.w * 60000;
  t.est = !t.legs[0].known;
}
function tripCard(t, i) {
  const dur = Math.round((t.arr - t.dep) / 60000);
  if (t.walk) return `<button class="card trip" data-trip="${i}"><div class="t1"><span class="tm">${clock(t.dep)} – ${clock(t.arr)}</span><span class="du">${dur} Min</span></div><div class="legs"><span class="w">${ICON.walk}${dur} Min zu Fuß</span></div><div class="t3">${fmtDist(t.d)} Luftlinie</div></button>`;
  const L1 = t.legs[0];
  const parts = [];
  if (t.ow.w) parts.push(`<span class="w">${ICON.walk}${t.ow.w}</span>`);
  t.legs.forEach((L, n) => { if (n && L.tw.w) parts.push(`<span class="w">${ICON.walk}${L.tw.w}</span>`); parts.push(badge(L.v, true)); });
  if (t.dw.w) parts.push(`<span class="w">${ICON.walk}${t.dw.w}</span>`);
  const m = mins(L1.dep);
  const when = t.e1 === undefined ? '' : t.noBus ? '<span style="color:var(--warn)">nichts gemeldet</span>' : (t.live1 ? '<b>● live</b> ' : isFerry(L1.v) ? 'Fahrplan ' : 'ca. ') + (m <= 0 ? 'jetzt' : 'in ' + m + ' Min');
  const fare = t.legs.reduce((a, L) => a + fareAt(L.v, L.p), 0);
  const s0 = S[L1.v.stops[L1.p]];
  return `<button class="card trip" data-trip="${i}"><div class="t1"><span class="tm">${t.est ? 'ca. ' : ''}${clock(t.dep)} – ${clock(t.arr)}</span><span class="du">${dur} Min</span></div>
    <div class="legs">${parts.join('<span class="ar">›</span>')}</div>
    ${t.legs.some(L => isFerry(L.v) && L.ok) ? `<div class="okline">${ICON.check}Fähre unterwegs zum Anleger, kommt rechtzeitig</div>` : ''}
    <div class="t3">${when ? when + ' · ' : ''}ab ${esc(nm(s0))}${fare ? ' · ' + money(fare) : ''} · ${t.legs.length === 1 ? 'direkt' : (t.legs.length - 1) + ' Umstieg' + (t.legs.length > 2 ? 'e' : '')}</div></button>`;
}
async function runTrip() {
  if (!tripTo) { openPicker('to', p => { tripTo = p; LS.set('tripTo', p); paintOD(); runTrip(); }); return; }
  const gen = ++tripGen, body = $('#tripBody');
  if (tripFrom.type === 'me' && here().src === 'demo') toast('Standort unbekannt – Start ist Central (Beispiel)');
  const a = placePt(tripFrom), b = placePt(tripTo);
  if (dist(a, b) < 150) { body.innerHTML = '<div class="empty"><b>Du bist schon fast da</b>Start und Ziel liegen weniger als 150 m auseinander.</div>'; return; }
  body.innerHTML = '<div class="h2">Verbindungen</div><div class="card"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>';
  addHist(tripFrom, tripTo);
  await new Promise(r => setTimeout(r, 20));
  tripPlanned = !!(tripAt && tripAt > Date.now() + 10 * 60000);
  trips = plan(tripFrom, tripTo, false, tripPlanned ? tripAt : null);
  if (!trips.length) { body.innerHTML = '<div class="empty"><b>Keine Verbindung gefunden</b>Auch nicht mit einem Umstieg. Vielleicht fährt dort nur ein Minibus.</div>'; return; }
  trips.forEach(estimate);
  paintTrips();
  if (tripPlanned) return;
  await Promise.all(trips.map(t => refine(t).catch(() => {})));
  if (gen !== tripGen) return;
  trips.sort((x, y) => x.arr - y.arr || x.legs.length - y.legs.length);
  const seenT = new Set();
  trips = trips.filter(t => { const k = t.walk ? 'walk' : t.legs.map(L => L.v.key + '@' + Math.round(L.dep / 60000)).join('|'); if (seenT.has(k)) return false; seenT.add(k); return true; });
  // Vorschläge weglassen, die nicht früher losfahren, aber später ankommen als ein anderer (z. B. gleicher Bus, spätere Fähre)
  trips = trips.filter(t => t.walk || !trips.some(o => o !== t && !o.walk && o.dep >= t.dep - 30000 && o.arr <= t.arr - 60000 && o.legs.length <= t.legs.length));
  paintTrips();
}
function paintTrips() {
  $('#tripBody').innerHTML = `<div class="h2"><button class="share" data-act="share">Teilen</button>Verbindungen · ${tripPlanned ? 'Abfahrt ' + esc(fW.format(new Date(tripAt))) : 'ab jetzt'}</div>${trips.map(tripCard).join('')}<div class="small">${tripPlanned ? 'Geplante Fahrt: Zeiten nach Fahrplan und Takt, ohne Live-Daten. ' : 'Abfahrten live, soweit verfügbar (Fähren nach Fahrplan). '}Fahr- und Fußwegzeiten sind Schätzungen (Fußweg ca. 4,5 km/h Luftlinie).</div>`;
}
function tripMini(t) {
  const dur = Math.round((t.arr - t.dep) / 60000);
  return `<span class="d">${dur} Min</span><span class="bb">${t.walk ? '<span class="small" style="padding:0">zu Fuß</span>' : t.legs.map(L => badge(L.v, true)).join('')}</span><small style="color:var(--mut);font-size:12px">ab ${clock(t.dep)}</small>`;
}
function tripSpec(t, others) {
  const from = placePt(tripFrom), to = placePt(tripTo), me = here();
  const lines = [], dots = [];
  for (const o of others) if (o !== t && !o.walk) o.legs.forEach(L => lines.push({ pts: L.v.stops.slice(L.p, L.k + 1).map(s => [S[s].lat, S[s].lng]), color: '#8a919c', w: 4, op: .45, fit: false }));
  const fp = [from.lat, from.lng], tp = [to.lat, to.lng];
  if (t.walk) {
    lines.push({ pts: [fp, tp], color: '#7c8591', w: 4, dash: '4 8' });
  } else {
    let prev = fp;
    t.legs.forEach(L => {
      const pts = L.v.stops.slice(L.p, L.k + 1).map(s => [S[s].lat, S[s].lng]);
      lines.push({ pts: [prev, pts[0]], color: '#7c8591', w: 4, dash: '4 8' });
      lines.push({ pts, color: lineColor(L.v) });
      dots.push({ lat: pts[0][0], lng: pts[0][1], r: 6, stroke: lineColor(L.v), fill: '#fff' }, { lat: pts[pts.length - 1][0], lng: pts[pts.length - 1][1], r: 6, stroke: lineColor(L.v), fill: '#fff' });
      prev = pts[pts.length - 1];
    });
    lines.push({ pts: [prev, tp], color: '#7c8591', w: 4, dash: '4 8' });
  }
  dots.push({ lat: fp[0], lng: fp[1], fill: '#2f7bf5', stroke: '#fff', r: 7 }, { lat: tp[0], lng: tp[1], fill: '#15171a', stroke: '#fff', r: 7 });
  return { lines, dots, me: me.src === 'demo' ? null : me };
}
function tripHTML(t) {
  const W = ICON.walk.replace('<svg', '<svg width="16" height="16"');
  if (t.walk) return `<div class="tl"><div class="p"><span class="tm">${clock(t.dep)}</span><div class="en">${esc(placeName(tripFrom))}</div></div><div class="seg walk">${W} ${t.wmin} Min zu Fuß · ${fmtDist(t.d)} Luftlinie</div><div class="p"><span class="tm">${clock(t.arr)}</span><div class="en">${esc(placeName(tripTo))}</div></div></div>`;
  const walkSeg = (w, d, txt) => w ? `<div class="seg walk">${W} ${w} Min ${txt} · ${fmtDist(d)}</div>` : '';
  let h = `<div class="tl"><div class="p"><span class="tm">${clock(t.dep)}</span><div class="en">${esc(placeName(tripFrom))}</div></div>`;
  h += walkSeg(t.ow.w, t.ow.d, 'zu Fuß');
  t.legs.forEach((L, n) => {
    const a = S[L.v.stops[L.p]], z = S[L.v.stops[L.k]], between = L.v.stops.slice(L.p + 1, L.k), arr = L.dep + L.ride * 60000;
    if (n) h += walkSeg(L.tw.w, L.tw.d, 'Umstieg') || '<div class="seg walk">Umstieg an derselben Haltestelle</div>';
    h += `<button class="p" data-sp="${L.v.stops[L.p]}" data-sv="${L.v.i}" data-spp="${L.p}" data-spk="${L.k}" data-st0="${Math.round(L.dep)}"><span class="tm">${clock(L.dep)}</span><div class="en">${esc(nm(a))}</div><small>${esc(nm2(a))}</small><span class="chk">Abfahrten hier prüfen ›</span></button>`;
    h += `<div class="seg" style="border-left-color:${lineColor(L.v)}"><button class="lg" data-route="${L.v.i}" data-p="${L.p}">${badge(L.v)}<span>→ ${esc(dest(L.v))}<small style="display:block;color:var(--mut);font-weight:400">${esc(opName(L.v))}</small></span></button>
      <div class="small" style="padding:6px 0 2px">${L.live ? '<span class="live">● live</span> ' : isFerry(L.v) ? 'Fahrplan · ' : 'geschätzt · '}Abfahrt ${clock(L.dep)}${fareAt(L.v, L.p) ? ' · ' + money(fareAt(L.v, L.p)) : ''}</div>
      ${L.alts && L.alts.length > 1 ? `<div class="small" style="padding:2px 0">Fahren auch dorthin: ${[...new Set(L.alts.map(a => a.route))].filter(r => r !== L.v.route).sort((x, y) => x.localeCompare(y, 'en', { numeric: true })).map(r => '<b>' + esc(r) + '</b>').join(', ')}. Eingeplant ist der nächste Bus.</div>` : ''}
      ${isBus(L.v) && L.list !== undefined && !L.known ? `<div class="infobox">Für ${L.alts && L.alts.length > 1 ? 'diese Linien' : 'diese Linie'} ist gerade keine Abfahrt gemeldet. Die Zeit ist nur geschätzt – vielleicht fährt jetzt keiner. Tippe auf die Haltestelle zum Prüfen.</div>` : ''}
      ${isFerry(L.v) && L.list !== undefined ? ferryCheck(L.v, L.list, L.dep) : ''}
      ${between.length ? `<details><summary>${between.length} Zwischenhalt${between.length === 1 ? '' : 'e'} · ca. ${Math.round(L.ride)} Min</summary><ol>${between.map(s => `<li>${esc(nm(S[s]))}</li>`).join('')}</ol></details>` : `<div class="small">ca. ${Math.round(L.ride)} Min</div>`}</div>`;
    h += `<button class="p" data-sp="${L.v.stops[L.k]}"><span class="tm">${clock(arr)}</span><div class="en">${esc(nm(z))}</div><small>Aussteigen · ${esc(nm2(z))}</small><span class="chk">Abfahrten hier ›</span></button>`;
  });
  h += walkSeg(t.dw.w, t.dw.d, 'zu Fuß');
  h += `<div class="p"><span class="tm">${clock(t.arr)}</span><div class="en">${esc(placeName(tripTo))}</div></div></div>`;
  return h + '<div class="small">Tippe auf eine Haltestelle, um die Abfahrten dort zu prüfen, oder auf eine Linie für alle Haltestellen. Grau auf der Karte: die anderen Vorschläge.</div>';
}
function openTrip(i) {
  if (!trips[i]) return;
  pushSheet({
    title: 'Verbindung', idx: i,
    render(b) {
      b.innerHTML = `<div class="tsw" id="tsw">${trips.map((t, j) => `<button data-tsel="${j}" class="${j === this.idx ? 'on' : ''}">${tripMini(t)}</button>`).join('')}</div><div class="map tall" id="tpMap" style="margin-top:0"></div><div id="tpBody">${tripHTML(trips[this.idx])}</div>`;
      this.h = null;
      drawMap($('#tpMap'), tripSpec(trips[this.idx], trips)).then(h => { this.h = h; });
      const on = document.querySelector('#tsw .on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
    },
    sel(j) {
      if (!trips[j]) return;
      this.idx = j;
      document.querySelectorAll('#tsw button').forEach((b, n) => b.classList.toggle('on', n === j));
      $('#tpBody').innerHTML = tripHTML(trips[j]);
      if (this.h) paintMap(this.h, tripSpec(trips[j], trips));
    }
  });
}

/* ---------- Einstellungen ---------- */
function openSettings() {
  const per = {};
  for (const l of ROUTES.values()) { const c = isFerry(l[0]) ? 'Fähren' : OPS[l[0].co].n; per[c] = (per[c] || 0) + 1; }
  $('#settingsIn').innerHTML = `<h2>Einstellungen</h2>
    <div class="small" style="padding:0 4px">Namen von Haltestellen und Zielen</div>
    <div class="seg2"><button data-lang="en" class="${settings.lang === 'en' ? 'on' : ''}">English</button><button data-lang="zh" class="${settings.lang === 'zh' ? 'on' : ''}">中文</button></div>
    <p>Datenstand: <b>${esc(VER)}</b> · ${Object.entries(per).map(([k, n]) => n + ' ' + k).join(', ')} · ${S.length} Haltestellen. Die Daten werden jede Woche automatisch erneuert.</p>
    <p>Live-Daten: Citybus, KMB, New Lantao Bus und MTR über die offenen Daten der Hongkonger Regierung (data.gov.hk). Fähren nach Fahrplan. Minibusse, Discovery-Bay-Busse und -Fähren sowie die Seilbahn Ngong Ping 360 sind nicht enthalten. Fahrzeiten zwischen Haltestellen sind Schätzungen.</p>
    <p>Karten © OpenStreetMap-Mitwirkende. Ortssuche: Lands Department Hongkong, sonst OpenStreetMap.</p>
    <div style="display:flex;gap:8px;margin-top:16px"><button class="btn ghost" data-act="reload" style="flex:1">App neu laden</button><button class="btn" data-act="closeset" style="flex:1">Fertig</button></div>`;
  $('#settings').classList.add('on');
  history.pushState({ set: 1 }, '');
}
function closeSettings() { $('#settings').classList.remove('on'); }

/* ---------- Reiter ---------- */
let curTab = 'near';
const TITLES = { near: 'Abfahrten', trip: 'Verbindung', lines: 'Linien' };
function setTab(t) {
  curTab = t;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('on', s.id === 'tab-' + t));
  $('#title').textContent = TITLES[t];
  $('#main').scrollTop = 0;
  if (t === 'lines') renderLines();
  if (t === 'near') refreshNear();
  LS.set('tab', t);
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('button');
  if (!el) return;
  const d = el.dataset;
  if (d.tab) return setTab(d.tab);
  if (d.fav) return toggleFavSt(d.fav);
  if (d.favrt) return toggleFavRt(d.favrt);
  if (d.pk != null) return choosePick(+d.pk);
  if (d.lfilt != null) { lineFilt = d.lfilt; LS.set('lineFilt', lineFilt); return renderLines(); }
  if (d.flt != null) { const v = topView(); return v && v.filter && v.filter(d.flt); }
  if (d.var != null) { const v = topView(); return v && v.variant && v.variant(+d.var); }
  if (d.stop != null) { const v = topView(); return v && v.toggle && v.toggle(+d.stop); }
  if (d.route != null) return openRoute(+d.route, d.p != null ? +d.p : undefined);
  if (d.line) { const v = ROUTES.get(d.line); return v && openRoute(v[0].i); }
  if (d.open) return openStation(d.open);
  if (d.trip != null) return openTrip(+d.trip);
  if (d.sp != null) return openStopPop(+d.sp, d.sv != null ? +d.sv : null, d.spp != null ? +d.spp : null, d.st0 ? +d.st0 : null, d.spk != null ? +d.spk : null);
  if (d.act === 'popclose') return history.back();
  if (d.act === 'popfull') { const k = popView && popView.st.key; popThen = () => k && openStation(k); return history.back(); }
  if (d.tsel != null) { const v = topView(); return v && v.sel && v.sel(+d.tsel); }
  if (d.hist != null) return useHist(+d.hist);
  if (d.hfav != null) return favHist(+d.hfav);
  if (d.hdel != null) return delHist(+d.hdel);
  if (d.when) { if (d.when === 'now') return whenApply(true); document.querySelectorAll('[data-when]').forEach(b => b.classList.toggle('on', b === el)); return; }
  if (d.wq) return whenQuick(d.wq);
  if (d.act === 'whenok') return whenApply(false);
  if (d.act === 'share') return shareRoute();
  if (d.lang) { settings.lang = d.lang; LS.set('lang', d.lang); normCache = null; openSettingsRefresh(); return; }
  if (d.act === 'pickloc') return openPicker('loc', p => {
    if (p.type === 'me') { setPos(gpsPos || null); if (!gpsPos) toast(gpsNote || 'Kein GPS-Standort'); return; }
    setPos({ lat: p.lat, lng: p.lng, src: 'manual', name: p.name });
  });
  if (d.act === 'reload') { (window.caches ? caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))) : Promise.resolve()).finally(() => location.reload()); return; }
  if (d.act === 'closeset') return history.back();
});
function openSettingsRefresh() {
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === settings.lang));
  renderNear(); renderLines(); paintOD();
  if (trips.length) paintTrips();
  renderHist();
  if (stack.length) showTop();
}
$('#settings').addEventListener('click', e => { if (e.target.id === 'settings') history.back(); });
$('#whenSheet').addEventListener('click', e => { if (e.target.id === 'whenSheet') history.back(); });
$('#pop').addEventListener('click', e => { if (e.target.id === 'pop') history.back(); });
$('#btnWhen').addEventListener('click', openWhen);
$('#mpBack').addEventListener('click', () => history.back());
$('#mpOk').addEventListener('click', mpChoose);
$('#sheetBack').addEventListener('click', () => history.back());
$('#pickBack').addEventListener('click', () => history.back());
$('#pickQ').addEventListener('input', onPickInput);
$('#pickQ').addEventListener('keydown', e => { if (e.key === 'Enter' && pickItems.length) { const first = $('#pickList [data-pk]'); if (first) choosePick(+first.dataset.pk); } });
$('#nearQ').addEventListener('input', nearSearch);
$('#lineQ').addEventListener('input', renderLines);
$('#btnInfo').addEventListener('click', openSettings);
$('#btnLoc').addEventListener('click', () => {
  if (gpsPos) { setPos(gpsPos); toast('GPS-Standort'); } else toast(gpsNote || 'Suche Standort …');
  cache.clear(); refreshNear();
  if (stack.length) topView().update && topView().update();
});
$('#fFrom').addEventListener('click', () => openPicker('from', p => { tripFrom = p; paintOD(); if (tripTo) runTrip(); }));
$('#fTo').addEventListener('click', () => openPicker('to', p => { tripTo = p; LS.set('tripTo', p); paintOD(); runTrip(); }));
$('#btnSwap').addEventListener('click', () => { if (!tripTo) return; [tripFrom, tripTo] = [tripTo, tripFrom]; LS.set('tripTo', tripTo); paintOD(); runTrip(); });
$('#btnGo').addEventListener('click', runTrip);
window.addEventListener('popstate', () => {
  if ($('#mapPick').classList.contains('on')) return $('#mapPick').classList.remove('on');
  if ($('#pick').classList.contains('on')) return closePicker();
  if ($('#pop').classList.contains('on')) return closePop();
  if ($('#whenSheet').classList.contains('on')) return $('#whenSheet').classList.remove('on');
  if ($('#settings').classList.contains('on')) return closeSettings();
  if (stack.length) { stack.pop(); showTop(); }
});

/* alle 30 s neu laden, solange die App sichtbar ist */
setInterval(() => {
  if (document.hidden) return;
  if (popView) { popView.update(); return; }
  const v = topView();
  if (v) { if (v.update) v.update(); return; }
  if (curTab === 'near') refreshNear();
  if (curTab === 'trip' && trips.length) paintTrips();
}, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { cache.clear(); const v = topView(); if (v && v.update) v.update(); else if (curTab === 'near') refreshNear(); } });

/* ---------- Start ---------- */
(async () => {
  try { await loadDB(); }
  catch (e) { $('#nearBody').innerHTML = '<div class="empty"><b>Daten konnten nicht geladen werden</b>Bitte mit Internet neu öffnen.</div>'; return; }
  const linked = fromLink();
  paintOD(); paintWhen(); renderHist();
  const t = linked ? 'trip' : LS.get('tab', 'near');
  setTab(TITLES[t] ? t : 'near');
  setPos(null);
  startGeo();
  if (linked) runTrip();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__hkb = { S, R, ROUTES, plan, hk80, etaFor, stationsNear, byStop, rideMin, waitMin, service, candStops, timetable, WEBKIT, fetchPlan };
})();
}
