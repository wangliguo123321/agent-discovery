import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const brand=readFileSync(new URL('../src/brand.svg',import.meta.url),'utf8')

// Only the bundled program can run. Report fields go through JSON and textContent.
function start() {
  const $=id=>document.getElementById(id)
  const el=(tag,value,cls='')=>{
    const node=document.createElement(tag)
    node.className=cls
    node.textContent=value
    return node
  }
  const {date,items,missing,errors,tasks=[]}=JSON.parse($('snapshot').textContent)
  const stamp=new Date(date)
  $('date').textContent=Number.isFinite(stamp.getTime()) ? stamp.toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'medium',timeStyle:'short'})+' · 北京时间' : '时间未知'
  if(errors.length){
    $('warning').hidden=false
    $('warning').append(el('strong','有 '+errors.length+' 项采集异常，已保留上次完整记录。'))
    for(const message of errors)$('warning').append(el('p',message))
  }
  const tasksPanel=$('tasks')
  tasksPanel.append(el('summary','待复核教程 '+tasks.length+' 篇 · 新增或变化 '+tasks.filter(t=>t.fresh).length+' 篇'))
  if(!tasks.length)tasksPanel.append(el('p',errors.length?'本轮数据不完整，不判断是否需要下架。':'本次没有触发自动复核的信号。'))
  for(const task of tasks){
    const section=el('section','')
    section.append(el('strong',task.title),el('small','　'+task.id+' · 上次复核 '+task.reviewed))
    for(const reason of task.reasons)section.append(el('p',reason))
    tasksPanel.append(section)
  }
  const names={codex:'Codex',antigravity:'Antigravity'}
  const status=['新增','变化','首次收录','未变','暂未找到']
  const candidates=items.concat(missing.map(row=>({
    title:row.title,key:row.key,tool:String(row.key).split('-')[0],kind:'',status:'暂未找到',
    detail:'上次记录中有这条线索。请检查来源是否改名或迁移，再决定如何处理。'
  }))).sort((a,b)=>status.indexOf(a.status)-status.indexOf(b.status))
  // Interleave products and kinds so a large directory cannot bury the latest releases.
  const rank=['更新','技能','配置','用法','']
  const offset=new Map()
  const sorted=candidates.map(row=>{
    const bucket=[row.status,row.tool,row.kind].join('/')
    const turn=offset.get(bucket)||0
    offset.set(bucket,turn+1)
    return {row,turn}
  }).sort((a,b)=>status.indexOf(a.row.status)-status.indexOf(b.row.status) ||
    a.turn-b.turn || rank.indexOf(a.row.kind)-rank.indexOf(b.row.kind)).map(entry=>entry.row)
  const normalize=text=>text.toLowerCase().replace(/[-_./]+/g,' ')
  const rows=sorted.map(row=>({...row,search:normalize([row.key,row.title,row.detail,row.kind,row.url].join(' '))}))
  const filters=$('state')
  for(const key of status) {
    const n=rows.filter(r=>r.status===key).length
    if(n)filters.add(new Option(key+' · '+n,key))
  }
  const tally=['新增','变化','暂未找到']
  if(items.some(r=>r.status==='首次收录'))tally.unshift('首次收录')
  for(const key of tally){
    const button=el('button',key)
    button.append(el('strong',rows.filter(row=>row.status===key).length))
    button.onclick=()=>{filters.value=filters.value===key?'':key;render()}
    button.disabled=!rows.some(row=>row.status===key)
    button.dataset.status=key
    $('stats').append(button)
  }
  const tools=$('tools').querySelectorAll('button')
  let tool='',found=[],shown=0
  for(const button of tools){
    const key=button.dataset.tool
    button.append(el('small',rows.filter(row=>!key||row.tool===key).length))
    button.onclick=()=>{tool=key;render()}
  }
  function source(row){
    try {
      const u=new URL(row.url)
      if(u.protocol!=='https:'||u.username||u.password||u.port)return
      const allowed=row.tool==='codex'
        ? u.hostname==='learn.chatgpt.com' || (u.hostname==='github.com' && /^\/openai\/(codex|plugins)\//.test(u.pathname))
        : row.tool==='antigravity' && (u.hostname==='antigravity.google'||(u.hostname==='github.com'&&u.pathname.startsWith('/google/skills/')))
      if(allowed)return u
    } catch {}
  }
  function card(row){
    const box=el('article',''),meta=el('div','','meta'),foot=el('div','','foot')
    const product=el('b',Object.hasOwn(names,row.tool)?names[row.tool]:'未知工具')
    product.dataset.tool=row.tool
    meta.append(product,el('span',row.kind),el('small',row.status,status.indexOf(row.status)<2?'hot':''))
    const url=source(row)
    if(url){
      const a=el('a','查看原文 ↗')
      a.href=url.href
      a.target='_blank'
      a.rel='noreferrer noopener'
      foot.append(el('span',url.hostname),a)
    } else foot.append(el('span','暂无已核实链接'))
    box.append(meta,el('h2',row.title),el('p',row.detail),foot)
    return box
  }
  function more(){
    const chunk=found.slice(shown,shown+30)
    $('list').append(...chunk.map(card))
    shown+=chunk.length
    $('result').textContent=found.length?'已显示 '+shown+' / '+found.length+' 条':'没有匹配的线索，请试试其他关键词或清除筛选。'
    $('more').hidden=shown===found.length
  }
  function render(){
    const kind=$('kind').value,words=normalize($('query').value).trim().split(/\s+/)
    for(const button of tools)button.setAttribute('aria-pressed',String(tool===button.dataset.tool))
    for(const button of $('stats').children)button.setAttribute('aria-pressed',String(filters.value===button.dataset.status))
    found=rows.filter(row=>(!tool||tool===row.tool)&&(!kind||kind===row.kind)&&
      (!filters.value||filters.value===row.status)&&words.every(word=>row.search.includes(word)))
    shown=0
    $('list').replaceChildren()
    more()
  }
  $('query').oninput=render
  $('kind').onchange=filters.onchange=render
  $('more').onclick=more
  $('clear').onclick=()=>{tool=$('query').value=$('kind').value=filters.value='';render()}
  document.addEventListener('keydown',e=>{
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('query').focus()}
  })
  render()
}

export function reviewPage(report) {
  const js='('+start.toString()+')()'
  const digest=createHash('sha256').update(js).digest('base64')
  const data=JSON.stringify(report).replaceAll('<','\\u003c')
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; base-uri \'none\'; form-action \'none\'; style-src \'unsafe-inline\'; script-src \'sha256-'+digest+'\'">'+
    '<title>官方线索 · 一技之长</title><style>'+style+'</style></head><body>'+
    '<header><div class="wrap"><b>'+brand+'一技之长</b><span id="date"></span></div></header>'+
    '<main class="wrap"><section class="intro"><div><h1>官方线索</h1><p>从官方目录和更新日志挑选下一篇用法。推荐前请确认适用版本、安装条件和权限。</p></div><div id="stats"></div></section>'+
    '<section hidden id="warning"></section><details id="tasks"></details><section id="tools" aria-label="工具"><button data-tool="">全部</button><button data-tool="codex">Codex</button><button data-tool="antigravity">Antigravity</button></section>'+
    '<div class="bar"><input type="search" id="query" aria-label="搜索线索" placeholder="搜索技能、配置键或更新内容　⌘ K">'+
    '<select id="kind" aria-label="分类"><option value="">全部分类</option><option>技能</option><option>配置</option><option>用法</option><option>更新</option></select>'+
    '<select id="state" aria-label="变化"><option value="">全部状态</option></select><button id="clear">清除筛选</button></div>'+
    '<div id="result" role="status"></div><section id="list"></section><button hidden id="more">加载更多 ↓</button>'+
    '<footer>离线快照 · 仅打开原文时访问外部网站</footer></main>'+
    '<script id="snapshot" type="application/json">'+data+'</script><script>'+js+'</script></body></html>'
}

const style=[
  '#tasks{margin:16px 0;padding:14px 18px;background:#fff;border:1px solid #e5e5df;border-radius:14px}#tasks summary{cursor:pointer;font-weight:600}#tasks section{margin:12px 0;padding-top:10px;border-top:1px solid #eee;overflow-wrap:anywhere}#tasks p,#tasks small{font-size:13px;color:#62665b;margin-top:6px}',
  ':root{font:15px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;color:#222520;background:#fafaf8;--edge:#e4e5df;--muted:#686c64;--orange:#bb4619}',
  '*{box-sizing:border-box}body,h1,h2,p{margin:0}button,input,select{font:inherit;color:inherit;background:#fff;border:1px solid var(--edge);border-radius:10px;padding:9px 13px;min-width:0}button,select{cursor:pointer}button:disabled{cursor:default}button:hover:not(:disabled),select:hover,article:hover{border-color:#d8b69d}:focus-visible{outline:3px solid #eb874a;outline-offset:3px}',
  '.wrap{width:min(1130px,92%);margin:auto}header{background:white;border-bottom:1px solid var(--edge)}header .wrap,header b,.intro,#stats,#tools,.bar,.meta,.foot{display:flex;align-items:center;gap:10px;flex-wrap:wrap}header .wrap,.intro,.foot{justify-content:space-between}header .wrap{padding:16px 0}header b{font-size:23px;letter-spacing:1px}header svg{width:34px;height:34px}#date,footer,#result,.meta,.foot{font-size:13px;color:var(--muted)}',
  '.intro{margin:28px 0;background:linear-gradient(110deg,#fff6eb,#ffebd3);border:1px solid #f3dfc8;padding:26px 30px;border-radius:21px;gap:22px}.intro>div:first-child{flex:1 1 360px}h1{font-size:31px;letter-spacing:.03em}.intro p{max-width:34em;color:#68594c;margin-top:5px}#stats button{padding:10px 15px;background:#ffffff98;border-color:#efdcc8;font-size:13px;flex:1;white-space:nowrap}#stats strong{display:block;font-size:22px;font-variant-numeric:tabular-nums}#stats button[aria-pressed=true]{background:#fff;color:var(--orange);border-color:#f68e51}#warning{background:#fff1e5;border-radius:12px;padding:16px;color:#933700;overflow-wrap:anywhere;margin-bottom:20px}',
  '#tools button{border-radius:40px;padding:6px 14px}#tools small{margin-left:6px;opacity:.75}#tools button[aria-pressed=true],#more{background:#262721;color:white;border-color:#262721}.bar{margin-top:15px}.bar input{flex:auto}.bar select{height:44px}#clear{background:none;border-color:transparent;color:var(--muted)}#clear:hover{color:var(--orange)}#result{margin:18px 0 10px}',
  '#list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:15px}article{display:flex;flex-direction:column;background:white;border:1px solid var(--edge);border-radius:16px;padding:20px;overflow-wrap:anywhere}.meta b{color:#292d26}.meta b:before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:#3274de}.meta b[data-tool=antigravity]:before{background:#38905d}.meta small{margin-left:auto;background:#f3f4f0;padding:2px 8px;border-radius:6px;font-size:12px}.meta .hot{color:var(--orange);background:#fff1e5}h2{font-size:18px;line-height:1.4;margin:14px 0 7px}article p{font-size:14px;color:var(--muted);margin-bottom:20px}.foot{border-top:1px solid var(--edge);margin-top:auto;padding-top:12px}.foot a{text-decoration:none;color:var(--orange);font-weight:600}.foot a:hover{text-decoration:underline}#more:not([hidden]){display:block;margin:25px auto 0;padding:9px 28px}footer{padding:30px 0;text-align:center}',
  '@media(max-width:680px){header b{font-size:19px}header .wrap{gap:3px}#date{font-size:12px}.intro{margin:18px 0;padding:18px;gap:15px}h1{font-size:25px}#stats{width:100%;gap:6px}#stats button{padding:7px 4px}#tools,.bar{gap:6px}#tools button{padding:6px 9px;font-size:13px}.bar input{width:100%}.bar select,#clear{flex:1;font-size:13px;padding:6px;height:39px}.bar select{flex:1.35}article{padding:17px}}'
].join('\n')
