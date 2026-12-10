// github-markdown-css switches between its light and dark colours with
// `prefers-color-scheme`, i.e. the operating system. The preview follows the
// OpenCloud theme instead (light/dark can differ from the OS), so the two
// media blocks are rewritten at build time:
//   light colours: always on `.markdown-body` (the default)
//   dark colours:  on `.md-preview--dark .markdown-body` (higher specificity)
// App.vue sets `md-preview--dark` when OpenCloud's theme is dark.
import type {Plugin} from 'vite';

const DARK = /@media \(prefers-color-scheme: dark\) \{\s*\.markdown-body, \[data-theme="dark"\] \{/;
const LIGHT = /@media \(prefers-color-scheme: light\) \{\s*\.markdown-body, \[data-theme="light"\] \{/;

export function rewriteGithubThemeCss(css: string): string {
  if (!DARK.test(css) || !LIGHT.test(css)) {
    throw new Error('github-markdown-css: colour scheme blocks not found, check the css version');
  }
  return css
    .replace(DARK, '@media all {\n  .md-preview--dark .markdown-body {')
    .replace(LIGHT, '@media all {\n  .markdown-body {');
}

export function githubThemeCss(): Plugin {
  return {
    name: 'md-preview-github-theme-css',
    enforce: 'pre',
    transform(code, id) {
      if (!/github-markdown-css[\\/]github-markdown\.css(\?.*)?$/.test(id)) return null;
      return {code: rewriteGithubThemeCss(code), map: null};
    },
  };
}
