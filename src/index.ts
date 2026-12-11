import {
  type ApplicationInformation,
  AppWrapperRoute,
  createFileRouteOptions,
  createLocationPublic,
  createLocationSpaces,
  defineWebApplication,
  useClientService,
  useRouter,
} from '@opencloud-eu/web-pkg';
import {isLinkShare, isPublicSpaceResource, ShareTypes} from '@opencloud-eu/web-client';
import {useGettext} from 'vue3-gettext';
import App from './App.vue';
import {isMarkdownPath} from './markdown/paths';
import {ocContext} from './ocContext';
import {type LinkCandidate, pickPublicLink, publicDriveAliasAndItem, selfAndAncestors} from './publicLink';

const appId = 'md-preview';
/** Route of the core text editor app (id `text-editor`), which edits Markdown. */
const EDITOR_ROUTE = 'text-editor';

export default defineWebApplication({
  setup() {
    const {$gettext} = useGettext();
    const routeName = 'md-preview-file';

    try {
      // Images and other files the document refers to, and the document
      // itself on reload, come from the same space (a public link's space
      // too: the WebDAV client sends the link's credentials).
      const clientService = useClientService();
      ocContext.readFile = async (space, path) => {
        const response = await clientService.webdav.getFileContents(
          space,
          {path},
          {responseType: 'arraybuffer', noCache: true},
        );
        return response.body as ArrayBuffer;
      };
    } catch {
      ocContext.readFile = undefined;
    }

    try {
      // Links to files of the space. Markdown files open in this preview: the
      // route is built the way the host builds file routes (drive alias plus
      // fileId). Folders and other files open in the file list, the file
      // highlighted (as useLinkTargetRoute does it).
      const clientService = useClientService();
      const router = useRouter();
      ocContext.openPath = async (space, path, {hash}) => {
        let info;
        try {
          info = await clientService.webdav.getFileInfo(space, {path});
        } catch {
          return false;
        }
        if (!info.isFolder && isMarkdownPath(path)) {
          const route = router.currentRoute.value;
          // The stale fileId of the current document would send the
          // AppWrapper's replaceInvalidFileRoute back to the old file.
          const query = {...route.query};
          delete query.fileId;
          if (info.fileId) query.fileId = info.fileId;
          ocContext.pendingAnchor = hash || undefined;
          await router.push({
            name: route.name ?? routeName,
            params: {...route.params, driveAliasAndItem: space.getDriveAliasAndItem(info)},
            query,
          });
          return true;
        }
        const folderPath = info.isFolder ? path : path.slice(0, path.lastIndexOf('/')) || '/';
        const {params, query} = createFileRouteOptions(space, {
          path: folderPath,
          ...(info.isFolder && info.fileId ? {fileId: info.fileId} : {}),
        });
        const location = isPublicSpaceResource(space)
          ? createLocationPublic('files-public-link')
          : createLocationSpaces('files-spaces-generic');
        await router.push({
          ...location,
          params,
          query: {...query, ...(!info.isFolder && info.fileId ? {scrollTo: info.fileId} : {})},
        });
        return true;
      };
    } catch {
      ocContext.openPath = undefined;
    }

    try {
      // Permalinks: the route of this preview with the file id and a heading.
      const router = useRouter();
      const fragment = (anchor: string): string => (anchor ? `#${encodeURIComponent(anchor)}` : '');
      ocContext.permalink = (anchor) => {
        const route = router.currentRoute.value;
        const fileId = route.query.fileId;
        const {href} = router.resolve({
          name: route.name ?? routeName,
          params: route.params,
          query: fileId ? {fileId} : {},
        });
        return new URL(href, window.location.origin).href.replace(/#.*$/, '') + fragment(anchor);
      };
      ocContext.routeAnchor = () => {
        const hash = router.currentRoute.value.hash.replace(/^#/, '');
        try {
          return decodeURIComponent(hash);
        } catch {
          return hash;
        }
      };
      ocContext.setRouteAnchor = (anchor) => {
        const route = router.currentRoute.value;
        void router.replace({...route, hash: fragment(anchor)}).catch((): undefined => undefined);
      };

      // "Bearbeiten": the core text editor (Markdown mode) on the same route
      // params and query, so its close button leads back to the folder.
      const editorRoute = (): Parameters<typeof router.push>[0] | undefined => {
        if (!router.hasRoute(EDITOR_ROUTE)) return undefined;
        const route = router.currentRoute.value;
        return {name: EDITOR_ROUTE, params: route.params, query: route.query};
      };
      ocContext.editorHref = () => {
        const target = editorRoute();
        return target ? router.resolve(target).href : undefined;
      };
      ocContext.openEditor = () => {
        const target = editorRoute();
        if (target) void router.push(target).catch((): undefined => undefined);
      };

      // A public link of the document or of a folder above it: the permalink
      // goes through it (closest link first, see pickPublicLink).
      const clientService = useClientService();
      ocContext.publicPermalink = async (space, path, anchor, {preferFolder}) => {
        if (isPublicSpaceResource(space)) return undefined;
        // Links of the document and of every folder above it, closest first;
        // stops at the first item with a usable link unless only the file's
        // own link was found and a folder link is preferred.
        const found: LinkCandidate[] = [];
        try {
          for (const [depth, itemPath] of selfAndAncestors(path).entries()) {
            let itemId: string | undefined;
            if (itemPath === '/') {
              // Only project spaces have links on their root.
              if (space.driveType !== 'project') break;
              itemId = space.id;
            } else {
              const info = await clientService.webdav.getFileInfo(space, {path: itemPath});
              if (!info.shareTypes?.includes(ShareTypes.link.value)) continue;
              itemId = info.fileId;
            }
            if (!itemId) continue;
            const {shares} = await clientService.graphAuthenticated.permissions.listPermissions(space.id, itemId);
            found.push(
              ...shares.filter(isLinkShare).map((share) => ({
                webUrl: share.webUrl,
                type: share.type,
                hasPassword: share.hasPassword,
                expirationDateTime: share.expirationDateTime,
                isQuickLink: share.isQuickLink,
                depth,
                itemPath,
              })),
            );
            const best = pickPublicLink(found, Date.now(), {preferFolder});
            if (best && !(preferFolder && best.depth === 0)) break;
          }
        } catch {
          // No permission to read the links (e.g. shared with me): what was found so far.
        }
        const link = pickPublicLink(found, Date.now(), {preferFolder});
        const driveAliasAndItem = link && publicDriveAliasAndItem(path, link);
        if (!link || !driveAliasAndItem) return undefined;
        const {href} = router.resolve({name: routeName, params: {driveAliasAndItem}});
        return {
          url: new URL(href, window.location.origin).href.replace(/#.*$/, '') + fragment(anchor),
          hasPassword: link.hasPassword,
          fileOnly: link.depth === 0,
        };
      };
    } catch {
      ocContext.permalink = undefined;
      ocContext.editorHref = undefined;
      ocContext.openEditor = undefined;
      ocContext.publicPermalink = undefined;
      ocContext.routeAnchor = undefined;
      ocContext.setRouteAnchor = undefined;
    }

    try {
      // The text editor (or another tab) saved the file: the preview follows.
      // Public links have no event stream; there the button "Neu laden" helps.
      const clientService = useClientService();
      const fileEvents = ['file-touched', 'postprocessing-finished', 'item-restored'];
      ocContext.onFileChanged = (callback) => {
        const listener = (event: Event): void => {
          try {
            const data = JSON.parse((event as MessageEvent).data) as {itemid?: string};
            if (data.itemid) callback(data.itemid);
          } catch {
            // Not a file event.
          }
        };
        const source = clientService.sseAuthenticated;
        for (const type of fileEvents) source.addEventListener(type, listener);
        return () => {
          for (const type of fileEvents) source.removeEventListener(type, listener);
        };
      };
    } catch {
      ocContext.onFileChanged = undefined;
    }

    const routes = [
      {
        path: '/:driveAliasAndItem(.*)?',
        name: routeName,
        component: AppWrapperRoute(App, {
          applicationId: appId,
          fileContentOptions: {
            responseType: 'text',
          },
        }),
        meta: {
          // Also for recipients of a public link (no login).
          authContext: 'hybrid',
          title: $gettext('GitHub-Vorschau'),
          patchCleanPath: true,
        },
      },
    ];

    // Neither `hasPriority` nor `defaultExtension`: the default action for a
    // file is the first matching app, and the core text editor registers
    // `md` and `markdown` before external apps are loaded. The preview is
    // offered under "Öffnen mit" only.
    const label = (): string => $gettext('GitHub-Vorschau');
    const appInfo: ApplicationInformation = {
      id: appId,
      name: $gettext('GitHub-Vorschau'),
      icon: 'markdown',
      color: '#1f2328',
      extensions: [
        {extension: 'md', mimeType: 'text/markdown', routeName, label},
        {extension: 'markdown', mimeType: 'text/markdown', routeName, label},
      ],
    };

    return {
      appInfo,
      routes,
    };
  },
});
