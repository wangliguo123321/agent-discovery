import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {appendFileSync, existsSync, readdirSync, readFileSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {managedBundle,writeManaged} from './managed.mjs'

// Cloudflare reads this private repository, but only dist is served to readers.
const published = ['index.html','plugins.md','example.json','feed.json','llms.txt','START.md',
  'codex-mac.zip','antigravity-mac.zip','yiji-mac.zip','SHA256SUMS']

export function checkBuild(env, root) {
  if (env.CF_PAGES || env.CF_PAGES_BRANCH)
    assert.equal(env.CF_PAGES_BRANCH, 'main', '只允许 main 部署到公共站点')
  assert.ok(!env.AGENT_DISCOVERY_REPOSITORY, '请勿将网站绑定到私有 GitHub 更新源')
  assert.ok(!existsSync(resolve(root, 'functions')), '本站仅发布静态文件，不部署 Pages Functions')
}

export function checkOutput(dir) {
  const entries = readdirSync(dir, {withFileTypes:true})
  assert.deepEqual(entries.map(e=>e.name).sort(), [...published].sort(), '发布文件清单有变动，需复核')
  assert.ok(entries.every(e=>e.isFile()), '禁止公开目录或链接')
  const html = readFileSync(resolve(dir,'index.html'),'utf8')
  const seed = JSON.parse(html.match(/<script[^>]*id="seed"[^>]*>([^<]+)<\/script>/)?.[1] || 'null')
  assert.equal(seed?.repository, '', '网页必须独立于私有仓库')
  return seed
}

export function publishChannel(dir, seed, bytes) {
  assert.equal(seed.contentDownload,true,'站点缺少内容包入口')
  assert.deepEqual(JSON.parse(bytes),seed.bundled,'下载包与页面内容不一致')
  const file='channel-v2.json'
  writeFileSync(resolve(dir,file),bytes,{flag:'wx'})
  const digest=createHash('sha256').update(bytes).digest('hex')
  appendFileSync(resolve(dir,'SHA256SUMS'),digest+'  '+file+'\n')
}

if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  checkBuild(process.env, '.')
  const bundle=managedBundle()
  for (const step of ['content:check', 'test', 'build', 'release:check']) {
    execFileSync('npm', ['run',step], {stdio:'inherit', env:{...process.env, ASTRO_TELEMETRY_DISABLED:'1',
      GUIDE_PAGES:'1', GUIDE_MANAGER:JSON.stringify(bundle.metadata)}})
  }
  const seed=checkOutput('dist')
  assert.deepEqual(seed.manager,bundle.metadata)
  publishChannel('dist',seed,readFileSync('content/channel-v2.json'))
  writeManaged('dist',bundle)
  writeFileSync('dist/_headers', [
    '/*',
    '  Cache-Control: public, max-age=0, must-revalidate',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: no-referrer',
    '/yiji/*',
    '  X-Robots-Tag: noindex',
    '/channel-v2.json',
    '  Content-Disposition: attachment; filename="channel-v2.json"',
    ''
  ].join('\n'), {flag:'wx'})
  writeFileSync('dist/404.html', '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>一技之长</title><p>没有找到这个页面。<a href="/">返回技能手册</a></p></html>\n', {flag:'wx'})
  console.log('已校验 Cloudflare Pages 发布目录 dist')
}
