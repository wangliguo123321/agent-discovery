# 每日一技的复核和退出机制

从 v0.4.0 起，手册和插件构建读取 [累计内容包](../content/channel-v2.json)。旧的 channel-v1.json 固定在第 1 期，旧客户端需手动升级一次。第 2 期包含首期所有内容及 8 项复核。第 3 期再加入四篇投资研究用法。第 4 期新增 33 篇，重写 26 篇，保留原有 ID 和旧版规则。用户打开「消息中心 → 我的工具版本」，填写使用中的客户端版本，例如 2.25.0 或 26.1209。仅显示已有规则的客户端。留空按当前版提供内容，未标注的用法不做版本判断。版本信息仅在浏览器内使用，不自动探测设备。已安装插件使用安装时的离线快照，手册无法改变其对话推荐。

![版本过滤示例](version-preview.png)

## 什么时候需要 Agent 介入

每周采集可用[官方来源工作流](sources.md)，大版本更新后可手动补跑。维护者在项目中调用 `$maintain-daily-guides`，或由已配置的 Codex 定时任务在本地运行。两者的采集与比较记录彼此独立。GitHub 工作流只产出报告，不使用你的个人模型和密钥。首次扫描主要建立基线。为避免重复开销，建议先使用一个采集端。按[反馈指南](feedback.md)把重复报告纳入复核。

- `artifacts/sources/queue.json` 给出待复核卡片的 ID、官方链接、原因及新旧标记。报告页顶部也能展开查看。复核信号会保留到复核日期推进，失败不推进基线。
- 官方索引中的 Antigravity 文档摘要有变化、相关配置或技能目录有变动、命中已关联的版本主题，都会提示复核。Codex 没有逐页比对全部手册。没有待办不代表所有功能都已在实机验证。
- 仅在两次不同日期的完整扫描都缺少同一篇已覆盖的文档时提示核对迁移。超过 90 天未核对也列入抽查。两项都不会自动改变用户端状态。
- 已下架的文章不再定期抽查。恢复时重新核实官方原文。检查报告丢失、索引换路径、客户端冲突或组织权限变化，不能直接推断下架。

## 每期如何改

整个文件控制在 1 MiB 内，schema 固定为 2，revision 每次增加 1。published 和 reviewed 使用 YYYY-MM-DD。先在 entries 里保留全部历史补充和修订，卡片 ID 沿用原值。lifecycle 每个 ID 最多一项。原始的 codex.json 和 antigravity.json 是基础快照，独立发行通过累计包覆盖。highlights 最多 16 项，可留空，避免用新一期再次推送已经下架的文章。

| 情况 | 编辑方式 | 生效结果 |
| --- | --- | --- |
| 操作改名或说明错误 | 用原 ID 更新 entries，补齐最新步骤、验证、来源和复核日期 | 保留收藏和已掌握记录 |
| 新版增加功能 | 使用 active 和含起点的 since | 早期版本跳过，未填版本按最新版 |
| 两版都能用，界面不同 | 在 since 规则内添加 older，包含 steps 和 note | 旧版沿用同一 ID，展示旧步骤 |
| 仅旧版保留 | 使用 active 和不含终点的 before | 仅显式选择符合条件的旧版时出现 |
| 已证实有误，暂无法提供可靠步骤 | 使用 paused 并说明疑点 | 停止推荐，隐藏原步骤，等待复核 |
| 官方明确移除或已有替代 | 使用 retired，能替代时填写同工具的 replacement | 从每日推荐、搜索和新插件构建移出，旧链接展示原因及可用替代 |
| 重新适用 | 保留状态记录并改为 active，提供当期复核的正文及新证据 | 用户跨期更新可恢复，同 ID 的收藏和进度继续生效 |

每项需要 id、client、status、reviewed、source、reason。客户端键见 [lifecycle.mjs](../src/lifecycle.mjs)。版本采用两段或三段纯数字，按分段比较，不混用不同端的版本号。规则仅作用于确有证据的卡片。暂停和下架影响整张卡，如果其他客户端仍能使用，先拆分对应说明。每种工具必须保留适用的指南。具体例子可看 antigravity-grill-me 和 codex-worktree。更新有误时用更高期号修正。用户主动回退到旧包可能重新看到历史教程。

## 由 Agent 送审

1. 在项目里让 [维护技能](../.agents/skills/maintain-daily-guides/SKILL.md) 生成累计包草稿。没有联网许可或远端时，可以只在本地完成。先用 `npm run content:check -- --draft <文件路径>` 验证草稿与现有包的连续性。
2. 有授权的维护者在已同步且干净的仓库，从 main 建立独立候选分支，仅提交内容包一个文件。核对 `npm test`、构建、`npm run test:ui`、`node scripts/verify-content.mjs` 和 `npm run release:check`。建议在干净的构建目录运行，避免覆盖历史安装包。没有触发规则时不用发版。
3. `npm run content:propose` 离线演练，核对本地 main、已知 origin/main、候选父提交、完整哈希和目标仓库。它要求该仓库已有第 2 版内容格式，不能用于首次建仓或发布程序。
4. 经确认仓库、可见性、候选提交、期号、草稿 PR 范围及费用后，才运行 `npm run content:propose -- --push --repo <所有者/仓库> --revision <期号> --commit <完整提交哈希>`。需要已登录的 Git 和 GitHub CLI。只创建新的候选分支和[草稿 PR](https://cli.github.com/manual/gh_pr_create)。如分支已创建但 PR 结果未知，先核对已有分支和 PR，勿重试推送。
5. 审核后另行授权合并。**公开仓库 main 的内容文件就是分发源**，合并即可被已绑定且同意更新的手册读取。建议启用 [分支保护](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)，限制直接写入和外部提交。只提交公开内容，不上传私有草稿、对话、缓存或账号配置。
