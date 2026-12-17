import {mountToday} from './today-view.mjs'
const bridge=window.webkit?.messageHandlers?.daily
const cards=JSON.parse(document.querySelector('#guides').textContent)
const daily=mountToday({root:document.querySelector('main'),guides:()=>cards,bridge})
if(bridge){
  window.enableContentUpdates=()=>{daily.configure(true)}
  window.contentUpdateStatus=()=>daily.status()
}
window.receiveDaily=daily.receive
window.dailyOpened=daily.open
daily.open()
if(!bridge)document.addEventListener('visibilitychange',()=>{if(!document.hidden)daily.open()})
