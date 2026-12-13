import {validRepo, checkLatest, shouldCheck, newer, releaseURL} from './release.mjs'

// This component never imports the local inbox, card history or chat data.
export function startUpdates({repository:repo,version,render,report=()=>{}}){
  if(!validRepo(repo))return {html:()=>'',visible:()=>false,checkIfDue:()=>{}}
  const key='agent-discovery.release.v1.'+repo
  let state={}, pending=false, status='', canSave=true
  try {
    const record=JSON.parse(localStorage.getItem(key)||'{}')
    state.enabled=record.enabled===true
    state.last=Number.isFinite(record.last)?record.last:null
    for(const k of ['latest','ignored']) if(record[k] && newer(record[k],version))state[k]=record[k]
  } catch{canSave=false;state={}}
  function save(){
    try {localStorage.setItem(key,JSON.stringify(state))}
    catch {canSave=false;state.enabled=false;report('storage')}
  }
  const visible=()=>Boolean(state.latest && state.latest!==state.ignored)
  function html(){
    const url=state.latest?releaseURL(repo,state.latest):''
    const reminder=visible()?`<div class="release-tip"><b>有新版本 v${state.latest}</b>
       <a class="textlink" href="${url}" rel="noreferrer noopener" target="_blank">查看变化与升级包 ↗</a>
       <button data-update="skip">忽略此版</button></div>`:''
    return `<section class="version-box" aria-label="版本更新">
      <div class="version-row"><b>当前手册 v${version}</b><button data-update="check" class="light" ${pending?'disabled':''}>${pending?'检查中…':'检查新版'}</button>
      <label><input type="checkbox" data-update="auto" ${state.enabled?'checked':''} ${canSave?'':'disabled'}/> 每天自动检查</label></div>
      <p>仅在手册打开时检查 <a href="https://github.com/${repo}/releases" target="_blank" rel="noreferrer noopener">GitHub · ${repo}</a> 的稳定版。不会安装或覆盖插件。</p>
      ${canSave?'':'<p>本浏览器未允许保存设置，仅可手动检查。</p>'}
      <span role="status">${status}</span>${reminder}</section>`
  }
  async function check(manual=false){
    if(pending || (!manual&&!shouldCheck(state.enabled,state.last)))return
    pending=true;status='';state.last=Date.now();save();render()
    try{
      const result=await checkLatest(repo)
      if(!manual&&!state.enabled)return
      state.latest=newer(result.version,version)?result.version:null
      if(manual)state.ignored=null
      if(!state.latest)status='当前手册无需更新。'
    } catch {
      // A stale or withdrawn version must not retain an active update link.
      report('version-check')
      state.latest=null
      status='暂时无法确认新版。请稍后重试，当前手册可以继续用。'
    } finally {pending=false;save();render()}
  }
  document.addEventListener('click',e=>{
    const act=e.target.closest('button[data-update]')?.dataset.update
    if(act==='check')void check(true)
    if(act==='skip'){state.ignored=state.latest;status='已忽略此版。手动检查可重新查看。';save();render()}
  })
  document.addEventListener('change',e=>{
    if(e.target.dataset.update!=='auto')return
    state.enabled=e.target.checked
    status=state.enabled?'已开启。每天最多自动检查一次。':'已关闭自动检查。'
    save();render()
    if(state.enabled)void check()
  })
  return {html,visible,checkIfDue:()=>{if(!document.hidden)void check()}}
}
