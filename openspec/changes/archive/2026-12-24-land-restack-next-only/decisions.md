# Decisions

- take-it-away: How to pass strict validation when "Restack after the base PR merged" is over 500 characters | keep the long text and leave the change out of the run; split it | split it into the requirement and two added ones | the meaning and every scenario stay the same, and strict validation is needed to start the run
- run: The shared-commit rule stops too low when a base PR was amended but never restacked | keep the rules in order; apply both and take the result nearest the tip | apply both | the spec already asks for the last commit also when the merged PR's commits were edited
- run: Text outside the tasks became false (Story-To-Code.md, and update-pr's "restacks a whole stack") | leave it for a later change; add it to group 3 | add it to group 3 | the docs and the pointer must not describe behaviour that this change removes
- archive: Which change to archive | the active changes | land-restack-next-only | named in the run's argument
- archive: Sync the delta specs into the main specs | sync now; archive without syncing | sync now | run mode syncs, and the main specs were checked against the deltas afterwards
