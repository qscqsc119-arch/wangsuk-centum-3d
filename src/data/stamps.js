// 단지 한 바퀴 도장이 찍히는 자리. c·r은 단지 안 동그라미, dong은 그 동 1층 로비, area는 구역 이름
import * as D from './site.js';

const mid = (p) => [0, 1].map((i) => p.reduce((a, q) => a + q[i], 0) / p.length), G = D.GATE;
export const STAMPS = [
  { id: 'gate', name: '정문', c: [(G.x0 + G.x1) / 2, (G.z0 + G.z1) / 2], r: 8, hint: '단지 남쪽, 큰 문주 아래예요' },
  { id: 'lawn', name: '중앙 광장', c: D.LAWN.c, r: 22, hint: '네 동 한가운데에 있어요' },
  { id: 'cafe', name: '그린카페', c: D.CAFE.c, r: 7, hint: '중앙 광장 북동쪽에 있어요' },
  { id: 'play', name: '놀이터', c: D.PLAY.c, r: 13, hint: '단지 서쪽, 1703동 앞에 있어요' },
  { id: 'gym', name: '운동시설', c: mid(D.GYM), r: 8, hint: '1704동 뒤쪽 야외에 있어요' },
  { id: 'toddler', name: '유아놀이터', c: D.TODDLER.c, r: 6, hint: '단지 동쪽 끝에 있어요' },
  ...D.DONG_IDS.map((dong) => ({ id: dong, name: `${dong}동`, dong, hint: `${dong}동 1층 로비로 들어가 보세요` })),
  { id: 'club', name: '클럽더휴', area: 'club', hint: '선큰 계단으로 내려가면 있어요' },
  { id: 'sky', name: '라운지', area: 'sky', hint: '1702동 엘리베이터로 29층까지 올라가 보세요' },
];
// 지금 서 있는 곳에서 찍을 수 있는 도장
export const here = ({ area, x, z, dong, floor }) => STAMPS.filter((s) => (s.c ? area === 'site' && Math.hypot(x - s.c[0], z - s.c[1]) < s.r : s.dong ? area === 'hall' && dong === s.dong && floor === 1 : area === s.area)).map((s) => s.id);
