// SPDX-License-Identifier: MIT OR Apache-2.0
// Copyright (c) 2026 Pawel Pajor

// Decoding and composing, with dots-codec js/dtan, one frame at a time. Runs
// in the extension host: a webview cannot compile the codec's
// WebAssembly (over 4 KB) on its main thread. Everything here is
// synchronous: a frame is ready when next() returns.

import { closeSync, openSync, readSync } from 'node:fs';

import {
  Code,
  Composer,
  Decoder,
  DtanError,
  braille,
} from '../vendor/dtan-codec/index.js';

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
  #events = [].values();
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
        // Reading up to the header; the events after it wait.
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

    const { version: v, columns, rows, frameRate } = this.header;

    return `DTAN ${v.major}.${v.minor}.${v.update}, ${columns} x ${rows}, ` +
      (frameRate === 0
        ? `0 fps (played at ${DEFAULT_FRAME_RATE})`
        : `${frameRate} fps`);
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

    let clear = false;
    const indices = [];

    try {
      for (;;) {
        const { value: event, done } = this.#events.next();

        if (done) {
          if (this.#ended) {
            if (this.#frames === 0) {
              return null;
            }
            this.#restart();
          }
          this.#read();
          continue;
        }
        this.#composer.apply(event);
        if (event.type === 'endOfFrame') {
          break;
        }
        if (event.type === 'clear') {
          clear = true;
        } else {
          touch(indices, this.header, event);
        }
      }
    } catch (e) {
      this.#fail(e);
      return null;
    }
    ++this.#frames;

    const changed = this.#first || clear
      ? all(this.header)
      : Uint32Array.from(indices);

    this.#first = false;
    return { indices: changed, points: this.#points(changed) };
  }

  #restart() {
    this.#position = 0;
    this.#decoder = new Decoder();
    this.#composer = this.header ? new Composer(this.header) : null;
    this.#events = [].values();
    this.#ended = false;
    this.#first = true;
    this.#frames = 0;
  }

  // Reads the next piece: false at the end of the file. The decoder reads
  // the piece as its events are taken, so all must be taken before the
  // next call.
  #read() {
    const size = readSync(this.#fd, this.#piece, 0, PIECE, this.#position);

    if (size === 0) {
      this.#decoder.finish();
      this.#ended = true;
      return false;
    }
    this.#position += size;
    this.#events = this.#decoder.feed(this.#piece.subarray(0, size))
      [Symbol.iterator]();
    if (this.#composer === null && this.#decoder.header !== null) {
      this.#composer = new Composer(this.#decoder.header);
    }
    return true;
  }

  // Any other error, such as a file that cannot be opened or read, is
  // shown too: thrown, it would be lost in the extension host and leave
  // a blank tab.
  #fail(e) {
    this.error = e instanceof DtanError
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

// Adds the cells a run is assigned to (DEC-4): one for each block, or for
// each character of a text.
function touch(indices, { columns }, { type, x, y, blocks, text }) {
  const count = type === 'textRun' ? [...text].length : blocks.length;

  for (let i = 0; i < count; ++i) {
    indices.push(y * columns + x + i);
  }
}
