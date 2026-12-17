## ADDED Requirements

### Requirement: Browser tool checked before a user-interface claim
Before it tests the first user-interface claim, the `code-validator` agent SHALL check for a browser tool with `playwright-cli --version`, then `npx --no -- playwright-cli --version` (which never downloads). The report SHALL say which check failed. When both fail, every user-interface claim of its group SHALL be `could not test` with the reason `no browser tool`, the exact failure text of both and a project-local install hint (`npm install --save-dev @playwright/cli`). It SHALL NOT install anything globally. Backend and end-to-end claims SHALL still be tested. An end-to-end claim whose flow needs a page SHALL get the same check, and with no browser tool it SHALL be tested with a given test command that covers it, or else be `could not test` with the same reason.

#### Scenario: No browser tool
- **WHEN** both commands fail and the group holds a user-interface claim
- **THEN** that claim SHALL be `could not test` with the reason `no browser tool` and the failure text

#### Scenario: End-to-end claim that needs a page
- **WHEN** both commands fail and no given test command covers an end-to-end claim whose flow needs a page
- **THEN** that claim SHALL be `could not test` with the reason `no browser tool`

#### Scenario: Backend claims unaffected
- **WHEN** both commands fail and the group holds a backend claim
- **THEN** the agent SHALL test the backend claim with the project's own test command as usual
