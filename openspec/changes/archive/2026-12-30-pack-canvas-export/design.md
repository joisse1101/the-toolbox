# Design

## Context

A canvas is a design board on claude.ai. Each screen on it is a file, `<stem>.dc.html`, that a runtime (`support.js` with React) fills in when it opens. `bundle-artboard.mjs` removes that runtime and imitates part of it, which is where the missing content comes from.

### What is known about a real export

On 2026-12-25 one real "Entire project" export of another project's canvas was unzipped and tested. The layout, with the canvas's own names left out:

| Path in the zip | What it is |
| --- | --- |
| `_runtime/react.js`, `_runtime/react-dom.js`, `_runtime/support.js` | the runtime, about 233 KB together |
| `<stem>.dc.html` | every screen of the canvas, 54 in that zip, at the top level |
| `app/*.css` | stylesheets stored on the canvas |
| `ds/<name>/components/bundle.css`, `bundle.js`, `ds/<name>/tokens.json` | the installed design system |
| `canvas.json`, `README.md` | the canvas's index, and a list of the contents and of what was left out |

- Each screen loads the runtime as `./_runtime/...` and its stylesheets by relative path.
- Served by a local web server, all 11 tested screens filled in, with no unfilled value and no missing file. Opened from disk in that session's preview, they showed raw `{{ }}` values.
- The text scan of `bundle-artboard.mjs`, as it was then, gave 101 hits on that zip. The ones looked into were harmless: web fonts, sample links, and values the runtime fills in.
- No claude.ai link was found in the files packed for that issue.
- The README says the zip holds the project "as this browser tab had them at export", so an old tab gives old screens.

### What is assumed or unchecked

- Unchecked: a screen that mounts live components. The 11 screens linked the design system's stylesheet and not its `bundle.js`. The zip did hold `bundle.js`.
- Unchecked: where the zip puts an uploaded image or font that a screen names as `/_blob/<id>`.
- Unchecked: a screen whose path has a folder.

## Goals / Non-Goals

**Goals:**

- One script that both the plan skill and `/jois-git:write-issue` can call.
- A result that rests on opening the screen, not on reading its text.

**Non-Goals:**

- Running the claude.ai export. No tool offers it.
- Changing a screen's markup, or drawing screens without the export's runtime.
- Connecting the script to a skill or command. The next two changes do that.

## Decisions

### D1. One script with three commands

`toolkit/skills/jois-story-plan/canvas-export.mjs` offers:

- `pack <zip> --boards <stem>... --out <folder>`: packs, checks and writes the record.
- `accept <export folder> --list <file>`: records the canvas's version and fingerprints beside the newest zip of the folder.
- `status <export folder> --list <file> --boards <stem>...`: answers whether the zip is current.

`--list` takes the saved reply of `mcp__claude-artifacts__list_files`, which gives a `version`, and a `path` and `sha256` per file. The script finds the JSON object in the text, because the reply has a notice in front of it. The exported screens are rewritten (`./support.js` becomes `./_runtime/support.js`), so their own hashes cannot be compared with the canvas; the record holds the hashes the canvas had.

Exit codes: 0 done and complete, or current; 1 the input cannot be used; 2 wrong usage; 3 packed with a problem or a refused screen, or out of date; 4 packed and not checked.

The code is split by job, so that no file grows as the old script did: reading the zip, choosing the files, checking in the browser, and the command line. The helper modules sit in `toolkit/skills/jois-story-plan/canvas-export/`.

### D2. The zip is read in Node, with no package

Node has no zip reader, but `node:zlib` inflates its entries, and the central directory is a small fixed format. Reading it directly needs no package, no `unzip` permission in each skill, and no unpacked copy of 54 screens. Entries are matched by name, so a hostile path is never written. A zip with encryption, ZIP64 or a method other than stored and deflate is refused with its reason. The alternative, `Expand-Archive` and `unzip`, was rejected because it needs two code paths and writes before anything is checked.

### D3. Files are found by following references

From each named screen the script follows `src`, `href` of a stylesheet, `srcset`, `url(...)`, `@import` and `<dc-import name>`, and does the same in each stylesheet it reaches. A link to another screen is not followed, because it would pull in the whole canvas. A file that only a script loads cannot be found by reading; the browser check reports it as missing. The alternative, copying every file that is not a screen, was rejected because a canvas can hold up to 256 MB.

A `/_blob/<id>` reference in an exported file means the export could not resolve it, so it is a refusal and not a guess. The runtime's own files are scanned for claude.ai addresses only, because their code can name the `_blob` path.

A stem is matched the way claude.ai builds an artboard link: the path without `.dc.html`, with every character other than a letter, digit, `_` or `-` turned into `-`.

### D4. The check runs in a real browser, through `playwright-cli`

The script starts a web server on `127.0.0.1` with a free port and serves only the pack. Each response carries a Content-Security-Policy header that allows the server itself, inline code and `eval`, and no other address. That stops a screen from loading anything from outside, without a browser setting. The frames cannot open windows or leave the page.

The server adds a small script to the top of each screen it serves, never to the file on disk. It collects script errors. A check page of the server loads each screen in a frame at its own width, waits until its text stops changing or a time limit passes, and reads the result: visible text for `{{`, failed files, collected errors, and for each `component-from-global-scope` value whether that name exists on the frame's `window`. The script opens this page with `playwright-cli` in a session of its own, reads one JSON result with `eval`, then closes that session and the server, also after a failure. It closes no other session.

Running it with `jsdom`, which the skill already installs, was rejected: `jsdom` gives canvas scripts the rights of the Node process, and it lays nothing out. Letting each agent look at the screens was rejected because it costs tokens for every screen and gives no repeatable answer.

A screen that mounts a component whose name exists but that draws nothing is not caught, except when the whole screen is empty.

### D5. The record is `pack.json`

It lists the screens, their result with the problems as plain sentences, and the files, in a fixed order. It holds no time and no zip name, so packing twice gives no difference in git. The agents that build from a pack need the problems, and the next pack needs the file list to know which older files are its own.

### D6. The pack is built beside its folder first

The script writes and checks a new pack in a temporary folder next to the output folder, then moves the files in and removes the older ones. A pack that cannot be made therefore leaves the older one as it was.

## Risks / Trade-offs

- [claude.ai changes the layout of its export] → The script follows references and looks for the runtime by the screen's own script tags. A zip it does not understand is a stop with a reason, not a wrong pack.
- [`playwright-cli` is missing, or changes its options] → The result is "not checked", with its own exit code, and never a pass.
- [An export made from an old browser tab] → The script cannot see it. The skills tell the user to reload the canvas first.
- [A hostile canvas script could still send what it can read, the packed screens, to an outside address, by steering the check page itself, because a frame shares its origin] → Accepted: the server serves only the pack, the session holds no sign-in, and the zip comes from the user's own canvas. A frame with an origin of its own would close the gap, but the runtime could no longer load imported screens or use the browser's storage.
- [Many large screens make the check slow] → Screens load a few at a time, each with its own time limit, and the check has one overall limit.
- [The fixtures only imitate the real runtime] → The first real export with live components settles it. Until then the wiki lists it as unchecked.
