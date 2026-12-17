## Context

See proposal.md, Why. `ui-reviewer.md` says the `playwright-cli` skill is not loaded for the agent, so it calls the command directly through Bash and serves pages over a local http server (`playwright-cli` blocks `file:` URLs). `code-validator.md` does the same for user-interface claims. Neither checks that the command runs. The user's rules allow only project-local installs; `npx` one-off runs are allowed.

## Goals / Non-Goals

**Goals:**
- A missing or unrunnable `playwright-cli` yields one clear, handled outcome instead of a mid-run failure.
- The agent never installs globally.

**Non-Goals:**
- Installing the tool for the user.
- Changing models, tools, hooks or turn limits.
- Preloading the `playwright-cli` skill (the tests require that it stays absent).

## Decisions

1. **Preflight order: `playwright-cli --version`, then `npx --no -- playwright-cli --version`** (or `npm exec --no -- playwright-cli --version`). The first covers a normal install on the path; the second covers a project-local install and never downloads. The `--` is required: without it npm reads `--version` as its own flag, prints the npm version and exits 0 even for a package that does not exist (seen on 2026-12-17 with npm 11). Plain `npx playwright-cli --version` is rejected: when stdin is not a terminal `npx` assumes `--yes`, so with no local copy it would fetch and run whatever npm package is named `playwright-cli`. The Playwright CLI ships as `@playwright/cli`, whose command is `playwright-cli` (confirmed with `npm view`), so the package named `playwright-cli` is a different one. That would break the rule that the agent never installs. Alternative: only `npx`. Rejected for the same reason. Each command is its own Bash call, per the agent's one-command-per-call rule.
2. **Failure verdict is `could not check, no browser tool`** for every item, with both failure texts and a local install hint: a project-local `npm install --save-dev @playwright/cli`. The agent never runs it. Alternative: stop with an error. Rejected: the caller's report parser expects one block per item and a `done:` line.
3. **`code-validator` is in scope**, UI claims only. It is a few lines in the same pattern, it has the same failure, and leaving it out would repeat the bug one command later. Backend and end-to-end claims are untouched.
4. **The calling command does not preflight once.** Each agent checks for itself: the check is cheap, the agent knows which runner form worked, and a command-level check would need a second place to keep in sync. Follow-up only if dispatching many agents proves wasteful.
5. **Order and files.** This change applies first, on its own branch and PR off `main`. `verify-design-agents-artifact-access` also edits `ui-reviewer.md` (and `test_ui_reviewer.py`, `Toolkit-Guide.md`) and must bump the version on top of 1.2.0. `node viewer/scripts/sync-skill-logic.ts` is not needed because agents are not generated; run it only if a skill source is touched.
6. **Tests keep their current assertions** (no `playwright-cli` skill preloaded, `` `playwright-cli` through Bash``, the serve-over-http line) and gain assertions for the preflight text and the `could not check, no browser tool` wording.

## Risks / Trade-offs

- [The package name may differ from the command name] -> On apply, confirm the name of the package that provides `playwright-cli` without downloading anything (read the repo's own `playwright-cli` skill or docs, or `npm view` metadata only, if allowed); if it cannot be confirmed, keep the hint as a documented assumption.
- [`npx` may download] -> The agent uses `--no`, which refuses to download, so a missing local copy fails instead of installing.
- [Throwaway checkout]: `npx` looks in the folder the agent runs it from, not in the checkout under `.scratch/`. The PATH check is therefore the main path, and the report gives the failure text of each check.
- [Permission prompt]: `playwright-cli --version` may raise a permission prompt inside a subagent and stall it. The user may add the allow rules `Bash(playwright-cli:*)` and `Bash(npx --no -- playwright-cli:*)` to their settings. This change does not add them.
- [A haiku agent (`code-validator`) may skip the preflight] -> State it as the first step, in one short line.

## Open Questions

None that change the specs or tasks. Whether the command should preflight once is deferred (decision 4).
