## ADDED Requirements

### Requirement: Review reads every backlog of the data folder
The review skill SHALL read, besides the backlog it was given, the stories of every other backlog of the same data folder, through a section of `read-backlog.mjs` that lists each other backlog by name and, per story, its ID, Title, Epic, Feature, User Story, Sprint points, Depends On and whether it is frozen. It SHALL use them as context only: to find duplicates and overlaps across backlogs, dependencies on stories of other backlogs, and stories that belong in another backlog. It SHALL still review, and write suggestions to the review file of, only the backlog it was given. A data folder with one backlog SHALL give an empty section and no error.

#### Scenario: Other backlogs read
- **WHEN** the skill reviews `core` in a data folder that also holds `payments` and `reports`
- **THEN** it reads the `others` section listing the stories of `payments` and `reports`, and the only file it writes is `core/user-stories/review.csv`

#### Scenario: One backlog only
- **WHEN** the data folder holds only `core`
- **THEN** the `others` section says there is no other backlog, and the review runs as before

#### Scenario: No rows for another backlog's stories
- **WHEN** the review finds a problem in a story of `payments` while reviewing `core`
- **THEN** it writes no row for that story and mentions it in the report as a finding for a review of `payments`

### Requirement: Choosing a move target
The skill SHALL suggest a `move` only when the story clearly fits another backlog better than its own: another backlog holds the Epic or Feature it belongs to, or the stories it depends on and that depend on it are all there. It SHALL pick the target by Epic first (the backlog that holds an Epic of the same name or the same subject), then by the stories it links to, and SHALL name the Epic it would join and the deciding stories in the Reason. It SHALL NOT ask the user during the run: every `move` row is `confirm`, so the user decides at Apply. When two backlogs fit equally, it SHALL write a `Clarifications` `append` asking which backlog the story belongs in, instead of a `move`.

#### Scenario: Epic decides
- **WHEN** `core` holds a story of Epic "Billing" and `payments` holds the Epic "Billing" while `core` has no other "Billing" story
- **THEN** the review writes a `move` row to `payments` whose Reason names the "Billing" Epic of `payments`

#### Scenario: Two backlogs fit
- **WHEN** both `payments` and `reports` hold an Epic that fits the story equally
- **THEN** the review writes a Clarifications `append` asking which backlog the story belongs in, and no `move` row
