/**
 * Compact comparison output shared by the agent tool and the Web page. The
 * full result stays in report.html/result.json; this keeps only what callers
 * can act on: scores, a few regions, a few style findings, warnings and paths.
 */

/**
 * @param {any} result
 */
export function summarizeCheckResult(result) {
  return {
    reportPath: result.reportPath,
    differencePercent: result.diff.differencePercent,
    changedPixels: result.diff.changedPixels,
    totalPixels: result.diff.totalPixels,
    regionCount: result.diff.regionCount,
    shownRegionCount: result.diff.shownRegionCount,
    styleFindingCount: result.styleFindingCount,
    summary: result.summary,
    warnings: result.warnings,
    styleFindings: result.styleFindings.slice(0, 5).map((finding) => ({
      text: finding.text,
      appSelector: finding.app.selector,
      designSelector: finding.design.selector,
      differences: finding.styleDiffs.slice(0, 5).map((difference) => ({
        property: difference.property,
        design: displayStyleValue(difference.design),
        app: displayStyleValue(difference.app),
      })),
    })),
    topRegions: result.regions.slice(0, 5).map((region) => ({
      id: region.id,
      x: region.bbox.x,
      y: region.bbox.y,
      width: region.bbox.width,
      height: region.bbox.height,
      changedPixels: region.changedPixels,
      appSelector: region.appCandidates?.[0]?.selector || '',
      designSelector: region.designCandidates?.[0]?.selector || '',
    })),
  }
}

function displayStyleValue(value) {
  return value === null || value === undefined ? '' : String(value)
}
