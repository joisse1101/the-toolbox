// Starts an MCP server on its standard input and output, asks it for its tools and stops it. Each message is one line of JSON.

import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { asProgram } from './program.mjs';

const PROTOCOL = '2025-06-18';
const ANSWER_MS = 30000;

// -> the names of the tools of the server that `entry` ({ command, args }) starts.
export function listTools(entry, { timeoutMs = ANSWER_MS } = {}) {
  const program = asProgram(entry.command);
  const child = spawn(program.command, [...program.args, ...entry.args], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  // The server writes notes to stderr that are not errors, so it is shown only when no answer comes.
  let notes = '';
  child.stderr.on('data', (chunk) => (notes += chunk));
  // A server that ends early closes the pipe; its end is reported below.
  child.stdin.on('error', () => {});

  const send = (message) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  const tools = [];
  let timer;

  const answered = new Promise((resolve, reject) => {
    const fail = (why) => reject(new Error(`FigCraft's server ${why}${notes.trim() ? `: ${notes.trim()}` : ''}`));
    timer = setTimeout(() => fail(`gave no answer within ${timeoutMs / 1000} seconds`), timeoutMs);
    child.on('error', (error) => fail(`could not be started (${error.message})`));
    child.on('close', (code) => fail(`ended before it listed its tools (exit code ${code})`));
    createInterface({ input: child.stdout }).on('line', (line) => {
      if (!line.startsWith('{')) return;
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        return fail(`sent a line that is not JSON: ${line}`);
      }
      // A request or notice from the server has a method and is not an answer.
      if (message.method) return;
      if (message.error) return fail(`answered with an error: ${message.error.message}`);
      if (message.id === 1) {
        send({ method: 'notifications/initialized' });
        send({ id: 2, method: 'tools/list' });
      } else if (message.id === 2) {
        tools.push(...message.result.tools.map((tool) => tool.name));
        const cursor = message.result.nextCursor;
        if (cursor) send({ id: 2, method: 'tools/list', params: { cursor } });
        else resolve(tools);
      }
    });
    send({ id: 1, method: 'initialize', params: { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'figcraft-check', version: '1' } } });
  });

  return answered.finally(() => {
    clearTimeout(timer);
    child.kill();
  });
}
