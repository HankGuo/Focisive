# Security policy / 安全政策

## Supported version / 支持版本

This is a personal macOS beta. Report issues against the latest published version (currently the 0.1.2 source line). Earlier private prototypes receive no maintenance commitment. This is not a certified sandbox or an enterprise security product.

这是面向个人的 macOS Beta。请以最新公开版本（目前为 0.1.2 源码系列）为报告对象；历史原型无维护承诺。本项目不是经过认证的沙箱或企业安全产品。

## Reporting / 报告问题

Use [GitHub private vulnerability reporting](https://github.com/HankGuo/Focisive/security/advisories/new) if it is available. If it is disabled, open an issue requesting a private reporting channel **without** vulnerability details. Include the source revision, macOS version, affected CLI version, minimal steps with synthetic inputs, intended/observed behavior and possible impact. Do not include tokens, credentials, personal paths, actual prompts, account details or real files.

若仓库开启了 [GitHub 私密漏洞报告](https://github.com/HankGuo/Focisive/security/advisories/new)，请使用该入口；若未开启，请在 Issue 中仅请求私密联系方式，**不要公开披露漏洞细节**。请提供源码版本、macOS 版本、涉事 CLI 版本、可复现的最小合成样例、预期与实际结果及影响。勿附密钥、真实路径、真实对话、账号或文件。

## Security boundary / 安全边界

- Focisive runs installed CLI software under the local macOS user; vendor clients use their own authentication, network and service policies.
- The application's process boundary is a mitigation, not full isolation; selected workspaces and provider-required paths may remain readable. A granted write scope applies to the selected project, not blanket trust in model output.
- Keep tokens and private traces out of issues, logs and Git. Never issue a live provider call or consume allowance for testing without the account owner's approval.

- Focisive 在当前 macOS 用户权限下运行已安装的 CLI，厂商客户端仍使用其自身认证、网络与服务规则。
- 应用原生进程边界只能降低风险，并非全隔离；所选项目及厂商所需路径可能可读。写授权只针对所选项目，不代表模型输出可信。
- 不要把凭证或真实轨迹写入 Issue、日志或 Git。任何真实模型测试、套餐额度消耗须经账号所有者同意。
