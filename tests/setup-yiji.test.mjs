import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync,
  rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const files = ['SKILL.md', 'references/codex.md', 'references/antigravity.md']
const toolRoots = { codex: '.agents/skills', antigravity: '.gemini/config/skills' }

function fixture(t) {
  const tmp = mkdtempSync(join(tmpdir(), '一技 安装 '))
  t.after(() => rmSync(tmp, {recursive:true, force:true}))
  const project = join(tmp, '项目 (副本)')
  const home = join(tmp, '测试 HOME')
  const script = join(project, 'scripts/setup-yiji.sh')
  const source = join(project, '.agents/skills/yiji')
  mkdirSync(home)
  mkdirSync(join(project, 'scripts'), {recursive:true})
  copyFileSync(new URL('../scripts/setup-yiji.sh', import.meta.url), script)
  mkdirSync(join(source, 'references'), {recursive:true})
  for (const file of files) writeFileSync(join(source, file),
    file === 'SKILL.md' ? '---\nname: yiji\ndescription: 测试\n---\n# 一技之长\n' : '# '+file+'\n')
  writeFileSync(join(source, 'unrelated.sh'), 'exit 1')
  const options = {cwd:tmp, env:{HOME:home}, encoding:'utf8'}
  const run = (...args) => spawnSync('/bin/sh', [script,...args], options)
  const dest = tool => join(home, toolRoots[tool], 'yiji')
  return {tmp, project, home, script, source, options, run, dest}
}

function okay(res) {
  assert.equal(res.status, 0, res.stderr)
  assert.match(res.stdout,/尚未验证客户端加载/)
}

for (const tool of Object.keys(toolRoots)) {
  test(tool+' installs three text files only and checks idempotently', t=>{
    const {home,source,run,dest} = fixture(t)
    const path = dest(tool)
    assert.equal(run(tool,'--check').status, 1)
    assert.deepEqual(readdirSync(home), [])
    okay(run(tool))
    assert.deepEqual(readdirSync(home), [toolRoots[tool].split('/')[0]])
    assert.deepEqual(readdirSync(join(path,'..')), ['yiji'])
    assert.deepEqual(readdirSync(path).sort(), ['SKILL.md', 'references'])
    assert.deepEqual(readdirSync(join(path,'references')).sort(), ['antigravity.md','codex.md'])
    const snapshot = () => files.map(file=>{
      const location = join(path,file)
      assert.deepEqual(readFileSync(location),readFileSync(join(source,file)))
      return statSync(location).ino
    })
    const before = snapshot()
    okay(run(tool,'--check'))
    okay(run(tool))
    assert.deepEqual(snapshot(),before)
    writeFileSync(join(path, files[1]), '用户改过的内容')
    assert.equal(run(tool,'--check').status,1)
    assert.equal(run(tool).status,1)
    assert.equal(readFileSync(join(path,files[1]),'utf8'),'用户改过的内容')
  })
}

test('lightweight installation gains references only when the skill matches', t=>{
  const {run,dest,source} = fixture(t)
  const path = dest('codex')
  const skill = join(path,'SKILL.md')
  mkdirSync(path,{recursive:true})
  writeFileSync(skill,'用户已有的技能')
  assert.equal(run('codex').status,1)
  assert.equal(readFileSync(skill,'utf8'),'用户已有的技能')
  copyFileSync(join(source,'SKILL.md'),skill)
  const inode = statSync(skill).ino
  assert.equal(run('codex','--check').status,1)
  assert.deepEqual(readdirSync(path),['SKILL.md'])
  okay(run('codex'))
  assert.equal(statSync(skill).ino,inode)
  okay(run('codex','--check'))
})

test('bad arguments, invalid homes, missing files and linked sources leave no installation', t=>{
  const {tmp,home,source,run,script,options} = fixture(t)
  for (const args of [[],['other'],['codex',''],['codex','--force'],['antigravity','--check','extra']])
    assert.equal(run(...args).status,2)
  for (const HOME of ['', 'relative', home+'/../测试 HOME', join(tmp,'not-created')])
    assert.equal(spawnSync('/bin/sh',[script,'codex'],{...options,env:{HOME}}).status,1)
  const file = join(source,files[2])
  renameSync(file,join(tmp,'original'))
  assert.equal(run('codex').status,1)
  writeFileSync(file, Buffer.from([65,0,66]))
  assert.equal(run('codex').status,1)
  renameSync(file,join(tmp,'binary'))
  symlinkSync(join(tmp,'original'),file)
  assert.equal(run('codex').status,1)
  assert.deepEqual(readdirSync(home), [])
})

test('linked skill roots, dangling links and linked files are never followed', t=>{
  const {tmp,home,run,dest} = fixture(t)
  const foreign = join(tmp,'outside')
  mkdirSync(foreign)
  symlinkSync(foreign,join(home,'.agents'))
  assert.equal(run('codex').status,1)
  assert.deepEqual(readdirSync(foreign),[])
  const path = dest('antigravity')
  mkdirSync(join(path,'..'),{recursive:true})
  symlinkSync(join(tmp,'broken'),path)
  assert.equal(run('antigravity').status,1)
  renameSync(path,join(tmp,'dangling-link'))
  okay(run('antigravity'))
  const file = join(path,files[0])
  renameSync(file,join(foreign,'same'))
  symlinkSync(join(foreign,'same'),file)
  assert.equal(run('antigravity','--check').status,1)
  assert.equal(run('antigravity').status,1)
  assert.deepEqual(readdirSync(foreign),['same'])
})

test('concurrent requests cannot nest or partially install the same skill', async t=>{
  const {options,script,dest,run} = fixture(t)
  const jobs = Array.from({length:4},()=>once(spawn('/bin/sh',[script,'codex'],options),'close'))
  for (const [status] of await Promise.all(jobs)) assert.equal(status,0)
  okay(run('codex','--check'))
  assert.deepEqual(readdirSync(join(dest('codex'),'..')),['yiji'])
  assert.deepEqual(readdirSync(dest('codex')).sort(),['SKILL.md','references'])
})
