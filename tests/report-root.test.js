import assert from 'node:assert/strict'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { apply } from 'dsh-ux-fidelity'
import { resolveReportRoot } from '../lib/report/report-root.js'

test('one report root follows the Host profile, then the CLI environment, never the workspace', () => {
  const host = join(tmpdir(), 'host')
  const env = { DSH_PROFILE_DIR: join(tmpdir(), 'shell'), DSH_HOME: tmpdir(), DSH_PROFILE: 'custom' }
  const reports = 'dsh-ux-fidelity-reports'
  assert.equal(resolveReportRoot(host, env), join(host, reports))
  assert.equal(resolveReportRoot(undefined, env), join(env.DSH_PROFILE_DIR, reports))
  delete env.DSH_PROFILE_DIR
  assert.equal(resolveReportRoot(undefined, env), join(tmpdir(), 'profiles', 'custom', reports))
  assert.equal(resolveReportRoot(undefined, {}), join(homedir(), '.dsh', 'profiles', 'desktop', reports))
  assert.throws(() => resolveReportRoot('relative', {}), /绝对路径/)
  assert.throws(() => resolveReportRoot(undefined, { DSH_PROFILE: '..' }), /配置名称/)
})

test('the three report tools do not offer per-call output paths', () => {
  const tools = new Map()
  apply({ effect: (fn) => fn(), inject() {}, get: () => ({ dir: tmpdir() }),
    tools: { register: (tool) => tools.set(tool.name, tool) } })
  for (const name of ['design_fidelity_check', 'design_fidelity_explore', 'design_fidelity_pages']) {
    const schema = tools.get(name).parameters
    assert.equal(schema.additionalProperties, false)
    assert.equal('outputDir' in schema.properties, false)
  }
})
