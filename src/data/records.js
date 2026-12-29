// 게임 기록판: 겨루는 게임과 순위 규칙. 앱(play/records.js, Records.jsx)과 서버(server/worker.js)가 같이 쓴다
// 순위는 월요일(한국 시각)마다 새로 시작한다. 서버에는 이번 주 게임마다 다섯 줄과 지난주 1등만 남고, 한 줄은 [자동으로 붙은 이름 번호, 기록, 그 줄을 찾는 임의의 번호]뿐이다. 임의의 번호는 게임마다 주마다 새로 뽑고 남에게 보내지 않는다. 이름이 들어올 때마다 바뀌어서, 같은 사람이 기록을 고쳤는지 이름으로는 알 수 없다
import { kst } from './tally.js';

const times = (n) => `${n}회`, shots = (n) => `${n}타`, metres = (n) => `${n}m`;
// low: 적을수록 좋은 게임, range: 받아 주는 기록의 범위, keep: 이 기기에 남는 최고 기록 [저장한 곳, 이름], go: [빠른 이동으로 갈 곳, 그곳에서 누르는 단추], left: 1등까지 남은 만큼
export const GAMES = [
  { id: 'run', at: '헬스장', name: '러닝머신', say: (n) => `${n * 10}m`, range: [5, 999], keep: ['gym', 'run'], go: ['gym', '러닝머신 달리기'], tip: '박자에 맞춰 오래 달리기' },
  { id: 'lift', at: '헬스장', name: '역기', say: times, range: [5, 999], keep: ['gym', 'lift'], go: ['gym', '역기 들기'], tip: '박자에 맞춰 많이 들기' },
  { id: 'gx', at: '헬스장', name: '체조', say: times, range: [5, 999], keep: ['gym', 'gx'], go: ['gym', '체조 따라 하기'], tip: '박자에 맞춰 많이 하기' },
  { id: 'aero', at: '헬스장', name: '에어로빅', say: (n) => `${n}동작`, range: [5, 999], keep: ['gym', 'aero'], go: ['gym', '에어로빅 하기'], tip: '방향까지 맞춰 많이 하기' },
  { id: 'golf', at: '골프', name: '스크린골프', say: shots, low: true, range: [3, 24], keep: ['golf', 'best'], go: ['golf', '스크린골프 치기'], tip: '세 홀을 적은 타수로' },
  { id: 'far', at: '골프', name: '스크린골프 장타', say: metres, range: [1, 400], keep: ['golf', 'far'], go: ['golf', '스크린골프 치기'], tip: '세 홀을 끝내면 가장 먼 티샷을 재요' },
  { id: 'range', at: '골프', name: '골프연습장', say: (n) => `${n}점`, range: [1, 100], keep: ['range', 'range'], go: ['range', '골프 연습하기'], tip: '공 10개로 표적 맞히기' },
  { id: 'putt', at: '골프', name: '퍼팅', say: shots, low: true, range: [3, 21], keep: ['range', 'putt'], go: ['range', '퍼팅하기'], tip: '컵 세 개를 적은 타수로' },
  { id: 'swing', at: '놀이터', name: '그네', say: (n) => `${n}번`, range: [3, 999], keep: ['play', 'swings'], go: ['play', '그네 타기'], tip: '딱 맞춰서 연속으로 구르기' },
  { id: 'saw', at: '놀이터', name: '시소', say: (n) => `${n}번`, range: [3, 999], keep: ['play', 'saws'], go: ['play', '시소 타기'], tip: '딱 맞춰서 연속으로 구르기' },
];
export const GAME = Object.fromEntries(GAMES.map((g) => [g.id, g])), TOP = 5;
export const week = (t = Date.now()) => kst(t - ((new Date(t + 324e5).getUTCDay() + 6) % 7) * 864e5); // 그 주 월요일의 한국 날짜
export const beats = (g, a, b) => (g.low ? a < b : a > b);
export const rank = (g, list, v) => 1 + list.filter((q) => !beats(g, v, q[1])).length; // 같은 기록이면 먼저 세운 사람이 위
// 기록 [이름, 값, 번호]를 순위에 넣은 새 목록. 다섯 등 안에 못 들면 null. 번호가 같은 줄은 같은 사람의 것이라, 더 나을 때만 그 줄을 바꾼다
export const enter = (g, list, q) => {
  const was = list.find((w) => w[2] === q[2]), rest = list.filter((w) => w !== was), r = rank(g, rest, q[1]); if ((was && !beats(g, q[1], was[1])) || r > TOP) return null;
  return [...rest.slice(0, r - 1), q, ...rest.slice(r - 1)].slice(0, TOP);
};
// 앱이 보낸 글 ["r", 게임, 기록, 번호] → { g, v, k }. 규칙에 맞지 않으면 null
// ponytail: 기록은 보낸 대로 믿고 범위만 본다. 누가 꾸며 보내면 그 주 순위에 남았다가 월요일에 사라진다. 장난이 잦아지면 한 판에 걸린 시간도 서버에서 잰다
export const feat = (raw) => {
  const m = typeof raw === 'string' && /^\["r","([a-z]{2,5})",(\d{1,3}),(\d{1,10})\]$/.exec(raw), g = m && Object.hasOwn(GAME, m[1]) && GAME[m[1]], v = g && +m[2]; return g && v >= g.range[0] && v <= g.range[1] ? { g, v, k: +m[3] } : null;
};
// 1등까지 남은 만큼. 같은 기록으로는 앞지르지 못하니 하나 더 센다
export const gapTo = (g, mine, top) => { const d = Math.abs(top - mine) + 1; return g.id === 'run' ? `${d * 10}m` : g.id === 'far' ? `${d}m` : g.id === 'range' ? `${d}점` : g.low ? `${d}타` : `${d}번`; };
