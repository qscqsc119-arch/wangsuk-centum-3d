// 우리 집 한 장 정리의 결과 화면. 살림은 play/paper.js, 틀은 photo.css의 .print
import { useEffect, useRef } from 'react';
import './photo.css';

export default function Paper({ q, sim, touch }) {
  const box = useRef(null), P = sim.paper; useEffect(() => box.current.focus(), []);
  return (
    <div className="print paper">
      <section className="card" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="우리 집 한 장 정리">
        <img src={q.url} alt={`59${q.type} 거실 모습과 평면, 고른 유상옵션과 합계`} />
        <div>
          <div className={`acts ${q.can ? 'c3' : 'c2'}`}><button onClick={() => P.shut()}>닫기</button><a className="btn" href={q.url} download={q.name}>저장하기</a>{q.can && <button className="main" onClick={() => P.send()}>보내기</button>}</div>
          {touch && <p className="mini">{/iP(hone|ad)|Macintosh/.test(navigator.userAgent) && q.can ? '보내기에서 “이미지 저장”을 고르면 사진 앱에 들어가요' : '저장이 안 되면 그림을 길게 눌러 보세요'}</p>}
        </div>
      </section>
    </div>
  );
}
