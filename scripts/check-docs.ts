/**
 * 文档门禁：
 * 1. 每个本地 Markdown 链接都必须指向真实文件
 * 2. `docs/` 下的每篇文档都必须登记在 `docs/README.md` 索引里
 * 3. README 与 docs 里的脚本名必须存在于 package.json
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const failures: string[] = []
const linkPattern = /\[[^\]]*\]\(([^)]+)\)/g

const UNREGISTERED_EXEMPT = new Set([
  'docs/README.md',
  'docs/postmortem/TEMPLATE.md',
])
const UNREGISTERED_PREFIXES = ['docs/development-log/']
const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'coverage',
  '.git',
])

function walk(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name))
      continue
    const full = join(dir, entry.name)
    if (entry.isDirectory())
      files.push(...walk(full))
    else if (entry.name.endsWith('.md'))
      files.push(full)
  }
  return files
}

const markdownFiles = walk(root)

for (const file of markdownFiles) {
  const relativeFile = relative(root, file).replaceAll('\\', '/')
  const content = readFileSync(file, 'utf-8')
  for (const match of content.matchAll(linkPattern)) {
    const rawTarget = match[1].trim()
    if (/^(?:[a-z]+:|#)/i.test(rawTarget))
      continue

    const target = rawTarget.split('#')[0].split('?')[0]
    if (!target)
      continue

    const absolute = resolve(dirname(file), target)
    if (existsSync(absolute)) {
      if (statSync(absolute).isDirectory() && !existsSync(join(absolute, 'README.md')))
        failures.push(`${relativeFile}: directory link is missing a README.md -> ${rawTarget}`)
      continue
    }

    if (existsSync(`${absolute}.md`))
      continue

    failures.push(`${relativeFile}: link points to a missing file -> ${rawTarget}`)
  }
}

const indexContent = readFileSync(join(root, 'docs/README.md'), 'utf-8')

for (const file of markdownFiles) {
  const relativeFile = relative(root, file).replaceAll('\\', '/')
  if (!relativeFile.startsWith('docs/'))
    continue
  if (UNREGISTERED_EXEMPT.has(relativeFile))
    continue
  if (UNREGISTERED_PREFIXES.some(prefix => relativeFile.startsWith(prefix)))
    continue

  const name = relativeFile.slice('docs/'.length)
  if (!indexContent.includes(name))
    failures.push(`${relativeFile}: not registered in the docs/README.md index`)
}

const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf-8')) as {
  scripts: Record<string, string>
}
const scriptNames = new Set(Object.keys(packageJson.scripts))
const scriptPattern = /(?:bun run|npm run|pnpm run|yarn) ([\w:-]+)/g

for (const file of markdownFiles) {
  const relativeFile = relative(root, file).replaceAll('\\', '/')
  const content = readFileSync(file, 'utf-8')
  for (const match of content.matchAll(scriptPattern)) {
    const name = match[1]
    if (!scriptNames.has(name))
      failures.push(`${relativeFile}: references a missing package.json script -> ${name}`)
  }
}

if (failures.length > 0) {
  console.error('check-docs failed:')
  for (const failure of failures)
    console.error(`  - ${failure}`)
  process.exit(1)
}

console.log(`check-docs passed (${markdownFiles.length} documents)`)
