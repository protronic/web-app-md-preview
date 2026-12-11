<template>
  <div
    class="md-preview"
    :class="{'md-preview--dark': dark}"
    :data-md-state="state"
    :data-md-unknown-languages="unknownLanguages.join(',')"
  >
    <div class="md-toolbar" role="toolbar" aria-label="GitHub-Vorschau">
      <span class="md-file-name" :title="docPath">{{ fileName }}</span>
      <span class="md-status" aria-live="polite">{{ statusText }}</span>
      <a
        v-if="editorHref"
        class="md-button md-edit"
        :href="editorHref"
        title="Im Texteditor bearbeiten"
        @click="onEdit"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M16.3 3.3a2.5 2.5 0 0 1 3.5 0l.9.9a2.5 2.5 0 0 1 0 3.5L9.4 19 4 20l1-5.4L16.3 3.3Zm2.1 1.4a.5.5 0 0 0-.7 0l-1.3 1.3 1.6 1.6 1.3-1.3a.5.5 0 0 0 0-.7l-.9-.9ZM16.6 9 15 7.4l-8.2 8.2-.4 2 2-.4L16.6 9Z"
          />
        </svg>
        <span class="md-button-label">Bearbeiten</span>
      </a>
      <button type="button" class="md-button md-reload" :disabled="reloading" @click="reload()">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M5.46 5.46A9 9 0 0 1 21 12h-2a7 7 0 0 0-12.13-4.73L9 9.5H3v-6l2.46 1.96ZM18.54 18.54A9 9 0 0 1 3 12h2a7 7 0 0 0 12.13 4.73L15 14.5h6v6l-2.46-1.96Z"
          />
        </svg>
        <span class="md-button-label">Neu laden</span>
      </button>
      <button
        type="button"
        class="md-button md-copy-permalink"
        :title="permalinkTitle"
        @click="copyPermalink()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M10.6 13.4a1 1 0 0 1 0-1.4l3.6-3.6a3 3 0 0 1 4.2 4.2l-2.3 2.3-1.4-1.4 2.3-2.3a1 1 0 0 0-1.4-1.4L12 13.4a1 1 0 0 1-1.4 0Zm2.8-2.8a1 1 0 0 1 0 1.4l-3.6 3.6a3 3 0 0 1-4.2-4.2l2.3-2.3 1.4 1.4-2.3 2.3a1 1 0 0 0 1.4 1.4L12 10.6a1 1 0 0 1 1.4 0Z"
          />
        </svg>
        <span class="md-button-label">Permalink kopieren</span>
      </button>
      <button
        type="button"
        class="md-button md-toggle-source"
        :aria-pressed="showSource"
        @click="showSource = !showSource"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="m16.59 16.59 4.58-4.59-4.58-4.59L18 6l6 6-6 6-1.41-1.41Zm-9.18 0L2.83 12l4.58-4.59L6 6l-6 6 6 6 1.41-1.41Z"
          />
        </svg>
        <span class="md-button-label">{{ showSource ? 'Vorschau anzeigen' : 'Quelltext anzeigen' }}</span>
      </button>
      <button
        v-if="showSource"
        type="button"
        class="md-button md-copy-source"
        title="Markdown-Quelltext in die Zwischenablage kopieren"
        @click="copySource()"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M8 3h10a2 2 0 0 1 2 2v12h-2V5H8V3Zm-2 4h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm0 2v10h9V9H6Z"
          />
        </svg>
        <span class="md-button-label">Quelltext kopieren</span>
      </button>
      <button
        type="button"
        class="md-button md-about-button"
        title="Über GitHub-Vorschau"
        aria-label="Über GitHub-Vorschau"
        @click="aboutOpen = true"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm-1 11h2v2h-2v-2Zm1-8a3.5 3.5 0 0 1 1.17 6.8.9.9 0 0 0-.17.1V15h-2v-1.5c0-1 .75-1.6 1.33-1.82A1.5 1.5 0 1 0 10.5 10.5h-2A3.5 3.5 0 0 1 12 7Z"
          />
        </svg>
      </button>
    </div>

    <div ref="canvasElement" class="md-canvas">
      <div v-if="notice" class="md-notice" role="status">
        <span>{{ notice }}</span>
        <button type="button" class="md-notice-close" aria-label="Hinweis schließen" @click="notice = ''">×</button>
      </div>
      <div v-if="error" class="md-error" role="alert">{{ error }}</div>
      <article v-show="!showSource" class="md-box">
        <div ref="bodyElement" class="markdown-body" @click="onDocumentClick" />
      </article>
      <article v-if="showSource" class="md-box md-source-box">
        <pre class="md-source">{{ source }}</pre>
      </article>
    </div>

    <div v-if="aboutOpen" class="md-dialog-backdrop" @pointerdown.self="aboutOpen = false">
      <div class="md-dialog" role="dialog" aria-label="Über GitHub-Vorschau">
        <h2>GitHub-Vorschau</h2>
        <p class="md-dialog-note">Vorschau wie auf GitHub; Abweichungen möglich.</p>
        <ul>
          <li>Bilder und Links gelten relativ zum Ordner der Datei, <code>/</code> steht für die Wurzel des Space.</li>
          <li>Links auf andere Markdown-Dateien öffnen sie hier in der Vorschau.</li>
          <li>Externe Bilder blockiert OpenCloud aus Sicherheitsgründen; es erscheint die Adresse.</li>
          <li>Alles wird im Browser dargestellt, nichts verlässt den Server.</li>
        </ul>
        <dl>
          <dt>Version</dt>
          <dd>{{ aboutInfo.version }}</dd>
          <dt>Commit</dt>
          <dd class="md-mono">{{ aboutInfo.commit }}</dd>
          <dt>Gebaut</dt>
          <dd>{{ aboutInfo.buildTime }}</dd>
        </dl>
        <div class="md-dialog-actions">
          <button type="button" class="md-button" @click="aboutOpen = false">Schließen</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import 'github-markdown-css/github-markdown.css';
import 'katex/dist/katex.min.css';
import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue';
import {enhance, ImageCache, scrollToAnchor} from './markdown/enhance';
import {renderMarkdown} from './markdown/pipeline';
import {ocContext, type Resource, type SpaceResource} from './ocContext';

type ContentValue = string | ArrayBuffer | Uint8Array;

const props = withDefaults(
  defineProps<{
    currentContent: ContentValue;
    isReadOnly?: boolean;
    resource: Resource;
    space?: SpaceResource;
  }>(),
  {isReadOnly: true},
);

const aboutInfo = {
  version: __APP_VERSION__,
  commit: __APP_COMMIT__,
  buildTime: new Date(__APP_BUILD_TIME__).toLocaleString('de-DE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }),
};

function contentToString(content: ContentValue | undefined | null): string {
  if (content === undefined || content === null) return '';
  if (typeof content === 'string') return content;
  return new TextDecoder().decode(content);
}

const bodyElement = ref<HTMLDivElement>();
const canvasElement = ref<HTMLDivElement>();
const source = ref(contentToString(props.currentContent));
const showSource = ref(false);
const aboutOpen = ref(false);
const state = ref<'rendering' | 'ready' | 'error'>('rendering');
const reloading = ref(false);
const error = ref('');
const notice = ref('');
const unknownLanguages = ref<string[]>([]);
const dark = ref(detectDark());

const docPath = computed(() => {
  const path = (props.resource?.path ?? '').trim();
  if (path && path !== '/') return path.startsWith('/') ? path : `/${path}`;
  return `/${props.resource?.name ?? 'README.md'}`;
});
const fileName = computed(() => props.resource?.name ?? docPath.value.split('/').pop() ?? '');
const copied = ref('');
const statusText = computed(() => {
  if (copied.value) return copied.value;
  if (reloading.value) return 'Wird neu geladen …';
  if (state.value === 'rendering') return 'Wird dargestellt …';
  return '';
});

/**
 * OpenCloud (web 8.3) marks its theme on <html>: `data-color-scheme` and
 * the `color-scheme` style. Without them (older hosts) the OS decides.
 */
function detectDark(): boolean {
  const root = document.documentElement;
  const scheme = root.dataset.colorScheme || root.style.colorScheme;
  if (scheme) return scheme === 'dark';
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

/** Only with write permission (AppWrapper's isReadOnly) and an editor app. */
const editorHref = computed(() => (props.isReadOnly ? undefined : ocContext.editorHref?.()));

function onEdit(event: MouseEvent): void {
  // Ctrl/Cmd/Shift/middle click: the browser opens the link in a new tab.
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
  if (!ocContext.openEditor) return;
  event.preventDefault();
  ocContext.openEditor();
}

/** Heading the reader jumped to last; goes into the permalink. */
const currentAnchor = ref('');
const permalinkTitle = computed(() =>
  currentAnchor.value
    ? `Link auf diese Datei in der Vorschau kopieren (über den öffentlichen Link, falls es einen gibt), mit dem Abschnitt #${currentAnchor.value}`
    : 'Link auf diese Datei in der Vorschau kopieren (über den öffentlichen Link, falls es einen gibt)',
);

function setAnchor(anchor: string): void {
  currentAnchor.value = anchor;
  ocContext.setRouteAnchor?.(anchor);
}

/**
 * Opened through a public link to this file alone: the link has no folder,
 * so images next to the file are not shared. (OpenCloud's own test: a file
 * link has no file id of its own.)
 */
function isSingleFileLink(): boolean {
  const space = props.space as (SpaceResource & {fileId?: string}) | undefined;
  return space?.driveType === 'public' && (!space.fileId || space.fileId === space.id);
}

/** The document shows images or links to other files of the space. */
function refersToFiles(): boolean {
  return Boolean(bodyElement.value?.querySelector('img[data-md-src], source[data-md-srcset], a[data-md-path]'));
}

async function permalink(): Promise<{url: string; publicLink: boolean; hasPassword: boolean; missingFiles: boolean}> {
  const path = props.resource?.path;
  if (ocContext.publicPermalink && props.space && path) {
    const preferFolder = refersToFiles();
    const link = await ocContext.publicPermalink(props.space, path, currentAnchor.value, {preferFolder});
    if (link) {
      return {url: link.url, publicLink: true, hasPassword: link.hasPassword, missingFiles: preferFolder && link.fileOnly};
    }
  }
  return {url: plainPermalink(), publicLink: false, hasPassword: false, missingFiles: false};
}

function plainPermalink(): string {
  if (ocContext.permalink) return ocContext.permalink(currentAnchor.value);
  const url = new URL(window.location.href);
  url.hash = currentAnchor.value ? encodeURIComponent(currentAnchor.value) : '';
  return url.href;
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // No clipboard API (plain http) or no permission: the old way.
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.append(field);
    field.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    field.remove();
    return ok;
  }
}

let copiedTimer: ReturnType<typeof setTimeout> | undefined;

function confirmCopy(text: string): void {
  clearTimeout(copiedTimer);
  copied.value = text;
  copiedTimer = setTimeout(() => {
    copied.value = '';
  }, 2500);
}

async function copySource(): Promise<void> {
  if (await writeClipboard(source.value)) confirmCopy('Quelltext kopiert');
  else notice.value = 'Kopieren nicht möglich: Quelltext markieren und mit Strg+C kopieren.';
}

async function copyPermalink(): Promise<void> {
  const {url: link, publicLink, hasPassword, missingFiles} = await permalink();
  clearTimeout(copiedTimer);
  if (await writeClipboard(link)) {
    copied.value = publicLink
      ? `Öffentlicher Permalink kopiert${hasPassword ? ' (mit Passwort)' : ''}`
      : 'Permalink kopiert';
    if (missingFiles) {
      notice.value =
        'Der öffentliche Link teilt nur diese Datei: Bilder und verlinkte Dateien fehlen dort. Für sie den Ordner öffentlich teilen.';
    }
    copiedTimer = setTimeout(() => {
      copied.value = '';
    }, 2500);
  } else {
    notice.value = `Kopieren nicht möglich, bitte von Hand kopieren: ${link}`;
  }
}

/** Document of the last render: another document starts without heading. */
let renderedPath = '';

const images = new ImageCache();
let renderToken = 0;

function readSpaceFile(path: string): Promise<ArrayBuffer> {
  if (!ocContext.readFile || !props.space) return Promise.reject(new Error('kein Zugriff auf den Space'));
  return ocContext.readFile(props.space, path);
}

async function render(): Promise<void> {
  const token = ++renderToken;
  const isCurrent = (): boolean => token === renderToken;
  state.value = 'rendering';
  error.value = '';
  try {
    const result = await renderMarkdown(source.value, {docPath: docPath.value});
    if (!isCurrent() || !bodyElement.value) return;
    const scrollTop = canvasElement.value?.scrollTop ?? 0;
    bodyElement.value.innerHTML = result.html;
    unknownLanguages.value = result.unknownLanguages;
    const anchor = ocContext.pendingAnchor;
    ocContext.pendingAnchor = undefined;
    if (anchor !== undefined) currentAnchor.value = anchor;
    else if (renderedPath !== docPath.value) currentAnchor.value = '';
    renderedPath = docPath.value;
    if (anchor) scrollToAnchor(bodyElement.value, anchor);
    else if (canvasElement.value) canvasElement.value.scrollTop = scrollTop;
    await enhance(bodyElement.value, {readFile: readSpaceFile, dark: dark.value, isCurrent}, images);
    if (!isCurrent()) return;
    if (isSingleFileLink() && bodyElement.value.querySelector('.md-missing')) {
      notice.value =
        'Bilder fehlen, weil dieser öffentliche Link nur die Datei teilt, nicht ihren Ordner. Wer den Ordner öffentlich teilt, bekommt sie mit.';
    }
    // Images and diagrams moved the target.
    if (anchor) scrollToAnchor(bodyElement.value, anchor);
    state.value = 'ready';
  } catch (cause) {
    if (!isCurrent()) return;
    state.value = 'error';
    error.value = `Die Datei konnte nicht dargestellt werden: ${cause instanceof Error ? cause.message : String(cause)}`;
  }
}

/**
 * Reads the file again (and its images). `onlyIfChanged`: change
 * notifications re-render only when the text differs.
 */
async function reload(onlyIfChanged = false): Promise<void> {
  if (reloading.value) return;
  reloading.value = true;
  try {
    const path = props.resource?.path;
    if (ocContext.readFile && props.space && path) {
      try {
        const text = new TextDecoder().decode(await ocContext.readFile(props.space, path));
        if (onlyIfChanged && text === source.value) return;
        source.value = text;
      } catch {
        notice.value = 'Die Datei konnte nicht neu geladen werden.';
        return;
      }
    }
    images.clear();
    await render();
  } finally {
    reloading.value = false;
  }
}

async function onDocumentClick(event: MouseEvent): Promise<void> {
  const root = bodyElement.value;
  const link = (event.target as Element | null)?.closest?.('a');
  if (!root || !link || !root.contains(link)) return;
  const {mdAnchor, mdPath, mdHash, mdFolder} = link.dataset;
  if (mdAnchor !== undefined) {
    event.preventDefault();
    if (scrollToAnchor(root, mdAnchor)) setAnchor(mdAnchor);
    else if (mdAnchor) notice.value = `Sprungziel nicht gefunden: #${mdAnchor}`;
    return;
  }
  if (mdPath === undefined) return;
  // Space paths are no URLs of this page: always handled here.
  event.preventDefault();
  if (mdPath === docPath.value) {
    if (mdHash && scrollToAnchor(root, mdHash)) setAnchor(mdHash);
    return;
  }
  if (!ocContext.openPath || !props.space) {
    notice.value = `Link kann hier nicht geöffnet werden: ${mdPath}`;
    return;
  }
  const folder = mdFolder === 'true';
  const opened = await ocContext.openPath(props.space, mdPath, {hash: mdHash ?? '', folder});
  if (!opened) notice.value = `Nicht gefunden: ${mdPath}`;
}

let themeObserver: MutationObserver | undefined;
let unsubscribeChanges: (() => void) | undefined;
let changeTimer: ReturnType<typeof setTimeout> | undefined;

onMounted(() => {
  // Opened through a permalink with a heading: jump there.
  const routeAnchor = ocContext.routeAnchor?.();
  if (routeAnchor && ocContext.pendingAnchor === undefined) ocContext.pendingAnchor = routeAnchor;
  void render();
  themeObserver = new MutationObserver(() => {
    dark.value = detectDark();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-color-scheme', 'style'],
  });
  // Another tab or the text editor saved the file: show the new version.
  unsubscribeChanges = ocContext.onFileChanged?.((itemId) => {
    const resource = props.resource;
    if (!resource || (itemId !== resource.id && itemId !== resource.fileId)) return;
    clearTimeout(changeTimer);
    changeTimer = setTimeout(() => {
      void reload(true);
    }, 500);
  });
});

onBeforeUnmount(() => {
  renderToken++;
  themeObserver?.disconnect();
  unsubscribeChanges?.();
  clearTimeout(changeTimer);
  clearTimeout(copiedTimer);
  images.clear();
});

watch(dark, () => void render());
watch(
  () => props.currentContent,
  (content) => {
    source.value = contentToString(content);
    void render();
  },
);
</script>

<style>
.md-preview {
  --md-bar-bg: var(--oc-role-surface-container, #f6f8fa);
  --md-bar-border: var(--oc-role-outline-variant, #bfc8cc);
  --md-bar-text: var(--oc-role-on-surface, #191c1d);
  --md-bar-muted: var(--oc-role-on-surface-variant, #40484c);
  --md-bar-hover: var(--oc-role-surface-container-highest, #eceef0);
  --md-canvas-bg: #ffffff;
  --md-box-border: #d1d9e0;
  --md-muted: #59636e;
  --md-shadow: 0 4px 16px color-mix(in srgb, var(--oc-role-shadow, #000000) 25%, transparent);
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  width: 100%;
  font-family: var(--oc-font-family, system-ui, sans-serif);
  color: var(--md-bar-text);
  background: var(--md-canvas-bg);
}

.md-preview--dark {
  --md-canvas-bg: #0d1117;
  --md-box-border: #3d444d;
  --md-muted: #9198a1;
}

.md-toolbar {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.375rem 0.75rem;
  background: var(--md-bar-bg);
  border-bottom: 1px solid var(--md-bar-border);
  font-size: var(--oc-font-size, 0.875rem);
  flex: none;
}

.md-file-name {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.md-status {
  flex: 1;
  color: var(--md-bar-muted);
  padding-left: 0.5rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.md-button {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.3rem 0.6rem;
  border: 1px solid transparent;
  border-radius: 0.375rem;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  white-space: nowrap;
  text-decoration: none;
}

.md-button:hover:not(:disabled),
.md-button[aria-pressed='true'] {
  background: var(--md-bar-hover);
}

.md-button:focus-visible {
  outline: 2px solid var(--oc-role-secondary, #20434f);
  outline-offset: 1px;
}

.md-button:disabled {
  opacity: 0.5;
  cursor: default;
}

.md-button svg {
  width: 1rem;
  height: 1rem;
  fill: currentColor;
  flex: none;
}

.md-canvas {
  flex: 1;
  min-height: 0;
  overflow: auto;
  background: var(--md-canvas-bg);
  padding: 1.5rem 1rem 3rem;
}

/* GitHub's README box: up to 1012 px wide, 32 px padding. */
.md-box {
  box-sizing: border-box;
  max-width: 1012px;
  margin: 0 auto;
  padding: 32px;
  border: 1px solid var(--md-box-border);
  border-radius: 6px;
  background: var(--md-canvas-bg);
}

.md-preview .markdown-body {
  font-size: 16px;
}

.md-source-box {
  padding: 16px;
}

.md-source {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace;
  font-size: 13px;
  line-height: 1.5;
  color: var(--md-bar-text);
}

.md-preview--dark .md-source {
  color: #f0f6fc;
}

@media (max-width: 767px) {
  .md-canvas {
    padding: 0;
  }

  .md-box {
    padding: 16px;
    border: 0;
    border-radius: 0;
  }

  .md-button-label {
    display: none;
  }
}

.md-notice,
.md-error {
  max-width: 1012px;
  box-sizing: border-box;
  margin: 0 auto 1rem;
  padding: 0.5rem 0.75rem;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
}

.md-notice {
  background: var(--oc-role-secondary-container, #cfe6f1);
  color: var(--oc-role-on-secondary-container, #061e26);
}

.md-notice span {
  flex: 1;
}

.md-notice-close {
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 1.25rem;
  line-height: 1;
  cursor: pointer;
}

.md-error {
  background: var(--oc-role-error-container, #ffdad6);
  color: var(--oc-role-on-error-container, #410002);
}

/* Additions to github-markdown-css for markup it has no rules for. */
.md-preview .markdown-body .sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.md-preview .markdown-body .md-missing {
  display: inline-block;
  max-width: 100%;
  padding: 0.25em 0.5em;
  border: 1px dashed var(--md-box-border);
  border-radius: 6px;
  color: var(--md-muted);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.md-preview .markdown-body .md-mermaid {
  margin-bottom: 16px;
  text-align: center;
  overflow-x: auto;
}

.md-preview .markdown-body .md-mermaid svg {
  max-width: 100%;
  height: auto;
}

.md-preview .markdown-body .md-mermaid-source {
  text-align: left;
  opacity: 0.6;
}

.md-preview .markdown-body .md-mermaid-message {
  color: #cf222e;
  font-size: 12px;
  text-align: left;
}

.md-preview .markdown-body .katex-display {
  overflow-x: auto;
  overflow-y: hidden;
}

.md-dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--oc-role-scrim, #000000) 35%, transparent);
}

.md-dialog {
  width: min(28rem, calc(100vw - 2rem));
  padding: 1.25rem 1.5rem;
  border-radius: 0.75rem;
  background: var(--oc-role-surface, #ffffff);
  color: var(--oc-role-on-surface, #191c1d);
  box-shadow: var(--md-shadow);
  font-size: 0.875rem;
}

.md-dialog h2 {
  margin: 0 0 0.5rem;
  font-size: 1.125rem;
}

.md-dialog-note {
  margin: 0 0 0.5rem;
  font-weight: 600;
}

.md-dialog ul {
  margin: 0 0 0.75rem;
  padding-left: 1.25rem;
}

.md-dialog dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.25rem 1rem;
  margin: 0;
}

.md-dialog dt {
  color: var(--oc-role-on-surface-variant, #40484c);
}

.md-dialog dd {
  margin: 0;
}

.md-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.md-dialog-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 1rem;
}

.md-dialog-actions .md-button {
  border-color: var(--md-bar-border);
}
</style>
