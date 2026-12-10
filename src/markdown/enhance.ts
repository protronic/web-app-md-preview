/**
 * Work on the rendered document in the DOM: images of the space become blob
 * URLs (read through the OpenCloud client, so they also work in public
 * links), `<picture>` sources follow the OpenCloud theme, mermaid diagrams
 * are rendered. SVG files are shown through `<img>` only, never inlined, so
 * scripts in them cannot run.
 */
import {imageMimeType} from './paths';

export type EnhanceOptions = {
  /** Reads a file of the space by its path; rejects when it is missing. */
  readFile?: (path: string) => Promise<ArrayBuffer>;
  dark: boolean;
  /** False once a newer render replaced this one: stop touching the DOM. */
  isCurrent: () => boolean;
};

/** Files larger than this are not loaded as images. */
const MAX_IMAGE_BYTES = 30 * 1024 * 1024;

/** Blob URLs of loaded space images, per document; revoked on reload and unmount. */
export class ImageCache {
  private readonly urls = new Map<string, Promise<string | null>>();

  load(path: string, readFile: EnhanceOptions['readFile']): Promise<string | null> {
    let entry = this.urls.get(path);
    if (!entry) {
      entry = (async () => {
        if (!readFile) return null;
        try {
          const content = await readFile(path);
          if (content.byteLength > MAX_IMAGE_BYTES) return null;
          return URL.createObjectURL(new Blob([content], {type: imageMimeType(path)}));
        } catch {
          return null;
        }
      })();
      this.urls.set(path, entry);
    }
    return entry;
  }

  clear(): void {
    for (const entry of this.urls.values()) {
      void entry.then((url) => url && URL.revokeObjectURL(url));
    }
    this.urls.clear();
  }
}

function placeholder(text: string, detail: string): HTMLElement {
  const element = document.createElement('span');
  element.className = 'md-missing';
  element.title = detail;
  element.textContent = text;
  return element;
}

async function loadImages(root: HTMLElement, options: EnhanceOptions, cache: ImageCache): Promise<void> {
  const images = [...root.querySelectorAll<HTMLImageElement>('img[data-md-src]')];
  const sources = [...root.querySelectorAll<HTMLSourceElement>('source[data-md-srcset]')];
  await Promise.all([
    ...images.map(async (image) => {
      const path = image.dataset.mdSrc ?? '';
      const url = await cache.load(path, options.readFile);
      if (!options.isCurrent()) return;
      if (url) {
        image.src = url;
        image.dataset.mdLoaded = 'true';
      } else {
        image.replaceWith(placeholder(`Bild nicht gefunden: ${path}`, image.alt || path));
      }
    }),
    ...sources.map(async (source) => {
      let candidates: {path?: string; url?: string; descriptor: string}[] = [];
      try {
        candidates = JSON.parse(source.dataset.mdSrcset ?? '[]');
      } catch {
        // Written by the pipeline; an invalid value just shows no source.
      }
      const parts = await Promise.all(
        candidates.map(async ({path, url, descriptor}) => {
          const resolved = path ? await cache.load(path, options.readFile) : url;
          return resolved ? `${resolved}${descriptor ? ` ${descriptor}` : ''}` : '';
        }),
      );
      if (!options.isCurrent()) return;
      const srcset = parts.filter(Boolean).join(', ');
      if (srcset) source.srcset = srcset;
      else source.remove();
    }),
  ]);
}

/**
 * External images: OpenCloud's CSP (img-src) usually blocks them; instead of
 * a broken image icon the reader gets the address.
 */
function watchExternalImages(root: HTMLElement): void {
  for (const image of root.querySelectorAll<HTMLImageElement>('img[data-md-external]')) {
    const fail = (): void => {
      image.replaceWith(placeholder(`Externes Bild nicht geladen: ${image.src}`, image.alt || image.src));
    };
    if (image.complete && image.naturalWidth === 0 && image.src) fail();
    else image.addEventListener('error', fail, {once: true});
  }
}

const COLOR_SCHEME_MEDIA = /^\s*\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)\s*$/i;

/**
 * `<source media="(prefers-color-scheme: dark)">` (GitHub's way of theme
 * dependent images) follows the OpenCloud theme, not the operating system.
 */
function applyPictureTheme(root: HTMLElement, dark: boolean): void {
  for (const source of root.querySelectorAll<HTMLSourceElement>('picture > source[media]')) {
    const original = source.dataset.mdMedia ?? source.media;
    const match = COLOR_SCHEME_MEDIA.exec(original);
    if (!match) continue;
    source.dataset.mdMedia = original;
    source.media = (match[1].toLowerCase() === 'dark') === dark ? 'all' : 'not all';
  }
}

async function renderMermaid(root: HTMLElement, options: EnhanceOptions): Promise<void> {
  const blocks = [...root.querySelectorAll<HTMLElement>('.md-mermaid')];
  if (!blocks.length) return;
  const {renderDiagrams} = await import('./mermaid');
  if (!options.isCurrent()) return;
  await renderDiagrams(blocks, options.dark, options.isCurrent);
}

export async function enhance(root: HTMLElement, options: EnhanceOptions, cache: ImageCache): Promise<void> {
  applyPictureTheme(root, options.dark);
  watchExternalImages(root);
  await Promise.all([loadImages(root, options, cache), renderMermaid(root, options)]);
}

/**
 * Scrolls to a fragment like GitHub: ids and names in the document carry the
 * `user-content-` prefix, links use the plain name. Returns false when there
 * is no such target.
 */
export function scrollToAnchor(root: HTMLElement, hash: string): boolean {
  if (!hash) return false;
  const names = [`user-content-${hash}`, hash, `user-content-${hash.toLowerCase()}`];
  for (const name of names) {
    const escaped = CSS.escape(name);
    const target = root.querySelector<HTMLElement>(`[id="${escaped}"], [name="${escaped}"]`);
    if (target) {
      // Heading anchors sit inside the heading; scroll to the heading itself.
      const heading = target.closest<HTMLElement>('h1, h2, h3, h4, h5, h6') ?? target;
      heading.scrollIntoView({block: 'start'});
      return true;
    }
  }
  return false;
}
