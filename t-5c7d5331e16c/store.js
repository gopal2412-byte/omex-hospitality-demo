// Pilot data layer.
// The app's displayed name lives in one place: change APP_NAME to rename it everywhere.
export const APP_NAME = 'Omex';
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

let cloudMode = false;
export const setCloudMode = (v) => { cloudMode = v; };
const id = (p) => cloudMode ? crypto.randomUUID() : p + '_' + Math.random().toString(36).slice(2, 9);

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
    runs: [], alerts: [], log: [], jobs: [], candidates: [], drafts: [], dismissed: [], sops: seedSops(), rooms: seedRooms(), plan: {},
  };
}


// The hotel's own procedures. Rosa answers only from these and from the task steps.
function seedSops() {
  const k = (topic_en, topic_es, words, en, es) => ({ id: id('sop'), topic_en, topic_es, words, en, es });
  return [
    k('Guest lost an item', 'Huésped perdió algo', 'lost found item left behind forgot olvidó perdió objeto', 'Look in the lost and found log first. If it is there, check the guest’s ID before you hand it over and write the date. If not, take their phone number and tell them we will call within 24 hours.', 'Busque primero en el registro de objetos perdidos. Si está, revise la identificación del huésped antes de entregarlo y anote la fecha. Si no, tome su teléfono y dígale que le llamamos en 24 horas.'),
    k('Late checkout request', 'Salida tarde', 'late checkout check out salida tarde extend hora', 'Honors Gold and Diamond: up to 2:00 PM if the room is not needed for an arrival. Everyone else: up to 1:00 PM, ask the manager on duty for later. Tell housekeeping in one tap so they skip the room until then.', 'Honors Gold y Diamond: hasta las 2:00 PM si el cuarto no se necesita para una llegada. Los demás: hasta la 1:00 PM; para más tarde pregunte al gerente en turno. Avise a limpieza con un toque para que deje el cuarto para después.'),
    k('Chemical spill or splash', 'Derrame o salpicadura de químico', 'chemical spill splash eyes skin químico derrame ojos piel bleach cloro', 'Step back and keep others away. Splash on skin or eyes: rinse with water for 15 minutes. Check the label and the safety data sheet in the laundry room. Tell your lead and report it in the app with a photo.', 'Aléjese y mantenga a otros lejos. Si le salpica en la piel o los ojos: enjuague con agua 15 minutos. Revise la etiqueta y la hoja de seguridad en la lavandería. Avise a su jefe y repórtelo en la app con foto.'),
    k('Key card does not work', 'La llave no funciona', 'key card door not working llave tarjeta puerta no abre', 'Ask for ID and check the name on the reservation. Make a new key. If the new key fails too, tell maintenance: the lock battery may be low.', 'Pida identificación y revise el nombre en la reservación. Haga una llave nueva. Si tampoco funciona, avise a mantenimiento: puede ser la batería de la cerradura.'),
    k('Guest asks for extra towels', 'Huésped pide toallas', 'towels extra linen toallas blancos sábanas almohada pillow', 'Bring them within 15 minutes. Tap “Extra linen” on the room so the count at checkout stays right and the card hold is not affected.', 'Llévelas en menos de 15 minutos. Toque “Blancos extra” en el cuarto para que el conteo al salir esté bien y no afecte el depósito.'),
    k('Do not disturb sign', 'Letrero de no molestar', 'dnd do not disturb no molestar sign letrero', 'Do not knock. Tap DND on the room. If the sign is still up after 2:00 PM, tell the front desk so they can call the guest. After 2 days in a row, the manager does a welfare check.', 'No toque la puerta. Marque DND en el cuarto. Si el letrero sigue después de las 2:00 PM, avise a recepción para que llamen al huésped. Después de 2 días seguidos, el gerente revisa que todo esté bien.'),
  ];
}
import { roomNumbers } from './hotelmap.js';
// Pilot rooms: the real 117 rooms on 4 floors. Credits: checkout 1.0, stayover 0.5. Minutes: checkout 30, stayover 15.
function seedRooms() {
  const kinds = ['co', 'so', 'co', 'vc', 'so', 'co', 'so', 'vc', 'co', 'so', 'co', 'ooo', 'vc', 'so'];
  return roomNumbers().map((r, i) => ({ ...r, kind: kinds[i % kinds.length] }));
}
export const ROOM_KIND = { co: { en: 'Checkout', es: 'Salida', credit: 1, min: 30 }, so: { en: 'Stayover', es: 'Ocupado', credit: .5, min: 15 }, vc: { en: 'Vacant clean', es: 'Limpio', credit: 0, min: 0 }, ooo: { en: 'Out of order', es: 'Fuera de servicio', credit: 0, min: 0 } };

export class LocalStore {
  constructor() {
    try { this.db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { this.db = seed(); }
    for (const k of ['jobs', 'candidates', 'drafts', 'dismissed', 'runs', 'alerts', 'log', 'tips', 'sops', 'rooms']) if (!Array.isArray(this.db[k])) this.db[k] = [];
    this.save();
  }
  save() { if (this.cloud) { this.hook?.('hiring'); return; } try { localStorage.setItem(KEY, JSON.stringify(this.db)); } catch (e) { console.warn('save failed', e); } }
  reset() { this.db = seed(); this.save(); }
  get d() { return this.db; }

  role(id) { return this.db.roles.find(r => r.id === id); }
  person(id) { return this.db.people.find(p => p.id === id); }
  lead() { return this.db.people.find(p => p.lead) || this.db.people[0]; }

  upsertRole(r) {
    const created = !r.id;
    if (!r.id) {
      r.id = id('r');
      this.db.roles.push(r);
      this.db.tasks.push(...safetyBasics(r.id));
    } else Object.assign(this.role(r.id), r);
    this.audit('role', r.name_en); this.save(); this.hook?.('role', r, { created: !!created }); return r;
  }
  deleteRole(rid) {
    this.db.roles = this.db.roles.filter(r => r.id !== rid);
    this.db.tasks = this.db.tasks.filter(t => t.role_id !== rid);
    this.db.people.forEach(p => p.roles = p.roles.filter(x => x !== rid));
    this.save(); this.hook?.('delrole', rid);
  }
  upsertTask(t) {
    const lock = t.basic ? 'Safety basics' : lockFor(t.title_en + ' ' + t.steps.map(s => s.label_en).join(' '));
    t.locked = lock; if (lock) t.importance = 'crit';
    t.updated_at = new Date().toISOString();
    if (!t.id) { t.id = id('t'); t.version = 1; this.db.tasks.push(t); }
    else { const old = this.db.tasks.find(x => x.id === t.id); t.version = (old.version || 1) + 1; Object.assign(old, t); }
    this.audit('task', t.title_en); this.save(); this.hook?.('task', this.db.tasks.find(x => x.id === t.id)); return t;
  }
  deleteTask(tid) { this.db.tasks = this.db.tasks.filter(t => t.id !== tid || t.basic); this.save(); this.hook?.('deltask', tid); }
  upsertPerson(p) {
    if (!p.id) { p.id = id('p'); p.pin = p.pin || '1234'; this.db.people.push(p); }
    else Object.assign(this.person(p.id), p);
    if (p.lead) this.db.people.forEach(x => { if (x.id !== p.id) x.lead = false; });
    this.save(); this.hook?.('person', this.person(p.id)); return p;
  }

  // The tasks one person sees today, in the order the wizard shows them.
  tasksFor(pid) {
    const p = this.person(pid); if (!p) return [];
    const seenBasic = new Set();
    return this.db.tasks
      .filter(t => t.published && ((t.role_id && p.roles.includes(t.role_id)) || t.person_id === pid || (t.role_id && (this.db.daily || []).some(d => d.role_id === t.role_id && d.person_id === pid))))
      .filter(t => this.inWindow(t))
      .filter(t => !t.basic || (!seenBasic.has(t.title_en) && seenBasic.add(t.title_en)))
      .sort((a, b) => IMPORTANCE[a.importance].order - IMPORTANCE[b.importance].order || WHEN[a.when].order - WHEN[b.when].order);
  }
  // Every scheduled task can carry a time window and days. Outside them it is not shown and nothing is raised.
  inWindow(t) {
    if (t.window_from == null && t.window_to == null && !(t.days && t.days.length)) return true;
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: this.db.hotel.tz || 'America/Chicago', hour: 'numeric', minute: 'numeric', hour12: false, weekday: 'short' }).formatToParts(new Date());
    const g = (k) => parts.find(x => x.type === k).value; const mins = (+g('hour') % 24) * 60 + +g('minute'); const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday'));
    if (t.days && t.days.length && !t.days.includes(day)) return false;
    const a = t.window_from ?? 0, b = t.window_to ?? 1440;
    return a <= b ? (mins >= a && mins < b) : (mins >= a || mins < b);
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
    const r = t.role_id ? this.role(t.role_id) : this.role(this.person(t.person_id)?.roles[0]);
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
    this.db.runs.push(run); this.hook?.('run', run);
    const t = this.db.tasks.find(x => x.id === tid);
    const to = this.routeChain(t)[0];
    if (t.owner_person_id) this.notify({ kind: 'done', task_id: tid, person_id: pid, to: to && to.who, why: to && to.why });
    this.save(); return run;
  }
  // End of shift: any Critical task not done raises an alert to the first person in the chain.
  closeShift(pid) {
    const missed = this.tasksFor(pid).filter(t => !this.runFor(t.id, pid) && t.when !== 'weekly');
    missed.forEach(t => {
      const mr = { id: id('run'), task_id: t.id, person_id: pid, date: this.today(), status: 'missed', at: new Date().toISOString() }; this.db.runs.push(mr); this.hook?.('run', mr);
      if (t.importance !== 'norm') {
        const chain = this.routeChain(t);
        this.notify({ kind: t.importance === 'crit' ? 'missed-crit' : 'missed-high', task_id: t.id, person_id: pid, to: chain[0] && chain[0].who, why: chain[0] && chain[0].why, chain });
      }
    });
    this.save(); return missed;
  }
  notify(a) { const row = { id: id('a'), at: new Date().toISOString(), ack: false, ...a }; this.db.alerts.unshift(row); this.hook?.('alert', row); }
  ack(aid) { const a = this.db.alerts.find(x => x.id === aid); if (a) a.ack = true; this.save(); this.hook?.('ack', aid); }
  tipFor(pid) {
    const p = this.person(pid);
    const list = this.db.tips.filter(k => !k.roles.length || k.roles.some(r => p.roles.includes(r)));
    if (!list.length) return null;
    const day = Math.floor(Date.now() / 864e5);
    return list[(day + p.name.length) % list.length];
  }


  // Make your own copy of any role, then change what you need.
  copyRole(rid) {
    const r = this.role(rid); const n = { ...r, id: undefined, name_en: r.name_en + ' (copy)', name_es: r.name_es ? r.name_es + ' (copia)' : '', dashboard: false };
    const nr = this.upsertRole(n);
    this.tasksForRole(rid).filter(t => !t.basic).forEach(t => this.upsertTask({ ...JSON.parse(JSON.stringify(t)), id: undefined, role_id: nr.id, steps: t.steps.map(s => ({ ...s, id: id('s') })) }));
    return nr;
  }
  // Ask Rosa: answers only from the hotel's own procedures and task steps.
  ask(q, lang) {
    const words = (q || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 2);
    if (!words.length) return null;
    const norm = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const score = (text) => words.reduce((s, w) => s + (norm(text).includes(w) ? 1 : 0), 0);
    let best = null;
    this.db.sops.forEach(k => { const sc = score(k.words + ' ' + k.topic_en + ' ' + k.topic_es) * 2 + score(k.en + ' ' + k.es); if (sc > (best?.sc || 0)) best = { sc, title: lang === 'es' ? k.topic_es : k.topic_en, text: lang === 'es' ? k.es : k.en, source: 'Hotel procedure' }; });
    this.db.tasks.forEach(t => { const all = t.title_en + ' ' + t.title_es + ' ' + t.steps.map(s => s.label_en + ' ' + s.label_es).join(' '); const sc = score(all);
      if (sc > (best?.sc || 0)) best = { sc, title: lang === 'es' ? (t.title_es || t.title_en) : t.title_en, text: t.steps.map((s, i) => `${i + 1}. ${lang === 'es' ? (s.label_es || s.label_en) : s.label_en}`).join('\n'), source: 'Task steps', task_id: t.id }; });
    return best && best.sc >= 2 ? best : null;
  }
  // Rooms: assign by floor and workload credits; predicted ready time per room.
  isHk(p) { return p.roles.some(r => r === 'r_hk' || this.role(r)?.team === 'Housekeeping'); }
  assignRooms(startHour = 9) {
    const hks = this.db.people.filter(p => this.isHk(p));
    const plan = { day: this.today(), by: {}, ready: {} };
    if (!hks.length) { this.db.plan = plan; this.save(); return plan; }
    const load = Object.fromEntries(hks.map(h => [h.id, 0])); const floorOf = {};
    const work = this.db.rooms.filter(r => ROOM_KIND[r.kind].credit > 0).sort((a, b) => a.floor - b.floor || a.no.localeCompare(b.no));
    // Home floor per housekeeper so each one stays on as few floors as possible.
    const floors = [...new Set(work.map(r => r.floor))];
    floors.forEach((f, i) => { floorOf[f] = hks[i % hks.length].id; });
    const target = work.reduce((s, r) => s + ROOM_KIND[r.kind].credit, 0) / hks.length;
    work.forEach(r => { let who = floorOf[r.floor]; if (load[who] + ROOM_KIND[r.kind].credit > target + .5) who = Object.keys(load).sort((a, b) => load[a] - load[b])[0];
      plan.by[r.no] = who; load[who] += ROOM_KIND[r.kind].credit; });
    this.db.plan = plan; this.db.rooms.forEach(r => { r.status = r.kind === 'ooo' ? 'ooo' : r.kind === 'vc' ? 'ready' : 'dirty'; }); this.readyTimes(startHour); this.audit('rooms assigned', `${work.length} rooms`); this.save(); this.hook?.('rooms'); return plan;
  }
  readyTimes(startHour = 9) {
    const plan = this.db.plan; plan.ready = {}; const clock = {};
    // Checkouts first (they sell tonight), then stayovers.
    const order = Object.keys(plan.by).map(no => this.db.rooms.find(r => r.no === no)).sort((a, b) => (a.kind === 'co' ? 0 : 1) - (b.kind === 'co' ? 0 : 1) || a.no.localeCompare(b.no));
    order.forEach(r => { const who = plan.by[r.no]; clock[who] = (clock[who] || startHour * 60) + ROOM_KIND[r.kind].min; plan.ready[r.no] = clock[who]; });
  }
  moveRoom(no, pid) { this.db.plan.by[no] = pid; this.readyTimes(); this.audit('room moved', `${no} to ${this.person(pid)?.name}`); this.save(); this.hook?.('rooms'); }
  setRoomStatus(no, status) { const r = this.db.rooms.find(x => x.no === no); if (r) { const was = r.status; r.status = status; this.onRoom?.(r, was, status); this.save(); this.hook?.('roomstatus', { no, status }); } }
  setAttendance(pid, status) { (this.db.attendance ||= {})[pid] = status; this.hook?.('attend', { pid, status }); }
  roomsFor(pid) { const p = this.db.plan || {}; return Object.keys(p.by || {}).filter(no => p.by[no] === pid).map(no => ({ ...this.db.rooms.find(r => r.no === no), ready: p.ready[no] })).sort((a, b) => a.ready - b.ready); }

  // ---------- hiring ----------
  // Whoever holds the Hiring role owns hiring. No one: the property lead.
  hiringOwner() { return this.db.people.find(p => p.roles.includes('r_hr')) || this.lead(); }
  job(id) { return this.db.jobs.find(j => j.id === id); }
  cand(id) { return this.db.candidates.find(c => c.id === id); }
  addJob(j) {
    const r = this.role(j.role_id); const hotel = this.db.hotel.name;
    j.id = id('j'); j.status = 'draft'; j.created_at = new Date().toISOString();
    const qs = (j.questions || []).filter(Boolean);
    j.ad_en = `${hotel} is hiring: ${r.name_en}.\nPay: $${j.pay} an hour. Shifts: ${j.shifts}.\nPaid training in English or Spanish. No experience needed for most jobs.\nTo apply, text APPLY to ${j.phone || 'the hotel number'} or scan the QR code at the front desk. You pick your interview time.${qs.length ? `\nWhen you text, we'll ask: ${qs.join(' ')}` : ''}\n${hotel} is an equal opportunity employer.`;
    j.ad_es = `${hotel} está contratando: ${r.name_es || r.name_en}.\nPago: $${j.pay} la hora. Turnos: ${j.shifts}.\nCapacitación pagada en español o inglés. Para la mayoría de los puestos no se necesita experiencia.\nPara aplicar, mande APPLY por texto al ${j.phone || 'número del hotel'} o escanee el código QR en la recepción. Usted escoge la hora de su entrevista.${(j.questions_es || []).filter(Boolean).length ? `\nAl mandar texto le preguntaremos: ${j.questions_es.filter(Boolean).join(' ')}` : ''}\n${hotel} es un empleador que ofrece igualdad de oportunidades.`;
    this.db.jobs.unshift(j); this.audit('job ad drafted', r.name_en); this.save(); return j;
  }
  slots(daysAhead = 1) {
    const out = []; const d = new Date(); d.setDate(d.getDate() + daysAhead);
    while (out.length < 3) { const wd = d.getDay(); if (wd !== 0 && wd !== 6) { out.push(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 10).toISOString()); if (out.length < 3) out.push(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 14).toISOString()); } d.setDate(d.getDate() + 1); }
    return out.slice(0, 3);
  }
  addCandidate(c) {
    c.id = id('c'); c.stage = 'new'; c.at = new Date().toISOString(); c.history = [{ at: c.at, what: `Applied by ${c.source}` }];
    this.db.candidates.unshift(c); this.draftFor(c, 'r1'); this.save(); return c;
  }
  // Rosa drafts every message. Nothing goes out until a person approves it.
  draftFor(c, kind) {
    const j = this.job(c.job_id); const r = j && this.role(j.role_id); const hotel = this.db.hotel.name; const es = c.lang === 'es';
    // Dates stay month first (MM/DD/YYYY) in both languages.
    const fmtSlot = (iso) => { const d = new Date(iso); const wd = d.toLocaleDateString(es ? 'es-US' : 'en-US', { weekday: 'long' });
      const md = d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }); const tm = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      return `${wd} ${md}, ${tm}`; };
    const role = r ? (es ? (r.name_es || r.name_en) : r.name_en) : '';
    let text = '', approver = this.hiringOwner().id, slots = null;
    if (kind === 'r1') { slots = this.slots(1);
      text = es ? `Hola ${c.name}, gracias por aplicar para ${role} en ${hotel}. Escoja la hora de su primera entrevista (en persona o por teléfono, 15 minutos):\n${slots.map((s, i) => `${i + 1}) ${fmtSlot(s)}`).join('\n')}\nResponda con 1, 2 o 3.`
        : `Hi ${c.name}, thanks for applying for ${role} at ${hotel}. Pick a time for your first interview (in person or by phone, 15 minutes):\n${slots.map((s, i) => `${i + 1}) ${fmtSlot(s)}`).join('\n')}\nReply 1, 2 or 3.`; }
    if (kind === 'r2') { slots = this.slots(2);
      text = es ? `Hola ${c.name}, gracias por su entrevista. Le invitamos a una segunda entrevista por video (${c.video || 'Google Meet'}, 20 minutos). Escoja una hora:\n${slots.map((s, i) => `${i + 1}) ${fmtSlot(s)}`).join('\n')}\nLe mandamos el enlace al confirmar. Si no puede por video, la hacemos por teléfono.`
        : `Hi ${c.name}, thank you for your interview. We'd like to invite you to a second interview by video (${c.video || 'Google Meet'}, 20 minutes). Pick a time:\n${slots.map((s, i) => `${i + 1}) ${fmtSlot(s)}`).join('\n')}\nWe'll send the link once you confirm. If video doesn't work for you, we can do it by phone.`; }
    if (kind === 'decline') text = es ? `Hola ${c.name}, gracias por su interés en ${hotel}. Por ahora seguimos con otras personas para este puesto. Guardaremos su solicitud y le avisaremos si se abre otro puesto.`
        : `Hi ${c.name}, thank you for your interest in ${hotel}. For now we are moving ahead with other people for this job. We'll keep your application and let you know if another job opens.`;
    if (kind === 'offer') { approver = this.lead().id; const start = new Date(); start.setDate(start.getDate() + 7);
      const sd = start.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
      text = es ? `Estimado/a ${c.name}:\nNos da gusto ofrecerle el puesto de ${role} en ${hotel}, a partir del ${sd}, con un pago de $${j.pay} la hora. Turnos: ${j.shifts}.\nSu empleo con ${hotel} es a voluntad (at will): usted o el hotel pueden terminarlo en cualquier momento.\nEl primer día traiga documentos para el Formulario I-9. La capacitación es pagada.\nPor favor responda SÍ para aceptar.`
        : `Dear ${c.name},\nWe are pleased to offer you the position of ${role} at ${hotel}, starting ${sd}, at $${j.pay} an hour. Shifts: ${j.shifts}.\nYour employment with ${hotel} is at will: you or the hotel may end it at any time.\nOn your first day, please bring documents for Form I-9. Training is paid.\nPlease reply YES to accept.`; }
    const d = { id: id('d'), kind, cand_id: c.id, text, slots, approver, status: 'waiting', at: new Date().toISOString() };
    this.db.drafts = this.db.drafts.filter(x => !(x.cand_id === c.id && x.status === 'waiting'));
    this.db.drafts.unshift(d);
    if (kind === 'offer' && approver !== this.hiringOwner().id) this.notify({ kind: 'offer', person_id: this.hiringOwner().id, to: approver, why: 'Offers need the GM', cand_id: c.id });
    return d;
  }
  approveDraft(did, text) {
    const d = this.db.drafts.find(x => x.id === did); if (!d) return;
    if (text) d.text = text; d.status = 'sent'; d.sent_at = new Date().toISOString();
    const c = this.cand(d.cand_id);
    const next = { r1: 'r1-invited', r2: 'r2-invited', decline: 'not-now', offer: 'offer-sent' }[d.kind];
    c.stage = next; c.history.push({ at: d.sent_at, what: { r1: 'Round 1 invite sent', r2: 'Round 2 video invite sent', decline: 'Thank-you note sent', offer: 'Offer sent' }[d.kind] });
    c.slots = d.slots;
    this.db.alerts.forEach(a => { if (a.kind === 'offer' && a.cand_id === c.id) a.ack = true; });
    this.save();
  }
  pickSlot(cid, i) {
    const c = this.cand(cid); const r = c.stage === 'r1-invited' ? 'r1' : 'r2';
    c[r + '_at'] = c.slots[i]; c.stage = r + '-scheduled';
    const rnd = () => Math.random().toString(36).slice(2, 8);
    if (r === 'r2') c.link = { 'Zoom': `https://zoom.us/j/${Math.floor(1e9 + Math.random() * 9e9)}`, 'Microsoft Teams': `https://teams.microsoft.com/l/meetup-join/${rnd()}`, 'Phone': '' }[c.video] ?? `https://meet.google.com/omx-${rnd()}`;
    c.history.push({ at: new Date().toISOString(), what: `${r === 'r1' ? 'Round 1' : 'Round 2'} time picked by the candidate` });
    c.history.push({ at: new Date().toISOString(), what: 'Rosa will remind them the day before and 2 hours before' });
    this.save();
  }
  // A person decides every pass, no and offer. Rosa only drafts the message that follows.
  decide(cid, verdict, by) {
    const c = this.cand(cid); const who = this.person(by)?.name || 'Manager';
    if (verdict === 'pass1') { c.stage = 'r1-pass'; c.history.push({ at: new Date().toISOString(), what: `${who}: passed round 1` }); this.draftFor(c, 'r2'); }
    if (verdict === 'offer') { c.stage = 'offer-draft'; c.history.push({ at: new Date().toISOString(), what: `${who}: make an offer` }); this.draftFor(c, 'offer'); }
    if (verdict === 'no') { c.stage = 'decline-draft'; c.history.push({ at: new Date().toISOString(), what: `${who}: not now` }); this.draftFor(c, 'decline'); }
    this.save();
  }
  // Accepted: the new hire becomes a person with the job's role, plus onboarding tasks in their own app.
  hire(cid) {
    const c = this.cand(cid); const j = this.job(c.job_id);
    const p = this.upsertPerson({ name: c.name, lang: c.lang || 'en', roles: [j.role_id], lead: false });
    const mk = (en, es, when, imp, steps) => ({ role_id: null, person_id: p.id, title_en: en, title_es: es, when, importance: imp, target_min: 15, owner_person_id: this.hiringOwner().id, published: true, steps });
    const st = (type, en, es) => ({ id: id('s'), type, label_en: en, label_es: es });
    [mk('Bring your I-9 documents (by day 3)', 'Traiga sus documentos para el I-9 (antes del día 3)', 'start', 'crit', [st('read', 'Show your documents to the manager. The list is on Form I-9.', 'Muestre sus documentos al gerente. La lista está en el Formulario I-9.')]),
     mk('Set your language and “My needs”', 'Elija su idioma y “Mis necesidades”', 'start', 'high', [st('read', 'Captions, big text, flash alerts: turn on what helps you.', 'Subtítulos, letra grande, alertas con luz: active lo que le ayude.')]),
     mk('Practice each task with your buddy', 'Practique cada tarea con su compañero', 'during', 'high', [st('tick', 'Buddy saw it done right', 'Su compañero lo vio bien hecho')])].forEach(t => this.upsertTask(t));
    c.stage = 'hired'; c.person_id = p.id; c.history.push({ at: new Date().toISOString(), what: 'Accepted. Added to the team with onboarding tasks' });
    this.save(); return p;
  }
  // What Rosa brings to the property lead, most urgent first.
  rosaFlags() {
    const out = []; const dis = new Set(this.db.dismissed.filter(x => x.day === this.today()).map(x => x.key));
    const add = (f) => { if (!dis.has(f.key)) out.push(f); };
    this.db.drafts.filter(d => d.status === 'waiting' && d.kind === 'offer').forEach(d => { const c = this.cand(d.cand_id);
      add({ key: 'offer-' + d.id, icon: 'doc', title: `Approve the offer letter for ${c.name}?`, why: 'Offers always come to you. Rosa drafted it from the job ad: pay, start date, at-will and I-9.', yes: 'Read it', go: 'h/cand/' + c.id }); });
    if (!this.db.people.some(p => p.roles.includes('r_hr'))) add({ key: 'no-hr', icon: 'users', title: 'Give the Hiring task to someone?', why: 'Right now every applicant comes to you. A hiring owner gets the ads, replies and interviews.', yes: 'Choose a person', go: 'm/people' });
    const old = this.db.candidates.filter(c => c.stage === 'new' && Date.now() - new Date(c.at) > 2 * 864e5);
    if (old.length) add({ key: 'slow', icon: 'clock', title: `${old.length} applicant${old.length > 1 ? 's have' : ' has'} waited over 2 days.`, why: 'Fast replies win hourly hires. Rosa has the replies drafted.', yes: 'Open hiring', go: 'h' });
    this.db.roles.forEach(r => { const l = this.roleLoad(r.id);
      if (l.minutes > 408) add({ key: 'load-' + r.id, icon: 'alert', title: `${r.name_en}: tasks fill ${Math.round(l.minutes / 4.8)}% of the shift.`, why: 'Over 85% leaves no room for the real work. Move something to Normal or another role.', yes: 'Open the role', go: 'm/role/' + r.id });
      if (l.crit > 5) add({ key: 'crit-' + r.id, icon: 'flag', title: `${r.name_en} has ${l.crit} Critical tasks.`, why: 'Keep Critical for what truly can’t wait, or staff stop trusting the word.', yes: 'Open the role', go: 'm/role/' + r.id });
      if (!r.dashboard && r.id !== 'r_hr' && !this.db.people.some(p => p.roles.includes(r.id)) && !(this.db.daily || []).some(d => d.role_id === r.id)) add({ key: 'empty-' + r.id, icon: 'users', title: `No one holds ${r.name_en} yet.`, why: 'Its tasks reach nobody. Give the role to a person, or start hiring for it.', yes: 'Start hiring', go: 'h/job/new/' + r.id });
    });
    return out;
  }
  dismiss(key) { this.db.dismissed.push({ key, day: this.today() }); this.save(); }

  exportJSON() { return JSON.stringify(this.db); }
  importJSON(txt) {
    const d = JSON.parse(txt);
    if (!d || !Array.isArray(d.roles) || !Array.isArray(d.tasks) || !Array.isArray(d.people)) throw new Error('Not a ' + APP_NAME + ' file');
    this.db = { runs: [], alerts: [], log: [], tips: [], ...d }; this.save();
  }
  audit(kind, what) { this.db.log.unshift({ at: new Date().toISOString(), kind, what }); this.db.log = this.db.log.slice(0, 200); }
}
