// 옵션 전후 비교 화면: 가운데 줄과 아래 카드 (움직임과 그리기는 play/compare.js)
import { useEffect, useRef } from 'react';
import './compare.css';
import { BASE, bill, changed, fitOpt, tagOf, total, won } from './data/options.js';

const say = (o, v) => { const [, n, note] = o.list?.find((q) => q[0] === v) || [0, v ? o.name : '선택 안 함', v ? o.note : '']; return n === '기본' ? [note] : [n, note]; }; // [이름, 설명]. 이름이 그냥 '기본'이면 무엇이 기본인지만 적는다

export default function Compare({ f, night, sim }) {
  const opt = fitOpt(f.opt, f.type), list = changed(opt, f.type), rows = bill(opt, f.type), o = list.find((q) => q.id === f.at) || list[0], mine = f.got ? '받은 옵션' : '고른 옵션', right = f.full ? '전부 넣은 집' : mine, bar = useRef(null), on = useRef(null), hold = useRef(null), tap = (k, v) => sim.fun?.tap?.(k, v);
  useEffect(() => { on.current?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }, [f.at, f.full]);
  useEffect(() => { const L = sim.fun; if (L?.draw) { L.el = bar.current; L.was = null; } }, []);
  const move = (e) => { if (hold.current !== null) sim.fun?.slide?.(e.clientX - hold.current); }, up = () => { hold.current = null; };
  const key = (e) => { const d = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); sim.fun?.step?.(d); } }; // 줄을 고른 채 누른 화살표로 걸어가지 않게 한다
  const side = (v, name, tag) => { const [t, note] = say(o, v); return <p><small>{name}</small><b>{t}{tag && <i>{tag}</i>}</b>{note && <span>{note}</span>}</p>; };
  return (<>
    <div className="split" ref={bar} role="slider" tabIndex={0} aria-label="기본 집과 옵션 넣은 집의 경계" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} onKeyDown={key} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); hold.current = e.clientX - sim.fun.px(); }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <b>기본</b><b>{right}</b><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5 3.5 12 9 17.5zM15 6.5 20.5 12 15 17.5z" /></svg></i>
    </div>
    <section className="compare card" aria-label="옵션 전후 비교">
      <header>
        <div className="seg" style={{ '--n': 2 }} role="group" aria-label="비교할 집">{[[false, mine], [true, '전부 넣기']].map(([k, n]) => <button key={n} aria-pressed={f.full === k} disabled={!k && f.none} onClick={() => f.full !== k && tap('full', k)}>{n}</button>)}</div>
        <button onClick={() => tap('time', night ? 'day' : 'night')}>{night ? '낮으로' : '밤으로'}</button><button onClick={() => sim.setView('walk')}>닫기</button>
      </header>
      <div className="chips" role="group" aria-label="바뀐 옵션">{list.map((q) => <button key={q.id} ref={q === o ? on : undefined} aria-pressed={q === o} onClick={() => tap('at', q.id)}>{q.name}</button>)}</div>
      <div className="sides" aria-live="polite">{side(BASE[o.id], '기본')}{side(opt[o.id], right, tagOf(o, opt[o.id], f.type))}</div>
      <footer><span>59{f.type} 유상옵션 {rows.length}개 합계</span><b>{rows.length ? won(total(rows)) : '0원'}</b></footer>
    </section>
  </>);
}
