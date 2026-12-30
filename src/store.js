// 화면과 3D가 함께 쓰는 상태
import { useSyncExternalStore } from 'react';
import { tidy, TYPES, unpack } from './data/options.js';

const now = new Date(), xmas = now.getMonth() === 11 && now.getDate() > 14 && now.getDate() < 29; // 12월 15~28일에는 트리가 선 눈 오는 단지로, 29일부터는 새해 광장으로 시작한다
const KEY = 'wangsuk-opt', kept = (() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } })(), type = TYPES.includes(kept?.t) ? kept.t : 'A'; // 이 기기에 저장해 둔 인테리어 옵션 { t: 타입, 옵션들 }
// 같이 걷기: 서버 주소 없이 지으면 통째로 숨는다. st는 wait 연결 중, on 이어짐, full 자리 없음, alone 연결 안 됨
const net = { st: 'wait', n: 0, name: '', say: 0, hid: false, chat: false, ear: 0, shut: 0, log: [], fresh: 0, last: null };
let s = {
  ready: false, load: 0, loadText: '단지를 짓는 중', fail: '', lost: false, screen: 'start', fade: false, notice: false, how: false, help: false, tab: 'go', panel: matchMedia('(min-width: 900px)').matches && !matchMedia('(pointer: coarse)').matches, map: true,
  char: 'man', time: 'day', snow: xmas, view: 'walk', fp: false, sound: true, thumbs: {},
  sel: { dong: '1703', floor: 12, type, line: { A: 3, B: 1, C: 2 }[type] }, // 누구의 집도 아닌 예시값
  opt: tidy(kept), cat: 'floor', // 고른 인테리어 옵션(options.js), 인테리어 탭에서 펼친 묶음
  got: unpack(location.hash.slice(1)), mine: null, // got: 링크로 받은 옵션 { type, opt }, mine: 받은 옵션을 보는 동안 따로 둔 내 옵션
  net: import.meta.env.VITE_ONLINE_URL ? net : null, talk: false, // n 접속 인원, name 내 이름, say 지금 하는 인사말, hid 남에게 안 보이는 곳에 있는지, chat 채팅이 되는 서버인지, ear 내 말이 들리는 이웃 수, shut 말을 숨긴 이웃 수, log 주고받은 말(이 화면에만 있다), fresh 안 읽은 글 수, last 방금 들은 말. talk: 채팅 창 (play/online.js, Meet.jsx)
  fun: null, // 놀이터·라운지 같은 놀이 화면 (play/index.js)
  paper: null, // 우리 집 한 장 정리 결과 { url, name, can, type } (play/paper.js, Paper.jsx)
  fit: null, // mode가 size면 방 치수와 줄자(Size.jsx), 없으면 내 가구 놓아 보기의 지금 상태 { type, room, at: 고른 가구, list } (play/mine.js, Mine.jsx)
  ox: null, // 광장 OX 퀴즈의 지금 상태. 열리는 때가 아니면 null (play/ox.js)
  ny: null, // 새해 카운트다운과 불꽃놀이의 지금 상태 (play/newyear.js)
  eye: null, // 드론뷰에서 보고 있는 당선작 건물(engine.js의 EYES)
  year: null, tour: false, // 연도별로 보기에서 고른 해의 번호(data/years.js), 저절로 이어 보는 중인지 (play/years.js)
  toss: false, splat: 0, // 눈을 던질 수 있는지, 눈에 맞은 횟수(화면에 눈이 묻는다) (play/snowball.js)
  ride: null, pay: null, // ride: 배달하는 동안의 주문 { ph idle·ring·get·give·shot, shop, home, t1·t2 지금 할 일, tk·tm 다음에 꺾을 곳, m 남은 거리, warm 덤이 남은 정도, phone 휴대폰에 띄운 것(ring·open·done), paid 방금 받은 돈, cop 경찰과의 거리, won 이번 달 번 돈, rank 등수 }, pay: 이번 달 배달 순위표 (play/rider.js, Rider.jsx)
  hurt: 0, // 차에 치여 다친 채로 남은 시간(초) (play/crash.js)
  call: null, // 단체 사진을 찍자고 부르는 이웃 { name } (play/photo.js)
  rec: null, recs: '', // rec: 게임 순위표와 이번 주에 보낸 내 기록, recs: 기록판을 열었으면 보고 있는 게임 묶음 (play/records.js, Records.jsx)
  pet: '', pets: false, yard: false, // pet: 부른 펫, pets: 펫 고르는 창, yard: 펫을 부를 수 있는 바깥인지 (play/pets.js, Pets.jsx)
  sun: null, care: null, // sun: 해 드는 시간에서 고른 날짜와 시각 { d, t 분, run 저절로 도는지 } (play/sun.js, Sun.jsx), care: 동별 유의사항에서 보는 동과 고른 번호 { dong, at } (play/care.js, Care.jsx)
  picks: null, pop: false, // picks: 서버에서 받은 인기 옵션 숫자. 불러오지 못했으면 false, pop: 인기 옵션 창 (picks.js, Picks.jsx)
  golf: null, // 스크린골프 한 판의 상태 (round.js의 show)
  gym: null, club: false, // gym: 헬스장 박자 놀이 { k, n, miss, best, end, first, say }, club: 지금 클럽더휴 안에 있는지
  where: '', mapName: '', hint: null, toast: '', inUnit: null, home: false, win: null, // home: 지금 세대 안에 있는지, win: 창밖 보기 상태 { n, list, fov, max }
  lift: { open: false, moving: false, target: null, floors: [], here: 1 },
};
const subs = new Set();
export const get = () => s;
export const set = (p) => { s = { ...s, ...(typeof p === 'function' ? p(s) : p) }; subs.forEach((f) => f()); };
export const keepOpt = () => { if (!s.mine) try { localStorage.setItem(KEY, JSON.stringify({ t: s.inUnit?.type || s.sel.type, ...s.opt })); } catch { /* 저장을 막아 둔 브라우저 */ } }; // 받은 옵션을 보는 동안에는 내 것을 덮지 않는다
export const useStore = (pick) => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => pick(s));
let tt; export const toast = (t, ms = 3200) => { set({ toast: t }); clearTimeout(tt); tt = setTimeout(() => set({ toast: '' }), ms); };
