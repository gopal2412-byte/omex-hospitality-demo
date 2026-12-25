// Vendor scout (design: leadership-app/vendor-scout-mock, council notes/vendor-scout-council.md).
// Rosa starts early, Shelby (or whoever the job is assigned to) gets a side-by-side shortlist and chooses.
// Pilot step: jobs and quotes are typed and kept on this device (sample hotel). Rosa contacts no one, posts nothing,
// opens no accounts. The state license is checked on the official page and confirmed by a person with a date.
import { Cloud } from './cloud.js';
let X = null; // { I, esc, header, render }
export function vendorsInit(ctx) { X = ctx; }

const KEY = 'omex-vendor-jobs';
const KINDS = [['lic', 'Licensed inspection or certificate', 60], ['big', 'Replacement or big repair', 90], ['svc', 'Service contract renewal', 45], ['small', 'Small repair', 30]];
const lead = (k) => (KINDS.find(x => x[0] === k) || KINDS[0])[2];
const today = () => new Date().toLocaleDateString('en-CA');
const add = (d, n) => new Date(new Date(d + 'T12:00:00').getTime() + n * 864e5).toLocaleDateString('en-CA');
const dmy = (d) => d ? d.slice(5, 7) + '/' + d.slice(8, 10) + '/' + d.slice(0, 4) : '';
const usd = (n) => n == null || n === '' ? '' : '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cloud = () => !!(window.__S && window.__S.cloud);
const uid = (p) => cloud() && crypto.randomUUID ? crypto.randomUUID() : p + Math.random().toString(36).slice(2, 8);
const peopleRows = () => ((window.__S && ((window.__S.d && window.__S.d.people) || (window.__S.db && window.__S.db.people))) || []);
const SFMO = 'https://appscenter.tdi.texas.gov/reports/p/sfmo';
const TDLR = (n) => n ? 'https://www.tdlr.texas.gov/LicenseSearch/licfile.asp?licnum=' + encodeURIComponent(n) : 'https://www.tdlr.texas.gov/licensesearch/';

let JOBS = null, adding = false, msg = '';
function seed() {
  const due = add(today(), 60);
  return [{ id: 'j1', name: 'Boiler certificate', kind: 'lic', due, assigned_to: 'Shelby', chosen: null, vendors: [
    { id: 'v1', name: 'Sample vendor 1', body: 'tdlr', lic_no: '', lic_on: null, lic_status: '', ins_to: null, reviews: '4.8 · 12', quote: 580, earliest: add(today(), 25), current: false },
    { id: 'v2', name: 'Sample vendor 2', body: 'tdlr', lic_no: '10001', lic_on: today(), lic_status: 'active', ins_to: add(today(), 280), reviews: '4.9 · 85', quote: 640, earliest: add(today(), 31), current: false },
    { id: 'v3', name: 'Sample vendor 3 (today’s vendor)', body: 'tdlr', lic_no: '10002', lic_on: today(), lic_status: 'active', ins_to: add(today(), 190), reviews: '4.3 · 40', quote: 725, earliest: add(today(), 46), current: true }] }];
}
let tried = false, loaded = false;
const personByName = (n) => peopleRows().find(p => p.name && n && p.name.toLowerCase() === n.toLowerCase());
const jobRow = (j, hid) => ({ id: j.id, hotel_id: hid, name: j.name, kind: j.kind, due_on: j.due, assigned_person_id: (personByName(j.assigned_to) || {}).id || null, assigned_name: j.assigned_to || null, chosen_quote_id: j.chosen || null });
const quoteRow = (j, v, hid) => ({ id: v.id, job_id: j.id, hotel_id: hid, vendor_name: v.name, is_current_vendor: !!v.current, license_body: v.body || 'tdlr', license_no: v.lic_no || null, license_status: v.lic_status || null, license_checked_on: v.lic_on || null, insurance_to: v.ins_to || null, reviews: v.reviews || null, quote_usd: v.quote === '' ? null : v.quote, earliest_on: v.earliest || null });
function load() {
  if (JOBS) return;
  if (cloud()) {
    JOBS = [];
    if (!tried) { tried = true;
      Promise.all([Cloud.get('vendor_jobs?select=id,name,kind,due_on,assigned_person_id,assigned_name,chosen_quote_id&order=due_on.asc&limit=100'), Cloud.get('vendor_quotes?select=id,job_id,vendor_name,is_current_vendor,license_body,license_no,license_status,license_checked_on,insurance_to,reviews,quote_usd,earliest_on&limit=500')])
        .then(([js, qs]) => { JOBS = (js || []).map(j => ({ id: j.id, name: j.name, kind: j.kind, due: j.due_on, assigned_to: j.assigned_name || ((peopleRows().find(p => p.id === j.assigned_person_id) || {}).name) || '', chosen: j.chosen_quote_id, vendors: (qs || []).filter(q => q.job_id === j.id).map(q => ({ id: q.id, name: q.vendor_name, body: q.license_body, lic_no: q.license_no || '', lic_on: q.license_checked_on, lic_status: q.license_status || '', ins_to: q.insurance_to, reviews: q.reviews || '', quote: q.quote_usd == null ? null : Number(q.quote_usd), earliest: q.earliest_on, current: q.is_current_vendor })) })); loaded = true; X.render(); })
        .catch(() => { loaded = true; msg = 'Could not reach the saved jobs. Try again in a moment.'; X.render(); });
    }
    return;
  }
  try { JOBS = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { JOBS = null; }
  if (!JOBS) { JOBS = seed(); persist(); }
}
async function sync() {
  try { const hid = await Cloud.hotelId(); const lead = !!(window.__S && window.__S.d && window.__S.d.me && window.__S.d.me.owner); if (lead) await Cloud.up('vendor_jobs', JOBS.map(j => jobRow(j, hid))); const qs = JOBS.flatMap(j => j.vendors.map(v => quoteRow(j, v, hid))); if (qs.length) await Cloud.up('vendor_quotes', qs); }
  catch { msg = 'Could not save. Try again.'; X.render(); }
}
const persist = () => { if (cloud()) { sync(); return; } try { localStorage.setItem(KEY, JSON.stringify(JOBS)); } catch {} };

// Rosa's rule: only a vendor whose license a person confirmed as active, whose insurance runs past the due date and who
// can come before it is suggested; among those the lowest quote. Never books, never pays.
function eligible(job, v) { return v.lic_status === 'active' && v.lic_on && v.ins_to && v.ins_to >= job.due && v.quote != null && v.quote !== '' && v.earliest && v.earliest <= job.due; }
function suggest(job) {
  const ok = job.vendors.filter(v => eligible(job, v)).sort((a, b) => a.quote - b.quote);
  const E = X.esc;
  if (!job.vendors.length) return { t: 'Add the vendors you know and the ones Rosa finds, then enter each quote.', w: 'Rosa compares them once license, insurance and quote are in.' };
  if (!ok.length) { const miss = job.vendors.filter(v => !eligible(job, v)).map(v => v.name); return { t: 'No vendor is ready to suggest yet.', w: 'Still missing for ' + miss.map(E).join(', ') + ': a confirmed active license, insurance past the due date, a quote, and an earliest date before the due date.' }; }
  const best = ok[0], cheaper = job.vendors.filter(v => v.quote != null && v.quote !== '' && Number(v.quote) < Number(best.quote) && !eligible(job, v));
  const w = `${E(best.name)} is licensed (checked ${dmy(best.lic_on)}), insured to ${dmy(best.ins_to)}, and can come ${dmy(best.earliest)}.` + (cheaper.length ? ' ' + cheaper.map(v => `${E(v.name)} is ${usd(best.quote - v.quote)} cheaper but not ready`).join('; ') + '.' : '');
  return { t: `Choose ${E(best.name)} at ${usd(best.quote)}.`, w, id: best.id };
}

function vendorCard(job, v, sug) {
  const E = X.esc, I = X.I, el = eligible(job, v), best = sug.id === v.id;
  const lic = v.lic_status === 'active' ? `Active · checked ${dmy(v.lic_on)}` : v.lic_status ? `<span style="color:var(--red)">${E(v.lic_status === 'notfound' ? 'Not found' : 'Expired')} · checked ${dmy(v.lic_on)}</span>` : '<span style="color:var(--red)">Not checked</span>';
  const f = (k, label, val, ph, type = 'text') => `<label style="display:block;color:var(--muted);font-size:13px;margin-top:10px">${label}</label><input class="inp" id="vd_${k}_${v.id}" type="${type}" value="${E(val ?? '')}" placeholder="${ph || ''}" ${type === 'number' ? 'inputmode="decimal" step="0.01"' : ''} style="min-height:44px;font-size:16px">`;
  const row = (a, b) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:4px 0;font-size:15px"><span style="color:var(--muted)">${a}</span><span style="text-align:right;font-variant-numeric:tabular-nums">${b}</span></div>`;
  return `<div class="card" style="margin:12px 0;${best ? 'box-shadow:inset 3px 0 0 #C9CED4' : ''}">
    <div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline"><b style="font-size:17px">${E(v.name)}</b><b style="font-size:17px;font-variant-numeric:tabular-nums;flex:none">${v.quote !== '' && v.quote != null ? usd(v.quote) : '—'}</b></div>
    ${best ? '<div style="color:var(--soft);font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin-top:2px">Best fit</div>' : ''}${v.current ? '<div style="color:var(--muted);font-size:13px">Today’s vendor</div>' : ''}
    <div style="margin-top:8px">${row('License', lic)}${row('Insurance', v.ins_to ? 'Valid to ' + dmy(v.ins_to) : '<span style="color:var(--red)">Not entered</span>')}${row('Reviews', E(v.reviews || '—'))}${row('Earliest', v.earliest ? dmy(v.earliest) : '—')}</div>
    <details style="margin-top:8px"><summary style="cursor:pointer;color:var(--soft);min-height:44px;display:flex;align-items:center">Check and edit</summary>
      <div class="chips" style="margin:6px 0">
        <a class="chip" target="_blank" rel="noopener" href="${v.body === 'sfmo' ? SFMO : TDLR(v.lic_no)}">${I('link')}Open the official ${v.body === 'sfmo' ? 'Fire Marshal' : 'state license'} page</a></div>
      <div class="chips" style="margin:6px 0 0"><button class="chip" data-vdbody="${v.id}:tdlr" aria-pressed="${v.body !== 'sfmo'}">State license (A/C, electrical, elevator, boiler)</button><button class="chip" data-vdbody="${v.id}:sfmo" aria-pressed="${v.body === 'sfmo'}">Fire Marshal (alarm, sprinkler, extinguisher)</button></div>
      ${f('lic', 'License number', v.lic_no, 'From the vendor’s reply')}
      <p style="color:var(--muted);font-size:13px;margin:10px 0 4px">After you look at the official page, tell Rosa what it showed. Today’s date is saved.</p>
      <div class="chips"><button class="chip" data-vdlic="${v.id}:active">Active</button><button class="chip" data-vdlic="${v.id}:expired">Expired</button><button class="chip" data-vdlic="${v.id}:notfound">Not found</button></div>
      ${f('ins', 'Insurance valid to', v.ins_to, '', 'date')}${f('rev', 'Reviews (rating · count)', v.reviews, 'For example 4.8 · 12')}${f('q', 'Quote, USD (same job for every vendor)', v.quote, '', 'number')}${f('early', 'Earliest date they can come', v.earliest, '', 'date')}
      <button class="btn" style="margin-top:12px;width:100%" data-vdsave="${v.id}">Save</button>
    </details>
    ${job.chosen === v.id ? '<p style="margin:10px 0 0;color:var(--soft)"><b>Chosen</b> · Rosa has not contacted them.</p>' : `<button class="btn ${best ? 'pri' : ''}" style="margin-top:8px;width:100%" data-vdchoose="${v.id}" ${el ? '' : 'disabled'}>${el ? 'Choose this vendor' : 'Not ready to choose'}</button>`}
  </div>`;
}

export function vVendors(id) {
  load(); const E = X.esc, I = X.I;
  if (id) {
    const job = JOBS.find(j => j.id === id); if (!job) return `<div class="wrap narrow in">${X.header({ back: '#m/vendors' })}<h1>Not found</h1></div>`;
    const sug = suggest(job), start = add(job.due, -lead(job.kind));
    return `<div class="wrap narrow in">${X.header({ back: '#m/vendors' })}<h1>${E(job.name)}</h1>
    <p style="color:var(--muted);margin:4px 0 12px">Due ${dmy(job.due)} · owner ${E(job.assigned_to || 'not assigned')} · Rosa starts ${dmy(start)}</p>
    <p style="color:var(--muted);font-size:13px;margin:0 0 12px">${cloud() ? '' : 'Sample vendors and prices. '}Rosa has contacted no one and posted nothing.</p>
    ${msg ? `<p class="rosa why" style="margin:0 0 12px">${E(msg)}</p>` : ''}
    <div class="rosa"><div class="who">${I('light')}Rosa suggests</div><p>${sug.t}</p><p class="why">${sug.w}</p></div>
    ${job.vendors.map(v => vendorCard(job, v, sug)).join('')}
    <div class="card" style="margin:12px 0"><b>Add a vendor</b>
      <input class="inp" id="vdNName" placeholder="Company name" style="margin-top:8px"><button class="btn" style="margin-top:10px;width:100%" data-vdaddvendor="${job.id}">Add vendor</button></div>
    <div class="card" style="margin:12px 0"><b>Assign to</b><p style="color:var(--muted);font-size:13px;margin:4px 0 8px">One person, or type a name. This job’s shortlist goes to them.</p>
      <input class="inp" id="vdAssign" list="vdPeople" value="${E(job.assigned_to || '')}" placeholder="Name"><datalist id="vdPeople">${(X.people ? X.people() : []).map(n => `<option value="${E(n)}">`).join('')}</datalist>
      <button class="btn" style="margin-top:10px;width:100%" data-vdassign="${job.id}">Save</button></div></div>`;
  }
  const row = (j) => { const s = add(j.due, -lead(j.kind)), d = Math.round((new Date(s + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5), sug = suggest(j);
    return `<a class="row" href="#m/vendors/${j.id}"><div class="tx"><b>${E(j.name)}</b><span>Due ${dmy(j.due)} · owner ${E(j.assigned_to || 'not assigned')} · ${j.vendors.length} vendors</span><span>${j.chosen ? 'Chosen' : sug.id ? 'Rosa suggests a vendor' : d <= 0 ? 'Rosa started' : 'Rosa starts ' + dmy(s)}</span></div>${I('chev')}</a>`; };
  return `<div class="wrap narrow in">${X.header({ back: '#m' })}<h1>Vendor scout</h1>
  <p style="color:var(--muted);margin:4px 0 12px">${cloud() ? '' : 'Sample vendors and prices. '}Rosa starts early, lists licensed companies and gives the owner a shortlist. She never books, pays or agrees a price.</p>
  <div class="rosa"><div class="who">${I('light')}Rosa starts</div><p>60 days before a licensed inspection, 90 for a replacement, 45 for a service contract, 30 for a small repair.</p></div>
  <div class="stack" style="margin-top:12px">${JOBS.map(row).join('') || `<div class="card" style="color:var(--muted)">${cloud() && !loaded ? 'Loading…' : 'No jobs yet. Add the first one below.'}</div>`}</div>
  ${adding ? `<div class="card" style="margin:12px 0"><b>New job</b><input class="inp" id="vdJName" placeholder="For example A/C service contract" style="margin-top:8px">
    <div class="chips" style="margin-top:8px">${KINDS.map(k => `<button class="chip" data-vdkind="${k[0]}" aria-pressed="${(window.__vdK || 'lic') === k[0]}">${k[1]}</button>`).join('')}</div>
    <label style="display:block;color:var(--muted);font-size:13px;margin-top:8px">Due date</label><input class="inp" type="date" id="vdJDue">
    <input class="inp" id="vdJWho" list="vdPeople" placeholder="Assign to (a name)" style="margin-top:8px"><datalist id="vdPeople">${(X.people ? X.people() : []).map(n => `<option value="${E(n)}">`).join('')}</datalist>
    <button class="btn" style="margin-top:10px;width:100%" data-vdnewjob="1">Add job</button></div>` : '<button class="btn" style="margin:12px 0;width:100%" data-vdopen="1">Add a job</button>'}</div>`;
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-vdopen],[data-vdkind],[data-vdnewjob],[data-vdaddvendor],[data-vdsave],[data-vdlic],[data-vdbody],[data-vdchoose],[data-vdassign]'); if (!b || !X) return;
  load(); const d = b.dataset, val = (k) => (document.getElementById(k) || {}).value || '';
  const jobOf = (vid) => JOBS.find(j => j.vendors.some(v => v.id === vid)), vOf = (vid) => jobOf(vid)?.vendors.find(v => v.id === vid);
  const readV = (v) => { v.lic_no = val('vd_lic_' + v.id).trim(); v.ins_to = val('vd_ins_' + v.id) || null; v.reviews = val('vd_rev_' + v.id).trim(); const q = val('vd_q_' + v.id); v.quote = q === '' ? null : Number(q); v.earliest = val('vd_early_' + v.id) || null; };
  msg = '';
  if (d.vdopen) { adding = true; window.__vdK = 'lic'; }
  else if (d.vdkind) { window.__vdK = d.vdkind; const a = ['vdJName', 'vdJDue', 'vdJWho'].map(val); X.render(); ['vdJName', 'vdJDue', 'vdJWho'].forEach((k, n) => { document.getElementById(k).value = a[n]; }); return; }
  else if (d.vdnewjob) { const n = val('vdJName').trim(), due = val('vdJDue'); if (!n || !due) { msg = 'Give the job a name and a due date.'; X.render(); return; } JOBS.push({ id: uid('j'), name: n, kind: window.__vdK || 'lic', due, assigned_to: val('vdJWho').trim(), chosen: null, vendors: [] }); adding = false; }
  else if (d.vdaddvendor) { const j = JOBS.find(x => x.id === d.vdaddvendor), n = val('vdNName').trim(); if (n) j.vendors.push({ id: uid('v'), name: n, body: 'tdlr', lic_no: '', lic_on: null, lic_status: '', ins_to: null, reviews: '', quote: null, earliest: null, current: false }); }
  else if (d.vdsave) { const v = vOf(d.vdsave); readV(v); const j = jobOf(v.id); if (j.chosen === v.id && !eligible(j, v)) j.chosen = null; msg = 'Saved.'; }
  else if (d.vdlic) { const [id, st] = d.vdlic.split(':'), v = vOf(id); readV(v); v.lic_status = st; v.lic_on = today(); msg = 'License result saved with today’s date.'; }
  else if (d.vdbody) { const [id, bd] = d.vdbody.split(':'), v = vOf(id); readV(v); v.body = bd; v.lic_status = ''; v.lic_on = null; }
  else if (d.vdchoose) { const j = jobOf(d.vdchoose); j.chosen = d.vdchoose; msg = 'Chosen. Rosa has not contacted the vendor; you or the owner book it.'; }
  else if (d.vdassign) { JOBS.find(x => x.id === d.vdassign).assigned_to = val('vdAssign').trim(); msg = 'Saved.'; }
  persist(); const y = scrollY; X.render(); scrollTo(0, y);
});
