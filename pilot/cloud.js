// Omex shared database client. Plain fetch, no libraries.
// Cloud mode keeps data in memory only (never in the practice data saved on the device),
// pulls the signed-in person's rows every few seconds, and pushes changes made by management.

const URL_ = 'https://czbdniymfilwuktapkwl.supabase.co';
const KEY = 'sb_publishable_JrmDlujNTj2IuBrcF3p6_A_ywpMAPBY';
const TK = 'omex-cloud';

export const Cloud = {
  tok: null, pid: null, prof: null, last: '', onChange: null, timer: null,

  load() { try { const t = JSON.parse(localStorage.getItem(TK) || 'null'); if (t && t.access_token) { this.tok = t; this.pid = t.person_id; return true; } } catch {} return false; },
  clear() { localStorage.removeItem(TK); this.tok = null; this.pid = null; this.prof = null; clearInterval(this.timer); },

  async signIn(code, name, pin) {
    const r = await fetch(URL_ + '/functions/v1/pin-login', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY }, body: JSON.stringify({ code, name, pin }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Could not sign in.');
    j.at = Date.now(); this.tok = j; this.pid = j.person_id;
    localStorage.setItem(TK, JSON.stringify(j));
    return j;
  },

  async refresh() {
    if (!this.tok?.refresh_token) throw new Error('expired');
    const r = await fetch(URL_ + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY }, body: JSON.stringify({ refresh_token: this.tok.refresh_token }) });
    if (!r.ok) throw new Error('expired');
    const j = await r.json();
    this.tok = { ...this.tok, access_token: j.access_token, refresh_token: j.refresh_token, at: Date.now() };
    localStorage.setItem(TK, JSON.stringify(this.tok));
  },

  async req(path, opt = {}, retry = true) {
    const r = await fetch(URL_ + path, { ...opt, headers: { apikey: KEY, Authorization: 'Bearer ' + this.tok.access_token, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
    if (r.status === 401 && retry) { await this.refresh(); return this.req(path, opt, false); }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || ('Request failed ' + r.status)); }
    const t = await r.text(); return t ? JSON.parse(t) : null;
  },
  get(q) { return this.req('/rest/v1/' + q); },
  up(table, rows, on) { return this.req('/rest/v1/' + table + (on ? '?on_conflict=' + on : ''), { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows) }); },
  del(table, q) { return this.req('/rest/v1/' + table + '?' + q, { method: 'DELETE' }); },
  rpc(fn, body = {}) { return this.req('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(body) }); },

  // Pull what this person may see into the store. Returns true if anything changed.
  async pull(S) {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: S.db.hotel?.tz || 'America/Chicago' });
    const [prof, hotels, roles, pr, tasks, dir, people, runs, alerts] = await Promise.all([
      this.rpc('my_profile'),
      this.get('hotels?select=id,name,tz&limit=1'),
      this.get('roles?select=id,name_en,name_es,team,icon,shift,backup_person_id,dashboard&limit=200'),
      this.get('person_roles?select=person_id,role_id&limit=2000'),
      this.get('tasks?select=id,role_id,person_id,title_en,title_es,when_slot,importance,locked_reason,target_min,owner_person_id,steps,is_basic,published,version,updated_at&limit=2000'),
      this.rpc('hotel_directory'),
      this.get('people?select=id,name,lang,is_lead,is_owner&limit=500'),
      this.get(`task_runs?select=id,task_id,person_id,run_date,status,proof,at&run_date=eq.${today}&limit=2000`),
      this.get('alerts?select=id,kind,task_id,from_person_id,to_person_id,detail,acked,at&order=at.desc&limit=100'),
    ]);
    this.prof = prof;
    const full = new Map(people.map(p => [p.id, p]));
    const byPerson = {}; pr.forEach(x => (byPerson[x.person_id] ||= []).push(x.role_id));
    const next = {
      hotel: { ...(S.db.hotel || {}), name: hotels[0]?.name || 'Hotel', tz: hotels[0]?.tz || 'America/Chicago' },
      roles: roles.map(r => ({ ...r, backup_person_id: r.backup_person_id || '' })),
      people: dir.map(d => ({ id: d.id, name: d.name, lang: full.get(d.id)?.lang || d.lang, lead: d.is_lead, owner: !!full.get(d.id)?.is_owner, roles: byPerson[d.id] || [], pin: '', areas: d.id === prof.id ? prof.areas : undefined })),
      tasks: tasks.map(t => ({ id: t.id, role_id: t.role_id, person_id: t.person_id, title_en: t.title_en, title_es: t.title_es, when: t.when_slot, importance: t.importance, locked: t.locked_reason, target_min: t.target_min, owner_person_id: t.owner_person_id || '', steps: t.steps, basic: t.is_basic, published: t.published, version: t.version, updated_at: t.updated_at })),
      runs: runs.map(r => ({ id: r.id, task_id: r.task_id, person_id: r.person_id, date: usDate(r.run_date), status: r.status, proof: r.proof, at: r.at })),
      alerts: alerts.map(a => ({ id: a.id, kind: a.kind, task_id: a.task_id, person_id: a.from_person_id, to: a.to_person_id, ...(a.detail || {}), ack: a.acked, at: a.at })),
    };
    const sig = JSON.stringify(next);
    if (sig === this.last) return false;
    this.last = sig; Object.assign(S.db, next); return true;
  },

  // Push one change made on this phone.
  async push(S, kind, row, extra) {
    const hid = (await this.hotelId());
    if (kind === 'role') {
      await this.up('roles', [{ id: row.id, hotel_id: hid, name_en: row.name_en, name_es: row.name_es || null, team: row.team || null, icon: row.icon || null, shift: row.shift || null, backup_person_id: row.backup_person_id || null, dashboard: !!row.dashboard }]);
      if (extra?.created) await this.up('tasks', S.db.tasks.filter(t => t.role_id === row.id).map(t => taskRow(t, hid)));
    } else if (kind === 'task') await this.up('tasks', [taskRow(row, hid)]);
    else if (kind === 'deltask') await this.del('tasks', 'id=eq.' + row);
    else if (kind === 'delrole') await this.del('roles', 'id=eq.' + row);
    else if (kind === 'person') {
      await this.up('people', [{ id: row.id, hotel_id: hid, name: row.name, lang: row.lang || 'en', is_lead: !!row.lead }]);
      await this.del('person_roles', 'person_id=eq.' + row.id);
      if (row.roles?.length) await this.up('person_roles', row.roles.map(r => ({ person_id: row.id, role_id: r })));
    } else if (kind === 'run') await this.up('task_runs', [{ id: row.id, hotel_id: hid, task_id: row.task_id, person_id: row.person_id, run_date: isoDate(row.date, S.db.hotel.tz), status: row.status, proof: row.proof || null, at: row.at }], 'task_id,person_id,run_date');
    else if (kind === 'alert') await this.up('alerts', [{ id: row.id, hotel_id: hid, kind: row.kind, task_id: row.task_id || null, from_person_id: row.person_id || null, to_person_id: row.to || null, detail: { why: row.why, chain: row.chain }, acked: !!row.ack, at: row.at }]);
    else if (kind === 'ack') await this.req('/rest/v1/alerts?id=eq.' + row, { method: 'PATCH', body: JSON.stringify({ acked: true }) });
  },

  _hid: null,
  async hotelId() { if (!this._hid) this._hid = (await this.get('hotels?select=id&limit=1'))[0].id; return this._hid; },
};

const taskRow = (t, hid) => ({ id: t.id, hotel_id: hid, role_id: t.role_id || null, person_id: t.person_id || null, title_en: t.title_en, title_es: t.title_es || null, when_slot: t.when, importance: t.importance, target_min: +t.target_min || 0, owner_person_id: t.owner_person_id || null, steps: t.steps || [], is_basic: !!t.basic, published: t.published !== false });
const usDate = (iso) => { const [y, m, d] = iso.split('-'); return `${+m}/${+d}/${y}`; };
const isoDate = (us, tz) => { const [m, d, y] = us.split('/'); return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
