import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {menuRequest} from '../src/menu-request.mjs'
import {managedBundle} from '../scripts/managed.mjs'

test('menu installer is pinned separately from the assistant and uses the app release',()=>{
  const {files,metadata}=managedBundle()
  const installer=files['menu-install.sh']
  assert.deepEqual(installer,readFileSync('mac/install.sh'))
  assert.equal(metadata.menuSha256,createHash('sha256').update(installer).digest('hex'))
  const version=JSON.parse(readFileSync('package.json')).version
  assert.equal(installer.toString().match(/^version=(.+)$/m)[1],version)
  assert(installer.includes(readFileSync('mac/SparklePublicKey.txt','utf8').trim()))
  const prompt=menuRequest(metadata.menuSha256)
  assert(prompt.includes('menu-install.sh status') && prompt.includes(metadata.menuSha256))
  assert(!prompt.includes(metadata.sha256))
  assert(!/--enable-login-item|--enable-update-checks|xattr|spctl/.test(installer))
  for(const hash of [undefined,metadata.menuSha256.slice(1),metadata.sha256+'?'])assert.throws(()=>menuRequest(hash))
})
