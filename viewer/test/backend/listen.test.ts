import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { EventEmitter } from 'node:events';
import { listenOnFreePort, portsToTry, readPort } from '#backend/listen.ts';

const portOf = (s: net.Server) => (s.address() as net.AddressInfo).port;

const close = (s: net.Server) => new Promise<void>((resolve) => { s.close(() => resolve()); });

function open(port: number, host: string): Promise<net.Server> {
  return new Promise((resolve, reject) => {
    const s = net.createServer((socket) => socket.destroy());
    s.once('error', reject);
    s.listen(port, host, () => resolve(s));
  });
}

// Holds a port of the system's choice until the test ends.
async function hold(t: TestContext, host = '127.0.0.1'): Promise<number> {
  const s = await open(0, host);
  t.after(() => close(s));
  return portOf(s);
}

async function freePort(): Promise<number> {
  const s = await open(0, '127.0.0.1');
  const port = portOf(s);
  await close(s);
  return port;
}

// A server under test, closed when the test ends.
function target(t: TestContext): net.Server {
  const s = net.createServer();
  t.after(async () => { if (s.listening) await close(s); });
  return s;
}

const hasIpv6 = await open(0, '::').then(async (s) => { await close(s); return true; }, () => false);

test('a free first port is used', async (t) => {
  const first = await freePort();
  const result = await listenOnFreePort(target(t), { first });
  assert.deepEqual(result, { port: first, firstTaken: false });
});

for (const host of ['127.0.0.1', '0.0.0.0', '::']) {
  const skip = host === '::' && !hasIpv6 && 'no IPv6 on this machine';
  test(`a first port held on ${host} is passed over`, { skip }, async (t) => {
    const first = await hold(t, host);
    const server = target(t);
    const result = await listenOnFreePort(server, { first });
    assert.notEqual(result.port, first);
    assert.equal(result.port, portOf(server));
    assert.equal(result.firstTaken, true);
  });
}

test('any free port is used when the whole range is held', async (t) => {
  const first = await hold(t);
  const result = await listenOnFreePort(target(t), { first, count: 1 });
  assert.notEqual(result.port, first);
  assert.ok(result.port > 0);
  assert.equal(result.firstTaken, true);
});

test('the ports to try are 3000 to 3019 and then any port', () => {
  const ports = portsToTry();
  assert.equal(ports.length, 21);
  assert.deepEqual([ports[0], ports[19], ports[20]], [3000, 3019, 0]);
});

test('a set port that is free is used', async (t) => {
  const port = await freePort();
  const result = await listenOnFreePort(target(t), { portValue: String(port) });
  assert.deepEqual(result, { port, firstTaken: false });
});

test('a set port that is taken is refused with the reason', async (t) => {
  const port = await hold(t);
  const server = target(t);
  await assert.rejects(listenOnFreePort(server, { portValue: String(port) }), {
    message: `Port ${port} is in use. Leave PORT unset to pick a free port.`,
  });
  assert.equal(server.listening, false);
});

test('a port the system refuses with EACCES counts as taken', async () => {
  const first = await freePort();
  const tried: number[] = [];
  const standIn = Object.assign(new EventEmitter(), {
    listen(port: number) {
      tried.push(port);
      queueMicrotask(() => {
        if (tried.length === 1) standIn.emit('error', Object.assign(new Error('reserved'), { code: 'EACCES' }));
        else standIn.emit('listening');
      });
    },
    address: () => ({ port: tried.at(-1) }),
  });
  const result = await listenOnFreePort(standIn as unknown as net.Server, { first, count: 1 });
  assert.deepEqual(tried, [first, 0]);
  assert.equal(result.firstTaken, true);
});

test('another listen error is passed on', async () => {
  const standIn = Object.assign(new EventEmitter(), {
    listen() {
      queueMicrotask(() => standIn.emit('error', Object.assign(new Error('broken'), { code: 'EINVAL' })));
    },
  });
  await assert.rejects(listenOnFreePort(standIn as unknown as net.Server, { first: await freePort() }), /broken/);
});

test('an empty PORT counts as not set', () => {
  assert.equal(readPort(''), null);
  assert.equal(readPort(undefined), null);
});

for (const value of ['abc', '0', '65536', '41.5']) {
  test(`PORT=${value} is refused with the value named`, () => {
    assert.throws(() => readPort(value), { message: `PORT must be a whole number from 1 to 65535, not "${value}".` });
  });
}
