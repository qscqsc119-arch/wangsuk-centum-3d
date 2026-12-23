// 화면과 3D가 함께 쓰는 상태
import { useSyncExternalStore } from 'react';

let s = {
  ready: false, load: 0, loadText: '단지를 짓는 중', fail: '', screen: 'start', fade: false, notice: false, help: false, tab: 'go', panel: matchMedia('(min-width: 900px)').matches && !matchMedia('(pointer: coarse)').matches, map: true,
  char: 'man', time: 'day', view: 'walk', fp: false, sound: true, thumbs: {},
  sel: { dong: '1703', floor: 12, type: 'A', line: 3 }, // 누구의 집도 아닌 예시값
  opt: { floor: 'basic', cove: true, wall: true, furn: true, mat: true, mid: false, fan: false },
  where: '', mapName: '', hint: null, toast: '', inUnit: null, lift: { open: false, moving: false, target: null, floors: [], here: 1 },
};
const subs = new Set();
export const get = () => s;
export const set = (p) => { s = { ...s, ...(typeof p === 'function' ? p(s) : p) }; subs.forEach((f) => f()); };
export const useStore = (pick) => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => pick(s));
let tt; export const toast = (t, ms = 3200) => { set({ toast: t }); clearTimeout(tt); tt = setTimeout(() => set({ toast: '' }), ms); };
