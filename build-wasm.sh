#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
target_dir="${CARGO_TARGET_DIR:-$PWD/rust/target}"
# Keep machine-specific paths out of the distributed module.
export RUSTFLAGS="${RUSTFLAGS:-} --remap-path-prefix=${CARGO_HOME:-$HOME/.cargo}=build/cargo --remap-path-prefix=${RUSTUP_HOME:-$HOME/.rustup}=rustup --remap-path-prefix=$PWD=build/oxilay"
cargo build --locked --manifest-path rust/Cargo.toml --target-dir "$target_dir" --target wasm32-unknown-unknown --release
mkdir -p assets/wasm
install -m 644 "$target_dir/wasm32-unknown-unknown/release/oxilay_core.wasm" assets/wasm/oxilay_core.wasm
