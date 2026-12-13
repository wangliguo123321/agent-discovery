# 什么时候该用 Antigravity 的 /teamwork？

**把目标交给一组助手，先商定怎样验收，再让它们分阶段完成。** 这是 [Google Antigravity 的 Teamwork 功能](https://antigravity.google/docs/teamwork/)，在 App 和命令行（CLI）的付费方案中提供。它适合需要分阶段交付、每一步都要检查的大任务，可能运行几小时甚至几天。任务越重，越值得先确认范围和用量。

## 先看你的工作怎样拆

| 你面临的情况 | 从这里开始 | 你会看到什么 |
| --- | --- | --- |
| 改一句文案、问一个概念 | 普通对话 | 直接回复 |
| 写报告时想请另一位助手单独查一处出处 | [子代理](https://antigravity.google/docs/subagents/) | 后台帮手把结果带回主对话 |
| 三个部分互相独立，可以同时做 | [/swarm](https://antigravity.google/docs/swarm/) | 成员分头工作，用共享消息板协调 |
| 围绕同一个技术难题反复找反例、修正和复测 | [/boost](https://antigravity.google/docs/boost/) | 不同助手接力检查先前的方案 |
| 上一步的结果决定下一步怎么做，最后还要整体验收 | [/teamwork](https://antigravity.google/docs/teamwork/) | 先确认任务说明，再分阶段执行和复核 |
| 一批材料要反复走同一套流程 | [/run-workflow](https://antigravity.google/docs/dynamic-workflows/) | 由脚本安排处理次序，汇总每份结果 |

## 第一次用，要做哪几件事？

1. **说清你想收到什么。** 在 App 新建对话，或在 CLI 输入框选择 `/teamwork`，在后面用自己的话描述目标。说明用途和交给谁就可以开始。角色名称和具体分工可以交给助手。
2. **回答范围问题。** 助手会追问哪些必须做到、哪些不能碰、哪些材料可用，以及如何证明结果可靠。做调研时可以要求“每个关键数字都能追溯到原始出处”。迁移项目时可以要求“旧版已经支持的流程在新版仍能跑通”。
3. **先读任务说明，再批准。** 核对交付物、检查方法、允许使用的材料和工作目录。默认位置是 `~/teamwork_projects/项目名`。如果需要先讨论、不写文件，或不能复用现成实现，应在这一步把边界讲清楚。批准后团队将自主推进。
4. **看计划和进度。** 项目计划告诉你下一步依赖什么，进度记录告诉你哪些阶段已完成、哪一项仍待核验。执行者负责产出，其他角色负责审阅、找反例、核实检查依据。最后还有独立的整体复核。
5. **收到了结果，抽查一项。** 从最初约定里挑一个重要条件，看能否找到对应成果和检查记录。若报告只说“全部通过”，没有数据来源或实际运行依据，要求补齐这一项，再决定是否接受。

## 刚开始怎么只看到提问？

这通常是第一阶段。先完成范围讨论并批准任务说明，才会进入分工执行。确认后仍没看到子代理卡片时，个人账号可在 [Settings → General → Interface Layout](https://antigravity.google/docs/settings/#interface-layout) 检查界面布局。Knowledge Work 会简化执行细节，Software Engineering 会显示子代理卡片。切换布局不会改变账号方案。

**还没确定要做什么？** 可以先用 [/grill-me](https://antigravity.google/docs/commands/grill-me/) 把需求问清，或用 [/plan](https://antigravity.google/docs/plan/) 先看路线。只想学习时读到这里即可，无需真的启动付费任务。

[在离线手册中查看本篇及其他能力](handbook.html#guide/antigravity-teamwork)

依据 Google 官方文档整理于 2026-12-13，未实际启动付费任务。
