# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Format staleness blocks like story staleness
A slice that is stale for the `format` reason SHALL be stale in every place a stale slice is read today, so the stages that refuse a stale slice refuse it too, and its tasks are stale with it. The read script SHALL NOT add the missing section itself.

#### Scenario: Apply on a format-stale slice
- **WHEN** apply reads a slice that is stale only for the `format` reason
- **THEN** apply stops as for any stale slice and names `jois-story-plan` to redraw it

#### Scenario: Read changes nothing
- **WHEN** the read script reports the `format` reason
- **THEN** `UC-<slice>.md`, `tasks.md` and `source.json` are byte for byte as before, apart from the ID repairs it already makes
