---
metadata:
  version: "1.0.0"
  last_updated: "2027-01-01"
---
# Headless browser

Applies whenever you open a page to check it, from a script, a command or a test.

- Open pages in the headless shell, `chromium-headless-shell` (Playwright's small browser with no window), by default.
- If it is missing, say the check was not done and give the install hint. Never fall back to full Chrome or Edge.
- Hint for a Playwright script, run in the project that holds Playwright: `npx playwright install chromium-headless-shell`.
- Hint for the command-line tool: `playwright-cli install-browser chromium-headless-shell`.
- Leave the install to the user: it downloads into their Playwright folder, outside the project.
- Use full Chrome or Edge only when the check needs something the headless shell does not have.
- Then start it once and reuse that browser for every page. Never start it in a loop or once per test.
- The reason: each new Chrome or Edge profile can cause a failed Windows sign-in, and enough of them lock the account.
