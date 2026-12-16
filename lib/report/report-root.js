import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'

// The Host knows its actual profile (including custom installations). The
// standalone CLI can also run outside a DSH shell, without profile variables.
export function resolveReportRoot(profileDir, env = process.env) {
  let dir = profileDir || env.DSH_PROFILE_DIR
  if (!dir) {
    const profile = env.DSH_PROFILE || 'desktop'
    if (profile === '.' || profile === '..' || /[/\\]/u.test(profile)) {
      throw new Error('DSH_PROFILE 必须是配置名称，不能是路径。')
    }
    dir = join(env.DSH_HOME || join(homedir(), '.dsh'), 'profiles', profile)
  }
  if (!isAbsolute(dir)) throw new Error('DSH 配置目录必须是绝对路径。')
  return join(dir, 'dsh-ux-fidelity-reports')
}
