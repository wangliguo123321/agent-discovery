import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, appendFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {discover as codex} from './sources/codex.mjs'
import {discover as antigravity} from './sources/antigravity.mjs'
import {reviewQueue} from './review-queue.mjs'
import {reviewPage} from './source-report.mjs'

const approved=new Set([
  'https://api.github.com/repos/google/skills/git/trees/main?recursive=1',
  'https://api.github.com/repos/openai/plugins/git/trees/main?recursive=1',
  'https://raw.githubusercontent.com/openai/codex/main/codex-rs/core/config.schema.json',
  'https://learn.chatgpt.com/docs/changelog/rss.xml',
  ...['learning-index','i18n/zh-CN/docs-index','releases'].map(key=>'https://antigravity.google/api/'+key+'.json')
])
export async function readSource(url,fetcher=fetch){
  if(!approved.has(url))throw Error('来源未列入清单')
  const limit=8*1024*1024
  const signal=AbortSignal.timeout(25000)
  const res=await fetcher(url,{signal,redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
    headers:{'User-Agent':'Agent-Discovery-official-index/1'}})
  if(!res.ok||!res.body)throw Error('来源响应 '+res.status)
  const parts=[]
  let size=0
  for await (const chunk of res.body){
    size+=chunk.length
    if(size>limit)throw Error('来源超过 8 MiB')
    parts.push(chunk)
  }
  return Buffer.concat(parts).toString('utf8')
}
function cleanItem(item,tool){
  const {id,title,kind,url,detail,fingerprint=''}=item
  if(![id,title,kind,url,detail,fingerprint].every(v=>typeof v==='string') ||
    !/^[a-z0-9-]{1,180}$/.test(id)||!['技能','用法','配置','更新'].includes(kind)||
    !title.trim()||title.length>200||!detail.trim()||detail.length>220||url.length>600||
    !/^[a-f0-9]{0,64}$/.test(fingerprint))throw Error('异常候选格式')
  const u=new URL(url)
  const ok=tool==='codex' ? (u.hostname==='learn.chatgpt.com' || (u.hostname==='github.com' && /^\/openai\/(codex|plugins)\//.test(u.pathname)))
    : (u.hostname==='antigravity.google'|| (u.hostname==='github.com' && u.pathname.startsWith('/google/skills/')))
  if(!ok||u.protocol!=='https:'||u.username||u.password||u.port)throw Error('非官方候选链接')
  return {key:tool+'-'+id,tool,kind,title,url,detail,fingerprint}
}
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
export function compare(results,previous){
  const items=[],errors=[],index={}
  for(const [tool,result] of Object.entries(results)){
    errors.push(...result.errors)
    if(!result.items.length || result.items.length>2500){errors.push(tool+' · 数量异常');continue}
    for(const entry of result.items){
      try{
        const item=cleanItem(entry,tool)
        if(Object.hasOwn(index,item.key))throw Error('候选重复')
        const digest=hash(item)
        const status=!previous?'首次收录':!previous[item.key]?'新增':previous[item.key].digest!==digest?'变化':'未变'
        index[item.key]={digest,title:item.title}
        items.push({...item,status})
      }catch(e){errors.push(tool+' · '+e.message)}
    }
  }
  const missing=errors.length?[]:Object.entries(previous||{}).filter(([key])=>!index[key]).map(([key,{title}])=>({key,title}))
  return {items,missing,errors:[...new Set(errors)],index}
}
export async function scan(read=readSource){
  const [a,b]=await Promise.all([codex(read),antigravity(read)])
  return {codex:a,antigravity:b}
}
async function main(){
  const dir='artifacts/sources', file='artifacts/source-state/index.json'
  mkdirSync(dir,{recursive:true})
  const previous=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):null
  const {index,...result}=compare(await scan(),previous)
  const report={date:new Date().toISOString(),...result}
  const read=name=>JSON.parse(readFileSync(name,'utf8'))
  const issue=read('content/channel-v2.json')
  const rules=new Map(issue.lifecycle.map(r=>[r.id,r]))
  const all=new Map([...read('content/codex.json'),...read('content/antigravity.json'),...issue.entries].map(g=>[g.id,g]))
  const cards=[...all.values()].filter(g=>rules.get(g.id)?.status!=='retired').map(g=>{
    const rule=rules.get(g.id)
    return rule?.reviewed>(g.reviewed||'')?{...g,reviewed:rule.reviewed}:g
  })
  const cache='artifacts/source-state/guides.json'
  const {tasks,state}=reviewQueue(cards,report,existsSync(cache)?read(cache):{})
  report.tasks=tasks
  const queue={date:report.date,revision:issue.revision,complete:!report.errors.length,tasks}
  writeFileSync(dir+'/queue.json',JSON.stringify(queue,null,2)+'\n')
  console.log('需复核',tasks.length,'条，本次新增或变化',tasks.filter(t=>t.fresh).length,'条。')
  writeFileSync(dir+'/report.json',JSON.stringify(report,null,2)+'\n')
  writeFileSync(dir+'/review.html',reviewPage(report))
  const count=status=>result.items.filter(row=>row.status===status).length
  const summary=`共 ${result.items.length} 条官方来源线索，首次收录 ${count('首次收录')} 条，新增 ${count('新增')} 条，变化 ${count('变化')} 条，暂未找到 ${result.missing.length} 条，异常 ${result.errors.length} 项。`
  console.log(summary)
  for(const tool of ['codex','antigravity'])
    console.log(tool,['技能','配置','用法','更新'].map(k=>k+result.items.filter(row=>row.tool===tool&&row.kind===k).length).join(' · '))
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'### 官方来源巡检\n'+summary+'\n\n需复核 '+tasks.length+' 篇。下载 official-sources 中的 queue.json 查看复核任务，review.html 查看候选。异常时保留上次完整记录，未发布任何内容。\n')
  if(result.errors.length){
    console.error('采集不完整，查看 report.json。保留原有基线。')
    process.exitCode=1
    return
  }
  mkdirSync('artifacts/source-state',{recursive:true})
  writeFileSync(file+'.tmp',JSON.stringify(index))
  writeFileSync(cache+'.tmp',JSON.stringify(state))
  renameSync(cache+'.tmp',cache)
  renameSync(file+'.tmp',file)
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url))await main()
