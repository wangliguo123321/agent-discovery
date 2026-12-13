import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {inspectRelease, packages, validRepo} from '../src/release.mjs'

const json = path=>JSON.parse(readFileSync(path,'utf8'))
const {version}=json('package.json')
const tag='v'+version
const files=packages(version)
const [mac,codex,antigravity]=files
const folder='release/github'
const repo=process.env.AGENT_DISCOVERY_REPOSITORY||''
const fromTag=process.env.GITHUB_REF_TYPE==='tag'
const pageMode=process.argv[2]==='--published'
if(pageMode)assert.ok(fromTag,'部署时必须选择已发布标签')
if(repo)assert.ok(validRepo(repo),'无效的 GitHub 仓库')
if(fromTag||pageMode){
  assert.equal(process.env.GITHUB_REF_NAME,tag,'标签与项目版本不一致')
  assert.ok(repo && repo===process.env.GITHUB_REPOSITORY,'正式包必须绑定当前 GitHub 仓库')
}
const lock=json('package-lock.json')
assert.equal(lock.version,version)
assert.equal(lock.packages[''].version,version)
const notes=readFileSync(`releases/${version}.md`,'utf8')
assert.ok(notes.startsWith('# 一技之长 '+tag+'\n'),'请登记当前版本的发布说明')
for(const field of ['谁需要更新','变化和修复','权限与数据','升级与验证','回退']){
  const value=notes.split('## '+field+'\n')[1]?.split('\n## ')[0].trim()
  assert.ok(value && !/TODO|待填写/i.test(value),'缺失发布说明 '+field)
}
const digest=b=>createHash('sha256').update(b).digest('hex')
const sums=parts=>Object.entries(parts).map(([name,b])=>digest(b)+'  '+name+'\n').join('')
const packDir=pageMode?folder:'release'
const packagesByName=Object.fromEntries(files.map(name=>[name,readFileSync(packDir+'/'+name)]))
const checksums=sums(packagesByName)
const unzip=(zip,...args)=>execFileSync('unzip',args.map(arg=>arg==='ZIP'?packDir+'/'+zip:arg),{maxBuffer:16*1024*1024})
const entry=(zip,path)=>unzip(zip,'-p','ZIP',path)
if(pageMode){
  const live=inspectRelease(repo,json('release/latest.json'))
  assert.equal(live.version,version,'仅允许部署当前正式 Latest')
  for(const name of [...files,'SHA256SUMS'])assert.equal(digest(readFileSync(folder+'/'+name)),live.digests[name],name+' 与正式附件摘要不符')
  assert.equal(readFileSync(folder+'/SHA256SUMS','utf8'),checksums)
}
const siteNames=['index.html','plugins.md','example.json','feed.json',codex,antigravity,'llms.txt','START.md','yiji-mac.zip']
assert.deepEqual(unzip(mac,'-Z1','ZIP').toString().trim().split('\n').sort(),[...siteNames,'SHA256SUMS'].sort())
const site=Object.fromEntries(siteNames.map(name=>[name,entry(mac,name)]))
site.SHA256SUMS=entry(mac,'SHA256SUMS')
assert.equal(site.SHA256SUMS.toString(),sums(Object.fromEntries(siteNames.map(n=>[n,site[n]]))),'合集内校验失败')
for(const [name,paths] of [
  [codex,['codex/plugins/agent-discovery/plugin.json','codex/plugins/agent-discovery/.codex-plugin/plugin.json']],
  [antigravity,['agent-discovery/plugin.json']]
]){
  assert.ok(site[name].equals(packagesByName[name]),'手册与独立插件不一致 '+name)
  for(const path of paths){
    const manifest=JSON.parse(entry(name,path))
    assert.equal(manifest.version,version)
    assert.equal(manifest.name,'agent-discovery')
  }
}
const html=site['index.html'].toString()
const block=id=>JSON.parse(html.match(new RegExp('<script[^>]*id="'+id+'"[^>]*>([^<]+)</script>'))?.[1]||'null')
const seed=block('seed')
assert.equal(seed?.version,version,'手册版本错误')
assert.equal(seed.repository,repo,'手册更新源与目标不一致')
const embedded=block('offlineFiles')
for(const file of siteNames.slice(1))assert.ok(Buffer.from(embedded[file],'base64').equals(site[file]),'离线附件不一致 '+file)
if(pageMode){
  mkdirSync('dist',{recursive:true})
  for(const [name,bytes] of Object.entries(site))writeFileSync('dist/'+name,bytes)
  console.log('已从正式发布包校验、提取待部署的静态网页')
}else{
  for(const [name,bytes] of Object.entries(site))assert.ok(readFileSync('dist/'+name).equals(bytes),'当前构建与合集不符 '+name)
  if(existsSync(folder))for(const name of readdirSync(folder))assert.ok([...files,'SHA256SUMS'].includes(name),'发布目录包含旧版或未知文件，请另存后使用干净构建目录')
  mkdirSync(folder,{recursive:true})
  for(const name of files)writeFileSync(folder+'/'+name,packagesByName[name])
  writeFileSync(folder+'/SHA256SUMS',checksums)
  console.log(tag,repo||'本地未绑定仓库', '校验通过。仅生成候选附件，未发布。')
}
