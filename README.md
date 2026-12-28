<div align="center">
  <img src="assets/Focisive.png" width="94" height="94" alt="Focisive logo">
  <h1>定焦 · Focisive</h1>
  <p><strong>聚焦一处，自己决策。</strong><br><strong>One place to focus. You're the one who decides.</strong></p>
  <p><code>macOS · Apple Silicon</code> &nbsp; <code>0.1.2 · Beta</code> &nbsp; <code>MIT</code></p>
</div>

定焦是一款给个人使用的轻量多 AI 编程助手桌面应用。它让你在一个聊天界面里调用自己 Mac 上已经安装的 AI CLI，随时切换主控伙伴，让伙伴在明确授权后互相协作，并保留自己的决策权。

Focisive is a lightweight, multi-agent desktop companion for individuals. Work with the AI coding CLIs you already have on your Mac, choose any one as the lead for a task, and let agents collaborate within the permissions you set. You stay in charge.

[为什么做它 / Why Focisive](#为什么做它--why-focisive) · [体验流程 / Workflow](#体验流程--workflow) · [运行 / Quick start](#运行--quick-start) · [能力验真 / Verification](#能力验真--verification) · [致谢 / Credits](#致谢--credits)

> **开发者测试版 / Developer beta** — 0.1.2 在一台 Apple Silicon Mac 上完成了本机测试，并验证了真实 Antigravity 文本调用及真实 Codex 额度耗尽后的任务挂起。目前不代表六家供应商均已真机跑通。界面目前为简体中文，本 README 为中英双语。
>
> 0.1.2 has been tested on one Apple Silicon Mac, including a real Antigravity text request and a real exhausted Codex subscription that pauses work without dispatching inference. This is not a six-provider compatibility claim. The current UI is in Simplified Chinese; this README is bilingual.

<div align="center">
  <img src="docs/images/focisive-overview.png" alt="Actual Focisive local UI with neutral artwork, isolated fresh profile and unsent draft" width="850">
  <p>真实本机界面，中立图标、独立空状态、未发送示例草稿；展示 CLI 发现，不代表六家模型验收通过。<br>Actual local UI, neutral artwork, isolated fresh profile, unsent draft; CLI discovery, not six-provider acceptance.</p>
</div>

## 为什么做它 / Why Focisive

我是 HANK。这款应用最初是为自己做的。我常常同时使用多个 AI 工具：一个写代码、一个审查、一个帮忙定位问题。工具多了以后，需要面对的窗口和选择却比以前更多。

I'm HANK, and I originally built this for myself. I often use one AI to write code, another to review it, and a third to investigate a problem. The more tools I accumulated, the more windows and decisions competed for my attention.

我喜欢 Grok Bot 所呈现的聊天式协作：我不必在任务面板里分配每一件事，也不必固定某一位 AI 永远做主控。我想借鉴这种交互思想，在自己的 Mac 上让已经拥有的 CLI 协作，同时保留账号、项目、授权和付费方式的边界。

I liked the conversational style of delegation demonstrated by Grok Bot. I don't want to allocate every little task on a board or appoint a permanent supervisor. I wanted to bring that interaction idea to the CLIs I already use on my Mac, while keeping accounts, projects, permissions and billing separate.

**三件事：一个聊天入口，多个独立任务，一个由人掌握的决策权。**

**Three things: one conversation interface, multiple independent tasks, and final decisions that belong to the person.**

- **不固定主控。** 每条任务可以选不同的伙伴；授权后主控可以找其他伙伴协助，不需要用户手工来回搬运每条结果。<br>
  **No permanent lead.** Choose a lead for each task and let it request authorized help rather than moving every result by hand.
- **不必一直等。** 发出 A 的任务之后，可以继续安排 B 或 C；无冲突的任务并发，存在项目读写冲突的则排队。<br>
  **Keep working.** After assigning A, move on to B or C. Independent work can overlap; conflicting project reads and writes are queued.
- **不再增加一个大工作台。** 不建流程画布、企业组织架构、云端执行服务或新模型代理商；有用的信息呈现在聊天与任务区，复杂设置按需打开。<br>
  **No extra control center.** No workflow canvas, enterprise org chart, hosted execution service or new model reseller. Show useful information in the chat and task area; reveal advanced controls when needed.

<div align="center">
  <img src="docs/share-card.png" alt="Focisive design illustration, not an application screenshot" width="620">
  <p>设计概念图，非应用截图 / Design illustration, not an application screenshot.</p>
</div>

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

- Apple Silicon（arm64）Mac。构建目标为 macOS 13+，目前只在开发者的一台 Mac 上实测；不承诺所有 macOS 版本。<br>
  Apple Silicon Mac (arm64), with macOS 13+ as the build target. Only the developer's present Mac has been tested.
- Apple Command Line Tools / Swift，如未安装，执行 <code>xcode-select --install</code>。<br>
  Install Apple Command Line Tools / Swift if needed.
- 按需自行安装、登录、验证 CLI。无需安装全部成员。定焦不赠送额度，不替代官方订阅，也不替你切换计费来源。<br>
  Install, sign in to, and verify the CLIs you actually want. You don't need all of them. Focisive supplies no model allowance, replaces no subscription, and does not switch billing routes for you.

### 从源码构建 / Build from source

从 GitHub 获取 [HankGuo/Focisive](https://github.com/HankGuo/Focisive) 的源码；已经拥有本地源码时，直接从构建命令开始。<br>
Get the source from [HankGuo/Focisive](https://github.com/HankGuo/Focisive). If you already have the checkout, start at the build command.

    git clone https://github.com/HankGuo/Focisive.git
    cd Focisive
    # Run in the repository root / 在仓库根目录执行
    FOCISIVE_BRAND_ASSETS=neutral bash candidate/build.sh
    bash tests/check.sh verify
    open build/Focisive-0.1.2.app

构建产物是本机 ad-hoc 签名的版本化应用，并生成源码及二进制指纹；不是经 Apple 公证的公开安装包。如果遇到系统阻止，请先检查源码、来源和系统提示，不要绕过不明签名。Node.js 与 Python 3 用于相关测试；通过已安装 CLI 完成推理，定焦自身不需要额外模型服务。

The build produces a versioned, locally ad-hoc-signed app with source and binary fingerprints. It is not a publicly notarized installer. If macOS blocks it, verify the source and signature rather than bypassing an unknown warning. Some test suites use Node.js and Python 3. Inference is performed by the installed CLIs, not a new Focisive model service.

首次使用建议只添加一个你在终端已成功使用的伙伴，先发只读任务，检查实际返回，再开启协作。<br>
Start with one CLI that already works in your terminal. Send a read-only task, confirm a real result, and only then explore collaboration.

### 识别的本机客户端 / Recognized local clients

下列为源码中已有的启动适配入口，不是官方合作伙伴名单，也不是全部已验收兼容的声明。使用自己的账号时，CLI 版本、信任设置、模型、订阅、额度及网络条件均可能影响结果。

These are launch-adapter entries present in the source, not endorsements or universal compatibility claims. CLI versions, trust settings, accounts, selected models, allowances and network conditions all affect readiness.

| CLI | 调用状态 / Live status for 0.1.2 | 额度查询 / Quota lookup |
| --- | --- | --- |
| Antigravity (agy) | 已验证一次只读文本 / One real read-only text request passed | 官方数据路径，已验 / Official route, checked |
| Codex (codex) | 实际额度耗尽挂起已验；正向推理待验 / Actual exhausted-account pause verified; positive inference pending | 官方默认 ChatGPT 账号路径，已验 / Official default ChatGPT account route, checked |
| Kimi Code (kimi) | 启动适配；正向未验 / Adapter present; positive inference not verified | CLI 查询/解析已实现，当前账号未验 / CLI query/parser implemented; current account unverified |
| MiniMax Code (mcode) | 启动适配；正向未验 / Adapter present; positive inference not verified | CLI 查询/解析已实现，当前账号未验 / CLI query/parser implemented; current account unverified |
| Claude Code (claude) | 启动适配；正向未验 / Adapter present; positive inference not verified | CLI 查询/解析已实现，当前账号未验 / CLI query/parser implemented; current account unverified |
| CodeBuddy (codebuddy) | 启动适配；正向未验 / Adapter present; positive inference not verified | 暂无可信余额查询 / Not supported as a trusted balance query |

**关于模型与思考强度：** 定焦能按伙伴保存并传入模型与思考强度请求；实际生效以 CLI/服务商返回为准，选择项不等于服务端已验证的能力。

**Model and reasoning settings:** Focisive can save and send model/effort requests per agent. Actual execution depends on the CLI and provider; a selectable setting is not proof that the provider used it.

## 能力验真 / Verification

以下表格刻意把“代码已实现”“本机行为已测”和“真实模型已测”分开。下一次版本会更新事实，不用理论代替验收。

The table deliberately separates implementation, local behavior, and real-provider verification. Future revisions will update the evidence rather than promote a design claim into a test result.

| 功能 / Capability | 0.1.2 证据边界 / Evidence boundary |
| --- | --- |
| 独立并发任务与跨项目任务区 / Independent tasks and global activity | 本机原生 UI 与调度、状态策略通过验证；旧版真并发是历史证据，不替代本版本真多模型并发 / Verified in native UI and scheduling policy; prior-release live concurrency is not current multi-provider E2E |
| 默认只读、角色授权、原文单独共享 / Read-only defaults, routing and content permissions | 本机策略与系统防护测试 / Local policy and OS protection tests |
| 本机 CLI 拉起与文本回复 / Native CLI text response | 实际 Antigravity 已通过一次 / One actual Antigravity request passed |
| 额度耗尽、停止派发、持久保存 / Exhausted-quota pause and persistence | 已使用实际耗尽的 Codex 账号验证，包括重启后同任务保持挂起、无推理；实际重置后完成仍待验 / Verified using an exhausted Codex account, including restart without inference; completion after refill remains pending |
| 伙伴之间结构化转派与回执 / Structured delegation and receipts | 策略与回执合同已验；真实跨厂商闭环待验 / Policy and receipt contract verified; live cross-provider round trip pending |
| 同任务 Agy 原生会话预览 / Optional same-task Agy native session | 确定性合同已验，真实服务商原生续接待验；默认是有限的便携上下文 / Deterministic contract tested, live provider continuation pending; bounded portable context remains the default |
| 写入、取消和恢复 / Writes, cancellation and recovery | 本版真实本机过程与系统边界测试；旧版真实文件/取消有历史证据，本版本多供应商写入待验 / Current local process and OS-boundary tests; prior live file/cancel evidence is historical, current multi-provider write E2E pending |

尚未实现的范围：云端 OpenClaw / Hermes 节点、Intel Mac、移动端、企业权限体系、跨供应商共享原生记忆、完整模型流式过程、应用退出后持续运行和自动撤销文件操作。没有以这些方向作为本版卖点。

Not implemented: remote OpenClaw/Hermes nodes, Intel Macs, mobile apps, enterprise controls, shared native memory across providers, full model-response streaming, persistent execution after app exit, and automatic undo of file changes. None are advertised as current features.

## 安全和费用 / Safety and cost

- 定焦默认只读。在「本次授权」才能授予项目写入和协作权限。普通粘贴、引用或模型编写的 @ 名字不会授予权限；未授权内容不会作为原文自动分发。模型自己生成的交接说明仍可能包含部分内容，不是保密防漏产品。<br>
  Read-only is the default. Project writes and collaboration require explicit authorization. A pasted, quoted or model-generated @ name does not grant it. Raw content is not automatically distributed to unapproved recipients, but model-written handoffs may still quote some source material. This is not a data-loss-prevention product.
- 伙伴进程在本机运行，模型请求仍可能发到各自供应商或你所在 CLI 的配置地址。非 Codex 采用 macOS 系统防护限制已知其他 CLI 与部分敏感位置；Codex 使用自身沙盒。不是全目录读隔离、网络隔离或任意进程白名单，不能用于不可信项目或敏感资料防泄漏。<br>
  Agent processes run locally, but model requests may reach their providers or the endpoints configured in your CLI. macOS protection restricts known other-provider entry points and some sensitive locations for non-Codex agents; Codex uses its native sandbox. This is not full read isolation, network isolation or arbitrary-process confinement.
- 确认某套餐窗口耗尽时保存并挂起，不会因为预计重置时间到了就自动重发。已知 API 计费、计费不明和余额不能确认时，需要适用的风险确认；未知不表示免费。定焦不保证最终账单，也不拦截全部外部工具的费用。<br>
  A confirmed exhausted allowance saves and pauses work, with no automatic replay at the estimated reset. Known API billing, unverified billing or unconfirmed applicable allowance require appropriate risk acknowledgement. Unknown is not free; Focisive cannot guarantee the final invoice or prevent all external tool charges.
- 聊天与附件保存在本机用户应用支持目录（<code>~/Library/Application Support/Focisive</code>），不是项目开源的一部分；停止任务不能撤销已经发生的写入。不自动提交 Git。<br>
  Chats and attachments live in the local user's Application Support folder, not the public project. Stopping a task does not undo writes that already occurred. There are no automatic Git commits.

更多细节见 [设计文档 / Design notes](docs/DESIGN.md)。发现安全问题时，不要在公开 issue 粘贴凭证、账号信息、完整日志、私人项目路径或真实消息。

See [Design notes](docs/DESIGN.md) for details. Never paste credentials, account data, raw logs, private project paths or actual messages into a public issue.

## 测试 / Testing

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
    bash tests/check.sh real --codex-agy

    # Recovery using your own previously verified exhausted-task QA directory
    bash tests/check.sh real --codex-restore-zero /path/to/own-isolated-exhausted-qa
    bash tests/check.sh real --codex-resume-exhausted /path/to/own-isolated-exhausted-qa

<code>FOCISIVE_QA_COMPILE_ONLY=1</code> 只编译测试包，**不是** E2E；logic、fixtures、旧诊断入口用于纯测试或合成进程测试。更多合同见 [核心策略](tests/core-policy-contract.md) 和 [会话适配](tests/session-adapter-contract.md)。

<code>FOCISIVE_QA_COMPILE_ONLY=1</code> compiles a QA package only; it is **not** E2E. The logic, fixtures and legacy diagnostics use deterministic or synthetic state/processes. See the [core policy contract](tests/core-policy-contract.md) and [session adapter contract](tests/session-adapter-contract.md).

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

定焦未引入这些框架的运行时，没有复制上述交互产品的源码或 UI，不声称实现完整 ACP 协议。回执模块是独立实现；固定源码修订号、文件、许可及具体启发见 [设计文档](docs/DESIGN.md)。

Focisive does not bundle these framework runtimes, copy the referenced interaction products' source/UI, or claim full ACP implementation. Its receipt module was implemented independently. The [design notes](docs/DESIGN.md) list pinned source revisions, files, licenses and their specific influence.

## 参与 / Contributing

欢迎真实使用反馈，优先级：**任务能否可靠做完 > 权限与费用是否清楚 > 用户要切多少窗口 > 新增多少功能。** 适合尝试的议题：CLI 版本兼容、真实账户恢复、真实协作闭环、轻量界面和更清楚的错误状态。暂不计划扩张成企业/云端全能平台。

Real usage feedback is welcome. Priorities: **reliable task completion > clear permissions and cost > fewer windows > more features.** Useful contributions include CLI version compatibility, real-account recovery, real collaboration, a lighter UI, and clearer error states. Turning this into an all-purpose cloud or enterprise platform is not the current goal.

报告问题时，请附操作系统/CLI/应用版本、用合成数据重现的步骤、预期和实际结果，以及是否真实经过模型。不要提交敏感信息或私人品牌素材。在仓库实际公开后使用 [Issues](https://github.com/HankGuo/Focisive/issues)。公开传播素材见 [项目分享 / Share kit](docs/SHARE.md)。

When reporting a bug, include OS, CLI and app versions, reproducible steps with synthetic data, expected and observed behavior, and whether a real model was invoked. Never submit secrets or private brand assets. Use [Issues](https://github.com/HankGuo/Focisive/issues) once the repository is public. See the [share kit](docs/SHARE.md) for public project material.

[MIT License](LICENSE) · Copyright (c) 2026 HANK. 第三方产品名称仅表示相应 CLI，不表示官方合作或品牌授权。公开源码使用中立伙伴图标；用户自行导入的第三方图形不属于 MIT 代码授权。<br>
Third-party product names identify the relevant CLIs only; no affiliation or brand license is implied. Public source uses neutral agent icons. Privately imported third-party marks are not covered by the code's MIT license.

<div align="center">

**聚焦技术，但不被技术分散注意力。**<br>
**Stay focused on the work, not on operating the tools.**

</div>
