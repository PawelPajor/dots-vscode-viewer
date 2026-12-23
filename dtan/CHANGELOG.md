<!--
SPDX-License-Identifier: MIT OR Apache-2.0
Copyright (c) 2026 Pawel Pajor
-->

# Changelog

## 0.3.2 (2026-12-23)

- A stream that is not well-formed plays every frame before its error.
  Some of the last ones, or all in a short stream, were left out.
- A text that starts with U+FEFF keeps it, so the characters after it
  are drawn in their own cells.
- Decodes with dots-codec, its JS port `js/dtan`, at `0.3.2`
  (`2695cf6944dd229ed8dc3a07ec17498ffa10f429`), which gives a stream
  event by event, not frame by frame.

## 0.3.0 (2026-12-18)

- Renamed from DOTS Viewer (`dots-viewer`) to DTAN Viewer
  (`dtan-viewer`): it opens `.dtan` files, DOTS annotated, the
  successor of the 0.2 format. `.dots` files now have their own
  extension, DOTS Viewer.
- Plays streams of the DTAN 0.3 specification: the header has no
  flags, and every frame has a text layer.
- The setting is now `dtanViewer.maxCells`.
- Decodes with dots-codec, its JS port `js/dtan`, at `0.3.0`
  (`fee1dbcc8545f1965a7528cce88659c81b884d67`).

## 0.1.0 (2026-12-05)

- Opens `.dots` files as pictures, played frame by frame in a loop.
- Reads frames from the file one at a time, as they are played, and
  draws only the cells a frame changes.
- Plays a stream with a frame rate of 0 at 15 frames a second.
- Toolbar: Pause / Play, Rewind, FPS (1 to 120), Zoom Out / Zoom In.
  The stream's header shows when hovering over the toolbar.
- Draws dots and text in the colours of the current theme, and follows
  a change of theme.
- Draws blocks, ASCII and Braille patterns from its own glyph atlas;
  any other character as `?`.
- A grid larger than the `dotsViewer.maxCells` setting (default
  131072 cells, 512 x 256) waits for Show Anyway; a picture too large
  to draw says so. A file that cannot be read shows why.
- A stream that is not well-formed plays up to its error, then stops
  and shows the error's code and offset.
- Decodes with dots-codec, its JS port, at
  `b6facf55eb0f18eee4aeb35ef13b1b8df32ca0f4`.
