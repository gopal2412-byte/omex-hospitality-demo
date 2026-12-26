// Shared database client. Plain fetch, no libraries.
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
    const [prof, hotels, roles, pr, tasks, dir, people, runs, alerts, acc, hts, hist, rms, att, nen, nou, imok, jobs, cands, drafts, fit, ecl, dly, rpt, upk, fcs, sup, bit, prq, absn, pxa, iss, dsk, tcl, cvw, rhs, hld, lnc, lgd, spk, tpn, inc, sop, mkp, mkr, mkl, mkx, ooo, msos, rsg, rdc, lvt, smg, rtm, pct] = await Promise.all([
      this.rpc('my_profile'),
      this.get('hotels?select=id,name,tz,hours,bar_open,clips_per_shift,profile,mkt_max_discount,mkt_rate_limit,sos_mode&limit=1'),
      this.get('roles?select=id,name_en,name_es,team,icon,shift,backup_person_id,dashboard,work_text_en,work_text_es&limit=200'),
      this.get('person_roles?select=person_id,role_id&limit=2000'),
      this.get('tasks?select=id,role_id,person_id,title_en,title_es,when_slot,importance,locked_reason,target_min,owner_person_id,steps,is_basic,published,version,updated_at,window_from,window_to,days&limit=2000'),
      this.rpc('hotel_directory'),
      this.get('people?select=id,name,lang,is_lead,is_owner,work_days,work_from,work_to,sos_off&limit=500'),
      this.get(`task_runs?select=id,task_id,person_id,run_date,status,proof,at&run_date=eq.${today}&limit=2000`),
      this.get('alerts?select=id,kind,task_id,from_person_id,to_person_id,detail,acked,at&order=at.desc&limit=100'),
      this.get('person_access?select=person_id,area,level&limit=2000'),
      this.get('person_hiring_tasks?select=person_id,task&limit=2000'),
      this.get('audit_log?select=at,person_id,what&kind=eq.access&order=at.desc&limit=60'),
      this.get(`room_status?select=no,floor,kind,status,assigned_to,ready_min&day=eq.${today}&limit=500`),
      this.get(`attendance?select=person_id,status&day=eq.${today}&limit=500`),
      this.get('night_entry?select=day,occupied,arriving,leaving,ooo,gold_diamond,keys_needed,keys_made,extra_people,low,not_ready,saved_by,saved_at&order=day.desc&limit=1'),
      this.get('night_out?select=person_id,day&order=day.desc&limit=100'),
      this.get('im_ok?select=person_id,at,spot&order=at.desc&limit=30'),
      this.get('jobs?select=id,data&order=created_at.desc&limit=200'),
      this.get('candidates?select=id,data&order=created_at.desc&limit=500'),
      this.get('drafts?select=id,status,data&order=created_at.desc&limit=1000'),
      this.get(`fit_confirmations?select=answer&person_id=eq.${this.pid}&shift_date=eq.${today}&order=created_at.desc&limit=1`),
      this.get('extra_clean?select=id,room_no,reason,requested_at,done_at&done_at=is.null&order=requested_at.desc&limit=100'),
      this.get(`daily_roles?select=role_id,person_id&day=eq.${today}&limit=50`),
      this.get(`report_files?select=id,filename,mime,size_bytes,status,uploaded_at,source&day=eq.${bizDay(S.db.hotel?.tz)}&order=uploaded_at.desc&limit=50`),
      this.get('upkeep_items?select=id,area,task,every_days,minutes,required,who,last_done,sort&active=eq.true&order=sort&limit=200'),
      this.get(`upkeep_forecast?select=day,rooms_sold&day=gte.${bizDay(S.db.hotel?.tz)}&order=day&limit=30`),
      this.get('suppliers?select=id,name,how,website,getting&hidden=eq.false&order=name&limit=50'),
      this.get('buy_items?select=id,name,per_label,per_basis,per_month,spec&hidden=eq.false&order=name&limit=100'),
      this.get('price_quotes?select=id,item_id,supplier_id,pack_qty,pack_price,delivery_cost,getting,checked_at&order=checked_at.desc&limit=600'),
      this.get(`absences?select=kind,note&person_id=eq.${this.pid}&day=eq.${today}&limit=1`),
      this.get('person_extra_access?select=person_id,area,level&limit=500'),
      this.get('room_issues?select=id,room_no,group_kind,problem,hazard,moved_to,verify_by,photo_path,status,outcome,reported_by,cleaned_by,created_at,fixed_at,fix_photo,released_at,report_count&order=created_at.desc&limit=200'),
      this.get('room_issues_desk?select=id,room_no,problem,hazard,moved_to,created_at,state&order=created_at.desc&limit=100'),
      this.get('training_clips?select=id,role_group,lang,title,source,minutes,url,start_here,enabled,sort,last_check,last_ok,last_note&order=sort&limit=100'),
      this.get(`clip_views?select=person_id,clip_id,shift_day&shift_day=gte.${new Date(Date.now() - 14 * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' })}&limit=600`),
      this.get('room_history?select=id,room_no,kind,person_id,note,photo_path,at&order=at.desc&limit=800'),
      this.rpc('rooms_on_hold').catch(() => []),
      this.get('linen_checks?select=week_start,person_id,counts,note,at&order=week_start.desc&limit=8').catch(() => []),
      this.get('laundry_log?select=id,kind,day,person_id,qty,note,at&order=at.desc&limit=30').catch(() => []),
      this.get(`shuttle_pickups?select=id,day,guest,place,at_time,pax,status&day=eq.${today}&order=at_time&limit=100`).catch(() => []),
      this.get(`time_punches?select=kind,at,photo_path&person_id=eq.${this.pid}&at=gte.${new Date(Date.now() - 24 * 3600e3).toISOString()}&order=at.asc&limit=60`).catch(() => []),
      this.get('incidents?select=id,kind,place,note,photo_path,person_id,status,created_at&order=created_at.desc&limit=40').catch(() => []),
      this.get('sops?select=id,topic_en,topic_es,words,en,es&order=topic_en&limit=200').catch(() => []),
      this.get('mkt_posts?select=id,title,caption,channels,post_day,offer,discount_pct,code,status,decided_by,decided_at,created_at&order=created_at.desc&limit=60').catch(() => []),
      this.get(`mkt_rates?select=id,night,current_rate,market_rate,suggested_rate,reason,sample,status,decided_at&night=gte.${today}&order=night&limit=30`).catch(() => []),
      this.get('mkt_leads?select=id,org,kind,arrive,nights,rooms,stage,note,draft,created_at&order=created_at.desc&limit=100').catch(() => []),
      this.get('mkt_results?select=id,post_id,label,channel,views,likes,comments,shares,dms,bookings,revenue,logged_at&order=logged_at.desc&limit=100').catch(() => []),
      this.get(`room_ooo?select=id,room_no,from_day,to_day,reason&to_day=gte.${today}&order=from_day&limit=100`).catch(() => []),
      this.rpc('my_sos').catch(() => []),
      this.get('rosa_signals?select=id,area,key_type,key_id,tier,what,amount_usd,due_on,seen_at&resolved_at=is.null&order=tier,seen_at.desc&limit=200').catch(() => []),
      this.get('rosa_decisions?select=id,key_type,key_id,answer,check_on,result,decided_at&order=decided_at.desc&limit=100').catch(() => []),
      this.rpc('live_team').catch(() => []),
      this.get(`staff_messages?select=id,from_person_id,to_person_id,body,quick,room_no,took_min,target_min,created_at,read_at&created_at=gte.${new Date(Date.now() - 3 * 864e5).toISOString()}&order=created_at.desc&limit=60`).catch(() => []),
      this.get(`room_timers?select=no,person_id,started_at,finished_at,took_min,target_min,pace,checked_at&day=eq.${today}&limit=500`).catch(() => []),
      this.get('person_contacts?select=person_id,phone,email&limit=500').catch(() => []),
    ]);
    this.prof = prof;
    const full = new Map(people.map(p => [p.id, p]));
    const byPerson = {}; pr.forEach(x => (byPerson[x.person_id] ||= []).push(x.role_id));
    const next = {
      hotel: { ...(S.db.hotel || {}), mkt_max_discount: hotels[0]?.mkt_max_discount ?? 10, mkt_rate_limit: hotels[0]?.mkt_rate_limit ?? 10, sos_mode: hotels[0]?.sos_mode || 'clocked_in', profile: hotels[0]?.profile || {}, name: hotels[0]?.name || 'Hotel', tz: hotels[0]?.tz || 'America/Chicago', hours: hotels[0]?.hours, bar_open: !!hotels[0]?.bar_open, clips_per_shift: hotels[0]?.clips_per_shift ?? 1 },
      reports: rpt, issues: iss, rhist: rhs, hold: hld || [], linen: lnc || [], laundry: lgd || [], pickups: spk || [], punches: tpn || [], live: lvt || [], contacts: pct || [], timers: Object.fromEntries((rtm || []).map(t => [t.no, t])), msgs: (smg || []).map(m => ({ id: m.id, from: m.from_person_id, to: m.to_person_id, body: m.body, quick: m.quick, room: m.room_no, took: m.took_min, target: m.target_min, at: m.created_at, read_at: m.read_at })), incidents: inc || [], mkPosts: mkp || [], mkRates: mkr || [], mkLeads: mkl || [], mkRes: mkx || [], ooo: ooo || [], mySos: (msos && msos[0]) || null, rosaSigs: rsg || [], rosaDecs: rdc || [], deskIssues: dsk, clips: tcl, views: cvw, upkeep: upk, forecast: fcs, suppliers: sup, buys: bit, quotes: prq,
      roles: roles.map(r => ({ ...r, backup_person_id: r.backup_person_id || '' })),
      people: dir.map(d => ({ sos_off: !!full.get(d.id)?.sos_off, work: { days: full.get(d.id)?.work_days || [], from: full.get(d.id)?.work_from ?? null, to: full.get(d.id)?.work_to ?? null }, id: d.id, name: d.name, lang: full.get(d.id)?.lang || d.lang, lead: d.is_lead, owner: !!full.get(d.id)?.is_owner, roles: byPerson[d.id] || [], pin: '', })),
      me: { owner: !!prof.owner, access: { ...(prof.access || {}), ...Object.fromEntries(pxa.filter(x => x.person_id === this.pid).map(x => [x.area, x.level])) }, hiring_tasks: prof.hiring_tasks || [] },
      access: [...acc, ...pxa].reduce((m, x) => ((m[x.person_id] ||= {})[x.area] = x.level, m), {}),
      htasks: hts.reduce((m, x) => ((m[x.person_id] ||= []).push(x.task), m), {}),
      history: hist.map(h => { let j = {}; try { j = JSON.parse(h.what.replace(/^[A-Z]+ [a-z_]+ /, '')); } catch {} return { at: h.at, by: h.person_id, who: j.person_id, text: h.what.split(' ')[0] === 'DELETE' ? 'Turned off ' + (j.area || j.task) : (j.area ? (j.area + ': ' + j.level) : ('Hiring task on: ' + j.task)) }; }),
      tasks: tasks.map(t => ({ id: t.id, role_id: t.role_id, person_id: t.person_id, title_en: t.title_en, title_es: t.title_es, when: t.when_slot, importance: t.importance, locked: t.locked_reason, target_min: t.target_min, owner_person_id: t.owner_person_id || '', steps: t.steps, basic: t.is_basic, published: t.published, version: t.version, updated_at: t.updated_at, window_from: t.window_from, window_to: t.window_to, days: t.days })),
      runs: runs.map(r => ({ id: r.id, task_id: r.task_id, person_id: r.person_id, date: usDate(r.run_date), status: r.status, proof: r.proof, at: r.at })),
      alerts: alerts.map(a => ({ id: a.id, kind: a.kind, task_id: a.task_id, person_id: a.from_person_id, to: a.to_person_id, ...(a.detail || {}), ack: a.acked, at: a.at })),
    };
    next.night = nen[0] ? { ...nen[0], out: nou.filter(o => o.day === nen[0].day).map(o => o.person_id) } : null;
    next.imok = imok; next.absKind = absn[0] ? (absn[0].kind === 'medical' ? 'medical' : absn[0].note ? 'words' : 'none') : null; next.fitToday = fit[0]?.answer === 'agreed' ? 'agreed' : (absn[0] && !att.some(x => x.person_id === this.pid && x.status === 'in')) ? 'absent' : (fit[0]?.answer || null); next.extra = ecl; next.daily = dly;
    next.jobs = jobs.map(j => ({ ...j.data, id: j.id })); next.candidates = cands.map(x => ({ ...x.data, id: x.id })); next.drafts = drafts.map(x => ({ ...x.data, id: x.id, status: x.status }));
    this._hs = new Map([...next.jobs, ...next.candidates, ...next.drafts].map(o => [o.id, JSON.stringify(o)]));
    next.attendance = Object.fromEntries(att.map(a => [a.person_id, a.status]));
    if (!rms.length && !this._seeded && S.db.rooms?.length) {
      this._seeded = true;
      try { await this.rpc('seed_rooms', { p_rooms: S.db.rooms.map(r => ({ no: r.no, floor: r.floor, kind: r.kind })) }); return await this.pull(S); } catch (e) { /* keep the defaults */ }
    }
    next.roomsLoaded = rms.length > 0;
    if (sop.length) next.sops = sop; else if (!this._sopSeeded && S.d.me?.owner && S.db.sops?.length) { this._sopSeeded = true; try { const hid = await this.hotelId(); await this.up('sops', S.db.sops.map(k => ({ hotel_id: hid, topic_en: k.topic_en, topic_es: k.topic_es, words: k.words, en: k.en, es: k.es }))); return await this.pull(S); } catch (e) { /* keep local */ } }
    if (rms.length) {
      next.rooms = rms.map(r => ({ no: r.no, floor: r.floor, kind: r.kind, status: r.status }));
      const by = {}, ready = {}; rms.forEach(r => { if (r.assigned_to) { by[r.no] = r.assigned_to; ready[r.no] = r.ready_min; } });
      if (Object.keys(by).length) next.plan = { day: usDate(today), by, ready };
    }
    const sig = JSON.stringify(next);
    if (sig === this.last) return false;
    this.last = sig; Object.assign(S.db, next); return true;
  },

  // Push one change made on this phone.
  async push(S, kind, row, extra) {
    const hid = (await this.hotelId());
    if (kind === 'role') {
      await this.up('roles', [{ id: row.id, hotel_id: hid, name_en: row.name_en, name_es: row.name_es || null, team: row.team || null, icon: row.icon || null, shift: row.shift || null, backup_person_id: row.backup_person_id || null, dashboard: !!row.dashboard, work_text_en: row.work_text_en || null, work_text_es: row.work_text_es || null }]);
      if (extra?.created) await this.up('tasks', S.db.tasks.filter(t => t.role_id === row.id).map(t => taskRow(t, hid)));
    } else if (kind === 'task') await this.up('tasks', [taskRow(row, hid)]);
    else if (kind === 'deltask') await this.del('tasks', 'id=eq.' + row);
    else if (kind === 'delrole') await this.del('roles', 'id=eq.' + row);
    else if (kind === 'person') {
      await this.up('people', [{ id: row.id, hotel_id: hid, name: row.name, lang: row.lang || 'en', is_lead: !!row.lead, work_days: row.work?.days?.length ? row.work.days : null, work_from: row.work?.from ?? null, work_to: row.work?.to ?? null }]);
      await this.del('person_roles', 'person_id=eq.' + row.id);
      if (row.roles?.length) await this.up('person_roles', row.roles.map(r => ({ person_id: row.id, role_id: r })));
    } else if (kind === 'run') await this.up('task_runs', [{ id: row.id, hotel_id: hid, task_id: row.task_id, person_id: row.person_id, run_date: isoDate(row.date, S.db.hotel.tz), status: row.status, proof: row.proof || null, at: row.at }], 'task_id,person_id,run_date');
    else if (kind === 'alert') await this.req('/rest/v1/alerts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ id: row.id, hotel_id: hid, kind: row.kind, task_id: row.task_id || null, from_person_id: row.person_id || null, to_person_id: row.to || null, detail: { why: row.why, chain: row.chain, label: row.label }, acked: !!row.ack, at: row.at }]) });
    else if (kind === 'access') { const tb = row.area === 'purchases' ? 'person_extra_access' : 'person_access'; if (row.level) await this.up(tb, [{ person_id: row.pid, area: row.area, level: row.level }], 'person_id,area'); else await this.del(tb, `person_id=eq.${row.pid}&area=eq.${row.area}`); }
    else if (kind === 'htask') { if (row.on) await this.up('person_hiring_tasks', [{ person_id: row.pid, task: row.task }], 'person_id,task'); else await this.del('person_hiring_tasks', `person_id=eq.${row.pid}&task=eq.${row.task}`); }
    else if (kind === 'contact') await this.up('person_contacts', [{ person_id: row.person_id, hotel_id: hid, phone: row.phone || null, email: row.email || null, updated_at: new Date().toISOString() }], 'person_id');
    else if (kind === 'gm') await this.rpc('apply_gm_default', { p_person: row });
    else if (kind === 'pause') await this.req('/rest/v1/people?id=eq.' + row.pid, { method: 'PATCH', body: JSON.stringify({ active: row.active }) });
    else if (kind === 'rooms') {
      const day = isoDate(S.today()), plan = S.db.plan || { by: {}, ready: {} };
      await this.up('room_status', S.db.rooms.map(r => ({ hotel_id: hid, day, no: r.no, floor: r.floor, kind: r.kind, status: heldStatus(r.no) || r.status || (r.kind === 'ooo' ? 'ooo' : r.kind === 'vc' ? 'ready' : 'dirty'), assigned_to: plan.by?.[r.no] || null, ready_min: plan.ready?.[r.no] ?? null })), 'hotel_id,day,no');
    }
    else if (kind === 'hotelprofile') await this.req('/rest/v1/hotels?id=eq.' + hid, { method: 'PATCH', body: JSON.stringify({ name: row.name, profile: row.profile }) });
    else if (kind === 'roomstatus') await this.req(`/rest/v1/room_status?hotel_id=eq.${hid}&day=eq.${isoDate(S.today())}&no=eq.${row.no}`, { method: 'PATCH', body: JSON.stringify({ status: row.status }) });
    else if (kind === 'attend') await this.up('attendance', [{ hotel_id: hid, day: isoDate(S.today()), person_id: row.pid, status: row.status }], 'day,person_id');
    else if (kind === 'night') {
      await this.up('night_entry', [{ hotel_id: hid, day: row.day, occupied: row.occupied, arriving: row.arriving, leaving: row.leaving, ooo: row.ooo, gold_diamond: row.gold_diamond, keys_needed: row.keys_needed, keys_made: row.keys_made, extra_people: row.extra_people || [], low: row.low || [], not_ready: row.not_ready || [], saved_by: this.pid, saved_at: new Date().toISOString() }], 'hotel_id,day');
      await this.del('night_out', 'day=eq.' + row.day);
      if (row.out?.length) await this.up('night_out', row.out.map(p => ({ hotel_id: hid, day: row.day, person_id: p })), 'day,person_id');
    }
    else if (kind === 'keys') await this.req(`/rest/v1/night_entry?hotel_id=eq.${hid}&day=eq.${row.day}`, { method: 'PATCH', body: JSON.stringify({ keys_made: row.keys_made }) });
    else if (kind === 'imok') await this.up('im_ok', [{ hotel_id: hid, person_id: this.pid, at: new Date().toISOString(), spot: row.spot || null }]);
    else if (kind === 'hiring') {
      this._hs ||= new Map(); const ch = (arr) => arr.filter(o => this._hs.get(o.id) !== JSON.stringify(o));
      const jr = ch(S.db.jobs), cr = ch(S.db.candidates), dr = ch(S.db.drafts);
      if (jr.length) await this.up('jobs', jr.map(o => ({ id: o.id, hotel_id: hid, role_id: o.role_id || null, data: o })));
      if (cr.length) await this.up('candidates', cr.map(o => ({ id: o.id, hotel_id: hid, job_id: o.job_id || null, data: o })));
      if (dr.length) await this.up('drafts', dr.map(o => ({ id: o.id, hotel_id: hid, candidate_id: o.cand_id || null, approver_person_id: o.approver || null, status: o.status || 'waiting', data: o })));
      [...jr, ...cr, ...dr].forEach(o => this._hs.set(o.id, JSON.stringify(o)));
      const live = new Set([...S.db.jobs, ...S.db.candidates, ...S.db.drafts].map(o => o.id)); const gone = [...this._hs.keys()].filter(k => !live.has(k));
      if (gone.length) { for (const tb of ['drafts', 'candidates', 'jobs']) await this.del(tb, `id=in.(${gone.join(',')})`); gone.forEach(k => this._hs.delete(k)); }
    }
    else if (kind === 'fit') await this.up('fit_confirmations', [{ hotel_id: hid, person_id: this.pid, role_id: row.role_id || null, shift_date: isoDate(S.today()), answer: row.answer, text_version: row.text_version, shoes_confirmed: !!row.shoes, signature: row.signature || null, device_id: row.device_id }]);
    else if (kind === 'absence') await this.up('absences', [{ hotel_id: hid, person_id: this.pid, day: isoDate(S.today()), kind: row.kind, note: row.note || null }]);
    else if (kind === 'extra') await this.up('extra_clean', [{ id: row.id, hotel_id: hid, room_no: row.room_no, reason: row.reason, requested_by: this.pid }]);
    else if (kind === 'extradone') await this.req('/rest/v1/extra_clean?id=eq.' + row, { method: 'PATCH', body: JSON.stringify({ done_at: new Date().toISOString() }) });
    else if (kind === 'daily') { await this.del('daily_roles', `day=eq.${isoDate(S.today())}&role_id=eq.${row.role_id}`); if (row.person_id) await this.up('daily_roles', [{ hotel_id: hid, day: isoDate(S.today()), role_id: row.role_id, person_id: row.person_id }]); }
    else if (kind === 'ack') { const isSos = (window.__S?.d.alerts || []).find(x => x.id === row)?.kind === 'sos'; if (isSos) await this.rpc('ack_sos', { p_id: row }); else await this.req('/rest/v1/alerts?id=eq.' + row, { method: 'PATCH', body: JSON.stringify({ acked: true }) }); }
  },

  pushSupported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.top === window; },
  async pushState() { if (!this.pushSupported()) return 'unsupported'; if (Notification.permission === 'denied') return 'denied'; const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription(); return sub && Notification.permission === 'granted' ? 'on' : 'off'; },
  async enablePush() {
    if (!this.pushSupported()) throw new Error('Open the app from its own address (not inside another page) and add it to the home screen.');
    const perm = await Notification.requestPermission(); if (perm !== 'granted') throw new Error('Notifications were not allowed.');
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC) });
    const j = sub.toJSON(); const hid = await this.hotelId();
    await this.up('push_subscriptions', [{ endpoint: j.endpoint, person_id: this.pid, hotel_id: hid, p256dh: j.keys.p256dh, auth: j.keys.auth }], 'endpoint');
  },
  async upload(S, file, source = 'upload') {
    const hid = await this.hotelId(); const day = bizDay(S.db.hotel?.tz); const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 80); const path = `${hid}/${day}/${crypto.randomUUID()}-${safe}`;
    const send = () => fetch(`${URL_}/storage/v1/object/night-reports/${path}`, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + this.tok.access_token, 'Content-Type': file.type || 'application/octet-stream' }, body: file });
    let r = await send(); if (r.status === 401) { await this.refresh(); r = await send(); }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || 'Upload failed'); }
    await this.up('report_files', [{ hotel_id: hid, day, filename: file.name, path, mime: file.type || null, size_bytes: file.size, source, uploaded_by: this.pid }]);
  },
  async photo(S, file) {
    const hid = await this.hotelId(); const day = bizDay(S.db.hotel?.tz); const ext = (file.type.split('/')[1] || 'jpg').replace(/[^a-z0-9]/gi, ''); const path = `${hid}/${day}/${crypto.randomUUID()}.${ext}`;
    const send = () => fetch(`${URL_}/storage/v1/object/room-photos/${path}`, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + this.tok.access_token, 'Content-Type': file.type || 'image/jpeg' }, body: file });
    let r = await send(); if (r.status === 401) { await this.refresh(); r = await send(); }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || 'Photo upload failed'); }
    return path;
  },
  async signed(path) { const j = await this.req('/storage/v1/object/sign/room-photos/' + path, { method: 'POST', body: JSON.stringify({ expiresIn: 300 }) }); return URL_ + '/storage/v1' + j.signedURL; },
  // The clock-in picture: private, read only by the person and by managers who see Today.
  async clockPhoto(blob) {
    const path = `${await this.hotelId()}/${this.pid}/${crypto.randomUUID()}.jpg`;
    const send = () => fetch(`${URL_}/storage/v1/object/clockin-photos/${path}`, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + this.tok.access_token, 'Content-Type': 'image/jpeg' }, body: blob });
    let r = await send(); if (r.status === 401) { await this.refresh(); r = await send(); }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || 'Photo upload failed'); }
    await this.rpc('punch_photo', { p_path: path });
  },
  async clockPics(paths) { const j = await this.req('/storage/v1/object/sign/clockin-photos', { method: 'POST', body: JSON.stringify({ expiresIn: 3600, paths }) }); return Object.fromEntries((j || []).filter(x => x.signedURL).map(x => [x.path, URL_ + '/storage/v1' + x.signedURL])); },
  async renewUp(file) {
    const hid = await this.hotelId(); const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 80); const path = `${hid}/${crypto.randomUUID()}-${safe}`;
    const send = () => fetch(`${URL_}/storage/v1/object/renewal-papers/${path}`, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + this.tok.access_token, 'Content-Type': file.type || 'application/octet-stream' }, body: file });
    let r = await send(); if (r.status === 401) { await this.refresh(); r = await send(); }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || 'Upload failed'); }
    return path;
  },
  async renewSigned(path) { const j = await this.req('/storage/v1/object/sign/renewal-papers/' + path, { method: 'POST', body: JSON.stringify({ expiresIn: 300 }) }); return URL_ + '/storage/v1' + j.signedURL; },
  async weather() { try { const r = await fetch(URL_ + '/functions/v1/weather', { headers: { apikey: KEY, Authorization: 'Bearer ' + this.tok.access_token } }); const j = await r.json(); return j.temp_f ?? null; } catch { return null; } },
  _hid: null,
  async hotelId() { if (!this._hid) this._hid = (await this.get('hotels?select=id&limit=1'))[0].id; return this._hid; },
};

const heldStatus = (no) => { const h = (window.__S?.d.hold || []).filter(i => String(i.room_no) === String(no) && i.status !== 'repair_released'); return h.length ? (h.some(i => i.hazard) ? 'ooo' : 'dirty') : null; };
const bizDay = (tz) => new Date(Date.now() - 7 * 3600e3).toLocaleDateString('en-CA', { timeZone: tz || 'America/Chicago' });
const VAPID_PUBLIC = 'BGJ5KPGkKMqW57iiJ2t9JZmmO1BsFRz5Jo3kRBIYrUHIVO3ZmjiJM5Yxh2S_Rt8P8bzlByL48u5ul9nlkgj5sQ0';
const b64 = (s) => { const p = '='.repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(ch => ch.charCodeAt(0))); };
const taskRow = (t, hid) => ({ id: t.id, hotel_id: hid, role_id: t.role_id || null, person_id: t.person_id || null, title_en: t.title_en, title_es: t.title_es || null, when_slot: t.when, importance: t.importance, target_min: +t.target_min || 0, owner_person_id: t.owner_person_id || null, steps: t.steps || [], is_basic: !!t.basic, published: t.published !== false, window_from: t.window_from ?? null, window_to: t.window_to ?? null, days: t.days && t.days.length ? t.days : null });
const usDate = (iso) => { const [y, m, d] = iso.split('-'); return `${+m}/${+d}/${y}`; };
const isoDate = (us, tz) => { const [m, d, y] = us.split('/'); return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
