// 무인 원두커피의 순서와 재료. 화면이나 3D를 모른다 (화면은 play/cafe.js, 기계와 잔은 world/cafe.js, 순서 검사는 scripts/check.mjs)
export const MENU = { espresso: ['에스프레소'], americano: ['아메리카노', 'water'], latte: ['카페라테', 'milk'] }; // [이름, 원두커피에 더 넣는 것]
export const STEP = { cup: 0.8, grind: 2.4, brew: 3.6, ice: 2.3, water: 2.4, milk: 2.8, take: 0 }; // 단계마다 걸리는 시간(초)
export const LEAD = 0.2; // 얼음·물·우유는 잔을 옮기는 처음 1/5 동안에는 안 나온다
export const CUBES = 6;
export const want = (kind, ice) => { const add = MENU[kind][1], cold = ice && !!add; return { bean: 18, shot: 36, ice: cold ? CUBES : 0, water: add === 'water' ? (cold ? 110 : 190) : 0, milk: add === 'milk' ? (cold ? 120 : 170) : 0 }; }; // 원두 g, 커피·물·우유 ml, 얼음 개수
export const plan = (kind, ice) => { const w = want(kind, ice); return ['cup', 'grind', 'brew', ...['ice', 'water', 'milk'].filter((k) => w[k]), 'take']; };
export const title = (kind, ice) => `${ice && MENU[kind][1] ? '아이스 ' : ''}${MENU[kind][0]}`;

export const order = (kind = 'americano', ice = false) => ({ kind, ice, i: 0, t: 0, on: false, push: 0, in: { bean: 0, shot: 0, ice: 0, water: 0, milk: 0 } });
export const now = (q) => plan(q.kind, q.ice)[q.i];
export const pick = (q, p) => { if (!q.i && !q.on) Object.assign(q, p); }; // 메뉴는 잔을 놓기 전까지만 바꾼다
export function press(q) { const k = now(q); if (k === 'take') return true; if (k === 'grind') q.push = Math.max(q.push, 0.5); q.on = true; } // 다 됐을 때 누르면 true(잔을 든다). 원두는 톡톡 눌러도 0.5초씩은 갈린다
export function tick(q, dt, hold) { // 한 단계가 끝나면 그 이름을 돌려준다
  if (!q.on) return; const k = now(q); if (k === 'grind') { if (!hold && q.push <= 0) return; q.push -= dt; }
  q.t = Math.min(STEP[k], q.t + dt); const p = q.t / STEP[k], w = want(q.kind, q.ice), part = Math.max(0, (p - LEAD) / (1 - LEAD));
  if (k === 'grind') q.in.bean = w.bean * p; else if (k === 'brew') q.in.shot = w.shot * p; else if (k !== 'cup') q.in[k] = w[k] * part;
  if (p >= 1) { q.i++; q.t = q.push = 0; q.on = false; return k; }
}
// 든 잔: 몇 모금으로 나눠 마신다
export const held = (kind) => { const all = kind === 'espresso' ? 2 : 5; return { all, n: all, left: 1 }; };
export const drink = (c) => { if (!c.n) return false; c.left = --c.n / c.all; return true; };
