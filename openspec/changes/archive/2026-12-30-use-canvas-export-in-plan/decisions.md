# Decisions

- take-it-away: What if the user has no export to give? | stop, plan without copies | plan without copies, and say so before the yes and at the end | Planning already went on without copies when it could not download them.
- take-it-away: Is an incomplete screen committed? | no, yes with its problems recorded | yes with its problems recorded | Leaving it out hid the design from the build, which is the problem this change fixes.
- take-it-away: Where do the copies of one canvas go? | directly in `designs/`, a folder per canvas always | a folder per canvas always | One rule for one or more canvases, and each pack keeps its own record.
- take-it-away: Are slices planned earlier converted? | yes, no | no, they are read as they are until a redraw | Their screens would need a new export anyway.
- run: The older ignore line turned out not to match a canvas folder | keep the planned one-line change, say no change is needed | no change is needed | `*` stops at `/`, and the line still hides raw copies of earlier versions.
- archive: Which change is archived? | the active changes | use-canvas-export-in-plan | It is the name the run gave.
- archive: Sync the delta specs into the main specs? | sync, archive without syncing | sync | Run mode answers yes.
