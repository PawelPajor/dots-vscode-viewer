#!/bin/sh
# SPDX-License-Identifier: MIT OR Apache-2.0
# Copyright (c) 2026 Pawel Pajor

# Runs in the container (./dev vendor). Builds dots-codec js at a ref,
# runs its tests, and replaces vendor/dots-codec/ with the result.

set -eu

ref=$1
codec=$(mktemp -d)
target=/work/vendor/dots-codec

git clone --quiet https://github.com/PawelPajor/dots-codec.git "$codec"
git -C "$codec" checkout --quiet "$ref"
git -C "$codec" submodule --quiet update --init

cd "$codec/js"
./build.sh
npm ci --no-fund --no-audit
node --test

rm -rf "$target"
mkdir -p "$target"
cp src/index.js src/wasm.js "$target/"
cp ../LICENSE-MIT ../LICENSE-APACHE "$target/"
git -C "$codec" rev-parse HEAD > "$target/VERSION"

echo "vendor/dots-codec: dots-codec $(cat "$target/VERSION")"
