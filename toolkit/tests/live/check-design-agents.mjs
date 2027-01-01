#!/usr/bin/env node
// Checks live that the two design agents can open, read and render an artboard, and that ui-designer can change and save one:
//   node toolkit/tests/live/check-design-agents.mjs
// It makes a FigCraft file under .scratch/design-agents/, starts one headless Claude Code session there with the agent files of this repo
// and a FigCraft connection limited to that folder, and writes the record .scratch/agents/design-agents.md. It costs model tokens, so no
// test suite runs it. It never opens a real design file.
// Exit codes: 0 both agents could read; 1 the check could not run; 3 an agent could not read.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { findClaude, serverEntry } from '../../skills/jois-figcraft-convert/figcraft/claude-entry.mjs';
import { findFigcraft } from '../../skills/jois-figcraft-convert/figcraft/cli.mjs';
import { startServer } from '../story/helpers/figcraft-server.mjs';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const WORK = path.join(REPO, '.scratch', 'design-agents');
const RECORD = path.join(REPO, '.scratch', 'agents', 'design-agents.md');
const AGENTS = ['ui-designer', 'artboard-reviewer'];
const ARTBOARD = 'signup-form-default-desktop';
const TITLE = 'Create a mock account';
const NEW_TITLE = 'Create your mock account';
const RUN_MS = 600000;

async function makeFile(cli, file) {
  const server = await startServer(cli, WORK);
  try {
    const page = (await server.command('page.add', { name: 'signup' })).id;
    const parent = (await server.command('node.create', { type: 'frame', parent: page, name: ARTBOARD, width: 1440, height: 900 })).id;
    await server.command('node.create', { type: 'text', parent, x: 40, y: 40, text: TITLE });
    await server.call('save_file', { path: file });
  } finally {
    await server.stop();
  }
}

const savedTitle = async (cli, file) => {
  const server = await startServer(cli, WORK);
  try {
    await server.call('open_file', { path: file });
    const { pages } = await server.call('inspect_document', { outline: true, allPages: true, depth: 2 });
    return pages.find((page) => page.name === 'signup').children[0].children[0].characters;
  } finally {
    await server.stop();
  }
};

const REPORT = 'End your reply with one line: "check: <success or failure> | <the FigCraft calls you used, or the reason of the failure>". The reason is one of: tool not available, permission prompt, tool deferred and not loaded, wrong call, folder outside the connection\'s limit, or the error text.';
const prompt = (file) => `This checks whether two agents can use a design file. Start the agent ui-designer in the foreground with its brief, wait for it, then start the agent artboard-reviewer in the foreground with its brief. Then print the last line of each reply, each after the agent's name. Do nothing yourself when an agent fails.

Brief for ui-designer: This is a check and not a design run, so read no conventions file. File: ${file}. Read the artboard ${ARTBOARD}, render it, change its text "${TITLE}" to "${NEW_TITLE}" and save. ${REPORT}

Brief for artboard-reviewer: This is a check and not a review round, so report no findings. File: ${file}. Read the artboard ${ARTBOARD}, render it and quote the text you see in the picture. ${REPORT}`;

// -> the agent's own reply, from the events of the session.
function replyOf(events, agent) {
  const content = (event) => [].concat(event.message?.content ?? []);
  const call = events.flatMap(content).find((part) => part.type === 'tool_use' && part.input?.subagent_type === agent);
  const result = call && events.flatMap(content).find((part) => part.type === 'tool_result' && part.tool_use_id === call.id);
  return result ? [].concat(result.content).map((part) => part.text ?? part).join('\n') : '';
}

async function main() {
  const cli = findFigcraft();
  const claude = findClaude();
  if (!claude) throw new Error('the claude command was not found');
  fs.rmSync(WORK, { recursive: true, force: true });
  fs.mkdirSync(path.join(WORK, '.claude', 'agents'), { recursive: true });
  fs.mkdirSync(path.dirname(RECORD), { recursive: true });
  // The project's agent files go before the user's, so the session uses these.
  for (const agent of AGENTS) fs.copyFileSync(path.join(REPO, 'toolkit', 'agents', `${agent}.md`), path.join(WORK, '.claude', 'agents', `${agent}.md`));
  const file = path.join(WORK, 'mock.figcraft');
  await makeFile(cli, file);
  const config = path.join(WORK, 'mcp.json');
  fs.writeFileSync(config, JSON.stringify({ mcpServers: { figcraft: serverEntry(cli, WORK) } }));

  const args = ['-p', '--model', 'sonnet', '--strict-mcp-config', '--mcp-config', config, '--allowedTools', 'Agent,Bash(sha256sum *),mcp__figcraft', '--output-format', 'stream-json', '--verbose'];
  const run = spawnSync(claude.command, [...claude.args, ...args], { cwd: WORK, input: prompt(file), encoding: 'utf8', timeout: RUN_MS, maxBuffer: 256 * 1024 * 1024, windowsHide: true });
  if (run.error || run.status !== 0) throw new Error(`the session failed: ${run.error?.message ?? run.stderr.trim()}`);
  const events = run.stdout.split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line));

  const isSaved = (await savedTitle(cli, file)) === NEW_TITLE;
  const rows = AGENTS.map((agent) => {
    const said = replyOf(events, agent).match(/check:\s*(success|failure)\s*\|\s*(.+)/i);
    const row = { agent, ok: said?.[1].toLowerCase() === 'success', detail: said?.[2].trim() ?? 'the agent gave no check line' };
    // The designer's own word is not enough: the saved file must hold the change.
    return agent === 'ui-designer' && row.ok && !isSaved ? { agent, ok: false, detail: 'the saved file does not hold the change' } : row;
  });
  const lines = rows.map(({ agent, ok, detail }) => `- ${agent}: ${ok ? 'success' : 'failure'}, ${detail}`);
  fs.writeFileSync(RECORD, `# Can the design agents use a FigCraft file?\n\n${new Date().toISOString()}\n\n${lines.join('\n')}\n`);
  console.log(`${lines.join('\n')}\nrecord: ${path.relative(REPO, RECORD)}`);
  return rows.every((row) => row.ok) ? 0 : 3;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
