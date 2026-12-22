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

// Plain directions for the front desk to give a guest. Sample wording: confirm on site (front-desk decision 3).
export function directions(no) {
  const f = Math.floor(+no / 100); const n = +no % 100; const s = slotOf(no);
  const lift = f === 1 ? 'From the front desk' : `Lobby lifts to floor ${f}, step out onto the balcony`;
  const nth = (k) => ['1st', '2nd', '3rd'][k - 1] || `${k}th`;
  if (s.side === 'desk') return `${lift}. Rooms ${f}01 to ${f}03 are on the front-desk end wall: ${nth(n)} door from the corner.`;
  if (s.side === 'pool') return `${lift}. Walk to the pool end. Rooms ${f}19 to ${f}21 are on the end wall: ${nth(n - 18)} door from the top.`;
  if (s.side === 'top') { const k = [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18].indexOf(n) + 1; return `${lift}. Rooms ${f}04 to ${f}18 are on the top balcony. Walk toward the pool end: ${nth(k)} door from the front-desk end.`; }
  const k = n - 21; return `${lift}. Rooms ${f}22 to ${f}35 are on the bottom balcony. Walk toward the front-desk end: ${nth(k)} door from the pool end.`;
}
