# 一技之长 · macOS 本地插件

想在普通对话里学一招，可以直接从[接入页](https://yijizhichang.pages.dev/#start)选择助手，勾选「按任务主动推荐，每日学一招」，复制并发送给它。这条路径不需要额外安装插件。已经接入过的用户如果还没开启主动推荐，也可以这样补上。

以下步骤适合想单独安装插件、按用途筛选每日建议的用户。每份插件只带本工具的中文用法。无需额外安装 Node.js、Python 或后台服务。插件不会替你执行示例，也不会连接另一端的账号。

**先检查文件，再决定是否启用。** 手册和每日建议可以分开用。请查看解压包里的 `plugin.json`、`hooks.json`、`scripts/daily.sh` 和 `scripts/suggest.js`。**Antigravity 启用插件后默认运行随附脚本。** 如只想查手册，安装前将解压目录根部的 hooks.json 移到插件目录外单独保管，再安装其余文件。Codex 可跳过 Hook 信任。也可以直接在浏览器里使用手册。设备或组织不允许脚本时请保留限制。

## Codex

适用于支持本地插件和 Hook 的 macOS Codex。云端编排不运行本地命令 Hook。

1. 解压 `codex-mac.zip`，将整个 `codex` 目录放到固定位置。保留隐藏的 `.agents` 目录。不要单独复制插件或覆盖已有的市场配置。
2. 在终端输入 `codex plugin marketplace add `，保留末尾空格，将整个 `codex` 文件夹拖到终端再回车。该命令只添加名为 `agent-discovery-local` 的本地市场。
3. 重启桌面应用，在插件目录选择「一技之长 · 本地插件」，安装「一技之长」。支持插件安装命令的 CLI 也可使用 `codex plugin add agent-discovery@agent-discovery-local`，两种方法选一种。
4. 新开本地对话，在支持的 CLI 里输入 `/hooks` 或在客户端的 Hook 审核界面查看 `UserPromptSubmit`。核对命令与脚本后再决定是否信任。未授权时仍可手动问手册。

[本地市场和插件](https://developers.openai.com/plugins/build/plugins) · [Codex Hook 和信任审核](https://learn.chatgpt.com/docs/hooks)

## Antigravity

每日建议适用于 Antigravity App 2.38.0+ 和 CLI 1.5.22+。早期版本缺少顶层会话标识时仅提供手册。

1. 解压 `antigravity-mac.zip`，确认 `agent-discovery` 目录内直接包含 `plugin.json`、`hooks.json`、`skills` 和 `scripts`。
2. 在 Finder 按 ⌘⇧G 前往 `~/.gemini/config/plugins/`，缺少时创建该目录，放入整个 `agent-discovery` 文件夹。只想对一个项目生效时改放到该项目的 `.agents/plugins/`，不要同时放两份。若同名文件夹已存在，请先按下方更新步骤操作。
3. 重启或刷新，在 Customizations → Installed 中确认插件已启用。查看 Hooks 里的 `agent-discovery-daily`，按宿主提示审核。若组织策略阻止加载，请联系管理员。

[手动安装](https://antigravity.google/docs/plugins/) · [插件开发](https://antigravity.google/docs/build-plugins/) · [Antigravity Hook](https://antigravity.google/docs/hooks/)

## 怎么确认生效

- **直接说目标。** 比如在 Codex 中问「找不到冻结首行，怎样在屏幕上圈出这个按钮？」。如果助手建议 [Skydive](https://learn.chatgpt.com/docs/features/skydive)，请到 Mac 版 ChatGPT 左下角头像旁找入口。该功能分批开放，使用会共享屏幕、消耗账号额度。插件不会代你启动。要核验其他用法，可在技能选择器中选 `agent-discovery` 下的 `guide`，或查阅 `skills/guide/references/index.md`。
- **在工作时顺手学。** 开启 Hook 后，本机每个助手每天最多向模型提供一次建议。Codex 只在匹配当前任务时给出建议，可能在进度说明或答复里自然提一句，也可能略过。插件不会定时发消息，不要求在答案末尾加标签。接入页的个人规则单独生效，开启后仍可能显示「每日一技」。
- **没看到提示。** 先检查本地运行模式、插件启用状态和 Hook 审核。在 `~/Library/Application Support/agent-discovery/` 的 `codex` 或 `antigravity` 子目录中查看是否有今天日期的空文件夹。插件和同一助手的主动推荐共用这条记录，它只能证明当天的名额已经使用。当天再换任务，开启了主动推荐的助手仍可按需给出相应做法。

## 只推荐感兴趣的用途

插件默认在当前助手的全部用法里优先匹配本次任务。设定了用途后，只在该用途内匹配。没有匹配项时，Codex 保留当天的推荐机会，Antigravity 按 Mac 本地日期轮换。两端可以各选一项，比如 Codex 推荐「投资研究」，Antigravity 推荐「Agent 使用」。网页、两款插件和不同电脑的选择相互独立。手动查询仍可访问整份手册。

1. 在 Finder 按 ⌘⇧G 前往 `~/Library/Application Support/agent-discovery/`。如果还没有这个目录，先前往 `~/Library/Application Support/`，创建 `agent-discovery` 文件夹。
2. 在里面打开或新建 `codex` 或 `antigravity` 文件夹。用文本编辑器打开其中的 `topic.txt`。没有该文件时新建 UTF-8 纯文本文件，确认文件名为 `topic.txt`，不带其他后缀。
3. 从下方选一项写入文件，单独占一行并保存。保留 `Agent 使用` 中间的一个半角空格，不要添加引号、列表符或说明。

`Agent 使用`　`投资研究`　`办公写作`　`开发调试`　`自动化`　`信息调研`

例如，想让 Codex 只在匹配投资研究用法时提示，就在 `~/Library/Application Support/agent-discovery/codex/topic.txt` 中保存以下内容。

```text
投资研究
```

改为 `全部` 或将偏好文件移出该目录即可恢复默认。选择从下一次符合条件的推荐生效，当天已提供过建议时须等到下一天。空文件、未知选项、多行文本、链接文件或该用途没有可用条目时，插件跳过推荐，修正后仍可在当天重试。老插件需要更新到带主题筛选的版本。

## 隐私和限制

Hook 在本地读取本次事件里的用户输入和少量元数据，判断是否适合提示。筛选只读取当前工具的 topic.txt 和随附的 tips.json，不执行偏好文件里的文本。它不访问聊天记录文件，不保存、复述或上传提问，不修改工作区，不自动打开文档。Hook 自己不联网、不另发模型请求。当前宿主会按原有会话设置处理消息、工具结果和建议上下文，可能增加少量上下文用量。

检测到子代理标记、自动化、严格输出要求或空输入时跳过。Antigravity 只在首个模型调用且能确认顶层会话时建议。宿主未提供标记时只能依据当次输入判断，无法保证识别所有后台任务。要求机器可解析输出或完全无人值守时应禁用 Hook。脚本失败时静默跳过。只需手册时，无须降低安全策略。

## 更新和卸载

从 v0.3.0 起，手册「消息中心」能独立同步技能内容。它不会把下载的展示文本写入模型对话或已安装的插件。对话里的每日一技和离线指南仍使用安装时的快照。只想读新用法无需重装插件。

- **Codex**　先从插件目录移除本插件，或执行 `codex plugin remove agent-discovery@agent-discovery-local`。再用 `codex plugin marketplace remove agent-discovery-local` 注销专属市场。更新时保留旧包作备份，改用新解压目录重新安装，再次核对 Hook。
- **Antigravity**　在 Installed 中停用插件，把手动放入的 `agent-discovery` 目录移到插件目录之外备份。更新时再放入新版，重启并审核。请勿移动其他插件、全局设置或项目配置。
- **本地记录**　卸载默认保留日期标记和用途偏好。若要清除，请先确认已停用对应插件和接入页的主动推荐，再只把上述状态目录下对应工具的子目录移到废纸篓。清除后当天重新启用可能再次提示。
