const tools={
  antigravity:{name:'Antigravity',path:'~/.gemini/config/skills/yiji',mention:'/yiji',query:'什么任务适合 /teamwork，什么任务更适合 /swarm？'},
  codex:{name:'Codex',path:'~/.agents/skills/yiji',mention:'$yiji',query:'/plan 和 /fork 分别适合什么情况？'}
}

export function verifyText(host){
  const t=tools[host]
  return t.mention+' '+t.query+' 请查本地一技之长手册，附期号和对应的官方链接。若找不到技能或手册，请明确说缺什么。只讲解，不启动任务。'
}

export function setupText(host,manager,enabled){
  const t=tools[host],mode=enabled?'weekly':'manual'
  if(!Object.hasOwn(tools,host)||![manager.sha256,manager.target].every(h=>/^[a-f0-9]{64}$/.test(h)))throw Error('请刷新安装页')
  return [
    '请直接在这台 Mac 为 '+t.name+' 安装「一技之长」完整版 v'+manager.version+' 第 '+manager.revision+' 期（个人技能 '+t.path+'，含两本手册）。如果有旧版先检查，告诉我变更并等我确认再更新。不要只给教程或做其他示例。',
    enabled?'我同意使用一技之长时每周最多联网查一次新版。更新前先问我。':'本次允许联网安装，日后只在我要求时检查更新。',
    '在本机新建临时目录，下载 https://yijizhichang.pages.dev/yiji/install.sh 为 install.sh。先核对 SHA-256 为 '+manager.sha256+'，并检查脚本范围。校验不符、无权限或非本地 Mac 时停止并告诉我卡在哪里。不要提权、配置插件、创建后台任务或上传数据。',
    '在该目录用 /bin/sh install.sh '+host+' install '+mode+' '+manager.target+'。如果返回确认标识，等我明确同意后再用 /bin/sh install.sh '+host+' apply <实际确认标识> '+mode+'。已是同版时核实检查方式，按本次选择需要时运行 /bin/sh install.sh '+host+' reminders '+mode+'。保留任何本地修改。',
    '完成后运行 /bin/sh install.sh '+host+' status，回读 references/'+host+'.md 的索引及相关条目，报告版本、期号、检查方式并回答“'+t.query+'”附官方出处。仅在宿主列表确实可见时说已识别，文件就位后建议换个对话验证。'
  ].join('\n')
}
