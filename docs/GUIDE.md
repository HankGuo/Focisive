# 使用与验真指南 / Usage and verification

[返回首页 / Back to README](../README.md) · [设计与边界 / Design](DESIGN.md)

**0.1.4 beta · build 6** 的离线检查见[独立回归记录](QA-0.1.4.md)。下文中厂商账号实测均来自先前构建，源码指纹 `eed49473…` 或更早。本次未向厂商发请求。

[Build 6 offline results](QA-0.1.4.md) are separate from the live account evidence below, which applies to `eed49473…` or earlier builds.

[操作录屏 / Walkthrough (23s MP4)](images/focisive-demo.mp4) · [界面原图 / Screenshot](images/focisive-overview.png) · 0.1.4 界面实录，使用模拟回信 / Native UI, simulated replies.

![定焦 0.1.4 查看分工和原始回信，内容为演示数据 / Reviewing sample replies in Focisive](images/focisive-overview.png)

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

从 GitHub 获取 [HankGuo/Focisive](https://github.com/HankGuo/Focisive) 的公开源码，已拥有本地源码时直接从构建命令开始。<br>
Get the public source from [HankGuo/Focisive](https://github.com/HankGuo/Focisive). If you already have the local checkout, start at the build command.

    git clone https://github.com/HankGuo/Focisive.git
    cd Focisive
    # Run in the repository root / 在仓库根目录执行
    bash candidate/build.sh
    bash tests/check.sh verify
    open build/Focisive-0.1.4.app

构建产物是本机 ad-hoc 签名的版本化应用，并生成源码及二进制指纹；不是经 Apple 公证的公开安装包。如果遇到系统阻止，请先检查源码、来源和系统提示，不要绕过不明签名。Node.js 与 Python 3 用于相关测试；通过已安装 CLI 完成推理，定焦自身不需要额外模型服务。

The build produces a versioned, locally ad-hoc-signed app with source and binary fingerprints. It is not a publicly notarized installer. If macOS blocks it, verify the source and signature rather than bypassing an unknown warning. Some test suites use Node.js and Python 3. Inference is performed by the installed CLIs, not a new Focisive model service.

首次使用建议只添加一个你在终端已成功使用的伙伴，先发只读任务，检查实际返回，再开启协作。<br>
Start with one CLI that already works in your terminal. Send a read-only task, confirm a real result, and only then explore collaboration.

### 识别的本机客户端 / Recognized local clients

下列为源码中已有的启动适配入口，不是官方合作伙伴名单，也不是全部已验收兼容的声明。使用自己的账号时，CLI 版本、信任设置、模型、订阅、额度及网络条件均可能影响结果。

These are launch-adapter entries present in the source, not endorsements or universal compatibility claims. CLI versions, trust settings, accounts, selected models, allowances and network conditions all affect readiness.

| CLI | 先前构建 eed49473 实测 / Earlier live checks | 额度查询 / Quota lookup |
| --- | --- | --- |
| Antigravity (agy) | 单次严格通过 / Strict single-call pass | 此前隔离订阅检查可用 / Prior isolated subscription lookup worked |
| Codex (codex) | eed49473 单次实际启动后因额度错误退出1，原任务正确挂起；历史正向通过 / One actual start on eed49473, exit 1 with quota error; original task correctly paused; earlier positive pass | 可选 / Optional |
| Kimi Code (kimi) | 单次严格通过 / Strict single-call pass | 此前查不出 / Previously unavailable |
| MiniMax Code (mcode) | 原厂安装修复后单次严格通过 / Strict single-call pass after native CLI repair | 此前未知 / Previously unknown |
| Claude Code (claude) | 明确选择现有可用模型 deepseek-flash 后严格通过；初始默认模型不可访问 / Strict pass using explicitly selected existing deepseek-flash; original default unavailable | 此前查不出 / Previously unavailable |
| CodeBuddy (codebuddy) | 单次严格通过 / Strict single-call pass | 暂无可信查询 / No trusted lookup |

**关于模型与思考强度：** 定焦能按伙伴保存并传入模型与思考强度请求；实际生效以 CLI/服务商返回为准，选择项不等于服务端已验证的能力。

**Model and reasoning settings:** Focisive can save and send model/effort requests per agent. Actual execution depends on the CLI and provider; a selectable setting is not proof that the provider used it.

### 常见本机问题 / Common local setup issues

- MiniMax Code 0.9.2 需要与实际 Node ABI 兼容的 better-sqlite3 12.11.1 原生依赖。开发者 Mac 曾在原厂终端即出现退出码4、SQLite 原生绑定缺失，并非定焦额度问题。已从 [官方 v12.11.1 发布资产](https://github.com/WiseLibs/better-sqlite3/releases/expanded_assets/v12.11.1) 校验与现有 Node ABI / 架构匹配的二进制，原生内存 SQLite 读写后再用原厂 CLI 实测，恢复正常。其他 Mac 应首先用其实际版本的官方安装、修复流程，不能直接套用该机器的二进制版本。不要清空真实运行数据库或账号目录。
- On the developer's Mac, MiniMax Code 0.9.2 initially failed even in the original terminal (exit 4, missing SQLite native binding). Matching the installed Node ABI and architecture to [the official better-sqlite3 v12.11.1 release asset](https://github.com/WiseLibs/better-sqlite3/releases/expanded_assets/v12.11.1) and verifying an in-memory SQLite round-trip restored the original CLI. This was an actual installation repair, not a Focisive quota failure. For other Macs, follow the official install or repair procedure appropriate to that version. Do not delete live databases or account directories.

## 历史验收 / Historical verification

以下表格刻意把“代码已实现”“本机行为已测”和“真实模型已测”分开。下一次版本会更新事实，不用理论代替验收。

The table deliberately separates implementation, local behavior, and real-provider verification. Future revisions will update the evidence rather than promote a design claim into a test result.

| 功能 / Capability | 本机修复构建证据边界 / Local fix-build evidence |
| --- | --- |
| 独立并发任务与跨项目任务区 / Independent tasks and global activity | 先前构建的 Agy、MiniMax 两进程交叠，两者同时活动时只停止 MiniMax（退出15），Agy严格通过并落盘（20断言）；不证明六家同时可用 / Recorded Agy and MiniMax processes overlapped; targeted MiniMax stop (exit 15) while both active; Agy exact answer completed and persisted (20 checks). Not six-way concurrency |
| 默认只读、角色授权、原文单独共享 / Read-only defaults, routing and content permissions | 本机策略、系统防护及实际原生 UI；不构成 DLP / Local policy, OS protection and actual UI; not DLP |
| 本机 CLI 拉起与文本回复 / Native CLI text response | 先前构建的五家单次严格通过（各10断言），Codex 在同源构建实际单次调用因额度错误退出1；未独立认证服务端模型身份 / Five recorded strict singles (10 assertions each); one actual Codex call on the same source exited 1 with quota error; provider-side model identity not independently attested |
| 实际额度错误、挂起与持久保存 / Quota-error pause and persistence | 先前构建 eed49473 的 Codex 单次实际失败后，界面与磁盘的原任务均正确挂起，无自动重试；此前0.1.2/0.1.3真实耗尽与同任务手动恢复。新构建的正向调用待验 / One actual Codex failure on eed49473 correctly paused the original task in the UI and on disk without automatic retry; prior 0.1.2/0.1.3 actual exhaustion and same-task manual recovery; current positive call remains pending |
| 伙伴之间结构化转派与回执 / Structured delegation and receipts | 先前构建的五家20/20有向路线实际内容、回执和落盘通过（60次实际退出0）；严格格式10/20通过，另外10条多1个空格，独立原生UI重新打开后内容正确。Codex相关10条因实际额度错误未启动 / Previously tested five providers: 20/20 directed live content, receipts and persistence (60 process exits 0); 10/20 exact formatting, 10 one-extra-space partials reopened correctly in independent native UI. Ten Codex directions not started due to actual quota error |
| 同任务 Agy 原生会话预览 / Optional same-task Agy native session | 此前0.1.3 Agy→Codex→Agy 原生 ID 续接通过，本次确定性契约通过，未重跑该原生续接链；默认仍是有限便携上下文 / Earlier native continuation passed; current deterministic contract passed; exact native chain not rerun. Bounded portable context is default |
| 写入、取消和恢复 / Writes, cancellation and recovery | 实际本机系统边界、项目写锁、重试确认及 UI；多厂商真实写入未验 / Actual local OS boundaries, round-scoped project write lease, retry-review and UI; multi-provider live writes unverified |

尚未实现的范围：云端 OpenClaw / Hermes 节点、Intel Mac、移动端、企业权限体系、跨供应商共享原生记忆、完整模型流式过程、应用退出后持续运行和自动撤销文件操作。没有以这些方向作为本版卖点。

Not implemented: remote OpenClaw/Hermes nodes, Intel Macs, mobile apps, enterprise controls, shared native memory across providers, full model-response streaming, persistent execution after app exit, and automatic undo of file changes. None are advertised as current features.

## 安全和费用 / Safety and cost

- 定焦默认只读。在「本次授权」才能授予项目写入和协作权限。普通粘贴、引用或模型编写的 @ 名字不会授予权限；未授权内容不会作为原文自动分发。模型自己生成的交接说明仍可能包含部分内容，不是保密防漏产品。<br>
  Read-only is the default. Project writes and collaboration require explicit authorization. A pasted, quoted or model-generated @ name does not grant it. Raw content is not automatically distributed to unapproved recipients, but model-written handoffs may still quote some source material. This is not a data-loss-prevention product.
- 伙伴进程在本机运行，模型请求仍可能发到各自供应商或你所在 CLI 的配置地址。非 Codex 采用 macOS 系统防护限制已知其他 CLI 与部分敏感位置；Codex 使用自身沙盒。不是全目录读隔离、网络隔离或任意进程白名单，不能用于不可信项目或敏感资料防泄漏。<br>
  Agent processes run locally, but model requests may reach their providers or the endpoints configured in your CLI. macOS protection restricts known other-provider entry points and some sensitive locations for non-Codex agents; Codex uses its native sandbox. This is not full read isolation, network isolation or arbitrary-process confinement.
- 额度只作可选显示，查询不到、不支持或报告过期都不拦截发送。真实 CLI 返回额度耗尽或限流时，保存并挂起该步骤，恢复后由用户主动重试；不会自动重发或换模型、账号、API。使用原有 CLI 登录与设置，实际计费由 CLI 决定；未知不意味着免费，定焦不承诺账单或全部外部费用。<br>
  Quota is an optional display; unavailable, unsupported or stale readings never gate sending. Actual CLI quota or rate-limit failures preserve and pause the affected step for explicit user retry. There is no automatic replay, model/account switch or API fallback. The existing local CLI determines authentication and billing; unknown does not mean free. Focisive cannot guarantee invoices or all external tool charges.
- 聊天与附件保存在本机用户应用支持目录（<code>~/Library/Application Support/Focisive</code>），不是项目开源的一部分；停止任务不能撤销已经发生的写入。未确认写入结果时必须核对产物并明确确认重试；同厂商调用串行，同项目有写任务时按整轮持有写租约。不自动提交 Git。<br>
  Chats and attachments live in the local user's Application Support folder, not the public project. Stopping does not undo writes. Uncertain writes require explicit review before retry; same-provider invocations are serialized, and a write-enabled task retains a project lease for the round. There are no automatic Git commits.

更多细节见 [设计文档 / Design notes](DESIGN.md)。发现安全问题时，不要在公开 issue 粘贴凭证、账号信息、完整日志、私人项目路径或真实消息。

See [Design notes](DESIGN.md) for details. Never paste credentials, account data, raw logs, private project paths or actual messages into a public issue.

## 测试 / Testing

0.1.4 构建 eed49473… 独立本机回归10/10组通过：策略172/172（含30种主控→伙伴有向路由、权限、分派、回执纯测试）、解析13/13、会话64/64、真实原生安全/回复解析389/389、额度子进程12/12、生命周期17/17、失败分类26/26、真实 WKWebView 交互38/38；arm64 签名构建及资源核验通过。历史性能实测 0/2,000行、各45次变更，两次 P95=3/124ms、3/88ms、主进程峰值RSS约119.25MiB。此前同类2,000行样本出现115/127ms等波动，不承诺稳定低于100ms。30种路由是确定性授权测试，不代表30种真实模型调用均已验收。

The 0.1.4 build eed49473… passed 10/10 local suites: policy 172/172 (including all 30 directed lead-to-helper routes, authorization, handoff and receipt policy), parser 13/13, session 64/64, actual native safety/reply parsing 389/389, quota subprocess 12/12, lifecycle 17/17, failure classifier 26/26 and real WKWebView interactions 38/38. Signed arm64 build and resources verified. Real native history measurements at 0/2,000 rows and 45 mutations each gave P95 3/124ms and 3/88ms in two same-source runs and about 119.25MiB peak main-process RSS. Earlier tests measured 115/127ms at 2,000 rows, so sub-100ms stability is not guaranteed. The 30 directed routes are deterministic authorization tests, not 30 live provider calls.

在本仓库根目录执行。以下层次不混算，模拟桥接进程不会被列作真实供应商。

Run these commands in the repository root. These levels are distinct; simulated bridge processes are never counted as real provider runs.

    # Deterministic checks / 确定性、无模型调用
    bash tests/check.sh static
    bash tests/check.sh parser
    bash tests/check.sh policy
    bash tests/check.sh logic
    bash tests/check.sh session

    # Native local tests / 本机系统与原生交互，零模型推理
    bash tests/check.sh security
    bash tests/check.sh lifecycle
    bash tests/check.sh fixtures
    bash tests/check.sh local-ui
    bash tests/check.sh history

    # Build and inspect / 构建与核验
    bash tests/check.sh build

真实供应商验收使用隔离测试项目，且有独立于产品的严格 QA 预算及既有 CLI 路线确认。验收可能消耗实际额度；不能确认路线或额外费用风险时停止，绝不改成另付费 API。产品本身不会要求额度查询通过。<br>
Live-provider QA uses an isolated test workspace and an independent exact dispatch budget and operator-reviewed existing CLI route. Tests can consume real allowance. Stop when that route or added-cost risk cannot be verified; never switch to a separate metered API. Production dispatch does not require a quota query.

    # Real quota inspection; no inference / 真实额度查询，不推理
    bash tests/check.sh real --quota-only

    # Real inference; opt in individually / 选择性真实模型测试，消耗实际额度
    bash tests/check.sh real --agy
    bash tests/check.sh real --agy-files
    bash tests/check.sh real --codex
    bash tests/check.sh real --kimi-oauth
    bash tests/check.sh real --agy-codex-native
    # Real independent cross-provider tasks; no automatic model fallback
    bash tests/check.sh real --agy-codex-independent
    bash tests/check.sh real --codex-agy

    # Existing-configuration QA; separately review the exact requested route and cost first.
    # The new opt-in entries refuse to run without an operator-attested scope.
    # configured-single <agent> / configured-pair <lead> <partner> / configured-independent <survivor> <cancel-target>
    # Historical preemptive quota recovery modes have been retired.

<code>FOCISIVE_QA_COMPILE_ONLY=1</code> 只编译测试包，**不是** E2E；logic 使用模拟桥接，fixtures 使用本机测试进程。旧版隐式授权诊断保留在 legacy-logic。更多合同见 [核心策略](../tests/core-policy-contract.md) 和 [会话适配](../tests/session-adapter-contract.md)。

<code>FOCISIVE_QA_COMPILE_ONLY=1</code> compiles a QA package only; it is **not** E2E. Logic and remaining fixtures are deterministic or system-level diagnostics rather than live model acceptance. See the [core policy contract](../tests/core-policy-contract.md) and [session adapter contract](../tests/session-adapter-contract.md).

实际模型验收在同源隔离原生 QA 包中运行，有独立派发预算与实际进程记录，不是生产安装包字节级 E2E。先前构建的五家单次严格通过；20条有向链各三次实际调用，真实内容、原任务回执和落盘通过，60次进程退出0。其中10条逐字符格式完全正确，其余10条仅多一个 ASCII 空格，保留严格 PARTIAL 记录；另行打开真实 WKWebView 历史验证持久内容正确。真实独立并发测试20断言通过：两个实际进程启动相隔124ms，两者同时活动时 UI 仅定向停止 MiniMax，退出15，Antigravity 仍正常返回精确内容并保存在原任务。Codex 在最终源 eed49473 于 2026-12-29 02:33（UTC+8）启动1次实际只读进程，因额度错误退出1；原用户任务与同轮次回复已保存，真实界面和磁盘都显示挂起（reason=quota），隔离测试项目无新增文件；无自动重试或另付费 API 回退。这验证了错误路径，不是正向回复通过；涉及 Codex 的10条有向协作未启动。隔离订阅 QA 父进程可移除单个继承的 Google Cloud 项目环境变量，不改全局环境、不增加付费 API；无模型调用的系统/契约测试不混计为真实模型。

Live inference ran in a same-source isolated native QA bundle with an independent dispatch budget and actual process records, not byte-identical E2E of the installed production app. Five single calls strictly passed. Each of 20 directed chains used three actual calls: content, original-turn receipts and persistence passed, with 60 process exits 0. Ten outputs matched exactly; ten had one extra ASCII space and remain strict PARTIAL, with separately reopened actual WKWebView histories verifying persisted content. Real independent concurrency passed 20 checks: two native starts 124ms apart; the UI stopped only MiniMax while both were active (exit 15); Antigravity completed its exact answer and persisted to the original task. On final source eed49473 at 02:33 (UTC+8) on 2026-12-29, one actual read-only Codex process started and exited 1 with a quota error. The original user task and same-turn reply persisted; both the actual UI and disk showed the task paused (reason=quota), with no files added to the isolated test project, automatic retry or separate metered API fallback. This verifies the failure path, not a successful response; the ten directed chains involving Codex were not started. The isolated QA parent may remove one inherited Google Cloud project environment variable without changing global settings or adding a metered API; local system and deterministic checks are not counted as live inference.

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
