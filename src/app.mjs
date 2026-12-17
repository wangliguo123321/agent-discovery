import {mountToday} from './today-view.mjs'
import {guideParts,alternatives,matchesEntry,terminalOnly,isSlash} from './guide.mjs'
import {startWelcome} from './start.mjs'
import {trialText} from './connect.mjs'
import {product, products, categories, pickDaily, parseFeed, searchIndex} from './core.mjs'
import {topics,topicsFor,dailyPool} from './topics.mjs'
import {startFeedback} from './feedback.mjs'
import {startCatalog} from './catalog-view.mjs'
import {startUpdates} from './update-view.mjs'
const $ = (s) => document.querySelector(s)
const {groups:base,bundled,news,pairs,repository,version,common,starters,contentDownload,manager}=JSON.parse($('#seed').textContent)
let groups,byId,lookup,updates
const panel=$('#panel'), query=$('#query')
const key = 'yijizhichang.v1'
let disk=true, saved={}
try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{}} catch{disk=false}
function setOf(k){return new Set(Array.isArray(saved[k])?saved[k].filter(x=>typeof x==='string'):[])}
const fav=setOf('favorites'), learned=setOf('learned'), read=setOf('read')
const originalNews=parseFeed(news)
let imported=[]
try{if(saved.feed) imported=parseFeed(saved.feed,true)}catch{delete saved.feed}
let topic=topics.includes(saved.dailyTopic)?saved.dailyTopic:'全部'
let page='explore', app='all', cat='全部', entry='all', mastery='all', selected=saved.dailyTool==='antigravity'?'antigravity':'codex', timer, returnFocus, current
const icons=['wand-sparkles','zap','users','mouse-pointer-2','settings','clock','blocks']
const esc = v=> String(v).replace(/[&<>"']/g, s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))
const ui = (i,c='')=>`<svg class="i ${c}" aria-hidden="true"><use href="#i-${i}"/></svg>`
const cmd = g=>`<code>${esc(g.command)}</code>`
const productMark = k=>(k==='codex'?`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 20a6 6 0 0 1-3-11A8 8 0 0 1 19 8a6 6 0 0 1-1 11.5Z" fill="#236de6" stroke="#236de6" stroke-linecap="round" stroke-width="2"/><path d="m7.6 10 3.3 3-3.3 3.1m5.1 0h4" stroke="white" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`:
`<svg width="19" height="19" aria-hidden="true" viewBox="0 0 24 24"><path fill="#376def" d="M0 19Q4 17 8.5 6q3-7 7 0l2 6-3.5 2-2-6Q4.8 24 0 19"/><path fill="#36ad66" d="M2 19.8q4-2 7.5-10.6L12 8Q6 22 2 19.8"/><path fill="#ffb501" d="M11.9 8 13.5 4l4.8 10-3 2Z"/><path fill="#ea4335" d="M12 3Q16 2 18 10Q21 17 24 19q-5 4-9.6-7L12 6Z"/></svg>`)
const prod = k=>`<span class="product">${productMark(k)}${products[k]}</span>`
function persist(){
  if(disk)try{
    saved={...saved,favorites:[...fav],learned:[...learned],read:[...read]}
    localStorage.setItem(key,JSON.stringify(saved))
  }catch{disk=false}
  if(!disk){report('storage');toast('本次更改仅在当前页面有效，浏览器未允许保存')}
}
function toast(msg){
  const t=$('#toast')
  clearTimeout(timer); t.textContent=msg; t.hidden=false
  timer=setTimeout(()=>t.hidden=true,2600)
}
function bookmark(g,withText=false){
  const on=fav.has(g.id)
  return `<button class="save ${withText?'with-text':''}" data-act="save" data-id="${g.id}" aria-label="${on?'取消收藏':'收藏'} · ${esc(g.title)}" aria-pressed="${on}" title="${on?'取消收藏':'收藏'}">${ui('bookmark')}${withText?(on?'已收藏':'收藏'):''}</button>`
}
function feature(){
  const pool=dailyPool(groups[selected],topic)
  const d=new Date()
  const interactive=selected==='codex'&&topic==='全部'
  const g=interactive?today.current:pickDaily(pool,d)
  if(interactive&&(!g||g.news)){
    $('#featured').innerHTML='<div class="date"><b>Mac · 每日一技</b></div><h1>'+esc(g?.title||'今天的内容都看完了')+'</h1>'+
      '<p>'+esc(g?.summary||'你可以恢复跳过的卡片，或继续查阅手册。')+'</p>'+
      '<div class="cta"><button class="black" data-act="today">'+(g?'查看官方速览':'查看设置')+'</button></div><div class="cycle"><button data-act="switch">看 Antigravity</button></div>'
    return
  }
  if(!g){
    $('#featured').innerHTML=`<h1>暂无匹配的用法</h1><p>${products[selected]} 中还没有适合本版本的这类用法。</p><button data-act="switch" class="light">换个工具</button>`
    return
  }
  $('#featured').innerHTML=`<div class="date"><b>${ui('sparkles')}每日一技${topic==='全部'?'':' · '+topic}</b><span></span>${d.getMonth()+1} 月 ${d.getDate()} 日　周${'日一二三四五六'[d.getDay()]}</div>
    <h1>${esc(g.title)}</h1>
    <div class="desc">${g.id==='codex-skydive'?'':prod(selected)+'<i></i>'}${esc(g.command)}${terminalOnly(g)?' · 仅终端':''}</div>
    <p>${esc(g.summary)}</p>
    <div class="cta"><a class="black" href="#guide/${g.id}">${interactive?'详细用法':'了解这项能力'} ${ui('arrow-up-right')}</a>${interactive?'<button class="light" data-act="today">'+(g.id==='codex-skydive'?'试着圈一下':'今日卡片')+'</button>':bookmark(g,true)}</div>
    <div class="cycle"><button data-act="switch">看 ${selected==='antigravity'?'Codex':'Antigravity'} ${ui('arrow-right')}</button></div>`
}
const chip = (act,k,name,active)=>`<button data-act="${act}" data-id="${k}" aria-pressed="${active}">${name}</button>`
function purpose(){
  $('#interests').innerHTML='<b>推荐用途</b>'+['全部',...topics].map(k=>chip('topic',k,k==='全部'?'全部用途':k,topic===k)).join('')
}
function controls(){
  purpose()
  $('#controls').innerHTML=`<div class="chips products" role="group" aria-label="适用工具"><b>适用工具</b>${chip('product','all','全部工具',app==='all')}${['codex','antigravity'].map(k=>chip('product',k,prod(k),k===app)).join('')}</div>
  <div class="selectors">
   <label><select id="entry" aria-label="入口类型">${[['all','全部入口'],['slash','斜杠命令'],['terminal','终端专用'],['other','其他入口']].map(([k,n])=>`<option value="${k}" ${entry===k?'selected':''}>${n}</option>`).join('')}</select>${ui('chevron-right','down')}</label>
   <label>${ui('list-filter')}<select id="cat" aria-label="分类">${['全部',...categories].map(k=>`<option value="${k}" ${cat===k?'selected':''}>${k==='全部'?'全部分类':k}</option>`).join('')}</select>${ui('chevron-right','down')}</label>
   <label><select id="mastery" aria-label="学习进度">${[['all','全部进度'],['new','未掌握'],['done','已掌握']].map(([k,n])=>`<option value="${k}" ${mastery===k?'selected':''}>${n}</option>`).join('')}</select>${ui('chevron-right','down')}</label></div>`
}
function card(g){
  const i=categories.indexOf(g.category)
  return `<article class="card" data-guide="${g.id}">
    <div class="row"><span class="badge c${i}">${ui(icons[i])}</span>${prod(product(g))}<span class="sep">/</span><span class="category">${terminalOnly(g)?'仅终端':g.category}</span>${bookmark(g)}</div>
    <h3><a href="#guide/${g.id}">${esc(g.title)}</a></h3>
    <p>${esc(g.summary)}</p>
    <div class="bottom">${cmd(g)}${learned.has(g.id)?`<span class="mastered">${ui('circle-check')}已掌握</span>`:trialText(g)?'<span class="try-tag">可单次试用</span>':''}${ui('arrow-up-right')}</div></article>`
}
function noResults(matches,noFav){
  const more=page==='favorites'?matches.filter(g=>fav.has(g.id)):matches
  const host=app==='all'?'':products[app]
  const hint=host&&more.length&&!more.some(g=>product(g)===app)?'匹配项在另一款工具里。':'当前筛选隐藏了这些条目。'
  const terms=app==='codex'?['写周报','/plan','侧聊']:app==='antigravity'?['多个助手分工','/learn','查额度']:['新手入门','写周报','多个助手分工']
  if(noFav)return `<div class="empty">${ui('bookmark')}<h3>还没有收藏</h3><p>点技能卡片右上角的书签，就能在这里找到它。</p><a href="#explore" class="black">去发现技能</a></div>`
  const other=more.length&&query.value.trim()
  return `<div class="empty">${ui('search')}<h3>${other?'还有 '+more.length+' 条相关用法':'没有找到匹配的用法'}</h3>
    <p>${other?hint:page==='favorites'?'试试其他关键词，或回到手册查看全部用法。':'换个说法试试，点下方任务可以重新搜索。'}</p>
    ${other?'<button data-act="broaden" class="black">保留搜索，放宽筛选</button>':page==='favorites'?'<button data-act="reset" class="light">查看全部收藏</button>':terms.map(t=>`<button class="light" data-act="suggest" data-id="${t}">${t}</button>`).join('')}</div>`
}
function showCards(){
  const matches=lookup(query.value)
  const results=dailyPool(matches,page==='explore'?topic:'全部').filter(g=>matchesEntry(g,entry)&&(app==='all'||app===product(g))&&(cat==='全部'||cat===g.category)&&(page!=='favorites'||fav.has(g.id))&&(mastery==='all'||(mastery==='done')===learned.has(g.id)))
  $('#total').textContent=results.length
  $('#meta').innerHTML=((page==='explore' && topic!=='全部')||query.value.trim()||entry!=='all'||app!=='all'||cat!=='全部'||mastery!=='all')?
    `<span>找到 ${results.length} 个用法</span><button data-act="reset">清除筛选 ${ui('x')}</button>`:''
  const retained=page==='favorites'?channel.view().hidden.filter(id=>fav.has(id)):[]
  const noFav=page==='favorites'&&!fav.size
  $('#archived').innerHTML=retained.length?`<p>另有 ${retained.length} 条收藏暂不适用，已保留学习记录。</p>${retained.map(id=>`<a class="textlink" href="#guide/${id}">${esc(channel.view().all.get(id).title)} ↗</a>`).join('')}`:''
  $('#grid').innerHTML=results.map(card).join('') ||
    (retained.length && !query.value && app==='all' && entry==='all' && cat==='全部' && mastery==='all' ? '' :
    noResults(matches,noFav))
}
function top(title){
  return `<div class="paneltop"><b>${title}</b><button data-act="close" class="close" aria-label="关闭">${ui('x')}</button></div>`
}
function openPanel(html){
  if(!panel.open) returnFocus=document.activeElement
  panel.innerHTML=html
  if(!panel.open) panel.showModal(); else panel.querySelector(".close")?.focus()
  panel.scrollTop=0
  document.body.classList.add('modal')
}
function comparison(g) {
  const p=pairs.find(([a,b])=>a===g.id||b===g.id)
  if(!p)return ''
  const other=byId.get(p[0]===g.id?p[1]:p[0])
  if(!other)return ''
  return `<section class="compare"><h3>换个工具怎么做</h3><p>${esc(p[2])}</p><a href="#guide/${other.id}">${prod(product(other))} ${esc(other.title)} ${ui('arrow-right')}</a></section>`
}
function compareChoices(g){
  const group=alternatives(g,byId)
  if(group.length<2)return ''
  return `<section class="options-guide" tabindex="-1"><h3>相近能力怎么选</h3>${group.map(({guide,reason})=>{
    const body=cmd(guide)+'<span>'+esc(reason)+'</span>'
    return guide.id===g.id?`<div aria-current="true">${body}</div>`:`<a href="#guide/${guide.id}">${body}${ui('chevron-right')}</a>`
  }).join('')}</section>`
}
function detail(g){
  const {scenario,access,steps}=guideParts(g)
  const related=compareChoices(g)
  const trial=trialText(g)
  current=g
  document.title=g.title+' · 一技之长'
  if(today.current?.id===g.id)today.touch()
  openPanel(`${top(prod(product(g))+'<span class="sep">/</span>'+g.category+(terminalOnly(g)?' · 仅终端':''))}
    <div class="inside lesson"><div class="guide-entry">${cmd(g)}${isSlash(g)?'<span>斜杠命令</span>':''}${related?'<button data-act="compare-options">相近能力怎么选 ↓</button>':''}</div>
    <div class="detailtitle"><h2 id="dialogTitle">${esc(g.title)}</h2>${bookmark(g)}</div>
    <p class="lead">${esc(g.summary)}</p>
    ${trial?`<div class="single-try"><b>先试一次</b><span>用虚构材料体验结果，无需安装，不会创建定时任务。</span><button class="light" data-act="trial">${ui('copy')}复制单次试用</button><details><summary>查看试用内容</summary><p>${esc(trial)}</p></details></div>`:''}
    ${channel.view().note(g.id)}
    ${scenario?`<h3>什么时候用</h3><p class="scenario">${esc(scenario)}</p>`:''}
    ${access?`<div class="access"><b>使用前提</b><span>${esc(access)}</span></div>`:''}
    <h3>怎么用</h3><ol>${steps.map(({label,body})=>'<li>'+(label?'<strong>'+esc(label)+'</strong>':'')+esc(body)+'</li>').join('')}</ol>
    <h3>怎么看出它生效了</h3><p>${esc(g.check)}</p>
    <aside>${ui('info')}<span>${esc(g.note)}</span></aside>
    ${related}
    <details class="example"><summary>${trial?'创建定时任务的示例':'看一个例子'}<span>${trial?'发送后会安排任务，运行会消耗助手用量':'可选，按自己的任务改写'}</span>${ui('chevron-right')}</summary>
      <p>${esc(g.example)}</p><button data-act="copy">${ui('copy')}${trial?'复制创建定时任务的请求':'复制示例'}</button></details>
    ${g.id==='codex-skydive'?'<a class="connect-guide" href="https://learn.chatgpt.com/docs/features/skydive" target="_blank" rel="noopener noreferrer">打开官方交互演示 ↗</a>':`<a href="#start/${g.id}" data-connect="${product(g)}" class="connect-guide">接入 ${products[product(g)]}，说目标就能问做法 ${ui('arrow-up-right')}</a>`}
    <div class="guide-topics">${topicsFor(g).map(t=>`<span>${esc(t)}</span>`).join('')}<button data-act="feedback" data-id="${g.id}">反馈这条用法 ↗</button></div>
    ${comparison(g)}<div class="source"><a href="${esc(g.source)}" target="_blank" rel="noopener noreferrer">官方说明 ${ui('external-link')}</a> <span>${(g.reviewed||"2026-12-13").replaceAll("-",".")} 查阅文档 · 未逐项实测</span></div></div>
    <div class="actions"><button data-act="link">${ui('link')}${location.protocol==='file:'?'复制官方链接':'复制链接'}</button>
    <button class="black" data-act="learn" aria-pressed="${learned.has(g.id)}">${ui('circle-check')}${learned.has(g.id)?'已掌握 · 撤销':'标记为已掌握'}</button></div>`)
}
function closePanel(){
  if(!panel.open) return
  panel.close(); current=null; document.body.classList.remove('modal')
  if(returnFocus?.isConnected) returnFocus.focus({preventScroll:true})
}
function dismiss(){
  if(location.hash==='#today')history.replaceState(null,'','#explore')
  if(location.hash.startsWith('#guide/')){
    const depth=history.state?.guideDepth
    if(Number.isSafeInteger(depth)&&depth>0){history.go(-depth);return}
    history.replaceState(null,'','#'+page)
  }
  closePanel(); document.title='一技之长 · AI 技能手册'
}
// Keep the exact reading position on the entry being left. Back moves one
// lesson at a time, while Close exits the entire comparison to the list.
function navigate(hash){
  const previous=history.state||{}
  const reading=panel.open&&location.hash.startsWith('#guide/')
  history.replaceState({...previous,listY:window.scrollY,panelY:reading?panel.scrollTop:0},'',location.href)
  const state={}
  if(hash.startsWith('#guide/')){
    state.basePage=page
    if(!reading||previous.guideDepth)state.guideDepth=reading?previous.guideDepth+1:1
  }
  history.pushState(state,'',hash)
  route()
}

function install(){
  openPanel(`${top(ui('package')+'macOS · v'+version)}
  <div class="inside"><h2 id="dialogTitle">按任务推荐用法</h2><p class="lead">按需安装。两款插件均内置离线手册。Codex 只在匹配到任务时给助手一条建议，每天最多一次。是否展示取决于模型。</p>
  <div class="install-row">${prod('codex')}<a href="./codex-mac.zip" download class="black">${ui('download')}下载 Codex 插件</a></div>
  <ol><li>解压到固定位置，保留 codex 文件夹内的隐藏目录。</li><li>在终端输入 <code>codex plugin marketplace add</code>，加一个空格，拖入 codex 文件夹并回车。</li><li>在桌面插件目录安装「一技之长」，按提示复核并信任每日建议 Hook。</li></ol>
  <div class="install-row">${prod('antigravity')}<a href="./antigravity-mac.zip" download class="black">${ui('download')}下载 Antigravity 插件</a></div>
  <ol><li>启用插件后默认运行每日建议脚本。若只查手册，安装前把解压目录中的 hooks.json 移到插件目录外。选择 Finder「前往文件夹」并打开 <code>~/.gemini/config/plugins/</code>。</li><li>放入整个 agent-discovery 文件夹，不覆盖旧版。重启后到 Customizations → Installed 查看。每日建议需要 App 2.38 或更高版本。</li></ol>
  <aside>${ui('info')}<span>每台 Mac 分别安装，记录仅留本机。请保留公司设备管理策略。若无法安装，可继续浏览网页版。两款插件均处于试用阶段。</span></aside>
  <h3>装好后可以这样问</h3><p>请用一技之长的 guide，查查怎么让多个助手分工，给我一个例子和官方出处。</p>
  <p><a class="textlink" href="./plugins.md" download>下载完整安装、更新和卸载说明 ${ui('download')}</a></p></div>`)
}
function about(){
  openPanel(`${top('一技之长 · v'+version)}<div class="inside">
    <h2 id="dialogTitle">关于手册</h2><p>面向 macOS 用户的独立中文指南，与两款工具的厂商没有隶属关系。用法依据官方文档整理，入口、权限和可用范围可能随版本变化。</p>
    <h3>数据和隐私</h3><p>搜索和导入都在本地进行，浏览器记录与插件互相独立。安装包不会将聊天内容发送给本站。公司内部通知请在获准的本地副本中查阅。</p>
    <h3>开放接口</h3><p><a href="./feed.json" download class="textlink">下载本版手册更新流</a>　<a href="./llms.txt" download class="textlink">下载智能体索引</a></p>
    <h3>第三方许可</h3><pre>${esc($('#credits').content.textContent)}</pre></div>`)
}
function rebuild(){
  groups=channel.groups
  const list=Array.from({length:Math.max(...Object.values(groups).map(v=>v.length))},(_,i)=>[groups.antigravity[i],groups.codex[i]]).flat().filter(Boolean)
  byId=new Map(list.map(g=>[g.id,g]))
  lookup=searchIndex(list)
  const issue=channel.current
  const featured=issue.highlights.filter(id=>byId.has(id))
  updates=issue===bundled?originalNews:[{
    id:'catalog-'+issue.revision,from:'一技之长',kind:'技能内容',title:issue.title,
    text:'第 '+issue.revision+' 期已同步，本期精选 '+featured.length+' 个适用的用法。',guide:featured[0],date:issue.published+'T12:00:00'
  },...originalNews]
}
function showFeedback(){
  if(page==='feedback')$('#feedback').innerHTML=feedback.html()
}
const feedback=startFeedback({version,repository,render:showFeedback,toast,titleFor:id=>channel.view().all.get(id)?.title})
const report=code=>feedback.report(code)
const channel=startCatalog({base,bundled,repo:repository,esc,report,refresh:messages,
  downloads:contentDownload && location.protocol!=='file:',changed:()=>{
  rebuild()
  today.open()
  render()
  if(current)route()
}})
rebuild()
const dailyRoot=document.createElement('div')
dailyRoot.id='daily-root'
const today=mountToday({root:dailyRoot,guides:()=>groups.codex,learned,close:dismiss,changed:feature})
function openToday(){
  today.open()
  openPanel('<span id="dialogTitle" hidden>每日一技</span>')
  panel.append(dailyRoot)
  if(manager){
    const shortcut=document.createElement('a')
    shortcut.href='#start'
    shortcut.className='textlink daily-install'
    shortcut.textContent='每天在 Mac 菜单栏看一招 · 交给助手安装 →'
    shortcut.onclick=()=>{ if(location.hash==='#start')dismiss() }
    panel.append(shortcut)
  }
  dailyRoot.querySelector('button')?.focus({preventScroll:true})
}
today.open()
const versions=startUpdates({repository,version,render:messages,report})
function messages(){
  const all=[...imported,...updates].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))
  const count=all.filter(v=>!read.has(v.id)).length
  $('#dot').hidden=!count && !versions.visible()
  if(page!=='messages') return
  $('#inbox').innerHTML=`<div class="bar"><h2>消息中心<span id="totalNews">${count} 未读</span></h2>
    <button data-act="read-all" class="light" ${count?'':'disabled'}>${ui('mail-open')}全部已读</button></div>
    <p class="intro">${manager?'给助手装过旧版？<a class="connect-guide" href="#start">升级并选择是否开启主动推荐 ↗</a>':'技能和配置可以单独更新。软件升级与本地导入的通知分开管理。'}</p>
    ${channel.html()}${versions.html()}<div class="feed-tools"><button class="black" data-act="import">${ui('upload')}导入消息</button>
    <a class="light" href="./example.json" download>下载模拟数据 ${ui('download')}</a>
    ${imported.length?'<button data-act="clear-import">移除已导入消息</button>':''}</div>
    <div class="feed-list">${all.map(m=>`<article class="feed ${read.has(m.id)?'read':''}">
    <div class="feedtag"><span>${esc(m.kind)}</span>${esc(m.from)}<time>${new Date(m.date).toLocaleString('zh-CN',{hour12:false})}</time></div>
    <h3>${esc(m.title)}</h3><p>${esc(m.text)}</p>
    <div class="feed-actions">${m.guide?`<a href="#guide/${esc(m.guide)}" class="textlink">了解这项能力 ${ui('arrow-right')}</a>`:''}
    <button data-id="${esc(m.id)}" data-act="read">${read.has(m.id)?'标为未读':'标为已读'}</button></div>
    </article>`).join('')}</div>
    <small>支持 JSON Feed 1.1 纯文本快照，每次一份，至多 100 条。浏览器只在本机保存导入内容。暂无实时连接。</small>`
}
let pending
$('#importFeed').onchange=async e=>{
  const file=e.target.files[0]; e.target.value=''
  if(!file)return
  try{
    if(file.size>512*1024) throw Error('文件最大为 512 KB')
    const doc=JSON.parse(await file.text())
    const data=parseFeed(doc,true)
    pending={version:doc.version,title:doc.title,items:doc.items.map(({id,title,content_text,date_published})=>({id,title,content_text,date_published}))}
    openPanel(`${top('预览导入')}<div class="inside"><h2 id="dialogTitle">${esc(doc.title)}</h2>
    <p>将保存 ${data.length} 条纯文本消息，仅在当前浏览器可见。${imported.length?'确认后替换上一份导入快照。':''}</p>
    <ol>${data.slice(0,6).map(m=>'<li>'+esc(m.title)+'</li>').join('')}</ol></div>
    <div class="actions"><button data-act="close">取消</button><button class="black" data-act="import-ok">确认导入</button></div>`)
  }catch(err){report('message-import');toast(err instanceof SyntaxError?'无法解析 JSON 文件':err.message)}
}
function route(){
  const target=location.hash.slice(1)
  const id=target.startsWith('guide/')?target.slice(6):null
  const restored=history.state
  if(id&&restored?.basePage&&page!==restored.basePage){
    page=restored.basePage
    render()
  }
  if(id && !byId.has(id) && channel.view().all.has(id)){
    if(!$('#grid').children.length)render()
    current={id}
    const label=esc(channel.view().all.get(id).title)
    openPanel(`${top('此用法当前不推荐')}<div class="inside"><h2 id="dialogTitle">${label}</h2>
      ${channel.view().note(id)}<p>收藏和掌握记录仍保留。请到消息中心核对版本和本期变化。</p>
      <a class="textlink" href="#messages">查看适用版本 →</a></div>`)
    return
  }
  if(id&&byId.has(id)){
    if(!$('#grid').children.length) render()
    detail(byId.get(id))
    if(restored?.panelY)panel.scrollTop=restored.panelY
    return
  }
  closePanel()
  const [routeName,params]=target.split('?')
  const lesson=routeName.startsWith('start/')?byId.get(routeName.slice(6)):null
  const next=routeName==='start'||lesson?'start':['favorites','messages','feedback'].includes(target)?target:'explore'
  if(next==='start'){
    const tool=new URLSearchParams(params).get('tool')
    welcome.open(Object.hasOwn(products,tool)?tool:lesson?product(lesson):selected,lesson)
  }
  if(next!==page){
    if(![page,next].every(k=>k==='start'||k==='explore')&&!target.startsWith('feedback'))reset()
    page=next;window.scrollTo(0,0)
  }
  if(id) toast('未找到该条目，已返回手册')
  render()
  if(target==='today')openToday()
  if(Number.isFinite(restored?.listY))window.scrollTo(0,restored.listY)
}
function render(){
  const starting=page==='start'
  document.title=starting?'一技之长 · 开始使用':'一技之长 · AI 技能手册'
  document.body.classList.toggle('starting',starting)
  $('#welcome').hidden=!starting
  $('#advanced-install').hidden=!starting
  $('#first-use').hidden=page!=='explore'
  $('#back-start').hidden=starting
  $('#hero').hidden=page!=='explore'
  $('#inbox').hidden=page!=='messages'
  $('#interests').hidden=page!=='explore'
  $('#feedback').hidden=page!=='feedback'
  $('#shelf').hidden=starting||page==='messages'||page==='feedback'
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#'+page)a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  })
  $('#heading').textContent=page==='favorites'?'我的收藏':'技能手册'
  feature();controls();showCards();messages();showFeedback()
}
function reset(){app='all';entry='all';cat='全部';mastery='all';query.value=''}
function toggle(set,v){if(!set.delete(v))set.add(v)}
async function copy(text,b){
  try{await navigator.clipboard.writeText(text)}
  catch{
    const t=document.createElement('textarea');t.value=text;(panel.open?panel:document.body).append(t)
    t.select()
    const ok=document.execCommand('copy'); t.remove()
    if(!ok){b.textContent='请手动复制';return}
  }
  const old=b.innerHTML; b.textContent='已复制'
  setTimeout(()=>{if(b.isConnected)b.innerHTML=old},1600)
}
document.addEventListener('click',async e=>{
  const file=e.target.closest('a[download]')
  if(file && location.protocol==='file:' && $('#offlineFiles')){
    const name=file.getAttribute('href').split('/').pop()
    const bytes=JSON.parse($('#offlineFiles').textContent)[name]
    if(bytes){
      e.preventDefault()
      const blob=new Blob([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))],{type:'application/octet-stream'})
      const url=URL.createObjectURL(blob)
      const anchor=document.createElement('a')
      anchor.href=url; anchor.download=name; anchor.click()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
      return
    }
  }
  if(e.target.closest('nav a[href="#feedback"]'))feedback.focus()
  const a=e.target.closest('a[href^="#guide/"],a[data-connect]')
  if(a&&!e.shiftKey&&!e.metaKey&&!e.ctrlKey){
    e.preventDefault()
    navigate(a.hash);return
  }
  const b=e.target.closest('[data-act]')
  if(!b)return
  const {act, id}=b.dataset
  switch(act){
    case 'today':openToday();break
    case 'close':dismiss();break
    case 'topic':
      if(id==='全部'||topics.includes(id)){
        topic=saved.dailyTopic=id;persist();feature()
        for(const choice of document.querySelectorAll('#interests [data-act=topic]'))choice.setAttribute('aria-pressed',String(id===choice.dataset.id))
        showCards()
      }
      break
    case 'feedback':
      navigate('#feedback');feedback.focus(id);break
    case 'product':app=id;if(app!=='all'){selected=app;saved.dailyTool=selected;persist()}feature();controls();showCards();break
    case 'switch':
      selected=selected==='codex'?'antigravity':'codex';saved.dailyTool=selected;persist();feature()
      if(app!=='all'){app=selected;controls();showCards()}
      break
    case 'broaden':
    case 'suggest':
    case 'reset':{
      const text=act==='broaden'?query.value:act==='suggest'?id:''
      const tool=app
      if(page==='explore'&&topic!=='全部'){topic=saved.dailyTopic='全部';persist();feature()}
      reset()
      query.value=text
      if(act==='suggest')app=tool
      controls();showCards()
      if(text)showResults()
      break
    }
    case 'save':{
      toggle(fav,id);persist()
      document.querySelectorAll('[data-act="save"][data-id="'+id+'"]').forEach(el=>{
        el.outerHTML=bookmark(byId.get(id),el.classList.contains('with-text'))
      })
      if(page==='favorites')showCards()
      if(!panel.open&&disk)toast(fav.has(id)?'已加入我的收藏':'已取消收藏')
      break
    }
    case 'learn':toggle(learned,current.id);persist();today.open();showCards()
      b.setAttribute('aria-pressed',String(learned.has(current.id)))
      b.innerHTML=ui('circle-check')+(learned.has(current.id)?'已掌握 · 撤销':'标记为已掌握');break
    case 'compare-options':{
      const options=panel.querySelector('.options-guide')
      options?.focus({preventScroll:true})
      options?.scrollIntoView({block:'center'})
      break
    }
    case 'copy':await copy(current.example,b);break
    case 'trial':await copy(trialText(current),b);break
    case 'link':await copy(location.protocol==="file:"?current.source:location.href,b);break
    case 'read':toggle(read,id);persist();messages();break
    case 'read-all': [ ...updates,...imported].forEach(m=>read.add(m.id)); persist();messages();break
    case 'import': $('#importFeed').click();break
    case 'import-ok': if(pending){saved.feed=pending;imported=parseFeed(pending,true);pending=null;closePanel();persist();messages()}break
    case 'clear-import':
      if(window.confirm('移除本浏览器中导入的消息？原始文件和内置更新会保留。')){
        imported.forEach(m=>read.delete(m.id));imported=[];delete saved.feed;persist();messages()
      }break
    case 'about':about();break
  }
})
$('#install').onclick=install
panel.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
panel.onclick=e=>{if(e.target===panel&&e.clientX!==0){
  const rect=panel.getBoundingClientRect()
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dismiss()
}}
$('#controls').onchange=e=>{ if(e.target.id==='entry')entry=e.target.value;else if(e.target.id==='cat')cat=e.target.value;else mastery=e.target.value;showCards() }
query.oninput=showCards
function showResults(){
  if(!query.value.trim())return
  $('#meta').focus({preventScroll:true})
  $('#meta').scrollIntoView({block:'nearest'})
  if($('#grid').getBoundingClientRect().top>innerHeight-160)$('#meta').scrollIntoView({block:'start'})
}
query.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)showResults()}
document.addEventListener('keydown',e=>{
  if(panel.open||e.isComposing||e.target.isContentEditable||e.target.tagName==='TEXTAREA')return
  if(((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k')||(e.key==='/'&&!['INPUT','SELECT'].includes(document.activeElement.tagName))){
    e.preventDefault()
    if(page==='start'||page==='messages'||page==='feedback'){history.pushState(null,'','#explore');route()}
    query.focus();query.select()
  }
})
window.addEventListener('hashchange',route)
document.addEventListener('visibilitychange',()=>{if(!document.hidden){today.open(); versions.checkIfDue();channel.checkIfDue()}})
const welcome=startWelcome({common,starters,ui,esc,openPanel,top,productMark,manager,initialHost:()=>selected})
route()
versions.checkIfDue()
channel.checkIfDue()
// A tab left open through midnight still gets the next local day's recommendation.
let displayedDay=new Date().toDateString()
setInterval(()=>{
  if(document.hidden || displayedDay===new Date().toDateString())return
  displayedDay=new Date().toDateString()
  today.open();channel.checkIfDue()
},60000)
