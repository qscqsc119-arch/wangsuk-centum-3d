// 방문자 수와 오류를 세어 달라고 서버에 알린다. 보내는 이름은 data/tally.js에 있는 것뿐이다. 서버 주소 없이 지으면 아무것도 보내지 않는다
import { bug, os } from './data/tally.js';

const to = import.meta.env.VITE_ONLINE_URL?.replace(/^ws/, 'http').replace(/\w+$/, 'count'), sent = new Set();
export const OS = os(navigator.userAgent, navigator.maxTouchPoints);
export const count = (...names) => { const q = names.filter((k) => k && !sent.has(k)); q.forEach((k) => sent.add(k)); if (to && q.length && sent.size < 25 && !navigator.webdriver) try { navigator.sendBeacon(to, q.join(' ')); } catch { /* 못 세도 앱은 그대로 돈다 */ } }; // 한 번 연 동안 같은 이름은 한 번만 보낸다. webdriver: 검수 스크립트와 로봇은 세지 않는다
export const crash = (e) => count(bug(e, OS));
