<div align="center">
  <img src="assets/Focisive.png" width="86" alt="Focisive logo">
  <h1>定焦 · Focisive</h1>
  <p><strong>聚焦一处，自己决策。</strong><br><strong>One place to focus. Your call.</strong></p>
  <p>macOS · Apple Silicon · 0.1.4 beta · MIT</p>
  <p><a href="https://github.com/HankGuo/Focisive/actions/workflows/ci.yml"><img alt="Public GitHub CI (deterministic, not provider inference)" src="https://github.com/HankGuo/Focisive/actions/workflows/ci.yml/badge.svg"></a></p>
  <p><a href="#快速开始--quick-start">快速开始 / Quick start</a> · <a href="docs/GUIDE.md">使用指南 / Guide</a> · <a href="docs/DESIGN.md">设计 / Design</a> · <a href="docs/SHARE.md">传播素材 / Share kit</a></p>
</div>

定焦是一个轻量的本机多 Agent 聊天工作台。调用已安装的 AI CLI，主控由你选，任务可以并行，最终由你决策。

Focisive is a lightweight Mac workspace for the AI CLIs you already use. Choose the lead, run independent tasks, and keep the final decision yours.

<div align="center">
  <a href="docs/images/focisive-demo.mp4"><img src="docs/images/focisive-demo.gif" width="940" alt="Animated preview of the actual Focisive UI showing a previously verified Antigravity response, provider selection and unsent example drafts"></a>
  <p><a href="docs/images/focisive-demo.mp4"><strong>▶ 完整录屏 / Full walkthrough (43s · MP4)</strong></a> · <a href="docs/images/focisive-overview.png">界面原图 / UI screenshot</a></p>
  <p><sub>实际 0.1.2 界面录制，回放已验证的 Antigravity 真实回复，其他草稿未发送。不是新的推理或跨厂商完成证明。<br>Actual 0.1.2 UI capture with a previously verified Antigravity response. Other drafts are unsent; no new inference or cross-provider completion.</sub></p>
</div>

## 为什么做它 / Why Focisive

我是 HANK。我的 Mac 上有好几个 AI 工具，写代码、审查、排错各有擅长。我不想在它们之间不断切换，也不想再当一次 AI 的调度员。

I'm HANK. I use several AI tools for coding, review and debugging. I wanted to stop switching windows and acting as their dispatcher.

| 任你选择 / Any agent can lead | 无需等待 / Independent tasks | 你来拍板 / Stay in charge |
| :--- | :--- | :--- |
| 每条任务独立主控 | 无冲突的任务并行 | 权限、共享与可选额度可见 |
| Choose a lead per task | Compatible work overlaps | Explicit permissions, sharing, optional quota display |

<p align="center"><img src="docs/images/workflow.png" width="940" alt="Design: independently choose agent A for one task, optionally delegate to C, and run agent B independently; return lead answers for human decision"></p>

## 它怎样工作 / How it works

<p align="center"><img src="docs/images/architecture.png" width="940" alt="Architecture: a native Mac app routes tasks through explicit permissions (quota display is optional) to locally installed CLI processes, saves task state locally, and shows results to the user; the CLIs may connect to provider endpoints"></p>

- **原生 Mac 小应用 / Native Mac app:** Swift、AppKit、WebKit；无自建模型服务或独立数据库。 No model gateway or external database.
- **账号各归其主 / Keep your accounts:** Codex、Antigravity、Kimi Code、MiniMax Code、Claude Code、CodeBuddy 启动适配入口；使用你自己的 CLI 与订阅。 Adapter entries, not universal compatibility guarantees.
- **授权不是一句 @ / Authorization is explicit:** 默认只读，写入、协作和原文共享需明确授权。 Read-only by default; writes, delegation and content sharing require explicit consent.

## 快速开始 / Quick start

Apple Silicon Mac · macOS 13+ 构建目标 / build target · Xcode Command Line Tools · 至少一个已登录 CLI / one signed-in CLI.

```bash
git clone https://github.com/HankGuo/Focisive.git
cd Focisive
bash candidate/build.sh
bash tests/check.sh verify
open build/Focisive-0.1.4.app
```

选择一个非敏感工程目录与伙伴，先试一道只读任务，再启用协作。源码 beta，未公证；界面目前为简体中文。

Choose a non-sensitive project and agent. Try a read-only task first, then enable collaboration. Source beta; not notarized. Current UI: Simplified Chinese.

## 目前的验收范围 / What is verified

**0.1.4 beta · 开发者 Mac 验收，源码指纹 eed49473…（2026-12-29）**

**0.1.4 beta · Developer Mac verification, source fingerprint eed49473… (2026-12-29)**

| 真实记录 / Actual evidence | 状态 / Status |
| --- | --- |
| Antigravity、Kimi、MiniMax、Claude、CodeBuddy 单次真实只读 / Five actual read-only calls | 5/5 严格通过 / Strict pass |
| 五家之间 20 条有向协作 / 20 directed cross-provider delegations | 60 次实际启动并退出 0；20/20 内容、回执、持久化通过，其中严格输出格式 10/20，另外 10 条仅多一个空格 / 60 actual successful processes; 20/20 content, receipt and persistence; 10/20 exact formatting, 10 with one extra space |
| Antigravity + MiniMax 独立并行、定向取消 / Independent overlap and targeted cancellation | 两个真实进程同时活动，只停止 MiniMax（退出15），Antigravity 精确返回并落盘 / Two actual overlapping processes; only MiniMax stopped (exit 15); Antigravity exact response persisted |
| Codex | eed49473 实际启动1次、退出1（额度错误），原任务在界面和磁盘正确挂起，无自动重试；正常回复及涉及 Codex 的10条有向协作未验证。此前正向、定向取消及恢复为历史证据 / One actual process on eed49473, exit 1 (quota error), original task correctly paused in the UI and on disk, no automatic retry; a successful reply and the ten Codex-directed chains remain unverified. Earlier positive inference, targeted cancellation and recovery are historical evidence |
| 30 种有向策略测试 / 30 directed policy cases | 30/30 确定性测试，不是真实模型全矩阵 / Deterministic tests, not a full live model matrix |

真实验收使用同源隔离测试包、现有 CLI 和账号，没有 Mock 或另付费 API 回退。Claude 使用明确选定的现有可用模型。结果不是所有机器、版本、模型的兼容保证；定焦不提供全面读隔离或账单保证。云端节点未接入。

Live QA uses an isolated same-source test bundle, existing CLI accounts, no mocks or separate metered API fallback. Claude uses an explicitly selected available model. This is not a compatibility guarantee for every machine, version or model, comprehensive read isolation, or an invoice guarantee. Remote nodes are not integrated.

[完整验真、测试命令与使用边界 / Full verification, test commands & limits →](docs/GUIDE.md)

## 灵感与致谢 / Inspiration & credits

聊天式协作灵感来自 [Grok Bot](https://grok.com/news/designing-grok-bot)。感谢 [T3 Code](https://github.com/pingdotgg/t3code)、[Orca](https://github.com/stablyai/orca)、[ACP](https://github.com/agentclientprotocol/agent-client-protocol)、[Mira](https://mira.pro/docs/messaging) 和 [CC Switch](https://github.com/farion1231/cc-switch) 的设计启发。定焦独立实现，未集成这些框架运行时；详见[开源借鉴 / References](docs/DESIGN.md#5-开源借鉴与可核验出处--inspiration-and-reproducible-references)。

Inspired by conversational delegation in Grok Bot and the engineering ideas behind the projects above. Focisive is independently implemented; none of these frameworks are bundled.

Third-party marks identify the corresponding CLI only; no affiliation or license is implied. 第三方商标仅用于识别对应 CLI。

[MIT License](LICENSE) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Issues](https://github.com/HankGuo/Focisive/issues) · [Share kit](docs/SHARE.md)

<div align="center"><strong>Stay focused on the work, not on operating the tools.</strong><br>聚焦你真正想做的事。</div>
