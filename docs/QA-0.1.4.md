# 定焦 0.1.4 · build 6 独立回归

2026-12-29 · macOS 26.6.2 arm64 · Swift 6.3.3 · Node 22.23.2 · 仓库内置图标

本次从干净的 `1777803` 归档跑基线，再用本地工作树编译和复测。签名、包内资源和本地回执匹配。`FOCISIVE_BRAND_ASSETS=tracked bash candidate/build.sh --digest` 所得源码指纹为 `c2eb3b931f0da71181e9093a3884b5c9a0739bf77b3dcbce5e2a1f362ea14af8`。

**建议继续以源码 beta 分发。** 本次没有向厂商发模型或余额请求。旧版曾验证五家间 20 条协作路线，Codex 当时限额。新构建的真实模型输出、账号计费和其他系统版本均待验证。[旧版账号实测](GUIDE.md#历史验收--historical-verification)

## 发现与修订

| 触发条件 | 风险与修订 | 回归入口 |
| --- | --- | --- |
| 规划后、串行交接、复核前后、最终汇总前退出 | 已存回复却没有继续入口。恢复时创建缺失步骤，等用户手动继续。连续重开两次也只保留一个入口 | [restoreStage](../candidate/src/chat.js#L605) |
| 写入汇总失败或原进程还在退出，直接调用阶段汇总 | 调度层曾可绕开确认。只允许当前轮部分伙伴成功时做一次只读阶段汇总，原进程退出前不得重派 | [canInterim](../candidate/src/chat.js#L1136) |
| 转派任务夹带完整短消息、补充或附件文字 | 扩大了逐字匹配的拒绝范围。改写、片段、编码和模型语义仍无法可靠拦截 | [containsUnapprovedRaw](../candidate/src/chat.js#L732) |
| 原伙伴已有子任务或原生会话，再选择替补 | 可能沿用原伙伴的链路。此时禁用改派，可重试原步骤或新发任务 | [replacements](../candidate/src/chat.js#L1071) |
| 补充任务时输入 `/usage` | 过去会存为模型补充，现在优先进入余额查询 | [submit](../candidate/src/chat.js#L988) |
| 终态后又出现错误、重复结束、未完成或空白回复 | 20 个反例旧解析器接受，新解析器拒绝。厂商格式变化仍可能触发保守拒绝 | [Reply.parse](../candidate/src/Runner.swift#L143) |
| 历史 JSON 损坏、容器类型不符或 ID 重复 | 在允许写回之前检查记录结构。保留旧版缺少路由的记录及未知字段 | [HistoryStore](../candidate/src/HistoryStore.swift) |
| 默认高度下展开授权面板 | 曾遮住确认按钮。标题、操作区固定，正文单独滚动 | [原生界面检查](../tests/focus-ui-native-check.js) |

## 测了哪些组合

[调度矩阵](../tests/dispatch-matrix.test.cjs) 直接加载产品 `chat.js` 和 `mail-receipt.js`，仅在消息桥一侧提供受控回信。不同表行各自穷举，不能把行与行相乘。所有列举均为离线输入，部分输入按设计会被阻止。

| 有限输入空间 | 组合数 |
| --- | ---: |
| 6 个主控 × 其余 5 人的直接邀请、允许转派、允许分享三个独立集合 | 196,608 |
| 64 种已添加名单 × 6 个候选主控，包括缺席、重复和未知成员过滤 | 384 |
| 六个独立任务的全部完成顺序，包含重复结果事件 | 720 |
| 主控与五位伙伴的所有排列 × 串行或并行 | 1,440 |
| 30 个有向搭档 × 分享开关 × 写入开关 × 成功、限流、超时、CLI 或会话失败 | 600 |
| 120 个有序三人组 × 两种调度 × 等待或草稿 × 两个四值结果。串行上游失败时下游应当不启动 | 7,680 |
| 6 位主控 × 图片或文本 × 直接邀请开关 × 转派开关 | 48 |
| 3、4、6 并发上限之间的所有变更，以及各上限下逐人取消 | 9 + 18 |

另查 24 条在途上限、四级转派、撤权、重复提交、旧设置和新设置重试、不同附件同题、清空上下文后的迟到回复、目录嵌套和排队写者优先。自然语言、文件内容、进程时序与厂商版本不构成有限全集。

## 本机复跑

```bash
set -e
export FOCISIVE_BRAND_ASSETS=tracked
for stage in static parser policy logic session security lifecycle fixtures local-ui history build verify
do
  bash tests/check.sh "$stage"
done
```

- `parser` 13、`policy` 172、`logic` 27 组、`session` 64 通过。矩阵循环包含在 27 组内。
- `security` 389 项和额度子进程 12 项通过。真实本机沙箱配合合成文件。预检拒绝可写工程中的已有硬链接，无法承诺全面隔离。
- `lifecycle` 27 项，输出与错误分类 47 项。`fixtures` 使用临时可执行程序和进程，验证六路参数、并发上限、停止、限长、退出、顽固子进程和资源回收。36 次启动退出后测试进程文件描述符由 4 回到 4。
- `local-ui` 在隔离目录运行原生界面，55 项检查通过。包括 3,999 / 4,000 / 4,001 个 Unicode 标量、6 MiB 和多一字节、损坏附件、原图限制。部分图片项依赖发现 Codex。`history` 在 0 和 2,000 行合成历史上各做 45 次本地变更，退出后均保留字段。公开 CI 不跑这两组图形界面测试。
- `build` 和 `verify` 检查 arm64 产物、资源、临时签名及构建回执。录屏中回信全部为样例。

## 旧套件的失败记录

[旧版套件](../tests/chat.test.cjs) 保持原样。原 `logic` 的 0.1.0 预期现由 `bash tests/check.sh legacy-logic` 复跑，退出非零。旧套件在本轮前后均为 64 通过、47 失败、64 取消。用 Node 的 `--test-name-pattern` 对每个精确名称各启动一个进程，修订后为 96 通过、76 失败、3 取消。取消不算通过。

同一套件在 `0.1.0` 标签的调度器上为 175/175。差异包括自然语言自动授权、同一 CLI 同时启动多条命令、隐式附件转发及旧协作协议。详见[策略变迁](../tests/core-policy-contract.md)。未逐条证明所有旧版差异都可忽略，当前验收仅适用于上述明确断言。

```bash
historical=$(mktemp -d)
git show 0.1.0:candidate/src/chat.js > "$historical/chat.js"
PROBE=1 WORKSPACE=1 CHAT_PATH="$historical/chat.js" node --test tests/chat.test.cjs
```
