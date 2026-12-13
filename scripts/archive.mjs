import {lstatSync, readdirSync, readFileSync} from 'node:fs'
import {join} from 'node:path'
import {zipSync, unzipSync} from 'fflate'

// Pages does not ship Info-ZIP. Keep the same on-disk layout on macOS and Linux.
export function archive(root, names) {
  const files = Object.create(null)
  function add(name) {
    const path = join(root, name)
    const stat = lstatSync(path)
    if (stat.isDirectory()) {
      for (const child of readdirSync(path).sort()) add(name + '/' + child)
    } else if (stat.isFile()) {
      files[name] = [readFileSync(path), {os:3, attrs:stat.mode << 16, mtime:stat.mtime}]
    } else {
      throw Error('仅打包常规文件，拒绝链接或设备 ' + name)
    }
  }
  for (const name of names) add(name)
  return Buffer.from(zipSync(files))
}

export function readArchive(bytes) {
  const seen = new Set()
  const entries = unzipSync(bytes, {filter:({name})=>{
    if (seen.has(name)) throw Error('压缩包中存在重复文件 ' + name)
    seen.add(name)
    return true
  }})
  return Object.fromEntries(Object.entries(entries).map(([name,data])=>[name,Buffer.from(data)]))
}
