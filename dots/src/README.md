<!--
SPDX-License-Identifier: MIT OR Apache-2.0
Copyright (c) 2026 Pawel Pajor
-->

# DOTS Viewer: notes for development

What the extension does in detail, and how to build it. For what it
is and how to use it, see the [README](../README.md).

## How it shows a stream

- Dots are drawn in the colours of the current theme, and follow a
  change of theme.
- Blocks are drawn as their dots, from the Braille half of the glyph
  atlas.
- A stream with a frame rate of 0 is played at 15 frames a second.
- Frames are read from the file one at a time, as they are played, and
  only the cells a frame changes are drawn again.
- Playback stops while the tab is hidden, and starts again from the
  first frame when it is shown.
- A stream that is not well-formed plays up to its error, then stops
  and shows the error the specification gives: its code and offset.
- A grid above `dotsViewer.maxCells` waits for **Show Anyway**. A
  picture too large to draw at the current zoom shows an error instead
  of staying blank.

## Limits

- Files only: the extension reads them from the disk of the machine
  VS Code runs its extensions on. Virtual file systems and VS Code for
  the Web are not supported.
- Values above 2^53 - 1, such as a frame rate of 2^64 - 1, fail with
  `UNSUPPORTED_BY_JS`, a limit of the JS port of the codec.

## Build from source

The tools that build the extension (Node, npm, clang) run in Docker:
the machine needs only [Docker](https://www.docker.com) and git. Every
command below runs from the root of the repository, not from `dots/`.

Build the extension into `dots/dist/`:

```sh
./dev build dots
```

Build the installable file, `dots/dots-viewer-0.3.0.vsix`:

```sh
./dev package dots
```

Install it in VS Code, replacing an installed copy:

```sh
code --install-extension dots/dots-viewer-0.3.0.vsix --force
```

Then, in VS Code, run **Developer: Reload Window** from the Command
Palette (`Cmd+Shift+P` on macOS, `Ctrl+Shift+P` elsewhere), so that the
new copy runs.

Try it without installing, in a separate VS Code window:

```sh
./dev build dots
code --extensionDevelopmentPath="$PWD/dots" path/to/a/stream.dots
```

The decoder is [dots-codec](https://github.com/PawelPajor/dots-codec),
its JS port `js/dots`, built and copied into `vendor/dots-codec/`;
`VERSION` there names the commit. To replace it with the codec at
`main`, after running the codec's own tests:

```sh
./dev vendor dots main
```

Dependencies are kept in a Docker volume, `dots-viewer-node-modules`,
not in the working tree. To open a shell in the build container:

```sh
./dev shell dots
```
