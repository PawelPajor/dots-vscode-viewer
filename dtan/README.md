<!--
SPDX-License-Identifier: MIT OR Apache-2.0
Copyright (c) 2026 Pawel Pajor
-->

# DTAN Viewer

[![CI](https://github.com/PawelPajor/dots-vscode-viewer/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/PawelPajor/dots-vscode-viewer/actions/workflows/ci.yml)

Shows [DTAN](https://github.com/PawelPajor/dots-stream) (dots
annotated) files (`.dtan`) as pictures with their text, and plays them
frame by frame. For `.dots` files, see
[DOTS Viewer](https://github.com/PawelPajor/dots-vscode-viewer/tree/main/dots).

## Use

Open a `.dtan` file. It plays at once, in a loop, in the colours of
your theme.

The toolbar above the picture:

- **Pause / Play**
- **Rewind**: back to the first frame.
- **FPS**: frames a second, from 1 to 120. Type a number and press
  Enter.
- **Zoom Out / Zoom In**

Hover over the toolbar to see the file's grid size and frame rate.

If a file is damaged, it plays up to the damage, then stops and says
what is wrong.

## Settings

- **DTAN Viewer: Max Cells** (`dtanViewer.maxCells`, default 131072,
  that is 512 x 256): a larger picture asks before it is shown.

## Limits

Opens files on your disk only. VS Code for the Web is not supported.

## Licence

MIT or Apache-2.0, at your option. The toolbar icons are Codicons, by
Microsoft, under CC BY 4.0: see
[ThirdPartyNotices.txt](ThirdPartyNotices.txt).

Building from source: see [src/README.md](src/README.md).

---

<a href="https://github.com/PawelPajor/dots-stream/blob/main/logo/README.md">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PawelPajor/dots-stream/main/logo/dots-logo-dark.png">
    <img alt="Logo" src="https://raw.githubusercontent.com/PawelPajor/dots-stream/main/logo/dots-logo-light.png" width="105">
  </picture>
</a>
