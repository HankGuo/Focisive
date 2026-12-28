# 使用与验真指南 / Usage and verification

[返回首页 / Back to README](../README.md) · [设计与边界 / Design](DESIGN.md)

当前记录为 **0.1.3 beta 本机同源修复构建，未公开推送**（2026-12-28，源码指纹 552f18ec…）。以下区分本次真实验收与此前 0.1.2 / 0.1.3 公开构建的历史证据。GitHub 公开仓库仍为此前版本。

This records the **0.1.3 beta local same-source fix build, not publicly pushed** (2026-12-28, source fingerprint 552f18ec…). The current live checks are distinguished from historical evidence from the earlier 0.1.2 / 0.1.3 builds. The public repository still carries the prior source.

[完整演示录屏 / Full UI walkthrough (43s MP4)](images/focisive-demo.mp4) · [界面原图 / Actual UI screenshot](images/focisive-overview.png)

![Actual 0.1.2 UI with a Codex read-only draft and an explicitly selected Kimi recipient (unsent)](images/focisive-overview.png)

## 体验流程 / Workflow

    你 / You
      ├── 任务 A / Task A ──→ 主控 A / Lead A
      │                         └─ 授权协作 / Authorized help ─→ 伙伴 C / Helper C
      │                                    ← 回信 / Result ───────┘
      └── 任务 B / Task B ──→ 主控 B / Lead B
                                  │
                    主控结果 / Lead results
                                  ↓
                          你决策 / You decide

这张图描述的是任务路由设计，而不是跨厂商实测通过的证明。任何已添加的伙伴都可以被选作另一条任务的主控；同任务内辅助伙伴始终只读。发给伙伴的原文、附件摘录和自主转派权限分别由用户确认。

This diagram describes the routing design, not a successful cross-provider test. Any enrolled agent can lead another task. Helpers are always read-only within that task, and the user separately controls original-message sharing, attachment excerpts and delegated authority.

1. 在定焦添加至少一个本机已经安装且登录的伙伴，选择一个非敏感的工作目录。<br>
   Add at least one installed, signed-in CLI and select a non-sensitive working folder.
2. 点击伙伴，直接发出任务；默认只读。要安排协作，从真实 @ 选择器添加收件人，或在「本次授权」允许主控自主转派。<br>
   Choose an agent and submit a task. Read-only is the default. For collaboration, use the actual recipient picker or authorize a roster for delegation.
3. 有修改文件需要时，单独授权主控；可以继续发其他任务，也可以查看全局任务区的执行、排队和待处理情况。<br>
   Grant write access to the lead only when needed. Keep sending new tasks or use the global task list to see running, queued and blocked work.
4. 先看主控结论，再按需展开协作记录、查看改动；额度不足时，保留原任务，核实后手动继续。<br>
   Read the lead's answer, inspect collaborator replies and changes when useful, and manually resume a saved quota-paused task only after confirming allowance.

## 运行 / Quick start

### 环境要求 / Requirements

- Apple Silicon（arm64）Mac。构建目标为 macOS 13+，目前在开发者本机真实验证，旧公开源码另有离线 arm64 CI；不承诺所有 macOS 版本。<br>
  Apple Silicon Mac (arm64), with macOS 13+ as the build target. Live testing is on the developer's Mac; earlier public source also passed offline arm64 CI.
- Apple Command Line Tools / Swift，如未安装，执行 <code>xcode-select --install</code>。<br>
  Install Apple Command Line Tools / Swift if needed.
- 按需自行安装、登录、验证 CLI。无需安装全部成员。定焦不赠送额度，不替代官方订阅，也不替你切换计费来源。<br>
  Install, sign in to, and verify the CLIs you actually want. You don't need all of them. Focisive supplies no model allowance, replaces no subscription, and does not switch billing routes for you.

### 从源码构建 / Build from source

从 GitHub 获取 [HankGuo/Focisive](https://github.com/HankGuo/Focisive) 的公开源码（不含尚未推送的本机修复）；已经拥有本地修复源码时，直接从构建命令开始。<br>
Get the public source from [HankGuo/Focisive](https://github.com/HankGuo/Focisive) (not the unpublished local fixes). If you have the local fix checkout, start at the build command.

    git clone https://github.com/HankGuo/Focisive.git
    cd Focisive
    # Run in the repository root / 在仓库根目录执行
    bash candidate/build.sh
    bash tests/check.sh verify
    open build/Focisive-0.1.3.app

构建产物是本机 ad-hoc 签名的版本化应用，并生成源码及二进制指纹；不是经 Apple 公证的公开安装包。如果遇到系统阻止，请先检查源码、来源和系统提示，不要绕过不明签名。Node.js 与 Python 3 用于相关测试；通过已安装 CLI 完成推理，定焦自身不需要额外模型服务。

The build produces a versioned, locally ad-hoc-signed app with source and binary fingerprints. It is not a publicly notarized installer. If macOS blocks it, verify the source and signature rather than bypassing an unknown warning. Some test suites use Node.js and Python 3. Inference is performed by the installed CLIs, not a new Focisive model service.

首次使用建议只添加一个你在终端已成功使用的伙伴，先发只读任务，检查实际返回，再开启协作。<br>
Start with one CLI that already works in your terminal. Send a read-only task, confirm a real result, and only then explore collaboration.

### 识别的本机客户端 / Recognized local clients

下列为源码中已有的启动适配入口，不是官方合作伙伴名单，也不是全部已验收兼容的声明。使用自己的账号时，CLI 版本、信任设置、模型、订阅、额度及网络条件均可能影响结果。

These are launch-adapter entries present in the source, not endorsements or universal compatibility claims. CLI versions, trust settings, accounts, selected models, allowances and network conditions all affect readiness.

| CLI | 本机修复构建调用状态 / Local fix-build live status | 额度查询 / Quota lookup |
| --- | --- | --- |
| Antigravity (agy) | 本次独立并发中真实返回成功 / Completed during real independent concurrency | 隔离订阅测试环境正额度已验 / Included allowance checked in isolated subscription test environment |
| Codex (codex) | 本次单次真实只读成功；并发时定向取消 / Single real read-only call completed; targeted stop during concurrency | 默认 ChatGPT 路径正额度已验 / Included ChatGPT allowance checked |
| Kimi Code (kimi) | 有启动适配；未跑正向推理 / Adapter present; positive inference unverified | 权限阻塞 / Permission blocked |
| MiniMax Code (mcode) | 有启动适配；未跑正向推理 / Adapter present; positive inference unverified | 未知 / Unknown |
| Claude Code (claude) | 有启动适配；未跑正向推理 / Adapter present; positive inference unverified | 目录信任阻塞 / Workspace trust blocked |
| CodeBuddy (codebuddy) | 有启动适配；未跑正向推理 / Adapter present; positive inference unverified | 暂无可信余额查询 / Unsupported trusted quota query |

**关于模型与思考强度：** 定焦能按伙伴保存并传入模型与思考强度请求；实际生效以 CLI/服务商返回为准，选择项不等于服务端已验证的能力。

**Model and reasoning settings:** Focisive can save and send model/effort requests per agent. Actual execution depends on the CLI and provider; a selectable setting is not proof that the provider used it.

## 能力验真 / Verification

以下表格刻意把“代码已实现”“本机行为已测”和“真实模型已测”分开。下一次版本会更新事实，不用理论代替验收。

The table deliberately separates implementation, local behavior, and real-provider verification. Future revisions will update the evidence rather than promote a design claim into a test result.

| 功能 / Capability | 本机修复构建证据边界 / Local fix-build evidence |
| --- | --- |
| 独立并发任务与跨项目任务区 / Independent tasks and global activity | 本次真实 Codex、Agy 两任务进程交叠，实际定向停止前者，后者正常退出并落盘（20断言）；不证明六家同时可用 / Two real independent processes overlapped; Codex stopped, Agy completed and persisted (20 checks). Not six-provider concurrency |
| 默认只读、角色授权、原文单独共享 / Read-only defaults, routing and content permissions | 本机策略、系统防护及真实 UI；不构成 DLP / Local policy, OS protection and actual UI; not DLP |
| 本机 CLI 拉起与文本回复 / Native CLI text response | 本次 Codex 单调用10断言、Agy 在独立双任务中成功；真实主控模型身份未独立认证 / Codex single call (10 checks), Agy completed in independent dual task; service-side model identity was not independently attested |
| 额度耗尽、停止派发、持久保存 / Exhausted-quota pause and persistence | 0.1.2 实际耗尽时挂起；此前0.1.3实际重置后保留同一任务手动重试成功。本次修复源码尚未再次完成真实耗尽→恢复闭环 / Historical actual exhaustion in 0.1.2 and same-task manual recovery in earlier 0.1.3; this fix build has not re-run the complete live exhaustion-to-refill path |
| 伙伴之间结构化转派与回执 / Structured delegation and receipts | 旧0.1.3实际 Agy→Codex→Agy 成功；本次策略回归通过，但未重跑这条真实依赖链 / Earlier 0.1.3 live Agy→Codex→Agy passed; current policy regression passed, live dependent chain not repeated |
| 同任务 Agy 原生会话预览 / Optional same-task Agy native session | 旧0.1.3 实际原生 ID 续接通过，本次确定性契约通过；默认仍为有限的便携上下文 / Earlier 0.1.3 live same-session continuation passed; current deterministic contract passed. Bounded portable context remains default |
| 写入、取消和恢复 / Writes, cancellation and recovery | 本次真实定向取消、系统边界、整轮项目写锁与重试确认策略及 UI；本版本多厂商真实写入待验 / Current real targeted stop, OS boundaries, turn-scoped write lease and review UI; multi-provider live writes remain unverified |

尚未实现的范围：云端 OpenClaw / Hermes 节点、Intel Mac、移动端、企业权限体系、跨供应商共享原生记忆、完整模型流式过程、应用退出后持续运行和自动撤销文件操作。没有以这些方向作为本版卖点。

Not implemented: remote OpenClaw/Hermes nodes, Intel Macs, mobile apps, enterprise controls, shared native memory across providers, full model-response streaming, persistent execution after app exit, and automatic undo of file changes. None are advertised as current features.

## 安全和费用 / Safety and cost

- 定焦默认只读。在「本次授权」才能授予项目写入和协作权限。普通粘贴、引用或模型编写的 @ 名字不会授予权限；未授权内容不会作为原文自动分发。模型自己生成的交接说明仍可能包含部分内容，不是保密防漏产品。<br>
  Read-only is the default. Project writes and collaboration require explicit authorization. A pasted, quoted or model-generated @ name does not grant it. Raw content is not automatically distributed to unapproved recipients, but model-written handoffs may still quote some source material. This is not a data-loss-prevention product.
- 伙伴进程在本机运行，模型请求仍可能发到各自供应商或你所在 CLI 的配置地址。非 Codex 采用 macOS 系统防护限制已知其他 CLI 与部分敏感位置；Codex 使用自身沙盒。不是全目录读隔离、网络隔离或任意进程白名单，不能用于不可信项目或敏感资料防泄漏。<br>
  Agent processes run locally, but model requests may reach their providers or the endpoints configured in your CLI. macOS protection restricts known other-provider entry points and some sensitive locations for non-Codex agents; Codex uses its native sandbox. This is not full read isolation, network isolation or arbitrary-process confinement.
- 确认某套餐窗口耗尽时保存并挂起，不会因为预计重置时间到了就自动重发。已知 API 计费、计费不明和余额不能确认时，需要适用的风险确认；未知不表示免费。本机修复构建通过短效原生证明绑定可观察账号/路径变化；显式 API 路线或项目配置不一致需重新确认，不在后台静默切换计费来源。不是服务商身份认证，无法保证账单或阻止全部外部费用。<br>
  A confirmed exhausted allowance saves and pauses work, with no automatic replay at the estimated reset. Known API billing, unverified billing or unconfirmed applicable allowance require appropriate risk acknowledgement. Unknown is not free. The local fix binds short-lived native proof to observable account and route metadata; explicit API paths or project-specific route mismatches require new confirmation and never silently change billing routes. This is not provider identity attestation and cannot guarantee invoices or all external tool charges.
- 聊天与附件保存在本机用户应用支持目录（<code>~/Library/Application Support/Focisive</code>），不是项目开源的一部分；停止任务不能撤销已经发生的写入。未确认写入结果时必须核对产物并明确确认重试；同厂商调用串行，同项目有写任务时按整轮持有写租约。不自动提交 Git。<br>
  Chats and attachments live in the local user's Application Support folder, not the public project. Stopping does not undo writes. Uncertain writes require explicit review before retry; same-provider invocations are serialized, and a write-enabled task retains a project lease for the round. There are no automatic Git commits.

更多细节见 [设计文档 / Design notes](DESIGN.md)。发现安全问题时，不要在公开 issue 粘贴凭证、账号信息、完整日志、私人项目路径或真实消息。

See [Design notes](DESIGN.md) for details. Never paste credentials, account data, raw logs, private project paths or actual messages into a public issue.

## 测试 / Testing

本机修复构建独立回归10/10组通过：策略132/132、解析13/13、会话64/64、原生安全102/102及额度子进程12/12、生命周期17/17和分类14/14；实际 WKWebView 验证写入结果不确定时确认、取消不执行，当前源码 arm64 签名构建、资源、磁盘持久化均通过。两个实际本机 2,000 行/45次变更历史性能样本 P95 分别为88ms和120ms，宿主负载影响结果，不能承诺稳定低于100ms。原过时合成转派诊断已移除；不再构建旧版本作为当次历史性能对照。

Independent local fix build regression passed 10/10 suites: policy 132/132, parser 13/13, session 64/64, native security 102/102 plus quota subprocess 12/12, lifecycle 17/17 and classifier 14/14. Actual WKWebView verified the uncertain-write confirmation and cancellation without dispatch. The current arm64 signed build, resources and disk persistence passed. Two local 2,000-row / 45-mutation measurements recorded P95 of 88ms and 120ms; host load varies, so stable sub-100ms is not claimed. Obsolete synthetic handoff diagnostics were removed; history regression now tests only the current source.

在本仓库根目录执行。以下层次不混算，模拟桥接进程不会被列作真实供应商。

Run these commands in the repository root. These levels are distinct; simulated bridge processes are never counted as real provider runs.

    # Deterministic checks / 确定性、无模型调用
    bash tests/check.sh static
    bash tests/check.sh parser
    bash tests/check.sh policy
    bash tests/check.sh session

    # Native local tests / 本机系统与原生交互，零模型推理
    bash tests/check.sh security
    bash tests/check.sh lifecycle
    bash tests/check.sh local-ui
    bash tests/check.sh history

    # Build and inspect / 构建与核验
    bash tests/check.sh build

真实供应商验收需要本人确认当前 CLI 登录、对应套餐余额与计费方式，使用隔离测试项目。有可能消耗实际额度，请按需选择；没有可信套餐证据则停止，而非改成付费 API。<br>
Live-provider checks require a verified signed-in CLI, its applicable allowance and billing route, and an isolated test workspace. They can consume real allowance; run them individually. Without trustworthy included allowance, the test stops instead of silently falling back to paid API.

    # Real quota inspection; no inference / 真实额度查询，不推理
    bash tests/check.sh real --quota-only
    bash tests/check.sh real --codex-exhausted

    # Real inference; opt in individually / 选择性真实模型测试，消耗实际额度
    bash tests/check.sh real --agy
    bash tests/check.sh real --agy-files
    bash tests/check.sh real --codex
    bash tests/check.sh real --kimi-oauth
    bash tests/check.sh real --agy-codex-native
    # Real independent cross-provider tasks; no automatic model fallback
    bash tests/check.sh real --agy-codex-independent
    bash tests/check.sh real --codex-agy

    # Recovery using your own previously verified exhausted-task QA directory
    bash tests/check.sh real --codex-restore-zero /path/to/own-isolated-exhausted-qa
    bash tests/check.sh real --codex-resume-exhausted /path/to/own-isolated-exhausted-qa

<code>FOCISIVE_QA_COMPILE_ONLY=1</code> 只编译测试包，**不是** E2E；logic 与剩余 fixtures 是确定性或系统级诊断，不是模型验收。更多合同见 [核心策略](../tests/core-policy-contract.md) 和 [会话适配](../tests/session-adapter-contract.md)。

<code>FOCISIVE_QA_COMPILE_ONLY=1</code> compiles a QA package only; it is **not** E2E. Logic and remaining fixtures are deterministic or system-level diagnostics rather than live model acceptance. See the [core policy contract](../tests/core-policy-contract.md) and [session adapter contract](../tests/session-adapter-contract.md).

实际模型验收在独立、同源、带预算保护与原生记录的 QA 包中运行，不是生产安装包的字节级 E2E。Codex 单调用10断言，Codex 与 Agy 独立任务加定向取消20断言（2实际启动、2实际结束、1次停止）。该 QA 父进程显式移除继承的 GOOGLE_CLOUD_PROJECT 配置变量，仅限隔离订阅测试；未修改用户全局环境、未开付费 API。真实额度恢复和 Agy 原生转派旧记录未替代本次测试。当前源码已在开发者本机安装并核验签名，尚未推到公开仓库。

Real inference checks used an isolated, same-source QA bundle with native instrumentation and a dispatch budget; they were not byte-for-byte E2E of the installed production bundle. One Codex call (10 checks); independent Codex and Agy tasks plus targeted stop (20 checks, two actual process starts, two exits and one stop). The QA parent explicitly removed an inherited GOOGLE_CLOUD_PROJECT route setting for this isolated subscription test only; no global environment edits or paid API fallback. Earlier live refill and Agy handoff evidence is not substituted for current testing. Current source was installed and signature-verified locally, but has not been pushed publicly.

## 致谢 / Credits

这不是另一套完整 Agent 框架，而是好产品和成熟工程思想给一款个人工具带来的启发。感谢以下团队：

This is not another complete agent framework. It draws on the interaction and engineering ideas of excellent products. Thank you to the teams behind:

| 来源 / Reference | 学到什么 / Inspiration |
| --- | --- |
| [Grok Bot — Official design notes](https://grok.com/news/designing-grok-bot) | 聊天式委派、减少管理界面、角色与上下文分离 / Conversational delegation, less coordination UI, separating roles and context |
| [T3 Code](https://github.com/pingdotgg/t3code) · MIT | 供应商适配层；区分原生续接与便携上下文 / Provider adapters; distinguish native continuity from portable handoffs |
| [Orca](https://github.com/stablyai/orca) · MIT | 显式消息对象、世代与可靠回执 / Explicit messages, generation fencing and delivery receipts |
| [Agent Client Protocol](https://github.com/agentclientprotocol/agent-client-protocol) · Apache-2.0 | 显式能力、会话、事件和停止语义 / Explicit capabilities, sessions, events and cancellation semantics |
| [Mira — Session messaging](https://mira.pro/docs/messaging) | 在会话间委派和呈现协作结果 / Delegation and visible results between sessions |
| [CC Switch](https://github.com/farion1231/cc-switch) · MIT | 已安装 CLI 的路径发现思路 / Discovery of installed CLI entry points |

定焦未引入这些框架的运行时，没有复制上述交互产品的源码或 UI，不声称实现完整 ACP 协议。回执模块是独立实现；固定源码修订号、文件、许可及具体启发见 [设计文档](DESIGN.md)。

Focisive does not bundle these framework runtimes, copy the referenced interaction products' source/UI, or claim full ACP implementation. Its receipt module was implemented independently. The [design notes](DESIGN.md) list pinned source revisions, files, licenses and their specific influence.

## 参与 / Contributing

欢迎真实使用反馈，优先级：**任务能否可靠做完 > 权限与费用是否清楚 > 用户要切多少窗口 > 新增多少功能。** 适合尝试的议题：CLI 版本兼容、真实账户恢复、真实协作闭环、轻量界面和更清楚的错误状态。暂不计划扩张成企业/云端全能平台。

Real usage feedback is welcome. Priorities: **reliable task completion > clear permissions and cost > fewer windows > more features.** Useful contributions include CLI version compatibility, real-account recovery, real collaboration, a lighter UI, and clearer error states. Turning this into an all-purpose cloud or enterprise platform is not the current goal.

报告问题时，请附操作系统/CLI/应用版本、用合成数据重现的步骤、预期和实际结果，以及是否真实经过模型。不要提交敏感信息或私人品牌素材。使用 [Issues](https://github.com/HankGuo/Focisive/issues)。公开传播素材见 [项目分享 / Share kit](SHARE.md)。

When reporting a bug, include OS, CLI and app versions, reproducible steps with synthetic data, expected and observed behavior, and whether a real model was invoked. Never submit secrets or private brand assets. Use [Issues](https://github.com/HankGuo/Focisive/issues). See the [share kit](SHARE.md) for public project material.

[MIT License](../LICENSE) · Copyright (c) 2026 HANK. 第三方产品名称仅表示相应 CLI，不表示官方合作或品牌授权。第三方图形不属于 MIT 代码授权；仅用于识别对应 CLI。<br>
Third-party product names identify the relevant CLIs only; no affiliation or brand license is implied. Third-party marks identify the corresponding CLI and are not covered by the code's MIT license.

<div align="center">

**聚焦技术，但不被技术分散注意力。**<br>
**Stay focused on the work, not on operating the tools.**

</div>
