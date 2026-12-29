// 같이 걷기: 몇 명이 들어와 있는지 보여 주는 단추, 채팅과 인사말 창. 연결과 이웃의 캐릭터는 play/online.js가 맡는다
import { useEffect, useRef, useState } from 'react';
import { set } from './store.js';
import { SAYS, josa, menu, nameOf } from './data/meet.js';
import { LONG } from './data/chat.js';
import './meet.css';

const WHY = {
  on: '로비나 집 안에 들어간 이웃은 보이지 않아요. 내가 들어가도 마찬가지예요.', wait: '지금 들어와 있는 이웃을 찾고 있어요.', alone: '지금은 연결이 안 돼서 혼자 걷고 있어요. 이어질 때까지 계속 다시 해 볼게요.',
  full: '지금은 사람이 가득 찼어요. 자리가 나면 이어 드릴게요.', hid: '여기는 남에게 안 보이는 곳이에요. 밖으로 나가면 이야기할 수 있어요.', one: '지금은 나 혼자 있어요. 이웃이 들어오면 여기서 채팅할 수 있어요.',
};
const open = () => set({ talk: true, help: false });
let draft = ''; // 쓰다 만 글. 창을 닫았다 열어도 남는다

export function Chip({ net: N }) {
  const on = N.st === 'on', many = on && !N.hid && N.n > 1;
  return (<>
    <button className="chip" aria-expanded="false" onClick={open}>
      {N.fresh ? <em aria-label={`새 글 ${N.fresh}개`}>{N.fresh}</em> : <i data-on={on && !N.hid} />}
      {on && N.hid ? <span>여기선 서로 안 보여요</span> : many ? <span><b>{N.n}명</b><span> 접속 중</span></span> : <span>{N.st === 'wait' ? '이웃 찾는 중' : '혼자 걷는 중'}</span>}
      {many && N.chat && <b className="go">채팅</b>}
    </button>
    {N.last && <button className="heard" key={N.last.k} onClick={open}><span><b>{N.last.name}</b>{N.last.text}</span></button>}
  </>);
}

export function Meet({ net: N, sim, touch }) {
  const on = N.st === 'on', can = on && N.chat && N.n > 1, box = useRef(null), list = useRef(null), end = useRef(true), [why, setWhy] = useState(''), [pick, setPick] = useState(false);
  const who = [...new Set(N.log.filter((q) => !q.me).map((q) => q.n))].reverse(), some = who.length > 0 || N.shut > 0, hide = pick && some; // who: 최근에 말한 이웃부터
  const down = () => { if (end.current && list.current) list.current.scrollTop = 1e6; }; // 새 글로 내려간다. 지난 글을 올려 보는 중이면 그대로 둔다
  useEffect(down, [N.log, can]); useEffect(() => { if (!can) return; const o = new ResizeObserver(down); o.observe(list.current); return () => o.disconnect(); }, [can]); // 자판이 올라와 목록이 줄어도 맨 아래 글이 보이게
  useEffect(() => { if (!touch && !N.hid) box.current?.focus(); }, []); // PC에서는 열자마자 쓴다. 휴대폰은 자판이 화면을 가리니 누를 때 연다
  useEffect(() => { const v = window.visualViewport; if (!v) return; const f = () => document.documentElement.style.setProperty('--vv', `${v.height}px`); f(); v.addEventListener('resize', f); return () => v.removeEventListener('resize', f); }, []); // 자판이 올라오면 창을 그 위에 맞춘다
  const send = (e) => {
    e.preventDefault(); const i = box.current; if (!i.value.trim()) return i.blur(); const no = sim.meet.chat(i.value); setWhy(no); if (no) return i.focus();
    i.value = draft = ''; end.current = true; if (touch) { i.blur(); if (sim.yut.me) set({ talk: false }); } else i.focus(); // 윷놀이 중에는 말판이 다시 보이게 창을 닫는다
  };
  return (
    <section className="meet card" aria-label="접속한 이웃과 채팅">
      <header><h2>{on ? <>지금 접속<b>{N.n}명</b></> : N.st === 'wait' ? '이웃 찾는 중' : '혼자 걷는 중'}</h2><button onClick={() => set({ talk: false })}>닫기</button></header>
      {can ? <>
        <ul className="log" ref={list} role="log" aria-label="주고받은 말" onScroll={(e) => { const o = e.currentTarget; end.current = o.scrollHeight - o.scrollTop - o.clientHeight < 40; }}>
          {N.log.length ? N.log.map((q) => <li key={q.k} className={q.me ? 'me' : undefined}><b>{q.me ? '나' : q.name}</b>{q.text}</li>) : <li className="none">가까이 있는 이웃에게 말을 걸어 보세요. 이름, 동·호수, 전화번호는 적지 말아 주세요. 쓴 글은 어디에도 저장하지 않아요.</li>}
        </ul>
        <form onSubmit={send}>
          <input ref={box} type="text" aria-label="이웃에게 할 말" placeholder={`${josa(N.name, '으로', '로')} 말하기`} defaultValue={draft} maxLength={LONG} disabled={N.hid} enterKeyHint="send" autoComplete="off" onInput={(e) => { draft = e.currentTarget.value; if (why) setWhy(''); }} onKeyDown={(e) => { if (e.key === 'Escape' && !e.nativeEvent.isComposing) e.currentTarget.blur(); }} />
          <button className="main" disabled={N.hid} onMouseDown={(e) => e.preventDefault() /* 누르는 사이에 자판이 닫혀 자리가 밀리지 않게 */}>보내기</button>
        </form>
        <p className={`mini${why ? ' bad' : ''}`}><span role="status">{why || (hide ? '누구의 말을 숨길까요?' : N.hid ? WHY.hid : N.ear ? `가까운 이웃 ${N.ear}명에게 들려요` : '가까이에 이웃이 없어요. 다가가면 들려요')}</span>{!why && some && <button className="link" onClick={() => { box.current.blur(); setPick(!pick); }}>{hide ? '취소' : '말 숨기기'}</button>}</p>
      </> : on && <p className="me">내 이름은 <b>{N.name}</b></p>}
      {can && hide ? <div className="quick" role="group" aria-label="말을 숨길 이웃">{who.map((n) => <button key={n} onClick={() => { sim.meet.shun(n); setPick(false); }}>{nameOf(n)}</button>)}{N.shut > 0 && <button onClick={() => { sim.meet.unshun(); setPick(false); }}>숨긴 말 다시 보기</button>}</div>
        : on && <div className="quick" role="group" aria-label="바로 하는 인사말">{menu().map((e) => <button key={e} disabled={N.hid || (!!N.say && N.say !== e)} aria-pressed={N.say === e} onClick={() => sim.meet.say(e) && touch && set({ talk: false })}>{SAYS[e]}</button>)}</div>}
      {!can && <p className="mini">{on && N.hid ? WHY.hid : on && N.chat ? WHY.one : WHY[N.st]}</p>}
      {N.st === 'alone' && <div className="acts"><button className="main" onClick={() => sim.meet.again()}>지금 다시 연결하기</button></div>}
      {on && N.n > 1 && <div className="acts"><button onClick={() => sim.meet.visit()}>이웃 곁으로 가기</button></div>}
    </section>
  );
}
