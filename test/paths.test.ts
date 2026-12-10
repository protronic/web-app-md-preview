import {describe, expect, it} from 'vitest';
import {folderOf, imageMimeType, isMarkdownPath, parseSrcset, resolveUrl} from '../src/markdown/paths';

const doc = '/projekt/README.md';

describe('resolveUrl', () => {
  it('resolves ./ relative to the folder of the document', () => {
    expect(resolveUrl('./img.png', doc)).toEqual({kind: 'space', path: '/projekt/img.png', hash: '', isFolder: false});
    expect(resolveUrl('img.png', doc)).toMatchObject({path: '/projekt/img.png'});
    expect(resolveUrl('docs/bild.png', doc)).toMatchObject({path: '/projekt/docs/bild.png'});
  });

  it('resolves ../ and stays inside the space root', () => {
    expect(resolveUrl('../docs/a.png', doc)).toMatchObject({kind: 'space', path: '/docs/a.png'});
    expect(resolveUrl('../../../a.png', doc)).toMatchObject({path: '/a.png'});
    expect(resolveUrl('../docs/a.png', '/README.md')).toMatchObject({path: '/docs/a.png'});
  });

  it('resolves /-absolute paths against the space root like GitHub against the repository', () => {
    expect(resolveUrl('/root.png', doc)).toMatchObject({kind: 'space', path: '/root.png'});
    expect(resolveUrl('/docs/./x/../y.md', doc)).toMatchObject({path: '/docs/y.md'});
  });

  it('leaves URLs with a scheme untouched', () => {
    expect(resolveUrl('https://example.com/a.png', doc)).toEqual({kind: 'external', url: 'https://example.com/a.png'});
    expect(resolveUrl('mailto:info@example.com', doc)).toEqual({kind: 'external', url: 'mailto:info@example.com'});
    expect(resolveUrl('//cdn.example.com/x.js', doc)).toEqual({kind: 'external', url: '//cdn.example.com/x.js'});
  });

  it('treats #anchor as a target in the same document', () => {
    expect(resolveUrl('#installation', doc)).toEqual({kind: 'anchor', hash: 'installation'});
    expect(resolveUrl('#gr%C3%BC%C3%9Fe', doc)).toEqual({kind: 'anchor', hash: 'grüße'});
  });

  it('splits hash and query from space paths and decodes them', () => {
    expect(resolveUrl('docs/Anleitung%20neu.md#schritt-2', doc)).toEqual({
      kind: 'space',
      path: '/projekt/docs/Anleitung neu.md',
      hash: 'schritt-2',
      isFolder: false,
    });
    expect(resolveUrl('bild.png?raw=true', doc)).toMatchObject({path: '/projekt/bild.png', hash: ''});
  });

  it('marks folders', () => {
    expect(resolveUrl('docs/', doc)).toMatchObject({path: '/projekt/docs', isFolder: true});
    expect(resolveUrl('..', doc)).toMatchObject({path: '/', isFolder: true});
  });
});

describe('helpers', () => {
  it('folderOf', () => {
    expect(folderOf('/a/b/c.md')).toBe('/a/b/');
    expect(folderOf('c.md')).toBe('/');
  });

  it('isMarkdownPath', () => {
    expect(isMarkdownPath('/a/B.MD')).toBe(true);
    expect(isMarkdownPath('/a/b.markdown')).toBe(true);
    expect(isMarkdownPath('/a/b.mdx')).toBe(false);
  });

  it('parseSrcset', () => {
    expect(parseSrcset('a.png 1x, docs/b.png 2x')).toEqual([
      {url: 'a.png', descriptor: '1x'},
      {url: 'docs/b.png', descriptor: '2x'},
    ]);
    expect(parseSrcset('only.svg')).toEqual([{url: 'only.svg', descriptor: ''}]);
  });

  it('imageMimeType', () => {
    expect(imageMimeType('/x/logo.SVG')).toBe('image/svg+xml');
    expect(imageMimeType('/x/a.jpg')).toBe('image/jpeg');
  });
});
