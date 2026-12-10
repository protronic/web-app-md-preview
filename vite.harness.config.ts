import {fileURLToPath} from 'node:url';
import vue from '@vitejs/plugin-vue';
import {defineConfig} from 'vite';
import {buildInfoDefine} from './build-info';
import {githubThemeCss} from './github-theme';

// Dev-only config for test/harness: mounts src/App.vue the same way the
// OpenCloud AppWrapper does, without Module Federation.
export default defineConfig({
  root: 'test/harness',
  plugins: [vue(), githubThemeCss()],
  define: buildInfoDefine(),
  server: {
    port: 5324,
    strictPort: true,
    // The harness imports src/ and reads ../examples (the mocked space).
    fs: {
      allow: [
        fileURLToPath(new URL('.', import.meta.url)),
        fileURLToPath(new URL('./examples', import.meta.url)),
      ],
    },
  },
});
