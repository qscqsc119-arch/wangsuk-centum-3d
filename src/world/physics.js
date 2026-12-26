// 충돌: 회전한 상자 + 바닥면. 각도 r은 상자의 x축이 (cos r, sin r) 방향이라는 뜻.
const STEP = 0.36;
export class Space {
  constructor(cell = 5) { this.cell = cell; this.h = new Map(); this.boxes = []; this.surf = []; this.on = true; }
  box(x, z, hx, hz, r, y0, y1, o) {
    const b = { x, z, hx, hz, c: Math.cos(r), s: Math.sin(r), y0, y1, off: false, tag: null, m: 0, ...o };
    const ex = Math.abs(hx * b.c) + Math.abs(hz * b.s), ez = Math.abs(hx * b.s) + Math.abs(hz * b.c), k = this.cell;
    for (let i = Math.floor((x - ex) / k); i <= Math.floor((x + ex) / k); i++) for (let j = Math.floor((z - ez) / k); j <= Math.floor((z + ez) / k); j++) { const id = i * 4096 + j; let a = this.h.get(id); if (!a) this.h.set(id, (a = [])); a.push(b); }
    this.boxes.push(b); return b;
  }
  // 막대(wing) 안 좌표의 축 정렬 상자
  local(w, x0, z0, x1, z1, y0, y1, o) { const c = Math.cos(w.r), s = Math.sin(w.r), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; return this.box(w.x + cx * c - cz * s, w.z + cx * s + cz * c, Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2, w.r, y0, y1, o); }
  // 선분을 두께 있는 벽으로
  wall([ax, az], [bx, bz], t, y0, y1, o) { return this.box((ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) / 2, t / 2, Math.atan2(bz - az, bx - ax), y0, y1, o); }
  // 바닥면·경사면: x축 방향으로 ya → yb. 울퉁불퉁한 바닥은 넣은 뒤 at(x, z) → 높이를 붙인다(퍼팅존)
  floor(x, z, hx, hz, r, ya, yb = ya, holes) { this.surf.push({ x, z, hx, hz, c: Math.cos(r), s: Math.sin(r), ya, yb, holes }); }
}
let mark = 0;
function near(spaces, x, z, rad, fn) {
  mark++;
  for (const sp of spaces) if (sp.on) { const k = sp.cell; for (let i = Math.floor((x - rad) / k); i <= Math.floor((x + rad) / k); i++) for (let j = Math.floor((z - rad) / k); j <= Math.floor((z + rad) / k); j++) { const a = sp.h.get(i * 4096 + j); if (a) for (const b of a) if (b.m !== mark && !b.off) { b.m = mark; fn(b); } } }
}
const inRect = (s, x, z, pad = 0) => { const dx = x - s.x, dz = z - s.z, u = dx * s.c + dz * s.s, v = -dx * s.s + dz * s.c; return Math.abs(u) <= s.hx + pad && Math.abs(v) <= s.hz + pad ? u : null; };
// 발밑에서 디딜 수 있는 가장 높은 면
export function support(spaces, x, z, y, r = 0.12) {
  let best = -Infinity;
  for (const sp of spaces) if (sp.on) for (const s of sp.surf) { const u = inRect(s, x, z); if (u === null || (s.holes && s.holes.some((h) => inRect(h, x, z) !== null))) continue; const h = s.at ? s.at(x, z) : s.ya + ((s.yb - s.ya) * (u + s.hx)) / (2 * s.hx); if (h <= y + STEP && h > best) best = h; }
  near(spaces, x, z, 0.5, (b) => { if (b.y1 <= y + STEP && b.y1 > best && !b.ghost && inRect(b, x, z, r) !== null) best = b.y1; });
  return best;
}
// 원기둥 몸통을 상자 밖으로 밀어낸다
export function push(spaces, p, r, h) {
  let hit = false;
  for (let it = 0; it < 3; it++) {
    let moved = false;
    near(spaces, p.x, p.z, r + 0.2, (b) => {
      if (b.y1 <= p.y + STEP || b.y0 >= p.y + h || b.ghost) return;
      const dx = p.x - b.x, dz = p.z - b.z; if (b.rad) { const l = Math.hypot(dx, dz), o = b.rad + r - l; if (o > 0) { p.x += l > 1e-3 ? (dx / l) * o : o; p.z += l > 1e-3 ? (dz / l) * o : 0; moved = hit = true; } return; } const u = dx * b.c + dz * b.s, v = -dx * b.s + dz * b.c, qx = Math.max(-b.hx, Math.min(b.hx, u)), qz = Math.max(-b.hz, Math.min(b.hz, v));
      let ex = u - qx, ez = v - qz, d = Math.hypot(ex, ez); if (d >= r) return;
      let px, pz;
      if (d > 1e-6) { px = (ex / d) * (r - d); pz = (ez / d) * (r - d); } else { const ox = b.hx - Math.abs(u), oz = b.hz - Math.abs(v); if (ox < oz) { px = Math.sign(u || 1) * (ox + r); pz = 0; } else { px = 0; pz = Math.sign(v || 1) * (oz + r); } }
      p.x += px * b.c - pz * b.s; p.z += px * b.s + pz * b.c; moved = hit = true;
    });
    if (!moved) break;
  }
  return hit;
}
export function headroom(spaces, x, z, y, h) { let c = Infinity; near(spaces, x, z, 0.4, (b) => { if (b.y0 >= y + h - 0.05 && b.y0 < c && inRect(b, x, z, 0.1) !== null) c = b.y0; }); return c; }
export function blocked(spaces, x, y, z, pad = 0.12, all) { let hit = false; near(spaces, x, z, pad, (b) => { if (!hit && (all || !b.see) && y > b.y0 - pad && y < b.y1 + pad && (b.rad ? Math.hypot(x - b.x, z - b.z) < b.rad + pad : inRect(b, x, z, pad) !== null)) hit = true; }); return hit; }
