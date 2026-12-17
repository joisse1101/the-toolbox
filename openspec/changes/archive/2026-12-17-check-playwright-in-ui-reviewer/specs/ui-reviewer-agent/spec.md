## ADDED Requirements

### Requirement: Browser tool checked before any review
Before it reads an artboard or starts the app, the agent SHALL check that a browser tool is available: first `playwright-cli --version`, then, only if that fails, the project-local fallback `npx --no -- playwright-cli --version` (which never downloads). It SHALL use whichever form succeeded for the rest of the run. It SHALL NOT install anything globally and SHALL NOT use a system package manager, and SHALL NOT run a form of `npx` that can download a package.

#### Scenario: Command on the path
- **WHEN** `playwright-cli --version` succeeds
- **THEN** the agent SHALL drive pages with `playwright-cli` and continue the review

#### Scenario: Only the project-local fallback works
- **WHEN** `playwright-cli --version` fails and `npx --no -- playwright-cli --version` succeeds
- **THEN** the agent SHALL drive pages with `npx --no -- playwright-cli` for the rest of the run

### Requirement: No browser tool gives could not check
When both preflight commands fail, the agent SHALL report `could not check`, with the reason `no browser tool`, for every artboard, state and interaction in the brief, and SHALL report the principles check the same way. Each block SHALL give the exact failure text of both commands and the local install the user can run (inside the project, never global; for example `npm install --save-dev @playwright/cli`). It SHALL end with the normal `done:` line, counting every block as `could not check`. It SHALL NOT report `matches` or `differs` for an item it did not drive.

#### Scenario: Neither command runs
- **WHEN** both `playwright-cli --version` and `npx --no -- playwright-cli --version` fail
- **THEN** every item SHALL be `could not check` with the reason `no browser tool`, the failure text and a project-local install hint

#### Scenario: Global install is never attempted
- **WHEN** the browser tool is missing
- **THEN** the agent SHALL NOT run a global install or a system package manager, and SHALL leave the install to the user
