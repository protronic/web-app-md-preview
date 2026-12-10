import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {rewriteGithubThemeCss} from '../github-theme';
import {renderMarkdown} from '../src/markdown/pipeline';

const docPath = '/projekt/README.md';
const render = async (markdown: string, highlight = false): Promise<string> =>
  (await renderMarkdown(markdown, {docPath, highlight})).html;

describe('GitHub alerts', () => {
  it.each([
    ['NOTE', 'note', 'Note', 'octicon-info'],
    ['TIP', 'tip', 'Tip', 'octicon-lightBulb'],
    ['IMPORTANT', 'important', 'Important', 'octicon-report'],
    ['WARNING', 'warning', 'Warning', 'octicon-alert'],
    ['CAUTION', 'caution', 'Caution', 'octicon-stop'],
  ])('renders [!%s] with GitHub markup and icon', async (marker, kind, title, icon) => {
    const html = await render(`> [!${marker}]\n> Text **fett**.`);
    expect(html).toContain(`<div class="markdown-alert markdown-alert-${kind}" dir="auto">`);
    expect(html).toContain(`<p class="markdown-alert-title" dir="auto"><svg class="octicon ${icon} mr-2"`);
    expect(html).toContain(`</svg>${title}</p>`);
    expect(html).toContain('<p>Text <strong>fett</strong>.</p>');
    expect(html).not.toContain(`[!${marker}]`);
    expect(html).not.toContain('<blockquote>');
  });

  it('keeps ordinary quotes and markers with text on the same line', async () => {
    expect(await render('> Nur ein Zitat')).toContain('<blockquote>');
    expect(await render('> [!NOTE] gleich weiter')).toContain('<blockquote>');
    expect(await render('> [!UNKNOWN]\n> x')).toContain('<blockquote>');
  });
});

describe('GFM', () => {
  it('renders task lists with GitHub classes', async () => {
    const html = await render('- [x] fertig\n- [ ] offen');
    expect(html).toContain('<ul class="contains-task-list">');
    expect(html).toContain(
      '<li class="task-list-item"><input type="checkbox" checked disabled class="task-list-item-checkbox"> fertig</li>',
    );
    expect(html).toContain('<input type="checkbox" disabled class="task-list-item-checkbox"> offen');
  });

  it('renders tables with alignment', async () => {
    const html = await render('| a | b | c |\n|:--|:-:|--:|\n| 1 | 2 | 3 |');
    expect(html).toContain('<table>');
    expect(html).toContain('<th align="left">a</th>');
    expect(html).toContain('<td align="center">2</td>');
    expect(html).toContain('<td align="right">3</td>');
  });

  it('renders footnotes with prefixed ids and matching anchors', async () => {
    const html = await render('Text[^1].\n\n[^1]: Fußnote.');
    expect(html).toContain('<a href="#fn-1" id="user-content-fnref-1" data-footnote-ref=""');
    expect(html).toContain('data-md-anchor="fn-1"');
    expect(html).toContain('<li id="user-content-fn-1">');
    expect(html).toContain('<section data-footnotes="" class="footnotes">');
    expect(html).toContain('<h2 class="sr-only" id="user-content-footnote-label">Footnotes</h2>');
    expect(html).not.toContain('user-content-user-content');
  });

  it('renders strikethrough, autolinks and emoji shortcodes', async () => {
    const html = await render('~~alt~~ https://example.com :tada: :+1:');
    expect(html).toContain('<del>alt</del>');
    expect(html).toContain(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer">https://example.com</a>',
    );
    expect(html).toContain('🎉');
    expect(html).toContain('👍');
  });
});

describe('heading anchors', () => {
  it('uses GitHub slugs with user-content- ids and the link icon', async () => {
    const html = await render('# Größe & Maße\n\n## Größe & Maße\n\n### API `v2`');
    expect(html).toContain(
      '<h1><a id="user-content-größe--maße" class="anchor" aria-label="Permalink: Größe &#x26; Maße" href="#größe--maße" data-md-anchor="größe--maße"><svg class="octicon octicon-link"',
    );
    expect(html).toContain('id="user-content-größe--maße-1"');
    expect(html).toContain('id="user-content-api-v2"');
  });
});

describe('sanitizing', () => {
  it('removes scripts, event handlers, javascript: links and styles', async () => {
    const html = await render(
      [
        '<script>alert(1)</script>',
        '<img src="x.png" onerror="alert(1)" style="position:fixed">',
        '<a href="javascript:alert(1)" onclick="alert(1)">x</a>',
        '<iframe src="https://example.com"></iframe>',
        '<style>body{display:none}</style>',
        '<form action="/x"><input type="text" name="p"></form>',
      ].join('\n\n'),
    );
    expect(html).not.toMatch(/<script|onerror|onclick|javascript:|<iframe|<style|style=|<form|type="text"/);
    expect(html).toContain('data-md-src="/projekt/x.png"');
    expect(html).toContain('<a>x</a>');
  });

  it('keeps the HTML GitHub allows', async () => {
    const html = await render(
      [
        '<p align="center"><img src="a.png" width="100" height="50" align="right" alt="A"></p>',
        '<details open><summary>Mehr</summary>Inhalt</details>',
        '<kbd>Strg</kbd> x<sup>2</sup> H<sub>2</sub>O<br>',
        '<picture><source media="(prefers-color-scheme: dark)" srcset="d.png"><img src="l.png"></picture>',
        '<div align="center"><mark>m</mark> <ins>i</ins> <s>s</s></div>',
      ].join('\n\n'),
    );
    expect(html).toContain('<p align="center"><img width="100" height="50" align="right" alt="A" data-md-src="/projekt/a.png"></p>');
    expect(html).toContain('<details open><summary>Mehr</summary>Inhalt</details>');
    expect(html).toContain('<kbd>Strg</kbd> x<sup>2</sup> H<sub>2</sub>O<br>');
    expect(html).toContain('<picture><source media="(prefers-color-scheme: dark)" data-md-srcset=');
    expect(html).toContain('<div align="center"><mark>m</mark> <ins>i</ins> <s>s</s></div>');
  });

  it('prefixes ids and names from raw HTML like GitHub', async () => {
    const html = await render('<a name="oben"></a><span id="x">x</span>');
    expect(html).toContain('name="user-content-oben"');
    expect(html).toContain('id="user-content-x"');
  });
});

describe('relative paths', () => {
  it('resolves images against the folder of the document', async () => {
    const html = await render('![a](./img.png) ![b](../docs/a.png) ![c](/root.png) ![d](https://x.org/d.png)');
    expect(html).toContain('<img alt="a" data-md-src="/projekt/img.png">');
    expect(html).toContain('<img alt="b" data-md-src="/docs/a.png">');
    expect(html).toContain('<img alt="c" data-md-src="/root.png">');
    expect(html).toContain('<img src="https://x.org/d.png" alt="d" data-md-external="true">');
  });

  it('turns links into space paths, anchors and external links', async () => {
    const html = await render('[a](docs/b.md#teil-2) [b](#oben) [c](https://x.org) [d](docs/)');
    expect(html).toContain('<a href="docs/b.md#teil-2" data-md-path="/projekt/docs/b.md" data-md-hash="teil-2">a</a>');
    expect(html).toContain('<a href="#oben" data-md-anchor="oben">b</a>');
    expect(html).toContain('<a href="https://x.org" target="_blank" rel="noopener noreferrer">c</a>');
    expect(html).toContain('data-md-path="/projekt/docs" data-md-hash="" data-md-folder="true"');
  });

  it('resolves every srcset candidate of the space', async () => {
    const html = await render('<picture><source srcset="a.png 1x, /b.png 2x, https://x.org/c.png 3x"><img src="a.png"></picture>');
    const value = /data-md-srcset="([^"]+)"/.exec(html)?.[1].replace(/&#x22;/g, '"');
    expect(JSON.parse(value ?? '[]')).toEqual([
      {path: '/projekt/a.png', descriptor: '1x'},
      {path: '/b.png', descriptor: '2x'},
      {url: 'https://x.org/c.png', descriptor: '3x'},
    ]);
  });
});

describe('math, code and diagrams', () => {
  it('renders $…$, $$…$$ and ```math with KaTeX', async () => {
    const result = await renderMarkdown('Inline $a^2$.\n\n$$\nb^2\n$$\n\n```math\nc^2\n```', {docPath, highlight: false});
    expect(result.math).toBe(true);
    expect(result.html.match(/class="katex"/g)?.length).toBe(3);
    expect(result.html.match(/class="katex-display"/g)?.length).toBe(2);
  });

  it('shows invalid math as source instead of failing', async () => {
    const html = await render('$\\frac{1}{$');
    expect(html).toContain('katex-error');
  });

  it('highlights code with GitHub grammars and classes', async () => {
    const result = await renderMarkdown('```js\nconst a = 1;\n```\n\n```unbekannt\nx\n```', {docPath});
    expect(result.html).toContain('<div class="highlight highlight-source-js notranslate"><pre><span class="pl-k">const</span>');
    expect(result.html).toContain('<pre><code class="language-unbekannt">x\n</code></pre>');
    expect(result.unknownLanguages).toEqual(['unbekannt']);
  });

  it('keeps mermaid blocks as placeholders for the viewer', async () => {
    const result = await renderMarkdown('```mermaid\ngraph TD; A-->B\n```', {docPath});
    expect(result.mermaid).toBe(1);
    expect(result.html).toBe('<div class="md-mermaid"><pre class="md-mermaid-source">graph TD; A-->B\n</pre></div>');
  });
});

describe('example README', () => {
  it('renders the fixture without scripts', async () => {
    const source = readFileSync(new URL('../examples/README.md', import.meta.url), 'utf8');
    const result = await renderMarkdown(source, {docPath: '/README.md'});
    expect(result.mermaid).toBe(1);
    expect(result.math).toBe(true);
    expect(result.unknownLanguages).toEqual([]);
    expect(result.html).not.toMatch(/<script|onerror|javascript:/);
    expect(result.html.match(/markdown-alert-title/g)?.length).toBe(5);
  });
});

describe('theme css', () => {
  it('makes github-markdown-css follow the OpenCloud theme instead of the OS', () => {
    const css = readFileSync(new URL('../node_modules/github-markdown-css/github-markdown.css', import.meta.url), 'utf8');
    const rewritten = rewriteGithubThemeCss(css);
    expect(rewritten).not.toContain('prefers-color-scheme');
    expect(rewritten).toContain('.md-preview--dark .markdown-body {\n    /*dark */');
    expect(rewritten).toContain('@media all {\n  .markdown-body {\n    /*light */');
  });
});
