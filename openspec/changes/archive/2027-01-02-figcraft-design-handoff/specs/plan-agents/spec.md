# Spec Delta

## MODIFIED Requirements

### Requirement: The reader reads artboards with either tool set
`slice-reader` SHALL read each design board from the pack its dispatch names, with `Read`: the picture for the layout, and the structure for texts, sizes and components. It SHALL open no canvas and no FigCraft file.

#### Scenario: Pack given
- **WHEN** the dispatch names a pack that holds every board of the scope
- **THEN** the reader reads the boards and the record from it, and names in its report each problem the record holds

#### Scenario: Replacement tools only
- **WHEN** the dispatch names a pack made earlier from a claude.ai export
- **THEN** the reader reads each `<stem>.dc.html` of it as before

#### Scenario: The agent has neither tool
- **WHEN** a board has no pack
- **THEN** the reader lists it as unread with the reason, and guesses nothing of it
