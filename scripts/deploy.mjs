// 빌드한 dist만 gh-pages 가지에 올린다. GitHub Pages가 그 가지를 그대로 보여 준다
import { execFileSync } from 'node:child_process';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', env: { ...process.env, GIT_INDEX_FILE: '.git/index-pages' } }).trim();
git('read-tree', '--empty'); git('add', '-f', 'dist'); // 평소 쓰는 스테이징과 섞이지 않게 임시 목록을 쓴다
const commit = git('commit-tree', git('write-tree', '--prefix=dist/'), '-m', git('log', '-1', '--format=%B'));
git('push', '-f', 'origin', `${commit}:refs/heads/gh-pages`); console.log('올렸어요. 1~2분 뒤에 주소에서 바뀌어요.');
