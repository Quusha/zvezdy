import { defineConfig } from 'vite';

// Адрес на GitHub Pages: https://<пользователь>.github.io/<репозиторий>/
// BASE задаётся в GitHub Actions, локально страница открывается от корня.
export default defineConfig({
  base: process.env.BASE ?? '/',
  build: { target: 'es2020', assetsInlineLimit: 0, cssCodeSplit: false },
});
