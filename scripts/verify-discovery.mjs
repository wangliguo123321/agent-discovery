// Optional local smoke test. Only list skills, never start a turn or reuse login data.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {copyFileSync,mkdirSync,mkdtempSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'

const source=fileURLToPath(new URL('..',import.meta.url))
const root=realpathSync(mkdtempSync('/tmp/yiji-probe-'))
const project=join(root,'first'), other=join(root,'second'), home=join(root,'home')
const skill='.agents/skills/yiji'
const env={PATH:process.env.PATH,HOME:home,CODEX_HOME:join(home,'.codex'),TMPDIR:join(root,'tmp')}

async function list(cwd) {
  const proc=spawn('codex',['app-server','--listen','stdio://'],{cwd,env,stdio:['pipe','pipe','ignore']})
  // Ignore unrelated notifications and avoid echoing skill metadata, config or account details.
  const done=new Promise(resolve=>{
    proc.once('error',()=>resolve(false))
    proc.once('close',code=>resolve(code===0))
  })
  const timer=setTimeout(()=>proc.kill('SIGKILL'),15000)
  const send=message=>proc.stdin.write(JSON.stringify(message)+'\n')
  proc.stdin.on('error',()=>{})
  const lines=createInterface({input:proc.stdout})
  let entries
  try{
    send({id:1,method:'initialize',params:{clientInfo:{name:'yiji_probe',version:'1.0.0'}}})
    for await(const line of lines){
      const msg=JSON.parse(line)
      if(msg.id===1){
        assert.ok(msg.result?.codexHome===env.CODEX_HOME,'Codex 未确认使用隔离目录，停止检查。')
        send({method:'initialized'})
        send({id:2,method:'skills/list',params:{cwds:[cwd],forceReload:true}})
      }else if(msg.id===2){
        const entry=msg.result?.data?.find(row=>row.cwd===cwd)
        assert.ok(Array.isArray(entry?.skills),'Codex 未返回当前项目的技能列表。')
        assert.ok(!entry.errors?.length,'Codex 报告技能扫描失败。')
        entries=entry.skills.filter(s=>s.name==='yiji')
          .map(({scope,path,enabled})=>({scope,path,enabled}))
        proc.stdin.end()
      }
    }
    assert.ok(await done && entries,'请核对本机 Codex CLI 是否支持 app-server 和 skills/list。')
    return entries
  }finally{
    if(proc.exitCode===null)proc.kill()
    await done
    clearTimeout(timer)
  }
}

try {
  // A downloaded project and a colleague's everyday folder need no Git metadata.
  for(const dir of [project,other,env.CODEX_HOME,env.TMPDIR])mkdirSync(dir,{recursive:true})
  writeFileSync(join(env.CODEX_HOME,'config.toml'),'cli_auth_credentials_store = "file"\ncheck_for_update_on_startup = false\n[analytics]\nenabled = false\n')
  for(const file of ['scripts/setup-yiji.sh',...['SKILL.md','references/codex.md','references/antigravity.md'].map(f=>join(skill,f))]){
    mkdirSync(dirname(join(project,file)),{recursive:true})
    copyFileSync(join(source,file),join(project,file))
  }
  assert.deepEqual(await list(project),[{scope:'repo',path:join(project,skill,'SKILL.md'),enabled:true}])
  assert.deepEqual(await list(other),[])
  console.log('项目技能已识别且启用，独立项目在安装前未发现 yiji。')
  for(const args of [[],['--check']])
    execFileSync('/bin/sh',['scripts/setup-yiji.sh','codex',...args],{cwd:project,env,stdio:'pipe',timeout:10000})
  assert.deepEqual(await list(other),[{scope:'user',path:join(home,skill,'SKILL.md'),enabled:true}])
  console.log('安装后，独立项目已识别并启用用户技能 yiji。未发起模型调用。')
} finally {
  rmSync(root,{recursive:true,force:true})
}
