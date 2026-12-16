#!/usr/bin/env node

/**
 * Standalone entry point for trying the engine without DSH. Run with:
 *   node lib/cli.js --design <path-or-url> --app <url>
 */

import { parseArgs } from 'node:util'

import { comparePages } from './core/engine.js'
import { assertEnvironmentReady } from './config/environment.js'
import { resolveReportRoot } from './report/report-root.js'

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
  },
  strict: true,
  allowPositionals: false,
})

if (!values.design || !values.app) {
  console.error('Usage: node lib/cli.js --design <file-or-url> --app <url>')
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
    reportRoot: resolveReportRoot(),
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
