// Shelby's first screen: every room as a small box by floor, then everyone on the clock.
// Tap a room or a person and a panel opens beside the board (full screen on a phone).
// Rooms come from the room board, people from their clock-ins. Facts about a person are plain counts, never a score.
import { Cloud } from './cloud.js';
let X = null; // { S, I, esc, T, L, me, header, render, toast, inCloud, rstat, setRs, canSee, canDo, decN, dueN, top, isDesk }
export function liveInit(ctx) { X = ctx; bind(); bindDrag(); setInterval(() => { if (document.hidden || !X.me()) return; const was = eta; if (/^(#m|#s|#s\/eta)?$/.test(location.hash)) etaRefresh(); if (eta !== was && /^#s/.test(location.hash)) again(); }, 15e3); setInterval(() => { if (atHome() && !document.hidden && Object.values(X.S.d.timers || {}).some(t => t.started_at && !t.finished_at)) again(); }, 20e3); }

const ST = { ready: ['Ready', 'Listo'], cleaning: ['Cleaning', 'Limpiando'], check: ['To check', 'Por revisar'], dirty: ['Dirty', 'Sucio'], ooo: ['Out', 'Fuera'], unknown: ['Not known', 'No se sabe'] };
const LONG = { ready: 'Ready', cleaning: 'Being cleaned', check: 'Waiting for a check', dirty: 'Dirty', ooo: 'Out of order', unknown: 'Not known right now' };
const PRAISE = ['You are doing a great job. Thank you for taking care of the quality of the room along with that.', 'Está haciendo un gran trabajo. Gracias por cuidar también la calidad del cuarto.'];
const QUICK = { help: ['Do you need help with this room?', '¿Necesita ayuda con este cuarto?'], more: ['Can you take one more room?', '¿Puede tomar un cuarto más?'], call: ['Please call me', 'Por favor llámeme'], desk: ['Please come to the front desk', 'Por favor venga a recepción'], praise: PRAISE };
const QLABEL = { praise: 'Say thank you' };
// The switch above the rooms. Dirty shows today's cleaning: still to clean, being cleaned and cleaned today. It never hides a room that is over time or out of order.
const VIEW = { all: ['All rooms', 'Todos'], prep: ['Dirty', 'Sucios'], ready: ['Available', 'Disponibles'] };
// The words beside the colours. Green is only for rooms cleaned today, so a green floor means the work there is done.
const KEY = { done: ['Cleaned today', 'Limpios hoy'], cleaning: ['Being cleaned', 'En limpieza'], check: ['To check', 'Por revisar'], dirty: ['To clean', 'Por limpiar'], ready: ['No cleaning needed', 'Sin limpieza hoy'], ooo: ['Out of order', 'Fuera de servicio'], unknown: ST.unknown };
const inPrep = (k) => k === 'dirty' || k === 'cleaning' || k === 'check';
let view = 'all', filt = '', sel = null, msgOpen = false, draft = '', quick = '', busy = false, prev = {}, was = {}, opened = 0;
const facts = new Map(), urls = new Map();
const atHome = () => /^(#m)?$/.test(location.hash);
const first = (n) => String(n || '').split(' ')[0];
const initials = (n) => String(n || '?').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const tz = () => X.S.d.hotel.tz || 'America/Chicago';
const clock = (iso) => new Date(iso).toLocaleTimeString('en-US', { timeZone: tz(), hour: 'numeric', minute: '2-digit' });
const mins = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const hm = (m) => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}${m % 60 ? ':' + String(m % 60).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };

// ---------- who is here ----------
function nowLocal() {
  const g = new Intl.DateTimeFormat('en-US', { timeZone: tz(), hour: 'numeric', minute: 'numeric', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date()); const v = (k) => g.find(x => x.type === k).value;
  return { m: +v('hour') * 60 + +v('minute'), d: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(v('weekday')) + 1 };
}
export function team() {
  const S = X.S, live = new Map((S.d.live || []).map(r => [r.person_id, r])), n = nowLocal(), out = [];
  S.d.people.filter(p => !p.owner && p.id !== X.me()?.id).forEach(p => {
    const l = live.get(p.id), ps = l?.punches || [], last = ps[ps.length - 1]?.[0];
    if (l && last && last !== 'out') {
      let brk = 0, b = null; ps.forEach(([k, at]) => { if (k === 'break_start') b = +new Date(at); else if (k === 'break_end' && b) { brk += new Date(at) - b; b = null; } }); if (b) brk += Date.now() - b;
      out.push({ p, st: last === 'break_start' ? 'brk' : 'on', in_at: l.in_at, since: ps[ps.length - 1][1], ms: Date.now() - new Date(l.in_at) - brk, photo: l.photo }); return;
    }
    const w = p.work || {}, late = l?.late ?? (w.from != null && w.to != null && w.from < w.to && (!(w.days || []).length || w.days.includes(n.d)) && n.m > w.from + 5 && n.m < w.to ? n.m - w.from : 0);
    if (late && last !== 'out' && (S.d.attendance || {})[p.id] !== 'out') out.push({ p, st: 'late', late });
  });
  const rank = (x) => x.st === 'late' ? 9 : ({ 'Front office': 0, Housekeeping: 1, Maintenance: 2 })[S.role(x.p.roles[0])?.team] ?? 3;
  return out.sort((a, b) => rank(a) - rank(b));
}
const roleName = (p) => X.S.role(p.roles[0])?.name_en || 'Team';
const isLaundry = (p) => p.roles.some(x => X.S.role(x)?.team === 'Laundry' || /laundry/i.test(X.S.role(x)?.name_en || ''));
const cleans = (p) => X.S.isHk(p) && !isLaundry(p);
// Cleaned today: ready now, and it was on today's cleaning list or someone finished it today.
const cleanedToday = (r) => X.rstat(r) === 'ready' && (r.kind === 'co' || r.kind === 'so' || !!(X.S.d.timers || {})[r.no]?.finished_at);
const roomsOf = (id) => X.S.d.plan?.day === X.S.today() ? X.S.roomsFor(id).filter(r => r.no) : [];

// ---------- time in a room ----------
// Minutes since the housekeeper started, without breaks. Over the target reads as "may need help"; it never leads to a notice.
export const pace = () => ({ co: 30, so: 15, praise: false, ...(X.S.d.hotel.profile?.pace || (X.inCloud() ? {} : { praise: true })) });
const EARLY_SHOWN = 20 * 60e3;
function timer(r, k) {
  const t = (X.S.d.timers || {})[r.no]; if (!t?.started_at) return null; const who = X.S.person(t.person_id);
  if (k === 'cleaning' && !t.finished_at) {
    const a = +new Date(t.started_at), ps = (X.S.d.live || []).find(x => x.person_id === t.person_id)?.punches || []; let brk = 0, b = null;
    ps.forEach(([kind, at]) => { const v = Math.max(a, +new Date(at)); if (kind === 'break_start') b = v; else if (b != null) { brk += v - b; b = null; } }); if (b != null) brk += Date.now() - b;
    const min = Math.max(0, Math.round((Date.now() - a - brk) / 60e3)), tgt = t.target_min;
    return { min, tgt, who, over: tgt && min > tgt ? min - tgt : 0, on: true };
  }
  if (k !== 'ready' || !t.finished_at) return null;
  return { min: t.took_min, tgt: t.target_min, who, pace: t.pace, done: t.finished_at, early: t.pace === 'early' ? t.target_min - t.took_min : 0, fresh: Date.now() - new Date(t.finished_at) < EARLY_SHOWN, look: t.pace === 'check' && !t.checked_at };
}
const thanked = (no) => (X.S.d.msgs || []).some(m => m.quick === 'praise' && m.room === no && usDay(m.at) === X.S.today());
const usDay = (iso) => new Date(iso).toLocaleDateString('en-US', { timeZone: tz(), month: '2-digit', day: '2-digit', year: 'numeric' });
// On this device only (no shared database): the same rules the database applies.
function localRoom(r, was, now) {
  const S = X.S, ts = (S.db.timers ||= {}), t = ts[r.no], me = X.me(), cfg = pace(); if (was === now) return;
  if (now === 'cleaning') {
    if (was === 'ready' && t?.finished_at && Date.now() - new Date(t.finished_at) < 90e3) { ts[r.no] = { ...t, finished_at: null, took_min: null, pace: null }; return; }
    ts[r.no] = { no: r.no, person_id: S.isHk(me) ? me.id : S.db.plan?.by?.[r.no] || null, started_at: new Date().toISOString(), target_min: { co: cfg.co, so: cfg.so }[r.kind] || null }; return;
  }
  if (was !== 'cleaning' || !t?.started_at || t.finished_at) return;
  if (now !== 'ready') { delete ts[r.no]; return; }
  const m = timer(r, 'cleaning').min, g = t.target_min; Object.assign(t, { finished_at: new Date().toISOString(), took_min: m, pace: !g ? null : m * 2 < g ? 'check' : m <= g - 2 ? 'early' : m > g ? 'over' : 'ok' });
  const own = S.db.people.find(p => p.owner || /managing partner|owner/i.test(p.roles.map(x => S.role(x)?.name_en).join())) || S.db.people[0], ms = (S.db.msgs ||= []);
  const today = ms.filter(x => x.to === t.person_id && x.quick === 'praise' && x.room && usDay(x.at) === S.today());
  if (t.pace === 'early' && cfg.praise && t.person_id && t.person_id === me?.id && today.length < 3 && !today.some(x => x.room === r.no)) ms.unshift({ id: 'm' + Date.now(), from: own.id, to: t.person_id, body: S.person(t.person_id).lang === 'es' ? cfg.es || PRAISE[1] : cfg.en || PRAISE[0], quick: 'praise', room: r.no, took: m, target: g, at: new Date().toISOString(), read_at: null });
}
// ---------- "ready by" times for the front desk ----------
// Rosa works them out from the start time, the target, today's real speed and the check afterwards.
// Asked again every 5 minutes, or at once when a room changes. No names or speeds of people: the desk gets rooms and times.
let eta = null, etaAt = 0, etaSig = '', etaBusy = false, news = [];
const EVERY = 5 * 60e3, up5 = (ms) => new Date(Math.ceil(ms / 3e5) * 3e5).toISOString();
const promKey = () => `omex-eta-${X.S.d.hotel.name}-${X.S.today()}`;
const getProm = () => { try { return JSON.parse(localStorage.getItem(promKey()) || '{}'); } catch { return {}; } };
const setProm = (p) => { try { localStorage.setItem(promKey(), JSON.stringify(p)); } catch { /* full or private: only the "was" time is lost */ } };
const etaUser = () => { const p = X.me(); return !!p && (X.isDesk(p) || X.canSee('today')); };
// How today's real speed compares with the target: per person after 2 rooms, for the hotel after 3, otherwise as planned.
function speedOf(ts) {
  const f = (l, min) => l.length >= min ? Math.min(1.5, Math.max(.7, l.reduce((s, t) => s + t.took_min / t.target_min, 0) / l.length)) : null, hf = f(ts, 3) ?? 1;
  return (id) => f(ts.filter(t => t.person_id === id), 2) ?? hf;
}
const doneTimers = () => Object.values(X.S.d.timers || {}).filter(t => t.took_min != null && t.target_min && (t.pace !== 'check' || t.checked_at));
// Every room still to do today: when it should be ready, working through each housekeeper's list in order.
function forecast(tm) {
  const S = X.S, cfg = pace(), chk = cfg.check ?? 5, of = speedOf(doneTimers()), held = new Set([...(S.d.hold || [])].filter(i => i.status !== 'repair_released').map(i => String(i.room_no))), at = {}, free = {}; let none = 0;
  if (S.d.plan?.day !== S.today() && !Object.keys(S.d.timers || {}).length) return { at, none: S.d.rooms.filter(r => X.rstat(r) === 'dirty').length };
  S.d.rooms.forEach(r => { const t = timer(r, X.rstat(r)); if (!t?.on || held.has(r.no)) return; const id = t.who?.id || '', lft = Math.max((t.tgt || 20) * of(id) - t.min, 5); free[id] = (free[id] || 0) + lft; at[r.no] = Date.now() + (free[id] + chk) * 6e4; });
  const on = new Set(tm.filter(t => t.st !== 'late').map(t => t.p.id)), by = S.d.plan?.day === S.today() ? S.d.plan.by || {} : {};
  on.forEach(id => roomsOf(id).forEach(r => { if (X.rstat(r) !== 'dirty' || !cfg[r.kind] || held.has(r.no)) return; free[id] = (free[id] || 0) + cfg[r.kind] * of(id); at[r.no] = Date.now() + (free[id] + chk) * 6e4; }));
  S.d.rooms.forEach(r => { if (X.rstat(r) === 'dirty' && !on.has(by[r.no])) none++; });
  Object.keys(at).forEach(k => { at[k] = Math.ceil(at[k] / 3e5) * 3e5; }); return { at, none };
}
let ahead = 0, fc = { at: {}, none: 0 }, base = 0;
const STEP = 5 * 6e4, start = () => Math.floor(Date.now() / STEP) * STEP;
function aheadBar() {
  const { I, T } = X, last = Math.max(0, ...Object.values(fc.at)); if (!last) return ''; base = start(); if (ahead && ahead <= base) ahead = 0; if (ahead > last) ahead = last;
  const c = new Date(base), three = new Date(c.toLocaleString('en-US', { timeZone: tz() })), off = (15 * 60 - three.getHours() * 60 - three.getMinutes()) * 6e4, ci = off > 0 && base + off < last ? base + off : 0;
  return `<div class="lbah${ahead ? ' on' : ''}"><div class="lbaht"><b id="lbaht"></b><span id="lbahn"></span></div><input type="range" id="lbah" min="0" max="${(last - base) / STEP}" value="${ahead ? Math.round((ahead - base) / STEP) : 0}" aria-label="${T('Slide to see which rooms are ready later', 'Deslice para ver qué cuartos estarán listos')}"><div class="lbahb"><button class="chip" data-lbah="0">${T('Now', 'Ahora')}</button>${ci ? `<button class="chip ci" data-lbah="${ci}">3 PM check-in</button>` : ''}<button class="chip" data-lbah="${last}">${T('All done', 'Todo listo')}</button></div></div>`;
}
// Moves with the finger: only classes and words change, the board is not drawn again.
function showAhead() {
  const { T, S } = X, h = document.getElementById('lbaht'); if (!h) return; let k = 0;
  Object.values(fc.at).forEach(v => { if (ahead && v <= ahead) k++; });
  document.querySelectorAll('.lbb [data-lbr]').forEach(e => e.classList.toggle('will', !!ahead && fc.at[e.dataset.lbr] <= ahead));
  const now = S.d.rooms.filter(r => X.rstat(r) === 'ready').length;
  h.textContent = ahead ? `${T('About', 'Como a las')} ${clock(ahead)}` : T('Slide to look ahead', 'Deslice para ver más tarde');
  document.getElementById('lbahn').textContent = ahead ? `${now + k} ${T('of', 'de')} ${S.d.rooms.length} ${T('ready', 'listos')}, ${k} ${T('more than now', 'más que ahora')}` : `${now} ${T('ready now', 'listos ahora')}${fc.none ? `. ${fc.none} ${T('dirty with nobody working on them', 'sucios sin nadie en turno')}` : ''}`;
  h.closest('.lbah').classList.toggle('on', !!ahead); const i = document.getElementById('lbah'); i.style.setProperty('--v', (+i.max ? i.value / i.max * 100 : 0) + '%');
}
function localEta() {
  const S = X.S, cfg = pace(), chk = cfg.check ?? 5, ts = Object.values(S.db.timers || {}).filter(t => t.took_min != null && t.target_min && (t.pace !== 'check' || t.checked_at));
  const of = speedOf(ts);
  const out = [], free = {};
  S.d.rooms.forEach(r => { const st = X.rstat(r), t = timer(r, st); if (t?.on) { const lft = Math.max((t.tgt || 20) * of(t.who?.id) - t.min, 5); if (t.who) free[t.who.id] = Math.max(free[t.who.id] || 0, lft); out.push({ no: r.no, kind: r.kind, state: 'cleaning', late: !!t.over, eta: up5(Date.now() + (lft + chk) * 6e4) }); } else if (t?.look) out.push({ no: r.no, kind: r.kind, state: 'check', eta: null }); });
  team().filter(t => t.st !== 'late' && cleans(t.p)).forEach(({ p }) => { const r = S.roomsFor(p.id).find(x => X.rstat(x) === 'dirty' && cfg[x.kind]); if (r) out.push({ no: r.no, kind: r.kind, state: 'next', late: false, eta: up5(Date.now() + ((free[p.id] || 0) + cfg[r.kind] * of(p.id) + chk) * 6e4) }); });
  const cleaned = S.d.rooms.filter(r => cleanedToday(r) && !timer(r, 'ready')?.look).map(r => ({ no: r.no, kind: r.kind, at: (S.db.timers || {})[r.no]?.finished_at || null })).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  return { cleaned, at: new Date().toISOString(), check: chk, done: ts.length, diff: ts.length ? Math.round(ts.reduce((s, t) => s + t.took_min - t.target_min, 0) / ts.length) : null, rooms: out.sort((a, b) => (a.eta || '9').localeCompare(b.eta || '9') || a.no.localeCompare(b.no)) };
}
export const lbAfter = () => { showAhead(); };
export function etaRefresh() {
  if (etaBusy || !X.me() || !etaUser() || (X.inCloud() && !X.S.d.roomsLoaded)) return; const S = X.S, st = Object.fromEntries(S.d.rooms.map(r => [r.no, X.rstat(r)]));
  const sig = X.me().id + S.today() + S.d.rooms.map(r => st[r.no][0] + (S.d.plan?.by?.[r.no] || '').slice(-3) + (S.d.timers?.[r.no]?.checked_at ? 'c' : '')).join(); if (eta && sig === etaSig && Date.now() - etaAt < (eta.rooms.some(r => r.state === 'check') ? 60e3 : EVERY)) return; // a room waiting for its check can be released any minute
  const take = (next) => {
    const prom = getProm(), was = eta?.rooms || [], now = Object.fromEntries(next.rooms.map(r => [r.no, r])), fresh = [];
    was.filter(r => ['cleaning', 'next'].includes(r.state) && !now[r.no] && st[r.no] === 'ready').forEach(r => fresh.push({ no: r.no, k: 'ready' }));
    next.rooms.forEach(r => { if (r.state !== 'cleaning' || !r.eta) return; const p = prom[r.no]; if (!p) prom[r.no] = { t: r.eta }; else { const slip = new Date(r.eta) - new Date(p.t) >= 10 * 6e4; r.was = slip ? p.t : null; if (slip && p.told !== r.eta) { p.told = r.eta; if (eta) fresh.push({ no: r.no, k: 'slip' }); } } });
    Object.keys(prom).forEach(no => { if (!now[no]) delete prom[no]; }); setProm(prom);
    news = [...fresh.map(x => ({ ...x, at: Date.now() })), ...news.filter(x => Date.now() - x.at < 15 * 6e4 && !fresh.some(y => y.no === x.no))].slice(0, 3); if (fresh.length && X.isDesk(X.me())) navigator.vibrate?.(120);
    eta = next; etaAt = Date.now(); etaSig = sig;
  };
  if (!X.inCloud()) { take(localEta()); return; }
  etaBusy = true; Cloud.rpc('rooms_ready_by').then(take, () => { etaAt = Date.now() - EVERY + 30e3; etaSig = sig; eta ||= { rooms: [], err: true }; }).then(() => { etaBusy = false; if (/^(#m|#s|#s\/eta)?$/.test(location.hash)) again(); });
}
const about = (iso) => clock(iso);
const etaRow = (r, full) => { const { I, esc, T } = X; return `<div class="lber ${r.state}${r.was ? ' slip' : ''}"><b>${esc(r.no)}</b><span>${r.state === 'cleaning' ? (r.was ? `${T('Running late, was', 'Atrasado, era')} ${about(r.was)}` : r.late ? T('Taking a little longer', 'Tarda un poco más') : full ? kindOf(r) : T('Being cleaned', 'En limpieza')) : r.state === 'next' ? (full ? kindOf(r) : T('Next to clean', 'Sigue para limpiar')) : r.state === 'check' ? T('Wait, it needs a check', 'Espere, falta revisar') : T('Clean, waiting for the head housekeeper', 'Falta la revisión de la jefa')}</span><time>${r.eta ? about(r.eta) : '—'}</time></div>`; };
const doneRow = (r) => `<div class="lber done"><b>${X.esc(r.no)}</b><span>${X.T('Ready to give', 'Listo para entregar')}</span><time>${r.at ? clock(r.at) : X.T('Today', 'Hoy')}</time></div>`;
const kindOf = (r) => r.kind === 'so' ? X.T('Stayover', 'Ocupado') : r.kind === 'co' ? X.T('Checkout', 'Salida') : X.T('Room', 'Cuarto');
const etaNews = () => { const { I, esc, T } = X; return news.map(n => { const r = eta?.rooms.find(x => x.no === n.no); return `<div class="lbnews ${n.k}">${I(n.k === 'ready' ? 'check' : 'clock')}<b>${n.k === 'ready' ? `${T('Room', 'Cuarto')} ${esc(n.no)} ${T('is ready', 'está listo')}` : `${T('Room', 'Cuarto')} ${esc(n.no)} ${T('is now about', 'ahora será a las')} ${r?.eta ? about(r.eta) : ''}`}</b><button class="btn" data-lbnews="${esc(n.no)}">${T('Got it', 'Entendido')}</button></div>`; }).join(''); };
const speed = () => { const { T } = X; return !eta || eta.diff == null || eta.done < 2 ? T('Times start from the usual cleaning time', 'Las horas usan el tiempo normal de limpieza') : Math.abs(eta.diff) < 2 ? T('Housekeeping is on time today', 'Limpieza va a tiempo hoy') : eta.diff < 0 ? T(`Housekeeping is about ${-eta.diff} min faster per room today`, `Limpieza va unos ${-eta.diff} min más rápido por cuarto`) : T(`Housekeeping is about ${eta.diff} min slower per room today`, `Limpieza va unos ${eta.diff} min más lento por cuarto`); };
export function etaCard() {
  const { I, T } = X; etaRefresh(); if (!eta) return ''; const l = eta.rooms.filter(r => r.eta).slice(0, 4);
  return `<section class="lbeta"><h2>${I('clock')}${T('Rooms on the way', 'Cuartos en camino')}</h2>${etaNews()}<div class="card">${eta.err ? `<p>${T('Could not load the times. Trying again.', 'No se pudieron cargar las horas. Intentando otra vez.')}</p>` : l.length ? l.map((r) => etaRow(r)).join('') : `<p>${T('No room is being cleaned right now.', 'Ningún cuarto está en limpieza ahora.')}</p>`}${(eta.cleaned || []).slice(0, 3).map(doneRow).join('')}<a class="btn" href="#s/eta">${T('See all', 'Ver todos')}${eta.rooms.length + (eta.cleaned || []).length ? ` (${eta.rooms.length + (eta.cleaned || []).length})` : ''}</a></div></section>`;
}
export function vEta() {
  const { I, T } = X; etaRefresh(); const rs = eta?.rooms || [], part = (h, l) => l.length ? `<h2>${h}<span class="n">${l.length}</span></h2><div class="card">${l.map((r) => etaRow(r, true)).join('')}</div>` : '';
  return `<div class="wrap narrow in lbeta">${X.header({ back: '#s' })}<h1>${T('Rooms on the way', 'Cuartos en camino')}</h1><p class="sub">${speed()}.${eta?.at ? ` ${T('Updated', 'Actualizado')} ${clock(eta.at)}.` : ''}</p>${etaNews()}
  ${part(T('Being cleaned', 'En limpieza'), rs.filter(r => r.state === 'cleaning'))}${part(T('Next to clean', 'Siguen'), rs.filter(r => r.state === 'next'))}${part(T('Do not give yet', 'No entregar todavía'), rs.filter(r => ['check', 'hold'].includes(r.state)))}
  ${eta?.cleaned?.length ? `<h2>${T('Cleaned today', 'Limpios hoy')}<span class="n">${eta.cleaned.length}</span></h2><div class="card">${eta.cleaned.map(doneRow).join('')}</div>` : ''}
  ${eta && !rs.length ? `<p class="lbdone">${T('No room is being cleaned right now.', 'Ningún cuarto está en limpieza ahora.')}</p>` : ''}
  <p class="note">${T(`Rosa updates this every 5 minutes. Each time includes ${eta?.check ?? 5} minutes for the check. Say “about” to the guest.`, `Rosa lo actualiza cada 5 minutos. Cada hora incluye ${eta?.check ?? 5} minutos para la revisión. Diga “más o menos” al huésped.`)}</p></div>`;
}
const etaOf = (no) => eta?.rooms.find(r => r.no === no && r.eta);

// Shelby's two targets, the switch and the wording.
export function paceForm() {
  const { S, esc } = X, c = pace(); if (!X.inCloud()) S.onRoom = localRoom;
  return `<h2 id="pace">Room times and thank-you</h2><form id="paceForm" class="card"><div class="grid2"><div><label class="f" style="margin-top:0">Checkout, minutes</label><input class="inp" name="co" type="number" min="5" max="180" required value="${c.co}"></div><div><label class="f" style="margin-top:0">Stayover, minutes</label><input class="inp" name="so" type="number" min="5" max="180" required value="${c.so}"></div></div><label class="f">Check after cleaning, minutes</label><input class="inp" name="check" type="number" min="0" max="60" required value="${c.check ?? 5}"><p class="note" style="margin:8px 0 0">Added to the “ready by” time the front desk sees.</p>
  <label class="row" style="margin-top:16px;cursor:pointer"><div class="tx"><b>Send my thank-you by itself</b><span>When a room is done at least 2 minutes early. Up to 3 a day for each person. Not for a room done in under half the time.</span></div><input type="checkbox" name="praise" ${c.praise ? 'checked' : ''} style="width:24px;height:24px"></label>
  <label class="f">Your words in English</label><textarea class="inp" name="en" maxlength="300" style="height:88px;padding:12px">${esc(c.en || PRAISE[0])}</textarea><label class="f">Your words in Spanish</label><textarea class="inp" name="es" maxlength="300" style="height:88px;padding:12px">${esc(c.es || PRAISE[1])}</textarea><div class="foot"><button class="btn pri" type="submit">Save</button></div></form>`;
}
export async function paceSave(form) {
  const fd = new FormData(form), S = X.S, p = { co: +fd.get('co'), so: +fd.get('so'), check: +fd.get('check'), praise: !!fd.get('praise'), en: fd.get('en').trim(), es: fd.get('es').trim() };
  const profile = { ...(S.d.hotel.profile || {}), pace: p };
  try { if (X.inCloud()) { await Cloud.req('/rest/v1/hotels?id=eq.' + await Cloud.hotelId(), { method: 'PATCH', body: JSON.stringify({ profile }) }); await Cloud.pull(S); } else { S.db.hotel.profile = profile; S.save(); } X.toast('Saved'); } catch (x) { X.toast(x.message); }
  X.render();
}
// The thank-you fills the housekeeper's screen once, with their room and time, until they tap it.
let cheered = new Set();
export function cheer(route) {
  if (['finish', 'task', 'check', 'clip'].includes(route) || document.querySelector('#sosov')) return '';
  const { S, I, esc, T } = X, id = X.me()?.id, m = (S.d.msgs || []).find(x => x.to === id && x.quick === 'praise' && !x.read_at); if (!m || S.d.mySos) return '';
  const from = first(S.person(m.from)?.name) || T('Your manager', 'Su gerente'), again1 = cheered.has(m.id); cheered.add(m.id);
  return `<div class="lbcheer${again1 ? ' seen' : ''}" role="dialog" aria-modal="true" aria-label="${T('Thank you', 'Gracias')}">${Array.from({ length: 28 }, (_, i) => `<i style="--x:${Math.round(Math.cos(i * 2.4) * (90 + i * 9))}px;--y:${Math.round(Math.sin(i * 2.4) * (110 + i * 10))}px;--r:${i * 47}deg;--d:${i % 5 * 40}ms"></i>`).join('')}<button class="sos" data-act="sos" aria-label="SOS">SOS</button><div><span class="lbstar">${I('heart')}</span><p class="lbfrom">${esc(from)} ${T('says thank you', 'le da las gracias')}</p>
  ${m.room ? `<h1>${T('Room', 'Cuarto')} ${esc(m.room)}</h1><p class="lbtook"><b>${m.took}</b> ${T('of', 'de')} ${m.target} min<span>${m.target - m.took} min ${T('early', 'antes')}</span></p>` : `<h1>${T('Great work', 'Gran trabajo')}</h1>`}
  <p class="lbsay">${esc(m.body)}</p><button class="btn pri big" data-lbread="${esc(m.id)}">${I('heart')}${T('Thank you', 'Gracias')}</button></div></div>`;
}

// ---------- pictures ----------
// The clock-in photo when there is one, else initials. The drawn faces are for the made-up sample team on this device only.
const FACE = { Carlos: [0, 1], Maria: [2, 1], Ana: [1, 1], Grace: [3, 0], Joy: [2, 2], Luis: [0, 1], Alex: [1, 0], Lena: [3, 1] };
function face(name) {
  const [h, k] = FACE[name], s = ['#D9C3B0', '#B98F70', '#8A5F45'][k], c = ['#1B1D21', '#2B211B', '#14161A', '#3A2A20'][h];
  const back = ['', `<path d="M27 46c0-22 46-22 46 0v26H27z" fill="${c}"/>`, `<circle cx="50" cy="19" r="10" fill="${c}"/>`, `<path d="M29 44c0-20 42-20 42 0v14H29z" fill="${c}"/>`][h];
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#59616B"/>${back}<path d="M14 104c0-24 16-32 36-32s36 8 36 32z" fill="#20242A"/><path d="M42 58h16v14c0 9-16 9-16 0z" fill="${s}"/><ellipse cx="50" cy="45" rx="17" ry="20" fill="${s}"/><path d="M32 44c-2-27 38-27 36 0-3-10-10-13-18-13s-15 3-18 13z" fill="${c}"/><g fill="#1a1512"><circle cx="43.500" cy="46" r="1.900"/><circle cx="56.500" cy="46" r="1.900"/></g><path d="M44 55c3 3.500 9 3.500 12 0" stroke="#1a1512" stroke-width="1.800" fill="none" stroke-linecap="round"/></svg>`;
}
const pic = (t) => `<span class="lbf">${t.photo && urls.get(t.photo)?.u ? `<img src="${X.esc(urls.get(t.photo).u)}" alt="">` : !X.inCloud() && FACE[t.p.name] ? face(t.p.name) : `<b>${X.esc(initials(t.p.name))}</b>`}</span>`;
async function signPics(list) {
  const need = list.map(t => t.photo).filter(k => k && !((urls.get(k)?.till || 0) > Date.now())); if (!need.length) return;
  need.forEach(k => urls.set(k, { ...urls.get(k), till: Date.now() + 60e3 })); // one ask at a time; a failed one is asked again in a minute
  try { const m = await Cloud.clockPics(need); need.forEach(k => { if (m[k]) urls.set(k, { u: m[k], till: Date.now() + 50 * 60e3 }); }); if (atHome()) again(); } catch { /* initials stay */ }
}
// Redraw unless someone is typing.
const again = () => { if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) X.render(); };

// ---------- the screen ----------
export function vLive() {
  const { S, I, esc, T, L } = X, es = L() === 'es' ? 1 : 0, rooms = S.d.rooms, st = Object.fromEntries(rooms.map(r => [r.no, X.rstat(r)])), tm = team();
  if (X.inCloud()) signPics(tm); etaRefresh();
  const by = S.d.plan?.day === S.today() ? S.d.plan.by || {} : {}, name = (no) => first(S.person(by[no])?.name);
  const kk = (r) => st[r.no] === 'ready' && cleanedToday(r) ? 'done' : st[r.no], n = (k) => rooms.filter(r => kk(r) === k).length;
  const tr = Object.fromEntries(rooms.map(r => [r.no, timer(r, st[r.no])])), stat = { ...st }; rooms.forEach(r => { if (tr[r.no]?.look) st[r.no] = 'check'; });
  if (sel?.p && !S.person(sel.p)) sel = null;
  const mine = sel?.p ? new Set(roomsOf(sel.p).map(r => r.no)) : null;
  const lit = sel?.r ? (r) => r.no === sel.r : mine?.size ? (r) => mine.has(r.no) : filt ? (r) => kk(r) === filt : null;
  const pop = Object.keys(prev).length ? new Set(rooms.filter(r => st[r.no] === 'ready' && prev[r.no] && prev[r.no] !== 'ready').map(r => r.no)) : new Set(); prev = st;
  fc = forecast(tm); const can = X.canDo('today'), old = was; was = st; const moved = (no) => old[no] && old[no] !== st[no] && !pop.has(no);
  const box = (r, i, f) => { const k = st[r.no], t = tr[r.no], hot = k === 'cleaning' && t?.over ? ' over' : k === 'ready' && t?.early && t.fresh ? ' early' : '', sub = hot === ' over' ? `+${t.over}` : hot ? `−${t.early}` : k === 'cleaning' && t?.tgt ? `${t.min}/${t.tgt}` : k === 'cleaning' && t ? `${t.min} min` : k === 'dirty' || k === 'cleaning' || (kk(r) === 'done' && many[r.floor]) ? name(r.no) : k === 'check' ? ST.check[es] : k === 'ooo' ? ST.ooo[es] : '';
    return `<button class="lbr ${k}${kk(r) === 'done' ? ' done' : ''}${hot}${lit?.(r) ? ' lit' : ''}${pop.has(r.no) ? ' pop' : moved(r.no) ? ' flip' : ''}${view === 'ready' && fc.at[r.no] && !t?.over ? ' later' : ''}${can && k === 'dirty' ? ' can' : ''}" data-lbr="${esc(r.no)}" aria-label="${T('Room', 'Cuarto')} ${esc(r.no)}, ${kk(r) === 'done' ? T('cleaned today', 'limpio hoy') : esc(LONG[k])}${sub && k !== 'ooo' ? ', ' + esc(name(r.no) || '') : ''}${t?.over ? `, ${t.over} minutes over, may need help` : hot ? `, done ${t.early} minutes early` : ''}" style="animation-delay:${f * 90 + i * 12}ms"><b>${esc(r.no)}</b>${sub ? `<small>${esc(sub)}${hot ? '<u> min</u>' : ''}</small>` : ''}${fc.at[r.no] ? `<em>${clock(fc.at[r.no]).replace(/ [AP]M/, '')}</em>` : ''}${k === 'cleaning' && t?.tgt ? `<i style="width:${Math.min(100, t.min / t.tgt * 100)}%"></i>` : ''}</button>`; };
  const crew = Object.fromEntries([4, 3, 2, 1].map(f => { const m = new Map(); rooms.filter(r => r.floor === f && by[r.no] && r.kind !== 'vc').forEach(r => m.set(by[r.no], [...(m.get(by[r.no]) || []), r])); return [f, [...m].map(([id, rs]) => ({ t: tm.find(t => t.p.id === id) || { p: S.person(id), st: 'off' }, rs })).filter(x => x.t.p)]; }));
  const many = Object.fromEntries(Object.entries(crew).map(([f, l]) => [f, l.length > 1]));
  const says = rooms.map(r => ({ r, t: tr[r.no] })).filter(x => x.t && (x.t.over || x.t.look)).sort((a, b) => (b.t.over || 0) - (a.t.over || 0)).slice(0, 4);
  // Every cleaned room is told here and to the front desk at the same moment, from the same list.
  const fresh = (eta?.cleaned || []).filter(c => c.at && Date.now() - new Date(c.at) < 60 * 6e4).slice(0, 3);
  const shown = (r) => { const k = st[r.no], t = tr[r.no]; return view === 'all' || k === 'ooo' || k === 'unknown' || !!t?.over || r.no === sel?.r || !!mine?.has(r.no) || (view === 'prep' ? inPrep(k) || kk(r) === 'done' : k === 'ready' || !!fc.at[r.no]); };
  const seen = rooms.filter(shown), cnt = { prep: rooms.filter(r => inPrep(st[r.no])).length, ready: rooms.filter(r => st[r.no] === 'ready').length, all: rooms.length };
  const floors = [...new Set(seen.map(r => r.floor))].sort((a, b) => b - a), on = tm.filter(t => t.st !== 'late').length;
  const keys = (view === 'ready' ? ['done', 'ready', 'ooo', 'unknown'] : ['done', 'cleaning', 'check', 'dirty', ...(view === 'all' ? ['ready'] : []), 'ooo', 'unknown']).filter(n);
  const d = X.decN(), due = X.dueN();
  return `<div class="wrap lb${sel ? ' has' : ''}"><div class="lbm">${X.header({ areas: true })}${X.top()}
  <div class="lbt"><div class="lbsw" role="group" aria-label="${T('Rooms to show', 'Cuartos a mostrar')}">${Object.keys(VIEW).map(v => `<button data-lbv="${v}" aria-pressed="${view === v}"><b>${cnt[v]}</b><span>${VIEW[v][es]}</span></button>`).join('')}</div>
  <div class="lba"><a class="pill" href="#m/team">${I('users')}${on} ${T('working now', 'trabajando')}</a><a class="pill${d ? ' hot' : ''}" href="#m/decide">${I(d ? 'alert' : 'check')}${d ? `${d} ${T('to decide', 'por decidir')}` : T('Nothing to decide', 'Nada por decidir')}</a></div></div>
  ${says.length || fresh.length ? `<div class="lbv">${says.map(({ r, t }) => `<button class="${t.over ? 'over' : t.look ? 'look' : 'early'}" data-lbr="${esc(r.no)}"><b>${esc(r.no)}</b><span>${esc(first(t.who?.name) || T('Nobody set', 'Sin asignar'))}, ${t.over ? `${t.min} ${T('of', 'de')} ${t.tgt} min. ${T('May need help', 'Puede necesitar ayuda')}` : t.look ? `${T('done in', 'listo en')} ${t.min} ${T('of', 'de')} ${t.tgt} min. ${T('Check it first', 'Revisar primero')}` : `${t.early} min ${T('early', 'antes')}${thanked(r.no) ? `. ${T('Thank-you sent', 'Gracias enviadas')}` : ''}`}</span></button>`).join('')}${fresh.map(c => { const t = tr[c.no], who = first(t?.who?.name) || name(c.no); return `<button class="early" data-lbr="${esc(c.no)}"><b>${esc(c.no)}</b><span>${T('Cleaned', 'Limpio')} ${clock(c.at)}${who ? `, ${esc(who)}` : ''}${t?.early ? `, ${t.early} min ${T('early', 'antes')}` : ''}</span></button>`; }).join('')}</div>` : ''}
  ${keys.length ? `<div class="lbk">${keys.map(k => `<button class="${k}" data-lbk="${k}" aria-pressed="${filt === k}"><i></i><b>${n(k)}</b> <span>${KEY[k][es]}</span></button>`).join('')}</div>` : ''}
  ${view === 'prep' && !cnt.prep && !n('unknown') ? `<p class="lbdone">${I('check')}${T('Every room is ready.', 'Todos los cuartos están listos.')}</p>` : ''}
  ${aheadBar()}${can && n('dirty') ? `<p class="lbhint">${T('Hold a dirty room and drag it to give it to someone.', 'Mantenga un cuarto sucio y arrástrelo para asignarlo.')}</p>` : ''}
  <div class="lbb${view === 'all' ? '' : ' big'}${lit ? ' dim' : ''}">${floors.map((f, j) => `<section><h2><span>${T('Floor', 'Piso')} </span>${f}</h2><div class="lbcrew">${crew[f].map(c => mate(c.t, st, c.rs)).join('') || `<p>${T('Nobody on this floor yet', 'Nadie en este piso aún')}</p>`}</div><div class="lbfl">${tally(rooms.filter(r => r.floor === f), kk, by)}<div class="lbg">${seen.filter(r => r.floor === f).map((r, i) => box(r, i, j)).join('')}</div></div></section>`).join('')}</div>
  ${areas(tm, st, by)}
  <div class="lbn">${due ? `<a class="pill" href="#m/renew">${I('clock')}${due} ${T('due soon', 'por vencer')}</a>` : ''}</div>
  ${X.inCloud() ? '' : `<p class="note">Sample rooms, people and pictures.</p>`}</div>
  ${sel ? `<aside class="lbs" aria-label="Details"><button class="iconbtn lbx" data-lbx aria-label="Close">${I('x')}</button>${sel.p ? person(tm) : room(st, by, tr[sel.r], stat)}</aside>` : ''}</div>`;
}
// Rooms done today as a ring around the picture, and the room they are in now.
function ring(t, st, rs) {
  if (!rs?.length || t.st === 'late') return pic(t);
  const k = (r) => st[r.no] || X.rstat(r), d = rs.filter(r => k(r) === 'ready').length, c = rs.find(r => k(r) === 'cleaning');
  return `<span class="lbring" style="--p:${Math.round(d / rs.length * 100)}%">${pic(t)}${c ? `<em${timer(X.S.d.rooms.find(x => x.no === c.no), 'cleaning')?.over ? ' class="over"' : ''}>${X.esc(c.no)}</em>` : ''}</span>`;
}
// One person beside their floor or area. rs: their rooms on this floor.
function mate(t, st, rs, say) {
  const { T, esc } = X, d = rs?.filter(r => (st[r.no] || X.rstat(r)) === 'ready').length;
  const where = t.st === 'late' ? T('Not in yet', 'Sin llegar') : t.st === 'off' ? T('Not clocked in', 'Sin marcar entrada') : t.st === 'brk' ? T('On a break', 'En descanso') : say || '';
  return `<button class="lbmate ${t.st}${sel?.p === t.p.id ? ' me' : ''}" data-lbp="${esc(t.p.id)}">${ring(t, st, rs)}<span><b>${esc(first(t.p.name))}</b>${rs?.length ? `<small>${d === rs.length ? T('All done', 'Todo listo') : `${d} ${T('of', 'de')} ${rs.length} ${T('done', 'listos')}`}</small>` : ''}${where ? `<small class="w">${where}</small>` : ''}</span></button>`;
}
// Today's cleaning on one floor: cleaned, being cleaned, still to clean.
function tally(rs, kk, by) {
  const { T } = X, c = (k) => rs.filter(r => k.includes(kk(r))).length, d = c(['done']), w = c(['cleaning', 'check']), l = c(['dirty']), all = d + w + l, none = rs.filter(r => kk(r) === 'dirty' && !by[r.no]).length;
  if (!all) return `<p class="lbty">${T('No cleaning on this floor today', 'Sin limpieza en este piso hoy')}</p>`;
  return `<div class="lbty"><span class="d"><b>${d}</b> ${T('cleaned', 'limpios')}</span>${w ? `<span><b>${w}</b> ${T('being cleaned', 'en limpieza')}</span>` : ''}${l ? `<span><b>${l}</b> ${T('to clean', 'por limpiar')}</span>` : ''}${none ? `<span class="n"><b>${none}</b> ${T('with nobody', 'sin nadie')}</span>` : ''}<i><u style="width:${d / all * 100}%"></u><u class="w" style="width:${w / all * 100}%"></u></i></div>`;
}
// Front desk, laundry and maintenance get the same kind of row as a floor.
function areas(tm, st, by) {
  const { S, I, T, esc } = X, team = (t) => S.role(t.p.roles[0])?.team, L = [], today = S.today(), hasRooms = new Set(Object.values(by));
  const row = (ic, name, who, body) => L.push(`<section class="lbar"><h2>${I(ic)}</h2><div class="lbcrew"><h3>${name}</h3>${who.map(t => mate(t, st, null)).join('') || `<p>${T('Nobody clocked in', 'Nadie en turno')}</p>`}</div><div class="lbfl">${body}</div></section>`);
  const note = (ok, a, b, href) => `<${href ? `a href="${href}"` : 'div'} class="lbnote${ok ? ' ok' : ''}">${I(ok ? 'check' : 'clock')}<span><b>${a}</b><small>${b}</small></span></${href ? 'a' : 'div'}>`;
  const lau = tm.filter(t => isLaundry(t.p)), mt = tm.filter(t => team(t) === 'Maintenance'), fd = tm.filter(t => team(t) === 'Front office'), idle = tm.filter(t => cleans(t.p) && !hasRooms.has(t.p.id)), rest = tm.filter(t => ![lau, mt, fd, idle].some(l => l.includes(t)) && !cleans(t.p));
  const cl = eta?.cleaned || [], last = cl.find(c => c.at);
  row('bell', T('Front desk', 'Recepción'), fd, cl.length ? note(true, `${cl.length} ${cl.length === 1 ? T('cleaned room on their screen', 'cuarto limpio en su pantalla') : T('cleaned rooms on their screen', 'cuartos limpios en su pantalla')}`, last ? `${T('Last', 'Último')}: ${esc(last.no)}, ${clock(last.at)}` : T('Today', 'Hoy')) : note(false, T('No cleaned room yet', 'Ningún cuarto limpio aún'), T('Each one shows on their screen when it is done', 'Cada uno aparece en su pantalla al terminar')));
  const lint = (S.d.laundry || []).find(x => x.kind === 'lint' && (x.day === iso(today))), mon = weekStart(iso(today)), lin = (S.d.linen || []).find(x => x.week_start === mon);
  row('shirt', T('Laundry', 'Lavandería'), lau, note(!!lint, T('Dryer lint', 'Pelusa de secadora'), lint ? `${T('Cleaned', 'Limpia')} ${lint.at ? clock(lint.at) : T('today', 'hoy')}` : T('Not done yet today', 'Falta hoy')) + note(!!lin, T('Weekly linen check', 'Revisión semanal de blancos'), lin ? T('Saved this week', 'Guardada esta semana') : T('Due this week', 'Pendiente esta semana')));
  const why = (no) => (S.d.hold || []).find(i => String(i.room_no) === no)?.problem || (S.d.ooo || []).find(o => String(o.room_no) === no)?.reason || S.d.rooms.find(r => r.no === no)?.why || T('Out of order', 'Fuera de servicio');
  const fix = [...new Set([...S.d.rooms.filter(r => st[r.no] === 'ooo').map(r => r.no), ...(S.d.hold || []).filter(i => (i.hazard || i.outcome === 'repair') && i.status !== 'repair_released').map(i => String(i.room_no))])];
  row('wrench', T('Maintenance', 'Mantenimiento'), mt, fix.slice(0, 4).map(no => `<button class="lbnote fix" data-lbr="${esc(no)}"><b>${esc(no)}</b><span><small>${esc(why(no))}</small></span></button>`).join('') + (fix.length > 4 ? `<a class="lbnote" href="#m/hold"><span><b>${fix.length - 4} ${T('more', 'más')}</b></span></a>` : '') || note(true, T('Nothing to fix', 'Nada por arreglar'), T('No room is out of order', 'Ningún cuarto fuera de servicio')));
  if (idle.length) row('bed', T('Housekeeping', 'Limpieza'), idle, note(false, T('No rooms given yet', 'Sin cuartos asignados'), T('Drag a room to them, or open a room and choose “Give it to”', 'Arrastre un cuarto o ábralo y elija a quién dárselo')));
  if (rest.length) row('users', T('Others', 'Otros'), rest, '');
  return `<div class="lbb lbars${sel?.p ? ' dim' : ''}">${L.join('')}</div>`;
}
const iso = (us) => { const [m, d, y] = us.split('/'); return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`; };
const weekStart = (day) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
const row = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
function room(st, by, t, stat) {
  const { S, I, esc } = X, no = sel.r, r = S.d.rooms.find(x => x.no === no), k = st[no], w = S.person(by[no]) || t?.who;
  const why = (S.d.hold || []).find(i => String(i.room_no) === no)?.problem || (S.d.ooo || []).find(o => String(o.room_no) === no)?.reason || r.why || '';
  return `<div class="lbwho"><div><h1>Room ${esc(no)}</h1><p>${k === 'ready' && cleanedToday(r) ? `Ready, cleaned today${S.d.timers?.[no]?.finished_at ? ' at ' + clock(S.d.timers[no].finished_at) : ''}` : LONG[k]}</p></div></div>${t ? `<div class="lbtm${t.over ? ' over' : t.early ? ' early' : ''}"><p><b>${t.min}</b> ${t.tgt ? `of ${t.tgt} ` : ''}min</p><div class="lbbar"><i style="width:${t.tgt ? Math.min(100, t.min / t.tgt * 100) : 0}%"></i></div><p>${t.on ? (t.over ? `${t.over} min over. ${esc(first(t.who?.name) || 'They')} may need help.` : t.tgt ? `${t.tgt - t.min} min left` : 'No target for this room') : t.look ? 'Done in under half the time. Look at the room before you praise it.' : t.early ? `${t.early} min early.${thanked(no) ? ' Your thank-you was sent.' : ''}` : t.pace === 'over' ? `${t.min - t.tgt} min over the target` : 'Done on time'}</p></div>` : ''}${t?.over && t.who && X.canDo('today') ? `<button class="btn pri lbw" data-lbhelp="${esc(t.who.id)}">${I('send')}Ask if ${esc(first(t.who.name))} needs help</button>` : ''}${t?.look && X.canDo('today') ? `<button class="btn pri lbw" data-lbok="${esc(no)}">${I('check')}I checked it, room is good</button>` : ''}${why ? `<p class="lbnow">${esc(why)}</p>` : ''}
  <dl>${etaOf(no) ? row('Ready by', `About ${clock(etaOf(no).eta)}`) : ''}${row('Floor', r.floor)}${w ? row('Housekeeper', esc(w.name)) : ''}</dl>
  ${w ? `<button class="btn lbw" data-lbp="${esc(w.id)}">See ${esc(first(w.name))}</button>` : ''}
  ${X.canDo('today') && k === 'dirty' && hks().length ? `<h2>Give it to</h2><div class="lbq">${hks().map(({ p }) => `<button class="chip" data-lbgive="${esc(no)}|${esc(p.id)}" aria-pressed="${by[no] === p.id}">${esc(first(p.name))}</button>`).join('')}</div>` : ''}
  ${X.canDo('today') && k !== 'unknown' ? `<h2>Change it</h2><div class="lbq">${['ready', 'cleaning', 'dirty', 'ooo'].map(x => `<button class="chip" data-lbs="${esc(no)}|${x}" aria-pressed="${stat[no] === x}">${x === 'ooo' ? 'Out of order' : ST[x][0]}</button>`).join('')}</div>` : ''}`;
}
function person(tm) {
  const { S, I, esc } = X, p = S.person(sel.p), t = tm.find(x => x.p.id === p.id) || { p, st: 'off' }, rs = roomsOf(p.id), st = (r) => X.rstat(S.d.rooms.find(x => x.no === r.no));
  const done = rs.filter(r => ['ready', 'check'].includes(st(r))).length, cur = rs.find(r => st(r) === 'cleaning');
  const now = t.st === 'late' ? `${mins(t.late * 60000)} late, not clocked in` : t.st === 'brk' ? `On a break since ${clock(t.since)}` : t.st === 'off' ? 'Not clocked in' : cur ? `Cleaning room ${cur.no}` : rs.length ? (done === rs.length ? 'All rooms done' : `Next: ${rs.length - done} rooms to clean`) : 'On the clock';
  const c = (S.d.contacts || []).find(x => x.person_id === p.id) || {}, see = X.canSee('people'), f = loadFacts(p), w = p.work || {}, hk = S.isHk(p);
  const none = see ? 'Not added yet' : 'Shelby has not shared this with you';
  const going = !f ? 'Loading…' : f.err ? 'Could not load. Close and open again.' : hk ? `${f.cleaned} room${f.cleaned === 1 ? '' : 's'} cleaned, ${f.sentback} sent back, last 30 days` : f.fixed ? `${f.fixed} repair${f.fixed === 1 ? '' : 's'} closed, last 30 days` : f.note || 'Nothing recorded for this role yet';
  const late = f && !f.err ? (f.ontime == null ? (f.shifts ? `${f.shifts} shifts in 30 days. Add working hours to see lateness.` : 'No shifts recorded yet') : `${f.ontime} of ${f.shifts} shift${f.shifts === 1 ? '' : 's'}, last 30 days`) : '';
  const train = f && !f.err ? (!f.clips ? 'No clips for this role' : f.seen >= f.clips ? `All ${f.clips} clips watched` : `${f.seen} of ${f.clips} clips. Left: ${(f.left || []).map(esc).join(', ')}`) : '';
  const sent = (S.d.msgs || []).filter(m => m.to === p.id && m.from === X.me().id).slice(0, 2);
  const held = t.st === 'on' ? '' : t.st === 'brk' ? `${esc(first(p.name))} is on a break. A message arrives when the break ends.` : `${esc(first(p.name))} is off the clock. A message waits until clock-in.`;
  const q = hk ? ['praise', 'help', 'more', 'call', 'desk'] : ['praise', 'call', 'desk'];
  const tel = String(c.phone || '').replace(/[^\d+]/g, '');
  return `<div class="lbwho ${t.st}">${pic(t)}<div><h1>${esc(p.name)}</h1><p>${esc(roleName(p))}</p>${t.in_at ? `<p>In at ${clock(t.in_at)}, ${mins(t.ms)}</p>` : ''}</div></div>
  <div class="lbacts">${X.canDo('today') ? `<button class="btn pri" data-lbm aria-expanded="${msgOpen}">${I('send')}Message</button>` : ''}${tel ? `<a class="btn" href="tel:${esc(tel)}">${I('phone')}Call</a>` : ''}</div>
  ${msgOpen ? `<div class="lbmsg"><div class="lbq">${q.map(k => `<button class="chip" data-lbq="${k}" aria-pressed="${quick === k}">${QLABEL[k] || QUICK[k][0]}</button>`).join('')}</div><textarea class="inp" id="lbtxt" maxlength="500" aria-label="Message to ${esc(first(p.name))}" placeholder="Message ${esc(first(p.name))}">${esc(draft)}</textarea><button class="btn pri lbw" data-lbsend ${busy ? 'disabled' : ''}>Send to ${esc(first(p.name))}</button><p>${held}${p.lang === 'es' ? ` ${esc(first(p.name))} uses Spanish. The ready-made messages arrive in Spanish; a typed one arrives as you write it.` : ''}</p></div>` : ''}
  ${sent.map(m => `<p class="lbsent">${I(m.read_at ? 'check' : 'send')}<span>“${esc(m.body)}” ${m.read_at ? 'Read ' + clock(m.read_at) : 'Sent ' + clock(m.at) + ', not read yet'}</span></p>`).join('')}
  <p class="lbnow">${now}</p>${rs.length ? `<div class="lbbar"><i style="width:${done / rs.length * 100}%"></i></div><p class="lbsub">${done} of ${rs.length} rooms done today</p>` : ''}
  <dl>${row('How it’s going', going)}${late ? row('On time', late) : ''}${train ? row('Training', train) : ''}${row('Hours', w.from != null && w.to != null ? `${hm(w.from)} to ${hm(w.to)}` : 'Not set')}${row('Phone', esc(c.phone || none))}${row('Email', esc(c.email || none))}${row('Language', p.lang === 'es' ? 'Spanish' : 'English')}</dl>
  ${X.canDo('people') ? `<a class="btn lbw" href="#m/person/${esc(p.id)}">Edit ${esc(first(p.name))}</a>` : ''}`;
}
function loadFacts(p) {
  if (!X.inCloud()) return SAMPLE_FACTS[p.name] || { shifts: 0, ontime: null, clips: 0, cleaned: 0, sentback: 0 };
  const h = facts.get(p.id); if (h && Date.now() - h.at < 60e3) return h.f;
  facts.set(p.id, { at: Date.now(), f: h?.f || null });
  Cloud.rpc('person_facts', { p_person: p.id }).then(f => facts.set(p.id, { at: Date.now(), f }), () => facts.set(p.id, { at: Date.now() - 50e3, f: { err: true } })).then(() => { if (sel?.p === p.id && atHome()) again(); });
  return h?.f || null;
}

// ---------- the staff side: a message, and the clock-in picture ----------
export function msgCard() {
  const { S, I, esc, T, L } = X, id = X.me()?.id;
  return (S.d.msgs || []).filter(m => m.to === id && !m.read_at && m.quick !== 'praise').slice(0, 3).map(m => `<div class="rosa lbin"><div class="who">${I('send')}${T('Message from', 'Mensaje de')} ${esc(first(S.person(m.from)?.name) || T('your manager', 'su gerente'))}</div><p>${esc(m.quick && QUICK[m.quick] ? QUICK[m.quick][L() === 'es' ? 1 : 0] : m.body)}</p><div class="foot"><button class="btn pri" data-lbread="${esc(m.id)}">${I('check')}${T('Got it', 'Entendido')}</button></div></div>`).join('');
}
let skipped = false, sending = false;
export function photoAsk(punches) {
  const last = (punches || []).filter(x => x.kind === 'in').sort((a, b) => new Date(b.at) - new Date(a.at))[0], { I, T } = X;
  if (!last || last.photo_path || skipped || Date.now() - new Date(last.at) > 14 * 60e3) return '';
  return `<div class="card lbin"><b>${T('Take your picture', 'Tómese una foto')}</b><p>${T('Your manager sees it while you are at work.', 'Su gerente la ve mientras usted trabaja.')}${X.S.d.hotel.name === 'Sample Hotel' ? ' ' + T('This is a test hotel, so other testers can see it too.', 'Este es un hotel de prueba: otras personas también pueden verla.') : ''}</p><div class="foot"><label class="btn pri">${I('camera')}${sending ? T('Sending…', 'Enviando…') : T('Take a picture', 'Tomar foto')}<input type="file" id="lbcam" accept="image/*" capture="user"></label><button class="btn" data-lbskip>${T('Not now', 'Ahora no')}</button></div></div>`;
}
// A small square JPEG, drawn again on this phone so no place or camera data goes with it.
async function small(file) {
  const u = URL.createObjectURL(file);
  try { const im = new Image(); im.src = u; await im.decode(); const s = Math.min(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 480; c.getContext('2d').drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 480, 480); return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Could not read the picture')), 'image/jpeg', .82)); }
  finally { URL.revokeObjectURL(u); }
}

// ---------- give a room to someone ----------
const hks = () => team().filter(t => t.st !== 'late' && cleans(t.p));
const left = (id) => roomsOf(id).filter(r => ['dirty', 'cleaning'].includes(X.rstat(r))).length;
async function give(no, pid, quiet) {
  const S = X.S, { T } = X; if (!S.db.plan || S.db.plan.day !== S.today()) S.db.plan = { day: S.today(), by: {}, ready: {} };
  const plan = S.db.plan, old = plan.by[no] || null, oldR = plan.ready[no] ?? null; if (old === pid) return;
  const at = pid ? Math.max(0, ...Object.keys(plan.by).filter(x => plan.by[x] === pid).map(x => plan.ready[x] || 0)) + 1 : null;
  const set = (p, r) => { if (p) { plan.by[no] = p; plan.ready[no] = r; } else { delete plan.by[no]; delete plan.ready[no]; } };
  set(pid, at); X.render();
  if (!X.inCloud()) { S.readyTimes(); S.save(); X.render(); }
  else try { const day = new Date().toLocaleDateString('en-CA', { timeZone: tz() }); await Cloud.req(`/rest/v1/room_status?hotel_id=eq.${await Cloud.hotelId()}&day=eq.${day}&no=eq.${encodeURIComponent(no)}`, { method: 'PATCH', body: JSON.stringify({ assigned_to: pid, ready_min: at }) }); }
  catch (x) { if (S.db.plan.by[no] === pid) { const q = S.db.plan; if (old) { q.by[no] = old; q.ready[no] = oldR; } else { delete q.by[no]; delete q.ready[no]; } } X.toast(x.message); X.render(); return; }
  if (!quiet) X.toastUndo(`${T('Room', 'Cuarto')} ${no}: ${first(S.person(pid)?.name)}`, () => give(no, old, true));
}
// Press and hold (or drag with a mouse): the housekeepers come up as a row to drop on.
let drag = null, dropped = 0;
function dragStart() {
  const { esc, T } = X, l = hks(); if (!l.length) { X.toast(T('No housekeeper is clocked in', 'Ninguna persona de limpieza en turno')); drag = null; return; }
  drag.on = true; navigator.vibrate?.(15); document.body.classList.add('lbdrag'); getSelection()?.removeAllRanges();
  drag.g = Object.assign(document.createElement('div'), { className: 'lbghost', textContent: drag.no }); drag.k = Object.assign(document.createElement('div'), { className: 'lbdock' });
  drag.k.innerHTML = `<p>${T('Drop room', 'Suelte el cuarto')} ${esc(drag.no)} ${T('on someone', 'sobre alguien')}</p><div>${l.map(t => `<span data-drop="${esc(t.p.id)}">${pic(t)}<b>${esc(first(t.p.name))}</b><small>${left(t.p.id)} ${T('to do', 'por hacer')}</small></span>`).join('')}</div>`;
  document.body.append(drag.k, drag.g); dragMove(drag.x, drag.y);
}
function dragMove(x, y) {
  drag.g.style.transform = `translate(${x - 38}px,${y - 62}px)`; const o = document.elementFromPoint(x, y)?.closest?.('[data-drop]')?.dataset.drop || null;
  if (o !== drag.over) { drag.over = o; if (o) navigator.vibrate?.(10); drag.k.querySelectorAll('[data-drop]').forEach(e => e.classList.toggle('in', e.dataset.drop === o)); }
}
function dragEnd(drop) {
  if (!drag) return; const d = drag; clearTimeout(d.t); drag = null; if (!d.on) return; dropped = Date.now();
  d.g.remove(); d.k.remove(); document.body.classList.remove('lbdrag'); if (drop && d.over) give(d.no, d.over);
}
function bindDrag() {
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest?.('.lbb .lbr.can'); if (!b || e.button || !e.isPrimary) return; dragEnd(false);
    drag = { no: b.dataset.lbr, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, touch: e.pointerType !== 'mouse', id: e.pointerId };
    if (drag.touch) drag.t = setTimeout(() => { if (drag) dragStart(); }, 320);
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return; drag.x = e.clientX; drag.y = e.clientY; const far = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy);
    if (!drag.on) { if (drag.touch) { if (far > 10) { clearTimeout(drag.t); drag = null; } return; } if (far > 6) dragStart(); }
    if (drag?.on) dragMove(e.clientX, e.clientY);
  });
  document.addEventListener('pointerup', () => dragEnd(true)); document.addEventListener('pointercancel', () => dragEnd(false));
  document.addEventListener('touchmove', (e) => { if (drag?.on) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', (e) => { if (e.target.closest?.('.lbr.can')) e.preventDefault(); });
  document.addEventListener('click', (e) => { if (Date.now() - dropped < 350) { e.preventDefault(); e.stopPropagation(); dropped = 0; } }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drag) dragEnd(false); });
}

// ---------- taps ----------
function open(s) { sel = s; filt = ''; msgOpen = false; draft = ''; quick = ''; opened = scrollY; X.render(); document.querySelector('.lbx')?.focus({ preventScroll: true }); }
function close() { const y = opened; sel = null; msgOpen = false; draft = ''; X.render(); if (innerWidth < 901) scrollTo(0, y); }
function bind() {
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset, { S, T } = X;
    if (d.lbah !== undefined) { ahead = +d.lbah; const i = document.getElementById('lbah'); if (i) i.value = ahead ? Math.round((ahead - base) / STEP) : 0; showAhead(); }
    else if (d.lbgive) { const [no, p] = d.lbgive.split('|'); give(no, p); }
    else if (d.lbnews) { news = news.filter(n => n.no !== d.lbnews); X.render(); }
    else if (d.lbv) { view = d.lbv; filt = ''; sel = null; document.body.classList.remove('still'); X.render(); }
    else if (d.lbk) { sel = null; filt = filt === d.lbk ? '' : d.lbk; X.render(); }
    else if (d.lbp) open({ p: d.lbp });
    else if (d.lbr) open({ r: d.lbr });
    else if (d.lbhelp) { open({ p: d.lbhelp }); msgOpen = true; quick = 'help'; draft = QUICK.help[0]; X.render(); }
    else if (d.lbok) { b.disabled = true; try { if (X.inCloud()) { await Cloud.rpc('room_pace_checked', { p_no: d.lbok }); await Cloud.pull(S).catch(() => {}); } else { S.db.timers[d.lbok].checked_at = new Date().toISOString(); S.save(); } } catch (x) { X.toast(x.message); } X.render(); }
    else if ('lbx' in d) close();
    else if (d.lbs) { const [no, k] = d.lbs.split('|'), r = S.d.rooms.find(x => x.no === no); if (X.rstat(r) !== k) { X.setRs(r, k); X.render(); } }
    else if ('lbm' in d) { msgOpen = !msgOpen; X.render(); }
    else if (d.lbq) { quick = d.lbq; draft = quick === 'praise' ? pace().en || PRAISE[0] : QUICK[quick][0]; X.render(); }
    else if ('lbsend' in d) {
      const to = sel?.p; let body = draft.trim(); if (!to || busy) return; if (!body) { X.toast('Write the message first'); return; } busy = true; b.disabled = true;
      const k = quick === 'praise' ? quick : quick && QUICK[quick][0] === body ? quick : null; if (k === 'praise' && body === (pace().en || PRAISE[0]) && S.person(to).lang === 'es') body = pace().es || PRAISE[1];
      try {
        let when = 'now';
        if (X.inCloud()) { when = await Cloud.rpc('send_staff_message', { p_to: to, p_body: body, p_quick: k }); await Cloud.pull(S).catch(() => {}); }
        else { (S.db.msgs ||= []).unshift({ id: 'm' + Date.now(), from: X.me().id, to, body, quick: k, at: new Date().toISOString(), read_at: null }); S.save(); }
        draft = ''; quick = ''; msgOpen = false; X.toast(when === 'now' ? 'Sent' : 'Saved. It arrives when they are back on the clock.');
      } catch (x) { X.toast(x.message); }
      busy = false; X.render();
    }
    else if (d.lbread) { b.disabled = true; try { if (X.inCloud()) { await Cloud.rpc('read_staff_message', { p_id: d.lbread }); await Cloud.pull(S).catch(() => {}); } else { const m = S.db.msgs.find(x => x.id === d.lbread); if (m) m.read_at = new Date().toISOString(); S.save(); } } catch (x) { X.toast(x.message); } X.render(); }
    else if ('lbskip' in d) { skipped = true; X.render(); }
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'lbah') { ahead = +e.target.value ? base + e.target.value * STEP : 0; showAhead(); } if (e.target.id === 'lbtxt') draft = e.target.value; });
  document.addEventListener('change', async (e) => {
    if (e.target.id === 'lbah') { e.target.blur(); return; } // the board waits while this has focus
    if (e.target.id !== 'lbcam') return; const f = e.target.files?.[0]; if (!f || sending) return; sending = true; X.render();
    try { await Cloud.clockPhoto(await small(f)); await Cloud.pull(X.S); X.toast(X.T('Thank you. Have a good shift.', 'Gracias. Buen turno.')); } catch (x) { X.toast(x.message || X.T('Could not send the picture', 'No se pudo enviar la foto')); }
    sending = false; X.render();
  });
  document.addEventListener('submit', (e) => { if (e.target.id !== 'paceForm') return; e.preventDefault(); e.stopPropagation(); paceSave(e.target); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sel && atHome()) close(); });
  addEventListener('hashchange', () => { if (!atHome()) { sel = null; filt = ''; msgOpen = false; draft = ''; ahead = 0; dragEnd(false); } });
}

// ---------- the made-up team on this device (never in a real hotel) ----------
const SAMPLE_FACTS = {
  Carlos: { shifts: 22, ontime: 21, clips: 4, seen: 4, note: '1 guest complaint, last 30 days' }, Alex: { shifts: 21, ontime: 17, clips: 4, seen: 4, note: 'No guest complaints, last 30 days' },
  Maria: { shifts: 22, ontime: 22, clips: 6, seen: 6, cleaned: 281, sentback: 1 }, Ana: { shifts: 22, ontime: 18, clips: 6, seen: 5, left: ['Hair on the sheets'], cleaned: 254, sentback: 3 },
  Grace: { shifts: 22, ontime: 22, clips: 6, seen: 6, cleaned: 296, sentback: 0 }, Joy: { shifts: 21, ontime: 20, clips: 6, seen: 4, left: ['Water kettle', 'Microwave'], cleaned: 233, sentback: 2 },
  Lena: { shifts: 21, ontime: 21, clips: 3, seen: 3 }, Luis: { shifts: 22, ontime: 20, clips: 5, seen: 5, fixed: 31 },
};
export function sampleDay(S) {
  if (S.db.hotel.name === 'Pilot hotel') S.onRoom = localRoom;
  const day = S.today(); if ((S.db.liveDay === day && S.db.sampleV === 2) || S.db.hotel.name !== 'Pilot hotel') return;
  const by = (n) => S.db.people.find(p => p.name === n); if (!['Maria', 'Carlos', 'Luis', 'Alex'].every(by) || !S.role('r_hk')) return;
  S.db.liveDay = day; S.db.sampleV = 2;
  if (!S.db.sampleTeam) { S.db.sampleTeam = true; ['Ana', 'Grace', 'Joy'].forEach((n, i) => { if (!by(n)) S.db.people.push({ id: 'smpp' + i, name: n, lang: 'en', roles: ['r_hk'], pin: '1234' }); });
    S.db.contacts = ['Carlos', 'Maria', 'Ana', 'Grace', 'Joy', 'Luis', 'Alex'].map((n, i) => ({ person_id: by(n).id, phone: `(210) 555-01${20 + i}`, email: n.toLowerCase() + '@example.com' })); }
  if (!S.role('r_la')) S.db.roles.push({ id: 'r_la', name_en: 'Laundry attendant', name_es: 'Lavandería', team: 'Laundry', icon: 'shirt', shift: '7:00 AM–3:30 PM', backup_person_id: null });
  if (!by('Lena')) { S.db.people.push({ id: 'smpl', name: 'Lena', lang: 'en', roles: ['r_la'], pin: '1234' }); S.db.contacts.push({ person_id: 'smpl', phone: '(210) 555-0127', email: 'lena@example.com' }); }
  const ago = (m) => new Date(Date.now() - m * 60e3).toISOString(), on = (n, m) => by(n) && { person_id: by(n).id, in_at: ago(m), punches: [['in', ago(m)]] };
  S.db.live = [on('Carlos', 288), on('Maria', 280), on('Ana', 272), on('Grace', 284), on('Joy', 278), on('Luis', 222), on('Lena', 266), { person_id: by('Alex').id, late: 42, punches: [] }].filter(Boolean);
  const joy = S.db.live.find(x => x.person_id === by('Joy')?.id); if (joy) joy.punches.push(['break_start', ago(7)]);
  S.db.laundry = [{ id: 'lg' + day, kind: 'lint', day: iso(day), person_id: by('Lena').id, at: ago(96) }];
  if (S.db.plan?.day === day) { S.save(); return; } // rooms already planned today: leave them
  const plan = { day, by: {}, ready: {} }, set = (n, floor, from, count, clean) => { if (!by(n)) return; S.db.rooms.filter(r => r.floor === floor && +r.no >= from && r.no !== '304').slice(0, count).forEach((r, i) => { r.kind = i % 3 === 1 ? 'so' : 'co'; r.status = i < 5 ? 'ready' : i === 5 && clean ? 'cleaning' : 'dirty'; plan.by[r.no] = by(n).id; }); };
  S.db.rooms.forEach(r => { r.kind = 'vc'; r.status = 'ready'; delete r.why; });
  set('Maria', 2, 201, 14, true); set('Ana', 3, 301, 13, true); set('Grace', 4, 401, 14, true); set('Joy', 1, 110, 12, false);
  [['304', 'Smoke alarm not working'], ['227', 'Shower leak, waiting for a part'], ['418', 'A/C fan is loud, repair booked']].forEach(([no, why]) => { const r = S.db.rooms.find(x => x.no === no); if (r) { r.kind = r.status = 'ooo'; r.why = why; } });
  S.db.plan = plan; S.readyTimes();
  // Rooms in progress: Ana is 7 minutes over, Grace just finished one 5 minutes early and got Shelby's thank-you.
  S.db.timers = {}; const work = { Maria: 12, Ana: 37, Grace: 9 }, shelby = S.db.people.find(p => /shelby/i.test(p.name)) || S.db.people[0];
  S.db.msgs = (S.db.msgs || []).filter(m => !m.sample);
  Object.entries(work).forEach(([n, m]) => { const p = by(n), r = p && S.db.rooms.find(x => plan.by[x.no] === p.id && x.status === 'cleaning'); if (r) { r.kind = 'co'; S.db.timers[r.no] = { no: r.no, person_id: p.id, started_at: ago(m), target_min: 30 }; } });
  // The rooms already done, one after the other, each close to its target.
  ['Maria', 'Ana', 'Grace', 'Joy'].forEach(n => { const p = by(n); if (!p) return; let m = 38; S.db.rooms.filter(x => plan.by[x.no] === p.id && x.status === 'ready').reverse().forEach((r, i) => { const g = r.kind === 'so' ? 15 : 30, took = g - i % 2; S.db.timers[r.no] = { no: r.no, person_id: p.id, started_at: ago(took + m), finished_at: ago(m), took_min: took, target_min: g, pace: 'ok' }; m += took + 3; }); });
  [['Grace', 4], ['Maria', 2]].forEach(([n, m], i) => { const p = by(n), r = p && S.db.rooms.filter(x => plan.by[x.no] === p.id && x.status === 'ready' && x.kind === 'co').pop(); if (!r) return; const took = [25, 24][i];
    S.db.timers[r.no] = { no: r.no, person_id: p.id, started_at: ago(took + m), finished_at: ago(m), took_min: took, target_min: 30, pace: 'early' };
    S.db.msgs.unshift({ id: 'ms' + day + i, sample: true, from: shelby.id, to: p.id, body: PRAISE[p.lang === 'es' ? 1 : 0], quick: 'praise', room: r.no, took, target: 30, at: ago(m), read_at: i ? null : ago(m - 1) }); });
  try { localStorage.setItem(`omex-eta-${S.db.hotel.name}-${day}`, JSON.stringify({ 307: { t: ago(5) } })); } catch { /* no sample slip */ }
  S.save();
}
