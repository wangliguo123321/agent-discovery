import {setupText,verifyText,expectedText,trialText,statusText,disableText,rulesPath} from './connect.mjs'
import {menuRequest} from './menu-request.mjs'

const tools={antigravity:'Antigravity',codex:'Codex'}

// Only copy an explicit request. A clipboard result says nothing about installation.
export function startWelcome({common,starters,ui,esc,openPanel,top,productMark,manager,initialHost}){
  const root=document.querySelector('#welcome')
  const $=q=>root.querySelector(q)
  const icons=['file-text','list-checks','columns-2','chart-no-axes-combined','bug','clock']
  let active=starters[0],host,origin
  let copyId=0
  // Only remember which install option was copied in this tab. Never inspect
  // the system clipboard or store the prompt itself.
  const lastKey='yiji.lastSetup'
  let lastSetup=''
  try{lastSetup=sessionStorage.getItem(lastKey)||''}catch{}
  function setupChoice(){return host+(weekly?.checked?'-weekly':'-default')+(assist?.checked?'-assist':'')+(menu?.checked?'-menu':'')}
  function warnIfChanged(){
    if(lastSetup&&lastSetup!==setupChoice())$('.copy-warning').hidden=false
  }
  function copiedSetup(value){
    lastSetup=value
    try{if(value)sessionStorage.setItem(lastKey,value);else sessionStorage.removeItem(lastKey)}catch{}
    $('.copy-warning').hidden=true
  }
  function clearCopies(){
    copyId++
    for(const status of root.querySelectorAll('.step-result'))status.textContent=''
  }
  const copyStatus='<div class="step-result" role="status" aria-live="polite"></div>'
  const heading=(n,label)=>`<h2><span class="step-no">${n}</span>${label}</h2>`
  const download=`<a class="light" href="./yiji-mac.zip" download>${ui('download')} 下载助手离线包</a>`
  const projectSteps=`<p>解压后，用 <b data-tool-name></b> 打开 <b>yiji</b> 文件夹，再把安装请求发给它。离线包有两本手册，不含菜单栏应用或更新检查。</p>`
  const setup=`<div class="start-action">
    <button class="send-to" data-start="setup">${ui('copy')} <span></span></button>
    <button class="inspect" data-start="preview">预览安装请求</button>
  </div>${copyStatus}`
  root.innerHTML=`<div class="welcome-heading${manager?' with-menu':''}">
      <div>
      <div class="supported">${ui('book-open')} Mac <i></i> ${manager?'安装与更新 · 第 '+esc(manager.revision)+' 期':'离线安装'}</div>
      <h1>只说目标，<em>让助手推荐做法</em></h1>
      <p>比如「帮我把这周的进展写成周报」。${manager?'开启主动推荐后，助手先写周报，再教你下周怎么省事。':'装好后直接说想做什么，不用记命令。'}</p>
      <button class="textlink today-launch" data-act="today">看今天的 Mac 新用法，无需安装 →</button>
      <div class="quick-example" data-copy-zone><button class="textlink" data-start="quick">${ui('copy')}先试写一份周报，不安装</button>${copyStatus}</div>
      <div class="return-guide" data-copy-zone hidden><a class="textlink"></a><button class="textlink" data-start="single">复制单次试用</button>${copyStatus}</div>
      </div>
      ${manager?`<div class="menu-only" data-copy-zone>
        <h2>${ui('monitor-cog')}只想在菜单栏每天看一招？</h2>
        <p>交给 Mac 上的 Codex 或 Antigravity 安装。点顶部「一技」看卡片，不改助手配置。</p>
        <div class="menu-actions">
          <button class="light" data-start="menu">${ui('copy')}复制菜单栏安装请求</button>
          <button class="inspect" data-start="menu-preview">预览请求</button>
        </div>
        <p class="menu-support">Apple 芯片 · macOS 13 及以上 · 未经 Apple 公证</p>
        ${copyStatus}
      </div>`:''}
    </div>
    <div class="welcome-body">
      <div class="welcome-intro">
        ${heading(1,'选你正在用的助手')}
        <div class="host-choice" role="group" aria-label="选择助手">
          ${Object.entries(tools).map(([key,name])=>`<button data-start="host" data-host="${key}">${productMark(key)}${name}${ui('check')}</button>`).join('')}
        </div>
        <div data-copy-zone>
          <div class="setup-title">${heading(2,manager?'把安装请求发给它':'下载后交给助手安装')}<button class="textlink" data-start="status">${ui('copy')}装过了？只检查</button></div>
          ${manager?`<p class="start-info">复制后粘贴到 Mac 上的 <b data-tool-name></b> 对话里。发送即允许联网安装个人技能、两本手册和更新检查脚本。替换旧版前会先问你。</p>
          <div class="assist-choice">
            <label class="weekly-check"><input type="checkbox" data-start-assist autocomplete="off" aria-describedby="assist-note"><span>按任务主动推荐用法</span></label>
            <p class="check-note" id="assist-note">需要时在回答里顺手介绍一种做法。备份后添加个人规则到 <code data-rules></code>，不记录问题。</p>
          </div>
          <label class="weekly-check"><input type="checkbox" data-start-weekly autocomplete="off" aria-describedby="weekly-note"><span>使用时每周最多联网检查一次更新</span></label>
          <p class="check-note" id="weekly-note">只检查助手技能和手册。新装默认手动检查，已有设置会保留。</p>
          <label class="weekly-check"><input type="checkbox" data-start-menu autocomplete="off" aria-describedby="menu-note"><span>一起安装 Mac 菜单栏</span></label>
          <p class="check-note" id="menu-note">点「一技」看今日卡片。新装默认不自动检查应用更新、不随登录启动，右键可开启。</p>`:`<div class="offline-first">${download}${projectSteps}</div>`}
          <p class="grant-note">${manager?'':'离线安装会写入个人技能和手册。'}一技之长免费，发送对话会使用助手自身额度。</p>
          <p class="copy-warning" role="alert" hidden>选项已改变，剪贴板不会自动更新。请重新复制，再粘贴发送。</p>
          ${setup}
        </div>
      </div>
      <div class="welcome-check">
        ${heading(3,'新开对话，像平时一样问')}
        <p class="start-info">等助手确认已装好，在本机 <b data-tool-name></b> 新开对话。直接说你想做的事，或试试这道题。</p>
        <div data-copy-zone>
          <div class="check-prompt">
            <p></p>
            <button class="textlink" data-start="verify">${ui('copy')} 复制验证问题</button>
          </div>
          ${copyStatus}
        </div>
        <div class="check-tip">${ui('circle-check')}<p><b>期待看到什么？</b> <span class="expected"></span></p></div>
        <p class="grant-note">只看答案无法确认是否已接入。想确认助手有没有识别，请用第 2 步的「装过了？只检查」。</p>
        ${manager?`<div class="assist-help" data-copy-zone>
          <p class="start-info"><b>每日一技在哪里看？</b> 点 Mac 顶部的「一技」，或点上方的「看今天的 Mac 新用法」。想在对话中也收到建议，勾选「按任务主动推荐用法」。</p>
          <button class="textlink" data-start="disable">${ui('copy')} 复制关闭主动推荐的请求</button>
          ${copyStatus}
        </div>`:''}
      </div>
    </div>
    <div class="start-more">
      <details class="whole-project">
        <summary>${ui('package')}${manager?'安装遇到问题？':'没有识别手册？'}<span>${manager?'排查权限或改用离线包':'查看解决办法和精简版'}</span>${ui('chevron-right')}</summary>
        <div class="full-steps">
          <h3>新对话找不到手册</h3>
          <p>先点第 2 步「装过了？只检查」，把检查请求发给助手。只有精简版或缺少手册时，重新发送安装请求。文件齐全时，在另一个本机项目新开对话，输入 <b class="retry-mention"></b> 看能否选中。仍未出现时保存工作并重启助手。</p>
          ${manager?`<div data-copy-zone>
            <h3>助手不能联网</h3>${projectSteps}
            <div class="more-actions">${download}<button class="textlink" data-start="phrase">${ui('copy')} 复制离线安装请求</button></div>
            ${copyStatus}
          </div>`:''}
          <h3>电脑禁止安装</h3>
          <p>遵守公司的权限设置。可以<a class="textlink" href="#explore">直接查手册</a>，或在下面选个任务试一次。</p>
          <div data-copy-zone>
            <h3>只想让助手掌握六种工作方法</h3>
            <p>精简版不含两本工具手册和更新检查。复制精简版给 <b data-tool-name></b>，或把下载的 START.md 发给它。</p>
            <div class="more-actions">
              <button class="textlink" data-start="lite">${ui('copy')} 复制精简版</button>
              <button class="inspect" data-start="lite-preview">查看内容</button>
              <a class="textlink" href="./START.md" download>${ui('download')} 下载 START.md</a>
            </div>${copyStatus}
          </div>
        </div>
      </details>
      <details class="demo-wrap">
        <summary>${ui('messages-square')}先试一次，不安装<span>体验写周报、整理待办等六种方法</span>${ui('chevron-right')}</summary>
        <div class="demo-body" data-copy-zone>
          <div class="choices" role="group" aria-label="选择试用任务">${starters.map((t,i)=>`<button data-start="pick" data-key="${t.id}">${ui(icons[i])}${esc(t.title)}</button>`).join('')}</div>
          <div class="sample-chat" aria-live="polite"></div>
          <button class="light" data-start="try">${ui('copy')} 复制试用示例</button>
          ${copyStatus}
        </div>
      </details>
    </div>`

  function choose(task){
    active=task
    clearCopies()
    for(const b of root.querySelectorAll('[data-key]'))b.setAttribute('aria-pressed',String(b.dataset.key===task.id))
    $('.sample-chat').innerHTML=`<div class="said"><b>帮我${esc(task.title)}。</b>${esc(task.sample)}</div>
      <div class="replied"><span>${ui('sparkles')}</span><p>${esc(task.preview)}</p></div>`
  }
  const weekly=$('[data-start-weekly]'),assist=$('[data-start-assist]'),menu=$('[data-start-menu]')
  function select(value){
    const next=value==='codex'?'codex':'antigravity'
    if(next===host)return
    host=next
    if(weekly)weekly.checked=false
    if(menu)menu.checked=false
    if(assist){
      assist.checked=false
      $('[data-rules]').textContent=rulesPath(host)
    }
    for(const b of root.querySelectorAll('[data-host]'))b.setAttribute('aria-pressed',String(b.dataset.host===host))
    for(const label of root.querySelectorAll('[data-tool-name]'))label.textContent=tools[host]
    clearCopies()
    if(!root.hidden)warnIfChanged()
    $('.send-to span').textContent='复制给 '+tools[host]
    const g=lesson()
    $('.retry-mention').textContent=host==='codex'?'$yiji':'/yiji'
    $('.quick-example').hidden=Boolean(g)
    $('.check-prompt p').textContent=request('verify')
    $('.expected').textContent=expectedText(host,g)
    $('.return-guide').hidden=!g
    if(g){
      $('.return-guide a').href='#guide/'+g.id
      $('.return-guide a').textContent='← '+g.title
      $('[data-start=single]').hidden=!trialText(g)
    }
  }
  function lesson(){return origin?.id.startsWith(host+'-')?origin:null}
  choose(active)
  select(typeof initialHost==='function'?initialHost():initialHost)
  for(const input of [weekly,assist,menu])input?.addEventListener('change',()=>{
    clearCopies()
    warnIfChanged()
    $('.check-prompt p').textContent=request('verify')
  })

  function inspect(text,manual,act){
    const onlyMenu=act==='menu'||act==='menu-preview'
    const title=onlyMenu?'菜单栏安装请求':act==='lite-preview'?'精简版安装请求':'安装请求预览'
    openPanel(top('一技之长')+`<div class="inside intro-copy"><h2 id="dialogTitle">${manual?'请手动复制下方文字':title}</h2>
      <p>请确认接收请求的助手是 ${onlyMenu?'本机 Codex 或 Antigravity':tools[host]}。复制到剪贴板后，仍需你粘贴并发送。</p>
      <textarea readonly aria-label="发给助手的文字">${esc(text)}</textarea>
      <p>${manual?'自动复制失败，请勿直接粘贴旧内容。':''}Mac 上按 ⌘ A 全选、⌘ C 复制，再用 ⌘ V 粘贴。手机上长按文字，选择全选、复制，回到 Mac 上发送。</p></div>`)
    const box=document.querySelector('.intro-copy textarea')
    box.focus();box.select()
  }
  function request(act){
    if(act==='menu'||act==='menu-preview')return menuRequest(manager.menuSha256)
    if(act==='verify')return verifyText(host,lesson(),assist?.checked)
    if(act==='status')return statusText(host)
    if(act==='disable')return disableText(host,manager)
    if(act==='quick')return trialText({id:'codex-scheduled-report'})
    if(act==='single')return trialText(lesson())
    if(act==='try')return active.prompt+'\n\n以下是虚构的试用素材。\n'+active.sample
    if(act==='lite'||act==='lite-preview'){
      return ['请只给当前 Mac 上的 '+tools[host]+' 安装一技之长精简版。无需演示。',common.scope,common.host,common.file,common.verify,common.block].join('\n\n')
    }
    if(!manager||act==='phrase')return '请在 Mac 上只为 '+tools[host]+' 安装当前 yiji 项目里的「一技之长」完整版。请先阅读 START.md，使用本地文件，不联网，跳过任务演示。安装后核对技能和两本手册，报告实际识别情况，并从手册中找一条用法，附期号和官方链接。'
    const skill=setupText(host,manager,weekly.checked,assist.checked)
    if(!menu.checked)return skill
    return ['请依次完成下面两项安装，分别报告结果。','第一项 · 助手技能',skill,'第二项 · Mac 菜单栏',menuRequest(manager.menuSha256)].join('\n\n')
  }
  root.addEventListener('click',async e=>{
    const b=e.target.closest('[data-start]')
    if(!b)return
    const act=b.dataset.start
    if(act==='host'){
      select(b.dataset.host)
      const path=origin?'#start/'+origin.id:'#start'
      history.replaceState(history.state,'',path+'?tool='+host)
      return
    }
    if(act==='pick'){choose(starters.find(t=>t.id===b.dataset.key));return}
    clearCopies()
    const requestId=copyId
    const result=b.closest('[data-copy-zone]').querySelector('.step-result')
    let text
    try{text=request(act)}catch{
      result.textContent='安装信息不完整，已停止复制。请刷新网页重试。'
      return
    }
    if(act==='preview'||act==='lite-preview'||act==='menu-preview'){inspect(text,false,act);return}
    const choice=act==='setup'?setupChoice():''
    try{await navigator.clipboard.writeText(text)}catch{
      if(requestId===copyId&&!root.hidden)inspect(text,true,act)
      return
    }
    copiedSetup(choice)
    warnIfChanged()
    if(requestId!==copyId||root.hidden)return
    if(act==='menu'){
      result.innerHTML=`${ui('check')}<span>已复制。请在本机助手里按 <b>⌘ V</b> 粘贴并发送。仅安装菜单栏，自动检查和登录启动需右键「一技」开启。</span>`
      return
    }
    const detail=({try:'已复制试用示例，不会安装。',single:'已复制单次试用。',quick:'已复制周报试用，不会安装。',status:'已复制只读检查，不会安装或更改设置。',disable:'已复制关闭请求。发送后保留手册和检查设置。',verify:'已复制验证问题。请新开对话。',lite:'已复制精简版。'})[act]||'已复制安装请求。'
    result.innerHTML=`${ui('check')}<span>${detail}回到 Mac 上的 ${tools[host]}，按 <b>⌘ V</b> 粘贴并发送。</span>`
  })
  return {open(value,g){origin=g;host=undefined;select(value);warnIfChanged()}}
}
