// facts.json → docs/공식자료_발췌.md  (npm run docs)
import fs from 'node:fs';
const f = JSON.parse(fs.readFileSync(new URL('../src/data/facts.json', import.meta.url)));
const { meta } = f, esc = (s) => String(s).replaceAll('|', '/');
const n = (t) => f.sections.flatMap((s) => s.items).filter((i) => i[2] === t).length;
const out = [
  `# ${meta.name} 공식 자료 발췌`, '',
  `- 단지: ${meta.block}`, `- 확인한 날: ${meta.checked}`, `- ${meta.notice}`, '',
  '이 문서는 `src/data/facts.json`에서 자동으로 만들어요. 고칠 때는 JSON을 고치고 `npm run docs`를 실행하세요.', '',
  '## 구분', '', '| 표시 | 뜻 | 항목 수 |', '|---|---|---|',
  `| 확인 | 공식 자료에 적혀 있는 내용 | ${n('확인')} |`, `| 추정 | ${meta.estimate}. 공개 치수가 없는 값 | ${n('추정')} |`, `| 미확인 | 공식 자료에서 찾지 못한 내용. 화면에도 미확인으로 표시 | ${n('미확인')} |`, `| 연출 | 보기 좋게 넣은 배경과 소품 | ${n('연출')} |`, '',
  '## 출처', '', '| 기호 | 자료 | 주소 |', '|---|---|---|', ...Object.entries(meta.sources).map(([k, s]) => `| ${k} | ${s.name} | <${s.url}> |`), '',
  '## 동호수표', '', '| 동 | 최고층 | 호 라인 (타입, 층) |', '|---|---|---|',
  ...Object.entries(f.dongs).map(([d, v]) => `| ${d}동 | ${v.top}층 | ${Object.entries(v.lines).map(([l, [t, a, b]]) => `${l}호 59${t} ${a}~${b}층`).join(', ')} |`), '',
  ...f.sections.flatMap((s) => [`## ${s.title}`, '', '| 항목 | 내용 | 구분 | 근거 |', '|---|---|---|---|', ...s.items.map((i) => `| ${i.map(esc).join(' | ')} |`), '']),
];
fs.writeFileSync(new URL('../docs/공식자료_발췌.md', import.meta.url), out.join('\n'));
console.log('docs/공식자료_발췌.md 작성');
