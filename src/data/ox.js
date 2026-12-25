// 중앙 광장 OX 퀴즈의 여는 때, 문제, 자리, 시간표. 다시 열 때는 START와 QUIZ만 바꾼다
// 진행은 시계로만 정해서 접속한 사람 모두 같은 때 같은 문제를 본다(서버가 따로 하는 일은 없다)
export const START = Date.parse('2026-12-25T23:30:00+09:00'), WHEN = '밤 11시 30분';
// [맞는지, 문제, 풀이]. 단지 문제의 답은 scripts/check.mjs가 facts.json과 맞는지 확인한다
export const QUIZ = [
  ['O', '우리 단지는 모두 4개 동이에요.', '1701동부터 1704동까지 4개 동!'],
  ['X', '낙타 혹 안에는 물이 들어 있어요.', '물이 아니라 지방이에요.'],
  ['X', '우리 단지에서 가장 높은 층은 30층이에요.', '가장 높은 층은 29층!'],
  ['O', '문어는 심장이 세 개예요.', '아가미에 두 개, 온몸으로 보내는 심장이 하나!'],
  ['O', '29층 스카이라운지는 1702동에 있어요.', '메뉴에서 바로 가 볼 수 있어요.'],
  ['X', '북극에 가면 야생 펭귄을 볼 수 있어요.', '펭귄은 남쪽에 살아요. 북극에는 북극곰!'],
  ['X', '59B 타입이 59C 타입보다 세대수가 많아요.', '59B는 63세대, 59C는 75세대!'],
  ['O', '고양이는 단맛을 못 느껴요.', '혀에 단맛을 느끼는 곳이 없어요.'],
  ['X', '금붕어는 3초가 지나면 다 잊어버려요.', '몇 달 전 일도 기억해요.'],
  ['O', '빨간 코 루돌프는 1939년 그림책에 처음 나왔어요.', '여든 살이 훌쩍 넘었어요!'],
].map(([a, q, why]) => ({ a, q, why }));

// 자리: 트리 남서쪽의 빈 바닥. 북쪽을 볼 때 왼쪽이 O, 오른쪽이 X (가운데 줄의 x, 가운데 z, 한쪽의 폭, 앞뒤 절반 길이)
export const COURT = { x: -17, z: 16.2, w: 8.8, d: 4.2 };
export const side = (x, z) => (Math.abs(x - COURT.x) <= COURT.w + 1 && Math.abs(z - COURT.z) <= COURT.d + 1.4 ? (x < COURT.x ? 'O' : 'X') : null); // 칸을 조금 벗어나도 쳐 준다
export const near = (x, z) => Math.abs(x - COURT.x) <= COURT.w + 7 && Math.abs(z - COURT.z) <= COURT.d + 7;

// 시간표(초): 한 시간 전부터 알리고, 규칙을 알려 준 뒤 한 문제마다 고르기 → 멈춤(모두의 자리가 서로에게 닿는 시간) → 정답
export const LEAD = 3600, INTRO = 12, ASK = 13, LOCK = 1.3, SHOW = 5.7, END = 150, TURN = ASK + LOCK + SHOW;
export function phase(now, at = START) {
  const t = (now - at) / 1000, u = t - INTRO, k = Math.floor(u / TURN), v = u - k * TURN, over = u - QUIZ.length * TURN;
  if (t < -LEAD || over >= END) return null; if (t < 0) return { ph: 'wait', k: -1, left: -t }; if (u < 0) return { ph: 'intro', k: -1, left: -u }; if (over >= 0) return { ph: 'end', k: QUIZ.length, left: END - over };
  return v < ASK ? { ph: 'ask', k, left: ASK - v } : v < ASK + LOCK ? { ph: 'lock', k, left: 0 } : { ph: 'show', k, left: TURN - v };
}
