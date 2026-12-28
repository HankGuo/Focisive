#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
swift assets/GenerateIcons.swift "$PWD"
iconutil -c icns assets/Focisive.iconset -o assets/Focisive.icns
# Keep old test runner's generic fixture icon path; the icon itself is new.
cp assets/Focisive.icns src/Desk.icns
