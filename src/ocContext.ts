import type {Resource, SpaceResource} from '@opencloud-eu/web-client';

/**
 * Bridge between the OpenCloud runtime and App.vue. Filled by index.ts when
 * the extension is registered inside OpenCloud; stays empty outside of it
 * (the test harness injects mocks). Kept in its own module so App.vue does
 * not need to import @opencloud-eu/web-pkg, which only exists as a shared
 * module inside the OpenCloud host.
 */

/** Reads a file of the space (images, the document on reload); rejects when missing. */
type ReadFileFn = (space: SpaceResource, path: string) => Promise<ArrayBuffer>;

/**
 * Follows a link to another file or folder of the space: Markdown files open
 * in this preview, folders and other files in OpenCloud's file list (the
 * file highlighted). Resolves to false when the target does not exist.
 */
type OpenPathFn = (
  space: SpaceResource,
  path: string,
  options: {hash: string; folder: boolean},
) => Promise<boolean>;

/**
 * Subscribes to OpenCloud's change notifications (server-sent events) and
 * returns the unsubscribe function. The callback gets the id of the changed
 * item. Not available in public links (no login, no event stream).
 */
type OnFileChangedFn = (callback: (itemId: string) => void) => () => void;

/**
 * Absolute link to this document in the preview, for sharing: the current
 * route with the file id only (the id keeps the link working after a rename
 * or move; the folder the sender came from means nothing to the recipient)
 * and the given heading as fragment.
 */
type PermalinkFn = (anchor: string) => string;

/**
 * Like PermalinkFn, but through a public link of the document or of a folder
 * above it, so recipients need no account. Resolves to undefined when there
 * is no usable public link (or the links cannot be read). `preferFolder`:
 * the document refers to other files (images), which a link to the file
 * alone does not share; `fileOnly` in the result says such a link was the
 * only one.
 */
type PublicPermalinkFn = (
  space: SpaceResource,
  path: string,
  anchor: string,
  options: {preferFolder: boolean},
) => Promise<{url: string; hasPassword: boolean; fileOnly: boolean} | undefined>;

export const ocContext: {
  readFile?: ReadFileFn;
  openPath?: OpenPathFn;
  onFileChanged?: OnFileChangedFn;
  permalink?: PermalinkFn;
  /**
   * Address of this document in OpenCloud's text editor (same file, same way
   * back to the folder); undefined when the editor app is not installed.
   */
  editorHref?: () => string | undefined;
  /** Opens this document in the text editor (same tab). */
  openEditor?: () => void;
  publicPermalink?: PublicPermalinkFn;
  /** Fragment of the current URL (without `#`), e.g. from an opened permalink. */
  routeAnchor?: () => string;
  /** Shows the heading the reader jumped to in the URL (replaces, no history entry). */
  setRouteAnchor?: (anchor: string) => void;
  /**
   * Fragment to scroll to after the next document is shown (a link like
   * `other.md#section` sets it before navigating).
   */
  pendingAnchor?: string;
} = {};

export type {Resource, SpaceResource};
