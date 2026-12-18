#!/bin/sh
# SPDX-License-Identifier: MIT OR Apache-2.0
# Copyright (c) 2026 Pawel Pajor

# Runs in the container (./dev vendor <ext>). Builds dots-codec js/<ext>
# at a ref, runs its tests, and replaces <ext>/vendor/<ext>-codec/ with
# the result.

set -eu

ext=$1
ref=$2
codec=$(mktemp -d)
target=/work/$ext/vendor/$ext-codec

git clone --quiet https://github.com/PawelPajor/dots-codec.git "$codec"
git -C "$codec" checkout --quiet "$ref"
git -C "$codec" submodule --quiet update --init

cd "$codec/js/$ext"
./build.sh
npm ci --no-fund --no-audit
node --test

rm -rf "$target"
mkdir -p "$target"
cp src/index.js src/wasm.js "$target/"
cp "$codec/LICENSE-MIT" "$codec/LICENSE-APACHE" "$target/"
git -C "$codec" rev-parse HEAD > "$target/VERSION"

echo "$ext/vendor/$ext-codec: dots-codec $(cat "$target/VERSION")"
