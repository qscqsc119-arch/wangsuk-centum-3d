// 인기 옵션 보내고 받기. 고른 것이 바뀌고 잠시 가만히 있으면 보낸다. 서버 주소 없이 지으면 아무것도 보내지 않는다. 셈하는 규칙은 data/picks.js
import { pack } from './data/options.js';
import { get, set } from './store.js';

const to = import.meta.env.VITE_ONLINE_URL?.replace(/^ws/, 'http').replace(/\w+$/, 'picks'), KEY = 'wangsuk-vote', WAIT = 5000; // KEY: 마지막으로 센 내 옵션
export const COUNTED = !!to;
let sent = (() => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } })(), t = 0, job = Promise.resolve();
const send = async () => {
  t = 0; const s = get(), now = pack(s.opt, s.inUnit?.type || s.sel.type); if (s.mine || now === sent) return; // 링크로 받은 옵션을 보는 동안에는 세지 않는다
  try { const r = await fetch(to, { method: 'POST', body: `${sent}|${now}`, keepalive: true }); if (!r.ok) return; sent = now; try { localStorage.setItem(KEY, now); } catch { /* 저장을 막아 둔 브라우저 */ } set({ picks: await r.json() }); } catch { /* 연결이 안 되면 다음에 바꿀 때 다시 보낸다 */ }
};
export const vote = () => { if (!to || navigator.webdriver) return; clearTimeout(t); t = setTimeout(() => { job = job.then(send); }, WAIT); };
export const load = async () => { try { const r = await fetch(to); if (!r.ok) throw 0; set({ picks: await r.json() }); } catch { if (!get().picks) set({ picks: false }); } }; // false: 불러오지 못함
document.addEventListener('visibilitychange', () => { if (document.hidden && t) { clearTimeout(t); job = job.then(send); } }); // 고르자마자 나가도 센다
