// 단체 사진의 화면: 사진에 담기는 네모, 자세와 구도 고르기, 찍은 사진, 이웃이 부를 때의 안내 띠. 찍는 일은 play/photo.js가 맡는다
import { useEffect, useRef } from 'react';
import { set } from './store.js';
import { POSES, josa } from './data/meet.js';
import './ox.css';
import './photo.css';

export const Finder = ({ f, pad: { l = 0, r = 0, t = 0, b = 0 } }) => <div className="finder" style={{ inset: `${t}px ${r}px ${b}px ${l}px` }}><i>{f.left > 0 && <b key={f.left} role="status">{f.left}</b>}</i></div>;

export function Photo({ f, net, sim, snow, touch }) {
  const P = sim.photo, on = net?.st === 'on' && net.n > 1; if (f.shot) return <Print q={f.shot} P={P} touch={touch} />;
  return (<>
    <section className="score card" aria-label="단체 사진">
      <p><small>단체 사진</small><b>{f.n > 1 ? `${f.n}명이 함께` : '나 혼자'}</b></p>
      <button onClick={() => sim.setView('walk')}>끝내기</button>
    </section>
    <div className="pulse fun snapper">
      <div className="pick card"><div className="seg" style={{ '--n': 4 }} role="group" aria-label="자세">{POSES.map(([k, n]) => <button key={k} aria-pressed={f.pose === k} onClick={() => P.tap('pose', k)}>{n}</button>)}</div></div>
      <div className="row">
        <button className="act sub" onClick={() => P.tap('far', !f.far)}>{f.far ? '가까이 찍기' : snow ? '트리까지 담기' : '멀리서 찍기'}</button>
        <button className="beat" disabled={f.left > 0} onClick={() => P.shoot()}><span>찍기{!touch && <kbd>Space</kbd>}</span></button>
        <button className="act sub" disabled={!on || !!net.say} onClick={() => P.call()}>이웃 부르기</button>
      </div>
    </div>
  </>);
}

function Print({ q, P, touch }) {
  const box = useRef(null); useEffect(() => box.current.focus(), []);
  return (
    <div className="print">
      <section className="card" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="찍은 사진">
        <img src={q.url} alt={`방금 찍은 단체 사진${q.n > 1 ? `, ${q.n}명` : ''}`} />
        <div>
          <div className={`acts ${q.can ? 'c3' : 'c2'}`}>
            <button onClick={() => P.again()}>다시 찍기</button>
            <a className="btn" href={q.url} download={q.name}>저장하기</a>
            {q.can && <button className="main" onClick={() => P.send()}>보내기</button>}
          </div>
          {touch && <p className="mini">{/iP(hone|ad)|Macintosh/.test(navigator.userAgent) && q.can ? '보내기에서 “이미지 저장”을 고르면 사진 앱에 들어가요' : '저장이 안 되면 사진을 길게 눌러 보세요'}</p>}
        </div>
      </section>
      <i className="flash" />
    </div>
  );
}

// 이웃이 사진 찍자고 부를 때
export const Call = ({ q, sim }) => (
  <section className="ox call card" aria-label="단체 사진 초대">
    <p><b>같이 사진 찍어요!</b><span>{josa(q.name, '이', '가')} 광장에서 불러요</span></p>
    <div><button className="main" onClick={() => { set({ call: null }); sim.photo.open(); }}>사진 찍으러 가기</button><button onClick={() => set({ call: null })}>닫기</button></div>
  </section>
);
