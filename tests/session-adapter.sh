#!/bin/bash
# Deterministic provider-envelope, scope, and exact argument verification.
# No provider calls, account data or real CLI launches.
set -eu
umask 077
cd "$(dirname "$0")/.."
fixture=$(mktemp -d "${TMPDIR:-/tmp}/focisive-session-adapter.XXXXXX")
trap 'rm -rf "$fixture"' EXIT
cp tests/session-adapter.swift "$fixture/main.swift"
/usr/bin/swiftc -swift-version 5 candidate/src/SessionAdapter.swift "$fixture/main.swift" -o "$fixture/test"
mkdir "$fixture/data"
"$fixture/test" "$fixture/data"
