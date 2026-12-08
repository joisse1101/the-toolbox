import test from 'node:test';
import assert from 'node:assert/strict';
import { checkValidity, modelMatches, parseStream, readRun } from '../../benchmark/lib/stream.mjs';
import { agentFileModels } from '../../benchmark/lib/agents.mjs';
import { AGENTS_DIR } from '../../benchmark/lib/paths.mjs';
import { fixture } from './helpers.mjs';

const load = (name) => readRun(parseStream(fixture('streams', `${name}.jsonl`)));
const arm = { orchestrator: 'sonnet', agents: { 'task-applier': 'haiku' } };
const fileModels = agentFileModels(AGENTS_DIR);

test('a valid run: the agent ran on the arm model, no model argument passed', () => {
  const run = load('valid');
  assert.deepEqual(run.calls.map((c) => [c.agent, c.passedModel, c.models]), [['task-applier', false, ['claude-haiku-5-5']]]);
  assert.deepEqual(checkValidity(run, arm, fileModels), { valid: true, reasons: [] });
});

test('init gives names of commands, skills and agents, and says it holds no source', () => {
  const { init } = load('valid');
  assert.deepEqual(init.commands, ['jois-code-test:apply', 'jois-code-test:validate', 'jois-git-test:stage']);
  assert.ok(init.agents.includes('task-applier'));
  assert.deepEqual(init.skills, ['jois-story-plan']);
  assert.deepEqual(init.plugins, [{ name: 'mock-plugin', source: 'builtin' }]);
  assert.equal(init.model, 'claude-sonnet-5-5');
  assert.equal(init.claudeCodeVersion, '2.1.337');
  assert.match(init.note, /no source/);
});

test('the result event gives cost, tokens (cache counted as input), minutes and the stop reason', () => {
  const { result } = load('valid');
  assert.equal(result.costUsd, 1.25);
  assert.equal(result.inputTokens, 40 + 3000 + 9000);
  assert.equal(result.outputTokens, 700);
  assert.equal(result.minutes, 3);
  assert.equal(result.subtype, 'success');
  assert.equal(result.terminalReason, 'completed');
  assert.equal(result.isError, false);
  const stop = load('budget-stop').result;
  assert.deepEqual([stop.subtype, stop.terminalReason, stop.isError, stop.errors], ['error_max_budget_usd', 'budget_exhausted', true, ['Reached maximum budget ($0.5)']]);
});

test('an agent on another model makes the run invalid and the reason names both models', () => {
  const v = checkValidity(load('wrong-model'), arm, fileModels);
  assert.equal(v.valid, false);
  assert.deepEqual(v.reasons, ['agent task-applier ran on claude-sonnet-5-5, the arm says haiku']);
});

test('a call that passed model is invalid even when the agent ran on the arm model', () => {
  const run = load('model-passed');
  assert.equal(run.calls[0].passedModel, true);
  assert.deepEqual(run.calls[0].models, ['claude-haiku-5-5']);
  const v = checkValidity(run, arm, fileModels);
  assert.equal(v.valid, false);
  assert.match(v.reasons[0], /passed a model argument \(haiku\)/);
  assert.equal(v.reasons.length, 1);
});

test('background calls with no parent id do not count', () => {
  const run = load('background-haiku');
  assert.deepEqual(run.calls[0].models, ['claude-haiku-5-5']);
  assert.equal(checkValidity(run, arm, fileModels).valid, true);
  // The same background Haiku calls do not rescue an agent that ran on the wrong model.
  assert.equal(checkValidity(run, { orchestrator: 'sonnet', agents: { 'task-applier': 'opus' } }, fileModels).valid, false);
});

test('an agent that never ran makes the run invalid', () => {
  const v = checkValidity(load('never-ran'), arm, fileModels);
  assert.equal(v.valid, false);
  assert.deepEqual(v.reasons, ['agent task-applier never ran']);
});

test('an Agent call with no parent-tagged assistant message is unproven and invalid', () => {
  const v = checkValidity(load('unproven'), arm, fileModels);
  assert.equal(v.valid, false);
  assert.match(v.reasons[0], /model of agent task-applier could not be seen/);
});

test('an agent the arm does not name is checked against its toolkit agent file', () => {
  const run = load('valid');
  const noAgents = { orchestrator: 'sonnet', agents: {} };
  // task-applier's file says sonnet, and the fixture's agent ran on haiku.
  const v = checkValidity(run, noAgents, fileModels);
  assert.equal(v.valid, false);
  assert.match(v.reasons[0], /ran on claude-haiku-5-5, the arm says sonnet/);
  assert.equal(checkValidity(run, noAgents, { 'task-applier': 'haiku' }).valid, true);
  // An agent with no file model (a built-in) is not checked.
  assert.equal(checkValidity(run, noAgents, {}).valid, true);
});

test('the Task tool name counts as an Agent call', () => {
  assert.equal(checkValidity(load('task-call'), arm, fileModels).valid, true);
});

test('the init model is checked against the orchestrator, and an alias matches a model id containing it', () => {
  const v = checkValidity(load('orchestrator-other'), arm, fileModels);
  assert.deepEqual(v.reasons, ['the session ran on claude-opus-5-5, the arm says sonnet']);
  assert.equal(modelMatches('sonnet', 'claude-sonnet-5-5'), true);
  assert.equal(modelMatches('claude-sonnet-5-5', 'claude-sonnet-5-5'), true);
  assert.equal(modelMatches('haiku', 'claude-sonnet-5-5'), false);
});

test('a stream with a bad line throws and names the line; a cut last line is tolerated when lenient', () => {
  assert.throws(() => parseStream('{"a":1}\nnot json\n{"b":2}'), /line 2/);
  assert.deepEqual(parseStream('{"a":1}\n{"b":', { lenient: true }), [{ a: 1 }]);
  assert.throws(() => parseStream('{"a":1}\n{"b":'), /line 2/);
});

test('several result events: the last one gives the stop reason, cost is the largest total, tokens sum modelUsage over all models', () => {
  const events = parseStream(fixture('streams', 'multi-result-ok.jsonl'));
  assert.equal(events.filter((e) => e.type === 'result').length, 2);
  const { result } = readRun(events);
  assert.equal(result.subtype, 'success');
  assert.equal(result.costUsd, 1.5);
  // sonnet 40 + 9000 + 3000 and the background agent's haiku 10 + 500 + 200; the per-segment usage is not used.
  assert.equal(result.inputTokens, 12750);
  assert.equal(result.outputTokens, 700);
  // No measured time: the segments' durations are summed (1 + 2 minutes).
  assert.equal(result.minutes, 3);
  assert.equal(result.budgetStop, false);
});

test('the last result event wins over an earlier one, and a budget stop in a later result is seen', () => {
  const { result } = readRun(parseStream(fixture('streams', 'multi-result.jsonl')));
  assert.deepEqual([result.subtype, result.terminalReason, result.isError], ['error_max_budget_usd', 'budget_exhausted', true]);
  assert.equal(result.budgetStop, true);
  assert.deepEqual(result.budgetErrors, ['Reached maximum budget ($1)']);
  const events = parseStream(fixture('streams', 'multi-result-ok.jsonl'));
  const results = events.filter((e) => e.type === 'result');
  results[1].total_cost_usd = 1.4;
  assert.equal(readRun(events).result.costUsd, 1.5, 'the largest total counts, not the last');
  // A budget stop in the middle still counts when the last result is a success.
  results[0].subtype = 'error_max_budget_usd';
  const mid = readRun(events).result;
  assert.equal(mid.subtype, 'success');
  assert.equal(mid.budgetStop, true);
});

test('the measured time replaces duration_ms, and modelUsage with no token counts falls back to usage', () => {
  const events = parseStream(fixture('streams', 'multi-result-ok.jsonl'));
  assert.equal(readRun(events, { measuredMinutes: 7.456 }).result.minutes, 7.46);
  for (const e of events) if (e.type === 'result') e.modelUsage = { 'claude-sonnet-5-5': { costUSD: 1 } };
  const { result } = readRun(events);
  assert.equal(result.inputTokens, 1 + 1 + 1);
  assert.equal(result.outputTokens, 5);
});
