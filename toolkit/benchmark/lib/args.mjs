// Argument parsing and the case-file check of the benchmark runner.
import fs from 'node:fs';
import path from 'node:path';
import { listAgents } from './agents.mjs';
import { AGENTS_DIR, BENCHMARK_DIR, CASES_DIR } from './paths.mjs';

export class UsageError extends Error {}

export const DEFAULT_RUNS = 3;
// Every field a case file must hold. The scorers read more (see the cases), but these four are the contract.
export const REQUIRED_CASE_FIELDS = ['stage', 'prompt', 'tools', 'scorer'];
export const SCORERS = ['apply', 'validate'];

const USAGE = 'usage: run-benchmark.mjs --case <name|all> [--case <name>] --orchestrator <model> [--agent <name>=<model>]... [--runs N] [--yes] [--max-cost-usd N]';

function positive(name, text, integer) {
  const n = Number(text);
  if (text === undefined || text === '' || !Number.isFinite(n) || n <= 0 || (integer && !Number.isInteger(n))) {
    throw new UsageError(`${name} needs a positive ${integer ? 'whole ' : ''}number, got ${JSON.stringify(text)}`);
  }
  return n;
}

// argv is the list after the script name. Returns { cases, orchestrator, agents, runs, yes, maxCostUsd }. Throws UsageError.
export function parseArgs(argv, { agentsDir = AGENTS_DIR } = {}) {
  const out = { cases: [], orchestrator: null, agents: {}, runs: DEFAULT_RUNS, yes: false, maxCostUsd: null };
  const known = listAgents(agentsDir);
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const value = () => {
      if (i + 1 >= argv.length) throw new UsageError(`${flag} needs a value`);
      i += 1;
      return argv[i];
    };
    if (flag === '--case') out.cases.push(value());
    else if (flag === '--orchestrator') out.orchestrator = value();
    else if (flag === '--agent') {
      const spec = value();
      const eq = spec.indexOf('=');
      const name = spec.slice(0, eq);
      const model = spec.slice(eq + 1);
      if (eq < 1 || !model) throw new UsageError(`--agent needs <name>=<model>, got ${JSON.stringify(spec)}`);
      if (!known.includes(name)) throw new UsageError(`unknown agent "${name}": the agents are ${known.join(', ')}`);
      if (name in out.agents) throw new UsageError(`--agent names "${name}" twice`);
      out.agents[name] = model;
    } else if (flag === '--runs') out.runs = positive('--runs', value(), true);
    else if (flag === '--max-cost-usd') out.maxCostUsd = positive('--max-cost-usd', value(), false);
    else if (flag === '--yes') out.yes = true;
    else throw new UsageError(`unknown argument ${flag}. ${USAGE}`);
  }
  if (out.cases.length === 0) throw new UsageError(`--case is required. ${USAGE}`);
  if (!out.orchestrator) throw new UsageError(`--orchestrator is required. ${USAGE}`);
  return out;
}

// The arm as one string, for the results table: orch=opus;task-applier=sonnet
export function armLabel(args) {
  return [`orch=${args.orchestrator}`, ...Object.entries(args.agents).map(([n, m]) => `${n}=${m}`)].join(';');
}

// Checks one parsed case file and returns it. Throws UsageError naming the file and the missing field.
export function checkCase(name, data, file = `${name}.json`) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) throw new UsageError(`${file}: the case must be a JSON object`);
  for (const field of REQUIRED_CASE_FIELDS) {
    if (data[field] === undefined || data[field] === null || data[field] === '' || (Array.isArray(data[field]) && data[field].length === 0)) {
      throw new UsageError(`${file}: missing field "${field}"`);
    }
  }
  if (typeof data.prompt !== 'string') throw new UsageError(`${file}: "prompt" must be text`);
  if (!Array.isArray(data.tools)) throw new UsageError(`${file}: "tools" must be a list`);
  if (!SCORERS.includes(data.scorer)) throw new UsageError(`${file}: unknown scorer "${data.scorer}" (${SCORERS.join(', ')})`);
  if (data.heldOut !== undefined) {
    const heldOutFile = data.heldOut?.file;
    if (typeof heldOutFile !== 'string' || heldOutFile === '') throw new UsageError(`${file}: "heldOut.file" must name the held-out test file`);
    if (!fs.existsSync(path.join(BENCHMARK_DIR, heldOutFile))) throw new UsageError(`${file}: "heldOut.file" names ${heldOutFile}, which does not exist under toolkit/benchmark/`);
  }
  return { name, ...data };
}

// `all` is every case file in the folder; any other name is read from <name>.json. A name with no file is an error.
export function loadCases(names, casesDir = CASES_DIR) {
  const wanted = names.flatMap((n) => (n === 'all' ? fs.readdirSync(casesDir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : [n]));
  const seen = [...new Set(wanted)].sort();
  return seen.map((name) => {
    const file = path.join(casesDir, `${name}.json`);
    if (!/^[a-z][a-z0-9-]*$/.test(name) || !fs.existsSync(file)) throw new UsageError(`no case file ${name}.json in ${path.relative(process.cwd(), casesDir) || casesDir}`);
    let data;
    try {
      data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      throw new UsageError(`${name}.json: not valid JSON (${e.message})`);
    }
    return checkCase(name, data, `${name}.json`);
  });
}
