import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base를 상대 경로로 두면 GitHub Pages의 어떤 저장소 이름에서도 그대로 열린다
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5207, strictPort: true },
  preview: { port: 5208, strictPort: true },
  // target: 몇 해 지난 휴대폰 브라우저에서도 화면 배치가 깨지지 않게 옛 문법으로 낮춘다
  // three는 거의 안 바뀌니 따로 나눠서, 앱을 고쳐 올려도 다시 받지 않게 한다
  build: { target: ['chrome100', 'safari15'], chunkSizeWarningLimit: 900, assetsInlineLimit: 0, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } } } },
});
