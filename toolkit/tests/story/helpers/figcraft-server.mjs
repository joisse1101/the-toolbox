// FigCraft's own MCP server with no window, limited to one folder, and its tools called one at a time.

import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { serverEntry } from '../../../skills/jois-figcraft-convert/figcraft/claude-entry.mjs';

const ANSWER_MS = 60000;

// -> { call(tool, args), command(id, params), stop() }. A call gives the tool's answer as JSON and rejects with the tool's own error text.
export async function startServer(cli, folder) {
  const entry = serverEntry(cli, folder);
  const child = spawn(entry.command, entry.args, { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  const waiting = new Map();
  const ended = new Promise((resolve) => child.on('close', resolve));
  const failAll = (why) => {
    for (const { reject } of waiting.values()) reject(new Error(why));
    waiting.clear();
  };
  child.on('error', (error) => failAll(`FigCraft could not be started: ${error.message}`));
  child.on('close', () => failAll('FigCraft ended before it answered'));
  child.stdin.on('error', () => {});
  createInterface({ input: child.stdout }).on('line', (line) => {
    if (!line.startsWith('{')) return;
    const message = JSON.parse(line);
    const asked = waiting.get(message.id);
    if (!asked || message.method) return;
    waiting.delete(message.id);
    asked.resolve(message);
  });

  let last = 0;
  const send = (message) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  const request = (method, params) => {
    const id = ++last;
    let timer;
    const answer = new Promise((resolve, reject) => {
      waiting.set(id, { resolve, reject });
      timer = setTimeout(() => reject(new Error(`FigCraft gave no answer to ${method} within ${ANSWER_MS / 1000} s`)), ANSWER_MS);
      send({ id, method, params });
    });
    return answer.finally(() => clearTimeout(timer));
  };

  await request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'figcraft-test', version: '1' } });
  send({ method: 'notifications/initialized' });
  const call = async (name, args) => {
    const { error, result } = await request('tools/call', { name, arguments: args });
    const text = error ? error.message : (result.content.find((part) => part.type === 'text')?.text ?? '');
    if (error || result.isError) throw new Error(text);
    return JSON.parse(text);
  };
  return {
    call,
    command: (command, params = {}) => call('run_command', { command, params }),
    stop: () => {
      child.kill();
      return ended;
    },
  };
}
