import {createHash} from 'node:crypto'
import {constants,openSync,closeSync,readSync,readFileSync,lstatSync,fstatSync,opendirSync} from 'node:fs'
import {join} from 'node:path'
import {feedbackLog,feedbackLabel} from '../src/feedback.mjs'

const maxBytes=1024*1024, maxFiles=100, maxRows=4000
const policy='按工具、卡片和类别取未解决记录的累计最大值，不跨快照相加。没有设备标识，无法推断独立用户数或确认旧记录是否仍未解决。'
const key=r=>[r.tool,r.id,r.code].join(':')
const read=name=>JSON.parse(readFileSync(new URL('../content/'+name+'.json',import.meta.url),'utf8'))

// Check both parent directories, reject non-regular files and avoid following links at open.
function files(){
  for(const path of ['artifacts','artifacts/feedback']){
    const stat=lstatSync(path,{throwIfNoEntry:false})
    if(!stat)return []
    if(!stat.isDirectory())throw Error()
  }
  const dir=opendirSync('artifacts/feedback'), paths=[]
  try{
    let entry,n=0
    while((entry=dir.readSync())){
      if(++n>500)throw Error()
      if(!/\.json$/i.test(entry.name))continue
      if(paths.length>=maxFiles)throw Error()
      paths.push(join(dir.path,entry.name))
    }
  }finally{dir.closeSync()}
  return paths.sort()
}
function snapshot(path,known){
  const stat=lstatSync(path)
  if(!stat.isFile() || stat.nlink!==1 || stat.size>maxBytes)throw Error()
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try{
    const file=fstatSync(fd)
    if(!file.isFile() || file.dev!==stat.dev || file.ino!==stat.ino || file.size!==stat.size)throw Error()
    const buf=Buffer.alloc(file.size+1)
    let n=0, size
    while(n<buf.length && (size=readSync(fd,buf,n,buf.length-n)))n+=size
    if(n!==file.size)throw Error()
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,n)))
    if(data?.schema!==1 || !Array.isArray(data.issues) || data.issues.length>maxRows)throw Error()
    // Reuse the browser's allowlist. No input text, filename or path is shown.
    const rows=feedbackLog({version:'0.0.0',titleFor:id=>known.has(id),stored:data.issues}).rows()
    if(!rows.length)throw Error()
    return {rows:rows.sort((a,b)=>key(a).localeCompare(key(b))),filtered:data.issues.length-rows.length}
  }finally{closeSync(fd)}
}

function summarize(){
  const known=new Set([...read('codex'),...read('antigravity'),...read('channel-v2').entries].map(g=>g.id))
  const seen=new Set(), open=new Map(), resolved=new Set()
  let duplicates=0,rejected=0,filtered=0
  for(const path of files()){
    let doc
    try{doc=snapshot(path,known)}catch{rejected++;continue}
    filtered+=doc.filtered
    const digest=createHash('sha256').update(JSON.stringify(doc.rows)).digest('hex')
    if(seen.has(digest)){duplicates++;continue}
    seen.add(digest)
    for(const row of doc.rows){
      const k=key(row)
      if(row.status==='resolved'){resolved.add(k);continue}
      const {tool,id,code,count,last,version}=row
      const prior=open.get(k)
      if(!prior)open.set(k,{tool,id,code,maxCount:count,last,version})
      else {
        prior.maxCount=Math.max(prior.maxCount,count)
        if(last>prior.last){prior.last=last;prior.version=version}
      }
    }
  }
  const issues=[...open.values()].map(r=>({...r,alsoResolved:resolved.has(key(r))}))
    .sort((a,b)=>b.maxCount-a.maxCount || b.last.localeCompare(a.last) || key(a).localeCompare(key(b)))
  return {schema:1,policy,snapshots:seen.size,duplicates,rejected,filtered,issues}
}

function format({snapshots,duplicates,rejected,filtered,issues}){
  return [
    '一技之长 · 离线反馈汇总',
    `有效快照 ${snapshots} 份，重复 ${duplicates} 份，跳过 ${rejected} 份，过滤 ${filtered} 行。未解决类别 ${issues.length} 组。`,
    policy,
    ...issues.slice(0,10).map(r=>`- ${feedbackLabel(r)} (${r.code})${r.id?' · '+r.id:''} · 峰值 ${r.maxCount} 次 · 最近 ${r.last} · 手册 v${r.version}${r.alsoResolved?' · 另有已解决记录，需复核':''}`),
    ...(issues.length>10?['仅列前 10 组，使用 --json 查看全部。']:[]),
    ...(snapshots?[]:['请将手动收集的反馈 JSON 放入 artifacts/feedback/。'])
  ].join('\n')
}

try{
  const summary=summarize()
  console.log(process.argv.includes('--json')?JSON.stringify(summary,null,2):format(summary))
}catch{
  console.error('无法汇总。请检查反馈目录、读取权限及文件数量。目录不可使用符号链接，最多允许 100 份 JSON、500 个目录项。')
  process.exitCode=1
}
