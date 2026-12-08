// The cost bound of one run: a wall-clock timeout, and the CLI's budget flag (--max-budget-usd, found by the spike).
import { claudeSession } from './exec.mjs';
import { parseStream, readResult } from './stream.mjs';

// Runs the session through `exec`. The timeout is enforced here as well as by exec: the signal fires at the timeout, and a stub that ignores it still loses the race.
export async function runSession(exec, options, { timeoutMs }) {
  const controller = new AbortController();
  let timedOut = false;
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
      resolve({ status: null, stdout: '', stderr: '', aborted: true });
    }, timeoutMs);
  });
  try {
    const out = await Promise.race([claudeSession(exec, { ...options, signal: controller.signal }), timeout]);
    return { ...out, timedOut };
  } finally {
    clearTimeout(timer);
  }
}

// Why a run is invalid because of its bound, or null. Timeout wins; then the budget stop; then any other session error.
export function boundReason({ timedOut, stdout, status }, { timeoutMs, budgetUsd }) {
  if (timedOut) return `timeout: the run passed ${Math.round((timeoutMs / 60000) * 100) / 100} minutes and was stopped`;
  const result = readResult(parseStream(stdout ?? '', { lenient: true }));
  if (result && (result.subtype === 'error_max_budget_usd' || result.terminalReason === 'budget_exhausted')) {
    return `budget: the session stopped at its limit of $${budgetUsd} (${result.errors[0] ?? 'budget_exhausted'})`;
  }
  if (!result) return `no result event (exit code ${status})`;
  if (result.isError || result.subtype !== 'success') return `session error: ${result.subtype} (${result.terminalReason})`;
  return null;
}
