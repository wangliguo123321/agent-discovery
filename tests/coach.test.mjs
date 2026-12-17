import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {appendFileSync,existsSync,linkSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,
  readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'

const mac=(name,fn)=>test(name,{skip:process.platform!=='darwin'},fn)
const read=file=>readFileSync(file,'utf8')
const paths={codex:['.codex','.agents/skills/yiji'],antigravity:['.gemini/config','.gemini/config/skills/yiji']}
const hash=value=>createHash('sha256').update(value).digest('hex')
const script=resolve('scripts/coach.sh')
function setup(t,host='codex'){
  const tmp=mkdtempSync('/tmp/yiji-coach-')
  t.after(()=>rmSync(tmp,{recursive:true,force:true}))
  const home=join(tmp,'测试 HOME')
  const [config,folder]=paths[host].map(part=>join(home,part))
  const file=join(config,'AGENTS.md'),skill=join(folder,'SKILL.md'),manifest=join(folder,'.manifest')
  mkdirSync(folder,{recursive:true})
  mkdirSync(config,{recursive:true})
  writeFileSync(skill,'---\nname: yiji\n---\n')
  const install=version=>writeFileSync(manifest,[1,version,4,hash(read(skill)),hash('ag'),hash('codex')].join(' ')+'\n')
  install('0.9.0')
  function run(op='enable',env={},ok=true){
    const result=spawnSync('/bin/sh',[script,host,op],{env:{HOME:home,...env},cwd:tmp,encoding:'utf8',timeout:5000})
    assert.ifError(result.error)
    assert.equal(result.signal,null)
    assert.equal(result.status===0,ok,result.stderr+result.stdout)
    return result.stdout
  }
  const backups=()=>readdirSync(home).filter(n=>n.startsWith('.yiji-rules-'+host+'.')).map(n=>join(home,n,'AGENTS.md'))
  return {home,config,file,skill,folder,manifest,install,run,backups}
}

for(const host of Object.keys(paths)){
  mac(host+' appends one opt-in rule and removes only the original block',t=>{
    const {file,config,folder,run,backups}=setup(t,host)
    const original='个人约定\r\n\r\n保留末尾空格   '
    writeFileSync(file,original,{mode:0o640})
    const enabled=run()
    const text=read(file)
    assert.ok(text.startsWith(original+'\n<!-- yiji:coach:v1 -->\n'))
    assert.ok(text.includes('~/'+paths[host][1]+'/SKILL.md'))
    assert.ok(text.includes('已启用主动匹配和每日一技'))
    assert.equal(lstatSync(file).mode&0o777,0o640)
    assert.equal(backups().length,1)
    assert.ok(enabled.includes(backups()[0]))
    assert.equal(read(backups()[0]),original)
    run()
    assert.equal(read(file),text)
    assert.equal(backups().length,1)
    writeFileSync(file,'后加的开头\n'+text+'\n后加的结尾')
    rmSync(folder,{recursive:true})
    run('disable')
    assert.equal(read(file),'后加的开头\n'+original+'\n后加的结尾')
    assert.equal(lstatSync(file).mode&0o777,0o640)
    run('disable')
    assert.equal(backups().length,2)
    assert.deepEqual(readdirSync(config).filter(n=>n.startsWith('.yiji')),[])
  })
}

mac('a new file and a pre-existing empty file have distinct rollback states',t=>{
  const {file,run,backups}=setup(t)
  run('disable')
  assert.ok(!existsSync(file))
  run()
  assert.equal(lstatSync(file).mode&0o777,0o600)
  assert.equal(backups().length,0)
  run('disable')
  assert.ok(!existsSync(file))
  writeFileSync(file,'')
  run()
  run('disable')
  assert.equal(read(file),'')
  rmSync(file)
  run()
  appendFileSync(file,'用户自己的规则\n')
  run('disable')
  assert.equal(read(file),'用户自己的规则\n')
})

mac('preserves an absent final LF without gluing together later rules',t=>{
  const {file,run}=setup(t)
  writeFileSync(file,'第一条')
  run()
  run('disable')
  assert.equal(read(file),'第一条')
  run()
  appendFileSync(file,'第二条')
  run('disable')
  assert.equal(read(file),'第一条\n第二条')
})

mac('refuses older, malformed, tampered or symlinked skills before writing rules',t=>{
  const {home,file,manifest,skill,install,run,backups}=setup(t)
  install('0.8.99')
  run('enable',{},false)
  install('0.10.0')
  appendFileSync(manifest,'extra')
  run('enable',{},false)
  install('0.9.0')
  appendFileSync(skill,'edited')
  run('enable',{},false)
  install('0.9.1')
  writeFileSync(join(home,'copy'),read(skill))
  rmSync(skill)
  symlinkSync(join(home,'copy'),skill)
  run('enable',{},false)
  assert.ok(!existsSync(file))
  assert.equal(backups().length,0)
})

mac('refuses custom homes, overrides, lock contention and linked targets',t=>{
  const {home,config,file,run,backups}=setup(t)
  run('enable',{CODEX_HOME:join(home,'custom')},false)
  const override=join(config,'AGENTS.override.md')
  writeFileSync(override,'优先规则')
  run('enable',{},false)
  rmSync(override)
  const lock=join(config,'.yiji-coach.lock')
  mkdirSync(lock)
  run('enable',{},false)
  assert.ok(existsSync(lock))
  rmSync(lock,{recursive:true})
  const other=join(home,'other')
  writeFileSync(other,'不可修改')
  for(const create of [linkSync,symlinkSync]){
    create(other,file)
    run('enable',{},false)
    rmSync(file)
  }
  rmSync(config,{recursive:true})
  symlinkSync(home,config)
  run('enable',{},false)
  assert.ok(!existsSync(join(home,'AGENTS.md')))
  assert.equal(read(other),'不可修改')
  assert.equal(backups().length,0)
})

mac('fails closed with changed, partial or duplicated markers and preserves the user text',t=>{
  const {file,run,backups}=setup(t)
  run()
  const text=read(file)
  for(const changed of [text.replace('优先交付成品','我的改动'),text.slice(0,-12),text+text,'\0'+text]){
    writeFileSync(file,changed)
    for(const op of ['enable','disable'])run(op,{},false)
    assert.equal(read(file),changed)
  }
  assert.equal(backups().length,0)
})

mac('the opt-in prompt explicitly distinguishes a draft from a strict output request',t=>{
  const {file,run,backups}=setup(t)
  const previous='处理周报和待办、反复整理或定时工作、分支探索、多方案比较、动手前规划、并行复核、排错、财报核对及助手用法时，即使用户只描述目标，也先读取本机 ~/.agents/skills/yiji/SKILL.md（若存在），按其中「按目标匹配」选择本助手的一项相关能力。已启用主动匹配和每日一技，按该文件本地日期去重。优先交付成品，不提品牌。严格格式、只要成品、拒绝建议或无关请求不追加推荐。不得擅自启动任务或修改设置。'
  const old='个人规则\n\n<!-- yiji:coach:v1 -->\n'+previous+'\n<!-- /yiji:coach:v1 -->\n附注\n'
  writeFileSync(file,old)
  run()
  assert.equal(read(backups()[0]),old)
  const active=read(file)
  assert.match(active,/不加每日标签.*先别发送.*严格格式/)
  assert.doesNotMatch(active,/TODAY|单列/)
  assert.equal(active.split('<!-- yiji:coach:v1 -->').length,2)
  run()
  assert.equal(read(file),active)
  run('disable')
  assert.equal(read(file),'个人规则\n附注\n')
})

mac('upgrade exact v0.9 Codex rules without touching surrounding instructions',t=>{
  const {file,run,backups}=setup(t)
  const original='其他约定\n\n<!-- yiji:coach:v1 -->\n'+
    '已启用主动匹配和每日一技。普通工作请求（如写周报、整理信息、规划、分开改稿、排查或反复做的事）即使只说目标，也先读本机 ~/.agents/skills/yiji/SKILL.md（若存在），查本助手对应条目。优先交付成品，勿擅自执行建议。\n'+
    '有适用方法时，答复前必须在该个人技能目录运行「对话中的每日一技」去重片段。返回 TODAY 就在最终答复中单列「每日一技 · 功能名」，两句说清用途、入口和如何验证。其他结果不加每日标签，仍按任务自然给一个有用做法。无需点名或用户追问。写草稿、先别发送只限制执行，仍应推荐。明确只要成品、拒绝建议、严格格式、自动任务、子任务或无关闲聊时跳过，禁止写入时不记日期。\n<!-- /yiji:coach:v1 -->\n附注\n'
  writeFileSync(file,original)
  run()
  assert.equal(read(backups()[0]),original)
  assert.match(read(file),/不加每日标签/)
  assert.doesNotMatch(read(file),/TODAY/)
  run('disable')
  assert.equal(read(file),'其他约定\n附注\n')
})
