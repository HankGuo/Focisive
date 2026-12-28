# 定焦的设计与边界 / Focisive: Design and Boundaries

这份文档写的是设计选择、现有实现与尚待验证的能力，不是竞品优劣排行。当前记录为 0.1.4 beta；新旧真实验收分别标注。

This is an explanation of design choices, implementation and verification limits, not a competitor ranking. This records the 0.1.4 beta; historical and current live evidence are distinguished.

## 1. 设计原点 / Design origin

定焦（Focisive）来自 **Focus + Decisive**。它解决的问题是：当一个人已经安装多个 AI 编程助手时，如何少切几个窗口、少记几条任务链，同时不把自己的判断权和账号控制交出去。主控不是一个固定角色；任何已添加的伙伴都可成为下一条任务的主控。

Focisive combines *Focus* and *Decisive*. The problem is how to spend less attention operating several installed AI coding tools without giving up ownership of decisions or accounts. The lead is not a permanent role; any enrolled agent can lead the next task.

它是一款本地个人应用，使用原生 Swift/AppKit 窗口和 WebKit 内的打包资源。不是针对十人企业团队、跨机器工作流或全平台终端管理设计。没有常驻云进程、独立数据库服务器或新增模型代理平台。0.1.4 个人构建约 1.7 MiB（不含已安装 CLI、模型、会话数据以及进程工作内存），这只是本机产物观察，非跨机性能承诺。

It is a local personal app using Swift/AppKit and bundled WebKit resources. It is not designed as a ten-person enterprise workflow, distributed runtime or cross-platform terminal manager. There is no Focisive cloud daemon, separate database server or model gateway. The 0.1.4 personal build is around 1.7 MiB, excluding the already installed CLIs, models, stored data and working memory. This is a local measurement, not a portable performance promise.

## 2. 三种边界 / Three different boundaries

- **工作目录** 是本轮使用的本机项目文件夹。同一项目里的伙伴可以根据项目权限访问文件；应用会对其管理的读写冲突约束调度，而不是把项目作全局共享记忆。<br>
  The **workspace** is the local project folder. Enrolled agents may operate on its files within the granted policy. The app schedules the read/write conflicts it manages; the folder is not a global shared memory.
- **任务** 是一次用户消息及其所属协作链。多个任务可仍在运行时发起新的任务。当前聊天记录按伙伴和项目组织，任务并不是分别开启无限独立的持久原生会话。<br>
  A **task** is a user request and its collaboration chain. Several tasks can overlap. Chats are organized by agent and project; this does not create unlimited independent persistent native sessions.
- **原生模型会话** 是服务商自身的会话标识。通常应用构建有限的可携带任务上下文再次发给 CLI，而不是假装已经延续服务商记忆。<br>
  A **native provider session** belongs to that provider. Normally Focisive sends bounded portable task context on each CLI request rather than pretending to carry the provider's memory forward.

Agy 原生续接是明确 opt-in 的预览功能。它在同一任务、同一步、同项目、同模型/强度和同授权条件下验证 CLI 结构化成功返回的 UUID，并把实际 ID 传给后续请求；身份、租约或回包不匹配时失败关闭，不替用户静默再开一次新请求。租约短期存在内存、不跨重启或伙伴，此前0.1.3已验证真实 Agy→Codex→Agy 三次依赖调用与原生 ID 续接，当前源码完成会话契约与五家之间有向真实接力，未重跑该原生续接链。Codex 仍使用 ephemeral 执行，不承诺原生续接。不是账户一致性或付费路径认证系统。

Agy's native continuity is an explicit opt-in preview. For the same task, step, project, model/effort and authorization, it checks a UUID from a successful structured CLI response and passes it to the next request. A missing, expired or mismatched lease or response fails closed rather than silently creating a fresh request. Leases are short-lived and in memory, not shared across agents or restarts. Earlier 0.1.3 verified an actual three-call Agy→Codex→Agy dependent chain with native session continuity. Current source passed the session contract and live directed handoffs among five providers, but has not repeated that native-continuation chain. Codex remains ephemeral. This is not an attestation of external account identity or billing.

## 3. 消息如何走 / Message flow

![Architecture: local app → explicit permissions → independent CLI processes](images/architecture.png)

![Workflow: separate task leads, optional collaboration, human decision](images/workflow.png)

    用户任务 + 本轮授权 / User task + explicit scope
                        │
                启动本机CLI / Run local CLI  ← 独立可选额度显示 / Optional quota display
                         │
             ┌───────────┴───────────┐
    实际CLI额度错误 / Actual quota error   主控回复 / Lead response
                  │                         ├────→ 结果 / Result
       保存并手动重试 / Save + retry         │
                            授权伙伴协作 / Authorized help
                                     │
                               回信保存 / Stored
                                     │
                              纳入请求 / Submitted
                                     │
                         实际主控成功返回 / Acknowledged
                                     │
                              用户复核 / Human review

这是应用逻辑，而非某次真实跨厂商会话截图。普通文本、模型生成的 @、引用和附件都不能创造授权。用户意图通过收件人选择、明确可转派名单、每位伙伴分享原文与附件摘录的选项及写权限分别进入任务路由。

This is the application logic, not an actual cross-provider session capture. Plain text, model-generated mentions, quotes and attachments cannot create authority. User intent enters routing through actual recipient selections, an explicit delegation roster, per-agent origin/excerpt sharing options and write access.

**回执** 复用原有协作行，不新建多套任务数据库。回执依次区分伙伴结果已保存（stored）、包含在特定实际父请求（submitted）、父请求成功返回（acknowledged）。最后一种状态不代表模型已阅读理解、更不代表结果正确。消息 ID、实际调用 ID 和世代阻止晚到、重复或不匹配事件复活旧任务。

The **receipt** reuses the existing collaboration row, rather than creating another task database. It distinguishes a stored helper result, inclusion in a specific actual parent invocation, and acknowledgment by a successful parent return. The last state does not prove comprehension or correctness. Message IDs, invocation IDs and generations guard against stale, duplicated or mismatched events reviving old work.

主控结论优先展示，任务尚未完成时可以发送补充，但补充只适用于后续符合授权的调用，不是实时注入当前模型。应用展示真实启动、输出活动和停止里程碑，不是完整模型文本流，也不呈现模型私有推理。

Lead answers get priority in the interface. A supplement may be sent while a task is working, but it is applied to a later eligible invocation, not injected into a currently running model. The app shows actual launch, output activity and stop milestones, not full response streaming or private model reasoning.

## 4. 权限与费用 / Authority and costs

默认只读；只有当前任务主控可获得明确项目写授权。助手共享本轮原文的权限与执行任务的权限分开，不把旧私聊自动复制给其他伙伴。模型编写的交接文字可能引用原文，项目本身也可能被多个已授权进程读取。因此该设计降低误分发风险，并非绝对的防泄密工具。

Read-only is the default and only the current task's lead may receive explicit project-write permission. Permission to share the current original message differs from permission to carry out work. Earlier private chats are not automatically copied to collaborators. Model-authored handoffs can still quote source material, and project files can be readable by multiple authorized processes. The design reduces accidental sharing; it is not a comprehensive DLP system.

额度是独立、可选的信息展示：缺失或过期不影响派发。只有真实 CLI 返回额度错误才挂起该任务；用户可直接手动重试，绝不自动重发或改账号、改模型、回退 API。CLI 自己管理现有登录、套餐与计费，定焦保留环境、文件和任务授权边界。未知不表示免费，定焦不改变全局配置，也不能保证第三方完全不收费。

Quota is separate, optional informational display. Missing or stale readings do not block dispatch. Only genuine CLI quota failures pause the affected task; the user may explicitly retry it, without automatic replay, model/account changes or API fallback. The CLI manages its existing login, plan and charges; Focisive retains environment, file and task-authorization boundaries. Unknown is not free. Focisive does not change global configuration or guarantee charge-free third-party use.

已知其他客户端入口、部分敏感目录和应用历史受到系统限制（非 Codex 路径）；Codex 保留其原生沙盒。不是一般网络防火墙、任意外部读隔离或完整进程白名单。停止任务会尽力终止实际运行，不能回滚已经写入的文件。当前本机修复对结果不确定的写任务设有明确复核门控，同厂商一次一条调用，写任务对同项目持有整轮租约。请在非敏感、范围明确的项目先验证行为。

Known foreign CLI entry points, selected sensitive directories and application history receive OS restrictions for non-Codex launches; Codex keeps its own sandbox. This is not a general network firewall, comprehensive external read isolation or a process allowlist. Stopping attempts to terminate actual execution but cannot roll back writes. The local fix requires explicit review before retrying uncertain writes, serializes calls per provider and retains a round-scoped project write lease. Verify behavior first in a non-sensitive, scoped project.

CLI 自己维护原厂登录状态与运行数据库，不由定焦代管凭证。MiniMax Code 0.9.2 的特定 SQLite、迁移回执、原厂登录协调与原子刷新文件属于该 CLI 的必要运行态；已核对真实系统拒绝与原厂包实现，将原厂专用运行状态根与项目写权限分开；MiniMax 的规范 v2 运行态及 Bunny 数据库维护允许必要运行操作，排除用户维护的提示词、插件开发目录；凭证刷新、链接及配置维护仍限已证路径与格式，并限制软硬链接、其他厂商和项目外文件的访问。不能据此宣称完整的数据防泄漏隔离。CLI 自己能否启动仍依赖其本机安装。未收到机器可验证终态时只报已知错误类别与实际退出码，不暴露完整 stderr，不猜测成功或自动重发。

The CLI manages its own installed login state and runtime database; Focisive does not manage the credentials. MiniMax Code 0.9.2 needs specific SQLite, migration receipts, provider-owned coordination and atomic-refresh files. The canonical vendor-owned v2 runtime and Bunny database state are separate from project writes, excluding user-managed prompt/plugin-development areas; authentication refresh, links and config maintenance remain bounded to verified paths and patterns, with symlink/hardlink, foreign-provider and out-of-project checks. This is not comprehensive data-loss isolation. CLI startup still depends on a working local installation. Missing machine-verifiable completion reports only recognized error categories and the actual exit code, not raw stderr or a guessed success or automatic retry.

## 5. 开源借鉴与可核验出处 / Inspiration and reproducible references

引用以下固定版本或官方产品文档，目的在于说明设计来源。没有直接导入这些运行时，没有将产品 UI、源码或品牌当作本项目自有资产。下列可复现源码链接说明“哪些设计值得学习”；定焦的适配和回执代码是独立实现。

The following pinned revisions or official product docs make the design lineage explicit. None of these runtimes were directly integrated; their UIs, code and brands are not claimed as project-owned assets. Exact source links show which ideas informed the design. Focisive's adapters and receipts are independent implementations.

### Grok Bot

[Focisive 的主要交互灵感 / Principal interaction reference — official Grok design essay](https://grok.com/news/designing-grok-bot). 官方文档讨论角色记忆、共享能力、会话上下文、机器人间交接和降低人的协调负担。定焦借鉴聊天中的任务指派和可展开的协作反馈，未声称知道其内部存储、消息协议或运行时方式。没有使用 Grok Bot 源码或品牌资源。

Its official design essay discusses context per role, shared capabilities, conversation context, agent handoffs and reducing coordination overhead for people. Focisive borrows the conversational delegation style and inspectable collaboration activity. It claims no knowledge of Grok Bot's private storage, messaging protocol or runtime implementation, and uses no Grok Bot source code or brand assets.

### T3 Code

上游 [MIT License](https://github.com/pingdotgg/t3code/blob/25c43126bc68971b52486d70967f1054c79bfecb/LICENSE), Copyright (c) 2026 T3 Tools Inc.，固定修订 <code>25c43126bc68971b52486d70967f1054c79bfecb</code>。

Upstream MIT source at the pinned revision above. The following files informed the distinction between portable context and provider-native continuation:

- [ProviderAdapter.ts](https://github.com/pingdotgg/t3code/blob/25c43126bc68971b52486d70967f1054c79bfecb/packages/provider-core/src/server/ProviderAdapter.ts) — 明确适配合同 / Explicit provider adapter contract.
- [CodexAdapter.ts](https://github.com/pingdotgg/t3code/blob/25c43126bc68971b52486d70967f1054c79bfecb/apps/server/src/orchestration-v2/Adapters/CodexAdapter.ts) and [AntigravityAdapter.ts](https://github.com/pingdotgg/t3code/blob/25c43126bc68971b52486d70967f1054c79bfecb/apps/server/src/orchestration-v2/Adapters/AntigravityAdapter.ts) — 会话标识、原生续接与停止 / Session identity, native continuation and cancellation.
- [ProviderEventIngestor.ts](https://github.com/pingdotgg/t3code/blob/25c43126bc68971b52486d70967f1054c79bfecb/apps/server/src/orchestration-v2/ProviderEventIngestor.ts) and [EventStore.ts](https://github.com/pingdotgg/t3code/blob/25c43126bc68971b52486d70967f1054c79bfecb/apps/server/src/orchestration-v2/EventStore.ts) — 结构化事件和持久顺序 / Structured events and durable ordering.
- [ContextHandoffDelivery.ts](https://github.com/pingdotgg/t3code/blob/25c43126bc68971b52486d70967f1054c79bfecb/apps/server/src/orchestration-v2/ContextHandoffDelivery.ts) and [Portable handoffs](https://t3.codes/docs/portable-handoffs) — 原生会话存续与便携任务上下文应区分 / Native continuity and portable task context are not the same thing.

定焦对应的是简单 Swift 模块和有限任务上下文；不是 T3 Code 后端，不具有它的完整事件持久化功能。上游无源码复制。

Focisive uses a small Swift module and bounded task context. It does not embed the T3 Code backend or claim its complete event-persistence contract. No source was copied for this reference implementation.

### Orca

上游 [MIT License](https://github.com/stablyai/orca/blob/654c4e347eb0df5a0ed387786b5068835d2f1ccb/LICENSE), Copyright (c) 2026 Lovecast Inc.，固定修订 <code>654c4e347eb0df5a0ed387786b5068835d2f1ccb</code>。

Upstream MIT source at the pinned revision above. The following files informed fencing and receipt semantics:

- [mailbox-delivery-finalization.ts](https://github.com/stablyai/orca/blob/654c4e347eb0df5a0ed387786b5068835d2f1ccb/src/main/runtime/orchestration/db/messages/mailbox-delivery-finalization.ts) — 按消息、世代和投递确认进行校验 / Validate messages, generations and delivery acknowledgements.
- [mailbox-message-receipt.ts](https://github.com/stablyai/orca/blob/654c4e347eb0df5a0ed387786b5068835d2f1ccb/src/main/runtime/rpc/methods/orchestration/messaging/mailbox-message-receipt.ts) — 明确投递状态、重放与回执 / Explicit delivery state, replay and receipts.
- [Orchestration docs](https://orca.dev/docs/cli/orchestration) — 任务、角色和消息边界 / Task, role and message boundaries.

定焦对应实现 [mail-receipt.js](../candidate/src/mail-receipt.js)，复用已有任务数据，独立状态机，不需要 Orca 的数据库、RPC、工作进程或终端控制体系。无上游代码复制；上游事务和通信可靠性不等于定焦已具备同等保证。

Focisive's [mail-receipt.js](../candidate/src/mail-receipt.js) is an independent state machine over existing task data. It needs none of Orca's database, RPC, worker or terminal machinery. No upstream source was copied, and Orca's stronger transaction/transport guarantees must not be attributed to Focisive.

### Agent Client Protocol (ACP)

上游 [Apache-2.0 License](https://github.com/agentclientprotocol/agent-client-protocol/blob/507bb6e52d209f2e923ac27493478d4661b2fb1b/LICENSE)，固定修订 <code>507bb6e52d209f2e923ac27493478d4661b2fb1b</code>。

Upstream Apache-2.0 protocol at the pinned revision above:

- [Protocol v1 overview](https://github.com/agentclientprotocol/agent-client-protocol/blob/507bb6e52d209f2e923ac27493478d4661b2fb1b/docs/protocol/v1/overview.mdx)
- [Protocol v1 initialization](https://github.com/agentclientprotocol/agent-client-protocol/blob/507bb6e52d209f2e923ac27493478d4661b2fb1b/docs/protocol/v1/initialization.mdx)
- [Protocol v1 prompt turn](https://github.com/agentclientprotocol/agent-client-protocol/blob/507bb6e52d209f2e923ac27493478d4661b2fb1b/docs/protocol/v1/prompt-turn.mdx)
- [v1 JSON schema](https://github.com/agentclientprotocol/agent-client-protocol/blob/507bb6e52d209f2e923ac27493478d4661b2fb1b/schema/v1/schema.json)

它启发了能力、会话、进度、取消的明确分层。定焦 0.1.4 没有实现 ACP 传输或加入其 SDK，后续如需要统一接入新 CLI 时再评估，不为协议而造协议。

These sources informed clearer capability, session, progress and cancellation semantics. 0.1.4 implements no ACP transport and ships no ACP SDK. We can evaluate it when a real new integration requires it, rather than adopting a protocol for its own sake.

### Mira

官方 [Session messaging](https://mira.pro/docs/messaging) 与 [About Mira](https://mira.pro/about) 说明了会话间消息、协作与工作区交互。定焦借鉴的是公开交互设计思路，不复制源代码或商业品牌，不把 Mira 声称为本项目开源依赖。

Official documentation describes inter-session messaging and collaborative workspaces. Focisive takes inspiration from public interaction patterns only, without copying source, brands or representing Mira as an open-source dependency.

### CC Switch

上游 [MIT License (v4.0.54)](https://github.com/farion1231/cc-switch/blob/v4.0.54/LICENSE)，Copyright (c) 2025 Jason Young。源码中的 [Local.swift](../candidate/src/Local.swift) 标注了 CLI 路径发现思想的来源。定焦扫描自己的固定名单，不移植 CC Switch 配置管理或代理服务，不宣称使用其代码。CC Switch 本身是独立产品。

Upstream MIT License as above. [Local.swift](../candidate/src/Local.swift) credits its CLI discovery-order inspiration. Focisive searches a fixed local roster; it does not integrate CC Switch's configuration management or proxy, or claim to copy its code. CC Switch is a separate product.

## 6. 品牌与可复制发布 / Branding and repeatable release

定焦原创标识和第三方厂商图形相互独立。第三方产品名称与图形仅用于识别对应 CLI，不意味着官方合作、品牌授权，也不纳入定焦的 MIT 代码授权。

Focisive's original mark is distinct from third-party provider marks. Product names and marks identify the corresponding CLIs only, not affiliation or brand permission. Those marks are excluded from the Focisive MIT code grant.

公开发布不要提交原始日志、运行记录、密钥、账号或私人内容。

Never publish raw logs, runtime data, keys, account information or private content.

## 7. 下一步用真实任务验证 / Next steps: validate with real tasks

0.1.4 eed49473… 的开发者 Mac 验收中五家真实单次严格通过，20/20实际有向协作内容、回执、持久化正确（60次进程成功退出）；10条严格格式通过，10条只有一处空格差异。Agy 与 MiniMax 真实独立并行，两者活动时定向停止 MiniMax，Agy 持续到成功并落盘。最终源 eed49473 单次 Codex 实际启动并因额度错误退出1，真实 UI 与落盘同轮次原任务均正确挂起，无自动重试或另付费 API 回退；当前正常回复和涉及 Codex 的10条有向协作未验。早前 Codex 正常响应、定向取消、恢复及原生 Agy 续接不可冒充现行源码证据。详见 [验真指南](GUIDE.md)。

On 0.1.4 eed49473… five providers strictly passed actual single calls and 20/20 directed live chains passed content, receipt and persistence (60 successful process exits); 10 exact formatting passes and 10 one-space partials. Agy and MiniMax overlapped in two real independent tasks; MiniMax alone was stopped while Agy ran to completion and persisted. One actual Codex process on final source eed49473 started, then exited 1 with a quota error. The original same-turn task correctly paused in the real UI and on disk, with no automatic retry or separate metered API fallback. A current-source successful reply and the ten directed chains involving Codex remain unverified. Earlier positive response, targeted cancellation, refill and Agy native continuity are not current evidence. See [verification guide](GUIDE.md).

下一步优先：当前源码 Codex 正常响应与相关10条有向路线、原任务恢复、原生续接；真实多厂商项目写入、版本兼容及干净 Mac 构建。不拿旧日志、编译、纯测试或界面选项替代证据。

Priorities: current-source Codex positive response and its ten directed routes, same-task recovery and native continuation, live multi-provider project writes, CLI compatibility and a clean-Mac build. Earlier logs, compilation, deterministic tests or selectable settings are not substitutes.

然后选择真实的日常项目，分别用直接 CLI 与定焦执行，比较能否做完、需要人工介入的次数、切换窗口次数、耗时和实际费用。凭这些结果判断它是否有价值。未来的云端 Hermes/OpenClaw、更多平台和更复杂的工作流不在当前验证范围。

Then compare direct CLI use with Focisive on real daily projects: completion, manual interventions, window switches, elapsed time and actual cost. Use that evidence to judge its value. Remote Hermes/OpenClaw nodes, more platforms and complex workflows are out of current scope.
