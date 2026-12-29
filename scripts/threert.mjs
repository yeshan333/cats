import { existsSync, realpathSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { homedir } from 'node:os'

const root = resolve(process.env.THREERT_ROOT ?? '.tools/ThreeRT')
const cli = resolve(root, 'cli/threert.ts')
const args = process.argv.slice(2)
const env = { ...process.env }
if (args[0] === 'build' && args.includes('--release')) {
  const flags = env.CARGO_ENCODED_RUSTFLAGS?.split('\x1f') ?? env.RUSTFLAGS?.trim().split(/\s+/).filter(Boolean) ?? []
  const sdk = existsSync(root) ? realpathSync(root) : root
  flags.push('--remap-path-prefix=' + homedir() + '=/build', '--remap-path-prefix=' + sdk + '=/ThreeRT')
  env.CARGO_ENCODED_RUSTFLAGS = flags.join('\x1f')
}
const child = existsSync(cli)
  ? spawnSync(process.execPath, [cli, ...args], { env, stdio: 'inherit' })
  : spawnSync('threert', args, { env, stdio: 'inherit' })
if (child.error) console.error('请安装 ThreeRT 或设置 THREERT_ROOT。', child.error.message)
process.exitCode = child.status ?? 1
