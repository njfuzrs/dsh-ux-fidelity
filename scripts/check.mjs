import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const lib = fileURLToPath(new URL('../lib/', import.meta.url))
for (const file of readdirSync(lib, { recursive: true })) {
  if (!file.endsWith('.js')) continue
  execFileSync(process.execPath, ['--check', join(lib, file)], { stdio: 'inherit' })
}
