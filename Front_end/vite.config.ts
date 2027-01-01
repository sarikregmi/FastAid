import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Serves login.html at / in dev and preview, and outputs dist/index.html
      // alongside dist/login.html so static preview hosts continue to resolve /.
      {
        name: 'serve-login-html',
        configureServer(server) {
          server.middlewares.use((req, _res, next) => {
            if (req.url === '/' || req.url === '/index.html' || req.url?.startsWith('/?')) {
              const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
              req.url = `/login.html${query}`;
            }
            next();
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use((req, _res, next) => {
            if (req.url === '/' || req.url === '/index.html' || req.url?.startsWith('/?')) {
              const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
              req.url = `/login.html${query}`;
            }
            next();
          });
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const builtLogin = path.resolve(__dirname, 'dist/login.html');
          const builtIndex = path.resolve(__dirname, 'dist/index.html');
          if (fs.existsSync(builtLogin)) {
            fs.copyFileSync(builtLogin, builtIndex);
          }
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          login: path.resolve(__dirname, 'login.html'),
          opd: path.resolve(__dirname, 'opd.html'),
        },
      },
    },
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      proxy: {
        '/api': 'http://127.0.0.1:5000',
        '/ai-api': {
          target: 'http://127.0.0.1:5001',
          rewrite: (url) => url.replace(/^\/ai-api/, ''),
        },
      },
      allowedHosts: ['.ts.net'],
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
