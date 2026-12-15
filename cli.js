#!/usr/bin/env node

/**
 * Standalone entry point for trying the engine without DSH. Run with:
 *   node cli.js --design <path-or-url> --app <url>
 */

import { resolve } from 'node:path'
import { parseArgs } from 'node:util'

import { comparePages } from './engine.js'
import { assertEnvironmentReady } from './environment.js'

const { values } = parseArgs({
  options: {
    design: { type: 'string' },
    app: { type: 'string' },
    'design-selector': { type: 'string' },
    'app-selector': { type: 'string' },
    'design-actions': { type: 'string' },
    'app-actions': { type: 'string' },
    width: { type: 'string' },
    height: { type: 'string' },
    threshold: { type: 'string' },
    locale: { type: 'string' },
    'color-scheme': { type: 'string' },
    'browser-channel': { type: 'string' },
    'reports-root': { type: 'string' },
  },
  strict: true,
  allowPositionals: false,
})

if (!values.design || !values.app) {
  console.error('Usage: node cli.js --design <file-or-url> --app <url> [--reports-root <dir>]')
  process.exit(2)
}

const actions = (value, name) => {
  if (!value) return undefined
  try {
    return JSON.parse(value)
  } catch (error) {
    console.error(`${name} must be a JSON array: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(2)
  }
}

const number = (value) => value === undefined ? undefined : Number(value)
const controller = new AbortController()
process.on('SIGINT', () => controller.abort())

try {
  await assertEnvironmentReady({
    browserChannel: values['browser-channel'] || 'chrome',
  })
  const result = await comparePages({
    designUrl: values.design,
    appUrl: values.app,
    designSelector: values['design-selector'],
    appSelector: values['app-selector'],
    designActions: actions(values['design-actions'], '--design-actions'),
    appActions: actions(values['app-actions'], '--app-actions'),
    width: number(values.width),
    height: number(values.height),
    threshold: number(values.threshold),
    locale: values.locale,
    colorScheme: values['color-scheme'],
    browserChannel: values['browser-channel'],
    reportRoot: resolve(values['reports-root'] || 'dsh-ux-fidelity-reports'),
    signal: controller.signal,
  })
  console.log(JSON.stringify({
    reportPath: result.reportPath,
    resultPath: result.resultPath,
    differencePercent: result.diff.differencePercent,
    changedPixels: result.diff.changedPixels,
    totalPixels: result.diff.totalPixels,
    regionCount: result.diff.regionCount,
    warnings: result.warnings,
    summary: result.summary,
  }, null, 2))
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}
