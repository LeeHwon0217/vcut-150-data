import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base: 기본 './' (리포지토리 경로와 무관하게 동작). 필요 시 VITE_BASE_PATH=/repo-name/ 으로 덮어쓰기.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = env.VITE_BASE_PATH || './';

  return {
    base,
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg'],
        pwaAssets: {
          image: 'public/icon.svg',
          preset: 'minimal-2023',
          overrideManifestIcons: true,
        },
        manifest: {
          name: 'V-CUT 150',
          short_name: 'V-CUT 150',
          description: '150일 역삼각형 컷팅 트래커 — 60분 컷, No-Typing 입력, GitHub 동기화',
          lang: 'ko',
          theme_color: '#09090b',
          background_color: '#09090b',
          display: 'standalone',
          orientation: 'portrait',
          start_url: './',
          scope: './',
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
          cleanupOutdatedCaches: true,
          // GitHub API 요청은 캐싱하지 않음 (runtimeCaching 미설정 → 네트워크 직통)
        },
      }),
    ],
  };
});
