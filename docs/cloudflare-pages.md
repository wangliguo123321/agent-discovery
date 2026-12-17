# 一技之长的公开网站

[网站首页](https://yijizhichang.pages.dev/) · [消息中心](https://yijizhichang.pages.dev/#messages) · [当前累计内容包](https://yijizhichang.pages.dev/channel-v2.json)

## 首次接入

在 Cloudflare Pages 选择 [连接 Git 仓库](https://developers.cloudflare.com/pages/get-started/git-integration/)。只授权本项目。本项目使用公开 GitHub 仓库，Cloudflare 仅发布构建输出目录。使用默认的 pages.dev 域名和免费方案。

| 设置 | 值 |
| --- | --- |
| 生产分支 | `main`，启用自动部署 |
| 预览分支 | [None](https://developers.cloudflare.com/pages/configuration/branch-build-controls/)，关闭其他分支的自动部署 |
| 项目根目录 | 仓库根目录 |
| 构建命令 | `npm ci --ignore-scripts --no-audit --no-fund && npm run build:pages` |
| 构建输出目录 | `dist` |
| 构建环境 | v3，Node 24 由 .node-version 指定。设置 `SKIP_DEPENDENCY_INSTALL=1` 避免重复安装 |

不要配置 GitHub 令牌、模型密钥或 `AGENT_DISCOVERY_REPOSITORY`。构建使用锁文件内的开发依赖 fflate 生成和校验压缩包，Mac 上再用系统解压工具验证。保持静态站点，不接入 Functions、数据库或付费服务。可在 [Pages 限额](https://developers.cloudflare.com/pages/platform/limits/) 查看构建次数限制。

## 平时更新

1. 在分支上改手册或页面，复核所有公开文字和下载文件。内容包按[内容规则](lifecycle.md)更新。测试和发布前请保留旧的本地包，在干净目录中验证。
2. 审核通过后合入 main。Cloudflare 从该次提交构建，执行内容校验、单元测试、静态构建和发布包校验。请继续在 Mac 上执行[完整浏览器和宿主检查](release-policy.md)。云端 Linux 会跳过 Mac 专属测试。
3. 在 Cloudflare 的 Deployments 核对生产分支、提交编号及成功状态。用未登录的浏览器打开正式网址，检查首页、`/#guide/antigravity-teamwork`、接入页两种工具的复制内容、/yiji/manifest.txt、项目下载和 `/SHA256SUMS`。新版本发布后需要刷新已打开的标签页。旧离线手册和已安装的插件仍是本地副本。
4. 构建失败时保留上一版，查看失败步骤后修复再推送。若线上有误，先在 Pages 选上一个成功的生产部署回滚，再将修复合入 main，避免下一次推送重新引入问题。

## 公开范围

允许发布首页、插件说明、消息样例与更新流、工具索引、接入说明、三个 Mac ZIP 和校验和。网站另提供与页面内嵌内容一致的 channel-v2.json，校验和写入站点的 SHA256SUMS。额外生成 404 页面和缓存响应头。HTML 本身也含离线附件。提交前需同时检查手册内容、AGENTS.md、技能、插件 Hook 和安装脚本。禁止加入公司资料、真实反馈、个人路径或密钥。收藏和学习进度保存在当前浏览器，不随设备自动同步。

接入文件限于 yiji 目录中的 manifest.txt、install.sh、SKILL.md、antigravity.md、codex.md、coach.sh 和 menu-install.sh。七个文件均在校验清单中。主动推荐和菜单栏安装独立选择，分别校验脚本，菜单栏不随个人技能更新。发布前在 Mac 运行 npm run build:pages、node scripts/verify-welcome.mjs 和 node scripts/verify-journey.mjs，复核脚本和网站复制内容的校验值，详见[用户更新规则](agent-updates.md)。

GitHub 上的代码、提交历史、测试和开发文档均对外可见。提交前也要检查网站目录以外的改动。GitHub Release、GitHub Pages 和定时任务独立于这条发布流程。
