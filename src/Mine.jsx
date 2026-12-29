// 내 가구 놓아 보기의 화면. 3D에서 고르고 끄는 일은 play/mine.js가 하고, 거리 선(.rule)도 그쪽에서 바로 옮긴다
import { useEffect, useState } from 'react';
import { BAY, KINDS, LIMIT, ROOMS, WHY } from './data/mine.js';
import { set } from './store.js';
import './mine.css';

// 숫자를 치거나 5cm씩 바꾼다. 치는 동안에는 친 글자를 그대로 둔다
function Size({ name, v, to }) {
  const [text, setText] = useState(null), type = (e) => { const t = e.target.value.replace(/\D/g, '').slice(0, 3); setText(t); if (+t >= 5) to(+t); };
  return (
    <div className="size">
      <label><span>{name}</span><input type="text" inputMode="numeric" aria-label={`${name} cm`} value={text ?? v} onFocus={(e) => e.target.select()} onChange={type} onBlur={() => setText(null)} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} /><i>cm</i></label>
      <button aria-label={`${name} 줄이기`} onClick={() => to(Math.ceil(v / 5) * 5 - 5)}>−</button><button aria-label={`${name} 늘리기`} onClick={() => to(Math.floor(v / 5) * 5 + 5)}>+</button>
    </div>
  );
}

// 거리 선과 이름. 위치 이름표 아래에 깔리게 따로 그린다
export const Rule = ({ f, sim }) => <svg className="rule" aria-hidden="true" ref={(e) => { sim.own.svg = e; }}><path className="bad" /><path className="on" /><path className="gap" /><g>{[0, 1, 2, 3].map((i) => <text key={i} />)}</g><g className="names">{f.list.map((o, i) => <text key={i}>{KINDS[o.k][0]}</text>)}</g></svg>;

export default function Mine({ f, sim, slim, touch }) {
  const own = sim.own, q = f.list[f.at], [sure, setSure] = useState(false), no = (w) => /wall|item|tall|door/.test(w); useEffect(() => setSure(false), [f.at, f.list.length]);
  return (
    <aside className={`panel card mine${slim ? ' sheet' : ''}`} aria-label="내 가구 놓아 보기">
      <header><h2>내 가구 놓아 보기</h2><button className="main" onClick={() => own.walk()}>걸어서 보기</button></header>
      <div className="scroll" key={q ? 'one' : 'all'}>
        <div className="seg" style={{ '--n': ROOMS.length }} role="group" aria-label="방">{ROOMS.map((r) => <button key={r} aria-pressed={f.room === r} onClick={() => own.go(r)}>{r}</button>)}</div>
        {q ? <>
          <p className={`why${no(q.why) ? ' no' : q.why ? ' hm' : ''}`} role="status"><b>{KINDS[q.k][0]}</b>{WHY[q.why]}</p>
          <div className="edit">
            <div><Size key={`w${f.at}`} name="가로" v={q.w} to={(v) => own.size('w', v)} /><Size key={`d${f.at}`} name={/bed|crib/.test(q.k) ? '길이' : '깊이'} v={q.d} to={(v) => own.size('d', v)} /><Size key={`h${f.at}`} name="높이" v={q.h} to={(v) => own.size('h', v)} /></div>
            <div className="acts"><button onClick={() => own.turn()}>돌리기</button><button onClick={() => own.del()}>빼기</button><button onClick={() => own.pick(-1)}>더 놓기</button></div>
          </div>
          <p className="mini">{touch ? '가구를 끌면 옮겨지고, 벽 가까이 가면 붙어요.' : '끌면 옮겨지고 벽 가까이 가면 붙어요. R 돌리기, 화살표 1cm씩, Delete 빼기.'}</p>
        </> : <>
          <div className="kinds" role="group" aria-label="놓을 가구">{Object.entries(KINDS).map(([k, [n]]) => <button key={k} disabled={f.list.length >= LIMIT} onClick={() => own.add(k)}>{n}</button>)}</div>
          {f.list.length > 0 && <div className="put"><p className="mini">놓은 가구 {f.list.length}개</p>{f.list.map((o, i) => <button key={i} className={no(o.why) ? 'no' : ''} onClick={() => own.pick(i)}>{KINDS[o.k][0]}</button>)}<button className="link" onClick={() => (sure ? own.empty() : setSure(true))}>{sure ? '정말 모두 뺄까요?' : '모두 빼기'}</button></div>}
          <p className="mini">가구를 누르면 {f.room}에 놓여요. 크기는 예시니까 우리 집 가구 크기로 바꿔 보세요. 여기서 놓은 가구는 이 기기에만 저장돼요.</p>
        </>}
        <p className="mini">방 크기는 공개된 치수가 없어 평면도 비례로 어림했어요{f.room === '주방' ? `(냉장고 자리 높이 약 ${Math.round(BAY * 100)}cm)` : ''}. 실제와 10cm 넘게 다를 수 있으니, 가구를 살 때는 꼭 직접 재 보세요. <button className="link" onClick={() => set({ notice: true })}>자료 보기</button></p>
      </div>
    </aside>
  );
}
