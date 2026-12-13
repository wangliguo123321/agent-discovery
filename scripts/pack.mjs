import {packHandoff} from './handoff.mjs'
import {readFileSync, writeFileSync, copyFileSync, mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {allCards,catalog} from '../src/catalog.mjs'
import {parseFeed, verify} from '../src/core.mjs'
const json = f=>JSON.parse(readFileSync(f,'utf8'))
const {name,version}=json('package.json')
const base=Object.fromEntries(['codex','antigravity'].map(k=>[k,json('content/'+k+'.json')]))
const issue=json('content/channel-v2.json')
const groups=catalog(base,issue)
const known=allCards(base,issue)
const ids=verify(groups)
const news=json('content/updates.json')
for(const m of parseFeed(news)) if(m.guide&&!known.has(m.guide))throw Error('消息指向未知条目')
parseFeed(json('content/example.json'),true)
const files = {'plugins.md':'docs/plugins.md','example.json':'content/example.json',
  'feed.json':'content/updates.json','codex-mac.zip':'release/codex-mac.zip','antigravity-mac.zip':'release/antigravity-mac.zip'}
for(const [file,from] of Object.entries(files))copyFileSync(from,'dist/'+file)
const llms=['# 一技之长','', '> 中文用法索引，示例仅用于说明。按需查看对应官方原文。','']
for(const [k,entries] of Object.entries(groups)){
  llms.push('## '+k,'')
  for(const g of entries)llms.push(`- [${g.title}](${g.source}) · ${g.command}　${g.summary}`)
  llms.push('')
}
writeFileSync('dist/llms.txt',llms.join('\n'))
packHandoff('dist')
const list=['index.html',...Object.keys(files),'llms.txt','START.md','yiji-mac.zip']
const html=readFileSync('dist/index.html','utf8')
const bundle=Object.fromEntries(list.slice(1).map(f=>[f,readFileSync('dist/'+f,'base64')]))
const block='<script id="offlineFiles" type="application/json">'+JSON.stringify(bundle)+'</script>'
if(!html.includes('</body>')||html.includes('id="offlineFiles"'))throw Error('请先重新构建静态页面')
writeFileSync('dist/index.html',html.replace('</body>',block+'</body>'))
writeFileSync('dist/SHA256SUMS' ,list.map(f=>createHash('sha256').update(readFileSync('dist/'+f)).digest('hex')+'  '+f).join('\n')+'\n')
mkdirSync('release',{recursive:true})
const filename=`${name}-mac-v${version}.zip`
const result=execFileSync('zip',['-X','-q','-',...list,'SHA256SUMS'],{cwd:'dist',maxBuffer:16777216})
writeFileSync('release/'+filename,result)
console.log('手册和双端安装包',filename,ids.size,'条')
