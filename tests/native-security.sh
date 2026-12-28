#!/bin/bash
# Real macOS seatbelt regression (host sandbox must allow nested sandbox-exec).
# No provider CLI, actual account state, or external network is touched.
set -eu
umask 077
cd "$(dirname "$0")/.."
fixture=$(mktemp -d "${TMPDIR:-/tmp}/focisive-native-security.XXXXXX")
trap 'rm -rf "$fixture"' EXIT
cp tests/native-security.swift "$fixture/main.swift"
/usr/bin/swiftc -swift-version 5 candidate/src/Runner.swift candidate/src/SessionAdapter.swift candidate/src/Local.swift "$fixture/main.swift" -o "$fixture/test"
mkdir "$fixture/data"
"$fixture/test" "$fixture/data"
/usr/bin/python3 -B -c '
import runpy
q=runpy.run_path("candidate/src/quota.py")
source={"OPENAI_API_KEY":"fake-own","ANTHROPIC_API_KEY":"fake-other","SECRET":"fake","HOME":"/fixture","PATH":"/usr/bin"}
e=q["child_environment"]("codex",source)
assert e == {"OPENAI_API_KEY":"fake-own","HOME":"/fixture","PATH":"/usr/bin"}
assert q["exit_classification"](b"operation not permitted")=="permission"
assert q["exit_classification"](b"Trust this folder?")=="trust"
assert q["exit_classification"](b"not logged in")=="account"
assert q["exit_classification"](b"Please sign in to view account usage. Launch the CLI without arguments to sign in.")=="account"
assert q["exit_classification"](b"abrupt non-secret exit")=="ended"
assert q["exit_classification"](b"EPERM: operation not permitted, open /fixture/.minimax/v2/migration/migration.lock")=="migration"
import tempfile,pathlib
with tempfile.TemporaryDirectory() as h:
    conf=pathlib.Path(h)/".codex"
    conf.mkdir()
    file=conf/"config.toml"
    assert q["default_codex_provider"](h,{})
    file.write_text("model_provider = \"openai\"\n")
    assert q["default_codex_provider"](h,{})
    file.write_text("model_provider = \"custom\"\n")
    assert not q["default_codex_provider"](h,{})
    file.write_text("profile = \"personal-custom\"\n")
    assert not q["default_codex_provider"](h,{})
    file.write_text("model_provider = \"openai\"\n")
    assert not q["default_codex_provider"](h,{"OPENAI_BASE_URL":"https://example.invalid"})
print("PASS quota subprocess environment, error classification, provider guard, 12 checks")
'
