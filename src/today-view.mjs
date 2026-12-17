import {dailyService,stamp} from './daily.mjs'
import {guideParts} from './guide.mjs'

const esc=v=>String(v).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))
const button=(id,label,c='')=>`<button type="button" class="${c}" data-day="${id}">${label}</button>`
const mark='<svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="10" fill="#ed592b"/><path d="M5 16 26 6l-7 21-4-9 7-8-10 7z" fill="white"/></svg>'
function board(step){
  const labels=['让它圈出「冻结首行」','改口，换成「筛选」','从头再试']
  const hint=['模拟表格 · 不读取屏幕','找到了，表格没有改动','标注换了位置，数据没变']
  return `<div class="yj-demo" data-stage="${step}">
    <div class="yj-sheet" aria-label="本地演示表格">
      <div class="yj-toolbar"><span>▦　进度表</span><b>冻结首行</b><b>筛选</b></div>
      <div class="yj-data"><b>项目</b><b>负责人</b><b>进度</b>
        <span>首页设计</span><span>小周</span><span>已完成</span>
        <span>用户访谈</span><span>小林</span><span>进行中</span>
      </div>
    </div>
    <div class="yj-caption" aria-live="polite">${hint[step]}</div>
    ${button('demo',labels[step]+(step===2?'　↺':'　→'),'yj-primary')}
  </div>`
}
function guide(g){
  const {steps,access}=guideParts(g)
  return `<div class="yj-lesson">${access?`<p>${esc(access)}</p>`:''}
    <ol>${steps.map(s=>`<li><b>${esc(s.label)}</b> ${esc(s.body)}</li>`).join('')}</ol>
    <strong>试过后，确认一下</strong><p>${esc(g.check)}</p><small>${esc(g.note)}</small>
    <blockquote>${esc(g.example)}</blockquote>
    ${button('copy','复制例句','yj-primary')}</div>`
}

export function mountToday({root,guides,learned,bridge,close,changed}){
  let step=0,mode='card',info={},id='',day=stamp()
  const daily=dailyService({guides,learned,bridge,onChange(g,status){
    if(day!==stamp()){day=stamp();mode='card';step=0;root.scrollTop=0}
    if(id!==g?.id){step=0;if(mode!=='settings')mode='card';id=g?.id}
    info=status
    paint(g)
    changed?.(g,status)
  }})
  function paint(g){
    const sky=g?.id==='codex-skydive'
    const settings=mode==='settings',lesson=mode==='lesson'&&g
    const sync=info.busy?'正在检查…':info.failed?'未能同步，保留原内容':info.enabled?
      (info.last?'上次同步 '+info.last:'明天打开时检查'):'仅用本地手册'
    const back=button('back','‹　返回')
    const header=`<div class="yj-top">${settings||lesson?back:`<b>${mark}一技之长</b>`}
       <span>${stamp().slice(5).replace('-',' / ')}</span>
       ${!settings?button('settings','更新设置'):''}${close?button('close','关闭'):''}</div>`
    let body
    if(settings){
      body=`<h2>有新功能，先看新的</h2>
      <p>开启后，${bridge?'菜单栏应用运行时，每天首次切回 ChatGPT、Codex 或打开卡片':'每天首次打开或回到这个页面'}会检查一次 OpenAI 官方更新。新功能从发布次日起优先展示，保留 7 天。</p>
      <label class="yj-option"><input type="checkbox" ${info.enabled?'checked':''}>自动检查官方新功能</label>
      <small role="status">${sync}</small>
      <p>此开关只请求公开更新流，不上传对话。不调用模型，也不往聊天发消息。未整理的更新只展示官方摘要和原文链接。</p>
      ${bridge?'<p><b>更新应用</b>　右键菜单栏的「一技」，可检查软件更新、设置自动检查和登录时启动。</p>':
        '<p><a class="yj-details" href="https://github.com/wangliguo123321/agent-discovery/releases/latest" target="_blank" rel="noopener noreferrer">获取 Mac 菜单栏应用 ↗</a><br>适用于 Apple 芯片、macOS 13 及以上。v0.10 需要手动升级一次，也可以在网站「开始使用」交给助手安装。自 v0.11 起，开启自动检查后可在更新提示里点安装。应用未经 Apple 公证，如被拦截可继续用网页版。</p>'}
      <p>没有新消息就从手册里挑一招。跳过的卡片会在这里隐藏。</p>
      ${button('reset','恢复已跳过的内容')}${bridge?button('quit','退出一技之长'):''}`
    }else if(!g){
      body=`<h2>已经看完啦</h2><p>有新内容时再来看。</p>${button('reset','恢复已跳过的内容')}`
    }else{
      const headline=sky?'找不到按钮？让它指给你看':g.title
      const tag=g.news?'官方速览':sky?'Skydive':'Codex'
      const source=`<a href="${esc(g.source)}" target="_blank" rel="noreferrer noopener" data-day="source">官方${g.news?'原文':'说明'} ↗</a>`
      body=`<div class="yj-kicker"><strong>${tag}</strong>${g.date?`<span>${g.date.slice(5).replace('-',' 月 ')} 日发布</span>`:'<span>每日一技</span>'}</div>
        <h2>${esc(headline)}</h2>
        ${lesson?guide(g):sky?
          `<p>在 Mac 版 ChatGPT 左下角头像旁打开 Skydive。可以打字，也可以边说边让它改。</p>
          ${board(step)}${button('lesson','实际怎么用？查看权限和入口　›','yj-details')}`:
          `<p>${esc(g.summary)}</p>${g.news?
            '<p>这条更新还没有中文教程。点击官方原文，确认你的设备和账号能否使用。</p>':
            `<div class="yj-entry">${esc(g.command)}</div>${button('lesson','查看步骤和例子　→','yj-primary')}`}`}
        <div class="yj-foot">${source}${button('skip',sky?'没有入口，换一招':'跳过这条')}${button('read',info.read?'已读 ✓':'标为已读')}</div>`
    }
    root.innerHTML=`<div class="yj-box">${header}<div class="yj-body">${body}
       ${info.volatile?'<small>无法保存偏好，仅本次有效。</small>':''}
       ${!settings&&(info.failed||info.busy)?`<small role="status">${sync}</small>`:''}</div></div>`
  }
  root.onchange=e=>{if(e.target.matches('input[type=checkbox]'))daily.configure(e.target.checked)}
  root.onclick=async e=>{
    const b=e.target.closest('[data-day]')
    if(!b)return
    const act=b.dataset.day
    switch(act){
      case 'settings':mode='settings';paint(daily.current);break
      case 'back':mode='card';paint(daily.current);break
      case 'quit':bridge?.postMessage('quit');break
      case 'close':close();break
      case 'source':setTimeout(()=>daily.touch(),0);return
      case 'read':daily.touch();break
      case 'lesson':mode='lesson';daily.touch();break
      case 'demo':step=(step+1)%3;daily.touch();break
      case 'reset':mode='card';daily.restore();break
      case 'skip':daily.touch(true);break
      case 'copy':
        try{
          const copy=daily.current.example
          if(bridge)bridge.postMessage({copy})
          else await navigator.clipboard.writeText(copy)
          b.textContent='已复制，粘贴前先核对'
        }catch{b.textContent='请选中上方例句复制'}
        return
    }
    if(['back','lesson','settings','skip','reset'].includes(act))root.scrollTop=0
    if(act==='demo')root.querySelector('[data-day=demo]')?.focus({preventScroll:true})
  }
  return daily
}
