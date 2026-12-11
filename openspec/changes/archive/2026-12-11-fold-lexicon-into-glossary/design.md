# Design

## Context

`/jois-code:archive` (`toolkit/commands/jois-code/archive.md`) folds a slice into `wiki/` and, since change 5, writes by `wiki/Writing-The-Docs.md`. That page defines the glossary shape (`Glossary.md`, one `###` entry per term under a `##` area, one to three plain sentences, a link to the page that explains it) and asks pages to link a term's first use to its entry. Archive is told today never to create the glossary or an entry. The lexicon (`<backlog>/lexicon.csv`, columns Term, Part of, Definition, Avoid, Notes) is written by `jois-story-propose` and the portal. Archive already depends on the `jois-story-plan` skill's scripts (`read-diagrams.mjs`, `remove-working-files.mjs`).

Evidence from two private reference projects, anonymised: one lexicon holds 7 terms with no parents, the other 163 terms, 110 with a parent, definitions with a median of 237 characters, and about 21% of definitions longer than three sentences. Matching each archived slice's stories against its lexicon found 0, 2, 5 and 1 terms, so the set per slice is small. A third project's hand-written glossary uses `# Glossary`, one intro line, thematic `##` areas and `### Term` entries of one to three sentences ending with a "See" link.

## Goals / Non-Goals

**Goals:**

- A story-to-code archive fills `wiki/Glossary.md` from the lexicon with no hand fix, and `check_docs.py` passes after it.
- Term matching is deterministic and testable, not left to the model.
- A person's edit to an entry survives every later archive, as change 4 keeps a person's edit to the current design.

**Non-Goals:**

- The opsx flow (it has no lexicon), a starter glossary from `/jois-init:docs`, an anchor check in `check_docs.py`, and updating an entry when the lexicon changes.

## Decisions

### D1. A plan-skill script finds the terms

`toolkit/skills/jois-story-plan/read-slice-terms.mjs <backlog> --slice <slice> [--glossary <path>]` reads `source.json`, the stories it names (Title, User Story, User Acceptance Criteria) and `lexicon.csv`, and prints the Epic and each used term with its parent, its definition on one line, its anchor, the story Titles that use it and, with `--glossary`, `exists` or `missing`. Notes and Clarifications are left out because they hold process lines (`Changes existing spec`, questions), not the story's words. The UC document is left out because it is drafted by the model and the reference projects' plan documents named no extra terms.

The match is case-insensitive, whole word over Unicode letters and digits, with plural (`s`, `es`, `y` to `ies`) and possessive endings, and a hyphen or whitespace between the words of a term. Longer terms match first and a shorter term never matches inside a longer match, so "best streak" is not also a use of "Streak" (advisor). The script skips and reports a row with an empty name or definition and a duplicate name, collapses a multi-line definition, and treats a story id missing from the backlog as an error. It runs after step 2, because `read-diagrams.mjs` heals shifted story ids in `source.json` there.

It lives in `jois-story-plan` because archive already requires that skill and `remove-working-files.mjs` is the precedent for a plan-skill script only archive runs. `viewer/scripts/sync-skill-logic.ts` adds `lexicon/lexicon.ts` to the plan skill so the script parses the lexicon the way the portal does. Alternatives: let the model match (not deterministic, not testable), or put the script in `jois-story-propose` (that would make a second skill a hard dependency of archive).

Parents are not added as entries. An entry names its parent as `Part of [<parent>](#<anchor>).` when the parent has an entry, else as plain text, and that line does not count toward the three sentences.

### D2. Archive creates the glossary, init does not

Archive creates `wiki/Glossary.md` when the slice uses at least one term and the file is missing: `# Glossary`, the intro line "Plain-English meanings of the terms used across the wiki. Link to an entry here instead of defining the term again.", and a comment saying archive adds entries from the backlog's lexicon and never changes one, so a person may edit any entry. It is linked from Home and the sidebar by the existing rules for a created flat page, which `check_docs.py` requires, and gets no routing row. It is not a flat topic page: no markers, no `## Current design`, no `## Sources`.

`/jois-init:docs` gets no starter glossary: an empty page would break the docs standard's "a header holds a paragraph" rule, and the standard already covers "no glossary yet". An opsx project can write its glossary by hand.

### D3. Areas are the slice's Epic

A slice always lies inside one Epic, so `## <Epic>` is the one deterministic grouping. An existing `##` heading equal to the Epic ignoring case takes the new entries at its end, else a new area goes at the end of the file. A term used by a later slice of another Epic keeps its first area and its first See link (spec scenario, so nobody files it as a bug). Alternatives: the backlog name (too coarse) or the root of the Part of chain (gives one-entry areas).

### D4. Entries are append-only, and a changed meaning is reported

An entry whose `###` heading equals the term ignoring case is kept as it is, on a first run and a rerun, following change 4's rule that archive never rewrites what a person may have edited. The one exception is a `modified` or `removed` spec-change row for `Glossary.md`: it is the user's own instruction and applies as for any page. Archive names a kept entry in the last report only when its meaning differs from the lexicon, judged by meaning as step 8a judges known limits, and says the fix is a hand edit or a `modified` spec-change row for `Glossary.md`. Naming every kept entry was rejected as noise on every rerun; a verbatim comparison was rejected because it flags every shortened entry (advisor). A differing kept entry does not stop run mode, the same exemption a slice's own current-design row has.

### D5. Entry text is the definition, shortened only when too long

The definition is copied as written when it has three sentences or fewer, otherwise archive writes one to three sentences that keep its meaning. Archive counts the sentences, not the script, because splitting on abbreviations is unreliable. Always copying verbatim was rejected because about a fifth of real definitions would break the docs standard. The See line links the topic page the slice went to: `overview.md` of the folder, or the flat topic page. Avoid and Notes are not copied: they guide story writers, not readers.

### D6. Links only in the text archive drafts

Archive links the first use of each term that has an entry on each page it writes, only inside text it drafts in this run: the slice's block and the rows and lines it adds to `overview.md`, `reference.md` or a flat topic page. Excluded: headings, table headers, code, Mermaid, existing links, `## Current design` rows (their cells are copied from the plan and compared on rerun), `## Sources` rows and `ARCHIVED.md` (advisor). "The page already links the entry" ignores links inside the slice's own block, because a rerun replaces it. Archive never edits other text to add a link, so it rewrites nothing unrelated. Linking no longer depends on `Writing-The-Docs.md` existing, because the entries are archive's own. The glossary is written before the other pages of that step, so each link's anchor comes from a heading that exists.

No anchor check is added to `check_docs.py`: `resolve_link` drops the fragment today, hosts build anchors differently, and it would be a second managed-template change. The script computes the anchor from the file's real headings, GitHub style, with the `-1` suffix for a duplicate. For a term not yet in the file it can only guess where the entry will land. So archive runs the script a second time after it writes the glossary, with `--glossary wiki/Glossary.md`: that run computes every anchor from the real headings, which covers an Epic named like a term on its own and a non-final area. Archive takes every link anchor from it and corrects a `Part of` anchor in an entry it added when it differs.

### D7. Approval and logging

Manual mode shows the glossary diff (or the new page) with the other pages and writes after the answer. Run mode writes without asking and logs one `decisions.md` bullet per entry added (`- archive: glossary adds <term> | add or skip | add | the slice's stories use the lexicon term`), one per kept entry it reports (`- archive: glossary keeps <term> | keep or replace | keep | an entry is never rewritten`) and one per page that got links (`- archive: glossary links on <page>: <term>; <term> | link or define | link | first use on the page`). `ARCHIVED.md` lists `wiki/Glossary.md` with `created` or `entries added`.

### D8. The sample gets a hand-written lexicon

`toolkit/sample/story-to-code/stages/proposed/.plans/habits/lexicon.csv` holds Habit, Streak, Best streak (Part of Streak) and Focus session, with empty Avoid cells so the review checks do not flag the recorded stories. The streaks slice uses the first three and not Focus session. Propose is the stage that writes the lexicon, and the issue's end-to-end run needs the sample's archive to update the glossary with no hand fix. The recorded `archived` stage stays as recorded and predates the glossary, as change 4 left it without the current design section. The README and the sample spec say so. Alternative: add the lexicon only in the live test's mock repo, which would leave the end-to-end run needing a hand step.

### D9. One sentence in the docs standard template

The Glossary section of the template (and this repo's copy, `wiki/Writing-The-Docs.md`) says that in a story-to-code project `/jois-code:archive` adds the lexicon terms a slice's stories use and never changes an entry that exists, so an entry may be edited by hand. Without it, a project with no glossary yet has nowhere to learn that one will appear. A re-run of init offers this as a diff of the managed block.

## Risks / Trade-offs

- [A term's entry keeps an outdated meaning after the lexicon changes] → The last report names it, judged by meaning, and the fix is a hand edit.
- [A shortened definition loses a nuance] → Manual mode shows it, and run mode's PR shows it; the lexicon stays the full source.
- [A common one-word term such as "User" matches many stories] → It is still a term the stories use; entries are only added once, so the glossary stays one entry per term.
- [A term with an attached particle or in a script without spaces is not matched] → documented; a matcher change is a follow-up.
- [Anchors differ on GitLab for unusual characters] → Terms are plain words in both reference lexicons; the script's GitHub-style anchor matches GitLab for those.
- [The recorded `archived` stage shows no glossary] → `sample-stages.test.mjs` does not check page shape, and a future re-recording picks it up.

## Migration Plan

No project step. The next archive of a slice whose backlog has a lexicon creates the glossary. A re-run of `/jois-init:docs` offers the template sentence. Rollback is a revert; a glossary already written stays as a plain page.

## Advisor verdicts

The advisor (Plan agent, model fable) reviewed the scope after explore.

| Question | Verdict | Followed |
|---|---|---|
| D1 script | Agree; add longest-first overlap, Unicode boundaries, bad-row skips, `--glossary`, run after step 2 | Yes |
| D2 create glossary, no init starter | Agree; links are required by the checker; it is not a flat topic page | Yes |
| D3 Epic areas | Agree; duplicate slug case covered by `--glossary` | Yes |
| D4 kept entries | Report only a meaning that differs, judged by meaning | Yes |
| D5 entry text | Agree with shortening; archive counts sentences; entry links no other term | Yes |
| D6 links | Agree; exclude current design rows, Sources and `ARCHIVED.md`; ignore the slice's own block on rerun; no anchor check | Yes |
| D7 logging | Agree; log kept entries only when reported; add `created` and `entries added` | Yes |
| D8 sample lexicon | Agree; test it with `lexiconProblems`, empty Avoid, one parent only, README note | Yes |
| D9 template sentence | Yes, but first to cut | Yes, kept |
| Missed items | Run-mode exemption, lexicon in the text-is-data rule, pinned tests, header and version, generated lib copy, temp test data, sample Home has no audience headings, write the glossary first | Yes; `plans-file-lifecycle` not changed, because its table names writers and archive only reads the lexicon |

The advisor reviewed the finished diff against the issue's Definition of Done for change 7. It found the change met it once one contradiction was fixed, and named five more items to fix before the PR. All were fixed.

| Finding | Fix | Followed |
|---|---|---|
| "Never rewrite an entry" contradicted 8c's advice to use a `modified` spec-change row | A `modified` or `removed` row for `Glossary.md` is the one exception, applied as step 6 says | Yes |
| First-run anchors missed the headings archive was about to write | Step 7 runs the script again with `--glossary` after the write and takes every anchor from it | Yes |
| "Define in a phrase when the lexicon does not define it" relied on terms archive never sees | Define a term with no entry after the glossary step | Yes |
| 8c's instruction line left out the lexicon | It names the lexicon | Yes |
| Whole-word matching misses attached particles and scripts without spaces | Documented in the script, the wiki and a test; a matcher change is a follow-up | Yes |
| Commit split | Move the `wiki/viewer/Story-Skills.md` sentence to the archive commit; the template commit is `feat` | Yes |

Of the follow-ups it named, three were cheap and were fixed here: headings with `*`, `_` or backticks now match, the `docs-check: ignore` markers were replaced by a bare `Glossary.md`, and step 7 says "before any other page of this step". Two stay open: stories with the same Title merge in the `used by` line, and the e2e routing-row line is not exercised by this sample, because its topic is a flat page.


## Later note

After this change was archived, #184 moved the lexicon from each backlog folder to the data folder (`<data folder>/lexicon.csv`, reached through `lexiconFile`). `read-slice-terms.mjs` was adapted to read that file only, and to print one `lexicon merge waits:` line with no terms while a per-backlog lexicon file of an earlier version still exists; archive then makes no glossary edit. The sample lexicon moved to `stages/proposed/.plans/lexicon.csv`.
