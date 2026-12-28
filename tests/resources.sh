#!/bin/bash
set -eu
umask 077
cd "$(dirname "$0")/.."
mkdir -p .work evidence/direct
dir=$(mktemp -d "$PWD/.work/lifecycle_XXXXXX")
echo "$dir" > .work/lifecycle-last
mkdir -p "$dir/tmp"
swiftc -swift-version 5 candidate/src/Local.swift candidate/src/Runner.swift candidate/src/SessionAdapter.swift tests/resources.swift -o "$dir/check"
env -i PATH=/usr/bin:/bin HOME="$dir" CFFIXED_USER_HOME="$dir" TMPDIR="$dir/tmp/" /usr/bin/time -l "$dir/check" >"$dir/check.log" 2>"$dir/stats.log" || { cat "$dir/check.log"; head -10 "$dir/stats.log";exit 1; }
{ cat "$dir/check.log";grep -E 'real |resident|peak memory' "$dir/stats.log"; } |tee evidence/direct/resources.log
