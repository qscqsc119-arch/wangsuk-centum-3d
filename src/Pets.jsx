// 펫 고르는 창: 하나를 누르면 창이 닫히고 달려온다 (play/pets.js)
import { useEffect, useRef } from 'react';
import { set } from './store.js';
import { PETS } from './data/pets.js';
import './pets.css';

export default function Pets({ s, sim }) {
  const box = useRef(null), close = () => set({ pets: false }), pick = (i) => { close(); sim.pets.call(i); };
  useEffect(() => { box.current.showModal(); }, []);
  return (
    <dialog ref={box} className="how pets" aria-labelledby="pets" onClose={close} onClick={(e) => e.target === box.current && close()}>
      <div>
        <header><h1 id="pets">펫 부르기</h1><button onClick={close}>닫기</button></header>
        <p>등에 타고 단지를 빠르게 돌아다녀요. 건물에 들어가면 밖에서 기다려요. 톡 누르면 쓰다듬어요.</p>
        <div className="zoo">{PETS.map((q, i) => <button key={q.id} aria-pressed={s.pet === q.id} onClick={() => pick(i)}><img src={s.thumbs[q.id]} alt="" /><b>{q.name}</b></button>)}</div>
        {s.pet && <button className="main" onClick={() => { close(); sim.pets.away(); }}>들여보내기</button>}
      </div>
    </dialog>
  );
}
