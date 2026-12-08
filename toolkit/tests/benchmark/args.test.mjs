import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { armLabel, checkCase, loadCases, parseArgs, UsageError } from '../../benchmark/lib/args.mjs';
import { agentFileModels, withAgentModel, writeArmAgentModels } from '../../benchmark/lib/agents.mjs';
import { AGENTS_DIR, CASES_DIR } from '../../benchmark/lib/paths.mjs';
import { scratchDir } from './helpers.mjs';

test('defaults: three runs, no consent, no limit', () => {
  const a = parseArgs(['--case', 'apply', '--orchestrator', 'opus']);
  assert.equal(a.runs, 3);
  assert.equal(a.yes, false);
  assert.equal(a.maxCostUsd, null);
  assert.deepEqual(a.agents, {});
  assert.equal(armLabel(a), 'orch=opus');
});

test('repeated --agent makes one arm', () => {
  const a = parseArgs(['--case', 'apply', '--orchestrator', 'opus', '--agent', 'task-applier=sonnet', '--agent', 'code-validator=haiku', '--runs', '5', '--yes', '--max-cost-usd', '12.5']);
  assert.deepEqual(a.agents, { 'task-applier': 'sonnet', 'code-validator': 'haiku' });
  assert.equal(a.runs, 5);
  assert.equal(a.yes, true);
  assert.equal(a.maxCostUsd, 12.5);
  assert.equal(armLabel(a), 'orch=opus;task-applier=sonnet;code-validator=haiku');
});

test('an unknown agent stops the runner and names it', () => {
  assert.throws(() => parseArgs(['--case', 'apply', '--orchestrator', 'opus', '--agent', 'mock-agent=haiku']), (e) => e instanceof UsageError && /mock-agent/.test(e.message));
});

test('bad values are refused', () => {
  const base = ['--case', 'apply', '--orchestrator', 'opus'];
  assert.throws(() => parseArgs([...base, '--runs', '0']), UsageError);
  assert.throws(() => parseArgs([...base, '--runs', '1.5']), UsageError);
  assert.throws(() => parseArgs([...base, '--agent', 'task-applier']), UsageError);
  assert.throws(() => parseArgs([...base, '--max-cost-usd', 'abc']), UsageError);
  assert.throws(() => parseArgs([...base, '--bogus']), UsageError);
  assert.throws(() => parseArgs(['--orchestrator', 'opus']), /--case is required/);
  assert.throws(() => parseArgs(['--case', 'apply']), /--orchestrator is required/);
});

test('a case file missing a field is refused and the file and field are named', () => {
  const dir = scratchDir('args-');
  try {
    const full = { stage: 'planned', prompt: 'p', tools: ['Read'], scorer: 'apply' };
    for (const field of ['stage', 'prompt', 'tools', 'scorer']) {
      const partial = { ...full };
      delete partial[field];
      fs.writeFileSync(path.join(dir, 'mockcase.json'), JSON.stringify(partial));
      assert.throws(() => loadCases(['mockcase'], dir), (e) => e instanceof UsageError && e.message.includes('mockcase.json') && e.message.includes(`"${field}"`), field);
    }
    fs.writeFileSync(path.join(dir, 'mockcase.json'), JSON.stringify(full));
    assert.equal(loadCases(['mockcase'], dir)[0].name, 'mockcase');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert.throws(() => checkCase('x', { stage: 'planned', prompt: 'p', tools: [], scorer: 'apply' }), /"tools"/);
});

test('the cases folder holds apply (at planned) and validate, and no run case', () => {
  const files = fs.readdirSync(CASES_DIR).filter((f) => f.endsWith('.json')).sort();
  assert.deepEqual(files, ['apply.json', 'validate.json']);
  assert.throws(() => loadCases(['run']), (e) => e instanceof UsageError && /run\.json/.test(e.message));
  const all = loadCases(['all']);
  assert.deepEqual(all.map((c) => c.name), ['apply', 'validate']);
  assert.equal(all[0].stage, 'planned');
  assert.equal(all[1].stage, 'validated');
  for (const c of all) assert.match(c.prompt, /never pass a model parameter/i);
});

test('an arm writes its model into the project copy of an agent file and leaves the toolkit file alone', () => {
  const before = fs.readFileSync(path.join(AGENTS_DIR, 'code-validator.md'), 'utf8');
  const dir = scratchDir('args-agents-');
  try {
    fs.copyFileSync(path.join(AGENTS_DIR, 'code-validator.md'), path.join(dir, 'code-validator.md'));
    // opus is the one model no toolkit agent declares, so the change is visible whatever the record says
    writeArmAgentModels(dir, { 'code-validator': 'opus' });
    const text = fs.readFileSync(path.join(dir, 'code-validator.md'), 'utf8');
    assert.match(text, /^model: opus$/m);
    assert.equal(text, before.replace(/^model: .*$/m, 'model: opus'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert.equal(fs.readFileSync(path.join(AGENTS_DIR, 'code-validator.md'), 'utf8'), before);
  assert.equal(agentFileModels(AGENTS_DIR)['test-runner'], 'haiku');
  assert.match(withAgentModel('---\nname: x\n---\nbody model: no\n', 'opus'), /name: x\nmodel: opus\n---/);
});
