# 定焦 Focisive · 发布文案 / Launch copy

> **使用说明（不随文发布）**：以下中英文是分别可复制的发布稿。GitHub 链接指向此前公开仓库。本机同源修复构建尚未公开推送；以下长文提及最新本机结果时明确区分，不代表链接所指源码已更新。0.1.3 是个人早期 beta，不是全平台兼容承诺。配图 `docs/share-card.png` 仅使用项目自有标识，是协作概念图，不是产品截图；另可搭配首页的架构图、协作图与实际演示视频。
>
> **Release note (not for posting):** Copy either language as appropriate. The link points to the earlier public repository. The local same-source fix build has not been publicly pushed; the long-form copy distinguishes its latest local evidence from the public source. 0.1.3 is an early personal beta, not a compatibility guarantee. The share card, architecture and workflow images can accompany the demo. The card uses our own mark and illustrates the concept; it is not a product screenshot.

## 1. X / Twitter

### 中文（单帖）

Mac 上装了六个 AI 工具，最后我想要的只是一个聊天窗口。于是我做了定焦 Focisive：任选主控、并行任务、授权协作，最后自己拍板。用已有 CLI 和订阅。Apple Silicon 开源 beta，欢迎实测。

https://github.com/HankGuo/Focisive

### English (single post)

Six AI tools on my Mac. What I wanted was one chat window. So I built Focisive: choose the lead, assign independent tasks, authorize help and make the final call. Uses your installed CLIs. Open-source Apple Silicon beta.

https://github.com/HankGuo/Focisive

## 2. 微信公众号 / Long-form introduction

### 中文稿

# 我不想再当 AI 工具的调度员了，做了个自己的 Mac 小工具

我是 HANK，一个从 2023 年开始折腾 AI 的软件工程师。

我的 Mac 上装过一堆 AI 工具：Codex、Antigravity、Kimi Code、MiniMax Code、Claude Code、CodeBuddy……每家都有擅长的事。我不想为了统一入口而放弃现有工具，更不想为了使用它们，把时间全花在切窗口、查订阅额度、复制上下文上。

用过聊天式的多 Agent 协作产品之后，我发现自己真正喜欢的交互其实很简单：跟一个伙伴说话，让它找另一个伙伴帮忙。我可以同时给不同伙伴安排事情，不用等前一个结束。最后把结果交回来，我来做判断。

于是有了 **定焦 Focisive**。名字来自 Focus 和 Decisive，聚焦一处，自己决策。

## 用它做什么？

举个例子，我有一个待检查的工程：

1. 选工作目录，找一个伙伴做主控，让它梳理需求。
2. 明确授权它邀请另一个伙伴审查代码；同时，我也可以独立安排其他任务。
3. 在一个任务区看谁正在干活、谁遇到问题。协作完成时先看主控结论，再按需要展开中间结果。
4. 我决定下一步要不要改代码、切模型或者继续追问，而不是让 AI 替我决定。

底层还是你自己安装并登录的本地 CLI，订阅仍归原厂。Focisive 不提供新模型、不代售 Token，也不会因为聊天里出现一个 @ 就默认向其他伙伴共享你的原话。默认只读，写入、允许转派、共享给哪些伙伴，由你为当前任务明确授权。

## 现在不是什么？

这不是要取代各家的 IDE 或原生客户端，也不是做企业级工作流。现阶段只为 Apple Silicon Mac 和个人使用设计，先不做云端、Intel 和企业版本。

0.1.3 仍是早期 beta。此前构建真实验证过 Codex 耗尽挂起、恢复后手动重试完成，以及一次 Agy→Codex→Agy 真实依赖调用和原生续接。我的本机同源修复构建还独立测试了 Codex 单次响应、Agy 和 Codex 两个真实任务并行，定向取消 Codex、Agy 正常完成；这份修复源码尚未推送到公开 GitHub。其他四家正向推理以及当前源码的依赖链、恢复仍待复验。计费跟随各厂商，未知不表示免费；应用不是完全隔离的安全沙箱，请先用非敏感项目。

为什么叫定焦？是因为我更希望 AI 把事情推着走，而不是逼我把注意力切成六份。

项目开源在 GitHub。如果你也是手里有好几个 AI 工具、有点厌倦切窗口的工程师，欢迎用自己的非敏感测试工程试一试。最有价值的反馈不是一句好用，而是告诉我：你在哪一步必须重新打开原来的工具？或者哪一步卡住了？

GitHub：https://github.com/HankGuo/Focisive

HANK（五花肉）

---

### English draft

# I got tired of being the dispatcher for my AI tools, so I built my own Mac app

I'm HANK, a software engineer who has been exploring AI tools since 2023.

I've installed Codex, Antigravity, Kimi Code, MiniMax Code, Claude Code, CodeBuddy and more on my Mac. Each has its strengths. I don't want to give them up just to get a unified interface, or spend all my time switching windows, checking usage limits and copying context.

Chat-first multi-agent products made me realize how simple the interaction I want is. I can ask one agent to work on something, let it ask another for help, and assign a separate task without waiting for the first. The results come back to me, and I decide what happens next.

That's why I built **Focisive**. The name combines Focus and Decisive: focus in one place, decide for yourself.

## What would I use it for?

Imagine a code project I want to review:

1. Choose the working directory and a lead agent to understand the problem.
2. Explicitly allow it to invite another agent to review the code. I can assign other independent tasks at the same time.
3. Use one task area to see who's working and what needs attention. Read the lead's final output first, then expand the collaborators' findings if needed.
4. I decide whether to edit the code, change models or ask another question.

Focisive uses the local CLIs you install and sign in to yourself. Your subscriptions stay with the original providers. It doesn't supply a model or sell tokens. An @ mention in plain text does not authorize forwarding your message to another agent. Read-only is the default; you explicitly control writing, delegation and who can receive shared content for the current task.

## What's it not?

It isn't meant to replace anyone's IDE or native client, and it isn't an enterprise workflow platform. It's currently designed for personal use on Apple Silicon Macs. Cloud agents, Intel and enterprise deployment are deferred.

0.1.3 is an early beta. Earlier builds verified a real exhausted Codex task, manual recovery after refill and one real dependent Agy→Codex→Agy round trip with native continuation. My local same-source fix build also independently verified a single Codex response and two real Agy/Codex tasks running in parallel, stopping Codex while Agy completed. That fix source has not yet been pushed to public GitHub. Positive inference for the other four providers and current-source revalidation of the dependent chain and refill remain outstanding. Billing follows providers; unknown does not mean free. This app is not a fully isolated security sandbox. Use a non-sensitive test project.

I call it Focisive because I'd rather have my AI tools move the work forward than force me to split my attention six ways.

The project is open source on GitHub. If switching between AI tools is also frustrating you, try it on a non-sensitive project. My favorite feedback is specific: at what step did you need to return to the original client? Where did you get stuck?

GitHub: https://github.com/HankGuo/Focisive

HANK

## 3. 三组可复制标题与短介绍 / Three headline and blurb options

### 01 · 切窗口的痛点 / Less switching（推荐首发）

**标题：** 我的 Mac 上装了六个 AI 工具，最后我想要的只是一个聊天窗口

**短介绍：** 定焦 Focisive，把已安装的多个 AI CLI 放进一个轻量协作入口。任选主控、安排任务、看结果，不要求你更换原有订阅。个人 beta，Apple Silicon Mac。

**Headline:** Six AI tools on my Mac. What I wanted was one chat window.

**Blurb:** Focisive is a lightweight workspace for the AI CLIs you already use. Choose a lead, assign tasks, read results and keep your existing subscriptions. Early personal beta for Apple Silicon Macs.

### 02 · 个人主控 / Human in charge

**标题：** 让 AI 彼此协作，但最后拍板的人还是我

**短介绍：** 选谁主控、谁能帮忙、谁能看本轮内容、能不能写文件，由用户决定。定焦围绕人来组织工作，不把个人工具做成企业审批系统。

**Headline:** Let AI agents work together. Keep the final decision yours.

**Blurb:** Focisive lets you choose the lead, authorize helpers, control shared content and approve project writes. A personal collaboration workspace, not an enterprise approval system.

### 03 · 多订阅原生接入 / Your existing tools

**标题：** 不换模型，不增加一份 AI 订阅：我想做个更轻的协作入口

**短介绍：** 沿用本机 CLI 和各厂商订阅，在同一个任务区查看进度和结果。额度、身份、可能计费分别核对，不把未知当免费。个人早期 beta，欢迎参与测试。

**Headline:** Keep your AI models and subscriptions. Change the way you work with them.

**Blurb:** Use your locally installed CLIs, with tasks and results in one place. Usage, account state and potential charges are checked rather than assumed. Early personal beta; test feedback welcome.

## 4. 30 秒项目自我介绍 / 30-second pitch

### 中文

我是 HANK。定焦 Focisive 是我给自己做的一个 Mac 小工具。如果你跟我一样，手上有多个 AI CLI，却经常被切窗口、复制上下文搞得心烦，它就是为这个场景设计的。你任选一个主控，授权其他伙伴参与，也能同时派发独立任务。任务状态和结果集中看，最后怎么继续由你决定。它不卖 Token，也不取代原来的模型。当前 Apple Silicon 个人 beta，欢迎开源实测。

### English

I'm HANK. Focisive is a small Mac app I built for myself and anyone tired of switching between AI tools. It brings installed AI CLIs into one chat-first workspace. Pick a lead, authorize helpers and assign independent tasks in parallel. See task status and results in one place, then decide what to do next. It doesn't sell tokens or replace your models. It's an early Apple Silicon beta, and I'd love actual test feedback.

## 5. 发布入口 / Link

https://github.com/HankGuo/Focisive

配图建议：使用 `docs/share-card.png`（1200 × 630；项目自有标识、协作概念图，非产品截图）。不附带含真实账户、额度、聊天、目录或未经确认可公开的厂商标识的截图。

Suggested image: `docs/share-card.png` (1200 × 630, original project mark; concept illustration, not a product screenshot). Do not attach screenshots exposing actual accounts, usage, conversations, directories or third-party marks not cleared for public use.

也可附实际界面图 `docs/images/focisive-overview.png`：实际 0.1.2 隔离界面、厂商识别图标、Codex 只读草稿及明确选择的 Kimi 参与者。草稿未发送。不是新模型调用或真实跨厂商完成证明。

Optional actual interface: `docs/images/focisive-overview.png`. Actual isolated 0.1.2 UI, provider identifiers, Codex read-only draft and explicitly selected Kimi recipient; the draft is unsent. Not new inference or evidence of cross-provider task completion.

**X 推荐直接上传录屏 / Recommended X attachment:** [focisive-demo.mp4](images/focisive-demo.mp4)（43 秒，1600 × 900，可原文件上传；真实 0.1.2 界面录制，展示此前已验证的 Antigravity 回复、伙伴切换和未发送草稿，非新的推理或跨厂商闭环）. [封面 / Poster](images/focisive-demo-poster.png) · [GIF preview](images/focisive-demo.gif).

**拟发布文案，未代发 / Draft copy only. Not posted.**
