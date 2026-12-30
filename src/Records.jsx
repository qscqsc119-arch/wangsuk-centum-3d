// 게임 기록판: 게임마다 이번 주 단지 순위와 내 기록을 보고 바로 도전한다. 규칙은 data/records.js, 살림은 play/records.js
import { useEffect, useRef } from 'react';
import { set } from './store.js';
import { nameOf } from './data/meet.js';
import { GAMES, gapTo } from './data/records.js';
import { Payday } from './Rider.jsx';
import './records.css';

const GROUPS = ['배달', ...new Set(GAMES.map((g) => g.at))], day = (w) => `${+w.slice(5, 7)}월 ${+w.slice(8)}일`;
const place = (g, rec, sim) => (rec?.t[g.id] || []).findIndex((q) => sim.rec.own(q, g.id)); // 순위표에서 내 자리(0부터). 없으면 -1

export default function Records({ s, sim }) {
  const box = useRef(null), { rec, recs } = s, close = () => set({ recs: '' }), at = GAMES.map((g) => place(g, rec, sim)), tried = GAMES.filter((g) => sim.rec.best(g.id)).length;
  useEffect(() => { box.current.showModal(); }, []);
  return (
    <dialog ref={box} className="recs" aria-labelledby="recs" onClose={close} onClick={(e) => e.target === box.current && close()}>
      <div className="doc">
        <header><h1 id="recs">게임 기록판</h1><button onClick={close}>닫기</button></header>
        <div className="scroll">
          {recs !== '배달' && <><p className="mini">{rec ? `${day(rec.w)} 월요일부터의 순위예요. 월요일마다 새로 시작하고, 1등은 왕관을 쓰고 다녀요.` : '지금은 이웃 순위를 불러오지 못해서 내 기록만 보여요.'}</p>
          <dl className="tiles">{[['1등인 게임', at.filter((i) => i === 0).length], ['5등 안', at.filter((i) => i >= 0).length], ['해 본 게임', tried]].map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v}<small>/{GAMES.length}</small></dd></div>)}</dl></>}
          <div className="seg" style={{ '--n': GROUPS.length }} role="group" aria-label="게임 묶음">{GROUPS.map((k) => <button key={k} aria-pressed={recs === k} onClick={() => set({ recs: k })}>{k}</button>)}</div>
          <div className="games">{recs === '배달' && <Payday s={s} sim={sim} />}{GAMES.filter((g) => g.at === recs).map((g) => <Game key={g.id} g={g} rec={rec} sim={sim} i={at[GAMES.indexOf(g)]} />)}</div>
        </div>
      </div>
    </dialog>
  );
}

function Game({ g, rec, sim, i }) {
  const list = rec?.t[g.id] || [], best = sim.rec.best(g.id), mine = rec?.me[g.id]?.[1], last = rec?.p[g.id], long = Math.max(...list.map((q) => q[1]));
  return (
    <section className="game" aria-label={g.name}>
      <header><div><h2>{g.name}</h2><p>{g.tip}</p></div><button className="act" onClick={() => sim.rec.play(g.id)}>도전하기</button></header>
      {list.length > 0 ? <ol className={g.low ? 'few' : ''}>{list.map((q, k) => <li key={k} className={k === i ? 'me' : ''}><i>{k + 1}</i><span>{k === i ? '나' : nameOf(q[0])}</span>{!g.low && <s style={{ '--w': q[1] / long }} aria-hidden="true" />}<b>{g.say(q[1])}</b></li>)}</ol>
        : rec && <p className="none">이번 주 기록이 아직 없어요. 첫 1등에 도전해 보세요!</p>}
      <footer><span>{best ? <>내 최고 <b>{g.say(best)}</b></> : '아직 안 해 봤어요'}</span><span>{i === 0 ? '지금 1등이에요!' : list.length > 0 && mine ? <>1등을 넘으려면 <b>{gapTo(g, mine, list[0][1])}</b></> : list.length > 0 && best ? '이번 주 기록은 아직 없어요' : last ? `지난주 1등 ${g.say(last[1])}` : ''}</span></footer>
    </section>
  );
}

// 한 판이 끝난 화면에 붙는 순위 한 줄. q: play/records.js의 log가 돌려준 것
export const Rank = ({ q, at }) => <p className={`rank${q?.up && q.r <= 5 ? ' top' : ''}`}>{q && <strong>{q.say}</strong>}<button className="link" onClick={() => set({ recs: at })}>기록판 보기</button></p>;
