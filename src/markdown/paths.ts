/**
 * URL resolution like GitHub does it for a README in a repository: relative
 * paths start at the folder of the Markdown file, `/`-absolute paths at the
 * repository root, which is the root of the OpenCloud space here (or of the
 * shared folder / public link). Everything with a scheme stays external.
 */

export type ResolvedUrl =
  /** Has a scheme (`https:`, `mailto:`, …) or is protocol-relative. */
  | {kind: 'external'; url: string}
  /** Only a fragment: a target in the same document. */
  | {kind: 'anchor'; hash: string}
  /** A file or folder of the space; `path` is decoded and starts with `/`. */
  | {kind: 'space'; path: string; hash: string; isFolder: boolean};

const SCHEME = /^[a-z][a-z\d+.-]*:/i;

/** Folder of a space path, with trailing slash: `/docs/a.md` → `/docs/`. */
export function folderOf(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return normalized.slice(0, normalized.lastIndexOf('/') + 1);
}

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** Joins `base` (a folder ending with `/`) and `relative`, resolving `.` and `..`. */
export function joinSpacePath(base: string, relative: string): string {
  const parts: string[] = [];
  for (const segment of `${base}${relative}`.split('/')) {
    if (segment === '' || segment === '.') continue;
    // Above the root stays at the root, like a URL path.
    if (segment === '..') parts.pop();
    else parts.push(decode(segment));
  }
  return `/${parts.join('/')}`;
}

/**
 * Resolves `url` found in the document at space path `docPath`.
 */
export function resolveUrl(url: string, docPath: string): ResolvedUrl {
  const value = url.trim();
  if (value.startsWith('#')) return {kind: 'anchor', hash: decode(value.slice(1))};
  if (SCHEME.test(value) || value.startsWith('//')) return {kind: 'external', url: value};

  const hashAt = value.indexOf('#');
  const hash = hashAt >= 0 ? decode(value.slice(hashAt + 1)) : '';
  let pathPart = hashAt >= 0 ? value.slice(0, hashAt) : value;
  const queryAt = pathPart.indexOf('?');
  if (queryAt >= 0) pathPart = pathPart.slice(0, queryAt);

  const docFile = docPath.startsWith('/') ? docPath : `/${docPath}`;
  // `?x` or empty: the document itself.
  if (!pathPart) return {kind: 'space', path: docFile, hash, isFolder: false};

  const base = pathPart.startsWith('/') ? '/' : folderOf(docFile);
  const isFolder = pathPart.endsWith('/') || /(^|\/)\.\.?$/.test(pathPart);
  return {kind: 'space', path: joinSpacePath(base, pathPart), hash, isFolder};
}

/** Whether a space path names a Markdown file the preview can open itself. */
export function isMarkdownPath(path: string): boolean {
  return /\.(md|markdown)$/i.test(path);
}

/**
 * Splits a `srcset` value into its candidates (`url descriptor`). URLs with
 * commas are not supported (rare in READMEs; GitHub does not handle them
 * either).
 */
export function parseSrcset(value: string): {url: string; descriptor: string}[] {
  return value
    .split(',')
    .map((candidate) => candidate.trim())
    .filter(Boolean)
    .map((candidate) => {
      const [url = '', ...rest] = candidate.split(/\s+/);
      return {url, descriptor: rest.join(' ')};
    });
}

const MIME_TYPES: Record<string, string> = {
  apng: 'image/apng',
  avif: 'image/avif',
  bmp: 'image/bmp',
  gif: 'image/gif',
  ico: 'image/x-icon',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  png: 'image/png',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  mp4: 'video/mp4',
  webm: 'video/webm',
};

/** MIME type for a blob URL of an image; SVG needs it to render in `<img>`. */
export function imageMimeType(path: string): string {
  const extension = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
  return MIME_TYPES[extension] ?? 'application/octet-stream';
}
