#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
case "${1:-static}" in
  static)
    echo "STATIC ONLY — no test prompt, no CLI/provider call"
    bash_count=0
    for f in assets/*.sh candidate/build.sh tests/*.sh; do bash -n "$f"; bash_count=$((bash_count+1)); done
    echo "PASS $bash_count shell syntax checks"
    js_count=0
    for f in candidate/src/*.js tests/*.js tests/*.cjs; do node --check "$f"; js_count=$((js_count+1)); done
    echo "PASS $js_count JavaScript syntax checks"
    /usr/bin/python3 -IB -c 'import ast,pathlib; paths=list(pathlib.Path("tests").glob("*.py"))+list(pathlib.Path("candidate/src").glob("*.py")); [ast.parse(p.read_text(),filename=str(p)) for p in paths]; print("PASS",len(paths),"Python syntax checks")'
    plutil -lint candidate/src/Info.plist
    if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then git diff --check; fi
    ;;
  parser)
    echo "DETERMINISTIC PARSER + FIXTURE PTY TESTS — never real accounts/models"
    /usr/bin/python3 -IB tests/quota.py
    ;;
  policy)
    echo "PURE PRODUCTION POLICY TESTS — no native bridge, provider or inference"
    node --test tests/core-policy.test.cjs tests/mail-receipt.test.cjs
    ;;
  session)
    echo "DETERMINISTIC NATIVE SESSION CONTRACT — no model or provider invocation"
    bash tests/session-adapter.sh
    ;;
  security)
    echo "REAL MACOS SANDBOX POLICY — actual local system boundary; no model"
    bash tests/native-security.sh
    ;;
  lifecycle)
    echo "ACTUAL LOCAL PROCESS/STORAGE LIFECYCLE — no model"
    bash tests/native-lifecycle.sh
    ;;
  local-ui)
    echo "REAL LOCAL WKWebView AND SWIFT UI — no inference requests"
    bash tests/focus-ui-native.sh
    ;;
  history)
    echo "REAL LOCAL NATIVE HISTORY/PERFORMANCE — synthetic state, no inference"
    bash tests/history-native.sh
    ;;
  logic)
    echo "0.1.4 dispatch contract — simulated bridge. Historical 0.1.0 expectations: legacy-logic"
    node --test tests/dispatch-matrix.test.cjs
    ;;
  legacy-logic)
    echo "0.1.0 compatibility diagnostic — incompatible implicit permissions. See tests/core-policy-contract.md"
    PROBE=1 WORKSPACE=1 CHAT_PATH=candidate/src/chat.js node --test tests/chat.test.cjs
    ;;
  fixtures)
    echo "ISOLATED DISCOVERY AND RESOURCE REGRESSION — synthetic processes, NOT real provider acceptance"
    bash tests/discovery.sh
    bash tests/resources.sh
    ;;
  build)
    bash candidate/build.sh
    bash tests/check.sh verify
    ;;
  verify)
    version="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' candidate/src/Info.plist)"
    app="${2:-build/Focisive-$version.app}"
    [ -d "$app/Contents/Resources" ] || { echo "Candidate does not exist: $app" >&2; exit 2; }
    info="$app/Contents/Info.plist"
    plutil -lint "$info"
    [ "$(plutil -extract CFBundleIdentifier raw -o - "$info")" = org.focisive.app ]
    [ "$(plutil -extract CFBundleShortVersionString raw -o - "$info")" = "$version" ]
    [ "$(plutil -extract CFBundleVersion raw -o - "$info")" = "$(plutil -extract CFBundleVersion raw -o - candidate/src/Info.plist)" ]
    /usr/bin/file "$app/Contents/MacOS/Focisive" | grep -q 'arm64'
    /usr/bin/codesign --verify --strict "$app"
    cmp candidate/src/Info.plist "$info"
    for f in candidate/src/*.js candidate/src/index.html candidate/src/style.css candidate/src/quota.py; do cmp "$f" "$app/Contents/Resources/${f##*/}"; done
    for f in candidate/src/*.css; do [[ "${f##*/}" == provider-marks.css ]] || cmp "$f" "$app/Contents/Resources/${f##*/}"; done
    cmp assets/Focisive.icns "$app/Contents/Resources/Focisive.icns"
    if cmp -s candidate/src/provider-marks.css "$app/Contents/Resources/provider-marks.css"; then
      marks=candidate/src/marks; echo "Provider artwork: tracked provider identifiers"
    elif cmp -s candidate/local-provider-marks/provider-marks.css "$app/Contents/Resources/provider-marks.css"; then
      marks=candidate/local-provider-marks; echo "Provider artwork: owner-local overlay"
    else echo "Provider artwork CSS mismatch or missing" >&2; exit 2; fi
    for name in codex agy kimi mcode claude codebuddy; do cmp "$marks/$name.png" "$app/Contents/Resources/marks/$name.png"; done
    actual_brand=tracked; [[ "$marks" == candidate/src/marks ]] || actual_brand=local
    build_info="build/Focisive-$version.build-info.txt"
    # Compare against the recorded versioned build only when present; a
    # signature/resource check is otherwise explicitly not a source-to-binary proof.
    if [[ -f "$build_info" ]]; then
      expected_source="$(sed -n 's/^source-digest=//p' "$build_info")"
      expected_binary="$(sed -n 's/^binary-sha256=//p' "$build_info")"
      actual_source="$(FOCISIVE_BRAND_ASSETS="$actual_brand" bash candidate/build.sh --digest)"
      actual_binary="$(/usr/bin/shasum -a 256 "$app/Contents/MacOS/Focisive" | awk '{print $1}')"
      [[ -n "$expected_source" && "$expected_source" == "$actual_source" ]] || { echo 'FAIL build source digest differs; rebuild or verify matched checkout' >&2; exit 2; }
      [[ -n "$expected_binary" && "$expected_binary" == "$actual_binary" ]] || { echo 'FAIL executable hash does not match versioned build receipt' >&2; exit 2; }
      echo "PASS build source digest and executable hash match local build receipt"
    else
      echo "NOTICE no local build receipt; verifying signature/resources only, not exact source fingerprint"
    fi
    echo "PASS signed arm64 bundle metadata/resources; no external provider evidence"
    ;;
  real)
    shift
    bash tests/real-acceptance.sh "$@"
    ;;
  *)
    echo "usage: bash tests/check.sh [static|parser|policy|session|security|lifecycle|local-ui|history|logic|legacy-logic|fixtures|build|verify [candidate.app]|real [--quota-only|--codex-quota-only|--agy|--agy-files|--kimi-oauth|--codex|--codex-agy|--agy-codex-native|--agy-codex-independent|--configured-single <agent>|--configured-pair <lead> <partner>|--configured-independent <survivor> <cancel-target>]]" >&2
    exit 2
    ;;
esac
