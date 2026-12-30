// 배달 주문: 어느 집에서 시켰는지와 길 안내의 글. 주문한 집은 379세대에서 고르게 난수로 뽑는다. 기기에도 서버에도 남기지 않는다
import facts from './facts.json' with { type: 'json' };

export const HOMES = Object.entries(facts.dongs).flatMap(([dong, q]) => Object.entries(q.lines).flatMap(([line, [type, lo, hi]]) => Array.from({ length: hi - lo + 1 }, (_, i) => ({ dong, line: +line, floor: lo + i, type }))));
export const pickHome = (r = Math.random) => HOMES[Math.floor(r() * HOMES.length)];

// 길 [[x, z]…](1m 안팎 간격)에서 다음에 꺾는 곳. { k: left·right·back·go, m: 거기까지의 거리 }. yaw: 지금 보는 쪽
const { atan2, sin, cos, abs, hypot, min } = Math, wrap = (a) => atan2(sin(a), cos(a)), SPAN = 8, dir = (a, b) => atan2(b[0] - a[0], -(b[1] - a[1]));
export function turnOf(L, yaw) {
  if (!L || L.length < 4) return { k: 'go', m: 0 }; const first = dir(L[0], L[min(L.length - 1, SPAN)]); if (yaw !== undefined && abs(wrap(first - yaw)) > 2.1) return { k: 'back', m: 0 };
  let m = 0, best = null; for (let i = 0; i < L.length - 5; i++) {
    if (i) m += hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); const e = wrap(dir(L[i], L[min(L.length - 1, i + SPAN)]) - dir(i ? L[Math.max(0, i - SPAN)] : L[0], i ? L[i] : L[min(L.length - 1, SPAN)]));
    if (abs(e) > 0.7 && (!best || abs(e) > abs(best.e))) best = { e, m, i }; else if (best && i > best.i + 5) break;
  }
  return best ? { k: best.e > 0 ? 'right' : 'left', m: best.m } : { k: 'go', m };
}
export const SAY = { left: '왼쪽으로', right: '오른쪽으로', go: '직진', back: '뒤로 돌아서' };
