# Proposal

## Why

`npm start` fails when port 3000 is taken, often by another copy of the viewer that is still running, and the user has to find and stop that program first. The browser opens on port 3000 anyway, so the user may be looking at the older copy without knowing it.

## What Changes

- When `PORT` is not set, the server uses port 3000 if it is free, else the next free port after it, and prints which port it uses and why.
- When `PORT` is set, the server uses exactly that port. If it is taken or not a valid port number, the server stops with a clear message.
- `npm start` opens the browser when the server is ready, at the address the server chose, instead of at port 3000 after a fixed wait.
- `npm start -- --dev` works the same way: the Vite development server (the hot-reload page) takes the next free port after 5173, and sends its API requests to the port the viewer's server chose.
- A viewer that is already running is left alone. A second start always makes a second copy, also from the same checkout.

## Capabilities

### New Capabilities
- `viewer-startup`: how the viewer chooses its port when it starts, what it reports, and which address the browser opens.

### Modified Capabilities

None. `viewer-navigation` already keeps the port of the request when it redirects a page to `localhost`.

## Impact

- Code: `viewer/backend/server.ts`, a new module `viewer/backend/listen.ts`, `viewer/scripts/start.ts`. `viewer/frontend/vite.config.ts` already reads `PORT` and stays as it is.
- Tests: a new `viewer/test/backend/listen.test.ts`, and more cases in `viewer/test/backend/server-start.test.ts`.
- Dependencies and API: no change.
- For the user: the browser keeps placeholder values and panel sizes per address, so what was stored on port 3000 does not show on port 3001. It is not lost, and shows again on port 3000.

### Wiki pages

- modified wiki/contributing/viewer/architecture/Portal.md
- modified wiki/contributing/setup.md
- modified wiki/user-guide/viewer/Viewer-Guide.md
- modified wiki/user-guide/viewer/Document-Editor.md
- modified CLAUDE.md (the command list; `README.md` is changed with it)
