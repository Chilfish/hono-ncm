/**
 * 平台无关性门禁：
 * `src/` 里不允许出现 Node 内置模块的运行时导入（`node:*`），
 * 否则 Worker 产物会在 workerd 里报 "does not provide an export named"。
 * 类型导入（`import type`）不含运行时依赖，允许保留。
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const failures: string[] = []

function walk(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory())
      files.push(...walk(full))
    else if (entry.name.endsWith('.ts'))
      files.push(full)
  }
  return files
}

for (const file of walk(join(root, 'src'))) {
  const relativeFile = relative(root, file).replaceAll('\\', '/')

  for (const line of readFileSync(file, 'utf-8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('import ') && !trimmed.startsWith('export '))
      continue
    if (trimmed.startsWith('import type ') || trimmed.startsWith('export type '))
      continue
    if (!trimmed.includes('\'node:') && !trimmed.includes('"node:'))
      continue

    failures.push(`${relativeFile}: runtime import of a Node builtin -> ${trimmed}`)
  }
}

if (failures.length > 0) {
  console.error('check-platform failed:')
  for (const failure of failures)
    console.error(`  - ${failure}`)
  process.exit(1)
}

console.log('check-platform passed')
