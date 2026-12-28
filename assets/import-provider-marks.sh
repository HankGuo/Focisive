#!/bin/bash
# Import only six owner-supplied provider image files; do not fetch firmware,
# account state, private chats, credentials or images from external sites.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
[[ $# = 1 ]] || { echo 'usage: bash assets/import-provider-marks.sh /path/to/owner/marks' >&2;exit 2; }
source_dir="$(cd "$1" && pwd -P)"
dest="$PWD/candidate/local-provider-marks"
[[ ! -L "$dest" ]] || { echo 'Refusing a symlinked local asset directory.' >&2;exit 2; }
# Validate the full roster before updating the destination.
ids=(codex agy kimi mcode claude codebuddy)
for id in "${ids[@]}";do
  f="$source_dir/$id.png"
  [[ -f "$f" ]] || { echo "Missing owner-supplied $id.png" >&2;exit 2; }
  file -b "$f" | grep -q '^PNG image data' || { echo "Not a valid PNG file: $id.png" >&2;exit 2; }
  size="$(/usr/bin/sips -g pixelWidth -g pixelHeight "$f")"
  width="$(awk '/pixelWidth:/{print $2}' <<<"$size")";height="$(awk '/pixelHeight:/{print $2}' <<<"$size")"
  [[ "$width" =~ ^[0-9]+$ && "$height" =~ ^[0-9]+$ ]] && (( width==height && width>=128 && width<=2048 )) || { echo "Expected a square provider icon (128–2048 px): $id.png" >&2;exit 2; }
done
mkdir -p "$dest"
for id in "${ids[@]}";do
  [[ ! -L "$dest/$id.png" ]] || { echo "Refusing symlinked $id.png" >&2;exit 2; }
  cp "$source_dir/$id.png" "$dest/$id.png"
done
[[ ! -L "$dest/provider-marks.css" ]] || { echo 'Refusing symlinked provider-marks.css' >&2;exit 2; }
cp assets/provider-marks.local.css "$dest/provider-marks.css"
(
 cd "$dest"
 /usr/bin/shasum -a 256 "${ids[@]/%/.png}" provider-marks.css
) > "$dest/SHA256SUMS.txt"
printf 'Imported six owner-supplied provider icons into the private ignored local-assets folder.\n'
printf 'No public redistribution permission is inferred; the tracked provider identifiers remain unchanged.\n'
