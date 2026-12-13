// Omex pilot data layer.
// Everything the app shows is data: roles, tasks, steps, people, routing.
// Today it saves in this browser (LocalStore). The same interface will talk to the
// shared database once it exists, so the screens do not change.

const KEY = 'omex-pilot-v1';

// Words that mean a task is about safety, food safety or the law. A match locks the task at Critical.
export const LOCK_RULES = [
  { words: ['chemical', 'químico', 'ppe', 'gloves', 'bleach'], reason: 'Chemicals and PPE' },
  { words: ['fire', 'extinguisher', 'alarm', 'sprinkler', 'exit'], reason: 'Fire and life safety' },
  { words: ['food temp', 'temperature', 'cooler', 'freezer', 'food safety', 'allergen'], reason: 'Food safety' },
  { words: ['pool', 'chlorine'], reason: 'Pool safety' },
  { words: ['van', 'vehicle', 'seat belt', 'brakes', 'tires'], reason: 'Vehicle safety' },
  { words: ['injury', 'blood', 'needle', 'sharps'], reason: 'Injury and bloodborne' },
  { words: ['lockout', 'ladder', 'electrical'], reason: 'Maintenance safety' },
  { words: ['sos', 'emergency'], reason: 'Emergency' },
];

export function lockFor(text) {
  const t = (text || '').toLowerCase();
  const hit = LOCK_RULES.find(r => r.words.some(w => t.includes(w)));
  return hit ? hit.reason : null;
}

export const STEP_TYPES = {
  tick: { en: 'Tick when done', es: 'Marque al terminar' },
  photo: { en: 'Take a photo', es: 'Tome una foto' },
  count: { en: 'Enter a count', es: 'Escriba la cantidad' },
  checklist: { en: 'Checklist', es: 'Lista' },
  choose: { en: 'Choose one', es: 'Elija una' },
  note: { en: 'Short note', es: 'Nota corta' },
  read: { en: 'Read and confirm', es: 'Leer y confirmar' },
};

export const IMPORTANCE = {
  crit: { en: 'Critical', es: 'Crítico', order: 0 },
  high: { en: 'High', es: 'Alto', order: 1 },
  norm: { en: 'Normal', es: 'Normal', order: 2 },
};

export const WHEN = {
  start: { en: 'Start of shift', es: 'Al empezar', order: 0 },
  during: { en: 'During the shift', es: 'Durante el turno', order: 1 },
  end: { en: 'End of shift', es: 'Al terminar', order: 2 },
  weekly: { en: 'Once a week', es: 'Una vez por semana', order: 3 },
};

const id = (p) => p + '_' + Math.random().toString(36).slice(2, 9);

// Basics every role gets. They can't be removed or lowered.
function safetyBasics(roleId) {
  return [
    task(roleId, 'Clock in and check your SOS button', 'Marque entrada y revise su botón SOS', 'start', 'crit',
      [step('read', 'SOS is red, top right. Press it if you are in danger.', 'SOS es rojo, arriba a la derecha. Úselo si está en peligro.')], { basic: true }),
    task(roleId, 'Report an injury or hazard right away', 'Reporte una lesión o peligro de inmediato', 'during', 'crit',
      [step('read', 'Any injury, any spill, any broken glass: tell your lead and take a photo.', 'Cualquier lesión, derrame o vidrio roto: avise a su jefe y tome foto.')], { basic: true }),
  ];
}

function step(type, en, es, extra = {}) { return { id: id('s'), type, label_en: en, label_es: es, ...extra }; }
function task(roleId, en, es, when, importance, steps, extra = {}) {
  const lock = lockFor(en) || (extra.basic ? 'Safety basics' : null);
  return {
    id: id('t'), role_id: roleId, person_id: null, title_en: en, title_es: es, when,
    importance: lock ? 'crit' : importance, locked: lock, target_min: extra.target_min || 0,
    owner_person_id: extra.owner || null, steps, basic: !!extra.basic, published: true, version: 1,
    updated_at: new Date().toISOString(),
  };
}

function seed() {
  const p = (name, lang, roles, extra = {}) => ({ id: id('p'), name, lang, roles, pin: '1234', ...extra });
  const roles = [
    { id: 'r_gm', name_en: 'General manager', name_es: 'Gerente general', team: 'Management', icon: 'brief', shift: 'Rotating', backup_person_id: null, dashboard: true },
    { id: 'r_hk', name_en: 'Housekeeper', name_es: 'Camarista', team: 'Housekeeping', icon: 'bed', shift: '7:00 AM–3:30 PM', backup_person_id: null },
    { id: 'r_fd', name_en: 'Front desk agent', name_es: 'Agente de recepción', team: 'Front office', icon: 'bell', shift: '3 shifts', backup_person_id: null },
    { id: 'r_mt', name_en: 'Maintenance tech', name_es: 'Técnico de mantenimiento', team: 'Maintenance', icon: 'wrench', shift: '7:00 AM–3:30 PM', backup_person_id: null },
    { id: 'r_hr', name_en: 'Hiring', name_es: 'Contratación', team: 'Management', icon: 'users', shift: 'As needed', backup_person_id: null },
  ];
  const shelby = p('Shelby', 'en', ['r_gm'], { lead: true });
  const maria = p('Maria', 'es', ['r_hk']);
  const carlos = p('Carlos', 'en', ['r_fd']);
  const luis = p('Luis', 'es', ['r_mt']);
  const alex = p('Alex', 'en', ['r_fd', 'r_hr']);
  roles[1].backup_person_id = shelby.id;
  const tasks = [
    ...roles.filter(r => !r.dashboard).flatMap(r => safetyBasics(r.id)),
    task('r_hk', 'Gloves on before using chemicals', 'Guantes antes de usar químicos', 'start', 'crit',
      [step('photo', 'Photo of gloves on', 'Foto con guantes puestos'), step('tick', 'Spray bottles labeled', 'Botellas con etiqueta')], { target_min: 2 }),
    task('r_hk', 'Load your cart', 'Cargue su carrito', 'start', 'high',
      [step('checklist', 'Cart has', 'El carrito tiene', { items_en: ['Towels', 'Sheets', 'Amenities', 'Trash bags'], items_es: ['Toallas', 'Sábanas', 'Amenidades', 'Bolsas de basura'] })], { target_min: 15, owner: null }),
    task('r_hk', 'Linen closet count', 'Conteo del closet de blancos', 'end', 'high',
      [step('count', 'Bath towels left', 'Toallas de baño que quedan'), step('photo', 'Photo of the closet', 'Foto del closet')], { target_min: 5 }),
    task('r_fd', 'Count the drawer with the next agent', 'Cuente la caja con el siguiente agente', 'end', 'crit',
      [step('count', 'Cash in drawer ($)', 'Efectivo en caja ($)'), step('tick', 'Both agents agree', 'Ambos agentes de acuerdo')], { target_min: 10 }),
    task('r_fd', 'Read guest notes for tonight', 'Lea las notas de huéspedes', 'start', 'high',
      [step('read', 'Late arrivals, cribs, packages are in PEP. Read them before the first check-in.', 'Llegadas tarde, cunas y paquetes están en PEP. Léalos antes del primer check-in.')], { target_min: 5 }),
    task('r_mt', 'Fire extinguisher monthly check', 'Revisión mensual de extintores', 'weekly', 'crit',
      [step('choose', 'Gauge in the green?', '¿Aguja en verde?', { options_en: ['Yes', 'No'], options_es: ['Sí', 'No'] }), step('photo', 'Photo of the tag', 'Foto de la etiqueta')], { target_min: 20 }),
    task('r_mt', 'Close open work orders', 'Cierre órdenes abiertas', 'end', 'norm',
      [step('note', 'What is still open?', '¿Qué queda pendiente?')], { target_min: 10 }),
    task('r_hr', 'Reply to new applicants', 'Responda a los nuevos solicitantes', 'during', 'high',
      [step('read', 'Rosa has drafted replies. Approve each one before it goes.', 'Rosa preparó las respuestas. Apruebe cada una antes de enviarla.')], { target_min: 15 }),
  ];
  const tips = [
    { id: id('k'), roles: ['r_hk'], en: 'Work top to bottom, dry to wet: dust high first, bathroom last.', es: 'De arriba abajo, de seco a mojado: polvo arriba primero, baño al final.', why: 'Saves re-cleaning and time.', source: 'Hotel housekeeping practice' },
    { id: id('k'), roles: ['r_fd'], en: 'Use the guest’s name twice: at hello and at goodbye.', es: 'Use el nombre del huésped dos veces: al saludar y al despedir.', why: 'Guests rate service higher when they feel known.', source: 'Guest service practice' },
    { id: id('k'), roles: ['r_mt'], en: 'Fix the cheap thing today: a dripping tap wastes thousands of gallons a year.', es: 'Arregle lo barato hoy: una llave que gotea desperdicia miles de galones al año.', why: 'Small leaks become big bills.', source: 'US EPA WaterSense' },
    { id: id('k'), roles: ['r_gm', 'r_hr'], en: 'Reply to every applicant within 2 days, yes or no.', es: 'Responda a cada solicitante en 2 días, sí o no.', why: 'Fast replies win hourly hires.', source: 'Hiring practice' },
    { id: id('k'), roles: [], en: 'Lift with your legs, not your back. Ask for help over 50 lb.', es: 'Levante con las piernas, no con la espalda. Pida ayuda con más de 50 lb.', why: 'Back strain is the top hotel injury.', source: 'OSHA' },
  ];
  return {
    hotel: { name: 'Pilot hotel', tz: 'America/Chicago' },
    roles, people: [shelby, maria, carlos, luis, alex], tasks, tips,
    runs: [], alerts: [], log: [],
  };
}

export class LocalStore {
  constructor() {
    try { this.db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { this.db = seed(); }
    this.save();
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.db)); } catch (e) { console.warn('save failed', e); } }
  reset() { this.db = seed(); this.save(); }
  get d() { return this.db; }

  role(id) { return this.db.roles.find(r => r.id === id); }
  person(id) { return this.db.people.find(p => p.id === id); }
  lead() { return this.db.people.find(p => p.lead) || this.db.people[0]; }

  upsertRole(r) {
    if (!r.id) {
      r.id = id('r');
      this.db.roles.push(r);
      this.db.tasks.push(...safetyBasics(r.id));
    } else Object.assign(this.role(r.id), r);
    this.audit('role', r.name_en); this.save(); return r;
  }
  deleteRole(rid) {
    this.db.roles = this.db.roles.filter(r => r.id !== rid);
    this.db.tasks = this.db.tasks.filter(t => t.role_id !== rid);
    this.db.people.forEach(p => p.roles = p.roles.filter(x => x !== rid));
    this.save();
  }
  upsertTask(t) {
    const lock = t.basic ? 'Safety basics' : lockFor(t.title_en + ' ' + t.steps.map(s => s.label_en).join(' '));
    t.locked = lock; if (lock) t.importance = 'crit';
    t.updated_at = new Date().toISOString();
    if (!t.id) { t.id = id('t'); t.version = 1; this.db.tasks.push(t); }
    else { const old = this.db.tasks.find(x => x.id === t.id); t.version = (old.version || 1) + 1; Object.assign(old, t); }
    this.audit('task', t.title_en); this.save(); return t;
  }
  deleteTask(tid) { this.db.tasks = this.db.tasks.filter(t => t.id !== tid || t.basic); this.save(); }
  upsertPerson(p) {
    if (!p.id) { p.id = id('p'); p.pin = p.pin || '1234'; this.db.people.push(p); }
    else Object.assign(this.person(p.id), p);
    if (p.lead) this.db.people.forEach(x => { if (x.id !== p.id) x.lead = false; });
    this.save(); return p;
  }

  // The tasks one person sees today, in the order the wizard shows them.
  tasksFor(pid) {
    const p = this.person(pid); if (!p) return [];
    return this.db.tasks
      .filter(t => t.published && ((t.role_id && p.roles.includes(t.role_id)) || t.person_id === pid))
      .sort((a, b) => IMPORTANCE[a.importance].order - IMPORTANCE[b.importance].order || WHEN[a.when].order - WHEN[b.when].order);
  }
  tasksForRole(rid) {
    return this.db.tasks.filter(t => t.role_id === rid)
      .sort((a, b) => IMPORTANCE[a.importance].order - IMPORTANCE[b.importance].order || WHEN[a.when].order - WHEN[b.when].order);
  }
  roleLoad(rid) {
    const ts = this.tasksForRole(rid);
    return { minutes: ts.reduce((s, t) => s + (+t.target_min || 0), 0), crit: ts.filter(t => t.importance === 'crit' && !t.basic).length, count: ts.length };
  }

  // Task-owner routing: owner, then the role's backup, then the property lead.
  routeChain(t) {
    const chain = [];
    if (t.owner_person_id) chain.push({ who: t.owner_person_id, why: 'Task owner', after: 0 });
    const r = t.role_id && this.role(t.role_id);
    if (r && r.backup_person_id && !chain.some(c => c.who === r.backup_person_id)) chain.push({ who: r.backup_person_id, why: 'Backup', after: chain.length ? 15 : 0 });
    const lead = this.lead();
    if (lead && !chain.some(c => c.who === lead.id)) chain.push({ who: lead.id, why: 'Property lead', after: chain.length ? 30 : 0 });
    return chain;
  }

  today() { return new Date().toLocaleDateString('en-US', { timeZone: this.db.hotel.tz }); }
  runFor(tid, pid) { const d = this.today(); return this.db.runs.find(r => r.task_id === tid && r.person_id === pid && r.date === d); }
  completeTask(tid, pid, proof) {
    const run = { id: id('run'), task_id: tid, person_id: pid, date: this.today(), status: 'done', proof, at: new Date().toISOString() };
    this.db.runs = this.db.runs.filter(r => !(r.task_id === tid && r.person_id === pid && r.date === run.date));
    this.db.runs.push(run);
    const t = this.db.tasks.find(x => x.id === tid);
    const to = this.routeChain(t)[0];
    if (t.owner_person_id) this.notify({ kind: 'done', task_id: tid, person_id: pid, to: to && to.who, why: to && to.why });
    this.save(); return run;
  }
  // End of shift: any Critical task not done raises an alert to the first person in the chain.
  closeShift(pid) {
    const missed = this.tasksFor(pid).filter(t => !this.runFor(t.id, pid) && t.when !== 'weekly');
    missed.forEach(t => {
      this.db.runs.push({ id: id('run'), task_id: t.id, person_id: pid, date: this.today(), status: 'missed', at: new Date().toISOString() });
      if (t.importance !== 'norm') {
        const chain = this.routeChain(t);
        this.notify({ kind: t.importance === 'crit' ? 'missed-crit' : 'missed-high', task_id: t.id, person_id: pid, to: chain[0] && chain[0].who, why: chain[0] && chain[0].why, chain });
      }
    });
    this.save(); return missed;
  }
  notify(a) { this.db.alerts.unshift({ id: id('a'), at: new Date().toISOString(), ack: false, ...a }); }
  ack(aid) { const a = this.db.alerts.find(x => x.id === aid); if (a) a.ack = true; this.save(); }
  tipFor(pid) {
    const p = this.person(pid);
    const list = this.db.tips.filter(k => !k.roles.length || k.roles.some(r => p.roles.includes(r)));
    if (!list.length) return null;
    const day = Math.floor(Date.now() / 864e5);
    return list[(day + p.name.length) % list.length];
  }
  exportJSON() { return JSON.stringify(this.db); }
  importJSON(txt) {
    const d = JSON.parse(txt);
    if (!d || !Array.isArray(d.roles) || !Array.isArray(d.tasks) || !Array.isArray(d.people)) throw new Error('Not an Omex file');
    this.db = { runs: [], alerts: [], log: [], tips: [], ...d }; this.save();
  }
  audit(kind, what) { this.db.log.unshift({ at: new Date().toISOString(), kind, what }); this.db.log = this.db.log.slice(0, 200); }
}
