## MODIFIED Requirements

### Requirement: Skills find related stories by search
The `jois-story-explore` and `jois-story-propose` skills and the `/jois-story:*` commands SHALL use the context reader's story search to find stories related to the one under discussion (by its subject words, the terms it uses, or a story the user names loosely) instead of reading the whole `index` section for that purpose. The search SHALL return the stories of the backlog and of its proposals, with benched ones left out, then the stories of every other backlog of the data folder (not their proposals), in which every word of the query appears in some field, one line each with ID, Title, Epic and Feature and where it was found (`backlog`, `proposed`, or `backlog <name>` for another backlog), at most 25 in all and then how many more matched; no match is a normal reply and a blank query an error. Their input steps SHALL NOT list `index` among the sections read at the start of every use; it is read only when the task needs the whole backlog. They SHALL read a found backlog story in full with the context reader using its backlog, its ID and the Title the search returned, and SHALL read a found proposed story from the proposals. They SHALL name stories to the user by Title, and SHALL name the backlog of a story that belongs to another backlog. A search that finds nothing SHALL NOT be taken as proof that no related story exists: before telling the user a story is new, they SHALL try at least one other wording.

#### Scenario: Related story looked up
- **WHEN** the user asks to shape a story about exporting a report and the backlog has a story titled "Schedule CSV export"
- **THEN** the skill searches, finds that story by its Title, reads it with its ID and Title, and mentions it as related instead of reading the whole index

#### Scenario: User names the story in words
- **WHEN** the user starts a session with free text such as "data access" as the story
- **THEN** the skill runs the story search with those words before any other story read, and does not read the `index` section to find the story; when the search returns its cap it adds a word and searches again

#### Scenario: Nothing found
- **WHEN** the first search for a new story's subject finds nothing
- **THEN** the skill tries another wording before it says the subject is not yet in the backlog or the proposals

#### Scenario: Found story is stale by the time it is read
- **WHEN** the search returned an ID and Title and the backlog was renumbered before the read
- **THEN** the reader's Title check reports the mismatch and the skill follows the existing mismatch handling

#### Scenario: Story found in another backlog
- **WHEN** the user explores a story for backlog `core` about refunds and backlog `payments` of the same data folder has a story titled "Refund a card payment"
- **THEN** the search returns that story with `backlog payments` as where it was found, the skill reads it with `payments`, its ID and its Title, and reports it to the user as an overlap or a link in backlog `payments`

#### Scenario: Other backlogs' proposals are not searched
- **WHEN** only a proposal of backlog `payments` matches the query
- **THEN** the search does not return it

#### Scenario: Own backlog first
- **WHEN** more than 25 stories match, some in the given backlog and some in another
- **THEN** the lines of the given backlog and its proposals come before those of other backlogs, and the reply says how many more matched
