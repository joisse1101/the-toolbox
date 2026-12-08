// The plan, the estimate and the cost guard. Nothing here starts a process.
import fs from 'node:fs';
import { median } from './results.mjs';

// Reads the sample README's cost table ("| Apply | $1.04 + $2.10 | ... |") as { apply: 3.14 }. A row's figure is the sum of its dollar amounts.
export function readmeCostTable(readmeText) {
  const table = {};
  for (const line of readmeText.split(/\r?\n/)) {
    const m = /^\|\s*([A-Za-z][A-Za-z ]*?)\s*\|\s*([^|]*\$[0-9][^|]*)\|/.exec(line);
    if (!m) continue;
    const amounts = [...m[2].matchAll(/\$([0-9]+(?:\.[0-9]+)?)/g)].map((a) => Number(a[1]));
    if (amounts.length) table[m[1].toLowerCase()] = Math.round(amounts.reduce((s, a) => s + a, 0) * 100) / 100;
  }
  return table;
}

export function loadReadmeCosts(readmeFile) {
  return fs.existsSync(readmeFile) ? readmeCostTable(fs.readFileSync(readmeFile, 'utf8')) : {};
}

// The cost of one run of each case: the median of its past rows' cost_usd (any arm), else the README row named like the case, else none.
export function estimate({ cases, resultRows, readmeCosts }) {
  const perCase = cases.map((c) => {
    const past = resultRows.filter((r) => r.case === c.name).map((r) => Number(r.cost_usd)).filter((n) => Number.isFinite(n) && n > 0);
    if (past.length) return { case: c.name, perRun: median(past), source: `past rows of results.csv (${past.length})`, hasPast: true };
    if (readmeCosts[c.name] !== undefined) return { case: c.name, perRun: readmeCosts[c.name], source: "the sample README's cost table (rough)", hasPast: false };
    return { case: c.name, perRun: null, source: 'no figure', hasPast: false };
  });
  return { perCase };
}

export function planTotal(est, { arms, runs }) {
  const known = est.perCase.filter((c) => c.perRun !== null);
  return { total: known.reduce((s, c) => s + c.perRun * arms * runs, 0), unknown: est.perCase.filter((c) => c.perRun === null).map((c) => c.case) };
}

export function planLines({ cases, arm, runs }, est) {
  const { total, unknown } = planTotal(est, { arms: 1, runs });
  const lines = [`Plan: ${cases.length} case(s) x 1 arm x ${runs} run(s) = ${cases.length * runs} run(s), arm ${arm}`];
  for (const c of est.perCase) {
    lines.push(`  ${c.case}: ${runs} run(s) at ${c.perRun === null ? 'an unknown cost' : `about $${c.perRun.toFixed(2)}`} each, from ${c.source}`);
  }
  lines.push(`Estimate: about $${total.toFixed(2)}${unknown.length ? ` plus unknown cost for ${unknown.join(', ')}` : ''}`);
  return lines;
}

// Decides what the runner does. Without --yes it only shows: the plan and the estimate are printed, nothing starts and the exit code is 0, even when the limit is missing
// (the message then adds that a run with --yes needs --max-cost-usd). With --yes, 'refuse': a planned case has no past figure in results.csv and no --max-cost-usd was given. Otherwise 'run'.
export function guard({ yes, maxCostUsd }, est) {
  const noFigure = est.perCase.filter((c) => !c.hasPast).map((c) => c.case);
  const needsLimit = noFigure.length > 0 && maxCostUsd === null;
  const need = `--max-cost-usd is required: no past figure in results.csv for ${noFigure.join(', ')} (the README figures are rough). Add --max-cost-usd <amount>.`;
  if (!yes) return { action: 'show', message: `Nothing was started. Add --yes to run the plan.${needsLimit ? `
A run with --yes needs --max-cost-usd: no past figure in results.csv for ${noFigure.join(', ')} (the README figures are rough).` : ''}` };
  if (needsLimit) return { action: 'refuse', message: need };
  return { action: 'run', message: '' };
}

// Runs the jobs in order through `runOne`. Before each job the spent total is compared with the limit: at or over it, the job and every later one are skipped and named.
// Each job also gets `remainingUsd`, what is left under the limit, which the live run uses to lower the session's budget flag.
// The flag is checked between turns, so the total can still pass the limit by the cost of one turn.
export async function runJobs(jobs, { runOne, maxCostUsd = null, onRow = () => {} }) {
  const rows = [];
  const skipped = [];
  let spent = 0;
  for (const job of jobs) {
    if (maxCostUsd !== null && spent >= maxCostUsd) {
      skipped.push(`${job.case} run ${job.run} (${job.arm})`);
      continue;
    }
    const remainingUsd = maxCostUsd === null ? null : Math.round((maxCostUsd - spent) * 100) / 100;
    const row = await runOne({ ...job, remainingUsd });
    spent += Number(row.cost_usd) || 0;
    rows.push(row);
    onRow(row);
  }
  return { rows, skipped, spent };
}

export function limitMessage({ skipped, spent, maxCostUsd }) {
  return skipped.length === 0 ? '' : `Cost limit reached ($${spent.toFixed(2)} spent, limit $${maxCostUsd}). Skipped, not run: ${skipped.join('; ')}.`;
}
