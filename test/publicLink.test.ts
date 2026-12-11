import {describe, expect, it} from 'vitest';
import {
  type LinkCandidate,
  pickPublicLink,
  publicDriveAliasAndItem,
  selfAndAncestors,
  tokenFromUrl,
} from '../src/publicLink';

const link = (overrides: Partial<LinkCandidate>): LinkCandidate => ({
  webUrl: 'https://oc.example.com/s/AbC123',
  type: 'view',
  hasPassword: false,
  depth: 0,
  itemPath: '/docs/README.md',
  ...overrides,
});

describe('tokenFromUrl', () => {
  it('reads the token of a public link', () => {
    expect(tokenFromUrl('https://oc.example.com/s/AbC123')).toBe('AbC123');
    expect(tokenFromUrl('https://oc.example.com/s/AbC123?x=1')).toBe('AbC123');
  });
  it('rejects other URLs', () => {
    expect(tokenFromUrl('https://oc.example.com/f/123')).toBeUndefined();
    expect(tokenFromUrl('kein link')).toBeUndefined();
  });
});

describe('pickPublicLink', () => {
  it('takes the link closest to the document', () => {
    const folder = link({webUrl: 'https://oc.example.com/s/Folder', depth: 1, itemPath: '/docs'});
    const file = link({webUrl: 'https://oc.example.com/s/File'});
    expect(pickPublicLink([folder, file])).toBe(file);
  });
  it('skips links visitors cannot read the document through', () => {
    for (const type of ['internal', 'createOnly', 'blocksDownload']) {
      expect(pickPublicLink([link({type})])).toBeUndefined();
    }
    expect(pickPublicLink([link({type: 'edit'})])).toBeDefined();
  });
  it('skips expired links', () => {
    const now = Date.parse('2026-12-11T12:00:00Z');
    expect(pickPublicLink([link({expirationDateTime: '2026-12-10T00:00:00Z'})], now)).toBeUndefined();
    expect(pickPublicLink([link({expirationDateTime: '2027-01-01T00:00:00Z'})], now)).toBeDefined();
  });
  it('prefers a folder link when the document refers to other files', () => {
    const file = link({webUrl: 'https://oc.example.com/s/File'});
    const folder = link({webUrl: 'https://oc.example.com/s/Folder', depth: 2, itemPath: '/'});
    expect(pickPublicLink([file, folder], Date.now(), {preferFolder: true})).toBe(folder);
    expect(pickPublicLink([file], Date.now(), {preferFolder: true})).toBe(file);
    expect(pickPublicLink([file, folder])).toBe(file);
  });
  it('prefers a link without password, then the quick link', () => {
    const protectedLink = link({webUrl: 'https://oc.example.com/s/Pw', hasPassword: true, isQuickLink: true});
    const open = link({webUrl: 'https://oc.example.com/s/Open'});
    const quick = link({webUrl: 'https://oc.example.com/s/Quick', isQuickLink: true});
    expect(pickPublicLink([protectedLink, open, quick])).toBe(quick);
    expect(pickPublicLink([protectedLink])).toBe(protectedLink);
  });
});

describe('selfAndAncestors', () => {
  it('lists the document and every folder up to the root', () => {
    expect(selfAndAncestors('/a/b/c.md')).toEqual(['/a/b/c.md', '/a/b', '/a', '/']);
    expect(selfAndAncestors('/c.md')).toEqual(['/c.md', '/']);
  });
});

describe('publicDriveAliasAndItem', () => {
  it('uses the file name for a link to the file itself', () => {
    expect(publicDriveAliasAndItem('/docs/README.md', link({}))).toBe('public/AbC123/README.md');
  });
  it('uses the path below a shared folder', () => {
    expect(publicDriveAliasAndItem('/docs/sub/README.md', link({itemPath: '/docs'}))).toBe('public/AbC123/sub/README.md');
    expect(publicDriveAliasAndItem('/docs/README.md', link({itemPath: '/'}))).toBe('public/AbC123/docs/README.md');
  });
  it('rejects a link outside the path of the document', () => {
    expect(publicDriveAliasAndItem('/docs/README.md', link({itemPath: '/other'}))).toBeUndefined();
    expect(publicDriveAliasAndItem('/docsX/README.md', link({itemPath: '/docs'}))).toBeUndefined();
  });
});
