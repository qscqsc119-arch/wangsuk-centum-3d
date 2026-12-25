// 같이 걷기 서버의 규칙. 정해진 숫자만 받고 나머지는 모두 버린다 (npm run check가 확인한다)
import { CHARS, ACTS, SAYS, NAMES, fits } from '../src/data/meet.js';

export const CAP = 24, MAX = 240, RATE = 12, IDLE = 70000; // 한 무리에서 서로 보이는 사람 수, 모두 합쳐 들어올 수 있는 수, 한 사람이 1초에 보낼 수 있는 횟수, 이만큼(ms) 소식이 없으면 끊긴 사람으로 본다(앱은 가만히 있어도 20초마다 보낸다)
const int = (v, n) => Number.isInteger(v) && v >= 0 && v < n, r2 = (v) => Math.round(v * 100) / 100;

// 받은 글 한 줄 → [캐릭터, 구역, x, y, z, 방향, 하는 일, 인사말, 왕관], 동 안에 들어가 안 보이면 [], 규칙에 맞지 않으면 null
export function clean(raw) {
  if (typeof raw !== 'string' || raw.length > 80) return null; let m; try { m = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(m)) return null; if (!m.length) return []; if (m.length !== 9 || !m.every(Number.isFinite)) return null;
  const [c, a, x, y, z, r, k, e, w] = m; if (!int(c, CHARS) || !int(a, 4) || !fits(a, x, y, z) || Math.abs(r) > 7 || !int(k, ACTS.length) || !int(e, SAYS.length) || !int(w, 2)) return null;
  return [c, a, r2(x), r2(y), r2(z), r2(r), k, e, w];
}
export const group = (sizes) => { let i = 0; while ((sizes[i] || 0) >= CAP) i++; return i; }; // 앞 무리부터 채워서 사람이 흩어지지 않게 한다
export const pick = (used, want, rnd = Math.random) => { if (int(want, NAMES) && !used.has(want)) return want; let n; do n = Math.floor(rnd() * NAMES); while (used.has(n)); return n; }; // 끊겼다 다시 오면 쓰던 이름을 그대로 준다
