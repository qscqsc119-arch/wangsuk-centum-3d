// 인기 옵션: 이웃이 고른 유상·무상옵션을 타입마다 숫자로만 센다. 누가 무엇을 골랐는지는 어디에도 남지 않는다
// 앱은 고른 옵션이 바뀔 때 "전에 센 것|지금 것"을 보내고(글은 options.js의 pack), 서버는 앞의 것을 빼고 뒤의 것을 더한다. 그래서 한 기기는 늘 한 번만 센다
import { BASE, OPTIONS, TYPES, unpack } from './options.js';

export const NEED = 5; // 타입마다 이만큼 모여야 비율을 보여 준다. 적으면 한 사람이 고른 것이 그대로 드러난다
const SENT = OPTIONS.filter((o) => o.cat !== 'show'), names = (text) => { const q = unpack(text); return q ? [q.type, ...SENT.filter((o) => q.opt[o.id] !== BASE[o.id]).map((o) => `${q.type}:${o.id}:${q.opt[o.id]}`)] : null; };
// 받은 글 → [[이름, 더할 수]]. 규칙에 맞지 않거나 바뀐 것이 없으면 빈 배열
export function swap(raw) {
  if (typeof raw !== 'string' || raw.length > 400) return []; const q = raw.split('|'), now = q.length === 2 && names(q[1]), was = q[0] ? names(q[0]) : []; if (!now || !was) return [];
  return [...now.filter((k) => !was.includes(k)).map((k) => [k, 1]), ...was.filter((k) => !now.includes(k)).map((k) => [k, -1])];
}
// 센 숫자들 → 앱에 보내는 것 { 타입: { n 기기 수, c { '옵션:값': 수 } } }. 아직 적게 모인 타입은 n만 보낸다
export const face = (all) => Object.fromEntries(TYPES.map((t) => { const n = Math.max(0, all[t] || 0); return [t, { n, c: n < NEED ? {} : Object.fromEntries(Object.entries(all).filter(([k, v]) => k.startsWith(`${t}:`) && v > 0).map(([k, v]) => [k.slice(2), Math.min(v, n)])) }]; }));
// 보여 줄 순위: 옵션마다 기본에서 바꾼 비율 on과 고른 값들 [값, 이름, 비율]. 많이 고른 것부터. free는 돈이 들지 않아 따로 보여 줄 것
export function rank({ n, c }, type) {
  return SENT.map((o) => {
    const at = (v) => c[`${o.id}:${v}`] || 0, all = o.list ? o.list.filter((q) => q[0] !== BASE[o.id] && !(Array.isArray(q[3]) && q[3][TYPES.indexOf(type)] === null)) : [[true, o.name]], sum = all.reduce((a, q) => a + at(q[0]), 0), free = o.list?.every((q) => q[3] === '무상');
    return { o, free, on: Math.min(1, sum / n), list: all.map((q) => [q[0], q[1], at(q[0]) / n]).filter((q) => q[2] > 0).sort((a, b) => b[2] - a[2]), none: !o.list && o.cost[TYPES.indexOf(type)] === null };
  }).filter((q) => !q.none).sort((a, b) => b.on - a.on);
}
