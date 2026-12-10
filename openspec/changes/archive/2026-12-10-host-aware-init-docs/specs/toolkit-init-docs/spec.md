# Spec Delta

## ADDED Requirements

### Requirement: Host read from the origin remote
The command SHALL decide the host from the `origin` remote URL in its `https://`, `ssh://` and `git@host:path` forms. A host of `github.com` SHALL mean GitHub, and a host name containing `gitlab` SHALL mean GitLab. For any other host, or with no `origin`, it SHALL ask the user, naming what it found, and SHALL write only the host-neutral parts when no answer comes. It SHALL report the host before its first question about a write.

#### Scenario: GitHub remote
- **WHEN** `origin` is `git@github.com:example/app.git`
- **THEN** the command SHALL report the host as GitHub and ask no host question

#### Scenario: GitLab remote with a custom domain
- **WHEN** `origin` is `https://gitlab.example.com/team/app.git`
- **THEN** the command SHALL report the host as GitLab

#### Scenario: Unknown host
- **WHEN** `origin` is `https://git.example.com/team/app.git`
- **THEN** the command SHALL ask whether the project is on GitHub or GitLab, naming any `.github/workflows/`, `.gitlab/` or `.gitlab-ci.yml` it found

#### Scenario: No answer to the host question
- **WHEN** the host question gets no answer
- **THEN** the command SHALL write no workflow, publisher, hook, PR line or routing block, and SHALL say which parts it skipped

### Requirement: GitLab publisher
On GitLab the command SHALL offer `scripts/publish_wiki.py` and its tests instead of the two workflows. The script SHALL publish `wiki/` to the project's GitLab wiki from the user's machine. It SHALL find the wiki at the `origin` address with `.git` replaced by `.wiki.git`, unless an address is given. It SHALL build and clone only in a temporary folder, and SHALL run the docs checker first and refuse to publish when it fails.

#### Scenario: Publisher offered on GitLab
- **WHEN** the host is GitLab and the user agrees to the publisher
- **THEN** `scripts/publish_wiki.py` and `scripts/tests/test_publish_wiki.py` SHALL exist and no `.github/workflows/` file SHALL be written

#### Scenario: Checker fails
- **WHEN** the docs checker reports a problem
- **THEN** the publisher SHALL print the problems, push nothing and exit with failure

#### Scenario: Build only
- **WHEN** the publisher runs with an output folder and no push
- **THEN** it SHALL write the pages to that folder and SHALL NOT clone or push

#### Scenario: Nothing left in the repo
- **WHEN** a publish finishes or fails
- **THEN** no build or clone folder SHALL remain inside the repo

### Requirement: GitLab page layout
The publisher SHALL keep the folder tree of `wiki/`, because GitLab builds its page tree from folders. It SHALL write `Home.md` as `home.md` and `_Sidebar.md` as `_sidebar.md`. It SHALL remove `.md` from relative link targets and keep their anchors, and SHALL start each relative link in the two navigation pages with `/`. Links inside fenced code and web links SHALL stay as written.

#### Scenario: Nested page kept in its folder
- **WHEN** the publisher builds `wiki/architecture/billing/refunds.md`
- **THEN** the output SHALL hold `architecture/billing/refunds.md`

#### Scenario: Link without the extension
- **WHEN** a page links `../orders/lifecycle.md#states`
- **THEN** the published link SHALL be `../orders/lifecycle#states`

#### Scenario: Sidebar link from the wiki root
- **WHEN** `_Sidebar.md` links `getting-started/overview.md`
- **THEN** `_sidebar.md` SHALL link `/getting-started/overview`

### Requirement: GitLab one-way publish
The publisher SHALL mirror its output into the wiki, deleting wiki pages that are not in the output. It SHALL commit as its own bot name only when something changed, push to the wiki's branch, and name that branch. Before it overwrites, it SHALL print a warning listing wiki commits not made by its bot since its last publish, and SHALL then publish anyway.

#### Scenario: Removed page
- **WHEN** a page is deleted from `wiki/` and the publisher runs
- **THEN** the wiki SHALL no longer hold that page

#### Scenario: Nothing changed
- **WHEN** the wiki already matches the output
- **THEN** the publisher SHALL push no commit and say so

#### Scenario: Web edit present
- **WHEN** someone edited the wiki in the browser after the last publish
- **THEN** the publisher SHALL print a warning naming that commit and then overwrite it

### Requirement: Publish token kept secret
The publisher SHALL read an access token from `WIKI_PUSH_TOKEN` and use it only in the clone and push addresses. Without the token it SHALL use the user's saved git login. The token SHALL NOT appear in any output, error or the clone's saved remote address, and git SHALL NOT wait for a password prompt.

#### Scenario: Failed push with a token
- **WHEN** the push fails while `WIKI_PUSH_TOKEN` is set
- **THEN** the error SHALL show `***` in place of the token

#### Scenario: Access refused
- **WHEN** the host refuses access
- **THEN** the error SHALL say which wiki permissions the token needs

### Requirement: GitLab pre-push docs check
On GitLab the command SHALL offer a git `pre-push` hook in the folder that `git rev-parse --git-path hooks` names, written with LF line endings. The hook SHALL run `scripts/check_docs.py` with a Python of version 3.9 or later and block the push when the check fails. When no such Python or no checker is found, it SHALL block the push and say how to skip the hook.

#### Scenario: Docs drift blocks a push
- **WHEN** the hook is installed and a page links a page that does not exist
- **THEN** `git push` SHALL fail and print the checker's problems

#### Scenario: Clean docs pass
- **WHEN** the hook is installed and the checker passes
- **THEN** `git push` SHALL go ahead

#### Scenario: Checker missing
- **WHEN** a branch has no `scripts/check_docs.py`
- **THEN** the hook SHALL block the push and name `git push --no-verify`

#### Scenario: Checker refused
- **WHEN** the user refused the checker in the same run
- **THEN** the command SHALL skip the hook and say why

### Requirement: Existing hooks kept
The command SHALL NOT replace a `pre-push` hook that holds no `jois-init:docs` markers, and SHALL NOT write a hook when `core.hooksPath` is set. In both cases it SHALL show the line to add by hand and report the hook as `skipped`. A hook that holds the markers SHALL follow the marker rules.

#### Scenario: Foreign hook present
- **WHEN** a `pre-push` hook without markers exists
- **THEN** the command SHALL leave it unchanged, show the line to add and report `pre-push hook: skipped`

#### Scenario: Hooks path set
- **WHEN** `core.hooksPath` is set
- **THEN** the command SHALL write no hook and report `pre-push hook: skipped`

### Requirement: Routing block worded for the host
The `CLAUDE.md` routing block SHALL name the host's wiki. On GitLab it SHALL also say to publish by hand with `python scripts/publish_wiki.py` and that the pre-push hook runs the checker. The routing table below the block SHALL be the same on both hosts.

#### Scenario: GitLab block
- **WHEN** the host is GitLab and the user agrees to the routing section
- **THEN** the block SHALL name the GitLab wiki and `python scripts/publish_wiki.py`, and SHALL NOT name the GitHub wiki

#### Scenario: GitHub block unchanged
- **WHEN** the host is GitHub and the block matches the earlier template
- **THEN** the command SHALL report `CLAUDE.md routing: unchanged`

### Requirement: Host change reported
When the host is GitLab and GitHub parts managed by the command exist, or the reverse, the command SHALL name those parts in its findings and in its last report. It SHALL delete none of them.

#### Scenario: Workflows left from GitHub
- **WHEN** the host is GitLab and `.github/workflows/wiki-publish.yml` holds the markers
- **THEN** the command SHALL say the workflow does not run on GitLab and leave the file in place

## MODIFIED Requirements

### Requirement: Check before writing
The command SHALL first check the project (a git repo, the host of the `origin` remote, an existing `wiki/`, a root `CLAUDE.md`, an `openspec/config.yaml`) and report what it found before it writes anything.

#### Scenario: Not a git repository
- **WHEN** the command runs in a folder that is not a git repository
- **THEN** it SHALL say so and write nothing

#### Scenario: Findings reported first
- **WHEN** the command runs in a repo with a `wiki/` folder and no root `CLAUDE.md`
- **THEN** it SHALL report both facts before its first question about a write

### Requirement: One-line report
The command SHALL end with a one-line report, in the style of `jois-init:opsx`, stating what was added, replaced, unchanged or skipped. The report SHALL start with the host. On GitHub it SHALL hold a `workflows` field. On GitLab it SHALL hold `publisher` and `pre-push hook` fields and no `workflows` field.

#### Scenario: Report after a full setup
- **WHEN** the command finishes a setup in which the user agreed to every write
- **THEN** the last line SHALL list each part (checker, builder, workflows, PR line, `CLAUDE.md` routing, OpenSpec guidance) as added, replaced, unchanged or skipped

#### Scenario: Report on GitLab
- **WHEN** the command finishes on GitLab
- **THEN** the last line SHALL start with `host: gitlab` and hold `publisher` and `pre-push hook` fields and no `workflows` field

### Requirement: Setup notes stated
The command SHALL tell the user what the repo needs for publishing to work, for its host. On GitHub: the wiki enabled, a first wiki page created once in the web interface, and Actions workflow permission set to read and write. On GitLab: the wiki turned on, a token with wiki permissions in `WIKI_PUSH_TOKEN` or a saved login, publishing by hand from the default branch after a merge, the hook installed once per clone, and that the hook checks the working tree. On both it SHALL say that publishing deletes every wiki page that is not in `wiki/`.

#### Scenario: Notes after the workflow is added
- **WHEN** the user agrees to the publish workflow
- **THEN** the command SHALL state all four facts before it ends

#### Scenario: Notes after the publisher is added
- **WHEN** the host is GitLab and the user agrees to the publisher
- **THEN** the command SHALL state the GitLab notes, including the token and publishing by hand, before it ends

### Requirement: Pull request checklist line
The command SHALL offer one checklist line for the pull request template: if behavior changed, the affected page in `wiki/` was updated. It SHALL add the line between markers, creating the template when none exists. On GitHub the template SHALL be `.github/pull_request_template.md`, and on GitLab it SHALL be `.gitlab/merge_request_templates/Default.md`.

#### Scenario: Template exists
- **WHEN** a PR template exists and the user agrees
- **THEN** the line SHALL be added between markers and the template's other text SHALL be unchanged

#### Scenario: GitLab merge request template
- **WHEN** the host is GitLab and the user agrees to the line
- **THEN** the line SHALL be added to `.gitlab/merge_request_templates/Default.md` and `.github/pull_request_template.md` SHALL NOT be created

### Requirement: Shipped scripts are tested
The templates the command ships SHALL include tests for the checker, the builder and the GitLab publisher. The tests SHALL cover a nested page for each check, for flattening and for the GitLab page layout, and SHALL publish only to a local bare repository. The toolkit's checks SHALL fail when a template is missing its tests.

#### Scenario: Nested coverage
- **WHEN** the shipped tests run against a minimal tree with a page two folders deep
- **THEN** each check and the flattening SHALL be exercised on that page

#### Scenario: Publisher tested offline
- **WHEN** the publisher's tests run
- **THEN** they SHALL publish to a local bare repository and reach no network host
