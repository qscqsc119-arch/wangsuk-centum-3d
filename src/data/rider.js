// 배달 놀이의 규칙: 요금과 이번 달 순위. 앱과 서버(server/worker.js)가 함께 쓰니 무거운 것은 불러오지 않는다. 요금은 모두 [연출]
import { kst } from './tally.js';

const { max, min, round, floor } = Math;
// ── 배달 놀이 ── 돈은 100원 단위로 센다
export const RIDE = 7.6, FAST = 12.5, LIMIT = 30 / 3.6 + 0.3, FINE = 30; // 오토바이의 빠르기와 가속했을 때(m/s), 단속에 걸리는 빠르기(시속 30km를 넘겼을 때), 벌금(100원 단위)
export const FEE = { base: 38, per: 9, tip: 25, combo: 3, most: 5, top: 120 }; // 기본, 길 100m마다, 서둘렀을 때 가장 많은 덤, 잇달아 배달할 때마다, 그 상한 횟수, 한 번에 벌 수 있는 상한
export const time = (d) => 16 + d / (RIDE * 0.52); // 덤이 남아 있는 시간(초). 헤매도 되게 넉넉히 잡는다
export const fee = (d) => FEE.base + round((d / 100) * FEE.per);
export const pay = ({ d, left, combo, hurt, fine = 0 }) => { const base = fee(d), tip = round(FEE.tip * max(0, min(1, left))), more = min(FEE.most, combo) * FEE.combo; return { base, tip, more, fine, sum: max(1, min(FEE.top, max(1, floor((base + tip + more) * (hurt ? 0.5 : 1)))) - fine) }; }; // left: 남은 시간의 비율, hurt: 오는 길에 차에 치였는지, fine: 과속 벌금. 다 물어도 100원은 남긴다
export const cash = (n) => `${(n * 100).toLocaleString('ko-KR')}원`;

// ── 이번 달 순위 ── 서버(server/worker.js)에는 달마다 [임의의 번호, 이름 번호, 번 돈, 배달 횟수]만 남는다. 달이 바뀌면 지난달 1등만 두고 지운다
export const SHOW = 10, WAIT = 9000, CROWD = 3000; // 순위표에 보이는 사람, 한 사람이 다음 배달을 알릴 수 있는 간격(ms), 한 달에 받는 사람 수
export const month = (t = Date.now()) => kst(t).slice(0, 7);
// 앱이 보낸 글 ["p", 번 돈, 번호] → { v, k }. 0원은 순위만 묻는 것. 규칙에 맞지 않으면 null
export const earn = (raw) => { const m = typeof raw === 'string' && /^\["p",(\d{1,3}),(\d{1,10})\]$/.exec(raw); return m && +m[1] <= FEE.top ? { v: +m[1], k: +m[2] } : null; };
