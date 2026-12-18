// SPDX-License-Identifier: MIT OR Apache-2.0
// Copyright (c) 2026 Pawel Pajor

// A read-only custom editor for *.dots. The host's timer is the one
// point of synchronisation: on each tick it decodes the next frame from
// the file and sends the cells it changes; the webview draws them. The
// webview's toolbar only starts, stops or resets the timer. The
// timer is in the host because Chromium sometimes slows a webview's
// timers to 1 Hz while it is visible.

import * as vscode from 'vscode';

import { Stream } from './stream.js';

const viewType = 'dots.preview';

export function activate(context) {
  context.subscriptions.push(
    vscode.window.registerCustomEditorProvider(
      viewType,
      new Provider(context.extensionUri),
      { supportsMultipleEditorsPerDocument: true },
    ),
  );
}

class Provider {
  constructor(extensionUri) {
    this.extensionUri = extensionUri;
  }

  openCustomDocument(uri) {
    return { uri, dispose() {} };
  }

  resolveCustomEditor(document, panel) {
    const webview = panel.webview;
    const dist = vscode.Uri.joinPath(this.extensionUri, 'dist');
    const img = vscode.Uri.joinPath(this.extensionUri, 'img');

    webview.options = { enableScripts: true, localResourceRoots: [dist, img] };
    webview.html = html(
      webview,
      webview.asWebviewUri(vscode.Uri.joinPath(dist, 'webview.js')),
      webview.asWebviewUri(
        vscode.Uri.joinPath(img, 'ascii-braille-atlas.png'),
      ),
      webview.asWebviewUri(
        vscode.Uri.joinPath(dist, 'codicons', 'codicon.css'),
      ),
    );
    let stream = null;
    let timer = null;
    let frameRate = 0;
    const settings = vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('dotsViewer.maxCells')) {
        webview.postMessage({ type: 'limit', limit: maxCells() });
      }
    });

    function pause() {
      clearInterval(timer);
      timer = null;
    }

    function play() {
      pause();
      timer = setInterval(tick, 1000 / frameRate);
    }

    function stop() {
      pause();
      stream?.close();
      stream = null;
    }

    // What the toolbar shows; the host is the one to know it.
    function state() {
      webview.postMessage({
        type: 'state',
        playing: timer !== null,
        frameRate,
        error: stream?.failure() ?? '',
      });
    }

    function tick() {
      const frame = stream.next();

      if (frame) {
        webview.postMessage({ type: 'frame', ...frame });
      } else {
        pause();
        state();
      }
    }

    webview.onDidReceiveMessage((message) => {
      switch (message.type) {
        // The webview is ready (again, after it was hidden): play from
        // the start.
        case 'ready':
          stop();
          stream = new Stream(document.uri.fsPath);
          frameRate = stream.frameRate();
          webview.postMessage({
            type: 'start',
            summary: stream.summary(),
            columns: stream.header?.columns ?? 0,
            rows: stream.header?.rows ?? 0,
            limit: maxCells(),
          });
          if (stream.header) {
            tick();
            if (!stream.error) {
              play();
            }
          }
          state();
          break;
        case 'play':
          if (stream?.header && !stream.error) {
            play();
          }
          state();
          break;
        case 'pause':
          pause();
          state();
          break;
        // Shows the first frame at once, playing or paused.
        case 'rewind':
          if (stream?.header) {
            stream.rewind();
            tick();
          }
          state();
          break;
        case 'rate':
          frameRate = Math.min(120, Math.max(1,
            Math.round(Number(message.frameRate)) || frameRate));
          if (timer !== null) {
            play();
          }
          state();
          break;
      }
    });
    // A hidden webview loses its page; no frames for it.
    panel.onDidChangeViewState(() => {
      if (!panel.visible) {
        stop();
      }
    });
    panel.onDidDispose(() => {
      stop();
      settings.dispose();
    });
  }
}

// The largest grid, in cells, drawn without a warning.
function maxCells() {
  const value = vscode.workspace.getConfiguration('dotsViewer')
    .get('maxCells');

  return Number.isFinite(value) && value > 0 ? value : 131072;
}

function html(webview, script, atlas, codicons) {
  const nonce = Array.from(
    crypto.getRandomValues(new Uint8Array(16)),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('');
  const csp = [
    "default-src 'none'",
    `img-src ${webview.cspSource}`,
    `style-src 'nonce-${nonce}' ${webview.cspSource}`,
    `font-src ${webview.cspSource}`,
    `script-src 'nonce-${nonce}'`,
  ].join('; ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<link rel="stylesheet" href="${codicons}">
<style nonce="${nonce}">
  body { padding: 8px; }
  #toolbar { display: flex; gap: 4px; align-items: center;
    margin-bottom: 8px; }
  #toolbar button { width: 28px; height: 24px; padding: 0; font-size: 14px;
    color: var(--vscode-foreground); background: transparent;
    border: 1px solid transparent; border-radius: 4px; cursor: pointer; }
  #toolbar button:hover { background: var(--vscode-toolbar-hoverBackground); }
  #toolbar button:disabled { opacity: 0.4; cursor: default; }
  #toolbar label { margin: 0 8px; }
  #fps { width: 4em; color: var(--vscode-input-foreground);
    background: var(--vscode-input-background);
    border: 1px solid var(--vscode-input-border, transparent); }
  #status { font-family: var(--vscode-editor-font-family); margin-bottom: 8px;
    white-space: pre-wrap; color: var(--vscode-errorForeground); }
  #status:empty { display: none; }
  #note { margin-bottom: 8px; }
  #note:not(.warning):not(.error) { display: none; }
  #note.warning { color: var(--vscode-editorWarning-foreground); }
  #note.error { color: var(--vscode-errorForeground); }
  #note button { margin-left: 8px; color: var(--vscode-button-foreground);
    background: var(--vscode-button-background); border: none;
    padding: 2px 8px; cursor: pointer; }
  #note button:hover { background: var(--vscode-button-hoverBackground); }
  canvas { background: var(--vscode-editor-background); }
</style>
</head>
<body data-atlas="${atlas}">
<div id="toolbar">
  <button id="play" title="Pause" disabled>
    <i class="codicon codicon-stop-circle"></i></button>
  <button id="rewind" title="Rewind" disabled>
    <i class="codicon codicon-arrow-circle-left"></i></button>
  <label>FPS <input id="fps" type="number" min="1" max="120" step="1"
    disabled></label>
  <button id="zoom-out" title="Zoom Out" disabled>
    <i class="codicon codicon-zoom-out"></i></button>
  <button id="zoom-in" title="Zoom In" disabled>
    <i class="codicon codicon-zoom-in"></i></button>
</div>
<div id="status"></div>
<div id="note"><span id="note-text"></span><button id="show-anyway"
  hidden>Show Anyway</button></div>
<canvas id="surface"></canvas>
<script nonce="${nonce}" src="${script}"></script>
</body>
</html>`;
}
