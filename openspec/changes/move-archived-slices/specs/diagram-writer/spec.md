# Spec Delta

## MODIFIED Requirements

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
