<!-- GENERATED. Do not edit this copy. -->

# Files under the data folder

This page lists every file the story skills, the `jois-code` commands and the planner portal write under the data folder, who writes each one and how long it lives. Most sit under `<data folder>/<backlog>/`; the lexicon and its suggestions are shared by every backlog and sit directly in `<data folder>/`. Read it to decide what belongs in git before any skill runs. The same table is kept as data in `viewer/shared/skill-support/plans-files.mjs`, and a test fails when the two differ.

## The table

| Path under `<backlog>/` (or `<data folder>/` where shown) | Written by | Lifecycle |
|---|---|---|
| `user-stories.csv` | portal, jois-story-plan (Frozen cell) | committed |
| `<data folder>/lexicon.csv` | portal, jois-story-propose | committed |
| `backlog.json` | portal (story-ID initials) | committed |
| `context-map.json` | jois-story-plan | committed |
| `context-map.md` | jois-story-plan | committed |
| `design-index.csv` | jois-story-design | committed |
| `designs.json` | jois-story-design | local |
| `user-stories/proposals.csv` | jois-story-propose | local |
| `user-stories/review.csv` | jois-story-review, jois-story-propose, portal | local |
| `user-stories/review.csv.decided` | jois-story-review, jois-story-propose, portal | local |
| `<data folder>/lexicon-suggestions.csv` | jois-story-propose, portal | local |
| `slices/<slice>/ARCHIVED.md` | /jois-code:archive | committed |
| `slices/<slice>/source.json` | jois-story-plan | committed |
| `slices/<slice>/UC-<slice>.md` | jois-story-plan | user decides, removed by archive |
| `slices/<slice>/tasks.md` | jois-story-plan, /jois-code:apply (ticks) | user decides, removed by archive |
| `slices/<slice>/review.md` | /jois-code:apply, /jois-code:review | local, removed by archive |
| `slices/<slice>/validation.md` | /jois-code:validate | local, removed by archive |
| `slices/<slice>/validation.partial.md` | /jois-code:validate | local, removed by archive |
| `slices/<slice>/decisions.md` | /jois-code:run, /jois-code:apply and /jois-code:archive (run mode) | local, removed by archive |
| `slices/<slice>/review-comments.md` | /jois-code:triage, /jois-code:apply (fix mode marks entries fixed) | local, removed by archive |
| `slices/<slice>/designs/` | jois-story-plan | committed, removed by archive |
| `slices/archived/<slice>/ARCHIVED.md` | /jois-code:archive | committed |
| `slices/archived/<slice>/source.json` | /jois-code:archive | committed |

## The lifecycles

`committed` files belong in git. The planner and the skills expect them to be there for the next person, so the printed `.gitignore` block re-includes each one.

`local` files stay on the machine. They are working notes, such as proposals and review decisions, and the block ignores them. `designs.json` is local because it holds the claude.ai artifact links, which stay out of git; the committed `design-index.csv` names a canvas instead of linking it.

`user decides` files are the slice's plan: the use-case file and the task list. The block re-includes them so a plain `git add` works, and they show as untracked until the user commits them or leaves them out.

`removed by archive` files are working files: they are deleted when `/jois-code:archive` runs, after a local backup. Archive deletes them in the same run, once `ARCHIVED.md` holds their summary. The backup is `<git common dir>/jois-slice-backups/<backlog>/<slice>/`, a folder that git never tracks or pushes and that every worktree shares, so it outlives the delete but not the clone. `node <jois-story-plan folder>/remove-working-files.mjs <backlog> <slice> --restore` writes back the files that are missing from the slice folder. `slices/<slice>/designs/` is a folder row: it holds the copies of the design artboards that plan saved for the slice, one file per `Design` stem, and archive deletes the folder with the files in it. The folder is `committed`: the block re-includes it (`!.plans/*/slices/*/designs/`), so the clean copies go to git with the plan and reach the reviewer and the validate checkout. The block then ignores `designs/*.dc.html`, because a flagged or raw copy can carry an artifact link, so `.dc.html` copies stay local and never reach git. A reduced slice keeps only `ARCHIVED.md` and `source.json`.

`slices/archived/<slice>/` is the folder of an archived slice. The block re-includes its `ARCHIVED.md` and `source.json` and ignores every other file in it.

## Printing the block

Run `node <jois-story-plan folder>/print-gitignore.mjs` from the project root. It prints a `.gitignore` block built from the table for the data folder it resolves, and never writes a file. The user reviews the block and adds it to `.gitignore` themselves. When the data folder is outside the project, the script says no block is needed.

The block ignores the contents of each folder (`.plans/*/slices/*/*`) and never the folder itself, because git cannot re-include a file under an ignored folder.
