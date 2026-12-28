# Contributing / 参与贡献

Focisive is a small, conversation-first, Apple Silicon macOS workbench. Before proposing a new service, dependency or abstraction, explain which existing user task it improves and why a smaller local change would not work.

定焦是轻量、以对话为入口的 Apple Silicon macOS 工作台。新增服务、依赖或抽象之前，请说明解决的具体任务，以及为什么较小的本地修改做不到。

## Development / 开发

On an arm64 Mac with Xcode command line tools, Node.js (v20+), and Python 3:

```sh
bash tests/check.sh static
bash tests/check.sh parser
bash tests/check.sh policy
bash tests/check.sh logic
bash tests/check.sh session
bash tests/check.sh security
bash tests/check.sh lifecycle
bash tests/check.sh fixtures
FOCISIVE_BRAND_ASSETS=tracked bash tests/check.sh build
```

These reproduce the public CI sequence without provider authentication or inference. Security/lifecycle tests use real local macOS process controls and synthetic inputs. The build is ad-hoc signed, not notarized. App launch, native UI and real subscription/model paths have separate local checks and are not implied by CI. See README for their precise scope.

以上命令复现公开 CI，不需要登录供应商，也不发推理请求。安全/生命周期检查使用真实 macOS 进程边界和合成输入。构建采用临时签名，并非 Apple 公证。应用启动、原生 UI 及真实订阅/模型另行验证，不能拿 CI 代替实际验收。

- Add a narrowly scoped regression test for behavioral changes; label synthetic fixtures separately from live integration evidence.
- Document changed permissions, data sharing, provider/model limits, and new OS/CLI requirements.
- Never commit private artwork overrides, builds, `.work/`, real logs/evidence, account state, credentials or machine-specific paths. Provider marks are identifiers only; do not grant rights or imply endorsement.
- Do not include changes that contact a live provider in default tests. Live acceptance is opt-in and may consume existing subscription allowance or incur charges; only run with explicit account-owner consent.

- 每个行为修改应有对应回归测试，明确合成测试与真实验收的区别。
- 如实描述权限、数据分享、模型限制及系统/CLI 版本变化。
- 不得提交私有图标覆盖、构建产物、`.work/`、实际日志证据、账号状态、凭证或本机专有路径。第三方标识仅用于辨认客户端，不代表官方合作或授权。
- 默认测试禁止真实模型调用。真实验证必须由账号所有者明确授权，不得静默消费额度或产生费用。

By contributing changes you make them available under the repository's [MIT license](LICENSE). Include relevant upstream source and license notices for any newly copied code or assets; a code license does not automatically license a trademark.

提交贡献即同意按本仓库 [MIT 许可](LICENSE)发布。实际复制第三方代码或资源时，请注明准确来源与许可；代码许可不自动授予商标使用权。
