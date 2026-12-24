// Hilton Garden Inn San Antonio Airport: real room list and floor layout (notes/hotel-facts.md, confirmed by Gopal 12/01).
// 117 rooms on 4 floors. Floor 1 has 17 rooms; floors 2 to 4 are x01 to x35 without x13; floor 2 also has no 206 or 207.
const F1 = [110, 111, 112, 114, 115, 116, 117, 119, 120, 121, 124, 125, 126, 127, 129, 130, 131];

export function roomNumbers() {
  const out = F1.map(n => ({ no: String(n), floor: 1 }));
  for (let f = 2; f <= 4; f++) for (let n = 1; n <= 35; n++) {
    if (n === 13 || (f === 2 && (n === 6 || n === 7))) continue;
    out.push({ no: `${f}${String(n).padStart(2, '0')}`, floor: f });
  }
  return out;
}

// Where a room sits on the loop around the atrium.
// Top row x18 to x04 (left to right), desk-end column x03 to x01, bottom row x22 to x35, pool-end column x19 to x21.
export function slotOf(no) {
  const n = +no % 100;
  if (n >= 4 && n <= 18) { const order = [18, 17, 16, 15, 14, 12, 11, 10, 9, 8, 7, 6, 5, 4]; return { side: 'top', col: 2 + order.indexOf(n), row: 1 }; }
  if (n >= 1 && n <= 3) return { side: 'desk', col: 16, row: 5 - n };
  if (n >= 19 && n <= 21) return { side: 'pool', col: 1, row: 2 + (n - 19) };
  return { side: 'bottom', col: 2 + (n - 22) - (n > 13 ? 0 : 0), row: 5 };
}

// Plain directions, worded like the signed-off guest map: doors are counted from the elevators.
// Sample wording until each room is checked on site (front-desk decision 3). guest = the screen the guest reads.
const TOP = [18, 17, 16, 15, 14, 12, 11, 10, 9, 8, 7, 6, 5, 4], LIFT_COL = 9;
const colOf = (n) => n < 19 ? TOP.indexOf(n) : n - 22;
export function directions(no, es, guest) {
  const f = Math.floor(+no / 100), n = +no % 100, side = slotOf(no).side; const t = (a, b) => es ? b : a;
  const start = guest && f > 1 ? t('The elevators are to the right of the front desk.', 'Los elevadores están a la derecha de la recepción.')
    : f === 1 ? t('Start at the front desk and walk past the elevators.', 'Empiece en la recepción y pase los elevadores.')
      : t(`Take the elevators, to the right of the front desk, to floor ${f}.`, `Tome los elevadores, a la derecha de la recepción, al piso ${f}.`);
  if (side === 'desk' || side === 'pool') return `${start} ${side === 'pool' ? t('Walk to the pool end of the hallway.', 'Camine hacia el lado de la alberca.') : t('Walk to the front desk end of the hallway.', 'Camine hacia el lado de la recepción.')} ${t('The room is around the corner.', 'El cuarto está a la vuelta.')}`;
  const c = colOf(n), pool = c < LIFT_COL;
  const door = roomNumbers().filter(r => r.floor === f && slotOf(r.no).side === side).map(r => colOf(+r.no % 100)).filter(x => pool ? x >= c && x < LIFT_COL : x <= c && x > LIFT_COL).length || 1;
  const to = pool ? t('the pool', 'la alberca') : t('the front desk', 'la recepción');
  const walk = side === 'top' ? (f === 1 ? t(`Turn along the hallway toward ${to}.`, `Siga el pasillo hacia ${to}.`) : t(`Step out on the balcony and turn toward ${to}.`, `Salga al balcón y siga hacia ${to}.`))
    : f === 1 ? t(`Go to the far hallway, toward ${to}.`, `Vaya al pasillo del fondo, hacia ${to}.`) : t(`Walk round the balcony to the far side, toward ${to}.`, `Rodee el balcón hasta el otro lado, hacia ${to}.`);
  const nth = ['1st', '2nd', '3rd'][door - 1] || `${door}th`;
  return `${start} ${walk} ${t(`It is the ${nth} door.`, `Es la puerta número ${door}.`)}`;
}
