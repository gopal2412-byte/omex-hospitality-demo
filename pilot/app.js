import { P } from './icons.js';
import { LocalStore, IMPORTANCE, WHEN, STEP_TYPES, lockFor } from './store.js';

const S = new LocalStore();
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
const isMgr = (p) => p && (p.lead || p.roles.some(r => S.role(r)?.dashboard));
const L = () => sess.lang || me()?.lang || 'en';
const tt = (o, k) => (L() === 'es' && o[k + '_es']) ? o[k + '_es'] : o[k + '_en'];
const T = (en, es) => L() === 'es' ? es : en;
const lvl = (k) => `<span class="lvl ${k}">${I(LV[k])}${esc(IMPORTANCE[k][L()])}</span>`;
const nowSA = () => new Date().toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: '2-digit', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const fmt = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', month: '2-digit', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' });

function toast(msg) {
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; document.body.appendChild(d);
  setTimeout(() => d.remove(), 2400);
}
const go = (h) => { location.hash = h; };

function header(opts = {}) {
  const p = me();
  const right = opts.staff
    ? `<button class="sos" data-act="sos">SOS</button>`
    : `${p ? `<button class="pill" data-act="signout">${esc(p.name)} · ${T('Sign out', 'Salir')}</button>` : ''}`;
  const left = opts.back ? `<a class="iconbtn" href="${opts.back}" aria-label="Back">${I('left')}</a>` : (opts.staff ? `<div class="lang"><button class="${L() === 'en' ? 'on' : ''}" data-lang="en">EN</button><button class="${L() === 'es' ? 'on' : ''}" data-lang="es">ES</button></div>` : '');
  return `<header class="app"><div class="l">${left}</div><button class="logo" data-act="home" aria-label="Home"><img src="logo.png" alt="Omex"></button><div class="r">${right}</div></header>`;
}

// ---------- sign in ----------
function vSignIn() {
  document.body.classList.remove('practice');
  return `<div class="wrap narrow in">${header()}
  <p class="eye">${esc(S.d.hotel.name)} · ${nowSA()}</p>
  <h1>Who is signing in?</h1><p class="sub">Pilot: everyone shares this device. Tap your name.</p>
  <div class="people">${S.d.people.map(p => `<button data-signin="${p.id}">${I(isMgr(p) ? 'brief' : (S.role(p.roles[0])?.icon || 'users'))}<b>${esc(p.name)}</b><span>${p.roles.map(r => esc(S.role(r)?.name_en || '')).join(', ')}${p.lead ? ' · Property lead' : ''}</span></button>`).join('')}</div>
  <p class="note">Saved on this device only. Shelby can copy the setup to another device from Settings.</p></div>`;
}

// ---------- management ----------
function vHome() {
  const p = me();
  const mine = S.d.alerts.filter(a => !a.ack && (a.to === p.id || (!a.to && p.lead)));
  const tip = S.tipFor(p.id);
  const crit = S.d.tasks.filter(t => t.importance === 'crit').length;
  return `<div class="wrap in">${header()}
  <p class="eye">${esc(S.d.hotel.name)} · ${nowSA()}</p>
  <h1>Good ${new Date().getHours() < 12 ? 'morning' : 'day'}, ${esc(p.name)}.</h1>
  <p class="sub">${mine.length ? `${mine.length} ${mine.length === 1 ? 'thing needs' : 'things need'} you.` : 'Nothing needs you right now.'}</p>
  <div class="stats"><div><b>${S.d.roles.length}</b><span>Roles</span></div><div><b>${S.d.tasks.length}</b><span>Tasks</span></div><div><b>${crit}</b><span>Critical</span></div></div>
  <div class="grid2"><div>
   <h2>Needs you<span class="n"><a class="pill" href="#m/alerts">All alerts</a></span></h2>
   <div class="stack">${mine.slice(0, 4).map(alertCard).join('') || `<div class="card"><span style="color:var(--muted)">All clear. Missed Critical tasks and finished tasks you own show here.</span></div>`}</div>
   ${tip ? `<h2>Today’s best practice</h2><div class="rosa"><div class="who">${I('light')}Knowledge corner</div><p>${esc(tip.en)}</p><p class="why">${esc(tip.why)} Source: ${esc(tip.source)}.</p></div>` : ''}
  </div><div>
   <h2>Set up the team</h2>
   <div class="stack">
    <a class="row" href="#m/roles">${I('list')}<div class="tx"><b>Roles and tasks</b><span>Add any role, its tasks and how important each one is</span></div>${I('chev')}</a>
    <a class="row" href="#m/people">${I('users')}<div class="tx"><b>People</b><span>Give anyone any role, set the property lead</span></div>${I('chev')}</a>
    <a class="row" href="#m/practice">${I('eye')}<div class="tx"><b>See it as staff will</b><span>Practice mode, orange screen, nothing saved</span></div>${I('chev')}</a>
    <a class="row" href="#m/settings">${I('doc')}<div class="tx"><b>Settings and data</b><span>Hotel name, copy setup to another device</span></div>${I('chev')}</a>
   </div>
  </div></div></div>`;
}

function alertCard(a) {
  const t = S.d.tasks.find(x => x.id === a.task_id); const who = S.person(a.person_id); const to = S.person(a.to);
  const title = t ? esc(t.title_en) : 'Task';
  if (a.kind === 'sos') return `<div class="alert"><div class="who">${I('alert')}SOS</div><p>${esc(who?.name)} pressed SOS.</p><p class="why">${fmt(a.at)}. Call them now. If anyone is hurt, call 911.</p><div class="foot"><button class="btn pri" data-ack="${a.id}">I’m on it</button></div></div>`;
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
   <label class="f">Backup if the owner doesn’t answer</label>
   <select class="inp" name="backup_person_id"><option value="">Property lead (${esc(S.lead()?.name)})</option>${S.d.people.map(p => `<option value="${p.id}" ${r.backup_person_id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
   <div class="foot"><button class="btn pri" type="submit">${isNew ? 'Create role' : 'Save role'}</button></div>
  </form>
  ${isNew ? '' : `
  <div class="card" style="margin-top:16px"><b>${Math.floor(load.minutes / 60)} h ${load.minutes % 60} min of task time in an 8 h shift</b><div class="meter ${pct > 85 ? 'over' : ''}"><i style="width:${pct}%"></i></div>
   <p class="hint">${pct > 85 ? I('alert') + 'Rosa: this is more than 85% of the shift. Move something to Normal or another role.' : I('check') + 'Fits the shift.'}${load.crit > 5 ? ' Rosa: more than 5 Critical tasks. Keep Critical for what truly can’t wait.' : ''}</p></div>
  ${['crit', 'high', 'norm'].map(k => { const g = tasks.filter(t => t.importance === k); return `<h2>${lvl(k)}<span class="n">${g.length} tasks</span></h2><div class="stack">${g.map(t => `<a class="row ${k === 'crit' ? 'crit' : ''}" href="#m/task/${t.id}"><div class="tx"><b>${esc(t.title_en)}</b><span>${esc(WHEN[t.when].en)}${t.target_min ? ` · ${t.target_min} min` : ''} · ${t.steps.length} step${t.steps.length === 1 ? '' : 's'}${t.locked ? ` · Locked: ${esc(t.locked)}` : ''}${t.owner_person_id ? ` · Owner: ${esc(S.person(t.owner_person_id)?.name)}` : ''}</span></div>${I('chev')}</a>`).join('') || `<div class="card" style="color:var(--muted);font-size:15px">None</div>`}</div>`; }).join('')}
  <a class="row new" style="margin-top:16px" href="#m/task/new/${r.id}">${I('plus')}<div class="tx"><b>Add a task</b><span>Steps, proof and how important it is</span></div></a>
  <div class="foot"><button class="btn red" data-delrole="${r.id}">Delete role</button></div>`}
  </div>`;
}

function blankTask(roleId) { return { role_id: roleId, person_id: null, title_en: '', title_es: '', when: 'start', importance: 'high', target_min: 10, owner_person_id: null, steps: [{ id: 's_' + Date.now(), type: 'tick', label_en: '', label_es: '' }], published: true }; }
let draft = null;

function vTask(id, roleId) {
  if (!draft || draft._for !== (id + (roleId || ''))) {
    const base = id === 'new' ? blankTask(roleId) : S.d.tasks.find(t => t.id === id);
    if (!base) return vRoles();
    draft = JSON.parse(JSON.stringify(base)); draft._for = id + (roleId || '');
  }
  const t = draft; const r = S.role(t.role_id);
  const lock = t.basic ? 'Safety basics' : lockFor(t.title_en + ' ' + t.steps.map(s => s.label_en).join(' '));
  return `<div class="wrap narrow in">${header({ back: r ? '#m/role/' + r.id : '#m/roles' })}<p class="eye">${esc(r?.name_en || '')} · ${id === 'new' ? 'New task' : 'Task'}</p><h1>${id === 'new' ? 'Add a task' : esc(t.title_en || 'Task')}</h1><p class="sub">Pictures first, very few words. One step per screen for staff.</p>
  <div class="card">
   <label class="f" style="margin-top:0">Task</label>
   <div class="two"><input class="inp" data-f="title_en" placeholder="English" value="${esc(t.title_en)}" ${t.basic ? 'disabled' : ''}><input class="inp" data-f="title_es" placeholder="Español" value="${esc(t.title_es)}" ${t.basic ? 'disabled' : ''}></div>
   <label class="f">When</label><div class="chips">${Object.keys(WHEN).map(k => `<button class="chip" aria-pressed="${t.when === k}" data-set="when" data-val="${k}">${WHEN[k].en}</button>`).join('')}</div>
   <label class="f">Target time</label><div class="chips">${[2, 5, 10, 15, 30, 60].map(m => `<button class="chip" aria-pressed="${+t.target_min === m}" data-set="target_min" data-val="${m}">${m} min</button>`).join('')}</div>
   <p class="hint">${I('clock')}For planning and coaching only. Never changes pay, and never counts down at staff.</p>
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

function vPerson(id) {
  const p = id === 'new' ? { name: '', lang: 'en', roles: [], lead: false } : S.person(id);
  if (!p) return vPeople();
  return `<div class="wrap narrow in">${header({ back: '#m/people' })}<p class="eye">Person</p><h1>${id === 'new' ? 'Add a person' : esc(p.name)}</h1>
  <form id="personForm" class="card">
   <label class="f" style="margin-top:0">Name</label><input class="inp" name="name" required value="${esc(p.name)}">
   <label class="f">Language</label><div class="chips" data-group="lang">${[['en', 'English'], ['es', 'Español']].map(([k, n]) => `<button type="button" class="chip" aria-pressed="${p.lang === k}" data-val="${k}">${n}</button>`).join('')}</div>
   <label class="f">Roles (any number)</label><div class="chips" data-group="roles" data-multi>${S.d.roles.map(r => `<button type="button" class="chip" aria-pressed="${p.roles.includes(r.id)}" data-val="${r.id}">${I(r.icon || 'users')}${esc(r.name_en)}</button>`).join('')}</div>
   <label class="f">Property lead</label><div class="chips" data-group="lead">${[['1', 'Yes, runs the property'], ['', 'No']].map(([k, n]) => `<button type="button" class="chip" aria-pressed="${!!p.lead === !!k}" data-val="${k}">${n}</button>`).join('')}</div>
   <p class="hint">${I('send')}Anything with no owner goes to the property lead. At a one-person property, that is everything.</p>
   <div class="foot"><button class="btn pri" type="submit">Save</button></div>
  </form></div>`;
}

function vSettings() {
  return `<div class="wrap narrow in">${header({ back: '#m' })}<p class="eye">Settings</p><h1>Settings and data</h1>
  <form id="hotelForm" class="card"><label class="f" style="margin-top:0">Hotel name</label><input class="inp" name="name" value="${esc(S.d.hotel.name)}"><div class="foot"><button class="btn pri" type="submit">Save</button></div></form>
  <h2>Copy the setup to another device</h2>
  <div class="card"><p style="margin:0 0 16px;color:var(--muted);font-size:15px">Copy the setup code, send it to the other device, and paste it there. It holds roles, tasks, people and alerts.</p>
   <div class="foot" style="margin-top:0"><button class="btn" data-act="copyexport">${I('doc')}Copy setup code</button></div>
   <label class="f">Paste a setup code</label><textarea class="inp" id="importBox" placeholder="Paste here"></textarea>
   <div class="foot"><button class="btn" data-act="import">Load setup</button></div></div>
  <h2>Start over</h2><div class="card"><div class="foot" style="margin-top:0"><button class="btn red" data-act="reset">Reset to sample hotel</button></div></div>
  <h2>Change history</h2><div class="card">${S.d.log.slice(0, 12).map(l => `<div style="font-size:13px;color:var(--muted);padding:4px 0">${fmt(l.at)} · ${esc(l.kind)}: ${esc(l.what)}</div>`).join('') || '<span style="color:var(--muted)">No changes yet.</span>'}</div></div>`;
}

function vPractice() {
  return `<div class="wrap narrow in">${header({ back: '#m' })}<p class="eye">Practice mode</p><h1>See it as staff will</h1><p class="sub">Orange screen. Nothing is saved and no alerts go out.</p>
  <div class="people">${S.d.people.filter(p => !p.lead).map(p => `<button data-practice="${p.id}">${I(S.role(p.roles[0])?.icon || 'users')}<b>${esc(p.name)}</b><span>${p.roles.map(r => esc(S.role(r)?.name_en || '')).join(', ')}</span></button>`).join('')}</div></div>`;
}

// ---------- staff ----------
function vStaffHome() {
  const p = me(); const today = S.today();
  if (!sess.practice && sess.tipDay !== today) { const tip = S.tipFor(p.id); if (tip) return vTip(tip); }
  const tasks = S.tasksFor(p.id);
  const doneN = tasks.filter(t => sess.practice ? sess.pdone?.includes(t.id) : S.runFor(t.id, p.id)?.status === 'done').length;
  const next = tasks.find(t => !(sess.practice ? sess.pdone?.includes(t.id) : S.runFor(t.id, p.id)));
  return `<div class="wrap narrow in">${header({ staff: true })}
  <div class="prog"><i style="width:${tasks.length ? Math.round(doneN / tasks.length * 100) : 0}%"></i></div>
  <p class="eye">${T('Today', 'Hoy')} · ${doneN} / ${tasks.length}</p>
  <h1>${T('Hi', 'Hola')}, ${esc(p.name)}.</h1>
  ${next ? `<button class="btn pri big" data-start="${next.id}">${I('chev')}${T('Start', 'Empezar')}: ${esc(tt(next, 'title'))}</button>` : `<div class="rosa"><div class="who">${I('check')}${T('All done', 'Todo listo')}</div><p>${T('Every task is done. Thank you.', 'Todas las tareas están listas. Gracias.')}</p></div>`}
  ${['crit', 'high', 'norm'].map(k => { const g = tasks.filter(t => t.importance === k); if (!g.length) return '';
    return `<h2>${lvl(k)}</h2><div class="stack">${g.map(t => { const run = sess.practice ? (sess.pdone?.includes(t.id) ? { status: 'done' } : null) : S.runFor(t.id, p.id);
      return `<button class="row ${k === 'crit' ? 'crit' : ''} ${run?.status === 'done' ? 'done' : ''}" data-start="${t.id}">${I(run?.status === 'done' ? 'check' : (S.role(t.role_id)?.icon || 'list'))}<div class="tx"><b>${esc(tt(t, 'title'))}</b><span>${esc(WHEN[t.when][L()])}${t.target_min ? ` · ${t.target_min} min` : ''}</span></div>${I('chev')}</button>`; }).join('')}</div>`; }).join('')}
  <div class="foot"><button class="btn" data-act="endshift">${T('End my shift', 'Terminar mi turno')}</button><button class="btn" data-act="signout">${T('Not ', 'No soy ')}${esc(p.name)}?</button></div>
  ${sess.practice ? `<p class="note">${T('Practice mode: nothing is saved.', 'Modo práctica: no se guarda nada.')} <a href="#m" data-act="endpractice" style="color:inherit">Back to manager view</a></p>` : ''}
  </div>`;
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

// ---------- router ----------
function render() {
  const h = location.hash.slice(1); const parts = h.split('/'); const p = me();
  document.body.classList.toggle('practice', !!sess.practice);
  document.documentElement.lang = L();
  let html;
  if (!p) html = vSignIn();
  else if (parts[0] === 's' || !isMgr(p) || sess.practice) {
    if (parts[1] === 'task') html = vStep(parts[2], parts[3]);
    else if (parts[1] === 'done') html = vDone(parts[2]);
    else html = vStaffHome();
  } else {
    const v = parts[1];
    html = v === 'roles' ? vRoles() : v === 'role' ? vRole(parts[2]) : v === 'task' ? vTask(parts[2], parts[3]) : v === 'people' ? vPeople() : v === 'person' ? vPerson(parts[2]) : v === 'alerts' ? vAlerts() : v === 'settings' ? vSettings() : v === 'practice' ? vPractice() : vHome();
  }
  $app.innerHTML = html;
  if (!h.startsWith('s/task')) window.scrollTo(0, 0);
}
addEventListener('hashchange', render);

// ---------- events ----------
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button, a'); if (!b) return;
  const d = b.dataset;
  if (d.signin) { sess.pid = d.signin; sess.lang = null; sess.practice = false; saveSess(); go(isMgr(me()) ? 'm' : 's'); render(); return; }
  if (d.lang) { sess.lang = d.lang; saveSess(); render(); return; }
  if (d.act === 'signout') { sess.pid = null; sess.practice = false; saveSess(); go(''); render(); return; }
  if (d.act === 'home') { go(me() && isMgr(me()) && !sess.practice ? 'm' : 's'); return; }
  if (d.act === 'sos') { if (!sess.practice) { S.notify({ kind: 'sos', person_id: sess.pid, to: S.lead()?.id, why: 'Property lead' }); S.save(); } navigator.vibrate?.([300, 100, 300]);
    const o = document.createElement('div'); o.className = 'sosfull'; o.innerHTML = `${I('alert', 'lg')}<h1>${T('SOS sent', 'SOS enviado')}</h1><p>${T('Your manager is told now. If someone is hurt, call 911.', 'Su gerente ya sabe. Si alguien está herido, llame al 911.')}</p><button class="btn big" style="background:#fff;color:#8E1F22;max-width:320px">OK</button>`;
    o.querySelector('button').onclick = () => o.remove(); document.body.appendChild(o); return; }
  if (d.ack) { S.ack(d.ack); render(); return; }
  // role form helpers
  if (b.closest('[data-group]') && d.val !== undefined) { const g = b.closest('[data-group]'); if (g.hasAttribute('data-multi')) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); else { [...g.children].forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); } return; }
  if (d.tpl !== undefined) {
    const t = TEMPLATES[+d.tpl]; const r = S.upsertRole({ name_en: t[0], name_es: t[1], team: t[2], icon: t[3], shift: '', backup_person_id: '' });
    t[4].forEach(([en, es, when, imp, type]) => S.upsertTask({ role_id: r.id, person_id: null, title_en: en, title_es: es, when, importance: imp, target_min: 10, owner_person_id: null, published: true,
      steps: [{ id: 's_' + Math.random().toString(36).slice(2), type, label_en: en, label_es: es, ...(type === 'checklist' ? { items_en: ['Item 1', 'Item 2'], items_es: ['Cosa 1', 'Cosa 2'] } : {}) }] }));
    toast(`${t[0]} added with ${t[4].length + 2} tasks`); go('m/role/' + r.id); return; }
  if (d.delrole) { if (b.dataset.sure) { S.deleteRole(d.delrole); toast('Role deleted'); go('m/roles'); } else { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; } return; }
  // task editor
  if (d.set) { draft[d.set] = d.set === 'target_min' ? +d.val : d.val; render(); return; }
  if ('addstep' in d) { draft.steps.push({ id: 's_' + Date.now(), type: 'tick', label_en: '', label_es: '' }); render(); return; }
  if (d.delstep !== undefined) { draft.steps.splice(+d.delstep, 1); render(); return; }
  if ('savetask' in d) {
    if (!draft.title_en.trim()) { toast('Give the task a name'); return; }
    draft.steps.forEach(s => { if (!s.label_en) s.label_en = draft.title_en; });
    const t = { ...draft }; delete t._for; S.upsertTask(t); const rid = t.role_id; draft = null;
    toast(t.locked ? `Published. Locked at Critical: ${t.locked}` : 'Published to staff'); go('m/role/' + rid); return; }
  if (d.deltask) { if (b.dataset.sure) { const rid = draft.role_id; S.deleteTask(d.deltask); draft = null; toast('Task deleted'); go('m/role/' + rid); } else { b.dataset.sure = 1; b.textContent = 'Tap again'; } return; }
  // practice
  if (d.practice) { sess.mgr = sess.pid; sess.pid = d.practice; sess.practice = true; sess.pdone = []; sess.lang = null; saveSess(); go('s'); render(); return; }
  if (d.act === 'endpractice') { e.preventDefault(); sess.pid = sess.mgr; sess.practice = false; saveSess(); go('m'); render(); return; }
  // settings
  if (d.act === 'copyexport') { try { await navigator.clipboard.writeText(S.exportJSON()); toast('Setup code copied'); } catch { const box = document.getElementById('importBox'); box.value = S.exportJSON(); box.select(); toast('Copy the code from the box'); } return; }
  if (d.act === 'import') { try { S.importJSON(document.getElementById('importBox').value); toast('Setup loaded'); go('m'); render(); } catch (err) { toast('That code didn’t work: ' + err.message); } return; }
  if (d.act === 'reset') { if (b.dataset.sure) { S.reset(); sess.pid = null; saveSess(); go(''); render(); } else { b.dataset.sure = 1; b.textContent = 'Tap again to reset everything'; } return; }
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

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.photo && el.files?.[0]) {
    const img = new Image(); const url = URL.createObjectURL(el.files[0]);
    img.onload = () => { const c = document.createElement('canvas'); const k = 480 / Math.max(img.width, img.height); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); proof[el.dataset.photo] = c.toDataURL('image/jpeg', .7); URL.revokeObjectURL(url); render(); };
    img.src = url;
  }
});

document.addEventListener('submit', (e) => {
  e.preventDefault(); const f = e.target; const fd = new FormData(f);
  const pick = (g) => { const el = f.querySelector(`[data-group="${g}"]`); if (!el) return undefined; const on = [...el.querySelectorAll('[aria-pressed=true]')].map(x => x.dataset.val); return el.hasAttribute('data-multi') ? on : on[0]; };
  if (f.id === 'roleForm') {
    const id = location.hash.split('/')[2];
    const r = S.upsertRole({ ...(id !== 'new' ? { id } : {}), name_en: fd.get('name_en').trim(), name_es: fd.get('name_es').trim(), shift: fd.get('shift').trim(), backup_person_id: fd.get('backup_person_id') || null, team: pick('team'), icon: pick('icon') || 'users' });
    toast(id === 'new' ? 'Role created with safety basics' : 'Saved'); go('m/role/' + r.id); render();
  }
  if (f.id === 'personForm') {
    const id = location.hash.split('/')[2];
    S.upsertPerson({ ...(id !== 'new' ? { id } : {}), name: fd.get('name').trim(), lang: pick('lang') || 'en', roles: pick('roles') || [], lead: !!pick('lead') });
    toast('Saved'); go('m/people');
  }
  if (f.id === 'hotelForm') { S.d.hotel.name = fd.get('name').trim() || S.d.hotel.name; S.save(); toast('Saved'); render(); }
});

if ('serviceWorker' in navigator && location.protocol !== 'file:' && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
