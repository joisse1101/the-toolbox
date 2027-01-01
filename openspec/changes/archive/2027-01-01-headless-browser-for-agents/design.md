# Design

## Context

See proposal.md for the reason. These facts shape the approach:

- Neither agent has the Write tool, and `code-validator` must not change folder, so neither can create `.playwright/cli.config.json` where the tool looks by default.
- The installer copies a command folder whole, but from `toolkit/agents/` and `toolkit/rules/` it copies only `.md` files.
- Both agents already carry a `PreToolUse` hook on Bash, written in PowerShell and handed over by bash.

## What was tested

The three open questions of issue #273 were tested on 2027-01-01 with `playwright-cli` 0.1.22 on Windows, in Git Bash, on a mock page served from `.scratch/`. Only the headless shell was started, five times in all. The tests never started full Chrome or Edge.

| Question | Test | Result |
| --- | --- | --- |
| 1. Can the file be found by path? | `open --config ~/.claude/commands/jois-code/headless-shell.json <url>`, with `HOME` set to a mock folder | The page opened, and `list` showed `browser-type: chromium-headless-shell` |
| 1. And by a project path? | `open --config` with a path relative to the current folder | The file was read |
| 1. What if the file is missing? | `open --config no/such/file.json` | Exit code 1, `ENOENT: no such file or directory`, no browser started |
| 2. What if the headless shell is missing? | `PLAYWRIGHT_BROWSERS_PATH` set to an empty folder | Exit code 1 and the message below, no browser started |
| 2. Is the hint correct? | `install-browser chromium-headless-shell --dry-run` | Names only the headless shell and two small helpers, never full Chrome |
| 3. Does `--config` work through `npx`? | `npx --no -- playwright-cli open --config ...`, from a project-local install with the global one hidden | Same result as the direct form, also with the headless shell missing |

The message for a missing headless shell:

```text
Error: Browser "chromium-headless-shell" is not installed; expected executable at <path>. Run `playwright-cli install-browser chromium-headless-shell` to install
```

The failed sign-in count was measured three times:

- **First two starts:** the count was 0 before them and 0 about two minutes after, then 1 about a minute and a half later. The cause is unknown. Other sessions on the PC were using browsers at the time, full Chrome among them, and the Security log showed no matching event to this session.
- **Three more starts, with every new browser process logged:** the count stayed at 1 until 2 minutes 19 seconds after the last start, and no other browser started in that time.

The second measurement agrees with the 8 clean starts in issue #273. The third measurement, for task 4.2, ran during the live agent check: the count stayed at 0 from before the first start until almost two minutes after the last one the log saw, and more than six minutes after the agents' own. The log saw 45 headless shells start, two of them from the check, and no full Chrome or Edge.

During the build, both agents were installed by the installer into a mock project and run live, each once normally and once with the headless shell hidden. Each found the project's settings file after the user's one gave `ENOENT`, opened the page in `chromium-headless-shell`, and with the headless shell hidden reported `headless shell not installed` with the hint and started no browser. No agent made a call that the hook refuses, so the hook was tested with made-up calls only.

## Goals / Non-Goals

**Goals:**

- A wrong or forgotten option stops the page from opening. It never opens full Chrome.
- One settings file serves both agents and both forms of the tool.

**Non-Goals:**

- Stopping an agent that tries on purpose to get around its hook.
- Changing how the installer works.

## Decisions

### The settings file ships in the `jois-code` command folder

The file is `toolkit/commands/jois-code/headless-shell.json`. `/jois-code:validate` lives in that folder and dispatches `code-validator`, and the installer already copies and compares every file there. Claude Code reads only `.md` files as commands, so the file adds no command.

Alternatives considered:

- Beside the agents, in `toolkit/agents/`: needs a new item kind in the installer, with its own list, uninstall and hash handling, for one file.
- In a skill: `ui-reviewer` already needs `jois-design-ui-principles`, but that skill is about design, and `code-validator` does not use it.
- In `~/.playwright/cli.config.json`, the tool's global file: it changes the user's own browser use outside the toolkit.

The cost is that `ui-reviewer` installed on its own also needs `-Command jois-code`. It fails safely without it, and the docs say so.

### The agent tries two paths and reads the failure

The agent opens with `--config ~/.claude/commands/jois-code/headless-shell.json`. When that fails with `ENOENT`, it uses `.claude/commands/jois-code/headless-shell.json`. A missing file starts no browser, so the attempt is safe and no separate look-up command is needed. The path follows a space and not `=`, because bash does not expand `~` in `--config=~/...`.

### The hook enforces the file

Passing `--config` is still an instruction that a model can forget, and a forgotten one opens full Chrome. So the hook refuses these, in both forms of the tool:

- `open` that is not directly followed by `--config` and a path ending in `headless-shell.json`
- `attach`, which would drive the user's own browser
- `--browser`, `--headed`, `--extension` and `--cdp`, because an option on the command line wins over the file
- a `PLAYWRIGHT_MCP_` variable set in the command, because it also wins over the file

Requiring `--config` directly after `open` keeps the pattern simple when a URL holds `&`. The pattern follows "Writing a hook that survives bash" in the wiki: no `$`, and `\x5C` for a backslash.

### Two reasons, apart from `no browser tool`

A missing headless shell is reported as `headless shell not installed` and a missing file as `browser settings file not found`. The fix differs for each, so the existing reason `no browser tool` would send the user to the wrong install. The browser hint is `playwright-cli install-browser chromium-headless-shell`, or the same through `npx --no --`. It uses the tool's own command because the headless shell's version must match the tool's. It downloads into the user's Playwright folder, outside the project, so the agent only prints it.

### The rule is short and unscoped

`jois-test-headless-browser` loads in every session, because an inline script touches no file that a `paths:` list could match. It stays within about 15 lines of body text to keep that cost small.

## Risks / Trade-offs

- [A `PLAYWRIGHT_MCP_BROWSER` or `PLAYWRIGHT_MCP_EXECUTABLE_PATH` variable already set in the user's environment wins over the file, as the tool's source shows] → The hook cannot see it in the command. The wiki names it. Nothing in the toolkit sets it, and it was not set on the tested machine.
- [A later `playwright-cli` changes its messages] → The agent reports any other failure of `open` with its text, and never tries another browser.
- [The agents are updated but the `jois-code` commands are not] → The file is missing, so the browser checks are reported as not done with the installer command.
- [The hook refuses a harmless call, such as one with `--config` after the URL] → The refusal states the exact form to use.

## Migration Plan

After the merge the user installs, when they decide, the `jois-code` commands, both agents and the rule, with `-Force` where a copy exists. Installing the commands first avoids a period in which the agents miss the file. To roll back, install the earlier versions.
