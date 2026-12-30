// 해 드는 시간: 날짜와 시각으로 해의 방향을 구하고, 거실 창에서 해 쪽으로 우리 단지 네 동이 가리는지 본다 [추정]
// 동의 자리와 높이가 배치도에서 잰 값이라 결과도 어림이다. 주변 건물, 나무, 난간은 넣지 않았다
import * as D from './site.js';
import { UNITS, K } from './units.js';

const { sin, cos, tan, PI, max, min, abs, hypot } = Math, r = PI / 180, LAT = 37.65 * r, LON = 127.17; // 왕숙지구 근처
export const STEP = 5, EYE = 1.25, ROOF = 1.2; // STEP 몇 분마다 볼지, EYE 거실 창 가운데 높이, ROOF 옥상 난간벽 높이(m)
const nth = (m, d) => Math.round((Date.UTC(2027, m - 1, d) - Date.UTC(2027, 0, 0)) / 864e5); // 1월 1일이 1
export const DAYS = [['win', '동지', nth(12, 22)], ['mid', '춘분·추분', nth(3, 21)], ['sum', '하지', nth(6, 21)]];
export const today = (t = Date.now()) => { const k = new Date(t + 324e5); return nth(k.getUTCMonth() + 1, k.getUTCDate()); };
export const dayOf = (id) => DAYS.find((q) => q[0] === id)?.[2] ?? today();

// n번째 날 min분(한국 시각)에 해가 있는 방향. el 높이, az 북쪽에서 동쪽으로 돈 각도 (NOAA의 근사식, 라디안)
export function sunAt(n, at) {
  const g = ((2 * PI) / 365) * (n - 1 + (at / 60 - 12) / 24), eq = 229.18 * (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g) - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g));
  const de = 0.006918 - 0.399912 * cos(g) + 0.070257 * sin(g) - 0.006758 * cos(2 * g) + 0.000907 * sin(2 * g) - 0.002697 * cos(3 * g) + 0.00148 * sin(3 * g), ha = ((at + eq + 4 * LON - 540) / 4 - 180) * r;
  return { el: Math.asin(sin(LAT) * sin(de) + cos(LAT) * cos(de) * cos(ha)), az: PI + Math.atan2(sin(ha), cos(ha) * sin(LAT) - tan(de) * cos(LAT)) };
}
export const risen = (n) => { const up = (t) => sunAt(n, t).el > -0.833 * r; let a = 240, b = 1260; while (!up(a)) a++; while (!up(b)) b--; return [a, b]; }; // 해 뜨는 때와 지는 때(분)

// ── 가리는 것: 호 라인마다 세대 외곽 기둥 하나, 코어마다 승강로와 계단실 기둥 ──
const world = (w, p) => p.map(([x, z]) => D.toWorld(w, x, z));
export const BLOCKS = D.DONG_IDS.flatMap((dong) => [
  ...Object.keys(D.DONGS[dong].units).map((l) => { const u = D.unitInfo(dong, l), hi = dong === '1702' && u.line <= 2 ? 29 : u.hi; return { dong, line: u.line, lo: u.lo, hi: u.hi, p: world(u.wing, D.unitOutline(u.type, u.place)), top: D.floorY(dong, hi) + D.STOREY + ROOF }; }), // 1702동 1·2호 위는 29층 라운지
  ...D.DONGS[dong].cores.flatMap((c) => D.shaftRects(c).map(([x0, z0, x1, z1]) => ({ dong, p: world(D.DONGS[dong].wings[c.w], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [x + c.u, z])), top: D.floorY(dong, c.top) + D.STOREY + ROOF }))),
]);
const enter = ([x, z], [u, v], p) => { let k = Infinity; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], ex = b[0] - a[0], ez = b[1] - a[1], q = u * ez - v * ex; if (abs(q) < 1e-9) continue; const t = ((a[0] - x) * ez - (a[1] - z) * ex) / q, s = ((a[0] - x) * v - (a[1] - z) * u) / q; if (t > 0.3 && s >= 0 && s <= 1) k = min(k, t); } return k; }; // 바닥에서 본 선이 모양에 처음 닿는 거리
// 그 자리에서 이 방향의 빛을 받으려면 넘어야 하는 높이와, 그렇게 만드는 것
function wall(at, az, el) { let need = -Infinity, by = null, far = 0; const d = [sin(az), -cos(az)], t = tan(el); for (const b of BLOCKS) { const k = enter(at, d, b.p), h = b.top - k * t; if (h > need) { need = h; by = b; far = k; } } return { need, by, far }; }

// 거실의 큰 창들: 바깥 면 가운데 자리와 바깥쪽 방향. 59B는 옆창까지 둘이다
export function panes(dong, line) {
  const u = D.unitInfo(dong, line), t = UNITS[u.type], put = (x, y) => D.toWorld(u.wing, ...D.unitToWing(u.place, (x - t.o[0]) * K, (y - t.o[1]) * K));
  return t.win.filter((w) => w[7] === 'big' && w[8] === '거실').map(([x0, y0, x1, y1, s]) => { const x = s === 'e' ? x1 : s === 'w' ? x0 : (x0 + x1) / 2, y = s === 's' ? y1 : s === 'n' ? y0 : (y0 + y1) / 2, at = put(x, y), q = put(x + (s === 'e') - (s === 'w'), y + (s === 's') - (s === 'n')), l = hypot(q[0] - at[0], q[1] - at[1]); return { at, n: [(q[0] - at[0]) / l, (q[1] - at[1]) / l] }; });
}
const faces = (w, az) => w.n[0] * sin(az) - w.n[1] * cos(az) > 0.03; // 해가 창 앞쪽에 있는지
export const eyeY = (dong, f) => D.floorY(dong, f) + EYE;
// 어느 순간의 거실: on 해가 드는지, by 가리는 동(해가 집 뒤쪽이면 back, 지평선에 걸려 있으면 night), far 가리는 것까지의 거리, w 빛이 드는 창
export function now(dong, line, f, n, at) {
  const { el, az } = sunAt(n, at), W = panes(dong, line).filter((w) => faces(w, az)), y = eyeY(dong, f); if (el <= 0) return { by: 'night' }; if (!W.length) return { by: 'back' };
  const L = W.map((w) => ({ w, ...wall(w.at, az, el) })).sort((a, b) => a.need - b.need)[0]; return { on: y > L.need, by: L.by?.dong, far: L.far, w: L.w };
}
// 하루를 5분씩 나눠 [시각, 해를 받는 데 필요한 높이]. 층마다 다시 계산하지 않고 이 높이와 견준다
export function course(dong, line, n) {
  const W = panes(dong, line), [a, b] = risen(n), out = [];
  for (let t = Math.ceil(a / STEP) * STEP; t <= b; t += STEP) { const { el, az } = sunAt(n, t); out.push([t, el > 0 ? min(...W.map((w) => (faces(w, az) ? wall(w.at, az, el).need : Infinity))) : Infinity]); } return out;
}
export const lasts = (day, y) => day.reduce((m, q) => m + (q[1] < y) * STEP, 0); // 모두 몇 분
export const spans = (day, y) => day.reduce((l, [t, h]) => { const e = l.at(-1); if (h < y) e && e[1] === t ? (e[1] = t + STEP) : l.push([t, t + STEP]); return l; }, []); // 해가 드는 때들 [시작, 끝]
// 카메라에서 본 선이 처음 닿는 세대. 드론뷰에서 건물을 눌러 집을 고를 때 쓴다
export function homeAt(o, d) {
  const l = hypot(d.x, d.z) || 1e-6; let best = null, far = Infinity; for (const b of BLOCKS) { const k = enter([o.x, o.z], [d.x / l, d.z / l], b.p), y = o.y + (k * d.y) / l; if (k < far && y > 0 && y < b.top) { far = k; best = { b, y }; } }
  if (!best?.b.line) return null; const { dong, line, lo, hi } = best.b, f = max(lo, min(hi, Math.floor((best.y - D.floorY(dong, 2)) / D.STOREY) + 2)); return { dong, line, floor: f };
}
export const clear = (at, y, az, el) => wall(at, az, el).need < y; // 그 방향으로 트여 있는지 (집이 잘 보이는 카메라 자리를 고를 때)
export const clock = (t) => `${t < 720 ? '오전' : '오후'} ${((t / 60) | 0) % 12 || 12}:${String(t % 60).padStart(2, '0')}`;
export const spell = (m) => (m ? [m >= 60 && `${(m / 60) | 0}시간`, m % 60 && `${m % 60}분`].filter(Boolean).join(' ') : '0분');
