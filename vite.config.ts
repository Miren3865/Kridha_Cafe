import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';
import path from 'path';
import {defineConfig} from 'vite';
import {OLD_BROWSERS, oldBrowserCss} from './old-browsers/oldBrowsers';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Old browsers (TVs, old phones) get their own JavaScript and styles: see old-browsers/oldBrowsers.ts
      legacy({
        targets: OLD_BROWSERS,
        modernTargets: ['chrome>=94', 'edge>=94', 'firefox>=93', 'safari>=16.4', 'ios>=16.4'],
      }),
      oldBrowserCss(),
    ],
    build: {
      cssCodeSplit: false, // one style file, so the page can choose the old or the new one
      cssTarget: ['chrome111', 'safari16.4', 'firefox128'],
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
