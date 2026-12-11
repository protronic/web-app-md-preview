/**
 * Public permalinks: when the document or one of its folders has a public
 * link, the permalink goes through that link, so recipients need no account.
 * Pure helpers here; index.ts reads the links from OpenCloud.
 */

/** A public link found on the document (depth 0) or on a folder above it. */
export interface LinkCandidate {
  webUrl: string;
  /** Graph link type: view, edit, upload, internal, createOnly, blocksDownload. */
  type: string;
  hasPassword: boolean;
  expirationDateTime?: string;
  isQuickLink?: boolean;
  /** 0 for the document itself, 1 for its folder and so on. */
  depth: number;
  /** Path of the shared item in the space (`/` for the space root). */
  itemPath: string;
}

/**
 * Link types a visitor can read the document through. `internal` needs a
 * login, `createOnly` only uploads, `blocksDownload` hides the content from
 * the WebDAV read the preview uses.
 */
const READABLE = new Set(['view', 'edit', 'upload']);

/** The token of a public link URL like `https://host/s/<token>`. */
export function tokenFromUrl(webUrl: string): string | undefined {
  try {
    const match = /\/s\/([^/?#]+)/.exec(new URL(webUrl).pathname);
    return match ? decodeURIComponent(match[1]) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The link to use: readable, not expired, closest to the document; on the
 * same item one without password, then the quick link, first. With
 * `preferFolder` (the document shows images or links to other files, which a
 * link to the file alone does not share) a link on a folder beats the link
 * on the file itself.
 */
export function pickPublicLink(
  candidates: LinkCandidate[],
  now = Date.now(),
  {preferFolder = false}: {preferFolder?: boolean} = {},
): LinkCandidate | undefined {
  const usable = candidates.filter(
    (link) =>
      READABLE.has(link.type) &&
      tokenFromUrl(link.webUrl) !== undefined &&
      !(link.expirationDateTime && Date.parse(link.expirationDateTime) <= now),
  );
  const fileOnly = (link: LinkCandidate): number => (preferFolder && link.depth === 0 ? 1 : 0);
  usable.sort(
    (a, b) =>
      fileOnly(a) - fileOnly(b) ||
      a.depth - b.depth ||
      Number(a.hasPassword) - Number(b.hasPassword) ||
      Number(Boolean(b.isQuickLink)) - Number(Boolean(a.isQuickLink)),
  );
  return usable[0];
}

/** `/a/b/c.md` → [`/a/b/c.md`, `/a/b`, `/a`, `/`]. */
export function selfAndAncestors(path: string): string[] {
  const parts = path.split('/').filter(Boolean);
  const paths: string[] = [];
  for (let i = parts.length; i > 0; i--) paths.push(`/${parts.slice(0, i).join('/')}`);
  paths.push('/');
  return paths;
}

/**
 * `driveAliasAndItem` of the document inside the public link: the path below
 * the shared folder, or for a link to the file itself its name (a file link
 * shows the file as the only child of the link root).
 */
export function publicDriveAliasAndItem(docPath: string, link: Pick<LinkCandidate, 'webUrl' | 'itemPath'>): string | undefined {
  const token = tokenFromUrl(link.webUrl);
  if (!token) return undefined;
  const base = link.itemPath === '/' ? '' : link.itemPath.replace(/\/+$/, '');
  let item: string;
  if (docPath === base) {
    item = `/${docPath.split('/').pop() ?? ''}`;
  } else if (docPath.startsWith(`${base}/`)) {
    item = docPath.slice(base.length);
  } else {
    return undefined;
  }
  return `public/${token}${item}`;
}
