# Proposal

## Why

The story flow keeps a lexicon per backlog (`<backlog>/lexicon.csv`), the agreed terms the stories use, but no step turns those terms into the wiki's glossary. So a project's `wiki/Glossary.md` never appears unless someone writes it by hand, and `/jois-code:archive` is told never to create it. The docs standard page (change 5) already asks every page to link the first use of a term to its glossary entry. This is change 7 of issue 172.

## What Changes

- `/jois-code:archive` reads the lexicon terms that the slice's stories use and adds one entry per term to `wiki/Glossary.md`, under a `##` area named for the slice's Epic, in the entry shape of `wiki/Writing-The-Docs.md`: the meaning in one to three plain sentences, the parent term when it has one, and a link to the topic page the slice went to.
- Archive creates `wiki/Glossary.md` when the slice uses at least one term and the file is missing, and links it from `wiki/Home.md` and `wiki/_Sidebar.md` through its existing navigation rules.
- An entry that already exists is never rewritten, on a first run or a rerun, so a hand edit survives. Archive names a kept entry whose meaning differs from the lexicon in its last report, so a person decides.
- Archive links the first use of each glossary term on each page it writes, only inside the text it drafts in this run, and never edits other text to add a link.
- A new read-only script, `read-slice-terms.mjs` in the `jois-story-plan` skill, finds the terms deterministically: it matches the lexicon against the slice's stories (Title, User Story, acceptance criteria), longest term first, and reports each term's definition, parent, anchor and whether the glossary already holds it.
- The rule "never create `wiki/Glossary.md` or an entry in it" is replaced. Terms the lexicon does not define are still defined in a short phrase on first use.
- Run mode logs each entry added, each kept entry it reports and each page that got glossary links in `decisions.md`. Manual mode shows the glossary as a diff with the other pages.
- The docs standard template gets one sentence: in a story-to-code project archive adds the lexicon's terms and never changes an entry that exists.
- The story-to-code sample gets a hand-written `lexicon.csv` in its `proposed` stage, so the sample's archive has terms to fold in.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-archive`: archive adds the slice's lexicon terms to the glossary, keeps existing entries, links terms in the text it drafts, and may now create `wiki/Glossary.md`.
- `plan-stories-skill`: the plan skill ships `read-slice-terms.mjs`, a read-only script that archive runs.
- `story-to-code-sample`: the `proposed` stage holds a hand-written lexicon, an exception to "the results come from one real run".
- `toolkit-init-docs`: the docs standard page says that archive fills the glossary from the lexicon.

## Impact

Toolkit files:

- `toolkit/commands/jois-code/archive.md`: description, `allowed-tools`, the files it writes, the rules, steps 5, 7 and 8, the run-mode bullets and the version.
- `toolkit/skills/jois-story-plan/read-slice-terms.mjs` (new), its generated `lib/lexicon/lexicon.mjs` copy, and `SKILL.md`.
- `viewer/scripts/sync-skill-logic.ts`: the plan skill gets `lexicon/lexicon.ts`.
- `toolkit/skills/jois-init-docs-templates/wiki/Writing-The-Docs.md`: one sentence in the Glossary section.
- `toolkit/sample/story-to-code/`: `stages/proposed/.plans/habits/lexicon.csv` and the README.
- Tests: `toolkit/tests/test_archive_command.py`, a new `toolkit/tests/story/read-slice-terms.test.mjs`, `toolkit/tests/story/sample-stages.test.mjs`, and any test that pins the template text.

Out of scope: the opsx flow (it has no lexicon), a starter glossary from `/jois-init:docs`, an anchor check in `check_docs.py`, editing the hosted wiki, and seeded contributor pages (change 8).

Wiki pages:

- modified `wiki/toolkit/Command-Details.md`
- modified `wiki/toolkit/Toolkit-Guide.md`
- modified `wiki/Story-To-Code.md`
- modified `wiki/viewer/Story-Skills.md`
- modified `wiki/viewer/architecture/Story-Skills-Internals.md`
- modified `wiki/Writing-The-Docs.md`
