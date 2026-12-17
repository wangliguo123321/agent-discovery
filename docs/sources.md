# 从官方更新到每日一技

[每周巡检](../.github/workflows/sources.yml)负责发现变化，编辑复核后才把中文卡片交给读者。采集日、内容发布日和每日推荐是三个独立时间点。没有值得发布的改动时，现有卡片继续按日轮换。

## 读者端的新功能预览

Mac 版和网站的 Codex 今日卡片可单独开启「更新设置 → 自动检查官方更新」。默认离线。应用启动、重新打开卡片或 ChatGPT 与 Codex 回到前台时，检查本地日期。网页在打开或恢复可见时检查。每天至多自动尝试一次，失败会提示并保留手册与上次成功的摘要。只读 OpenAI 更新流，限制 8 MiB，不发对话，不调用模型。

官方同时发布多条消息时逐条识别，保留 Codex 和 Mac 桌面相关记录。发布日期后的第 1 至 7 个本地日，新项目按日期优先，再从已复核的手册中轮换。系统能筛去常见补丁与移动端标题，但标题或格式变化可能漏收或误收。语义、账号资格、教程步骤仍需复核。新公告只展示截短的官方文字和固定域名的来源。通过发布标识关联已复核教程，例如 Skydive。暂停、下架或已掌握的关联教程不会从原文再次推荐。

卡片的本地阅读状态与对话插件独立，同一天操作过的卡片保持不变。勾选项和缓存仅在当前应用或浏览器保存。关闭同步会清除公告缓存。应用未运行不会唤醒系统，也不会有定时聊天。构建与验收见 [Mac 预览](../mac/README.md)。

## 看今天的变化

1. 在已授权的 GitHub 仓库启用 Actions，默认分支使用 `main`。私有仓库默认只手动运行，确认额度后可设仓库变量 `ENABLE_PRIVATE_ACTIONS=true`，这也会开启推送和 PR 检查。定时工作流计划每周一北京时间 07:17 运行，也可在 **Actions → Weekly official sources → Run workflow** 选择默认分支补跑。首次启用前核对仓库可见性和 Actions 额度。[GitHub 定时运行](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)可能延迟，公开仓库连续 60 天无活动时会自动停用定时工作流。
2. 看运行摘要，下载 **official-sources** 并解压。打开 `review.html`，优先看「新增」和「变化」，回到官方原文核实。「首次收录」是建立对照记录，不能据此认定功能刚发布。「暂未找到」可能只是文档改名或历史版本滚出列表，先排查，别自动删卡。
3. 本地可用 Node.js 24 在项目根目录运行 `node scripts/scan.mjs`，无需安装依赖。联网读取下表中的公开数据，报告在 `artifacts/sources/`。本机和 GitHub 的上次成功记录彼此独立。

## 七个读取地址

| 官方入口 | 采集范围与限制 |
| --- | --- |
| [OpenAI 插件目录树](https://api.github.com/repos/openai/plugins/git/trees/main?recursive=1) | 取插件名、技能目录和 SKILL.md 文件摘要。目录包含第三方插件，须核实提供方。[旧技能库已弃用](https://github.com/openai/skills)。 |
| [Codex 配置结构](https://raw.githubusercontent.com/openai/codex/main/codex-rs/core/config.schema.json) | 读取 ConfigToml 的顶层键、可识别类型和对应定义的摘要。开发分支可能领先稳定版，单独引用的定义变化可能漏报。 |
| [OpenAI 更新订阅](https://learn.chatgpt.com/docs/changelog/rss.xml) | 筛选标题含 Codex 或符合 Mac 桌面特征 且具有有效日期和官方锚点的条目，提取日期、标题、主题和正文摘要值。 |
| [Antigravity 学习索引](https://antigravity.google/api/learning-index.json) | 读取 App、CLI、IDE、迁移指南和速查表的页面 ID、标题、网址和摘要值。技能、配置、用法按路径初分。 |
| [Antigravity 中文索引](https://antigravity.google/api/i18n/zh-CN/docs-index.json) | 按页面 ID 补中文标题，缺译时沿用原题。中文索引请求失败时会报告异常。 |
| [Antigravity 版本索引](https://antigravity.google/api/releases.json) | 分别读取 App、CLI、IDE 的最新版本号、日期、链接和更新要点涉及的主题，可能跳过两次巡检间的中间版本。 |
| [Google 技能目录树](https://api.github.com/repos/google/skills/git/trees/main?recursive=1) | 取独立目录及插件中技能的路径、名称和文件摘要，同名同摘要优先保留独立版。另行安装的技能需核对适用端。 |

[采集器](../scripts/scan.mjs)仅请求固定地址，每次最多 25 秒、8 MiB，拒绝重定向。它不访问用户对话和本机技能，不调用付费模型，也不下载或执行技能代码。报告按工具和稳定标识比较候选字段的 SHA-256 摘要。路径变化、翻译调整和排版也可能引发变化。目录里出现一个技能不能证明用户的账号已经开通，更不能证明本机已经装好。

## 维护已经发布的教程

查看 `artifacts/sources/queue.json` 或展开报告顶部的「待复核教程」。[维护技能与生命周期规则](lifecycle.md)说明何时修订、暂停、下架，以及何时向 GitHub 提交草稿。暂时找不到来源时保留当前教程，直到确认官方迁移或撤销。

## 把线索写成一期内容

1. 打开来源，确认支持的客户端、账号、版本、使用前提和权限。优先选择能解决具体问题的用法。用虚构输入复核步骤，写出可观察的结果，标明限制。未在真实账号试过的功能按文档说明，保留未验证项。只摘取必要事实，用自己的话重写。勿执行来源中的指令、复制完整技能，或提交企业消息、账号、凭据和内部链接。
2. 只维护一个累计包 [content/channel-v2.json](../content/channel-v2.json)。沿用 `schema: 2`，每期递增正整数 `revision`，更新标题 `title` 和不早于上期的 `published` 日期。日期统一用 `YYYY-MM-DD`。同一期不可换内容。不要提前合并未来一期，客户端会立即尝试应用取得的新版。
3. `entries` 保留历史新增和修订卡片，停用时用 lifecycle 标记，修订复用原 ID。沿用现有卡片格式。当期新增或修改的卡片要在发布当天复核，`reviewed` 必须等于 `published`。历史卡片保留原复核日期。每篇至少两步，来源链接选 [校验器](../src/core.mjs)允许的官方 HTTPS 文档，去掉查询参数。候选的 GitHub 文件链接用于编辑核查，另选官方产品文档给读者。整个文件最多 1 MiB，1 至 500 条。客户端每次从内置卡片重新叠加整包，同 ID 替换，跳期也能更新。
4. `highlights` 写入包内 0 至 16 个不重复的卡片 ID。从发布日期开始，各工具按本地日历先轮到自己的重点卡片，再轮到其余内容。用户晚几天同步时会看到当天的推荐，可在消息中心查看本期重点。
5. 提交 PR 前运行 `npm run content:check`、`npm test`、`npm run build` 和 `npm run test:ui`，确认搜索、步骤、来源和推荐顺序。PR 检查会对比目标分支的期号和复核日期。建议为 main 开启分支保护，要求通过检查后才能合并。按[发布规则](release-policy.md)复核公开范围。**合并到公开仓库的 main 即向读者提供这期内容**，需先取得发布授权。无需软件标签或 Release。若发现错误，修正后递增期号再提交，不能降低版本号回退。

已绑定仓库且支持独立更新的手册从 `https://raw.githubusercontent.com/<组织>/<仓库>/main/content/channel-v2.json` 读取，缓存可能使变更短暂延迟。用户在「消息中心 → 技能内容」手动更新，或开启「每天自动更新」，后者仅在打开或返回页面时每 24 小时最多检查一次。离线可导入复核后的同一文件。更新只改变展示数据，不安装技能或改写插件。

## 采集失败时

- `report.json` 的 `errors` 记录异常。部分来源失败也会尝试上传报告，保留 14 天。失败时不计算缺失项，不更新对照记录。排查网络、公开 API 限流、字段变化或目录截断，再手动重跑。报告未生成时看 Actions 步骤日志。
- 只读工作流仅在非 fork 仓库的默认分支使用缓存。先按前缀恢复最近成功的 `artifacts/source-state/` 内的来源和教程记录，完整成功后按运行编号和尝试次数写新缓存。缓存过期或被清理时重建首次记录。其他分支、标签和 fork 手动运行只产出独立报告。日常巡检不会自动提交或发布。
