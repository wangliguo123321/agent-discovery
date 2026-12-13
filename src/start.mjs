// This is a local, explicit clipboard handoff. It never detects an app or claims installation.
export function requestFor(task,common,install=true){
  if(!install)return task.prompt+'\n\n以下是虚构的试用素材。\n'+task.sample
  return [
    '请帮我在当前 Mac 配好「一技之长」，只为我正在用的 Agent 新增一个个人技能。随后用下面的虚构素材做一次演示。',
    common.scope, common.host, common.file, common.verify,
    '请在配置状态之后另起一段做示范。以下格式仅用于示范部分。'+task.prompt,
    '示例素材\n'+task.sample,
    '以下是需要保存的技能正文。',common.block
  ].join('\n\n')
}

export function startWelcome({common,starters,ui,esc,openPanel,top,productMark}){
  const root=document.querySelector('#welcome')
  const $=q=>root.querySelector(q)
  const icons=['file-text','list-checks','columns-2','chart-no-axes-combined','bug','clock']
  let active=starters[0]
  root.innerHTML=`<div class="welcome-body">
    <div class="welcome-intro">
      <div class="supported">${productMark('codex')} Codex <i></i> ${productMark('antigravity')} Antigravity <i></i> Mac</div>
      <h1>让你的 AI 助手<br>学会这 <em>6</em> 件事</h1>
      <p class="intro-line">复制一次，粘贴到正在用的 AI 对话里发送。<br>助手会自己配置，再用示例做给你看。</p>
      <div class="start-action">
        <button class="send-to" data-start="setup">${ui('copy')} 复制给我的 AI 助手</button>
        <button class="inspect" data-start="preview">查看复制内容</button>
      </div>
      <div class="step-result" role="status" aria-live="polite"></div>
      <div class="fineprint">只新增一个个人技能，无后台任务。<br>公司电脑限制安装？<button data-start="try">只试一次，不安装 ${ui('arrow-up-right')}</button></div>
    </div>
    <div class="demo-wrap">
      <div class="demo-bar"><b>${ui('messages-square')} 配好后，这样说就行</b><span>示例对话</span></div>
      <div class="choices" role="group" aria-label="选择试用任务">${starters.map((t,i)=>`<button data-start="pick" data-key="${t.id}">${ui(icons[i])}${esc(t.title)}</button>`).join('')}</div>
      <div class="sample-chat" aria-live="polite"></div>
    </div>
  </div>
  <details class="whole-project">
    <summary>${ui('package')} 想把完整项目交给助手？<span>含两款工具的用法手册</span>${ui('chevron-right')}</summary>
    <div class="full-steps">
      <p>解压后用 Codex 或 Antigravity 打开 <b>yiji</b> 文件夹，发这句话。助手会把工作方法和两本手册一起配好。</p>
      <div>帮我装好一技之长，试一份周报。<button data-start="phrase">${ui('copy')} 复制这句话</button></div>
      <a class="black" href="./yiji-mac.zip" download>${ui('download')} 下载完整项目</a>
      <a class="textlink" href="./START.md" download>只下载可发给助手的精简文件</a>
    </div>
  </details>`
  const status=$('.step-result')
  function choose(task){
    active=task
    status.textContent=''
    for(const b of root.querySelectorAll('[data-key]'))b.setAttribute('aria-pressed',String(b.dataset.key===task.id))
    $('.sample-chat').innerHTML=`<div class="said"><b>帮我${esc(task.title)}。</b>${esc(task.sample)}</div>
      <div class="replied"><span>${ui('sparkles')}</span><p>${esc(task.preview)}</p></div>`
  }
  choose(active)
  function inspect(text,manual){
    openPanel(top('一技之长')+`<div class="inside intro-copy"><h2 id="dialogTitle">${manual?'请手动复制下方文字':'将发给助手的内容'}</h2>
      <p>只包含工作方法、配置说明和虚构示例。不会读取你的对话或个人文件。</p>
      <textarea readonly aria-label="发给助手的文字">${esc(text)}</textarea>
      <p>按 ⌘ A 全选、⌘ C 复制。回到助手的输入框，按 ⌘ V 粘贴后发送。</p></div>`)
    const box=document.querySelector('.intro-copy textarea')
    box.focus();box.select()
  }
  root.addEventListener('click',async e=>{
    const b=e.target.closest('[data-start]')
    if(!b)return
    const act=b.dataset.start
    if(act==='pick'){choose(starters.find(t=>t.id===b.dataset.key));return}
    const text=act==='phrase'?'帮我装好一技之长，试一份周报。':requestFor(active,common,act!=='try')
    if(act==='preview'){inspect(text,false);return}
    try{await navigator.clipboard.writeText(text)}catch{inspect(text,true);return}
    if(act==='phrase'){b.textContent='已复制';return}
    status.innerHTML=`${ui('check')} <span>${act==='setup'?'配置说明和示例已复制':'仅复制了本次示例'}。回到 Codex 或 Antigravity，按 <b>⌘ V</b> 粘贴并发送。${act==='setup'?'看到示例后，直接说你想做什么。':''}</span>`
  })
}
