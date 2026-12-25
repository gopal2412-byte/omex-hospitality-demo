// One "Assign to" menu for everything Shelby hands over (design: leadership-app/assign-mock).
// People are listed top-down: partners, general manager, directors, department heads, then everyone on payroll.
// A typed name (no login) is allowed: that person gets no alert, Rosa drafts a message and Shelby sends it herself.
// An assignee sees only the title, due date and instructions. Amounts stay hidden unless Shelby switches them on.
import { Cloud } from './cloud.js';
let X = null; // { S, I, esc, header, render, toast, inCloud, todayIso, usDay }
export function assignInit(ctx) { X = ctx; bind(); }

const KINDS = [['task', 'Task'], ['reminder', 'Reminder'], ['bill', 'Bill'], ['pip', 'PIP item'], ['vendor_job', 'Vendor job']];
const KIND = Object.fromEntries(KINDS);
const LOCAL = 'omex-assign-local';
let LIST = null, loading = false, loadedAt = 0, msg = '', adding = false, busy = false;
const S = () => X.S;
const cloud = () => X.inCloud();
const meId = () => (cloud() ? Cloud.pid : S().d.me?.id) || null;
const peopleRows = () => (S().d.people || []);

// ---- who comes first
export function rankOf(p) {
  if (p.is_partner || p.owner) return 1;
  if (p.mgmt_rank) return p.mgmt_rank;
  const rn = (p.roles || []).map((r) => S().role(r)?.name_en || '').join(' ').toLowerCase();
  if (/general manager|\bgm\b/.test(rn)) return 2;
  if (/director/.test(rn)) return 3;
  if (/head|manager|lead|supervisor/.test(rn)) return 4;
  return 9;
}
export function assignGroups() {
  const g = { 1: [], 2: [], 3: [], 4: [], 9: [] };
  peopleRows().filter((p) => p.active !== false).forEach((p) => g[rankOf(p)].push(p));
  Object.values(g).forEach((a) => a.sort((x, y) => x.name.localeCompare(y.name)));
  return [['Partners', g[1]], ['General manager', g[2]], ['Directors', g[3]], ['Department heads', g[4]], ['Everyone on payroll', g[9]]].filter((x) => x[1].length);
}
const roleOf = (p) => (p.roles && p.roles.length ? (S().role(p.roles[0])?.name_en || '') : '');
// The ordered menu. raw=true gives plain person ids (used where a typed name makes no sense, e.g. a task).
export function assignSelect(attrs, selected, opts = {}) {
  const typed = opts.typed ? '<option value="name">+ Type a name (someone not in the app)</option>' : '';
  return `<select class="inp" ${attrs}>${assignGroups().map(([n, a]) => `<optgroup label="${n}">${a.map((p) => `<option value="${opts.raw ? '' : 'p:'}${p.id}" ${p.id === selected ? 'selected' : ''}>${X.esc(p.name)}${roleOf(p) ? ' · ' + X.esc(roleOf(p)) : ''}</option>`).join('')}</optgroup>`).join('')}${typed}</select>`;
}

// ---- data
function localList() { try { return JSON.parse(localStorage.getItem(LOCAL)) || []; } catch { return []; } }
function localSave(a) { try { localStorage.setItem(LOCAL, JSON.stringify(a)); } catch { /* ignore */ } }
async function load(force) {
  if (!cloud()) { LIST = localList(); return; }
  if (loading || (!force && LIST && Date.now() - loadedAt < 12000)) return;
  loading = true;
  try { LIST = await Cloud.get('assignments?select=id,item_kind,title,instructions,due_on,assignee_person_id,assignee_name,assignee_contact,show_amount,status,accepted_at,done_at,done_by_lead,created_at&order=due_on.asc.nullslast&limit=200'); loadedAt = Date.now(); X.render(); }
  catch (e) { LIST = LIST || []; msg = 'Could not load: ' + e.message; }
  loading = false;
}
const rows = () => { if (cloud()) { load(); return LIST || []; } if (!LIST) LIST = localList(); return LIST; };
const nameOf = (a) => a.assignee_person_id ? (S().person(a.assignee_person_id)?.name || 'Someone') : a.assignee_name;
const daysLate = (a) => { if (!a.due_on || a.status === 'done' || a.status === 'declined') return 0; const d = Math.floor((new Date(X.todayIso() + 'T12:00:00') - new Date(a.due_on + 'T12:00:00')) / 864e5); return d > 0 ? d : 0; };
function stateOf(a) {
  const late = daysLate(a);
  if (a.status === 'done') return ['Done', 'g'];
  if (a.status === 'declined') return ['Can’t do it', 'r'];
  if (late) return ['Late ' + late + (late === 1 ? ' day' : ' days'), 'r'];
  if (!a.assignee_person_id) return ['Waiting, not in app', ''];
  if (a.status === 'accepted') return ['Accepted' + (a.accepted_at ? ' ' + a.accepted_at.slice(5, 7) + '/' + a.accepted_at.slice(8, 10) : ''), 'g'];
  return [a.status === 'seen' ? 'Seen' : 'Sent, not seen', ''];
}
const pill = (t, c) => `<span class="pill" style="${c === 'g' ? 'color:var(--ok);border-color:var(--ok)' : c === 'r' ? 'color:var(--red);border-color:var(--red)' : ''};white-space:nowrap">${X.esc(t)}</span>`;
const rosaText = (a) => `Hello ${a.assignee_name}, this is Omex Hilton. Please help with: ${a.title}${a.due_on ? ', by ' + X.usDay(a.due_on) : ''}. ${a.instructions ? a.instructions + ' ' : ''}Please reply to Shelby when it is done. Thank you.`;

const recentDone = (L) => L.filter((a) => a.status === 'done' && (!a.done_at || Date.now() - new Date(a.done_at) < 2 * 864e5));
// ---- Shelby's screen
export function vAssign() {
  const L = rows(); const open = L.filter((a) => a.status !== 'done');
  const item = (a) => { const [t, c] = stateOf(a); const typed = !a.assignee_person_id; return `<div class="card"><div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start"><b>${X.esc(a.title)}</b>${pill(t, c)}</div>
    <p style="margin:6px 0 0;color:var(--muted);font-size:14px">${X.esc(KIND[a.item_kind] || '')} · ${X.esc(nameOf(a))}${a.due_on ? ' · due ' + X.usDay(a.due_on) : ''}</p>
    ${typed && a.status !== 'done' ? `<div class="chips" style="margin-top:10px"><button class="chip" data-asc="${a.id}">Copy Rosa’s text</button><button class="chip" data-asa="done" data-id="${a.id}">Mark done for them</button></div>` : ''}</div>`; };
  const form = adding ? `<div class="card"><form id="assignForm"><label class="f" style="margin-top:0">What</label><input class="inp" name="title" required placeholder="Renew pool permit">
    <label class="f">Kind</label><select class="inp" name="kind">${KINDS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>
    <label class="f">Assign to</label>${assignSelect('name="who" id="asWho"', null, { typed: true })}
    <div id="asTyped" style="display:none"><input class="inp" name="tname" placeholder="Name, for example Mr. Reyes (A/C vendor)" style="margin-top:8px"><input class="inp" name="tcontact" placeholder="Phone or email (optional)" style="margin-top:8px"><p class="hint">${X.I('eye')}This person gets no alert and cannot tick it done. Rosa drafts a message. You send it yourself, and you mark it done for them.</p></div>
    <label class="f">Due</label><input class="inp" type="date" name="due" value="${X.todayIso()}">
    <label class="f">Instructions (optional)</label><input class="inp" name="instr" placeholder="One plain line">
    <label class="f" style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="amt"> Show the amount to this person (off: they see what and when, not the $ figure)</label>
    <div class="chips" style="margin-top:14px"><button class="chip" type="button" data-asa="cancel">Cancel</button><button class="chip" type="submit" aria-pressed="true">Assign</button></div></form></div>`
    : `<button class="chip" data-asa="new" style="width:100%;justify-content:center">${X.I('plus')}Assign something</button>`;
  return `<div class="wrap narrow in">${X.header({ back: '#m' })}<p class="eye">Management</p><h1>Assigned</h1><p class="sub">Hand any job to a person on payroll, a partner, or a name you type. Partners and the GM come first in the list.${msg ? ' ' + X.esc(msg) : ''}</p>
  ${form}<div class="stack" style="margin-top:16px">${open.map(item).join('') || '<p class="hint">Nothing assigned yet.</p>'}</div>
  ${recentDone(L).length ? `<h2>Done in the last 2 days</h2><div class="stack">${recentDone(L).slice(0, 10).map(item).join('')}</div>` : ''}</div>`;
}
export function assignRow() { return `<a class="row" href="#m/assign">${X.I('people')}<div class="tx"><b>Assigned</b><span>Give any job to a partner, the GM, a person on payroll or a typed name</span></div>${X.I('chev')}</a>`; }

// ---- the assigned person's card on their own home
export function assignCard() {
  const me = meId(); if (!me) return '';
  const mine = rows().filter((a) => a.assignee_person_id === me && a.status !== 'done' && a.status !== 'declined');
  if (!mine.length) return '';
  return `<div class="card" style="margin-bottom:16px"><p class="eye" style="margin:0 0 8px">Assigned to you</p>${mine.map((a) => `<div style="padding:8px 0;border-top:1px solid var(--line)"><b>${X.esc(a.title)}</b><p style="margin:4px 0 8px;color:var(--muted);font-size:14px">${a.due_on ? 'Due ' + X.usDay(a.due_on) : 'No due date'}${a.instructions ? ' · ' + X.esc(a.instructions) : ''}</p>
    <div class="chips">${a.status === 'accepted' ? '' : `<button class="chip" data-asa="accepted" data-id="${a.id}">I’ve got it</button><button class="chip" data-asa="declined" data-id="${a.id}">Can’t do it</button>`}<button class="chip" data-asa="done" data-id="${a.id}">Done</button></div></div>`).join('')}</div>`;
}

// ---- actions
async function answer(id, st) {
  if (cloud()) { if (st === 'done' && !mine(id)) await Cloud.req('/rest/v1/assignments?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'done', done_at: new Date().toISOString(), done_by_lead: true }) }); else await Cloud.rpc('answer_assignment', { p_id: id, p_status: st }); await load(true); }
  else { const a = localList(); const r = a.find((x) => x.id === id); if (r) { r.status = st; if (st === 'accepted') r.accepted_at = new Date().toISOString(); if (st === 'done') { r.done_at = new Date().toISOString(); if (!r.assignee_person_id) r.done_by_lead = true; } } localSave(a); LIST = a; }
  X.render();
}
const mine = (id) => { const a = (LIST || []).find((x) => x.id === id); return a && a.assignee_person_id === meId(); };
async function create(fd) {
  const who = fd.get('who'); const typed = who === 'name';
  const row = { item_kind: fd.get('kind'), item_id: (crypto.randomUUID ? crypto.randomUUID() : 'a' + Date.now()), title: fd.get('title').trim(), instructions: (fd.get('instr') || '').trim() || null, due_on: fd.get('due') || null, show_amount: !!fd.get('amt'), status: 'sent' };
  if (typed) { row.assignee_name = (fd.get('tname') || '').trim(); row.assignee_contact = (fd.get('tcontact') || '').trim() || null; if (!row.assignee_name) throw new Error('Type a name'); }
  else row.assignee_person_id = who.slice(2);
  if (cloud()) { await Cloud.req('/rest/v1/assignments', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([row]) }); await load(true); }
  else { const a = localList(); a.unshift({ id: row.item_id, created_at: new Date().toISOString(), ...row }); localSave(a); LIST = a; }
}
function bind() {
  document.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-asc]'); if (c) { const a = rows().find((x) => x.id === c.dataset.asc); if (a) { try { await navigator.clipboard.writeText(rosaText(a)); X.toast('Copied. Read it, then send it yourself.'); } catch { X.toast(rosaText(a)); } } return; }
    const b = e.target.closest('[data-asa]'); if (!b || busy) return; const k = b.dataset.asa;
    if (k === 'new') { adding = true; X.render(); return; } if (k === 'cancel') { adding = false; X.render(); return; }
    busy = true; try { await answer(b.dataset.id, k); } catch (err) { X.toast(err.message); } busy = false;
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'asWho') { const t = document.getElementById('asTyped'); if (t) t.style.display = e.target.value === 'name' ? 'block' : 'none'; } });
  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'assignForm') return; e.preventDefault(); const btn = e.target.querySelector('[type=submit]'); if (btn) btn.disabled = true;
    try { await create(new FormData(e.target)); adding = false; msg = ''; X.toast('Assigned.'); X.render(); } catch (err) { X.toast(err.message); if (btn) btn.disabled = false; }
  });
}
