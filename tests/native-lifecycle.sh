#!/bin/bash
# Native host process/HistoryStore integration and pure error parser; no CLI
# provider is launched, no actual model or account balance is queried.
set -eu
umask 077
cd "$(dirname "$0")/.."
fixture=$(mktemp -d "${TMPDIR:-/tmp}/focisive-native-lifecycle.XXXXXX")
trap 'rm -rf "$fixture"' EXIT
cp tests/native-lifecycle.swift "$fixture/main.swift"
/usr/bin/swiftc -swift-version 5 -D TESTING candidate/src/Runner.swift candidate/src/SessionAdapter.swift candidate/src/Local.swift candidate/src/HistoryStore.swift "$fixture/main.swift" -o "$fixture/test"
mkdir "$fixture/data"
"$fixture/test" "$fixture/data"
