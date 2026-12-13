import {dayNumber,product,products,verify} from './core.mjs'
import {checkContinuity,effectiveCard,validateLifecycle,validateVersions} from './lifecycle.mjs'
import {validRepo} from './release.mjs'

// Reviewed display data only. Never evaluate a snippet, import a module, or write a plugin.
export const maxBytes=1024*1024
const fields=['id','title','summary','category','command','steps','example','check','note','source','keywords','reviewed']
function requireValue(ok){if(!ok)throw Error('内容包格式或来源不符合要求')}
function text(v,n) {
  requireValue(typeof v==='string' && v.trim() && v.length<=n && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v))
}
function shape(v,keys){
  requireValue(v && typeof v==='object' && !Array.isArray(v) &&
    keys.every(k=>Object.hasOwn(v,k)) && Object.keys(v).length===keys.length)
}
function date(s){
  text(s,10)
  requireValue(/^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s)
}
export function validateChannel(data){
  shape(data,['schema','revision','published','title','entries','highlights','lifecycle'])
  requireValue(data.schema===2 && Number.isSafeInteger(data.revision) && data.revision>0)
  text(data.title,90)
  date(data.published)
  requireValue(Array.isArray(data.entries) && data.entries.length>0 && data.entries.length<=500)
  const ids=new Set()
  for(const g of data.entries){
    shape(g,fields)
    for(const k of ['title','id','summary','command','example','check','note','source'])text(g[k],({id:100,title:80,command:120,summary:220,source:600})[k]||900)
    requireValue(Object.hasOwn(products,product(g)) && !ids.has(g.id))
    ids.add(g.id)
    for(const k of ['steps','keywords']){
      requireValue(Array.isArray(g[k]) && g[k].length>=(k==='steps'?2:1) && g[k].length<=16)
      for(const word of g[k])text(word,k==='steps'?600:60)
    }
    date(g.reviewed)
    requireValue(g.reviewed<=data.published)
    const u=new URL(g.source)
    requireValue(!u.port && !u.search && !/[\s\\]/.test(g.source))
  }
  const h=data.highlights
  requireValue(Array.isArray(h) && h.length<=16 && h.every(id=>ids.has(id)) && new Set(h).size===h.length)
  requireValue(new TextEncoder().encode(JSON.stringify(data)).length<=maxBytes)
  return data
}
// Overlay always starts from the same built-in base, including after a skipped revision.
export function allCards(base,channel){
  return new Map([...Object.values(base).flat(),...channel.entries].map(g=>[g.id,g]))
}
export function catalog(base,channel,versions={}){
  validateChannel(channel)
  validateVersions(versions)
  const all=allCards(base,channel)
  const rules=validateLifecycle(channel,all)
  // Validate even archived entries so a later restoration cannot introduce unsafe data.
  verify(Object.fromEntries(Object.keys(products).map(k=>[k,[...all.values()].filter(g=>product(g)===k)])))
  const groups={}
  const shift=dayNumber(new Date(channel.published+'T12:00:00'))
  const order=new Set([...channel.highlights,...channel.entries.map(g=>g.id),...all.keys()])
  for(const k of Object.keys(products)){
    const entries=[...order].filter(id=>id.startsWith(k+'-')).map(id=>effectiveCard(all.get(id),rules.get(id),versions)).filter(Boolean)
    // Place highlights on the first days, while preserving pickDaily in both macOS hooks.
    const offset=((shift%entries.length)+entries.length)%entries.length
    groups[k]=offset?[...entries.slice(-offset),...entries.slice(0,-offset)]:entries
  }
  verify(groups)
  return groups
}
export function newerChannel(base,current,candidate,versions={}) {
  const groups=catalog(base,candidate,versions)
  if(candidate.revision<current.revision || candidate.published<current.published)
    throw Error('内容包版本较旧，已保留现有内容')
  if(candidate.revision===current.revision){
    if(JSON.stringify(current)!==JSON.stringify(candidate))throw Error('同一期内容存在冲突')
    return null
  }
  checkContinuity(current,candidate)
  return groups
}
export function channelUrl(repo) {
  if(!validRepo(repo))throw Error('未绑定仓库')
  return `https://raw.githubusercontent.com/${repo}/main/content/channel-v2.json`
}
export async function downloadChannel(repo,fetcher=fetch){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),10000)
  try{
    const r=await fetcher(channelUrl(repo),{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'})
    if(!r.ok || !r.body || Number(r.headers.get('content-length'))>maxBytes)throw Error('无法获取内容包')
    const reader=r.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true})
    let total=0, raw=''
    while(true){
      const {done,value}=await reader.read()
      if(done)break
      total+=value.byteLength
      if(total>maxBytes){controller.abort();throw Error('内容包过大')}
      raw+=decoder.decode(value,{stream:true})
    }
    return JSON.parse(raw+decoder.decode())
  }finally{clearTimeout(timer)}
}
