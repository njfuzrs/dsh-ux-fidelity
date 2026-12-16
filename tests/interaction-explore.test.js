import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { comparePages } from '../lib/core/engine.js'
import { exploreDesign } from '../lib/exploration/explore.js'

const chrome = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable']
  .some((path) => path && existsSync(path))

async function fixture(t, html) {
  const reportRoot = await mkdtemp(join(tmpdir(), 'ux-fidelity-interactions-'))
  t.after(() => rm(reportRoot, { recursive: true, force: true }))
  const designUrl = join(reportRoot, 'prototype.html')
  await writeFile(designUrl, html)
  return { designUrl, reportRoot, paired: true, width: 800, height: 600, maxDurationMs: 30000 }
}

test('scrolls a nested viewport to reveal and replay a shadow control and its dependent native choices', { skip: !chrome, timeout: 45000 }, async (t) => {
  const input = await fixture(t, `<!doctype html><main><h1>Dashboard</h1>
    <div id="pane" style="height:280px;overflow:auto"><div style="height:600px"></div><div id="host"></div></div></main>
    <script>
    const pane = document.querySelector('#pane');
    const shadow = document.querySelector('#host').attachShadow({mode:'open'});
    pane.addEventListener('scroll', () => {
      if (pane.scrollTop < 250 || shadow.childElementCount) return;
      shadow.innerHTML = '<button id="open" aria-expanded="false">Open filters</button><section hidden><select aria-label="Group by"><option>Team</option><option>Role</option></select><p>Team</p></section>';
      const open = shadow.querySelector('#open');
      open.onclick = () => {
        open.setAttribute('aria-expanded', 'true');
        shadow.querySelector('section').hidden = false;
      };
      shadow.querySelector('select').onchange = (event) => { shadow.querySelector('p').textContent = event.target.value; };
    });
    </script>`)
  const run = await exploreDesign({ ...input, maxDepth: 3 })
  assert.ok(run.stats.revealedByScroll > 0)
  const chosen = run.states.find((state) => state.semantic.facets.includes('choice:Group by · Role'))
  assert.ok(chosen)
  const steps = chosen.pathActions.filter((action) => !['wait', 'scroll'].includes(action.type))
  assert.deepEqual(steps.map((action) => action.type), ['click', 'select'])
  assert.match(steps[0].selector, /#host >> css=#open/)
  assert.ok(chosen.pathActions.slice(0, chosen.pathActions.indexOf(steps[0]))
    .some((action) => action.type === 'scroll' && action.selector === '#pane' && action.top >= 250))
  const report = await comparePages({ ...input, appUrl: input.designUrl, designActions: chosen.pathActions, appActions: chosen.pathActions,
    verifiedTargets: { design: chosen.replay, app: chosen.replay } })
  assert.equal(report.diff.changedPixels, 0)
  await writeFile(input.designUrl, '<main><h1>Changed entry</h1></main>')
  await assert.rejects(comparePages({ ...input, appUrl: input.designUrl,
    verifiedTargets: { design: chosen.replay, app: chosen.replay } }), { code: 'analysis-state-changed' })
})

test('one reused dialog produces one screen, same-title different dialogs stay distinct and writes stay excluded', { skip: !chrome, timeout: 45000 }, async (t) => {
  const input = await fixture(t, `<!doctype html>
    <main><h1>Overview</h1><button id="open" onclick="openRecord()">View record</button>
    <button id="tab" onclick="document.querySelector('h1').textContent = 'Trend'">View trend</button>
    <button id="other" onclick="document.querySelector('#different').showModal()">View status</button>
    <button id="save" onclick="madeWrite()">保存草稿</button>
    <form action="/"><button id="send"><span style="cursor:pointer">View data</span></button></form></main>
    <dialog id="records" aria-label="Record"><p>No records yet</p><button onclick="openForm()">New draft</button><button onclick="this.parentNode.close()">Close</button></dialog>
    <dialog id="different" aria-label="Record"><p>Read-only audit status</p><button onclick="this.parentNode.close()">Close</button></dialog>
    <script>
    const record = document.querySelector('#records');
    function openRecord() { record.showModal(); }
    function openForm() {
      record.setAttribute('aria-label', 'New draft');
      const value = new Date().toISOString();
      record.innerHTML = '<form><input type="datetime-local" value="'+value.slice(0,16)+'"><textarea></textarea><button>Submit</button></form><button onclick="this.parentNode.close()">Close</button>';
    }
    function madeWrite() { throw Error('a mutation ran'); }
    </script>`)
  const run = await exploreDesign({ ...input, maxDepth: 4 })
  assert.equal(run.states.filter((state) => state.name === 'Record').length, 2)
  assert.equal(run.states.filter((state) => state.name === 'New draft').length, 1)
  const record = run.states.find((state) => state.pathSummary.join() === 'View record')
  assert.ok(run.edges.some((edge) => edge.effect === 'revisit' && edge.action.label === 'View record' && edge.to === record.id))
  assert.equal(run.edges.some((edge) => ['#save', '#send', 'Submit'].includes(edge.action.selector) || edge.action.label === 'Submit'), false)
  assert.equal(run.issues.pageErrorCount, 0)
  assert.equal(run.stats.stopReason, 'queue-exhausted')
})

test('groups samples with the same profile layout only when the retained sample covers their controls', { skip: !chrome, timeout: 45000 }, async (t) => {
  const input = await fixture(t, `<!doctype html>
    <header><button data-student="first" onclick="show('first', 'View report')">View First</button>
      <button data-student="second" onclick="show('second', '')">View Second</button>
      <button data-student="third" onclick="show('third', 'View timeline')">View Third</button></header>
    <main><h1>Dashboard</h1></main>
    <script>
    function show(key, option) {
      document.querySelector('main').innerHTML = '<div data-compare-entity="' + key + '"><h1>' + key + '</h1></div><h2>Profile</h2>'
        + (option ? '<button onclick="this.hidden=true">' + option + '</button>' : '');
    }
    </script>`)
  const run = await exploreDesign({ ...input, maxDepth: 1 })
  assert.equal(run.issues.pageErrorCount, 0)
  const primary = run.states.find((state) => state.semantic.entityKey === 'first')
  assert.ok(primary)
  assert.ok(run.states.some((state) => state.semantic.entityKey === 'third'))
  assert.ok(!run.states.some((state) => state.semantic.entityKey === 'second'))
  assert.ok(run.edges.some((edge) => edge.action.label === 'View Second' && edge.to === primary.id
    && edge.evidence.match === 'different-sample-same-template'))
})
