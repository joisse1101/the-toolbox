<!-- jois-init:docs begin -->
# Writing the docs

This page says how the pages in `wiki/` are written, so that every page reads the same way whoever writes it: a person, an OpenSpec docs task or `/jois-code:archive`. Read it before you add or change a page.

<!-- The toolkit's standard, managed by /jois-init:docs: a re-run offers template updates as a diff. Add this project's own rules under "This project's conventions" below the end marker. The readability rules follow the jois-comms-documents rule of the toolkit. -->

## Page kinds

Each page is one kind, and its kind decides its shape.

- **Home** (`Home.md`) links every page with a one-line purpose, grouped by audience.
- **Sidebar** (`_Sidebar.md`) lists every page once, in reading order.
- **Overview** says what a feature does and how to use it.
- **Guide** gives numbered steps for one task.
- **Reference** holds the facts a reader looks up, as tables: settings, limits, endpoints and data files.
- **Design** says how a part works and why.
- **Contributor page** tells someone who changes the code how to set up, test and find their way, like this page.
- **Glossary** (`Glossary.md`) gives each term a plain-English meaning, one `###` entry per term under a `##` area.

A topic with more than one page gets a folder named for the topic in lowercase words joined by `-`. Its `overview.md` opens with a `| I want to | Do this |` table. Its `design.md` opens with a `## Current design` section, which any change to the design edits. Below that section, `/jois-code:archive` records each finished piece of work in its own block between two `archive:` comment lines. Those blocks are history that only archive writes, so never edit one by hand.

## Audience

Every page is written for one of two readers. A person who uses the project wants to get a task done, and a person who contributes wants to change the code without breaking something else. The starter Home has one section for each, so each reader finds their pages without reading through the other's.

When Home has both sections, the `## Using` section links overview and guide pages, and a topic that is still one flat page. The `## Contributing` section links reference, design and contributor pages, this one included. `/jois-code:archive` finds the two headings by their first word and puts each new page's link in the right section, so keep both headings while Home is split this way. A Home grouped another way, such as by area, says so under the project's conventions below, and archive then puts each new link next to the other pages of its folder.

## Sorting the pages

The folder a page sits in decides where it appears in the sidebar and on Home, so one rule places every page, and `python scripts/check_docs.py` checks it. A page's folder, its sidebar group and its Home heading always match.

### The tree

- The root of `wiki/` holds only `Home.md`, `_Sidebar.md`, `Glossary.md` and `Writing-The-Docs.md`.
- Level 1 is the audience. Only `user-guide/` and `contributing/` are allowed.
- Level 2 is the component, under `contributing/`, and a component or product area under `user-guide/`. A project with one component may put its pages directly in the audience folder.
- Level 3 is optional: a code layer under `contributing/`, a product area under `user-guide/`.
- No page sits deeper than three folders.
- Contributor pages for the whole repo sit directly in `contributing/`.
- A folder name is lowercase words joined by `-`. Its label is its name with each `-` read as a space, compared without letter case, so `user-guide` matches "User guide".

The checker enforces the depth and the match, and it does not tell level 2 from level 3 by name. So a one-component project may use the level-2 folder of `user-guide/` for a product area. A new component or layer is a new folder, and a person decides on it: the proposal lists it under "Wiki pages", or `/jois-code:archive` asks.

### The sidebar

The sidebar starts with a block of root pages, and each audience folder is a bold line on its own. A folder below it is a bullet with no link, and its pages are indented one level deeper than that bullet. A group lists its own pages first and its subgroups after them, because Home's headings cannot return to a parent section after a subsection, and the two must keep the same order. Each folder that holds a page, directly or below, appears as exactly one group. An optional `#` title line is ignored, and depth is set by indentation, so two-space and four-space indents both work.

```markdown
- [Home](Home.md)
- [Glossary](Glossary.md)
- [Writing the docs](Writing-The-Docs.md)

**User guide**
- [Getting started](user-guide/getting-started.md)
- Viewer
  - [Viewer guide](user-guide/viewer/Viewer-Guide.md)

**Contributing**
- [Setup](contributing/setup.md)
- Viewer
  - [Viewer design](contributing/viewer/Viewer-Design.md)
```

### Home

Text before the first `##` heading is free. After it, `##`, `###` and `####` headings name the level 1, 2 and 3 folders, and a heading's label must match its folder's label. The list lines under a heading, each a link to the page followed by a colon and its purpose, as the example shows, must be pages directly in that folder. A `##` heading that matches no folder, such as `## About the docs`, holds only root pages. Links in running prose under a heading are not placement entries, though they must still resolve. Home keeps the same order of folders and pages as the sidebar, and a heading with no list lines is allowed.

```markdown
## User guide

- [Getting started](user-guide/getting-started.md): install and first run

### Viewer

- [Viewer guide](user-guide/viewer/Viewer-Guide.md): how to read the backlog

## Contributing

- [Setup](contributing/setup.md): get the repo running

## About the docs

- [Writing the docs](Writing-The-Docs.md): how pages are written
```

### The routing table

The routing table in the root `CLAUDE.md` needs one row for each audience folder that holds a page, and one for each folder directly under `contributing/`. A row is any table line that links a page under that folder, at any depth. The rows for the contributor folders point a person who changes code to the page they must read first, which a row for `contributing/` alone could not do.

## Readability rules

- **Purpose first**: the first paragraph says what the page covers or what a reader can do with it.
- **One header per topic**: give each topic its own header, and nest headers by hierarchy.
- **A header holds a paragraph**: never put a single bullet under a header, so write the paragraph or drop the header.
- **Paragraphs for reasons**: write explanations, reasons and cause and effect as short paragraphs.
- **Bullets for parallel items**: use a bullet only for items that could be reordered, such as files, settings or rules.
- **One idea per bullet**: keep each bullet to one idea in one short sentence.
- **No short lists**: write a list of fewer than three items as a sentence.
- **Numbered steps**: number only the steps a reader does in order.
- **Plain words**: define each term where it is first used, as the glossary section says.
- **Rewrite with care**: when you rewrite a page, keep every reason the old text gave.

A paragraph keeps a "because" or a "so" next to what it connects, which a list of bullets breaks apart. So a bullet that starts with "So", "Because" or "This", or that only makes sense after the bullet before it, belongs in a paragraph.

## Glossary

When `Glossary.md` exists, link the first use of a term on each page to its entry instead of defining the term again. The link names the glossary by its path from the page and the entry by its heading, so a page inside a topic folder starts the link with `../`:

```markdown
A [gateway](../Glossary.md#gateway) forwards requests from another device.
```

When a term has no entry, or the project has no glossary yet, define it in a short plain phrase where it is first used. A term that more than one page uses deserves an entry. Each entry says what the term means in one to three plain sentences and links the page that explains it. In a story-to-code project, `/jois-code:archive` adds an entry for each term of the data folder's lexicon that a slice's stories use, and never changes an entry that exists, so you can edit any entry by hand.

## Certainty

A page states as fact only what someone checked against the code, a test or a run. Everything else carries a label, so a reader never mistakes a guess for a fact:

- **Known**: checked, and written plainly with no label.
- **Assumed**: believed true but not checked, written with `Assumed:` and the reason.
- **Unchecked**: not tested yet, such as a screen nobody clicked through, written with `Unchecked:`.

Put the label at the start of the sentence it covers, or end the page with a `## Checked and unchecked` section that lists what was checked and how, and what was not.

## Links and paths

- Link another page by its relative path with the `.md` ending, as in `[Home](Home.md)`.
- Write a repo path in code formatting only when the path exists.
- Mark a line that names a path absent on purpose, such as an ignored file, with the comment `<!-- docs-check: ignore -->`.
- Run `python scripts/check_docs.py` after each docs change.

Edit pages in the repo and never in the hosted wiki, because each publish overwrites the hosted copy.
<!-- jois-init:docs end -->

## This project's conventions

<!-- Edited by hand: this section belongs to the repo, and a re-run of /jois-init:docs never changes it. Add the rules this project adds to the standard above. -->

This repo has two components, the viewer and the toolkit, so each audience folder holds a `viewer` and a `toolkit` folder. Story to Code covers both, so it sits directly in `wiki/user-guide/`, and pages that cover the whole repo for a contributor, such as Workflow and Setup, sit directly in `wiki/contributing/`. The viewer's contributor pages keep an `architecture` layer folder, because they describe how the code is built and not how a change is made.
