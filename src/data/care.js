// 동별 유의사항: 입주자모집공고문 46~49쪽에서 동이나 호 라인을 짚어 적은 것만 우리 말로 줄였다. 자리는 단지배치도에서 읽은 것이고, near는 공고문에 "앞쪽"처럼만 적혀 있어 어림한 자리
// { id, name 이름표, text 설명, dongs 그 내용이 나오는 동, at [x, z], y 이름표 높이, page 공고문 쪽수, near }
import * as D from './site.js';

const mid = (p) => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length], by = (dong, line, z) => { const u = D.unitInfo(dong, line), [x] = mid(D.unitOutline(u.type, u.place)); return D.toWorld(u.wing, x, z); }, spot = ([x, z]) => [x, z];
export const CARE = [
  { id: 'shops', name: '상가와 상가 주차장', text: '바로 앞이 상가예요. 업종에 따라 냄새나 소리가 나고, 실외기 소리와 진동이 있을 수 있어요. 일부 저층은 시야에도 걸려요.', dongs: ['1701'], at: mid(D.SHOPS), y: 9, page: '47·49' },
  { id: 'bin1', name: '상가용 재활용품 보관소', text: '1701동과 상가 사이에 있어요. 가까운 저층은 냄새가 나거나 눈에 거슬릴 수 있어요.', dongs: ['1701'], at: spot(D.RECYCLE[2]), y: 5, page: '47·48' },
  { id: 'gate', name: '정문과 경비실', text: '차가 드나드는 정문과 문주가 앞쪽에 있어서 저층은 소리와 시선이 신경 쓰일 수 있어요.', dongs: ['1701'], at: [(D.GATE.x0 + D.GATE.x1) / 2, (D.GATE.z0 + D.GATE.z1) / 2], y: 9, page: '49' },
  { id: 'kids', name: '키즈스테이션과 승하차 구역', text: '4호 라인 옆벽에 붙어 있어요. 차가 서고 떠나는 소리와 진동, 냄새가 전해질 수 있어요.', dongs: ['1701'], at: mid(D.KIDS_STATION), y: 7, page: '47·49' },
  { id: 'ramp', name: '지하주차장 입구', text: '차가 드나드는 소리와 경보음이 들릴 수 있어요. 1701동과 1704동 사이에 있어요.', dongs: ['1701', '1704'], at: [D.RAMP.x, D.RAMP.z], y: 6, page: '49' },
  { id: 'sunken', name: '선큰과 주민운동시설', text: '지하 커뮤니티로 내려가는 계단 마당이에요. 가까운 저층은 소리와 시선이 신경 쓰일 수 있어요. 1702동 지하 1층 옆에는 피트니스센터와 골프연습장도 있어요.', dongs: ['1701', '1702'], at: D.SUNKEN.c, y: 6, page: '47·48' },
  { id: 'bin2', name: '재활용품 보관소', text: '1701동과 1702동 사이에 있어요. 수거차가 들어올 때 소리와 먼지가 날 수 있어요.', dongs: ['1701', '1702'], at: spot(D.RECYCLE[3]), y: 5, page: '48·49' },
  { id: 'grow', name: '1층 공동육아방과 관리사무소', text: '1호 라인 1층은 공동육아방, 3호 라인 1층은 관리사무소예요. 가까운 집은 소리와 진동이 전해질 수 있어요.', dongs: ['1701'], at: mid(D.GROWING), y: 7, page: '47·49' },
  { id: 'lift', name: '바깥 엘리베이터와 계단', text: '지하로 내려가는 바깥 계단실과 엘리베이터가 1·2호 라인 앞에 생길 예정이에요. 일부 저층은 햇빛과 시야가 가릴 수 있어요.', dongs: ['1702'], at: by('1702', 2, 7), y: 8, page: '46·48·49', near: true },
  { id: 'tot', name: '유아놀이터', text: '1·2호 라인 앞에 있어요. 아이들 노는 소리가 들릴 수 있어요.', dongs: ['1702'], at: D.TODDLER.c, y: 6, page: '48·49' },
  { id: 'club', name: '1층 어린이집', text: '1·2호 라인 1층이에요. 옥상과 바깥벽에 큰 실외기가 여러 대 놓여서 소리와 진동이 있을 수 있어요.', dongs: ['1702'], at: mid(D.KIDS_CLUB), y: 8, page: '47·49' },
  { id: 'old', name: '1층 경로당', text: '5호 라인 1층이에요. 가까운 집은 소리와 진동이 전해질 수 있어요.', dongs: ['1702'], at: by('1702', 5, 1.5), y: 7, page: '47·49' },
  { id: 'sky', name: '29층 스카이라운지', text: '1·2호 라인 맨 위층이에요. 바로 아래 집은 사람과 장비 소리가 전해질 수 있어요.', dongs: ['1702'], at: by('1702', 2, -5), y: D.floorY('1702', 29) + 5, page: '47' },
  { id: 'bin3', name: '재활용품 보관소와 환기구', text: '1703동 앞에 있어요. 수거차 소리와 먼지, 환기구 소리와 냄새가 있을 수 있어요.', dongs: ['1703'], at: spot(D.RECYCLE[0]), y: 5, page: '48·49' },
  { id: 'play', name: '어린이 놀이터', text: '1703동과 1704동 사이에 있어요. 아이들 노는 소리가 들릴 수 있어요.', dongs: ['1703', '1704'], at: D.PLAY.c, y: 6, page: '48·49' },
  { id: 'guest', name: '1층 게스트하우스와 주민카페', text: '2호 라인 1층이에요. 가까운 집은 소리와 냄새가 전해질 수 있어요.', dongs: ['1703'], at: by('1703', 2, 1), y: 7, page: '47·49' },
  { id: 'pil3', name: '1호 라인 필로티 쉼터', text: '1층 기둥 사이에 유아 놀이시설과 쉼터가 생길 예정이에요. 소리와 진동이 있을 수 있어요.', dongs: ['1703'], at: by('1703', 1, -19), y: 6, page: '47' },
  { id: 'bin4', name: '재활용품 보관소와 환기구', text: '1704동 뒤쪽에 있어요. 수거차 소리와 먼지, 환기구 소리와 냄새가 있을 수 있어요.', dongs: ['1704'], at: spot(D.RECYCLE[1]), y: 5, page: '48·49' },
  { id: 'gym', name: '주민운동시설', text: '1704동 뒤쪽 바깥 운동 공간이에요. 소리와 진동이 전해질 수 있어요.', dongs: ['1704'], at: mid(D.GYM), y: 6, page: '49' },
  { id: 'pil4', name: '2호 라인 필로티 쉼터', text: '1층 기둥 사이에 유아 놀이시설과 쉼터가 생길 예정이에요. 소리와 진동이 있을 수 있어요.', dongs: ['1704'], at: by('1704', 2, -6), y: 6, page: '47' },
  { id: 'pump', name: '지하 2층 펌프실과 저수조', text: '1704동 지하 2층 옆이에요. 소리가 전해질 수 있어요.', dongs: ['1704'], at: by('1704', 3, 3), y: 6, page: '48', near: true },
];
export const ALL = '어느 동이든 엘리베이터 옆집은 작동 소리와 진동이, 맨 아래층은 환기구 소리와 냄새가 있을 수 있어요.'; // 48쪽
export const careOf = (dong) => CARE.filter((q) => q.dongs.includes(dong));
