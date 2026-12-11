## Why

Issue #178, change 3. Explore and propose see only the backlog they were given. A story that overlaps or depends on a story in another backlog of the same data folder goes unnoticed while it is shaped, and propose's writer (`toolkit/skills/jois-story-propose/proposal-input.js`) rejects a `Depends On` entry naming another backlog's story as "not a story in the backlog". The portal already shows and keeps such links (the Proposed tab checks links against every backlog, and changes 1 and 2 made the lexicon and the review shared across backlogs), so the skills are the last part that stops at the backlog's edge.

## What Changes

- The context reader `read-story-context.mjs` (explore's, and propose's copy) searches every backlog of the data folder with `--search`: the given backlog and its proposals as before, then the stories of every other backlog, each line naming the backlog it was found in. Benched proposals stay out; other backlogs' proposals are not searched.
- A story of another backlog found by the search is read in full with the existing `read-story-context.mjs <other backlog> <ID> --title <Title>`; nothing new is needed for that.
- Propose's writer accepts a `Depends On` entry that names a story of another backlog of the data folder (as an ID, or `{id, title}` with the Title checked), and stores it as that story's ID. An entry that names no story in the data folder is still rejected. Cycle checks treat the other backlogs' codes as existing.
- `write-proposal.mjs` reads the other backlogs (with their derived IDs) and passes them to the writer; it still writes only the given backlog's proposals file.
- The explore and propose `SKILL.md` files say the search covers every backlog, how to read a found story of another backlog, and that a dependency on it is written with its ID and Title. Their versions go up one minor step.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `story-writing-skills`: the story search covers every backlog of the data folder.
- `story-proposal-writer`: a `Depends On` entry may name a story of another backlog.

## Impact

- `toolkit/skills/jois-story-explore/read-story-context.mjs` and its copy in `toolkit/skills/jois-story-propose/`.
- `toolkit/skills/jois-story-propose/proposal-input.js` and `write-proposal.mjs`.
- `toolkit/skills/jois-story-explore/SKILL.md`, `toolkit/skills/jois-story-propose/SKILL.md`.
- Tests under `toolkit/tests/story/` (`read-story-context.test.mjs`, `proposal-input.test.mjs`, `write-proposal.test.mjs`).
- The viewer needs no code change; a test confirms that accepting a proposal keeps its cross-backlog link.
- Wiki: `wiki/viewer/Story-Skills.md`, `wiki/viewer/architecture/Story-Skills-Internals.md`.
