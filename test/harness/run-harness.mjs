#!/usr/bin/env node
// Browser test of src/App.vue against the mocked space ../../examples.
//
// Prerequisites: `pnpm run harness` (vite dev server on port 5324) and a
// Chromium binary (HARNESS_CHROMIUM, defaults to the preinstalled
// Playwright browser). Writes screenshots (light and dark) to
// test/harness/screenshots/.
//
// Opens examples/README.md and checks what GitHub shows: images relative to
// the document and to the space root (loaded through the mocked WebDAV read
// as blob URLs), theme dependent <picture>, missing files, alerts, tables,
// task lists, KaTeX, mermaid, highlighted code, anchors, sanitizing, links to
// other Markdown files, folders and external sites, reload and the dark theme.
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright-core';

const BASE = process.env.HARNESS_URL ?? 'http://localhost:5324/';
const SCREENSHOTS = new URL('./screenshots/', import.meta.url);
mkdirSync(SCREENSHOTS, {recursive: true});

const browser = await chromium.launch({
  executablePath: process.env.HARNESS_CHROMIUM ?? '/opt/pw-browsers/chromium',
});
const page = await browser.newPage({viewport: {width: 1280, height: 900}});
const consoleLines = [];
page.on('console', (msg) => consoleLines.push(`[${msg.type()}] ${msg.text()}`));
page.on('pageerror', (err) => consoleLines.push(`[pageerror] ${err.message}`));
page.on('dialog', (dialog) => {
  consoleLines.push(`[dialog] ${dialog.message()}`);
  void dialog.dismiss();
});

// Nothing may leave the server: requests to other hosts fail (like the CSP
// of OpenCloud blocks them) and are recorded.
const external = [];
await page.route('**/*', (route) => {
  const url = new URL(route.request().url());
  if (url.hostname === 'localhost' || url.protocol === 'blob:' || url.protocol === 'data:') return route.continue();
  external.push(url.href);
  return route.abort();
});

// Stands for a dark OpenCloud theme: the host sets these on <html>.
const DARK_THEME = {
  '--oc-role-surface': '#111415',
  '--oc-role-surface-container': '#1d2021',
  '--oc-role-surface-container-highest': '#323537',
  '--oc-role-on-surface': '#e1e3e4',
  '--oc-role-on-surface-variant': '#bfc8cc',
  '--oc-role-outline-variant': '#40484c',
};

const problems = [];
const check = (condition, message) => {
  if (!condition) problems.push(message);
};
const ready = () => page.waitForSelector('.md-preview[data-md-state="ready"]', {timeout: 60000});
const mermaidReady = () => page.waitForSelector('.md-mermaid[data-md-rendered="true"] svg', {timeout: 60000});
const canvasTop = (selector) =>
  page.evaluate((sel) => {
    const target = document.querySelector(sel);
    const canvas = document.querySelector('.md-canvas');
    return target && canvas ? target.getBoundingClientRect().top - canvas.getBoundingClientRect().top : null;
  }, selector);

/** Full document screenshot: the scrolling canvas is unrolled for the shot. */
async function screenshot(name) {
  await page.evaluate(() => {
    const style = document.createElement('style');
    style.id = 'harness-unroll';
    style.textContent = '#host, .md-preview { height: auto !important; } .md-canvas { overflow: visible !important; }';
    document.head.append(style);
  });
  await page.waitForTimeout(300);
  await page.screenshot({path: new URL(`${name}.png`, SCREENSHOTS).pathname, fullPage: true});
  await page.evaluate(() => document.getElementById('harness-unroll')?.remove());
}

try {
  await page.goto(BASE, {waitUntil: 'networkidle'});
  await ready();
  await mermaidReady();

  // 1. Images of the space: relative, /-absolute, SVG via <img>, all blob URLs.
  const images = await page.evaluate(() =>
    [...document.querySelectorAll('.markdown-body img')].map((img) => ({
      alt: img.alt,
      src: img.getAttribute('src') ?? '',
      width: img.naturalWidth,
      path: img.dataset.mdSrc ?? '',
    })),
  );
  const byAlt = (alt) => images.find((image) => image.alt === alt);
  for (const [alt, path, width] of [
    ['Landschaft', '/docs/bild.png', 480],
    ['Landschaft klein', '/docs/bild.png', 480],
    ['Logo', '/docs/logo.svg', 96],
  ]) {
    const image = byAlt(alt);
    check(image?.path === path, `image "${alt}" should resolve to ${path}, got ${image?.path}`);
    check(image?.src.startsWith('blob:'), `image "${alt}" should be a blob URL, got ${image?.src}`);
    check(image?.width === width, `image "${alt}" should load (${width} px), got ${image?.width}`);
  }
  const reads = await page.evaluate(() => window.__harness.reads);
  check(reads.includes('/docs/bild.png') && reads.includes('/docs/logo.svg'), `images should be read via WebDAV: ${reads}`);
  check(reads.filter((path) => path === '/docs/bild.png').length === 1, 'the same image should be read once');
  check((await page.locator('.markdown-body svg title, .markdown-body svg script').count()) === 0, 'SVG files must not be inlined');
  check(!(await page.title()).includes('ran'), 'no script of the document or of an SVG may run');

  // Missing file and blocked external image: a placeholder with the address.
  const missing = await page.locator('.md-missing').allTextContents();
  check(missing.includes('Bild nicht gefunden: /docs/fehlt.png'), `missing image placeholder: ${missing}`);
  check(
    missing.some((text) => text.startsWith('Externes Bild nicht geladen: https://img.shields.io/')),
    `external image placeholder: ${missing}`,
  );

  // <picture>: the light source in the light theme.
  const picture = () =>
    page.evaluate(() => {
      const source = document.querySelector('.markdown-body picture source');
      const img = document.querySelector('.markdown-body picture img');
      return {media: source?.media, currentIsSource: img?.currentSrc === source?.srcset, loaded: img?.naturalWidth};
    });
  const lightPicture = await picture();
  check(lightPicture.media === 'not all' && !lightPicture.currentIsSource, `light theme should show hell.svg: ${JSON.stringify(lightPicture)}`);
  check(lightPicture.loaded === 240, `picture image should load, got ${lightPicture.loaded}`);

  // 2. Alerts with GitHub's markup and icons.
  const alerts = await page.evaluate(() =>
    [...document.querySelectorAll('.markdown-alert')].map((alert) => ({
      kind: [...alert.classList].find((name) => name.startsWith('markdown-alert-')),
      title: alert.querySelector('.markdown-alert-title')?.textContent,
      icon: !!alert.querySelector('.markdown-alert-title svg.octicon'),
      border: getComputedStyle(alert).borderLeftColor,
    })),
  );
  check(
    JSON.stringify(alerts.map((alert) => alert.title)) === JSON.stringify(['Note', 'Tip', 'Important', 'Warning', 'Caution']),
    `alerts: ${JSON.stringify(alerts)}`,
  );
  check(alerts.every((alert) => alert.icon), 'every alert should have its octicon');
  check(alerts[0]?.border === 'rgb(9, 105, 218)', `NOTE should have GitHub's blue border, got ${alerts[0]?.border}`);

  // 3. Tables, task lists, footnotes, <details>, <kbd>.
  check((await page.locator('.markdown-body table th').count()) === 3, 'table should have 3 columns');
  check((await page.locator('.markdown-body input.task-list-item-checkbox[disabled]').count()) === 3, 'three task list checkboxes');
  check((await page.locator('.markdown-body section.footnotes li#user-content-fn-1').count()) === 1, 'footnote');
  check((await page.locator('.markdown-body details > summary').count()) === 1, 'details/summary should stay');
  check((await page.locator('.markdown-body kbd').count()) === 2, 'kbd should stay');
  check(await page.locator('.markdown-body').getByText('🎉').count(), 'emoji shortcode :tada:');

  // 4. KaTeX (inline, $$ and ```math) and mermaid.
  check((await page.locator('.markdown-body .katex').count()) === 3, 'three KaTeX formulas');
  check((await page.locator('.markdown-body .katex-display').count()) === 2, 'two display formulas');
  const katexFont = await page.evaluate(() => getComputedStyle(document.querySelector('.katex')).fontFamily);
  check(katexFont.includes('KaTeX_Main'), `KaTeX CSS should apply, got ${katexFont}`);
  const mermaidText = await page.locator('.md-mermaid svg').textContent();
  check(mermaidText.includes('GitHub-Vorschau'), 'mermaid diagram should contain its labels');

  // 5. Code with GitHub's grammar classes.
  check((await page.locator('.highlight-source-js .pl-k').count()) > 0, 'JavaScript should be highlighted');
  check((await page.locator('.highlight-source-python .pl-en').count()) > 0, 'Python should be highlighted');
  check((await page.locator('.highlight-source-shell').count()) === 1, 'shell should be highlighted');

  // 6. Sanitizing: no script, no handler, no javascript: link.
  const html = await page.evaluate(() => document.querySelector('.markdown-body').innerHTML);
  check(!/<script|onerror=|javascript:/.test(html), 'document HTML must be sanitized');

  // 7. Heading anchors: ids like GitHub, the icon shows on hover, TOC links scroll.
  check((await page.locator('h2 > a.anchor#user-content-mathematik').count()) === 1, 'heading anchor id');
  await page.hover('h2:has(#user-content-bilder)');
  const iconVisible = await page.evaluate(
    () => getComputedStyle(document.querySelector('#user-content-bilder .octicon-link')).visibility,
  );
  check(iconVisible === 'visible', `anchor icon should show on hover, got ${iconVisible}`);
  await page.click('a[href="#mathematik"]');
  const mathTop = await canvasTop('#user-content-mathematik');
  check(mathTop !== null && Math.abs(mathTop) < 40, `TOC link should scroll to the heading, top ${mathTop}`);
  await page.click('a[data-footnote-ref]');
  const footnoteTop = await canvasTop('#user-content-fn-1');
  // The footnotes end the document: scrolled into view, not necessarily to the top.
  check(footnoteTop !== null && footnoteTop >= 0 && footnoteTop < 820, `footnote link should scroll, top ${footnoteTop}`);

  // 7a. "Bearbeiten" opens the text editor (write permission in the harness).
  check((await page.getAttribute('.md-edit', 'href')) === '/text-editor/harness/README.md', 'edit button should link to the editor');
  await page.click('.md-edit');
  check((await page.evaluate(() => window.editorOpened)) === 1, 'edit button should open the editor in the same tab');

  // 7b. "Permalink kopieren": the link of this preview plus the heading jumped to last.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.click('a[href="#mathematik"]');
  await page.click('.md-copy-permalink');
  const permalink = await page.evaluate(() => navigator.clipboard.readText());
  check(permalink.endsWith('#mathematik'), `permalink should carry the heading, got ${permalink}`);
  check(permalink.startsWith(BASE), `permalink should point to this preview, got ${permalink}`);
  check((await page.locator('.md-status').textContent()).includes('Permalink kopiert'), 'copy should be confirmed');

  // 7c. "Quelltext kopieren" appears with the source view and copies the Markdown.
  check((await page.locator('.md-copy-source').count()) === 0, 'copy source button only in the source view');
  await page.click('.md-toggle-source');
  await page.click('.md-copy-source');
  const copiedSource = await page.evaluate(() => navigator.clipboard.readText());
  check(copiedSource.startsWith('# Beispiel-README'), `source should be copied, got ${copiedSource.slice(0, 40)}`);
  check((await page.locator('.md-status').textContent()).includes('Quelltext kopiert'), 'source copy should be confirmed');
  await page.click('.md-toggle-source');

  // 8. External links open in a new tab without opener.
  const externalLink = await page.evaluate(() => {
    const link = [...document.querySelectorAll('.markdown-body a')].find((a) => a.textContent === 'OpenCloud');
    return {target: link?.target, rel: link?.rel};
  });
  check(externalLink.target === '_blank' && externalLink.rel === 'noopener noreferrer', `external link: ${JSON.stringify(externalLink)}`);
  check(external.every((url) => url.startsWith('https://img.shields.io/')), `unexpected external requests: ${external}`);

  // 9. Light screenshot, then the dark OpenCloud theme.
  await page.evaluate(() => document.querySelector('.md-canvas').scrollTo(0, 0));
  await screenshot('hell');
  const lightBg = await page.evaluate(() => getComputedStyle(document.querySelector('.markdown-body')).backgroundColor);
  check(lightBg === 'rgb(255, 255, 255)', `light canvas should be white, got ${lightBg}`);
  await page.evaluate((theme) => {
    const root = document.documentElement;
    for (const [name, value] of Object.entries(theme)) root.style.setProperty(name, value);
    root.style.colorScheme = 'dark';
    root.dataset.colorScheme = 'dark';
  }, DARK_THEME);
  await page.waitForSelector('.md-preview.md-preview--dark[data-md-state="ready"]', {timeout: 60000});
  await mermaidReady();
  const dark = await page.evaluate(() => ({
    body: getComputedStyle(document.querySelector('.markdown-body')).backgroundColor,
    text: getComputedStyle(document.querySelector('.markdown-body')).color,
    toolbar: getComputedStyle(document.querySelector('.md-toolbar')).backgroundColor,
    keyword: getComputedStyle(document.querySelector('.highlight-source-js .pl-k')).color,
  }));
  check(dark.body === 'rgb(13, 17, 23)', `dark canvas should be GitHub's #0d1117, got ${dark.body}`);
  check(dark.text === 'rgb(240, 246, 252)', `dark text should be GitHub's #f0f6fc, got ${dark.text}`);
  check(dark.toolbar === 'rgb(29, 32, 33)', `toolbar should follow --oc-role-surface-container, got ${dark.toolbar}`);
  check(dark.keyword === 'rgb(255, 123, 114)', `dark syntax colours, got ${dark.keyword}`);
  const darkPicture = await picture();
  check(darkPicture.media === 'all' && darkPicture.currentIsSource, `dark theme should show dunkel.svg: ${JSON.stringify(darkPicture)}`);
  await screenshot('dunkel');

  // 10. Source view.
  await page.click('button:has-text("Quelltext anzeigen")');
  const sourceText = await page.textContent('.md-source');
  check(sourceText.startsWith('# Beispiel-README'), 'source view should show the raw Markdown');
  check(!(await page.locator('.markdown-body').isVisible()), 'preview hidden in source view');
  await page.click('button:has-text("Vorschau anzeigen")');
  check(await page.locator('.markdown-body').isVisible(), 'preview back');

  // 11. About dialog with the note.
  await page.click('button[aria-label="Über GitHub-Vorschau"]');
  const about = await page.textContent('.md-dialog');
  check(about.includes('Vorschau wie auf GitHub; Abweichungen möglich.'), 'about dialog note');
  await page.click('.md-dialog button:has-text("Schließen")');

  // 12. Folder link: the file list; missing target: a notice.
  await page.click('a:has-text("Ordner docs")');
  let opened = await page.evaluate(() => window.__harness.opened.at(-1));
  check(opened?.path === '/docs' && opened.folder === true, `folder link: ${JSON.stringify(opened)}`);

  // 13. Link to another Markdown file: opens in the preview at its anchor,
  // its relative image resolves against docs/.
  await page.click('a:has-text("Anleitung, Schritt 2")');
  await page.waitForSelector('h1:has-text("Anleitung")', {timeout: 30000});
  await ready();
  check((await page.evaluate(() => window.__currentPath())) === '/docs/anleitung.md', 'should open docs/anleitung.md');
  opened = await page.evaluate(() => window.__harness.opened.at(-1));
  check(opened?.hash === 'schritt-2', `link hash: ${JSON.stringify(opened)}`);
  const step = await page.evaluate(() => {
    const img = document.querySelector('.markdown-body img[alt="Landschaft"]');
    return {path: img?.dataset.mdSrc, width: img?.naturalWidth};
  });
  check(step.path === '/docs/bild.png' && step.width === 480, `image next to anleitung.md: ${JSON.stringify(step)}`);
  const absoluteLogo = await page.getAttribute('a:has-text("Logo mit absolutem Pfad")', 'data-md-path');
  check(absoluteLogo === '/docs/logo.svg', `absolute link: ${absoluteLogo}`);
  check((await page.textContent('.md-file-name')) === 'anleitung.md', 'toolbar shows the file name');

  // ... and back to the README at #mathematik.
  await page.click('a:has-text("Mathematik in der README")');
  await page.waitForSelector('h1:has-text("Beispiel-README")', {timeout: 30000});
  await ready();
  await page.waitForTimeout(300);
  const backTop = await canvasTop('#user-content-mathematik');
  check(backTop !== null && Math.abs(backTop) < 40, `README should open at #mathematik, top ${backTop}`);

  // 14. Reload and change notification show a changed file.
  await page.evaluate(() => window.__edits.set('/README.md', '# Geändert\n\nNeuer Text.'));
  await page.click('button:has-text("Neu laden")');
  await page.waitForSelector('h1:has-text("Geändert")', {timeout: 30000});
  await page.evaluate(() => {
    window.__edits.set('/README.md', '# Wieder geändert\n\n> [!TIP]\n> Automatisch.');
    window.__fileChanged('res-/README.md');
  });
  await page.waitForSelector('h1:has-text("Wieder geändert")', {timeout: 30000});
  await page.evaluate(() => window.__fileChanged('res-/anderes.md'));

  const errors = await page.evaluate(() => window.__harness.errors);
  check(errors.length === 0, `page errors: ${errors.join('; ')}`);
  const consoleErrors = consoleLines.filter(
    (line) => (line.startsWith('[error]') || line.startsWith('[pageerror]') || line.startsWith('[dialog]')) &&
      !line.includes('net::ERR_FAILED') && !line.includes('Failed to load resource'),
  );
  check(consoleErrors.length === 0, `console errors: ${consoleErrors.join('\n')}`);
} catch (error) {
  problems.push(`harness crashed: ${error.stack ?? error}`);
} finally {
  await browser.close();
}

if (problems.length) {
  console.error(`FAIL (${problems.length})`);
  for (const problem of problems) console.error(` - ${problem}`);
  if (consoleLines.length) console.error(consoleLines.slice(-30).join('\n'));
  process.exit(1);
}
console.log('OK: GitHub-Vorschau harness passed (screenshots in test/harness/screenshots/)');
