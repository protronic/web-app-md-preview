/**
 * Rehype plugins that add GitHub's own markup after sanitizing: alerts,
 * heading anchors, task list classes, mermaid placeholders and the
 * resolution of relative links and images. They run on trusted output of
 * the sanitizer, so the markup they add (SVG icons, classes, data
 * attributes) is not filtered again.
 */
import GithubSlugger from 'github-slugger';
import type {Element, ElementContent, Properties, Root, Text} from 'hast';
import {toString} from 'hast-util-to-string';
import {h, s} from 'hastscript';
import {visit, SKIP} from 'unist-util-visit';
import {OCTICONS, type OcticonName} from './octicons';
import {parseSrcset, resolveUrl} from './paths';

export function octicon(name: OcticonName, className: string): Element {
  return s(
    'svg',
    {
      className: ['octicon', className],
      viewBox: '0 0 16 16',
      version: '1.1',
      width: 16,
      height: 16,
      ariaHidden: 'true',
    },
    [s('path', {d: OCTICONS[name]})],
  );
}

function classes(node: Element): string[] {
  const value = node.properties.className;
  return Array.isArray(value) ? value.map(String) : [];
}

const ALERTS = {
  note: {title: 'Note', icon: 'info'},
  tip: {title: 'Tip', icon: 'lightBulb'},
  important: {title: 'Important', icon: 'report'},
  warning: {title: 'Warning', icon: 'alert'},
  caution: {title: 'Caution', icon: 'stop'},
} as const satisfies Record<string, {title: string; icon: OcticonName}>;

const ALERT_MARKER = /^\s*\[!(note|tip|important|warning|caution)\][ \t]*(?:\r?\n|$)/i;

/**
 * GitHub alerts: a blockquote whose first line is `[!NOTE]` (TIP, IMPORTANT,
 * WARNING, CAUTION) becomes
 * `<div class="markdown-alert markdown-alert-note"><p class="markdown-alert-title">…`.
 */
export function rehypeGithubAlerts() {
  return (tree: Root) => {
    visit(tree, 'element', (node, index, parent) => {
      if (node.tagName !== 'blockquote' || !parent || index === undefined) return;
      const firstParagraph = node.children.find(
        (child): child is Element => child.type === 'element',
      );
      if (!firstParagraph || firstParagraph.tagName !== 'p') return;
      const firstText = firstParagraph.children[0];
      if (!firstText || firstText.type !== 'text') return;
      const match = ALERT_MARKER.exec(firstText.value);
      // The marker must stand alone on its line: `[!NOTE] text` is no alert.
      if (!match) return;
      const endsLine = /\n$/.test(match[0]);
      const next = firstParagraph.children[1];
      if (!endsLine && next && !(next.type === 'element' && next.tagName === 'br')) {
        // `[!NOTE]**text**`: inline markup on the marker line.
        return;
      }
      firstText.value = firstText.value.slice(match[0].length);
      // Drop what is left of the marker line (empty text, a hard break).
      while (firstParagraph.children.length) {
        const head = firstParagraph.children[0];
        if (head.type === 'text' && head.value.trim() === '') firstParagraph.children.shift();
        else if (head.type === 'element' && head.tagName === 'br') firstParagraph.children.shift();
        else break;
      }
      const content = node.children.filter((child) => child !== firstParagraph || firstParagraph.children.length > 0);
      const kind = match[1].toLowerCase() as keyof typeof ALERTS;
      const {title, icon} = ALERTS[kind];
      const alert = h('div', {className: ['markdown-alert', `markdown-alert-${kind}`], dir: 'auto'}, [
        h('p', {className: ['markdown-alert-title'], dir: 'auto'}, [octicon(icon, 'octicon-' + icon + ' mr-2'), title]),
        ...content,
      ]);
      parent.children[index] = alert;
      return SKIP;
    });
  };
}

const HEADING = /^h[1-6]$/;

/**
 * Heading anchors like GitHub: the id is `user-content-` plus the slug of the
 * heading text (github-slugger, duplicates get `-1`, `-2`), the link icon
 * appears on hover and points to `#slug`.
 */
export function rehypeGithubHeadings() {
  return (tree: Root) => {
    const slugger = new GithubSlugger();
    visit(tree, 'element', (node) => {
      if (!HEADING.test(node.tagName)) return;
      // The visually hidden "Footnotes" label gets no anchor on GitHub either.
      if (classes(node).includes('sr-only')) return;
      const text = toString(node).trim();
      const slug = slugger.slug(text);
      if (!slug) return;
      const anchor = h(
        'a',
        {
          id: `user-content-${slug}`,
          className: ['anchor'],
          ariaLabel: `Permalink: ${text}`,
          href: `#${slug}`,
          dataMdAnchor: slug,
        },
        [octicon('link', 'octicon-link')],
      );
      // An id from raw HTML stays (already prefixed by the sanitizer).
      node.children.unshift(anchor);
      return SKIP;
    });
  };
}

/** Task lists: GitHub's checkbox class, for its spacing. */
export function rehypeGithubTaskLists() {
  return (tree: Root) => {
    visit(tree, 'element', (node) => {
      if (node.tagName !== 'input' || node.properties.type !== 'checkbox') return;
      node.properties.className = ['task-list-item-checkbox'];
    });
  };
}

/**
 * ```mermaid code blocks: the source is kept in a placeholder that the viewer
 * replaces with the rendered diagram (mermaid is loaded only then).
 */
export function rehypeMermaidPlaceholders() {
  return (tree: Root) => {
    visit(tree, 'element', (node, index, parent) => {
      if (node.tagName !== 'pre' || !parent || index === undefined) return;
      const code = node.children.find((child): child is Element => child.type === 'element');
      if (!code || code.tagName !== 'code' || !classes(code).includes('language-mermaid')) return;
      parent.children[index] = h('div', {className: ['md-mermaid']}, [
        h('pre', {className: ['md-mermaid-source']}, [toString(code)]),
      ]);
      return SKIP;
    });
  };
}

function setData(properties: Properties, name: string, value: string): void {
  properties[name] = value;
}

/**
 * Relative links and images. Space files get data attributes the viewer acts
 * on (images are loaded through the OpenCloud client and shown as blob URLs,
 * links open in the preview); external links open in a new tab.
 *
 * - `img[data-md-src]`: space path of the image (the `src` is removed)
 * - `source[data-md-srcset]`: JSON list of {path|url, descriptor}
 * - `a[data-md-path]` + `data-md-hash`: a file or folder of the space
 * - `a[data-md-anchor]`: a target in this document
 */
export function rehypeResolveUrls(options: {docPath: string}) {
  return (tree: Root) => {
    visit(tree, 'element', (node) => {
      const props = node.properties;
      if (node.tagName === 'a' && typeof props.href === 'string') {
        if (props.dataMdAnchor !== undefined) return;
        const resolved = resolveUrl(props.href, options.docPath);
        if (resolved.kind === 'external') {
          props.target = '_blank';
          props.rel = ['noopener', 'noreferrer'];
        } else if (resolved.kind === 'anchor') {
          setData(props, 'dataMdAnchor', resolved.hash);
        } else {
          setData(props, 'dataMdPath', resolved.path);
          setData(props, 'dataMdHash', resolved.hash);
          if (resolved.isFolder) setData(props, 'dataMdFolder', 'true');
        }
        return;
      }
      if (node.tagName === 'img' && typeof props.src === 'string') {
        const resolved = resolveUrl(props.src, options.docPath);
        if (resolved.kind === 'space') {
          setData(props, 'dataMdSrc', resolved.path);
          delete props.src;
        } else if (resolved.kind === 'external') {
          setData(props, 'dataMdExternal', 'true');
        } else {
          delete props.src;
        }
        return;
      }
      if (node.tagName === 'source' && props.srcSet !== undefined) {
        const raw = Array.isArray(props.srcSet) ? props.srcSet.join(', ') : String(props.srcSet);
        const candidates = parseSrcset(raw).map(({url, descriptor}) => {
          const resolved = resolveUrl(url, options.docPath);
          return resolved.kind === 'space'
            ? {path: resolved.path, descriptor}
            : {url: resolved.kind === 'external' ? resolved.url : '', descriptor};
        });
        if (candidates.some((candidate) => 'path' in candidate)) {
          setData(props, 'dataMdSrcset', JSON.stringify(candidates));
          delete props.srcSet;
        }
      }
    });
  };
}

/** Wraps highlighted code like GitHub: `div.highlight.highlight-source-js > pre`. */
export function highlightBlock(scope: string, children: ElementContent[]): Element {
  return h('div', {className: ['highlight', `highlight-${scope.replace(/\./g, '-')}`, 'notranslate']}, [
    h('pre', {}, children),
  ]);
}

export type {Text};
