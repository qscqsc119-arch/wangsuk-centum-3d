// 방 치수와 줄자의 화면. 위에서 본 그림에 얹는 선(SizeRule)은 play/mine.js가 장면마다 옮긴다
import { CEIL } from './data/units.js';
import { LIST, cm } from './data/size.js';
import { set } from './store.js';
import './mine.css';

export const SizeRule = ({ sim }) => <svg className="rule size" aria-hidden="true" ref={(e) => { sim.own.svg = e; }}><path className="gap" /><path className="tape" /><g>{[0, 1].map((i) => <circle key={i} r="11" />)}</g><g>{[0, 1, 2].map((i) => <text key={i} className={i === 2 ? 'long' : ''} />)}</g><g className="names">{LIST.map((n) => <text key={n} />)}</g></svg>;

export default function Size({ f, sim, slim }) {
  const own = sim.own;
  return (
    <aside className={`panel card mine${slim ? ' sheet' : ''}`} aria-label="방 치수와 줄자">
      <header><h2>방 치수와 줄자</h2><button className="main" onClick={() => own.walk()}>걸어서 보기</button></header>
      <div className="scroll">
        <p className="why" role="status"><b>줄자</b>{f.tape === 2 ? cm(f.long) : f.tape === 1 ? '끝점을 눌러 주세요' : '두 곳을 누르면 길이를 재요'}{f.tape > 0 && <button className="link" onClick={() => own.wipe()}>지우기</button>}</p>
        <div className="rooms3" role="group" aria-label="방">{f.sizes.map((q) => <button key={q.n} aria-pressed={f.room === q.n} onClick={() => own.go(q.n)}><b>{q.n}</b><small>{Math.round(q.w * 100)} × {Math.round(q.d * 100)}</small></button>)}</div>
        <p className="mini">숫자는 가로 × 세로(cm)예요. 천장 높이는 {CEIL}m예요. 줄자 끝을 끌면 옮겨져요.</p>
        <p className="mini">공개된 치수가 없어 평면도 비례로 어림했어요. 실제와 10cm 넘게 다를 수 있으니, 가구를 살 때는 꼭 직접 재 보세요. <button className="link" onClick={() => set({ notice: true })}>자료 보기</button></p>
      </div>
    </aside>
  );
}
