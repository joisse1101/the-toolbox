## Context

`read-story-context.mjs` is the only way explore and propose read story data. Its `--search` runs `findStories` (`viewer/shared/backlog/story-search.ts`) over the given backlog and its proposals and replies with at most 25 lines (`searchReply`). Propose's copy of the reader is kept identical to explore's. `buildProposals` in `proposal-input.js` resolves each `Depends On` entry against the backlog, the proposals and the input, and rejects anything else. Change 2 added the review skill's `others` section and a `dataFolder` argument for the review writer; this change does the same job for explore and propose with the smallest addition.

## Goals / Non-Goals

**Goals:** explore and propose find overlapping and linked stories in every backlog; propose can write a dependency on another backlog's story.

**Non-Goals:** writing to another backlog's proposals; searching other backlogs' proposals; a `proposed:` link to another backlog's proposal; moving a proposal to another backlog (Migrate and review's `move` cover stories).

## Decisions

1. **The existing `--search` covers every backlog, with no new flag or section.** The skills already search before every other read, so widening the search changes no step of theirs. Other backlogs' stories come after the given backlog's stories and proposals, and the 25-line cap counts all of them together, so the reply stays small. The last column of a line, which today says `backlog` or `proposed`, says `backlog <name>` for another backlog (for example `backlog payments`). Rejected: an `others` section like review's, because explore reads one story at a time and a full listing of every backlog would make the context large for no gain; a `--all` flag, because a skill could forget it.

2. **Other backlogs' proposals are not searched.** A proposal is not yet a story, its `NEW-<n>` ID means nothing outside its own backlog, and the writer could not link to it. Rejected: including them, which would show stories the user cannot link to.

3. **A found story of another backlog is read with the existing story read.** `read-story-context.mjs <other backlog> <ID> --title <Title>` already reads any backlog's story with the Title check, so the reply line's backlog name is all the skill needs.

4. **The writer takes an optional `others` list.** `buildProposals({ ..., others })`, with `others` as `[{ name, stories }]` (each backlog loaded with its derived IDs). An entry whose ID is not a story of the given backlog but is the code of a story in one of `others` is resolved with `resolveStoryRef` against that backlog's stories (so a Title given with it is checked, with the hint naming that backlog) and stored as the code. The given backlog wins if a code were ever in both (codes start with each backlog's initials, so this does not happen in practice). The rejection message for an unknown entry becomes "which is not a story in the backlog or in another backlog of the data folder". The cycle check passes the other backlogs' codes to `backlogProblems` as `otherCodes`, as the Proposed tab does. Without `others` the writer behaves as before. Rejected: a prefix such as `backlog:payments/PAY-0001`, because the portal stores and shows cross-backlog links as bare IDs.

5. **`write-proposal.mjs` loads the other backlogs** with `listBacklogs`, `initialsOf` and `loadBacklog`, skipping one whose file cannot be read (its stories are then unknown, and a link to them is rejected as unknown). It writes only the given backlog's proposals file.

6. **The viewer needs no change.** The Proposed tab already checks links with the other backlogs' codes; a test confirms `acceptProposed` keeps a cross-backlog `Depends On` code. If the test shows otherwise, the fix is part of this change.

## Risks / Trade-offs

- A search that matches many stories in other backlogs can push the given backlog's proposals past the cap; the order (own backlog, own proposals, then others) keeps the closest stories first, and the skills already add a word when the cap is hit.
- Reading every backlog on each write costs a little time on a large data folder; the files are small CSVs, so this is acceptable.
