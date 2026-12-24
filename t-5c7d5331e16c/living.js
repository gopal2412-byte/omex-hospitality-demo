// The living screens: one persistent 3D hotel behind the home, room, finish and room finder screens.
// It lives outside #app, so render() never destroys it. With no 3D on the phone (or in practice mode) the class
// "living" is never set and every screen shows as a normal page: nothing in the app depends on the 3D.
import { Hotel, ROOMS, roomOf } from './hotel.js';
const el = (id) => document.getElementById(id);
const B = document.body.classList;
export const H = new Hotel(el('gl'), el('pins'));
let want = null, sig = '', stSig = '', nar = false, timers = [], T = (en) => en;
export let playing = false;

function fit() {
  const w = innerWidth, h = innerHeight; const n = w < 820; const flip = n !== nar; nar = n; B.toggle('nar', nar);
  H.size(w, h, nar, nar ? 0 : .19, nar ? (h < 650 ? -.27 : -.22) : .02);
  if (flip) { sig = ''; apply(); }
}
const dim = () => { const k = nar ? Math.min(.94, scrollY / 240) : 0; el('dim').style.opacity = k; el('pins').style.opacity = 1 - k; el('pins').classList.toggle('off', k > .4); };

function floors() {
  const f = B.contains('living') && !H.inside ? H.shown : 0; const e = el('floors'); e.hidden = !f || nar;
  e.innerHTML = [4, 3, 2, 1].map(n => `<span class="${n === f ? 'on' : ''}">${n === f ? T('Floor', 'Piso') + ' ' : ''}${n}</span>`).join('');
}
const pin = (text, red) => { const p = H.focus.p; return [{ text: text + (nar ? `, ${T('floor', 'piso')} ${H.shown}` : ''), red, p: [p.x, p.y + .8, p.z] }]; };

function apply() {
  if (playing || !want || !H.ok) return;
  const s = want; const k = JSON.stringify(s) + nar; if (k === sig) return; sig = k;
  if (s.k === 'in') { H.enterRoom(s.level); H.label((s.dots || []).map(d => ({ ...d, p: H.spots[d.k || d.at] }))); }
  else if (s.k === 'at') { H.clearWay(); H.light((s.many || (roomOf(s.at) ? [s.at] : [])).map(n => [n, s.red ? 'red' : 'white']), true); H.fly(s.at, s.red); H.label(pin(s.text, s.red)); H.ripple(); }
  else if (s.k === 'way') {
    H.light([...(s.near || []).map(n => [n, 'way']), [s.no, 'white']], !!s.given);
    if (s.guest) { H.overview(roomOf(s.no).f); H.label([]); } else { H.fly(s.no); H.label(pin(s.text)); }
    H.way(s.no);
  } else { H.clearWay(); H.light((s.hi || []).map(n => [n, 'white']), !!s.hi); H.overview(); H.label([]); }
  floors();
}

// s: what the 3D shows for this screen, or null for a normal page. st: room number -> status from the room board.
export function show(s, st, t) {
  T = t; want = s; const on = !!s && H.ok; B.toggle('living', on);
  ROOMS.forEach(r => { r.st = st[r.no] || 'unknown'; });
  const k = Object.values(st).join(); if (H.ok && k !== stSig) { stSig = k; H.paint(); }
  if (!on) { sig = ''; if (H.ok) H.label([]); el('floors').hidden = true; return; }
  apply(); dim();
}
export const ripple = () => H.ok && H.ripple();

// ---------- the opening: logo, the hotel lights up floor by floor, then the first screen ----------
// Under 4 seconds. Any tap skips it, SOS works during it, it is off with reduced motion, and a slow phone skips it by itself.
function phase(n) { B.toggle('o1', n === 1); B.toggle('o2', n > 1); if (n > 1) H.opening(n - 2); }
export function end() {
  if (!playing) return; timers.forEach(clearTimeout); playing = false; H.onFrame = null; B.remove('opening', 'o1', 'o2'); el('open').hidden = true;
  H.opening(-1); sig = ''; if (want) apply(); else H.label([]);
}
export function play(hello) {
  if (!H.ok || H.calm || playing) return; playing = true; H.rest = true; H.label([]); el('floors').hidden = true; el('dim').style.opacity = 0;
  el('open').hidden = false; el('hello').textContent = hello; B.add('opening'); phase(1);
  const at = performance.now();
  // The lights start once the 3D is ready. If that takes over 2.5 seconds the first screen comes up without waiting.
  timers = [setTimeout(end, 2500)];
  warmed.then(() => { if (!playing || !H.ok) return; clearTimeout(timers[0]); setTimeout(lights, Math.max(0, 900 - (performance.now() - at))); });
}
function lights() {
  if (!playing) return; const t0 = performance.now(); let n = 0;
  H.onFrame = () => { n++; const t = performance.now() - t0; if (playing && (t > 2800 || (t > 600 && n < 6))) setTimeout(end); }; // a slow phone goes straight to the first screen
  phase(2); timers = [[3, 400], [4, 750], [5, 1100], [6, 1450]].map(([p, t]) => setTimeout(() => performance.now() - t0 > t + 900 ? end() : phase(p), t));
  timers.push(setTimeout(end, 2800));
}
const skip = (e) => { if (!playing) return; if (e.type === 'keydown' && e.key === 'Tab') return; const sos = e.target.closest?.('.sos'); end(); if (!sos) { e.preventDefault(); e.stopPropagation(); } };
addEventListener('click', skip, true); addEventListener('keydown', skip, true);

// A tap on the 3D itself: the app decides what it means.
export let onPick = null; export const setPick = (f) => { onPick = f; };
addEventListener('click', (e) => {
  if (!H.ok || !B.contains('living') || e.target.closest('button,a,input,label,select,textarea,.lvcol>*')) return;
  const n = H.pick(e.clientX, e.clientY); if (n && onPick) onPick(n);
});
addEventListener('scroll', dim, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && B.contains('living')) H.wake?.(); });
new ResizeObserver(fit).observe(document.documentElement); addEventListener('resize', fit); fit();
export const warmed = new Promise(r => setTimeout(r, 60)).then(() => H.warm?.()).then(() => B.add('gl'), () => { H.ok = false; B.remove('living'); end(); });
