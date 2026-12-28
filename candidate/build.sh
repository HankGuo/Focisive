#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
case "$#:${1:-}" in 0:|1:--digest) ;; *) echo "usage: bash candidate/build.sh [--digest]" >&2; exit 2;; esac
test "$(uname -m)" == arm64 || { echo "Focisive currently targets Apple Silicon." >&2; exit 2; }
version="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' src/Info.plist)"
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Invalid bundle version" >&2; exit 2; }
brand_mode="${FOCISIVE_BRAND_ASSETS:-auto}"
case "$brand_mode" in auto|neutral|local) ;; *) echo "Invalid FOCISIVE_BRAND_ASSETS" >&2; exit 2;; esac
local_marks=local-provider-marks
partner_names=(codex agy kimi mcode claude codebuddy)
if [[ "$brand_mode" = auto ]]; then
  if [[ -d "$local_marks" ]]; then brand_mode=local; else brand_mode=neutral; fi
fi
if [[ "$brand_mode" = local ]]; then
  test -f "$local_marks/provider-marks.css" && test ! -L "$local_marks/provider-marks.css"
  for name in "${partner_names[@]}"; do
    test -f "$local_marks/$name.png" && test ! -L "$local_marks/$name.png" || { echo "Local provider artwork incomplete: $name" >&2; exit 2; }
  done
fi
source_digest() {
  {
    printf '%s\0' build.sh src/*.swift src/*.js src/*.css src/index.html src/quota.py src/Info.plist src/marks/*.png ../assets/Focisive.icns
    if [[ "$brand_mode" = local ]]; then
      printf '%s\0' "$local_marks/provider-marks.css"
      for name in "${partner_names[@]}"; do printf '%s\0' "$local_marks/$name.png"; done
    fi
  } | /usr/bin/xargs -0 /usr/bin/shasum -a 256 | LC_ALL=C sort | /usr/bin/shasum -a 256 | awk '{print $1}'
}
before="$(source_digest)"
if [[ "${1:-}" == --digest ]]; then printf "%s\n" "$before"; exit 0; fi
mkdir -p ../build
# Build a complete bundle in a private scratch dir before replacing our local build.
tmp=$(mktemp -d "$PWD/../build/.focisive_XXXXXX")
trap 'rm -rf "$tmp"' EXIT
app="$tmp/Focisive.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources/marks"
swiftc -O -swift-version 5 -target arm64-apple-macosx13.0 src/*.swift -o "$app/Contents/MacOS/Focisive"
cp src/marks/*.png "$app/Contents/Resources/marks/"
cp src/Info.plist "$app/Contents/"
cp ../assets/Focisive.icns "$app/Contents/Resources/Focisive.icns"
cp src/chat.js src/view.js src/index.html src/*.css src/quota.py "$app/Contents/Resources/"
if [[ "$brand_mode" = local ]]; then
  for name in "${partner_names[@]}"; do cp "$local_marks/$name.png" "$app/Contents/Resources/marks/$name.png"; done
  cp "$local_marks/provider-marks.css" "$app/Contents/Resources/provider-marks.css"
fi
# Include other source-owned bridge JS modules if added in later releases.
for script in src/*.js; do cp "$script" "$app/Contents/Resources/"; done
plutil -lint "$app/Contents/Info.plist"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
# Prevent a mixed package if another editor changed source during compilation.
[[ "$before" = "$(source_digest)" ]] || { echo 'Source changed during build. Candidate was not replaced.' >&2; exit 2; }
{
  echo "source-digest=$before"
  echo "version=$version"
  echo "build=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' src/Info.plist)"
  echo "macOS=$(sw_vers -productVersion)"
  echo "arch=$(uname -m)"
  echo "provider-marks=$brand_mode"
  echo "binary-sha256=$(/usr/bin/shasum -a 256 "$app/Contents/MacOS/Focisive" | awk '{print $1}')"
  swiftc --version
  if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    echo "git-commit=$(git rev-parse HEAD)"
    if [[ -n "$(git status --porcelain)" ]]; then echo "git-working-tree=modified"; else echo "git-working-tree=clean"; fi
  fi
} >"$tmp/build-info.txt"
target="$PWD/../build/Focisive-$version.app"
# Only replace the generated app in this project's build folder; never install or touch old app.
if [[ -e "$target" ]]; then
  test -d "$target" && test ! -L "$target" && test "$(plutil -extract CFBundleIdentifier raw -o - "$target/Contents/Info.plist")" == org.focisive.app && test "$(plutil -extract CFBundleShortVersionString raw -o - "$target/Contents/Info.plist")" = "$version"
  mv "$target" "$tmp/previous.app"
fi
if ! mv "$app" "$target"; then
  [[ ! -d "$tmp/previous.app" ]] || mv "$tmp/previous.app" "$target"
  exit 2
fi
mv "$tmp/build-info.txt" "$PWD/../build/Focisive-$version.build-info.txt"
du -sh "$target"
printf '%s\n' "$target"
