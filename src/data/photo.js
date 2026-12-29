// 단체 사진의 자리와 구도, 적는 글 [연출]. 자리는 [트리에서 떨어진 거리, 길에서 옆으로 벗어난 거리](tree.js의 at). 찍는 일은 play/photo.js
import { TREE, at } from './tree.js';

const { max, min, abs, atan, cos, sin, hypot } = Math;
export const CARD = [1080, 1350], VIEW = [1008, 1164], RATIO = VIEW[0] / VIEW[1]; // 사진 한 장, 그 안에서 흰 테두리를 뺀 그림(화소)
const row = (r, ...q) => q.flatMap((s) => (s ? [[r, s], [r, -s]] : [[r, 0]])), ROWS = [row(17.2, 0.5, 1.5, 2.5), row(18.2, 0, 1, 2), row(16.2, 0, 1), row(19.1, 0.5, 1.5, 2.5)];
export const SPOTS = ROWS.flat(); // 뒷줄, 앞줄, 맨 뒷줄, 맨 앞줄. 줄마다 반 칸씩 어긋나서 앞사람 사이로 얼굴이 보인다
const order = (...k) => k.flatMap((i) => ROWS[i].map((q) => SPOTS.indexOf(q))), TALL = order(0, 2, 1, 3), SMALL = order(1, 3, 0, 2);
export const seat = (busy, small) => (small ? SMALL : TALL).find((i) => !busy.has(i)); // 빈자리를 가운데부터. 키가 작으면 앞줄에 세운다. 다 찼으면 undefined
export const which = (x, z) => SPOTS.findIndex((q) => { const [u, v] = at(...q); return hypot(u - x, v - z) < 0.45; }); // 그 자리의 번호. 없으면 -1

// 모인 사람이 모두 들어오는 구도. men: [거리, 옆, 키]들, far: 트리 꼭대기까지, sky: 올려다보는 각도를 직접 정할 때(불꽃놀이는 몸을 낮춰 하늘 높이까지 담는다). r·s·y 카메라 자리, pitch 고개, fov 세로 시야각(라디안)
export function frame(men, far, sky) {
  const R = men.map((q) => q[0]), Q = men.map((q) => q[1]), h = max(...men.map((q) => q[2])), s = (min(...Q) + max(...Q)) / 2, w = max(...Q) - s + 0.55, front = max(...R), r = front + (far ? 5.6 : max(4.2, w * 1.9)), y = far ? (sky > 1 ? 0.7 : 1.45) : min(1.35, max(0.5, h * 0.78));
  const up = far ? sky ?? atan((TREE.star + TREE.ray + 0.9 - y) / r) : atan((h * 1.22 + 0.12 - y) / (r - min(...R))), down = atan((y + (far ? 0.32 : 0.14)) / (r - front));
  let half = (up + down) / 2, pitch; for (let i = 0; i < 4; i++) { pitch = half - down; half = max((up + down) / 2, ...men.map((q) => atan((abs(q[1] - s) + 0.55) / ((r - q[0]) * cos(pitch) - y * sin(pitch)) / RATIO))); } // 발끝을 아래에 맞추고 남는 자리는 위로 돌린다. 올려다보면 발 쪽이 가까워져서 폭이 더 든다
  return { r, s, y, pitch: half - down, fov: 2 * half };
}
export const finder = (w, h, { l = 0, r = 0, t = 0, b = 0 }) => min(h - t - b - 16, (w - l - r - 16) / RATIO); // 화면에서 사진에 담기는 네모의 높이(photo.css의 .finder와 같게)
export function wish(d = new Date()) { const m = d.getMonth(), t = d.getDate(), y = d.getFullYear(); return m === 11 && t > 14 && t < 26 ? '메리 크리스마스!' : m === 11 && t > 25 ? `${y + 1} 새해 복 많이 받으세요!` : m === 0 || (m === 1 && t < 22) ? `${y} 새해 복 많이 받으세요!` : '이웃과 함께 찰칵!'; }
