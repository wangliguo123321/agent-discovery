// Run the real installer against the just-built ZIP. Substitute only the network
// transport and process lifecycle so CI cannot touch the developer's running app.
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,symlinkSync,rmSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync,execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const tmp=mkdtempSync(join(tmpdir(),'menu test.'))
const release=resolve(process.argv[2])
const zip='Yiji-macOS.zip'
const source=readFileSync('mac/install.sh','utf8')
const testSource=source.replace('curl -qfsSL','mockCurl -qfsSL')
  .replace('lsof -t "$app/Contents/MacOS/Yiji"','test -f "$HOME/running"')
  .replace('open "$app"','touch "$HOME/running"')
  .replace("missing '/Applications/一技之长.app'",'missing "$HOME/system-app"')
  .replace('fetch() {',`mockCurl() {
  while [ "$1" != -o ]; do shift; done; shift
  [ "$action" != status ] && [ ! -f "$HOME/offline" ] || exit 91
  cp "$fixture/$1" "$1"
}
fetch() {`)
assert(!testSource.includes('curl -qfsSL')&&!testSource.includes('open "$app"'))
try{
  const script=join(tmp,'test.sh')
  writeFileSync(script,testSource)
  const fixture=join(tmp,'assets')
  mkdirSync(fixture)
  for(const name of [zip,zip+'.sha256'])writeFileSync(join(fixture,name),readFileSync(join(release,name)))
  const home=join(tmp,'用户')
  mkdirSync(home)
  const apps=join(home,'Applications')
  const app=join(apps,'一技之长.app')
  function check(action,ok,match){
    const result=spawnSync('/bin/sh',[script,action],{env:{HOME:home,fixture},encoding:'utf8'})
    const msg=result.stdout+result.stderr
    assert.equal(result.status,ok?0:1,msg)
    assert.match(msg,match)
  }
  check('status',false,/未安装/)
  assert.deepEqual(readdirSync(home),[])
  const bytes=readFileSync(join(fixture,zip))
  writeFileSync(join(fixture,zip),Buffer.concat([bytes,Buffer.from('bad')]))
  check('install',false,/校验失败/)
  assert.deepEqual(readdirSync(home),[])
  writeFileSync(join(fixture,zip),bytes)
  symlinkSync(fixture,apps)
  check('install',false,/目录异常/)
  rmSync(apps)
  mkdirSync(apps)
  writeFileSync(app,'mine')
  check('install',false,/保留原件/)
  assert.equal(readFileSync(app,'utf8'),'mine')
  rmSync(app)
  check('install',true,/已安装并在运行/)
  writeFileSync(join(home,'offline'),'')
  check('status',true,/已安装并在运行/)
  check('install',true,/已安装并在运行/)
  rmSync(join(home,'running'))
  check('status',false,/尚未确认启动/)
  check('install',true,/已安装并在运行/)
  rmSync(join(home,'offline'))
  const plist=join(app,'Contents/Info.plist')
  execFileSync('/usr/libexec/PlistBuddy',['-c','Set :CFBundleShortVersionString 0.10.0',plist])
  execFileSync('codesign',['--force','--sign','-',app],{stdio:'pipe'})
  const original=readFileSync(plist)
  check('install',false,/检测到 v0[.]10[.]0。请确认/)
  check('upgrade',false,/退出旧版/)
  rmSync(join(home,'running'))
  check('upgrade',true,/已备份到/)
  const backups=readdirSync(home).filter(s=>s.startsWith('.yiji-backup.'))
  assert.equal(backups.length,1)
  assert.deepEqual(original,readFileSync(join(home,backups[0],'一技之长.app/Contents/Info.plist')))
  check('status',true,/已安装并在运行/)
  console.log('PASS · menu first install, upgrade confirmation and backup, offline recheck, relaunch, checksum rejection and conflict handling')
}finally{rmSync(tmp,{recursive:true,force:true})}
