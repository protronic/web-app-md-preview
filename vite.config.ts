import {defineConfig} from '@opencloud-eu/extension-sdk';
import {buildInfoDefine} from './build-info';
import {githubThemeCss} from './github-theme';

export default defineConfig({
  name: 'md-preview',
  define: buildInfoDefine(),
  plugins: [githubThemeCss()],
  build: {
    outDir: 'dist/web',
    emptyOutDir: true,
  },
});
