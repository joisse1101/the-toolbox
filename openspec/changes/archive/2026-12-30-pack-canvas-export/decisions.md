# Decisions

- take-it-away: How is the export checked? | text scan, jsdom, real browser | real browser through `playwright-cli` | The text scan flagged a good export 101 times, and jsdom would give canvas scripts the rights of the Node process.
- take-it-away: How is the zip read? | `unzip` and `Expand-Archive`, a package, Node's own zlib | Node's own zlib | One code path on every system, no new package, and nothing is written before it is checked.
- take-it-away: What happens without a browser tool? | stop, count as passed, keep and say not checked | keep and say not checked | The files are still useful, and a pass that never ran would mislead.
- archive: Which change is archived? | the active changes | pack-canvas-export | It is the name the run gave.
- archive: Sync the delta specs into the main specs? | sync, archive without syncing | sync | Run mode answers yes; `canvas-export` is a new main spec.
