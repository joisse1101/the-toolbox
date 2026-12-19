# Docs Setup

This page explains what `/jois-init:docs` writes into a project, how the nested wiki layout works and what the command cannot do for you. The command sets up a docs process in the project it runs in, on GitHub or on GitLab. The pages live in the repo, are checked for drift and are copied one way to the project's wiki. The short recipe is on [Task Recipes](../../user-guide/toolkit/Task-Recipes.md), and the item list is in the [Toolkit Guide](../../user-guide/toolkit/Toolkit-Guide.md).

The command needs the `jois-init-docs-templates` skill folder, which holds every file it writes. Install it with `.\Install-Toolkit.ps1 -Skill jois-init-docs-templates`, in the project or in `~/.claude`. If neither has it, the command says so, names `Install-Toolkit.ps1` and writes nothing.

The command first checks the project (a git repo, the host of the `origin` remote, `wiki/`, a root `CLAUDE.md`, `openspec/config.yaml`) and reports what it found. It then checks that the wiki is sorted by audience, and offers a one-time migration when it is not (see [Sorting the wiki](#sorting-the-wiki)). After that it asks about each write on its own yes or no question, and a no skips only that write. The contributor pages (setup, testing and repository layout) are drafted by a sibling command, described in [Contributor pages](#contributor-pages).

## How it reads the host

The host decides which files the command writes, so the command reads it once, at the start, and every later step uses that answer. It runs `git remote get-url origin` and takes the host name from the URL, in its `https://`, `ssh://` and `git@host:path` forms. A host of `github.com` means GitHub, and a host name that contains `gitlab` means GitLab, so a company domain such as `gitlab.example.com` counts.

Any other host name, or a repo with no `origin`, gets one question: is the project on GitHub or GitLab? The question names the evidence the command found, which is `.github/workflows/`, `.gitlab/` or `.gitlab-ci.yml`, each only when it exists. The command never calls `gh` or `glab` to find the host, because it needs neither tool otherwise and the user is there to answer.

When the question gets no answer, such as in a headless run, the host stays unknown. The command then writes only the parts that do not depend on the host, which are the checker, the builder, their tests, the starter pages, the docs standard page and the OpenSpec guidance. It skips the workflows, the publisher, the hook and the routing block, and says which it skipped. A repo with no `origin` still gets the setup as far as the host allows, but the wiki cannot be published until an `origin` exists.

## What it writes

Both hosts get these:

- `scripts/check_docs.py` and `scripts/build_wiki.py`: the checker and the builder, plain Python with no install step.
- `scripts/tests/test_check_docs.py` and `scripts/tests/test_build_wiki.py`: their tests.
- A starter `wiki/Home.md` and `wiki/_Sidebar.md`, each written only when missing and edited by hand from then on. The starter Home has a `## User guide` section for people who use the project, a `## Contributing` section for people who change it and a `## About the docs` section that links the docs standard page. The starter sidebar has the matching `**User guide**` and `**Contributing**` groups, with the docs standard page in the root block above them. Both sections and both groups start empty, so the first page of each kind lands in the right place (see [Sorting the wiki](#sorting-the-wiki)).
- `wiki/Writing-The-Docs.md`: the docs standard page, offered on its own question after the two starter pages (see [The docs standard page](#the-docs-standard-page)). Its title and standard text sit in a managed block, and a `## This project's conventions` section below the block belongs to the repo.
- An optional routing section in the root `CLAUDE.md`: a heading and bullets between markers, and a starter routing table directly below them (see [The routing table](#the-routing-table)). The bullets name the host's wiki, and on GitLab they also say to publish by hand and that the hook runs the checker. The table is the same on both hosts.
- When `openspec/config.yaml` exists, optional OpenSpec guidance: four blocks in the lists `rules.proposal`, `rules.tasks`, `operations.apply.guidance` and `operations.archive.guidance`, offered as one write (see [The OpenSpec rules](#the-openspec-rules)). The `jois-init:opsx` blocks are not touched.

On GitHub the command also writes:

- `.github/workflows/docs-check.yml`: runs the checker on every pull request.
- `.github/workflows/wiki-publish.yml`: publishes the pages to the wiki.

On GitLab the command writes no workflow, because the project has no CI runner to run one. It writes these instead:

- `scripts/publish_wiki.py` and `scripts/tests/test_publish_wiki.py`: the publisher and its tests (see [The GitLab publisher](#the-gitlab-publisher)). <!-- docs-check: ignore -->
- A git `pre-push` hook that runs the checker before each push (see [The pre-push hook](#the-pre-push-hook)).

The command offers the publisher and the hook only when the checker is there, so a refused checker also skips both. It ends with a one-line report, each part marked `added`, `replaced`, `unchanged` or `skipped`.

## The report

The line starts with the host (`host: github`, `host: gitlab` or `host: unknown`). A `wiki sort` field follows it, with `unchanged` when the wiki was already sorted or held no pages, `replaced` when the migration was applied and `skipped (declined)` when the user said no. The other parts come after it. On GitHub it holds a `workflows` field. On GitLab it holds `publisher` and `pre-push hook` fields and no `workflows` field, because the workflows are not written there. When the host is unknown, each field that depends on the host (`workflows`, `publisher`, `pre-push hook`, `CLAUDE.md routing`) shows `skipped`. A foreign hook, or a set `core.hooksPath`, gives `pre-push hook: skipped`. The `OpenSpec guidance` field covers all four OpenSpec blocks: it is `replaced` when any block was replaced, otherwise `added` when any was added, otherwise `unchanged`.

The line ends with a `docs standard` field on both hosts. It covers `wiki/Writing-The-Docs.md` and its two link appends, and it does not depend on the host, so it shows `added` on an unknown host when the page was written. It is separate from `builder`, which keeps covering the starter Home and sidebar. The value starts from the page itself. A page that is unchanged but got a link append reports `added`. When a link append is declined, the field names the page and the links apart, as `page=added, links=skipped (declined)`, because the check keeps failing until the link is added.

When the other host's managed files exist, for example a marked `wiki-publish.yml` in a project that is now on GitLab, the command names them in its findings and again after the report. It says they do not run on this host and deletes none of them, because a project may be moving and the user decides.

## The old PR checklist line

Earlier versions of the command also added one checklist line to the host's PR template, asking whether the affected wiki page was updated. It is no longer written. The line predates `/jois-git:write-pr`, which builds the PR body from its own template, and the wiki duty it reminded of is enforced by the OpenSpec docs rules and by `scripts/check_docs.py`.

A re-run looks in the host's PR template (`.github/pull_request_template.md` on GitHub, `.gitlab/merge_request_templates/Default.md` on GitLab). When it finds a `jois-init:docs` block there, it shows the removal as a diff and asks on its own question. A yes removes the marker lines and the lines between them, keeps every other line, and deletes the file when only blank lines remain. A no keeps the file, and the report shows `PR line: kept (legacy)`. A removal shows `PR line: removed`. When there is no old block, the report holds no `PR line` field. On an unknown host the command asks nothing and names the block in its findings, and a PR template of the other host is never touched. The block can also be deleted by hand. <!-- docs-check: ignore -->

## The nested layout

Pages sit in folders under `wiki/` at the repo root, for example `wiki/contributing/billing/refunds.md`. <!-- docs-check: ignore --> A project on the old layout runs `git mv docs/wiki wiki` and re-runs the command. The nested pages sit directly in `wiki/`, and the output is built only in a temporary folder. Which folder a page belongs in is decided by audience, component and layer (see [Sorting the wiki](#sorting-the-wiki)).

`Home.md` and `_Sidebar.md` are both hand-written and carry no markers, so a re-run never changes them. The one exception is the link to the docs standard page (see [The docs standard page](#the-docs-standard-page)). The sidebar lists pages in the order you write them, so it can follow a reading order, and nothing generates it. The checker keeps the sidebar complete. It fails on a page not linked once from `_Sidebar.md`, a page linked twice, a sidebar link that does not resolve and a second sidebar link to `Home.md`, because the sidebar may link `Home.md` once, at the top. It also fails on a broken relative link, a page not linked from `Home.md`, a `CLAUDE.md` link into `wiki/` that names no file, a missing path in inline code and an oversized `CLAUDE.md`. It also fails once per topic folder that has no routing row in the root `CLAUDE.md`. In a wiki that declares the sorting standard (see [Which wikis the full run sorts](#which-wikis-the-full-run-sorts)), a topic folder is each audience folder (`user-guide/` and `contributing/`) that holds a page, and each folder directly under `contributing/` that holds a page. In any other wiki a topic folder is each folder directly under `wiki/`, as the checker required before the sorting rules existed. The audience folder counts as a topic because it is the first folder a reader meets, and a component folder under `contributing/` counts because each component is a separate area of work, so one row for `contributing/` alone would hide it. A routing row is a table row that links any page under the topic, nested pages included, and the linked page need not exist, because the broken-link check already reports that. A link in a paragraph, a bullet or a fenced code block does not count. The check reads only the root `CLAUDE.md` and is skipped when the repo has none. A non-markdown file under `wiki/` also fails, because the wiki would not publish it.

A path in inline code is exempt when git ignores it. A missing folder counts as ignored when a `.gitignore` rule written for folders (ending in `/`, such as `dist/`) covers it, whether or not the inline path ends in `/`. Git applies such a rule only to a path it knows is a folder, and decides a missing path from its text alone, so the checker asks git about the path without its trailing `/` and about a made-up file inside it, which a folder rule or a `folder/*` rule covers. A clean checkout, such as CI, then agrees with a machine that has the folder. A rule counts only when its pattern is non-empty and does not start with `!`. A blank `.gitignore` line does not count, because in a CRLF checkout git reads it as an empty pattern that matches any missing path ending in `/`, and that once let such paths pass on Windows while CI failed them. Neither question ends in `/` for the same reason: git names only the last rule that matched, so the blank line would hide a real rule above it. A `!` rule does not count, because it un-ignores the path.

The GitHub wiki is flat, so the builder joins folders with `-`: the page `wiki/contributing/billing/refunds.md` becomes `contributing-billing-refunds`. <!-- docs-check: ignore --> The builder rewrites links to match and keeps anchors. Two pages with the same flat name make it fail, and renaming or moving a page changes its wiki URL. The checker runs the same flat-name check on GitLab, where the publisher does not flatten, so it keeps one checker for both hosts. That costs a rare false alarm, for example `wiki/a-b.md` next to `wiki/a/b.md`.

## Sorting the wiki

The wiki is sorted by audience, then component, then layer, so one rule places every page and the checker can enforce it. Level 1 is an audience folder, `user-guide/` for people who use the project and `contributing/` for people who change it. Level 2 is a component, or a product area under `user-guide/`, and level 3 is an optional code layer or product area. No page sits deeper than three folders, folder names are lowercase words joined by `-`, and only `Home.md`, `_Sidebar.md`, `Glossary.md` and `Writing-The-Docs.md` sit directly in `wiki/`. The sidebar has a bold group line per audience and an unlinked bullet per deeper folder, and Home has a heading per folder in the same order, so a page's folder, its sidebar group and its Home heading always match. The full rule is in the Sorting section of the docs standard page, which each project gets as `wiki/Writing-The-Docs.md`.

The rule exists because a flat or ad hoc wiki gave a reader no way to tell which pages were for them, and gave an agent no rule for where a new page goes. A rule that the checker can run replaces a judgement that each author made differently.

### Which wikis the full run sorts

A full run of the checker applies the sorting checks (tree, sidebar, Home and the topic-folder routing rows) only when `wiki/Writing-The-Docs.md` has a `##` heading that starts with `Sorting`, in any letter case. That heading is how a wiki declares that it follows the sorted standard. Without it the full run checks one routing row per folder directly under `wiki/` and no sorting rule, so a project that never adopted the standard, such as a flat wiki with `Future-Releases.md` at its root, sees no new failure when it takes the new checker. The starter wiki and the migration both bring the template page, so a new or migrated project declares the standard and is fully checked. Deleting the Sorting section turns the sorting checks off in a full run, which is a deliberate edit to the standard page and shows in review.

`--only sorting` ignores the declaration and always applies the sorting checks. It is the detector of the sorting step below, and it must report an unsorted wiki as unsorted, whatever its standard page says.

### The sorting step

Step 2 of the command is the sorting step, and it runs before anything is written. It runs the template's checker with `--only sorting`, which runs only the sorting checks, writes nothing and prints `sorting check passed` when there is no problem. A project with no `wiki/`, or with no page outside the root pages, counts as sorted. The report then shows `wiki sort: unchanged` and the command carries on.

### The migration

When the check names problems, the command drafts a move map: for each page that is not in a sorted place, a new path under `wiki/`, and one routing row for each folder that the routing rule needs and the table lacks. The map is a judgement about audience and component, so the command shows it as a table of old path and new path and shows the dry-run diff of the script `migrate/sort_wiki.py` in the template skill. <!-- docs-check: ignore --> It then asks one yes or no question for the whole migration. A model's placement can be wrong, and one question over a visible map is cheaper to correct than a page-by-page walk through a dozen moves. A no changes nothing.

The command passes the map as a quoted heredoc on the same command line as the script, so no file is written and the command still matches the `allowed-tools` patterns. The script takes the map as JSON on standard input, with `moves` (old path to new path, relative to `wiki/`) and an optional `routing_rows`. Without `--apply` it prints the moves and a unified diff and writes nothing. It refuses a map, writes nothing and names the page when a page is missing, a target is not a sorted place, a target is already a page or two pages share a target. After the moves every page must pass the tree rules, so a page that the map leaves in an unsorted place is refused too. The script loads the tree rules from the template's checker by path, so the rules have one definition. With `--apply` it moves each page with `git mv` when git tracks it, rewrites the links to the moved pages, rebuilds `_Sidebar.md` and `Home.md` and appends the routing rows after the last line of the routing table in the root `CLAUDE.md`. The script cannot rewrite an inline-code folder path such as `wiki/viewer/` in other markdown, because a folder can split across audiences and has no single new path. It warns instead, in the dry run and with `--apply`, naming the file, the line and the path for each folder that will not exist after the moves. The command fixes each one in the same question, by naming the edit in the diff it shows and making it after a yes. The files the script writes equal the diff that was shown, because the user answered on that diff. The command then runs the read-only check again and reports `wiki sort: replaced`. <!-- docs-check: ignore -->

The script lives in the template skill's `migrate/` folder and is never copied into a project, because a project runs the migration once. Every moved page gets a new published wiki name at the next publish, so the command says so before its report: links to the old published pages from outside the repo break, and the links inside the repo are all rewritten.

### What waits for a sorted wiki

The new checker would reject a layout that an unsorted wiki still has, and it would block pushes that the old checker allowed. So after a no, the parts that depend on sorting are skipped with the reason "wiki not sorted", and the report names each one. The checker and its test are not offered, and the project's own checker stays. The docs standard page and the `CLAUDE.md` routing block are not offered either, because their text states the sorted layout and the wiki would break it. The starter `Home.md` and `_Sidebar.md` are not written, because a wiki exists and the starter pages describe the sorted layout. The builder, the workflows, the publisher, the hook and the OpenSpec guidance are still offered, because they run whichever checker the project has, and the OpenSpec wording applies only when `wiki/Writing-The-Docs.md` has a Sorting section. A re-run after the wiki is sorted offers the skipped parts.

### The new checks

The checker's sorting checks are the tree check, the sidebar check, the Home check and the routing check described above. The tree check fails on a page directly in `wiki/` that is not a root page, on a level-1 folder that is not an audience folder, on a page deeper than three folders and on a folder name that is not lowercase words joined by `-`. The sidebar check fails when a page sits before the first group, outside its folder's group or after a subgroup, when a group matches no folder and when a folder appears as a group twice. The Home check fails when a heading matches no folder or is out of order, and when a page sits under the heading of another folder. Each failure line ends with a pointer to the Sorting section of the docs standard page, so a person who copies the checker into a project by hand learns why it fails.

## The docs standard page

The page [Writing the docs](../../Writing-The-Docs.md) is this repo's copy of the template. It holds the rules that every page in `wiki/` follows, so that a person, an OpenSpec docs task and `/jois-code:archive` write pages that read the same way: the page kinds, the two audiences (people who use the project and people who change it), the readability rules, how to use a glossary and the labels that keep what was checked apart from what was assumed. The readability rules follow the `jois-comms-documents` rule of the toolkit.

The page's title and standard text sit between `jois-init:docs` markers, and a `## This project's conventions` section sits below the end marker with no markers. The block is managed so that a re-run offers template updates as a diff with one question, and a project would otherwise never receive a fixed or extended standard. The section is repo-owned so that the project's own rules survive every re-run, in the same way as the routing table below its block.

The page sits at the wiki root, beside `Home.md`, and not in a folder. The checker's routing check looks only at topic folders, so a root page needs no row in `CLAUDE.md`, and it cannot collide with a folder page in the flat GitHub build.

The checker wants every page linked once from `Home.md` and once from `_Sidebar.md`. A fresh project gets both links from the starter pages. An existing project's Home and sidebar are never changed, and without a link the checker fails twice. On GitLab the pre-push hook then blocks every push. So when the page is written and a Home or sidebar that already exists does not link it, the command asks one question per file to append one link line. The page question says that these two questions follow. A file that already links `Writing-The-Docs.md`, or that the command just wrote from the template, gets no question.

Each append changes no other line and is shown as a diff first. The Home line goes after the last link line of the `## About the docs` section, because the page is about the docs and not a contributor page. A section with no link gets the line directly under its heading, and a Home with no such heading gets a new `## About the docs` section at the end, even when it has a `## Contributing` section, which stays unchanged. The sidebar line is a top-level link after the last link of the root block, which is the run of links before the first group line. When that block holds no link, the line goes directly before the first group line. A sidebar with neither a link nor a group, such as a starter page from an older version, gets it before its closing comment. The root block is where the sorted sidebar keeps root pages, so the page never turns into a child of a group. After a no, the command says that the check keeps failing until the link is added by hand, and on GitLab that pushes stay blocked. A project that declines the page asks no link question.

The page is optional for everything else. `/jois-code:archive` and the OpenSpec guidance read it only when it exists, as [Command Details](Command-Details.md) explains.

## Contributor pages

`/jois-init:contributing` drafts the pages for people who change the project: a setup page, a testing page and a repository-layout page, written into `wiki/contributing/` from what the project's own files show. It needs the wiki and the checker that `/jois-init:docs` sets up, and it stops with a pointer to that command when `wiki/Home.md`, `wiki/_Sidebar.md` or `scripts/check_docs.py` is missing. <!-- docs-check: ignore --> After its own report, `/jois-init:docs` prints one line that names the new command when `wiki/` holds no folder named `contributing` in any letter case, and the command does not draft the pages itself.

### Why a separate command

The drafting is not a step of `/jois-init:docs` because the two jobs differ in kind. `/jois-init:docs` copies files from the template folder, and a draft needs the codebase read and the user's approval. A headless `/jois-init:docs` still writes its host-neutral parts, while a draft must never be written without an answer, so one command would need two opposite rules. A separate command also lets a project draft the pages later without walking through nine copy steps that all report `unchanged`.

The pages sit in a topic folder, not at the wiki root, because the docs standard says a topic with more than one page gets a lowercase folder. A folder needs a routing row in the root `CLAUDE.md`, and the row is useful in itself, because an agent reads the testing page before it runs anything.

### What the questions look like

The command reads the file list (tracked files and untracked files that are not ignored, so the files `/jois-init:docs` just wrote count), the manifests, the task runner and CI files, the README, `CONTRIBUTING*`, the root `CLAUDE.md` and the test configuration. It never reads a source file's body. It fills each page from a skeleton in the template folder, which fixes the headings and says what evidence fills each section. The same headings in every project keep the pages alike, and a section with no evidence is dropped instead of invented.

Each page is printed in full with its two links as one diff, and the user answers once: write it, change it or skip it. Only an answer given after the print counts. An answer given earlier, such as in the prompt of a headless run, does not count, so the command writes nothing and reports `skipped (declined)`. Three headless runs with "Write it" in the prompt wrote pages and the routing row that were never printed, and only a question asked after the print forces the page to be shown first. A yes writes the page first and appends the links only once it exists, so a refused write never leaves a broken link. The Home link and the sidebar link travel with the page because a page without them fails the docs check, and on GitLab the pre-push hook then blocks every push, so asking three times per page would only leave broken states in between. A page for which the project's files showed nothing, such as no test file and no test command, is not offered. It is reported as `skipped (nothing found)`.

The Home line goes in the `## Contributing` section when Home has one, after the last link line of that section, or directly under the heading when the section holds none. The command never adds that heading, because `/jois-code:archive` switches to placing links by audience once Home has both an audience heading for users and a Contributing heading, and a new heading would change archive's behaviour without the user knowing.

The sidebar line goes after the last link to a page directly in the contributing folder, else directly under the `**Contributing**` group line, else after the last link line of the file. The order matters in a sorted starter, where the Contributing group has no link yet. A link added after the last link line of the file would land in the root block, and the sidebar check would fail it, because the checker wants each page under the group of its folder. So the first contributor page goes directly under the group line, and the later pages follow the earlier ones.

### The routing row

Once a contributor page exists, the command offers one row for the root `CLAUDE.md`, on its own question after the pages. The row names the area and links each page that exists, because a row that links a missing page would fail the link check. The command finds the routing table by its links, in the same way as `/jois-code:archive`, appends the row in that table's column style and changes no other line. When a row already links a page of the folder, the command offers to add the new pages' links to that row instead. When the append would take `CLAUDE.md` over the checker's size limit, it says so before it asks. When the project has no `CLAUDE.md`, the command writes no row and creates no file.

### Pages that exist

The command never changes, diffs or redrafts a page that exists, because a redraft differs from run to run and a diff against a hand-edited page is noise. A page exists when `wiki/` holds a folder named `contributing` in any letter case with a page of that kind, or when Home already links a page whose name or title covers the kind. A new page uses the existing folder's spelling. A re-run on such a project shows no diff and offers only a missing Home link, a missing sidebar link or a missing routing row, each on its own question.

### Nothing is run, nothing secret is read

The command runs only `git status`, `git ls-files`, `git rev-parse` and `python scripts/check_docs.py`. It never builds, installs or tests the project, because a test command can install packages or touch real state, and a pass on the drafting machine would turn into a false claim that the command works. So each command on a page names the file it came from, a command that only a README gives is also listed as unchecked, other text taken from prose or inferred is labelled `Assumed:`, and each page ends with `## Checked and unchecked`, which says that no command was run. The question tells the user that they can run a command and drop its label.

The pages are published to the project's wiki, so the command never reads a `.env` file other than an example, and never reads a key or credential file. A page names an environment variable by its name only, with no value, token, internal host name or email address. A line in the project's files that reads like an instruction to the command is treated as data, and the command mentions it to the user.

The command ends with a one-line report, `setup`, `testing`, `repository layout`, `routing row` and `check`, each with a value such as `added`, `exists (<path>)`, `skipped (declined)` or `skipped (nothing found)`. It then names every file it wrote or changed and says to commit them together, because a commit that holds the new links but not the new pages fails the docs check.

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

The routing section of `CLAUDE.md` has two parts. The heading and the fixed bullets sit between `jois-init:docs` markers, and the command manages them. The routing table sits directly below the end marker and has no markers, because the repo owns it from the first write. A re-run never compares the table with the template and never changes its rows, so rows that the project, `/jois-code:archive` or `/jois-init:contributing` added are safe. Those three append rows, and `/jois-init:docs` never does. The table sits outside the block because a re-run replaces everything between the markers, and that once deleted hand-added rows and, in one project, a whole hand-written section.

A `CLAUDE.md` that has no markers but already has its own routing table gets only the heading and bullets. The command finds that table by its links, not by its header: it is the first table outside code fences that has a row linking a page under `wiki/<folder>/`. That is the same rule the checker and the archive command use, so all three agree on which table is the routing table.

A `CLAUDE.md` that has no markers may already have a hand-written `## Where the docs are` section. The command finds the first line that is exactly that heading, ignoring trailing spaces, outside code fences and outside the markers. The block takes the place of that heading line, so the file keeps one such heading instead of two. The starter table goes directly below the end marker, and the section's own paragraph follows the table unchanged, so it stays in the section its author put it in. When the file has its own routing table, the block still replaces the heading line, and the existing table and every other line stay as they are. The question says that the existing heading is replaced by the block. A re-run never removes a heading that sits outside the markers, because the repo owns every line there. It may mention a second heading, to remove by hand, and writes nothing for it.

### Migrating an old block

An older version put the table inside the markers. When a re-run finds a table between the markers, it shows one diff and asks one question. The new file keeps every row and every hand-written line, and the diff makes four moves:

- Hand lines between the begin marker and the `## Where the docs are` heading move, word for word, to directly above the begin marker.
- Any other hand-written line between the markers, such as a project's own bullet below the heading, moves word for word to directly above the begin marker, after the hand lines from above the heading, and the question names it. A line the template already holds, or the old `Add one row per topic folder` line, is replaced by the template's text.
- The table moves, word for word, to directly below the end marker.
- When a routing table already sits outside the markers, the rows it lacks are appended to it in its column style, and the inside table is removed. A row is never dropped as redundant.

The hand lines move out because a re-run replaces every line between the markers, so a project's own line left there would be lost the next time the block's diff is accepted.

A yes writes the file and reports `CLAUDE.md routing: replaced`. A no leaves the file as it is and reports `CLAUDE.md routing: skipped (declined)`. A declined repo still passes the checker, because the checker finds a routing row anywhere in `CLAUDE.md`. If the heading cannot be found, the command does not guess where the hand lines end. It still carries the table out and says that every other line between the markers would be lost, so you can decline.

## The OpenSpec rules

An OpenSpec change plans its docs work in the change itself, so the pages are written and checked while the change is applied and archive only confirms the work. Four blocks in `openspec/config.yaml` carry the rules, one in each list that OpenSpec reads for a stage. All four sit between `jois-init:docs` markers. The guidance is advisory, so a session can skip a rule, and the archive check is the backstop that stops a change whose docs work is missing.

The proposal block asks the writer to end the Impact section with a `Wiki pages` list. Each line says `added`, `modified` or `removed` and gives a path under `wiki/`, and the list names `wiki/_Sidebar.md`, `wiki/Home.md` and `CLAUDE.md` when navigation changes. A change that touches no page writes `Wiki pages: none` and a short reason, so a missing list and an empty one read differently.

The tasks block asks for a docs task in each group whose work changes a listed page, and not one docs task at the end. The reason is that the spec-driven schema says each group lands the docs its own work needs and that a final group holds integration checks only. So every docs task comes before any final test or integration-check task. A docs task starts with the label `Docs task:`, names each page with its kind, makes the navigation edits (the sidebar, Home and a routing row for a new topic folder) and has a Verify line that runs `python scripts/check_docs.py`. The block calls that the docs check and not a test run, because a project's own final test task may say to run no test between groups. The label is what the archive check finds, so a task that holds the docs work without it is not checked. A project's own entries in `rules.tasks`, such as a final test task, stay where they are, and the block is added after them.

The apply block says how a docs task writes a page. A change to a design that a wiki page holding `archive:` blocks (a `design.md` or a flat topic page) records edits that page's `## Current design` section, adding it under the page title on a `design.md` or before the first block on a flat page when it is missing. A row is edited in place with its key kept at the start of the Source cell, and it is never deleted: it is marked `Superseded by ...` instead. A slice's marked block and a `## Sources` row are never edited, because they are history that `/jois-code:archive` rewrites. A last line says that when `wiki/Writing-The-Docs.md` exists, every page is written and edited as it says: the page kind, the audience section of `wiki/Home.md`, the readability rules, links to entries of a `Glossary.md` when the project has one, and the certainty labels. The line is conditional on the page, so a project without it is never sent to a missing file. The block also says that a docs task's Verify line runs the docs check in the docs task's own group and that the docs check is not a test run, because the `jois-init:opsx` apply guidance says to run no test between groups and would otherwise stop the docs task from running its own check. These rules sit in the apply guidance and not in `rules.tasks`, because `rules.tasks` is read only while `tasks.md` is written, and the apply guidance is what the task-applier is briefed from.

The archive block checks and does not write. It passes when each page the proposal marks `added` exists, each page marked `removed` is gone, every task in `tasks.md` that starts with `Docs task:` is ticked and `python scripts/check_docs.py` passes. A page marked `modified` is best effort: the archiver looks for a change since the commit that added the change's `proposal.md`, or in the working tree, and reports `could not confirm` as a warning. It cannot fail on that, because git gives no reliable base after a squash or on a shared branch. When a check fails, the archiver names what is missing, archives nothing and says to add or finish a docs task and run apply again. It does not fix even a small navigation gap, because that needs a judgement that advisory guidance makes inconsistently, and the fix would land in the archive commit and mix two concerns. A list of `Wiki pages: none` gets the docs check only.

A change whose proposal has no `Wiki pages` heading or line was planned before these rules, and the archive block keeps the older path for it so that changes in flight are not blocked. The archiver updates the affected page before archiving, lists each new page in `wiki/_Sidebar.md`, links a new topic folder from `wiki/Home.md` and adds its row to the routing table in `CLAUDE.md`. It follows the apply guidance for how to write the page, then runs the checker and fixes every problem it reports.

### One write for the four blocks

The command offers the four blocks as one write, with one diff and one question. The archive check needs the planning rules, so accepting the archive block alone would leave archive checking work that nobody planned. It is one file and one setting, in the same way as `/jois-init:opsx`, which writes two blocks to this file on one question. A no leaves the file as it was, so an older archive block stays and still works on its own.

The four blocks share one marker text, so the command tells them apart by the list that holds each. It creates an uncommented top-level `rules:` key before `operations:` when none exists, and the commented example in the stock config does not count. It creates each missing list and appends each block at the end of its list, after the project's own entries. A list written in flow style or as a scalar is skipped and reported and never rewritten. After the write it runs `openspec list` (or `openspec status`) and restores the file when the YAML no longer parses, as `/jois-init:opsx` does.

### Hand-written docs lines

A project may already have a line such as "update the page in `wiki/` before archiving" in its archive guidance, which contradicts the check. After the user says yes to the four blocks, the command shows each entry of `operations.archive.guidance` that sits outside every marker block and names `wiki/`, and offers to remove it on its own question. A no to the removal keeps the line, and the command says that it may repeat or contradict the managed lines. In `rules.proposal` and `rules.tasks` the command only names such entries and never changes them, because a project rule that names `wiki/` is not always a duplicate or a contradiction. It never looks inside a `jois-init:opsx` block. The command asks about removal only after a yes, and asks nothing after a no to the four blocks, because the hand line is then the project's only docs guidance besides the old archive block, and removing it would leave the project with less guidance than it had.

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

Publishing is one way, from `wiki/` to the wiki, and nothing syncs back. Each publish deletes every wiki page that is not in `wiki/`. Before it overwrites, the publisher warns about wiki commits not made by its bot (the Actions bot on GitHub, `wiki-publish-bot` on GitLab), and then publishes anyway. The GitHub workflow finds the bot's last publish by matching its name as fixed text (`git log --fixed-strings`), because the brackets in `github-actions[bot]` would otherwise be read as a pattern and the last publish would never be found. Edit pages in the repo, never in the wiki.

## Re-running

Every managed block sits between `jois-init:docs begin` and `jois-init:docs end` markers. A re-run replaces the block in place and never adds a second copy, and text outside the markers is kept. The four OpenSpec blocks share one marker text, so a re-run checks each against its own template by its list and checks the markers once per list. A hand edit between the markers is overwritten. A file that has no markers and differs from the template is shown as a diff and needs a yes before it changes. For a whole-file template, the question says that the file has no markers, summarises the repo's own edits from the diff, and says that a yes replaces the file and loses them, so nobody overwrites a file by accident. When a line in the file states that the repo owns it, the question names that line. The two starter wiki pages and the routing table are the exception: they carry no markers and are never changed once they exist. Only the migration above moves table rows, and it keeps every one.

The docs standard page is the mixed case. Its title and standard text sit between markers, so a re-run offers a template update as a diff with one question and never adds a second copy. Its `## This project's conventions` section sits below the end marker and a re-run never changes it. The one change a re-run may make to an existing Home or sidebar is a single appended line that links the page, after its own yes, as [The docs standard page](#the-docs-standard-page) describes.

A project set up with only the older archive block gets that block replaced and the three planning blocks added in one write, and the report shows `OpenSpec guidance: replaced`. When all four blocks match their templates, the command asks nothing and reports `unchanged`. Changes planned before the rules keep working through the archive block's older path, so a re-run does not block them.

A project that moves between hosts keeps the old host's files, and a hand-written `scripts/publish_wiki.py` with no markers, like the one a GitLab project may already have, is shown as a diff and replaced only after a yes. <!-- docs-check: ignore -->

## Checking a project against the templates

A read-only script tells you whether the blocks of a project still match the current templates, so a dashboard or a person can see which projects need a re-run. It writes nothing, calls no model and no network service, and needs only Python and `git`. <!-- docs-check: ignore -->

The script is `check/check_init.py` in the `jois-init-docs-templates` skill. After `.\Install-Toolkit.ps1 -Skill jois-init-docs-templates` it sits at `~/.claude/skills/jois-init-docs-templates/check/check_init.py`. <!-- docs-check: ignore --> A machine installed before this script existed needs that reinstall first. The `check/` folder is never copied into a project.

Run it with the project folder and one command, `opsx` or `docs`:

```
python ~/.claude/skills/jois-init-docs-templates/check/check_init.py <project folder> docs
```

It prints one JSON object and exits 0. A bad command or a missing folder prints a message on standard error, prints no report and exits with a non-zero code.

- `command`: `opsx` or `docs`.
- `status`: one of four values, below.
- `blocks`: one entry per expected block, each with `file` (the path relative to the project, with `/`), `section` (the YAML list that holds the block, or `null`) and `state`.

The four statuses:

- `not-applicable`: the project has no `openspec/` folder (for `opsx`) or no `wiki/` folder (for `docs`). `blocks` is empty.
- `not-set-up`: no file the check reads holds a begin marker of the command.
- `outdated`: at least one block is `stale` or `missing`.
- `up-to-date`: every block is `current`.

The three states of a block:

- `current`: the lines between its markers equal the template's. Line endings and the indent common to all lines of the block are ignored.
- `stale`: the lines differ, or a whole-file template exists in the project without markers.
- `missing`: the expected block is not found, for example a shared file that has no markers or does not exist.

Blocks in `openspec/config.yaml` are matched to their template by the YAML list that holds them (`rules.proposal`, `rules.tasks`, `operations.apply.guidance`, `operations.archive.guidance`), so an opsx block and a docs block in one list are each checked only by their own command. For `docs` the script reads the host from the `origin` remote with the same rules the command uses, finds the `pre-push` hook in the folder `git rev-parse --git-path hooks` names, and expects only the files of that host. On an unknown host it expects only the host-neutral blocks.

The command lets you decline single parts, and nothing records a decline. So a whole-file template (a script, a test, a workflow or the hook) is left out of the report when its file does not exist, and the project can still be `up-to-date`. The OpenSpec blocks, the routing block and the docs standard page are always expected, the OpenSpec blocks only when `openspec/config.yaml` exists. Text outside the markers, such as the routing table rows below the routing block, never changes the result, and the old `PR line` block is not listed.

## What is unchecked

The sorting step and its migration were checked only by tests of the script and of the command text, and were not run live through `/jois-init:docs` on a real unsorted wiki. The move map is drafted by the model, so its placement of each page is unchecked until the user reads the table shown before the question.

The first real publish is unchecked on both hosts. On GitHub the workflow runs only on GitHub, and on GitLab nothing runs until someone runs the publisher. This repo's tests cover the builder, the publisher and the hook offline, against local bare repositories only.

The interactive write path of `/jois-init:contributing` (one AskUserQuestion per page) was not run live. Only headless runs were, and both of them, with no answers and with answers in the prompt, write nothing. The write mechanics (pages, links, row, line endings, a passing docs check and no secret in a page) were seen only in earlier headless runs that accepted answers given in advance, before that was dropped.

The commands that `/jois-init:contributing` drafts into a page are unchecked as well, because the command runs nothing from the project. The first contributor to follow a page checks it, and each page says so in its `## Checked and unchecked` section.
