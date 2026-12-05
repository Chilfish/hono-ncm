/**
 * 构建产物门禁：
 * 1. `dist/index.js` 必须存在
 * 2. 产物必须能被 Node 直接导入
 * 3. 默认导出必须是可调用的 fetch 处理器
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const entry = join(root, 'dist/index.js')
const failures: string[] = []

if (!existsSync(entry))
  failures.push('dist/index.js is missing; run `bun run build` first')

if (failures.length === 0) {
  const module = await import(pathToFileURL(entry).href) as { default?: unknown }
  const app = module.default as { fetch?: unknown } | undefined

  if (!app) {
    failures.push('dist/index.js has no default export')
  }
  else if (typeof app.fetch !== 'function') {
    failures.push('default export does not expose a fetch handler')
  }
  else {
    const res = await (app.fetch as (req: Request) => Promise<Response>)(
      new Request('http://localhost/api'),
    )
    if (!res.ok)
      failures.push(`GET /api returned ${res.status}`)
  }
}

if (failures.length > 0) {
  console.error('verify-build failed:')
  for (const failure of failures)
    console.error(`  - ${failure}`)
  process.exit(1)
}

console.log('verify-build passed')
