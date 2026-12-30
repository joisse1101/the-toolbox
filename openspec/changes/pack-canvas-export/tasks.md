# Tasks

## 1. Pack the screens of an export

- [x] 1.1 Add made-up export content under `toolkit/tests/story/fixtures/canvas-export/`, laid out as design.md "What is known about a real export" says: a small stand-in runtime in `_runtime/` that fills `{{ }}`, `<sc-for>` and `<x-import>`, a complete screen, a screen with a live component, a screen that imports another one, stylesheets with `url(...)` and `@import`, and `ds/mock/components/bundle.js` with `index.d.ts`. Use only `mock` names. Add a test helper that zips the folder in memory, both stored and deflated. Verify: the helper's own test reads the zip back with the module of 1.2.
- [x] 1.2 Add the zip reader (design D2) in `toolkit/skills/jois-story-plan/canvas-export/`. Verify: tests cover a stored and a deflated entry, a file that is not a zip, an encrypted entry, and an entry named `../outside.css`.
- [x] 1.3 Add the file finder and the private-link check (design D3). Verify: one test per scenario of "The export script packs the named screens" and "A screen with a private link is not packed" passes.
- [x] 1.4 Add `canvas-export.mjs` with the `pack` command, the record and the safe replacement (design D1, D5, D6). Until group 2, each screen is recorded as not checked. Verify: tests cover "The export script says what it cannot use", "A pack holds a record of its check", "A new pack replaces the older one in its folder" and the exit codes 0 to 4 that apply.

## 2. Check the screens in a browser

- [x] 2.1 Read the skill page of `playwright-cli` for `open`, `eval`, `close` and named sessions, then add the local server, the check page and the browser call (design D4). Take the browser call as a parameter, so that a test can replace it. Verify: tests with a replaced browser call cover the server's address, its Content-Security-Policy header, a request for a file outside the pack, a result with each kind of problem, a missing tool and a result that never comes; the server is closed after each.
- [x] 2.2 Add one test file that runs the real check on the fixtures and is skipped with a message when `playwright-cli` is not installed. Verify: with the tool installed, every scenario of "The export script checks each screen in a browser" passes, no browser session of the script is left open, and the file finishes in about a minute.

## 3. Know whether an export is current

- [x] 3.1 Add the `accept` and `status` commands (design D1), which read a saved `list_files` reply with its notice in front. Verify: one test per scenario of "The script knows whether an export is still current" passes, with a made-up reply.

## 4. Docs

- [x] 4.1 Docs task: modified wiki/contributing/toolkit/Command-Details.md. Describe the export script, its commands and exit codes, the layout and test result of the real export, and what is still unchecked, as design.md lists them. Replace the text that says no real export was available. Say that `/jois-git:write-issue` still uses the older script for now. Name no real project or canvas. Verify: `python scripts/check_docs.py` passes.

## 5. Whole change

- [ ] 5.1 Run the project's test commands for the whole change, the independent suites at the same time, and fix what fails. Verify: `python toolkit/check_toolkit.py`, `python -m pytest toolkit`, `node --test toolkit/tests/story/*.test.mjs`, and from `viewer/` `npm run lint`, `npm run typecheck` and `npm test` all pass.
