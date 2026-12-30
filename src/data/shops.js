// 단지 앞 상가 거리. 용지의 자리와 5층 이하라는 상한 [확인]은 data/around.js에 있다
// 건물과 가게는 모두 [연출]. 실제로 어떤 가게가 들어올지는 정해지지 않았다. 이름은 낱말 서른여섯 개에서 난수로 뽑아 업종에 붙였고(맛나족발은 의견을 받은 이름) 간판 그림은 AI로 만들었다. 실제 가게와는 상관없다
import { W25, SHOP, side, flare } from './station.js';
import { track, where } from './road.js';

const { atan2, hypot } = Math;
// id, 이름, 배달할 것, 간판 바탕색(assets/signs.webp에서 잰 색. 차양도 이 색), 서두를 까닭. 순서는 간판 그림의 칸 순서와 같다
export const SHOPS = [
  ['mart', '호호편의점', '간식 한 봉지', '#028d73', '늦기 전에'], ['chicken', '깨소금치킨', '갓 튀긴 치킨', '#fcc017', '식기 전에'], ['pizza', '엄지척피자', '피자 한 판', '#e22114', '식기 전에'], ['china', '복덩이반점', '짜장면 두 그릇', '#a5080f', '불기 전에'], ['snack', '바삭분식', '떡볶이와 튀김', '#f05f03', '식기 전에'],
  ['cafe', '보름달커피', '커피 두 잔', '#012556', '식기 전에'], ['burger', '새참버거', '햄버거 세트', '#39892d', '식기 전에'], ['sushi', '동글이초밥', '모둠 초밥', '#1b3560', '신선할 때'], ['pork', '맛나족발', '족발과 막국수', '#452006', '식기 전에'],
  ['bread', '솔방울제과점', '갓 구운 빵', '#fde9ca', '따끈할 때', '#a9713f'], ['soup', '포근국밥', '국밥 두 그릇', '#a43121', '식기 전에'], ['cutlet', '함박돈가스', '돈가스 정식', '#244e22', '식기 전에'], ['ice', '야무진아이스크림', '아이스크림 한 통', '#fe8ba3', '녹기 전에'],
  ['fruit', '반짝과일', '과일 바구니', '#89d428', '신선할 때', '#5fa31c'], ['flower', '다람쥐꽃집', '꽃다발', '#f2b3e5', '시들기 전에', '#b86aa8'], ['side', '모락모락반찬', '반찬 세트', '#fdc645', '저녁 먹기 전에', '#c98a1e'], ['wash', '알콩달콩세탁소', '다린 옷 한 벌', '#78cbfd', '구겨지기 전에', '#3f8fc4'],
].map(([id, name, what, col, soon, awn = col]) => ({ id, name, what, col, soon, awn }));
export const UP = ['소아과', '피아노 학원', '치과', '태권도', '미용실', '영어 학원', '안경점', '미술 학원', '약국', '한의원', '수학 학원', '필라테스', '동물병원', '서점', '문구점', '독서실']; // 위층 간판

// ── 자리: 25m 큰길 동쪽 보도에 앞면을 맞춘 네 채. 한 채에 가게 넷, 첫 채의 북쪽 면에 하나 더 ──
export const UNIT = 6.1, DEEP = 13.4, GF = 4.3, FLOOR = 3.1; // 가게 폭, 건물 깊이, 1층과 위층의 높이
const line = track(side(W25, (q) => SHOP * flare(q)).filter((q) => q[1] < 212).reverse()), GAP = 3, LEN = UNIT * 4;
export const BLOCKS = [4, 3, 5, 4].map((floors, i) => { const s = 3 + i * (LEN + GAP), a = where(line, s), b = where(line, s + LEN), n = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / n, (b[1] - a[1]) / n]; return { i, floors, o: [a[0], a[1]], u, r: atan2(u[1], u[0]), len: LEN, h: GF + (floors - 1) * FLOOR }; }); // o: 앞면의 북쪽 끝, u: 앞면을 따라 남쪽으로
export const toStreet = (b, a, v) => [b.o[0] + b.u[0] * a - b.u[1] * v, b.o[1] + b.u[1] * a + b.u[0] * v]; // 앞면을 따라 a, 길 쪽으로 v
SHOPS.forEach((q, i) => { const b = BLOCKS[i ? (i - 1) >> 2 : 0], a = ((i - 1) % 4 + 0.5) * UNIT; Object.assign(q, i ? { b, a, door: toStreet(b, a, 2.4) } : { b, a: -1, door: toStreet(b, -2.4, -DEEP * 0.72) }); }); // door: 음식을 받는 자리

// 가게 앞면을 따라 x(x0에서 x0+w까지), 길 쪽으로 z. 문은 x = d에 있다. at(x, z)는 세계 좌표, r은 x축이 향하는 각도
export const DOOR = 1.55; // 앞면 오른쪽 끝에서 문 가운데까지
export const frontOf = (q) => { const side = q.a < 0, x0 = side ? 0.3 : q.a - UNIT / 2, w = side ? 6.6 : UNIT; return { x0, w, d: x0 + w - DOOR, r: q.b.r + (side ? Math.PI / 2 : 0), at: side ? (x, z) => toStreet(q.b, -z, -DEEP + x) : (x, z) => toStreet(q.b, x, z) }; };

export const GLYPHS = UP.join('');
