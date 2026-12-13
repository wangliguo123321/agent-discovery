import {catalog,downloadChannel,maxBytes,newerChannel} from './catalog.mjs'
import {editionView} from './edition-view.mjs'
import {validateVersions} from './lifecycle.mjs'
import {shouldCheck,validRepo} from './release.mjs'

export function startCatalog({base,bundled,repo,esc,changed,refresh,downloads=false,report=()=>{}}) {
  const online=validRepo(repo)
  const key='agent-discovery.content.v2.'+(online?repo:'local')
  let versions={}
  let active=bundled, groups=catalog(base,bundled), enabled=false, last=null
  let busy=false, status='', storage=true, preview
  try{
    const saved=JSON.parse(localStorage.getItem(key)||'{}')
    versions=validateVersions(saved?.versions||{})
    groups=catalog(base,active,versions)
    last=Number.isFinite(saved?.last)?saved.last:null
    enabled=online && saved?.enabled===true
    if(saved?.channel?.revision>active.revision){
      groups=newerChannel(base,active,saved.channel,versions)
      active=saved.channel
    }
  }catch{status='无法读取本地记录，已使用随附内容。'}
  function save(){
    try {
      localStorage.setItem(key,JSON.stringify({enabled,last,versions,channel:active===bundled?null:active}))
      return true
    }catch{
      report('storage');enabled=false;storage=false;status='浏览器未能保存数据，已保留当前内容。'
      return false
    }
  }
  function apply(data,updated){
    const old=active
    active=data
    if(!save()){active=old;return}
    groups=updated
    preview=null
    status=active===bundled?'已恢复随附内容，并关闭自动同步。':'已更新至第 '+active.revision+' 期。'
    changed()
  }
  async function check(manual){
    if(busy || !online || (!manual&&!shouldCheck(enabled,last)))return
    busy=true;last=Date.now();status='';preview=null;save();refresh()
    try {
      const data=await downloadChannel(repo)
      if(!manual&&!enabled)return
      const updated=newerChannel(base,active,data,versions)
      if(updated)apply(data,updated)
      else status='当前已是最新一期。'
    }catch{report('content-sync');status='无法确认新的内容包。已保留原来的手册，稍后可重试。'}
    finally{busy=false;refresh()}
  }
  function visible(){return new Map(Object.values(groups).flat().map(g=>[g.id,g]))}
  function view(){return editionView(base,active,versions,visible(),esc)}
  function html(){
    const ids=visible()
    return `<section class="version-box catalog-box" aria-label="技能内容">
      <div class="version-row"><b>技能内容 · 第 ${active.revision} 期</b>
      ${online?`<button class="light" data-content="sync" ${busy?'disabled':''}>${busy?'同步中…':'更新内容'}</button>
      <label><input type="checkbox" data-content="auto" ${enabled?'checked':''} ${storage?'':'disabled'}> 每天自动更新</label>`:''}
      ${downloads?`<a class="light" href="./channel-v2.json" download>下载第 ${bundled.revision} 期内容包</a>`:''}
      <button class="light" data-content="import" ${busy?'disabled':''}>导入内容包</button>
      ${active===bundled?'':'<button class="textlink" data-content="restore" '+(busy?'disabled':'')+'>恢复随附内容</button>'}
      </div>
      <h3>${esc(active.title)}</h3>
      <div class="edition-links">${active.highlights.filter(id=>ids.has(id)).map(id=>`<a href="#guide/${id}"><small>${id.startsWith('codex-')?'Codex':'Antigravity'}</small>${esc(ids.get(id).title)} <span>↗</span></a>`).join('')}</div>
      <p>${active.published} · ${downloads?'网页版刷新即可查看更新。使用旧版离线手册时，下载内容包后，在旧手册的「消息中心」选择「导入内容包」。':online?'仅在打开或返回手册时从 GitHub 同步已整理的用法。':'本地版可导入同项目的 JSON 内容包。'}不会安装技能或修改插件。</p>
      ${preview?`<div class="release-tip"><b>第 ${preview.revision} 期 · ${esc(preview.title)}</b>
        <span>请先确认文件来自可信维护者。</span><button data-content="accept">确认更新</button><button data-content="cancel">取消</button></div>`:''}
      <span role="status">${esc(status)}</span></section>${view().settings()}`
  }
  document.querySelector('#contentFile').onchange=async e=>{
    const file=e.target.files[0];e.target.value=''
    if(!file||busy)return
    preview=null;status=''
    try {
      if(file.size>maxBytes)throw Error()
      const data=JSON.parse(await file.text())
      if(newerChannel(base,active,data,versions))preview=data
      else status='这个内容包已在使用。'
    }catch{report('content-import');status='无法导入。请检查内容包的格式、版本和来源。'}
    refresh()
  }
  function changeVersions(values){
    const old=versions
    try {
      const updated=catalog(base,active,values)
      versions=values
      if(!save()){versions=old;refresh();return}
      groups=updated
      preview=null
      status=''
      changed()
      document.querySelector('#version-feedback').textContent='已按工具版本更新手册和每日推荐。'
    }catch{
      document.querySelector('#version-feedback').textContent='请填写数字版本号，例如 2.38.0 或 26.1209。'
    }
  }
  document.addEventListener('submit',e=>{
    if(e.target.id!=='tool-versions')return
    e.preventDefault()
    if(!busy)changeVersions(Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,v.trim()]).filter(([,v])=>v)))
  })
  document.addEventListener('click',e=>{
    const action=e.target.closest('button[data-content]')?.dataset.content
    if(!action||busy)return
    if(action==='latest')changeVersions({})
    if(action==='import')document.querySelector('#contentFile').click()
    if(action==='sync')void check(true)
    if(action==='cancel'){preview=null;refresh()}
    if(action==='accept' && preview){
      apply(preview,newerChannel(base,active,preview,versions));refresh()
    }
    if(action==='restore' && confirm('恢复随附快照会关闭同步，可能重新显示之后已下架的用法。保留收藏和学习记录，确认恢复？')){
      enabled=false;last=null;apply(bundled,catalog(base,bundled,versions));refresh()
    }
  })
  document.addEventListener('change',e=>{
    if(e.target.dataset.content!=='auto'||!online)return
    enabled=e.target.checked
    status=enabled?'已开启内容自动更新，每 24 小时最多一次。':'已关闭内容自动更新。'
    save();refresh()
    if(enabled&&!preview)void check(false)
  })
  return {html,view,get groups(){return groups},get current(){return active},
    checkIfDue:()=>{if(!document.hidden&&!preview)void check(false)}}
}
