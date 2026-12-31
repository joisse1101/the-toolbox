// connect.mjs run as a program, with a stand-in figcraft-cli and a stand-in claude command. The real `claude` is never started.

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CONNECT = fileURLToPath(new URL('../../skills/jois-figcraft-convert/connect.mjs', import.meta.url));
const TOOLS = ['open_file', 'save_file', 'inspect_document', 'get_node', 'design_context', 'screenshot', 'export', 'create_node', 'set_properties', 'batch', 'run_command', 'list_commands'];

// Answers --version and, as `mcp`, the two MCP requests of the check, listing the tools of MOCK_TOOLS.
const FIGCRAFT = `
import readline from 'node:readline';
if (process.argv[2] === '--version') console.log('figcraft-cli ' + process.env.MOCK_VERSION);
else {
  console.error('mock note');
  readline.createInterface({ input: process.stdin }).on('line', (line) => {
    const { id, method } = JSON.parse(line);
    const reply = (result) => console.log(JSON.stringify({ jsonrpc: '2.0', id, result }));
    if (method === 'initialize') reply({});
    if (method === 'tools/list') reply({ tools: process.env.MOCK_TOOLS.split(',').map((name) => ({ name })) });
  });
}
`;

// Keeps one entry in mock-entry.json beside itself and each call in mock-calls.txt, as \`claude mcp get\` and \`add\` would.
const CLAUDE = `
import fs from 'node:fs';
import path from 'node:path';
const here = path.dirname(process.argv[1]);
const file = path.join(here, 'mock-entry.json');
const args = process.argv.slice(2);
fs.appendFileSync(path.join(here, 'mock-calls.txt'), args[1] + '\\n');
if (args[1] === 'get') {
  if (!fs.existsSync(file)) { console.error('No MCP server found with name: "figcraft"'); process.exit(1); }
  const { command, rest } = JSON.parse(fs.readFileSync(file, 'utf8'));
  console.log('figcraft:\\n  Scope: User config (available in all your projects)\\n  Type: stdio\\n  Command: ' + command + '\\n  Args: ' + rest.join(' '));
}
if (args[1] === 'add') {
  const [command, ...rest] = args.slice(args.indexOf('--') + 1);
  fs.writeFileSync(file, JSON.stringify({ options: args.slice(2, args.indexOf('--')), command, rest }));
}
`;

// A temp folder with the two stand-ins, a home folder and a projects folder.
function setUp(t) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'figcraft-connect-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, 'home');
  const projects = path.join(root, 'mock projects');
  const cli = path.join(root, 'figcraft-cli.mjs');
  fs.mkdirSync(home);
  fs.mkdirSync(projects);
  fs.writeFileSync(cli, FIGCRAFT);
  fs.writeFileSync(path.join(root, 'claude.mjs'), CLAUDE);
  const env = {
    ...process.env,
    FIGCRAFT_CLI: cli,
    FIGCRAFT_CLAUDE: path.join(root, 'claude.mjs'),
    HOME: home,
    USERPROFILE: home,
    MOCK_VERSION: '0.21.0',
    MOCK_TOOLS: TOOLS.join(','),
  };
  const connect = (args, extra = {}) =>
    new Promise((resolve) => {
      execFile(process.execPath, [CONNECT, ...args], { env: { ...env, ...extra }, timeout: 30000 }, (error, stdout, stderr) =>
        resolve({ code: error ? error.code : 0, stdout, stderr }),
      );
    });
  const read = (name) => (fs.existsSync(path.join(root, name)) ? fs.readFileSync(path.join(root, name), 'utf8') : null);
  return { root, home, projects, cli, connect, read };
}

test('without --write the entry is printed and nothing is added', async (t) => {
  const { projects, connect, read } = setUp(t);
  const { code, stdout } = await connect(['--folder', projects]);
  assert.equal(code, 0);
  assert.match(stdout, /claude mcp add --scope user figcraft -- .*mcp --headless --automation-read-root ".*mock projects" --automation-write-root/);
  assert.match(stdout, /nothing changed/);
  assert.equal(read('mock-calls.txt'), 'get\n');
});

test('--write adds one user entry with the folder for reading and writing, and a second run changes nothing', async (t) => {
  const { projects, cli, connect, read } = setUp(t);
  assert.equal((await connect(['--folder', projects, '--write'])).code, 0);
  assert.deepEqual(JSON.parse(read('mock-entry.json')), {
    options: ['--scope', 'user', 'figcraft'],
    command: cli,
    rest: ['mcp', '--headless', '--automation-read-root', projects, '--automation-write-root', projects],
  });

  const again = await connect(['--folder', projects, '--write']);
  assert.equal(again.code, 0);
  assert.match(again.stdout, /already there/);
  assert.equal(read('mock-calls.txt'), 'get\nadd\nget\n');
});

test('an entry with other values is shown beside the new one and kept', async (t) => {
  const { root, projects, connect, read } = setUp(t);
  const old = JSON.stringify({ command: 'mock-old-cli', rest: ['mcp'] });
  fs.writeFileSync(path.join(root, 'mock-entry.json'), old);
  const { code, stdout } = await connect(['--folder', projects, '--write']);
  assert.equal(code, 3);
  assert.match(stdout, /--automation-read-root/);
  assert.match(stdout, /Command: mock-old-cli/);
  assert.match(stdout, /claude mcp remove figcraft --scope user/);
  assert.equal(read('mock-entry.json'), old);
  assert.equal(read('mock-calls.txt'), 'get\n');
});

test('a missing folder, a file, the home folder, a folder above it and a drive root are refused', async (t) => {
  const { root, home, cli, connect, read } = setUp(t);
  const refused = [
    [path.join(root, 'mock-none'), /does not exist/],
    [cli, /does not exist/],
    [home, /is your home folder; name the folder that holds your projects/],
    [root, /contains your home folder; name the folder that holds your projects/],
    [path.parse(root).root, /is the root of a drive/],
  ];
  for (const [folder, why] of refused) {
    const { code, stderr } = await connect(['--folder', folder, '--write']);
    assert.equal(code, 1, folder);
    assert.match(stderr, why);
  }
  assert.equal(read('mock-calls.txt'), null);
});

test('--check reports the version, the folder and the tools, and calls no claude command', async (t) => {
  const { projects, connect, read } = setUp(t);
  const { code, stdout } = await connect(['--folder', projects, '--check']);
  assert.equal(code, 0);
  assert.match(stdout, /FigCraft 0\.21\.0/);
  assert.ok(stdout.includes(`folder: ${projects}`));
  assert.match(stdout, /every needed tool is there: open_file, /);
  assert.equal(read('mock-calls.txt'), null);
});

test('--check names each needed tool that is missing and warns about another version', async (t) => {
  const { projects, connect } = setUp(t);
  const lacking = TOOLS.filter((tool) => !['batch', 'export'].includes(tool)).join(',');
  const { code, stdout, stderr } = await connect(['--folder', projects, '--check'], { MOCK_TOOLS: lacking, MOCK_VERSION: '9.0.0' });
  assert.equal(code, 3);
  assert.match(stdout, /missing tools: export, batch/);
  assert.match(stderr, /9\.0\.0.*0\.21\.0/);
});

test('no folder, or --write with --check, is wrong usage', async (t) => {
  const { projects, connect } = setUp(t);
  for (const args of [[], ['--folder', projects, '--write', '--check'], ['--folder', projects, '--mock']]) {
    const { code, stderr } = await connect(args);
    assert.equal(code, 2, args.join(' '));
    assert.match(stderr, /Usage:/);
  }
});
