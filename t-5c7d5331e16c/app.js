import { P } from './icons.js';
import { Cloud } from './cloud.js';
import { roomNumbers, slotOf, directions } from './hotelmap.js';
import { LocalStore, APP_NAME, setCloudMode, IMPORTANCE, WHEN, STEP_TYPES, lockFor, ROOM_KIND } from './store.js';

const S = new LocalStore();
window.__S = S;
document.title = APP_NAME;
import * as Live from './living.js';
import { vendorsInit, vVendors } from './vendors.js';
import { assignInit, vAssign, assignRow, assignCard, assignSelect } from './assign.js';
import { liveInit, vLive, msgCard, photoAsk, sampleDay, cheer, paceForm, etaCard, vEta, lbAfter } from './live.js';
let PIPD = null, pipTried = false; // PIP data is private: read from the database for the owner only, never shipped in the app files
import { ROOMS as HR, roomOf } from './hotel.js';
const $app = document.getElementById('app');
const I = (k, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[k] || P.circle}</svg>`;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LV = { crit: 'alert', high: 'flag', norm: 'circle' };
const IMP_HELP = {
  crit: 'Must be done. The shift can’t close without it. Missed: owner, then backup at 15 min, then the property lead at 30.',
  high: 'Do it this shift. Rosa reminds once. Missed ones go on the end-of-day list.',
  norm: 'When there’s time. No alert. Rolls to the next shift.',
};

// Session: who is signed in, language, practice mode. Kept in this browser only.
let sess = {};
try { sess = JSON.parse(sessionStorage.getItem('omex-sess') || '{}'); } catch { sess = {}; }
const saveSess = () => { try { sessionStorage.setItem('omex-sess', JSON.stringify(sess)); } catch {} };
const me = () => sess.pid && S.person(sess.pid);
const inCloud = () => !!S.cloud;
assignInit({ get S() { return S; }, I, esc, header: (o) => header(o), render: () => render(), toast: (m) => toast(m), inCloud: () => inCloud(), todayIso: () => todayIso(), usDay: (d) => usDay(d) });
vendorsInit({ I, esc, header: (o) => header(o), render: () => render(), people: () => ((S.d && S.d.people) || (S.db && S.db.people) || []).map(p => p.name).filter(Boolean) });
liveInit({ S, I, esc, T: (a, b) => T(a, b), L: () => L(), me: () => me(), header: (o) => header(o), render: () => render(), toast: (m) => toast(m), toastUndo: (m, u) => toastUndo(m, u), inCloud: () => inCloud(), rstat: (r) => rstat(r), setRs: (r, k) => setRs(r, k), canSee: (a) => canSee(a), canDo: (a) => canDo(a), isDesk: (p) => isDesk(p), decN: () => decideItems().length, dueN: () => dueSoon().length,
  top: () => (inCloud() ? sosPinned(me()) + mySosCard() : '') + msgCard() + assignCard() });
const AREAS = [
  ['Run the hotel', [['today', 'Today', 'Tasks, roles, rooms and alerts for the day'], ['briefs', 'Rosa briefs', 'Monday GM brief and the monthly summary'], ['decisions', 'Decisions', 'Only the Yes questions in their own areas'], ['safety', 'Safety', 'Exit plan, drills, lone-worker alerts, incidents']]],
  ['Money and sales', [['rates', 'Rates and demand', 'Nightly rate plan and the events behind it'], ['purchases', 'Purchases', 'Suppliers, items and the prices you type'], ['marketing', 'Marketing', 'Rosa’s marketing plan, leads and offers'], ['post_studio', 'Post Studio', 'Event posts. Posting still needs your Yes'], ['leads', 'Group leads', 'Groups coming to San Antonio and Rosa’s drafts'], ['social', 'Social results', 'Views, likes and DMs for each post'], ['contracts', 'Sales contracts', 'Group, corporate and event contracts']]],
  ['People', [['hiring', 'Hiring and roles', 'Opens into six hiring tasks, below'], ['pay', 'Pay plan', 'Staff pay and incentive plan'], ['people', 'Staff accounts and PINs', 'Add or pause staff, reset a PIN'], ['files', 'Employee files', 'Private to you unless you switch it on']]],
  ['Guest experience', [['guest', 'Guest experience', 'Lobby TV, guest tablet and the hotel map']]],
];
const HTASKS = [['post_ads', 'Post the free job ads', 'Indeed, Facebook Page, Instagram and the job groups'], ['read_apps', 'Read applications', 'See each applicant and Rosa’s must-have check'], ['book', 'Book interviews', 'Offer times and send the confirmation'], ['score', 'Interview and score', 'Enter the scores and notes in the app'], ['offer', 'Send an offer', 'The offer waits for your Yes before it goes out']];
const lvlOf = (a) => !inCloud() ? 'do' : (S.d.me?.owner ? 'do' : S.d.me?.access?.[a]);
const canDo = (a) => lvlOf(a) === 'do';
const canSee = (a) => ['see', 'do'].includes(lvlOf(a));
const isMgr = (p) => p && (inCloud() ? (p.id === Cloud.pid ? !!(S.d.me?.owner || Object.keys(S.d.me?.access || {}).length) : (p.owner || p.lead)) : (p.lead || p.roles.some(r => S.role(r)?.dashboard)));
const L = () => sess.lang || me()?.lang || 'en';
const tt = (o, k) => (L() === 'es' && o[k + '_es']) ? o[k + '_es'] : o[k + '_en'];
const T = (en, es) => L() === 'es' ? es : en;
const lvl = (k) => `<span class="lvl ${k}">${I(LV[k])}${esc(IMPORTANCE[k][L()])}</span>`;
const nowSA = () => new Date().toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: '2-digit', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const fmt = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', month: '2-digit', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' });

function toast(msg) {
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; document.body.appendChild(d);
  setTimeout(() => d.remove(), 2400);
}
// A one-tap change that can be taken back.
function toastUndo(msg, undo) {
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const d = document.createElement('div'); d.className = 'toast undo'; d.setAttribute('role', 'status'); const t = document.createElement('span'); t.textContent = msg;
  const b = document.createElement('button'); b.type = 'button'; b.textContent = T('Undo', 'Deshacer'); b.onclick = (e) => { e.stopPropagation(); d.remove(); undo(); };
  d.append(t, b); document.body.appendChild(d); setTimeout(() => d.remove(), 7000);
}
const hourSA = () => +new Date().toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' });
const greet = (n) => { const h = hourSA(); return h < 12 ? T(`Good morning, ${n}.`, `Buenos días, ${n}.`) : h < 18 ? T(`Good afternoon, ${n}.`, `Buenas tardes, ${n}.`) : T(`Good evening, ${n}.`, `Buenas noches, ${n}.`); };
const go = (h) => { location.hash = h; };

function header(opts = {}) {
  const p = me();
  const sosBtn = p ? `<button class="sos" data-act="sos" aria-label="SOS">SOS</button>` : '';
  const right = opts.staff || opts.back
    ? sosBtn
    : sosBtn;
  const left = opts.back ? `<a class="iconbtn" href="${opts.back}" aria-label="Back">${I('left')}</a>` : (opts.staff ? `<div class="lang"><button class="${L() === 'en' ? 'on' : ''}" data-lang="en">EN</button><button class="${L() === 'es' ? 'on' : ''}" data-lang="es">ES</button></div>` : (p ? `<button class="pill" data-act="signout">${esc(p.name)} · ${T('Sign out', 'Salir')}</button>` : ''));
  if (opts.areas) return `<header class="app"><div class="l"><a class="pill" href="#m/all">${I('list')}All areas</a></div><button class="logo" data-act="home" aria-label="Home"><img src="logo.png" alt="${APP_NAME}"></button><div class="r">${sosBtn}</div></header>`;
  return `<header class="app"><div class="l">${left}</div><button class="logo" data-act="home" aria-label="Home"><img src="logo.png" alt="${APP_NAME}"></button><div class="r">${right}</div></header>`;
}

// ---------- sign in ----------
function vSignIn() {
  document.body.classList.remove('practice');
  return `<div class="wrap narrow in">${header()}
  <p class="eye">${esc(S.d.hotel.name)} · ${nowSA()}</p>
  <h1>Who is signing in?</h1><p class="sub">Pilot: everyone shares this device. Tap your name.</p>
  <div class="people">${S.d.people.map(p => `<button data-signin="${p.id}">${I(isMgr(p) ? 'brief' : (S.role(p.roles[0])?.icon || 'users'))}<b>${esc(p.name)}</b><span>${p.roles.map(r => esc(S.role(r)?.name_en || '')).join(', ')}${p.lead ? ' · Property lead' : ''}</span></button>`).join('')}</div>
  <p class="note">Saved on this device only. Shelby can copy the setup to another device from Settings.</p>
  <h2>Hotel sign-in</h2>
  <p class="note" style="margin-bottom:10px"><b>Test version.</b> Use made-up details only: no real guest, staff or card information. The SOS button here does not call anyone for real help; in a real emergency call 911.</p>
  <form id="cloudForm" class="card"><label class="f" style="margin-top:0">Hotel code</label><input class="inp" name="code" autocomplete="off" autocapitalize="characters" placeholder="Ask your manager">
  <label class="f">Your name</label><input class="inp" name="name" autocomplete="off">
  <label class="f">6-digit PIN</label><input class="inp" name="pin" inputmode="numeric" maxlength="6" autocomplete="off" type="password">
  <p class="note" id="cloudErr" style="margin-top:12px"></p>
  <div class="foot"><button class="btn pri" type="submit">Sign in</button></div></form></div>`;
}

// ---------- management ----------

const mgrAny = (x) => x.owner || x.lead || Object.keys(S.d.access?.[x.id] || {}).length > 0;
function sosPinned(p) {
  const g = new Map();
  (S.d.alerts || []).filter(a => a.kind === 'sos' && a.to === p.id && (!a.ack || (a.on_it && Date.now() - new Date(a.at) < 10 * 60e3))).forEach(a => { const k = a.person_id || ''; const x = g.get(k); if (!x) g.set(k, { ...a, _ids: a.ack ? [] : [a.id] }); else { if (!a.ack) x._ids.push(a.id); if (new Date(a.at) > new Date(x.at)) Object.assign(x, { ...a, _ids: x._ids }); if (a.ack && a.on_it && !x.on_it) x.on_it = a.on_it; } });
  return [...g.values()].map(a => { const open = a._ids.length > 0; return `<div class="alert" style="margin-bottom:16px"><div class="who">${I('alert')}SOS</div><p><b>${esc(S.person(a.person_id)?.name || 'Staff')} pressed SOS.</b></p><p class="why">${fmt(a.at)}. Call them now. If anyone is hurt, call 911.</p>${open ? `<div class="foot"><button class="btn pri" data-ack="${a._ids.join(',')}">I’m on it</button></div>` : `<p style="margin:8px 0 0;font-weight:700">${esc(a.on_it || 'A manager')} is on it.</p>`}</div>`; }).join('');
}
function mySosCard() {
  const m = S.d.mySos; if (!m || Date.now() - new Date(m.at) > 60 * 60e3) return '';
  return `<div class="alert" style="margin-top:12px"><div class="who">${I('alert')}${T('Your SOS', 'Tu SOS')}</div><p><b>${m.acked ? T(`${esc(m.on_it || 'A manager')} is on it.`, `${esc(m.on_it || 'Un gerente')} ya viene.`) : T('Managers were told. Waiting for someone to answer.', 'Los gerentes ya saben. Esperando respuesta.')}</b></p><p class="why">${fmt(m.at)}. ${T('If someone is hurt, call 911.', 'Si alguien está herido, llame al 911.')}</p></div>`;
}
function areaRows() {
  const rows = [
    inCloud() ? `<button class="row" data-pushon id="pushRow">${I('bell')}<div class="tx"><b>Alerts on this phone</b><span id="pushState">Checking…</span></div>${I('chev')}</button>` : '',
    !inCloud() || S.d.me?.owner ? `<a class="row" href="#m/renew">${I('clock')}<div class="tx"><b>Renewals and bills</b><span>Permits, certificates and bills: what is due, and the papers to show</span></div>${I('chev')}</a>` : '',
    !inCloud() || S.d.me?.owner ? assignRow() : '',
    !inCloud() || S.d.me?.owner ? `<a class="row" href="#m/vendors">${I('people')}<div class="tx"><b>Vendor scout</b><span>Rosa finds licensed vendors before a renewal is due</span></div>${I('chev')}</a>` : '',
    !inCloud() || S.d.me?.owner ? `<a class="row" href="#m/pip">${I('build')}<div class="tx"><b>PIP planning</b><span>Hilton’s renovation plan: what to decide, areas, King room</span></div>${I('chev')}</a>` : '',
    inCloud() && S.d.me?.owner ? `<a class="row" href="#m/access">${I('lock')}<div class="tx"><b>Access</b><span>Choose what each manager sees and does</span></div>${I('chev')}</a>` : '',
    canSee('today') ? `<a class="row" href="#m/roles">${I('list')}<div class="tx"><b>Roles and tasks</b><span>${S.d.roles.length} roles · ${S.d.tasks.length} tasks · ${S.d.tasks.filter(t => t.importance === 'crit').length} Critical</span></div>${I('chev')}</a>` : '',
    canSee('hiring') ? `<a class="row" href="#h">${I('users')}<div class="tx"><b>Hiring</b><span>Owner: ${esc(S.hiringOwner().name)} · ${S.d.candidates.filter(c => !['hired', 'not-now'].includes(c.stage)).length} active</span></div>${I('chev')}</a>` : '',
    inCloud() && canSee('today') ? `<a class="row" href="#m/lastnight">${I('doc')}<div class="tx"><b>Last night’s entry</b><span>${S.d.night ? 'Saved by the night auditor' : 'Not saved yet'}</span></div>${I('chev')}</a>` : '',
    inCloud() && canSee('today') ? `<a class="row" href="#s/reports">${I('send')}<div class="tx"><b>Night reports</b><span>${(S.d.reports || []).length} file${(S.d.reports || []).length === 1 ? '' : 's'} received for tonight</span></div>${I('chev')}</a>` : '',
    inCloud() && canSee('today') ? `<a class="row" href="#m/clips">${I('eye')}<div class="tx"><b>Training clips</b><span>${(S.d.clips || []).filter(c => c.enabled).length} of ${(S.d.clips || []).length} on · one per shift</span></div>${I('chev')}</a>` : '',
    inCloud() ? `<a class="row" href="#m/shuttle">${I('van')}<div class="tx"><b>Shuttle pickups</b><span>${(S.d.pickups || []).filter(x => x.status === 'open').length} open today</span></div>${I('chev')}</a>` : '',
    inCloud() ? `<a class="row" href="#m/safety">${I('alert')}<div class="tx"><b>Safety</b><span>${(S.d.incidents || []).filter(x => x.status === 'open').length} open incidents</span></div>${I('chev')}</a>` : '',
    inCloud() && canSee('today') ? `<a class="row" href="#m/sops">${I('spark')}<div class="tx"><b>Rosa’s procedures</b><span>${(S.d.sops || []).length} topics staff can ask about</span></div>${I('chev')}</a>` : '',
    inCloud() && canSee('today') ? `<a class="row" href="#m/ooo">${I('lock')}<div class="tx"><b>Out of order rooms${(S.d.ooo || []).length ? ' · ' + S.d.ooo.length : ''}</b><span>Dates a room is off sale</span></div>${I('chev')}</a>` : '',
    inCloud() && ['marketing', 'post_studio', 'rates', 'leads', 'social'].some(canSee) ? `<a class="row" href="#m/mkt">${I('globe')}<div class="tx"><b>Marketing</b><span>${(S.d.mkPosts || []).filter(x => x.status === 'draft').length} post drafts · ${(S.d.mkRates || []).filter(x => x.status === 'suggested').length} rates to decide</span></div>${I('chev')}</a>` : '',
    inCloud() && canSee('today') ? `<a class="row" href="#m/hold">${I('lock')}<div class="tx"><b>Rooms on hold${(S.d.hold || []).length ? ' · ' + S.d.hold.length : ''}</b><span>Repairs, checks and release</span></div>${I('chev')}</a>` : '',
    inCloud() && canSee('today') ? `<a class="row" href="#m/roomslook">${I('bed')}<div class="tx"><b>Rooms to look at</b><span>Same problem 3 or more times in 90 days</span></div>${I('chev')}</a>` : '',
    inCloud() && canSee('today') ? `<a class="row" href="#m/upkeep">${I('broom')}<div class="tx"><b>Upkeep schedule</b><span>Linen, deep clean, laundry, kitchen, building, slow days</span></div>${I('chev')}</a>` : '',
    inCloud() && canSee('purchases') ? `<a class="row" href="#m/buy">${I('cart')}<div class="tx"><b>Purchases</b><span>Your suppliers and the cheapest price you typed</span></div>${I('chev')}</a>` : '',
    `<a class="row" href="#m/team">${I('users')}<div class="tx"><b>Team today</b><span>Who is in, who is out, extra people needed</span></div>${I('chev')}</a>`,
    `<a class="row" href="#m/board">${I('bed')}<div class="tx"><b>Room board</b><span>Every room live: clean, dirty, out of order</span></div>${I('chev')}</a>`,
    `<a class="row" href="#m/rooms">${I('bed')}<div class="tx"><b>Rooms today</b><span>Rosa splits rooms by floor and workload</span></div>${I('chev')}</a>`,
    `<a class="row" href="#m/people">${I('users')}<div class="tx"><b>People</b><span>Give anyone any role, set the property lead</span></div>${I('chev')}</a>`,
    `<a class="row" href="#m/tip">${I('light')}<div class="tx"><b>Today’s best practice</b><span>Knowledge corner</span></div>${I('chev')}</a>`,
    `<a class="row" href="#m/practice">${I('eye')}<div class="tx"><b>See it as staff will</b><span>Practice mode, nothing saved</span></div>${I('chev')}</a>`,
    `<a class="row" href="#m/settings">${I('doc')}<div class="tx"><b>Settings and data</b><span>Hotel hours, copy setup to another device</span></div>${I('chev')}</a>`,
    `<a class="row" href="#m/alerts">${I('bell')}<div class="tx"><b>All alerts</b><span>Everything sent to you</span></div>${I('chev')}</a>`,
  ].filter(Boolean);
  return rows;
}
// Every area of the app on one searchable page, one tap from the home card.
function vAll() {
  return `<div class="wrap in">${header({ back: '#m' })}<h1>All areas</h1><input class="inp" id="areaFind" aria-label="Find an area" placeholder="Find an area" autocomplete="off">
  <div class="areas">${areaRows().join('')}</div><p class="note" id="areaNone" hidden>Nothing by that name.</p>
  <div class="foot"><button class="btn" data-act="signout">${esc(me().name)} · Sign out</button><button class="btn" data-act="opening">Play the opening</button></div></div>`;
}
let decList = false, decAt = 0;
const hasBoard = () => canSee('today'); // others open straight on their decisions
// The decisions screen (the first screen for a manager without the board) shows one decision at a time. The next one comes up when this one is answered.
function vHome() {
  const p = me();
  return `<div class="wrap in lv">${header(hasBoard() ? { back: '#m' } : { areas: true })}<div class="lvcol in">
${inCloud() ? sosPinned(p) + mySosCard() : ''}${hasBoard() ? '' : msgCard() + assignCard()}
  <p class="eye">${esc(S.d.hotel.name)} · ${nowSA()}</p><p class="lvhi">${greet(esc(p.name))}</p>
  ${rnHomeStrip(true)}
  ${vDecide()}
  ${rnHomeStrip(false)}</div></div>`;
}

function vAccess() {
  if (!S.d.me?.owner) return `<div class="wrap narrow in">${header({ back: '#m' })}<h1>Access</h1><div class="card" style="margin-top:16px">Only the owner sets who sees what.</div></div>`;
  const people = S.d.people.filter(p => !p.owner && p.id !== Cloud.pid);
  const seg = (pid, a, cur) => ['off', 'see', 'do'].map(l => `<button type="button" class="chip" aria-pressed="${(cur || 'off') === l}" data-acc="${pid}|${a}|${l}">${l === 'off' ? 'Off' : l === 'see' ? 'See' : 'Do'}</button>`).join('');
  const card = (p) => { const ac = S.d.access?.[p.id] || {}; const on = Object.keys(ac).filter(k => !['people', 'files'].includes(k)).length; const ht = S.d.htasks?.[p.id] || [];
    return `<div class="card" style="margin-top:16px"><div class="row" style="padding:0;border:0;background:none">${I('brief')}<div class="tx"><b>${esc(p.name)}</b><span>${p.roles.map(r => esc(S.role(r)?.name_en || '')).join(', ') || 'No role yet'} · ${on} of 13 areas on</span></div></div>
    <div class="rosa" style="margin-top:16px"><div class="who">${I('spark')}Rosa suggests</div><p>Give ${esc(p.name)} 10 of 13 areas and keep Rates, Sales contracts and Pay plan with you?</p><p class="why">Covers running the day, guests, safety and hiring. Offers and posts still wait for your Yes. Employee files and staff accounts stay private to you.</p><div class="foot" style="margin-top:12px"><button class="btn pri" data-gm="${p.id}">Yes, use this</button></div></div>
    ${AREAS.map(([g, items]) => `<h2>${g}</h2><div class="stack">${items.map(([k, n, h]) => `<div class="card"><b>${n}</b><span style="display:block;color:var(--muted);font-size:13px;margin:4px 0 12px">${h}${['rates', 'contracts', 'pay', 'files'].includes(k) ? ' · stays with you by default' : ''}</span><div class="chips">${seg(p.id, k, ac[k])}</div></div>`).join('')}</div>${g === 'People' ? `<h2>Hiring tasks</h2><div class="stack">${HTASKS.map(([k, n, h]) => `<div class="card"><b>${n}</b><span style="display:block;color:var(--muted);font-size:13px;margin:4px 0 12px">${h}</span><div class="chips"><button type="button" class="chip" aria-pressed="${ht.includes(k)}" data-ht="${p.id}|${k}">${ht.includes(k) ? 'On' : 'Off'}</button></div></div>`).join('')}<div class="card"><b>Set the pay</b><span style="display:block;color:var(--muted);font-size:13px">Only you. This can’t be given away.</span></div></div>` : ''}`).join('')}
    <div class="lock" style="margin-top:16px">${I('lock')}<div><b>Safety rules always on</b><span>Safety, lone-worker and incident alerts always reach every manager on duty.</span></div></div>
    <div class="foot"><button class="btn" data-pause="${p.id}">Pause access</button></div></div>`; };
  return `<div class="wrap in">${header({ back: '#m' })}<p class="eye">${esc(S.d.hotel.name)} · ${nowSA()}</p><h1>Who sees what</h1>
  <p class="sub">You choose the areas and tasks each person gets. Everyone else sees only what you switch on. Every change is dated and kept.</p>
  <div class="foot" style="margin:0 0 8px"><a class="btn" href="#m/access/history">${I('doc')}Access history</a></div>
  ${people.map(card).join('') || '<div class="card">Add a person first, then set their access here.</div>'}</div>`;
}
const RS = { dirty: { en: 'Dirty', es: 'Sucio' }, cleaning: { en: 'Cleaning', es: 'Limpiando' }, unknown: { en: 'Not known', es: 'No se sabe' }, ready: { en: 'Clean · ready', es: 'Limpio' }, check: { en: 'Waiting for check', es: 'Esperando revisión' }, ooo: { en: 'Out of order', es: 'Fuera de servicio' } };
// Every one-tap room change can be undone for a few seconds.
function setRs(r, nxt, after) {
  const was = r.status || rstat(r); S.setRoomStatus(r.no, nxt);
  toastUndo(`${T('Room', 'Cuarto')} ${r.no}: ${RS[nxt][L()]}`, () => { S.setRoomStatus(r.no, was); after?.(); render(); });
}
const NEXT_RS = { dirty: 'cleaning', cleaning: 'ready', ready: 'dirty', check: 'dirty', ooo: 'dirty', unknown: null };
function vBoard(back) {
  const rooms = S.d.rooms; const st = (r) => rstat(r);
  const n = (k) => rooms.filter(r => st(r) === k).length; const floors = [...new Set(rooms.map(r => r.floor))].sort();
  return `<div class="wrap in">${header({ back, staff: false })}<p class="eye">${S.today()} · ${T('Live', 'En vivo')}</p><h1>${T('Before you open', 'Antes de abrir')}</h1>
  <p class="sub">${T('One board for front desk, housekeeping, maintenance and management. Tap a room to change it.', 'Un tablero para recepción, limpieza, mantenimiento y gerencia. Toque un cuarto para cambiarlo.')}</p>
  <div class="stats"><div><b>${n('ready')}</b><span>${T('Clean · ready', 'Limpio')}</span></div><div><b>${n('dirty') + n('cleaning') + n('check')}</b><span>${T('Dirty', 'Sucio')}</span></div><div><b>${n('ooo')}</b><span>${T('Out of order', 'Fuera')}</span></div>${n('unknown') ? `<div><b>${n('unknown')}</b><span>${T('Not known', 'No se sabe')}</span></div>` : ''}</div>
  ${floors.map(f => `<h2>${T('Floor', 'Piso')} ${f}</h2><div class="chips">${rooms.filter(r => r.floor === f).map(r => `<button class="chip" style="flex-direction:column;gap:0;min-width:84px;padding:8px 12px;${st(r) === 'ooo' ? 'border-style:dashed;color:var(--muted)' : ''}" aria-pressed="${st(r) === 'ready'}" data-rs="${r.no}"><b>${r.no}</b><span style="font-size:12px;font-weight:500">${esc(RS[st(r)][L()])}</span></button>`).join('')}</div>`).join('')}
  <p class="note">${T('Tap cycles Dirty, Cleaning, Clean. Hold the Out of order button below for a broken room.', 'Un toque cambia Sucio, Limpiando, Limpio.')}</p>
  <div class="foot"><button class="btn" data-ooo-mode>${I('wrench')}${T('Mark a room out of order', 'Marcar cuarto fuera de servicio')}</button></div></div>`;
}
function rosaStaffing() {
  const nowM = (() => { const t = tzNow(); return t.h * 60 + (t.m || 0); })(); const dow = ((new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Chicago' })).getDay() + 6) % 7) + 1;
  const att = S.d.attendance || {}; const rows = [];
  const sched = S.d.people.filter(p => !p.owner && p.work && p.work.from != null && p.work.to != null && (!(p.work.days || []).length || p.work.days.includes(dow)));
  const late = sched.filter(p => nowM > p.work.from + 15 && nowM < p.work.to && att[p.id] !== 'in' && att[p.id] !== 'out');
  late.forEach(p => rows.push(`${esc(p.name)} should be in since ${hlabel(p.work.from)} and is not in yet.`));
  const hk = sched.filter(p => S.isHk(p)); const credits = (S.d.rooms || []).reduce((a, r) => a + (r.kind === 'co' ? 1 : r.kind === 'so' ? 0.5 : 0), 0);
  const need = Math.max(1, Math.ceil(credits / 15));
  if (credits && hk.length && hk.length < need) rows.push(`${credits} room credits today and ${hk.length} housekeeper${hk.length === 1 ? '' : 's'} scheduled. About ${need} would be comfortable (a sample of 15 credits each).`);
  else if (credits && hk.length > need + 1) rows.push(`${hk.length} housekeepers are scheduled for ${credits} room credits. ${hk.length - need} fewer would still cover it (a sample of 15 credits each).`);
  if (!rows.length) return `<div class="rosa" style="margin-bottom:16px"><div class="who">${I('spark')}Rosa</div><p>Staffing looks right for today.</p><p class="why">${sched.length ? sched.length + ' scheduled today.' : 'Add working days and hours to a person to let Rosa check.'} Rosa only suggests. You decide.</p></div>`;
  return `<div class="rosa" style="margin-bottom:16px"><div class="who">${I('spark')}Rosa suggests</div>${rows.map(r => `<p>${r}</p>`).join('')}<p class="why">Rosa only suggests. You decide who to call or whether to hire.</p></div>`;
}
function vTeam() {
  const att = S.d.attendance || {}; const groups = {};
  S.d.people.filter(p => !p.owner).forEach(p => { const team = S.role(p.roles[0])?.team || 'Management'; (groups[team] ||= []).push(p); });
  const drv = S.d.roles.filter(r => /shuttle|driver/i.test(r.name_en)).map(r => { const cur = (S.d.daily || []).find(d => d.role_id === r.id)?.person_id || '';
    return `<div class="card" style="margin-bottom:16px"><b>${esc(r.name_en)}</b><span style="display:block;color:var(--muted);font-size:13px;margin:4px 0 12px">Today’s driver. The role is not tied to one person: pick who drives today. Check their licence and insurance first.</span><select class="inp" data-daily="${r.id}"><option value="">Nobody today</option>${S.d.people.map(x => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>`; }).join('');
  return `<div class="wrap in">${header({ back: '#m' })}<p class="eye">${S.today()}</p><h1>Team today</h1><p class="sub">Staff are marked In when they sign in. Mark someone Out if they called off.</p>${rosaStaffing()}${drv}
  ${Object.entries(groups).map(([team, ps]) => { const inn = ps.filter(p => att[p.id] === 'in').length; const out = ps.filter(p => att[p.id] === 'out').length;
    return `<h2>${esc(team)}<span class="n">${inn} of ${ps.length} in${out ? ` · ${out} out` : ''}</span></h2>
    ${out ? `<div class="rosa" style="margin-bottom:12px"><div class="who">${I('spark')}Rosa suggests</div><p>${esc(team)} is ${out} short today.</p><p class="why">Ask off-duty staff under 40 hours first, then look at hiring if it keeps happening.</p><div class="foot" style="margin-top:12px"><a class="btn pri" href="#h">${I('users')}Open hiring</a></div></div>` : ''}
    <div class="stack">${ps.map(p => `<div class="row">${I('users')}<div class="tx"><b>${esc(p.name)}</b><span>${att[p.id] === 'in' ? 'In' : att[p.id] === 'out' ? 'Out' : 'Not in yet'}${workText(p.work) ? ' · ' + workText(p.work) : ''}</span></div><button class="chip" data-att="${p.id}|${att[p.id] === 'out' ? 'in' : 'out'}">${att[p.id] === 'out' ? 'Mark in' : 'Mark out'}</button></div>`).join('')}</div>`; }).join('')}</div>`;
}

// ---------- front desk, night entry, room map ----------
const isDesk = (p) => p.roles.some(r => S.role(r)?.team === 'Front office');
const isNight = (p) => p.roles.some(r => /night/i.test(S.role(r)?.name_en || ''));
const tzNow = () => { const parts = new Intl.DateTimeFormat('en-US', { timeZone: S.d.hotel.tz || 'America/Chicago', hour: 'numeric', hour12: false, minute: 'numeric' }).formatToParts(new Date()); return { h: +parts.find(x => x.type === 'hour').value % 24, m: +parts.find(x => x.type === 'minute').value }; };
const nightNow = () => window.__forceNight || (tzNow().h >= 23 || tzNow().h < 7);
const bizDay = () => new Date(Date.now() - 7 * 3600e3).toLocaleDateString('en-CA', { timeZone: S.d.hotel.tz || 'America/Chicago' });
const heldOf = (no) => { const a = [...(S.d.hold || []), ...(S.d.deskIssues || [])].filter(i => String(i.room_no) === String(no) && i.status !== 'repair_released'); return a.length ? (a.some(i => i.hazard) ? 'ooo' : 'dirty') : null; };
const rstat = (r) => { if (inCloud() && (!S.d.roomsLoaded || !navigator.onLine)) return 'unknown'; const base = r.status || (inCloud() ? 'unknown' : r.kind === 'ooo' ? 'ooo' : r.kind === 'vc' ? 'ready' : 'dirty'); return base === 'ready' ? (heldOf(r.no) || base) : base; };
const ago = (iso) => { const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ${m % 60} min ago`; };
let mapSel = { f: 1, no: '' };
let nd = null; // night entry draft
const LOW = ['Towels', 'Sheets', 'Coffee', 'Soap', 'Breakfast food', 'Cleaning supplies'];

function vBefore(p) {
  const n = S.d.night; const rooms = S.d.rooms; const c = (k) => rooms.filter(r => rstat(r) === k).length;
  const short = n && n.keys_needed != null && n.keys_made != null && n.keys_made < n.keys_needed;
  const left = n ? [...(short ? [`${n.keys_needed - n.keys_made} keys not made`] : []), ...(n.not_ready || []).map(x => `Room ${x.room} not ready: ${x.why}`), ...(n.low || []).map(x => `${x} running low`)] : [];
  return `<h2>${I('key')}${T('Before you open', 'Antes de abrir')}<span class="n">${T('Live', 'En vivo')}</span></h2>
  <div class="stats"><div><b>${c('ready')}</b><span>${T('Clean · ready', 'Limpio')}</span></div><div><b>${c('dirty') + c('cleaning') + c('check')}</b><span>${T('Dirty', 'Sucio')}</span></div><div><b>${c('ooo')}</b><span>${T('Out of order', 'Fuera')}</span></div>${c('unknown') ? `<div><b>${c('unknown')}</b><span>${T('Not known', 'No se sabe')}</span></div>` : ''}</div>
  <div class="stack" style="margin-top:12px">
   <div class="row">${I('users')}<div class="tx"><b>${T('Arriving today', 'Llegan hoy')}</b><span>${n ? `${n.arriving ?? '—'}${n.gold_diamond ? ` · ${n.gold_diamond} Honors Gold or Diamond` : ''}` : T('No night entry yet', 'Sin reporte de noche')}</span></div></div>
   <div class="row">${I('key')}<div class="tx"><b>${T('Keys from the night auditor', 'Llaves del auditor nocturno')}</b><span>${n && n.keys_needed != null ? `${n.keys_made} ${T('of', 'de')} ${n.keys_needed} ${T('made', 'hechas')}` : '—'}</span></div>${short ? `<button class="chip" data-keysdone>${T('Keys made', 'Llaves hechas')}</button>` : ''}</div>
  </div>
  ${left.length ? `<div class="rosa" style="margin-top:12px"><div class="who">${I('spark')}${T('Left from the last shift', 'Pendiente del turno anterior')}</div><p>${left.map(esc).join('<br>')}</p><p class="why">${T('Finish these first. No call to the night auditor needed.', 'Termínelos primero. No hace falta llamar.')}</p></div>` : ''}
  <div class="grid2" style="margin-top:12px"><a class="row" href="#s/rooms">${I('bed')}<div class="tx"><b>${T('Room board', 'Tablero de cuartos')}</b><span>${T('Every room, live', 'Todos los cuartos')}</span></div>${I('chev')}</a><a class="row" href="#s/map">${I('map')}<div class="tx"><b>${T('Room map and directions', 'Mapa y direcciones')}</b><span>${T('What to tell the guest', 'Qué decir al huésped')}</span></div>${I('chev')}</a></div>
  <a class="row" href="#s/extra" style="margin-top:12px">${I('broom')}<div class="tx"><b>${T('Room needs an extra clean', 'Cuarto necesita limpieza extra')}</b><span>${(S.d.extra || []).length} ${T('open', 'abiertas')}</span></div>${I('chev')}</a>`;
}
function vImOk(p) {
  const mine = (S.d.imok || []).find(x => x.person_id === p.id); const due = nightNow() && (!mine || Date.now() - new Date(mine.at) > 30 * 60000);
  window.__okpos ||= { x: Math.floor(Math.random() * 40), y: Math.floor(Math.random() * 60) };
  return `<h2>${I('shield')}${T('I’m OK check', 'Revisión “Estoy bien”')}<span class="n">${mine ? ago(mine.at) : '—'}</span></h2>
  ${due ? `<div class="card" style="height:150px;position:relative;overflow:hidden"><button class="btn pri imok" data-imok style="position:absolute;left:${window.__okpos.x}%;top:${window.__okpos.y}px;width:56%">${I('check')}I’m OK</button></div><p class="note" style="margin-top:8px">${T('Tap every 30 minutes, 11 PM to 7 AM. The button moves each time. If you miss it, your manager calls you.', 'Toque cada 30 minutos. El botón cambia de lugar.')}</p>` : `<div class="card" style="color:var(--muted)">${nightNow() ? T('Next check in 30 minutes from your last one.', 'La próxima revisión en 30 minutos.') : T('Runs 11 PM to 7 AM.', 'De 11 PM a 7 AM.')}</div>`}
  <a class="row" href="#s/night" style="margin-top:12px">${I('doc')}<div class="tx"><b>Night entry</b><span>Tonight’s numbers, keys and what is not ready</span></div>${I('chev')}</a>
  <a class="row" href="#s/reports" style="margin-top:12px">${I('send')}<div class="tx"><b>Send tonight’s reports</b><span>Excel, PDF or photos, several at once</span></div>${I('chev')}</a>`;
}
function vNight() {
  const p = me(); const prev = S.d.night || {};
  if (!nd) nd = { occupied: prev.occupied ?? '', arriving: prev.arriving ?? '', leaving: prev.leaving ?? '', ooo: prev.ooo ?? (inCloud() && S.d.roomsLoaded ? (S.d.rooms || []).filter(r => r.status === 'ooo').length : ''), gold_diamond: prev.gold_diamond ?? '', keys_needed: prev.keys_needed ?? '', keys_made: '', occ: [], occf: 1, out: [], low: [...(prev.low || [])], not_ready: [...(prev.not_ready || [])], extra: prev.extra_people?.[0]?.n ?? 0 };
  const num = (k, label, hint) => `<div class="card"><label class="f" style="margin-top:0">${label}</label><input class="inp" name="${k}" inputmode="numeric" value="${esc(nd[k])}">${hint ? `<p class="hint">${hint}</p>` : ''}</div>`;
  return `<div class="wrap narrow in">${header({ back: isMgr(p) ? '#m' : '#s' })}<p class="eye">${S.today()}</p><h1>Night entry</h1><p class="sub">Rosa filled in last night’s numbers. Change only what is different, then save. About 3 minutes.</p>
  <form id="nightForm" class="stack">${num('occupied', 'Rooms occupied tonight')}${num('arriving', 'Arriving tomorrow')}${num('leaving', 'Leaving tomorrow')}${num('ooo', 'Rooms out of order')}${num('gold_diamond', 'Arriving who are Honors Gold or Diamond')}${num('keys_needed', 'Keys to make')}${num('keys_made', 'Keys made so far', 'Anything not made shows to the morning desk as the first task.')}
  <div class="card"><label class="f" style="margin-top:0">Who cannot come tomorrow?</label><p class="hint" style="margin-top:0">Just “out”, no reason. Names stay with managers.</p><div class="chips">${S.d.people.filter(x => x.id !== p.id).map(x => `<button type="button" class="chip" aria-pressed="${nd.out.includes(x.id)}" data-nout="${x.id}">${esc(x.name)}</button>`).join('') || '<span style="color:var(--muted)">No one else yet</span>'}</div>
  <label class="f">Extra housekeepers needed</label><input class="inp" name="extra" inputmode="numeric" value="${esc(nd.extra)}"></div>
  <div class="card"><label class="f" style="margin-top:0">Which rooms were occupied last night?</label><p class="hint" style="margin-top:0">Optional. Rosa uses it to rotate rooms, so the same ones are not given again and again. ${nd.occ.length} chosen.</p><div class="chips">${[1, 2, 3, 4].map(f => `<button type="button" class="chip" aria-pressed="${nd.occf === f}" data-noccf="${f}">Floor ${f}</button>`).join('')}</div><div class="chips" style="margin-top:8px">${roomNumbers().filter(x => x.floor === nd.occf).map(x => `<button type="button" class="chip" aria-pressed="${nd.occ.includes(x.no)}" data-nocc="${x.no}">${x.no}</button>`).join('')}</div>${(() => { const idle = rotIdle(); return idle.length ? `<p class="hint">Not given for ${ROT_IDLE_DAYS} days or more: ${idle.join(', ')}. Ask maintenance to run A/C, taps and the bed.</p>` : ''; })()}</div>
  <div class="card"><label class="f" style="margin-top:0">Running low</label><div class="chips">${LOW.map(x => `<button type="button" class="chip" aria-pressed="${nd.low.includes(x)}" data-nlow="${x}">${x}</button>`).join('')}</div></div>
  <div class="card"><label class="f" style="margin-top:0">Rooms not ready</label>${nd.not_ready.map((x, i) => `<div class="line"><div class="tx"><b>Room ${esc(x.room)}</b><span>${esc(x.why)}</span></div><button type="button" class="chip" data-nrdel="${i}">Remove</button></div>`).join('')}
   <div class="two" style="margin-top:8px"><input class="inp" name="nr_room" placeholder="Room" inputmode="numeric"><input class="inp" name="nr_why" placeholder="What is wrong"></div><button type="button" class="btn" style="margin-top:8px" data-nradd>${I('plus')}Add room</button></div>
  <div class="foot"><button class="btn pri" type="submit">Save tonight’s update</button></div></form></div>`;
}

// ---------- Shelby's decision list, upkeep schedule, suppliers ----------
const dayDiff = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 864e5);
const usd = (n) => '$' + (+n).toFixed(2);
const upkLeft = (it) => it.every_days - (it.last_done ? dayDiff(bizDay(), it.last_done) : it.every_days);
const upkState = (it) => { const l = upkLeft(it); return l < 0 ? 'over' : l <= Math.min(14, Math.ceil(it.every_days / 4)) ? 'soon' : 'ok'; };
const upkChip = (it) => { const l = upkLeft(it), st = upkState(it); return st === 'over' ? `<span class="chip" style="white-space:nowrap;color:var(--red,#ff6b6b);border-color:currentColor">Overdue ${-l} d</span>` : st === 'soon' ? `<span class="chip" style="white-space:nowrap">Due in ${l} d</span>` : `<span class="chip" style="white-space:nowrap;color:var(--muted)">In ${l} d</span>`; };
const quotesFor = (itemId) => { const seen = new Set(); return (S.d.quotes || []).filter(q => q.item_id === itemId && !seen.has(q.supplier_id) && seen.add(q.supplier_id)).map(q => { const it = S.d.buys.find(b => b.id === itemId); return { ...q, per: (+q.pack_price + +(q.delivery_cost || 0)) / q.pack_qty * (it?.per_basis || 1), sup: (S.d.suppliers || []).find(x => x.id === q.supplier_id), old: dayDiff(bizDay(), new Date(q.checked_at).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' })) > 7 }; }).filter(q => q.sup).sort((a, b) => a.per - b.per); };
const oldPrices = () => (S.d.buys || []).filter(b => quotesFor(b.id).some(q => q.old));
const longMins = (n) => n >= 120 ? `${Math.floor(n / 60)} h ${n % 60} min` : `${n} min`;
let openDec = null, buyForm = null;

function decideItems() {
  const p = me(); const out = [];
  const mine = S.d.alerts.filter(a => !a.ack && (a.to === p.id || (!a.to && p.lead)));
  const push = (tier, icon, title, html, key) => out.push({ tier, icon, title, html, key: key || title });
  // Safety first. Several alerts about the same person become one row.
  const grouped = new Map();
  mine.filter(a => ['safety'].includes(a.kind)).forEach(a => { const k = a.kind + (a.person_id || ''); const g = grouped.get(k); if (!g) grouped.set(k, { ...a, _ids: [a.id] }); else { g._ids.push(a.id); if (new Date(a.at) > new Date(g.at)) Object.assign(g, { ...a, _ids: g._ids }); } });
  grouped.forEach(a => { const why = (a.why || '').replace(/for (\d+) min/, (m, n) => 'for ' + longMins(+n)); const title = a.kind === 'sos' ? `${S.person(a.person_id)?.name || 'Staff'} pressed SOS` : why.split('. ')[0].replace(/ and no manager has answered/, '');
    push(1, 'alert', title, alertCard({ ...a, id: a._ids.join(','), why }), 'g' + a._ids[0]); });
  mine.filter(a => a.kind === 'needs-talk').forEach(a => push(1, 'users', `${S.person(a.person_id)?.name} asked for help before work`, alertCard(a), a.id));
  mine.filter(a => a.kind === 'absence' && (S.d.attendance || {})[a.person_id] !== 'in').forEach(a => push(1, 'users', `${S.person(a.person_id)?.name} is out today`, alertCard(a), a.id));
  if (canSee('hiring')) (S.d.drafts || []).filter(d => d.status === 'waiting' && d.kind === 'offer').forEach(d => { const c = S.cand(d.cand_id); push(2, 'doc', `Send the offer to ${c?.name || 'the candidate'}?`, `<div class="rosa"><div class="who">${I('doc')}Hiring · offer</div><p>Send the offer to ${esc(c?.name || 'the candidate')}?</p><p class="why">Rosa drafted it. Only you can send an offer or set pay.</p><div class="foot"><a class="btn pri" href="#h">Open and decide</a></div></div>`, d.id); });
  mine.filter(a => ['offer', 'missed-crit'].includes(a.kind)).forEach(a => push(2, a.kind === 'offer' ? 'doc' : 'alert', a.kind === 'offer' ? `Offer to approve: ${S.cand(a.cand_id)?.name || ''}` : 'A Critical task was missed', alertCard(a), a.id));
  if (canSee('today')) S.rosaFlags().slice(0, 4).forEach(x => push(2, x.icon, x.title, `<div class="rosa"><div class="who">${I(x.icon)}Rosa suggests</div><p>${esc(x.title)}</p><p class="why">${esc(x.why)}</p><div class="foot" style="display:grid;grid-template-columns:2fr 1fr 1fr"><a class="btn pri" href="#${x.go}">${esc(x.yes)}</a><button class="btn" data-dismiss="${esc(x.key)}">No</button><a class="btn" href="#${x.go}">Change</a></div></div>`, 'f' + x.key));
  if (canSee('today')) {
    (S.d.issues || []).filter(i => i.status === 'open').forEach(i => push(i.hazard ? 1 : 2, i.hazard ? 'alert' : 'bed', `Verify room ${i.room_no}: ${i.problem}`, issueCard(i), 'iss' + i.id));
    (S.d.issues || []).filter(i => i.status === 'awaiting_explanation').forEach(i => push(3, 'bed', `Room ${i.room_no}: waiting for the housekeeper’s explanation`, `<div class="rosa"><div class="who">${I('bed')}Room ${esc(i.room_no)}</div><p>Cleaning mistake recorded</p><p class="why">Waiting for the housekeeper’s explanation. The explanation, decision and letter steps are not part of this pilot.</p></div>`, 'aw' + i.id));
  }
  // Joined cases (rooms first): open signals about the same room from two or more places become one card.
  if (canSee('today') && inCloud()) {
    const now = Date.now(), day = 864e5, by = new Map();
    (S.d.rosaSigs || []).filter(x => x.key_type === 'room').forEach(x => { const g = by.get(x.key_id) || []; g.push(x); by.set(x.key_id, g); });
    by.forEach((g, room) => {
      if (g.length < 2) return;
      const dec = (S.d.rosaDecs || []).find(x => x.key_type === 'room' && x.key_id === room && now - Date.parse(x.decided_at) < (x.answer === 'no' ? 7 : 30) * day);
      const tier = Math.min(...g.map(x => x.tier));
      // A hidden room comes back at once with a safety item, or (after a No) with any newer report.
      if (dec && tier > 1 && !(dec.answer === 'no' && g.some(x => Date.parse(x.seen_at) > Date.parse(dec.decided_at)))) return;
      const faults = g.filter(x => x.area === 'rooms').length, guest = g.filter(x => x.area === 'guest').length;
      const parts = [faults && `${faults} fault${faults === 1 ? '' : 's'}`, guest && `${guest} guest report${guest === 1 ? '' : 's'}`].filter(Boolean).join(' and ');
      const old = g.some(x => now - Date.parse(x.seen_at) > 7 * day);
      const lines = g.slice(0, 5).map(x => `<li><b>${esc(x.area === 'guest' ? 'Front desk' : x.area === 'rooms' ? 'Housekeeping' : x.area)}</b><span>${esc(x.what)}</span></li>`).join('');
      push(tier <= 1 ? 1 : 2, 'bed', `Room ${room}: ${parts || g.length + ' open items'}`, `<div class="rosa"><div class="who">${I('bed')}Rosa joined ${g.length} items</div><p>Room ${esc(room)}: ${esc(parts || g.length + ' open items')}</p><p class="why">Several reports about one room. Fix the cause once, then keep the room on watch.${old ? ' Some of this is over 7 days old.' : ''}</p><ul class="rcsrc">${lines}</ul><label class="rccostl">Cost, USD (optional)<input class="rccost" inputmode="decimal" placeholder="0.00" aria-label="Cost in USD, optional"></label><p class="why">If you say Yes, Rosa checks in 30 days whether a new fault came up in this room.</p><div class="foot" style="display:grid;grid-template-columns:2fr 1fr 1fr"><button class="btn pri" data-rc="yes" data-rk="${esc(room)}" data-rt="${esc(`Room ${room}: ${parts}`)}">Yes, fix it</button><button class="btn" data-rc="no" data-rk="${esc(room)}" data-rt="${esc(`Room ${room}: ${parts}`)}">No</button><a class="btn" href="#m/rooms">Change</a></div></div>`, 'rc' + room);
    });
  }
  mine.filter(a => a.kind === 'renewal' && !a.ack).forEach(a => push(a.days < 0 ? 1 : a.days <= 7 ? 2 : 3, 'clock', a.why || 'Renewal due', `<div class="alert"><div class="who">${I('clock')}Renewal</div><p>${esc(a.why || a.name || '')}</p><p class="why">${fmt(a.at)}</p><div class="foot"><a class="btn pri" href="#m/renew">Open renewals</a><button class="btn" data-ack="${a.id}">Seen</button></div></div>`, a.id));
  mine.filter(a => a.kind === 'room-fault').forEach(a => push(a.level === 'hazard' ? 1 : 2, 'wrench', a.why || 'Room fault', alertCard(a), a.id));
  const ex = (S.d.extra || []).length; if (ex) push(2, 'broom', `${ex} room${ex === 1 ? '' : 's'} need${ex === 1 ? 's' : ''} an extra clean`, `<div class="rosa"><div class="who">${I('broom')}Extra clean</div><p>${ex} room${ex === 1 ? '' : 's'} need${ex === 1 ? 's' : ''} an extra clean</p><p class="why">Asked by the front desk. Housekeeping marks them done.</p><div class="foot"><a class="btn pri" href="#s/extra">Open the list</a></div></div>`, 'extra');
  if (canSee('today')) { const req = (S.d.upkeep || []).filter(i => i.required && upkState(i) === 'over'); if (req.length) push(2, 'alert', `${req.length} required upkeep job${req.length === 1 ? ' is' : 's are'} overdue`, `<div class="rosa"><div class="who">${I('alert')}Upkeep</div><p>${req.length} required job${req.length === 1 ? ' is' : 's are'} overdue</p><p class="why">${esc(req[0].task)}${req.length > 1 ? ' and more' : ''}. Required jobs never wait for a slow day.</p><div class="foot"><a class="btn pri" href="#m/upkeep">Open the schedule</a></div></div>`, 'reqover');
    const q = (S.d.upkeep || []).filter(i => !i.required && upkState(i) === 'over'); if (q.length) push(3, 'broom', `${q.length} upkeep job${q.length === 1 ? '' : 's'} past due`, `<div class="rosa"><div class="who">${I('broom')}Upkeep</div><p>${q.length} upkeep job${q.length === 1 ? '' : 's'} past due</p><p class="why">Rosa fits them into the next slow days.</p><div class="foot"><a class="btn pri" href="#m/upkeep">Open the schedule</a></div></div>`, 'qover'); }
  if (canSee('purchases')) { const o = oldPrices(); if (o.length) push(3, 'cart', `${o.length} price${o.length === 1 ? ' is' : 's are'} over 7 days old`, `<div class="rosa"><div class="who">${I('cart')}Purchases</div><p>${o.length} price${o.length === 1 ? ' is' : 's are'} over 7 days old</p><p class="why">${esc(o[0].name)}${o.length > 1 ? ' and more' : ''}. Check before you buy.</p><div class="foot"><a class="btn pri" href="#m/buy">Open purchases</a></div></div>`, 'oldp'); }
  mine.filter(a => ['ask', 'done'].includes(a.kind)).forEach(a => push(3, a.kind === 'ask' ? 'spark' : 'check', a.kind === 'ask' ? 'A question Rosa could not answer' : 'A task was finished', alertCard(a), a.id));
  out.sort((a, b) => a.tier - b.tier);
  return out;
}
const curDec = (items) => { const i = items.findIndex(x => x.key === openDec); return i >= 0 ? i : Math.min(decAt, items.length - 1); };
function vDecide() {
  const items = decideItems(); const tn = { 1: 'Decide first', 2: 'Today', 3: 'This week' };
  if (!items.length) return `<h1 class="lvcalm">The hotel is calm.</h1><p class="sub" style="font-size:17px">Nothing needs you right now. Rosa tells you when something does.</p>`;
  const n = curDec(items), cur = items[n], many = items.length; decAt = n; const at = (k) => esc(items[(k + many) % many].key);
  return `<div class="lvcard"><p class="eye">${tn[cur.tier]}</p><div class="lvdec ${cur.tier === 1 && ['alert', 'wrench'].includes(cur.icon) ? 'hot' : ''}">${cur.html}</div></div>
  ${many > 1 ? `<div class="lvnav"><button class="iconbtn" data-opendec="${at(n - 1)}" aria-label="Previous">${I('left')}</button><span>${n + 1} of ${many}</span><button class="iconbtn fw" data-opendec="${at(n + 1)}" aria-label="Next">${I('left')}</button><button class="btn" data-act="declist" aria-expanded="${decList}">${decList ? 'Hide the list' : 'See the list'}</button></div>` : ''}
  ${decList && many > 1 ? `<div class="stack" style="margin-top:12px">${items.map((i, k) => k === n ? '' : `<button class="row" data-opendec="${esc(i.key)}">${I(i.icon)}<div class="tx"><b>${esc(i.title)}</b><span>${tn[i.tier]}</span></div>${I('chev')}</button>`).join('')}</div>` : ''}`;
}
// Where in the hotel a decision is: a room number in its words, or the place a role works.
function decScene() {
  const items = decideItems(); if (!items.length) return { k: 'over' }; const i = items[curDec(items)]; const red = i.tier === 1 && ['alert', 'wrench'].includes(i.icon);
  const no = (i.title + ' ' + i.html.replace(/<[^>]*>/g, ' ')).match(/\brooms?\s+([1-4]\d\d)\b/i)?.[1]; if (no && roomOf(no)) return { k: 'at', at: no, text: 'Room ' + no, red, key: i.key };
  const role = S.role(i.key.match(/^f(?:load|crit|empty)-(.+)$/)?.[1]); const spot = { Housekeeping: ['laundry', 'Laundry'], 'Front office': ['desk', 'Front desk'], Maintenance: ['maint', 'Maintenance'] }[role?.team];
  return spot ? { k: 'at', at: spot[0], text: spot[1], key: i.key } : { k: 'over' };
}

function jobCard(i, can) {
  return `<div class="card"><div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start"><div><b>${esc(i.task)}</b><span style="display:block;color:var(--muted);font-size:13px;margin-top:4px">${i.required ? 'Required · ' : ''}${esc(i.who || '')}${i.minutes ? ' · ' + i.minutes + ' min' : ''} · last done ${i.last_done ? i.last_done.slice(5, 7) + '/' + i.last_done.slice(8) + '/' + i.last_done.slice(0, 4) : 'never'}</span></div>${upkChip(i)}</div>
    ${can ? `<div class="foot" style="margin-top:12px;align-items:center"><label style="color:var(--muted);font-size:13px">Every <input class="inp" style="width:92px;min-height:44px;display:inline-block;text-align:center;padding:0 8px" type="number" min="1" max="800" data-upkevery="${i.id}" value="${i.every_days}"> days</label><button class="btn" data-upkdone="${i.id}">${I('check')}Done today</button></div>` : ''}</div>`;
}

// ---------- Renewals and bills (Shelby only): reminders, never payments ----------
let RN_AMT = false, rnAdd = false, RN = null, rnTried = false, RNP = {}, rnMsg = '';
const rnUsd = (n) => n == null || n === '' ? '' : '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rnDmy = (d) => d ? d.slice(5, 7) + '/' + d.slice(8, 10) + '/' + d.slice(0, 4) : '';
const rnDays = (d) => d ? Math.round((new Date(d + 'T12:00:00') - new Date(new Date().toLocaleDateString('en-CA') + 'T12:00:00')) / 864e5) : null;
const RN_CYC = [['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['yearly', 'Yearly'], ['2years', 'Every 2 yrs'], ['3years', 'Every 3 yrs'], ['unknown', 'I don’t know']];
const RN_SAMPLE = () => { const t = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA'); return [
  { id: 's1', name: 'Credit card (one line per card)', kind: 'bill', source: 'good', cycle: 'monthly', cycle_confirmed: true, next_due: t(8) },
  { id: 's0', name: 'Property lease', kind: 'bill', source: 'good', cycle: 'monthly', cycle_confirmed: true, next_due: t(6), amount_usd: 12000 },
  { id: 's2', name: 'Electricity', kind: 'bill', source: 'good', cycle: 'monthly', cycle_confirmed: true, next_due: t(15) },
  { id: 's3', name: 'Hotel occupancy tax return', kind: 'permit', source: 'law', cycle: 'monthly', cycle_confirmed: true, next_due: t(26), source_url: 'https://comptroller.texas.gov/taxes/file-pay/due-dates.php' },
  { id: 's4', name: 'Elevator certificate', kind: 'permit', source: 'law', cycle: 'yearly', cycle_confirmed: true, next_due: t(52), source_url: 'https://www.tdlr.texas.gov/elevator/elefaq.htm' },
  { id: 's5', name: 'Boiler certificate', kind: 'permit', source: 'law', cycle: 'unknown', cycle_confirmed: false, next_due: null, source_url: 'https://www.tdlr.texas.gov/boilers/blrfaq.htm' },
  { id: 's6', name: 'Pool license', kind: 'permit', source: 'law', cycle: 'yearly', cycle_confirmed: false, next_due: null, source_url: 'https://sa.gov/Directory/Departments/SAMHD/Licenses-Food-Permits/Public-Pool' }]; };
function rnLoad() {
  if (RN) return;
  if (!inCloud()) { RN = RN_SAMPLE(); return; }
  if (rnTried) return; rnTried = true;
  const q = (cols) => Cloud.get('renewal_items?select=' + cols + '&active=eq.true&order=next_due.asc.nullslast&limit=200');
  const base = 'id,name,kind,source,source_url,cycle,cycle_confirmed,last_done,next_due,vendor';
  q(base).then(async r => { RN = r || []; try { const am = await Cloud.get('renewal_amounts?select=item_id,amount_usd&limit=500'); RN_AMT = true; am.forEach(x => { const i = RN.find(y => y.id === x.item_id); if (i) i.amount_usd = Number(x.amount_usd); }); } catch { RN_AMT = false; } render(); }).catch(() => { rnTried = false; });
}
function rnRow(i) {
  const d = rnDays(i.next_due), col = d === null ? 'var(--muted)' : d < 0 ? 'var(--red,#e5594f)' : d <= 14 ? 'var(--amber,#e0a43a)' : 'var(--green,#5cb07a)';
  const tag = i.source === 'law' ? 'Law' : i.source === 'hilton' ? 'Hilton' : '';
  const sub = i.next_due ? (i.cycle_confirmed ? '' : 'Cycle not confirmed · ') + (RN_CYC.find(c => c[0] === i.cycle) || [0, ''])[1] : 'Needs a first date';
  return `<a class="row" href="#m/renew/${i.id}"><span style="width:8px;height:8px;border-radius:50%;background:${col};flex:none"></span><div class="tx"><b>${esc(i.name)}${tag ? ` <span class="tag" style="display:inline-block;width:auto;font-size:11px;border:1px solid var(--line);border-radius:6px;padding:1px 6px;color:var(--muted)">${tag}</span>` : ''}</b><span>${esc(sub)}</span></div><span style="text-align:right;font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap">${i.amount_usd != null ? rnUsd(i.amount_usd) + '<br>' : ''}${i.next_due ? rnDmy(i.next_due) + '<br>' + (d < 0 ? (-d) + ' days late' : d + ' days') : 'Set up'}</span></a>`;
}
const dueSoon = () => { if (inCloud() && !S.d.me?.owner) return []; rnLoad(); return (RN || []).filter(i => i.next_due && rnDays(i.next_due) <= (i.kind === 'bill' ? 7 : 30)); };
function rnHomeStrip(urgent) {
  if (inCloud() && !S.d.me?.owner) return ''; rnLoad(); if (!RN) return '';
  const hot = RN.some(i => i.next_due && rnDays(i.next_due) <= 3);
  if (urgent !== hot) return '';
  const due = RN.filter(i => i.next_due && rnDays(i.next_due) <= (i.kind === 'bill' ? 7 : 30)).sort((x, y) => x.next_due < y.next_due ? -1 : 1);
  if (!due.length) return '';
  return `<div class="card" style="margin:12px 0"><b>Due soon</b>${due.slice(0, 4).map(rnRow).join('')}${due.length > 4 ? `<a class="row" href="#m/renew"><div class="tx"><b>All ${due.length} due</b></div>${I('chev')}</a>` : ''}</div>`;
}
function vRenew(id, extra) {
  if (inCloud() && !S.d.me?.owner) return `<div class="wrap narrow in">${header({ back: '#m' })}<h1>Renewals and bills</h1><div class="card" style="margin-top:16px">Only Shelby sees this.</div></div>`;
  rnLoad();
  const sample = !inCloud() ? '<p style="color:var(--muted);margin:4px 0 12px">Sample dates only.</p>' : '';
  if (!RN) return `<div class="wrap narrow in">${header({ back: '#m' })}<h1>Renewals and bills</h1><div class="card" style="margin-top:16px">Loading…</div></div>`;
  if (id && id !== 'show') {
    const i = RN.find(x => x.id === id); if (!i) return `<div class="wrap narrow in">${header({ back: '#m/renew' })}<h1>Not found</h1></div>`;
    if (!inCloud() && !RNP[id]) RNP[id] = []; if (inCloud() && !RNP[id]) { RNP[id] = []; Cloud.get(`renewal_papers?select=id,file_path,issued_on,expires_on,uploaded_at&item_id=eq.${id}&order=uploaded_at.desc&limit=20`).then(r => { RNP[id] = r || []; render(); }).catch(() => {}); }
    const papers = RNP[id] || [];
    return `<div class="wrap narrow in">${header({ back: '#m/renew' })}<h1>${esc(i.name)}</h1>${sample}
      <h2 style="margin:16px 0 8px;font-size:16px">How often?</h2>
      <div class="chips" style="flex-wrap:wrap;gap:6px">${RN_CYC.map(c => `<button class="chip" style="padding:0 11px;min-height:44px" data-rcycle="${c[0]}" data-rid="${i.id}" aria-pressed="${i.cycle === c[0]}">${c[1]}</button>`).join('')}</div>
      <p style="color:var(--muted);font-size:13px;margin:6px 0">${i.cycle_confirmed ? '' : 'Not confirmed. Rosa suggests; your certificate or the official page settles it. '}${i.source_url ? `<a href="${esc(i.source_url)}" target="_blank" rel="noopener">Official source</a>` : ''}</p>
      <label style="display:block;color:var(--muted);font-size:13px;margin-top:12px">Last done</label><input class="inp" type="date" id="rnLast" value="${esc(i.last_done || '')}">
      <label style="display:block;color:var(--muted);font-size:13px;margin-top:12px">Next due or runs out</label><input class="inp" type="date" id="rnNext" value="${esc(i.next_due || '')}">
      <label style="display:block;color:var(--muted);font-size:13px;margin-top:12px">Amount (USD, optional)</label><input class="inp" id="rnAmt" inputmode="decimal" placeholder="0.00" value="${i.amount_usd != null ? esc(i.amount_usd) : ''}">
      <label style="display:block;color:var(--muted);font-size:13px;margin-top:12px">Who does it</label><input class="inp" id="rnVendor" value="${esc(i.vendor || '')}" placeholder="Vendor name and phone">
      <button class="btn" style="margin-top:14px;width:100%" data-rsave="${i.id}">Save</button>
      <h2 style="margin:22px 0 8px;font-size:16px">When it is time</h2>
      <div class="card"><p style="margin:0 0 8px">Have ready: the last paper and your sign-in for the official page. Rosa does not fill in, send or pay anything here.</p>
      ${i.source_url ? `<a class="btn" style="display:flex;align-items:center;justify-content:center;min-height:50px" href="${esc(i.source_url)}" target="_blank" rel="noopener">Open the official page</a>` : '<p style="color:var(--muted);margin:0">No official page on file for this one.</p>'}
      <button class="btn" style="margin-top:10px;width:100%" data-rndone="${i.id}">Done. Set the next date</button></div>
      <h2 style="margin:22px 0 8px;font-size:16px">Papers</h2><p style="color:var(--muted);font-size:13px;margin:0 0 6px">To show an inspector: open the paper and tap Show. This needs a connection, so open the papers you may need before you walk in.</p>
      ${papers.map(p => `<div class="row"><div class="tx"><b>${rnDmy(p.uploaded_at.slice(0, 10))}</b><span>${p.expires_on ? 'Runs out ' + rnDmy(p.expires_on) : esc(p.name || 'Saved paper')}</span></div><button class="chip" style="min-height:44px" data-rshow="${esc(p.file_path)}">Show</button></div>`).join('') || '<div class="card" style="color:var(--muted)">No paper yet.</div>'}
      <label class="btn" style="display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;margin-top:10px">${I('doc')} Add photo or PDF<input type="file" id="rnFile" accept="image/*,application/pdf" data-rid="${i.id}" hidden></label>
      <p style="color:var(--muted);font-size:13px">${esc(rnMsg)}</p></div>`;
  }
  const g = { a: [], b: [], c: [] };
  RN.forEach(i => { const d = rnDays(i.next_due); (d === null ? g.c : d <= 14 ? g.a : g.b).push(i); });
  [g.a, g.b].forEach(a => a.sort((x, y) => x.next_due < y.next_due ? -1 : 1));
  const sec = (t, a) => a.length ? `<h2 style="margin:18px 0 6px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)">${t}</h2>${a.map(rnRow).join('')}` : '';
  return `<div class="wrap narrow in">${header({ back: '#m' })}<h1>Renewals and bills</h1>${sample}<div class="rosa"><div class="who">${I('light')}Rosa suggests</div><p>Enter each date once and add the paper. Next time you only add the new paper. I remind you ahead and never pay for you.</p></div>${rnAdd ? `<div class="card" style="margin:12px 0"><b>New reminder</b><input class="inp" id="rnNName" placeholder="Name, for example Property lease" style="margin-top:8px"><input class="inp" id="rnNAmt" inputmode="decimal" placeholder="Amount in USD (optional)" style="margin-top:8px"><div class="chips" style="flex-wrap:wrap;gap:6px;margin-top:8px">${RN_CYC.slice(0, 5).map(c => `<button class="chip" style="min-height:44px;padding:0 11px" data-rncyc="${c[0]}" aria-pressed="${(window.__rnNC || 'monthly') === c[0]}">${c[1]}</button>`).join('')}</div><label style="display:block;color:var(--muted);font-size:13px;margin-top:8px">First date due</label><input class="inp" type="date" id="rnNDate"><button class="btn" style="margin-top:10px;width:100%" data-rnnew="1">Add reminder</button></div>` : `<button class="btn" style="margin:12px 0;width:100%" data-rnopen="1">Add a reminder</button>`}${sec('This week and next', g.a)}${sec('Later', g.b)}${sec('Needs a first date', g.c)}</div>`;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-rcycle],[data-rsave],[data-rshow],[data-rndone],[data-rnopen],[data-rncyc],[data-rnnew]'); if (!b) return;
  const d = b.dataset;
  try {
    if (d.rnopen) { rnAdd = true; window.__rnNC = 'monthly'; render(); }
    else if (d.rncyc) { window.__rnNC = d.rncyc; const v = ['rnNName', 'rnNAmt', 'rnNDate'].map(k => document.getElementById(k).value); render(); ['rnNName', 'rnNAmt', 'rnNDate'].forEach((k, n) => { document.getElementById(k).value = v[n]; }); }
    else if (d.rnnew) { const name = document.getElementById('rnNName').value.trim(); if (!name) { toast('Add a name first'); return; } const am = parseFloat(String(document.getElementById('rnNAmt').value).replace(/[$,]/g, '')); const row = { name, kind: 'bill', source: 'good', cycle: window.__rnNC || 'monthly', cycle_confirmed: true, next_due: document.getElementById('rnNDate').value || null, amount_usd: isNaN(am) ? null : Math.round(am * 100) / 100 };
      if (inCloud()) { const { amount_usd, ...irow } = row; const hid = await Cloud.hotelId(); const ins = await Cloud.req('/rest/v1/renewal_items', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify([{ ...irow, hotel_id: hid }]) }); if (amount_usd != null && RN_AMT && ins?.[0]) await Cloud.up('renewal_amounts', [{ item_id: ins[0].id, hotel_id: hid, amount_usd }], 'item_id'); RN = null; rnTried = false; } else RN.push({ id: 'n' + Date.now(), ...row }); rnAdd = false; render(); }
    else if (d.rcycle) { const i = RN.find(x => x.id === d.rid); i.cycle = d.rcycle; i.cycle_confirmed = d.rcycle !== 'unknown'; if (inCloud()) await Cloud.req('/rest/v1/renewal_items?id=eq.' + i.id, { method: 'PATCH', body: JSON.stringify({ cycle: i.cycle, cycle_confirmed: i.cycle_confirmed }) }); render(); }
    else if (d.rsave) { const i = RN.find(x => x.id === d.rsave); i.last_done = document.getElementById('rnLast').value || null; i.next_due = document.getElementById('rnNext').value || null; i.vendor = document.getElementById('rnVendor').value || null; const am = parseFloat(String(document.getElementById('rnAmt').value).replace(/[$,]/g, '')); i.amount_usd = isNaN(am) ? null : Math.round(am * 100) / 100; if (inCloud()) await Cloud.req('/rest/v1/renewal_items?id=eq.' + i.id, { method: 'PATCH', body: JSON.stringify({ last_done: i.last_done, next_due: i.next_due, vendor: i.vendor }) }); if (inCloud() && RN_AMT) { if (i.amount_usd == null) await Cloud.del('renewal_amounts', 'item_id=eq.' + i.id); else await Cloud.up('renewal_amounts', [{ item_id: i.id, hotel_id: await Cloud.hotelId(), amount_usd: i.amount_usd }], 'item_id'); } toast('Saved'); location.hash = '#m/renew'; }
    else if (d.rshow) { const u = d.rshow.startsWith('blob:') ? d.rshow : await Cloud.renewSigned(d.rshow); window.open(u, '_blank'); }
    else if (d.rndone) { const i = RN.find(x => x.id === d.rndone); const m = { monthly: 1, quarterly: 3, yearly: 12, '2years': 24, '3years': 36 }[i.cycle]; if (!m) { toast('Pick how often first'); return; }
      const base = new Date((i.next_due || new Date().toLocaleDateString('en-CA')) + 'T12:00:00'); base.setMonth(base.getMonth() + m);
      const wasDue = i.next_due; i.last_done = new Date().toLocaleDateString('en-CA'); i.next_due = base.toLocaleDateString('en-CA');
      if (inCloud() && RN_AMT) await Cloud.up('renewal_payments', [{ item_id: i.id, hotel_id: await Cloud.hotelId(), due_on: wasDue, amount_usd: i.amount_usd ?? null }]);
      if (inCloud()) await Cloud.req('/rest/v1/renewal_items?id=eq.' + i.id, { method: 'PATCH', body: JSON.stringify({ last_done: i.last_done, next_due: i.next_due }) });
      toast('Next date: ' + rnDmy(i.next_due) + '. Add the new paper.'); render(); }
  } catch (x) { toast(x.message); }
});
document.addEventListener('change', async (e) => {
  const el = e.target; if (el.id !== 'rnFile' || !el.files[0]) return;
  if (!inCloud()) { const f = el.files[0]; (RNP[el.dataset.rid] ||= []).unshift({ id: 'l' + Date.now(), file_path: URL.createObjectURL(f), name: f.name, uploaded_at: new Date().toISOString() }); rnMsg = 'Paper saved (sample, on this screen only).'; render(); return; }
  try { rnMsg = 'Saving the paper…'; render(); const path = await Cloud.renewUp(el.files[0]); await Cloud.up('renewal_papers', [{ item_id: el.dataset.rid, hotel_id: await Cloud.hotelId(), file_path: path }]); delete RNP[el.dataset.rid]; rnMsg = 'Paper saved.'; } catch (x) { rnMsg = x.message; }
  render();
});
// ---------- PIP planning (Shelby only): Hilton's Property Improvement Plan, read only ----------
const pipMoney = (n) => '$' + Math.round(n).toLocaleString('en-US');
const pipM = (m) => m >= 1 ? '$' + m.toFixed(2) + 'M' : '$' + Math.round(m * 1000) + 'k';
const pipNum = (a, b) => `<span style="display:inline-block;text-align:right;white-space:nowrap;font-size:14px;font-variant-numeric:tabular-nums">${a}</span>`;
const PIPMON = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const pip2 = (n) => String(n).padStart(2, '0');
const pipDt = (t) => String(t || '').replace(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{4})/g, (m, d, mo, y) => pip2(PIPMON[mo]) + '/' + pip2(d) + '/' + y).replace(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, (m, d, mo) => pip2(PIPMON[mo]) + '/' + pip2(d) + '/2026');
const pipTime = (due) => { const m = /^(\d\d)\/(\d\d)\/(\d{4})/.exec(due || ''); return m ? +(m[3] + m[1] + m[2]) : 99999999; };
function pipNorm(d) {
  if (!d) return null;
  d.all.forEach(i => { for (const k of ['lo', 'hi', 'defLo', 'defHi']) i[k] ||= 0; i.sub ||= ''; i.gate ||= ''; i.plan ||= ''; i.hilton ||= ''; i.due ||= ''; i.why = (d.whys || [])[i.w] || ''; });
  const e = d.evi, T = e?.T || [], g = (x) => x >= 0 ? pipDt(T[x]) : '';
  d.ev = {}; Object.entries(e?.ev || {}).forEach(([k, v]) => { d.ev[k] = { s: g(v[0]), d: g(v[1]), e: g(v[2]) }; });
  d.qa = (e?.qa || []).map(q => ({ a: g(q[0]), f: g(q[1]), g: q[2], p: q[3], x: g(q[4]), o: g(q[5]), st: g(q[6]) }));
  const e2 = d.evi2, T2 = e2?.T || [], g2 = (x) => x >= 0 ? pipDt(T2[x]) : '';
  d.qa2 = (e2?.qa || []).map(q => ({ a: g2(q[0]), f: g2(q[1]), g: q[2], p: q[3], x: g2(q[4]), o: g2(q[5]), st: g2(q[6]) }));
  d.all.forEach(i => { i.plan = pipDt(i.plan); i.hilton = pipDt(i.hilton); i.why = pipDt(i.why); i.req = pipDt(i.req); i.due = pipDt(i.due); });
  d.qaTotal = e?.qaTotal || 0; d.qaPts = e?.qaPts || 0;
  return d;
}
function pipJob(i) {
  let r = String(i.req || i.sub || i.area).replace(/\((FRCM|RISK)\)\s*/g, '');
  const k = r.indexOf(' - '); if (k > 0 && k < 70) r = r.slice(k + 3);
  r = r.split(/\.\s/)[0].replace(/\.$/, '').trim();
  if (r.length > 80) { const c = r.slice(30).search(/[,;:]| (and|to|so|with|that|which|where) /); if (c >= 0 && c + 30 <= 110) r = r.slice(0, c + 30).trim(); }
  return r.charAt(0).toUpperCase() + r.slice(1);
}
function pipItem(i) {
  const cost = i.hi ? pipMoney(i.lo) + ' to ' + pipMoney(i.hi) : i.defHi ? 'deferred ' + pipMoney(i.defLo) + ' to ' + pipMoney(i.defHi) : '–';
  const perm = i.gate ? (/^None/i.test(i.gate) ? 'Permission: none needed' : 'Permission: ' + i.gate) : 'Permission: not confirmed';
  return `<details class="card" style="margin-top:8px"><summary style="cursor:pointer;display:flex;gap:12px;min-height:44px;align-items:center"><span style="min-width:0;flex:1"><b>${esc(pipJob(i))}</b><span style="display:block;color:var(--muted);font-size:13px">${esc(i.area)} · ${esc(i.id)}${i.due ? ' · by ' + i.due : ''}</span><span style="display:block;text-align:right;margin-top:4px;font-size:14px;font-variant-numeric:tabular-nums;white-space:nowrap">${cost}</span></span></summary><p style="color:var(--soft);margin:10px 0 0"><b>Hilton requires:</b> ${esc(i.req)}<br><b>Our plan:</b> ${esc(i.plan || i.why)}<br><b>${esc(perm)}</b>${i.hilton ? '<br><b>Tell Hilton:</b> ' + esc(i.hilton) : ''}</p></details>`;
}
function vPip() {
  const PIP = PIPD;
  if (inCloud() && !S.d.me?.owner) return `<div class="wrap narrow in">${header({ back: '#m' })}<h1>PIP planning</h1><div class="card" style="margin-top:16px">Only Shelby sees the PIP plan.</div></div>`;
  if (!PIP) {
    if (inCloud() && !pipTried) { pipTried = true; Cloud.get('pip_plan?select=data&limit=1').then(r => { PIPD = pipNorm(r?.[0]?.data); render(); }).catch(() => { pipTried = false; }); }
    return `<div class="wrap narrow in">${header({ back: '#m' })}<h1>PIP planning</h1><div class="card" style="margin-top:16px">${inCloud() ? 'Loading the plan…' : 'The PIP plan is kept in the private database. It does not show in sample mode.'}</div></div>`;
  }
  const parts = location.hash.split('/'), tab = parts[2] || 'now', cut = parseInt(parts[3]) || 25000;
  const tabs = [['now', 'Do now'], ['areas', 'Areas'], ['items', 'Items'], ['proof', 'Proof'], ['plan', 'Plan']];
  const lo = PIP.totLo ?? 0, hi = PIP.totHi ?? 0, A = PIP.all;
  const live = A.filter(i => i.phase !== 'Complete' && i.ask !== 'Request deferral' && i.ask !== 'Request waiver');
  const startNow = live.filter(i => i.phase === 'Phase 0' && i.hi <= cut && /^None/i.test(i.gate));
  const soon = live.filter(i => pipTime(i.due) <= 20261231).sort((a, b) => pipTime(a.due) - pipTime(b.due) || a.hi - b.hi);
  const small = live.filter(i => i.hi > 0 && i.hi <= cut && !startNow.includes(i));
  const big = live.filter(i => i.hi > cut);
  const deferred = A.filter(i => i.ask === 'Request deferral' || i.ask === 'Request waiver');
  const done = A.filter(i => i.phase === 'Complete');
  const sum = (l, k) => l.reduce((t, i) => t + i[k], 0);
  const range = (l) => pipMoney(sum(l, 'lo')) + ' to ' + pipMoney(sum(l, 'hi'));
  const sec = (t, sub, l, open, by) => `<h2 style="margin:22px 0 4px;font-size:16px">${t} · ${l.length}</h2><p style="color:var(--muted);font-size:13px;margin:0 0 8px">${sub}${l.length && sum(l, 'hi') ? ' · ' + range(l) : ''}</p>` + (l.length ? l.slice().sort(by === 'due' ? (a, b) => pipTime(a.due) - pipTime(b.due) || a.hi - b.hi : (a, b) => a.hi - b.hi).map(pipItem).join('') : `<div class="card" style="color:var(--muted)">None at this limit.</div>`);
  const decide = PIP.decide || [];
  const cuts = [10000, 25000, 50000, 100000];
  const body = tab === 'now' ? `<div class="rosa"><div class="who">${I('spark')}Rosa suggests</div><p>Start the small jobs below first, then take the bigger ones one at a time.</p><p class="why">Council view: the dollar limit is a suggestion that Shelby can change. Items are listed as free to start only where the files confirm that no permission is needed. Everything else shows “not confirmed” until someone checks.</p></div>
      <h2 style="margin:22px 0 8px;font-size:16px">What Shelby decides</h2>${decide.map(d => `<div class="card" style="margin-top:8px"><div style="display:flex;justify-content:space-between;gap:12px"><b>${d[0]}</b><span style="color:var(--muted);font-size:13px;white-space:nowrap">${d[2]}</span></div><p style="margin:8px 0 0;color:var(--soft)">${d[1]}</p></div>`).join('')}
      <h2 style="margin:22px 0 8px;font-size:16px">“Small” means up to</h2><div class="chips" style="flex-wrap:nowrap;gap:6px">${cuts.map(c => `<a class="chip" style="padding:0 8px;flex:1;justify-content:center;font-size:14px" href="#m/pip/now/${c}" aria-pressed="${c === cut}">${pipMoney(c)}</a>`).join('')}</div>
      ${sec('Due soon', 'Hilton’s earliest dates, soonest first. Permission shown on each item; “not confirmed” means check first', soon, 0, 'due')}${sec('Start now', 'Phase 0, small, no permission needed (confirmed)', startNow.filter(i => !soon.includes(i)), 0, 'due')}${sec('Small, check permission first', 'Low cost; whether Hilton or the City must approve is not confirmed', small.filter(i => !soon.includes(i)), 0, 'due')}`
    : tab === 'areas' ? `<div class="card" style="padding:8px 16px">${PIP.areas.map(a => `<details style="padding:12px 0;border-bottom:1px solid var(--line)"><summary style="display:flex;justify-content:space-between;gap:12px;cursor:pointer;min-height:44px;align-items:center"><b style="flex:1;min-width:0">${esc(a.name)}</b>${pipNum(pipM(a.lo) + ' to ' + pipM(a.hi))}</summary><p style="color:var(--soft);margin:8px 0 0">${esc(a.items)}.<br>Needs: ${esc(a.approvals)}.<br>When: ${esc(a.when)}.</p></details>`).join('')}<div style="display:flex;justify-content:space-between;gap:12px;padding:14px 0 8px;border-top:2px solid var(--steel)"><b style="flex:1">Total before contingency</b>${pipNum(pipM(lo) + ' to ' + pipM(hi))}</div></div><p class="why" style="margin-top:12px;color:var(--muted)">Rough order of magnitude, Texas pricing late 2026. Not a contractor quote. Draft cost report of ${PIP.asOf}.</p>`
    : tab === 'items' ? `<p style="color:var(--muted);font-size:13px;margin:0">All ${A.length} Hilton items, grouped by what they need. Limit: ${pipMoney(cut)} (change it on Do now).</p>${sec('Needs approval or big money', 'Accepted; above the limit', big)}${sec('Asked Hilton to defer or waive', 'Not in the commitment until Hilton answers', deferred)}${sec('Done', 'Already complete', done)}`
    : tab === 'proof' ? (() => {
      const ev = PIP.ev || {}, order = { 'Phase 0': 0, 'Phase 1': 1, 'Phase 2': 2, 'Phase 3': 3 };
      const miss = live.filter(i => !(ev[i.id]?.d || ev[i.id]?.e)).sort((a, b) => (order[a.phase] ?? 9) - (order[b.phase] ?? 9) || a.hi - b.hi);
      const near = miss.filter(i => i.phase === 'Phase 0' || i.phase === 'Phase 1');
      const have = live.filter(i => ev[i.id]?.d || ev[i.id]?.e);
      const row = (i) => `<div class="card" style="margin-top:8px"><b>${esc(pipJob(i))}</b><span style="display:block;color:var(--muted);font-size:13px">${esc(i.area)} · ${esc(i.id)} · ${esc(i.phase)}${i.due ? ' · by ' + i.due : ''}</span><span style="display:block;color:var(--soft);font-size:13px;margin-top:4px">${esc(ev[i.id]?.s || '')}${ev[i.id]?.d ? ' · ' + esc(ev[i.id].d) : ''}</span></div>`;
      const qrow = (q) => `<div class="card" style="margin-top:8px"><div style="display:flex;gap:12px;align-items:flex-start"><span style="min-width:0;flex:1"><b>${esc(q.f)}</b><span style="display:block;color:var(--muted);font-size:13px">${esc(q.a)} · ${esc(q.o)} · ${esc(q.st)}</span><span style="display:block;color:var(--soft);font-size:13px;margin-top:4px">${esc(q.x)}</span></span><span style="width:52px;text-align:right;font-variant-numeric:tabular-nums;font-size:14px"><b>${q.p}</b><span style="display:block;color:var(--muted);font-size:12px">pts</span></span></div></div>`;
      return `<p style="color:var(--muted);font-size:13px;margin:0">What is done and what proof is on file. Nothing here is sent to Hilton.</p>
        <h2 style="margin:22px 0 4px;font-size:16px">No proof on file yet, due soonest · ${near.length}</h2><p style="color:var(--muted);font-size:13px;margin:0 0 8px">Phase 0 and 1 items. ${miss.length} of ${live.length} live items have no proof on file.</p>${near.map(row).join('')}
        <h2 style="margin:22px 0 4px;font-size:16px">Proof on file · ${have.length}</h2><p style="color:var(--muted);font-size:13px;margin:0 0 8px">Items with a record of work done or a quote.</p>${have.map(row).join('')}
        ${PIP.qa.length ? `<h2 style="margin:22px 0 4px;font-size:16px">Hilton’s QA findings, 11/11/2026</h2><p style="color:var(--muted);font-size:13px;margin:0 0 8px">Hilton found 182. ${PIP.qa.length + PIP.qa2.length} of them lost points (${PIP.qaPts.toLocaleString('en-US')} in all); the other ${182 - PIP.qa.length - PIP.qa2.length} are monitor-only with no points and are not listed. The ${PIP.qa.length} biggest come first, points in one column.</p>${PIP.qa.map(qrow).join('')}<details style="margin-top:12px"><summary class="chip" style="display:flex;min-height:44px;align-items:center;justify-content:center;cursor:pointer">Show all ${PIP.qa2.length} smaller findings</summary>${PIP.qa2.map(qrow).join('')}</details>` : ''}`;
    })()
    : `<div class="card">${PIP.steps.map(s => `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><b>${s.n}. ${esc(s.what)}</b><span style="display:block;color:var(--muted);font-size:13px">Depends on: ${esc(s.dep)} · Hilton update: ${esc(s.update)}</span></div>`).join('')}</div><h2 style="margin:20px 0 8px;font-size:16px">Still needed</h2>${PIP.need.map(n => `<div class="card" style="margin-top:8px"><b>${esc(n.what)}</b><span style="display:block;color:var(--muted);font-size:13px">${esc(n.why)} · ${esc(n.who)}</span></div>`).join('')}`;
  return `<div class="wrap narrow in">${header({ back: '#m' })}<h1>PIP planning</h1><p style="color:var(--muted);margin:4px 0 12px">${esc(PIP.title)} · full PIP ${pipM(lo)} to ${pipM(hi)} before contingency · draft</p><div class="chips" style="flex-wrap:nowrap;gap:6px;margin-bottom:16px">${tabs.map(t => `<a class="chip" style="padding:0 6px;flex:1 1 auto;justify-content:center;font-size:13px" href="#m/pip/${t[0]}/${cut}" aria-pressed="${tab === t[0]}">${t[1]}</a>`).join('')}</div>${body}</div>`;
}

function vUpkeep() {
  const items = S.d.upkeep || []; const can = lvlOf('today') === 'do';
  const att = items.filter(i => upkState(i) !== 'ok').sort((a, b) => upkLeft(a) - upkLeft(b));
  const rest = items.filter(i => upkState(i) === 'ok').sort((a, b) => a.area.localeCompare(b.area) || upkLeft(a) - upkLeft(b));
  const over = items.filter(i => upkState(i) === 'over').length, soon = att.length - over;
  const hk = S.d.people.filter(x => x.active !== false && x.roles.some(r => /room attendant|housekeep/i.test(S.role(r)?.name_en || ''))).length || 4;
  const fc = Object.fromEntries((S.d.forecast || []).map(f => [f.day, f.rooms_sold]));
  const days = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(bizDay() + 'T12:00:00Z') + (i + 1) * 864e5).toISOString().slice(0, 10));
  const plan = (sold) => { if (sold == null) return null; if (sold > 70) return { slow: false, n: 0 }; const spare = hk * 450 - 25 * sold - 60; return { slow: true, n: Math.max(0, Math.min(Math.floor(spare / 80), 6, hk * 2)) }; };
  const dueQ = att.filter(i => !i.required);
  const firstSlow = days.map(d => ({ d, pl: plan(fc[d]) })).find(x => x.pl?.slow && x.pl.n > 0);
  const picks = (n) => { const since = Date.now() - 90 * 864e5; const iss = S.d.issues || [], rh = S.d.rhist || [];
    return S.d.rooms.filter(r => !['ooo', 'unknown'].includes(rstat(r)) && !iss.some(i => String(i.room_no) === String(r.no) && i.status !== 'closed')).map(r => { const weak = iss.filter(i => String(i.room_no) === String(r.no) && new Date(i.created_at) > since).length + rh.filter(h => String(h.room_no) === String(r.no) && h.kind === 'fault' && new Date(h.at) > since).length; const last = rh.find(h => String(h.room_no) === String(r.no) && h.kind === 'deep'); return { no: r.no, weak, last: last ? new Date(last.at).getTime() : 0 }; }).sort((a, b) => b.weak - a.weak || a.last - b.last || String(a.no).localeCompare(String(b.no))).slice(0, n); };
  const pk = firstSlow ? picks(firstSlow.pl.n) : [];
  return `<div class="wrap in">${header({ back: '#m' })}<p class="eye">Run the hotel</p><h1>Upkeep schedule</h1>
  <div class="grid2"><div>
  <div class="rosa"><div class="who">${I('spark')}Rosa</div><p>${over ? `${over} job${over === 1 ? ' is' : 's are'} past due and ${soon} due soon.` : soon ? `Nothing is past due. ${soon} due soon.` : 'Everything is on schedule.'}</p><p class="why">Required jobs (safety, permits, fire) never wait for a slow day. Quality jobs go on slow days. The numbers are samples you can change.</p></div>
  <h2>Slow days<span class="n">next 7 days</span></h2>
  <div class="card"><p style="margin:0 0 12px;color:var(--muted);font-size:15px">Type the rooms you expect to sell. A day with 70 or fewer is slow. Rosa counts spare housekeeping time (${hk} housekeeper${hk === 1 ? '' : 's'}) and plans deep-clean visits, at most 2 rooms each and 6 a day.</p>
  <div class="stack">${days.map(d => { const sold = fc[d]; const pl = plan(sold); const lab = new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: '2-digit', day: '2-digit', timeZone: 'UTC' });
    return `<div class="row" style="cursor:default"><div class="tx"><b>${lab}</b><span>${pl ? (pl.slow ? (pl.n ? `Slow. Rosa plans ${pl.n} visit${pl.n === 1 ? '' : 's'}, about ${Math.round(pl.n * 80 / 60 * 10) / 10} hours` : 'Slow, but no spare time after the buffer') : 'Busy. No upkeep visits') : 'Rooms expected not typed yet'}</span></div><input class="inp" style="width:92px;min-height:44px;text-align:center;padding:0 8px" type="number" inputmode="numeric" min="0" max="117" placeholder="–" data-fc="${d}" value="${sold ?? ''}" ${can ? '' : 'disabled'} aria-label="Rooms expected ${lab}"></div>`; }).join('')}</div>
  ${dueQ.length ? `<p style="margin:12px 0 0;color:var(--muted);font-size:14px">First in line for slow days: ${dueQ.slice(0, 3).map(i => esc(i.task)).join('; ')}.</p>` : ''}
  ${pk.length ? `<h2 style="font-size:14px">Rosa would pick for ${new Date(firstSlow.d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: '2-digit', day: '2-digit', timeZone: 'UTC' })}</h2><div class="stack">${pk.map(x => `<div class="row" style="cursor:default">${I('bed')}<div class="tx"><b>Room ${esc(x.no)}</b><span>${x.weak ? x.weak + ' problem' + (x.weak === 1 ? '' : 's') + ' in 90 days' : 'No problems recorded'} · ${x.last ? 'last deep clean ' + fmt(new Date(x.last).toISOString()).split(',')[0] : 'no deep clean recorded'}</span></div>${can ? `<button class="chip" data-deep="${esc(x.no)}">Done</button>` : ''}</div>`).join('')}</div><p style="margin:8px 0 0;color:var(--muted);font-size:13px">Rooms with the most problems first, then the longest since a deep clean. Check on the board that the room is empty and has no arrival in the next 24 hours.</p>` : ''}</div>
  <h2>Not on this list</h2><div class="card" style="color:var(--muted);font-size:14px"><p style="margin:0 0 8px">Linen count in each room at checkout, and the desk linen count at each handover: already daily tasks.</p><p style="margin:0 0 8px">Deep clean and maintenance after a room was out of order for 2 or more days: the board does not keep out-of-order dates yet.</p><p style="margin:0">Pool water test times: the permit sets them. Confirm with Metro Health first.</p></div>
  </div><div>
  <h2 style="margin-top:0">Needs attention<span class="n">${att.length}</span></h2>
  <div class="stack">${att.map(i => jobCard(i, can)).join('') || '<div class="card" style="color:var(--muted)">Nothing is due or overdue.</div>'}</div>
  <details style="margin-top:16px"><summary class="row" style="list-style:none;cursor:pointer"><div class="tx"><b>On schedule</b><span>${rest.length} jobs, tap to open</span></div>${I('chev')}</summary><div class="stack" style="margin-top:12px">${rest.map(i => jobCard(i, can)).join('')}</div></details>
  </div></div></div>`;
}

function vBuy(itemId) {
  const items = S.d.buys || [], sups = S.d.suppliers || []; const can = lvlOf('purchases') === 'do';
  const nav = header({ back: itemId ? '#m/buy' : '#m' });
  if (itemId) {
    const it = items.find(b => b.id === itemId); if (!it) return `<div class="wrap narrow in">${nav}<h1>Purchases</h1></div>`;
    const qs = quotesFor(itemId);
    return `<div class="wrap narrow in">${nav}<p class="eye">Purchases</p><h1>${esc(it.name)}</h1>
    <p class="sub">Every price is shown per ${esc(it.per_label)}, so the suppliers can be compared.${it.spec ? ' ' + esc(it.spec) : ''}</p>
    <div class="stack">${qs.map((q, i) => `<div class="card"><div style="display:flex;justify-content:space-between;gap:12px"><div><b>${esc(q.sup?.name || 'Supplier')}</b><span style="display:block;color:var(--muted);font-size:13px;margin-top:4px">Pack of ${+q.pack_qty} at ${usd(q.pack_price)}${+q.delivery_cost ? ' + ' + usd(q.delivery_cost) + ' delivery' : ''}${q.getting ? ' · ' + esc(q.getting) : ''}<br>Checked ${fmt(q.checked_at)}${q.old ? ' · price old' : ''}</span></div><div style="text-align:right"><b style="font-size:20px">${usd(q.per)}</b>${i === 0 ? '<span class="chip" style="display:block;margin-top:6px">Cheapest</span>' : ''}</div></div></div>`).join('') || '<div class="card" style="color:var(--muted)">No price typed yet. A missing price says “not sent”. Rosa never guesses one.</div>'}</div>
    ${can && sups.length ? `<h2>Add a price</h2><form id="quoteForm" class="card"><input type="hidden" name="item" value="${it.id}"><label class="f" style="margin-top:0">Supplier</label><select class="inp" name="sup">${sups.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
    <label class="f">How many in the pack</label><input class="inp" name="qty" type="number" step="any" min="0.01" inputmode="decimal" required><label class="f">Pack price (USD, before tax)</label><input class="inp" name="price" type="number" step="0.01" min="0" inputmode="decimal" required><label class="f">Delivery for this order (USD, 0 if pickup)</label><input class="inp" name="delivery" type="number" step="0.01" min="0" value="0" inputmode="decimal"><label class="f">Note (optional)</label><input class="inp" name="getting" placeholder="Free delivery over $200"><p class="note" style="margin:8px 0 0">Rosa adds the delivery and works out the price per ${esc(it.per_label)}. The date is saved with it.</p><div class="foot"><button class="btn pri" type="submit">Save price</button></div></form>` : (can ? '<div class="card" style="color:var(--muted);margin-top:16px">Add a supplier first.</div>' : '')}</div>`;
  }
  const best = items.map(b => ({ b, q: quotesFor(b.id) }));
  const top = best.filter(x => x.q.filter(y => !y.old).length >= 2).map(x => { const f = x.q.filter(y => !y.old); const save = x.b.per_month ? (f[f.length - 1].per - f[0].per) * x.b.per_month / (x.b.per_basis || 1) : 0; return { ...x, f, save }; }).sort((a, b) => b.save - a.save)[0];
  const supForm = `<form id="supForm" class="card"><label class="f" style="margin-top:0">Name</label><input class="inp" name="name" required><label class="f">Website (optional)</label><input class="inp" name="website" type="url" inputmode="url" placeholder="https://www.example.com"><label class="f">Delivery or pickup</label><input class="inp" name="getting" placeholder="Pickup, no minimum"><div class="foot"><button class="btn" type="button" data-buyform="">Cancel</button><button class="btn pri" type="submit">Add supplier</button></div></form>`;
  const itemForm = `<form id="itemForm" class="card"><label class="f" style="margin-top:0">What you buy</label><input class="inp" name="name" placeholder="Paper napkins, 2-ply dinner, white" required><label class="f">Compare prices per</label><input class="inp" name="label" placeholder="1,000 napkins" required><label class="f">How many is that</label><input class="inp" name="basis" type="number" step="any" min="0.01" value="1" required><label class="f">You buy about, each month (optional)</label><input class="inp" name="month" type="number" step="any" min="0"><div class="foot"><button class="btn" type="button" data-buyform="">Cancel</button><button class="btn pri" type="submit">Add item</button></div></form>`;
  return `<div class="wrap in">${nav}<p class="eye">Run the hotel</p><h1>Purchases</h1>
  <div class="grid2"><div>
  <div class="rosa"><div class="who">${I('spark')}Rosa</div>${top ? `<p>Buy ${esc(top.b.name)} from ${esc(top.f[0].sup?.name)} at ${usd(top.f[0].per)} per ${esc(top.b.per_label)}.</p><p class="why">The lowest of ${top.f.length} prices you typed${top.save > 0.5 ? `, about ${usd(top.save)} a month less than the dearest` : ''}. Prices are before sales tax.</p>` : `<p>Type where you buy and what you buy, then the prices you see.</p><p class="why">Rosa never signs in to a supplier, places an order or spends money. She only compares what you type, and says when a price is over 7 days old.</p>`}</div>
  <h2>Your items<span class="n">${items.length}</span></h2>
  <div class="stack">${best.map(({ b, q }) => `<a class="row" href="#m/buy/${b.id}">${I('cart')}<div class="tx"><b>${esc(b.name)}</b><span>${q[0] ? `${esc(q[0].sup?.name)} · ${fmt(q[0].checked_at)}${q[0].old ? ' · old' : ''}` : 'No price typed yet'}</span></div><div style="text-align:right">${q[0] ? `<b>${usd(q[0].per)}</b><span style="display:block;color:var(--muted);font-size:12px">per ${esc(b.per_label)}</span>` : ''}</div>${I('chev')}</a>`).join('') || '<div class="card" style="color:var(--muted)">No items yet.</div>'}</div>
  ${can ? (buyForm === 'item' ? `<h2>Add an item</h2>${itemForm}` : `<div class="foot"><button class="btn" data-buyform="item">${I('plus')}Add an item</button></div>`) : ''}
  </div><div>
  <h2 style="margin-top:0">My suppliers<span class="n">${sups.length}</span></h2>
  <div class="stack">${sups.map(x => `<div class="card"><b>${esc(x.name)}</b><span style="display:block;color:var(--muted);font-size:13px;margin-top:4px">${x.website ? `<a href="${esc(x.website)}" target="_blank" rel="noopener noreferrer" style="color:inherit">${esc(x.website.replace(/^https:\/\//, ''))}</a>` : esc(x.how || 'You type the prices')}${x.getting ? ' · ' + esc(x.getting) : ''}</span></div>`).join('') || '<div class="card" style="color:var(--muted)">About five suppliers is plenty.</div>'}</div>
  ${can ? (buyForm === 'sup' ? `<h2>Add a supplier</h2>${supForm}` : `<div class="foot"><button class="btn" data-buyform="sup">${I('plus')}Add a supplier</button></div>`) : ''}
  <p class="note">Rosa only knows prices you type. No supplier sign-in and no ordering.</p>
  </div></div></div>`;
}


// ---------- room problems: desk report, housekeeper check, management verify ----------
const PROB_ES = { 'Not clean': 'No está limpio', 'Hair or stains': 'Cabello o manchas', 'Smell': 'Olor', 'Missing amenities': 'Faltan amenidades', 'AC or heat': 'Aire o calefacción', 'Curtains': 'Cortinas', 'Plumbing': 'Plomería', 'Hot water': 'Agua caliente', 'Lock': 'Cerradura', 'TV': 'TV', 'Lights': 'Luces', 'Bugs': 'Insectos', 'Mold or water': 'Moho o agua', 'Safety problem (smoke alarm, lock, leak)': 'Problema de seguridad (alarma de humo, cerradura, fuga)', 'Kettle, microwave, fridge': 'Hervidor, microondas, refrigerador', 'Electrical': 'Eléctrico', 'Smoke or gas smell': 'Olor a humo o gas', 'Lock will not secure': 'La cerradura no cierra', 'Kettle, microwave, fridge': 'Hervidor, microondas, refrigerador' };
const pn = (x) => L() === 'es' ? (/^Fault: /.test(x) ? 'Falla: ' + (PROB_ES[x.slice(7)] || x.slice(7)) : (PROB_ES[x] || x)) : x;
const PROB_HK = ['Not clean', 'Hair or stains', 'Smell', 'Missing amenities'];
const PROB_MT = ['AC or heat', 'Curtains', 'Plumbing', 'Hot water', 'Lock', 'TV'];
const PROB_HZ = [['gm', 'Bugs'], ['mt', 'Mold or water'], ['mt', 'Electrical'], ['mt', 'Smoke or gas smell'], ['mt', 'Lock will not secure']];
const CHECKS = ['AC or heat', 'TV', 'Curtains', 'Lights', 'Hot water'];
let rp = null, fc = null;
const issOpen = () => (S.d.issues || []).filter(i => i.status !== 'closed');
const mkName = (id) => S.person(id)?.name || 'Someone';
const chipBtn = (on, attrs, label) => `<button type="button" class="chip" aria-pressed="${on ? 'true' : 'false'}" ${attrs}>${label}</button>`;

function vRoomProb() {
  rp ||= { step: 1, room: '', mv: null, moved: '', g: null, problem: null, hazard: false, file: null, busy: false };
  const st = rp.step; const back = '#s';
  let body = '';
  if (st === 1) body = `<h1>Room problem</h1><p class="sub">A guest found a problem after check-in. Take care of the guest first.</p><label class="f">Which room?</label><input class="inp" data-rp="room" inputmode="numeric" maxlength="4" value="${esc(rp.room)}" placeholder="312"><div class="foot"><button class="btn pri" data-rpgo="2">Next</button></div>`;
  if (st === 2) body = `<h1>Room ${esc(rp.room)}: move the guest first</h1><div class="lock" style="margin:16px 0">${I('lock')}<div><b>Move the guest to another room right now.</b><span>Never keep a guest in a room they call unsafe. If the hotel is full, call the GM: they decide within 15 minutes.</span></div></div>
   <div class="chips">${chipBtn(rp.mv === 'moved', 'data-rpset="mv|moved"', 'Guest moved')}${chipBtn(rp.mv === 'empty', 'data-rpset="mv|empty"', 'Room was empty')}</div>
   ${rp.mv === 'moved' ? `<label class="f">New room (optional)</label><input class="inp" data-rp="moved" inputmode="numeric" maxlength="4" value="${esc(rp.moved)}">` : ''}
   <div class="foot"><button class="btn pri" data-rpgo="3" ${rp.mv ? '' : 'disabled'}>Next</button></div>`;
  if (st === 3) body = `<h1>What is wrong?</h1><h2>Cleaning</h2><div class="chips">${PROB_HK.map(x => chipBtn(rp.problem === x, `data-rpprob="hk|${x}|0"`, pn(x))).join('')}</div><h2>Repair</h2><div class="chips">${PROB_MT.map(x => chipBtn(rp.problem === x, `data-rpprob="mt|${x}|0"`, pn(x))).join('')}</div>
   <h2>Safety: the room goes out of order at once</h2><div class="chips">${PROB_HZ.map(([g, x]) => chipBtn(rp.problem === x, `data-rpprob="${g}|${x}|1"`, pn(x))).join('')}</div><div class="foot"><button class="btn pri" data-rpgo="4" ${rp.problem ? '' : 'disabled'}>Next</button></div>`;
  if (st === 4) body = rp.hazard
    ? `<h1>Room ${esc(rp.room)} goes out of order</h1><div class="alert"><div class="who">${I('alert')}Safety</div><p>${esc(rp.problem)}</p><p class="why">Call maintenance or the manager on duty now. Call 911 if anyone is in danger. No photo is needed first.</p></div><div class="foot"><button class="btn pri" data-rpsend ${rp.busy ? 'disabled' : ''}>Block the room and tell management</button></div>`
    : `<h1>Room ${esc(rp.room)}: take a photo</h1><p class="sub">${esc(rp.problem)}. Rosa tells maintenance if someone is on site. If not, the GM and Shelby are told, and they check it. Never leave the desk.</p>
      <div class="lock" style="margin:16px 0">${I('lock')}<div><b>Photo of the room only</b><span>No guest, no ID, no bags or valuables in the picture.</span></div></div>
      <label class="card" style="display:block;text-align:center;border-style:dashed"><b>${rp.file ? 'Photo ready: ' + esc(rp.file.name) : 'Take a photo'}</b><span style="display:block;color:var(--muted);font-size:13px;margin-top:4px">${rp.file ? 'Tap to change it' : 'Or choose one from the phone'}</span><input type="file" id="rpPhoto" accept="image/*" capture="environment" style="position:absolute;opacity:0;width:1px;height:1px"></label>
      <div class="foot"><button class="btn pri" data-rpsend ${rp.busy ? 'disabled' : ''}>${rp.file ? 'Send to management' : 'Send without a photo'}</button></div>`;
  return `<div class="wrap narrow in">${header({ back })}${body}</div>`;
}

function vOpenRooms() {
  const open = S.d.deskIssues || [];
  return `<div class="wrap narrow in">${header({ back: '#s' })}<p class="eye">${S.today()}</p><h1>Open room problems</h1><p class="sub">Handed over from the last shift. The desk cannot clear these: a room stays blocked until it is cleaned again and checked, or the GM overrides.</p>
  <div class="stack">${open.map(i => `<div class="card"><b>${T('Room', 'Cuarto')} ${esc(i.room_no)} · ${esc(pn(i.problem))}</b><span style="display:block;color:var(--muted);font-size:13px;margin-top:4px">${fmt(i.created_at)} · ${esc(i.state)}${i.moved_to ? ` · guest moved to ${esc(i.moved_to)}` : ''}</span>${String(i.state).startsWith('Fixed') ? photoForm(i.id, 'cf', 'data-confirmfix', 'Confirm: back in service') : ''}</div>`).join('') || '<div class="card" style="color:var(--muted)">No open room problems.</div>'}</div>
  <div class="foot"><a class="btn pri" href="#s/roomprob" data-rpnew>${I('alert')}New room problem</a></div></div>`;
}
function vOpenIssuesCard(p) {
  if (!inCloud()) return ''; const n = (S.d.deskIssues || []).length;
  return `<a class="row" href="#s/openrooms" style="margin-top:16px">${I('alert')}<div class="tx"><b>${T('Open room problems', 'Problemas de cuartos')}${n ? ` · ${n}` : ''}</b><span>${n ? T('Handed over from the last shift', 'Del turno anterior') : T('None open. Tap to report one.', 'Ninguno abierto.')}</span></div>${I('chev')}</a>`;
}

function vRoomCheck(no) {
  fc ||= { no, items: [], bad: false, file: null, busy: false };
  return `<div class="wrap narrow in">${header({ back: '#s' })}<p class="eye">Room ${esc(no)} is clean</p><h1>Does everything work?</h1>
  <p class="sub">Check ${CHECKS.join(', ')}. Reporting a fault never counts against you.</p>
  ${fc.bad ? `<h2>What is not working?</h2><div class="chips">${CHECKS.map(x => chipBtn(fc.items.includes(x), `data-fcitem="${x}"`, pn(x))).join('')}</div>
   <label class="card" style="display:block;text-align:center;border-style:dashed;margin-top:16px"><b>${fc.file ? 'Photo ready' : 'Add a photo (optional)'}</b><input type="file" id="fcPhoto" accept="image/*" capture="environment" style="position:absolute;opacity:0;width:1px;height:1px"></label>
   <div class="foot"><button class="btn" data-fcbad="0">Back</button><button class="btn pri" data-fcsend ${fc.items.length && !fc.busy ? '' : 'disabled'}>Send report</button></div>`
  : `<div class="stack"><button class="btn pri big" data-fcok>${I('check')}All working</button><button class="btn big" data-fcbad="1">${I('wrench')}Something is not working</button></div>`}</div>`;
}

function vRoomsLook() {
  const since = Date.now() - 90 * 864e5; const cnt = {};
  (S.d.issues || []).filter(i => new Date(i.created_at) > since).forEach(i => { const k = i.room_no + '|' + i.problem; cnt[k] = (cnt[k] || 0) + 1; });
  (S.d.rhist || []).filter(h => h.kind === 'fault' && new Date(h.at) > since).forEach(h => (h.note || '').split(', ').forEach(x => { const k = h.room_no + '|' + x; cnt[k] = (cnt[k] || 0) + 1; }));
  const rows = Object.entries(cnt).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);
  return `<div class="wrap narrow in">${header({ back: '#m' })}<p class="eye">Month end</p><h1>Rooms to look at</h1><p class="sub">A room with the same problem 3 or more times in 90 days. A plain list from room history.</p>
  <div class="stack">${rows.map(([k, n]) => { const [r, x] = k.split('|'); return `<div class="row" style="cursor:default">${I('bed')}<div class="tx"><b>Room ${esc(r)}</b><span>${esc(x)} · ${n} times in 90 days</span></div></div>`; }).join('') || '<div class="card" style="color:var(--muted)">No room has the same problem 3 times yet.</div>'}</div></div>`;
}

function issueCard(i) {
  const cleaner = i.cleaned_by ? mkName(i.cleaned_by) : 'not recorded'; const lastClean = (S.d.rhist || []).find(h => h.room_no === i.room_no && h.kind === 'cleaned'); const since = (S.d.rhist || []).filter(h => h.room_no === i.room_no && new Date(h.at) > new Date(lastClean?.at || 0) && h.kind !== 'complaint').length;
  const can = lvlOf('today') === 'do';
  return `<div class="rosa"><div class="who">${I('bed')}Guest room complaint · room ${esc(i.room_no)}</div><p>${esc(pn(i.problem))}${i.report_count > 1 ? ` · ${T('reported', 'reportado')} ${i.report_count}×` : ''}</p>
   <p class="why">Reported by ${esc(mkName(i.reported_by))}, ${fmt(i.created_at)}. ${i.moved_to ? `Guest moved to ${esc(i.moved_to)}. ` : ''}Room held as ${i.hazard ? 'out of order' : 'dirty'}. Last cleaned by ${esc(cleaner)}${lastClean ? ', ' + fmt(lastClean.at) : ''}. ${since} other entr${since === 1 ? 'y' : 'ies'} in the room history since. Check before you decide: a repair or a guest-caused problem is not a cleaning mistake.</p>
   ${i.photo_path ? `<img data-photo="${esc(i.photo_path)}" alt="Photo of the room" style="width:100%;max-height:260px;object-fit:cover;border-radius:12px;margin:8px 0;background:var(--surface-2)">` : '<p class="why">No photo was sent.</p>'}
   ${can && !i.cleaned_by ? `<label class="f" style="margin-top:8px">Who cleaned this room? Confirm it before you can choose Cleaning mistake.</label><select class="inp" data-setcleaner="${i.id}"><option value="">Choose a housekeeper</option>${S.d.people.filter(x => S.isHk(x)).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>` : ''}
   ${can ? `<div class="foot" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px"><button class="btn pri" data-issue="${i.id}|cleaning_mistake" ${i.cleaned_by ? '' : 'disabled'}>Cleaning mistake</button><button class="btn" data-issue="${i.id}|repair">Repair</button><button class="btn" data-issue="${i.id}|not_genuine">Not genuine</button></div><p class="why" style="font-size:13px">Cleaning mistake only records “waiting for the housekeeper’s explanation”. No notice is sent in this pilot.</p>` : ''}</div>`;
}
async function hydratePhotos() { for (const im of document.querySelectorAll('img[data-photo]:not([src])')) { try { im.src = await Cloud.signed(im.dataset.photo); } catch {} } }


// ---------- room path, finish steps with thermostat photo, training clips ----------
const PATH = {
  en: [['Knock, then strip', 3, 'Knock 3 times, say Housekeeping. Look for needles before you pull the sheets.'], ['Bathroom, top to bottom', 7, 'Red cloth for the toilet only. Check the tub and sink for hair last.'], ['Make the bed', 4, 'Shake each sheet, look for hair along the pillows. Hair back, hands clean.'], ['Dust and wipe, coffee corner', 5, 'Top to bottom, left to right. Water kettle, microwave, fridge: wipe with the green cloth.'], ['Restock from your list', 2, 'Count to the room card. One cart trip for four rooms.'], ['Vacuum back to the door', 3, 'Under the bed and behind the door. Check for left-behind items.'], ['Last look, works check, thermostat photo', 1, 'A few taps. Then the door.']],
  es: [['Toca, luego quita la ropa de cama', 3, 'Toca 3 veces y di Housekeeping. Busca agujas antes de jalar las sábanas.'], ['Baño, de arriba hacia abajo', 7, 'Trapo rojo solo para el inodoro. Revisa si hay cabello en la tina y el lavabo al final.'], ['Tiende la cama', 4, 'Sacude cada sábana, busca cabello en las almohadas. Cabello recogido, manos limpias.'], ['Sacude y limpia, rincón del café', 5, 'De arriba hacia abajo, de izquierda a derecha. Hervidor, microondas y refrigerador: limpia con el trapo verde.'], ['Repón con tu lista', 2, 'Cuenta según la tarjeta. Un viaje al carrito para cuatro cuartos.'], ['Aspira hacia la puerta', 3, 'Debajo de la cama y detrás de la puerta. Revisa si hay objetos olvidados.'], ['Última revisión, funciona todo, foto del termostato', 1, 'Unos toques. Luego la puerta.']],
};
const OFTEN = { en: [['Water kettle', 'Empty it, wipe outside and lid, put it back. No old water.'], ['Microwave', 'Wipe inside, plate and door. Nothing left in it.'], ['Fridge', 'Take out guest leftovers, wipe shelves, door shut.'], ['Hair on the bed', 'Sheets and pillows, under the light. Your hair is back.']], es: [['Hervidor de agua', 'Vacíalo, limpia por fuera y la tapa, ponlo en su lugar. Sin agua vieja.'], ['Microondas', 'Limpia por dentro, el plato y la puerta. Nada adentro.'], ['Refrigerador', 'Saca lo que dejó el huésped, limpia los estantes, puerta cerrada.'], ['Cabello en la cama', 'Sábanas y almohadas, bajo la luz. Tu cabello va recogido.']] };
const FIN_CHECKS = ['AC or heat', 'TV', 'Curtains', 'Lights', 'Hot water', 'Kettle, microwave, fridge', 'Safety problem (smoke alarm, lock, leak)'];
// Picture tiles: one icon and one or two words per tile. Keys are the stored fault names (FIN_CHECKS).
const TILES = { 'Safety problem (smoke alarm, lock, leak)': ['alert', 'Safety problem', 'Problema de seguridad', 'safe'], 'AC or heat': ['snow', 'AC / heat', 'Aire / calor'], 'TV': ['tv', 'TV', 'TV'], 'Curtains': ['curtain', 'Curtains', 'Cortinas'], 'Lights': ['light', 'Lights', 'Luces'], 'Hot water': ['drop', 'Hot water', 'Agua caliente'], 'Kettle, microwave, fridge': ['fridge', 'Kettle / fridge', 'Hervidor / refri'] };
const TILE_ORDER = ['Safety problem (smoke alarm, lock, leak)', 'AC or heat', 'TV', 'Curtains', 'Lights', 'Hot water', 'Kettle, microwave, fridge'];
const tile = (icon, label, attrs, on, cls = '', sub = '') => `<button type="button" class="tile ${cls}" aria-pressed="${on ? 'true' : 'false'}" ${attrs}>${I(icon, 'lg')}<span>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${on ? `<i class="tk">${I('check')}</i>` : ''}</button>`;
const faultTiles = (attrOf, onOf, onLabel) => `<div class="tiles">${TILE_ORDER.map(k => { const t = TILES[k]; return tile(t[0], T(t[1], t[2]), attrOf(k), onOf(k), t[3] === 'safe' ? 'safe wide' : '', onOf(k) && onLabel ? onLabel : ''); }).join('')}</div>`;
let fin = null, speaking = false;
const rosaSet = (t) => t == null ? { n: 74, range: '72 to 76', note: T('The weather is not available right now, so Rosa uses the safe middle number.', 'El clima no está disponible ahora, así que Rosa usa el número medio seguro.') } : t >= 85 ? { n: 78, range: '77 to 80', note: T(`It is ${t}°F outside. Rosa saves energy in a vacant room.`, `Afuera hay ${t}°F. Rosa ahorra energía en un cuarto vacío.`) } : t >= 60 ? { n: 74, range: '72 to 76', note: T(`It is ${t}°F outside.`, `Afuera hay ${t}°F.`) } : { n: 66, range: '64 to 68', note: T(`It is ${t}°F outside. Never below 60.`, `Afuera hay ${t}°F. Nunca menos de 60.`) };
const newFin = (no, kind) => ({ no, kind, step: 'often', bad: false, items: [], oft: [], file: null, tfile: null, busy: false, temp: undefined, held: true });

function vPath() {
  const lg = L(); const rows = PATH[lg] || PATH.en; const tot = rows.reduce((a, r) => a + r[1], 0);
  return `<div class="wrap narrow in">${header({ back: '#s' })}<p class="eye">${T('Checkout room · target 25 min', 'Salida · meta 25 min')}</p><h1>${T('Your room path', 'Tu ruta del cuarto')}</h1>
  <button class="row" data-speak style="margin-top:8px">${I(speaking ? 'check' : 'light')}<div class="tx"><b>${speaking ? T('Stop', 'Parar') : T('Listen while you clean', 'Escucha mientras limpias')}</b><span>${T('About 2 minutes · or just read it once', 'Unos 2 minutos · o léelo una vez')}</span></div></button>
  <div class="stack" style="margin-top:12px">${rows.map((r, i) => `<div class="row" style="cursor:default"><div style="font-weight:800;min-width:24px;color:var(--muted)">${i + 1}</div><div class="tx"><b>${esc(r[0])}${i === 3 ? ` <span style="display:inline-block;vertical-align:middle;border:1px solid var(--line);border-radius:999px;padding:1px 8px;font-size:11px;font-weight:700;color:var(--muted)">${T('New', 'Nuevo')}</span>` : ''}</b><span>${esc(r[2])}</span></div><b>${r[1]}</b></div>`).join('')}
  <div class="row" style="cursor:default"><div class="tx"><b>${T('Total (minutes)', 'Total (minutos)')}</b><span>${T('A sample split of the 25 minute target. Not measured yet.', 'División de ejemplo de la meta de 25 minutos.')}</span></div><b>${tot}</b></div></div></div>`;
}
// Inside the room: the same 7 stops as the room path, each one marked in the 3D room.
const STOPS = ['bed1', 'bath', 'bed', 'ket', 'stock', 'vac', 'th'];
const EXTRA = () => ({ lamp: [T('Lights', 'Luces'), T('Turn on every lamp once.', 'Enciende cada lámpara una vez.')], tv: ['TV', T('Turn it on, then off. Wipe the remote.', 'Enciéndela y apágala. Limpia el control.')], win: [T('Curtains', 'Cortinas'), T('They open, close and hang straight.', 'Abren, cierran y cuelgan rectas.')], ac: [T('AC and heat', 'Aire y calefacción'), T('Listen for noise.', 'Escucha si hace ruido.')], al: [T('Smoke alarm', 'Alarma de humo'), T('The small light is on. Never cover it.', 'La luz pequeña está encendida. Nunca la tapes.')] });
const FAULT_OF = { bath: 4, ket: 5, lamp: 3, tv: 1, win: 2, ac: 0, th: 0, al: 6 };
let roomItem = null, roomFault = false;
const myRooms = (p) => S.isHk(p) && S.d.plan?.day === S.today() ? S.roomsFor(p.id) : [];
const nextRoom = (p) => { const rs = myRooms(p); return rs.find(r => rstat(r) === 'cleaning') || rs.find(r => rstat(r) === 'dirty'); };
const isDoneRoom = (r) => ['ready', 'check'].includes(rstat(r));
function vNextRoom(p) {
  const rs = myRooms(p), r = nextRoom(p); if (!rs.length) return ''; const done = rs.filter(isDoneRoom).length;
  if (!r) return `<div class="lvcard"><div class="lvtag">${I('check')}${T('My rooms today', 'Mis cuartos hoy')}</div><p class="lvq">${T('All your rooms are done.', 'Todos tus cuartos están listos.')}</p><p class="lvw">${T('Thank you', 'Gracias')}, ${esc(p.name)}.</p></div>`;
  return `<div class="lvcard">${rs.length <= 14 ? `<div class="lvrail" aria-hidden="true">${rs.map(x => `<i class="${isDoneRoom(x) ? 'd' : x.no === r.no ? 'n' : ''}"></i>`).join('')}</div>` : ''}<div class="lvtag">${T('Your next room', 'Tu próximo cuarto')} · ${done} / ${rs.length} ${T('ready', 'listos')}</div><p class="lvq" style="font-size:44px">${r.no}</p><p class="lvw">${esc(ROOM_KIND[r.kind][L()])}, ${T('about', 'unos')} ${ROOM_KIND[r.kind].min} ${T('minutes', 'minutos')}</p><button class="btn pri big" data-enter="${r.no}">${rstat(r) === 'cleaning' ? T('Back to this room', 'Volver a este cuarto') : T('Go in and start', 'Entrar y empezar')}</button></div>`;
}
let faultSent = [];
function vBroken(no, r) {
  return `<div class="wrap narrow in">${header({ back: '#s/room/' + no })}<p class="eye">${T('Room', 'Cuarto')} ${esc(no)}</p><h1>${T('What is broken?', '¿Qué está roto?')}</h1><p class="sub">${T('Tap it. Maintenance gets the report at once.', 'Tócalo. Mantenimiento recibe el reporte al instante.')}</p>
  ${faultTiles(k => `data-rfault="${no}|${FIN_CHECKS.indexOf(k)}"`, k => faultSent.includes(k), T('Sent', 'Enviado'))}
  <div class="foot"><button class="btn pri big" data-itemx>${T('Back to the room', 'Volver al cuarto')}</button></div></div>`;
}
function vRoom(no) {
  const r = S.d.rooms.find(x => x.no === no); if (!r) return vFinish(no); if (roomFault) return vBroken(no, r); const path = PATH[L()] || PATH.en; const i = STOPS.indexOf(roomItem);
  const it = roomItem && (i >= 0 ? [`${i + 1}. ${path[i][0]}`, path[i][2]] : EXTRA()[roomItem]); const flt = FAULT_OF[roomItem];
  const body = it ? `<p class="lvq">${esc(it[0])}</p><p class="lvw">${esc(it[1])}</p><div class="chips">${flt !== undefined ? `<button class="chip" data-rfault="${no}|${flt}">${I('wrench')}${T('It is broken', 'Está roto')}</button>` : ''}<button class="chip" data-itemx>${T('Close', 'Cerrar')}</button></div>`
    : roomFault ? `<p class="lvq">${T('Tap what is broken', 'Toca lo que está roto')}</p>${faultTiles(k => `data-rfault="${no}|${FIN_CHECKS.indexOf(k)}"`, () => false)}<div class="chips"><button class="chip" data-itemx>${T('Close', 'Cerrar')}</button></div>`
      : `<p class="lvq">${T('Follow 1 to 7', 'Sigue del 1 al 7')}</p><p class="lvw">${Live.H.ok && !sess.practice ? T('Tap a number for help. Tap anything in the room if it is broken.', 'Toca un número para ver ayuda. Toca cualquier cosa del cuarto si está rota.') : T('The same order in every room.', 'El mismo orden en cada cuarto.')}</p>
      ${Live.H.ok && !sess.practice ? '' : `<div class="stack" style="margin-top:12px">${path.map((x, k) => `<button class="row" data-item="${STOPS[k]}"><b>${k + 1}</b><div class="tx"><b>${esc(x[0])}</b></div></button>`).join('')}</div>`}
      <div class="chips"><button class="chip" data-speak>${speaking ? T('Stop', 'Parar') : T('Listen', 'Escuchar')}</button><a class="chip" href="#s/path">${T('Read the steps', 'Leer los pasos')}</a><button class="chip" data-rflt>${T('Something is broken', 'Algo está roto')}</button></div>`;
  return `<div class="wrap narrow lv">${header({ back: '#s' })}<div class="lvcol in"><div class="lvcard"><div class="lvtag">${T('Room', 'Cuarto')} ${no} · ${esc(ROOM_KIND[r.kind][L()])}</div>${body}<button class="btn pri big" data-rdone="${no}">${T('Done cleaning', 'Terminé de limpiar')}</button></div></div></div>`;
}
function tapItem(k) {
  const pt = location.hash.slice(1).split('/');
  if (pt[1] === 'room') { if (STOPS.includes(k) || EXTRA()[k]) { roomItem = roomItem === k ? null : k; roomFault = false; render(); } }
  else if (pt[1] === 'finish' && fin?.step === 'works' && FAULT_OF[k] !== undefined) { const x = FIN_CHECKS[FAULT_OF[k]]; fin.bad = true; fin.items = fin.items.includes(x) ? fin.items.filter(y => y !== x) : [...fin.items, x]; render(); }
}
Live.setPick((n) => { const pt = location.hash.slice(1).split('/'); if (/^\d/.test(n)) { if (pt[1] === 'map' && !mapSel.guest) { mapSel = { f: +n[0], no: n, guest: false }; render(); } } else tapItem(n); });
function speakPath() {
  if (!('speechSynthesis' in window)) { toast(T('Audio is not available on this phone', 'El audio no está disponible')); return; }
  if (speaking) { speechSynthesis.cancel(); speaking = false; render(); return; }
  const lg = L(); const u = new SpeechSynthesisUtterance((PATH[lg] || PATH.en).map((r, i) => `${i + 1}. ${r[0]}. ${r[2]}`).join(' ')); u.lang = lg === 'es' ? 'es-US' : 'en-US'; u.onend = () => { speaking = false; render(); };
  speaking = true; speechSynthesis.speak(u); render();
}

function vFinish(no) {
  if (!fin || fin.no !== no) fin = newFin(no, (S.d.rooms.find(r => String(r.no) === String(no)) || {}).kind);
  if (!S.d.rooms.some(r => String(r.no) === String(no))) return `<div class="wrap narrow in">${header({ back: '#s/rooms' })}<h1>${T('Room', 'Cuarto')} ${esc(no)}?</h1><p class="sub">${T('That room number is not in this hotel. Check the number on the door.', 'Ese número de cuarto no existe en este hotel. Revise el número en la puerta.')}</p></div>`;
  const lg = L(); const needT = fin.kind !== 'so'; let body = '';
  if (fin.step === 'often') { const ic = ['coffee', 'micro', 'fridge', 'hair']; body = `<p class="eye">${T('Room', 'Cuarto')} ${esc(no)} · ${T('last checks', 'últimas revisiones')}</p><h1>${T('Often missed', 'Lo que más se olvida')}</h1><p class="sub">${T('Tap each one when it is done.', 'Toca cada una cuando esté lista.')}</p>
    <div class="tiles">${OFTEN[lg].map(([a, b], k) => tile(ic[k], a, `data-oft="${k}"`, fin.oft.includes(k))).join('')}</div>
    <div class="foot"><button class="btn pri" data-finstep="works" ${fin.oft.length >= 4 ? '' : 'disabled'}>${I('check')}${fin.oft.length >= 4 ? T('All four done', 'Las cuatro listas') : `${fin.oft.length} / 4`}</button></div>`; }
  if (fin.step === 'works') body = `<p class="eye">${T('Room', 'Cuarto')} ${esc(no)}</p><h1>${T('Is anything broken?', '¿Algo está roto?')}</h1><p class="sub">${T('Tap a picture. It never counts against you.', 'Toca una imagen. Nunca cuenta en tu contra.')}</p>
    ${faultTiles(k => `data-finitem="${k}"`, k => fin.items.includes(k))}
    ${fin.items.length ? `<label class="card" style="display:block;text-align:center;border-style:dashed;margin-top:16px"><b>${I('camera')} ${fin.file ? T('Photo ready', 'Foto lista') : T('Add a photo (optional)', 'Agrega una foto (opcional)')}</b><input type="file" id="finFault" accept="image/*" capture="environment" style="position:absolute;opacity:0;width:1px;height:1px"></label>
     <div class="foot"><button class="btn pri big" data-finfault ${fin.busy ? 'disabled' : ''}>${I('send')}${T('Send report', 'Enviar reporte')} · ${fin.items.length}</button></div>`
    : `<div class="foot"><button class="btn pri big" data-finok>${I('check')}${T('All working', 'Todo funciona')}</button></div>`}`;
  if (fin.step === 'curtains') body = `<p class="eye">${T('Room', 'Cuarto')} ${esc(no)} · ${needT ? T('2nd to last', 'penúltimo') : T('last step', 'último paso')}</p><h1>${T('Curtains down?', '¿Cortinas abajo?')}</h1><p class="sub">${T('Closed and hanging straight.', 'Cerradas y bien colgadas.')}</p>
    <div class="tiles"><button type="button" class="tile wide" data-curtok>${I('curtain', 'lg')}<span>${T('Yes, curtains down', 'Sí, cortinas abajo')}</span></button><button type="button" class="tile wide" data-curtbad>${I('wrench', 'lg')}<span>${T('They will not close', 'No cierran')}</span></button></div>`;
  if (fin.step === 'thermo') { const sp = rosaSet(fin.temp); body = `<p class="eye">${T('Room', 'Cuarto')} ${esc(no)} · ${T('last step', 'último paso')}</p><h1>${T('Set the thermostat', 'Ajusta el termostato')}</h1>
    <div class="rosa"><div class="who">${I('spark')}Rosa</div><p style="font-size:32px;font-weight:800;margin:4px 0">${sp.n}°F</p><p class="why">${esc(sp.note)}</p></div>
    <label class="card" style="display:block;text-align:center;border-style:dashed;margin-top:12px"><b>${I('camera')} ${fin.tfile ? T('Photo ready', 'Foto lista') : T('Photo of the thermostat', 'Foto del termostato')}</b>${inCloud() && !sess.practice ? '' : `<span style="display:block;color:var(--muted);font-size:13px;margin-top:4px">${T('You can skip the photo in this sample.', 'En esta muestra puedes omitir la foto.')}</span>`}<input type="file" id="finThermo" accept="image/*" capture="environment" style="position:absolute;opacity:0;width:1px;height:1px"></label>
    <div class="foot" style="display:grid;gap:8px"><button class="btn pri big" data-findone ${(fin.tfile || !inCloud() || sess.practice) && !fin.busy ? '' : 'disabled'}>${I('check')}${T('Room is ready', 'Cuarto listo')}</button><button class="btn" data-finnohold>${I('wrench')}${T('It will not hold the number', 'No mantiene el número')}</button></div>`; }
  return `<div class="wrap narrow in">${header({ back: myRooms(me()).some(r => r.no === String(no)) ? '#s/room/' + no : '#s/rooms' })}${body}</div>`;
}
async function finishRoom(held) {
  if (!inCloud() || sess.practice) { if (!sess.practice) S.setRoomStatus(String(fin.no), 'ready'); toast(sess.practice ? T('Practice: nothing is saved', 'Práctica: no se guarda nada') : T('Room ready. Thank you.', 'Cuarto listo. Gracias.')); fin = null; go('s'); render(); return; }
  fin.busy = true; render();
  try { const hid = await Cloud.hotelId(); const sp = rosaSet(fin.temp); let photo = null;
    if (fin.tfile) photo = await Cloud.photo(S, fin.tfile);
    if (fin.kind !== 'so') await Cloud.up('room_thermostat', [{ hotel_id: hid, room_no: String(fin.no), person_id: Cloud.pid, set_f: sp.n, outside_f: fin.temp ?? null, photo_path: photo, held }]);
    await Cloud.up('room_history', [{ hotel_id: hid, room_no: String(fin.no), kind: 'cleaned', person_id: Cloud.pid }]);
    const day = (() => { const [m, d, y] = S.today().split('/'); return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`; })(); const patch = (status) => Cloud.req(`/rest/v1/room_status?hotel_id=eq.${hid}&day=eq.${day}&no=eq.${fin.no}`, { method: 'PATCH', body: JSON.stringify({ status }) }); let st = 'ready';
    try { await patch('ready'); } catch (x) { if (/open problem|out of order/i.test(x.message)) { st = 'dirty'; await patch('dirty'); } else throw x; }
    const rr = S.db.rooms.find(x => x.no === String(fin.no)); if (rr) rr.status = st;
    toast(st === 'dirty' ? T('Clean. The head housekeeper checks it before it sells.', 'Limpio. La ama de llaves lo revisa antes de venderlo.') : T('Room ready. Thank you.', 'Cuarto listo. Gracias.')); fin = null; await Cloud.pull(S); go(myRooms(me()).length ? 's' : 's/rooms');
  } catch (x) { toast(x.message); if (fin) fin.busy = false; } render();
}

const roleGroup = (p) => S.isHk(p) ? 'housekeeping' : isDesk(p) ? 'front_desk' : p.roles.some(r => /mainten/i.test(S.role(r)?.name_en || '')) ? 'maintenance' : '';
const myViews = (pid) => (S.d.views || []).filter(v => v.person_id === pid);
function clipFor(p) {
  const g = roleGroup(p); if (!g || !inCloud() || (S.d.hotel.clips_per_shift ?? 1) < 1) return { g, done: false, clip: null };
  const todays = myViews(p.id).filter(v => v.shift_day === bizDay()); const n = S.d.hotel.clips_per_shift ?? 1;
  if (todays.length >= n) return { g, done: true, clip: null };
  const seen = new Set(myViews(p.id).map(v => v.clip_id)); const lg = L();
  const pool = (S.d.clips || []).filter(c => c.enabled && c.role_group === g && Number(c.minutes) <= 10);
  const mine = pool.filter(c => c.lang === lg).length ? pool.filter(c => c.lang === lg) : pool.filter(c => c.lang === 'en');
  const clip = mine.filter(c => !seen.has(c.id)).sort((a, b) => (b.start_here - a.start_here) || a.sort - b.sort)[0] || mine.sort((a, b) => a.sort - b.sort)[0] || null;
  return { g, done: false, clip };
}
function vClipCard(p) {
  const { g, done, clip } = clipFor(p); if (!g) return '';
  if (done) return `<div class="row" style="margin-top:16px;cursor:default">${I('check')}<div class="tx"><b>${T('Today’s clip watched', 'Video de hoy visto')}</b><span>${T('Thank you. The next one comes at your next shift.', 'Gracias. El siguiente llega en tu próximo turno.')}</span></div></div>`;
  if (!clip) return '';
  return `<a class="row" href="#s/clip/${clip.id}" style="margin-top:16px">${I('eye')}<div class="tx"><b>${T('Today’s clip', 'Video de hoy')} · ${Math.max(1, Math.round(clip.minutes))} min</b><span>${esc(clip.title)}</span></div>${I('chev')}</a>`;
}
function vClip(id) {
  const c = (S.d.clips || []).find(x => x.id === id); if (!c) return `<div class="wrap narrow in">${header({ back: '#s' })}<h1>${T('Clip', 'Video')}</h1></div>`;
  const vid = (c.url.match(/v=([\w-]{11})/) || [])[1];
  return `<div class="wrap narrow in" data-clipid="${c.id}" data-vid="${vid}" data-min="${c.minutes}">${header({ back: '#s' })}<p class="eye">${T('On the clock · paid time', 'En horario · tiempo pagado')}</p><h1>${esc(c.title)}</h1>
  <p class="sub">${Math.round(c.minutes * 10) / 10} min · ${esc(c.source || '')}</p>
  <div id="ytwrap" style="aspect-ratio:16/9;background:var(--surface-2);border-radius:16px;overflow:hidden;position:relative"><div id="ytp"></div><div id="ytfail" hidden style="position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;text-align:center"><b>${T('The video cannot play here', 'El video no se puede reproducir aquí')}</b><span style="color:var(--muted);font-size:14px">${T('Open it in YouTube, watch to the end, then come back.', 'Ábrelo en YouTube, míralo hasta el final y regresa.')}</span><a class="btn pri" href="${esc(c.url)}" target="_blank" rel="noopener">${I('eye')}${T('Open in YouTube', 'Abrir en YouTube')}</a></div></div>
  <p class="note" id="ytnote">${T('Watch to the end. The button turns on when the clip finishes.', 'Míralo hasta el final. El botón se activa cuando termina.')} <a href="${esc(c.url)}" target="_blank" rel="noopener" style="color:inherit">${T('Open in YouTube', 'Abrir en YouTube')}</a></p>
  <div class="foot"><button class="btn pri" id="ytdone" data-clipdone="${c.id}" disabled>${I('check')}${T('I watched it', 'Lo vi')}</button></div></div>`;
}
function initClip() {
  const w = document.querySelector('[data-clipid]'); if (!w || w.dataset.init) return; w.dataset.init = 1;
  const btn = document.getElementById('ytdone'); const on = () => { btn.disabled = false; };
  const ms = (window.__clipFast ? 2 : Number(w.dataset.min) * 60) * 1000;
  let api = false; const t0 = Date.now(); let shown = false;
  const mk = () => { try { new YT.Player('ytp', { videoId: w.dataset.vid, host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%', playerVars: { rel: 0, playsinline: 1 }, events: { onReady: () => { api = true; }, onStateChange: (e) => { if (e.data === 0) on(); } } }); } catch {} };
  if (window.YT && YT.Player) mk(); else { window.onYouTubeIframeAPIReady = mk; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s); }
  // If the player cannot load or report its end, the button turns on after the clip's own length has passed.
  const iv = setInterval(() => { if (!document.body.contains(btn)) { clearInterval(iv); return; } if (!api && !shown && Date.now() - t0 > 6000) { shown = true; const f = document.getElementById('ytfail'); if (f) { f.hidden = false; f.style.display = 'flex'; } } if (!api && Date.now() - t0 > Math.max(8000, ms)) { on(); const n = document.getElementById('ytnote'); if (n && !n.dataset.f) { n.dataset.f = 1; n.insertAdjacentText('afterbegin', T('The player could not report the end, so the clip’s length has passed instead. ', 'El reproductor no avisó el final; pasó la duración del video. ')); } } }, 1000);
}

function vClips() {
  const clips = S.d.clips || []; const can = lvlOf('today') === 'do'; const groups = [['housekeeping', 'Housekeeping'], ['front_desk', 'Front desk'], ['maintenance', 'Maintenance']];
  const inNow = S.d.people.filter(x => !x.owner && (S.d.attendance || {})[x.id] === 'in' && roleGroup(x));
  const done = (pid) => (S.d.views || []).some(v => v.person_id === pid && v.shift_day === bizDay());
  const n = S.d.hotel.clips_per_shift ?? 1;
  return `<div class="wrap in">${header({ back: '#m' })}<p class="eye">People</p><h1>Training clips</h1>
  <div class="grid2"><div><div class="rosa"><div class="who">${I('spark')}Rosa</div><p>${n === 0 ? 'Clips are off.' : `One clip per shift, about 5 minutes, on the clock.`}</p><p class="why">Staff watch it, then tap “I watched it”. It is proof, not a score. No official Hilton Garden Inn clip was found, and I have not watched each one to the end. Check a clip covers what you need, then keep it on. Links can disappear.</p></div>
  ${can ? `<h2>Per shift</h2><div class="chips">${[0, 1, 2].map(k => chipBtn(n === k, `data-clipsper="${k}"`, k === 0 ? 'Off' : k + (k === 1 ? ' clip' : ' clips'))).join('')}</div>` : ''}
  <h2>Today, clocked in<span class="n">${inNow.filter(x => done(x.id)).length} of ${inNow.length} watched</span></h2>
  <div class="stack">${inNow.map(x => `<div class="row" style="cursor:default">${I(done(x.id) ? 'check' : 'users')}<div class="tx"><b>${esc(x.name)}</b><span>${done(x.id) ? 'Watched today' : 'Not yet'}</span></div></div>`).join('') || '<div class="card" style="color:var(--muted)">Nobody is clocked in.</div>'}</div></div>
  <div>${groups.map(([g, n2]) => `<h2 style="${g === 'housekeeping' ? 'margin-top:0' : ''}">${n2}</h2><div class="stack">${clips.filter(c => c.role_group === g).map(c => `<div class="card"><div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start"><div><b>${esc(c.title)}</b><span style="display:block;color:var(--muted);font-size:13px;margin-top:4px">${c.lang === 'es' ? 'Spanish' : 'English'} · ${Math.round(c.minutes * 10) / 10} min${c.start_here ? ' · start here' : ''}${c.minutes > 10 ? ' · monthly block' : ''}<br>${esc(c.source || '')}<br>${c.last_check ? (c.last_ok ? 'Link checked ' + fmt(c.last_check).split(',')[0] + ': plays' : c.last_ok === false ? '<b style="color:var(--fg)">Link problem (' + esc(c.last_note || '') + '). Replace or turn it off.</b>' : 'Link not checked') : 'Link not checked yet'}</span></div>${can ? `<button class="chip" aria-pressed="${c.enabled}" data-clipon="${c.id}|${c.enabled ? 0 : 1}">${c.enabled ? 'On' : 'Off'}</button>` : `<span class="chip">${c.enabled ? 'On' : 'Off'}</span>`}</div></div>`).join('')}</div>`).join('')}</div></div></div>`;
}

const sizeTxt = (n) => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const kindTxt = (m, f) => /pdf/.test(m || '') ? 'PDF' : /sheet|excel|csv/.test(m || '') || /\.(xlsx?|csv)$/i.test(f) ? 'Excel or CSV' : /image/.test(m || '') ? 'Photo or screenshot' : 'File';
function vReports() {
  const files = S.d.reports || []; const busy = window.__uploading;
  return `<div class="wrap narrow in">${header({ back: isMgr(me()) ? '#m' : '#s' })}<p class="eye">${S.today()}</p><h1>Send tonight’s reports</h1>
  <div class="rosa"><div class="who">${I('spark')}Rosa</div><p>Send what you already have. Excel sheets, PDFs and screenshots all work, as many as you like.</p><p class="why">Rosa reading the files is switched off for now. The files are kept privately for the manager, and you type tonight’s numbers in the night entry.</p></div>
  <label class="card" style="display:block;margin-top:16px;text-align:center;border-style:dashed"><b>Tap to choose files</b><span style="display:block;color:var(--muted);font-size:13px;margin-top:4px">Excel, PDF, photo or screenshot · several at once</span><input type="file" id="reportFiles" multiple accept=".xlsx,.xls,.csv,.pdf,image/*" style="position:absolute;opacity:0;width:1px;height:1px"></label>
  <div class="grid2" style="margin-top:12px"><label class="row">${I('camera')}<div class="tx"><b>Take a photo</b><span>From my phone</span></div><input type="file" id="reportPhoto" accept="image/*" capture="environment" style="position:absolute;opacity:0;width:1px;height:1px"></label><a class="row" href="#s/night">${I('doc')}<div class="tx"><b>Type it instead</b><span>Night entry</span></div>${I('chev')}</a></div>
  <div class="lock" style="margin-top:16px">${I('lock')}<div><b>Send the summary version, with no guest list</b><span>Do not send card numbers. Files are private to this hotel’s night desk and management.</span></div></div>
  <h2>Received<span class="n">${busy ? 'Sending…' : files.length + ' file' + (files.length === 1 ? '' : 's')}</span></h2>
  <div class="stack">${files.map(f => `<div class="row">${I('doc')}<div class="tx"><b>${esc(f.filename)}</b><span>${kindTxt(f.mime, f.filename)} · ${sizeTxt(f.size_bytes || 0)} · received ${ago(f.uploaded_at)}</span></div><span class="chip" style="min-height:36px">Received</span></div>`).join('') || '<div class="card" style="color:var(--muted)">Nothing sent yet tonight.</div>'}</div>
  <p class="note">Sending from WhatsApp’s Share menu is not set up yet.</p></div>`;
}
// Front desk room finder. Bed types are the hotel's own list (notes/hotel-facts.md). Accessible rooms are only
// offered under Accessible, so they stay free for guests who need them.
let find = { bed: 'king', place: 'rotate', k: 0, slow: false, honors: false, fav: '' };
// Room rotation (council, 12/26/2026): suggest the ready room rested longest. "Last used" is this app's own record
// (the day the desk assigned the room), kept on this device; nothing is read from Hilton. Rooms already given today are skipped.
const dayKey = () => new Date().toLocaleDateString('en-CA', { timeZone: S.d.hotel?.tz || 'America/Chicago' });
const ROT_KEY = 'omex-rotation-last';
const rotLast = () => { try { return JSON.parse(localStorage.getItem(ROT_KEY)) || {}; } catch { return {}; } };
const rotStamp = (no) => { const m = rotLast(); m[no] = dayKey(); try { localStorage.setItem(ROT_KEY, JSON.stringify(m)); } catch { } };
const ROT_IDLE_DAYS = 14;
const rotIdle = () => { const m = rotLast(), t = Date.parse(dayKey()); return Object.keys(m).filter(n => (t - Date.parse(m[n])) / 864e5 >= ROT_IDLE_DAYS).sort(); };
const rotCfg = () => ({ on: true, fill: true, ...(S.d.hotel?.profile?.rotation || {}) });
const daysSince = (iso) => iso ? Math.round((Date.parse(dayKey()) - Date.parse(iso)) / 864e5) : null;
// Start floor moves up one each Monday (1, 2, 3, 4) so the lower floors do not wear first.
const startFloor = () => { const w = Math.floor((Date.parse(dayKey()) - Date.parse('2026-12-28')) / (7 * 864e5)); return ((w % 4) + 4) % 4 + 1; };
const matches = () => { const st = Object.fromEntries(S.d.rooms.map(r => [r.no, rstat(r)])), cfg = rotCfg(), last = rotLast(), today = dayKey();
  const base = HR.filter(r => st[r.no] === 'ready' && (find.bed === 'acc' ? r.acc : r.bed === find.bed && !r.acc));
  if (find.place === 'rotate' && cfg.on) {
    const free = base.filter(r => last[r.no] !== today), pool = free.length ? free : base;
    const order = (f) => (f - startFloor() + 4) % 4;
    const rested = (r) => last[r.no] ? Date.parse(last[r.no]) : -Infinity;
    return pool.slice().sort((a, b) => (find.honors && find.bed !== 'acc' ? (b.f - a.f) || (b.far - a.far) : 0) || (!find.honors && find.slow && cfg.fill && find.bed !== 'acc' ? order(a.f) - order(b.f) : 0) || rested(a) - rested(b) || a.far - b.far || a.no - b.no); }
  return base.sort((a, b) => (find.place === 'near' ? a.far - b.far : find.place === 'quiet' ? b.far - a.far : b.f - a.f || a.far - b.far) || a.no - b.no); };
const favRoom = () => { if (!find.fav || find.bed === 'acc') return null; const r = HR.find(x => x.no === find.fav && !x.acc); return r || null; };
const favReady = () => { const r = favRoom(); return r && rstat(S.d.rooms.find(x => x.no === r.no) || {}) === 'ready' ? r : null; };
const pickRoom = () => { const fr = favReady(); if (fr) return fr; const m = matches(); return m.length ? m[find.k % m.length] : null; };
const bedText = (r) => [r.bed === 'king' ? T('King bed', 'Cama king') : T('2 queen beds', '2 camas queen'), r.whirl ? T('whirlpool', 'jacuzzi') : '', r.acc ? T('accessible', 'accesible') : '', r.rollin ? T('roll-in shower', 'ducha accesible') : ''].filter(Boolean).join(', ');
const whereText = (r) => `${T('floor', 'piso')} ${r.f}, ${r.far <= 2 ? T('close to the elevators', 'cerca de los elevadores') : r.far >= 6 ? T('away from the elevators', 'lejos de los elevadores') : T('a short walk from the elevators', 'a unos pasos de los elevadores')}`;
function vMap() {
  const st = Object.fromEntries(S.d.rooms.map(r => [r.no, rstat(r)])); const given = roomOf(mapSel.no);
  if (given && mapSel.guest) return `<div class="wrap lv">${header({ staff: true })}<div class="lvcol in"><p class="lvq" style="font-size:clamp(30px,4vw,52px);line-height:1.1;font-weight:700;margin:0">${given.f === 1 ? T('Follow the light', 'Siga la luz') : T(`Take the elevator to floor ${given.f}`, `Tome el elevador al piso ${given.f}`)}</p><p class="lvw" style="font-size:18px;color:var(--soft)">${esc(directions(given.no, L() === 'es', true))} ${T('Your room number is on the key packet.', 'Su número de cuarto está en el sobre de la llave.')}</p><div class="foot"><button class="btn" data-mapguest="">${T('Done', 'Listo')}</button></div></div></div>`;
  const ch = (k, v, l) => `<button class="chip" aria-pressed="${find[k] === v}" data-find="${k}|${v}">${l}</button>`; const m = matches(), r = pickRoom();
  const card = given ? `<div class="lvcard"><div class="lvtag">${I('map')}${esc(bedText(given))}, ${esc(whereText(given))}</div><p class="lvq">${T('Room', 'Cuarto')} ${given.no}</p><p class="lvw">${esc(directions(given.no, L() === 'es'))}</p><p class="lvw">${st[given.no] === 'ready' ? '' : `<b>${T('Not ready', 'No está listo')}: ${esc(RS[st[given.no]]?.[L()] || '')}.</b> `}${T('Point to the number on the key packet. Never say it aloud. Assign it in OnQ as usual.', 'Señale el número en el sobre de la llave. No lo diga en voz alta. Asígnelo en OnQ como siempre.')}</p><div class="foot"><button class="btn pri" data-mapguest="1">${T('Show the guest', 'Mostrar al huésped')}</button><button class="btn" data-maproom="">${T('Another guest', 'Otro huésped')}</button></div></div>`
    : `<div class="lvcard"><div class="lvtag">${T('What does the guest need?', '¿Qué necesita el huésped?')}</div><div class="lvpick" role="group" aria-label="${T('Bed', 'Cama')}">${ch('bed', 'king', 'King')}${ch('bed', 'queens', T('2 queens', '2 queen'))}${ch('bed', 'acc', T('Accessible', 'Accesible'))}</div><div class="lvpick" role="group" aria-label="${T('Where', 'Dónde')}" style="margin-top:8px">${rotCfg().on ? ch('place', 'rotate', T('Rotate (Rosa)', 'Rotar (Rosa)')) : ''}${ch('place', 'near', T('Near elevator', 'Cerca del elevador'))}${ch('place', 'quiet', T('Quiet end', 'Zona tranquila'))}${ch('place', 'high', T('High floor', 'Piso alto'))}</div>${find.place === 'rotate' && rotCfg().on && find.bed !== 'acc' ? `<div class="lvpick" style="margin-top:8px"><button class="chip" aria-pressed="${find.honors}" data-find="honors|${!find.honors}">${T('Honors Diamond or Gold', 'Honors Diamante u Oro')}</button></div>` : ''}${find.place === 'rotate' && rotCfg().on && rotCfg().fill && find.bed !== 'acc' && !find.honors ? `<div class="lvpick" style="margin-top:8px"><button class="chip" aria-pressed="${find.slow}" data-find="slow|${!find.slow}">${T('Slow night: fill floor by floor', 'Noche lenta: llenar piso por piso')}</button></div>` : ''}
     ${find.bed !== 'acc' ? `<div class="lvpick" style="margin-top:8px;align-items:center"><input class="inp" id="favIn" inputmode="numeric" placeholder="${T('Guest asks for room…', 'El huésped pide el cuarto…')}" value="${esc(find.fav)}" style="max-width:200px"><button class="chip" data-fav="1">${T('Check', 'Revisar')}</button>${find.fav ? `<button class="chip" data-fav="">${T('Clear', 'Quitar')}</button>` : ''}</div>${find.fav && !favRoom() ? `<p class="lvw"><b>${T('No such room', 'No existe ese cuarto')}: ${esc(find.fav)}.</b></p>` : find.fav && !favReady() ? `<p class="lvw"><b>${T(`Room ${find.fav} is not ready, so Rosa suggests another.`, `El cuarto ${find.fav} no está listo, Rosa sugiere otro.`)}</b></p>` : ''}` : ''}${r ? `<p class="lvq">${T('Room', 'Cuarto')} ${r.no}</p><p class="lvw">${esc(bedText(r))}, ${esc(whereText(r))}. ${T('Clean and ready.', 'Limpio y listo.')}</p>${favReady() && favReady().no === r.no ? `<p class="lvw">${T('The guest’s favorite room, and it is ready.', 'El cuarto favorito del huésped, y está listo.')}</p>` : ''}${find.place === 'rotate' && rotCfg().on && !(favReady() && favReady().no === r.no) ? `<p class="lvw">${find.honors ? T('Honors guest: best room first, high floor and quiet. ', 'Huésped Honors: el mejor cuarto, piso alto y tranquilo. ') : ''}${(() => { const d = daysSince(rotLast()[r.no]); return d === null ? T('Not given since this record began, so it has rested longest.', 'No se ha dado desde que empezó este registro, así que ha descansado más.') : T(`Last given ${d} days ago, the longest of the ready rooms.`, `Se dio hace ${d} días, el que más ha descansado.`); })()}${find.slow && rotCfg().fill ? ' ' + T(`Slow night: floor ${startFloor()} first, then up.`, `Noche lenta: primero el piso ${startFloor()}, luego hacia arriba.`) : ''}</p>` : ''}<div class="foot"><button class="btn pri" data-maproom="${r.no}">${T('Show the way', 'Mostrar el camino')}</button><button class="btn" data-find="k|1" ${m.length > 1 ? '' : 'disabled'}>${T('Another', 'Otro')}</button></div>` : `<p class="lvq">${T('No clean room like that yet', 'Aún no hay un cuarto así limpio')}</p><p class="lvw">${T('Try another bed or place, or ask housekeeping which one is next.', 'Pruebe otra cama o lugar, o pregunte a limpieza cuál sigue.')}</p>`}</div>`;
  const sides = [['top', T('Parking side', 'Lado del estacionamiento')], ['bottom', T('Far side', 'Lado del fondo')], ['desk', T('Front desk end', 'Lado de la recepción')], ['pool', T('Pool end', 'Lado de la alberca')]];
  return `<div class="wrap lv">${header({ back: '#s' })}<div class="lvcol in"><p class="eye">${T('Front desk · room map', 'Recepción · mapa de cuartos')}</p>${card}
  <h2>${T('Or pick any room', 'O elija un cuarto')}</h2><div class="chips">${[1, 2, 3, 4].map(f => `<button class="chip" aria-pressed="${mapSel.f === f}" data-mapfloor="${f}">${T('Floor', 'Piso')} ${f}</button>`).join('')}</div>
  ${sides.map(([k, n]) => { const rs = roomNumbers().filter(x => x.floor === mapSel.f && slotOf(x.no).side === k); return rs.length ? `<p class="lvsub">${n}</p><div class="lvrooms">${rs.map(x => `<button class="chip ${st[x.no] === 'ooo' ? 'ooo' : ''}" aria-pressed="${mapSel.no === x.no}" data-maproom="${x.no}">${x.no}</button>`).join('')}</div>` : ''; }).join('')}
  <p class="note">${T('Dashed rooms are out of order. Sample wording until checked on site, room by room.', 'Los cuartos con línea punteada están fuera de servicio. Texto de ejemplo hasta revisarlo en el hotel.')}</p></div></div>`;
}
function vNightSummary() {
  const n = S.d.night; const nights = S.d.people.filter(isNight);
  const warn = nights.map(x => { const last = (S.d.imok || []).find(o => o.person_id === x.id); const mins = last ? Math.round((Date.now() - new Date(last.at)) / 60000) : null; return nightNow() && S.d.attendance?.[x.id] === 'in' && (mins == null || mins > 40) ? `${x.name}: no “I’m OK” for ${mins == null ? 'the whole shift' : mins + ' min'}. Call them.` : null; }).filter(Boolean);
  return `${warn.length ? `<div class="lock" style="margin-bottom:16px">${I('alert')}<div><b>${esc(warn[0])}</b><span>${nights.length ? 'Shelby is alerted too after 15 minutes.' : ''}</span></div></div>` : ''}
  <h2>Last night’s entry<span class="n">${n ? ago(n.saved_at) : 'none yet'}</span></h2>
  ${n ? `<div class="card"><div class="stats" style="margin:0"><div><b>${n.occupied ?? '—'}</b><span>Occupied</span></div><div><b>${n.arriving ?? '—'}</b><span>Arriving</span></div><div><b>${n.ooo ?? '—'}</b><span>Out of order</span></div></div>
   <p class="hint" style="margin-top:12px">${n.out?.length ? 'Out tomorrow: ' + n.out.map(id => esc(S.person(id)?.name || '')).join(', ') + '.' : 'No one out tomorrow.'} ${n.keys_needed != null ? `Keys ${n.keys_made ?? 0} of ${n.keys_needed}.` : ''} ${(n.low || []).length ? 'Low: ' + n.low.join(', ') + '.' : ''}</p>
   ${(n.extra_people?.[0]?.n || 0) > 0 ? `<div class="rosa" style="margin-top:12px"><div class="who">${I('spark')}Rosa suggests</div><p>Call in ${n.extra_people[0].n} extra housekeeper${n.extra_people[0].n > 1 ? 's' : ''} today?</p><p class="why">Overtime is checked before anyone is asked. Nothing is sent without your Yes.</p></div>` : ''}</div>` : '<div class="card" style="color:var(--muted)">The night auditor has not saved an entry yet.</div>'}`;
}
// ---------- start of shift: fit to work, can't come, extra clean ----------
const FIT_V = 'fit-v1';
let fitStep = 'main', sigDrawn = false;
function vFit(p) {
  const r = S.role(p.roles[0]); const es = L() === 'es';
  const base = es ? 'Caminar y estar de pie casi todo el turno, levantar hasta 25 libras y ayudar a huéspedes y compañeros.' : 'Walking and standing most of the shift, lifting up to 25 lb, and helping guests and coworkers.';
  const role = (es ? r?.work_text_es : r?.work_text_en) || '';
  const wrap = (inner) => `<div class="wrap narrow in">${header({ staff: true })}${inner}</div>`;
  const msg = (t1, t2, s1, s2) => wrap(`<h1>${T(t1, t2)}</h1><p class="sub">${T(s1, s2)}</p>`);
  if (S.d.fitToday === 'needs_help') return msg('Thank you', 'Gracias', 'Your manager will contact you privately. You do not need to give a reason.', 'Tu gerente te contactará en privado. No tienes que dar un motivo.');
  if (S.d.fitToday === 'absent') {
    if (S.d.absKind === 'medical') return msg('Thank you', 'Gracias', 'Your manager is told privately. No details are needed. Take care.', 'Tu gerente se entera en privado. No se piden detalles. Cuídate.');
    if (S.d.absKind === 'none') return msg('Recorded: not coming in today', 'Registrado: hoy no viene', 'Your rooms will be covered. This is an attendance record. Your next shift is still on. If this is a mistake, tell your manager.', 'Tus cuartos se cubrirán. Esto es un registro de asistencia. Tu próximo turno sigue en pie. Si es un error, avisa a tu gerente.');
    return msg('Management informed', 'Gerencia informada', 'Thank you for telling us ahead. Your manager has your message and your shift will be covered.', 'Gracias por avisar con tiempo. Tu gerente tiene tu mensaje y tu turno será cubierto.');
  }
  if (fitStep === 'absent') return wrap(`<h1>${T('Why can’t you come?', '¿Por qué no puedes venir?')}</h1><p class="sub">${T('Choose one.', 'Elige una opción.')}</p>
   <div class="stack"><button class="row" data-abs="medical">${I('shield')}<div class="tx"><b>${T('Medical', 'Médico')}</b><span>${T('Medical is private. No diagnosis is asked.', 'Lo médico es privado. No se pide diagnóstico.')}</span></div>${I('chev')}</button>
   <button class="row" data-fit="note">${I('users')}<div class="tx"><b>${T('I’m not coming in', 'No voy a venir')}</b></div>${I('chev')}</button></div>
   <div class="foot"><button class="btn" data-fit="main">${T('Back', 'Atrás')}</button></div>`);
  if (fitStep === 'note') return wrap(`<h1>${T('Tell your manager in your own words', 'Dile a tu gerente con tus palabras')}</h1>
   <form id="absForm"><textarea class="inp" name="note" placeholder="${T('Write here', 'Escribe aquí')}"></textarea><p class="hint">${T('You can leave this empty.', 'Puedes dejarlo vacío.')}</p>
   <div class="foot"><button class="btn pri" type="submit">${I('send')}${T('Send', 'Enviar')}</button><button class="btn" type="button" data-abs="nowords">${T('Send with no words', 'Enviar sin palabras')}</button></div></form>`);
  if (fitStep === 'noreason') return wrap(`<h1>${T('No reason given', 'Sin motivo')}</h1><p class="sub">${T('Your manager has your message. Without a reason, tomorrow is recorded as an attendance record under the attendance policy. You can still add a few words.', 'Tu gerente tiene tu mensaje. Sin motivo, mañana se registra como asistencia según la política. Aún puedes agregar unas palabras.')}</p><div class="foot"><button class="btn pri" data-fit="note">${T('Add a few words', 'Agregar unas palabras')}</button><button class="btn" data-abs="not_coming_ok">${T('Send as it is', 'Enviar así')}</button></div>`);
  return wrap(`<p class="eye">${S.today()}</p><h1>${T('Ready to work today?', '¿Todo listo para trabajar hoy?')}</h1><p class="sub">${T('Please confirm before you clock in.', 'Confirma antes de marcar entrada.')}</p>
   <div class="card"><b>${T('Your work today', 'Su trabajo hoy')}</b><p style="margin:8px 0 0">${base}${role ? ' ' + esc(role) : ''}</p></div>
   <div class="card" style="margin-top:12px"><b>${T('Safety shoes on', 'Zapatos de seguridad puestos')}</b><p style="margin:8px 0 0">${T('Closed-toe, non-slip shoes.', 'Zapatos cerrados y antiderrapantes.')}</p></div>
   <p class="sub" style="margin-top:16px">${T('By signing you say you are ready for this work today and wearing safety shoes.', 'Al firmar dice que está listo para este trabajo hoy y lleva zapatos de seguridad.')}</p>
   <canvas id="sig" width="600" height="160" style="width:100%;height:120px;border:1px dashed var(--line);border-radius:14px;touch-action:none;background:var(--panel)"></canvas>
   <div class="foot"><button class="btn pri big" data-fit="agree">${I('check')}${T('I agree · sign and clock in', 'Acepto · firmar y marcar entrada')}</button><button class="btn" data-fit="help">${T('Not today · I need help', 'Hoy no · necesito ayuda')}</button></div>
   <button class="btn" style="margin-top:8px" data-fit="absent">${T('I can’t come to work', 'No puedo venir a trabajar')}</button>`);
}
function initSig() {
  const cv = document.getElementById('sig'); if (!cv) return; sigDrawn = false; const g = cv.getContext('2d'); g.strokeStyle = '#E6E9EC'; g.lineWidth = 4; g.lineCap = 'round'; let on = false;
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.addEventListener('pointerdown', (e) => { on = true; const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (!on) return; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); sigDrawn = true; });
  cv.addEventListener('pointerup', () => { on = false; });
}
function vExtra() {
  const open = S.d.extra || []; const reasons = ['guest asked', 'smell or smoke', 'allergy', 'special guest'];
  return `<div class="wrap narrow in">${header({ back: '#s' })}<p class="eye">Front desk</p><h1>Room needs an extra clean</h1>
  <form id="extraForm" class="card"><label class="f" style="margin-top:0">Room</label><input class="inp" name="room" inputmode="numeric" placeholder="305"><label class="f">Why</label><div class="chips">${reasons.map((x, i) => `<label class="chip"><input type="radio" name="reason" value="${x}" ${i ? '' : 'checked'}> ${x[0].toUpperCase() + x.slice(1)}</label>`).join('')}</div>
  <p class="hint">${I('clock')}Housekeeping adds a 60-minute extra clean. The head housekeeper inspects it after.</p><div class="foot"><button class="btn pri" type="submit">Send to housekeeping</button></div></form>
  <h2>Open requests<span class="n">${open.length}</span></h2><div class="stack">${open.map(x => `<div class="row">${I('bed')}<div class="tx"><b>Room ${esc(x.room_no)}</b><span>${esc(x.reason)}</span></div>${S.isHk(me()) || isMgr(me()) ? `<button class="chip" data-extradone="${x.id}">Done</button>` : ''}</div>`).join('') || '<div class="card" style="color:var(--muted)">None open.</div>'}</div></div>`;
}
const paintPush = async () => { const el = document.getElementById('pushState'); if (!el) return; const st = await Cloud.pushState(); el.textContent = { on: 'On. Safety alerts reach this phone even when the app is closed.', off: 'Off. Tap to turn on safety alerts for a closed phone.', denied: 'Blocked in the phone settings. Allow notifications for this app.', unsupported: 'Open the app from its own address and add it to the home screen first.' }[st]; };
const accText = (t) => { const names = Object.fromEntries([...AREAS.flatMap(g => g[1]), ...HTASKS].map(x => [x[0], x[1]])); const m = t.match(/^Turned off (.+)$/); if (m) return `${names[m[1]] || m[1]} turned off`; const k = t.match(/^(\w+): (see|do)$/); if (k) return `${names[k[1]] || k[1]} set to ${k[2] === 'do' ? 'Do' : 'See'}`; const h = t.match(/^Hiring task on: (.+)$/); return h ? `${names[h[1]] || h[1]} turned on` : t; };
function vAccessHistory() {
  return `<div class="wrap narrow in">${header({ back: '#m/access' })}<h1>Access history</h1><p class="sub">Every change is dated and kept: who, what and when.</p>
  <div class="stack">${(S.d.history || []).map(h => `<div class="card"><b>${esc(S.person(h.who)?.name || 'Someone')}: ${esc(accText(h.text))}</b><span style="display:block;color:var(--muted);font-size:13px">${new Date(h.at).toLocaleString('en-US', { timeZone: S.d.hotel.tz, month: '2-digit', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' })} · by ${esc(S.person(h.by)?.name || 'Rosa')}</span></div>`).join('') || '<div class="card" style="color:var(--muted)">No changes yet.</div>'}</div></div>`;
}

function alertCard(a) {
  const t = S.d.tasks.find(x => x.id === a.task_id); const who = S.person(a.person_id); const to = S.person(a.to);
  const title = t ? esc(t.title_en) : 'Task';
  if (a.kind === 'sos') return `<div class="alert"><div class="who">${I('alert')}SOS</div><p>${esc(who?.name)} pressed SOS.</p><p class="why">${fmt(a.at)}. Call them now. If anyone is hurt, call 911.</p>${a.ack ? `<p style="margin:8px 0 0;font-weight:700">${esc(a.on_it || 'A manager')} is on it.</p>` : `<div class="foot"><button class="btn pri" data-ack="${a.id}">I’m on it</button></div>`}</div>`;
  if (a.kind === 'safety') return `<div class="alert"><div class="who">${I('alert')}Safety</div><p>${esc(a.why || '')}</p><p class="why">${fmt(a.at)}. Safety alerts always reach every manager.</p>${a.ack ? '' : `<div class="foot"><button class="btn pri" data-ack="${a.id}">I’m on it</button></div>`}</div>`;
  if (a.kind === 'needs-talk') return `<div class="alert done"><div class="who">${I('users')}Needs to talk</div><p>${esc(who?.name)} asked for help before work.</p><p class="why">${fmt(a.at)}. No reason was asked. Please contact them privately.</p>${a.ack ? '' : `<div class="foot"><button class="btn" data-ack="${a.id}">Contacted</button></div>`}</div>`;
  if (a.kind === 'absence') return `<div class="alert done"><div class="who">${I('users')}Out today</div><p>${esc(who?.name)}: ${a.label === 'medical' ? 'Medical (private)' : 'not coming in'}</p><p class="why">${fmt(a.at)}. Rosa’s protected-absence check is not switched on in this pilot. Do not write this up without checking with HR or counsel first.</p>${a.ack ? '' : `<div class="foot"><button class="btn" data-ack="${a.id}">Seen</button></div>`}</div>`;
  if (a.kind === 'room-fault' || a.kind === 'room-issue') return `<div class="alert done"><div class="who">${I('wrench')}Room problem</div><p>${esc(a.why || '')}</p><p class="why">${fmt(a.at)}. ${a.route === 'maintenance' ? 'Sent to maintenance, who are on site.' : 'Maintenance is not on site, so management is told.'}</p>${a.ack ? '' : `<div class="foot"><button class="btn pri" data-ack="${a.id}">I’ll handle it</button></div>`}</div>`;
  if (a.kind === 'ask') return `<div class="alert done"><div class="who">${I('spark')}Missing procedure</div><p>“${esc(a.q)}”</p><p class="why">${esc(who?.name)} asked Rosa and it isn’t in the hotel’s procedures yet. ${fmt(a.at)}.</p>${a.ack ? '' : `<div class="foot"><button class="btn" data-ack="${a.id}">Noted</button></div>`}</div>`;
  if (a.kind === 'offer') { const c = S.cand(a.cand_id); return `<div class="alert done"><div class="who">${I('doc')}Offer to approve</div><p>${esc(c?.name)}</p><p class="why">${esc(who?.name)} wants to make an offer. Offers always come to you.</p>${a.ack ? '' : `<div class="foot"><a class="btn pri" href="#h/cand/${a.cand_id}">Read and approve</a></div>`}</div>`; }
  const done = a.kind === 'done';
  const head = done ? 'Done' : a.kind === 'missed-crit' ? 'Critical · missed' : 'High · missed';
  const chain = (a.chain || []).map(c => `${esc(S.person(c.who)?.name)} (${esc(c.why)}${c.after ? `, +${c.after} min` : ''})`).join(' → ');
  return `<div class="alert ${done ? 'done' : ''}"><div class="who">${I(done ? 'check' : 'alert')}${head}</div>
   <p>${title}</p><p class="why">${esc(who?.name)} · ${fmt(a.at)}${to ? ` · sent to ${esc(to.name)} (${esc(a.why)})` : ''}</p>
   ${chain ? `<p class="why" style="font-size:13px">Route: ${chain}</p>` : ''}
   ${a.ack ? '' : `<div class="foot"><button class="btn ${done ? '' : 'pri'}" data-ack="${a.id}">${done ? 'Seen' : 'I’ll handle it'}</button></div>`}</div>`;
}

function vAlerts() {
  return `<div class="wrap narrow in">${header({ back: '#m' })}<p class="eye">Decision Center</p><h1>Alerts</h1><p class="sub">Every alert goes to the task owner, then the backup, then the property lead.</p>
  ${inCloud() ? `<div class="lock" style="margin-bottom:16px">${I('alert')}<div><b>Alerts reach a closed phone only after you turn them on</b><span>Use “Alerts on this phone” on the home screen. Until then, alerts show when the app is open.</span></div></div>` : ''}
  <div class="stack">${S.d.alerts.map(alertCard).join('') || '<div class="card" style="color:var(--muted)">No alerts yet. Try a staff shift and tap “End my shift” with a task left.</div>'}</div></div>`;
}

function vRoles() {
  return `<div class="wrap narrow in">${header({ back: '#m' })}<p class="eye">Team</p><h1>Roles and tasks</h1><p class="sub">Staff see a change as soon as you save it. Safety tasks stay at Critical.</p>
  <div class="stack">${S.d.roles.map(r => { const l = S.roleLoad(r.id); const n = S.d.people.filter(p => p.roles.includes(r.id)).length;
    return `<a class="row" href="#m/role/${r.id}">${I(r.icon || 'users')}<div class="tx"><b>${esc(r.name_en)}</b><span>${esc(r.name_es || '')}${r.team ? ' · ' + esc(r.team) : ''}${r.shift ? ' · ' + esc(r.shift) : ''}</span></div><div class="meta"><b>${n} · ${l.count}</b>${l.crit} critical</div>${I('chev')}</a>`; }).join('')}
  <a class="row new" href="#m/role/new">${I('plus')}<div class="tx"><b>Add a role</b><span>Any job at the hotel. Safety basics come in already set</span></div></a></div></div>`;
}

const ICONS = ['bed', 'bell', 'moon', 'wrench', 'shirt', 'coffee', 'brief', 'van', 'users', 'shield'];
const TEAMS = ['Housekeeping', 'Front office', 'Maintenance', 'Food and beverage', 'Transport', 'Management', 'Sales'];
const TEMPLATES = [
  ['Shuttle driver', 'Chofer del shuttle', 'Transport', 'van', [['Pre-trip van check: tires, lights, brakes', 'Revise el van: llantas, luces, frenos', 'start', 'crit', 'photo'], ['Seat belts on, count passengers', 'Cinturones puestos, cuente pasajeros', 'during', 'crit', 'count'], ['Fuel above half at end of shift', 'Gasolina arriba de la mitad', 'end', 'high', 'photo']]],
  ['Breakfast attendant', 'Desayuno', 'Food and beverage', 'coffee', [['Food temperature log: cooler and hot line', 'Registro de temperatura: refrigerador y línea caliente', 'start', 'crit', 'count'], ['Set up the breakfast area', 'Prepare el área de desayuno', 'start', 'high', 'checklist'], ['Wipe and restock at close', 'Limpie y reponga al cerrar', 'end', 'high', 'photo']]],
  ['Laundry attendant', 'Lavandería', 'Housekeeping', 'shirt', [['Chemical dispenser check with gloves', 'Revise el dosificador de químicos con guantes', 'start', 'crit', 'tick'], ['Fold and stock linen par', 'Doble y surta los blancos', 'during', 'high', 'count'], ['Clean lint traps', 'Limpie los filtros de pelusa', 'end', 'crit', 'tick']]],
  ['Night auditor', 'Auditor nocturno', 'Front office', 'moon', [['Upload tonight’s PEP reports', 'Suba los reportes de PEP', 'during', 'high', 'tick'], ['Hourly walk: I am OK', 'Ronda cada hora: estoy bien', 'during', 'high', 'tick'], ['Keys and packets for morning arrivals', 'Llaves y paquetes para las llegadas', 'end', 'high', 'count']]],
];

function vRole(id) {
  const isNew = id === 'new';
  const r = isNew ? { name_en: '', name_es: '', team: 'Housekeeping', icon: 'users', shift: '', backup_person_id: '' } : S.role(id);
  if (!r) return vRoles();
  const tasks = isNew ? [] : S.tasksForRole(r.id);
  const load = isNew ? null : S.roleLoad(r.id);
  const shiftMin = 480; const pct = load ? Math.min(100, Math.round(load.minutes / shiftMin * 100)) : 0;
  return `<div class="wrap narrow in">${header({ back: '#m/roles' })}<p class="eye">${isNew ? 'New role' : 'Role'}</p><h1>${isNew ? 'Add a role' : esc(r.name_en)}</h1>
  ${isNew ? `<p class="sub">Start from a template or blank. Every role gets the safety basics.</p><h2>Start from</h2><div class="chips">${TEMPLATES.map((t, i) => `<button class="chip" data-tpl="${i}">${I(t[3])}${esc(t[0])}</button>`).join('')}</div>` : ''}
  <form id="roleForm" class="card" style="margin-top:16px">
   <label class="f" style="margin-top:0">Role name</label>
   <div class="two"><input class="inp" name="name_en" required placeholder="English" value="${esc(r.name_en)}"><input class="inp" name="name_es" placeholder="Español" value="${esc(r.name_es)}"></div>
   <p class="hint">${I('globe')}Spanish shows to Spanish speakers. Left blank, they see English.</p>
   <label class="f">Team</label><div class="chips" data-group="team">${TEAMS.map(x => `<button type="button" class="chip" aria-pressed="${r.team === x}" data-val="${esc(x)}">${esc(x)}</button>`).join('')}</div>
   <label class="f">Icon</label><div class="chips" data-group="icon">${ICONS.map(x => `<button type="button" class="chip" aria-pressed="${r.icon === x}" data-val="${x}" aria-label="${x}">${I(x)}</button>`).join('')}</div>
   <label class="f">Shift</label><input class="inp" name="shift" placeholder="7:00 AM–3:30 PM" value="${esc(r.shift)}">
   ${inCloud() ? `<label class="f">What the work involves (shown before clock-in)</label><textarea class="inp" name="work_text_en" placeholder="Lifting laundry bags up to 40 lb, long walks, stairs">${esc(r.work_text_en || '')}</textarea><input class="inp" style="margin-top:8px" name="work_text_es" placeholder="Español" value="${esc(r.work_text_es || '')}">` : ''}
   <label class="f">Backup if the owner doesn’t answer</label>
   <select class="inp" name="backup_person_id"><option value="">Property lead (${esc(S.lead()?.name)})</option>${S.d.people.map(p => `<option value="${p.id}" ${r.backup_person_id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
   <div class="foot"><button class="btn pri" type="submit">${isNew ? 'Create role' : 'Save role'}</button></div>
  </form>
  ${isNew ? '' : `
  <div class="card" style="margin-top:16px"><b>${Math.floor(load.minutes / 60)} h ${load.minutes % 60} min of task time in an 8 h shift</b><div class="meter ${pct > 85 ? 'over' : ''}"><i style="width:${pct}%"></i></div>
   <p class="hint">${pct > 85 ? I('alert') + 'Rosa: this is more than 85% of the shift. Move something to Normal or another role.' : I('check') + 'Fits the shift.'}${load.crit > 5 ? ' Rosa: more than 5 Critical tasks. Keep Critical for what truly can’t wait.' : ''}</p></div>
  ${['crit', 'high', 'norm'].map(k => { const g = tasks.filter(t => t.importance === k); return `<h2>${lvl(k)}<span class="n">${g.length} task${g.length === 1 ? '' : 's'}</span></h2><div class="stack">${g.map(t => `<a class="row ${k === 'crit' ? 'crit' : ''}" href="#m/task/${t.id}"><div class="tx"><b>${esc(t.title_en)}</b><span>${esc(WHEN[t.when].en)}${t.target_min ? ` · ${t.target_min} min` : ''} · ${t.steps.length} step${t.steps.length === 1 ? '' : 's'}${t.locked ? ` · Locked: ${esc(t.locked)}` : ''}${t.owner_person_id ? ` · Owner: ${esc(S.person(t.owner_person_id)?.name)}` : ''}</span></div>${I('chev')}</a>`).join('') || `<div class="card" style="color:var(--muted);font-size:15px">None</div>`}</div>`; }).join('')}
  <a class="row new" style="margin-top:16px" href="#m/task/new/${r.id}">${I('plus')}<div class="tx"><b>Add a task</b><span>Steps, proof and how important it is</span></div></a>
  <div class="foot"><button class="btn" data-copyrole="${r.id}">${I('doc')}Make your own copy</button><button class="btn red" data-delrole="${r.id}">Delete role</button></div>`}
  </div>`;
}

function blankTask(target) { const one = (target || '').startsWith('@'); return { role_id: one ? null : target, person_id: one ? target.slice(1) : null, title_en: '', title_es: '', when: 'start', importance: 'high', target_min: 10, owner_person_id: null, steps: [{ id: 's_' + Date.now(), type: 'tick', label_en: '', label_es: '' }], published: true }; }
let draft = null;

const WINDOWS = [['Any time', null, null], ['Day 9 AM–4 PM', 540, 960], ['Morning 7 AM–3 PM', 420, 900], ['Afternoon 3–11 PM', 900, 1380], ['Night 11 PM–7 AM', 1380, 420]];
const barTask = (t) => !S.d.hotel.bar_open && /\b(bar|bartend\w*|liquor|alcohol|cocktails?|wine|beer)\b/i.test((t.title_en || '') + ' ' + (S.role(t.role_id)?.name_en || ''));
const callOutside = (t) => /\b(call|calls|calling|marketing|sales)\b/i.test(t.title_en || '') && (t.window_from == null || t.window_to == null || t.window_from < 540 || t.window_to > 960 || t.window_from > t.window_to);
function vTask(id, roleId) {
  if (!draft || draft._for !== (id + (roleId || ''))) {
    const base = id === 'new' ? blankTask(roleId) : S.d.tasks.find(t => t.id === id);
    if (!base) return vRoles();
    draft = JSON.parse(JSON.stringify(base)); draft._for = id + (roleId || '');
  }
  const t = draft; const r = S.role(t.role_id); const who = t.person_id ? S.person(t.person_id) : null;
  const lock = t.basic ? 'Safety basics' : lockFor(t.title_en + ' ' + t.steps.map(s => s.label_en).join(' '));
  const homeRole = r || S.role(t._role) || S.role(who?.roles[0]);
  const back = who ? '#m/person/' + who.id : (r ? '#m/role/' + r.id : '#m/roles');
  const holders = r ? S.d.people.filter(p => p.roles.includes(r.id)) : [];
  return `<div class="wrap narrow in">${header({ back })}<p class="eye">${esc(who ? who.name : (r?.name_en || ''))} · ${id === 'new' ? 'New task' : 'Task'}</p><h1>${id === 'new' ? 'Add a task' : esc(t.title_en || 'Task')}</h1><p class="sub">Pictures first, very few words. One step per screen for staff.</p>
  ${t.basic ? '' : `<div class="card" style="margin-bottom:16px"><label class="f" style="margin-top:0">Who gets it</label>
   <div class="chips"><button class="chip" aria-pressed="${!who}" data-who="role">${I('users')}Whole role${homeRole ? ': ' + esc(homeRole.name_en) : ''}</button><button class="chip" aria-pressed="${!!who}" data-who="one">${I('people')}One person</button></div>
   ${who ? `${assignSelect('style="margin-top:8px" data-f="person_id" aria-label="Person"', t.person_id, { raw: true })}
   <p class="hint">${I('eye')}Only ${esc(who.name)} sees this task, in their own wizard. Others on the same role don’t.</p>`
   : `<p class="hint">${I('users')}${homeRole ? `Everyone with ${esc(homeRole.name_en)}${holders.length ? ` (${holders.map(p => esc(p.name)).join(', ')})` : ''} gets it in their wizard.` : 'Pick a role first.'}</p>`}</div>`}
  <div class="card">
   <label class="f" style="margin-top:0">Task</label>
   <div class="two"><input class="inp" data-f="title_en" placeholder="English" value="${esc(t.title_en)}" ${t.basic ? 'disabled' : ''}><input class="inp" data-f="title_es" placeholder="Español" value="${esc(t.title_es)}" ${t.basic ? 'disabled' : ''}></div>
   <label class="f">When</label><div class="chips">${Object.keys(WHEN).map(k => `<button class="chip" aria-pressed="${t.when === k}" data-set="when" data-val="${k}">${WHEN[k].en}</button>`).join('')}</div>
   <label class="f">Target time</label><div class="chips">${[2, 5, 10, 15, 30, 60].map(m => `<button class="chip" aria-pressed="${+t.target_min === m}" data-set="target_min" data-val="${m}">${m} min</button>`).join('')}</div>
   <p class="hint">${I('clock')}For planning and coaching only. Never changes pay, and never counts down at staff.</p>
   <label class="f">Time window</label><div class="chips">${WINDOWS.map(([n, a, b]) => `<button class="chip" aria-pressed="${(t.window_from ?? null) === a && (t.window_to ?? null) === b}" data-win="${a ?? ''}|${b ?? ''}">${n}</button>`).join('')}</div>
   <label class="f">Days</label><div class="chips"><button class="chip" aria-pressed="${!(t.days && t.days.length)}" data-days="all">Every day</button><button class="chip" aria-pressed="${(t.days || []).join() === '1,2,3,4,5'}" data-days="wk">Weekdays only</button></div>
   ${barTask(t) ? `<div class="lock" style="margin-top:16px">${I('lock')}<div><b>The bar is closed</b><span>Bar tasks are switched off for this hotel.</span></div></div>` : ''}
   ${callOutside(t) ? `<div class="rosa" style="margin-top:16px"><div class="who">${I('spark')}Rosa suggests</div><p>Sales and marketing calls only between 9 AM and 4 PM.</p><p class="why">Most offices are closed at night, so a call task at night wastes the shift. Rosa never raises a task outside its window.</p><div class="foot" style="margin-top:12px"><button class="btn pri" data-win="540|1020">Yes, 9 AM to 5 PM</button></div></div>` : ''}
   <label class="f">Task owner (gets the result and the alerts)</label>
   <select class="inp" data-f="owner_person_id"><option value="">No owner: backup, then property lead</option>${S.d.people.map(p => `<option value="${p.id}" ${t.owner_person_id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
   <p class="hint">${I('send')}Route: ${S.routeChain(t).map(c => `${esc(S.person(c.who)?.name)} (${esc(c.why)})`).join(' → ')}</p>
  </div>
  <h2>How important is it?</h2>
  ${lock ? `<div class="lock">${I('lock')}<div><b>Locked at Critical: ${esc(lock)}</b><span>Safety, food safety and the law can’t be lowered.</span></div></div><div style="height:8px"></div>` : ''}
  <div class="stack">${['crit', 'high', 'norm'].map(k => `<button class="imp" aria-pressed="${(lock ? 'crit' : t.importance) === k}" data-set="importance" data-val="${k}" ${lock && k !== 'crit' ? 'disabled' : ''}><span class="rad"></span><div class="tx"><b>${I(LV[k])}${IMPORTANCE[k].en}</b><p>${IMP_HELP[k]}</p></div></button>`).join('')}</div>
  <h2>Steps<span class="n">${t.steps.length}</span></h2>
  <div class="stack">${t.steps.map((s, i) => `<div class="stepcard"><div class="top">Step ${i + 1}<select class="inp" style="min-height:40px;width:auto;font-size:15px;margin-left:8px" data-step="${i}" data-sf="type">${Object.keys(STEP_TYPES).map(k => `<option value="${k}" ${s.type === k ? 'selected' : ''}>${STEP_TYPES[k].en}</option>`).join('')}</select>${t.steps.length > 1 && !t.basic ? `<button class="iconbtn" data-delstep="${i}" aria-label="Remove step">${I('plus')}</button>` : ''}</div>
     <div class="two"><input class="inp" data-step="${i}" data-sf="label_en" placeholder="What to do (English)" value="${esc(s.label_en)}"><input class="inp" data-step="${i}" data-sf="label_es" placeholder="Qué hacer (Español)" value="${esc(s.label_es)}"></div>
     ${s.type === 'checklist' || s.type === 'choose' ? `<input class="inp" data-step="${i}" data-sf="${s.type === 'checklist' ? 'items' : 'options'}" placeholder="${s.type === 'checklist' ? 'Items, comma separated' : 'Choices, comma separated'} (English)" value="${esc((s.items_en || s.options_en || []).join(', '))}"><input class="inp" data-step="${i}" data-sf="${s.type === 'checklist' ? 'items' : 'options'}_es" placeholder="Español, separados por coma" value="${esc((s.items_es || s.options_es || []).join(', '))}">` : ''}
   </div>`).join('')}
   ${t.basic ? '' : `<button class="row new" data-addstep>${I('plus')}<div class="tx"><b>Add a step</b><span>Photo, tick, count, checklist, choose one, note, read and confirm</span></div></button>`}</div>
  <div class="foot">${id !== 'new' && !t.basic ? `<button class="btn red" data-deltask="${t.id}">Delete</button>` : ''}<button class="btn pri" data-savetask>${id === 'new' ? 'Publish task' : 'Save and publish'}</button></div>
  <p class="note">Staff tap “I read it” on a changed task before starting it.</p></div>`;
}

function vPeople() {
  return `<div class="wrap narrow in">${header({ back: '#m' })}<p class="eye">Team</p><h1>People</h1><p class="sub">Give anyone any role. A GM can hold front desk tasks; anyone can hold Hiring.</p>
  <div class="stack">${S.d.people.map(p => `<a class="row" href="#m/person/${p.id}">${I(isMgr(p) ? 'brief' : 'users')}<div class="tx"><b>${esc(p.name)}${p.lead ? ' · Property lead' : ''}</b><span>${p.roles.map(r => esc(S.role(r)?.name_en || '')).join(', ') || 'No role yet'} · ${p.lang === 'es' ? 'Español' : 'English'}</span></div>${I('chev')}</a>`).join('')}
  <a class="row new" href="#m/person/new">${I('plus')}<div class="tx"><b>Add a person</b></div></a></div></div>`;
}

const hhmmIn = (m) => m == null ? '' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const toMin = (v) => { const m = /^(\d{2}):(\d{2})$/.exec(v || ''); return m ? +m[1] * 60 + +m[2] : null; };
const hlabel = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
const DAYN = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const workText = (w) => w && w.from != null && w.to != null ? `${(w.days || []).length === 7 || !(w.days || []).length ? 'Every day' : (w.days || []).map(d => DAYN[d]).join(' ')} · ${hlabel(w.from)}–${hlabel(w.to)}` : '';
const contactOf = (id) => (S.d.contacts || []).find(c => c.person_id === id) || {};
function vPerson(id) {
  const p = id === 'new' ? { name: '', lang: 'en', roles: [], lead: false } : S.person(id);
  if (!p) return vPeople();
  return `<div class="wrap narrow in">${header({ back: '#m/people' })}<p class="eye">Person</p><h1>${id === 'new' ? 'Add a person' : esc(p.name)}</h1>
  <form id="personForm" class="card">
   <label class="f" style="margin-top:0">Name</label><input class="inp" name="name" required value="${esc(p.name)}">
   <label class="f">Language</label><div class="chips" data-group="lang">${[['en', 'English'], ['es', 'Español']].map(([k, n]) => `<button type="button" class="chip" aria-pressed="${p.lang === k}" data-val="${k}">${n}</button>`).join('')}</div>
   <label class="f">Roles (any number)</label><div class="chips" data-group="roles" data-multi>${S.d.roles.map(r => `<button type="button" class="chip" aria-pressed="${p.roles.includes(r.id)}" data-val="${r.id}">${I(r.icon || 'users')}${esc(r.name_en)}</button>`).join('')}</div>
   <label class="f">Working days</label><div class="chips" data-group="days" data-multi>${[[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [7, 'Sun']].map(([k, n]) => `<button type="button" class="chip" aria-pressed="${(p.work?.days || []).includes(k)}" data-val="${k}">${n}</button>`).join('')}</div>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div><label class="f">Starts</label><input class="inp" type="time" name="wfrom" value="${hhmmIn(p.work?.from)}"></div><div><label class="f">Ends</label><input class="inp" type="time" name="wto" value="${hhmmIn(p.work?.to)}"></div></div>
   <p class="hint">${I('clock')}Optional. Rosa uses it to see who should be here now and whether a team is short.</p>
   ${canSee('people') ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0 12px"><div><label class="f">Phone</label><input class="inp" name="phone" type="tel" maxlength="40" autocomplete="off" value="${esc(contactOf(id).phone || '')}"></div><div><label class="f">Email</label><input class="inp" name="email" type="email" maxlength="160" autocomplete="off" value="${esc(contactOf(id).email || '')}"></div></div>` : ''}
   <label class="f">Property lead</label><div class="chips" data-group="lead">${[['1', 'Yes, runs the property'], ['', 'No']].map(([k, n]) => `<button type="button" class="chip" aria-pressed="${!!p.lead === !!k}" data-val="${k}">${n}</button>`).join('')}</div>
   <p class="hint">${I('send')}Anything with no owner goes to the property lead. At a one-person property, that is everything.</p>
   <div class="foot"><button class="btn pri" type="submit">Save</button></div>
  </form>
  ${id === 'new' ? '' : (() => { const own = S.d.tasks.filter(t => t.person_id === p.id).sort((a, b) => IMPORTANCE[a.importance].order - IMPORTANCE[b.importance].order);
    const fromRoles = S.tasksFor(p.id).filter(t => t.person_id !== p.id).length;
    return `<h2>Just for ${esc(p.name)}<span class="n">${own.length} task${own.length === 1 ? '' : 's'}</span></h2>
    <div class="stack">${own.map(t => `<a class="row ${t.importance === 'crit' ? 'crit' : ''}" href="#m/task/${t.id}"><div class="tx"><b>${esc(t.title_en)}</b><span>${esc(IMPORTANCE[t.importance].en)} · ${esc(WHEN[t.when].en)}${t.target_min ? ` · ${t.target_min} min` : ''}${t.locked ? ` · Locked: ${esc(t.locked)}` : ''}</span></div>${I('chev')}</a>`).join('') || `<div class="card" style="color:var(--muted);font-size:15px">None yet. ${esc(p.name)} gets ${fromRoles} task${fromRoles === 1 ? '' : 's'} from their roles.</div>`}
    <a class="row new" href="#m/task/new/@${p.id}">${I('plus')}<div class="tx"><b>Add a task for ${esc(p.name)}</b><span>Only ${esc(p.name)} sees it. Shows in their wizard at once</span></div></a></div>`; })()}</div>`;
}

function vSettings() {
  return `<div class="wrap narrow in">${header({ back: '#m' })}<p class="eye">Settings</p><h1>Settings and data</h1>
  ${inCloud() ? `<form id="setForm" class="card"><label class="f" style="margin-top:0">Hotel name</label><input class="inp" name="name" value="${esc(S.d.hotel.name)}"><label class="f">Front desk phone</label><input class="inp" name="phone" inputmode="tel" value="${esc(S.d.hotel.profile?.phone || '')}" placeholder="(210) 555-0100"><label class="f">Address</label><input class="inp" name="address" value="${esc(S.d.hotel.profile?.address || '')}"><div class="foot"><button class="btn pri" type="submit">Save</button></div></form>
  ${inCloud() ? `<h2>Room rotation</h2><form id="rotForm" class="card"><p style="margin:0 0 4px;color:var(--muted);font-size:14px">Rosa suggests the ready room that has rested longest. The desk can always pick any room. Accessible rooms are offered only under Accessible, and a blocked room is never offered.</p><label class="row" style="margin-top:8px;cursor:pointer"><div class="tx"><b>Rotate rooms</b><span>Suggest the room rested longest</span></div><input type="checkbox" name="on" ${rotCfg().on ? 'checked' : ''}></label><label class="row" style="margin-top:8px;cursor:pointer"><div class="tx"><b>Fill floor by floor on slow nights</b><span>Start floor this week: ${startFloor()}. It moves up one floor each Monday.</span></div><input type="checkbox" name="fill" ${rotCfg().fill ? 'checked' : ''}></label><p style="margin:12px 0 0;color:var(--muted);font-size:14px">${rotIdle().length ? `Not given for ${ROT_IDLE_DAYS} days or more: ${rotIdle().join(', ')}. Have maintenance run A/C, taps and the bed.` : `No room has sat unused for ${ROT_IDLE_DAYS} days.`}</p><div class="foot"><button class="btn pri" type="submit">Save</button></div></form>` : ''}
  ${inCloud() ? `<h2>Who gets SOS</h2><form id="sosForm" class="card"><p style="margin:0 0 4px;color:var(--muted);font-size:14px">Shelby always gets every SOS. Choose who else is called at the same moment.</p><label class="f">Send to</label><select class="inp" name="mode" ${S.d.me?.owner ? '' : 'disabled'}><option value="clocked_in" ${S.d.hotel.sos_mode !== 'all_managers' ? 'selected' : ''}>Managers who are clocked in</option><option value="all_managers" ${S.d.hotel.sos_mode === 'all_managers' ? 'selected' : ''}>All managers, clocked in or not</option></select>${S.d.people.filter(mgrAny).map(x => `<label class="row" style="margin-top:8px;cursor:pointer"><div class="tx"><b>${esc(x.name)}</b><span>${x.owner ? 'Always receives SOS' : 'Receives SOS'}</span></div><input type="checkbox" name="on_${esc(x.id)}" ${x.owner || !x.sos_off ? 'checked' : ''} ${x.owner || !S.d.me?.owner ? 'disabled' : ''} style="width:24px;height:24px"></label>`).join('')}${S.d.me?.owner ? '<div class="foot"><button class="btn pri" type="submit">Save</button></div>' : ''}</form>` : ''}
  ${inCloud() ? `<h2>Facts Rosa may use</h2><form id="factsForm" class="card"><p style="margin:0 0 4px;color:var(--muted);font-size:14px">Rosa writes posts only about what you confirm here. “Free” is allowed only where you pick Free. Rosa never promises safety.</p>${FACTS.map(([k, n]) => `<label class="f">${n}</label><select class="inp" name="f_${k}"><option value="">Not confirmed</option><option value="yes" ${S.d.hotel.profile?.facts?.[k] === 'yes' ? 'selected' : ''}>Yes, we have it</option><option value="free" ${S.d.hotel.profile?.facts?.[k] === 'free' ? 'selected' : ''}>Yes, and it is free</option></select>`).join('')}<div class="foot"><button class="btn pri" type="submit">Save facts</button></div></form>` : ''}
  <h2>Rooms<span class="n">${(S.d.rooms || []).length}</span></h2><div class="card"><p style="margin:0 0 12px;color:var(--muted);font-size:15px">${[...new Set((S.d.rooms || []).map(r => r.floor))].sort().map(f => `Floor ${f}: ${(S.d.rooms || []).filter(r => r.floor === f).length}`).join(' · ') || 'No rooms yet'}. Rooms that are not on this list are refused everywhere.</p>
   <form id="roomsAddForm"><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px"><div><label class="f" style="margin-top:0">Floor</label><input class="inp" name="floor" type="number" inputmode="numeric" min="1" max="60" required></div><div><label class="f" style="margin-top:0">First room</label><input class="inp" name="from" type="number" inputmode="numeric" required></div><div><label class="f" style="margin-top:0">Last room</label><input class="inp" name="to" type="number" inputmode="numeric" required></div></div><label class="f">Skip these numbers (optional)</label><input class="inp" name="skip" placeholder="213, 206"><div class="foot"><button class="btn" type="submit">Add these rooms</button></div></form></div>` : `<form id="hotelForm" class="card"><label class="f" style="margin-top:0">Hotel name</label><input class="inp" name="name" value="${esc(S.d.hotel.name)}"><div class="foot"><button class="btn pri" type="submit">Save</button></div></form>`}
  ${S.d.me?.owner || !inCloud() ? paceForm() : ''}
  ${inCloud() ? `<h2>Hours</h2><div class="card"><b>Restaurant</b><span style="display:block;color:var(--muted);font-size:15px;margin:4px 0 12px">6:00–10:00 AM and 5:00–9:00 PM</span><b>Bar</b><span style="display:block;color:var(--muted);font-size:15px;margin-top:4px">${S.d.hotel.bar_open ? 'Open' : 'Closed. Bar tasks are switched off for this hotel.'}</span></div>` : ''}
  ${inCloud() ? '' : `  <h2>Copy the setup to another device</h2>
  <div class="card"><p style="margin:0 0 16px;color:var(--muted);font-size:15px">Copy the setup code, send it to the other device, and paste it there. It holds roles, tasks, people and alerts.</p>
   <div class="foot" style="margin-top:0"><button class="btn" data-act="copyexport">${I('doc')}Copy setup code</button></div>
   <label class="f">Paste a setup code</label><textarea class="inp" id="importBox" placeholder="Paste here"></textarea>
   <div class="foot"><button class="btn" data-act="import">Load setup</button></div></div>
  <h2>Start over</h2><div class="card"><div class="foot" style="margin-top:0"><button class="btn red" data-act="reset">Reset to sample hotel</button></div></div>`}
  <h2>Change history</h2><div class="card">${S.d.log.slice(0, 12).map(l => `<div style="font-size:13px;color:var(--muted);padding:4px 0">${fmt(l.at)} · ${esc(l.kind)}: ${esc(l.what)}</div>`).join('') || '<span style="color:var(--muted)">No changes yet.</span>'}</div></div>`;
}

function vPractice() {
  return `<div class="wrap narrow in">${header({ back: '#m' })}<p class="eye">Practice mode</p><h1>See it as staff will</h1><p class="sub">Orange screen. Nothing is saved and no alerts go out.</p>
  <div class="people">${S.d.people.filter(p => !p.lead).map(p => `<button data-practice="${p.id}">${I(S.role(p.roles[0])?.icon || 'users')}<b>${esc(p.name)}</b><span>${p.roles.map(r => esc(S.role(r)?.name_en || '')).join(', ')}</span></button>`).join('')}</div></div>`;
}

// ---------- staff ----------
function vStaffHome() {
  const p = me(); const today = S.today();
  if (inCloud() && !sess.practice && !p.owner && S.d.fitToday !== 'agreed') return vFit(p);
  if (!sess.practice && sess.tipDay !== today) { const tip = S.tipFor(p.id); if (tip) return vTip(tip); }
  const tasks = S.tasksFor(p.id);
  const doneN = tasks.filter(t => sess.practice ? sess.pdone?.includes(t.id) : S.runFor(t.id, p.id)?.status === 'done').length;
  const next = tasks.find(t => !(sess.practice ? sess.pdone?.includes(t.id) : S.runFor(t.id, p.id)));
  if (!inCloud() && !sess.practice && S.isHk(p) && S.d.plan?.day !== today) sampleRooms(p);
  const clock = !sess.practice && inCloud() ? vClockCard() : ''; const clockFirst = clock.includes('data-punch="in"'); // clock in before anything else
  const roomCard = sess.practice ? '' : vNextRoom(p); const rs = myRooms(p);
  return `<div class="wrap narrow lv">${header({ staff: true })}<div class="lvcol in">
  <div class="prog"><i style="width:${tasks.length ? Math.round(doneN / tasks.length * 100) : 0}%"></i></div>
  ${inCloud() ? mySosCard() : ''}${sess.practice ? '' : msgCard() + (inCloud() ? photoAsk(S.d.punches) : '')}${assignCard()}
  <p class="eye">${T('Today', 'Hoy')} · ${doneN} / ${tasks.length}</p>
  <h1>${T('Hi', 'Hola')}, ${esc(p.name)}.</h1>
  ${clockFirst ? clock + '<div style="height:12px"></div>' : ''}${roomCard}${roomCard ? '<div style="height:12px"></div>' : ''}
  ${!sess.practice && isDesk(p) ? `<a class="lvcard row" href="#s/map" style="margin-bottom:12px">${I('key')}<div class="tx"><b>${T('Find a room for a guest', 'Buscar cuarto para un huésped')}</b><span>${T('Pick the bed and the place, then show the way', 'Elija la cama y el lugar, y muestre el camino')}</span></div>${I('chev')}</a>` : ''}
  ${next ? `<button class="btn ${roomCard ? '' : 'pri'} big" data-start="${next.id}">${I('chev')}${T('Start', 'Empezar')}: ${esc(tt(next, 'title'))}</button>` : `<div class="rosa"><div class="who">${I('check')}${tasks.length ? T('All done', 'Todo listo') : T('No tasks set', 'Sin tareas')}</div><p>${tasks.length ? T('Every task is done. Thank you.', 'Todas las tareas están listas. Gracias.') : T('No tasks are set for you today. Use the cards below, or ask your manager.', 'No hay tareas para usted hoy. Use las tarjetas de abajo o pregunte a su gerente.')}</p></div>`}
  ${!sess.practice && isDesk(p) ? etaCard() : ''}
  ${!sess.practice && isDesk(p) ? vBefore(p) + vOpenIssuesCard(p) : ''}
  ${!sess.practice && isNight(p) ? vImOk(p) : ''}
  ${!sess.practice && inCloud() && S.isHk(p) ? `<a class="row" href="#s/path" style="margin-top:16px">${I('list')}<div class="tx"><b>${T('Your room path', 'Tu ruta del cuarto')}</b><span>${T('7 stops, with audio', '7 pasos, con audio')}</span></div>${I('chev')}</a>` : ''}
  ${clockFirst ? '' : clock}
  ${!sess.practice && inCloud() ? vRoleCards(p) + vRoleCards2(p) : ''}
  ${!sess.practice ? vClipCard(p) : ''}
  <a class="row" href="#s/ask" style="margin-top:16px">${I('spark')}<div class="tx"><b>${T('Ask Rosa how', 'Pregunte a Rosa cómo')}</b><span>${T('Answers from this hotel’s procedures', 'Respuestas de los procedimientos del hotel')}</span></div>${I('chev')}</a>
  ${rs.length ? `<h2>${I('bed')}${T('My rooms today', 'Mis cuartos hoy')}<span class="n">${rs.length}</span></h2><div class="card" style="padding:8px 20px">${rs.map(r => { const st = rstat(r), go = ['dirty', 'cleaning'].includes(st) && !sess.practice; return `<div class="line" style="padding:12px 0"><div class="tx"><b>${r.no}</b><span>${esc(ROOM_KIND[r.kind][L()])}</span></div><button class="chip" ${go ? `data-enter="${r.no}"` : `data-rs="${r.no}"`} style="min-height:44px">${esc(RS[st][L()])}</button><span style="color:var(--muted);font-size:15px;margin-left:12px">${hhmm(r.ready)}</span></div>`; }).join('')}</div>` : ''}
  ${isDesk(p) ? '' : `<a class="row" href="#s/rooms" style="margin-top:16px">${I('bed')}<div class="tx"><b>${T('Room board', 'Tablero de cuartos')}</b><span>${T('Every room, live from housekeeping and maintenance', 'Todos los cuartos, en vivo')}</span></div>${I('chev')}</a>`}
  ${p.roles.includes('r_hr') && !sess.practice ? `<a class="row" href="#h" style="margin-top:16px">${I('users')}<div class="tx"><b>${T('Hiring', 'Contratación')}</b><span>${S.d.drafts.filter(d => d.status === 'waiting' && d.approver === p.id).length} ${T('to approve', 'por aprobar')} · ${S.d.candidates.filter(c => !['hired', 'not-now'].includes(c.stage)).length} ${T('active', 'activos')}</span></div>${I('chev')}</a>` : ''}
  ${['crit', 'high', 'norm'].map(k => { const g = tasks.filter(t => t.importance === k); if (!g.length) return '';
    return `<h2>${lvl(k)}</h2><div class="stack">${g.map(t => { const run = sess.practice ? (sess.pdone?.includes(t.id) ? { status: 'done' } : null) : S.runFor(t.id, p.id);
      return `<button class="row ${k === 'crit' ? 'crit' : ''} ${run?.status === 'done' ? 'done' : ''}" data-start="${t.id}">${I(run?.status === 'done' ? 'check' : (S.role(t.role_id)?.icon || 'list'))}<div class="tx"><b>${esc(tt(t, 'title'))}</b><span>${esc(WHEN[t.when][L()])}${t.target_min ? ` · ${t.target_min} min` : ''}${t.person_id ? ` · ${T('Just for you', 'Solo para usted')}` : ''}</span></div>${I('chev')}</button>`; }).join('')}</div>`; }).join('')}
  <div class="foot"><button class="btn" data-act="endshift">${T('End my shift', 'Terminar mi turno')}</button><button class="btn" data-act="signout">${T('Not ', 'No soy ')}${esc(p.name)}?</button></div>
  ${sess.practice ? `<p class="note">${T('Practice mode: nothing is saved.', 'Modo práctica: no se guarda nada.')} <a href="#m" data-act="endpractice" style="color:inherit">Back to manager view</a></p>` : ''}
  </div></div>`;
}

// Sample hotel only: three made-up things for the lead to decide, so the home can be tried. Never in a real hotel.
function sampleAlerts() {
  const to = S.lead()?.id; const fd = S.d.people.find(x => isDesk(x) && x.id !== to); S.db.sampled = true;
  [['room-fault', 'Room 304: the smoke alarm is not working (sample)', { level: 'hazard' }], ['room-fault', 'Room 214: the TV does not turn on (sample)', {}], ['ask', '', { q: 'Where do I put a phone a guest left behind? (sample)', person_id: fd?.id }]]
    .forEach(([kind, why, x], i) => S.db.alerts.push({ id: 'smp' + i, kind, why, to, at: new Date().toISOString(), ack: false, route: 'maintenance', ...x }));
  S.save();
}
// Sample hotel only: a few rooms, so the housekeeper's screens can be tried before a manager plans the day.
function sampleRooms(p) {
  const by = {}; S.d.rooms.filter(r => r.floor === 3 && ['co', 'so'].includes(r.kind)).slice(0, 4).forEach(r => { by[r.no] = p.id; });
  S.db.plan = { day: S.today(), by, ready: {} }; S.readyTimes(); S.save();
}
function vTip(tip) {
  return `<div class="wrap narrow in">${header({ staff: true })}<div class="wz">
  <p class="eye">${T('One thing to learn today', 'Algo para aprender hoy')}</p>
  <div class="tip">${I('light', 'lg')}<div class="big">${esc(L() === 'es' ? tip.es : tip.en)}</div><div style="color:var(--muted)">${esc(tip.source)}</div></div>
  <div class="spacer"></div>
  <button class="btn pri big" data-act="tipok">${I('check')}${T('Got it', 'Entendido')}</button></div></div>`;
}

let proof = {};
function vStep(tid, n) {
  const p = me(); const t = S.d.tasks.find(x => x.id === tid);
  if (!t) return vStaffHome();
  n = +n || 0; const s = t.steps[n]; const total = t.steps.length;
  const label = esc(tt(s, 'label') || tt(t, 'title'));
  let body = '';
  const v = proof[s.id];
  if (s.type === 'tick' || s.type === 'read') body = `<button class="bigtick" aria-pressed="${!!v}" data-proof="${s.id}" data-pv="1"><span class="bx">${v ? I('check') : ''}</span>${s.type === 'read' ? T('I read it', 'Ya lo leí') : T('Done', 'Listo')}</button>`;
  else if (s.type === 'photo') body = `<label class="photo">${v ? `<img src="${v}" alt="">` : `${I('camera')}${T('Tap to take a photo', 'Toque para tomar foto')}<span style="font-size:13px;color:var(--muted)">${T('This photo protects you.', 'Esta foto le protege.')}</span>`}<input type="file" accept="image/*" capture="environment" data-photo="${s.id}"></label>`;
  else if (s.type === 'count') body = `<div class="counter"><button data-cnt="-1" data-sid="${s.id}" aria-label="Less">−</button><input inputmode="numeric" value="${v ?? 0}" data-cntin="${s.id}" aria-label="Count"><button data-cnt="1" data-sid="${s.id}" aria-label="More">+</button></div>`;
  else if (s.type === 'checklist') { const items = (L() === 'es' && s.items_es?.length ? s.items_es : s.items_en) || []; const got = v || [];
    body = `<div class="stack">${items.map((it, i) => `<button class="bigtick" aria-pressed="${got.includes(i)}" data-chk="${s.id}" data-i="${i}"><span class="bx">${got.includes(i) ? I('check') : ''}</span>${esc(it)}</button>`).join('')}</div>`; }
  else if (s.type === 'choose') { const ops = (L() === 'es' && s.options_es?.length ? s.options_es : s.options_en) || [T('Yes', 'Sí'), 'No'];
    body = `<div class="stack">${ops.map((o, i) => `<button class="bigtick" aria-pressed="${v === i}" data-proof="${s.id}" data-pv="${i}"><span class="bx">${v === i ? I('check') : ''}</span>${esc(o)}</button>`).join('')}</div>`; }
  else if (s.type === 'note') body = `<textarea class="inp" data-note="${s.id}" placeholder="${T('Type or use the mic on your keyboard', 'Escriba o use el micrófono del teclado')}">${esc(v || '')}</textarea>`;
  const ready = s.type === 'count' || s.type === 'note' || (s.type === 'checklist' ? (v || []).length === ((s.items_en || []).length) : v !== undefined && v !== null && v !== '');
  return `<div class="wrap narrow">${header({ staff: true })}<div class="wz in">
   <div class="prog"><i style="width:${Math.round((n + 1) / total * 100)}%"></i></div>
   <span>${lvl(t.importance)} <span style="color:var(--muted);font-size:13px;margin-left:8px">${esc(tt(t, 'title'))} · ${T('Step', 'Paso')} ${n + 1} / ${total}</span></span>
   <p class="q">${label}</p>
   ${body}
   <div class="spacer"></div>
   <div class="foot"><button class="btn" data-back-step="${tid}/${n}">${I('left')}${T('Back', 'Atrás')}</button><button class="btn pri" data-next-step="${tid}/${n}" ${ready ? '' : 'disabled style="opacity:.5"'}>${n + 1 < total ? T('Next', 'Siguiente') : T('Finish', 'Terminar')}</button></div>
  </div></div>`;
}

function vDone(tid) {
  const t = S.d.tasks.find(x => x.id === tid); const chain = S.routeChain(t);
  return `<div class="wrap narrow">${header({ staff: true })}<div class="done-hero in">${I('check')}<h1>${T('Done. Thank you.', 'Listo. Gracias.')}</h1><p class="sub">${esc(tt(t, 'title'))}${t.owner_person_id ? ' · ' + T('Sent to', 'Enviado a') + ' ' + esc(S.person(chain[0]?.who)?.name) : ''}</p><button class="btn pri big" data-act="staffhome">${T('Next task', 'Siguiente tarea')}</button></div></div>`;
}


// ---------- hiring ----------
const STAGE = {
  'new': ['Reply to send', 'clock'], 'r1-invited': ['Round 1: waiting for their pick', 'send'], 'r1-scheduled': ['Round 1 booked', 'clock'],
  'r1-pass': ['Round 2 invite to send', 'send'], 'r2-invited': ['Round 2: waiting for their pick', 'send'], 'r2-scheduled': ['Round 2 video booked', 'eye'],
  'offer-draft': ['Offer waiting for the GM', 'doc'], 'offer-sent': ['Offer sent', 'doc'], 'hired': ['Hired', 'check'], 'decline-draft': ['Thank-you note to send', 'send'], 'not-now': ['Not now', 'circle'],
};
const canHire = (p) => p && (inCloud() ? canSee('hiring') : (isMgr(p) || p.roles.includes('r_hr')));
const backFor = () => isMgr(me()) ? '#m' : '#s';
const fmtSlot = (iso) => new Date(iso).toLocaleString('en-US', { weekday: 'short', month: '2-digit', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' }).replace(',', '');
const HRULES = `<div class="chips" style="margin-top:16px">${[['lock', 'Rosa never scores, ranks or rejects'], ['send', 'Every message approved before it goes'], ['camera', 'No recording without written consent']].map(r => `<span class="tag">${I(r[0])}${r[1]}</span>`).join('')}</div>`;

function draftBox(d) {
  const mine = d.approver === sess.pid; const who = S.person(d.approver)?.name;
  const label = { r1: 'Round 1 invite', r2: 'Round 2 video invite', decline: 'Thank-you note', offer: 'Offer letter' }[d.kind];
  return `<div class="rosa"><div class="who">${I('spark')}Rosa drafted · ${label}</div>
   ${mine ? `<textarea class="inp" style="margin-top:12px;min-height:${d.kind === 'offer' ? 300 : 240}px;font-size:15px" id="dt-${d.id}">${esc(d.text)}</textarea>
   <div class="foot"><button class="btn pri" data-approve="${d.id}">${I('send')}Approve and send</button></div>`
   : `<p class="why" style="white-space:pre-wrap;margin-top:12px">${esc(d.text)}</p><p class="why">Waiting for ${esc(who)} to approve.</p>`}</div>`;
}

function vHire() {
  const owner = S.hiringOwner();
  const myDrafts = S.d.drafts.filter(d => d.status === 'waiting' && d.approver === sess.pid);
  const active = S.d.candidates.filter(c => !['hired', 'not-now'].includes(c.stage));
  const closed = S.d.candidates.filter(c => ['hired', 'not-now'].includes(c.stage));
  const crow = (c) => { const j = S.job(c.job_id); const st = STAGE[c.stage];
    return `<a class="row" href="#h/cand/${c.id}">${I(st[1])}<div class="tx"><b>${esc(c.name)}</b><span>${esc(S.role(j?.role_id)?.name_en || '')} · ${st[0]}${c.r1_at && c.stage === 'r1-scheduled' ? ' · ' + fmtSlot(c.r1_at) : ''}${c.r2_at && c.stage === 'r2-scheduled' ? ' · ' + fmtSlot(c.r2_at) : ''}</span></div>${I('chev')}</a>`; };
  return `<div class="wrap narrow in">${header({ back: backFor() })}<p class="eye">Hiring · owner: ${esc(owner.name)}</p><h1>Hiring</h1>
  <p class="sub">Rosa writes the ads and every message. ${esc(owner.name)} approves each one and decides every round.</p>
  ${myDrafts.length ? `<h2>Needs your approval<span class="n">${myDrafts.length}</span></h2><div class="stack">${myDrafts.map(d => `<div><p class="hint" style="margin:0 0 8px">${I('users')}To ${esc(S.cand(d.cand_id)?.name)}</p>${draftBox(d)}</div>`).join('')}</div>` : ''}
  <h2>Candidates<span class="n">${active.length} active</span></h2>
  <div class="stack">${active.map(crow).join('') || '<div class="card" style="color:var(--muted);font-size:15px">No one yet. Post a job, or add someone who texted or walked in.</div>'}
   <a class="row new" href="#h/add">${I('plus')}<div class="tx"><b>Add an applicant</b><span>Texted APPLY, scanned the QR code, came from Indeed or walked in</span></div></a></div>
  <h2>Job ads<span class="n">${S.d.jobs.length}</span></h2>
  <div class="stack">${S.d.jobs.map(j => `<a class="row" href="#h/job/${j.id}">${I(S.role(j.role_id)?.icon || 'brief')}<div class="tx"><b>${esc(S.role(j.role_id)?.name_en)}</b><span>$${esc(j.pay)} an hour · ${esc(j.shifts)} · ${{ draft: 'Draft to approve', approved: 'Approved, ready to post', posted: 'Posted' }[j.status]}</span></div>${I('chev')}</a>`).join('')}
   <a class="row new" href="#h/job/new">${I('plus')}<div class="tx"><b>New job ad</b><span>Pick the role; Rosa writes it in English and Spanish</span></div></a></div>
  ${closed.length ? `<h2>Closed<span class="n">${closed.length}</span></h2><div class="stack">${closed.map(crow).join('')}</div>` : ''}
  ${HRULES}</div>`;
}

function vJobNew(roleId) {
  return `<div class="wrap narrow in">${header({ back: '#h' })}<p class="eye">Hiring</p><h1>New job ad</h1><p class="sub">Three answers. Rosa writes the rest.</p>
  <form id="jobForm" class="card">
   <label class="f" style="margin-top:0">Role</label><select class="inp" name="role_id">${S.d.roles.filter(r => !r.dashboard && r.id !== 'r_hr').map(r => `<option value="${r.id}" ${r.id === roleId ? 'selected' : ''}>${esc(r.name_en)}</option>`).join('')}</select>
   <label class="f">Hourly pay ($)</label><input class="inp" name="pay" inputmode="decimal" required placeholder="11.00" value="11.00">
   <label class="f">Shifts</label><input class="inp" name="shifts" required value="7:00 AM–3:30 PM, weekends included">
   <label class="f">Text-to-apply number</label><input class="inp" name="phone" placeholder="(210) 555-0100">
   <label class="f">Screening questions (job-related only)</label>
   ${[['Which shifts can you work?', '¿Qué turnos puede trabajar?'], ['Can you work weekends?', '¿Puede trabajar fines de semana?'], ['When can you start?', '¿Cuándo puede empezar?']].map((q, i) => `<div class="two" style="margin-bottom:8px"><input class="inp" name="q${i}" value="${q[0]}"><input class="inp" name="qes${i}" value="${q[1]}"></div>`).join('')}
   <p class="hint">${I('lock')}No questions about age, family, health, religion, national origin or past pay. Answers are shown to the hiring owner as given; Rosa never scores them.</p>
   <div class="foot"><button class="btn pri" type="submit">${I('spark')}Rosa, write the ad</button></div></form></div>`;
}

function vJob(id) {
  const j = S.job(id); if (!j) return vHire();
  return `<div class="wrap narrow in">${header({ back: '#h' })}<p class="eye">Job ad · ${{ draft: 'Draft', approved: 'Approved', posted: 'Posted' }[j.status]}</p><h1>${esc(S.role(j.role_id)?.name_en)}</h1>
  <div class="grid2" style="gap:8px"><div class="card"><b style="font-size:13px;color:var(--muted)">ENGLISH</b><p style="white-space:pre-wrap;margin:8px 0 0">${esc(j.ad_en)}</p></div><div class="card"><b style="font-size:13px;color:var(--muted)">ESPAÑOL</b><p style="white-space:pre-wrap;margin:8px 0 0">${esc(j.ad_es)}</p></div></div>
  ${j.status === 'draft' ? `<div class="foot"><button class="btn pri" data-jobapprove="${j.id}">${I('check')}Approve the ad</button></div>`
   : `<h2>Post it</h2><div class="stack">
     <button class="row" data-copyad="${j.id}">${I('doc')}<div class="tx"><b>Copy the ad</b><span>Paste it on Indeed’s free employer site, Facebook or WorkInTexas.com</span></div></button>
     <div class="row">${I('globe')}<div class="tx"><b>QR code and text-to-apply</b><span>Print the ad with “Text APPLY to ${esc(j.phone || 'the hotel number')}” at the front desk</span></div></div>
     ${j.status === 'approved' ? `<button class="btn pri big" data-jobposted="${j.id}">Mark as posted</button>` : `<p class="hint">${I('check')}Posted ${fmt(j.posted_at)}.</p>`}</div>
     <p class="note">Indeed only lets approved partners post through an app, so the hiring owner posts the ad. Applicants still come here.</p>`}
  </div>`;
}

function vAdd() {
  return `<div class="wrap narrow in">${header({ back: '#h' })}<p class="eye">Hiring</p><h1>Add an applicant</h1><p class="sub">Rosa drafts the round 1 invite with 3 times to pick from.</p>
  <form id="candForm" class="card">
   <label class="f" style="margin-top:0">Name</label><input class="inp" name="name" required>
   <label class="f">Phone</label><input class="inp" name="phone" inputmode="tel" placeholder="(210) 555-0123">
   <label class="f">Job</label><select class="inp" name="job_id" required>${S.d.jobs.map(j => `<option value="${j.id}">${esc(S.role(j.role_id)?.name_en)} · $${esc(j.pay)}</option>`).join('')}</select>
   ${S.d.jobs.length ? '' : `<p class="hint">${I('alert')}Make a job ad first.</p>`}
   <label class="f">Came from</label><div class="chips" data-group="source">${['Text', 'QR code', 'Indeed', 'Walk-in', 'Referral'].map((x, i) => `<button type="button" class="chip" aria-pressed="${i === 0}" data-val="${x}">${x}</button>`).join('')}</div>
   <label class="f">Language</label><div class="chips" data-group="lang">${[['en', 'English'], ['es', 'Español']].map(([k, n], i) => `<button type="button" class="chip" aria-pressed="${i === 0}" data-val="${k}">${n}</button>`).join('')}</div>
   <div class="foot"><button class="btn pri" type="submit" ${S.d.jobs.length ? '' : 'disabled'}>Add and draft the reply</button></div></form></div>`;
}

function vCand(id) {
  const c = S.cand(id); if (!c) return vHire();
  const j = S.job(c.job_id); const d = S.d.drafts.find(x => x.cand_id === c.id && x.status === 'waiting');
  const owner = S.hiringOwner(); const decider = sess.pid === owner.id || me()?.lead;
  let act = '';
  if (d) act = draftBox(d);
  else if (c.stage === 'r1-invited' || c.stage === 'r2-invited') act = `<div class="card"><b>Waiting for ${esc(c.name)} to pick a time</b><p class="hint">Pilot: tap the time they replied with.</p><div class="stack" style="margin-top:12px">${(c.slots || []).map((s, i) => `<button class="btn" data-pick="${c.id}/${i}">${i + 1}) ${fmtSlot(s)}</button>`).join('')}</div></div>`;
  else if (c.stage === 'r1-scheduled') act = `<div class="card"><b>Round 1: ${fmtSlot(c.r1_at)}</b><p class="hint">${I('users')}${decider ? 'After the interview, you decide.' : `${esc(owner.name)} decides.`}</p>
    ${decider ? `<label class="f">Round 2 by video</label><div class="chips" data-group="video">${['Google Meet', 'Zoom', 'Microsoft Teams', 'Phone'].map((x, i) => `<button type="button" class="chip" aria-pressed="${i === 0}" data-val="${x}">${x}</button>`).join('')}</div>
    <div class="foot"><button class="btn pri" data-decide="${c.id}/pass1">Passed round 1</button><button class="btn" data-decide="${c.id}/no">Not now</button></div>` : ''}</div>`;
  else if (c.stage === 'r2-scheduled') act = `<div class="card"><b>Round 2 by ${esc(c.video || 'video')}: ${fmtSlot(c.r2_at)}</b>${c.link && c.video !== 'Phone' ? `<p class="hint">${I('eye')}Link sent (sample in the pilot): ${esc(c.link)}</p>` : ''}
    ${decider ? `<div class="foot"><button class="btn pri" data-decide="${c.id}/offer">Make an offer</button><button class="btn" data-decide="${c.id}/no">Not now</button></div>` : ''}</div>`;
  else if (c.stage === 'offer-sent') act = `<div class="card"><b>Offer sent</b><p class="hint">Pilot: tap when they reply YES.</p><div class="foot"><button class="btn pri" data-hire="${c.id}">${I('check')}Accepted: add to the team</button></div></div>`;
  else if (c.stage === 'hired') act = `<div class="rosa"><div class="who">${I('check')}Hired</div><p>${esc(c.name)} is on the team as ${esc(S.role(j?.role_id)?.name_en)}.</p><p class="why">Onboarding tasks (I-9 by day 3, My needs, practice with a buddy) are in their app.</p></div>`;
  return `<div class="wrap narrow in">${header({ back: '#h' })}<p class="eye">${esc(S.role(j?.role_id)?.name_en || '')} · ${STAGE[c.stage][0]}</p><h1>${esc(c.name)}</h1>
  <p class="sub">${esc(c.phone || 'No phone')} · ${esc(c.source)} · ${c.lang === 'es' ? 'Español' : 'English'}</p>
  ${act}
  <h2>History</h2><div class="card">${c.history.map(h => `<div style="font-size:15px;padding:6px 0;border-top:1px solid var(--line)"><span style="color:var(--muted);font-size:13px">${fmt(h.at)}</span><br>${esc(h.what)}</div>`).join('')}</div>
  ${HRULES}</div>`;
}

function vFlags() {
  const f = S.rosaFlags(); if (!f.length) return '';
  return `<h2>Rosa suggests<span class="n">${f.length}</span></h2><div class="stack">${f.slice(0, 4).map(x => `<div class="rosa"><div class="who">${I(x.icon)}Rosa suggests</div><p>${esc(x.title)}</p><p class="why">${esc(x.why)}</p>
   <div class="foot" style="display:grid;grid-template-columns:2fr 1fr 1fr"><a class="btn pri" href="#${x.go}">${esc(x.yes)}</a><button class="btn" data-dismiss="${esc(x.key)}">No</button><a class="btn" href="#${x.go}">Change</a></div></div>`).join('')}</div>`;
}


// ---------- rooms ----------
const hhmm = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
function vRooms() {
  const plan = S.d.plan || {}; const hks = S.d.people.filter(p => S.isHk(p));
  const assigned = plan.day === S.today() && Object.keys(plan.by || {}).length;
  const work = S.d.rooms.filter(r => ROOM_KIND[r.kind].credit > 0);
  return `<div class="wrap in">${header({ back: '#m' })}<p class="eye">Housekeeping · ${S.today()}</p><h1>Rooms today</h1>
  <p class="sub">${work.length} rooms to clean: ${S.d.rooms.filter(r => r.kind === 'co').length} checkouts, ${S.d.rooms.filter(r => r.kind === 'so').length} stayovers. Rosa splits them by floor and workload; you can move any room.</p>
  ${hks.length ? '' : `<div class="lock">${I('alert')}<div><b>No one holds the Housekeeper role</b><span>Give the role to someone in People first.</span></div></div>`}
  <div class="foot" style="margin-top:0"><button class="btn pri" data-assign ${hks.length ? '' : 'disabled'}>${I('spark')}${assigned ? 'Rosa, re-plan the rooms' : 'Rosa, assign the rooms'}</button></div>
  ${assigned ? `<div class="grid2" style="margin-top:8px">${hks.map(h => { const rs = S.roomsFor(h.id); const cr = rs.reduce((s, r) => s + ROOM_KIND[r.kind].credit, 0);
    const late = rs.length && rs[rs.length - 1].ready > 15 * 60 + 30;
    return `<div><h2>${esc(h.name)}<span class="n">${cr} credits · done about ${rs.length ? hhmm(rs[rs.length - 1].ready) : '—'}</span></h2>${late ? `<div class="lock" style="margin-bottom:8px">${I('alert')}<div><b>Rosa: runs past the 3:30 PM shift end</b><span>Call in another housekeeper, or leave safe checkouts for tomorrow. Overtime needs your OK.</span></div></div>` : ''}<div class="stack">${rs.map(r => `<div class="row" style="min-height:56px;padding:8px 16px">${I(r.kind === 'co' ? 'bed' : 'check')}<div class="tx"><b>${r.no}</b><span>${ROOM_KIND[r.kind].en} · ready about ${hhmm(r.ready)}</span></div>
      <select class="inp" style="width:auto;min-height:44px;font-size:15px" data-move="${r.no}" aria-label="Move room ${r.no}">${hks.map(x => `<option value="${x.id}" ${x.id === h.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>`).join('')}</div></div>`; }).join('')}</div>` : ''}
  <p class="note">Checkout 1 credit, stayover ½. Checkouts first so rooms sell sooner. Each housekeeper sees only their own list, never a ranking.</p></div>`;
}

// ---------- ask Rosa ----------
let lastAsk = null;
function vAsk() {
  const a = lastAsk;
  return `<div class="wrap narrow in">${header({ staff: true })}<p class="eye">${T('Ask Rosa', 'Pregunte a Rosa')}</p><h1>${T('How do I…?', '¿Cómo hago…?')}</h1>
  <p class="sub">${T('Rosa answers from this hotel’s own procedures.', 'Rosa contesta con los procedimientos de este hotel.')}</p>
  <form id="askForm"><input class="inp" name="q" autocomplete="off" placeholder="${T('Type or use the mic on your keyboard', 'Escriba o use el micrófono del teclado')}" value="${esc(a?.q || '')}"><div class="foot"><button class="btn pri" type="submit">${I('spark')}${T('Ask', 'Preguntar')}</button></div></form>
  ${a ? (a.hit ? `<div class="rosa" style="margin-top:16px"><div class="who">${I('spark')}${esc(a.hit.title)}</div><p class="why" style="white-space:pre-wrap;color:var(--fg);font-size:17px">${esc(a.hit.text)}</p><p class="why" style="font-size:13px">${T('From', 'De')}: ${a.hit.source === 'Hotel procedure' ? T('hotel procedure', 'procedimiento del hotel') : T('task steps', 'pasos de la tarea')}</p></div>`
    : `<div class="lock" style="margin-top:16px">${I('lock')}<div><b>${T('That isn’t in our procedures yet.', 'Eso todavía no está en nuestros procedimientos.')}</b><span>${T('Ask your lead. Rosa tells the manager so it can be added.', 'Pregunte a su jefe. Rosa avisa al gerente para que se agregue.')}</span></div></div>`) : ''}
  <h2>${T('Try', 'Pruebe')}</h2><div class="chips">${S.d.sops.slice(0, 4).map(k => `<button class="chip" data-askq="${esc(L() === 'es' ? k.topic_es : k.topic_en)}">${esc(L() === 'es' ? k.topic_es : k.topic_en)}</button>`).join('')}</div>
  <div class="foot"><a class="btn" href="#s">${I('left')}${T('Back to my tasks', 'Volver a mis tareas')}</a></div></div>`;
}

// ---------- rooms on hold: repairs, checks, release (items 1 and 2) ----------
const isMaint = (p) => p.roles.some(r => S.role(r)?.team === 'Maintenance');
const isHeadHk = (p) => p.roles.some(r => /^head housekeeper/i.test(S.role(r)?.name_en || ''));
const isLaundry = (p) => p.roles.some(r => S.role(r)?.team === 'Laundry' || /laundry/i.test(S.role(r)?.name_en || ''));
const isMgrNow = () => inCloud() && (S.d.me?.owner || lvlOf('today') === 'do');
const photoForm = (id, pre, btnAttr, label) => `<label class="card" style="display:block;text-align:center;border-style:dashed;margin:8px 0"><b>${T('Take a photo of the room', 'Tome una foto del cuarto')}</b><span style="display:block;color:var(--muted);font-size:13px;margin-top:4px">${T('Room only. No guests, no bags.', 'Solo el cuarto. Sin huéspedes ni maletas.')}</span><input type="file" id="${pre}-${id}" accept="image/*" capture="environment" style="position:absolute;opacity:0;width:1px;height:1px"></label><button class="btn pri" ${btnAttr}="${id}">${label}</button>`;
function holdCard(i, inner) {
  const rc = i.report_count ?? (S.d.issues || []).find(x => x.id === i.id)?.report_count;
  return `<div class="card"><div style="display:flex;justify-content:space-between;gap:8px"><b>${T('Room', 'Cuarto')} ${esc(i.room_no)} · ${esc(pn(i.problem))}</b>${i.hazard ? `<span class="pill" style="flex:none;white-space:nowrap;border:1px solid var(--line);border-radius:999px;padding:1px 8px;font-size:11px;font-weight:700">${T('Safety', 'Seguridad')}</span>` : ''}</div>
   <span style="display:block;color:var(--muted);font-size:13px;margin:4px 0 8px">${fmt(i.created_at)}${rc > 1 ? ` · ${T('reported', 'reportado')} ${rc}×` : ''}${i.moved_to ? ` · ${T('guest moved to', 'huésped movido a')} ${esc(i.moved_to)}` : ''}</span>
   ${i.status === 'repair_released' ? `<p class="why" style="margin:0 0 8px">${T('Room is released for sale. The repair stays open.', 'El cuarto está liberado para venta. La reparación sigue abierta.')}</p>` : ''}
   ${i.photo_path ? `<img data-photo="${esc(i.photo_path)}" alt="" style="width:100%;max-height:200px;object-fit:cover;border-radius:12px;background:var(--surface-2)">` : ''}
   ${i.fix_photo ? `<p class="why" style="margin:8px 0 4px">${T('Repair photo', 'Foto de la reparación')}</p><img data-photo="${esc(i.fix_photo)}" alt="" style="width:100%;max-height:200px;object-fit:cover;border-radius:12px;background:var(--surface-2)">` : ''}
   ${inner}</div>`;
}
function vHold() {
  const p = me(); const hold = S.d.hold || []; const mgr = isMgrNow(); const back = isMgr(p) && !location.hash.startsWith('#s') ? '#m' : '#s';
  const toFix = hold.filter(i => (i.hazard || i.outcome === 'repair') && i.status !== 'fixed_wait');
  const toConfirm = hold.filter(i => i.status === 'fixed_wait');
  const toCheck = hold.filter(i => !(i.hazard || i.outcome === 'repair') && i.status !== 'fixed_wait');
  const showFix = isMaint(p) || mgr, showCheck = isHeadHk(p) || mgr;
  const sec = (title, sub, list, fn) => `<h2>${title}<span class="n">${list.length}</span></h2>${sub ? `<p class="sub" style="margin-top:-4px">${sub}</p>` : ''}<div class="stack">${list.map(fn).join('') || `<div class="card" style="color:var(--muted)">${T('Nothing here.', 'Nada aquí.')}</div>`}</div>`;
  const release = (i) => mgr ? `<details style="margin-top:10px"><summary style="cursor:pointer;color:var(--muted);font-size:13px">${T('Release this room (management)', 'Liberar este cuarto (gerencia)')}</summary><input class="inp" id="rl-${esc(i.room_no)}" placeholder="${T('Why is it safe to sell?', '¿Por qué es seguro venderlo?')}" style="margin:8px 0"><button class="btn" data-release="${esc(i.room_no)}">${T('Release room', 'Liberar cuarto')} ${esc(i.room_no)}</button></details>` : '';
  return `<div class="wrap narrow in">${header({ back })}<p class="eye">${S.today()}</p><h1>${T('Rooms on hold', 'Cuartos retenidos')}</h1><p class="sub">${T('A room with an open problem cannot be set to ready by anyone until it is fixed or checked, or management releases it.', 'Un cuarto con problema abierto no puede ponerse listo hasta que se arregle o revise, o gerencia lo libere.')}</p>
  ${showFix ? sec(T('To fix', 'Por arreglar'), '', toFix, i => holdCard(i, photoForm(i.id, 'fx', 'data-fixit', T('Fixed: send photo', 'Arreglado: enviar foto')) + (i.status === 'repair_released' ? '' : release(i)))) : ''}
  ${(showFix || mgr) ? sec(T('Fixed, waiting for confirmation', 'Arreglado, falta confirmar'), T('The front desk or the GM confirms with a photo. The person who fixed it cannot confirm.', 'Recepción o el gerente confirma con foto. Quien lo arregló no puede confirmar.'), toConfirm, i => holdCard(i, (mgr ? photoForm(i.id, 'cf', 'data-confirmfix', T('Confirm: back in service', 'Confirmar: en servicio')) : `<p class="why">${T('Waiting for the front desk or GM.', 'Espera a recepción o gerente.')}</p>`))) : ''}
  ${showCheck ? sec(T('Rooms to check', 'Cuartos por revisar'), T('Pass is only possible after the room was cleaned again.', 'Aprobar solo es posible después de limpiar otra vez.'), toCheck, i => { const again = i.last_clean && new Date(i.last_clean) > new Date(i.created_at); return holdCard(i, `<p class="why">${again ? T('Cleaned again', 'Limpiado otra vez') + ' · ' + fmt(i.last_clean) : T('Not cleaned again yet', 'Aún no se limpia otra vez')}</p>
     <input class="inp" id="in-${esc(i.room_no)}" placeholder="${T('What needs a fix? (to send back)', '¿Qué hay que arreglar? (para devolver)')}" style="margin:8px 0">
     <div class="foot" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:0"><button class="btn pri" data-insp="${esc(i.room_no)}|1" ${again ? '' : 'disabled'}>${T('Pass', 'Aprobar')}</button><button class="btn" data-insp="${esc(i.room_no)}|0">${T('Send back', 'Devolver')}</button></div>` + release(i)); }) : ''}
  </div>`;
}
const LINEN = [['Sheets, king', 'Sábanas king', 120], ['Sheets, queen', 'Sábanas queen', 120], ['Bath towels', 'Toallas de baño', 400], ['Hand towels', 'Toallas de mano', 250], ['Washcloths', 'Toallitas', 250], ['Pillow cases', 'Fundas', 300]];
const mondayIso = () => { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Chicago' })); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toLocaleDateString('en-CA'); };
const todayIso = () => { const [m, d, y] = S.today().split('/'); return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`; };
function vLinen() {
  const last = (S.d.linen || [])[0]; const done = (S.d.linen || []).some(x => x.week_start === mondayIso());
  return `<div class="wrap narrow in">${header({ back: '#s' })}<p class="eye">${T('Week of', 'Semana del')} ${usDay(mondayIso())}</p><h1>${T('Weekly linen check', 'Revisión semanal de blancos')}</h1><p class="sub">${T('Count each item. Pars are samples until the hotel sets its own.', 'Cuente cada artículo. Los pares son ejemplos hasta que el hotel ponga los suyos.')}</p>
  ${done ? `<div class="rosa"><div class="who">${I('check')}${T('Saved this week', 'Guardado esta semana')}</div><p>${T('Next check is next Monday.', 'La próxima revisión es el lunes.')}</p></div>` : `<div class="stack">${LINEN.map(([en, es, par], k) => `<div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:12px"><div><b>${T(en, es)}</b><span style="display:block;color:var(--muted);font-size:13px">${T('Par', 'Par')} ${par} · ${T('sample', 'ejemplo')}</span></div><input class="inp" id="ln-${k}" inputmode="numeric" style="width:96px;text-align:right" placeholder="0"></div>`).join('')}
   <input class="inp" id="ln-note" placeholder="${T('Note (optional)', 'Nota (opcional)')}"></div><div class="foot"><button class="btn pri" data-linsave>${T('Save the check', 'Guardar revisión')}</button></div>`}
  ${last ? `<h2>${T('Last check', 'Última revisión')}</h2><div class="card">${LINEN.map(([en, es, par], k) => { const v = last.counts?.[en]; return `<div class="line" style="padding:6px 0"><div class="tx"><b>${T(en, es)}</b></div><span>${v ?? '—'}${v != null && v < par ? ` · ${T('short', 'falta')} ${par - v}` : ''}</span></div>`; }).join('')}</div>` : ''}</div>`;
}
const usDay = (iso) => { const [y, m, d] = iso.split('-'); return `${m}/${d}/${y}`; };
function vLaundry() {
  const today = todayIso(); const lintDone = (S.d.laundry || []).some(x => x.kind === 'lint' && x.day === today); const ym = today.slice(0, 7); const countDone = (S.d.laundry || []).some(x => x.kind === 'count' && x.day.slice(0, 7) === ym);
  return `<div class="wrap narrow in">${header({ back: '#s' })}<p class="eye">${S.today()}</p><h1>${T('Laundry log', 'Registro de lavandería')}</h1>
  <h2>${T('Dryer lint, every day', 'Pelusa de la secadora, cada día')}</h2>
  ${lintDone ? `<div class="rosa"><div class="who">${I('check')}${T('Done today', 'Hecho hoy')}</div></div>` : `<div class="card"><p class="why" style="margin:0 0 8px">${T('A lint fire is a real risk. Clean the trap and the vent, then tap.', 'Un incendio por pelusa es un riesgo real. Limpie el filtro y el ducto, luego toque.')}</p><input class="inp" id="lg-note" placeholder="${T('Note (optional)', 'Nota (opcional)')}" style="margin-bottom:8px"><button class="btn pri" data-lgsave="lint">${I('check')}${T('Lint trap and vent cleaned', 'Filtro y ducto limpios')}</button></div>`}
  <h2>${T('Monthly linen count', 'Conteo mensual de blancos')}</h2>
  ${countDone ? `<div class="rosa"><div class="who">${I('check')}${T('Saved this month', 'Guardado este mes')}</div></div>` : `<div class="stack">${LINEN.map(([en, es], k) => `<div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:12px"><b>${T(en, es)}</b><input class="inp" id="lc-${k}" inputmode="numeric" style="width:96px;text-align:right" placeholder="0"></div>`).join('')}</div><div class="foot"><button class="btn pri" data-lgsave="count">${T('Save the count', 'Guardar conteo')}</button></div>`}
  <h2>${T('Recent', 'Reciente')}</h2><div class="card">${(S.d.laundry || []).slice(0, 6).map(x => `<div class="line" style="padding:8px 0"><div class="tx"><b>${x.kind === 'lint' ? T('Lint cleaned', 'Pelusa limpia') : T('Monthly count', 'Conteo mensual')}</b><span>${usDay(x.day)} · ${esc(mkName(x.person_id))}</span></div></div>`).join('') || `<span style="color:var(--muted)">${T('Nothing yet.', 'Nada aún.')}</span>`}</div></div>`;
}
function vRoleCards(p) {
  const h = S.d.hold || []; const need = (isMaint(p) ? h.filter(i => (i.hazard || i.outcome === 'repair') && i.status !== 'fixed_wait').length : 0) + (isHeadHk(p) ? h.filter(i => !(i.hazard || i.outcome === 'repair') && i.status !== 'fixed_wait').length : 0);
  const row = (href, ic, a, b) => `<a class="row" href="${href}" style="margin-top:16px">${I(ic)}<div class="tx"><b>${a}</b><span>${b}</span></div>${I('chev')}</a>`;
  return (isMaint(p) || isHeadHk(p) ? row('#s/hold', 'wrench', isMaint(p) ? T('Repairs', 'Reparaciones') + (need ? ` · ${need}` : '') : T('Rooms to check', 'Cuartos por revisar') + (need ? ` · ${need}` : ''), need ? T('Open the list', 'Abra la lista') : T('None waiting', 'Ninguno en espera')) : '')
    + (isHeadHk(p) ? row('#s/linen', 'list', T('Weekly linen check', 'Revisión semanal de blancos'), (S.d.linen || []).some(x => x.week_start === mondayIso()) ? T('Saved this week', 'Guardado esta semana') : T('Due this week', 'Pendiente esta semana')) : '')
    + (isLaundry(p) ? row('#s/laundry', 'list', T('Laundry log', 'Registro de lavandería'), T('Dryer lint and monthly count', 'Pelusa y conteo mensual')) : '');
}

// ---------- clock, shuttle, safety hub, settings, procedures (items 4 to 7) ----------
function clockState() {
  const ps = (S.d.punches || []).slice().sort((a, b) => new Date(a.at) - new Date(b.at)); let last = null, start = null, ms = 0, brk = 0, bs = null;
  for (const x of ps) { const t = +new Date(x.at);
    if (x.kind === 'in') { start = t; ms = 0; brk = 0; last = 'in'; }
    else if (x.kind === 'break_start' && start) { ms += t - start; start = null; bs = t; last = 'break_start'; }
    else if (x.kind === 'break_end') { if (bs) brk += t - bs; bs = null; start = t; last = 'break_end'; }
    else if (x.kind === 'out') { if (start) ms += t - start; start = null; last = 'out'; } }
  if (start) ms += Date.now() - start; if (bs) brk += Date.now() - bs;
  return { last, worked: ms, brk };
}
const mm = (ms) => `${Math.floor(ms / 3600e3)} h ${Math.floor(ms % 3600e3 / 60e3)} min`;
function vClockCard() {
  const st = clockState(); const on = st.last === 'in' || st.last === 'break_end', brk = st.last === 'break_start';
  const btn = (k, ic, txt, pri) => `<button class="btn${pri ? ' pri' : ''}" data-punch="${k}">${I(ic)}${txt}</button>`;
  return `<div class="card" style="margin-top:16px"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><div><b>${brk ? T('On a break', 'En descanso') : on ? T('On the clock', 'En turno') : T('Not clocked in', 'Sin marcar entrada')}</b><span style="display:block;color:var(--muted);font-size:13px;margin-top:4px">${st.last && st.last !== 'out' || (S.d.punches || []).length ? `${T('Worked', 'Trabajado')} ${mm(st.worked)}${st.brk ? ` · ${T('break', 'descanso')} ${mm(st.brk)}` : ''}` : T('Tap Clock in to start', 'Toque Entrada para empezar')}</span></div></div>
  <div class="foot" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px">${brk ? btn('break_end', 'check', T('End break', 'Terminar descanso'), true) : on ? btn('break_start', 'clock', T('Start break', 'Iniciar descanso')) + btn('out', 'check', T('Clock out', 'Salida')) : btn('in', 'clock', T('Clock in', 'Entrada'), true)}</div></div>`;
}
const isDriver = (p) => p.roles.some(r => S.role(r)?.team === 'Transport');
function vShuttle() {
  const p = me(); const list = (S.d.pickups || []).slice().sort((a, b) => a.at_time.localeCompare(b.at_time)); const canAdd = isDesk(p) || isMgrNow();
  const t12 = (v) => { const [h, m] = v.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  return `<div class="wrap narrow in">${header({ back: isMgr(p) && location.hash.startsWith('#m') ? '#m' : '#s' })}<p class="eye">${S.today()}</p><h1>${T('Shuttle pickups', 'Recogidas del transporte')}</h1><p class="sub">${T('One list for today’s driver. The guest’s name is cleared when the trip is done.', 'Una lista para el conductor de hoy. El nombre del huésped se borra al terminar el viaje.')}</p>
  <div class="stack">${list.map(x => `<div class="card" style="${x.status === 'done' ? 'opacity:.55' : ''}"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center"><div><b>${t12(x.at_time)} · ${esc(x.place)}</b><span style="display:block;color:var(--muted);font-size:13px;margin-top:4px">${x.guest ? esc(x.guest) + ' · ' : ''}${x.pax} ${T(x.pax === 1 ? 'person' : 'people', x.pax === 1 ? 'persona' : 'personas')}${x.status === 'done' ? ' · ' + T('done', 'listo') : ''}</span></div>${x.status === 'open' ? `<button class="btn" data-pkdone="${x.id}">${I('check')}${T('Done', 'Listo')}</button>` : ''}</div></div>`).join('') || `<div class="card" style="color:var(--muted)">${T('No pickups for today yet.', 'Aún no hay recogidas para hoy.')}</div>`}</div>
  ${canAdd ? `<h2>${T('Add a pickup', 'Agregar recogida')}</h2><form id="pickupForm" class="card"><label class="f" style="margin-top:0">${T('Guest name or room', 'Huésped o cuarto')}</label><input class="inp" name="guest" placeholder="Room 215" required>
   <label class="f">${T('Pickup place', 'Lugar de recogida')}</label><input class="inp" name="place" placeholder="${T('Airport, hotel lobby, address', 'Aeropuerto, lobby, dirección')}" required>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div><label class="f">${T('Time', 'Hora')}</label><input class="inp" type="time" name="time" required></div><div><label class="f">${T('People', 'Personas')}</label><input class="inp" type="number" name="pax" min="1" max="20" value="1" inputmode="numeric" required></div></div>
   <div class="foot"><button class="btn pri" type="submit">${T('Add to the list', 'Agregar a la lista')}</button></div></form>` : ''}</div>`;
}
const INC = [['injury', 'Injury', 'Lesión'], ['hazard', 'Hazard', 'Peligro'], ['guest', 'Guest problem', 'Problema con huésped'], ['security', 'Security', 'Seguridad'], ['other', 'Other', 'Otro']];
let incKind = 'hazard';
function vSafety() {
  const p = me(); const can = canSee('safety') || isMgrNow(); const list = S.d.incidents || []; const onDuty = S.d.people.filter(x => (S.d.attendance || {})[x.id] === 'in' && (isMgr(x) || x.lead));
  return `<div class="wrap narrow in">${header({ back: isMgr(p) && location.hash.startsWith('#m') ? '#m' : '#s' })}<p class="eye">${T('Safety hub', 'Centro de seguridad')}</p><h1>${T('Safety', 'Seguridad')}</h1>
  <div class="alert"><div class="who">${I('alert')}${T('Emergency', 'Emergencia')}</div><p>${T('Anyone in danger: call 911 first, then press SOS (red, top right).', 'Si alguien está en peligro: llame al 911 y luego presione SOS (rojo, arriba a la derecha).')}</p><div class="foot" style="margin-top:12px"><a class="btn pri" href="tel:911">${T('Call 911', 'Llamar al 911')}</a></div></div>
  <h2>${T('On duty now', 'De turno ahora')}</h2><div class="card">${onDuty.map(x => `<div class="line" style="padding:8px 0"><div class="tx"><b>${esc(x.name)}</b><span>${x.lead ? T('Property lead', 'Jefe de propiedad') : T('Manager', 'Gerente')}</span></div></div>`).join('') || `<span style="color:var(--muted)">${T('No manager is marked in. Press SOS to reach management.', 'Ningún gerente marcado. Presione SOS para avisar a gerencia.')}</span>`}</div>
  <h2>${T('Report an incident', 'Reportar un incidente')}</h2>
  <form id="incForm" class="card"><div class="chips">${INC.map(([k, en, es]) => chipBtn(incKind === k, `data-inckind="${k}"`, T(en, es))).join('')}</div>
   <label class="f">${T('Where', 'Dónde')}</label><input class="inp" name="place" placeholder="${T('Room, lobby, pool', 'Cuarto, lobby, alberca')}">
   <label class="f">${T('What happened', 'Qué pasó')}</label><textarea class="inp" name="note" required></textarea>
   <label class="card" style="display:block;text-align:center;border-style:dashed;margin-top:12px"><b>${T('Add a photo (optional)', 'Agregue una foto (opcional)')}</b><input type="file" id="incPhoto" accept="image/*" capture="environment" style="position:absolute;opacity:0;width:1px;height:1px"></label>
   <div class="foot"><button class="btn pri" type="submit">${T('Send to management', 'Enviar a gerencia')}</button></div></form>
  <h2>${can ? T('Recent incidents', 'Incidentes recientes') : T('Your reports', 'Sus reportes')}<span class="n">${list.length}</span></h2>
  <div class="stack">${list.slice(0, 15).map(i => `<div class="card"><b>${esc(T(...(INC.find(x => x[0] === i.kind)?.slice(1) || ['Other', 'Otro'])))}${i.place ? ' · ' + esc(i.place) : ''}</b><span style="display:block;color:var(--muted);font-size:13px;margin:4px 0">${fmt(i.created_at)} · ${esc(mkName(i.person_id))}${i.status === 'closed' ? ' · ' + T('closed', 'cerrado') : ''}</span>${i.note ? `<p style="margin:0">${esc(i.note)}</p>` : ''}${i.photo_path ? `<img data-photo="${esc(i.photo_path)}" alt="" style="width:100%;max-height:200px;object-fit:cover;border-radius:12px;margin-top:8px;background:var(--surface-2)">` : ''}${can && i.status === 'open' ? `<div class="foot" style="margin-top:8px"><button class="btn" data-incclose="${i.id}">${T('Close', 'Cerrar')}</button></div>` : ''}</div>`).join('') || `<div class="card" style="color:var(--muted)">${T('None yet.', 'Ninguno aún.')}</div>`}</div></div>`;
}
function vSops() {
  const list = S.d.sops || [];
  return `<div class="wrap narrow in">${header({ back: '#m' })}<p class="eye">Rosa</p><h1>Rosa’s procedures</h1><p class="sub">What Rosa answers when staff ask “how do I…”. Edit the words here. Staff see the change at once.</p>
  <div class="stack">${list.map(k => `<details class="card"><summary style="cursor:pointer"><b>${esc(k.topic_en)}</b></summary><form id="sopForm" data-sop="${esc(k.id)}" style="margin-top:12px"><label class="f" style="margin-top:0">Topic (English)</label><input class="inp" name="topic_en" value="${esc(k.topic_en)}" required><label class="f">Tema (español)</label><input class="inp" name="topic_es" value="${esc(k.topic_es || '')}"><label class="f">Words staff may type (separated by spaces)</label><input class="inp" name="words" value="${esc(k.words || '')}"><label class="f">Answer (English)</label><textarea class="inp" name="en" required>${esc(k.en)}</textarea><label class="f">Respuesta (español)</label><textarea class="inp" name="es">${esc(k.es || '')}</textarea><div class="foot"><button class="btn pri" type="submit">Save</button></div></form></details>`).join('') || '<div class="card" style="color:var(--muted)">No procedures yet.</div>'}</div></div>`;
}
function vRoleCards2(p) {
  const row = (href, ic, a, b) => `<a class="row" href="${href}" style="margin-top:16px">${I(ic)}<div class="tx"><b>${a}</b><span>${b}</span></div>${I('chev')}</a>`;
  const open = (S.d.pickups || []).filter(x => x.status === 'open').length;
  return ((isDesk(p) || isDriver(p) || isMgrNow()) ? row('#s/shuttle', 'van', T('Shuttle pickups', 'Recogidas del transporte'), open ? T(`${open} open today`, `${open} abiertas hoy`) : T('None open', 'Ninguna abierta')) : '')
    + row('#s/safety', 'alert', T('Safety', 'Seguridad'), T('Call 911, report an incident', 'Llame al 911, reporte un incidente'));
}

// ---------- router ----------
// What the 3D hotel shows behind this screen. Only screens built with class "lv" have it.
let lastHash = null, lastAt = 0;
function paintScene(p, parts, html) {
  let s = null;
  if (p && !sess.practice && html.includes('class="lvcol')) {
    if (parts[1] === 'room') s = { k: 'in', no: parts[2], level: 0, dots: STOPS.map((k, i) => ({ dot: String(i + 1), k, name: (PATH[L()] || PATH.en)[i][0], on: roomItem === k })) };
    else if (parts[1] === 'finish') s = { k: 'in', no: parts[2], level: 1, dots: fin?.step === 'often' ? [{ text: OFTEN[L()][0][0], at: 'ket' }, { text: OFTEN[L()][3][0], at: 'bed' }] : fin?.step === 'thermo' ? [{ text: rosaSet(fin.temp).n + '°F', at: 'th' }] : ['ket', 'bath', 'lamp', 'win', 'tv', 'al'].map(k => ({ dot: '?', k, name: pn(FIN_CHECKS[FAULT_OF[k]]), on: fin?.items.includes(FIN_CHECKS[FAULT_OF[k]]) })) };
    else if (parts[1] === 'map') { const r = roomOf(mapSel.no) || pickRoom(); s = r ? { k: 'way', no: r.no, given: !!mapSel.no, guest: !!mapSel.guest, text: T('Room', 'Cuarto') + ' ' + r.no, near: mapSel.no ? [] : matches().slice(0, 8).map(x => x.no) } : { k: 'over' }; }
    else if (parts[0] === 's' || !isMgr(p)) { const r = nextRoom(p), rs = myRooms(p); s = r ? { k: 'at', at: r.no, text: T('Room', 'Cuarto') + ' ' + r.no, many: rs.filter(x => !isDoneRoom(x)).map(x => x.no) } : { k: 'over' }; }
    else s = decScene();
  }
  Live.show(s, Object.fromEntries(S.d.rooms.map(r => [r.no, rstat(r)])), T);
}
// The full opening plays once a day for each person, on their first screen. Never over an open SOS, never in practice.
function maybeOpen(p) {
  if (!p || sess.practice || Live.playing || /[?&]still/.test(location.search) || (S.d.alerts || []).some(a => a.kind === 'sos' && a.to === p.id && !a.ack)) return;
  const k = 'omex-open-' + p.id; try { if (localStorage.getItem(k) === S.today()) return; localStorage.setItem(k, S.today()); } catch { return; }
  Live.play(greet(p.name));
}
function render() {
  const h = location.hash.slice(1); const parts = h.split('/'); const p = me();
  document.body.classList.toggle('practice', !!sess.practice);
  document.documentElement.lang = L();
  let html;
  if (p && !inCloud()) { if (!S.db.sampled) sampleAlerts(); sampleDay(S); }
  if (!p) html = vSignIn();
  else if (inCloud() && !sess.practice && !p.owner && S.d.fitToday !== 'agreed') html = vFit(p);
  else if (parts[0] === 'h' && canHire(p) && !sess.practice) {
    html = parts[1] === 'job' ? (parts[2] === 'new' ? vJobNew(parts[3]) : vJob(parts[2])) : parts[1] === 'cand' ? vCand(parts[2]) : parts[1] === 'add' ? vAdd() : vHire();
  }
  else if (parts[0] === 's' || !isMgr(p) || sess.practice) {
    if (parts[1] === 'rooms') html = vBoard('#s');
    else if (parts[1] === 'map') html = vMap();
    else if (parts[1] === 'extra') html = vExtra();
    else if (parts[1] === 'night') html = vNight();
    else if (parts[1] === 'reports') html = vReports();
    else if (parts[1] === 'roomprob') html = vRoomProb();
    else if (parts[1] === 'path') html = vPath();
    else if (parts[1] === 'room') html = vRoom(parts[2]);
    else if (parts[1] === 'finish') html = vFinish(parts[2]);
    else if (parts[1] === 'clip') html = vClip(parts[2]);
    else if (parts[1] === 'openrooms') html = vOpenRooms();
    else if (parts[1] === 'eta') html = vEta();
    else if (parts[1] === 'hold') html = vHold();
    else if (parts[1] === 'shuttle') html = vShuttle();
    else if (parts[1] === 'safety') html = vSafety();
    else if (parts[1] === 'linen') html = vLinen();
    else if (parts[1] === 'laundry') html = vLaundry();
    else if (parts[1] === 'check') html = vRoomCheck(parts[2]);
    else if (parts[1] === 'task') html = vStep(parts[2], parts[3]);
    else if (parts[1] === 'ask') html = vAsk();
    else if (parts[1] === 'done') html = vDone(parts[2]);
    else html = vStaffHome();
  } else {
    const v = parts[1];
    html = v === 'all' ? vAll() : v === 'mkt' ? vMkt(parts[2]) : v === 'ooo' ? vOoo() : v === 'hold' ? vHold() : v === 'shuttle' ? vShuttle() : v === 'safety' ? vSafety() : v === 'sops' ? vSops() : v === 'clips' ? vClips() : v === 'roomslook' ? vRoomsLook() : v === 'lastnight' ? `<div class="wrap narrow in">${header({ back: '#m' })}<h1>Last night’s entry</h1>${vNightSummary()}</div>` : v === 'tip' ? `<div class="wrap narrow in">${header({ back: '#m' })}<h1>Today’s best practice</h1>${(() => { const tip = S.tipFor(me().id); return tip ? `<div class="rosa"><div class="who">${I('light')}Knowledge corner</div><p>${esc(tip.en)}</p><p class="why">${esc(tip.why)} Source: ${esc(tip.source)}.</p></div>` : '<div class="card">No tip today.</div>'; })()}</div>` : v === 'upkeep' ? vUpkeep() : v === 'pip' ? vPip() : v === 'renew' ? vRenew(parts[2], parts[3]) : v === 'assign' ? vAssign() : v === 'vendors' ? vVendors(parts[2]) : v === 'buy' ? vBuy(parts[2]) : v === 'board' ? vBoard('#m') : v === 'team' ? vTeam() : v === 'access' ? (parts[2] === 'history' ? vAccessHistory() : vAccess()) : v === 'roles' ? vRoles() : v === 'role' ? vRole(parts[2]) : v === 'task' ? vTask(parts[2], parts[3]) : v === 'people' ? vPeople() : v === 'person' ? vPerson(parts[2]) : v === 'alerts' ? vAlerts() : v === 'settings' ? vSettings() : v === 'practice' ? vPractice() : v === 'rooms' ? vRooms() : v === 'decide' || !hasBoard() ? vHome() : vLive();
  }
  if (parts[1] !== 'map') mapSel.guest = false;
  const same = h === lastHash; if (!same) document.querySelectorAll('.toast.undo').forEach(x => x.remove()); // an old Undo must not follow you to another screen
  lastHash = h; lastAt = performance.now(); document.body.classList.toggle('still', same); const y = scrollY;
  $app.innerHTML = html + (p && !sess.practice && (!inCloud() || p.owner || S.d.fitToday === 'agreed') ? cheer(parts[1]) : '');
  lbAfter();
  paintScene(p, parts, html);
  if (document.getElementById('sig')) initSig();
  if (document.getElementById('pushState')) paintPush();
  // These screens refresh in place, so a tap far down the page never jumps to the top.
  if (same && /^(m|m\/all|m\/board|m\/decide|s|s\/rooms|s\/eta|s\/map|)$/.test(h)) window.scrollTo(0, y); else if (!h.startsWith('s/task')) window.scrollTo(0, 0);
  maybeOpen(p);
}
// go() followed by render() has already drawn this screen: don't draw it twice.
addEventListener('hashchange', () => { if (location.hash.slice(1) === lastHash && performance.now() - lastAt < 400) return; render(); });
addEventListener('online', () => render()); addEventListener('offline', () => render());

// ---------- events ----------
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button, a'); if (!b) return;
  const d = b.dataset;
  if (d.signin) { sess.pid = d.signin; sess.lang = null; sess.practice = false; saveSess(); go(isMgr(me()) ? 'm' : 's'); render(); return; }
  if (d.pushon !== undefined) { try { await Cloud.enablePush(); toast('Alerts are on for this phone'); } catch (x) { toast(x.message); } paintPush(); return; }
  if (d.fit) {
    if (d.fit === 'agree') { if (!sigDrawn) { toast('Please sign with your finger first'); return; } const sig = document.getElementById('sig').toDataURL('image/png');
      S.hook?.('fit', { answer: 'agreed', shoes: true, signature: sig, text_version: `${FIT_V}-${L()}`, role_id: me().roles[0], device_id: navigator.userAgent.slice(0, 60) }); S.d.fitToday = 'agreed'; S.setAttendance(sess.pid, 'in'); render(); return; }
    if (d.fit === 'help') { S.hook?.('fit', { answer: 'needs_help', shoes: false, text_version: `${FIT_V}-${L()}`, role_id: me().roles[0], device_id: navigator.userAgent.slice(0, 60) }); S.notify({ kind: 'needs-talk', person_id: sess.pid, to: S.lead()?.id }); S.d.fitToday = 'needs_help'; render(); return; }
    fitStep = d.fit; render(); return;
  }
  if (d.abs) {
    const kind = d.abs === 'medical' ? 'medical' : 'not_coming'; const note = d.abs === 'nowords' ? '' : (d.abs === 'not_coming_ok' ? (window.__absNote || '') : '');
    if (d.abs === 'nowords') { fitStep = 'noreason'; render(); return; }
    S.hook?.('absence', { kind, note }); S.notify({ kind: 'absence', person_id: sess.pid, to: S.lead()?.id, label: kind }); S.setAttendance(sess.pid, 'out'); S.d.fitToday = 'absent'; S.d.absKind = kind === 'medical' ? 'medical' : (note ? 'words' : 'none'); fitStep = 'main'; window.__absNote = ''; render(); return;
  }
  if (d.fixit || d.confirmfix) {
    const id = d.fixit || d.confirmfix; const f = document.getElementById((d.fixit ? 'fx-' : 'cf-') + id)?.files?.[0]; if (!f) { toast(T('Take a photo of the room first', 'Primero tome una foto del cuarto')); return; }
    b.disabled = true; try { const path = await Cloud.photo(S, f); await Cloud.rpc(d.fixit ? 'fix_room_issue' : 'confirm_room_issue', { p_id: id, p_photo: path }); await Cloud.pull(S); toast(d.fixit ? T('Sent. The front desk or GM confirms it.', 'Enviado. Recepción o gerente lo confirma.') : T('Confirmed. The room is back in service.', 'Confirmado. El cuarto vuelve al servicio.')); } catch (x) { toast(x.message); } render(); return; }
  if (d.insp) { const [no, ok] = d.insp.split('|'); const note = document.getElementById('in-' + no)?.value || ''; if (ok !== '1' && !note.trim()) { toast(T('Write what needs a fix', 'Escriba qué hay que arreglar')); return; }
    b.disabled = true; try { await Cloud.rpc('inspect_room', { p_room: no, p_pass: ok === '1', p_note: note }); await Cloud.pull(S); toast(ok === '1' ? T('Passed. The room is ready.', 'Aprobado. El cuarto está listo.') : T('Sent back to housekeeping.', 'Devuelto a limpieza.')); } catch (x) { toast(x.message); } render(); return; }
  if (d.release) { const why = document.getElementById('rl-' + d.release)?.value || ''; b.disabled = true; try { await Cloud.rpc('release_room', { p_room: d.release, p_reason: why }); await Cloud.pull(S); toast(T('Room released. Shelby is told.', 'Cuarto liberado.')); } catch (x) { toast(x.message); } render(); return; }
  if ('linsave' in d) { const counts = {}; LINEN.forEach(([en], k) => { counts[en] = +(document.getElementById('ln-' + k)?.value || 0); }); const note = document.getElementById('ln-note')?.value || null;
    b.disabled = true; try { await Cloud.req('/rest/v1/linen_checks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ hotel_id: await Cloud.hotelId(), week_start: mondayIso(), person_id: Cloud.pid, counts, note }]) }); await Cloud.pull(S); toast(T('Saved.', 'Guardado.')); } catch (x) { toast(/duplicate|unique/i.test(x.message) ? T('Already saved this week', 'Ya guardado esta semana') : x.message); } render(); return; }
  if (d.lgsave) { const kind = d.lgsave; const qty = {}; if (kind === 'count') LINEN.forEach(([en], k) => { qty[en] = +(document.getElementById('lc-' + k)?.value || 0); }); const note = kind === 'lint' ? (document.getElementById('lg-note')?.value || null) : null;
    b.disabled = true; try { await Cloud.req('/rest/v1/laundry_log', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ hotel_id: await Cloud.hotelId(), kind, day: todayIso(), person_id: Cloud.pid, qty, note }]) }); await Cloud.pull(S); toast(T('Saved.', 'Guardado.')); } catch (x) { toast(x.message); } render(); return; }
  if (d.punch) { b.disabled = true; try { await Cloud.rpc('punch', { p_kind: d.punch }); await Cloud.pull(S); if (d.punch === 'in') S.d.attendance[Cloud.pid] = 'in'; } catch (x) { toast(x.message); } render(); return; }
  if (d.pkdone) { b.disabled = true; try { await Cloud.rpc('finish_pickup', { p_id: d.pkdone }); await Cloud.pull(S); toast(T('Done. The guest name is cleared.', 'Listo. El nombre del huésped se borró.')); } catch (x) { toast(x.message); } render(); return; }
  if (d.inckind) { incKind = d.inckind; document.querySelectorAll('[data-inckind]').forEach(x => x.setAttribute('aria-pressed', x.dataset.inckind === incKind)); return; }
  if (d.incclose) { try { await Cloud.req('/rest/v1/incidents?id=eq.' + d.incclose, { method: 'PATCH', body: JSON.stringify({ status: 'closed' }) }); await Cloud.pull(S); } catch (x) { toast(x.message); } render(); return; }
  if ('speak' in d) { speakPath(); return; }
  if (d.finstep) { fin.step = d.finstep; render(); return; }
  if (d.oft !== undefined) { const k = +d.oft; fin.oft = fin.oft.includes(k) ? fin.oft.filter(x => x !== k) : [...fin.oft, k]; render(); return; }
  if (d.finitem) { fin.bad = true; fin.items = fin.items.includes(d.finitem) ? fin.items.filter(x => x !== d.finitem) : [...fin.items, d.finitem]; render(); return; }
  if ('finbad' in d) { fin.bad = d.finbad === '1'; render(); return; }
  const afterWorks = () => { fin.step = 'curtains'; render(); };
  const afterCurtains = () => { if (fin.kind !== 'so') { fin.step = 'thermo'; if (fin.temp === undefined) { fin.temp = null; (inCloud() ? Cloud.weather() : Promise.resolve(null)).then(t => { if (fin) { fin.temp = t; render(); } }); } render(); } else finishRoom(true); };
  if ('finok' in d) { afterWorks(); return; }
  if ('curtok' in d) { afterCurtains(); return; }
  if ('curtbad' in d) { if (inCloud() && !sess.practice) try { await Cloud.rpc('report_room_fault', { p_room: String(fin.no), p_items: 'Curtains', p_photo: null }); } catch (x) { toast(x.message); } toast(T('Reported to maintenance.', 'Reportado a mantenimiento.')); afterCurtains(); return; }
  if ('finfault' in d) { if (fin.busy) return; if (!inCloud() || sess.practice) { toast(T('Sample: maintenance would be told now.', 'Muestra: mantenimiento lo sabría ahora.')); fin.bad = false; afterWorks(); return; } fin.busy = true; render(); try { const photo = fin.file ? await Cloud.photo(S, fin.file) : null; await Cloud.rpc('report_room_fault', { p_room: String(fin.no), p_items: fin.items.join(', '), p_photo: photo }); toast(T('Reported. Thank you.', 'Reportado. Gracias.')); fin.busy = false; fin.bad = false; afterWorks(); } catch (x) { toast(x.message); fin.busy = false; render(); } return; }
  if ('finnohold' in d) { if (inCloud() && !sess.practice) try { await Cloud.rpc('report_room_fault', { p_room: String(fin.no), p_items: 'Thermostat will not hold the number', p_photo: null }); } catch (x) { toast(x.message); } toast(T('Reported to maintenance. You can finish the room.', 'Reportado a mantenimiento. Puedes terminar el cuarto.')); finishRoom(false); return; }
  if ('findone' in d) { if ((!fin.tfile && inCloud() && !sess.practice) || fin.busy) return; finishRoom(true); return; }
  if (d.clipdone) { const b = document.getElementById('ytdone'); if (b?.disabled) return; await Cloud.up('clip_views', [{ hotel_id: await Cloud.hotelId(), person_id: Cloud.pid, clip_id: d.clipdone, shift_day: bizDay() }]).catch(x => toast(x.message)); await Cloud.pull(S); toast(T('Thank you. Recorded.', 'Gracias. Registrado.')); go('s'); render(); return; }
  if (d.clipon) { const [id, v] = d.clipon.split('|'); await Cloud.req('/rest/v1/training_clips?id=eq.' + id, { method: 'PATCH', body: JSON.stringify({ enabled: v === '1' }) }).catch(x => toast(x.message)); await Cloud.pull(S); render(); return; }
  if (d.clipsper !== undefined) { await Cloud.req('/rest/v1/hotels?id=eq.' + await Cloud.hotelId(), { method: 'PATCH', body: JSON.stringify({ clips_per_shift: +d.clipsper }) }).catch(x => toast(x.message)); await Cloud.pull(S); render(); return; }
  if (d.rpgo) { if (d.rpgo === '2' && !S.d.rooms.some(r => String(r.no) === String(rp.room).trim())) { toast('That room number is not in this hotel'); return; } rp.room = String(rp.room).trim(); rp.step = +d.rpgo; render(); return; }
  if (d.rpset) { const [k, v] = d.rpset.split('|'); rp[k] = v; render(); return; }
  if (d.rpprob) { const [g, x, h] = d.rpprob.split('|'); Object.assign(rp, { g, problem: x, hazard: h === '1' }); render(); return; }
  if ('rpnew' in d) { rp = null; return; }
  if ('rpsend' in d) { if (rp.busy) return; rp.busy = true; render(); try { let photo = null; if (rp.file && !rp.hazard) photo = await Cloud.photo(S, rp.file);
      await Cloud.rpc('report_room_issue', { p_room: rp.room, p_group: rp.g, p_problem: rp.problem, p_hazard: rp.hazard, p_moved: rp.mv === 'moved' ? rp.moved : '', p_verify: photo ? 'desk_photo' : 'gm', p_photo: photo });
      S.setRoomStatus(rp.room, rp.hazard ? 'ooo' : 'dirty'); toast(rp.hazard ? 'Room blocked as out of order. Management is told.' : 'Sent. The room is held as dirty.'); rp = null; await Cloud.pull(S); go('s/openrooms'); } catch (x) { toast(x.message); rp.busy = false; } render(); return; }
  if (d.fcitem) { fc.items = fc.items.includes(d.fcitem) ? fc.items.filter(x => x !== d.fcitem) : [...fc.items, d.fcitem]; render(); return; }
  if ('fcbad' in d) { fc.bad = d.fcbad === '1'; render(); return; }
  if ('fcok' in d) { fc = null; toast('Thank you. Room recorded as working.'); go('s'); return; }
  if ('fcsend' in d) { if (fc.busy) return; fc.busy = true; render(); try { const photo = fc.file ? await Cloud.photo(S, fc.file) : null; await Cloud.rpc('report_room_fault', { p_room: fc.no, p_items: fc.items.join(', '), p_photo: photo }); toast('Reported to maintenance. Thank you.'); fc = null; await Cloud.pull(S); go('s'); } catch (x) { toast(x.message); fc.busy = false; } render(); return; }
  if (d.issue) { const [id, out] = d.issue.split('|'); try { await Cloud.rpc('decide_room_issue', { p_id: id, p_outcome: out }); const iss = (S.d.issues || []).find(i => i.id === id); S.d.alerts.filter(a => a.kind === 'room-issue' && !a.ack && String(a.room) === String(iss?.room_no)).forEach(a => S.ack(a.id));
      await Cloud.pull(S); toast(out === 'cleaning_mistake' ? 'Recorded. Waiting for the housekeeper’s explanation.' : out === 'repair' ? 'Repair sent to maintenance. No notice.' : 'Closed. Not genuine.'); } catch (x) { toast(x.message); } render(); return; }
  if (d.deep) { await Cloud.up('room_history', [{ hotel_id: await Cloud.hotelId(), room_no: d.deep, kind: 'deep', person_id: Cloud.pid }]).catch(x => toast(x.message)); await Cloud.pull(S); render(); toast('Deep clean recorded'); return; }
  if (d.upkdone) { await Cloud.req('/rest/v1/upkeep_items?id=eq.' + d.upkdone, { method: 'PATCH', body: JSON.stringify({ last_done: bizDay() }) }).catch(x => toast(x.message)); await Cloud.pull(S); render(); toast('Marked done today'); return; }
  if (d.extradone) { S.d.extra = (S.d.extra || []).filter(x => x.id !== d.extradone); S.hook?.('extradone', d.extradone); render(); toast('Marked done. The head housekeeper inspects it.'); return; }
  if (d.imok !== undefined) { S.hook?.('imok', { spot: window.__okpos ? `${window.__okpos.x}%,${window.__okpos.y}px` : '' }); (S.d.imok ||= []).unshift({ person_id: sess.pid, at: new Date().toISOString() }); window.__okpos = null; navigator.vibrate?.(80); toast('Thank you. Next check in 30 minutes.'); render(); return; }
  if (d.keysdone !== undefined) { const n = S.d.night; if (n) { n.keys_made = n.keys_needed; S.hook?.('keys', { day: n.day, keys_made: n.keys_needed }); render(); toast('Keys marked done'); } return; }
  if ('maproom' in d) { mapSel.no = d.maproom; mapSel.guest = false; if (d.maproom) mapSel.f = +d.maproom[0]; else find.k = 0; render(); scrollTo(0, 0); return; }
  if ('mapguest' in d) { if (d.mapguest && mapSel.no && !sess.practice) rotStamp(mapSel.no); mapSel.guest = !!d.mapguest; render(); scrollTo(0, 0); return; }
  if ('fav' in d) { const v = (document.getElementById('favIn')?.value || '').trim(); find.fav = d.fav ? v : ''; find.k = 0; render(); return; }
  if (d.find) { const [k, v] = d.find.split('|'); if (k === 'k') find.k++; else { find[k] = v === 'true' ? true : v === 'false' ? false : v; find.k = 0; } render(); return; }
  if (d.mapfloor) { mapSel = { ...mapSel, f: +d.mapfloor }; render(); return; }
  if (d.nout || d.nlow || d.nocc || d.noccf || d.nrdel !== undefined || d.nradd !== undefined) {
    const f = document.getElementById('nightForm'); if (f) { const fd = new FormData(f); ['occupied', 'arriving', 'leaving', 'ooo', 'gold_diamond', 'keys_needed', 'keys_made', 'extra'].forEach(k => { nd[k] = fd.get(k) ?? nd[k]; }); }
    if (d.noccf) nd.occf = +d.noccf;
    if (d.nocc) nd.occ = nd.occ.includes(d.nocc) ? nd.occ.filter(x => x !== d.nocc) : [...nd.occ, d.nocc];
    if (d.nout) nd.out = nd.out.includes(d.nout) ? nd.out.filter(x => x !== d.nout) : [...nd.out, d.nout];
    if (d.nlow) nd.low = nd.low.includes(d.nlow) ? nd.low.filter(x => x !== d.nlow) : [...nd.low, d.nlow];
    if (d.nrdel !== undefined) nd.not_ready.splice(+d.nrdel, 1);
    if (d.nradd !== undefined) { const r = f.querySelector('[name=nr_room]').value.trim(), w = f.querySelector('[name=nr_why]').value.trim(); if (r && w) nd.not_ready.push({ room: r, why: w }); }
    render(); return;
  }
  if (d.win !== undefined) { const [a, bb] = d.win.split('|'); draft.window_from = a === '' ? null : +a; draft.window_to = bb === '' ? null : +bb; render(); return; }
  if (d.days) { draft.days = d.days === 'wk' ? [1, 2, 3, 4, 5] : null; render(); return; }
  if (d.enter) { const r = S.d.rooms.find(x => x.no === d.enter); roomItem = null; roomFault = false; const start = rstat(r) === 'dirty' && !sess.practice; go('s/room/' + d.enter); render(); if (start) { setRs(r, 'cleaning', () => go('s')); render(); } return; }
  if (d.rdone) { const r = S.d.rooms.find(x => x.no === d.rdone); fin = newFin(d.rdone, r.kind); go('s/finish/' + d.rdone); render(); return; }
  if (d.item) { tapItem(d.item); return; }
  if ('itemx' in d) { roomItem = null; roomFault = false; render(); return; }
  if ('rflt' in d) { faultSent = []; roomFault = true; roomItem = null; render(); return; }
  if (d.rfault) { const [no, k] = d.rfault.split('|'); b.disabled = true; try { if (inCloud() && !sess.practice) await Cloud.rpc('report_room_fault', { p_room: no, p_items: FIN_CHECKS[+k], p_photo: null }); faultSent.push(FIN_CHECKS[+k]); toast(inCloud() && !sess.practice ? T('Reported. It never counts against you.', 'Reportado. Nunca cuenta en tu contra.') : T('Sample: maintenance would be told now.', 'Muestra: mantenimiento lo sabría ahora.')); } catch (x) { toast(x.message); } roomItem = null; render(); return; }
  if (d.rs) { const r = S.d.rooms.find(x => x.no === d.rs); const cur = rstat(r); if (sess.practice) { toast(T('Practice: nothing is saved', 'Práctica: no se guarda nada')); return; } if (inCloud() && cur === 'cleaning' && !window.__ooo && S.isHk(me())) { fin = newFin(d.rs, r.kind); go('s/finish/' + d.rs); render(); return; }
    const nxt = window.__ooo ? (cur === 'ooo' ? 'dirty' : 'ooo') : NEXT_RS[cur]; if (!nxt) { toast(T('Status not known yet. Check your connection.', 'Estado no conocido. Revise su conexión.')); return; } setRs(r, nxt); if (inCloud() && nxt === 'ready' && S.isHk(me()) && !window.__ooo) { Cloud.hotelId().then(hid => Cloud.up('room_history', [{ hotel_id: hid, room_no: String(d.rs), kind: 'cleaned', person_id: Cloud.pid }])).catch(() => {}); fc = null; go('s/check/' + d.rs); } render(); return; }
  if ('oooMode' in d) { window.__ooo = !window.__ooo; b.setAttribute('aria-pressed', window.__ooo); b.textContent = window.__ooo ? 'Tap a room to mark it out of order' : 'Mark a room out of order'; return; }
  if (d.att) { const [pid, st] = d.att.split('|'); S.setAttendance(pid, st); render(); return; }
  if (d.acc) { const [pid, area, l] = d.acc.split('|'); ((S.d.access ||= {})[pid] ||= {}); if (l === 'off') delete S.d.access[pid][area]; else S.d.access[pid][area] = l; S.hook?.('access', { pid, area, level: l === 'off' ? null : l }); render(); toast('Saved and dated'); return; }
  if (d.ht) { const [pid, task] = d.ht.split('|'); const a = ((S.d.htasks ||= {})[pid] ||= []); const on = !a.includes(task); S.d.htasks[pid] = on ? [...a, task] : a.filter(x => x !== task); S.hook?.('htask', { pid, task, on }); render(); toast('Saved and dated'); return; }
  if (d.gm) { S.hook?.('gm', d.gm); S.d.access[d.gm] = Object.fromEntries(['today', 'briefs', 'decisions', 'safety', 'marketing', 'post_studio', 'leads', 'social', 'hiring', 'guest'].map(a => [a, 'do'])); S.d.htasks[d.gm] = ['post_ads', 'read_apps', 'book', 'score', 'offer']; render(); toast('Rosa’s setup saved and dated'); return; }
  if (d.pause) { S.hook?.('pause', { pid: d.pause, active: false }); toast('Access paused. Their file and history are kept.'); return; }
  if (d.lang) { sess.lang = d.lang; saveSess(); render(); return; }
  if (d.act === 'signout') { sess.pid = null; sess.practice = false; saveSess(); if (inCloud()) { Cloud.clear(); sessionStorage.removeItem('omex-sess'); location.hash = ''; location.reload(); return; } go(''); render(); return; }
  if (d.act === 'home') { go(me() && isMgr(me()) && !sess.practice ? 'm' : 's'); return; }
  if (d.act === 'sos') { let sosN = null; if (!sess.practice) { if (inCloud()) { Cloud.rpc('send_sos').then(n => { sosN = +n; const el = document.getElementById('sosmsg'); if (el) el.textContent = sosN > 0 ? T(`${sosN} manager${sosN === 1 ? ' is' : 's are'} told now. If someone is hurt, call 911.`, `${sosN} gerente${sosN === 1 ? ' ya sabe' : 's ya saben'}. Si alguien está herido, llame al 911.`) : T('No manager could be reached in the app. Call 911 and the front desk now.', 'No se pudo avisar a ningún gerente en la app. Llame al 911 y a recepción ahora.'); }).catch(() => { const el = document.getElementById('sosmsg'); if (el) el.textContent = T('SOS did not send. Call 911 and the front desk now.', 'El SOS no se envió. Llame al 911 y a recepción ahora.'); }); } else { S.notify({ kind: 'sos', person_id: sess.pid, to: S.lead()?.id, why: 'Property lead' }); S.save(); } } navigator.vibrate?.([300, 100, 300]);
    const o = document.createElement('div'); o.className = 'sosfull'; o.innerHTML = `${I('alert', 'lg')}<h1>${T('SOS sent', 'SOS enviado')}</h1><p id="sosmsg">${inCloud() && !sess.practice ? T('Sending to managers…', 'Avisando a los gerentes…') : T('Your manager is told now. If someone is hurt, call 911.', 'Su gerente ya sabe. Si alguien está herido, llame al 911.')}</p><button class="btn big" style="background:#fff;color:#8E1F22;max-width:320px">OK</button>`;
    o.querySelector('button').onclick = () => o.remove(); document.body.appendChild(o); return; }
  if (d.ack) { String(d.ack).split(',').forEach(i => { S.ack(i); const a = S.d.alerts.find(x => x.id === i); if (a && a.kind === 'sos') a.on_it = me().name; }); render(); return; }
  if (d.opendec) { openDec = d.opendec; decList = false; render(); return; }
  if (d.act === 'declist') { decList = !decList; render(); return; }
  if (d.act === 'opening') { go('m'); render(); Live.play(greet(me().name)); return; }
  if ('buyform' in d) { buyForm = d.buyform || null; render(); return; }
  // role form helpers
  if (b.closest('[data-group]') && d.val !== undefined) { const g = b.closest('[data-group]'); if (g.hasAttribute('data-multi')) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); else { [...g.children].forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); } return; }
  if (d.tpl !== undefined) {
    const t = TEMPLATES[+d.tpl]; const r = S.upsertRole({ name_en: t[0], name_es: t[1], team: t[2], icon: t[3], shift: '', backup_person_id: '' });
    t[4].forEach(([en, es, when, imp, type]) => S.upsertTask({ role_id: r.id, person_id: null, title_en: en, title_es: es, when, importance: imp, target_min: 10, owner_person_id: null, published: true,
      ...(t[0] === 'Breakfast attendant' ? { window_from: 360, window_to: 600 } : {}), steps: [{ id: 's_' + Math.random().toString(36).slice(2), type, label_en: en, label_es: es, ...(type === 'checklist' ? { items_en: ['Item 1', 'Item 2'], items_es: ['Cosa 1', 'Cosa 2'] } : {}) }] }));
    toast(`${t[0]} added with ${t[4].length + 2} tasks`); go('m/role/' + r.id); return; }
  if (d.delrole) { if (b.dataset.sure) { S.deleteRole(d.delrole); toast('Role deleted'); go('m/roles'); } else { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; } return; }
  // task editor
  if (d.who) {
    if (d.who === 'one' && !draft.person_id) { draft._role = draft.role_id || draft._role; const first = S.d.people.find(p => p.roles.includes(draft._role)) || S.d.people[0]; draft.person_id = first?.id || null; draft.role_id = null; }
    if (d.who === 'role' && draft.person_id) { draft.role_id = draft._role || S.person(draft.person_id)?.roles[0] || null; draft.person_id = null; }
    render(); return; }
  if (d.set) { draft[d.set] = d.set === 'target_min' ? +d.val : d.val; render(); return; }
  if ('addstep' in d) { draft.steps.push({ id: 's_' + Date.now(), type: 'tick', label_en: '', label_es: '' }); render(); return; }
  if (d.delstep !== undefined) { draft.steps.splice(+d.delstep, 1); render(); return; }
  if ('savetask' in d) {
    if (!draft.title_en.trim()) { toast('Give the task a name'); return; }
    if (barTask(draft)) { toast('Bar tasks are switched off for this hotel.'); return; }
    draft.steps.forEach(s => { if (!s.label_en) s.label_en = draft.title_en; });
    if (draft.person_id === '' || (draft.person_id === null && !draft.role_id)) { toast('Choose a role or a person'); return; }
    const t = { ...draft }; delete t._for; delete t._role; S.upsertTask(t); const dest = t.person_id ? 'm/person/' + t.person_id : 'm/role/' + t.role_id; draft = null;
    toast(t.locked ? `Published. Locked at Critical: ${t.locked}` : (t.person_id ? `Published to ${S.person(t.person_id)?.name}` : 'Published to the whole role')); go(dest); return; }
  if (d.deltask) { if (b.dataset.sure) { const dest = draft.person_id ? 'm/person/' + draft.person_id : 'm/role/' + draft.role_id; S.deleteTask(d.deltask); draft = null; toast('Task deleted'); go(dest); } else { b.dataset.sure = 1; b.textContent = 'Tap again'; } return; }
  // practice
  if (d.practice) { sess.mgr = sess.pid; sess.pid = d.practice; sess.practice = true; sess.pdone = []; sess.lang = null; saveSess(); go('s'); render(); return; }
  if (d.act === 'endpractice') { e.preventDefault(); sess.pid = sess.mgr; sess.practice = false; saveSess(); go('m'); render(); return; }
  // settings
  if (d.act === 'copyexport') { try { await navigator.clipboard.writeText(S.exportJSON()); toast('Setup code copied'); } catch { const box = document.getElementById('importBox'); box.value = S.exportJSON(); box.select(); toast('Copy the code from the box'); } return; }
  if (d.act === 'import') { try { S.importJSON(document.getElementById('importBox').value); toast('Setup loaded'); go('m'); render(); } catch (err) { toast('That code didn’t work: ' + err.message); } return; }
  if (d.act === 'reset') { if (b.dataset.sure) { S.reset(); sess.pid = null; saveSess(); go(''); render(); } else { b.dataset.sure = 1; b.textContent = 'Tap again to reset everything'; } return; }
  if (d.copyrole) { const nr = S.copyRole(d.copyrole); toast('Copy made. Rename it and change what you need.'); go('m/role/' + nr.id); return; }
  if ('assign' in d) { S.assignRooms(); toast('Rooms assigned'); render(); return; }
  if (d.askq) { lastAsk = { q: d.askq, hit: S.ask(d.askq, L()) }; render(); return; }
  // hiring
  if (d.approve) { const box = document.getElementById('dt-' + d.approve); S.approveDraft(d.approve, box?.value); toast('Sent'); render(); return; }
  if (d.pick) { const [cid, i] = d.pick.split('/'); S.pickSlot(cid, +i); toast('Booked'); render(); return; }
  if (d.decide) { const [cid, v] = d.decide.split('/'); if (v === 'pass1') { const vid = document.querySelector('[data-group=video] [aria-pressed=true]')?.dataset.val; S.cand(cid).video = vid || 'Google Meet'; }
    S.decide(cid, v, sess.pid); toast(v === 'offer' ? 'Offer drafted. It goes to the GM to approve.' : 'Rosa drafted the next message'); render(); return; }
  if (d.hire) { const np = S.hire(d.hire); toast(`${np.name} added to the team`); render(); return; }
  if (d.jobapprove) { S.job(d.jobapprove).status = 'approved'; S.save(); toast('Ad approved'); render(); return; }
  if (d.jobposted) { const j = S.job(d.jobposted); j.status = 'posted'; j.posted_at = new Date().toISOString(); S.save(); render(); return; }
  if (d.copyad) { const j = S.job(d.copyad); try { await navigator.clipboard.writeText(j.ad_en + '\n\n' + j.ad_es); toast('Ad copied in English and Spanish'); } catch { toast('Copy was blocked here. Select the text above.'); } return; }
  if (d.dismiss) { S.dismiss(d.dismiss); render(); return; }
  if (d.rc) { b.disabled = true; try { const hid = await Cloud.hotelId(); const yes = d.rc === 'yes'; const raw = (b.closest('.rosa')?.querySelector('.rccost')?.value || '').replace(/[$,\s]/g, ''); const cost = raw !== '' && isFinite(+raw) && +raw >= 0 ? Math.round(+raw * 100) / 100 : null; const on = new Date(Date.now() + 30 * 864e5).toLocaleDateString('en-CA', { timeZone: S.db.hotel?.tz || 'America/Chicago' });
    await Cloud.req('/rest/v1/rosa_decisions', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ hotel_id: hid, key_type: 'room', key_id: d.rk, title: d.rt, answer: d.rc, option_taken: yes ? 'Fix the cause once' : null, expected: yes ? `No new fault in room ${d.rk}` : null, check_on: yes ? on : null, cost_usd: cost, decided_by: Cloud.pid }]) });
    await Cloud.pull(S); toast(yes ? 'Saved. Rosa checks room ' + d.rk + ' on ' + on.slice(5, 7) + '/' + on.slice(8) + '/' + on.slice(0, 4) : 'Saved. Rosa will not ask about room ' + d.rk + ' for 7 days'); } catch (x) { toast(x.message); } render(); return; }
  // staff
  if (d.act === 'tipok') { sess.tipDay = S.today(); saveSess(); render(); return; }
  if (d.start) { proof = {}; go(`s/task/${d.start}/0`); return; }
  if (d.proof) { proof[d.proof] = d.pv === '1' && b.classList.contains('bigtick') && !b.closest('.stack') ? (proof[d.proof] ? undefined : 1) : +d.pv; render(); return; }
  if (d.chk) { const a = proof[d.chk] || []; const i = +d.i; proof[d.chk] = a.includes(i) ? a.filter(x => x !== i) : [...a, i]; render(); return; }
  if (d.cnt) { proof[d.sid] = Math.max(0, (+proof[d.sid] || 0) + (+d.cnt)); render(); return; }
  if (d.backStep) { const [tid, n] = d.backStep.split('/'); go(+n > 0 ? `s/task/${tid}/${+n - 1}` : 's'); return; }
  if (d.nextStep) { if (b.disabled) return; const [tid, n] = d.nextStep.split('/'); const t = S.d.tasks.find(x => x.id === tid);
    if (+n + 1 < t.steps.length) go(`s/task/${tid}/${+n + 1}`);
    else { if (sess.practice) { sess.pdone = [...(sess.pdone || []), tid]; saveSess(); } else S.completeTask(tid, sess.pid, { ...proof }); proof = {}; go('s/done/' + tid); }
    return; }
  if (d.act === 'staffhome') { go('s'); return; }
  if (d.act === 'endshift') {
    if (sess.practice) { toast(T('Practice: no alerts sent', 'Práctica: no se envían alertas')); return; }
    const missed = S.closeShift(sess.pid);
    const crit = missed.filter(t => t.importance === 'crit').length;
    toast(missed.length ? T(`${missed.length} not done. ${crit ? 'Your manager is told.' : 'Moved to the list.'}`, `${missed.length} sin terminar. ${crit ? 'Su gerente ya sabe.' : 'Pasa a la lista.'}`) : T('Shift closed. Great work.', 'Turno cerrado. Buen trabajo.'));
    sess.pid = null; saveSess(); setTimeout(() => { go(''); render(); }, 1200); return; }
});

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'areaFind') { const q = el.value.trim().toLowerCase(); let n = 0; document.querySelectorAll('.areas .row').forEach(x => { const on = x.textContent.toLowerCase().includes(q); x.style.display = on ? '' : 'none'; n += on; }); document.getElementById('areaNone').hidden = n > 0; return; }
  if (el.dataset.rp !== undefined && rp) { rp[el.dataset.rp] = el.value; return; }
  if (el.dataset.f && draft) { draft[el.dataset.f] = el.value || (el.dataset.f === 'owner_person_id' ? null : ''); if (el.tagName === 'SELECT') render(); }
  if (el.dataset.step !== undefined && draft) {
    const s = draft.steps[+el.dataset.step]; const f = el.dataset.sf;
    if (f === 'items' || f === 'options') s[f + '_en'] = el.value.split(',').map(x => x.trim()).filter(Boolean);
    else if (f === 'items_es' || f === 'options_es') s[f] = el.value.split(',').map(x => x.trim()).filter(Boolean);
    else s[f] = el.value;
    if (f === 'type') render();
  }
  if (el.dataset.cntin) proof[el.dataset.cntin] = Math.max(0, parseInt(el.value) || 0);
  if (el.dataset.note) proof[el.dataset.note] = el.value;
});

document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.dataset.setcleaner && el.value) { await Cloud.req('/rest/v1/room_issues?id=eq.' + el.dataset.setcleaner, { method: 'PATCH', body: JSON.stringify({ cleaned_by: el.value }) }).catch(x => toast(x.message)); await Cloud.pull(S); render(); return; }
  if (el.id === 'finThermo' && fin) { fin.tfile = el.files[0] || null; render(); return; }
  if (el.id === 'finFault' && fin) { fin.file = el.files[0] || null; render(); return; }
  if (el.id === 'rpPhoto' && rp) { rp.file = el.files[0] || null; render(); return; }
  if (el.id === 'fcPhoto' && fc) { fc.file = el.files[0] || null; render(); return; }
  if (el.dataset.fc) { const n = Math.min(117, Math.max(0, parseInt(el.value))); if (isNaN(n)) return; await Cloud.up('upkeep_forecast', [{ hotel_id: await Cloud.hotelId(), day: el.dataset.fc, rooms_sold: n }], 'hotel_id,day').catch(x => toast(x.message)); await Cloud.pull(S); render(); return; }
  if (el.dataset.upkevery) { const n = Math.min(800, Math.max(1, parseInt(el.value))); if (isNaN(n)) return; await Cloud.req('/rest/v1/upkeep_items?id=eq.' + el.dataset.upkevery, { method: 'PATCH', body: JSON.stringify({ every_days: n }) }).catch(x => toast(x.message)); await Cloud.pull(S); render(); toast('Saved'); return; }
  if (el.id === 'reportFiles' || el.id === 'reportPhoto') {
    const files = [...el.files]; if (!files.length) return; window.__uploading = true; render();
    let ok = 0; for (const f of files) { try { await Cloud.upload(S, f, el.id === 'reportPhoto' ? 'photo' : 'upload'); ok++; } catch (x) { toast(`${f.name}: ${x.message}`); } }
    window.__uploading = false; await Cloud.pull(S).catch(() => {}); render(); toast(ok ? `${ok} file${ok === 1 ? '' : 's'} received` : 'Nothing was sent'); return;
  }
  if (el.dataset.daily) { const rid = el.dataset.daily; S.d.daily = (S.d.daily || []).filter(x => x.role_id !== rid); if (el.value) S.d.daily.push({ role_id: rid, person_id: el.value }); S.hook?.('daily', { role_id: rid, person_id: el.value || null }); toast(el.value ? 'Today’s driver set' : 'Cleared'); return; }
  if (el.dataset.move) { S.moveRoom(el.dataset.move, el.value); toast(`Room ${el.dataset.move} moved`); render(); return; }
  if (el.dataset.photo && el.files?.[0]) {
    const img = new Image(); const url = URL.createObjectURL(el.files[0]);
    img.onload = () => { const c = document.createElement('canvas'); const k = 480 / Math.max(img.width, img.height); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); proof[el.dataset.photo] = c.toDataURL('image/jpeg', .7); URL.revokeObjectURL(url); render(); };
    img.src = url;
  }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id === 'absForm') { e.preventDefault(); const note = new FormData(e.target).get('note').trim(); window.__absNote = note; if (!note) { fitStep = 'noreason'; render(); return; } S.hook?.('absence', { kind: 'not_coming', note }); S.d.absKind = 'words'; S.notify({ kind: 'absence', person_id: sess.pid, to: S.lead()?.id, label: 'not_coming' }); S.setAttendance(sess.pid, 'out'); S.d.fitToday = 'absent'; fitStep = 'main'; window.__absNote = ''; render(); return; }
  if (['supForm', 'itemForm', 'quoteForm'].includes(e.target.id)) {
    e.preventDefault(); const fd = new FormData(e.target); const hid = await Cloud.hotelId(); const id = e.target.id;
    try {
      const nm = (fd.get('name') || '').trim().toLowerCase(); if ((id === 'supForm' && (S.d.suppliers || []).some(x => x.name.trim().toLowerCase() === nm)) || (id === 'itemForm' && (S.d.buys || []).some(x => x.name.trim().toLowerCase() === nm))) { toast('That name is already in your list'); return; }
      if (id === 'supForm') await Cloud.up('suppliers', [{ hotel_id: hid, name: fd.get('name').trim(), how: null, website: ((w) => /^https:\/\/[^\s]+\.[^\s]+$/i.test(w) ? w : null)((fd.get('website') || '').trim()), getting: fd.get('getting').trim() || null }]);
      if (id === 'itemForm') await Cloud.up('buy_items', [{ hotel_id: hid, name: fd.get('name').trim(), per_label: fd.get('label').trim(), per_basis: +fd.get('basis') || 1, per_month: fd.get('month') ? +fd.get('month') : null }]);
      if (id === 'quoteForm') await Cloud.up('price_quotes', [{ hotel_id: hid, item_id: fd.get('item'), supplier_id: fd.get('sup'), pack_qty: +fd.get('qty'), pack_price: +fd.get('price'), delivery_cost: +fd.get('delivery') || 0, getting: fd.get('getting').trim() || null, entered_by: Cloud.pid }]);
      buyForm = null; await Cloud.pull(S); render(); toast('Saved');
    } catch (x) { toast(x.message); }
    return; }
  if (e.target.id === 'extraForm') { e.preventDefault(); const fd = new FormData(e.target); const room = (fd.get('room') || '').trim(); if (!room) { toast('Enter the room number'); return; } const row = { id: crypto.randomUUID(), room_no: room, reason: fd.get('reason'), requested_at: new Date().toISOString() }; (S.d.extra ||= []).unshift(row); S.hook?.('extra', row); toast('Sent to housekeeping'); render(); return; }
  if (e.target.id === 'nightForm') {
    e.preventDefault(); const fd = new FormData(e.target); const iv = (k) => fd.get(k) === '' || fd.get(k) == null ? null : Math.max(0, parseInt(fd.get(k)) || 0);
    const row = { day: bizDay(), occupied: iv('occupied'), arriving: iv('arriving'), leaving: iv('leaving'), ooo: iv('ooo'), gold_diamond: iv('gold_diamond'), keys_needed: iv('keys_needed'), keys_made: iv('keys_made'), extra_people: iv('extra') ? [{ team: 'Housekeeping', n: iv('extra') }] : [], low: nd.low, not_ready: nd.not_ready, out: nd.out, saved_at: new Date().toISOString() };
    const total = (S.d.rooms || []).length || 117; if (row.occupied == null || row.arriving == null || row.leaving == null) { toast('Fill in rooms occupied, arriving and leaving first.'); return; } if (row.occupied > total) { toast(`Only ${total} rooms. Check rooms occupied.`); return; }
    if (nd.occ?.length) { const m = rotLast(), k = dayKey(); nd.occ.forEach(n => { if (!m[n] || m[n] < k) m[n] = k; }); try { localStorage.setItem(ROT_KEY, JSON.stringify(m)); } catch { } } S.d.night = row; S.hook?.('night', row); nd = null; toast('Saved. The morning desk and managers see it now.'); go(isMgr(me()) ? 'm' : 's'); return;
  }
  if (e.target.id === 'cloudForm') {
    e.preventDefault(); const fd = new FormData(e.target); const err = document.getElementById('cloudErr'); err.textContent = 'Signing in…';
    try { const j = await Cloud.signIn(fd.get('code').trim(), fd.get('name').trim(), fd.get('pin').trim()); sess = { pid: j.person_id }; saveSess(); location.hash = ''; location.reload(); }
    catch (x) { err.textContent = x.message; err.style.color = 'var(--red, #ff6b6b)'; }
    return;
  }
  e.preventDefault(); const f = e.target; const fd = new FormData(f);
  const pick = (g) => { const el = f.querySelector(`[data-group="${g}"]`); if (!el) return undefined; const on = [...el.querySelectorAll('[aria-pressed=true]')].map(x => x.dataset.val); return el.hasAttribute('data-multi') ? on : on[0]; };
  if (f.id === 'roleForm') {
    const id = location.hash.split('/')[2];
    const r = S.upsertRole({ ...(id !== 'new' ? { id } : {}), name_en: fd.get('name_en').trim(), name_es: fd.get('name_es').trim(), shift: fd.get('shift').trim(), backup_person_id: fd.get('backup_person_id') || null, ...(fd.has('work_text_en') ? { work_text_en: fd.get('work_text_en').trim(), work_text_es: (fd.get('work_text_es') || '').trim() } : {}), team: pick('team'), icon: pick('icon') || 'users' });
    toast(id === 'new' ? 'Role created with safety basics' : 'Saved'); go('m/role/' + r.id); render();
  }
  if (f.id === 'personForm') {
    const id = location.hash.split('/')[2];
    const np = S.upsertPerson({ ...(id !== 'new' ? { id } : {}), name: fd.get('name').trim(), lang: pick('lang') || 'en', roles: pick('roles') || [], lead: !!pick('lead'), work: { days: (pick('days') || []).map(Number), from: toMin(fd.get('wfrom')), to: toMin(fd.get('wto')) } });
    if (fd.has('phone')) { const c = { person_id: np.id, phone: fd.get('phone').trim(), email: fd.get('email').trim() }, was = contactOf(np.id);
      if (c.phone !== (was.phone || '') || c.email !== (was.email || '')) { S.db.contacts = [...(S.db.contacts || []).filter(x => x.person_id !== np.id), c]; S.save(); S.hook?.('contact', c); } }
    if (inCloud() && id === 'new') { const pin = String(Math.floor(100000 + Math.random() * 900000)); q = q.then(() => Cloud.rpc('set_pin', { p_person: np.id, p_pin: pin })).catch(() => {}); toast(`Saved. ${np.name}’s PIN is ${pin}. Write it down.`); }
    else toast('Saved');
    go('m/people');
  }
  if (f.id === 'jobForm') { const j = S.addJob({ role_id: fd.get('role_id'), pay: (+fd.get('pay') || 0).toFixed(2), shifts: fd.get('shifts').trim(), phone: fd.get('phone').trim(), questions: [0, 1, 2].map(i => (fd.get('q' + i) || '').trim()), questions_es: [0, 1, 2].map(i => (fd.get('qes' + i) || '').trim()) }); go('h/job/' + j.id); }
  if (f.id === 'candForm') { const c = S.addCandidate({ name: fd.get('name').trim(), phone: fd.get('phone').trim(), job_id: fd.get('job_id'), source: pick('source') || 'Text', lang: pick('lang') || 'en' }); toast('Rosa drafted the reply'); go('h/cand/' + c.id); }
  if (f.id === 'askForm') { const q = fd.get('q').trim(); lastAsk = { q, hit: S.ask(q, L()) }; if (q && !lastAsk.hit && !sess.practice) { S.notify({ kind: 'ask', person_id: sess.pid, to: S.lead()?.id, why: 'Property lead', q }); S.save(); } render(); }
  if (f.id === 'hotelForm') { S.d.hotel.name = fd.get('name').trim() || S.d.hotel.name; S.save(); toast('Saved'); render(); }
});

if ('serviceWorker' in navigator && location.protocol !== 'file:' && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => {});

// ---------- shared database ----------
let q = Promise.resolve();
function startCloud() {
  S.cloud = true; setCloudMode(true);
  S.hook = (kind, row, extra) => {
    q = q.then(() => Cloud.push(S, kind, row, extra)).catch(async (x) => {
      toast(/row-level|permission/i.test(x.message) ? 'Not allowed for your access' : 'Could not save: ' + x.message);
      await Cloud.pull(S).catch(() => {}); render();
    });
  };
  setInterval(async () => {
    if (document.hidden) return;
    try { await q; const mePid = Cloud.pid; if (mePid && S.d.attendance && !S.d.attendance[mePid] && !sess.practice && S.d.me?.owner) S.setAttendance(mePid, 'in'); if (await Cloud.pull(S)) { const a = document.activeElement; if (!(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) && !location.hash.startsWith('#s/task')) render(); } } catch {}
  }, 5000);
}
(async () => {
  if (Cloud.load()) {
    try { await Cloud.pull(S); startCloud(); sess.pid = Cloud.pid; saveSess(); }
    catch (x) { Cloud.clear(); sess = {}; saveSess(); }
  }
  render();
})();

{ const _r = render; render = function () { if (location.hash.startsWith('#s/clip/') && document.getElementById('ytp') && document.querySelector('[data-init]')) return; _r(); hydratePhotos(); initClip(); }; }

document.addEventListener('submit', async (e) => {
  const id = e.target.id; if (!['pickupForm', 'incForm', 'setForm', 'roomsAddForm', 'sopForm', 'factsForm', 'sosForm', 'mkPostForm', 'mkRateForm', 'mkLeadForm', 'mkResForm', 'oooForm'].includes(id)) return;
  e.preventDefault(); const fd = new FormData(e.target); const btn = e.target.querySelector('[type=submit]'); if (btn) btn.disabled = true;
  try {
    const hid = await Cloud.hotelId();
    if (id === 'pickupForm') { await Cloud.req('/rest/v1/shuttle_pickups', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ hotel_id: hid, day: todayIso(), guest: fd.get('guest').trim(), place: fd.get('place').trim(), at_time: fd.get('time'), pax: +fd.get('pax') || 1, created_by: Cloud.pid }]) }); await Cloud.pull(S); toast(T('Added.', 'Agregado.')); }
    if (id === 'incForm') { const f = document.getElementById('incPhoto')?.files?.[0]; const path = f ? await Cloud.photo(S, f) : null; await Cloud.rpc('report_incident', { p_kind: incKind, p_place: fd.get('place') || '', p_note: fd.get('note') || '', p_photo: path || '' }); await Cloud.pull(S); toast(T('Sent. Management is told.', 'Enviado. Gerencia ya sabe.')); }
    if (id === 'rotForm') { const profile = { ...(S.d.hotel.profile || {}), rotation: { on: !!fd.get('on'), fill: !!fd.get('fill') } }; await Cloud.req('/rest/v1/hotels?id=eq.' + hid, { method: 'PATCH', body: JSON.stringify({ profile }) }); await Cloud.pull(S); toast(T('Saved.', 'Guardado.')); }
    if (id === 'setForm') { const profile = { ...(S.d.hotel.profile || {}), phone: (fd.get('phone') || '').trim(), address: (fd.get('address') || '').trim() }; const name = (fd.get('name') || '').trim() || S.d.hotel.name; await Cloud.req('/rest/v1/hotels?id=eq.' + hid, { method: 'PATCH', body: JSON.stringify({ name, profile }) }); await Cloud.pull(S); toast(T('Saved.', 'Guardado.')); }
    if (id === 'roomsAddForm') { const fl = +fd.get('floor'), a = +fd.get('from'), z = +fd.get('to'); const skip = new Set(String(fd.get('skip') || '').split(/[ ,]+/).filter(Boolean)); const rows = [];
      for (let n = a; n <= z && rows.length < 200; n++) if (!skip.has(String(n))) rows.push({ hotel_id: hid, room_no: String(n), floor: fl });
      if (!fl || !a || !z || z < a || !rows.length) throw new Error('Check the floor and the first and last room number');
      await Cloud.up('hotel_rooms', rows, 'hotel_id,room_no'); await Cloud.rpc('seed_rooms', { p_rooms: rows.map(r => ({ no: r.room_no, floor: r.floor, kind: 'co' })) }); await Cloud.pull(S); toast(`${rows.length} rooms added.`); }
    if (id === 'sopForm') { const sid = e.target.dataset.sop; await Cloud.req('/rest/v1/sops?id=eq.' + sid, { method: 'PATCH', body: JSON.stringify({ topic_en: fd.get('topic_en').trim(), topic_es: (fd.get('topic_es') || '').trim() || null, words: (fd.get('words') || '').trim(), en: fd.get('en').trim(), es: (fd.get('es') || '').trim() || null, updated_at: new Date().toISOString() }) }); await Cloud.pull(S); toast('Saved'); }
    if (id === 'sosForm') { const off = S.d.people.filter(x => mgrAny(x) && !x.owner && !fd.has('on_' + x.id)).map(x => x.id); await Cloud.rpc('set_sos_prefs', { p_mode: fd.get('mode'), p_off: off }); await Cloud.pull(S); toast('Saved. Shelby always gets SOS.'); }
    if (id === 'factsForm') { const facts = {}; FACTS.forEach(([k]) => { if (fd.get('f_' + k)) facts[k] = fd.get('f_' + k); }); const profile = { ...(S.d.hotel.profile || {}), facts }; await Cloud.req('/rest/v1/hotels?id=eq.' + hid, { method: 'PATCH', body: JSON.stringify({ profile }) }); await Cloud.pull(S); toast('Saved. Rosa will use only these facts.'); }
    if (id === 'mkPostForm') { const f = e.target; const body = { title: fd.get('title').trim(), caption: fd.get('caption').trim(), offer: (fd.get('offer') || '').trim() || null, discount_pct: +(fd.get('disc') || 0), post_day: fd.get('day') || null };
      if (f.dataset.id) await Cloud.req('/rest/v1/mkt_posts?id=eq.' + f.dataset.id, { method: 'PATCH', body: JSON.stringify({ ...body, status: 'draft' }) });
      else await Cloud.req('/rest/v1/mkt_posts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ ...body, hotel_id: hid, created_by: Cloud.pid }]) });
      await Cloud.pull(S); toast('Saved as a draft. It needs your Yes.'); }
    if (id === 'mkRateForm') { await Cloud.req('/rest/v1/mkt_rates?on_conflict=hotel_id,night', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ hotel_id: hid, night: fd.get('night'), current_rate: +fd.get('cur'), market_rate: fd.get('mkt') ? +fd.get('mkt') : null, suggested_rate: +fd.get('sug'), reason: (fd.get('why') || '').trim() || null, sample: false, status: 'suggested' }]) }); await Cloud.pull(S); toast('Added. It needs your Yes.'); }
    if (id === 'mkLeadForm') { await Cloud.req('/rest/v1/mkt_leads', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ hotel_id: hid, org: fd.get('org').trim(), kind: fd.get('kind'), arrive: fd.get('arrive') || null, nights: +fd.get('nights') || null, rooms: +fd.get('rooms') || null, note: (fd.get('note') || '').trim() || null, owner: Cloud.pid }]) }); await Cloud.pull(S); toast('Lead saved.'); }
    if (id === 'mkResForm') { const n = (k) => Math.max(0, Math.round(+fd.get(k) || 0)); await Cloud.req('/rest/v1/mkt_results', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ hotel_id: hid, label: fd.get('label').trim(), channel: fd.get('channel'), views: n('views'), likes: n('likes'), comments: n('comments'), shares: n('shares'), dms: n('dms'), bookings: n('bookings'), revenue: Math.max(0, +fd.get('revenue') || 0), logged_by: Cloud.pid }]) }); await Cloud.pull(S); toast('Results saved.'); }
    if (id === 'oooForm') { await Cloud.rpc('set_room_ooo', { p_room: fd.get('room').trim(), p_from: fd.get('from'), p_to: fd.get('to'), p_reason: fd.get('why') }); await Cloud.pull(S); toast('Saved. The room is off sale for those dates.'); }
    render();
  } catch (x) { toast(x.message); if (btn) btn.disabled = false; }
});


// ---------- marketing and out-of-order dates ----------
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-mk],[data-oooend]'); if (!b) return;
  if (b.dataset.oooend) { b.disabled = true; try { await Cloud.rpc('end_room_ooo', { p_id: b.dataset.oooend }); await Cloud.pull(S); toast('Back on sale from today. The room shows Dirty until cleaned.'); } catch (x) { toast(x.message); } render(); return; }
  const [act, id] = b.dataset.mk.split(':');
  if (act === 'copy') { const t = document.getElementById(id)?.innerText || ''; try { await navigator.clipboard.writeText(t); toast('Copied. Post it yourself.'); } catch { toast('Select the text and copy it.'); } return; }
  b.disabled = true;
  try {
    const patch = (tbl, body) => Cloud.req(`/rest/v1/${tbl}?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    if (act === 'postok') await patch('mkt_posts', { status: 'approved' });
    else if (act === 'postno') await patch('mkt_posts', { status: 'rejected' });
    else if (act === 'rateok') await patch('mkt_rates', { status: 'approved' });
    else if (act === 'rateno') await patch('mkt_rates', { status: 'rejected' });
    else if (['contacted', 'won', 'lost'].includes(act)) await patch('mkt_leads', { stage: act, updated_at: new Date().toISOString() });
    else if (act === 'leaddraft') { const l = (S.d.mkLeads || []).find(x => x.id === id); await patch('mkt_leads', { stage: 'drafted', draft: leadDraft(l), updated_at: new Date().toISOString() }); }
    await Cloud.pull(S);
  } catch (x) { toast(x.message); }
  render();
});
const leadDraft = (l) => `Hello,\n\nThank you for thinking of ${S.d.hotel.name} for ${l.org}${l.arrive ? ' on ' + usDay(l.arrive) : ''}${l.rooms ? ' (about ' + l.rooms + ' rooms' + (l.nights ? ', ' + l.nights + ' nights' : '') + ')' : ''}. We would be glad to host you. Could you tell us the dates, the number of rooms, and whether you need a meeting space or any other needs for the group? We will send a group rate once we have those details.\n\nThank you,\n${S.d.hotel.name}`;
const FACTS = [['breakfast', 'Breakfast'], ['pool', 'Pool'], ['shuttle', 'Airport shuttle'], ['parking', 'Parking']];
function mkIssues(p) {
  const fx = S.d.hotel.profile?.facts || {}; const t = `${p.title} ${p.caption} ${p.offer || ''}`; const out = [];
  if (/\b(bar|beer|wine|cocktails?|liquor|drinks?|happy hour)\b/i.test(t)) out.push('The bar is closed: no bar or drinks.');
  if (/\b(safe|safer|safest|safety|secure|security|guarantee|guaranteed)\b/i.test(t)) out.push('No safety or security promises.');
  const hit = FACTS.filter(([k]) => new RegExp('\\b' + k + '\\b', 'i').test(t));
  const miss = hit.filter(([k]) => !['yes', 'free'].includes(fx[k] || '')); if (miss.length) out.push(`Not confirmed in Settings: ${miss.map(x => x[1].toLowerCase()).join(', ')}.`);
  if (/\bfree\b/i.test(t) && (!hit.length || hit.some(([k]) => fx[k] !== 'free'))) out.push('“Free” is only for something confirmed as free in Settings.');
  return out;
}
const MK_TABS = [['posts', 'Posts', 'post_studio'], ['rates', 'Rates', 'rates'], ['leads', 'Leads', 'leads'], ['results', 'Results', 'social']];
const mkChip = (st) => `<span style="font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${st === 'approved' || st === 'won' ? 'var(--ok)' : st === 'rejected' || st === 'lost' ? 'var(--red)' : 'var(--muted)'};flex:none;white-space:nowrap">${esc(st === 'suggested' ? 'Needs your Yes' : st === 'draft' ? 'Draft' : st)}</span>`;
function vMkt(tab) {
  const tabs = MK_TABS.filter(t => canSee(t[2]));
  const cur = tabs.find(t => t[0] === tab) || tabs[0];
  const maxD = S.d.hotel.mkt_max_discount ?? 10, lim = S.d.hotel.mkt_rate_limit ?? 10;
  const head = `<div class="wrap narrow in">${header({ back: '#m' })}<p class="eye">Rosa marketing</p><h1>Marketing</h1>
  <div class="card" style="color:var(--muted);font-size:14px"><b style="color:var(--fg);display:block;margin-bottom:4px">Not connected yet</b> No Facebook or Instagram account, no Hilton rate feed and no OnQ link. Nothing is posted or sent. Rosa drafts and you decide. Approved posts are for you to post yourself. Approved rates are for you to enter in OnQ. Sample items say Sample. No bar or drinks. Discounts stop at ${maxD}%.</div>`;
  if (!cur) return head + `<div class="card" style="margin-top:16px;color:var(--muted)">You don’t have a marketing area switched on. Ask the owner.</div></div>`;
  const nav = `<div class="chips" style="margin:16px 0">${tabs.map(t => `<a class="chip" href="#m/mkt/${t[0]}" aria-pressed="${t[0] === cur[0]}">${t[1]}</a>`).join('')}</div>`;
  const dof = canDo(cur[2]);
  let body = '';
  if (cur[0] === 'posts') {
    const L = S.d.mkPosts || [];
    body = `<h2>Daily post drafts<span class="n">${L.filter(x => x.status === 'draft').length} to decide</span></h2><div class="stack">${L.map(p => `<div class="card"><div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start"><b>${esc(p.title)}</b>${mkChip(p.status)}</div>
      <div style="color:var(--muted);font-size:13px;margin:4px 0 10px">${esc((p.channels || []).join(' · '))}${p.post_day ? ' · ' + usDay(p.post_day) : ''}${p.offer ? ' · ' + esc(p.offer) : ''}${p.discount_pct ? ' · ' + p.discount_pct + '% (limit ' + maxD + '%)' : ''}</div>
      <div id="pc-${esc(p.id)}" style="white-space:pre-wrap">${esc(p.caption)}</div>
      ${p.status === 'draft' && mkIssues(p).length ? `<div class="rosa" style="margin-top:12px"><div class="who">${I('spark')}Rosa can’t use this wording</div><p>${mkIssues(p).map(esc).join(' ')}</p><p class="why">Change the post, or confirm the fact in Settings.</p></div>` : ''}
      ${p.status === 'draft' && dof ? `<div class="foot">${mkIssues(p).length ? '' : `<button class="btn pri" data-mk="postok:${esc(p.id)}">${I('check')}Approve</button>`}<button class="btn" data-mk="postno:${esc(p.id)}">No</button></div>
        <details style="margin-top:12px"><summary style="cursor:pointer;color:var(--muted)">Change</summary>${mkPostForm(p)}</details>` : ''}
      ${p.status === 'approved' ? (mkIssues(p).length ? `<div class="rosa" style="margin-top:12px"><div class="who">${I('spark')}Check before you post</div><p>${mkIssues(p).map(esc).join(' ')}</p><p class="why">This was approved before the rule. Change it or confirm the fact in Settings first.</p></div>` : `<p style="color:var(--muted);font-size:13px;margin:10px 0 0">Approved${p.decided_by ? ' by ' + esc(mkName(p.decided_by)) : ''}. Not posted: no account is linked.</p><div class="foot"><button class="btn" data-mk="copy:pc-${esc(p.id)}">${I('doc')}Copy the post</button></div>`) : ''}
      ${p.status === 'rejected' ? `<p style="color:var(--muted);font-size:13px;margin:10px 0 0">Declined. Nothing was posted.</p>` : ''}</div>`).join('') || '<div class="card" style="color:var(--muted)">No drafts yet.</div>'}</div>
      ${dof ? `<h2>New draft</h2><div class="card">${mkPostForm(null)}</div>` : ''}`;
  } else if (cur[0] === 'rates') {
    const L = S.d.mkRates || [];
    body = `<h2>Rate suggestions<span class="n">${L.filter(x => x.status === 'suggested').length} to decide</span></h2><p class="sub" style="margin-top:0">Rosa never changes your price. A change is limited to $${lim} either way. Market and Hilton advice are not read automatically yet: they are typed or sample numbers.</p><div class="stack">${L.map(r => `<div class="card"><div style="display:flex;justify-content:space-between;gap:12px"><b>${usDay(r.night)}</b>${mkChip(r.status)}</div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0;text-align:center"><div><span style="display:block;color:var(--muted);font-size:12px">YOURS NOW</span><b>$${+r.current_rate}</b></div><div><span style="display:block;color:var(--muted);font-size:12px">MARKET</span><b>${r.market_rate != null ? '$' + +r.market_rate : '–'}</b></div><div><span style="display:block;color:var(--muted);font-size:12px">ROSA</span><b>$${+r.suggested_rate}</b></div></div>
      <p style="margin:0;color:var(--muted);font-size:14px">${r.sample ? '<b>Sample.</b> ' : ''}${esc((r.reason || '').replace(/^Sample: /, '').replace(/^./, ch => ch.toUpperCase()))}</p>
      ${r.status === 'suggested' && dof ? (+r.suggested_rate === +r.current_rate ? '' : `<div class="foot"><button class="btn pri" data-mk="rateok:${esc(r.id)}">${I('check')}Set $${+r.suggested_rate}</button><button class="btn" data-mk="rateno:${esc(r.id)}">No</button></div>`) : ''}
      ${r.status === 'approved' ? `<p style="margin:10px 0 0;font-size:13px;color:var(--muted)">Approved. Enter $${+r.suggested_rate} in OnQ yourself. Nothing was sent.</p>` : ''}</div>`).join('') || '<div class="card" style="color:var(--muted)">No rate suggestions.</div>'}</div>
      ${dof ? `<h2>Add a night</h2><div class="card"><form id="mkRateForm"><label class="f" style="margin-top:0">Night</label><input class="inp" type="date" name="night" required><label class="f">Your rate now ($)</label><input class="inp" type="number" step="1" min="0" name="cur" required><label class="f">Market rate ($, optional)</label><input class="inp" type="number" step="1" min="0" name="mkt"><label class="f">Rosa’s suggested rate ($)</label><input class="inp" type="number" step="1" min="0" name="sug" required><label class="f">Why</label><input class="inp" name="why" placeholder="Slow pickup, market is lower"><div class="foot"><button class="btn pri" type="submit">Add</button></div></form></div>` : ''}`;
  } else if (cur[0] === 'leads') {
    const L = S.d.mkLeads || [];
    body = `<h2>Group leads<span class="n">${L.filter(x => !['won', 'lost'].includes(x.stage)).length} open</span></h2><p class="sub" style="margin-top:0">Rosa drafts a reply. Rosa never sends it. Read it, copy it and send it yourself.</p><div class="stack">${L.map(l => `<div class="card"><div style="display:flex;justify-content:space-between;gap:12px"><b>${esc(l.org)}</b>${mkChip(l.stage)}</div>
      <div style="color:var(--muted);font-size:13px;margin:4px 0">${esc(l.kind)}${l.arrive ? ' · arrive ' + usDay(l.arrive) : ''}${l.rooms ? ' · ' + l.rooms + ' rooms' : ''}${l.nights ? ' · ' + l.nights + ' nights' : ''}</div>${l.note ? `<p style="margin:6px 0 0">${esc(l.note)}</p>` : ''}
      ${l.draft ? `<div class="rosa" style="margin-top:12px"><div class="who">${I('spark')}Rosa’s draft</div><div id="ld-${esc(l.id)}" style="white-space:pre-wrap">${esc(l.draft)}</div><div class="foot"><button class="btn" data-mk="copy:ld-${esc(l.id)}">${I('doc')}Copy</button></div></div>` : ''}
      ${dof && !['won', 'lost'].includes(l.stage) ? `<div class="foot" style="flex-wrap:wrap">${l.draft ? '' : `<button class="btn pri" data-mk="leaddraft:${esc(l.id)}">${I('spark')}Rosa drafts a reply</button>`}<button class="btn" data-mk="contacted:${esc(l.id)}">Contacted</button><button class="btn" data-mk="won:${esc(l.id)}">Won</button><button class="btn" data-mk="lost:${esc(l.id)}">Lost</button></div>` : ''}</div>`).join('') || '<div class="card" style="color:var(--muted)">No leads yet.</div>'}</div>
      ${dof ? `<h2>Add a lead</h2><div class="card"><form id="mkLeadForm"><label class="f" style="margin-top:0">Group or company</label><input class="inp" name="org" required><label class="f">Kind</label><select class="inp" name="kind"><option value="group">Group</option><option value="event">Event</option><option value="corporate">Corporate</option></select><label class="f">Arrive</label><input class="inp" type="date" name="arrive"><label class="f">Rooms</label><input class="inp" type="number" min="1" name="rooms"><label class="f">Nights</label><input class="inp" type="number" min="1" name="nights"><label class="f">Note</label><input class="inp" name="note"><div class="foot"><button class="btn pri" type="submit">Save lead</button></div></form></div>` : ''}`;
  } else {
    const L = S.d.mkRes || []; const sum = (k) => L.reduce((a, x) => a + (+x[k] || 0), 0);
    body = `<h2>Results<span class="n">${L.length}</span></h2><p class="sub" style="margin-top:0">Typed by hand. The app does not read Facebook or Instagram yet. Revenue is what the desk logged.</p>
      <div class="card" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;text-align:center">${[['VIEWS', sum('views')], ['DMS', sum('dms')], ['BOOKINGS', sum('bookings')], ['REVENUE', '$' + Math.round(sum('revenue'))]].map(([k, v]) => `<div><span style="display:block;color:var(--muted);font-size:12px">${k}</span><b>${v}</b></div>`).join('')}</div>
      <div class="stack" style="margin-top:12px">${L.map(x => `<div class="card"><div style="display:flex;justify-content:space-between;gap:12px"><b>${esc(x.label)}</b><span style="color:var(--muted);font-size:13px;flex:none">${esc(x.channel)}</span></div><div style="color:var(--muted);font-size:14px;margin-top:6px">${x.views} views · ${x.likes} likes · ${x.comments} comments · ${x.shares} shares · ${x.dms} DMs · ${x.bookings} booking${x.bookings === 1 ? '' : 's'} · $${Math.round(+x.revenue)}</div></div>`).join('') || '<div class="card" style="color:var(--muted)">Nothing logged yet.</div>'}</div>
      ${dof ? `<h2>Log a post’s results</h2><div class="card"><form id="mkResForm"><label class="f" style="margin-top:0">Post</label><input class="inp" name="label" required><label class="f">Channel</label><select class="inp" name="channel"><option>Facebook</option><option>Instagram</option></select><div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px">${[['views', 'Views'], ['likes', 'Likes'], ['comments', 'Comments'], ['shares', 'Shares'], ['dms', 'DMs'], ['bookings', 'Bookings'], ['revenue', 'Revenue ($)']].map(([k, n]) => `<div><label class="f">${n}</label><input class="inp" type="number" min="0" name="${k}" value="0"></div>`).join('')}</div><div class="foot"><button class="btn pri" type="submit">Save</button></div></form></div>` : ''}`;
  }
  return head + nav + body + '</div>';
}
function mkPostForm(p) {
  return `<form id="mkPostForm" ${p ? `data-id="${esc(p.id)}"` : ''}><label class="f" style="margin-top:0">Title</label><input class="inp" name="title" value="${esc(p?.title || '')}" required><label class="f">Post words</label><textarea class="inp" name="caption" rows="4" required>${esc(p?.caption || '')}</textarea><label class="f">Offer (optional)</label><input class="inp" name="offer" value="${esc(p?.offer || '')}"><label class="f">Discount % (limit ${S.d.hotel.mkt_max_discount ?? 10})</label><input class="inp" type="number" min="0" max="${S.d.hotel.mkt_max_discount ?? 10}" name="disc" value="${p?.discount_pct || 0}"><label class="f">Post on</label><input class="inp" type="date" name="day" value="${esc(p?.post_day || '')}"><div class="foot"><button class="btn pri" type="submit">${p ? 'Save change' : 'Save draft'}</button></div></form>`;
}
function vOoo() {
  const L = S.d.ooo || []; const dof = canDo('today'); const t = todayIso();
  return `<div class="wrap narrow in">${header({ back: '#m' })}<p class="eye">Rooms</p><h1>Out of order rooms</h1><p class="sub">A room listed here is off sale for its dates. The board shows it as Out of order and it is never offered as ready.</p>
  <div class="stack">${L.map(o => `<div class="card"><div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start"><b>Room ${esc(o.room_no)}</b><span style="color:var(--muted);font-size:13px;flex:none">${usDay(o.from_day)} to ${usDay(o.to_day)}</span></div><p style="margin:6px 0 0;color:var(--muted)">${esc(o.reason || '')}${o.from_day <= t && o.to_day >= t ? ' · off sale today' : ' · starts later'}</p>${dof ? `<div class="foot"><button class="btn" data-oooend="${esc(o.id)}">Back on sale today</button></div>` : ''}</div>`).join('') || '<div class="card" style="color:var(--muted)">No rooms are out of order.</div>'}</div>
  ${dof ? `<h2>Take a room off sale</h2><div class="card"><form id="oooForm"><label class="f" style="margin-top:0">Room number</label><input class="inp" name="room" inputmode="numeric" required><label class="f">From</label><input class="inp" type="date" name="from" value="${t}" required><label class="f">To (last night)</label><input class="inp" type="date" name="to" value="${t}" required><label class="f">Reason</label><input class="inp" name="why" placeholder="Water damage, new carpet" required><div class="foot"><button class="btn pri" type="submit">Save</button></div></form></div>` : ''}</div>`;
}
