# Antigravity · 第 3 期 · 2026-12-13

仅供查阅。按任务搜索相应小节，操作前核对宿主、版本和授权。

## 用分部附注核对集团收入合计 · @文件名
用途　投资研究、信息调研　antigravity-segment-check
1. 在 Antigravity App 的研究项目准备 分部.txt 和 合并.txt。分别摘录同一份公开年报的分部附注、合并利润表，保留报告期、单位、页码和列名。
2. 在输入框输入 @分部，从候选选中第一个文件。再输入 @合并，选中另一份。确认两个文件名都出现在输入框里。
3. 发送示例。先看它是否分清对外和对内两列，再把每个加数对回原表，追查对不上的差额。
试问　请只读我选中的两份文件。先核对公司、报告期、币种和单位，再逐个分部列出对外收入、分部间收入、合计和页码。把对外收入加总，与合并利润表的营业收入并列。若附注列有抵销或其他调节项，照原文单列并写出算式。缺项留空，口径不同就停在对照表，不要自行补数。
验证　用同一期间、同一单位的虚构数据测试。甲分部对外 80、内部 20，乙分部对外 50、内部 0，集团收入 130。结果应能说明分部合计 150 与对外合计 130 的差别。
注意　@ 选中的是文件路径。要求引用具体页码或行号，才能核实它读到了哪部分。实际财报的调节项目以原附注为准。
来源　https://antigravity.google/docs/at-mentions/

## 先问清口径，再做季度对比表 · /plan /grill-me
用途　投资研究、信息调研　antigravity-quarter-brief
1. 在 Antigravity App 打开只放公开材料的研究项目。先决定要比较哪两家公司，把研究问题和报告期间写进示例。
2. 在输入框依次选择 /plan 和 /grill-me，再补上研究任务。每次答一个问题，尚未确认的条件可以回答“待查原报告”。
3. 检查生成的计划，要求列出取数表头、需要补查的资料和停止比较的条件。只要提纲时，留在审阅阶段即可。
试问　/plan /grill-me 我想比较甲、乙两家公司第三季度的营业收入同比变化。甲披露了单季数，乙手上的表只有前三季度累计数。请逐题向我确认财年起止、合并范围、同比基期和缺少的材料。最后给一份取数计划，列出公司、期间、单季或累计、单位、来源页码和可比性。只做计划，不改文件，不给投资建议。
验证　检查计划是否分别要求本年和上年同期的单季数据。乙只有累计数时，应列出还需查找的单季披露或同口径半年报，不能直接拿九个月与三个月比较。
注意　访谈中的推荐选项只是备选答案。报告期间、会计口径和原始数字都需要回到公司披露文件核实。
来源　https://antigravity.google/docs/commands/grill-me/

## 在输入框旁查看剩余额度 · Context and quota indicator
用途　Agent 使用　antigravity-quota-indicator
1. 在 Mac 的 Antigravity App 按 ⌘ 和英文逗号打开设置。若进入项目设置，切回全局设置。
2. 进入 Appearance，展开 Advanced Settings，在 Chat Layout 下开启 Context and quota indicator。
3. 回到至少收到过一次模型回复的对话，点击发送按钮旁的圆环。先看 Context Window 的占用，再看 Usage 里的模型组剩余额度。
试问　打开一段已有回复的长对话，点进度环，分别找到对话内容占用的空间和当前模型组的剩余额度。再切到另一段短对话比较。
验证　可以分别看到上下文占用和模型用量。上下文占用达到 80% 时圆环会变成警示色，这个颜色只提示当前上下文的使用情况。
注意　需要 Antigravity App 2.38.0 或更高版本。此开关默认关闭，仅对个人 Google 账号开放。企业账号看不到该项。对话刚压缩过时，需等下一次回复后再看计数。
来源　https://antigravity.google/docs/settings/#context-and-quota-indicator

## 在对话里设计一张互动技能卡 · /mcp-app-development
用途　开发调试、Agent 使用　antigravity-mcp-app-development
1. 在 Antigravity App 新开对话，输入 / 并选中 mcp-app-development，让智能体先读取宿主的开发指南。
2. 给出一条虚构数据，分别描述卡片默认显示什么、点开后侧栏展示什么。第一轮只要设计草稿。
3. 请它画出交互顺序，并分别列出聊天内嵌卡片和侧栏需要的入口。用一条没有详细步骤的数据检查空白状态。
试问　/mcp-app-development 请用虚构条目“整理周报”设计每日一技卡片。聊天里只放标题和“看步骤”，点击后在侧栏展示三步。列出两个入口、交互顺序和步骤为空时的提示。只给草稿，不建文件、不安装插件。
验证　草稿应说明从聊天卡片打开侧栏的动作，并写清点击后展示哪一条技能。实际交互需等插件开发完成后在 App 内验证。
注意　这项内置技能用于开发和调试 MCP App。Antigravity CLI 和独立 IDE 无法显示这类交互视图。
来源　https://antigravity.google/docs/commands/mcp-app-development/

## 让智能体逐题追问需求 · /grill-me
用途　办公写作、Agent 使用　antigravity-grill-me
1. 输入 /grill-me，加一句你想解决的问题和已知条件。
2. 在输入框上方的问题卡中选择答案，或在 Other 里补充，再点 Submit。点 Skip 跳过，右上角的 × 可以中止提问。
3. 要求它把你的选择和仍未决定的事项分列出来，逐项核对有没有误解。
试问　/grill-me 我想给小团队做一个查找旧会议结论的工具。请一次问一个问题，优先弄清资料范围、搜索习惯和访问权限，最后整理成一页需求。
验证　最后的需求能回答谁来用、能查哪些内容、怎样算查对，没决定的内容有明确标记。
注意　问题卡打开时输入框仍可用，可以提前输入追问。交互式 CLI 的问答界面有所不同。
来源　https://antigravity.google/docs/commands/grill-me/

## 在侧栏找齐成果和后台任务 · ⌘⌥O
用途　Agent 使用　antigravity-overview
1. 在目标对话按 ⌘⌥O，或点右上角 Toggle Overview Panel 展开概览。
2. 选择对应的成果或后台任务打开详情。列表较长时点 See all 查看剩余条目。
3. Software Engineering 布局可从 Customize Sections 显示 Modified Files。使用 Knowledge Work 时，要等对话产生输出才有概览，直接查看 Documents、Artifacts 或 Background Tasks。
试问　在生成过实施计划的对话中按 ⌘⌥O，打开计划，再查看 Background Tasks 下有没有仍在执行的任务。
验证　计划应在对话旁边打开。已完成的任务可用 See all 查找，空分类通常不会显示。
注意　Knowledge Work 在 App 2.30.0 起提供，没有自定义分区菜单。窗口较窄时概览会临时覆盖对话。
来源　https://antigravity.google/docs/side-panel/

## 从同一个起点试两种方案 · Fork Conversation
用途　Agent 使用、办公写作　antigravity-fork
1. 在 App 本地会话找到已完成的回复，点 Fork Conversation。远程会话不支持此操作。
2. 只讨论方案可选 Fork in Current Folder。只有 Software Engineering 布局下的 Git 项目能选择 Fork in New Git Worktree。
3. 在分支里给出替代假设。点顶部 Forked from 横幅并排比较，点横幅中的原对话标题返回。
试问　沿用原方案的活动日期和目标人数，只把预算从 5 万元改成 3 万元。保留原有表格列名，标明删减项目及影响，只在对话里展示。
验证　新对话有 Forked from 标识，原对话仍能看到旧预算。两份结果应只改变指定假设。
注意　留在当前文件夹会共享磁盘文件，分叉不会回滚文件。交互式 CLI 的 /fork 从最后一步分叉。入口缺失时先核对本地会话和布局。
来源　https://antigravity.google/docs/fork/

## 给报告设定长期写作规范 · AGENTS.md
用途　办公写作、Agent 使用　antigravity-project-rules
1. 打开项目根目录，检查是否已有 AGENTS.md 或 GEMINI.md，先阅读现有约定。
2. 在 AGENTS.md 里用简短的 Markdown 写下本项目始终适用的要求。有旧内容时先比较改动再保存。
3. 到 Settings → Projects 查看该项目的 Customizations，另开对话用简短样例试验规则。
试问　请给项目规则起草一段补充，要求报告中的金额标明币种，百分比说明分母，缺失来源标“待核实”。先展示建议文本。
验证　规则生效后，让它整理“100 人报名，25 人到场”，看是否写明到场率为 25%，分母是报名人数。
注意　AGENTS.md 和 GEMINI.md 在各自范围内始终生效。按需引用时，在 .agents/rules/ 下另建 Markdown，在 YAML 文件头写 trigger: manual，再在 App 输入框用 @ 选择。CLI 不支持用 @ 提及规则。
来源　https://antigravity.google/docs/rules/

## 把刚解决的问题存成技能 · /learn
用途　Agent 使用、办公写作　antigravity-learn
1. 留在刚刚解决问题的对话里，指出哪几步有效，哪些失败尝试要排除。
2. 输入 /learn，指定要保存为项目技能。查看提案里的名称、触发场景和写入位置。
3. 核对提案没有夹带客户数据或凭证，确认后再批准写入。到同一项目的新对话中输入斜杠和技能名。
试问　/learn 把刚才核对周报的步骤保存为项目技能 weekly-check，依次查日期、重算合计、列出缺失来源。先给我看提案。
验证　在新对话中选中 /weekly-check，给它一张合计有误的示例表，检查能否指出差额。
注意　它可能建议更新已有技能。若只是一条长期约束，系统也可能建议保存为规则。
来源　https://antigravity.google/docs/commands/learn/

## 让多个智能体并行核查资料 · /swarm
用途　信息调研、Agent 使用　antigravity-swarm
1. 先把可独立处理的材料和统一输出格式写清楚，再输入 /swarm 并按 Tab 选中。
2. 说明谁负责什么、用哪些资料、哪些动作不要做，交给协调者拆分。
3. 在协调者的回复中打开 Swarm 面板，看各成员的进度和复核意见，最后读汇总。
试问　/swarm 请让两名智能体分别核对甲、乙报价，第三名复核税费口径。甲含税 106 元，乙未税 100 元，税率都为 6%。只在对话里给出计算过程和结论。
验证　看板上能区分各成员的任务，汇总应指出两份报价折算后都是含税 106 元。
注意　这是预览功能。每名成员都会消耗额度，短小的任务可先用普通对话验证拆分方式。
来源　https://antigravity.google/docs/swarm/

## 把计算过程做成可调图表 · /generative_ui
用途　办公写作　antigravity-generative-ui
1. 在桌面 App 输入 /generative_ui，给出样例数字、计算公式和单位。
2. 写清哪些参数可调、默认值和范围，要求同时展示计算结果与关键假设。
3. 点击回复中的 HTML 成果打开侧栏，或在对话内直接试用小组件，逐项调整数值。
试问　/generative_ui 做一个活动预算计算器。固定场租 3000 元，单人餐费 80 元，人数滑块从 10 到 100，默认 50。显示总额和人均费用。
验证　默认结果应为 7000 元、人均 140 元。人数调至 100 后应为 11000 元、人均 110 元。
注意　该命令适用于 Antigravity App。CLI 无法显示此类交互组件。
来源　https://antigravity.google/docs/commands/generative-ui/

## 用浏览器实测页面操作 · /browser
用途　开发调试、信息调研　antigravity-browser
1. 输入 /browser，给出起始网址、要找的内容和停止位置。
2. 核实请求访问的域名，按本次任务需要授权。在侧栏观察它实际打开的页面。
3. 要求报告点击路径、最终网址和屏幕证据，遇到需要人工操作的环节就暂停。
试问　/browser 打开 Google Antigravity 官网 antigravity.google，从首页进入下载页，找到 Mac 的两种处理器选项。截图并列出支持的最低系统版本，停在下载前。
验证　对照截图核对选项和系统版本，检查给出的网址是否确实落在下载页。
注意　个人 Google 账号在 App 2.30.0 起可用内置浏览器。部分企业环境需要 Chrome 和管理员许可。
来源　https://antigravity.google/docs/commands/browser/

## 在对话里查询官方用法 · /antigravity-guide
用途　Agent 使用、信息调研　antigravity-guide
1. 输入 /antigravity-guide，先说你用的是 macOS 桌面 App、独立 IDE 还是 CLI。
2. 描述你想完成的事，要求给出最短操作路径、适用版本和官方链接。
3. 对照自己的菜单检查入口。若名称不同，补充当前版本和你看到的选项继续问。
试问　/antigravity-guide 我用 Mac 桌面 App，如何只给当前项目改权限预设？请给菜单路径和官方依据，再说明和全局设置的区别。
验证　答案应能指向项目设置，并给出可打开的官方页面，便于逐步核对。
注意　内置指南在 App 和 CLI 可调用。查阅新功能可能需要允许访问官方文档站。
来源　https://antigravity.google/docs/commands/antigravity-guide/

## 让每周报告按时自动生成 · /automation
用途　自动化、办公写作　antigravity-automation
1. 在资料所属的项目输入 /automation，写清周期、时区、资料范围和输出位置。
2. 跟随引导核对执行说明，可先试跑一次，确认它只读取指定文件且没有额外操作。
3. 点 Open Automations Dashboard，在 Paused 下找到任务。核对权限和时间后再手动启用。
试问　/automation 每周五上海时间下午 5 点，读取当前项目里本周的会议纪要，列出决议、负责人和未定事项。仅在任务对话中给出周报，不发给其他人。
验证　在 Automations 确认任务已开启，核对下次运行时间。需要当场验收时可点 Run Now 查看输出。
注意　用这个命令创建的任务默认每次开新对话。无人值守时，需要现场批准的操作会被拒绝。
来源　https://antigravity.google/docs/commands/automation/

## 在桌面端筛选内置技能 · Skills & Rules
用途　Agent 使用　antigravity-built-in-skills
1. 从 App 左侧打开 Customizations，进入 Installed。
2. 找到 Skills & Rules，打开 All 筛选器，按来源 Source 选择 Built In。
3. 记下想用的技能名，回到目标项目的输入框，输入斜杠和名称确认是否出现。
试问　筛选 Built In，找到 antigravity-guide。回到对话输入 /antigravity-guide，询问如何给项目加一条规则。
验证　清单能区分 Built In 和 Global。要核对项目实际加载的技能，再打开 Settings → Projects 下该项目的 Customizations。
注意　内置清单与当前客户端能运行的命令可能不同。这里也不会列出另一台电脑的全部个人技能。
来源　https://antigravity.google/docs/customization-discovery/

## 查明自定义技能为何没出现 · /agy-customizations
用途　Agent 使用　antigravity-agy-customizations
1. 在出现问题的项目里输入 /agy-customizations，附上预期技能名和当前客户端。
2. 先要求只读诊断，让它指出发现路径、文件格式和优先级的证据。
3. 按建议复核具体文件，确认修改范围后再修正。回到新对话输入斜杠查找该技能。
试问　/agy-customizations 我在项目里放了 weekly-check，但斜杠菜单找不到。只读检查目录层级、SKILL.md 的描述和同名冲突，先列出原因与最小改动。
验证　报告应给出检查过的实际路径或明确说明未找到。修正后在目标项目验证命令出现。
注意　检查应限定在相关技能目录。若涉及 MCP 或插件配置，不要在对话里粘贴令牌。
来源　https://antigravity.google/docs/commands/agy-customizations/

## 在项目里共享一套操作步骤 · SKILL.md
用途　Agent 使用、办公写作　antigravity-project-skill
1. 在项目里规划 .agents/skills/meeting-check/SKILL.md，确保技能目录直接位于 skills 下。
2. 在文件开头的 YAML 中声明 name 和 description。正文列清输入、检查顺序、输出格式和缺资料时的处理。
3. 确认内容可共享后保存，打开项目新对话，输入 /meeting-check 试用。配套参考文件放在技能目录里。
试问　请先展示 meeting-check 的 SKILL.md 草稿。输入是会议纪要，输出是决议、负责人和期限。未写明的字段填“待确认”，不要补造。
验证　给出“下周提交样稿”这一句，检查负责人是否标为待确认，期限是否保留原话。
注意　其他工具即使识别同一目录，也可能缺少脚本依赖或专属工具。先用纯文字流程验证。
来源　https://antigravity.google/docs/skills/

## 按需导入 Codex 技能 · /migrate-agent-settings
用途　Agent 使用　antigravity-import-codex
1. 在 Antigravity App 里输入 /migrate-agent-settings，说明来源是同一台电脑上的 Codex。
2. 先看可导入与跳过的清单，按名称选择需要的项目，排除无关的配置、凭证和工具连接。
3. 确认范围和插件名后再批准导入。到 Customizations → Installed 查看插件内的技能和启用状态。
试问　/migrate-agent-settings 只盘点 Codex 的个人技能，先列出名称和跳过原因。不导入 MCP、全局规则或提示词，等我选定再写入。
验证　确认插件只含选择的技能。用一条无副作用的样例验证，再检查原 Codex 目录仍可用。
注意　这是从 Codex 到 Antigravity 的一次导入，后续改动不会自动双向同步。
来源　https://antigravity.google/docs/migration/codex/

## 先审实施计划再动手 · /plan
用途　Agent 使用、办公写作　antigravity-plan
1. 在当前项目输入 /plan，写清预期结果、要保留的文件和不能动的部分。
2. 打开生成的 Implementation Plan，重点检查目标文件、处理顺序和验收方式。
3. 选中有疑问的步骤写批注，要求修订。确认范围和具体操作都合适时再点 Proceed。
试问　/plan 评估把项目里的零散会议纪要整理成按月可查的索引。保留所有原文件，先列目录示例、重名处理和验收办法，仅提交计划供我复核。
验证　计划里应有具体样例和抽查办法。审批前检查原文件没有被移动或覆盖。
注意　如需每次明确审批，到 Settings → General 查看 Plan Review Policy，选择 Always Ask。
来源　https://antigravity.google/docs/plan/

## 不中断主任务插问细节 · /btw
用途　Agent 使用、信息调研　antigravity-btw
1. 保持主任务运行，在同一个输入框里输入 /btw 和一个具体问题。
2. 在 Side Question 标签页核对答案和证据，主任务可以同时继续。
3. 如果答案会影响主任务，回到主对话明确说明要采用哪条结论。
试问　/btw 刚才讨论的转化率是按访客数还是访问次数计算的？只查已有资料，找不到就指出缺哪条定义。
验证　查看侧栏能否定位原始定义，主任务对话里不应多出这段问答。
注意　桌面 App 2.32.0 起，本地侧问可以只读查资料。远程对话和更早版本的侧问不能调用工具。
来源　https://antigravity.google/docs/commands/btw/

## 给长对话做阶段性整理 · /compact
用途　Agent 使用　antigravity-compact
1. 先在主对话里确认本阶段的结论、尚未解决的问题和关键资料位置。
2. 单独发送 /compact 可在整理后暂停。要接着处理，就把下一步任务写在命令后。
3. 让它复述要保留的约束，关键数字重新核对原始材料。
试问　/compact 继续上次的供应商比较。先复述已确认的预算上限和入围条件，再列尚缺报价的项目，暂不选供应商。
验证　新回复应延续已定的标准。抽查一条报价和一个截止日期，看是否与原始资料一致。
注意　摘要会舍弃部分细节。需要保留原文证据时，另存原始材料并在后续对话中重新引用。
来源　https://antigravity.google/docs/commands/compact/

## 让当前对话稍后再检查 · /schedule
用途　自动化　antigravity-schedule
1. 在进行中的对话输入 /schedule，指定几分钟后检查什么、结果怎样汇报。
2. 查看回复中的 Timed 或 Scheduled 步骤，确认有待执行的记录。
3. 等它触发后核对结果。若事情提前结束，可直接要求列出并取消对应的定时任务。
试问　/schedule 10 分钟后只检查一次，看看当前项目里是否出现本次导出的报告文件。告诉我文件名和大小，不打开内容。
验证　一次性任务应从 Pending 变为 Fired，并在当前对话返回检查结果。
注意　它依赖当前对话。重复轮询需写清停止次数，跨会话长期执行可改用 /automation。
来源　https://antigravity.google/docs/commands/schedule/

## 给长任务设定完成标准 · /goal
用途　自动化、Agent 使用　antigravity-goal
1. 输入 /goal，列清处理对象、允许的操作和能被验证的完成条件。
2. 在输入框上方查看 Active Goal，按需追问当前证据和完成进度。
3. 对照原条件检查最终清单。发现范围有误时，直接在同一对话要求停止当前目标。
试问　/goal 只读检查项目首页说明里指向本地文件的链接。逐条列出路径和存在状态，保证已核查数等于本地链接总数。无权读取的单列并停止重试。
验证　核对总数能否由有效、缺失、无法读取三类相加得到，再到侧栏检查目标状态。
注意　每个对话同时只有一个活动目标。开启新目标会取消旧目标，持续执行没有固定轮数上限。
来源　https://antigravity.google/docs/commands/goal/

## 用反例检验复杂的计算方案 · /boost
用途　开发调试　antigravity-boost
1. 把原始条件、单位、例外情况和验收样例写进同一条消息，前面加 /boost。
2. 要求先给出候选解法，再用临界值和反例验证，记录发现的问题。
3. 阅读最终结论和验证结果，手动复算一组不在原样例里的数字。
试问　/boost 设计阶梯收费公式。前 100 件每件 2 元，超出部分每件 1.5 元。分别验证 0、99、100、101 件，再找一个会让常见错误公式失效的反例。
验证　100 件应为 200 元，101 件应为 201.5 元。另取 120 件复算，结果应为 230 元。
注意　此命令面向付费方案，多轮复核会占用更多时间和额度。建议用于确实需要验证的难题。
来源　https://antigravity.google/docs/boost/

## 分阶段审阅一份复杂提案 · /teamwork
用途　信息调研、投资研究、办公写作　antigravity-teamwork
1. 新建对话，输入 /teamwork 和审阅目标，指出待审文件、受众及预期产物。
2. 回答范围访谈，复核团队给出的任务说明、工作目录和验收标准，确认后再批准。
3. 在子智能体面板查看分项进度，最后要求将不同角色的异议和处理理由合并。
试问　/teamwork 审阅我附上的场馆运营提案，分别核对客流依据、成本假设和执行风险。每项意见给出原文位置，结尾列出仍需补证的三件事。
验证　随机选一项异议，核对能否回到相应段落，并检查最终报告是否解释了采纳或保留的理由。
注意　需要付费方案，流程会使用专门的工作目录。授权前检查资料范围，短文可直接在普通对话审阅。
来源　https://antigravity.google/docs/teamwork/

## 批量提取多份文档的同类信息 · /run-workflow
用途　自动化、办公写作、信息调研　antigravity-run-workflow
1. 准备少量样本，在 /run-workflow 后写清输入范围、每份材料的统一字段和最后的汇总规则。
2. 检查生成的 Python 脚本是否只处理选定内容。若弹出执行请求，核对后再单次批准。
3. 展开各阶段查看成功和失败的文件，抽查首尾两份原文，再决定是否扩大批次。
试问　/run-workflow 对我选中的三份会议纪要各安排一个智能体，提取日期、事项、负责人、截止日。汇总时保留来源并标出空值和重复项，只在聊天里返回表格。
验证　汇总应覆盖三份输入，某份没有行动项也应单独说明。抽查一行能否还原到原文。
注意　此流程会执行 Python 脚本。子任务可能单独请求权限，部分任务失败时要核对整批是否跑完。
来源　https://antigravity.google/docs/dynamic-workflows/

## 在输入框准确指定参考资料 · @文件名
用途　办公写作、信息调研　antigravity-mention-files
1. 在输入框键入 @，继续输入文件名的一部分，查看匹配的文件、目录或当前对话成果。
2. 用方向键选择目标，核对路径后按 Return 或 Tab。选中项应显示成带名称的标签。
3. 需要对照时再选第二个文件，说明每个文件的作用以及要比较的字段。
试问　请只对照我选中的两份活动方案，指出预算、日期和人数上限的变化，每条附上新旧文件名。
验证　确认输入框里有两枚文件标签，答案中的文件名和数值能与两份原文对应。
注意　只输入 @ 时可能只看到规则和历史对话，继续键入文件名即可。选中目录会扩大可参考的范围。
来源　https://antigravity.google/docs/at-mentions/

## 把上次对话的结论带过来 · @ → Conversation
用途　Agent 使用、办公写作　antigravity-mention-history
1. 到目标对话的输入框键入 @，在弹出的菜单中选 Conversation。
2. 输入旧对话标题、项目名词或记得的一句原话，选择要引用的那条记录。
3. 确认输入框出现正确的标题标签，再补充你想沿用和需要重新核实的内容。
试问　请参考我刚选的那次讨论，提取已经确认的活动日期、场地和人数。把当时仅作为备选的方案另列，缺少记录就留空。
验证　抽查上一轮明确否决的方案，确保没有被当作已确认事项写进本次计划。
注意　智能体可按需读取所选对话的记录。若只有一小段适合分享，选中那段文字后用 Quote。
来源　https://antigravity.google/docs/at-mentions/

## 按回复内容找回历史对话 · ⌘K
用途　Agent 使用　antigravity-search
1. 在 Mac 桌面 App 按 ⌘K，确认搜索类别为 Conversations。
2. 输入旧消息中有辨识度的短语，查看高亮片段、所属项目和更新时间。
3. 用方向键选中结果，按 Return 打开。若要找项目文件，换用 ⌘P。
试问　先在一次对话中输入“本次演示代号是 maple-204”。切换对话后按 ⌘K 搜索 maple-204，打开对应记录。
验证　结果应高亮示例代号，并能打开之前写下它的那次对话。
注意　对话搜索覆盖提问和回复，文件正文、终端输出及独立成果内容不在这个搜索范围内。
来源　https://antigravity.google/docs/search/

## 只给当前项目调整权限 · Permission Preset
用途　Agent 使用　antigravity-project-permissions
1. 进入 Settings → Projects，先核对项目名和关联的文件夹。
2. 找到该项目的 Permission Preset，查看当前是否继承全局设置，按需要选 Request Review。
3. 回到项目检查输入框的权限选择器，再回到全局设置确认默认值没有变。
试问　在测试项目单独选择 Request Review，然后切换到另一个仍使用 Inherit Global 的项目，比较两边的设置。
验证　测试项目显示指定预设，另一项目仍继承全局。如要恢复，选 Use Global Settings。
注意　2.39.0 起 Default 并入 Request Review。沙箱内仍可能自动执行操作，重要文件应另行核对读写权限。
来源　https://antigravity.google/docs/permissions/

## 网页需要登录时手动接管 · Stop
用途　Agent 使用、信息调研　antigravity-browser-handoff
1. 使用内置浏览器执行一项只读查询。遇到登录提示时，先核对停留页面的域名和账号。
2. 等浏览器智能体暂停后，直接在该标签页完成登录和验证，保留原页面。
3. 回到主对话说明已登录，并重申允许查看的范围。需要彻底中止网页操作时，点标签页下方的红色 Stop。
试问　已在当前标签页完成登录，请继续查找帮助中心的订阅说明，只返回对应链接。不要打开账单、下载文件或更改套餐。
验证　观察是否在原标签页继续，核对最终链接和操作记录，确认未改动任何账户设置。
注意　个人账号的内置浏览器和 Chrome 分开保留登录状态。不要把密码、验证码或令牌写进对话。
来源　https://antigravity.google/docs/browser/

## 安装前看清插件包含什么 · Marketplace
用途　Agent 使用　antigravity-marketplace
1. 进入 Customizations → Marketplace，搜索产品名，点击卡片查看详情。
2. 查看来源、说明和示例提示，按页面显示逐项核对 Skills、MCP、Agents 和 Rules。
3. 仅在确认需要并接受授权范围后点 Add。进入 Installed 查看启用状态，必要时从更多菜单停用。
试问　搜索 Google Developer Knowledge，打开详情，查看示例提问和文档检索工具。先判断能否解决查官方配置的问题，暂不安装。
验证　检查自己能否说明插件会访问哪个服务、提供哪些工具，以及是否还要登录。
注意　有些插件需要 OAuth 或单独的密钥。启用插件前也要核对它是否包含自动运行的钩子。
来源　https://antigravity.google/docs/marketplace/

## 检查外部资料查询是否接通 · MCP Servers
用途　信息调研、Agent 使用　antigravity-mcp
1. 打开 Customizations → Installed，找到 MCP Servers 并检查目标服务是否已添加。
2. 若缺少需要的服务，点 Add MCP Server 搜索并核实提供方。确认权限后再添加或完成登录。
3. 在对话中点名该服务，先查询一条公开资料。若已有连接报错，可在更多菜单选择 Restart 后重试。
试问　请用 Google Developer Knowledge 查询 Antigravity 的项目技能目录。只读官方文档，给出来源链接。若服务未连接，请直接告诉我。
验证　查看实际工具调用是否成功，打开返回的官方页面核对路径。若只凭模型记忆回答，仍无法确认连接。
注意　远程服务会收到查询内容。测试时只用公开关键词，认证失败或额度不足时应先处理对应报错。
来源　https://antigravity.google/docs/mcp/

## 把口述需求转成可编辑草稿 · Ctrl+M
用途　办公写作　antigravity-dictation
1. 在 Mac 桌面 App 的输入框点击麦克风，或按 Control 和 M 启动听写。
2. 口述目标、约束和交付格式，结束听写后查看输入框里的文字。
3. 手动改正容易听错的人名、数字和否定词。确认无误后发送，查看文字回复。
试问　请把活动安排整理成三条待办。周三确认 15 人的场地，周四打印 18 份资料，周五收集反馈。先别发通知。
验证　发送前能编辑草稿。发送后检查三项安排、两个数字和暂不通知的要求都被保留。
注意　注意区分麦克风和声波图标。后者进入实时语音对话。首次使用时需允许访问麦克风。
来源　https://antigravity.google/docs/voice-mode/
