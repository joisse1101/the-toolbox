# Docs Setup

This page explains what `/jois-init:docs` writes into a project, how the nested wiki layout works and what the command cannot do for you. The command sets up a docs process in the project it runs in, on GitHub or on GitLab. The pages live in the repo, are checked for drift and are copied one way to the project's wiki. The short recipe is on [Task Recipes](Task-Recipes.md), and the item list is in the [Toolkit Guide](Toolkit-Guide.md).

The command needs the `jois-init-docs-templates` skill folder, which holds every file it writes. Install it with `.\Install-Toolkit.ps1 -Skill jois-init-docs-templates`, in the project or in `~/.claude`. If neither has it, the command says so, names `Install-Toolkit.ps1` and writes nothing.

The command first checks the project (a git repo, the host of the `origin` remote, `wiki/`, a root `CLAUDE.md`, `openspec/config.yaml`) and reports what it found. It then asks about each write on its own yes or no question, and a no skips only that write.

## How it reads the host

The host decides which files the command writes, so the command reads it once, at the start, and every later step uses that answer. It runs `git remote get-url origin` and takes the host name from the URL, in its `https://`, `ssh://` and `git@host:path` forms. A host of `github.com` means GitHub, and a host name that contains `gitlab` means GitLab, so a company domain such as `gitlab.example.com` counts.

Any other host name, or a repo with no `origin`, gets one question: is the project on GitHub or GitLab? The question names the evidence the command found, which is `.github/workflows/`, `.gitlab/` or `.gitlab-ci.yml`, each only when it exists. The command never calls `gh` or `glab` to find the host, because it needs neither tool otherwise and the user is there to answer.

When the question gets no answer, such as in a headless run, the host stays unknown. The command then writes only the parts that do not depend on the host, which are the checker, the builder, their tests, the starter pages, the docs standard page and the OpenSpec guidance. It skips the workflows, the publisher, the hook, the PR line and the routing block, and says which it skipped. A repo with no `origin` still gets the setup as far as the host allows, but the wiki cannot be published until an `origin` exists.

## What it writes

Both hosts get these:

- `scripts/check_docs.py` and `scripts/build_wiki.py`: the checker and the builder, plain Python with no install step.
- `scripts/tests/test_check_docs.py` and `scripts/tests/test_build_wiki.py`: their tests.
- A starter `wiki/Home.md` and `wiki/_Sidebar.md`, each written only when missing and edited by hand from then on. The starter Home has a `## Using` section for people who use the project and a `## Contributing` section for people who change it, and both starter pages link the docs standard page.
- `wiki/Writing-The-Docs.md`: the docs standard page, offered on its own question after the two starter pages (see [The docs standard page](#the-docs-standard-page)). Its title and standard text sit in a managed block, and a `## This project's conventions` section below the block belongs to the repo.
- An optional routing section in the root `CLAUDE.md`: a heading and bullets between markers, and a starter routing table directly below them (see [The routing table](#the-routing-table)). The bullets name the host's wiki, and on GitLab they also say to publish by hand and that the hook runs the checker. The table is the same on both hosts.
- When `openspec/config.yaml` exists, optional archive guidance that tells the archiver to update the affected page first, list each new page in `wiki/_Sidebar.md`, link a new topic folder from `wiki/Home.md` and add its row to the routing table in `CLAUDE.md`, then run `scripts/check_docs.py` and fix every problem it reports. It also tells the archiver that a change to a design that a wiki page holding `archive:` blocks (a `design.md` or a flat topic page) records edits that page's `## Current design` section, adding it under the page title on a `design.md` or before the first block on a flat page when it is missing. It edits a row in place and keeps its key at the start of the Source cell, never deletes a row (it marks it `Superseded by ...` instead), and never edits a slice's marked block or a `## Sources` row. A last line says that when `wiki/Writing-The-Docs.md` exists, the archiver writes and edits every wiki page as it says: the page kind, the audience section of `wiki/Home.md`, the readability rules, links to entries of a `Glossary.md` when the project has one, and the certainty labels. The line is conditional on the page, so a project without it is never sent to a missing file. The `jois-init:opsx` blocks are not touched.

On GitHub the command also writes:

- `.github/workflows/docs-check.yml`: runs the checker on every pull request.
- `.github/workflows/wiki-publish.yml`: publishes the pages to the wiki.
- One checklist line in `.github/pull_request_template.md`, created when the template is missing. <!-- docs-check: ignore -->

On GitLab the command writes no workflow, because the project has no CI runner to run one. It writes these instead:

- `scripts/publish_wiki.py` and `scripts/tests/test_publish_wiki.py`: the publisher and its tests (see [The GitLab publisher](#the-gitlab-publisher)). <!-- docs-check: ignore -->
- A git `pre-push` hook that runs the checker before each push (see [The pre-push hook](#the-pre-push-hook)).
- One checklist line in `.gitlab/merge_request_templates/Default.md`, the file GitLab uses as the default merge request description. The command creates it when it is missing. <!-- docs-check: ignore -->

The command offers the publisher and the hook only when the checker is there, so a refused checker also skips both. It ends with a one-line report, each part marked `added`, `replaced`, `unchanged` or `skipped`.

## The report

The line starts with the host (`host: github`, `host: gitlab` or `host: unknown`) and then lists the parts. On GitHub it holds a `workflows` field. On GitLab it holds `publisher` and `pre-push hook` fields and no `workflows` field, because the workflows are not written there. When the host is unknown, each field that depends on the host (`workflows`, `publisher`, `pre-push hook`, `PR line`, `CLAUDE.md routing`) shows `skipped`. A foreign hook, or a set `core.hooksPath`, gives `pre-push hook: skipped`.

The line ends with a `docs standard` field on both hosts. It covers `wiki/Writing-The-Docs.md` and its two link appends, and it does not depend on the host, so it shows `added` on an unknown host when the page was written. It is separate from `builder`, which keeps covering the starter Home and sidebar. The value starts from the page itself. A page that is unchanged but got a link append reports `added`. When a link append is declined, the field names the page and the links apart, as `page=added, links=skipped (declined)`, because the check keeps failing until the link is added.

When the other host's managed files exist, for example a marked `wiki-publish.yml` in a project that is now on GitLab, the command names them in its findings and again after the report. It says they do not run on this host and deletes none of them, because a project may be moving and the user decides.

## The nested layout

Pages sit in topic folders under `wiki/` at the repo root, for example `wiki/architecture/billing/refunds.md`. <!-- docs-check: ignore --> A project on the old layout runs `git mv docs/wiki wiki` and re-runs the command. The nested pages sit directly in `wiki/`, and the output is built only in a temporary folder.

`Home.md` and `_Sidebar.md` are both hand-written and carry no markers, so a re-run never changes them. The one exception is the link to the docs standard page (see [The docs standard page](#the-docs-standard-page)). The sidebar lists pages in the order you write them, so it can follow a reading order, and nothing generates it. The checker keeps the sidebar complete. It fails on a page not linked once from `_Sidebar.md`, a page linked twice, a sidebar link that does not resolve and a second sidebar link to `Home.md`, because the sidebar may link `Home.md` once, at the top. It also fails on a broken relative link, a page not linked from `Home.md`, a `CLAUDE.md` link into `wiki/` that names no file, a missing path in inline code and an oversized `CLAUDE.md`. It also fails once per topic folder (the first folder under `wiki/`) that has no routing row in the root `CLAUDE.md`. A routing row is a table row that links any page under the topic, nested pages included, and the linked page need not exist, because the broken-link check already reports that. A link in a paragraph, a bullet or a fenced code block does not count. The check reads only the root `CLAUDE.md` and is skipped when the repo has none. A non-markdown file under `wiki/` also fails, because the wiki would not publish it.

The GitHub wiki is flat, so the builder joins folders with `-`: the page `wiki/architecture/billing/refunds.md` becomes `architecture-billing-refunds`. <!-- docs-check: ignore --> The builder rewrites links to match and keeps anchors. Two pages with the same flat name make it fail, and renaming or moving a page changes its wiki URL. The checker runs the same flat-name check on GitLab, where the publisher does not flatten, so it keeps one checker for both hosts. That costs a rare false alarm, for example `wiki/a-b.md` next to `wiki/a/b.md`.

## The docs standard page

The page [Writing the docs](../Writing-The-Docs.md) is this repo's copy of the template. It holds the rules that every page in `wiki/` follows, so that a person, an OpenSpec archive and `/jois-code:archive` write pages that read the same way: the page kinds, the two audiences (people who use the project and people who change it), the readability rules, how to use a glossary and the labels that keep what was checked apart from what was assumed. The readability rules follow the `jois-comms-documents` rule of the toolkit.

The page's title and standard text sit between `jois-init:docs` markers, and a `## This project's conventions` section sits below the end marker with no markers. The block is managed so that a re-run offers template updates as a diff with one question, and a project would otherwise never receive a fixed or extended standard. The section is repo-owned so that the project's own rules survive every re-run, in the same way as the routing table below its block.

The page sits at the wiki root, beside `Home.md`, and not in a folder. The checker's routing check looks only at topic folders, so a root page needs no row in `CLAUDE.md`, and it cannot collide with a folder page in the flat GitHub build.

The checker wants every page linked once from `Home.md` and once from `_Sidebar.md`. A fresh project gets both links from the starter pages. An existing project's Home and sidebar are never changed, and without a link the checker fails twice. On GitLab the pre-push hook then blocks every push. So when the page is written and a Home or sidebar that already exists does not link it, the command asks one question per file to append one link line. The page question says that these two questions follow. A file that already links `Writing-The-Docs.md`, or that the command just wrote from the template, gets no question.

Each append changes no other line and is shown as a diff first. The Home line goes after the last link line of the `## Contributing` section when Home has one, because the page is for people who change the project. Otherwise it goes after the last link line of the file. A Contributing section with no link gets the line directly under its heading, and a file with no link line at all, such as a starter page from an older version, gets it before its closing comment. The sidebar line is always a top-level link after the sidebar's last link line, so the page never turns into a child of an indented group. After a no, the command says that the check keeps failing until the link is added by hand, and on GitLab that pushes stay blocked. A project that declines the page asks no link question.

The page is optional for everything else. `/jois-code:archive` and the OpenSpec guidance read it only when it exists, as [Command Details](Command-Details.md) explains.

## The GitLab publisher

`scripts/publish_wiki.py` publishes `wiki/` to the project's GitLab wiki from your machine. It is run by hand from the default branch after a merge, and automatic publishing after a merge is not part of the setup. <!-- docs-check: ignore -->

GitLab builds its wiki page tree from folders, so unlike the GitHub builder the publisher keeps the folder tree of `wiki/`. It writes `Home.md` as `home.md` and `_Sidebar.md` as `_sidebar.md`, which are the names GitLab looks for. It removes `.md` from relative link targets and keeps their anchors, because GitLab links pages without the extension. It starts each relative link in the two navigation pages with `/`, because those pages are shown from the wiki root. Links inside fenced code and web links stay as written.

The wiki lives at the `origin` address with `.git` replaced by `.wiki.git`, and `--remote` gives another address. The script builds and clones in a temporary folder outside the repo and removes it at the end, so a project that does not ignore a scratch folder never gets build files in its working tree. With `--out DIR` it builds the pages into `DIR` and stops, without cloning or pushing, so you can look at the result.

The token comes from the environment variable `WIKI_PUSH_TOKEN`. The token must be able to push to the wiki: a fine-grained token with the wiki create, read, update and delete permissions, or a token with the `write_repository` scope from an account with a role such as Developer. The script puts it only in the clone and push addresses, never prints it and never saves it in the clone's remote address, and a failed push shows `***` in its place. Without the token the script uses your saved git login, and git never waits for a password prompt.

It pushes to the wiki's own branch, because older GitLab wikis use `master` and newer ones use `main`, and it prints the branch it pushed. `--branch` overrides the choice, which is needed on an empty wiki, where older git reports only the local default branch.

Before it does anything else, the script runs the docs checker and refuses to publish when it reports a problem. Publishing by hand has no CI gate, so this check is what stops a broken page reaching the wiki. It then warns about wiki commits that were not made by its bot since its last publish, which are edits made in the browser, and overwrites them anyway. It commits only when something changed, and says so when nothing did.

## The pre-push hook

On GitLab the project has no runner that checks pull requests, so the command offers a git `pre-push` hook. The hook runs `scripts/check_docs.py` before each push and blocks the push when the check fails. It tries `python3`, `python` and `py -3` and takes the first that is Python 3.9 or later, which skips the Windows Store stub that sits on the PATH but is not Python.

The command writes the hook from `hooks/pre-push` in the template folder into the folder that `git rev-parse --git-path hooks` names, with LF line endings, and then makes it executable. LF matters because a shell runs the file and fails on CRLF. It does not use `core.hooksPath` and does not track a hook folder in the repo. Setting `core.hooksPath` would switch off every hook already in `.git/hooks`, including the sensitive-info guard's, so the hook goes into the existing folder instead. In a worktree that folder is the main checkout's `.git/hooks`, which the worktree shares, and the command counts it as part of the project. <!-- docs-check: ignore -->

The command never replaces a `pre-push` hook that has no `jois-init:docs` markers, and never appends to it, because many hooks end in `exec` and would never reach an appended line. It shows the line to add by hand, `python scripts/check_docs.py || exit 1`, and says to put it before any `exec` line of that hook and to use `python3` where `python` is not Python 3. It reports `pre-push hook: skipped`. When `core.hooksPath` is set, the hooks folder is usually tracked and shared, so the command writes nothing there and also reports `skipped`.

The hook blocks when no Python or no checker is found, because a check that silently skips is worse than a blocked push. The message names `git push --no-verify`, which skips the hook. That matters because the hooks folder is shared by every branch, and a branch made before the setup has no checker and would otherwise be stuck.

The hook checks the working tree, not the commits being pushed, so an uncommitted fix passes it. Checking the pushed commits would need a temporary checkout per push, which is slow for a docs check. The publisher runs the checker again before it publishes, so a page that passed the hook this way still cannot reach the wiki broken.

## The routing table

The routing section of `CLAUDE.md` has two parts. The heading and the fixed bullets sit between `jois-init:docs` markers, and the command manages them. The routing table sits directly below the end marker and has no markers, because the repo owns it from the first write. A re-run never compares the table with the template and never changes its rows, so rows that the project or the archive command added are safe. The table sits outside the block because a re-run replaces everything between the markers, and that once deleted hand-added rows and, in one project, a whole hand-written section.

A `CLAUDE.md` that has no markers but already has its own routing table gets only the heading and bullets. The command finds that table by its links, not by its header: it is the first table outside code fences that has a row linking a page under `wiki/<folder>/`. That is the same rule the checker and the archive command use, so all three agree on which table is the routing table.

### Migrating an old block

An older version put the table inside the markers. When a re-run finds a table between the markers, it shows one diff and asks one question. The new file keeps every row and every hand-written line, and the diff makes three moves:

- Hand lines between the begin marker and the `## Where the docs are` heading move, word for word, to directly above the begin marker.
- The table moves, word for word, to directly below the end marker.
- When a routing table already sits outside the markers, the rows it lacks are appended to it in its column style, and the inside table is removed. A row is never dropped as redundant.

A yes writes the file and reports `CLAUDE.md routing: replaced`. A no leaves the file as it is and reports `CLAUDE.md routing: skipped (declined)`. A declined repo still passes the checker, because the checker finds a routing row anywhere in `CLAUDE.md`. If the heading cannot be found, the command does not guess where the hand lines end. It still carries the table out and says that every other line between the markers would be lost, so you can decline.

## One-time setup

The command cannot do these things, and it states them after it adds the publish workflow, the publisher or the hook.

On GitHub:

- Enable the wiki in the repo (Settings, Features, Wikis).
- Create one first wiki page in the web interface, because git cannot clone an empty wiki.
- Set Actions workflow permission to read and write (Settings, Actions, General, Workflow permissions).

On GitLab:

- Turn the wiki on (Settings, General, Visibility, Wiki).
- Put a token in `WIKI_PUSH_TOKEN`, or keep a saved git login, that can push to the wiki: a fine-grained token with the wiki create, read, update and delete permissions, or a token with the `write_repository` scope from an account with a role such as Developer.
- Publish by hand from the default branch after a merge, with `python scripts/publish_wiki.py`.
- Install the hook once in each clone, by running `/jois-init:docs` there, where every other part reports `unchanged`. A contributor without the toolkit copies `hooks/pre-push` from the template folder into the folder that `git rev-parse --git-path hooks` names. <!-- docs-check: ignore -->
- Remember that the hook checks the working tree.

## The overwrite rule

Publishing is one way, from `wiki/` to the wiki, and nothing syncs back. Each publish deletes every wiki page that is not in `wiki/`. Before it overwrites, the publisher warns about wiki commits not made by its bot (the Actions bot on GitHub, `wiki-publish-bot` on GitLab), and then publishes anyway. Edit pages in the repo, never in the wiki.

## Re-running

Every managed block sits between `jois-init:docs begin` and `jois-init:docs end` markers. A re-run replaces the block in place and never adds a second copy, and text outside the markers is kept. A hand edit between the markers is overwritten. A file that has no markers and differs from the template is shown as a diff and needs a yes before it changes. The two starter wiki pages and the routing table are the exception: they carry no markers and are never changed once they exist. Only the migration above moves table rows, and it keeps every one.

The docs standard page is the mixed case. Its title and standard text sit between markers, so a re-run offers a template update as a diff with one question and never adds a second copy. Its `## This project's conventions` section sits below the end marker and a re-run never changes it. The one change a re-run may make to an existing Home or sidebar is a single appended line that links the page, after its own yes, as [The docs standard page](#the-docs-standard-page) describes.

A project that moves between hosts keeps the old host's files, and a hand-written `scripts/publish_wiki.py` with no markers, like the one a GitLab project may already have, is shown as a diff and replaced only after a yes. <!-- docs-check: ignore -->

## What is unchecked

The first real publish is unchecked on both hosts. On GitHub the workflow runs only on GitHub, and on GitLab nothing runs until someone runs the publisher. This repo's tests cover the builder, the publisher and the hook offline, against local bare repositories only.
