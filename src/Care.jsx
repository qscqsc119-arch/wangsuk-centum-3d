// 동별 유의사항 카드: 번호를 누르면 3D의 같은 번호 핀으로 날아간다 (움직임은 play/care.js, 내용은 data/care.js)
import { useEffect, useRef } from 'react';
import './aid.css';
import { DONG_IDS } from './data/site.js';
import { ALL, careOf } from './data/care.js';

export default function Care({ q, sim }) {
  const list = useRef(null), L = careOf(q.dong);
  useEffect(() => { const e = list.current, k = e.children[Math.max(0, q.at)]; e.scrollTo({ top: q.at < 0 ? 0 : k.offsetTop - e.offsetTop - 6, behavior: 'smooth' }); }, [q]);
  return (
    <section className="aid card" aria-label="동별 유의사항">
      <header><p><small>공고문에 나온 {L.length}가지</small><b>{q.dong}동 유의사항</b></p><button onClick={() => sim.care.close()}>닫기</button></header>
      <div className="seg" style={{ '--n': 4 }} role="group" aria-label="동">{DONG_IDS.map((k) => <button key={k} aria-pressed={q.dong === k} onClick={() => sim.care.dong(k)}>{k}동</button>)}</div>
      <ol ref={list}>
        {L.map((e, i) => <li key={e.id}><button aria-pressed={i === q.at} onClick={() => sim.care.pick(i)}><i>{i + 1}</i><span><b>{e.name}</b>{e.text}{e.near && ' 자리는 어림이에요.'}</span></button></li>)}
        <li className="all">{ALL}</li>
      </ol>
    </section>
  );
}
