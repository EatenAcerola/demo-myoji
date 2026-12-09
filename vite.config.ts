import { defineConfig } from 'vite';

// GitHub Pages ではリポジトリ名のサブパス（/<repo>/）で公開される。
// Actions から BASE_PATH を渡す。ローカルでは "/"。
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  build: { target: 'es2020' },
  test: { environment: 'node' },
} as any);
