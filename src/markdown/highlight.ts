/**
 * Syntax highlighting with GitHub's own grammars (starry-night, the
 * TextMate grammars github-linguist uses) and GitHub's `pl-*` classes, which
 * github-markdown-css colours for light and dark.
 *
 * starry-night ships 600+ languages (20 MB); bundled are its `common` set
 * plus the languages READMEs often show beyond it. This module is loaded only
 * when a document has a code block with a language, the Oniguruma WASM comes
 * with the app (starry-night's default would fetch it from esm.sh, which the
 * OpenCloud CSP blocks and which would leak the visit).
 */
import {common, createStarryNight} from '@wooorm/starry-night';
import sourceBatchfile from '@wooorm/starry-night/source.batchfile';
import sourceClojure from '@wooorm/starry-night/source.clojure';
import sourceCmake from '@wooorm/starry-night/source.cmake';
import sourceDart from '@wooorm/starry-night/source.dart';
import sourceDockerfile from '@wooorm/starry-night/source.dockerfile';
import sourceElixir from '@wooorm/starry-night/source.elixir';
import sourceErlang from '@wooorm/starry-night/source.erlang';
import sourceFsharp from '@wooorm/starry-night/source.fsharp';
import sourceGroovy from '@wooorm/starry-night/source.groovy';
import sourceHaskell from '@wooorm/starry-night/source.haskell';
import sourceHcl from '@wooorm/starry-night/source.hcl';
import sourceHclTerraform from '@wooorm/starry-night/source.hcl.terraform';
import sourceJulia from '@wooorm/starry-night/source.julia';
import sourceMatlab from '@wooorm/starry-night/source.matlab';
import sourceNginx from '@wooorm/starry-night/source.nginx';
import sourceNix from '@wooorm/starry-night/source.nix';
import sourceOcaml from '@wooorm/starry-night/source.ocaml';
import sourcePowershell from '@wooorm/starry-night/source.powershell';
import sourceProto from '@wooorm/starry-night/source.proto';
import sourceScala from '@wooorm/starry-night/source.scala';
import sourceToml from '@wooorm/starry-night/source.toml';
import sourceTsx from '@wooorm/starry-night/source.tsx';
import sourceZig from '@wooorm/starry-night/source.zig';
import textTex from '@wooorm/starry-night/text.tex';
import textTexLatex from '@wooorm/starry-night/text.tex.latex';
import onigurumaUrl from 'vscode-oniguruma/release/onig.wasm?url';

const grammars = [
  ...common,
  sourceBatchfile,
  sourceClojure,
  sourceCmake,
  sourceDart,
  sourceDockerfile,
  sourceElixir,
  sourceErlang,
  sourceFsharp,
  sourceGroovy,
  sourceHaskell,
  sourceHcl,
  sourceHclTerraform,
  sourceJulia,
  sourceMatlab,
  sourceNginx,
  sourceNix,
  sourceOcaml,
  sourcePowershell,
  sourceProto,
  sourceScala,
  sourceToml,
  sourceTsx,
  sourceZig,
  textTex,
  textTexLatex,
];

export type Highlighter = Awaited<ReturnType<typeof createStarryNight>>;

let instance: Promise<Highlighter> | undefined;

export function loadHighlighter(): Promise<Highlighter> {
  instance ??= createStarryNight(grammars, {
    // Browser: the bundled WASM file. Node (unit tests) reads it from
    // node_modules and ignores this option.
    getOnigurumaUrlFetch: () => new URL(onigurumaUrl, import.meta.url),
  }).catch((error: unknown) => {
    instance = undefined;
    throw error;
  });
  return instance;
}
