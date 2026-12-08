// The live steps of one benchmark run: build the mock repo, prepare it, run `claude -p`, check validity, score and make the row.
// Every call to another program goes through the `exec` function the caller passes in (PowerShell, git, claude, the scorers' npm), so a test replaces it.
// The runner writes nothing under ~/.claude. `claude -p` itself does, and that cannot be stopped from here.
//
// Layout of one run, under <runBase>/<run id>/ (the id is 4 hex characters, so Windows paths stay under 260 characters):
//   repo/          the mock repo (build-mock-repo.ps1 -Path <runBase>/<id>/repo, relative to the repo root)
//   stream.jsonl   the session's stream-json output
//   loaded.json    what the session could load: the init names, the flags used and sha256 of each project agent and command file
// The stream and the record sit beside the repo, not in it, so they never enter the mock repo's git tree.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { agentFileModels, writeArmAgentModels } from './agents.mjs';
import { boundReason, runSession } from './bound.mjs';
import { powershell } from './exec.mjs';
import { AGENTS_DIR, BENCHMARK_DIR, REPO_ROOT, SAMPLE_DIR, TOOLKIT_DIR } from './paths.mjs';
import { commandVersions, gitShortHash } from './results.mjs';
import { scoreApply } from './score-apply.mjs';
import { scoreValidationFile } from './score-validate.mjs';
import { checkValidity, parseStream, readRun } from './stream.mjs';

export const RUN_BASE = path.join(REPO_ROOT, '.scratch', 'benchmark');
export const BUILD_SCRIPT = path.join(SAMPLE_DIR, 'build-mock-repo.ps1');

// The command folders the runner installs under test names, and the references it renames in every text file of the mock repo's .claude/.
export const TEST_COMMANDS = ['jois-code', 'jois-git'];
const TEXT_EXTENSIONS = new Set(['.md', '.json', '.mjs', '.js', '.ts', '.yaml', '.yml', '.txt', '.sh', '.ps1']);

// 4 lowercase hex characters, regenerated while the folder exists; after 50 clashes it uses 6.
export function newRunId(base, random = () => crypto.randomBytes(3).toString('hex')) {
  for (let i = 0; i < 100; i += 1) {
    const id = random().slice(0, i < 50 ? 4 : 6);
    if (!fs.existsSync(path.join(base, id))) return id;
  }
  throw new Error(`no free run id under ${base}`);
}

// "/jois-code:apply", "jois-code:apply" and "jois-code/validate" become the test names. jois-code-review, jois-git-commit-hygiene and the like keep their names: the name must be followed by ":" or "/".
export const renameReferences = (text) => text.replace(/(?<![\w-])(\/?)jois-(code|git)(?=[:/])/g, '$1jois-$2-test');

function* textFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* textFiles(full);
    else if (TEXT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) yield full;
  }
}

// Renames the command folders and the references in every text file under <repo>/.claude/ (commands, skills, agents, rules). Returns the files changed.
export function installTestCommands(repoDir) {
  const claudeDir = path.join(repoDir, '.claude');
  const commandsDir = path.join(claudeDir, 'commands');
  for (const name of TEST_COMMANDS) {
    const from = path.join(commandsDir, name);
    if (!fs.existsSync(from)) throw new Error(`the project install has no .claude/commands/${name}`);
    fs.renameSync(from, path.join(commandsDir, `${name}-test`));
  }
  const changed = [];
  for (const file of textFiles(claudeDir)) {
    const text = fs.readFileSync(file, 'utf8');
    const next = renameReferences(text);
    if (next !== text) {
      fs.writeFileSync(file, next);
      changed.push(file);
    }
  }
  return changed;
}

// Removes what would override the arm's agent models: the env key CLAUDE_CODE_SUBAGENT_MODEL in the project settings and the project copy of the rule jois-env-subagents.
// The rest of settings.json stays. The file is deleted only when nothing is left in it ({} after the removal).
export function removeOverrides(repoDir) {
  const removed = [];
  const settings = path.join(repoDir, '.claude', 'settings.json');
  if (fs.existsSync(settings)) {
    const data = JSON.parse(fs.readFileSync(settings, 'utf8'));
    if (data.env && Object.hasOwn(data.env, 'CLAUDE_CODE_SUBAGENT_MODEL')) {
      delete data.env.CLAUDE_CODE_SUBAGENT_MODEL;
      if (Object.keys(data.env).length === 0) delete data.env;
      removed.push('settings.json env CLAUDE_CODE_SUBAGENT_MODEL');
      if (Object.keys(data).length === 0) {
        fs.rmSync(settings);
        removed.push('settings.json (now empty)');
      } else {
        fs.writeFileSync(settings, `${JSON.stringify(data, null, 2)}\n`);
      }
    }
  }
  const rule = path.join(repoDir, '.claude', 'rules', 'jois-env-subagents.md');
  if (fs.existsSync(rule)) {
    fs.rmSync(rule);
    removed.push('rules/jois-env-subagents.md');
  }
  return removed;
}

// The session's --max-budget-usd: the case budget, lowered to what is left under --max-cost-usd when that is smaller. null means no limit was given.
export function sessionBudget(caseBudgetUsd, remainingUsd) {
  if (remainingUsd === null || remainingUsd === undefined) return caseBudgetUsd;
  if (!caseBudgetUsd) return remainingUsd;
  return Math.min(caseBudgetUsd, remainingUsd);
}

// sha256 of each project agent and command file the session could load, keyed by path relative to the repo with forward slashes.
export function loadedFileHashes(repoDir) {
  const out = {};
  for (const sub of ['agents', 'commands']) {
    const dir = path.join(repoDir, '.claude', sub);
    if (!fs.existsSync(dir)) continue;
    for (const file of textFiles(dir)) {
      out[path.relative(repoDir, file).split(path.sep).join('/')] = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    }
  }
  return out;
}

const posix = (p) => p.split(path.sep).join('/');

// Returns the `runOne(job, { exec })` the runner uses. Options replace the folders and clocks for a test.
export function createRunOne(options = {}) {
  const {
    runBase = RUN_BASE,
    repoRoot = REPO_ROOT,
    buildScript = BUILD_SCRIPT,
    agentsDir = AGENTS_DIR,
    commandsDir = path.join(TOOLKIT_DIR, 'commands'),
    benchmarkDir = BENCHMARK_DIR,
    newId = () => newRunId(runBase),
    timeoutMs,
    now = () => new Date(),
    clock = () => Date.now(),
    gitHash = (cwd) => gitShortHash(cwd),
  } = options;

  return async function runOne(job, { exec }) {
    const { caseDef, armDef } = job;
    const id = newId();
    const runDir = path.join(runBase, id);
    const repo = path.join(runDir, 'repo');
    fs.mkdirSync(runDir, { recursive: true });
    const row = {
      date: now().toISOString().slice(0, 10),
      git_hash: gitHash(repoRoot),
      versions: '',
      case: job.case,
      arm: job.arm,
      run: job.run,
      valid: false,
      reason: '',
      quality: '',
      cost_usd: '',
      input_tokens: '',
      output_tokens: '',
      minutes: '',
    };
    try {
      row.versions = commandVersions(commandsDir, caseDef.commands ?? []);
    } catch {
      row.versions = 'unknown';
    }
    const fail = (reason) => ({ ...row, reason });

    // 1. build the starting stage into <runBase>/<id>/repo (the script takes the path relative to the repo root)
    const relRepo = posix(path.relative(repoRoot, repo));
    const build = await powershell(exec, buildScript, ['-Stage', caseDef.stage, '-Path', relRepo], { cwd: repoRoot });
    if (build.status !== 0) return fail(`build failed: exit code ${build.status}: ${String(build.stderr ?? '').trim().slice(0, 300)}`);

    try {
      // 2. the defect patch (validate)
      if (caseDef.defectPatch) {
        const patch = path.join(benchmarkDir, caseDef.defectPatch);
        const applied = await exec({ command: 'git', args: ['apply', '--whitespace=nowarn', patch], cwd: repo });
        if (applied.status !== 0) return fail(`the defect patch did not apply: ${String(applied.stderr ?? '').trim().slice(0, 300)}`);
        // The validate command tests a throwaway checkout of the last commit, so the defect must be committed to be in the tested code.
        const committed = await exec({ command: 'git', args: ['-c', 'user.name=testuser', '-c', 'user.email=testuser@example.com', 'commit', '-q', '-a', '-m', 'mock: seeded defect'], cwd: repo });
        if (committed.status !== 0) return fail(`the defect commit failed: ${String(committed.stderr ?? '').trim().slice(0, 300)}`);
      }
      // 3. commands under test names, 4. the arm's agent models in the project copies, then what overrides them
      installTestCommands(repo);
      writeArmAgentModels(path.join(repo, '.claude', 'agents'), armDef.agents);
      removeOverrides(repo);
    } catch (e) {
      return fail(`setup failed: ${e.message}`);
    }

    // 5. the session. Flags are recorded by wrapping exec, so loaded.json names the ones really used.
    let sessionArgs = [];
    const recordingExec = (call) => {
      if (call.command === 'claude') sessionArgs = call.args;
      return exec(call);
    };
    // The session's budget is the case's, lowered to what is left under --max-cost-usd.
    const budgetUsd = sessionBudget(caseDef.maxBudgetUsd, job.remainingUsd);
    const limitMs = timeoutMs ?? (caseDef.timeoutMinutes ?? 30) * 60000;
    const startedAt = clock();
    const session = await runSession(recordingExec, { model: armDef.orchestrator, tools: caseDef.tools, budgetUsd, prompt: caseDef.prompt, cwd: repo }, { timeoutMs: limitMs });
    const measuredMinutes = (clock() - startedAt) / 60000;
    const streamFile = path.join(runDir, 'stream.jsonl');
    fs.writeFileSync(streamFile, session.stdout ?? '');
    fs.writeFileSync(path.join(runDir, 'stderr.log'), session.stderr ?? '');

    const events = parseStream(session.stdout ?? '', { lenient: true });
    const observed = readRun(events, { measuredMinutes });
    fs.writeFileSync(path.join(runDir, 'loaded.json'), `${JSON.stringify({ init: observed.init, claudeFlags: sessionArgs, settingSources: 'project', files: loadedFileHashes(repo) }, null, 2)}\n`);

    if (observed.result) {
      row.cost_usd = observed.result.costUsd ?? '';
      row.input_tokens = observed.result.inputTokens;
      row.output_tokens = observed.result.outputTokens;
      row.minutes = observed.result.minutes ?? '';
    }

    // 6. validity (the bound first), then the score only for a valid run
    const bound = boundReason(session, { timeoutMs: limitMs, budgetUsd });
    if (bound) return { ...row, reason: bound };
    const validity = checkValidity(observed, armDef, agentFileModels(agentsDir));
    if (!validity.valid) return { ...row, reason: validity.reasons.join('; ') };
    try {
      const score = caseDef.scorer === 'apply'
        ? await scoreApply({ runDir: repo, exec, caseDef })
        : scoreValidationFile({ runDir: repo, caseDef });
      return { ...row, valid: true, quality: Math.round(score.quality * 1000) / 1000 };
    } catch (e) {
      return { ...row, reason: `scoring failed: ${e.message}` };
    }
  };
}
