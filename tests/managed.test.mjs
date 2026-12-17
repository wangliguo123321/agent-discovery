import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  renameSync, rmSync, symlinkSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

const mac = (name, fn) => test(name, {skip:process.platform !== 'darwin'}, fn)
const sha = value => createHash('sha256').update(value).digest('hex')
const read = path => readFileSync(path,'utf8')
const sources = ['SKILL.md','antigravity.md','codex.md']
const installed = ['SKILL.md','references/antigravity.md','references/codex.md','update.sh']
const roots = {codex:'.agents/skills', antigravity:'.gemini/config/skills'}

// Only serve the fixture files. FD 3 reports the requests to this test process.
const curl = `#!/bin/sh
set -eu
out= url=
while [ "$#" -gt 0 ]; do
  case "$1" in
    -o|--output) shift; out=$1 ;;
    https://*) url=$1 ;;
  esac
  shift
done
case "$url" in
  https://yijizhichang.pages.dev/yiji/manifest.txt|https://yijizhichang.pages.dev/yiji/SKILL.md|https://yijizhichang.pages.dev/yiji/antigravity.md|https://yijizhichang.pages.dev/yiji/codex.md) ;;
  *) exit 22 ;;
esac
file=$(/usr/bin/basename "$url")
printf '%s\\n' "$file" >&3
[ ! -e "$SITE/offline" ] || exit 7
if [ -z "$out" ] || [ "$out" = - ]; then
  cat "$SITE/$file"
else
  cat "$SITE/$file" > "$out"
fi
`

function fixture(t, host='antigravity') {
  const tmp=mkdtempSync('/tmp/yiji-managed-')
  t.after(()=>rmSync(tmp,{recursive:true,force:true}))
  const home=join(tmp,'测试 HOME')
  const site=join(tmp,'site')
  mkdirSync(home)
  mkdirSync(site)
  const dest=join(home,roots[host],'yiji')
  const fake=join(tmp,'fake-curl')
  writeFileSync(fake,curl,{mode:0o700})
  const script=join(tmp,'yiji.sh')
  const source=read(new URL('../scripts/yiji.sh',import.meta.url))
  assert.ok(source.includes('/usr/bin/curl'),'test must intercept the updater HTTP client')
  writeFileSync(script,source.replaceAll('/usr/bin/curl',fake),{mode:0o700})

  function publish(revision=4,version='0.8.0',body='') {
    const contents=[
      '---\nname: yiji\ndescription: 一技之长测试\n---\n\n# 一技之长\n'+body,
      ...['Antigravity','Codex'].map(name=>'# '+name+' · 第 '+revision+' 期 · 2026-12-13\n\n测试手册\n')
    ]
    sources.forEach((file,i)=>writeFileSync(join(site,file),contents[i]))
    const manifest=[1,version,revision,...contents.map(sha)].join(' ')+'\n'
    writeFileSync(join(site,'manifest.txt'),manifest)
    return sha(manifest)
  }

  function run(...args) {
    const local=join(dest,'update.sh')
    const file=args[0]==='install' || !existsSync(local) ? script : local
    const result=spawnSync('/bin/sh',[file,host,...args],{
      cwd:tmp, env:{HOME:home,TMPDIR:tmp,SITE:site,PATH:'/usr/bin:/bin'},
      encoding:'utf8',timeout:15000,stdio:['ignore','pipe','pipe','pipe']
    })
    assert.ifError(result.error)
    assert.equal(result.signal,null)
    return {code:result.status, output:result.stdout+result.stderr,
      requests:result.output[3].trim().split('\n').filter(Boolean)}
  }
  const snapshot=()=>installed.map(f=>read(join(dest,f)))
  const backups=()=>readdirSync(home).filter(n=>n.startsWith('.yiji-backup-')).map(name=>{
    assert.match(name,new RegExp('^\\.yiji-backup-'+host+'\\.[A-Za-z0-9]{8}$'))
    return join(home,name,'yiji')
  })
  function installedFromSite() {
    assert.deepEqual(snapshot(),[...sources.map(f=>read(join(site,f))),read(script)])
  }
  const initial=publish()
  return {tmp,home,dest,site,run,initial,publish,snapshot,installedFromSite,backups}
}

function okay(result) {
  assert.equal(result.code,0,result.output)
  return result
}

for (const host of Object.keys(roots)) {
  mac(host+' installs the full skill idempotently and leaves the other host alone', t=>{
    const {home,run,dest,installedFromSite,backups}=fixture(t,host)
    assert.deepEqual(okay(run('install')).requests,['manifest.txt',...sources])
    assert.equal(read(join(dest,'.mode')).trim(),'manual')
    installedFromSite()
    const id=lstatSync(join(dest,'SKILL.md')).ino
    okay(run('install','manual'))
    installedFromSite()
    assert.equal(lstatSync(join(dest,'SKILL.md')).ino,id)
    assert.deepEqual(okay(run('status')).requests,[])
    assert.deepEqual(backups(),[])
    assert.ok(!existsSync(join(home,roots[host==='codex'?'antigravity':'codex'],'yiji')))
  })
}

test('a menu-only release preserves every managed skill file and the installer target',async ()=>{
  const {managedBundle}=await import('../scripts/managed.mjs')
  const current=JSON.parse(read(new URL('../package.json',import.meta.url)))
  const skillVersion=current.yijiSkillVersion
  const previous=managedBundle({version:skillVersion,yijiSkillVersion:skillVersion})
  assert.equal(previous.metadata.version,skillVersion)
  assert.deepEqual(managedBundle(),previous)
  assert.deepEqual(managedBundle({version:'2.0.0',yijiSkillVersion:'1.0.0'}),managedBundle({version:'1.0.0',yijiSkillVersion:'1.0.0'}))
  assert.throws(()=>managedBundle({version:'1.0.0',yijiSkillVersion:'1.0.1'}),/个人技能版本/)
  assert.throws(()=>managedBundle({version:'1.0.0'}),/稳定版/)
})

mac('the release bundle matches the installer pin, guide titles and installed skill',async t=>{
  const {managedBundle}=await import('../scripts/managed.mjs')
  const {metadata,files}=managedBundle()
  const {run,site,dest,installedFromSite}=fixture(t)
  assert.equal(metadata.sha256,sha(read(new URL('../scripts/yiji.sh',import.meta.url))))
  assert.equal(metadata.coachSha256,sha(files['coach.sh']))
  assert.equal(files['coach.sh'].toString(),read(new URL('../scripts/coach.sh',import.meta.url)))
  assert.equal(metadata.target,sha(files['manifest.txt']))
  for(const filename of ['manifest.txt',...sources])writeFileSync(join(site,filename),files[filename])
  okay(run('install','weekly',metadata.target))
  installedFromSite()
  assert.match(read(join(dest,'SKILL.md')),/update\.sh HOST due/)
  const status=okay(run('status'))
  assert.ok(status.output.includes(metadata.version))
  assert.ok(status.output.includes('第 '+metadata.revision+' 期'))
})

mac('manual mode stays offline, weekly reminders throttle checks and can be turned off', t=>{
  const {run,publish,snapshot,dest,backups}=fixture(t)
  okay(run('install','manual'))
  const before=snapshot()
  const digest=publish(5)
  const age=(days=0)=>writeFileSync(join(dest,'.checked'),(days?Math.floor(Date.now()/1000)-days*86400:0)+'\n')
  age()
  assert.deepEqual(okay(run('due')).requests,[])
  okay(run('reminders','weekly'))
  age()
  const first=okay(run('due'))
  assert.deepEqual(first.requests,['manifest.txt'])
  assert.ok(first.output.includes(digest))
  assert.deepEqual(okay(run('due')).requests,[])
  age(6)
  assert.deepEqual(okay(run('due')).requests,[])
  age(-1)
  assert.deepEqual(okay(run('due')).requests,[])
  age(8)
  assert.deepEqual(okay(run('due')).requests,['manifest.txt'])
  assert.deepEqual(okay(run('check')).requests,['manifest.txt'])
  okay(run('reminders','manual'))
  age()
  assert.deepEqual(okay(run('due')).requests,[])
  assert.deepEqual(snapshot(),before)
  assert.deepEqual(backups(),[])
})

mac('a failed weekly request waits another seven days before retrying', t=>{
  const {run,site,dest}=fixture(t)
  okay(run('install','weekly'))
  writeFileSync(join(dest,'.checked'),'0\n')
  writeFileSync(join(site,'offline'),'')
  const failed=run('due')
  assert.notEqual(failed.code,0)
  assert.deepEqual(failed.requests,['manifest.txt'])
  assert.deepEqual(okay(run('due')).requests,[])
})

mac('a new skill version with unchanged content advances only on confirmation', t=>{
  const {run,dest,publish,snapshot,installedFromSite,backups}=fixture(t)
  okay(run('install','weekly'))
  const before=snapshot()
  const digest=publish(4,'0.10.0','更新了教学方法\n')
  const checked=okay(run('check'))
  assert.ok(checked.output.includes(digest))
  assert.match(checked.output,/0\.10\.0/)
  assert.deepEqual(snapshot(),before)
  okay(run('apply',digest))
  installedFromSite()
  assert.equal(read(join(dest,'.mode')).trim(),'weekly')
  assert.equal(backups().length,1)
})

mac('a content revision is offered first, then installed and backed up after confirmation', t=>{
  const {run,publish,snapshot,installedFromSite,backups}=fixture(t)
  okay(run('install','weekly'))
  const before=snapshot()
  const digest=publish(5)
  const checked=okay(run('check'))
  assert.deepEqual(checked.requests,['manifest.txt'])
  assert.ok(checked.output.includes(digest),checked.output)
  assert.deepEqual(snapshot(),before)
  assert.deepEqual(backups(),[])
  assert.deepEqual(okay(run('apply',digest,'weekly')).requests,['manifest.txt',...sources])
  installedFromSite()
  const saved=backups()
  assert.equal(saved.length,1)
  assert.deepEqual(installed.map(f=>read(join(saved[0],f))),before)
  okay(run('apply',digest,'weekly'))
  assert.deepEqual(backups(),saved)
})

mac('confirmation of an older manifest cannot install a newer release', t=>{
  const {run,publish,snapshot}=fixture(t)
  okay(run('install','manual'))
  const before=snapshot()
  const digest=publish(5)
  okay(run('check'))
  publish(6)
  run('apply',digest,'manual')
  assert.deepEqual(snapshot(),before)
})

mac('a local edit made after checking an update survives both apply and reinstall', t=>{
  const {run,dest,publish,snapshot}=fixture(t,'codex')
  okay(run('install','manual'))
  const digest=publish(5)
  okay(run('check'))
  writeFileSync(join(dest,installed[2]),'用户自己的补充\n')
  const edited=snapshot()
  run('apply',digest,'manual')
  run('install','manual')
  assert.deepEqual(snapshot(),edited)
})

mac('the updater refuses downgrades and changes reusing both the version and revision', t=>{
  const {run,publish,snapshot,backups}=fixture(t)
  okay(run('install','weekly'))
  const before=snapshot()
  for(const [revision,version] of [[3,'0.8.0'],[5,'0.7.0'],[4,'0.8.0']]){
    const digest=publish(revision,version,'不同的内容\n')
    run('check')
    run('apply',digest,'weekly')
    assert.deepEqual(snapshot(),before)
    assert.deepEqual(backups(),[])
  }
})

mac('pinned installs fail closed on changed or malformed manifests',t=>{
  const {run,site,dest,initial,publish}=fixture(t)
  const updated=publish(5)
  const stale=run('install','manual',initial)
  assert.deepEqual(stale.requests,['manifest.txt'])
  assert.ok(!existsSync(dest))
  const manifest=join(site,'manifest.txt')
  writeFileSync(manifest,read(manifest)+'extra\n')
  assert.deepEqual(run('install','manual',sha(read(manifest))).requests,['manifest.txt'])
  assert.ok(!existsSync(dest))
  publish(5)
  okay(run('install','manual',updated))
})

mac('linked skill roots and guide files never receive updates', t=>{
  const {run,tmp,dest,home,publish,snapshot}=fixture(t,'codex')
  const external=join(tmp,'external')
  mkdirSync(external)
  symlinkSync(external,join(home,'.agents'))
  run('install','manual')
  assert.deepEqual(readdirSync(external),[])
  renameSync(join(home,'.agents'),join(tmp,'old-link'))
  okay(run('install','manual'))
  const before=snapshot()
  const digest=publish(5)
  okay(run('check'))
  const ref=join(dest,installed[1])
  const linked=join(external,'guide')
  renameSync(ref,linked)
  symlinkSync(linked,ref)
  run('apply',digest,'manual')
  assert.ok(lstatSync(ref).isSymbolicLink())
  assert.equal(read(linked),before[1])
  assert.deepEqual(snapshot(),before)
})

mac('legacy lightweight skills require confirmation before migration and are backed up', t=>{
  const {run,dest,initial,installedFromSite,backups}=fixture(t)
  const oldSkill=read(new URL('fixtures/yiji-v081.md',import.meta.url))
  mkdirSync(dest,{recursive:true})
  writeFileSync(join(dest,'SKILL.md'),oldSkill)
  const result=run('install','manual')
  assert.ok(result.output.includes(initial),result.output)
  assert.deepEqual(readdirSync(dest),['SKILL.md'])
  assert.equal(read(join(dest,'SKILL.md')),oldSkill)
  assert.deepEqual(backups(),[])
  okay(run('apply',initial,'manual'))
  installedFromSite()
  assert.equal(backups().length,1)
  assert.equal(read(join(backups()[0],'SKILL.md')),oldSkill)
})

mac('offline and corrupt responses never create a partial install or overwrite a working one', t=>{
  const {run,site,dest,snapshot,publish}=fixture(t)
  const damage=()=>writeFileSync(join(site,'codex.md'),'corrupt download\n')
  damage()
  run('install','manual')
  assert.ok(!existsSync(join(dest,'SKILL.md')))
  publish()
  okay(run('install','manual'))
  const before=snapshot()
  const digest=publish(5)
  okay(run('check'))
  damage()
  run('apply',digest,'manual')
  assert.deepEqual(snapshot(),before)
  publish(5)
  writeFileSync(join(site,'offline'),'')
  assert.equal(run('check').requests.length,1)
  run('apply',digest,'manual')
  assert.deepEqual(snapshot(),before)
})

mac('website default keeps existing reminder preferences, including after an update',t=>{
  const {run,initial,publish,dest}=fixture(t)
  okay(run('install','keep',initial))
  const mode=()=>read(join(dest,'.mode')).trim()
  assert.equal(mode(),'manual')
  okay(run('reminders','weekly'))
  okay(run('install','keep',initial))
  assert.equal(mode(),'weekly')
  const digest=publish(5)
  const preview=okay(run('install','keep',digest))
  assert.match(preview.output,/weekly/)
  okay(run('apply',digest))
  assert.equal(mode(),'weekly')
})
