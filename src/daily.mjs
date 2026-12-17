import {briefs,rssUrl,maxFeed} from './official.mjs'
import {pickDaily} from './core.mjs'

// Reviewed content stays in the versioned handbook. RSS cannot supply a
// command, a prompt, an external URL or a guide. Match by release identifier.
const mapped={'codex-2026-12-14-skydive':'codex-skydive'}
const curated=Object.entries(mapped).map(([anchor,id])=>({anchor,id,date:anchor.slice(6,16)}))
export function stamp(d=new Date()){
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
const valid=r=>r && /^codex-[a-z0-9-]{1,139}$/.test(r.anchor)&&typeof r.anchor==='string'&&/^\d{4}-\d\d-\d\d$/.test(r.date)&&typeof r.title==='string'&&typeof r.summary==='string'
export function choose(guides,state,date=new Date(),learned=new Set()){
  const day=stamp(date)
  const skip=new Set([...(state.skip||[]),...learned])
  const embargo=new Set(curated.filter(r=>r.date>=day).map(r=>r.id))
  const active=guides.filter(g=>!skip.has(g.id)&&!embargo.has(g.id))
  const rows=[...curated,...(state.feed||[]).filter(valid).filter(r=>!Object.hasOwn(mapped,r.anchor))]
  const list=rows.flatMap(r=>{
    const age=(Date.parse(day)-Date.parse(r.date))/86400000
    if(!(age>=1&&age<=7))return []
    const guide=Object.hasOwn(mapped,r.anchor)?active.find(g=>g.id===mapped[r.anchor]):null
    if(!guide&&Object.hasOwn(mapped,r.anchor))return []
    return [guide?{...guide,date:r.date}:{
      id:'news-'+r.anchor,title:r.title,summary:r.summary,date:r.date,
      news:true,source:'https://learn.chatgpt.com/docs/changelog#'+r.anchor
    }]
  }).filter(g=>!skip.has(g.id)).sort((a,b)=>b.date.localeCompare(a.date))
  if(state.day===day){
    const saved=[...list,...active].find(g=>g.id===state.id)
    if(saved)return saved
  }
  const fresh=list.find(g=>!state.seen?.includes(g.id))
  if(fresh)return fresh
  // Rotate without removing previously seen entries from the array, which
  // would shift the index. Avoid recently read entries when possible.
  const first=pickDaily(active,date)
  const n=active.indexOf(first)
  return [...active.slice(n),...active.slice(0,n)].find(g=>!state.seen?.includes(g.id))||first
}

async function getFeed(){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000)
  try{
    const r=await fetch(rssUrl,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-cache',signal:c.signal})
    if(!r.ok||!r.body||Number(r.headers.get('content-length'))>maxFeed)throw Error()
    const reader=r.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true})
    let size=0,out=''
    for(;;){
      const {done,value}=await reader.read()
      if(done)return out+decoder.decode()
      if((size+=value.length)>maxFeed){c.abort();throw Error()}
      out+=decoder.decode(value,{stream:true})
    }
  }finally{clearTimeout(timer)}
}

export function dailyService({guides,learned,onChange,bridge}){
  const key='yiji.discovery.1'
  let busy=false,volatile=false,data={},item
  try{
    const raw=JSON.parse(localStorage.getItem(key)||'{}')
    if(raw&&typeof raw==='object'&&!Array.isArray(raw))data=raw
  }catch{volatile=true}
  for(const k of ['feed','seen','skip'])if(!Array.isArray(data[k]))data[k]=[]
  function save(){
    try{localStorage.setItem(key,JSON.stringify(data))}catch{volatile=true}
  }
  function update(){
    const day=stamp()
    if(data.day!==day)data.read=false
    item=choose(guides(),data,new Date(),learned)
    bridge?.postMessage(item&&!data.read?'unread':'read')
    onChange(item,{...status(),busy,volatile,read:data.read})
  }
  function status(){
    return {enabled:data.auto===true,last:data.last||'',failed:data.failed===stamp()}
  }
  function receive(xml){
    if(!busy)return
    busy=false
    if(data.auto===true){
      try{
        const feed=briefs(xml)
        if(!feed.length)throw Error()
        data.feed=feed
        data.last=stamp()
      }catch{data.failed=stamp()}
      save()
    }
    update()
  }
  function open(){
    if(!busy&&data.auto===true&&data.attempt!==stamp()){
      busy=true
      data.attempt=stamp()
      delete data.failed
      save()
      if(bridge)bridge.postMessage('refresh')
      else getFeed().then(receive,()=>receive(''))
    }
    update()
  }
  function touch(skip=false){
    if(!item)return
    data.day=stamp()
    data.read=true
    data.id=item.id
    data.seen=[...new Set([item.id,...data.seen])].slice(0,Math.min(30,Math.max(1,guides().length-1)))
    if(skip){
      data.skip=[...new Set([...data.skip,item.id])].slice(-500)
      data.id=''
    }
    save()
    update()
    if(skip&&item){data.id=item.id;save()}
  }
  function configure(enable){
    data.auto=enable
    if(!enable){data.feed=[];delete data.last;delete data.failed}
    save()
    open()
  }
  function restore(){
    data.seen=data.seen.filter(id=>!data.skip.includes(id))
    data.skip=[]
    data.id=''
    save()
    update()
  }
  return {open,receive,touch,configure,restore,status,get current(){return item}}
}
