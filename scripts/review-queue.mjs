// A scan is a reason to check a guide, never a decision to withdraw it.
// Only the Antigravity docs index enumerates pages. Ignore section anchors,
// not URL prefixes: /commands/learn/ must never match a neighbouring command.
function page(url){
  const u=new URL(url)
  if(u.origin==='https://antigravity.google' && !u.search &&
     /^\/docs\/(?!changelog(?:\/|$))[a-z0-9-]+(?:\/[a-z0-9-]+)*\/?$/.test(u.pathname))
    return u.pathname.replace(/\/$/,'')
}

// Explicit relationships avoid matching generic words like "settings" or "agent".
const settings={
  agents:['subagents','custom-agent'],approval_policy:['approval-mode'],
  sandbox_mode:['readonly-cli'],mcp_servers:['mcp'],skills:['disable-skill-path','skill-scope'],
  model_auto_compact_token_limit:['compact'],model_context_window:['compact'],
  project_doc_max_bytes:['project-rules','nested-rules']
}
const appTopics={
  antigravity:{
    '浏览器':['browser','browser-handoff'],'权限':['project-permissions'],
    '技能':['project-skill','built-in-skills'],'插件':['marketplace'],
    '工作流':['run-workflow'],MCP:['mcp','mcp-app-development']
  },
  codex:{
    '快捷键':['side-chat','find-chat'],'浏览器':['browser','browser-annotation'],
    '插件':['plugin'],'代码审查':['review','inline-comment'],'自动化':['scheduled-report','scheduled-followup']
  }
}
const sharedCodex={'技能':['skill-scope','manual-skill','disable-skill-path'],'协作':['subagents','custom-agent']}

function relatedRelease(card,item,reviewed){
  const {tool,key,detail,title}=item
  const date=(tool==='codex'?title:detail).match(/^\d{4}-\d\d-\d\d/)?.[0]
  if(!date || date<=reviewed)return
  const topics=detail.match(/(?:提及|涉及)([^。]+)。/)?.[1].split('、')||[]
  const app=tool==='antigravity'?key.startsWith('antigravity-release-hub-'):/\bCodex app\b/i.test(title)
  const topic=topics.find(t=>{
    const ids=tool==='codex' && Object.hasOwn(sharedCodex,t) ? sharedCodex[t]
      : app && Object.hasOwn(appTopics[tool],t) ? appTopics[tool][t] : []
    return ids.some(id=>card.id===tool+'-'+id)
  })
  if(topic)return {item,date,reason:title+' 提及'+topic+'，请核对适用版本和操作入口。'}
}

function relatedChange(card,item,terms){
  if(item.key.startsWith('codex-config-')){
    const name=item.title.match(/^config\.toml · ([a-z0-9_]+)$/)?.[1]
    if(name && (terms.has(name) || Object.hasOwn(settings,name) && settings[name].some(id=>card.id==='codex-'+id)))
      return '开发分支的配置项 '+name+' 有变化，请对照稳定版设置说明。'
  }
  if(item.key.startsWith(item.tool+'-skill-')){
    const name=item.url.match(/\/skills\/(?:[^/]+\/)?([a-z0-9._-]+)\/SKILL\.md$/i)?.[1]
    if(name && terms.has(name))return '技能 '+name+' 有变化，请核对示例、依赖和适用条件。'
  }
}

export function reviewQueue(cards,report,previous={}){
  // The daily job runs at 23:17 UTC, already the next day in Shanghai.
  const day=86400000
  const today=new Date(Date.parse(report.date)+8*3600*1000).toISOString().slice(0,10)
  const complete=!report.errors?.length
  const docs=new Map(), events={codex:[],antigravity:[]}
  const absent=new Set((report.missing||[]).map(item=>item.key))
  for(const item of report.items){
    if(item.key.startsWith('antigravity-doc-'))docs.set(page(item.url),item)
    else events[item.tool].push(item)
  }
  const tasks=[],state={}
  for(const card of cards){
    const {id,title,source}=card
    const reviewed=card.reviewed||'2026-12-13'
    const old=previous[id]||{}
    const pending=reviewed>old.reviewed ? {} : {...old.pending}
    const seen={...old.seen}
    const row={reviewed,seen,pending}
    let fresh=false
    function flag(key,reason,url=source){
      if(!pending[key] || pending[key].url!==url || pending[key].reason!==reason)fresh=true
      pending[key]={reason,url}
    }
    function watch(item,reason){
      const stamp=item.fingerprint || JSON.stringify([item.title,item.detail])
      const changed=seen[item.key] ? seen[item.key]!==stamp : ['变化','新增'].includes(item.status)
      if(changed){
        flag(item.key,reason,item.url)
        fresh=true
      }
      seen[item.key]=stamp
    }
    if(complete){
      const tool=id.split('-')[0]
      const path=tool==='antigravity' && page(source)
      if(path){
        const match=docs.get(path)
        if(match)watch(match,'官方文档有变化，请核对本卡片的步骤和限制。')
        else{
          const key='antigravity-doc-'+path.slice('/docs/'.length).replaceAll('/','-')
          if(docs.size || old.missingSince || seen[key] || absent.has(key)){
            row.missingSince=old.missingSince || today
            // Acknowledgement lasts until the page returns and a new absence begins.
            if(old.missingSince && (old.missingReviewed || reviewed>old.reviewed))row.missingReviewed=true
            else if(row.missingSince<today)flag('missing','官方文档曾连续两个巡检日未收录，请检查改名、迁移或索引范围。')
          }
        }
      }
      const terms=new Set([card.command,...(card.keywords||[])])
      let latest
      for(const item of events[tool]){
        if(item.kind==='更新'){
          const release=relatedRelease(card,item,reviewed)
          if(release && (!latest || release.date>latest.date))latest=release
        }else{
          const reason=relatedChange(card,item,terms)
          if(reason)watch(item,reason)
        }
      }
      // Release feeds rotate. A signal stays pending even after the item rolls off.
      if(latest && (!pending.release || latest.date>pending.release.date)){
        flag('release',latest.reason,latest.item.url)
        pending.release.date=latest.date
      }
      if(Date.parse(today)-Date.parse(reviewed)>90*day)
        flag('age','距上次复核已超过 90 天，请抽查当前版本。')
    }
    state[id]=row
    const evidence=Object.values(pending).map(({reason,url})=>({reason,url}))
    if(evidence.length)tasks.push({id,title,source,reviewed,reasons:[...new Set(evidence.map(e=>e.reason))],evidence,fresh})
  }
  tasks.sort((a,b)=>Number(b.fresh)-Number(a.fresh))
  return {tasks,state:complete?state:previous}
}
