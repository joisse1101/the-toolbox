# Decisions

- take-it-away: What if the user has no export to give? | stop, plan without copies | plan without copies, and say so before the yes and at the end | Planning already went on without copies when it could not download them.
- take-it-away: Is an incomplete screen committed? | no, yes with its problems recorded | yes with its problems recorded | Leaving it out hid the design from the build, which is the problem this change fixes.
- take-it-away: Where do the copies of one canvas go? | directly in `designs/`, a folder per canvas always | a folder per canvas always | One rule for one or more canvases, and each pack keeps its own record.
- take-it-away: Are slices planned earlier converted? | yes, no | no, they are read as they are until a redraw | Their screens would need a new export anyway.
