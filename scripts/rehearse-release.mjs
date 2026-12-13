// Exercise the Pages gate against this build in an isolated directory. No network.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {appendFileSync, cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'

const {version}=JSON.parse(readFileSync('package.json','utf8'))
const repo=process.env.AGENT_DISCOVERY_REPOSITORY
const tag='v'+version
const url='https://github.com/'+repo+'/releases'
const tmp=mkdtempSync(join(tmpdir(),'discovery-release-'))
const run=(overrides={})=>execFileSync(process.execPath,[resolve('scripts/release.mjs'),'--published'],{
  cwd:tmp, env:{...process.env,...overrides},stdio:'pipe'
})
const rejected=(env,reason)=>assert.throws(()=>run(env),error=>error.status>0 && error.stderr.toString().includes(reason))
try{
  for(const path of ['package.json','package-lock.json','releases/'+version+'.md','release/github'])
    cpSync(path,join(tmp,path),{recursive:true})
  const dir=join(tmp,'release/github')
  const assets=readdirSync(dir).map(name=>{
    const bytes=readFileSync(join(dir,name))
    return {name,state:'uploaded',size:bytes.length,digest:'sha256:'+createHash('sha256').update(bytes).digest('hex'),
      browser_download_url:`${url}/download/${tag}/${name}`}
  })
  writeFileSync(join(tmp,'release/latest.json'),JSON.stringify({
    tag_name:tag,html_url:url+'/tag/'+tag,draft:false,prerelease:false,published_at:new Date().toISOString(),assets
  }))
  run()
  assert.deepEqual(readFileSync(join(tmp,'dist/index.html')),readFileSync('dist/index.html'))
  rejected({GITHUB_REF_NAME:tag+'-wrong'},'标签与项目版本不一致')
  rejected({GITHUB_REF_TYPE:'branch'},'部署时必须选择已发布标签')
  appendFileSync(join(dir,'codex-mac.zip'),'tampered')
  rejected({},'codex-mac.zip 与正式附件摘要不符')
  console.log('发布演练通过。校验正常包，拒绝错误标签、分支和损坏的下载包。')
}finally{
  rmSync(tmp,{recursive:true,force:true})
}
