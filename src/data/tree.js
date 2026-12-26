// 중앙 광장 초대형 트리의 크기와 자리 [모두 연출]. 눈 오는 날에만 선다
import { LAWN } from './site.js';

export const TREE = { c: LAWN.c, top: 21.6, star: 23, ray: 1.9, reach: 6.5, fence: 7 }; // 맨 위 가지, 별 가운데 높이, 별에서 가장 긴 가시, 맨 아래 가지 길이, 울타리 반지름(m). 별 끝까지 24.9m
// 트리로 걸어가는 길: 둘레 소나무가 없어 트인 남서쪽. at(트리 가운데에서 떨어진 거리, 길에서 옆으로 벗어난 거리)
export const WAY = 2;
const A = WAY, ux = Math.cos(A), uz = Math.sin(A);
export const at = (r, side = 0) => [LAWN.c[0] + ux * r - uz * side, LAWN.c[1] + uz * r + ux * side];
export const FACE = Math.atan2(-ux, uz); // 이 길에서 트리를 바라보는 방향
export const ANGELS = [[9.7, 2.5], [12.2, 3.2], [16.2, 4.3]].flatMap(([r, q]) => [-1, 1].map((s) => [...at(r, s * q), s])); // 길 양쪽 나팔 부는 천사 조명 [x, z, 어느 쪽]
export const GIFTS = [[8.4, -5.6], [8.4, 5.6]].map(([r, s]) => at(r, s)); // 울타리 밖 큰 선물 더미
export const SNOWMAN = at(12.6, 7.9);
// 입주민을 맞는 미니 산타와 루돌프(world/santa.js)
export const RING = 7.95; // 썰매가 트리를 도는 길의 반지름: 울타리와 선물 더미 사이
export const HELLO = [-1.9, 1.9].map((s) => at(12.6, s)); // 길 양쪽에서 손을 흔드는 산타와 루돌프
export const DANCE = 1.75; // 눈사람 둘레를 돌며 춤추는 산타들의 반지름
export const POP = at(11.6, -6.6); // 산타가 튀어나오는 큰 선물 상자
export const SACKS = [[15.9, -2.5, 1], [15.9, 2.5, 1], [14.6, -7.6, 1.15], [13.8, 10.6, 1.1]].map(([r, s, k]) => [...at(r, s), k]); // 선물 꾸러미 [x, z, 크기]
const now = new Date(), dec = now.getMonth() === 11, WISH = dec && now.getDate() < 26 ? '메리 크리스마스!' : '새해 복 많이 받으세요!';
export const SAY = { side: '입주민 여러분 환영해요', hello: ['어서 오세요!', '입주민 여러분, 환영해요!', WISH, dec ? '따뜻한 연말 보내세요!' : '올해도 잘 부탁드려요!'], deer: ['반가워요!', '딸랑딸랑~', '썰매 보셨어요?'], ride: [WISH, '입주민 여러분, 환영해요!'], stop: '먼저 지나가세요!', pop: ['짜잔!', '깜짝 선물이에요!'], joy: '호호호! 반가워요!', pat: '헤헤, 간지러워요!', ouch: '아이코!', back: '받아라~!' };
export const PLAZA = ['중앙 광장', ...at(20.5), (FACE * 180) / Math.PI, 0.33]; // 눈 오는 날 빠른 이동으로 서는 자리: 별까지 한눈에 올려다보인다 [이름, x, z, 방향(도), 고개 각도]
