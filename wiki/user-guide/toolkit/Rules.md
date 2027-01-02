# Rules

This page says what the toolkit's rules are, when each one loads and why some load in every session. A rule is a short markdown file that Claude Code loads on its own, so nobody has to invoke it. The rules are the files in `toolkit/rules/`, and the catalogue of all eighteen is in the [Toolkit Guide](Toolkit-Guide.md).

## How a rule loads

A rule with no `paths:` list in its frontmatter loads at session start, in every project. A rule with a `paths:` list of file patterns, such as `"**/*.java"`, loads once a matching file is read or created. Frontmatter is the block of settings at the top of the file.

Tested on Claude Code 2.1.299: a scoped rule is not present before any matching file is touched. A change planned before any file is opened therefore has no scoped rules yet.

Every coding rule is scoped, so sessions that never touch code, such as tickets or workflows, load none of them. Scoped rules have no size limit, because they load only when needed and are written to be read, not squeezed.

## Unscoped rules

Nine rules have no `paths:` list. Each one covers work that touches no code file, so a scoped rule would be missing exactly when it matters. The commit rule and the replies rule are the two that apply to nearly every session, and they are described first.

`jois-git-commit-hygiene` keeps commits to one concern and lets Claude commit a finished, checked concern without asking for a confirmation word. A commit of images, deletions, renames or docs touches no code file, so a scoped rule would be missing exactly when those commits grow. It asks nothing unless Claude is about to commit. Claude stages by explicit path and prints the short hash and the message after each commit. On `main`, `master`, a detached HEAD or an unreadable branch name it first creates a feature branch named `<type>/<kebab-subject>`, with a number added when the name exists, and commits there. It commits nothing when a case is doubtful or a check fails, and says why. It never amends, rebases or resets a commit that a remote branch already holds, because undoing that needs a force-push, so it makes a new commit instead. A push still needs the confirmation word in every flow, and a commit never pushes. The one push exception is `/jois-git:land`, which pushes without the word only when its check shows the request's own changes unchanged and the push is not a force-push (a force-push replaces commits on the remote). That check also passes when `land` resolved a conflict in docs pages only and the request's own changes in every other file are unchanged. A conflict in any other file needs the word. The rule names that one command and no other. Every other push, and any other update where the request's own changes differ, still needs the word. Reinstall the rule and the `land` command together, because an older copy of the rule still asks for the word.

`jois-comms-replies` covers how Claude writes replies: plain words, the answer first, when to decide and when to ask, and how to ask. Replies happen in every session, whatever files are touched, so the rule loads in every session. It loads on every turn, so it is kept short (33 lines when this page was written) to keep its cost in each session small.

The other seven are:

- `jois-env-protect-sensitive` keeps sensitive information out of everything git tracks: links to the user's work, real names and emails, machine paths that hold a user name, organization and client names, and credentials. It tells Claude to write only approved placeholders instead: ids and slugs that start with `mock`, the domain `example.com`, a generic path such as `C:\Users\<you>\` and a short list of fake names. It loads in every session because the repo may become public and any file Claude writes can leak, whatever its type. The rule is the guidance. The hook that enforces it is described under [The sensitive-info guard](Install.md#the-sensitive-info-guard) on the Install page.
- `jois-test-mock-data` makes Claude test and verify with mock data and mock systems by default, and never use real systems or data unless the user asks in the current request. Verification such as a push or a deploy touches no code file.
- `jois-env-local-installs` lets Claude install packages only inside the project, such as through a project `.venv`, and asks the user when no project-local way exists. Installing a package touches no code file.
- `jois-env-stay-in-repo` keeps every file Claude creates for its own work under `.scratch/` in the project, and keeps every read and write inside the project. Those places apply before any code file is touched, so a scoped rule would load too late.
- `jois-code-data-model` tells Claude to load the `jois-data-model-principles` skill before it designs or changes a database schema, and to dispatch the `data-model-reviewer` agent when the change is done. It is unscoped although it is about code, because a schema also lives in `.sql` files, migrations and `CREATE TABLE` text inside a string in a code file, so no file-type list could name every place it applies. It stays within 15 lines of body text, because it loads in every session, and the detail lives in the skill, which loads only when a schema is touched.
- `jois-env-subagents` tells Claude which model to pass when it starts a subagent (a helper session that does delegated work) or a headless session (`claude -p`): `sonnet` by default, `haiku` only for pure search, and `opus` only when the user asks. It also points ordinary delegated work to the `jois-worker` agent. Delegation happens before any code file is touched, so a scoped rule would load too late.
- `jois-test-headless-browser` makes Claude open pages in the headless shell, `chromium-headless-shell` (Playwright's small browser with no window), in any one-off script or command. When the shell is missing, Claude says the check was not done, gives the install hint and does not fall back to full Chrome or Edge. Full Chrome or Edge is for a check that needs something the shell does not have, and then it is started once and reused. The reason is that each new Chrome or Edge profile can cause a failed Windows sign-in, and enough of them lock the account. An inline script that opens a page touches no code file.

## The documents rule

`jois-comms-documents` is scoped to `**/*.md`. It loads when a markdown file is read or created, and not in sessions that never touch markdown. It asks for the purpose or result first and a header for each topic, nested by hierarchy.

Bullets are for parallel items that can be reordered without losing meaning, such as flags or file names. Reasoning is written as a paragraph, so that a "because" or a "so" stays attached to what it connects. A rule also asks that each remaining bullet hold one idea, that a technical term be defined on first use, and that each next step name an owner and a date. The toolkit's own markdown and the toolkit pages of this wiki follow it.

## The scoped coding rules

The scoped rules are split by what they cover:

- Three core rules, `jois-code-core-principles`, `jois-code-architecture-boundaries` and `jois-code-quality`, apply to source-code file types.
- One rule per technology: `jois-code-typescript-react`, `jois-code-java`, `jois-code-python`, `jois-code-config-files` and `jois-code-scripts`.

The technology rules add mechanics and do not restate the principles.

## Where a rule can be overridden

A project's own `CLAUDE.md` takes precedence over an installed rule. To keep the rules out of unrelated projects, install with `-Scope project` (see [Install](Install.md)).
