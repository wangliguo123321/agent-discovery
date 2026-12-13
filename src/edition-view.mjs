import {availability,clients,range,stateLabels} from './lifecycle.mjs'
import {allCards} from './catalog.mjs'

export function editionView(base,channel,versions,visible,esc){
  const all=allCards(base,channel)
  const rules=new Map(channel.lifecycle.map(r=>[r.id,r]))
  const hidden=[...rules.keys()].filter(id=>!visible.has(id))
  function note(id){
    const r=rules.get(id)
    if(!r)return ''
    const mode=availability(r,versions)
    const to=visible.get(r.replacement)
    const hint=mode==='older'?clients[r.client]+' · '+versions[r.client]:range(r)
    return `<div class="compat"><b>${stateLabels[mode]} · ${esc(hint)}</b>
      <p>${esc(r.reason)}</p><a class="textlink" target="_blank" rel="noreferrer noopener" href="${esc(r.source)}">官方依据 ↗</a>
      ${to?`<a class="textlink" href="#guide/${to.id}">改用「${esc(to.title)}」 →</a>`:''}</div>`
  }
  function settings(){
    const attached=Object.keys(versions).length
    const modified=channel.lifecycle.filter(r=>r.reviewed===channel.published)
    return `<section class="version-box editions" aria-label="适用版本">
      <div class="version-row"><b>我的工具版本</b><span>${visible.size} 条适用 · ${hidden.length} 条已隐藏</span></div>
      <p>留空按最新版本推荐。只保存在本浏览器，不读取电脑或修改插件。</p>
      <form id="tool-versions"><div class="edition-fields">
      ${Object.entries(clients).filter(([k])=>channel.lifecycle.some(r=>r.client===k)||versions[k]).map(([k,n])=>
        `<label>${n}<input aria-label="${n} 版本" name="${k}" placeholder="最新版本" maxlength="30" autocomplete="off" value="${esc(versions[k]||'')}"></label>`).join('')}
      <button class="black" type="submit">应用版本</button>${attached?'<button type="button" data-content="latest" class="light">重置</button>':''}
      </div><span role="status" id="version-feedback"></span></form>
      ${hidden.length?`<details open><summary>当前不推荐 · ${hidden.length}</summary>${hidden.map(id=>
        `<div class="review-line"><a href="#guide/${id}">${esc(all.get(id).title)} ↗</a> <span>${stateLabels[availability(rules.get(id),versions)]}</span></div>`).join('')}</details>`:''}
      ${modified.length?`<details><summary>本期复核记录 · ${modified.length}</summary>${modified.map(r=>
        `<div class="review-line"><a href="#guide/${r.id}">${esc(all.get(r.id).title)} ↗</a><p>${esc(r.reason)}</p></div>`).join('')}</details>`:''}
      </section>`
  }
  return {note,settings,hidden,all}
}
