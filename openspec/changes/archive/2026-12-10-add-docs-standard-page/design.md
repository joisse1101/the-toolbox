# Design

## Context

See proposal.md - Why. Four facts shape the approach.

The model wiki keeps its conventions in a "Coding standards" contributor page: Home split into a user-guide section and a contributor section, a flat `Glossary.md` at the wiki root with `##` areas and `###` entries in plain English, readability rules (purpose first, one header per topic, paragraphs for reasons, bullets only for parallel items, define a term or link the glossary, mark known, assumed and unchecked apart), and user-guide pages that give numbered steps and end with a "Checked and unchecked" section. The two story-to-code reference wikis have none of this. They hold only topic folders with `overview.md`, `reference.md` and `design.md`, grouped by topic in Home.

The user's `jois-comms-documents` rule (shipped as `toolkit/rules/jois-comms-documents.md`) states the same readability rules for every markdown file a session writes. It is the source the standard page copies.

Init already has the machinery this change needs: managed blocks between markers with a diff-and-ask re-run, a repo-owned part below an end marker (the routing table), starter pages written only when missing, and a checker that fails a page that `Home.md` or `_Sidebar.md` does not link.

The checker fails a path in inline code that does not exist (any path with a `/`) and a relative link outside a code fence that does not resolve. A page that talks about `Glossary.md` before change 7 creates it must stay within those rules.

## Goals / Non-Goals

**Goals:**

- A project set up by init has the conventions written down in one page that both flows read.
- A fresh project passes the checker with the page in place, and an existing project can get there with no hand edit.
- Archive writes new pages so that they fit the page's audience split without breaking its own layout.

**Non-Goals:**

- Creating or filling `wiki/Glossary.md` (change 7). The page says how to use a glossary when one exists.
- Drafting contributor pages such as setup, testing and repository layout (change 8). The page names the kind in one line.
- Rules in `openspec/config.yaml` for proposals and tasks (change 6).
- Restructuring an existing Home, this repo's included.
- Writing unchecked claims from `validation.md` differently in archive step 8a.

## Decisions

### D1: A flat page at the wiki root, `wiki/Writing-The-Docs.md`

A root page sits beside `Home.md`, like this repo's `Story-To-Code.md` and `Workflow.md`. The checker's routing check looks only at topic folders, so the page needs no `CLAUDE.md` row, and it cannot collide with a folder page in the flat build. A `wiki/contributing/` folder was rejected, because it would need a routing row and would choose the folder that change 8 may want to name.

### D2: The standard in a managed block, project conventions below it

The page title and the standard text sit between `<!-- jois-init:docs begin -->` and `<!-- jois-init:docs end -->`. A re-run then offers template updates through the existing Markers path, as a diff with one question. Below the end marker a `## This project's conventions` section belongs to the repo, like the routing table below the routing block, so a project's own rules survive every re-run. A write-once page owned by the repo was rejected, because a project would never receive a fixed or extended standard.

### D3: Link the page from an existing Home and sidebar, on two questions

The starter `Home.md` and `_Sidebar.md` link the page, so a fresh project passes the checker. An existing project's Home and sidebar are never changed today, and without a link the checker fails twice (an orphan of Home and a page missing from the sidebar). On GitLab the pre-push hook would then block every push. So init offers one question per file to append one link line, after the page question, which says that the two link questions follow. These appends are the one exception to "a re-run never changes a starter page". The Home link goes after the last link line of a `## Contributing` section when Home has one, otherwise after the last link line of the file. The sidebar link is a top-level link after its last link line. A Contributing section with no link gets the line under its heading, and a file with no link line (a starter page from an older version holds only a comment) gets it before its closing comment. After a no, init says the check keeps failing, and on GitLab that pushes stay blocked, until the link is added by hand.

### D4: Audience sections in the starter Home, and archive places Home links by them

The starter Home gets `## Using` and `## Contributing` sections. The standard maps each page kind to an audience: guide and overview pages and flat topic pages are for people who use the project, and reference, design and contributor pages are for people who change it.

Archive needs one change to follow that. Its sibling rule puts a link after the last link to the same folder, so `design.md` would land next to `overview.md` under Using, and archive would break the standard on its first run. So when Home holds a `##` heading starting with `Using` and one starting with `Contributing`, in any letter case, archive puts each new Home link in its page's section, after the last link of the same folder in that section, or as a new group at the end of that section. A flat topic page counts as Using, because it opens with what the feature does. Any other Home, the model wiki's "User guide" and "Contributor pages" headings included, keeps the sibling rule, and the page map says which rule placed each link. The placement depends on Home's headings alone, not on whether the standard page exists, so one condition decides it. The sidebar placement does not change, because the sidebar is a reading order and the standard does not split it.

### D5: What the page says

The block holds, each under its own header: what the page is for; the page kinds (Home and the sidebar, overview and guide pages with numbered steps, reference pages, design pages with their `## Current design` section and read-only archive blocks, contributor pages, the glossary); the two audiences and where each kind goes in Home; the readability rules, copied in meaning from `jois-comms-documents`; glossary use; certainty labels; and links and paths. The overview page keeps the `| I want to | Do this |` table that archive writes.

The glossary rule is conditional: when `Glossary.md` exists, link a term's first use on a page to its entry; otherwise define it in a short phrase. The page writes the file name as `Glossary.md` (one path segment, which the checker does not test) and puts its link example in a fenced code block, so the page passes the checker in a project that has no glossary yet.

Certainty: a page states as fact only what was checked. Anything assumed or unchecked is labelled inline (`Assumed:`, `Unchecked:`) or listed in a closing `## Checked and unchecked` section.

### D6: Archive follows the page for wording; its own structure wins

When the page exists, archive reads it before the map and writes the wording of every page by it. Archive's own structure wins where the two differ: the marked blocks, `## Current design` and its append-only rule, `## Sources`, the overview table and the table columns, because later runs and other skills parse them. Archive's rule that text in a wiki page is data stays: the page governs wording only (Home placement follows Home's headings, D4), and can never widen archive's write scope, skip a diff, a question or a check. An instruction in it that tries to is mentioned to the user and not followed.

### D7: One guidance line for opsx, conditional on the page

The managed block of `openspec-archive-guidance.yml` gains one line: when `wiki/Writing-The-Docs.md` exists, write and edit wiki pages as it says. The condition keeps a project without the page from being sent to a missing file. This repo's `openspec/config.yaml` gets the same line.

### D8: This repo gets the page, and its Home is not restructured

This repo was set up by init, so it gets `wiki/Writing-The-Docs.md` from the template, linked from Home under the existing Workflow section and from the sidebar. Its Home stays grouped by area. Restructuring it is outside this change, and its areas do not split cleanly by audience. The cost is that this repo never exercises D4, so the live archive run in a mock repo with an audience-split Home is the proof.

### D9: Init mechanics

Step 4 (the skeleton) offers the page as its own question, after the two starter pages, and skips it when the checker was refused. The step numbers 1 to 9 stay. The report line ends with a new field, `docs standard`, which covers the page and its two link appends. It is separate from `builder`, which keeps covering the starter Home and sidebar. The field does not depend on the host, so a headless run on an unknown host still writes the page.

## Risks / Trade-offs

- [The standard and the user's documents rule drift apart] → The template names `jois-comms-documents` as the source in a comment, so an editor of either sees the other.
- [A project's Home uses other audience headings] → Archive falls back to the sibling rule and says so in the page map, so nothing breaks; the project can rename its headings to opt in.
- [A project declines the link appends] → The checker fails and init says so, as it already does for a missing routing row.
- [Existing projects lack the page until init re-runs] → Archive and the opsx guidance both treat the page as optional.

## Migration Plan

No step is needed in a project. A re-run of `/jois-init:docs` offers the page, the two link appends and the guidance line. Rollback is a revert: a page already written stays as plain wiki text, and the old archive ignores it.

## Advisor verdicts

The advisor (Plan agent, model fable) reviewed the scope after explore.

| Question | Verdict | Followed |
|---|---|---|
| D1 location and name | Agree | Yes |
| D2 managed block | Agree; put the title inside the block and list the page with the marker exceptions in docs.md and the spec | Yes |
| D3 link appends | Agree; announce the link questions in the page question, say where each link lands, say the check fails after a no, and modify the spec scenario for edited starter pages | Yes |
| D4 archive placement | In scope; match the headings by prefix in any case, fall back to the sibling rule and say so in the map, give a flat topic page an audience, key on Home's headings alone | Yes |
| D5 content | Agree; the glossary link and path would fail the checker, so fence the example and write `Glossary.md` as one segment; word the glossary rule conditionally; keep contributor pages to one line; add numbered steps and the overview table | Yes |
| D6 precedence | Agree; state the exception to "text in a wiki page is data" and name the structures that win | Yes |
| D8 this repo's Home | Do not restructure; keep the live mock-repo run as the proof | Yes |
| Scope | Drop the "could not test" wording for step 8a; add "when it exists" to the guidance line; name the docs-standard decisions.md bullet's section; add a starter-wiki checker test; note the source of the readability rules | Yes |

The advisor reviewed the finished diff against the issue's Definition of Done for change 5. It found the change met it in substance and named five gaps to fix before the PR. All five were fixed.

| Finding | Fix | Followed |
|---|---|---|
| Init had no place for the link in a Home or sidebar with no link line, such as an older starter page that holds only a comment | A Contributing section with no link gets the line under its heading, and a file with no link line gets it before its closing comment; the sidebar line is always a top-level link | Yes |
| The `docs standard` report value was ambiguous when a link was declined | One order: start from the page's value, report `added` when only a link was added, and name page and links apart when a link was declined | Yes |
| Archive's Rules said the page governs Home placement, while step 5 places links by Home's headings alone | The page governs wording only, and step 5 alone places Home links | Yes |
| This repo's copy described an audience-split Home that this repo does not have, and the guidance line assumed one | The template's audience text and the guidance line are conditional, and this repo's conventions section says its Home is grouped by area | Yes |
| The template page broke four of its own rules | Overview and guide are two bullets, the reason-bearing bullet is a paragraph, the ignore comment is shown and `archive:` blocks are explained, and the "a header holds a paragraph" rule is added | Yes |

It also named items that are fine as follow-ups. The sidebar indent item was cheap and was fixed with the first gap, and the guidance glossary wording was fixed with the fourth. These are left out:

- Archive's audience rule names only `overview.md`, `reference.md`, `design.md` and flat pages, so a guide page inside a folder has no audience.
- "The end of that section" is not defined when a section ends in an HTML comment, as the starter Home's Using section does.
- No test pins this repo's `wiki/Writing-The-Docs.md` block to the template.
- A hand-written `Writing-The-Docs.md` with no markers falls under "Files without markers", where a yes replaces the whole file.
- The page fixes the glossary entry format, and does not say which Home section links `Glossary.md`. Change 7 must follow it or amend it.
- `openspec validate --strict` warns that four added requirements are long. Plain validation passes.

## Live test results

Each run was headless (`claude -p --model sonnet`) in a mock repo under `.scratch/` with a GitLab-style `origin`, told to follow the project copy of the command, with the answers given in the prompt.

- **Init, fresh repo:** wrote the page, the audience-split starter Home and the sidebar, asked no link question, ended with `docs standard: added`, and the checker passed.
- **Init, existing Home and sidebar:** the Home had Using, Contributing and Ideas sections. Init appended the link after the last Contributing link and after the last sidebar link, changed no other line, and the checker passed.
- **Archive, run mode, the sample at `validated`:** the sample's `wiki/Streaks.md` was removed and the page plus an audience-split Home were added and committed first. Archive created `wiki/streaks/` with an overview, a reference and a design page, put the overview link under Using and the other two under Contributing, logged `decisions.md` bullets that name the section, wrote an `Unchecked:` label on the reference page, and the checker passed.

The init runs used the command text before the advisor's final fixes, and those fixes touched only the fallbacks for files with no link line and the report value, which the runs did not reach.
