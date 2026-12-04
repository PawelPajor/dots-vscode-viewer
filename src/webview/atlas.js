// SPDX-License-Identifier: MIT OR Apache-2.0
// Copyright (c) 2026 Pawel Pajor

// Where a cell's glyph is in img/ascii-braille-atlas.png: 32 x 16
// cells of 32 x 64 pixels. Left half: Braille pattern U+2800 + i at
// column i % 16, row i >> 4. Right half: ASCII c at column 16 + c % 16,
// row c >> 4 (printable 0x20 to 0x7E only).

export const CELL_WIDTH = 32;
export const CELL_HEIGHT = 64;
export const COLUMNS = 32;
export const ROWS = 16;

const BRAILLE = 0x2800;
const QUESTION_MARK = 0x3f;

function at(column, row) {
  return { column, row };
}

// The cell of the atlas (column, row) holding the glyph of a cell of
// the surface, given as a code point: its character, or the Braille
// pattern of its block. A code point with no glyph is drawn as '?'.
export function glyph(point) {
  if (point >= BRAILLE && point <= BRAILLE + 0xff) {
    const i = point - BRAILLE;

    return at(i % 16, i >> 4);
  }

  const c = point >= 0x20 && point <= 0x7e ? point : QUESTION_MARK;

  return at(16 + (c % 16), c >> 4);
}
