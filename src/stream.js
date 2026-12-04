// SPDX-License-Identifier: MIT OR Apache-2.0
// Copyright (c) 2026 Pawel Pajor

// Decoding and composing, with dots-codec, one frame at a time. Runs
// in the extension host: a webview cannot compile the codec's
// WebAssembly (over 4 KB) on its main thread. Everything here is
// synchronous: a frame is ready when next() returns.

import { closeSync, openSync, readSync } from 'node:fs';

import {
  Code,
  Composer,
  Decoder,
  DotsError,
  braille,
} from '../vendor/dots-codec/index.js';

// The rate at which a stream with a frame rate of 0 is played.
const DEFAULT_FRAME_RATE = 15;

// How much of the file is read at a time.
const PIECE = 4096;

const codeNames = Object.fromEntries(
  Object.entries(Code).map(([name, value]) => [value, name]),
);

/**
 * A stream file, played in a loop: next() gives the cells the next
 * frame changes. At the end it starts again from octet 0; the first
 * frame of each pass gives every cell.
 */
export class Stream {
  #fd;
  #piece = new Uint8Array(PIECE);
  #position = 0;
  #decoder = null;
  #composer = null;
  #pending = [];
  #ended = false;
  #first = true;
  #frames = 0;

  /** The header, or null if the stream fails before it. */
  header = null;

  /**
   * The error that stopped the stream, or null: { name, offset } from
   * the codec, or { name: message, offset: null } when the file cannot
   * be read.
   */
  error = null;

  constructor(path) {
    try {
      this.#fd = openSync(path, 'r');
      this.#restart();
      while (this.#decoder.header === null && this.#read()) {
        // Reading up to the header; frames it completes are pending.
      }
      this.header = this.#decoder.header;
    } catch (e) {
      this.#fail(e);
    }
  }

  close() {
    if (this.#fd !== undefined) {
      closeSync(this.#fd);
      this.#fd = undefined;
    }
  }

  /** What the stream is, from its header: '' if there is none. */
  summary() {
    if (!this.header) {
      return '';
    }

    const { version: v, columns, rows, frameRate, containsText } =
      this.header;

    return `DOTS ${v.major}.${v.minor}.${v.update}, ${columns} x ${rows}, ` +
      (frameRate === 0
        ? `0 fps (played at ${DEFAULT_FRAME_RATE})`
        : `${frameRate} fps`) +
      (containsText ? ', text' : '');
  }

  /** The error that stopped the stream, as a line: '' if none. */
  failure() {
    if (!this.error) {
      return '';
    }
    return this.error.offset === null ? this.error.name
      : `${this.error.name} at offset ${this.error.offset}`;
  }

  /**
   * Back to the start: the next frame is the first, and gives every
   * cell. An error before the header stays.
   */
  rewind() {
    if (this.header) {
      this.error = null;
      this.#restart();
    }
  }

  /** The rate to play at, in Hz. */
  frameRate() {
    return this.header?.frameRate || DEFAULT_FRAME_RATE;
  }

  /**
   * The next frame: the indices (row by row) of the cells it changes,
   * and the code point each shows, its character or the Braille
   * pattern of its block. Null if there is none: the stream failed, or
   * has no frames.
   *
   * @returns {{indices: Uint32Array, points: Uint32Array} | null}
   */
  next() {
    if (this.error) {
      return null;
    }
    try {
      while (this.#pending.length === 0) {
        if (this.#ended) {
          if (this.#frames === 0) {
            return null;
          }
          this.#restart();
        }
        this.#read();
      }
    } catch (e) {
      this.#fail(e);
      return null;
    }

    const frame = this.#pending.shift();

    this.#composer.apply(frame);
    ++this.#frames;

    const indices = this.#first || frame.clear
      ? all(this.header)
      : touched(this.header, frame);

    this.#first = false;
    return { indices, points: this.#points(indices) };
  }

  #restart() {
    this.#position = 0;
    this.#decoder = new Decoder();
    this.#composer = this.header ? new Composer(this.header) : null;
    this.#pending = [];
    this.#ended = false;
    this.#first = true;
    this.#frames = 0;
  }

  // Reads and decodes the next piece: false at the end of the file.
  #read() {
    const size = readSync(this.#fd, this.#piece, 0, PIECE, this.#position);

    if (size === 0) {
      this.#decoder.finish();
      this.#ended = true;
      return false;
    }
    this.#position += size;
    this.#pending.push(...this.#decoder.feed(this.#piece.subarray(0, size)));
    if (this.#composer === null && this.#decoder.header !== null) {
      this.#composer = new Composer(this.#decoder.header);
    }
    return true;
  }

  // Any other error, such as a file that cannot be opened or read, is
  // shown too: thrown, it would be lost in the extension host and leave
  // a blank tab.
  #fail(e) {
    this.error = e instanceof DotsError
      ? { name: codeNames[e.code] ?? `${e.code}`, offset: e.offset }
      : { name: e.message ?? `${e}`, offset: null };
  }

  #points(indices) {
    const { columns } = this.header;
    const points = new Uint32Array(indices.length);

    for (let i = 0; i < indices.length; ++i) {
      const x = indices[i] % columns;
      const y = (indices[i] - x) / columns;
      const { character, block } = this.#composer.cell(x, y);

      points[i] = (character ?? braille(block)).codePointAt(0);
    }
    return points;
  }
}

function all({ columns, rows }) {
  return Uint32Array.from({ length: columns * rows }, (_, i) => i);
}

// The cells the runs of a frame are assigned to (DEC-4).
function touched({ columns }, { blocks, texts }) {
  const indices = [];

  for (const { x, y, blocks: run } of blocks) {
    for (let i = 0; i < run.length; ++i) {
      indices.push(y * columns + x + i);
    }
  }
  for (const { x, y, text } of texts) {
    let i = 0;

    for (const _ of text) {
      indices.push(y * columns + x + i++);
    }
  }
  return Uint32Array.from(indices);
}
