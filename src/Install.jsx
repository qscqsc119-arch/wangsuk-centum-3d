// 홈 화면에 앱처럼 넣기. 안드로이드 크롬은 설치 창을 바로 띄우고, 아이폰처럼 그런 창이 없는 브라우저는 누를 순서를 알려 준다
import { useEffect, useRef } from 'react';
import { set } from './store.js';

const ua = navigator.userAgent, apple = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
export const CAN = matchMedia('(pointer: coarse)').matches && !matchMedia('(display-mode: standalone)').matches && !navigator.standalone && !/KAKAOTALK/i.test(ua); // 이미 홈 화면에서 열었거나 카톡 안이면 숨긴다
export const add = () => { const { ask } = window; window.ask = null; if (ask) ask.prompt().catch(() => set({ how: true })); else set({ how: true }); }; // 설치 창은 한 번만 띄울 수 있다 (enter.js)

const Up = () => <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 12.5V2.5M6.8 5.5 10 2.3l3.2 3.2M7 8H4.5v9.5h11V8H13" /></svg>;
export default function How() {
  const box = useRef(null), close = () => set({ how: false });
  useEffect(() => { box.current.showModal(); }, []);
  return (
    <dialog ref={box} className="how" aria-labelledby="how" onClose={close} onClick={(e) => e.target === box.current && close()}>
      <div>
        <h1 id="how">홈 화면에 앱처럼 넣기</h1>
        {apple ? <ol><li>공유 버튼 <Up /> 을 누르세요. 안 보이면 ⋯ 버튼 안에 있어요.</li><li>목록에서 <b>홈 화면에 추가</b>를 고르세요. 안 보이면 더 보기 안에 있어요.</li><li>오른쪽 위 <b>추가</b>를 누르면 끝이에요.</li></ol>
          : <ol><li>브라우저 메뉴 버튼을 누르세요. 크롬은 ⋮, 삼성 인터넷은 ☰ 모양이에요.</li><li><b>홈 화면에 추가</b>나 <b>앱 설치</b>를 고르세요. 삼성 인터넷은 현재 페이지 추가 안에 있어요.</li><li><b>추가</b>를 누르면 끝이에요.</li></ol>}
        <p className="mini">다음부터는 카톡 링크를 찾지 않고 홈 화면에서 바로 열 수 있어요.{apple && ' 아이폰은 홈 화면에서 열면 도장과 기록을 새로 시작해요.'}</p>
        <button className="main" onClick={close}>알겠어요</button>
      </div>
    </dialog>
  );
}
