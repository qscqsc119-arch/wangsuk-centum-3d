// 우리 단지 인기 옵션: 이웃이 고른 옵션을 타입마다 비율로 보여 준다. 셈하는 규칙은 data/picks.js, 보내고 받기는 picks.js
import { useEffect, useRef, useState } from 'react';
import './aid.css';
import { BASE, TYPES, fitOpt } from './data/options.js';
import { NEED, rank } from './data/picks.js';
import { load } from './picks.js';
import { set } from './store.js';

const pc = (v) => `${Math.round(v * 100)}%`;
export default function Picks({ s, type: first }) {
  const box = useRef(null), close = () => set({ pop: false }), [type, setType] = useState(first), q = s.picks && s.picks[type], mine = fitOpt(s.opt, type), rows = q && q.n >= NEED ? rank(q, type) : null;
  useEffect(() => { box.current.showModal(); load(); }, []);
  return (
    <dialog ref={box} className="pop" aria-labelledby="pop" onClose={close} onClick={(e) => e.target === box.current && close()}>
      <div className="doc">
        <header><h1 id="pop">우리 단지 인기 옵션</h1><button onClick={close}>닫기</button></header>
        <div className="scroll">
          <div className="seg" style={{ '--n': 3 }} role="group" aria-label="타입">{TYPES.map((t) => <button key={t} aria-pressed={type === t} onClick={() => setType(t)}>59{t}</button>)}</div>
          {rows ? <>
            <p className="mini" style={{ marginTop: 10 }}>이 앱에서 59{type} 옵션을 고른 이웃 {q.n}명 가운데 몇 명이 골랐는지예요. 실제 계약과는 달라요.</p>
            <ol>{rows.map(({ o, on, free, list }) => {
              const my = mine[o.id] !== BASE[o.id];
              return <li key={o.id}><button onClick={() => set({ pop: false, panel: true, tab: 'home', cat: o.cat })}>
                <p><b>{free ? list[0]?.[1] || o.name : o.name}{my && <em>내 선택</em>}</b><span>{pc(on)}</span></p>
                <s aria-hidden="true"><i style={{ '--w': on }} /></s>
                {o.list && !free && list.length > 0 && <small>{list.map(([, n, v]) => `${n} ${pc(v)}`).join(' · ')}</small>}{free && <small>무상으로 고르는 옵션이에요</small>}
              </button></li>;
            })}</ol>
          </> : <p className="wait">{s.picks === null ? '불러오는 중이에요' : s.picks === false ? '지금은 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.' : <><b>지금 {q.n}명이 골랐어요</b>59{type}는 {NEED}명이 모이면 순위를 보여 드려요. 인테리어에서 옵션을 고르면 저절로 세요.</>}</p>}
        </div>
      </div>
    </dialog>
  );
}
