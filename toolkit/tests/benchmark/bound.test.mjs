import test from 'node:test';
import assert from 'node:assert/strict';
import { boundReason, runSession } from '../../benchmark/lib/bound.mjs';
import { needsShell } from '../../benchmark/lib/exec.mjs';
import { fixture, stubExec } from './helpers.mjs';

const options = { model: 'sonnet', tools: ['Read', 'Agent'], budgetUsd: 0.5, prompt: 'mock prompt', cwd: '.scratch/benchmark/mock1' };

test('a stubbed claude that outlasts the timeout is stopped and recorded invalid with the timeout as the reason', async () => {
  let aborted = false;
  // Waits far longer than the timeout; stops early only when the runner aborts it, like the real exec does.
  const exec = stubExec(({ signal }) => new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ status: 0, stdout: fixture('streams', 'valid.jsonl'), stderr: '', aborted: false }), 5000);
    signal.addEventListener('abort', () => { aborted = true; clearTimeout(timer); resolve({ status: null, stdout: '{"type":"system","subtype":"init"', stderr: '', aborted: true }); });
  }));
  const started = Date.now();
  const out = await runSession(exec, options, { timeoutMs: 60 });
  assert.ok(Date.now() - started < 3000);
  assert.equal(out.timedOut, true);
  assert.equal(aborted, true);
  assert.match(boundReason(out, { timeoutMs: 60, budgetUsd: 0.5 }), /^timeout: the run passed/);
});

test('a stub that ignores the signal still loses the race', async () => {
  const exec = stubExec(() => new Promise(() => {}));
  const out = await runSession(exec, options, { timeoutMs: 30 });
  assert.equal(out.timedOut, true);
});

test('the session gets the budget flag, the isolation flags and the prompt on standard input', async () => {
  const exec = stubExec(() => ({ status: 0, stdout: fixture('streams', 'valid.jsonl'), stderr: '', aborted: false }));
  const out = await runSession(exec, options, { timeoutMs: 1000 });
  const [call] = exec.calls;
  assert.equal(call.command, 'claude');
  assert.equal(call.input, 'mock prompt');
  for (const flag of ['-p', '--strict-mcp-config', '--no-session-persistence', '--verbose']) assert.ok(call.args.includes(flag), flag);
  assert.equal(call.args[call.args.indexOf('--max-budget-usd') + 1], '0.5');
  assert.equal(call.args[call.args.indexOf('--setting-sources') + 1], 'project');
  assert.equal(call.args[call.args.indexOf('--output-format') + 1], 'stream-json');
  assert.equal(out.timedOut, false);
  assert.equal(boundReason(out, { timeoutMs: 1000, budgetUsd: 0.5 }), null);
});

test('a stubbed claude that reports a budget stop is recorded invalid with the budget as the reason', async () => {
  const exec = stubExec(() => ({ status: 1, stdout: fixture('streams', 'budget-stop.jsonl'), stderr: '', aborted: false }));
  const out = await runSession(exec, options, { timeoutMs: 1000 });
  assert.equal(out.timedOut, false);
  const reason = boundReason(out, { timeoutMs: 1000, budgetUsd: 0.5 });
  assert.match(reason, /^budget: the session stopped at its limit of \$0\.5/);
  assert.match(reason, /Reached maximum budget/);
});

test('no result event is its own reason', () => {
  assert.match(boundReason({ timedOut: false, stdout: '', status: 1 }, { timeoutMs: 1, budgetUsd: 1 }), /no result event \(exit code 1\)/);
});

test('a session that never started gives its error output as the reason', () => {
  const reason = boundReason({ timedOut: false, stdout: '', stderr: 'spawn claude ENOENT', status: null }, { timeoutMs: 1, budgetUsd: 1 });
  assert.equal(reason, 'no result event (exit code null): spawn claude ENOENT');
});

test('on Windows the launcher-script commands start through a shell, and PowerShell and git do not', () => {
  for (const command of ['npm', 'npx', 'claude']) assert.equal(needsShell(command, 'win32'), true, command);
  for (const command of ['powershell', 'git']) assert.equal(needsShell(command, 'win32'), false, command);
  assert.equal(needsShell('claude', 'linux'), false);
});

test('a budget stop in a result event that is not the first is recorded as the budget reason', () => {
  const reason = boundReason({ timedOut: false, stdout: fixture('streams', 'multi-result.jsonl'), stderr: '', status: 1 }, { timeoutMs: 1000, budgetUsd: 1 });
  assert.match(reason, /^budget: the session stopped at its limit of \$1 \(Reached maximum budget/);
  assert.equal(boundReason({ timedOut: false, stdout: fixture('streams', 'multi-result-ok.jsonl'), stderr: '', status: 0 }, { timeoutMs: 1000, budgetUsd: 1 }), null);
});
