#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
umask 077
mkdir -p .work evidence
dir=$(mktemp -d "$PWD/.work/discovery_XXXXXX")
swiftc -swift-version 5 candidate/src/Local.swift candidate/src/Runner.swift candidate/src/SessionAdapter.swift tests/discovery.swift -o "$dir/run"
env CFFIXED_USER_HOME="$dir" HOME="$dir" ZDOTDIR="$dir" "$dir/run" > "$dir/log"
env PATH=/usr/bin:/bin "$dir/run" --local >> "$dir/log"
cat "$dir/log"
cp "$dir/log" evidence/discovery.txt
