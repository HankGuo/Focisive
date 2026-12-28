<div align="center">
  <img src="assets/Focisive.png" width="88" alt="Focisive">
  <h1>定焦 · Focisive</h1>
  <p><strong>六个 AI 伙伴，一个对话窗口。</strong><br>One Mac workspace for the AI CLIs you already use.</p>
  <p>Apple Silicon · macOS 13+ · 0.1.4 beta · MIT</p>
  <p><a href="#快速开始--quick-start">快速开始</a> · <a href="docs/GUIDE.md">使用指南 / Guide</a> · <a href="docs/DESIGN.md">架构 / Design</a> · <a href="docs/QA-0.1.4.md">测试记录 / Tests</a></p>
</div>

[![定焦 0.1.4 操作演示，使用模拟回信 / Native UI with sample replies](docs/images/focisive-demo.gif)](docs/images/focisive-demo.mp4)

<p align="center"><a href="docs/images/focisive-demo.mp4">▶ 23 秒演示 / Watch MP4</a> · <a href="docs/images/focisive-overview.png">查看原图 / Screenshot</a><br><sub>0.1.4 原生界面实录，回信为演示数据。Native UI capture with simulated replies.</sub></p>

## 试一题 / Try it

> 登录页即将上线，最该补哪两条测试？

1. **选主控。** 点开 Codex，直接输入问题。侧栏里任一已添加的伙伴都可以主控。
2. **邀请复核。** 点输入框的 `@`，选择 Kimi 和 Claude Code。在「本次授权」里确认谁能看到原文，保持只读。手打名字不会派单。
3. **去做另一件事。** 切到 Antigravity 起草新任务。回来先读主控结论，展开「协作记录」核对每个人的原话。

Choose a lead, invite reviewers through the picker, then switch chats while they work. Expand the final answer to check individual replies.

## 快速开始 / Quick start

需要 Apple Silicon Mac、Xcode Command Line Tools，以及至少一个已登录的 CLI。当前为简体中文界面的源码测试版，尚未公证。

Requires Xcode Command Line Tools and one signed-in CLI. Build from source. Simplified Chinese UI, no notarization.

```bash
git clone https://github.com/HankGuo/Focisive.git
cd Focisive
bash candidate/build.sh
bash tests/check.sh verify
open build/Focisive-0.1.4.app
```

首次启动点「添加伙伴」，选择本机扫描到的客户端。当前适配 **Codex、Antigravity、Kimi Code、MiniMax Code、Claude Code、CodeBuddy**。能找到命令不代表账号、模型和额度接口都可用。

## 一条消息怎样流转 / How it works

![本机任务分派、授权、CLI 进程和回信路径 / Local routing and provider boundaries](docs/images/architecture.png)

- **共享范围由你决定。** 协作可以共用项目目录和说明。默认只读，原文分享、转派和写入分别授权。停止任务不会撤销已有写入。
- **额度按账号查询。** `/usage` 只在支持时显示。遇到实际限流，任务暂停，恢复后由你重试。
- **本机调度，厂商执行。** CLI 可能联网并使用现有账号计费。先在非敏感目录试用。

Your Mac stores task history and launches the selected CLIs. They may contact providers and incur charges. Review sharing and write access before sending.

[![Offline macOS CI](https://github.com/HankGuo/Focisive/actions/workflows/ci.yml/badge.svg)](https://github.com/HankGuo/Focisive/actions/workflows/ci.yml) · [当前构建的离线验证](docs/QA-0.1.4.md) · [历史真实账号记录](docs/GUIDE.md) · [传播素材](docs/SHARE.md)

[设计参考与致谢 / Credits](docs/DESIGN.md#5-开源借鉴与可核验出处--inspiration-and-reproducible-references) · [Third-party marks](NOTICE) · [MIT](LICENSE) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)
