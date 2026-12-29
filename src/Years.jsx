// 연도 막대: 드론뷰에서 해를 고르면 그해까지 생기는 것을 보여 준다 (움직임은 play/years.js)
import './years.css';
import { YEARS, nowAt } from './data/years.js';

export default function Years({ i, tour, sim }) {
  const q = YEARS[i], last = i === YEARS.length - 1, year = new Date().getFullYear(), at = nowAt(year), next = YEARS[at + 1], pin = at + (next ? (year - YEARS[at].y) / (next.y - YEARS[at].y) : 0); // pin: 올해가 막대의 어디쯤인지
  return (
    <section className="years card" aria-label="연도별로 보기">
      <header><b>{q.y}년{i > at && q.when && <i>{q.when}</i>}{q.y === year && <i>지금</i>}</b><button onClick={() => sim.years.close()}>닫기</button></header>
      <p aria-live="polite"><strong>{q.name}</strong>{q.text}</p>
      <div className="line">
        <button className="run" aria-label={tour ? '멈추기' : last ? '처음부터 다시 보기' : '이어서 보기'} onClick={() => sim.years.run()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={tour ? 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z' : 'M8 4.8v14.4L19.4 12z'} /></svg></button>
        <div className="bar" role="group" aria-label="연도">{YEARS.map((e, k) => <button key={e.y} className={k <= i ? 'done' : ''} aria-pressed={k === i} onClick={() => sim.years.pick(k)}>{e.y}<i>{e.tag}</i></button>)}<i className="now" style={{ left: `${((pin + 0.5) / YEARS.length) * 100}%` }}>지금</i></div>
      </div>
    </section>
  );
}
