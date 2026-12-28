# Explicit same-step native conversation continuity (preview)

The continuity capability is opt-in for the Agy task only. The default remains
portable bounded task context. No "last session" selector is permitted.

## Evidence and conventions

- Actual installed `agy 1.6.4 --help`: `--conversation` / `--resume` accepts
  a conversation identifier; `--output-format json` and `stream-json` are
  defined. The official [headless mode](https://antigravity.google/docs/cli/headless/)
  documents the top-level successful JSON envelope's `conversation_id`, UUID
  example, and explicit `--conversation ID` continuation.
- Actual installed `codex 0.180.0 exec resume --help`: accepts an explicit
  UUID. The [official non-interactive guide](https://developers.openai.com/codex/noninteractive)
  documents JSONL `thread.started.thread_id`, prior sandbox/workspace resume,
  and explicit overrides before `resume`. Current Focisive Codex remains
  `--ephemeral`; its resume capability is therefore *not enabled*. No persisted
  vendor history is introduced for Codex and no `--last` is used.
- Design inspiration: [Agent Client Protocol](https://github.com/agentclientprotocol/agent-client-protocol)
  distinguishes agent/client capabilities and explicit session identities;
  [T3 Code portable handoffs](https://t3.codes/docs/portable-handoffs)
  distinguish native session continuity from bounded portable context. The
  implementation is original Swift and does not import either project.

## Runtime contract

The optional trusted WebKit run request includes `continuity` fields:
`enabled:true`, Focisive `turn` and `step`, and structured authorization
stamp `authority` (stable JSON object; not user prose or a vendor ID).
Native binds these to the real thread/provider/canonical workspace,
model/effort, read-only grant, explicit recipient/share set, and billing
authorization. No vendor UUID is accepted from the renderer.

The native registry observes only the documented successful result's UUID after
a successful process exit. It makes it available for one next call to the same
scope in the running app. Agy receives `--conversation <exact_id>` with all
existing print/model/sandbox arguments preserved. The next result must report
the same UUID for `native-resume` to be shown; the first observation is only `native-new`; mismatch or absence is
`native-unverified` and must not trigger another invisible request.

Leases expire after ten minutes; they are scoped to the exact task step,
consumed on launch and revoked after failure/cancel/abandon, are bounded, and
do not persist through app restart. Changing project, model, effort, role,
recipient/sharing/permission/billing authorization, executable metadata,
observed config or the existing launch environment invalidates reuse. Config
metadata is checked before and after a successful invocation without reading
credential content. The environment seal stays in process memory only.
An external account/Keychain change cannot be reliably attested; this is
not proven cross-account continuity or full provider authentication isolation.

The renderer must not forward provider session IDs, and current permissions
and billing gates still apply to every invocation. User-input, tool outputs,
and natural-language mentions cannot activate continuity. A failure to resume
does not mean no side effects occurred: inspect the returned state and project;
no automatic retry. If explicitly requested, the user may manually retry
portably under the same or a newly chosen restricted authorization.

## Verification

`bash tests/session-adapter.sh`: 64 deterministic native Swift checks using
synthetic UUIDs and local temporary metadata fixtures, with no vendor/CLI
process, network, inference, account access, or real user project. These tests
are argument, parsing, and safety-contract evidence, **not real provider E2E**.
Real provider continuity requires a scoped Agy first response containing its
actual UUID followed by a second real same-step call and returned identical
UUID, under verified included-plan quota and the user's explicit authorization.
