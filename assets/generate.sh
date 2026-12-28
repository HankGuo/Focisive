#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
swift assets/GenerateIcons.swift "$PWD"
iconutil -c icns assets/Focisive.iconset -o assets/Focisive.icns
cp assets/Focisive.icns src/Desk.icns
# Keep the sidebar and onboarding mark in sync with the Dock icon.
node <<'JS'
const fs=require('node:fs')
const file='candidate/src/index.html'
const html=fs.readFileSync(file,'utf8')
const svg=fs.readFileSync('assets/Focisive.svg','utf8').trim().replace(/>\s+</g,'><')
const match=/<svg [^>]*id="brandMark"[^>]*>.*?<\/svg>/s
if(!match.test(html))throw Error('Missing app brandMark')
fs.writeFileSync(file,html.replace(match,svg.replace('<svg ','<svg width="28" height="28" id="brandMark" ')))
JS
