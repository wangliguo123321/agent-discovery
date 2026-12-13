import {validRepo,versionParts} from './release.mjs'

const tools={app:'一技之长',codex:'Codex',antigravity:'Antigravity'}
const manual={missing:'找不到入口',steps:'步骤不准确',version:'版本不适用',source:'官方链接失效',suggest:'希望补充用法'}
const faults={'content-sync':'技能同步失败','content-import':'内容包导入失败','version-check':'检查新版失败','message-import':'消息导入失败',storage:'本地保存失败'}
const labels={...manual,...faults}
const help={
  missing:'核对客户端和账号权限，打开官方说明对照当前入口。',
  steps:'记下复现步骤、期望结果和实际表现，修订后按同一步骤复验。',
  version:'在消息中心核对工具版本，查看是否有适用的旧版步骤。',
  source:'检查官方目录是否迁移。一次访问失败不能证明功能已取消。',
  suggest:'记录你想完成的任务和希望看到的例子。',
  'content-sync':'检查网络和仓库访问范围。同步失败时可继续使用原内容。',
  'content-import':'请从维护者处取得完整的 channel-v2.json，确认版本和期号。',
  'version-check':'确认 GitHub 可访问且正式版附件完整，再手动重试。',
  'message-import':'改用 JSON Feed 1.1 文件，可先用消息中心的样例验证。',
  storage:'检查当前浏览器是否允许本地存储，并先导出问题清单。'
}
const states={open:'待处理',processing:'处理中',resolved:'已解决'}
export const feedbackLabel=({tool,code})=>tools[tool]+' · '+labels[code]
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const group=r=>[r.tool,r.id,r.code].join(':')
const validDate=s=>typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s
function day(now){
  const d=new Date(now)
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-')
}

// Store one aggregate per tool, guide and category. Neither raw errors nor timestamps leave memory.
export function feedbackLog({version,titleFor,stored=[],now=Date.now}){
  versionParts(version)
  const groups=new Map(),recent=new Map()
  const known=id=>typeof id==='string' && id.length<=100 && /^(codex|antigravity)(-[a-z0-9]+)+$/.test(id)
    && Boolean(titleFor?.(id))
  function valid(tool,id,code){
    if(typeof tool!=='string' || typeof code!=='string' || !Object.hasOwn(tools,tool))return false
    if(Object.hasOwn(faults,code))return tool==='app' && id===''
    return Object.hasOwn(manual,code) && (id==='' || (known(id) && id.startsWith(tool+'-')))
  }
  // Never re-export arbitrary fields from local storage.
  if(Array.isArray(stored))for(const row of stored){
    if(!row || !valid(row.tool,row.id,row.code))continue
    const {tool,id,code,version:v,status,count,first,last}=row
    if(typeof status!=='string'||!Object.hasOwn(states,status)||!Number.isSafeInteger(count)||count<=0||
      !validDate(first)||!validDate(last)||last<first)continue
    try{versionParts(v)}catch{continue}
    groups.set(group(row),{tool,id,code,version:v,status,count,first,last})
  }
  function record(tool,id,code){
    if(!valid(tool,id,code))return false
    const time=now(), date=day(time), key=group({tool,id,code}), row=groups.get(key)
    if(Object.hasOwn(faults,code)){
      const prior=recent.get(code)
      if(time>=prior && time-prior<60000){
        if(row?.status!=='resolved')return false
        row.status='open'
        if(date>row.last)row.last=date
        return true
      }
      recent.set(code,time)
    }
    if(row){
      row.count=Math.min(Number.MAX_SAFE_INTEGER,row.count+1)
      if(date>row.last)row.last=date
      row.version=version
      if(row.status==='resolved')row.status='open'
    }else groups.set(key,{tool,id,code,version,status:'open',count:1,first:date,last:date})
    return true
  }
  function change(key,action){
    const row=groups.get(key)
    if(!row)return false
    if(action==='reopen' && row.status==='resolved')row.status='open'
    else if(action==='process' && row.status==='open')row.status='processing'
    else if(action==='resolve' && row.status!=='resolved')row.status='resolved'
    else return false
    return true
  }
  const rows=()=>[...groups.values()].map(r=>({...r})).sort((a,b)=>
    Number(a.status==='resolved')-Number(b.status==='resolved') || b.count-a.count || b.last.localeCompare(a.last))
  function summary(){
    return ['一技之长 · 本机问题汇总',...rows().map(r=>
      `- [${states[r.status]}] ${tools[r.tool]} · ${labels[r.code]} (${r.code})${r.id?' · '+r.id:''} · ${r.count} 次 · 最近 ${r.last} · 手册 v${r.version}`
    )].join('\n')
  }
  return {known,rows,summary,change,
    report:code=>typeof code==='string' && Object.hasOwn(faults,code) && record('app','',code),
    add:(tool,id,code)=>typeof code==='string' && Object.hasOwn(manual,code) && record(tool,id,code)}
}

const options=(items,selected)=>Object.entries(items).map(([k,v])=>
  `<option value="${k}" ${k===selected?'selected':''}>${v}</option>`).join('')
const button=(action,text)=>`<button data-fb="${action}">${text}</button>`

export function startFeedback({version,repository,render,toast,titleFor}){
  const repo=validRepo(repository)?repository:''
  const key='agent-discovery.feedback.v1.'+(repo||'offline')
  // Notes are kept separately and are never included in JSON or the clipboard.
  const notes=new Map()
  let log, disk=true, tool='app', id='', code='missing', filter='all'
  function data(){
    if(log)return log
    let stored=[]
    try{stored=JSON.parse(localStorage.getItem(key)||'[]')}catch{disk=false}
    log=feedbackLog({version,titleFor,stored})
    for(const row of log.rows()){
      try{
        const note=localStorage.getItem(key+'.note.'+group(row))
        if(note)notes.set(group(row),note.slice(0,600))
      }catch{disk=false}
    }
    if(!disk)log.report('storage')
    return log
  }
  function save(message){
    if(disk)try{localStorage.setItem(key,JSON.stringify(data().rows()))}
    catch{disk=false;data().report('storage')}
    render()
    if(message)toast(disk?message:'未能保存，本次记录仅在当前页面有效')
  }
  function report(errorCode){
    if(!data().report(errorCode))return false
    save()
    return true
  }
  function focus(card){
    id=data().known(card)?card:''
    tool=id?id.split('-')[0]:'app'
    filter='all'
    code='missing'
    render()
    if(id)document.querySelector('#fb-code')?.focus({preventScroll:true})
  }
  function issue(r){
    const status=r.status
    return `<article class="fb-issue" data-code="${r.code}" data-status="${status}" data-group="${group(r)}">
      <div class="fb-main">
        <div class="fb-line"><span class="fb-state">${states[status]}</span>${tools[r.tool]} · ${Object.hasOwn(faults,r.code)?'本地故障':'主动反馈'}</div>
        <h3>${labels[r.code]} <span>${r.count} 次</span></h3>
        ${r.id?`<a href="#guide/${r.id}">${esc(titleFor(r.id)||r.id)} ↗</a>`:''}
        <p>最近 ${r.last}　手册 v${r.version}</p>
        <details class="fb-note"><summary>${notes.has(group(r))?'查看处理笔记':'排查建议与处理笔记'}</summary>
          <p>${help[r.code]}</p><textarea maxlength="600" rows="3" aria-label="本机处理笔记" placeholder="复现步骤、解决办法或复验结果。请勿填写敏感信息。">${esc(notes.get(group(r))||'')}</textarea>
          ${button('note','保存笔记')}<small>仅本机保存，不导出</small>
        </details>
      </div>
      <div class="fb-actions">${status==='resolved'?button('reopen','重新打开'):
        (status==='open'?button('process','开始处理'):'')+button('resolve','标为已解决')}</div>
    </article>`
  }
  function html(){
    const rows=data().rows(), pending=rows.filter(r=>r.status!=='resolved').length
    const visible=rows.filter(r=>filter==='all'||(filter==='done')===(r.status==='resolved'))
    const total=rows.reduce((n,r)=>n+r.count,0)
    return `<div class="fb-head"><h2>反馈工作台 <span>仅本机</span></h2>
      <div class="fb-actions">
        <button class="light" data-fb="copy" ${rows.length?'':'disabled'}>复制匿名摘要</button>
        <button class="light" data-fb="export" ${rows.length?'':'disabled'}>导出 JSON</button>
      </div></div>
      <p class="fb-intro">反馈只记在此浏览器，维护者不会自动收到。要请人协助，请复制匿名摘要，核对后自行分享。重复问题会合并计数，处理笔记仅本机可见。</p>
      ${disk?'':'<p role="alert" class="fb-warning">无法使用本地存储。离开页面前请先导出记录。</p>'}
      <div class="fb-form">
        ${id?`<div class="fb-target">关联用法 <b>${esc(titleFor(id)||id)}</b>${button('detach','取消关联')}</div>`:''}
        <label>反馈对象<select id="fb-tool">${options(tools,tool)}</select></label>
        <label>遇到了什么问题<select id="fb-code">${options(manual,code)}</select></label>
        <button class="black" data-fb="add">记一条反馈</button>
      </div>
      <div class="fb-stats">
        <div class="fb-filters">${Object.entries({all:'全部 '+rows.length,pending:'未解决 '+pending,done:'已解决 '+(rows.length-pending)}).map(([k,v])=>
          `<button data-fb="filter" data-filter="${k}" aria-pressed="${filter===k}">${v}</button>`).join('')}</div>
        <span>共 ${total} 次 · 高频优先</span>
      </div>
      <div class="fb-list">${visible.map(issue).join('')||`<div class="fb-empty">${rows.length?'这个分类暂时没有问题':'还没有记录。遇到问题时，可从用法详情关联反馈。'}</div>`}</div>
      <p class="fb-foot">自动记录仅限内容同步、内容或消息导入、版本检查和本地保存故障。同类故障在当前页面每分钟最多计一次。<br>
      导出或复制不会发送数据。请复核后再交给维护助手或手动提交到 GitHub。${repo?` <a href="https://github.com/${repo}/issues/new/choose" target="_blank" rel="noopener noreferrer">打开反馈表单 ↗</a>`:''}</p>`
  }
  async function copy(){
    const summary=data().summary()
    try{await navigator.clipboard.writeText(summary)}
    catch{
      const t=document.createElement('textarea')
      t.readOnly=true;t.value=summary;document.body.append(t);t.select()
      try{if(!document.execCommand('copy'))throw Error()}
      catch{toast('浏览器没有允许复制，请使用导出 JSON');return}
      finally{t.remove()}
    }
    toast('已复制匿名摘要，请复核后再分享')
  }
  function download(){
    const json=JSON.stringify({schema:1,issues:data().rows()},null,2)
    const a=document.createElement('a')
    a.download='agent-discovery-feedback-'+day(Date.now())+'.json'
    a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}))
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  }
  document.addEventListener('change',e=>{
    const el=e.target
    if(!el.closest('#feedback'))return
    if(el.id==='fb-tool' && Object.hasOwn(tools,el.value)){
      tool=el.value
      if(id && !id.startsWith(tool+'-')){id='';render()}
    }
    if(el.id==='fb-code' && Object.hasOwn(manual,el.value))code=el.value
  })
  document.addEventListener('click',e=>{
    const b=e.target.closest('#feedback button[data-fb]')
    if(!b)return
    const action=b.dataset.fb
    if(action==='note'){
      const el=b.closest('.fb-issue'),k=el.dataset.group
      if(!data().rows().some(r=>group(r)===k))return
      const note=el.querySelector('textarea').value.trim().slice(0,600)
      if(note)notes.set(k,note);else notes.delete(k)
      try{localStorage.setItem(key+'.note.'+k,note);toast('已保存本机笔记')}
      catch{report('storage');toast('笔记未写入浏览器，仅本次打开期间保留');return}
      el.querySelector('summary').textContent=note?'查看处理笔记':'排查建议与处理笔记'
      return
    }
    if(action==='copy')return void copy()
    if(action==='export')return download()
    if(action==='detach'){id='';render();return}
    if(action==='filter'){filter=b.dataset.filter;render();return}
    if(action==='add'){
      if(!data().add(tool,id,code)){toast('请重新选择反馈对象');return}
      filter='all'
      save('已记录在本机')
    }else if(data().change(b.closest('.fb-issue')?.dataset.group,action))save('已更新处理状态')
  })
  return {html,report,focus}
}
