const tools={
  antigravity:{name:'Antigravity',path:'~/.gemini/config/skills/yiji',mention:'/yiji',query:'什么任务适合 /teamwork，什么任务更适合 /swarm？'},
  codex:{name:'Codex',path:'~/.agents/skills/yiji',mention:'$yiji',query:'/plan 和 /fork 分别适合什么情况？'}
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

export function verifyText(host,g){
  const t=tools[host]
  const question=g?'手册里「'+g.title+'」怎么用？怎么确认生效？':t.query
  return t.mention+' '+question+' 请查本地一技之长手册，附期号和对应的官方链接。若找不到技能或手册，请明确说缺什么。只讲解，不启动任务。'
}

export function statusText(host){
  const t=tools[host]
  return '请只读检查这台 Mac 上 '+t.name+' 的一技之长（'+t.path+'）。不联网，不执行脚本，不安装、不更新、不改设置。检查 SKILL.md、references 下两本手册的期号，有 .manifest 和 .mode 时读出版本与检查方式。只在当前技能列表确实可见时说已识别。用简短中文告诉我已有的内容、还缺什么、是否需要再接入。'
}

export function setupText(host,manager,enabled){
  const t=tools[host],mode=enabled?'weekly':'keep'
  if(!Object.hasOwn(tools,host)||![manager.sha256,manager.target].every(h=>/^[a-f0-9]{64}$/.test(h)))throw Error('请刷新安装页')
  return [
    '请直接在这台 Mac 为 '+t.name+' 安装「一技之长」完整版 v'+manager.version+' 第 '+manager.revision+' 期（个人技能 '+t.path+'，含两本手册）。如果有旧版先检查，告诉我变更并等我确认再更新。不要只给教程或做其他示例。',
    enabled?'允许联网安装。我同意使用一技之长时每周最多联网查一次新版。更新前先问我。':'允许联网安装。首次安装只在我要求时检查更新，已装过请保留原检查方式。',
    '在本机新建临时目录，下载 https://yijizhichang.pages.dev/yiji/install.sh 为 install.sh。先核对 SHA-256 为 '+manager.sha256+'，并检查脚本范围。校验不符、无权限或非本地 Mac 时停止并告诉我卡在哪里。不要提权、配置插件、创建后台任务或上传数据。',
    '在该目录用 /bin/sh install.sh '+host+' install '+mode+' '+manager.target+'。如果返回确认标识，等我明确同意后再用 /bin/sh install.sh '+host+' apply <实际确认标识>'+(enabled?' weekly':'')+'。保留任何本地修改。',
    '完成后运行 /bin/sh install.sh '+host+' status，回读个人技能目录中 references/'+host+'.md 的期号和索引。只报告版本、期号、检查方式、核验结果和下一步。仅在宿主列表确实可见时说已识别。请我新开本机对话，发送页面第 3 步的验证问题。'
  ].join('\n')
}
