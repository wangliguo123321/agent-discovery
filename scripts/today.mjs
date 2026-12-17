import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {buildSync} from 'esbuild'
import {catalog} from '../src/catalog.mjs'
const read=file=>readFileSync(file,'utf8')
const json=k=>JSON.parse(read('content/'+k+'.json'))
const {codex}=catalog({codex:json('codex'),antigravity:json('antigravity')},json('channel-v2'))
const script=buildSync({entryPoints:['src/today-preview.mjs'],minify:true,bundle:true,write:false,target:'es2021',platform:'browser'}).outputFiles[0].text
mkdirSync('artifacts/today',{recursive:true})
writeFileSync('artifacts/today/today.html',`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
<title>每日一技 · 一技之长</title><style>
body{background:#fffefa;margin:0}main{max-height:100dvh;overflow:auto}
@media(min-width:520px){body{background:#f6f5ef;display:grid;min-height:100dvh;place-items:center}main{width:402px;max-height:94dvh;box-shadow:0 10px 50px #51351d14;border:1px solid #e8e5dd;border-radius:21px}}
${read('src/today.css')}</style></head>
<body><main></main><script type="application/json" id="guides">${JSON.stringify(codex).replaceAll('<','\\u003c')}</script><script>${script}</script></body></html>`)
