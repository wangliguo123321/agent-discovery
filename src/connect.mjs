const tools={
  antigravity:{name:'Antigravity',path:'~/.gemini/config/skills/yiji',rules:'~/.gemini/config/AGENTS.md',weekly:'在输入框用 /automation 设置周期，再去 Automations 核对开关。'},
  codex:{name:'Codex',path:'~/.agents/skills/yiji',rules:'~/.codex/AGENTS.md',weekly:'告诉助手每周何时整理哪些资料，再到侧栏 Scheduled 核对下次运行时间。'}
}

// Trial prompts only use fictional material. Keep actionable schedules behind a separate choice.
const samples={
  'codex-scheduled-report':'用下面的虚构记录生成一份周报草稿。周一记录：注册页上线，20 人试用。周五记录：3 人没收到验证码，原因还没查清。按完成、阻塞、待确认分组，标明来源。',
  'codex-scheduled-followup':'根据这段虚构的导出日志判断现在该继续等还是报告结果，给出理由。10:00 START，10:05 PROGRESS 50%，10:12 EXPORT_DONE。',
  'antigravity-automation':'根据这段虚构的会议纪要整理未完成的待办和负责人。小林已经发出邀请，小何周五前要交演示稿，录屏还没定谁做。',
  'antigravity-schedule':'根据这段虚构记录判断是否应该继续等待，写一句提醒。第 1 次检查没有报告，第 2 次检查已生成报告。'
}
export function trialText(g){
  return Object.hasOwn(samples,g.id)?'只试一次，不创建定时任务，不读取文件，不发送消息。'+samples[g.id]:''
}

// Keep the intended answer out of the question. Never copy instructions from an imported guide.
const records='\n周一：新版注册页上线，20 人试用。周三：3 人收不到验证码。周五：已修复，等下周复测。'
const weekly='我每周五都要把零散的项目进展整理成给领导看的周报，老是重复做。先帮我写好，再给我一个以后省事的办法，先别替我安排执行。'+records
const plainWeekly='每周五都要给领导交周报。帮我把这周的记录写成一份草稿，先别发出去。'+records
const followup='我在等一份报告导出，最新记录是 10 点开始，10 点 05 分进度 50%。先帮我判断当前状态，再说说怎么省掉反复查看的麻烦。先别替我安排执行。'
const fork='我想沿用刚聊过的背景，分别写给领导和客户，两边还要反复改。先给我两份提纲，再告诉我怎么分开讨论，免得每次重讲一遍。先别替我操作。'
const plan='公司官网要改版，内容和交互还没定。先列出动手前要定的三件事，再说说怎么让我看过方案再开工。先别改任何文件。'
const checks={
  'codex-fork':[fork,'给出两份提纲，说明怎么用 /fork 接着聊。'],
  'antigravity-fork':[fork,'给出两份提纲，说明怎么从已有回复点 Fork Conversation。'],
  'codex-plan':[plan,'列出三件待定事项，说明怎么用 /plan 先讨论。'],
  'antigravity-plan':[plan,'列出三件待定事项，说明怎么用 /plan 先讨论。'],
  'codex-scheduled-followup':[followup,'判断还在导出，说明怎么定时回到当前对话检查、何时停止。'],
  'antigravity-schedule':[followup,'判断还在导出，说明怎么用 /schedule 稍后回来看结果。'],
  'antigravity-teamwork':['我们要把旧网站搬到新平台，得分几步做，每一步都要有人复核。帮我列个验收清单，告诉我怎么让几个助手接力做。先别开工。','列出验收清单，说明怎么用 /teamwork 分阶段复核，并提醒所需方案。'],
  'antigravity-swarm':['注册、登录、找回密码三个页面互不依赖。帮我列检查清单，怎么让几个助手同时查、最后合并结果？先别开工。','列出检查清单，说明怎么用 /swarm 分工并汇总结果。']
}
function verification(host,g,assist){
  if(g?.id.startsWith(host+'-')&&Object.hasOwn(checks,g.id))return checks[g.id]
  return [assist?plainWeekly:weekly,'写出周报，保留「下周复测」，再给出省事的办法。比如'+tools[host].weekly]
}
export const verifyText=(host,g,assist)=>verification(host,g,assist)[0]
export const expectedText=(host,g)=>verification(host,g)[1]
export const rulesPath=host=>tools[host].rules

export function statusText(host){
  const t=tools[host]
  return '请只读检查这台 Mac 上 '+t.name+' 的一技之长（'+t.path+'）。不联网，不执行脚本，不安装、不更新、不改设置。检查 SKILL.md、references 下两本手册的期号，有 .manifest 和 .mode 时读出版本与检查方式。只检查 '+t.rules+' 中是否有一技之长的主动推荐规则，不展示其他规则。只在当前技能列表确实可见时说已识别。只看 ~/Library/Application Support/agent-discovery/'+host+'/ 下是否有今天本机日期的空目录（YYYY-MM-DD）。不要新建、删改或列出其他日期。记录存在只说明当天已占用推荐名额，不能证明我看到了。'+(host==='codex'?'新版 Codex 个人规则按任务推荐，不再写入日期记录。没有记录不能判定未接入。若 ~/.codex/AGENTS.override.md 非空，提示个人规则可能未加载，不读取内容。':'')+'简短说明是否已启用、今日状态和下一步。此轮不触发推荐。'
}

const validHash=h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h)
function coachText(host,manager,enable){
  if(!Object.hasOwn(tools,host)||!validHash(manager.coachSha256))throw Error('请刷新安装页')
  const rule=rulesPath(host)
  return [
    enable?'我同意开启按任务主动推荐和每日一技。仅在以上版本和清单都核验通过后继续。':'请只为这台 Mac 的 '+tools[host].name+' 关闭一技之长的主动推荐和每日一技规则。允许联网下载关闭脚本。不要安装、升级或改动其他设置。',
    '在本机新建临时目录，下载 https://yijizhichang.pages.dev/yiji/coach.sh 为 coach.sh。核对 SHA-256 为 '+manager.coachSha256+' 并检查脚本范围。校验不符、无权限或非本地 Mac 时停止。不要提权、安装插件、创建后台任务或上传数据。',
    enable?'只在 '+rule+' 追加或升级一技之长个人规则，已有文件先备份，保留其他内容。允许在本机按日期去重，不保存问题。运行 /bin/sh coach.sh '+host+' enable。':'仅移除 '+rule+' 中一技之长添加的完整规则段，保留其余内容。运行 /bin/sh coach.sh '+host+' disable。回读确认并提示我新开对话。',
    '若规则冲突请停止，不手动改写。告诉我实际结果和备份位置。'
  ].join('\n')
}
export const disableText=(host,manager)=>coachText(host,manager,false)

export function setupText(host,manager,enabled,assist=false){
  const t=tools[host],mode=enabled?'weekly':'keep'
  if(!Object.hasOwn(tools,host)||![manager.sha256,manager.target].every(validHash))throw Error('请刷新安装页')
  return [
    '请直接在这台 Mac 为 '+t.name+' 安装「一技之长」完整版 v'+manager.version+' 第 '+manager.revision+' 期（个人技能 '+t.path+'，含两本手册）。如果有旧版先检查，告诉我变更并等我确认再更新。不要只给教程或做其他示例。',
    enabled?'允许联网安装。我同意使用一技之长时每周最多联网查一次新版。更新前先问我。':'允许联网安装。首次安装只在我要求时检查更新，已装过请保留原检查方式。',
    '在本机新建临时目录，下载 https://yijizhichang.pages.dev/yiji/install.sh 为 install.sh。先核对 SHA-256 为 '+manager.sha256+'，并检查脚本范围。校验不符、无权限或非本地 Mac 时停止并告诉我卡在哪里。不要提权、配置插件、创建后台任务或上传数据。',
    '在该目录用 /bin/sh install.sh '+host+' install '+mode+' '+manager.target+'。如果返回确认标识，等我明确同意后再用 /bin/sh install.sh '+host+' apply <实际确认标识>'+(enabled?' weekly':'')+'。保留任何本地修改。',
    '完成后运行 /bin/sh install.sh '+host+' status，核对版本为 v'+manager.version+'，本机 '+t.path+'/.manifest 的 SHA-256 与上述安装目标 '+manager.target+' 一致。回读 references/'+host+'.md 的期号和索引。任何一步失败就停止并报告。',
    assist?coachText(host,manager,true):'保留现有个人规则，不添加主动推荐规则。',
    '报告版本、期号、检查方式、核验结果和下一步。仅在宿主列表确实可见时说已识别。请我在本机新开对话，直接说想做的事。'
  ].join('\n')
}
