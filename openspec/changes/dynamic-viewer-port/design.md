# Design

## Context

See proposal.md for the reason. Today `viewer/backend/server.ts` calls `listen(PORT, HOST)` with no error handling, and `viewer/scripts/start.ts` works out the same port on its own, then opens the browser after 1.5 seconds. The Vite development server gets `--port 5173 --strictPort`, so it stops when that port is taken. `viewer/frontend/vite.config.ts` sends `/api` to `PORT`, or to 3000.

Measured on Windows 11 with Node 24.19, using throwaway listeners:

| Port held by another program on | Listening on `127.0.0.1` | Connecting to `::1` | Connecting to `127.0.0.1` |
| --- | --- | --- | --- |
| `127.0.0.1` | fails, `EADDRINUSE` | refused | accepted |
| `0.0.0.0` | succeeds | refused | accepted |
| `::` | succeeds | accepted | accepted |
| `::1` | succeeds | accepted | not measured |

So a listen error alone misses programs that listen on all addresses, and `localhost` in a browser may then reach the other program. A refused connection took about 10 ms.

## Goals / Non-Goals

**Goals:**
- The process that listens chooses the port, so nothing can take it between the choice and the use.
- Tests pass whether port 3000 is free or taken on the machine.

**Non-Goals:**
- Finding, reusing or stopping a viewer that is already running. The user chose to always start another copy.
- Carrying stored browser data from one port to another.
- A port setting in `viewer.config.yaml`.

## Decisions

### The server chooses, the start script listens for the answer
A new module `viewer/backend/listen.ts` holds the choice, and `server.ts` calls it only when run as the program (`import.meta.main`). The tests that import `server` keep calling `listen` themselves. `start.ts` starts the server with a Node message channel (`stdio` with `'ipc'`), and the server sends `{ port }` once it listens. Run without `start.ts`, the server has no channel and sends nothing.

Alternatives: `start.ts` finds a port and passes it as `PORT`, which leaves a gap in which another program can take it and does not help a server started directly. Reading the port from the printed text breaks when the wording changes.

### Which ports are tried
With no `PORT`: 3000 to 3019 in order, then port 0, which asks the system for any free port. Counting up instead of picking at random means that repeated clashes land on the same few addresses, so the browser finds what it stored there. The first port and the number of ports are parameters of the module, so tests use their own range.

With `PORT`: that one port. An empty value counts as not set. Today a value such as `abc` silently becomes 3000; it now stops the server, because a wrong value would otherwise start the viewer at an address the user did not ask for.

### When a port is taken
For each port, the module first connects to `127.0.0.1` and `::1` at the same time. If either accepts, the port is taken. A refusal, any other error or no answer within 500 ms counts as not held. Then it listens on `127.0.0.1`, and `EADDRINUSE` or `EACCES` (Windows reserves some port ranges) also means taken. Any other listen error stops the server with its message. The same check applies to a set `PORT`. Port 0 needs no connection check.

Alternative: listening for a moment on `0.0.0.0` and `::` as a test. It may raise a Windows firewall question, and the table shows that listening on one address does not reveal a program on another.

### Opening the browser
On the `{ port }` message `start.ts` opens `http://localhost:<port>/`, and the fixed wait goes away. If the server exits first, the existing exit handler ends the command with the server's code, so no page opens.

### Development mode
`start.ts` starts Vite only after the `{ port }` message, with `PORT` set to that port in Vite's environment, so the existing proxy setting works unchanged. Vite binds only one of the addresses of `localhost`, so it starts beside a program that holds its port on another one, such as `127.0.0.1` only, and a browser could then reach that program. So `start.ts` first passes over held ports with the server's connection check ("When a port is taken"), trying at most 20 from 5173, and gives Vite the result as `--port`. It drops `--strictPort`, so Vite still moves on when the port is taken in between, and passes `--open` unless `--no-open` is given, because only Vite knows the port it ended on.

### Tests
`listen.test.ts` covers the choice with real throwaway listeners on ports the system gives. `server-start.test.ts` starts the real server without `PORT`; it first tries to hold port 3000 itself and accepts that something else may hold it already, so it never depends on the machine and never stops another program. `start.ts` opens a browser and starts Vite, so it is checked by running it and not by an automated test.

## Risks / Trade-offs

- [Placeholder values typed on port 3000 do not show on 3001] → The start message says that port 3000 is in use, and the Document Editor page explains where the values are.
- [Copies that were forgotten pile up] → Accepted by the user. Each start names the port in use, so a leftover copy is noticed.
- [Two copies on one data folder: the last save of a file wins, because the file API has no version check] → The same is true today for two browser tabs. Portal.md says it.
- [`npm run dev` by itself still sends API requests to `PORT` or 3000, which may be another copy] → setup.md says to set the same `PORT` for both commands, or to use `npm start -- --dev`.
- [Another program takes the port between the connection check and the listen] → On the same address the listen fails and the next port is tried. On all addresses it goes unnoticed, which is rare enough to accept.

## Migration Plan

No data changes. Going back is reverting the commits.
