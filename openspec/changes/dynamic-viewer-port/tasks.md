# Tasks

## 1. The server chooses its port

- [x] 1.1 Add `viewer/backend/listen.ts`: read `PORT`, list the ports to try, check whether a port is taken and listen, as "Which ports are tried" and "When a port is taken" in design.md say. It returns the port used and whether the first port was taken. Verify with a new test file `viewer/test/backend/listen.test.ts`, run with `node --test --import ./test/setup.ts test/backend/listen.test.ts` from `viewer/`: first port free; first port held on `127.0.0.1`, on `0.0.0.0` and on `::` (skip that one where the machine has no IPv6); the whole range held; a set port that is free and one that is taken; `EACCES` from a stand-in server; and the values empty, `abc`, `0`, `65536` and `41.5`.
- [x] 1.2 Use it in `viewer/backend/server.ts` when run as the program: print the address with the port used, print that port 3000 is in use when it was, send `{ port }` when there is a message channel, and on failure print `Cannot start: ...` and exit with code 1. Verify by extending `viewer/test/backend/server-start.test.ts`, run the same way: no `PORT` with port 3000 held gives another port, the notice and a page that answers there; a taken `PORT` and `PORT=abc` exit with code 1 and the messages the spec names; a server started with a channel sends the port it printed.
- [x] 1.3 Docs task: modified wiki/contributing/viewer/architecture/Portal.md (how the port is chosen, when a port counts as taken, the message to the start script, and two copies on one data folder). Verify with `python scripts/check_docs.py`.

## 2. The start command follows the server

- [x] 2.1 Change `viewer/scripts/start.ts` as "Opening the browser" and "Development mode" in design.md say, and update its header comment. Verify with `npm run typecheck` from `viewer/`, then by running it with `VIEWER_CONFIG` pointing at `viewer/test/sample-config.yaml` and `--no-open`, while ports 3000 and 5173 are held by throwaway listeners or by programs already running: the normal mode answers on the printed port, the `--dev` page's `/api/backlog/files` request is answered by the server just started, a taken `PORT` exits with code 1, and stopping the command leaves none of its own processes behind. Stop only processes this check started.
- [x] 2.2 Check the browser opening once in each mode without `--no-open`: the page that opens has the printed address, and with a taken `PORT` no page opens. If the session cannot see the browser, report it as not checked and ask the user to try it.
- [x] 2.3 Docs task: modified wiki/contributing/setup.md (the port, and setting the same `PORT` for the server and `npm run dev`), modified wiki/user-guide/viewer/Viewer-Guide.md (what happens when port 3000 is taken), modified wiki/user-guide/viewer/Document-Editor.md (values stay with the port, also when the viewer picked it), modified CLAUDE.md (the `npm start` and server lines of the command list) and `README.md` (the Run section). Verify with `python scripts/check_docs.py`.

## 3. Integration

- [ ] 3.1 Run the project's test commands for the whole change and complete any fixes the failures need. Verify: `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` from `viewer/`, and `python scripts/check_docs.py` from the root, all exit with code 0.
