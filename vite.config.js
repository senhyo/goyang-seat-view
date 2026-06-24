import { defineConfig } from 'vite'

export default defineConfig({
  // 상대 경로로 빌드 → GitHub Pages 하위 경로(/<repo>/)에서도 자산이 정상 로드됨
  base: './',
  server: { open: true },
})
