# Design

## Context

See proposal.md - Why. Three facts shape the approach.

`/jois-code:archive` step 7 writes each slice into `design.md` as a marked block with three sections: Behaviour, How it fits together, and Decisions. Overview and reference pages already describe the topic as it is now and carry no markers. So the block's `### Decisions` table is the only design content with no current-state home.

The block's Decisions table is `| Decision | Why | Who chose |` and carries no D id. The D id lives only in the slice plan's `## Design decisions` table (`| D id | Decision | ... |`), and cleanup mode deletes the plan once the slice's PR has merged.

The reference projects show two shapes. The story-to-code project on GitLab has one block whose decision D1a was edited in place by a refactor commit, which is the bug. The opsx project has no `design.md` pages at all, because its pages are split per area. So for opsx the change is guidance only.

## Goals / Non-Goals

**Goals:**

- A decision changed outside a slice survives every later archive rerun.
- One place per page that says what the design is now, which other changes know to edit.
- Pages archived before this change are seeded with no hand fix, keeping any edit already made inside a block.

**Non-Goals:**

- A current-state copy of the diagrams or the behaviour tables. Overview and reference pages already hold the current state for those.
- Detecting a hand edit in a block's Behaviour or diagrams. Archive cannot tell a hand edit from a replanned slice, so the block diff is shown (manual) or carried by the PR (run mode), as before.
- The docs standard page (change 5) and the opsx proposal and tasks rules (change 6).
- Editing init's command file or the `CLAUDE.md` routing template, which open PR #179 edits.

## Decisions

### Decisions table only, append-only for archive

The section holds the decisions in force as a `| Decision | Why | Source |` table. Archive appends rows to the section's first table and never touches anything else, so prose or a diagram that a refactor adds below the table stays. Putting the class diagram in the section was rejected: step 7 draws it per block with stubs, and a second copy would drift and need its own Mermaid check.

### Key rows by the leading token of the Source cell

A row's Source cell starts with `<backlog>/<slice> <D id>`, with the D id copied verbatim (the reference evidence holds `D1a`, not only `D<n>`). Archive matches by prefix, so a refactor can append "changed by <change>" and the key still matches. A row is never deleted. A withdrawn decision is rewritten as "Superseded by ...", so a rerun never brings it back.

A separate HTML marker per row was rejected, because comments inside table cells are hard to read and editors drop them.

### Seed a page without the section from its blocks as they read now

A page with blocks and no section gets the section before any block is replaced. Each block's decision rows are copied with their current text, so the edited D1a of the reference project is carried over as edited. The key comes from the slice's plan, matched by position, when the plan exists and its decision count matches the block's. Otherwise the key is `<backlog>/<slice> row <n>` and the last report says so. A reduced slice can never be archived again, so its row key never needs to match a D id.

The advisor recommended adding a `D id` column to the block's Decisions table going forward, so a later migration can read keys from the block. Not followed: every page archive writes after this change gets the section on that run, so a migration never meets a block written in the new format, and the block format stays unchanged for the existing tests and the recorded sample.

### Rerun: the block is history, the section is never rewritten

A rerun still replaces the slice's own block from its plan. That restores the block to what the slice decided, which is accurate history, while the section keeps what is in force now. A key the section already holds with other text is "kept as is" and named in the last report.

The advisor's review cut an earlier idea of carrying a differing block row into the section on every rerun. After seeding, every key is present, so that carry would fire only for a deleted row, which the guidance forbids.

### Run mode does not stop on the slice's own rows

Step 7 stops run mode when page text contradicts the slice and no spec-change row covers it. A row of the section keyed for the slice being archived is exempt, because otherwise every run-mode rerun after a refactor would halt. A row keyed for another slice or change still stops run mode, because that is a real conflict between two decisions.

### Reach other changes through guidance and the page itself

- **OpenSpec changes:** one more line in the managed `jois-init:docs` block of `openspec-archive-guidance.yml`, and in this repo's `openspec/config.yaml`. A project gets it on its next `/jois-init:docs` run.
- **Refactors and fixes outside any flow:** the comment line that opens the section states the rule on the page an editor opens.
- **Readers:** `jois-story-plan` and `jois-story-verify` read the section first, because they compare new slices with archived decisions. `jois-story-explore` only lists archived slices by their Sources rows, so it is unchanged.

The opsx side of the issue's end-to-end bullet ("an edit to the current design followed by an archive re-run keeps that edit") is met there as: an opsx change edits the section by the guidance, and a later story archive into that page keeps it. An opsx project with no `design.md` pages has nothing to keep, so the bullet does not apply to it.

### Leave the recorded sample as it is

The sample's `archived` stage is a recording of a real run, and hand-editing it would make it no longer a recording. It stays without the section and serves as the migration case in the live test: a rerun on it must seed the section.

## Risks / Trade-offs

- [A refactor deletes a keyed row instead of marking it superseded] → A rerun re-adds the row from the plan. The guidance and the page comment both say never to delete one, and the diff shows the re-added row in manual mode.
- [A seeded `row <n>` key never matches a D id] → Only a reduced slice, which cannot be archived again, or a block whose row count differs from its plan, gets such a key. The last report names each one so the user can fix the key by hand.
- [Existing projects lack the opsx guidance line until init reruns] → The page comment reaches anyone who edits the page, and the PR notes the rerun.
- [The recorded sample no longer shows the newest page shape] → `sample-stages.test.mjs` does not check the page shape. A future re-recording picks the shape up.

## Migration Plan

No step is needed in a project. Archive seeds the section into a page the next time it archives a slice there. A rerun of `/jois-init:docs` brings the new guidance line. Rollback is a revert: a page that already holds the section keeps it as plain text, which the old archive leaves alone because it sits outside every block.

## Advisor verdicts

The advisor (Plan agent, model fable) reviewed the scope after explore.

| Question | Verdict | Followed |
|---|---|---|
| Content scope | Decisions table only, archive appends to the first table only | Yes |
| Keying | Sound, but blocks hold no D id; match by prefix, copy the D id verbatim | Yes, except the D id column in blocks (see above) |
| Migration and hand-edited block | Keep the seeding; shrink the rerun carry to "kept as is" plus the report | Yes |
| Run-mode contradiction stop | Exempt the slice's own keyed rows | Yes |
| Missing items | `jois-story-verify`, the other archive.md sections, the sample, the wiki pages, guidance for a missing section, the opsx end-to-end case, extra live cases | Yes, except hand-editing the sample (see above) |
| Explore skill | Optional | Not changed |

The advisor reviewed the finished diff against the issue's Definition of Done for change 4. It found the change met it in substance, and named four gaps to fix before the PR. All four were fixed.

| Finding | Fix | Followed |
|---|---|---|
| The rule "keep the key, never delete a row" reached no outside editor | The page comment and the opsx guidance line now say it | Yes |
| Plan, verify and the guidance named only `design.md`, not a flat topic page | They name both kinds of page, and the guidance gives the section's place on each | Yes |
| The proposal, the spec and the wiki said one `decisions.md` bullet, while archive logs one per appended row | All say one bullet per appended row | Yes |
| `wiki/viewer/Story-Skills.md` did not describe the plan and verify change | One sentence each | Yes |

It also named four items that are fine as follow-ups. The first three are left out of this change, and the last was fixed:

- A pre-change page whose slice was redrawn with a new decision gets `row <n>` keys on seeding and then every D id appended, so decisions appear twice. Archive reports the `row <n>` keys, so the user sees it.
- A section that a person added by hand skips seeding, so other blocks' decisions are never copied into it.
- The live test showed a block's `##` heading written just above the start marker. That wording predates this change.
- A section with no table now gets one under its comment. This item was cheap, so it was fixed here.
