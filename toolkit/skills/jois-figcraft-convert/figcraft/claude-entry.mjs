// The FigCraft entry in the user's own Claude Code settings, read and added through the `claude` command only.

import path from 'node:path';
import { asProgram, isFile, pathFolders, run } from './program.mjs';

export const ENTRY_NAME = 'figcraft';
export const CLAUDE_VARIABLE = 'FIGCRAFT_CLAUDE';
// `claude mcp get` also starts the server to say whether it connects, which takes a few seconds.
const CLAUDE_MS = 45000;
const NO_ENTRY = /no mcp server/i;
const SCOPES = { user: 'user', local: 'local', project: 'project' };

// -> what the entry starts: FigCraft's MCP server with no window, reading and writing in one folder.
export const serverEntry = (cli, folder) => ({
  command: cli,
  args: ['mcp', '--headless', '--automation-read-root', folder, '--automation-write-root', folder],
});

export const addArguments = ({ command, args }) => ['mcp', 'add', '--scope', 'user', ENTRY_NAME, '--', command, ...args];

// -> how to start Claude Code, or null when it is not found. On Windows npm installs it as a .cmd file, which only a shell can start,
// so the program that file runs is started instead.
export function findClaude(env = process.env, platform = process.platform) {
  if (env[CLAUDE_VARIABLE]) return asProgram(path.resolve(env[CLAUDE_VARIABLE]));
  for (const folder of pathFolders(env, platform)) {
    if (platform !== 'win32') {
      if (isFile(path.join(folder, 'claude'))) return asProgram(path.join(folder, 'claude'));
      continue;
    }
    if (isFile(path.join(folder, 'claude.exe'))) return asProgram(path.join(folder, 'claude.exe'));
    if (!isFile(path.join(folder, 'claude.cmd'))) continue;
    const installed = path.join(folder, 'node_modules', '@anthropic-ai', 'claude-code');
    const program = [path.join(installed, 'bin', 'claude.exe'), path.join(installed, 'cli.js')].find(isFile);
    if (program) return asProgram(program);
  }
  return null;
}

// -> the entry that exists, as { scope, command, args (one string), text (what Claude Code printed) }, or null when there is none.
export async function readEntry(claude, env = process.env) {
  const { code, stdout, stderr } = await run(claude, ['mcp', 'get', ENTRY_NAME], { timeoutMs: CLAUDE_MS, env });
  const said = `${stdout}${stderr}`.trim();
  if (code !== 0) {
    if (NO_ENTRY.test(said)) return null;
    throw new Error(`claude mcp get ${ENTRY_NAME} failed (exit code ${code}): ${said}`);
  }
  const field = (name) => new RegExp(`^[ \\t]*${name}:[ \\t]*(.*?)[ \\t\\r]*$`, 'm').exec(stdout)?.[1] ?? '';
  const scope = /^(user|local|project)/i.exec(field('Scope'))?.[1].toLowerCase();
  return { scope: SCOPES[scope] ?? null, command: field('Command'), args: field('Args'), text: stdout.trim() };
}

export const isSameEntry = (found, wanted) =>
  found.scope === 'user' && found.command === wanted.command && found.args === wanted.args.join(' ');

export async function addEntry(claude, entry, env = process.env) {
  const { code, stdout, stderr } = await run(claude, addArguments(entry), { timeoutMs: CLAUDE_MS, env });
  if (code !== 0) throw new Error(`claude mcp add failed (exit code ${code}): ${`${stdout}${stderr}`.trim()}`);
}
