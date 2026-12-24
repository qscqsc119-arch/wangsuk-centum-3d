// 헬스장 박자 놀이 규칙. 고리가 동그라미에 닿는 순간 누르면 한 회, 세 번 놓치면 끝, 다섯 회마다(에어로빅은 여덟 동작마다) 빨라진다
export const LIVES = 3, STEP = 5;
export const gap = (n) => Math.max(0.62, 1.4 * 0.91 ** Math.floor(n / STEP)); // 박자 간격(초)
export const slack = (len) => Math.min(0.2, len * 0.25); // 앞뒤로 봐주는 시간(초)
export const fresh = (dance) => ({ n: 0, miss: 0, left: 2.6, len: dance ? tempo(0) : gap(0), dance }); // left: 다음 박자까지 남은 시간
const next = (q, ok) => { if (ok) q.n++; else q.miss++; q.len = q.dance ? tempo(q.n + q.miss) : gap(q.n); q.left += q.len; return ok; };
export const flow = (q, dt) => ((q.left -= dt) < -slack(q.len) ? next(q, false) : undefined); // 누르지 않고 지나가면 false
export const press = (q, way) => (q.left > q.len * 0.7 ? undefined : next(q, q.left <= slack(q.len) && (!q.dance || way === cue(q.n + q.miss)))); // 방금 지난 박자에 두 번 눌린 것은 세지 않는다

// 에어로빅 안무 [구령, 옆걸음 모양, 네 동작]. -1 왼쪽, 0 점프, 1 오른쪽. 뒤의 네 동작은 좌우를 뒤집은 것이고, 네 동작마다 제자리로 온다
export const ROUTINE = [['옆으로 스텝', 'step', [-1, 1, -1, 1]], ['두 걸음씩', 'step', [-1, -1, 1, 1]], ['스텝하고 점프', 'step', [-1, 0, 1, 0]], ['무릎 높이', 'kick', [-1, 1, -1, 1]], ['점프 두 번', 'step', [0, 0, -1, 1]], ['무릎 들고 점프', 'kick', [-1, 1, 0, 0]]];
export const tempo = (i) => Math.max(0.66, 1.2 * 0.94 ** (i >> 3)); // 한 동작의 길이(초). 음악으로는 두 박
export const part = (i) => ROUTINE[(i >> 3) % ROUTINE.length];
export const cue = (i) => { const w = part(i)[2][i & 3]; return i & 4 ? -w || 0 : w; }; // i번째에 눌러야 하는 쪽
export const spot = (i) => { let s = 0; for (let j = Math.max(0, i - (i & 3)); j < i; j++) s += cue(j); return s; }; // i번째 동작을 하기 전에 가운데에서 몇 걸음 떨어져 있는지
export const pulse = (q) => { const k = Math.max(0, Math.ceil(q.left / q.len - 1e-6) - 1); return [q.n + q.miss - k, q.left - k * q.len]; }; // 내가 언제 눌렀든 그대로 가는 음악의 박자: 다음 박자가 몇 번째인지(시작 전은 음수), 몇 초 남았는지
const soft = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const sway = (e, len) => [soft(e / 0.15) * (1 - soft((e - 0.3) / (0.32 * len))), soft(e / 0.24)]; // 움직이기 시작한 지 e초: 동작의 세기와 옆으로 옮겨 간 정도(0~1)
