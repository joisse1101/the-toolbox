## Purpose

Defines the diagram tools that read, check and write slices under the diagrams folder: what a slice records about its stories, how a slice follows stories whose IDs shift, how a stale slice is reported, and what is written and when.

## Requirements

### Requirement: Links to stories
`source.json` SHALL record the slice's scope (Epic, Feature or story) and, for each story in scope, its `id`, `title` and a hash of its text. The diagrams SHALL hold no story ID; only the specification's generated story list does. The slice writer SHALL take the stories as `{id, title}` pairs, require the Title to match the backlog as the other story writers do, and write the hashes itself.

#### Scenario: Title does not match
- **WHEN** the slice writer is given an ID whose story now has another Title
- **THEN** nothing is written and the reply says what the ID holds and which stories have that Title

### Requirement: Healing shifted IDs
The slice read script SHALL match each story of a slice to the backlog by Title and scope. When the Title matches exactly one story whose ID differs, it SHALL update that `id` in `source.json`, regenerate the specification's story list and report the change, and every other byte of the document, the diagrams included, SHALL stay as it was. When two stories share the Title, it SHALL use Epic and Feature to choose and SHALL report the story as ambiguous when it cannot.

#### Scenario: Story moved by a renumber
- **WHEN** a story's ID changed because another story was added before it
- **THEN** the next read shows the new ID in `source.json` and the specification's list, and says so

#### Scenario: Diagrams untouched by a repair
- **WHEN** a repair rewrites the generated story list of a document that holds diagrams
- **THEN** every `mermaid` block of the document is byte-for-byte as before

#### Scenario: Ambiguous Title
- **WHEN** two stories with the same Title are both in the Epic and Feature
- **THEN** the slice is reported ambiguous for that story and `source.json` is not changed for it

### Requirement: Stale detection
The slice read script SHALL report a slice stale when a story's hash differs from the one recorded, a story is missing from the backlog, the Epic or Feature now holds a story the slice does not list, or the slice's document has no `## Data model` heading. It SHALL name each story by Title and say which of the story reasons applies, SHALL name the `format` reason with the missing heading, and SHALL NOT change the diagram files.

#### Scenario: Story reworded
- **WHEN** a story's User Story or criteria changed since the slice was written
- **THEN** the read lists the story as changed

#### Scenario: Story added to the Feature
- **WHEN** a Feature slice's Feature gains a story
- **THEN** the read lists the story as new

#### Scenario: Slice from before the data model section
- **WHEN** a slice's `UC-<slice>.md` has no `## Data model` heading and its stories are unchanged
- **THEN** the read reports the slice STALE with the reason `format` and names the missing `## Data model` heading

#### Scenario: Both reasons
- **WHEN** a slice has no `## Data model` heading and one of its stories was reworded
- **THEN** the read lists the changed story and the `format` reason together

### Requirement: Validation before writing
The slice writer SHALL apply the same checks of `diagram-conventions` with and without `--check`, including Mermaid's own parser on every `mermaid` block, and report every problem found, each naming the document and the heading, line or story. It SHALL read the mode of a slice from the document's Maturity row, and apply the greenfield checks when it reads `planned (greenfield)`. With `--check` it writes nothing. One failing diagram or section SHALL write nothing of the slice. When a check fails because a code-bound section reads other than `TBC`, or a file path appears, in a slice that is not in greenfield mode, the error text SHALL say that a story which builds the code from scratch uses greenfield mode and name the section of the conventions that defines it. When the packages the Mermaid parser needs are not installed in the skill's folder, the writer SHALL refuse, name the folder and say to run `npm ci` there, and SHALL NOT skip the check.

#### Scenario: One bad file
- **WHEN** the document fails a check, in one diagram or in one section
- **THEN** nothing is written and the reply lists each problem with the heading of its diagram or section

#### Scenario: Parser error reported
- **WHEN** a block does not parse
- **THEN** the reply carries the parser's message and the line within the block

#### Scenario: Build plan rejected outside greenfield mode
- **WHEN** a slice with Maturity `planned` has a build plan in its Implementation overview
- **THEN** the error says the section must read `TBC` and that a slice building the code from scratch uses greenfield mode

#### Scenario: Mode follows the document
- **WHEN** the same document is sent with `--check` and then without it
- **THEN** both runs apply the greenfield checks, because the mode is read from the Maturity row and not from a flag

### Requirement: Atomic and idempotent writes
The slice writer SHALL write each file atomically and re-read the slice afterwards, failing and naming what is missing if the folder does not hold what was sent. Sending the same slice again SHALL leave the files byte-for-byte unchanged. It SHALL NOT overwrite a slice of another scope under the same name, and SHALL NOT delete files it did not write.

#### Scenario: Repeated write
- **WHEN** the same slice is written twice
- **THEN** the second run changes no byte and says nothing changed

#### Scenario: Same name, different scope
- **WHEN** a slice with that name exists for another Epic or Feature
- **THEN** the write is refused and names the existing scope

### Requirement: Diagram scripts of the plan skill
`jois-story-plan` SHALL carry scripts that read slices, check and write a slice, and read, check and write the context map, run with Bash from the installed skill folder. A check is the writer's `--check` and writes nothing.

#### Scenario: Check writes nothing
- **WHEN** the slice writer is run with `--check` on a valid slice
- **THEN** it reports what it would write and no file changes

### Requirement: Diagram scripts change only their own targets
A plan script SHALL change nothing except the slice, map and archived-slice writers and the repair that the slice read script makes to a slice's `source.json` and generated story list (see Healing shifted IDs). The slice writer SHALL write only under `<backlog>/slices/<slice>/` and the map writer only under `<backlog>/`. The read scripts and `--check` SHALL never change a diagram, or a specification outside its generated story list. `slices` SHALL NOT be a kind of the file API.

#### Scenario: Archived slice written again
- **WHEN** the slice writer writes a slice that is in `<backlog>/slices/archived/<slice>/`
- **THEN** it moves that folder to `<backlog>/slices/<slice>/` first and writes only there

#### Scenario: Path outside the diagrams folder
- **WHEN** the slice writer is given a slice name that would resolve outside the backlog's slices folder
- **THEN** nothing is written and the reply names the rule

#### Scenario: Not reachable from the portal
- **WHEN** the file API is asked for the kind `slices`
- **THEN** it is refused as unknown

### Requirement: source.json records each story's source issues
The slice writer SHALL read every `Source issue: <url>` line in the Notes of each story in scope, from the backlog, and SHALL record the URLs, in Notes order and without repeats, as that story's `issues` list in `source.json`. The writer SHALL compute the list itself and SHALL refuse an `issues` key sent by the caller. A story with no such line SHALL have no `issues` key.

#### Scenario: Story from an issue
- **WHEN** a slice covers a story whose Notes hold `Source issue: https://github.com/org/app/issues/42`
- **THEN** that story's entry in `source.json` has `issues` `["https://github.com/org/app/issues/42"]`

#### Scenario: Story with no issue
- **WHEN** no story in scope has a `Source issue:` line
- **THEN** `source.json` has no `issues` key and is byte-for-byte what the writer wrote before this change

#### Scenario: Caller sends issues
- **WHEN** the input to the slice writer gives an `issues` key for a story
- **THEN** nothing is written and the message says the writer reads issues from the backlog

### Requirement: The read script keeps the issues current
The story hash does not cover Notes, so a changed `Source issue:` line SHALL NOT make a slice stale. Instead, the slice read script SHALL compare each matched story's `Source issue:` lines with its `issues` list. On a difference it SHALL rewrite only that list in `source.json` and report the change, as it does for a shifted ID.

#### Scenario: Line added after planning
- **WHEN** a `Source issue:` line is added to the Notes of a story that a written slice covers
- **THEN** the next read adds the URL to that story's `issues`, reports it, does not report the slice stale, and changes no other byte of the slice

#### Scenario: Line removed
- **WHEN** the only `Source issue:` line of a covered story is deleted in the portal
- **THEN** the next read removes that story's `issues` key and reports it

#### Scenario: Renumber keeps the issues
- **WHEN** a story with `issues` changes ID because another story was added before it
- **THEN** the next read updates its `id` and its `issues` list is unchanged

### Requirement: Format staleness blocks like story staleness
A slice that is stale for the `format` reason SHALL be stale in every place a stale slice is read today, so the stages that refuse a stale slice refuse it too, and its tasks are stale with it. The read script SHALL NOT add the missing section itself.

#### Scenario: Apply on a format-stale slice
- **WHEN** apply reads a slice that is stale only for the `format` reason
- **THEN** apply stops as for any stale slice and names `jois-story-plan` to redraw it

#### Scenario: Read changes nothing
- **WHEN** the read script reports the `format` reason
- **THEN** `UC-<slice>.md`, `tasks.md` and `source.json` are byte for byte as before, apart from the ID repairs it already makes

### Requirement: The Depends on line is checked before writing
When a slice's document has a `Depends on:` line, the write script SHALL refuse it when a name is not a slice of the data folder, when it names the slice itself or when the lines form a cycle. It SHALL accept `none`. A document without the line SHALL still be valid and SHALL NOT make the slice stale.

#### Scenario: Unknown slice
- **WHEN** the line names `acounts` and no such slice exists
- **THEN** nothing is written and the error names `acounts`

#### Scenario: Cycle
- **WHEN** `a` depends on `b` and a new version of `b` says `Depends on: a`
- **THEN** nothing is written and the error names both slices

#### Scenario: Older slice
- **WHEN** a slice written before this rule is read
- **THEN** it is reported as current
