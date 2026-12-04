# SPDX-License-Identifier: MIT OR Apache-2.0
# Copyright (c) 2026 Pawel Pajor

# The only place where Node, npm and clang run. See ./dev.
#
# dots-codec js needs an LLVM recent enough to enable bulk memory for
# wasm32 by default: older ones call memcpy, which the freestanding
# build does not have.

FROM node:22-alpine3.22

RUN apk add --no-cache bash clang20 git lld20

ENV CLANG=clang-20

WORKDIR /work
