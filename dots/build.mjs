// SPDX-License-Identifier: MIT OR Apache-2.0
// Copyright (c) 2026 Pawel Pajor

// Bundles the extension host and the webview into dist/, with the
// codicons the webview uses.

import { copyFileSync, mkdirSync } from 'node:fs';

import { build } from 'esbuild';

await build({
  entryPoints: ['src/extension.js'],
  outfile: 'dist/extension.js',
  bundle: true,
  format: 'cjs',
  platform: 'node',
  target: 'es2022',
  external: ['vscode'],
});

await build({
  entryPoints: ['src/webview/main.js'],
  outfile: 'dist/webview.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
});

// VS Code's icons (codicons), for the toolbar: the font and its CSS.
mkdirSync('dist/codicons', { recursive: true });
for (const file of ['codicon.css', 'codicon.ttf']) {
  copyFileSync(`node_modules/@vscode/codicons/dist/${file}`,
    `dist/codicons/${file}`);
}
