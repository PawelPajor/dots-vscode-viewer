<!--
SPDX-License-Identifier: MIT OR Apache-2.0
Copyright (c) 2026 Pawel Pajor
-->

# DOTS Viewer

Shows [DOTS](https://github.com/PawelPajor/dots-stream) files (`.dots`)
as pictures, and plays them frame by frame.

## Use

Open a `.dots` file. It plays at once, in a loop, in the colours of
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

- **DOTS Viewer: Max Cells** (`dotsViewer.maxCells`, default 131072,
  that is 512 x 256): a larger picture asks before it is shown.

## Limits

Opens files on your disk only. VS Code for the Web is not supported.

## Licence

MIT or Apache-2.0, at your option. The toolbar icons are Codicons, by
Microsoft, under CC BY 4.0: see
[ThirdPartyNotices.txt](ThirdPartyNotices.txt).

Building from source: see [src/README.md](src/README.md).
