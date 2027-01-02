// The FigCraft calls the design loop depends on, against the installed FigCraft with a made-up file: a save over somebody else's change
// is refused and can be redone, and comments are read, answered and resolved without a window. Skipped when FigCraft is not installed.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findFigcraft } from '../../skills/jois-figcraft-convert/figcraft/cli.mjs';
import { startServer } from './helpers/figcraft-server.mjs';

function installed() {
  try {
    return { cli: findFigcraft(), skip: false };
  } catch {
    return { skip: 'FigCraft is not installed, so its calls are not tested' };
  }
}
const { cli, skip } = installed();
const FRAME = 'signup-form-default-desktop';

// A folder with the saved file mock.figcraft: one page `signup` with one frame. `open` starts a server of its own that has it open.
async function setUp(t) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'figcraft-calls-')));
  const servers = [];
  t.after(async () => {
    await Promise.all(servers.map((server) => server.stop()));
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  });
  const start = async () => {
    const server = await startServer(cli, root);
    servers.push(server);
    return server;
  };
  const file = path.join(root, 'mock.figcraft');
  const maker = await start();
  const page = (await maker.command('page.add', { name: 'signup' })).id;
  const frame = (await maker.command('node.create', { type: 'frame', parent: page, name: FRAME, width: 1440, height: 900 })).id;
  await maker.call('save_file', { path: file });
  const open = async () => {
    const server = await start();
    await server.call('open_file', { path: file });
    return server;
  };
  return { root, file, page, frame, open };
}

const fingerprint = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const layer = async (server, id) => server.call('get_node', { id, fields: ['name', 'fills', 'width'] });

test('a save is refused after another process changed the file, and the change can be redone on top of it', { skip }, async (t) => {
  const { file, frame, open } = await setUp(t);
  const [designer, user] = await Promise.all([open(), open()]);
  await user.call('set_properties', { ids: [frame], props: { width: 1200 } });
  await user.call('save_file', {});
  const theirs = fingerprint(file);

  await designer.call('set_properties', { ids: [frame], props: { fill: '#EEEEEE' } });
  await assert.rejects(designer.call('save_file', {}), /changed on disk/);
  await assert.rejects(designer.call('save_file', { path: file }), /changed on disk/, 'naming the path does not force the save');
  assert.equal(fingerprint(file), theirs, 'the file is as the user saved it');
  await assert.rejects(designer.call('open_file', { path: file, reload: true }), /unsaved changes/, 'a reload alone does not drop the change');

  await designer.command('file.revert');
  await designer.call('set_properties', { ids: [frame], props: { fill: '#EEEEEE' } });
  await designer.call('save_file', {});
  assert.notEqual(fingerprint(file), theirs, 'the fingerprint moves with the save');
  const saved = await layer(await open(), frame);
  assert.equal(saved.width, 1200, 'the edit of the user');
  assert.equal(saved.fills[0].color, '#EEEEEE', 'the change of the designer');
});

test('comments are read, answered and resolved without a window', { skip }, async (t) => {
  const { page, frame, open } = await setUp(t);
  const user = await open();
  const { id } = await user.command('comment.add', { page, x: 20, y: 20, anchor: frame, text: 'Make the title smaller', author: 'alice' });
  await user.call('save_file', {});

  const designer = await open();
  const { comments } = await designer.command('comment.list', { page: 'all', filter: 'open' });
  assert.deepEqual(comments.map((c) => [c.id, c.text, c.frameName, c.pageName]), [[id, 'Make the title smaller', FRAME, 'signup']]);
  await designer.command('comment.reply', { id, text: 'The title is 24 px now', author: 'Claude' });
  await designer.command('comment.resolve', { id });
  await designer.call('save_file', {});

  const later = await open();
  assert.deepEqual((await later.command('comment.list', { page: 'all', filter: 'open' })).comments, []);
  const [resolved] = (await later.command('comment.list', { page: 'all', filter: 'resolved' })).comments;
  assert.deepEqual(resolved.replies.map((reply) => reply.text), ['The title is 24 px now']);
});
