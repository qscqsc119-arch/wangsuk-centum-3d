// 화면과 3D가 함께 쓰는 상태
import { useSyncExternalStore } from 'react';
import { BASE } from './data/options.js';

const now = new Date(), xmas = now.getMonth() === 11 ? now.getDate() > 14 : now.getMonth() === 0 && now.getDate() < 7; // 연말에는 눈 오는 단지로 시작한다
let s = {
  ready: false, load: 0, loadText: '단지를 짓는 중', fail: '', screen: 'start', fade: false, notice: false, help: false, tab: 'go', panel: matchMedia('(min-width: 900px)').matches && !matchMedia('(pointer: coarse)').matches, map: true,
  char: 'man', time: 'day', snow: xmas, view: 'walk', fp: false, sound: true, thumbs: {},
  sel: { dong: '1703', floor: 12, type: 'A', line: 3 }, // 누구의 집도 아닌 예시값
  opt: BASE, cat: 'floor', // 고른 인테리어 옵션(options.js), 인테리어 탭에서 펼친 묶음
  fun: null, // 놀이터·라운지 같은 놀이 화면 (play/index.js)
  golf: null, // 스크린골프 한 판의 상태 (round.js의 show)
  stamps: [], stamp: null, // 모은 도장, 방금 찍혀서 화면에 보여 주는 도장 (play/stamps.js)
  gym: null, club: false, // gym: 헬스장 박자 놀이 { k, n, miss, best, end, first, say }, club: 지금 클럽더휴 안에 있는지
  where: '', mapName: '', hint: null, toast: '', inUnit: null, home: false, win: null, // home: 지금 세대 안에 있는지, win: 창밖 보기 상태 { n, list, fov, max }
  lift: { open: false, moving: false, target: null, floors: [], here: 1 },
};
const subs = new Set();
export const get = () => s;
export const set = (p) => { s = { ...s, ...(typeof p === 'function' ? p(s) : p) }; subs.forEach((f) => f()); };
export const useStore = (pick) => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => pick(s));
let tt; export const toast = (t, ms = 3200) => { set({ toast: t }); clearTimeout(tt); tt = setTimeout(() => set({ toast: '' }), ms); };
