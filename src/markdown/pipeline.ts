/**
 * Markdown → HTML the way GitHub renders a README (unified/remark/rehype):
 *
 *   remark-parse, remark-gfm (tables, task lists, strikethrough, autolinks,
 *   footnotes), remark-math, remark-gemoji (`:tada:`)
 *   → remark-rehype with raw HTML → rehype-raw → rehype-sanitize (GitHub's
 *   allow list, see schema.ts)
 *   → trusted additions: KaTeX, syntax highlighting, alerts, heading anchors,
 *   task list classes, mermaid placeholders, URL resolution (github.ts).
 *
 * KaTeX and the highlighter are loaded only when the document needs them;
 * mermaid is rendered later in the DOM by the viewer (mermaid.ts).
 */
import type {Element, Root} from 'hast';
import {toHtml} from 'hast-util-to-html';
import {toString} from 'hast-util-to-string';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkGemoji from 'remark-gemoji';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import {unified} from 'unified';
import {visit} from 'unist-util-visit';
import {
  highlightBlock,
  rehypeGithubAlerts,
  rehypeGithubHeadings,
  rehypeGithubTaskLists,
  rehypeMermaidPlaceholders,
  rehypeResolveUrls,
} from './github';
import type {Highlighter} from './highlight';
import {githubSchema} from './schema';

export type RenderOptions = {
  /** Space path of the Markdown file; relative URLs start at its folder. */
  docPath: string;
  /** Syntax highlighting (default true). */
  highlight?: boolean;
};

export type RenderResult = {
  html: string;
  /** The document has math (KaTeX was used). */
  math: boolean;
  /** Number of mermaid diagrams to render in the DOM. */
  mermaid: number;
  /** Code block languages without a bundled grammar (shown unhighlighted). */
  unknownLanguages: string[];
};

const markdownProcessor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkGemoji)
  .use(remarkRehype, {
    allowDangerousHtml: true,
    // The sanitizer adds GitHub's `user-content-` prefix to every id; the
    // footnote ids must not get it twice.
    clobberPrefix: '',
    footnoteLabel: 'Footnotes',
    footnoteBackLabel: (referenceIndex: number, rereferenceIndex: number) =>
      `Back to reference ${referenceIndex + 1}${rereferenceIndex > 1 ? `-${rereferenceIndex}` : ''}`,
  })
  .use(rehypeRaw)
  .use(rehypeSanitize, githubSchema);

function classesOf(node: Element): string[] {
  const value = node.properties.className;
  return Array.isArray(value) ? value.map(String) : [];
}

function hasMath(tree: Root): boolean {
  let found = false;
  visit(tree, 'element', (node) => {
    if (node.tagName === 'code' && classesOf(node).includes('language-math')) found = true;
  });
  return found;
}

/** `pre > code.language-*` blocks (not math, not mermaid) with their language flag. */
function codeBlocks(tree: Root): {pre: Element; code: Element; flag: string}[] {
  const blocks: {pre: Element; code: Element; flag: string}[] = [];
  visit(tree, 'element', (node) => {
    if (node.tagName !== 'pre') return;
    const code = node.children.find((child): child is Element => child.type === 'element');
    if (!code || code.tagName !== 'code') return;
    const language = classesOf(code).find((name) => name.startsWith('language-'));
    if (!language || language === 'language-math' || language === 'language-mermaid') return;
    blocks.push({pre: node, code, flag: language.slice('language-'.length)});
  });
  return blocks;
}

async function highlightCode(tree: Root, highlighter: Highlighter): Promise<string[]> {
  const unknown = new Set<string>();
  for (const {pre, code, flag} of codeBlocks(tree)) {
    const scope = highlighter.flagToScope(flag);
    if (!scope) {
      unknown.add(flag);
      continue;
    }
    const fragment = highlighter.highlight(toString(code), scope);
    const block = highlightBlock(scope, fragment.children as Element['children']);
    // Replace the <pre> in place (keeps the parent's children array).
    Object.assign(pre, block);
  }
  return [...unknown];
}

export async function renderMarkdown(source: string, options: RenderOptions): Promise<RenderResult> {
  const tree = (await markdownProcessor.run(markdownProcessor.parse(source))) as Root;

  const math = hasMath(tree);
  if (math) {
    const {default: rehypeKatex} = await import('rehype-katex');
    // GitHub shows the source in red instead of failing the document.
    // rehype-katex reports formulas it cannot parse on the file and then
    // renders them as source in red; the reports are not needed here.
    const file = {message: (): undefined => undefined};
    rehypeKatex({errorColor: '#cf222e'})(tree, file as never);
  }

  let unknownLanguages: string[] = [];
  if (options.highlight !== false && codeBlocks(tree).length) {
    const {loadHighlighter} = await import('./highlight');
    unknownLanguages = await highlightCode(tree, await loadHighlighter());
  }

  rehypeMermaidPlaceholders()(tree);
  rehypeGithubAlerts()(tree);
  rehypeGithubHeadings()(tree);
  rehypeGithubTaskLists()(tree);
  rehypeResolveUrls({docPath: options.docPath})(tree);

  let mermaid = 0;
  visit(tree, 'element', (node) => {
    if (classesOf(node).includes('md-mermaid')) mermaid++;
  });

  return {html: toHtml(tree), math, mermaid, unknownLanguages};
}
