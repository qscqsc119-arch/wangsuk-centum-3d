// 앱의 문간. 카톡 안에서 열렸으면 휴대폰의 기본 브라우저로 넘기고, 아니면 3D 앱을 불러온다
import './ui.css';
import { again, closer, inKakao, load, outside, unload } from './data/kakao.js';
import { kst } from './data/tally.js';
import { count, crash, OS } from './tally.js';

const ua = navigator.userAgent, root = document.getElementById('root'), box = (name, k, v) => { try { return v === undefined ? window[name].getItem(`wangsuk-${k}`) : window[name].setItem(`wangsuk-${k}`, v); } catch { return null; } }; // 저장을 막아 둔 브라우저에서도 멈추지 않는다
const read = (k) => box('localStorage', k), write = (k, v) => box('localStorage', k, v), hash = location.hash.slice(1);
const start = (from) => {
  const day = kst(), was = read('day'), first = was !== day && (write('day', day), read('day') === day); count('open', from, first && 'day', first && OS, first && !was && 'new', (matchMedia('(display-mode: standalone)').matches || navigator.standalone) && 'home'); // 저장이 막힌 브라우저는 열 때마다 새 기기로 세지 않게 뺀다
  import('./main.jsx').then(() => box('sessionStorage', 'retry', '')).catch((e) => { if (!box('sessionStorage', 'retry') && (box('sessionStorage', 'retry', 1), box('sessionStorage', 'retry'))) return location.reload(); count('fail:load'); crash(e); root.innerHTML = '<main class="fail"><h1>앱을 불러오지 못했어요</h1><p>인터넷이 잠깐 끊겼거나 새 버전이 올라오는 중일 수 있어요.</p><button class="main">다시 열기</button></main>'; root.querySelector('button').onclick = () => location.reload(); });
};
addEventListener('error', (e) => crash(e.error)); addEventListener('unhandledrejection', (e) => crash(e.reason));
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.ask = e; }); // 크롬이 주는 설치 창은 홈 화면에 넣기를 누를 때까지 들고 있는다 (Install.jsx)

if (!inKakao(ua) || box('sessionStorage', 'in')) { const left = unload(hash, read, write); if (left !== hash) history.replaceState(null, '', left ? `#${left}` : location.pathname + location.search); start(left !== hash && 'out'); }
else {
  const go = (to) => { location.href = to; }, url = () => `${location.href.split('#')[0]}#${load(hash, read)}`, inside = () => { box('sessionStorage', 'in', 1); start('stay'); };
  const draw = (done) => {
    root.innerHTML = `<main class="fail"><img src="./icon-192.png" alt="" />${done ? `<h1>브라우저에서 열었어요</h1><p>이제 카톡과 브라우저를 왔다 갔다 하면서 볼 수 있어요.</p>
      <button class="main" data-to="close">채팅방으로 돌아가기</button><button data-to="open">브라우저로 다시 열기</button><p class="mini">돌아가기를 눌러도 이 창이 그대로면 위쪽의 X를 눌러 주세요.</p>` : `<h1>브라우저로 여는 중이에요</h1><p>카톡과 따로 열려서, 채팅하면서 왔다 갔다 볼 수 있어요.</p>
      <button class="main" data-to="open">안 열리면 여기를 눌러 주세요</button><p class="mini">그래도 안 열리면 화면 구석의 더보기 버튼에서 ‘다른 브라우저로 열기’나 ‘Safari로 열기’를 골라 주세요.</p>`}<p class="mini"><button class="link" data-to="in">카톡 안에서 그냥 보기</button></p></main>`;
    for (const b of root.querySelectorAll('[data-to]')) b.onclick = { close: () => go(closer(ua)), open: () => go(again(ua, url())), in: inside }[b.dataset.to];
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden || box('sessionStorage', 'in')) return; try { history.replaceState('out', ''); } catch { /* 막힌 틀 안 */ } draw(true); }); // 화면이 가려졌으면 바깥 브라우저가 열린 것이다
  const back = history.state === 'out'; draw(back); if (!back) { count('kakao'); go(outside(url())); } // 휴대폰이 카톡을 재웠다 깨워 이 창이 다시 열려도 또 넘기지 않는다
}
