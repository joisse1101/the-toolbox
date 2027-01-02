import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { main } from '../../benchmark/run-benchmark.mjs';
import { estimate, guard, limitMessage, loadReadmeCosts, planLines, readmeCostTable, runJobs } from '../../benchmark/lib/plan.mjs';
import { COLUMNS, readResults } from '../../benchmark/lib/results.mjs';
import { SAMPLE_DIR } from '../../benchmark/lib/paths.mjs';
import { scratchDir, stubExec } from './helpers.mjs';

const cases = [{ name: 'apply' }, { name: 'validate' }];
const row = (c, cost) => ({ case: c, cost_usd: String(cost) });

test('the README cost table gives a figure per stage, summing a row with two amounts', () => {
  const costs = loadReadmeCosts(path.join(SAMPLE_DIR, 'README.md'));
  assert.equal(costs.apply, 1.56);
  assert.equal(costs.validate, 0.87);
  assert.equal(costs.design, 4.11);
  assert.deepEqual(readmeCostTable('| Plan | $0.58 | x |\n| Free | none | y |'), { plan: 0.58 });
});

test('the estimate prefers past rows and says where each figure comes from', () => {
  const est = estimate({ cases, resultRows: [row('apply', 2), row('apply', 4), row('apply', 3)], readmeCosts: { apply: 3.14, validate: 1.2 } });
  assert.equal(est.perCase[0].perRun, 3);
  assert.match(est.perCase[0].source, /past rows/);
  assert.equal(est.perCase[1].perRun, 1.2);
  assert.match(est.perCase[1].source, /README/);
  const text = planLines({ cases, arm: 'orch=opus', runs: 3 }, est).join('\n');
  assert.match(text, /2 case\(s\) x 1 arm x 3 run\(s\) = 6 run\(s\)/);
  assert.match(text, /from the sample README's cost table/);
});

test('limit required without a figure', () => {
  const est = estimate({ cases, resultRows: [row('apply', 2)], readmeCosts: { apply: 3.14, validate: 1.2 } });
  // validate has only a README figure, which is rough: the design requires the limit whenever a case has no past figure in results.csv.
  const refused = guard({ yes: true, maxCostUsd: null }, est);
  assert.equal(refused.action, 'refuse');
  assert.match(refused.message, /--max-cost-usd is required/);
  assert.match(refused.message, /validate/);
  assert.doesNotMatch(refused.message, /apply/);
  const shown = guard({ yes: false, maxCostUsd: null }, est);
  assert.equal(shown.action, 'show');
  assert.match(shown.message, /A run with --yes needs --max-cost-usd/);
  assert.equal(guard({ yes: true, maxCostUsd: 10 }, est).action, 'run');
  const withPast = estimate({ cases, resultRows: [row('apply', 2), row('validate', 1)], readmeCosts: {} });
  assert.equal(guard({ yes: true, maxCostUsd: null }, withPast).action, 'run');
});

test('without --yes the plan is shown and the stub is never called', async () => {
  const exec = stubExec();
  let runOneCalls = 0;
  const out = [];
  const code = await main(['--case', 'all', '--orchestrator', 'opus', '--max-cost-usd', '20'], { exec, runOne: async () => { runOneCalls += 1; return {}; }, resultsFile: path.join(scratchDir('plan-'), 'none.csv'), out: (l) => out.push(l) });
  assert.equal(code, 0);
  assert.equal(exec.calls.length, 0);
  assert.equal(runOneCalls, 0);
  assert.match(out.join('\n'), /Plan: 2 case\(s\) x 1 arm x 3 run\(s\)/);
  assert.match(out.join('\n'), /Add --yes/);
});

test('without --yes and without a limit the plan, the estimate and the note are printed and nothing starts', async () => {
  const exec = stubExec();
  let runOneCalls = 0;
  const out = [];
  const code = await main(['--case', 'validate', '--orchestrator', 'opus'], { exec, runOne: async () => { runOneCalls += 1; return {}; }, resultsFile: path.join(scratchDir('plan-'), 'none.csv'), out: (l) => out.push(l) });
  const text = out.join('\n');
  assert.equal(code, 0);
  assert.equal(exec.calls.length, 0);
  assert.equal(runOneCalls, 0);
  assert.match(text, /Plan: 1 case\(s\) x 1 arm x 3 run\(s\)/);
  assert.match(text, /Estimate: about \$2\.61/);
  assert.match(text, /from the sample README's cost table/);
  assert.match(text, /A run with --yes needs --max-cost-usd/);
});

test('with --yes the rows are appended and the stub is called once per run', async () => {
  const dir = scratchDir('plan-');
  try {
    const resultsFile = path.join(dir, 'results.csv');
    const jobs = [];
    const code = await main(['--case', 'apply', '--orchestrator', 'opus', '--runs', '2', '--yes', '--max-cost-usd', '20'], {
      resultsFile, out: () => {},
      runOne: async (job) => { jobs.push(job); return { case: job.case, arm: job.arm, run: job.run, valid: true, cost_usd: 1 }; },
    });
    assert.equal(code, 0);
    assert.deepEqual(jobs.map((j) => j.run), [1, 2]);
    assert.equal(readResults(resultsFile).length, 2);
    assert.equal(fs.readFileSync(resultsFile, 'utf8').split('\n')[0], COLUMNS.join(','));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('--yes with no past figure and no limit refuses and starts nothing', async () => {
  let called = 0;
  const out = [];
  const code = await main(['--case', 'apply', '--orchestrator', 'opus', '--yes'], { runOne: async () => { called += 1; return {}; }, resultsFile: path.join(scratchDir('plan-'), 'none.csv'), out: (l) => out.push(l) });
  assert.equal(code, 2);
  assert.equal(called, 0);
  assert.match(out.join('\n'), /--max-cost-usd is required/);
});

test('cost limit reached names each skipped run', async () => {
  const jobs = [1, 2, 3, 4].map((run) => ({ case: 'apply', run, arm: 'orch=opus' }));
  const started = [];
  const saved = [];
  const result = await runJobs(jobs, { maxCostUsd: 5, onRow: (r) => saved.push(r.run), runOne: async (job) => { started.push(job.run); return { run: job.run, cost_usd: 3 }; } });
  // 3 spent after run 1 (under 5), 6 after run 2 (over): no further run starts, though the total passed the limit by one run.
  assert.deepEqual(started, [1, 2]);
  assert.deepEqual(saved, [1, 2]);
  assert.deepEqual(result.skipped, ['apply run 3 (orch=opus)', 'apply run 4 (orch=opus)']);
  assert.equal(result.spent, 6);
  const message = limitMessage({ ...result, maxCostUsd: 5 });
  assert.match(message, /apply run 3 \(orch=opus\)/);
  assert.match(message, /apply run 4 \(orch=opus\)/);
});

test('without a limit every run starts', async () => {
  const result = await runJobs([{ case: 'a', run: 1, arm: 'x' }, { case: 'a', run: 2, arm: 'x' }], { runOne: async () => ({ cost_usd: 100 }) });
  assert.equal(result.rows.length, 2);
  assert.deepEqual(result.skipped, []);
});

test('each job gets what is left under the cost limit, and no amount without a limit', async () => {
  const jobs = [1, 2, 3].map((run) => ({ case: 'validate', run, arm: 'orch=opus' }));
  const seen = [];
  await runJobs(jobs, { runOne: async (job) => { seen.push(job.remainingUsd); return { cost_usd: 1.25 }; }, maxCostUsd: 3 });
  assert.deepEqual(seen, [3, 1.75, 0.5]);
  const unlimited = [];
  await runJobs(jobs.slice(0, 1), { runOne: async (job) => { unlimited.push(job.remainingUsd); return { cost_usd: 1 }; } });
  assert.deepEqual(unlimited, [null]);
});
