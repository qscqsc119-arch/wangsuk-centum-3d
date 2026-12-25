// 같이 걷기: 몇 명이 들어와 있는지 보여 주는 단추와 인사말 창. 연결과 이웃의 캐릭터는 play/online.js가 맡는다
import { set } from './store.js';
import { SAYS, menu } from './data/meet.js';
import { power } from './play/online.js';
import './meet.css';

const WHY = {
  on: '로비나 집 안에 들어간 이웃은 보이지 않아요. 내가 들어가도 마찬가지예요.', wait: '지금 들어와 있는 이웃을 찾고 있어요.', alone: '지금은 연결이 안 돼서 혼자 걷고 있어요.',
  full: '지금은 사람이 가득 찼어요. 자리가 나면 이어 드릴게요.', off: '켜면 지금 들어와 있는 이웃의 캐릭터가 보여요.',
};
export const Chip = ({ net: N }) => (
  <button className="chip" aria-expanded="false" onClick={() => set({ talk: true, help: false })}><i data-on={N.st === 'on' && !N.hid} />{N.st === 'on' && N.hid ? <span>여기선 서로 안 보여요</span> : N.st === 'on' && N.n > 1 ? <span><b>{N.n}명</b> 같이 걷는 중</span> : <span>{N.st === 'wait' ? '이웃 찾는 중' : '혼자 걷는 중'}</span>}</button>
);
export function Meet({ net: N, sim }) {
  const on = N.st === 'on';
  return (
    <section className="meet card" aria-label="같이 걷기">
      <header><h2>같이 걷기{on && <b>{N.n}명</b>}</h2><button onClick={() => set({ talk: false })}>닫기</button></header>
      {on && <p>내 이름은 <b>{N.name}</b></p>}
      {on && <div className="acts c2">{menu().map((e) => <button key={e} disabled={N.hid || (!!N.say && N.say !== e)} aria-pressed={N.say === e} onClick={() => sim.meet.say(e) && set({ talk: false })}>{SAYS[e]}</button>)}</div>}
      <p className="mini">{on && N.hid ? '여기는 남에게 안 보이는 곳이에요. 밖으로 나가면 인사할 수 있어요.' : WHY[N.st]}</p>
      {N.st === 'alone' && <div className="acts"><button className="main" onClick={() => sim.meet.again()}>다시 연결하기</button></div>}
      <div className={`acts${on && N.n > 1 ? ' c2' : ''}`}>{on && N.n > 1 && <button onClick={() => sim.meet.visit()}>이웃 곁으로 가기</button>}{N.on ? <button onClick={() => power(false)}>같이 걷기 끄기</button> : <button className="main" onClick={() => power(true)}>같이 걷기 켜기</button>}</div>
    </section>
  );
}
