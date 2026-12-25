# Design

## Context

`leftoverReferences` in `bundle-artboard.mjs` collects every `src`, `href`, `url(...)`, `srcset` and `@import` value into one list of strings, so by the time a value is judged the script no longer knows whether the page loads it or the reader follows it. `isLocalReference` then calls anything with a scheme or a leading `/` a hit.

The archived design D2 of `fix-design-export-in-write-issue` flagged `mailto:` links and links to other sites on purpose, because the zip becomes a public attachment and the user should decide. This change keeps the user informed and drops the stop.

## Goals / Non-Goals

**Goals:**
- Exit code 3 means that a page is incomplete or points at claude.ai.
- Nothing that was reported before goes unreported.

**Non-Goals:**
- Fetching a missing file. `include-canvas-files-in-exports` does that.
- Reading references that a script builds at run time.
- Scanning the text of `design-system.css`.

## Decisions

### D1. Decide by how the reference is used

A reference is **followed** when it is the `href` of an `<a>` or `<area>` tag. Every other reference is **loaded**. The rules, first match wins:

| Reference | Followed | Loaded |
| --- | --- | --- |
| claude.ai address or `_blob/` path | leftover | leftover |
| empty, `#...`, `data:`, a file in the folder, a sibling `<stem>.html` | nothing | nothing |
| holds an unfilled `{{...}}` hole | note | note |
| `http:`, `https:` or `//` address | note | note |
| anything else, such as `mailto:`, `/settings` or a missing file | note | leftover |

The loose text search for `claude.ai` and `_blob/` stays as it is and always gives a leftover.

A web font counts as a note because the page still shows, with a fallback font, when it cannot load. The alternative, an allow list of font hosts, was rejected: it needs upkeep, and an image on a public host is no worse.

### D2. Notes have their own line and their own result field

A leftover keeps its line, `<file>: <reference>`. A note is printed as `note: <file>: <reference>`, so a caller can tell the two apart without parsing prose. The functions return `notes` beside `leftovers` (bundling) and beside `hits` (scan only). The scan summary counts both. Repeats are dropped and long values cut as for leftovers.

### D3. The callers pass the notes on

`write-issue` lists the notes in step 7, where the user reads the draft before anything is created. `jois-story-plan` lists them in the reply that reports the copies. Neither asks a question about them.

## Risks / Trade-offs

- [A private address, such as an internal site, now goes into the zip without a stop] → It is listed beside the draft, before the user types the confirmation word.
- [A script loaded from a public address is only a note] → The page still opens. The existing `script tags:` line names it too.
- [Tests pin the old behaviour] → The tests that expect a stop for `mailto:` and public addresses are changed on purpose, and each keeps a case that must still exit 3.
