// 같이 걷기 서버의 규칙. 정해진 숫자와 규칙을 지킨 채팅 글만 받고 나머지는 모두 버린다 (npm run check가 확인한다)
import { CHARS, ACTS, SAYS, NAMES, fits } from '../src/data/meet.js';
import { tidy } from '../src/data/chat.js';
import { PETS } from '../src/data/pets.js';

export const MAX = 100, RATE = 12, IDLE = 70000; // 한꺼번에 접속해 서로 보이는 사람 수, 한 사람이 1초에 보낼 수 있는 횟수, 이만큼(ms) 소식이 없으면 끊긴 사람으로 본다(앱은 가만히 있어도 20초마다 보낸다)
const int = (v, n) => Number.isInteger(v) && v >= 0 && v < n, r2 = (v) => Math.round(v * 100) / 100;

// 받은 글 한 줄 → [캐릭터, 구역, x, y, z, 방향, 하는 일, 인사말, 왕관, 펫, 오토바이], 동 안에 들어가 안 보이면 [], 규칙에 맞지 않으면 null
export function clean(raw) {
  if (typeof raw !== 'string' || raw.length > 80) return null; let m; try { m = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(m)) return null; if (!m.length) return []; while (m.length > 8 && m.length < 11) m.push(0); if (m.length !== 11 || !m.every(Number.isFinite)) return null; // 펫이 없던 앱은 아홉 개, 오토바이가 없던 앱은 열 개만 보낸다
  const [c, a, x, y, z, r, k, e, w, q, b] = m; if (!int(c, CHARS) || !int(a, 4) || !fits(a, x, y, z) || Math.abs(r) > 7 || !int(k, ACTS.length) || !int(e, SAYS.length) || !int(w, 2) || !int(q, PETS.length + 1) || !int(b, 3)) return null;
  return [c, a, r2(x), r2(y), r2(z), r2(r), k, e, w, q, b];
}
// 받은 글 한 줄 ["할 말"] → 거른 글. 채팅이 아니거나 막아야 할 글이면 빈 글
export function word(raw) { if (typeof raw !== 'string' || raw.length > 200 || !raw.startsWith('["')) return ''; let m; try { m = JSON.parse(raw); } catch { return ''; } return (m.length === 1 && tidy(m[0]).text) || ''; }
export const pick = (used, want, rnd = Math.random) => { if (int(want, NAMES) && !used.has(want)) return want; let n; do n = Math.floor(rnd() * NAMES); while (used.has(n)); return n; }; // 끊겼다 다시 오면 쓰던 이름을 그대로 준다
