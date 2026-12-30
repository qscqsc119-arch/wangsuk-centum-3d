// 미니맵 그림: 단지 배치도 / 지하주차장 / 엘리베이터 홀 / 세대 평면도 / 클럽더휴
// 각 그림은 { cv, name, fit, names: [[글자, x, y, 작은 글자, 정렬]], at(x, z, yaw) → [그림 x, 그림 y, 화살표 각도] }
// 글자는 그림에 박지 않고 엔진이 화면 크기에 맞춰 그린다
import * as D from '../data/site.js';
import * as P from '../data/parking.js';
import * as C from '../data/club.js'; import * as L from '../data/lounge.js';
import { K } from '../data/units.js'; import { foot } from '../data/mine.js';
import { AREA, MAP_SCALE, footprints, lots } from './ground.js';
import { ROUTE, HALL, DECK, toW } from '../data/station.js'; import { SHOPS, frontOf } from '../data/shops.js';
import { canvas, FONT, LOW } from './kit.js';

const poly = (g, p) => { g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.closePath(); };
export const text = (g, s, x, y, h, c = '#2c3a40', al = 'center') => { g.font = `700 ${h}px ${FONT}`; g.textAlign = al; if (al !== 'center') { const w = g.measureText(s).width + 5; x = al === 'left' ? Math.min(x, g.canvas.width - w) : Math.max(x, w); } g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = h * 0.3; g.strokeStyle = 'rgba(255,255,255,.92)'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); };

const mid = (p) => [0, 1].map((i) => p.reduce((a, q) => a + q[i], 0) / p.length);
export const sitePlan = (map) => ({ cv: map, name: '단지 배치도', names: footprints().map((b) => { const [x, z] = mid(b.units.flat()); return [b.d, (x - AREA.x0) * MAP_SCALE, (z - 1 - AREA.z0) * MAP_SCALE]; }), at: (x, z, a) => [(x - AREA.x0) * MAP_SCALE, (z - AREA.z0) * MAP_SCALE, a] });

export function wayPlan() { // 단지에서 왕숙역까지 한눈에 보는 넓은 지도
  const x0 = -560, x1 = 165, z0 = -40, z1 = 476, s = LOW ? 1.4 : 2, box = (g, q, col) => { poly(g, [[q.u0, q.v0], [q.u1, q.v0], [q.u1, q.v1], [q.u0, q.v1]].map((p) => toW(...p))); g.fillStyle = col; g.fill(); g.stroke(); }, X = (x, z) => [(x - x0) * s, (z - z0) * s];
  return { name: '왕숙역 가는 길', names: [['왕숙역(예정)', ...X(-392, 408)], ['우리 단지', ...X(0, 8)]], at: (x, z, a) => [...X(x, z), a], cv: canvas((x1 - x0) * s, (z1 - z0) * s, (g) => {
    g.setTransform(s, 0, 0, s, -x0 * s, -z0 * s); g.fillStyle = '#a9b189'; g.fillRect(x0, z0, x1 - x0, z1 - z0); lots(g); poly(g, D.BOUNDARY); g.fillStyle = '#f7f4ec'; g.fill(); g.fillStyle = '#4f6472'; for (const b of footprints()) for (const u of b.units) { poly(g, u); g.fill(); }
    g.strokeStyle = '#2f6f5e'; g.lineWidth = 2; g.lineJoin = 'round'; box(g, DECK, '#ffffff'); box(g, HALL, '#ffffff'); for (const [w, c] of [[11, 'rgba(255,255,255,.9)'], [6.5, '#2f8f73']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); ROUTE.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); }
  }) };
}

export function navPlan(site) { // 배달 내비의 지도: 단지와 상가 거리. 이름은 화면이 돌아도 바로 서게 엔진이 따로 그린다
  const x0 = -150, z0 = -100, w = 280, h = 310, s = LOW ? 2 : 3.2, names = [...footprints().map((b) => [b.d + '동', ...mid(b.units.flat())]), ...SHOPS.map((q) => [q.name, ...frontOf(q).at(q.a > 0 ? q.a : 3.6, -5)])];
  return { x: x0, z: z0, w, h, names, cv: canvas(w * s, h * s, (g) => {
    g.setTransform(s, 0, 0, s, -x0 * s, -z0 * s); g.fillStyle = '#e4e8dd'; g.fillRect(x0, z0, w, h); g.globalAlpha = 0.85; lots(g); g.globalAlpha = 1; g.save(); poly(g, D.BOUNDARY); g.clip(); g.drawImage(site, AREA.x0, AREA.z0, AREA.x1 - AREA.x0, AREA.z1 - AREA.z0); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x0, z0, w, h); g.restore(); g.fillStyle = '#5b7181'; for (const b of footprints()) for (const u of [...b.units, ...b.cores]) { poly(g, u); g.fill(); }
    for (const q of SHOPS) { const F = frontOf(q), e = q.a < 0 ? 6.6 : 13.4; poly(g, [[F.x0, 0], [F.x0 + F.w, 0], [F.x0 + F.w, -e], [F.x0, -e]].map((p) => F.at(...p))); g.fillStyle = q.awn; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 0.4; g.stroke(); }
  }) };
}

export function parkPlan(lv) {
  const R = P.RECTS[lv], x0 = Math.min(...R.map((r) => r[0])) - 3, x1 = Math.max(...R.map((r) => r[2])) + 3, z0 = Math.min(...R.map((r) => r[1])) - 3, z1 = Math.max(...R.map((r) => r[3])) + 3, s = 6, L = P.layout(lv), A = D.RAMP, N = P.INNER;
  return { name: `지하 ${-lv}층 주차장`, names: footprints().map((b) => { const [x, z] = mid(b.cores.flat()); return [b.d, (x - x0) * s, (z - z0) * s]; }), at: (x, z, a) => [(x - x0) * s, (z - z0) * s, a], cv: canvas((x1 - x0) * s, (z1 - z0) * s, (g) => {
    g.setTransform(s, 0, 0, s, -x0 * s, -z0 * s); g.fillStyle = '#7d878b'; for (const [a, b, c, d] of R) g.fillRect(a - 0.6, b - 0.6, c - a + 1.2, d - b + 1.2); g.fillStyle = '#eef0ee'; for (const [a, b, c, d] of R) g.fillRect(a, b, c - a, d - b);
    for (const q of L.stalls) { g.fillStyle = q.kind === 'ev' ? '#bcd9cb' : q.kind === 'disabled' ? '#b9cfe6' : '#dfe3e1'; g.fillRect(q.x - 1.14, q.z - 2.4, 2.28, 4.8); }
    const ramp = (p, t, x, z) => { poly(g, p); g.fillStyle = '#c9b89c'; g.fill(); text(g, t, x, z, 3.2, '#6b5432'); }, q = (u, v) => [A.x + u * Math.cos(A.r) - v * Math.sin(A.r), A.z + u * Math.sin(A.r) + v * Math.cos(A.r)], w = A.w / 2;
    if (lv === -1) ramp([q(0, -w), q(A.len, -w), q(A.len, w), q(0, w)], '지상 출구', ...q(A.len / 2, 0)); ramp([[N.x0, N.z - N.w / 2], [N.x1, N.z - N.w / 2], [N.x1, N.z + N.w / 2], [N.x0, N.z + N.w / 2]], lv === -1 ? '지하 2층' : '지하 1층', (N.x0 + N.x1) / 2, N.z);
    for (const b of footprints()) { g.fillStyle = '#4f6472'; for (const c of b.cores) { poly(g, c); g.fill(); } }
  }) };
}

export function corePlan(c) {
  const s = 34, xs = c.P.map((p) => p[0]), zs = c.P.map((p) => p[1]), m = 1.2, lx = c.lp.x - c.lp.n[0] * 1.1, lz = c.lp.z - c.lp.n[1] * 1.1, x0 = Math.min(...xs, lx - 0.9) - m, x1 = Math.max(...xs, lx + 0.9) + m, z0 = Math.min(...zs) - 2, z1 = Math.max(...zs) + 2, cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const names = [['엘리베이터', lx - c.lp.n[0], lz - c.lp.n[1], 0, c.lp.n[0] > 0 ? 'right' : c.lp.n[0] < 0 ? 'left' : undefined]]; for (const e of c.E) for (const o of e.ops) { const m2 = (o.a + o.b) / 2, out = e.side === 's' || e.side === 'e' ? -1 : 1, t = { unit: o.lounge ? '라운지' : D.hoName(c.f, o.line), main: c.f < 0 ? '주차장' : '현관', stair: '계단' }[o.kind]; if (t) names.push(e.hz ? [t, m2 + (o.kind === 'unit' ? Math.sign(m2 - cx) * 0.35 : 0), e.at + out * 1.1, o.kind === 'stair'] : [t, e.at + out * 0.45, m2, o.kind === 'stair', out < 0 ? 'right' : 'left']); } // 글자는 벽 바깥쪽에 붙이고, 나란한 두 집은 서로 조금 벌린다
  return { fit: true, names: names.map(([t, x, z, ...o]) => [t, (x - x0) * s, (z - z0) * s, ...o]), name: `${D.floorName(c.f)} ${c.f === 1 ? '로비' : '홀'}`, at: (x, z, a) => { const [u, v] = D.toWing(c.w, x, z); return [(u - c.c.u - x0) * s, (v - z0) * s, a - c.w.r]; }, cv: canvas((x1 - x0) * s, (z1 - z0) * s, (g) => {
    g.setTransform(s, 0, 0, s, -x0 * s, -z0 * s); g.lineJoin = 'round'; poly(g, c.P); g.lineWidth = 0.4; g.strokeStyle = '#4a4f52'; g.stroke(); g.fillStyle = '#f3f0ea'; g.fill(); g.fillStyle = '#d5e4dd'; g.strokeStyle = '#2f6f5e'; g.lineWidth = 0.08; g.fillRect(lx - 0.8, lz - 0.8, 1.6, 1.6); g.strokeRect(lx - 0.8, lz - 0.8, 1.6, 1.6);
    for (const e of c.E) for (const o of e.ops) { if (o.kind === 'win') continue; g.fillStyle = o.kind === 'stair' ? '#c9c4ba' : '#ffffff'; e.hz ? g.fillRect(o.a, e.at - 0.2, o.b - o.a, 0.4) : g.fillRect(e.at - 0.2, o.a, 0.4, o.b - o.a); }
  }) };
}

export function clubPlan() {
  const s = 24, x0 = -9.4, z0 = -30.8, x1 = 14.5, z1 = -4.2, K = D.SUNKEN;
  return { fit: true, name: '클럽더휴', names: [['헬스장', 0.9, -13], ['GX룸', -5.4, -17.4], ['복도', 7.3, -11], ['골프 로비', 7, -17.6, true], ['스크린골프', 11, -21.6], ['골프연습장', -1.7, -27.8], ['퍼팅존', 9.6, -27.4], ['선큰', 0, -4.75, true]].map(([t, u, v, q]) => [t, (u - x0) * s, (v - z0) * s, q]), at: (x, z, a) => { const [u, v] = C.toLocal(x, z); return [(u - x0) * s, (v - z0) * s, a - C.W.r]; }, cv: canvas((x1 - x0) * s, (z1 - z0) * s, (g) => {
    g.setTransform(s, 0, 0, s, -x0 * s, -z0 * s); const R = ([a, b, c, d], col) => { g.fillStyle = col; g.fillRect(a, b, c - a, d - b); };
    R([-8.8, -21, 9.6, C.FRONT], '#3f4649'); R([5.2, -24.8, 13.9, -16], '#3f4649'); R([-8.8, -30.2, 13.9, -21], '#3f4649'); R(C.RANGE, '#a9c39a'); R([C.RANGE[0], -24, C.RANGE[2], C.RANGE[3]], '#d9d5cd'); R(C.GREEN, '#86ad7b'); R([5.4, -24.9, 8.6, -24.5], '#d9d5cd'); R([5.1, C.INTO[0], 5.5, C.INTO[1]], '#d9d5cd'); for (const u of C.BAYS) { R([u - 1.2, C.ROW.v - 0.75, u + 0.9, C.ROW.v + 0.9], '#7ba371'); R([u - C.ROW.w / 2, C.ROW.back - 0.15, u + C.ROW.w / 2, C.ROW.back + 0.1], '#ffffff'); } R(C.POST, '#3f4649'); R(C.FIT, '#f1ebdd'); R(C.HALL, '#e6e4df'); R(C.LOBBY, '#d9d5cd'); R(C.BOX, '#c9d3c4'); R([C.GATE[0], -16.3, C.GATE[1], -15.9], '#e6e4df'); R([8.5, C.WAY[0], 8.9, C.WAY[1]], '#d9d5cd'); R([C.TEE[0] - 1.6, C.TEE[1] - 1.2, C.TEE[0] + 1.6, C.TEE[1] + 1.2], '#8fb98a'); R([C.TEE[0] - C.SCREEN.w / 2, C.SCREEN.v - 0.12, C.TEE[0] + C.SCREEN.w / 2, C.SCREEN.v + 0.12], '#ffffff'); R([-8.6, -8.05, 5, C.IN], '#c3c8c9'); R([5, C.INNER[0], 5.2, C.INNER[1]], '#f1ebdd'); R([C.DOOR[0], C.IN, C.DOOR[1], C.FRONT], '#ffffff'); for (const [a, b] of C.WIN) R([a, C.IN, b, C.FRONT], '#cfe2ea'); R([-K.w / 2, C.FRONT, K.w / 2, z1], '#d9d4ca');
    for (const w of C.WALLS) R(w, '#3f4649'); for (const w of C.GLASS) R([w[0] - 0.05, w[1], w[2] + 0.05, w[3]], '#9fb4bd'); R(C.SHELF, '#dccfb9'); C.MATS.forEach(([u, v, a], i) => R(a ? [u - 0.88, v - 0.31, u + 0.88, v + 0.31] : [u - 0.31, v - 0.88, u + 0.31, v + 0.88], i ? '#b9c0c2' : '#7fb5a2'));
    for (const [, u, v, a, hx, hz] of C.GEAR) { g.save(); g.translate(u, v); g.rotate(-a); R([-hx, -hz, hx, hz], '#8d9698'); g.restore(); } R([C.STAGE[0] - 1.25, C.STAGE[1] - 0.75, C.STAGE[0] + 1.25, C.STAGE[1] + 0.85], '#7fb5a2');
  }) };
}

const TONE = { live: '#f1ebdd', bed: '#ece4d2', wet: '#b9b6b1', entry: '#dedbd6' };
export function unitPlan(u) { // 세대 안 좌표로 그리고, 좌우가 바뀐 세대는 그림도 뒤집는다
  const t = u.t, s = 0.62, m = 18, xs = t.outline.map((p) => p[0]), ys = t.outline.map((p) => p[1]), x0 = Math.min(...xs) - m, x1 = Math.max(...xs) + m, y0 = Math.min(...ys) - m, y1 = Math.max(...ys) + m, mir = u.mir, W = (x1 - x0) * s, X = (x) => (mir ? x0 + x1 - x : x);
  return { fit: true, name: `59${u.info.type} 평면도`, names: Object.entries(t.label).map(([n, [x, y]]) => [n, (X(x) - x0) * s, (y - y0) * s, /욕실|드레스|다용도|실외기|현관/.test(n)]), at: (x, z, a) => { const [px, py] = u.px(x, z), [d, e] = u.dir(Math.sin(a), -Math.cos(a)), k = mir ? -1 : 1; return [(X(px) - x0) * s, (py - y0) * s, Math.atan2(d * k, -e)]; }, cv: canvas(W, (y1 - y0) * s, (g) => {
    g.setTransform(mir ? -s : s, 0, 0, s, mir ? x1 * s : -x0 * s, -y0 * s); const R = ([a, b, c, d], col) => { g.fillStyle = col; g.fillRect(a, b, c - a, d - b); }; poly(g, t.outline); g.fillStyle = '#f1ebdd'; g.fill();
    for (const r of t.rooms) R(r.slice(2), TONE[r[1]]); const F = t.fix, soft = '#fbfaf6', edge = (r) => { g.strokeStyle = 'rgba(90,86,78,.45)'; g.lineWidth = 1.6; g.strokeRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); }; for (const r of [...F.counter, F.island, F.fridge.r, F.shoe.r, F.tub, ...F.closet, ...F.shelf, ...F.basin, ...F.toilet, ...(F.vanity ? [F.vanity.r] : []), ...(u.opt.bic ? [t.at.bic] : []), ...(u.opt.bar ? [t.at.bar] : [])]) { R(r, soft); edge(r); }
    if (u.opt.furn) for (const [k, a, b, c, d] of t.furn) { R([a, b, c, d], { plant: '#a9c08a', sofa: '#ddd3c2', bed: '#dcd4c5', sbed: '#dcd4c5' }[k] || '#d9c7a8'); edge([a, b, c, d]); } for (const q of u.own) { const r = foot(q).map((v, i) => v / K + t.o[i % 2]); R(r, '#d9c7a8'); edge(r); }
    for (const w of t.walls) R(w, '#3f4649'); for (const w of t.shafts) R(w, '#6b7376'); if (u.opt.wall) R(t.variable, '#3f4649'); for (const r of [...(t.slide ? [t.slide.door] : []), ...(u.opt.entry !== 'none' ? [F.midDoor] : [])]) R(r, '#9fb4bd'); for (const w of t.win) { R(w, '#cfe2ea'); g.strokeStyle = '#7f9aa6'; g.lineWidth = 2; g.strokeRect(w[0], w[1], w[2] - w[0], w[3] - w[1]); } R(t.front.r, '#d7a869');
  }) };
}

// 스카이라운지: 앞뒤로 긴 방이라 눕혀 그린다. 오른쪽이 남서(단지 안쪽), 위가 남동
export function loungePlan(u) {
  const s = 24, m = 0.7, x0 = 40 - m, x1 = 52.18 + m, z0 = -25.69 - m, z1 = m, at = (x, z) => [(z - z0) * s, (x1 - x) * s];
  return { fit: true, name: '스카이라운지', names: [['카페', 44.2, -4], ['망원경', 50.6, -1.5, true], ['소파', 43, -20.4, true], ['긴 탁자', 47.4, -14.15, true]].map(([t, x, z, q]) => [t, ...at(x, z), q]), at: (x, z, a) => [...at(...D.toWing(u.w, x, z)), a - u.w.r - Math.PI / 2], cv: canvas((z1 - z0) * s, (x1 - x0) * s, (g) => {
    g.setTransform(0, -s, s, 0, -z0 * s, x1 * s); const R = ([a, b, c, d], col) => { g.fillStyle = col; g.fillRect(a, b, c - a, d - b); }, F = (p, col) => { poly(g, p); g.fillStyle = col; g.fill(); }, band = (e, a, b) => (e.hz ? [a, Math.min(e.at, e.at + e.n[1] * L.T), b, Math.max(e.at, e.at + e.n[1] * L.T)] : [Math.min(e.at, e.at + e.n[0] * L.T), a, Math.max(e.at, e.at + e.n[0] * L.T), b]);
    F(L.POLY, '#9fb4bd'); F(L.INNER, '#f1ebdd'); for (const e of L.EDGES) if (e.wall) R(band(e, Math.min(e.a, e.ia), Math.max(e.b, e.ib)), '#3f4649'); for (const d of L.DOORS) R(band(L.EDGES[d.e], d.a, d.b), '#ffffff'); R([L.CAFE.x, L.CAFE.z - L.CAFE.w, L.CAFE.x + L.CAFE.d, L.CAFE.z], '#8d9698');
    for (const q of L.GEAR) { const col = { tree: '#a9c08a', isle: '#a9c08a', planter: '#a9c08a', scope: '#8d9698', sofa: '#ddd3c2' }[q.k] || '#d9c7a8'; if (/tub|side|low|bistro|isle|tree|stool|lamp|scope/.test(q.k)) { g.beginPath(); g.arc(q.x, q.z, q.hx, 0, 7); g.fillStyle = col; g.fill(); } else F(L.corners(q), col); }
  }) };
}
