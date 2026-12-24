// Chooses the port of the server: the one `PORT` names, else the first free one from 3000 on. Node built-ins only.

import net from 'node:net';

const HOST = '127.0.0.1';
const LOOPBACK = ['127.0.0.1', '::1'];
const PROBE_MS = 500;
export const FIRST_PORT = 3000;
const PORT_COUNT = 20;

// `port` is the one `PORT` names, or null when it is unset or empty.
export function readPort(value: string | undefined): number | null {
  if (!value) return null;
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new Error(`PORT must be a whole number from 1 to 65535, not "${value}".`);
  }
  return port;
}

// The range, then port 0, which asks the system for any free port.
export function portsToTry(first = FIRST_PORT, count = PORT_COUNT): number[] {
  return [...Array.from({ length: count }, (_, i) => first + i), 0];
}

// Whether a program accepts a connection at this address. A refusal, another error or no answer counts as not held.
function accepts(port: number, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const finish = (held: boolean) => {
      socket.destroy();
      resolve(held);
    };
    socket.setTimeout(PROBE_MS, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

// Listening alone misses a program that listens on all addresses, which `localhost` in a browser could then reach.
export async function isPortHeld(port: number): Promise<boolean> {
  const answers = await Promise.all(LOOPBACK.map((host) => accepts(port, host)));
  return answers.includes(true);
}

// False when the port is in use, or reserved by the system (`EACCES`, as Windows does for some ranges).
function tryListen(server: net.Server, port: number): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const onError = (err: NodeJS.ErrnoException) => {
      server.off('listening', onListening);
      if (err.code === 'EADDRINUSE' || err.code === 'EACCES') resolve(false);
      else reject(err);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve(true);
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, HOST);
  });
}

export type ListenOptions = { portValue?: string; first?: number; count?: number };
// `firstTaken`: the first port of the range was not free, so the server is on another one.
export type ListenResult = { port: number; firstTaken: boolean };

// Makes `server` listen on `127.0.0.1` and says where. A set port is used exactly, or this throws.
export async function listenOnFreePort(server: net.Server, { portValue, first, count }: ListenOptions = {}): Promise<ListenResult> {
  const fixed = readPort(portValue);
  const ports = fixed === null ? portsToTry(first, count) : [fixed];
  for (const [index, port] of ports.entries()) {
    if (port !== 0 && await isPortHeld(port)) continue;
    if (!await tryListen(server, port)) continue;
    return { port: (server.address() as net.AddressInfo).port, firstTaken: fixed === null && index > 0 };
  }
  throw new Error(fixed === null
    ? 'No free port was found.'
    : `Port ${fixed} is in use. Leave PORT unset to pick a free port.`);
}
