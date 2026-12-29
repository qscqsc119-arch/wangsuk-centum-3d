// 광장 윷놀이의 규칙과 자리 [연출]. 앱과 서버(server/)가 함께 쓴다. 판은 서버에 하나뿐이라 광장에 온 사람은 모두 같은 판을 본다. 연결이 안 되면 같은 규칙으로 기기 안에서 양과 둔다
// 말판의 자리 0~28: 0 참먹이(들어서는 곳이자 나가는 곳), 1~19 바깥 둘레(5 모, 10 뒷모, 15 찌모), 20~24 모에서 찌모로 가는 지름길, 25~28 뒷모에서 참먹이로 가는 지름길, 22 방(한가운데)
const seq = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i), { max, floor } = Math;
export const WAYS = [[...seq(1, 19), 0], [...seq(1, 5), ...seq(20, 24), ...seq(15, 19), 0], [...seq(1, 10), 25, 26, 22, 27, 28, 0], [...seq(1, 5), 20, 21, 22, 27, 28, 0]]; // 큰길, 모에서 꺾은 길, 뒷모에서 꺾은 길, 모에서 꺾어 방에 멈췄다가 나가는 길
export const HOME = -1, DONE = 99, DONG = 2, SEATS = 8; // 말의 자리: 아직 안 나온 말, 난 말, 아니면 길 × 20 + 그 길에서 몇 번째. DONG: 한 편의 말 수, SEATS: 앉을 수 있는 사람(짝수 번호가 청팀)
export const CALLS = { '-1': '백도', 1: '도', 2: '개', 3: '걸', 4: '윷', 5: '모' }, TEAMS = ['청팀', '홍팀'];
export const node = (p) => (p < 0 ? -1 : WAYS[floor(p / 20)][p % 20]), out = (p) => p >= 0 && p < DONE; // 말판 위의 자리 번호, 말판에 나와 있는 말인지
export const dot = (n) => { // 자리 번호 → 말판에서의 [오른쪽, 위] (-1~1). 참먹이가 오른쪽 아래이고 시계 반대 방향으로 돈다
  if (n > 24) { const k = n - 24 + (n > 26 ? 1 : 0); return [-1 + k / 3, 1 - k / 3]; } if (n > 19) { const k = n - 19; return [1 - k / 3, 1 - k / 3]; }
  const k = (n % 5) * 0.4; return [[1, -1 + k], [1 - k, 1], [-1, 1 - k], [-1 + k, -1]][floor(n / 5)];
};

const TURN = { 5: 1, 10: 2 }, bend = (p) => { const w = floor(p / 20), n = node(p); return w === 0 ? TURN[n] || 0 : w === 1 && n === 22 ? 3 : w; }; // 꺾이는 자리에 멈춰 있던 말은 지름길로 들어선다
export const rest = (p) => (p === DONE ? 0 : p < 0 ? 21 : WAYS[bend(p)].length - (p % 20)); // 나기까지 남은 칸
export function path(p, n) { // 말이 밟고 지나는 자리들. 마지막이 멈추는 자리이고, 움직일 수 없으면 비어 있다. 참먹이에 딱 멈추면 아직 난 것이 아니고 한 칸이라도 더 가야 난다
  if (n < 0) return p < 0 ? [] : [p % 20 ? p - 1 : WAYS[0].length - 1]; const w = p < 0 ? 0 : bend(p), o = []; let i = p < 0 ? -1 : p % 20;
  while (n-- > 0) { if (++i >= WAYS[w].length) { o.push(DONE); break; } o.push(w * 20 + i); } return o;
}
export function cast(rnd) { // 윷가락 넷. 1이면 배(납작한 쪽)가 위. 첫 가락에 표시가 있어서 그것만 배가 나오면 백도
  const b = [0, 1, 2, 3].map(() => +(rnd() < 0.55)), n = b[0] + b[1] + b[2] + b[3]; return [b, n === 1 && b[0] ? -1 : n || 5];
}
export function picks({ men, team, q }) { // 지금 고를 수 있는 것들 [몇 번째 윷, 말, 지나는 자리들]. 업힌 말과 아직 안 나온 말은 하나로 친다
  const o = [], my = men[team]; q.forEach((n, j) => { if (q.indexOf(n) === j) my.forEach((p, i) => { if (p === DONE || my.indexOf(p) < i) return; const w = path(p, n); if (w.length) o.push([j, i, w]); }); }); return o;
}
export function effect({ men, team }, [, i, way]) { // 그렇게 두면 생기는 일: 함께 가는 말, 잡히는 말, 먼저 있던 우리 말을 업는지, 나는지
  const my = men[team], p = my[i], to = way.at(-1), n = node(to === DONE ? HOME : to), go = my.flatMap((v, k) => (k === i || (out(p) && v === p) ? [k] : [])), at = (l) => l.flatMap((v, k) => (out(v) && node(v) === n ? [k] : [])); return { go, foes: at(men[1 - team]), up: at(my).filter((k) => !go.includes(k)), done: to === DONE };
}
export function best(s, rnd = () => 0.5) { // 양이 고르는 수. 잡기, 나기, 업기, 지름길 차례로 좋아한다
  let top = -99, pick; for (const o of picks(s)) { const e = effect(s, o), v = e.foes.length * 14 + e.done * 9 + e.up.length * 5 + (rest(s.men[s.team][o[1]]) - rest(o[2].at(-1))) * e.go.length + rnd(); if (v > top) { top = v; pick = o; } } return pick;
}

// 한 장면이 화면에서 걸리는 시간(ms). 서버는 이만큼 기다렸다가 다음 차례를 넘긴다
export const lasts = ([k, , , way, foes]) => (k === 's' ? 900 : k === 't' ? 2400 : k === 'm' ? 420 + way.length * 270 + (foes.length ? 800 : 0) : 0);

// 판 하나. tell(장면)으로 바뀔 때마다 알리고, due가 되면 tick을 불러 준다. demo면 사람이 없어도 양끼리 둔다
//   장면 { k 차례 번호, seat 앉은 사람 [번호, 이름], team·by 던질 편과 자리(-1이면 양), ph 0 던지기 1 옮기기 2 끝남, q 아직 안 쓴 윷, men 편마다 말의 자리, left 남은 시간(ms), ev 방금 있었던 일 }
//   ev ['s'] 새 판 / ['t', 편, 자리, 윷가락, 나온 것, 움직일 말이 없는지] / ['m', 편, 함께 간 말, [떠난 자리, …밟은 자리], 잡힌 말, 업었는지] / ['j', 자리] 앉음 / ['l', 자리] 일어남
export class Yut {
  constructor(tell, { rnd = Math.random, demo = false } = {}) { Object.assign(this, { tell, rnd, demo, k: 0, seat: Array(SEATS).fill(0), miss: [], last: [-1, -1], men: [], q: [], team: 0, by: -1, ph: 0, bonus: 0, due: Infinity, free: 0, ev: ['s'] }); }
  get people() { return this.seat.filter(Boolean).length; }
  view(now) { const { k, seat, team, by, ph, q, men, ev, due } = this; return structuredClone({ k, seat, team, by, ph, q, men, ev, left: due < Infinity ? max(0, due - now) : 0 }); }
  put(now, ev, keep) {
    this.k++; this.ev = ev; if (!keep) { const t = (this.free = max(now, this.free) + lasts(ev)), one = this.ph === 1 && picks(this).length === 1; this.due = t + (this.ph === 2 ? 8000 : one ? 100 : this.by < 0 ? 500 + this.rnd() * 500 : this.people > 1 ? 15000 : 45000); } // 고를 것이 하나뿐이면 저절로 옮긴다
    if (!this.people && !this.demo) this.due = Infinity; this.tell(this.view(now));
  }
  find(id) { return this.seat.findIndex((q) => q && q[0] === id); }
  next(t) { const l = seq(0, SEATS - 1).filter((i) => i % 2 === t && this.seat[i]); return l.length ? (this.last[t] = l.find((i) => i > this.last[t]) ?? l[0]) : -1; } // 한 편에서는 앉은 차례대로 돌아가며 던진다
  start(now, t = +(this.rnd() < 0.5)) { Object.assign(this, { men: [0, 1].map(() => Array(DONG).fill(HOME)), q: [], bonus: 0, ph: 0, team: t, by: this.next(t) }); this.put(now, ['s']); }
  pass() { this.team = 1 - this.team; this.by = this.next(this.team); this.ph = 0; this.q = []; this.bonus = 0; }

  // 앉기: 사람이 적은 편의 빈자리로. 첫 사람이 앉으면 새 판이고, 두던 판이면 이어서 둔다
  sit(id, n, now) {
    if (this.find(id) >= 0) return; const free = (t) => seq(0, SEATS - 1).filter((i) => i % 2 === t && !this.seat[i]), a = free(0), b = free(1), i = (a.length >= b.length ? a : b)[0]; if (i === undefined) return;
    const first = !this.people; this.seat[i] = [id, n]; this.miss[i] = 0; if (first) this.start(now, i % 2); else this.put(now, ['j', i], true);
  }
  rise(id, now) { const i = this.find(id); if (i >= 0) this.empty(i, now); }
  empty(i, now) { this.seat[i] = 0; const turn = this.by === i; if (turn) this.by = this.next(this.team); this.put(now, ['l', i], !turn || this.ph === 2); } // 던질 차례에 일어나면 옆 사람이나 양이 이어서 던진다
  mine(id, ph, now) { const q = this.seat[this.by]; if (!q || q[0] !== id || this.ph !== ph || now < this.free - 500) return false; this.miss[this.by] = 0; return true; }
  toss(id, now) { if (this.mine(id, 0, now)) this.throw(now); }
  move(id, v, now) { const o = picks(this).find(([j, i]) => j * 10 + i === v); if (o && this.mine(id, 1, now)) this.step(o, now); }
  throw(now) {
    const { team, by } = this, [b, n] = cast(this.rnd); this.q.push(n); if (n < 4) this.ph = 1; const none = n < 4 && !picks(this).length; if (none) this.settle(); this.put(now, ['t', team, by, b, n, +none]); // 윷과 모는 한 번 더
  }
  step(o, now) {
    const { team, men } = this, my = men[team], from = my[o[1]], to = o[2].at(-1), e = effect(this, o); this.q.splice(o[0], 1); for (const k of [...e.go, ...e.up]) my[k] = to; for (const k of e.foes) men[1 - team][k] = HOME; if (e.foes.length) this.bonus++; // 잡으면 한 번 더
    if (my.every((p) => p === DONE)) this.ph = 2; else this.settle(); this.put(now, ['m', team, e.go, [from, ...o[2]], e.foes, +(e.up.length > 0)]);
  }
  settle() { if (picks(this).length) this.ph = 1; else if (this.bonus) { this.bonus--; this.q = []; this.ph = 0; } else this.pass(); }
  tick(now) {
    if (now < this.due) return; if (this.ph === 2) return this.start(now, 1 - this.team); const o = this.ph === 1 && picks(this);
    if (this.by >= 0 && !this.demo && (!o || o.length > 1) && (this.miss[this.by] = (this.miss[this.by] || 0) + 1) > 1) return this.empty(this.by, now); // 두 번 잇달아 자리를 비우면 일으켜 세운다. 혼자 둘 때는 기다리는 사람이 없으니 대신 던져 주기만 한다
    if (o) this.step(best(this, this.rnd), now); else this.throw(now);
  }
}
// 앱이 보낸 글 한 줄 [하는 일, 값]: 1 앉기, 2 일어나기, 3 던지기, 4 옮기기(몇 번째 윷 × 10 + 말). 아니면 null
export const call = (raw) => { const m = typeof raw === 'string' && /^\[([1-4]),(\d{1,2})\]$/.exec(raw); return m ? [+m[1], +m[2]] : null; };
export const act = (g, id, n, [k, v], now) => (k === 1 ? g.sit(id, n, now) : k === 2 ? g.rise(id, now) : k === 3 ? g.toss(id, now) : g.move(id, v, now));

// ── 자리 (seol.js의 yard: [오른쪽으로, 길 쪽으로] m) ──
export const BOARD = 5.35, HALF = 1.14, TOSS = 7.65, MAT = [2.1, 3.7, 8.6]; // 말판 가운데, 말판 가운데에서 모서리까지, 윷이 떨어지는 곳, 멍석의 반폭과 앞뒤 끝
export const CAPS = [[0.4, 9.3], [-0.4, 9.3]]; // 편마다 앉아 있는 양
const ROW = [[1.06, 9.2], [1.66, 8.98], [1.36, 9.86], [1.98, 9.62]]; export const place = (i) => { const [x, z] = ROW[i >> 1]; return [i % 2 ? -x : x, z]; };
export const SAY = {
  call: ['윷놀이 한 판 어때요?', '빈 방석에 앉아 보세요!', '같이 던져요!', '우리 편이 되어 주세요!'],
  '-1': '앗, 백도!', 1: '도!', 2: '개!', 3: '걸!', 4: '윷이요!', 5: '모 나왔다!', none: '움직일 말이 없어요', hit: '잡았다!', up: '업고 가자!', done: '한 동 났다!', win: '우리가 이겼다!',
};
