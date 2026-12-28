#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
umask 077
mkdir -p .work evidence
dir=$(mktemp -d "$PWD/.work/discovery_XXXXXX")
swiftc -swift-version 5 candidate/src/Local.swift candidate/src/Runner.swift candidate/src/SessionAdapter.swift tests/discovery.swift -o "$dir/run"
env CFFIXED_USER_HOME="$dir" HOME="$dir" ZDOTDIR="$dir" "$dir/run" > "$dir/log"
mkdir "$dir/empty"
# Test the discovery entry point with an isolated login home. Preserve
# installed command directories without executing the user's login scripts.
env -i HOME="$dir/empty" CFFIXED_USER_HOME="$dir/empty" ZDOTDIR="$dir/empty" PATH="$PATH" "$dir/run" --local >> "$dir/log"
cat "$dir/log"
cp "$dir/log" evidence/discovery.txt
