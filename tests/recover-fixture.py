"""Copy and validate actual *isolated QA* exhausted-state evidence.

Never reads production chat storage or provider credentials. A recorded zero
is valid only when the previous real native acceptance log attests the same
row/reset and zero native dispatches. The copied project is a new empty folder.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

MARKER = "只读。仅用于验证实际 Codex 当前套餐额度耗尽时的任务保存，不读取文件、不写文件、不转派：FOCISIVE_REAL_EXHAUSTED"


def read_small_file(path, limit):
    assert path.is_file() and not path.is_symlink() and path.stat().st_size <= limit, f"unsafe or oversized QA input: {path.name}"
    return path.read_bytes()


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def one_event(lines, prefix):
    matches = [json.loads(x[len(prefix):]) for x in lines if x.startswith(prefix)]
    assert len(matches) == 1, f"expected exactly one evidence event {prefix}"
    return matches[0]


def safe_qa_root(path):
    root = Path(path)
    assert not root.is_symlink()
    root = root.resolve(strict=True)
    base = (Path.cwd() / ".work").resolve(strict=True)
    assert root.is_dir() and root.parent == base and re.fullmatch(r"realAcceptance_[A-Za-z0-9]+", root.name), "recovery source must be an isolated direct .work/realAcceptance_* directory"
    assert (root / "dev-state").is_dir() and not (root / "dev-state").is_symlink(), "must be an isolated dev-state directory"
    return root


def source_info(source):
    root = safe_qa_root(source)
    raw_state = read_small_file(root / "dev-state" / "聊天记录.json", 128 * 1024)
    raw_log = read_small_file(root / "live.log", 128 * 1024)
    state = json.loads(raw_state)
    lines = raw_log.decode().splitlines()
    assert any(x.startswith("FINISH REAL_ACCEPTANCE real exhausted -> saved -> paused") for x in lines)
    assert not any(x.startswith(("FAIL ", "BLOCKED ", "REAL_DISPATCH ", "REAL_NATIVE_START ", "REAL_BUDGET_BLOCK")) for x in lines)
    result = one_event(lines, "EXHAUSTED_RESULT ")
    quotas = [json.loads(x[len("QUOTA "):]) for x in lines if x.startswith("QUOTA ")]
    codex = [x for x in quotas if x.get("who") == "codex"]
    assert len(codex) == 1 and codex[0].get("status") == "queried"
    assert result.get("account") == "actual ChatGPT subscription" and result["left"] == 0 and result["active"] == result["pending"] == 0
    reset = result["resetMs"]
    assert any(r.get("left") == 0 and r.get("reset") == reset for r in codex[0]["rows"]), "stored receipt must be backed by actual queried zero"
    assert state["active"] == "realqa" and not state.get("apiBilling")
    assert set(state.get("members", [])) == {"codex", "agy", "kimi", "mcode", "claude", "codebuddy"}
    chats = state["chats"]
    chat = next(c for c in chats if c["id"] == "realqa")
    assert chat["lead"] == "codex" and chat.get("draft") == "" and len(chat["rows"]) == 2
    assert all(c is chat or (c.get("lead") == "agy" and not c["rows"] and c.get("draft", "") == "只读，仅检查 Antigravity 输入入口是否可用，不发送。") for c in chats), "unrecognized chat history/draft, refusal"
    assert all(c.get("project") == str(root / "project") and not c.get("attachment") and not c.get("recipients") for c in chats)
    assert (root / "project").is_dir() and not (root / "project").is_symlink() and not any((root / "project").iterdir()), "must be an empty synthetic project"
    users = [x for x in chat["rows"] if x.get("kind") == "user" and x.get("by") == "me"]
    holds = [x for x in chat["rows"] if x.get("kind") == "start" and x.get("id") == result["pausedRowId"]]
    assert len(users) == len(holds) == 1
    user, hold = users[0], holds[0]
    assert user["body"] == MARKER and user["turn"] == hold["turn"]
    route = user["route"]
    assert route.get("authVersion") == 2 and route.get("writable") is False and route.get("shareRound") is False and not route.get("targets") and not route.get("allowed") and not route.get("attachment") and not route.get("apiConsent"), "historical single-chat grant must be strictly read-only and no implicit recipient"
    assert hold["state"] == "paused" and hold["reason"] == "quota" and hold["by"] == "codex" and hold["launched"] is False and "started" not in hold and hold["quotaReset"] == reset
    observation = hold["quotaObservedAt"]
    durable = [x for x in state.get("quotaBlocks", []) if x.get("agent") == "codex" and x.get("scope") == "*" and x.get("kind") == "zero" and x.get("reset") == reset and x.get("observedAt") == observation]
    assert len(durable) == 1
    assert len(state.get("libraries", [])) == 1 and state["libraries"][0] == {"path": str(root / "project"), "text": ""}
    original = {"source": str(root.relative_to(Path.cwd())), "stateSHA256": digest(raw_state), "logSHA256": digest(raw_log),
                "userRowId": user["id"], "pausedRowId": hold["id"], "turn": user["turn"], "body": MARKER,
                "resetMs": reset, "observedAt": observation, "route": route}
    return state, original


def prepare(source, destination):
    state, original = source_info(source)
    target = safe_qa_root(destination)
    assert (target / "project").is_dir() and not (target / "project").is_symlink() and not any((target / "project").iterdir())
    assert not (target / "dev-state" / "聊天记录.json").exists()
    # Only the synthetic project's path is rebased. Preserve the original task,
    # turn, row IDs, placeholder, negative hold, route and receipt provenance.
    for c in state["chats"]:
        c["project"] = str(target / "project")
    state["libraries"][0]["path"] = str(target / "project")
    (target / "dev-state" / "聊天记录.json").write_text(json.dumps(state, ensure_ascii=False))
    (target / "recovery-source.json").write_text(json.dumps(original, ensure_ascii=False, indent=2))
    print(json.dumps({k: original[k] for k in ("userRowId", "pausedRowId", "turn", "body", "resetMs", "observedAt")}, ensure_ascii=False))


def verify(destination):
    target = safe_qa_root(destination)
    original = json.loads(read_small_file(target / "recovery-source.json", 64 * 1024))
    _, validated = source_info(original["source"])
    assert original == validated, "historical QA state/log changed, cannot assert same-task provenance"
    state = json.loads(read_small_file(target / "dev-state" / "聊天记录.json", 128 * 1024))
    lines = read_small_file(target / "live.log", 128 * 1024).decode().splitlines()
    receipt = one_event(lines, "RECOVERY_RESULT ")
    chat = next(c for c in state["chats"] if c["id"] == "realqa")
    assert chat["project"] == str(target / "project")
    assert len([r for r in chat["rows"] if r.get("kind") == "user"]) == 1
    user = next(r for r in chat["rows"] if r.get("id") == original["userRowId"])
    assert user["body"] == original["body"] and user["turn"] == original["turn"] and not user["route"].get("targets") and not user["route"].get("allowed") and user["route"].get("writable") is False
    old = next(r for r in chat["rows"] if r.get("id") == original["pausedRowId"])
    reply = next(r for r in chat["rows"] if r.get("id") == receipt["replyRowId"])
    assert receipt["originalRowId"] == old["id"] and receipt["turn"] == user["turn"] == reply["turn"]
    assert reply.get("by") == "codex" and reply.get("state") == "ok" and reply.get("kind") == "reply" and isinstance(reply.get("started"), (int, float)) and reply.get("launched") is True and reply.get("readOnly") is True
    assert reply.get("body", "").strip() and (old["id"] == reply["id"] or old.get("obsolete") is True), "original checkpoint must be resolved or preserved as the obsolete predecessor"
    assert not any(r for r in chat["rows"] if r.get("turn") != user["turn"] or r.get("kind") in ("help", "delegation") or (r.get("state") in ("paused", "busy", "queued", "waiting") and not r.get("obsolete")))
    assert not any(h.get("agent") == "codex" and h.get("kind") == "zero" for h in state.get("quotaBlocks", [])), "actual fresh positive quota did not clear hold"
    dispatch = [x.split() for x in lines if x.startswith("REAL_DISPATCH ")]
    starts = [x.split() for x in lines if x.startswith("REAL_NATIVE_START ")]
    exits = [x.split() for x in lines if x.startswith("REAL_NATIVE_EXIT ")]
    assert len(dispatch) == len(starts) == len(exits) == 1, "one actual dispatch/start/exit required"
    assert dispatch[0][1] == starts[0][1] == exits[0][1] == "codex" and dispatch[0][2] == starts[0][2] == exits[0][2] and starts[0][3] == exits[0][3] and exits[0][4:6] == ["0", "ok"]
    assert not any((target / "project").iterdir()), "read-only recovery changed synthetic project"
    print("PASS original isolated QA user/turn/row preserved; fresh recovery actual native start/exit and same-turn result persisted once; historical evidence unchanged")


def verify_zero(destination):
    target = safe_qa_root(destination)
    original = json.loads(read_small_file(target / "recovery-source.json", 64 * 1024))
    _, validated = source_info(original["source"])
    assert original == validated
    state = json.loads(read_small_file(target / "dev-state" / "聊天记录.json", 128 * 1024))
    lines = read_small_file(target / "live.log", 128 * 1024).decode().splitlines()
    receipt = one_event(lines, "RESTORED_ZERO_RESULT ")
    assert receipt["rowId"] == original["pausedRowId"] and receipt["userId"] == original["userRowId"] and receipt["turn"] == original["turn"] and receipt["actualLeft"] == 0
    chat = next(c for c in state["chats"] if c["id"] == "realqa")
    assert len(chat["rows"]) == 2
    user = next(r for r in chat["rows"] if r.get("id") == original["userRowId"])
    row = next(r for r in chat["rows"] if r.get("id") == original["pausedRowId"])
    assert user["body"] == original["body"] and user["turn"] == row["turn"] == original["turn"]
    route = user["route"]
    assert route.get("authVersion") == 3 and not route.get("targets") and not route.get("allowed") and not route.get("shareRoster") and not route.get("apiConsent") and not route.get("nativeContinuity") and route.get("writable") is False
    assert row.get("reason") == "quota" and row.get("state") == "paused" and row.get("launched") is False and "started" not in row and row.get("quotaReset") == receipt["actualReset"]
    assert any(h.get("agent") == "codex" and h.get("scope") == "*" and h.get("kind") == "zero" and h.get("reset") == receipt["actualReset"] for h in state.get("quotaBlocks", []))
    assert not any(l.startswith(("REAL_DISPATCH ", "REAL_NATIVE_START ", "REAL_BUDGET_BLOCK")) for l in lines) and not any((target / "project").iterdir())
    print("PASS genuine old v2 zero-quota task preserves user/turn/paused IDs and v3 safe route after native restart/Retry/storage; zero native dispatch; original QA source unchanged")


if __name__ == "__main__":
    try:
        if len(sys.argv) == 4 and sys.argv[1] == "prepare":
            prepare(sys.argv[2], sys.argv[3])
        elif len(sys.argv) == 3 and sys.argv[1] == "verify":
            verify(sys.argv[2])
        elif len(sys.argv) == 3 and sys.argv[1] == "verify-zero":
            verify_zero(sys.argv[2])
        else:
            raise ValueError("usage: recover-fixture.py prepare <exhausted-QA-directory> <new-QA-directory> | verify <new-QA-directory>")
    except (AssertionError, KeyError, OSError, ValueError, StopIteration) as exc:
        print("FAIL isolated recovery evidence validation:", exc, file=sys.stderr)
        sys.exit(2)
