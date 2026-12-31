// A converter run that is stopped closes its browser session, told by stand-ins, so that no browser opens here.

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { closeOnSignal, openSession } from '../../skills/jois-figcraft-convert/convert/sessions.mjs';

test('a signal closes the open sessions, also one that is still opening, and ends the run', async () => {
  const closed = [];
  const stub = (name) => ({ cwd: name, close: async () => closed.push(name) });
  const done = await openSession(async () => stub('done'));
  await done.close();
  let finish;
  const opening = openSession(() => new Promise((resolve) => (finish = resolve)));
  await openSession(async () => stub('open'));

  const target = new EventEmitter();
  const ended = new Promise((resolve) => (target.exit = resolve));
  closeOnSignal(target);
  target.emit('SIGINT');
  finish(stub('opening'));
  assert.equal(await ended, 130);
  await opening;
  assert.deepEqual(closed.sort(), ['done', 'open', 'opening']);
});
