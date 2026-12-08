#!/usr/bin/env node
// Benchmark runner for the story-to-code stages: runs one stage live in the sample mock repo, scores it on quality, cost and time,
// and appends a row to toolkit/benchmark/results.csv. A run costs real model tokens, so it starts only on purpose and never from
// a package.json script, a workflow or a command file (a test scans for that).
//
// Usage: node toolkit/benchmark/run-benchmark.mjs --case <name|all> [--case <name>]... --orchestrator <model>
//          [--agent <name>=<model>]... [--runs N] [--yes] [--max-cost-usd N]
//   --case          a case file name from toolkit/benchmark/cases/ (apply, validate), repeatable; `all` takes every case file
//   --orchestrator  the model of the main session (opus, sonnet, haiku or a full id)
//   --agent         one agent and its model, repeatable; names are the files in toolkit/agents/
//   --runs          runs per case and arm, 3 by default
//   --yes           required to start any run; without it the plan and the estimate are printed and nothing starts
//   --max-cost-usd  required with --yes when a planned case has no past figure in results.csv (without --yes the plan is shown and the note says so); no new run starts once the spent total reaches it
//
// Every PowerShell and `claude` call goes through the `exec` function (lib/exec.mjs), which a test replaces.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { armLabel, loadCases, parseArgs, UsageError } from './lib/args.mjs';
import { defaultExec } from './lib/exec.mjs';
import { createRunOne } from './lib/live.mjs';
import { estimate, guard, limitMessage, loadReadmeCosts, planLines, runJobs } from './lib/plan.mjs';
import { RESULTS_FILE, SAMPLE_DIR } from './lib/paths.mjs';
import { appendRow, readResults, summaryLines } from './lib/results.mjs';

// The job list: every case x run for the one arm, in order.
export function buildJobs(cases, args) {
  const arm = armLabel(args);
  return cases.flatMap((c) => Array.from({ length: args.runs }, (_, i) => ({ case: c.name, caseDef: c, run: i + 1, arm, armDef: { orchestrator: args.orchestrator, agents: args.agents } })));
}

// Returns the exit code. `deps` lets a test replace everything that touches a process or a file outside the folder it names.
export async function main(argv, deps = {}) {
  const { exec = defaultExec, runOne = createRunOne(), resultsFile = RESULTS_FILE, readmeFile = path.join(SAMPLE_DIR, 'README.md'), out = (l) => console.log(l), casesDir } = deps;
  let args;
  let cases;
  try {
    args = parseArgs(argv);
    cases = loadCases(args.cases, casesDir);
  } catch (e) {
    if (e instanceof UsageError) { out(`error: ${e.message}`); return 2; }
    throw e;
  }
  const est = estimate({ cases, resultRows: readResults(resultsFile), readmeCosts: loadReadmeCosts(readmeFile) });
  for (const line of planLines({ cases, arm: armLabel(args), runs: args.runs }, est)) out(line);
  const decision = guard(args, est);
  if (decision.action !== 'run') {
    out(decision.message);
    return decision.action === 'refuse' ? 2 : 0;
  }
  const result = await runJobs(buildJobs(cases, args), { runOne: (job) => runOne(job, { exec }), maxCostUsd: args.maxCostUsd, onRow: (row) => appendRow(resultsFile, row) });
  for (const line of summaryLines(result.rows)) out(line);
  const note = limitMessage({ ...result, maxCostUsd: args.maxCostUsd });
  if (note) out(note);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
