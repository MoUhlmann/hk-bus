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
const fP = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const clock = t => fT.format(new Date(t));
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function hkParts(t) { const o = {}; for (const p of fP.formatToParts(new Date(t))) o[p.type] = p.value; return { wd: WD.indexOf(o.weekday), ymd: o.year + o.month + o.day, hm: +(o.hour + o.minute) }; }
const money = n => 'HK$ ' + n.toFixed(2).replace('.', ',');
const mins = t => Math.round((t - Date.now()) / 60000);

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
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>'
};

const settings = { lang: LS.get('lang', 'en') };
const nm = s => settings.lang === 'zh' ? (s.zh || s.en) : (s.en || s.zh);
const nm2 = s => settings.lang === 'zh' ? s.en : s.zh;
const dest = v => (settings.lang === 'zh' ? v.dzh : v.den) + (v.b.length > 1 ? ' (Rundkurs)' : '');
const orig = v => settings.lang === 'zh' ? v.ozh : v.oen;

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
  const d = await (await fetch('data/ctb.json')).json();
  S = d.s.map((a, i) => ({ i, id: a[0], lat: a[1], lng: a[2], en: a[3], zh: a[4] }));
  R = d.r.map((a, i) => ({ i, route: a[0], b: a[1], kb: a[2], oen: a[3], ozh: a[4], den: a[5], dzh: a[6], st: a[7], stops: a[8], kstops: a[9] || null, jt: a[10], fare: a[11], freq: a[12] || null }));
  DAYS = d.d; HOL = new Set(d.h); VER = d.v;
  byStop = S.map(() => []);
  for (const v of R) {
    v.stops.forEach((s, p) => byStop[s].push([v.i, p]));
    if (!ROUTES.has(v.route)) ROUTES.set(v.route, []);
    ROUTES.get(v.route).push(v);
  }
  for (const list of ROUTES.values()) list.sort((x, y) => (x.b[0] === 'O' ? 0 : 1) - (y.b[0] === 'O' ? 0 : 1) || x.st - y.st);
  for (const s of S) {
    SID.set(s.id, s.i);
    const k = Math.floor(s.lat / CELL) + ':' + Math.floor(s.lng / CELL);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(s.i);
  }
}

const isJoint = route => (ROUTES.get(route) || []).some(v => v.kb);
function badge(route, sm) {
  const c = /^N/.test(route) ? ' n' : /^[AE]\d/.test(route) ? ' a' : '';
  return `<span class="rb${c}${isJoint(route) ? ' j' : ''}${sm ? ' sm' : ''}">${esc(route)}</span>`;
}

/* Fahrzeit, Takt */
function cum(v) {
  if (v._c) return v._c;
  const c = [0];
  for (let i = 1; i < v.stops.length; i++) c.push(c[i - 1] + dist(S[v.stops[i - 1]], S[v.stops[i]]));
  return (v._c = c);
}
function rideMin(v, p, k) {
  const c = cum(v), d = c[k] - c[p], L = c[c.length - 1];
  let m = d / 280 + (k - p) * 0.25;
  if (v.jt > 0 && L > 0) { const sp = L / v.jt; if (sp > 120 && sp < 900) m = v.jt * d / L; }
  return Math.max(1, m);
}
function service(v, t) {
  if (!v.freq) return { known: false };
  const P = hkParts(t), wd = HOL.has(P.ymd) ? 0 : P.wd, toM = x => Math.floor(x / 100) * 60 + x % 100;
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
function waitMin(v, t) {
  const s = service(v, t);
  if (!s.known) return 7;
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
const limit = fn => new Promise((ok, no) => { queue.push([fn, ok, no]); pump(); });
function getJSON(url, ms = 10000) {
  return limit(async () => {
    const ac = new AbortController(), h = setTimeout(() => ac.abort(), ms);
    try { const r = await fetch(url, { cache: 'no-store', signal: ac.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    finally { clearTimeout(h); }
  });
}
const cache = new Map();
function cached(key, fn, ttl = 20000) {
  const c = cache.get(key);
  if (c && Date.now() - c.t < ttl) return c.p;
  const p = fn(); cache.set(key, { t: Date.now(), p });
  p.catch(() => cache.delete(key));
  return p;
}
const ctbRaw = (stop, route) => cached('c' + stop + '/' + route, () => getJSON(`https://rt.data.gov.hk/v2/transport/citybus/eta/CTB/${stop}/${encodeURIComponent(route)}`).then(j => j.data || []));
const kmbRaw = (stop, route, st) => cached('k' + stop + '/' + route + '/' + st, () => getJSON(`https://data.etabus.gov.hk/v1/transport/kmb/eta/${stop}/${encodeURIComponent(route)}/${st}`).then(j => j.data || []));
function bestSeq(list, seq) {
  if (!list.length) return [];
  let best = list[0];
  for (const e of list) if (Math.abs(+e.seq - seq) < Math.abs(+best.seq - seq)) best = e;
  return list.filter(e => +e.seq === +best.seq);
}
function mkEta(e, co) {
  const r = (e.rmk_en || '').trim();
  return {
    t: e.eta ? Date.parse(e.eta) : 0, co, sched: /schedul/i.test(r),
    rmk: /last|final/i.test(r) ? 'letzter Bus' : '',
    dest: settings.lang === 'zh' ? (e.dest_tc || '') : tidy(e.dest_en)
  };
}
async function etaFor(v, p) {
  const jobs = [ctbRaw(S[v.stops[p]].id, v.route).then(d => bestSeq(d.filter(e => v.b.includes(e.dir)), p + 1).map(e => mkEta(e, 'ctb')))];
  if (v.kb && v.kstops && v.kstops.length === v.stops.length)
    jobs.push(kmbRaw(v.kstops[p], v.route, v.st).then(d => bestSeq(d.filter(e => v.kb.includes(e.dir)), p + 1).map(e => mkEta(e, 'kmb'))));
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
  const st = { key, ids, en: rep.en, zh: rep.zh, lat: ids.reduce((a, i) => a + S[i].lat, 0) / ids.length, lng: ids.reduce((a, i) => a + S[i].lng, 0) / ids.length };
  STN.set(key, st);
  return st;
}
const sameName = (a, b) => S[a].en === S[b].en || S[a].zh === S[b].zh;
function stationAt(i) { return mkStation([i, ...near(S[i], 100).filter(([j]) => sameName(i, j)).map(([j]) => j)]); }
function stationsNear(pt, r) {
  const used = new Set(), out = [];
  for (const [i, d] of near(pt, r)) {
    if (used.has(i)) continue;
    const g = [i, ...near(S[i], 100).filter(([j]) => !used.has(j) && sameName(i, j)).map(([j]) => j)];
    g.forEach(j => used.add(j));
    const st = mkStation(g); st.d = d; out.push(st);
  }
  return out;
}
const getStation = key => STN.get(key) || (SID.has(key) ? stationAt(SID.get(key)) : null);
function stationLines(st) {
  const m = new Map();
  for (const i of st.ids) for (const [vi, p] of byStop[i]) {
    const v = R[vi];
    if (p === v.stops.length - 1) continue;
    const k = v.route + '|' + v.b;
    const ex = m.get(k);
    if (!ex || v.st < ex.v.st) m.set(k, { v, p, i });
  }
  const out = [...m.values()];
  // Rundkurs-Variante weglassen, wenn dieselbe Linie hier auch als normale Richtung hält
  return out.filter(x => x.v.b.length < 2 || !out.some(y => y !== x && y.v.route === x.v.route && y.v.b.length < 2));
}
async function stationDeps(st) {
  return Promise.all(stationLines(st).map(async L => ({ ...L, list: await etaFor(L.v, L.p) })));
}

/* ---------- Favoriten & Verlauf ---------- */
let favSt = LS.get('favSt', []), favRt = LS.get('favRt', []), recentRt = LS.get('recentRt', []), recentPl = LS.get('recentPl', []);
function toggleFavSt(key) {
  favSt = favSt.includes(key) ? favSt.filter(k => k !== key) : [...favSt, key];
  LS.set('favSt', favSt);
  document.querySelectorAll(`[data-fav="${CSS.escape(key)}"]`).forEach(b => b.classList.toggle('on', favSt.includes(key)));
  toast(favSt.includes(key) ? 'Als Favorit gespeichert' : 'Favorit entfernt');
}
function toggleFavRt(route) {
  favRt = favRt.includes(route) ? favRt.filter(k => k !== route) : [...favRt, route];
  LS.set('favRt', favRt);
  document.querySelectorAll(`[data-favrt="${CSS.escape(route)}"]`).forEach(b => b.classList.toggle('on', favRt.includes(route)));
  toast(favRt.includes(route) ? 'Linie gemerkt' : 'Linie entfernt');
  if (curTab === 'lines') renderLines();
}
const starBtn = key => `<button class="star${favSt.includes(key) ? ' on' : ''}" data-fav="${esc(key)}" aria-label="Favorit">${ICON.star}</button>`;

/* ---------- Abfahrts-Darstellung ---------- */
function minsHTML(list) {
  if (list === null) return '<div class="mins"><small>keine Live-Daten</small></div>';
  if (!list.length) return '<div class="mins"><small>kein Bus gemeldet</small></div>';
  const a = list[0], m = mins(a.t);
  const main = m <= 0 ? 'jetzt' : m + ' Min';
  const sub = list[1] ? 'dann ' + Math.max(0, mins(list[1].t)) + (list[2] ? ', ' + Math.max(0, mins(list[2].t)) : '') : '';
  return `<div class="mins"><b class="${a.sched ? '' : 'live'}">${main}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
}
function depRow(v, p, list) {
  const a = list && list[0];
  const d = (a && a.dest) || dest(v);
  const sub = a ? (a.sched ? 'planmäßig · ' : '<span class="dot"></span>') + clock(a.t) + (a.rmk ? ' · ' + a.rmk : '') + (a.co === 'kmb' ? ' · KMB' : '') : '';
  return `<button class="dep" data-route="${v.i}" data-p="${p}">${badge(v.route)}<span class="to">${esc(d)}${sub ? `<small>${sub}</small>` : ''}</span>${minsHTML(list)}</button>`;
}

/* ---------- Reiter "Abfahrten" ---------- */
let nearList = [], nearAt = null;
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
  return `<div class="card" data-card="${esc(st.key)}"><div class="st"><button class="nm" data-open="${esc(st.key)}" style="text-align:left"><div class="en">${esc(nm(st))}</div><div class="zh">${esc(nm2(st))}</div></button>${d}${starBtn(st.key)}</div><div class="deps"><div class="skel"></div></div></div>`;
}
function renderNear() {
  if (!S.length) return;
  const p = here();
  let sts = stationsNear(p, 450);
  if (sts.length < 4) sts = stationsNear(p, 1200);
  nearList = sts.slice(0, 8);
  nearAt = { lat: p.lat, lng: p.lng };
  const favs = favSt.map(getStation).filter(Boolean).filter(f => !nearList.some(s => s.key === f.key));
  for (const f of favs) f.d = dist(p, f);
  $('#nearBody').innerHTML = whereHTML() +
    (favs.length ? '<div class="h2">Favoriten</div>' + favs.map(s => cardHTML(s, true)).join('') : '') +
    '<div class="h2">In der Nähe</div>' +
    (nearList.length ? nearList.map(s => cardHTML(s, true)).join('') : '<div class="empty"><b>Keine Citybus-Haltestelle in der Nähe</b>Im Umkreis von 1,2 km fährt kein Citybus. Wähle einen anderen Ort.</div>');
  nearFavs = favs;
  refreshNear();
}
let nearFavs = [];
function refreshNear() { for (const st of [...nearFavs, ...nearList]) fillCard(st); }
async function fillCard(st) {
  const deps = await stationDeps(st);
  const els = document.querySelectorAll(`[data-card="${CSS.escape(st.key)}"] .deps`);
  if (!els.length) return;
  let html;
  if (deps.length && deps.every(d => d.list === null)) html = '<div class="note">Live-Daten gerade nicht erreichbar. Prüfe die Internetverbindung.</div>';
  else {
    const seen = new Set();
    const rows = deps.filter(d => d.list && d.list.length).sort((a, b) => a.list[0].t - b.list[0].t)
      .filter(d => { const k = d.v.route + '|' + (d.list[0].dest || dest(d.v)); if (seen.has(k)) return false; seen.add(k); return true; });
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
  box.innerHTML = '<div class="h2">Haltestellen</div>' + (res.length ? '<div class="card">' + res.map(st => `<button class="row" data-open="${esc(st.key)}"><span class="ic">${ICON.stop}</span><span class="tx"><div>${esc(nm(st))}</div><small>${esc(nm2(st))}${st.d != null ? ' · ' + fmtDist(st.d) : ''}</small></span></button>`).join('') + '</div>' : '<div class="empty">Keine Haltestelle gefunden.</div>');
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
    const score = (t.startsWith(' ' + q) ? 0 : t.includes(' ' + q) ? 1 : 2) + dist(p, s) / 20000;
    hits.push([score, i]);
  });
  hits.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [, i] of hits) {
    const k = S[i].en + '|' + S[i].zh;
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
async function searchPlaces(q) {
  try {
    const j = await getJSON('https://geodata.gov.hk/gs/api/v1.0.0/locationSearch?q=' + encodeURIComponent(q), 8000);
    if (Array.isArray(j)) return j.slice(0, 8).map(x => ({ type: 'place', ...hk80(+x.x, +x.y), name: settings.lang === 'zh' ? (x.nameZH || tidy(x.nameEN)) : (tidy(x.nameEN) || x.nameZH), sub: settings.lang === 'zh' ? x.addressZH : tidy(x.addressEN || x.districtEN || '') }));
  } catch (e) { /* weiter mit OpenStreetMap */ }
  try {
    const j = await getJSON('https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=hk&limit=8&accept-language=en&q=' + encodeURIComponent(q), 8000);
    return j.map(x => ({ type: 'place', lat: +x.lat, lng: +x.lon, name: x.name || x.display_name.split(',')[0], sub: x.display_name.split(',').slice(1, 3).join(',').trim() }));
  } catch (e) { return null; }
}

/* ---------- Auswahl-Overlay (Start, Ziel, Ort) ---------- */
let pickCb = null, pickItems = [], pickMode = '', pickTimer = 0, pickSeq = 0;
function openPicker(mode, cb) {
  pickMode = mode; pickCb = cb;
  $('#pickQ').value = '';
  $('#pickQ').placeholder = mode === 'loc' ? 'Wo bist du? Hotel, Ort, Haltestelle' : 'Haltestelle, Ort, Adresse';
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
    const top = [];
    if (pickMode !== 'loc' || gpsPos) top.push(pickRow({ type: 'me' }, 'me', pickMode === 'loc' ? 'GPS-Standort verwenden' : 'Mein Standort', pickMode === 'loc' ? '' : (here().src === 'demo' ? 'unbekannt – Beispiel Central' : '')));
    if (top.length) h += '<div class="card">' + top.join('') + '</div>';
    const fav = favSt.map(getStation).filter(Boolean);
    if (fav.length) h += '<div class="h2">Favoriten</div><div class="card">' + fav.map(st => pickRow({ type: 'stop', key: st.key, name: nm(st), lat: st.lat, lng: st.lng }, 'star', nm(st), nm2(st))).join('') + '</div>';
    if (recentPl.length) h += '<div class="h2">Zuletzt</div><div class="card">' + recentPl.map(p => pickRow(p, p.type === 'stop' ? 'stop' : 'pin', p.name, p.sub)).join('') + '</div>';
  } else {
    const st = searchStops(q, 6);
    h += '<div class="h2">Haltestellen</div>' + (st.length ? '<div class="card">' + st.map(s => pickRow({ type: 'stop', key: s.key, name: nm(s), sub: nm2(s), lat: s.lat, lng: s.lng }, 'stop', nm(s), nm2(s) + ' · ' + fmtDist(s.d))).join('') + '</div>' : '<div class="note">Keine Haltestelle mit diesem Namen.</div>');
    h += '<div class="h2">Orte und Adressen</div>';
    if (places === undefined) h += '<div class="card"><div class="skel"></div></div>';
    else if (places === null) h += '<div class="note">Ortssuche gerade nicht erreichbar.</div>';
    else if (!places.length) h += '<div class="note">Kein Ort gefunden.</div>';
    else h += '<div class="card">' + places.map(p => pickRow(p, 'pin', p.name, p.sub)).join('') + '</div>';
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
function choosePick(i) {
  const item = pickItems[i];
  if (!item) return;
  if (item.type !== 'me') { recentPl = [item, ...recentPl.filter(p => p.name !== item.name)].slice(0, 6); LS.set('recentPl', recentPl); }
  const cb = pickCb;
  history.back();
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
    const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(c);
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; s.onload = () => ok(window.L); s.onerror = () => { leafletP = null; no(); }; document.head.appendChild(s);
  });
  return leafletP;
}
async function drawMap(el, spec) {
  let L;
  try { L = await leaflet(); } catch (e) { el.innerHTML = '<div class="note">Karte nicht verfügbar (offline).</div>'; el.style.height = 'auto'; return; }
  if (!el.isConnected) return;
  const m = L.map(el, { zoomControl: false, attributionControl: true });
  m.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  maps.push(m);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
  const pts = [];
  for (const ln of spec.lines || []) { L.polyline(ln.pts, { color: ln.color || '#e0a800', weight: ln.w || 6, opacity: .95, dashArray: ln.dash || null }).addTo(m); pts.push(...ln.pts); }
  for (const d of spec.dots || []) {
    const c = L.circleMarker([d.lat, d.lng], { radius: d.r || 5, color: d.stroke || '#1a1400', weight: 2, fillColor: d.fill || '#ffc72c', fillOpacity: 1 }).addTo(m);
    if (d.tip) c.bindTooltip(d.tip);
    if (d.fit !== false) pts.push([d.lat, d.lng]);
  }
  if (spec.me) L.circleMarker([spec.me.lat, spec.me.lng], { radius: 7, color: '#fff', weight: 3, fillColor: '#2f7bf5', fillOpacity: 1 }).addTo(m);
  if (spec.center) m.setView(spec.center, spec.zoom || 17);
  else if (pts.length > 1) m.fitBounds(pts, { padding: [24, 24], maxZoom: 17 });
  else if (pts.length) m.setView(pts[0], 17);
  setTimeout(() => m.invalidateSize(), 260);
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
      const routes = [...new Set(lines.map(l => l.v.route))];
      b.innerHTML = `<div class="map" id="stMap"></div><div class="hd"><div class="en">${esc(nm(st))}</div><div class="zh">${esc(nm2(st))}</div></div>
        <div class="chips" id="stChips"><button class="chip on" data-flt="">Alle</button>${routes.map(r => `<button class="chip" data-flt="${esc(r)}">${esc(r)}</button>`).join('')}</div>
        <div class="card" id="stDeps"><div class="skel"></div><div class="skel"></div></div><div id="stRest"></div>
        <div class="small">Grüne Minuten kommen live aus den GPS-Daten der Busse. „planmäßig“ heißt: nur Fahrplanzeit.</div>`;
      const me = here();
      drawMap($('#stMap'), { dots: st.ids.map(i => ({ lat: S[i].lat, lng: S[i].lng, r: 7, tip: nm(S[i]) })), me: me.src === 'demo' ? null : me, center: [st.lat, st.lng], zoom: 17 });
    },
    async update() {
      const deps = await stationDeps(st);
      const box = $('#stDeps');
      if (!box || topView() !== this) return;
      this.deps = deps;
      this.paint();
    },
    paint() {
      const deps = this.deps || [], box = $('#stDeps');
      if (!box) return;
      if (deps.length && deps.every(d => d.list === null)) { box.innerHTML = '<div class="note">Live-Daten gerade nicht erreichbar.</div>'; return; }
      const all = [];
      for (const d of deps) if (d.list && (!filter || d.v.route === filter)) d.list.forEach(e => all.push({ d, e }));
      all.sort((a, b) => a.e.t - b.e.t);
      box.innerHTML = all.slice(0, 40).map(x => depRow(x.d.v, x.d.p, [x.e])).join('') || '<div class="note">Gerade keine Abfahrt gemeldet.</div>';
      const none = deps.filter(d => d.list && !d.list.length && (!filter || d.v.route === filter));
      $('#stRest').innerHTML = none.length ? `<div class="h2">Ohne gemeldete Abfahrt</div><div class="card">${none.map(d => `<button class="row" data-route="${d.v.i}" data-p="${d.p}">${badge(d.v.route)}<span class="tx"><div>${esc(dest(d.v))}</div><small>${serviceText(d.v)}</small></span></button>`).join('')}</div>` : '';
    },
    filter(f) { filter = f; document.querySelectorAll('#stChips .chip').forEach(c => c.classList.toggle('on', c.dataset.flt === f)); this.paint(); }
  });
}
function serviceText(v) {
  const s = service(v, Date.now()), t = todayInfo(v);
  if (!s.known) return 'Betriebszeiten unbekannt';
  if (!t || t.none) return 'fährt heute nicht';
  if (!s.run) return 'jetzt kein Betrieb · heute ' + t.span;
  return 'heute ' + t.span;
}

/* ---------- Linien-Ansicht ---------- */
function openRoute(vi, p) {
  const v0 = R[vi];
  recentRt = [v0.route, ...recentRt.filter(r => r !== v0.route)].slice(0, 8); LS.set('recentRt', recentRt);
  const view = {
    title: 'Linie ' + v0.route, v: v0, open: new Set(), focus: p,
    act: () => `<button class="star${favRt.includes(v0.route) ? ' on' : ''}" data-favrt="${esc(v0.route)}" aria-label="Linie merken">${ICON.star}</button>`,
    render(b) {
      const v = this.v, variants = ROUTES.get(v.route) || [v], me = here();
      if (this.focus == null) {
        let best = null;
        v.stops.forEach((s, k) => { const d = dist(me, S[s]); if (k < v.stops.length - 1 && (!best || d < best[1])) best = [k, d]; });
        this.focus = best && best[1] < 1500 ? best[0] : null;
        this.meStop = this.focus;
      }
      if (this.focus != null) this.open.add(this.focus);
      const info = todayInfo(v), f = fareAt(v, 0);
      const facts = [];
      if (info && !info.none) { facts.push(`heute <b>${info.span}</b>`); if (info.hw) facts.push(`alle <b>${info.hw} Min</b>`); }
      else if (info && info.none) facts.push('<b>fährt heute nicht</b>');
      if (v.jt) facts.push(`Fahrzeit <b>ca. ${v.jt} Min</b>`);
      if (f) facts.push(`ab <b>${money(f)}</b>`);
      if (v.kb) facts.push('<b>mit KMB</b> (rot markiert)');
      b.innerHTML = `<div class="map tall" id="rtMap"></div>
        <div class="hd">${badge(v.route)} <span class="en" style="font-size:18px">&nbsp;→ ${esc(dest(v))}</span><div class="zh">ab ${esc(orig(v))}</div></div>
        ${variants.length > 1 ? `<div class="chips">${variants.map(x => `<button class="chip${x === v ? ' on' : ''}" data-var="${x.i}">→ ${esc(dest(x))}${x.st > 1 ? ' · Sonderfahrt' : ''}</button>`).join('')}</div>` : ''}
        <div class="facts">${facts.join('<span>·</span>')}</div>
        <div class="card sl" id="rtStops">${v.stops.map((s, k) => this.stopHTML(k)).join('')}</div>
        <div class="small">Tippe auf eine Haltestelle für die nächsten Busse. Zeiten von Citybus${v.kb ? ' und KMB' : ''}.</div>`;
      const pts = v.stops.map(s => [S[s].lat, S[s].lng]);
      const spec = { lines: [{ pts }], dots: v.stops.map((s, k) => ({ lat: S[s].lat, lng: S[s].lng, r: k === this.focus ? 8 : 4, fill: k === this.focus ? '#2f7bf5' : '#ffc72c', stroke: k === this.focus ? '#fff' : '#7a5c00', tip: (k + 1) + '. ' + nm(S[s]) })), me: me.src === 'demo' ? null : me };
      drawMap($('#rtMap'), spec);
      if (this.focus != null) setTimeout(() => { const el = document.querySelector(`#rtStops [data-stop="${this.focus}"]`); if (el) el.scrollIntoView({ block: 'center' }); }, 300);
    },
    stopHTML(k) {
      const s = S[this.v.stops[k]], last = k === this.v.stops.length - 1;
      return `<button class="s${k === this.meStop ? ' me' : ''}" data-stop="${k}"><span class="tx">${esc(nm(s))}<small>${esc(nm2(s))}${k === this.meStop ? ' · in deiner Nähe' : ''}</small></span><span class="q">${last ? 'Endstation' : ''}</span></button>` +
        (this.open.has(k) && !last ? `<div class="eta" id="eta${k}"><span class="small" style="padding:0">lädt …</span></div>` : '');
    },
    async update() { for (const k of this.open) this.fillEta(k); },
    async fillEta(k) {
      const list = await etaFor(this.v, k), el = document.getElementById('eta' + k);
      if (!el || topView() !== this) return;
      const s = S[this.v.stops[k]], key = stationAt(this.v.stops[k]).key;
      let h;
      if (list === null) h = '<span>Live-Daten nicht erreichbar</span>';
      else if (!list.length) h = `<span style="color:var(--mut)">kein Bus gemeldet · ${esc(serviceText(this.v))}</span>`;
      else h = list.slice(0, 3).map(e => { const m = mins(e.t); return `<span class="${e.sched ? '' : 'live'}">${m <= 0 ? 'jetzt' : m + ' Min'} <small style="color:var(--mut);font-weight:400">${clock(e.t)}${e.sched ? ' plan' : ''}${e.co === 'kmb' ? ' KMB' : ''}</small></span>`; }).join('');
      el.innerHTML = h + `<button style="color:var(--act);font-weight:600" data-open="${esc(key)}">Alle Linien hier</button>`;
      void s;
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
function renderLines() {
  const q = $('#lineQ').value.trim().toUpperCase().replace(/\s+/g, '');
  const all = [...ROUTES.keys()];
  const match = q ? all.filter(r => r.startsWith(q)) : all;
  let h = '';
  if (!q) {
    if (favRt.length) h += '<div class="h2">Gemerkte Linien</div>' + routeRows(favRt.filter(r => ROUTES.has(r)));
    if (recentRt.length) h += '<div class="h2">Zuletzt angesehen</div><div class="grid">' + recentRt.filter(r => ROUTES.has(r)).map(r => `<button data-line="${esc(r)}">${badge(r)}</button>`).join('') + '</div>';
    h += '<div class="h2">Alle Citybus-Linien</div>';
  } else if (match.length && match.length <= 12) {
    h += '<div class="h2">Richtungen</div>' + routeRows(match);
    h += '<div class="h2">Linien</div>';
  }
  h += match.length ? '<div class="grid">' + match.map(r => `<button data-line="${esc(r)}">${badge(r)}</button>`).join('') + '</div>' : '<div class="empty"><b>Keine Linie gefunden</b>Citybus hat keine Linie, die so beginnt.</div>';
  h += '<div class="small" style="margin-top:14px">Linien mit rotem Rand fahren gemeinsam mit KMB. Dunkelblau = Nachtbus, Türkis = Flughafen.</div>';
  $('#lineBody').innerHTML = h;
}
function routeRows(routes) {
  return '<div class="card">' + routes.flatMap(r => (ROUTES.get(r) || []).filter((v, n, a) => a.findIndex(x => x.b === v.b) === n))
    .map(v => `<button class="row" data-route="${v.i}">${badge(v.route)}<span class="tx"><div>→ ${esc(dest(v))}</div><small>ab ${esc(orig(v))}</small></span></button>`).join('') + '</div>';
}

/* ---------- Verbindungssuche ---------- */
let tripFrom = { type: 'me' }, tripTo = LS.get('tripTo', null), trips = [], tripGen = 0;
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
  return out;
}
const TRANSFER_R = 160;
const pen = v => (v.st > 1 ? 1 : 0) + (v.b.length > 1 ? 0.5 : 0); // Sonderfahrten und Rundkurse nur, wenn klar besser
const nearCache = new Map();
function transfersAt(i) {
  if (!nearCache.has(i)) nearCache.set(i, near(S[i], TRANSFER_R).map(([j, d]) => [j, j === i ? 0 : walkMin(d), d]));
  return nearCache.get(i);
}
const WF = 1.5; // Fußweg zählt bei der Bewertung stärker (Hongkong ist hügelig, Luftlinie täuscht)
function plan(from, to, any) {
  const now = Date.now(), oc = candStops(from), dc = candStops(to);
  const runC = new Map();
  const runs = v => { if (any) return true; if (!runC.has(v.i)) { const a = service(v, now), b = service(v, now + 25 * 60000); runC.set(v.i, !a.known || a.run || b.run); } return runC.get(v.i); };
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
      add('d' + v.route, { legs: [{ v, p, k, ride, wait: w1 }], ow, dw, tw: null, tot: (ow.w + dw.w) * WF + w1 + ride + pen(v) });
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
      const ex = arr.find(x => x.v.route === v.route && x.v.b === v.b);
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
          if (x.v.route === v.route) continue;
          const w2 = wait(x.v, now + (base + tw) * 60000);
          const tot = base + tw * WF + 2 + w2 + x.c + pen(v) + pen(x.v);
          add('t' + v.route + '|' + x.v.route, { legs: [{ v, p, k, ride: ride1, wait: w1 }, { v: x.v, p: x.p, k: x.k, ride: x.c - x.dw.w * WF, wait: w2 }], ow, dw: x.dw, tw: { w: tw, d: td }, tot });
        }
      }
    }
  }
  let res = [...best.values()].sort((a, b) => a.tot - b.tot);
  const direct = res.filter(t => t.legs.length === 1), bestD = direct.length ? direct[0].tot : Infinity;
  res = [...direct.slice(0, 6), ...res.filter(t => t.legs.length === 2 && t.tot < bestD - 3).slice(0, 5)];
  // kaum Laufweg sparen? Umstiege mit identischer erster Linie wie eine bessere Direktverbindung fallen raus
  res = res.filter(t => t.legs.length === 1 || !direct.some(d => d.legs[0].v.route === t.legs[0].v.route && d.tot <= t.tot + 5));
  if (!res.length && !any) return plan(from, to, true);
  const wd = dist(placePt(from), placePt(to));
  if (wd < 1200) res.push({ walk: true, tot: walkMin(wd) * WF, wmin: walkMin(wd), d: wd, legs: [] });
  res.sort((a, b) => a.tot - b.tot);
  return res.slice(0, 8).map(t => ({ ...t, start: now, est: true }));
}
function estimate(t) {
  t.dep = t.start;
  if (t.walk) { t.arr = t.dep + t.wmin * 60000; return; }
  let x = t.start + t.ow.w * 60000;
  t.legs.forEach((L, n) => { if (n) x += (t.tw.w + 2) * 60000; L.dep = x + L.wait * 60000; x = L.dep + L.ride * 60000; });
  t.arr = x + t.dw.w * 60000;
}
async function refine(t) {
  if (t.walk) { t.dep = Date.now(); t.arr = t.dep + t.wmin * 60000; return; }
  const now = Date.now(), L1 = t.legs[0];
  const ready = now + t.ow.w * 60000;
  const e1 = await etaFor(L1.v, L1.p);
  const n1 = e1 && e1.find(e => e.t >= ready - 30000);
  t.noBus = !!(e1 && !e1.length);
  t.live1 = n1 ? !n1.sched : false;
  t.e1 = e1;
  L1.dep = n1 ? n1.t : ready + L1.wait * 60000;
  let x = L1.dep + L1.ride * 60000;
  if (t.legs[1]) {
    const L2 = t.legs[1], ready2 = x + (t.tw.w + 1) * 60000;
    const e2 = await etaFor(L2.v, L2.p);
    const n2 = e2 && e2.find(e => e.t >= ready2);
    t.live2 = n2 ? !n2.sched : false;
    L2.dep = n2 ? n2.t : ready2 + L2.wait * 60000;
    if (e2 && !e2.length) t.noBus = true;
    x = L2.dep + L2.ride * 60000;
  }
  t.dep = Math.max(now, L1.dep - t.ow.w * 60000);
  t.arr = x + t.dw.w * 60000;
  t.est = !(t.live1 || n1);
}
function tripCard(t, i) {
  const dur = Math.round((t.arr - t.dep) / 60000);
  if (t.walk) return `<button class="card trip" data-trip="${i}"><div class="t1"><span class="tm">${clock(t.dep)} – ${clock(t.arr)}</span><span class="du">${dur} Min</span></div><div class="legs"><span class="w">${ICON.walk}${dur} Min zu Fuß</span></div><div class="t3">${fmtDist(t.d)} Luftlinie</div></button>`;
  const L1 = t.legs[0];
  const parts = [];
  if (t.ow.w) parts.push(`<span class="w">${ICON.walk}${t.ow.w}</span>`);
  parts.push(badge(L1.v.route, true));
  if (t.legs[1]) { if (t.tw.w) parts.push(`<span class="w">${ICON.walk}${t.tw.w}</span>`); parts.push(badge(t.legs[1].v.route, true)); }
  if (t.dw.w) parts.push(`<span class="w">${ICON.walk}${t.dw.w}</span>`);
  const m = mins(L1.dep);
  const when = t.e1 === undefined ? '' : t.noBus ? '<span style="color:var(--warn)">kein Bus gemeldet</span>' : (t.live1 ? '<b>● live</b> ' : 'ca. ') + (m <= 0 ? 'jetzt' : 'in ' + m + ' Min');
  const fare = t.legs.reduce((a, L) => a + fareAt(L.v, L.p), 0);
  const s0 = S[L1.v.stops[L1.p]];
  return `<button class="card trip" data-trip="${i}"><div class="t1"><span class="tm">${t.est ? 'ca. ' : ''}${clock(t.dep)} – ${clock(t.arr)}</span><span class="du">${dur} Min</span></div>
    <div class="legs">${parts.join('<span class="ar">›</span>')}</div>
    <div class="t3">${when ? when + ' · ' : ''}ab ${esc(nm(s0))}${fare ? ' · ' + money(fare) : ''} · ${t.legs.length === 1 ? 'direkt' : '1 Umstieg'}</div></button>`;
}
async function runTrip() {
  if (!tripTo) { openPicker('to', p => { tripTo = p; LS.set('tripTo', p); paintOD(); runTrip(); }); return; }
  const gen = ++tripGen, body = $('#tripBody');
  if (tripFrom.type === 'me' && here().src === 'demo') toast('Standort unbekannt – Start ist Central (Beispiel)');
  const a = placePt(tripFrom), b = placePt(tripTo);
  if (dist(a, b) < 150) { body.innerHTML = '<div class="empty"><b>Du bist schon fast da</b>Start und Ziel liegen weniger als 150 m auseinander.</div>'; return; }
  body.innerHTML = '<div class="h2">Verbindungen</div><div class="card"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>';
  await new Promise(r => setTimeout(r, 20));
  trips = plan(tripFrom, tripTo);
  if (!trips.length) { body.innerHTML = '<div class="empty"><b>Keine Citybus-Verbindung gefunden</b>Auch nicht mit einem Umstieg. Vielleicht fährt dort nur KMB, Minibus oder MTR.</div>'; return; }
  trips.forEach(estimate);
  paintTrips();
  await Promise.all(trips.map(t => refine(t).catch(() => {})));
  if (gen !== tripGen) return;
  trips.sort((x, y) => x.arr - y.arr || x.legs.length - y.legs.length);
  paintTrips();
}
function paintTrips() {
  $('#tripBody').innerHTML = `<div class="h2">Verbindungen · ab jetzt</div>${trips.map(tripCard).join('')}<div class="small">Abfahrten live von Citybus. Fahr- und Fußwegzeiten sind Schätzungen (Fußweg ca. 4,5 km/h).</div>`;
}
function openTrip(i) {
  const t = trips[i];
  if (!t) return;
  const from = placePt(tripFrom), to = placePt(tripTo);
  pushSheet({
    title: 'Verbindung',
    render(b) {
      const me = here();
      if (t.walk) {
        b.innerHTML = `<div class="map tall" id="tpMap"></div><div class="tl"><div class="p"><span class="tm">${clock(t.dep)}</span><div class="en">${esc(placeName(tripFrom))}</div></div><div class="seg walk">${ICON.walk.replace('<svg', '<svg width="16" height="16"')} ${t.wmin} Min zu Fuß · ${fmtDist(t.d)} Luftlinie</div><div class="p"><span class="tm">${clock(t.arr)}</span><div class="en">${esc(placeName(tripTo))}</div></div></div>`;
        drawMap($('#tpMap'), { lines: [{ pts: [[from.lat, from.lng], [to.lat, to.lng]], color: '#7c8591', w: 4, dash: '4 8' }], dots: [{ ...from, fill: '#2f7bf5', stroke: '#fff', r: 7 }, { ...to, fill: '#15171a', stroke: '#fff', r: 7 }] });
        return;
      }
      let h = `<div class="map tall" id="tpMap"></div><div class="tl">`;
      h += `<div class="p"><span class="tm">${clock(t.dep)}</span><div class="en">${esc(placeName(tripFrom))}</div></div>`;
      const walkSeg = (w, d, txt) => w ? `<div class="seg walk">${ICON.walk.replace('<svg', '<svg width="16" height="16"')} ${w} Min ${txt} · ${fmtDist(d)}</div>` : '';
      h += walkSeg(t.ow.w, t.ow.d, 'zu Fuß');
      t.legs.forEach((L, n) => {
        const a = S[L.v.stops[L.p]], z = S[L.v.stops[L.k]];
        const between = L.v.stops.slice(L.p + 1, L.k);
        const arr = L.dep + L.ride * 60000;
        h += `<div class="p"><span class="tm">${clock(L.dep)}</span><div class="en">${esc(nm(a))}</div><small>${esc(nm2(a))}</small></div>`;
        h += `<div class="seg"><button class="lg" data-route="${L.v.i}" data-p="${L.p}">${badge(L.v.route)}<span>→ ${esc(dest(L.v))}</span></button>
          <div class="small" id="legEta${n}" style="padding:6px 0 2px">${(n === 0 ? t.live1 : t.live2) ? '<span class="live">● live</span> ' : 'geschätzt · '}Abfahrt ${clock(L.dep)}${fareAt(L.v, L.p) ? ' · ' + money(fareAt(L.v, L.p)) : ''}</div>
          ${between.length ? `<details><summary>${between.length} Zwischenhalt${between.length === 1 ? '' : 'e'} · ca. ${Math.round(L.ride)} Min</summary><ol>${between.map(s => `<li>${esc(nm(S[s]))}</li>`).join('')}</ol></details>` : `<div class="small">ca. ${Math.round(L.ride)} Min</div>`}</div>`;
        h += `<div class="p"><span class="tm">${clock(arr)}</span><div class="en">${esc(nm(z))}</div><small>Aussteigen · ${esc(nm2(z))}</small></div>`;
        if (n === 0 && t.legs[1]) h += walkSeg(t.tw.w, t.tw.d, 'Umstieg') || '<div class="seg walk">Umstieg an derselben Haltestelle</div>';
      });
      h += walkSeg(t.dw.w, t.dw.d, 'zu Fuß');
      h += `<div class="p"><span class="tm">${clock(t.arr)}</span><div class="en">${esc(placeName(tripTo))}</div></div></div>`;
      h += '<div class="small">Tippe auf die Linie, um alle Haltestellen und Live-Zeiten zu sehen. Ankunftszeiten sind Schätzungen.</div>';
      b.innerHTML = h;
      const lines = [], dots = [];
      const fp = [from.lat, from.lng], tp = [to.lat, to.lng];
      let prev = fp;
      t.legs.forEach((L, n) => {
        const pts = L.v.stops.slice(L.p, L.k + 1).map(s => [S[s].lat, S[s].lng]);
        lines.push({ pts: [prev, pts[0]], color: '#7c8591', w: 4, dash: '4 8' });
        lines.push({ pts, color: n ? '#e08600' : '#e0a800' });
        dots.push({ lat: pts[0][0], lng: pts[0][1], r: 6 }, { lat: pts[pts.length - 1][0], lng: pts[pts.length - 1][1], r: 6 });
        prev = pts[pts.length - 1];
      });
      lines.push({ pts: [prev, tp], color: '#7c8591', w: 4, dash: '4 8' });
      dots.push({ lat: fp[0], lng: fp[1], fill: '#2f7bf5', stroke: '#fff', r: 7 }, { lat: tp[0], lng: tp[1], fill: '#15171a', stroke: '#fff', r: 7 });
      drawMap($('#tpMap'), { lines, dots, me: me.src === 'demo' ? null : me });
    }
  });
}

/* ---------- Einstellungen ---------- */
function openSettings() {
  const lines = ROUTES.size;
  $('#settingsIn').innerHTML = `<h2>Einstellungen</h2>
    <div class="small" style="padding:0 4px">Namen von Haltestellen und Zielen</div>
    <div class="seg2"><button data-lang="en" class="${settings.lang === 'en' ? 'on' : ''}">English</button><button data-lang="zh" class="${settings.lang === 'zh' ? 'on' : ''}">中文</button></div>
    <p>Datenstand: <b>${esc(VER)}</b> · ${lines} Linien · ${S.length} Haltestellen. Die Liste wird jede Woche automatisch erneuert.</p>
    <p>Live-Abfahrten kommen direkt von Citybus (und KMB bei Gemeinschaftslinien) über die offenen Daten der Hongkonger Regierung (data.gov.hk). Fahrzeiten zwischen Haltestellen sind Schätzungen.</p>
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
  if (d.flt != null) { const v = topView(); return v && v.filter && v.filter(d.flt); }
  if (d.var != null) { const v = topView(); return v && v.variant && v.variant(+d.var); }
  if (d.stop != null) { const v = topView(); return v && v.toggle && v.toggle(+d.stop); }
  if (d.route != null) return openRoute(+d.route, d.p != null ? +d.p : undefined);
  if (d.line) { const v = ROUTES.get(d.line); return v && openRoute(v[0].i); }
  if (d.open) return openStation(d.open);
  if (d.trip != null) return openTrip(+d.trip);
  if (d.lang) { settings.lang = d.lang; LS.set('lang', d.lang); normCache = null; openSettingsRefresh(); return; }
  if (d.act === 'pickloc') return openPicker('loc', p => {
    if (p.type === 'me') { setPos(gpsPos || null); if (!gpsPos) toast(gpsNote || 'Kein GPS-Standort'); return; }
    setPos({ lat: p.lat, lng: p.lng, src: 'manual', name: p.name });
  });
  if (d.act === 'reload') { caches && caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))).finally(() => location.reload()); return; }
  if (d.act === 'closeset') return history.back();
});
function openSettingsRefresh() {
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('on', b.dataset.lang === settings.lang));
  renderNear(); renderLines(); paintOD();
  if (trips.length) paintTrips();
  if (stack.length) showTop();
}
$('#settings').addEventListener('click', e => { if (e.target.id === 'settings') history.back(); });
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
  if ($('#pick').classList.contains('on')) return closePicker();
  if ($('#settings').classList.contains('on')) return closeSettings();
  if (stack.length) { stack.pop(); showTop(); }
});

/* alle 30 s neu laden, solange die App sichtbar ist */
setInterval(() => {
  if (document.hidden) return;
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
  paintOD();
  const t = LS.get('tab', 'near');
  setTab(TITLES[t] ? t : 'near');
  setPos(null);
  startGeo();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__hkb = { S, R, ROUTES, plan, hk80, etaFor, stationsNear, byStop, rideMin, waitMin, service, candStops };
})();
}
