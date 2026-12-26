// 눈싸움에서 앱과 서버(server/)가 함께 쓰는 규칙 [연출]. 던진 자리와 빠르기만 주고받고 날아가는 길은 저마다 셈한다. 맞았는지는 맞은 사람의 화면에서 정한다
export const PACE = 0.5, LIFE = 3, REST = 2.5; // 초: 다시 던질 때까지, 날아다니는 가장 긴 시간, 맞은 뒤 다시 맞지 않는 동안
export const FAST = 27, FAR = 28, HEAR = 90; // 가장 빠른 빠르기(m/s), 저절로 겨냥하는 거리(m), 이 안에 있는 사람에게만 보인다(m)
const G = 9.8;
export const fly = ([x, y, z, a, b, c], t) => [x + a * t, y + b * t - (G / 2) * t * t, z + c * t]; // t초 뒤의 자리
export const lob = ([x, y, z], [u, v, w], speed = 15) => { const T = Math.max(0.2, Math.hypot(u - x, w - z) / speed); return [(u - x) / T, (v - y) / T + (G / 2) * T, (w - z) / T]; }; // 그 자리에 닿게 던지는 빠르기

// 받은 글에서 눈싸움 소식만 고른다. 던짐 [x, y, z, 빠르기 셋], 맞음 [던진 사람 번호]. 아니면 null
export function snow(raw) {
  if (typeof raw !== 'string' || raw.length > 80 || !/^\[-?\d/.test(raw)) return null; let m; try { m = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(m) || !m.every(Number.isFinite)) return null; if (m.length === 1) return Number.isInteger(m[0]) && m[0] >= 0 ? m : null;
  return m.length === 6 && Math.hypot(m[3], m[4], m[5]) <= FAST ? m.map((v) => Math.round(v * 100) / 100) : null;
}
// s: 던진 사람이 마지막으로 알린 자리(meet.js의 차례). 바깥에 있고, 손이 닿는 데서 던졌는지
export const near = (s, [x, y, z]) => s.length > 0 && s[1] === 0 && Math.hypot(s[2] - x, s[4] - z) < 4 && y > s[3] - 1 && y < s[3] + 4;
export const seen = (s, q) => q?.length > 0 && q[1] === 0 && Math.hypot(s[2] - q[2], s[4] - q[4]) < HEAR; // 던진 것이 보일 만한 사람
