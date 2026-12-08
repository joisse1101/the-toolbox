// The live steps of one run, with every PowerShell, git, claude and npm call stubbed: no process starts and no model runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { main } from '../../benchmark/run-benchmark.mjs';
import { createRunOne, installTestCommands, newRunId, removeOverrides, renameReferences, sessionBudget, RUN_BASE, BUILD_SCRIPT } from '../../benchmark/lib/live.mjs';
import { loadCases } from '../../benchmark/lib/args.mjs';
import { agentModel } from '../../benchmark/lib/agents.mjs';
import { AGENTS_DIR, BENCHMARK_DIR } from '../../benchmark/lib/paths.mjs';
import { countTests, heldOutTestText } from '../../benchmark/lib/score-apply.mjs';
import { readResults } from '../../benchmark/lib/results.mjs';
import { FIXTURES, REPO, fixture, scratchDir, stubExec } from './helpers.mjs';

const arm = { orchestrator: 'sonnet', agents: { 'task-applier': 'haiku' } };
const jobFor = (name, run = 1) => ({ case: name, caseDef: loadCases([name])[0], run, arm: 'orch=sonnet;task-applier=haiku', armDef: arm });
const heldOutTotal = (() => {
  const c = loadCases(['apply'])[0];
  return countTests(heldOutTestText({ patch: c.heldOut.patch, testFile: c.heldOut.testFile }));
})();

// The stub: PowerShell "builds" by copying the fixture repo to the -Path it was given, claude answers with a fixture stream, npm passes.
function liveStub({ stream = fixture('streams', 'valid.jsonl'), onClaude } = {}) {
  return stubExec((call) => {
    if (call.command === 'powershell') {
      const target = path.join(REPO, call.args[call.args.indexOf('-Path') + 1]);
      fs.cpSync(path.join(FIXTURES, 'repos', 'installed'), target, { recursive: true });
    } else if (call.command === 'claude') {
      if (onClaude) onClaude(call);
      return { status: 0, stdout: stream, stderr: '', aborted: false };
    } else if (call.command === 'npm') {
      return call.args[0] === 'run' ? { status: 0, stdout: '' } : { status: 0, stdout: `Tests  ${heldOutTotal} passed (${heldOutTotal})` };
    }
    return { status: 0, stdout: '', stderr: '', aborted: false };
  });
}

const options = (base, extra = {}) => ({ runBase: base, gitHash: () => 'abc1234', now: () => new Date('2026-01-02T03:04:05Z'), ...extra });
const under = (child, parent) => path.relative(parent.toLowerCase(), child.toLowerCase()).split(path.sep)[0] !== '..' && !path.isAbsolute(path.relative(parent.toLowerCase(), child.toLowerCase()));

test('apply run: the build, session and scorer calls, the renamed commands and the arm model in the project copy', async () => {
  const base = scratchDir('live-');
  const toolkitAgentFile = path.join(AGENTS_DIR, 'task-applier.md');
  const toolkitBefore = fs.readFileSync(toolkitAgentFile);
  const exec = liveStub();
  const job = jobFor('apply');
  const ticks = [0, 180000];
  const row = await createRunOne(options(base, { clock: () => ticks.shift() }))(job, { exec });

  const [build, claude, ...npm] = exec.calls;
  const runDir = path.join(base, fs.readdirSync(base)[0]);
  const repo = path.join(runDir, 'repo');
  const rel = path.relative(REPO, repo).split(path.sep).join('/');

  // PowerShell: fixed start, the absolute script, the stage and the path inside .scratch
  assert.equal(build.command, 'powershell');
  assert.deepEqual(build.args, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', BUILD_SCRIPT, '-Stage', 'planned', '-Path', rel]);
  assert.ok(path.isAbsolute(build.args[4]));
  assert.match(rel, /^\.scratch\/[^/]+\/[0-9a-f]{4}\/repo$/);

  // claude: the flags of the spike, the prompt on stdin, the mock repo as cwd
  assert.equal(claude.command, 'claude');
  assert.deepEqual(claude.args, [
    '-p', '--model', 'sonnet', '--setting-sources', 'project', '--strict-mcp-config', '--no-session-persistence', '--output-format', 'stream-json', '--verbose',
    '--max-budget-usd', '8', '--allowedTools', ...job.caseDef.tools,
  ]);
  assert.equal(claude.input, job.caseDef.prompt);
  assert.equal(claude.cwd, repo);
  assert.match(claude.input, /\/jois-code-test:apply/);
  assert.deepEqual(npm.map((c) => [c.command, c.args[0]]), [['npm', 'run'], ['npm', 'test']]);
  assert.equal(exec.calls.some((c) => c.command === 'git'), false, 'no defect patch for apply');

  // commands renamed, references renamed, nothing of the old names left (jois-code-core-principles stays)
  const cmds = path.join(repo, '.claude', 'commands');
  assert.deepEqual(fs.readdirSync(cmds).sort(), ['jois-code-test', 'jois-git-test']);
  const apply = fs.readFileSync(path.join(cmds, 'jois-code-test', 'apply.md'), 'utf8');
  assert.match(apply, /\/jois-code-test:validate, then \/jois-code-test:review\. See jois-code-test:apply and jois-code-core-principles\./);
  assert.match(apply, /\/jois-git-test:stage/);
  assert.match(fs.readFileSync(path.join(cmds, 'jois-code-test', 'validate.md'), 'utf8'), /jois-code-test\/validate/);
  assert.match(fs.readFileSync(path.join(cmds, 'jois-git-test', 'stage.md'), 'utf8'), /\/jois-git-test:stage and read jois-git-commit-hygiene/);
  assert.match(fs.readFileSync(path.join(repo, '.claude', 'skills', 'jois-story-plan', 'SKILL.md'), 'utf8'), /\/jois-code-test:apply/);
  assert.match(fs.readFileSync(path.join(repo, '.claude', 'agents', 'task-applier.md'), 'utf8'), /\/jois-code-test:apply/);
  assert.match(fs.readFileSync(path.join(repo, '.claude', 'rules', 'jois-git-commit-hygiene.md'), 'utf8'), /\/jois-git-test:stage/);

  // overrides gone, the rest of settings.json kept
  assert.equal(fs.existsSync(path.join(repo, '.claude', 'rules', 'jois-env-subagents.md')), false);
  const settings = JSON.parse(fs.readFileSync(path.join(repo, '.claude', 'settings.json'), 'utf8'));
  assert.deepEqual(settings, { env: { KEEP_ME: '1' }, permissions: { allow: [] } });

  // the project agent declares the arm's model, the other agent and the toolkit's file are untouched
  const projectAgent = fs.readFileSync(path.join(repo, '.claude', 'agents', 'task-applier.md'), 'utf8');
  assert.equal(agentModel(projectAgent), 'haiku');
  assert.match(projectAgent, /Mention model: opus in the body only/);
  assert.equal(agentModel(fs.readFileSync(path.join(repo, '.claude', 'agents', 'code-validator.md'), 'utf8')), 'sonnet');
  assert.ok(toolkitBefore.equals(fs.readFileSync(toolkitAgentFile)), 'toolkit/agents/task-applier.md is byte-for-byte unchanged');
  assert.notEqual(agentModel(toolkitBefore.toString('utf8')), 'haiku');

  // the stream and the record sit beside the repo
  assert.equal(fs.readFileSync(path.join(runDir, 'stream.jsonl'), 'utf8'), fixture('streams', 'valid.jsonl'));
  const loaded = JSON.parse(fs.readFileSync(path.join(runDir, 'loaded.json'), 'utf8'));
  assert.deepEqual(loaded.claudeFlags, claude.args);
  assert.equal(loaded.settingSources, 'project');
  assert.ok(loaded.init.commands.includes('jois-code-test:apply'));
  assert.match(loaded.files['.claude/agents/task-applier.md'], /^[0-9a-f]{64}$/);
  assert.ok(loaded.files['.claude/commands/jois-code-test/apply.md']);
  assert.equal(fs.existsSync(path.join(repo, 'stream.jsonl')), false);

  // the row
  assert.equal(row.valid, true);
  assert.equal(row.reason, '');
  assert.equal(row.date, '2026-01-02');
  assert.equal(row.git_hash, 'abc1234');
  assert.match(row.versions, /^jois-code\/apply=[\d.]+;jois-code\/review=[\d.]+;jois-code\/validate=[\d.]+$/);
  assert.equal(row.cost_usd, 1.25);
  assert.equal(row.minutes, 3);
  assert.equal(row.output_tokens, 700);
  assert.equal(row.input_tokens, 40 + 3000 + 9000);
  assert.equal(row.quality, 1);
});

test('validate run: the defect patch is applied with git in the mock repo, then the validation is scored', async () => {
  const base = scratchDir('live-');
  const exec = liveStub({
    onClaude: (call) => {
      const dir = path.join(call.cwd, '.plans', 'habits', 'slices', 'streaks');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'validation.md'), fixture('validations', 'exact.md'));
    },
  });
  const row = await createRunOne(options(base))(jobFor('validate'), { exec });
  assert.deepEqual(exec.calls.map((c) => c.command), ['powershell', 'git', 'git', 'claude']);
  const [build, git, commit, claude] = exec.calls;
  assert.equal(build.args[build.args.indexOf('-Stage') + 1], 'validated');
  assert.deepEqual(git.args, ['apply', '--whitespace=nowarn', path.join(BENCHMARK_DIR, 'cases', 'validate-defect.patch')]);
  assert.equal(git.cwd, claude.cwd);
  // The defect is committed (with the placeholder identity) so that the validate command, which tests the last commit, sees it.
  assert.deepEqual(commit.args, ['-c', 'user.name=testuser', '-c', 'user.email=testuser@example.com', 'commit', '-q', '-a', '-m', 'mock: seeded defect']);
  assert.equal(commit.cwd, claude.cwd);
  assert.ok(fs.existsSync(git.args[2]));
  assert.equal(claude.args[claude.args.indexOf('--max-budget-usd') + 1], '4');
  assert.match(claude.input, /\/jois-code-test:validate/);
  assert.equal(row.valid, true);
  assert.equal(row.quality, 1);
});

test('a run on the wrong model is recorded invalid and is not scored', async () => {
  const base = scratchDir('live-');
  const exec = liveStub({ stream: fixture('streams', 'wrong-model.jsonl') });
  const row = await createRunOne(options(base))(jobFor('apply'), { exec });
  assert.equal(row.valid, false);
  assert.match(row.reason, /ran on/);
  assert.equal(row.quality, '');
  assert.equal(exec.calls.some((c) => c.command === 'npm'), false);
});

test('a failed defect commit is recorded invalid with its reason and starts no session', async () => {
  const base = scratchDir('live-');
  const exec = stubExec((call) => {
    if (call.command === 'powershell') fs.cpSync(path.join(FIXTURES, 'repos', 'installed'), path.join(REPO, call.args[call.args.indexOf('-Path') + 1]), { recursive: true });
    if (call.command === 'git' && call.args.includes('commit')) return { status: 1, stdout: '', stderr: 'nothing to commit', aborted: false };
    return { status: 0, stdout: '', stderr: '', aborted: false };
  });
  const row = await createRunOne(options(base))(jobFor('validate'), { exec });
  assert.equal(row.valid, false);
  assert.match(row.reason, /the defect commit failed: nothing to commit/);
  assert.equal(exec.calls.some((c) => c.command === 'claude'), false);
});

test('the minutes of a row are the time the runner measured around the session, not duration_ms', async () => {
  const base = scratchDir('live-');
  const ticks = [0, 90000];
  const row = await createRunOne(options(base, { clock: () => ticks.shift() }))(jobFor('apply'), { exec: liveStub() });
  assert.equal(row.minutes, 1.5);
});

test('a failed build is recorded invalid and starts no session', async () => {
  const base = scratchDir('live-');
  const exec = stubExec(() => ({ status: 1, stdout: '', stderr: 'boom', aborted: false }));
  const row = await createRunOne(options(base))(jobFor('apply'), { exec });
  assert.equal(row.valid, false);
  assert.match(row.reason, /build failed: exit code 1: boom/);
  assert.deepEqual(exec.calls.map((c) => c.command), ['powershell']);
});

test('nothing is started or written under ~/.claude', async () => {
  const base = scratchDir('live-');
  const home = path.join(os.homedir(), '.claude');
  const exec = liveStub();
  await createRunOne(options(base))(jobFor('apply'), { exec });
  for (const call of exec.calls) {
    for (const value of [call.cwd, ...(call.args ?? [])].filter((v) => typeof v === 'string')) {
      assert.equal(value.toLowerCase().includes(home.toLowerCase()), false, `${call.command}: ${value}`);
    }
    if (call.cwd) assert.ok(under(call.cwd, base) || under(call.cwd, REPO), `cwd ${call.cwd}`);
  }
  assert.equal(under(base, home), false);
  assert.equal(under(RUN_BASE, home), false);
});

test('the run id is 4 hex characters, regenerated while the folder exists, and the paths stay short', () => {
  const base = scratchDir('live-');
  fs.mkdirSync(path.join(base, 'aaaa'));
  const ids = ['aaaa', 'aaaa', 'bbbb'];
  assert.equal(newRunId(base, () => ids.shift()), 'bbbb');
  assert.match(newRunId(base), /^[0-9a-f]{4}$/);
  // What the runner adds under the repo root (.scratch/benchmark/<id>/repo) stays within 40 characters, so 220 remain for the checkout
  // path and the deep node_modules paths below the 260-character limit of Windows.
  const added = path.relative(REPO, path.join(RUN_BASE, newRunId(RUN_BASE), 'repo', 'app'));
  assert.ok(added.length <= 40, `${added} is ${added.length} characters`);
  assert.ok(260 - added.length >= 220);
});

test('references are renamed precisely and the settings file goes only when it is empty', () => {
  assert.equal(renameReferences('/jois-code:apply jois-code:run jois-git:stage a/jois-code/x'), '/jois-code-test:apply jois-code-test:run jois-git-test:stage a/jois-code-test/x');
  const same = 'jois-code-core-principles jois-git-commit-hygiene /jois-git-commit-hygiene xjois-code:y my-jois-code:z';
  assert.equal(renameReferences(same), same);

  const repo = scratchDir('live-');
  fs.mkdirSync(path.join(repo, '.claude', 'rules'), { recursive: true });
  fs.writeFileSync(path.join(repo, '.claude', 'settings.json'), '{"env":{"CLAUDE_CODE_SUBAGENT_MODEL":"sonnet"}}');
  fs.writeFileSync(path.join(repo, '.claude', 'rules', 'jois-env-subagents.md'), 'rule');
  assert.deepEqual(removeOverrides(repo), ['settings.json env CLAUDE_CODE_SUBAGENT_MODEL', 'settings.json (now empty)', 'rules/jois-env-subagents.md']);
  assert.equal(fs.existsSync(path.join(repo, '.claude', 'settings.json')), false);
  assert.throws(() => installTestCommands(repo), /no \.claude\/commands\/jois-code/);
});

test('main uses the runner steps for each job and appends the rows to the results file', async () => {
  const base = scratchDir('live-');
  const resultsFile = path.join(scratchDir('live-'), 'results.csv');
  const exec = liveStub();
  const out = [];
  const code = await main(['--case', 'apply', '--orchestrator', 'sonnet', '--agent', 'task-applier=haiku', '--runs', '2', '--yes', '--max-cost-usd', '20'], { exec, runOne: createRunOne(options(base)), resultsFile, out: (l) => out.push(l) });
  assert.equal(code, 0);
  const rows = readResults(resultsFile);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((r) => [r.case, r.arm, r.run, r.valid]), [['apply', 'orch=sonnet;task-applier=haiku', '1', 'true'], ['apply', 'orch=sonnet;task-applier=haiku', '2', 'true']]);
  assert.equal(fs.readdirSync(base).length, 2);
  assert.equal(exec.calls.filter((c) => c.command === 'claude').length, 2);
});

test('the session budget is the case budget, lowered to what is left under the cost limit', () => {
  assert.equal(sessionBudget(8, 6), 6);
  assert.equal(sessionBudget(4, 6), 4);
  assert.equal(sessionBudget(8, null), 8);
  assert.equal(sessionBudget(undefined, 2.5), 2.5);
});
