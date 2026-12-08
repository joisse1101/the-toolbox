// The one place that starts another program. Every PowerShell and `claude` call goes through the `exec` function the caller passes in,
// so a test replaces it and starts no process. The default below is the only code that spawns.
import { spawn, spawnSync } from 'node:child_process';

// exec({ command, args, input, cwd, signal, env }) -> Promise<{ status, stdout, stderr, aborted }>
// `signal` is an AbortSignal: when it fires the process tree is killed and the promise resolves with aborted: true.
// On Windows `npm`, `npx` and `claude` are launcher scripts (.cmd), which Node starts only through a shell. Every argument the runner passes is a plain word.
export function needsShell(command, platform = process.platform) {
  return platform === 'win32' && /^(npm|npx|claude)$/.test(command);
}

export function defaultExec({ command, args = [], input, cwd, signal, env }) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd, env: env ? { ...process.env, ...env } : process.env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, shell: needsShell(command) });
    let stdout = '';
    let stderr = '';
    let aborted = false;
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (e) => resolve({ status: null, stdout, stderr: `${stderr}${e.message}`, aborted }));
    child.on('close', (status) => resolve({ status, stdout, stderr, aborted }));
    child.stdin.on('error', () => {});
    child.stdin.end(input ?? '');
    if (signal) {
      const stop = () => {
        aborted = true;
        if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true });
        else child.kill('SIGKILL');
      };
      if (signal.aborted) stop();
      else signal.addEventListener('abort', stop, { once: true });
    }
  });
}

// PowerShell is always started the same way, so a script runs without the user's profile or policy.
export function powershell(exec, scriptPath, scriptArgs = [], options = {}) {
  return exec({ command: 'powershell', args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath, ...scriptArgs], ...options });
}

// `claude` gets the prompt on standard input, so a long prompt meets no command-line limit. Flags are the ones the spike found to hold.
export function claudeSession(exec, { model, tools, budgetUsd, prompt, cwd, signal }) {
  const args = ['-p', '--model', model, '--setting-sources', 'project', '--strict-mcp-config', '--no-session-persistence', '--output-format', 'stream-json', '--verbose'];
  if (budgetUsd) args.push('--max-budget-usd', String(budgetUsd));
  if (tools && tools.length) args.push('--allowedTools', ...tools);
  return exec({ command: 'claude', args, input: prompt, cwd, signal });
}
