# Spec Delta

## ADDED Requirements

### Requirement: The sample's lexicon is written by hand
The `.plans/lexicon.csv` of the `proposed` stage, directly in the data folder because every backlog shares it, SHALL be the one result that is written by hand and not recorded, and it SHALL pass the lexicon rules.

#### Scenario: Terms of the slice
- **WHEN** the sample's checks read the lexicon
- **THEN** it holds at least one term the streaks slice's stories use and one they do not

## MODIFIED Requirements

### Requirement: Saved stage results
`stages/` SHALL hold one folder per stage with what that stage writes: the proposals and lexicon, the accepted backlog, the design pointer with its FigCraft file, the planned slice with its design copies, the built code as a patch against the baseline app with the ticked `tasks.md` and `review.md`, `validation.md`, and the archived wiki pages with `ARCHIVED.md`. The results SHALL come from real runs of the flow, where every stage from `designed` on comes from one run apart from the context map, which is kept from an earlier run, and SHALL contain no content from a real backlog or repo.

#### Scenario: Built stage holds a patch
- **WHEN** a person opens the `built` stage
- **THEN** the code appears as a patch that applies cleanly to the baseline app

#### Scenario: Designed stage holds only a pointer
- **WHEN** a person opens the `designed` stage
- **THEN** it holds `designs.json`, `design-index.csv` and the made-up FigCraft file they name, and no claude.ai link

#### Scenario: Proposed stage holds a lexicon
- **WHEN** a person opens the `proposed` stage
- **THEN** it holds `.plans/lexicon.csv`, which passes the lexicon rules and holds at least one term the streaks slice's stories use and one they do not

### Requirement: The sample canvas is created once and then only read
The sample SHALL use one FigCraft file for its designed feature, saved in the `designed` stage. It SHALL be created only during a recording, with the user's explicit approval. The build script, the staleness check and the test suites SHALL only read it. A live test SHALL change only the copy in the mock repo.

#### Scenario: Live test of apply
- **WHEN** a person builds the mock repo at `planned` and runs apply with subagents
- **THEN** the agents read the slice's design copies, and the saved FigCraft file is unchanged

#### Scenario: Canvas cannot be opened
- **WHEN** FigCraft is not installed on the machine running the test
- **THEN** the README says that a live test of design and plan needs it, and that the later stages do not
