# 方案调研及选型

2026 年 12 月 13 日查阅公开仓库、项目文档与许可证。以下是第一版直接用到的项目和取舍。没有把第三方的技能正文、应用内部文件或个人技能目录复制到发行包。

| 参考项目 | 可复用的做法 | 这次采用的范围 |
| --- | --- | --- |
| [Vercel Skills](https://github.com/vercel-labs/skills) · [MIT](https://github.com/vercel-labs/skills/blob/main/LICENSE) | [按客户端识别技能目录](https://github.com/vercel-labs/skills/blob/main/docs/agents.md)，区分项目和全局 | 沿用标准技能目录，一份内容生成两个插件。安装保留各自的审核步骤，不需要用户全局安装这个 CLI |
| [Skills Manager](https://github.com/cchao123/skills-manager) · [MIT](https://github.com/cchao123/skills-manager/blob/main/LICENSE) | 跨工具扫描、链接、管理技能 | 参考按工具切换的交互。首版不扫描本机，不分发个人资料 |
| [Astro](https://github.com/withastro/astro) · [MIT](https://github.com/withastro/astro/blob/main/LICENSE) | 构建内容型静态站点 | 直接用于生成无后端页面，可部署 Pages。额外内嵌离线资源以支持双击打开 |
| [MiniSearch](https://github.com/lucaong/minisearch) · [MIT](https://github.com/lucaong/minisearch/blob/master/LICENSE.txt) | 轻量浏览器全文索引、字段权重、前缀搜索 | 直接使用。补充中文单字、双字词和命令匹配。首页无需联网查询或付费模型 |
| [Lucide](https://github.com/lucide-icons/lucide) · [ISC 及衍生图标许可](https://github.com/lucide-icons/lucide/blob/main/LICENSE) | 统一 SVG 界面图标 | 按需内嵌。网页「关于与许可」附实际使用包的声明。纸飞机插画独立绘制 |
| [ntfy](https://github.com/binwiederhier/ntfy#license) · Apache 2.0 或 GPLv2 | 通过主题订阅、分发事件 | 借鉴主题拆分思路，不运行服务或对接公共推送。现阶段先定义手册更新和企业通知的边界 |

## 为什么把提醒放在对话里

[Codex 事件说明](https://learn.chatgpt.com/docs/hooks) 中的 UserPromptSubmit 能给当前模型补充上下文。[Antigravity 事件说明](https://antigravity.google/docs/hooks/) 中的 PreInvocation 在调用模型前触发。两者都不保证显示成功，也没有一致的输入框挂件接口。使用各端的原生事件，并在本机抢占当天的标记，可以避免依赖窗口识别或自动操作键盘。只推荐当前工具，不把示例当任务运行。

[Agent Skills 标准](https://agentskills.io/specification) 可以复用说明文件，但无法提供另一工具特有的运行环境。比如 Antigravity 的 [共享消息板](https://antigravity.google/docs/swarm/) 和 [Codex 子代理](https://learn.chatgpt.com/docs/agent-configuration/subagents) 适合同一类工作。网站通过「换个工具怎么做」说明差别。当前不做代登录、跨账号委派或自动执行第三方技能。

## 内容如何持续更新

1. 从 [Antigravity 官方目录](https://antigravity.google/llms.txt) 和 [Codex 官方目录](https://learn.chatgpt.com/docs/llms.txt) 找对应功能，打开实际文档核对端、版本、权限与边界。社区文章仅用来发现线索。
2. 用自己编的低风险例子介绍问题、入口、做法、验收和常见失败原因。保留来源。没有在真实应用验证前只标「查阅文档」。
3. 更新内容、对照关系与更新流，运行自动检查。用同一件事分别试两端，记录实际差异。已发布条目的 ID 不要重用。
4. 评审后发布新版。插件使用离线快照，不在用户的内部项目中下载并执行远端内容。

产品名「一技之长」对应能用上的具体能力，栏目名「每日一技」对应发现方式。名字是产品工作名，未核验商标或取得任何同名品牌授权。
