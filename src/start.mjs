import {setupText,verifyText,trialText,statusText} from './connect.mjs'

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
  function setupChoice(){return host+(weekly?.checked?'-weekly':'-default')}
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
  const download=`<a class="light" href="./yiji-mac.zip" download>${ui('download')} 下载完整项目</a>`
  const projectSteps=`<p>解压后，用 <b data-tool-name></b> 打开 <b>yiji</b> 文件夹，再把安装请求发给它。完整项目含两本手册，离线安装不含更新检查。</p>`
  const setup=`<div class="start-action">
    <button class="send-to" data-start="setup">${ui('copy')} <span></span></button>
    <button class="inspect" data-start="preview">预览安装请求</button>
  </div>${copyStatus}`
  root.innerHTML=`<div class="welcome-heading">
      <div class="supported">${ui('book-open')} Mac <i></i> ${manager?'安装与更新 · 第 '+esc(manager.revision)+' 期':'离线安装'}</div>
      <h1>让你的助手学会<em>查手册</em></h1>
      <p>装好后问「<b class="mention"></b> 怎么整理每周进展？」就能看到操作步骤和官方出处。</p>
      <div class="quick-example" data-copy-zone><button class="textlink" data-start="quick">${ui('copy')}先试写一份周报，不安装</button>${copyStatus}</div>
      <div class="return-guide" data-copy-zone hidden><a class="textlink"></a><button class="textlink" data-start="single">复制单次试用</button>${copyStatus}</div>
    </div>
    <div class="welcome-body">
      <div class="welcome-intro">
        ${heading(1,'选你正在用的助手')}
        <div class="host-choice" role="group" aria-label="选择助手">
          ${Object.entries(tools).map(([key,name])=>`<button data-start="host" data-host="${key}">${productMark(key)}${name}${ui('check')}</button>`).join('')}
        </div>
        <div data-copy-zone>
          <div class="setup-title">${heading(2,manager?'把安装请求发给它':'下载后交给助手安装')}<button class="textlink" data-start="status">${ui('copy')}装过了？只检查</button></div>
          ${manager?`<p class="start-info">粘贴到 Mac 上的 <b data-tool-name></b> 对话里。发送即允许联网，写入个人技能、两本手册和检查脚本。替换旧版前会先问你。</p>
          <label class="weekly-check"><input type="checkbox" data-start-weekly autocomplete="off"><span>使用一技之长时，每周最多检查一次更新</span></label>
          <p class="check-note">不勾选时，新装默认手动检查，已装沿用原设置。更新前会先问你。</p>`:`<div class="offline-first">${download}${projectSteps}</div>`}
          <p class="grant-note">${manager?'':'离线安装会写入个人技能和手册。'}一技之长免费，发送对话会使用助手自身额度。</p>
          <p class="copy-warning" role="alert" hidden>选项已改变，剪贴板不会自动更新。请重新复制，再粘贴发送。</p>
          ${setup}
        </div>
      </div>
      <div class="welcome-check" data-copy-zone>
        ${heading(3,'新开对话，确认能用了')}
        <p class="start-info">等助手确认已装好两本手册，在 <b data-tool-name></b> 另开一个本地对话，发送下面的问题。</p>
        <div class="check-prompt">
          <p></p>
          <button class="textlink" data-start="verify">${ui('copy')} 复制验证问题</button>
        </div>
        ${copyStatus}
        <div class="check-tip">${ui('circle-check')}<p><b>怎样算成功？</b> 回答里有具体用法、手册期号${manager?'（本版第 '+esc(manager.revision)+' 期）':''}和官方链接。只说“文件已保存”还需验证。</p></div>
        <p class="grant-note">接入后由你主动提问。每周检查只查新版，不会每天推送。每日推荐插件可另选。</p>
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
  const weekly=$('[data-start-weekly]')
  function select(value){
    const next=value==='codex'?'codex':'antigravity'
    if(next===host)return
    host=next
    if(weekly)weekly.checked=false
    for(const b of root.querySelectorAll('[data-host]'))b.setAttribute('aria-pressed',String(b.dataset.host===host))
    for(const label of root.querySelectorAll('[data-tool-name]'))label.textContent=tools[host]
    clearCopies()
    if(!root.hidden)warnIfChanged()
    $('.send-to span').textContent='复制给 '+tools[host]
    const g=lesson()
    $('.mention').textContent=host==='codex'?'$yiji':'/yiji'
    $('.retry-mention').textContent=$('.mention').textContent
    $('.quick-example').hidden=Boolean(g)
    $('.check-prompt p').textContent=verifyText(host,g)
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
  weekly?.addEventListener('change',()=>{clearCopies();warnIfChanged()})

  function inspect(text,manual,lite=false){
    openPanel(top('一技之长')+`<div class="inside intro-copy"><h2 id="dialogTitle">${manual?'请手动复制下方文字':lite?'精简版安装请求':'安装请求预览'}</h2>
      <p>请确认接收请求的助手是 ${tools[host]}。复制到剪贴板后，仍需你粘贴并发送。</p>
      <textarea readonly aria-label="发给助手的文字">${esc(text)}</textarea>
      <p>${manual?'自动复制失败，请勿直接粘贴旧内容。':''}Mac 上按 ⌘ A 全选、⌘ C 复制，再用 ⌘ V 粘贴。手机上长按文字，选择全选、复制，回到 Mac 上发送。</p></div>`)
    const box=document.querySelector('.intro-copy textarea')
    box.focus();box.select()
  }
  function request(act){
    if(act==='verify')return verifyText(host,lesson())
    if(act==='status')return statusText(host)
    if(act==='quick')return trialText({id:'codex-scheduled-report'})
    if(act==='single')return trialText(lesson())
    if(act==='try')return active.prompt+'\n\n以下是虚构的试用素材。\n'+active.sample
    if(act==='lite'||act==='lite-preview'){
      return ['请只给当前 Mac 上的 '+tools[host]+' 安装一技之长精简版。无需演示。',common.scope,common.host,common.file,common.verify,common.block].join('\n\n')
    }
    if(!manager||act==='phrase')return '请在 Mac 上只为 '+tools[host]+' 安装当前 yiji 项目里的「一技之长」完整版。请先阅读 START.md，使用本地文件，不联网，跳过任务演示。安装后核对技能和两本手册，报告实际识别情况，并从手册中找一条用法，附期号和官方链接。'
    return setupText(host,manager,weekly.checked)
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
      result.textContent='安装信息不完整，已停止复制。请刷新网页重试或使用下方的离线包。'
      return
    }
    if(act==='preview'||act==='lite-preview'){inspect(text,false,act==='lite-preview');return}
    const choice=act==='setup'?setupChoice():''
    try{await navigator.clipboard.writeText(text)}catch{
      if(requestId===copyId&&!root.hidden)inspect(text,true)
      return
    }
    copiedSetup(choice)
    warnIfChanged()
    if(requestId!==copyId||root.hidden)return
    const detail=({try:'已复制试用示例，不会安装。',single:'已复制单次试用。',quick:'已复制周报试用，不会安装。',status:'已复制只读检查，不会安装或更改每周检查设置。',verify:'已复制验证问题。请新开对话。',lite:'已复制精简版。'})[act]||'已复制安装请求。'
    result.innerHTML=`${ui('check')}<span>${detail}回到 Mac 上的 ${tools[host]}，按 <b>⌘ V</b> 粘贴并发送。</span>`
  })
  return {open(value,g){origin=g;host=undefined;select(value);warnIfChanged()}}
}
