// SPDX-License-Identifier: MIT OR Apache-2.0
// Copyright (c) 2026 Pawel Pajor

// The webview: draws each frame as it arrives from the host, whose
// timer drives playback; only the cells a frame changes, from the
// atlas. Its toolbar asks the host to play, pause, rewind or change the
// rate, and shows the state the host reports.

import { glyph, CELL_WIDTH, CELL_HEIGHT, COLUMNS, ROWS } from './atlas.js';

// The sizes a drawn cell can have, against the atlas cell (32 x 64),
// in CSS pixels: 0.25 gives 8 x 16. A Retina screen has 2 device pixels
// per CSS pixel. Zoom In and Zoom Out step through them.
const SCALES = [1 / 16, 1 / 8, 3 / 16, 1 / 4, 3 / 8, 1 / 2, 3 / 4, 1];

// Each new tab starts at 1/4.
let zoom = SCALES.indexOf(1 / 4);

// An empty block, U+2800.
const BLANK = 0x2800;

// The largest grid, in cells, drawn without a warning
// (dotsViewer.maxCells); and whether the user chose to show a larger
// one anyway, in this tab.
let limit = Infinity;
let limitIgnored = false;

const vscode = acquireVsCodeApi();
const status = document.getElementById('status');
const toolbar = document.getElementById('toolbar');
const playButton = document.getElementById('play');
const rewindButton = document.getElementById('rewind');
const playIcon = playButton.querySelector('.codicon');
const fpsBox = document.getElementById('fps');
const zoomOutButton = document.getElementById('zoom-out');
const zoomInButton = document.getElementById('zoom-in');
const note = document.getElementById('note');
const noteText = document.getElementById('note-text');
const showAnyway = document.getElementById('show-anyway');

// The picture. Replaced at each new size: a new canvas tells whether
// it could be allocated (see surface()).
let canvas = document.getElementById('surface');
let context = canvas.getContext('2d');

// Any failure is shown in the page, not only in its developer tools.
window.addEventListener('error', ({ message }) => {
  status.textContent = `Error: ${message}`;
});
window.addEventListener('unhandledrejection', ({ reason }) => {
  status.textContent = `Error: ${reason}`;
});

const atlas = new Image();
atlas.src = document.body.dataset.atlas;

let grid = null;

let playing = false;

// The rate the host plays at, to put back in the FPS box after an
// entry that is not a number.
let rate = 0;

window.addEventListener('message', ({ data }) => {
  switch (data.type) {
    case 'start':
      toolbar.title = data.summary;
      limit = data.limit;
      if (data.columns > 0) {
        start(data);
      }
      break;
    case 'limit':
      limit = data.limit;
      if (grid) {
        layout();
      }
      break;
    case 'frame':
      draw(data);
      break;
    case 'state':
      show(data);
      break;
  }
});

// Shows the state the host reports.
function show({ playing: nowPlaying, frameRate, error }) {
  const usable = grid !== null;

  playing = nowPlaying;
  playIcon.className =
    `codicon codicon-${playing ? 'stop-circle' : 'play-circle'}`;
  playButton.title = playing ? 'Pause' : 'Play';
  playButton.disabled = !usable || (!playing && error !== '');
  rewindButton.disabled = !usable;
  fpsBox.disabled = !usable;
  if (document.activeElement !== fpsBox) {
    fpsBox.value = frameRate;
  }
  status.textContent = error;
  rate = frameRate;
}

playButton.addEventListener('click', () => {
  vscode.postMessage({ type: playing ? 'pause' : 'play' });
});
rewindButton.addEventListener('click', () => {
  vscode.postMessage({ type: 'rewind' });
});

// A new rate, whole and from 1 to 120, on Enter or on leaving the box.
fpsBox.addEventListener('change', () => {
  const value = Math.min(120, Math.max(1, Math.round(Number(fpsBox.value))));

  if (fpsBox.value.trim() !== '' && Number.isFinite(value)) {
    fpsBox.value = value;
    vscode.postMessage({ type: 'rate', frameRate: value });
  } else {
    fpsBox.value = rate;
  }
});

// Ready once the atlas can be drawn from, so every frame is drawn as
// it arrives.
atlas.decode().then(() => vscode.postMessage({ type: 'ready' }));

function start({ columns, rows }) {
  grid = {
    columns,
    rows,
    // What each cell shows, as a code point, to redraw it all when the
    // theme or the zoom changes. Empty until the first frame arrives.
    surface: new Uint32Array(columns * rows).fill(BLANK),
  };
  layout();
}

// Sizes the canvas and the atlas for the current zoom, and redraws. A
// grid above the limit waits for the user to show it anyway.
function layout() {
  const ratio = window.devicePixelRatio || 1;
  const scale = SCALES[zoom];
  const width = Math.max(1, Math.round(CELL_WIDTH * scale * ratio));
  const height = Math.max(1, Math.round(CELL_HEIGHT * scale * ratio));
  const pictureWidth = grid.columns * width;
  const pictureHeight = grid.rows * height;
  const cells = grid.columns * grid.rows;

  grid.width = width;
  grid.height = height;
  grid.shown = false;
  zoomOutButton.disabled = zoom === 0;
  zoomInButton.disabled = zoom === SCALES.length - 1;
  // Frees the old picture before a new one is allocated.
  replaceCanvas(surface(0, 0));
  if (cells > limit && !limitIgnored) {
    tell('warning', `The grid is ${grid.columns} x ${grid.rows}, ` +
      `${cells} cells: above the limit of ${limit} set by ` +
      'dotsViewer.maxCells.');
    return;
  }

  const fresh = surface(pictureWidth, pictureHeight);

  if (!fresh) {
    tell('error', `At this zoom the picture is ${pictureWidth} x ` +
      `${pictureHeight} pixels: too large to draw here. Zoom out.`);
    return;
  }
  tell('', '');
  replaceCanvas(fresh);
  canvas.style.width = `${pictureWidth / ratio}px`;
  canvas.style.height = `${pictureHeight / ratio}px`;
  grid.glyphs = themedAtlas(width, height);
  grid.shown = true;
  redraw();
}

// Shows a warning or an error about the picture, or nothing ('').
function tell(kind, text) {
  note.className = kind;
  noteText.textContent = text;
  showAnyway.hidden = kind !== 'warning';
}

showAnyway.addEventListener('click', () => {
  limitIgnored = true;
  layout();
});

function replaceCanvas(fresh) {
  fresh.id = 'surface';
  canvas.replaceWith(fresh);
  canvas = fresh;
  context = canvas.getContext('2d');
}

// A canvas of width x height device pixels, or null if it cannot be
// allocated: Chromium then leaves it blank without an error. Told by
// reading back a pixel, which only a new canvas allows: once the atlas
// is drawn on it, its pixels cannot be read (another origin).
function surface(width, height) {
  const fresh = document.createElement('canvas');

  fresh.width = width;
  fresh.height = height;
  if (width === 0 || height === 0) {
    return fresh;
  }
  try {
    const probe = fresh.getContext('2d');

    probe.fillStyle = '#fff';
    probe.fillRect(width - 1, height - 1, 1, 1);
    if (probe.getImageData(width - 1, height - 1, 1, 1).data[3] === 0) {
      return null;
    }
    probe.clearRect(width - 1, height - 1, 1, 1);
    return fresh;
  } catch {
    return null;
  }
}

zoomOutButton.addEventListener('click', () => {
  zoom = Math.max(0, zoom - 1);
  layout();
});
zoomInButton.addEventListener('click', () => {
  zoom = Math.min(SCALES.length - 1, zoom + 1);
  layout();
});

// The atlas scaled once to the drawn cell size, in device pixels, and
// coloured by the theme: white becomes the editor foreground, black
// the editor background, grey a mix of the two. Done with blending
// only: the page may not read the atlas's pixels back (another origin).
function themedAtlas(width, height) {
  const style = getComputedStyle(document.documentElement);
  const foreground =
    style.getPropertyValue('--vscode-editor-foreground').trim() || '#fff';
  const background =
    style.getPropertyValue('--vscode-editor-background').trim() || '#000';
  const lit = layer(width, height);
  const unlit = layer(width, height);
  const litContext = lit.getContext('2d');
  const unlitContext = unlit.getContext('2d');

  // grey x foreground
  litContext.globalCompositeOperation = 'multiply';
  litContext.fillStyle = foreground;
  litContext.fillRect(0, 0, lit.width, lit.height);

  // (1 - grey) x background
  unlitContext.globalCompositeOperation = 'difference';
  unlitContext.fillStyle = '#fff';
  unlitContext.fillRect(0, 0, unlit.width, unlit.height);
  unlitContext.globalCompositeOperation = 'multiply';
  unlitContext.fillStyle = background;
  unlitContext.fillRect(0, 0, unlit.width, unlit.height);

  // The sum of the two.
  litContext.globalCompositeOperation = 'lighter';
  litContext.drawImage(unlit, 0, 0);
  return lit;
}

// The atlas, scaled to cells of width x height device pixels.
function layer(width, height) {
  const scaled = document.createElement('canvas');
  const scaledContext = scaled.getContext('2d');

  scaled.width = COLUMNS * width;
  scaled.height = ROWS * height;
  scaledContext.imageSmoothingQuality = 'high';
  scaledContext.drawImage(atlas, 0, 0, COLUMNS * CELL_WIDTH,
    ROWS * CELL_HEIGHT, 0, 0, scaled.width, scaled.height);
  return scaled;
}

function drawCell(index, point) {
  if (!grid.shown) {
    return;
  }

  const { columns, width, height, glyphs } = grid;
  const { column, row } = glyph(point);
  const x = index % columns;
  const y = (index - x) / columns;

  context.drawImage(glyphs, column * width, row * height, width, height,
    x * width, y * height, width, height);
}

// Draws the cells a frame changes.
function draw({ indices, points }) {
  for (let i = 0; i < indices.length; ++i) {
    grid.surface[indices[i]] = points[i];
    drawCell(indices[i], points[i]);
  }
}

function redraw() {
  grid.surface.forEach((point, index) => drawCell(index, point));
}

// A theme change sets new colours on <html> and a new class on <body>.
const themeWatch = new MutationObserver(() => {
  if (grid?.shown) {
    grid.glyphs = themedAtlas(grid.width, grid.height);
    redraw();
  }
});

themeWatch.observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['style'],
});
themeWatch.observe(document.body, {
  attributes: true,
  attributeFilter: ['class'],
});
