import {newer,versionParts} from './release.mjs'

export const clients={
  'antigravity-app':'Antigravity App','antigravity-cli':'Antigravity CLI','antigravity-ide':'Antigravity IDE',
  'codex-app':'Codex App','codex-cli':'Codex CLI','codex-ide':'Codex IDE'
}
export function normalizeVersion(s){
  if(typeof s!=='string')throw Error('请输入版本号')
  const v=s.split('.').length===2?s+'.0':s
  versionParts(v)
  return v
}
export function validateVersions(versions){
  if(!versions || typeof versions!=='object'||Array.isArray(versions))throw Error('版本设置无效')
  for(const [client,v] of Object.entries(versions)){
    if(!Object.hasOwn(clients,client))throw Error('客户端错误')
    normalizeVersion(v)
  }
  return versions
}
const fieldNames=['id','status','client','source','reason','reviewed','replacement','since','before','older']
const validText=(s,n)=>typeof s==='string' && s.trim().length>0 && s.length<=n && !/[\u0000-\u001F\u202a-\u202e\u2066-\u2069]/u.test(s)
export function validateLifecycle(channel,all){
  const rules=new Map()
  if(!Array.isArray(channel.lifecycle) || channel.lifecycle.length>500)throw Error('请检查生命周期记录')
  for(const r of channel.lifecycle){
    function check(ok){if(!ok)throw Error('无效的适用范围或证据 '+r?.id)}
    check(r && Object.keys(r).every(k=>fieldNames.includes(k)) && all.has(r.id) && !rules.has(r.id))
    check(['active','paused','retired'].includes(r.status))
    check(Object.hasOwn(clients,r.client) && r.client.startsWith(r.id.split('-')[0]+'-'))
    check(validText(r.reason,300) && validText(r.reviewed,10) && /^\d{4}-\d\d-\d\d$/.test(r.reviewed) &&
      r.reviewed<=channel.published && new Date(r.reviewed).toISOString().startsWith(r.reviewed))
    check(validText(r.source,600) && !/[\s\\]/.test(r.source))
    const url=new URL(r.source)
    const sites=r.id.startsWith('codex-')?['learn.chatgpt.com','developers.openai.com','help.openai.com','openai.com']:['antigravity.google','developers.google.com']
    check(url.protocol==='https:' && sites.includes(url.hostname) && !url.username && !url.password && !url.port)
    if(url.search)check(url.hostname==='antigravity.google'&&url.pathname==='/docs/changelog/'&&/^\?tab=(hub|cli|ide)$/.test(url.search))
    if('replacement' in r)check(all.has(r.replacement) && r.id!==r.replacement && r.replacement.split('-')[0]===r.id.split('-')[0])
    for(const k of ['since','before'])if(k in r)normalizeVersion(r[k])
    if(r.before && r.since)check(newer(normalizeVersion(r.before),normalizeVersion(r.since)))
    if('older' in r){
      const v=r.older
      check(r.since && v && Object.keys(v).length===2 && Array.isArray(v.steps) &&
        v.steps.length>=2 && v.steps.length<=16 && v.steps.every(s=>validText(s,600)) && validText(v.note,900))
    }
    if(r.status!=='active'||r.before)check(!channel.highlights.includes(r.id))
    rules.set(r.id,r)
  }
  for(const r of rules.values()){
    const next=rules.get(r.replacement)
    if(next && (next.status!=='active'||next.replacement||next.before))throw Error('替代项不可用或存在跳转链')
  }
  return rules
}
export function availability(r,versions={}){
  if(!r)return 'active'
  if(r.status!=='active')return r.status
  const v=versions[r.client]
  if(!v)return r.before?'legacy':'active'
  if(r.before&&!newer(normalizeVersion(r.before),normalizeVersion(v)))return 'legacy'
  if(r.since && newer(normalizeVersion(r.since),normalizeVersion(v)))return r.older?'older':'unsupported'
  return 'active'
}
export const stateLabels={active:'已核对',older:'旧版步骤',paused:'暂停推荐',retired:'已下架',legacy:'仅限旧版',unsupported:'版本不符'}
export function range(r){
  return [clients[r.client],r.since?'从 '+r.since+' 起':'',r.before?r.before+' 之前':''].filter(Boolean).join(' · ')
}
export function effectiveCard(g,r,versions){
  const status=availability(r,versions)
  if(status==='older')return {...g,...r.older}
  return status==='active'?g:null
}
// Every subsequent cumulative issue must keep earlier decisions, even when a user skips issues.
export function checkContinuity(current,next){
  if(next.revision===current.revision)return
  const all=new Map(next.entries.map(g=>[g.id,g]))
  const rules=new Map(next.lifecycle.map(r=>[r.id,r]))
  for(const {id} of current.entries)if(!all.has(id))throw Error('请保留原 ID，并以状态停用 '+id)
  for(const old of current.lifecycle){
    const rule=rules.get(old.id)
    if(!rule)throw Error('缺少历史适用范围或下架记录 '+old.id)
    if(rule.reviewed<old.reviewed)throw Error('复核日期倒退 '+old.id)
    const wider=old.status!=='active' || old.client!==rule.client ||
      (old.before && (!rule.before || newer(normalizeVersion(rule.before),normalizeVersion(old.before)))) ||
      (old.since && !old.older && (!rule.since || rule.older || newer(normalizeVersion(old.since),normalizeVersion(rule.since))))
    const earliest=next.revision===current.revision+1 || next.published===current.published
      ?next.published:new Date(Date.parse(current.published)+86400000).toISOString().slice(0,10)
    if(wider && rule.status==='active' && (rule.reviewed<earliest ||
       !(all.get(old.id)?.reviewed>=earliest) || old.reason===rule.reason))
      throw Error('重新启用需附本期复核后的正文和新依据 '+old.id)
  }
}
