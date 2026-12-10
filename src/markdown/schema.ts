import {defaultSchema} from 'hast-util-sanitize';
import type {Schema} from 'hast-util-sanitize';

/**
 * Sanitizing schema for raw HTML and Markdown output. hast-util-sanitize's
 * default schema already follows GitHub's allow list (html-pipeline's
 * SanitizationFilter: `user-content-` prefix for ids and names, no scripts,
 * styles or event handlers, http(s)/mailto links only). Added here is what
 * GitHub allows on top of it, plus the classes the Markdown plugins need.
 *
 * Markup the preview generates itself (alerts, heading anchors, syntax
 * highlighting, KaTeX) is added after sanitizing, see pipeline.ts.
 */
const extraTags = [
  'abbr',
  'bdo',
  'caption',
  'cite',
  'dfn',
  'figcaption',
  'figure',
  'mark',
  'small',
  'time',
  'wbr',
];

const attributes = defaultSchema.attributes ?? {};

export const githubSchema: Schema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), ...extraTags],
  attributes: {
    ...attributes,
    // remark-math marks math as `language-math` plus `math-inline` /
    // `math-display`; rehype-katex renders it after sanitizing.
    code: [['className', /^language-./, 'math-inline', 'math-display']],
    // <picture><source media="(prefers-color-scheme: dark)" srcset="…">
    source: ['srcSet', 'type'],
    time: ['dateTime'],
  },
};
