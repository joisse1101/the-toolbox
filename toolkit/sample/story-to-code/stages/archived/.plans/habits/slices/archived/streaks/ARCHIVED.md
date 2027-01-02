# Archived: habits/streaks

| | |
|---|---|
| Date | 2027-01-02 |
| Commit | `1b1abad75f9c31d2b19ed7242f920cce2b20dad4` |
| Review | review: run |
| Stories | See the current streak; See the best streak |

## Pages

| Page | What changed |
|---|---|
| `wiki/Streaks.md` | current design rows added, block added |
| `wiki/Glossary.md` | created |
| `wiki/Future-Releases.md` | row added |
| `wiki/Home.md` | link added |
| `wiki/_Sidebar.md` | link added |

## Scope

**In scope:**

- See the current streak: AC-streaks-current
- See the best streak: AC-streaks-best

**Out of scope:**

- None

## Decisions made without review

- archive: page for stories and acceptance criteria | Streaks.md or a new folder | wiki/Streaks.md | the flat page already covers the topic
- archive: page for the view-habit-list flow | Streaks.md or a new folder | wiki/Streaks.md | the flat topic page takes every part
- archive: page for the class diagram | Streaks.md or a new folder | wiki/Streaks.md | the flat topic page takes every part
- archive: page for the interface contract | Streaks.md or a new folder | wiki/Streaks.md | reference facts go in the flat page's sections
- archive: page for failure responses | Streaks.md or a new folder | wiki/Streaks.md | the slice has none
- archive: page for rules | Streaks.md or a new folder | wiki/Streaks.md | rules sit on the behaviour rows
- archive: page for design decisions | Streaks.md or a new folder | wiki/Streaks.md | Current design and the slice block
- archive: spec change added Streaks.md | apply or skip | already applied | the build wrote the page
- archive: spec change modified Future-Releases.md | apply or skip | apply | Streaks was already gone from Ideas, so it was added to Released
- archive: spec change modified Home.md | apply or skip | already applied | Home links Streaks
- archive: spec change modified _Sidebar.md | apply or skip | already applied | the sidebar links Streaks
- archive: write wiki/Glossary.md | write or change | write | the PR shows the diff
- archive: write wiki/Streaks.md | write or change | write | the PR shows the diff
- archive: write wiki/Future-Releases.md | write or change | write | the PR shows the diff
- archive: navigation wiki/Home.md adds Glossary.md | write or change | write | follows the siblings
- archive: navigation wiki/_Sidebar.md adds Glossary.md | write or change | write | follows the siblings
- archive: glossary adds Habit | add or skip | add | the slice's stories use the lexicon term
- archive: glossary adds Streak | add or skip | add | the slice's stories use the lexicon term
- archive: glossary adds Best streak | add or skip | add | the slice's stories use the lexicon term
- archive: glossary links on wiki/Streaks.md: Habit; Streak; Best streak | link or define | link | first use on the page
- archive: current design wiki/Streaks.md appends habits/streaks D1 | write or change | write | the key was missing
- archive: current design wiki/Streaks.md appends habits/streaks D2 | write or change | write | the key was missing
- archive: current design wiki/Streaks.md appends habits/streaks D3 | write or change | write | the key was missing
- archive: current design wiki/Streaks.md appends habits/streaks D4 | write or change | write | the key was missing
- archive: current design wiki/Streaks.md appends habits/streaks D5 | write or change | write | the key was missing
- archive: current design wiki/Streaks.md appends habits/streaks D6 | write or change | write | the key was missing
- archive: current design wiki/Streaks.md appends habits/streaks D7 | write or change | write | the key was missing
- archive: current design wiki/Streaks.md appends habits/streaks D8 | write or change | write | the key was missing
- archive: current design wiki/Streaks.md appends habits/streaks D9 | write or change | write | the key was missing
- archive: current design wiki/Streaks.md appends habits/streaks D10 | write or change | write | the key was missing
- archive: current design wiki/Streaks.md appends habits/streaks D11 | write or change | write | the key was missing
- archive: current design wiki/Streaks.md appends habits/streaks D12 | write or change | write | the key was missing
- archive: known limits | add to the wiki or keep only in ARCHIVED.md | keep only in ARCHIVED.md | run mode adds no section the user did not review

## Validation

| | |
|---|---|
| Tested commit | `1b1abad75f9c31d2b19ed7242f920cce2b20dad4` |
| Run | full |
| Claims | 8 met, 0 not met, 0 could not test |

### Commands and pages

- `npm test`
- `npm run build`
- `python scripts/check_docs.py`
- the habit list page, at 1440 and 390 pixels wide

## Review

| | |
|---|---|
| Review | run |
| Reviewed commit | `1b1abad75f9c31d2b19ed7242f920cce2b20dad4` |
| Fix rounds | 0 |
| Checks | static run, behavioural not run |

### Known, not fixed

- none

### Not fixed by design

- Uncertain: commit `1b1abad` holds both the streak line and the button and placeholder recolour (`app/src/main.ts`), which may breach the one-concern commit rule. The two tasks share a file, so apply merges them into one concern.
