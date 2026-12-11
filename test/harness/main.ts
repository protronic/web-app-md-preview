import {createApp, defineComponent, h, ref, shallowRef} from 'vue';
import type {Resource, SpaceResource} from '@opencloud-eu/web-client';
import App from '../../src/App.vue';
import {ocContext} from '../../src/ocContext';

// The folder ../../examples stands for the OpenCloud space: its files are
// read through the mocked WebDAV bridge, `/` is the folder itself.
const exampleUrls = import.meta.glob('../../examples/**/*', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const spaceFiles = new Map(
  Object.entries(exampleUrls).map(([key, url]) => [key.replace('../../examples', ''), url]),
);

type HarnessState = {
  reads: string[];
  opened: Array<{path: string; hash: string; folder: boolean}>;
  errors: string[];
};

declare global {
  interface Window {
    __harness: HarnessState;
    /** Changed file contents (space path → text), as if saved elsewhere. */
    __edits: Map<string, string>;
    /** Simulates OpenCloud's change notification for an item id. */
    __fileChanged: (itemId: string) => void;
    __currentPath: () => string;
  }
}

window.__harness = {reads: [], opened: [], errors: []};
window.__edits = new Map();
window.addEventListener('error', (event) => {
  window.__harness.errors.push(String(event.error ?? event.message));
});
window.addEventListener('unhandledrejection', (event) => {
  window.__harness.errors.push(String(event.reason));
});

async function readSpaceFile(path: string): Promise<ArrayBuffer> {
  const edited = window.__edits.get(path);
  if (edited !== undefined) return new TextEncoder().encode(edited).buffer as ArrayBuffer;
  const url = spaceFiles.get(path);
  if (!url) throw new Error(`404 ${path}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${path}`);
  return response.arrayBuffer();
}

ocContext.readFile = async (_space, path) => {
  window.__harness.reads.push(path);
  return readSpaceFile(path);
};

const makeResource = (path: string): Resource =>
  ({
    id: `res-${path}`,
    fileId: `res-${path}`,
    name: path.split('/').pop(),
    path,
    extension: path.split('.').pop(),
    mimeType: 'text/markdown',
  }) as unknown as Resource;

const space = {id: 'space-1', name: 'Testspace'} as unknown as SpaceResource;
const resource = shallowRef(makeResource('/README.md'));
const content = ref(new TextDecoder().decode(await readSpaceFile('/README.md')));

// Like index.ts: Markdown files open in the preview (the AppWrapper remounts
// the app for the new file), folders and other files in the file list.
ocContext.openPath = async (_space, path, {hash, folder}) => {
  window.__harness.opened.push({path, hash, folder});
  if (folder) return [...spaceFiles.keys()].some((file) => file.startsWith(`${path}/`));
  if (!spaceFiles.has(path)) return false;
  if (/\.(md|markdown)$/i.test(path)) {
    const text = new TextDecoder().decode(await readSpaceFile(path));
    ocContext.pendingAnchor = hash || undefined;
    resource.value = makeResource(path);
    content.value = text;
  }
  return true;
};

const changeListeners = new Set<(itemId: string) => void>();
// "Bearbeiten": the harness records the call instead of opening an editor.
ocContext.editorHref = () => '/text-editor/harness/README.md';
ocContext.openEditor = () => {
  (window as unknown as {editorOpened?: number}).editorOpened =
    ((window as unknown as {editorOpened?: number}).editorOpened ?? 0) + 1;
};

ocContext.onFileChanged = (callback) => {
  changeListeners.add(callback);
  return () => changeListeners.delete(callback);
};
window.__fileChanged = (itemId) => {
  for (const listener of changeListeners) listener(itemId);
};
window.__currentPath = () => resource.value.path ?? '';

const Host = defineComponent({
  setup() {
    return () =>
      h(App, {
        key: resource.value.id,
        currentContent: content.value,
        isReadOnly: false,
        resource: resource.value,
        space,
      });
  },
});

createApp(Host).mount('#host');
