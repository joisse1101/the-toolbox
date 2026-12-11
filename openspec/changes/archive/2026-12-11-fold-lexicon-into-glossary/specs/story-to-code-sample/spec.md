## MODIFIED Requirements

### Requirement: Saved stage results
`stages/` SHALL hold one folder per stage with what that stage of the flow writes: the proposals and the backlog's lexicon, the accepted backlog, the design pointer `designs.json`, the planned slice (`UC-<slice>.md`, `tasks.md`, `source.json`), the built code as a patch against the baseline app with the ticked `tasks.md` and `review.md`, `validation.md`, and the archived wiki pages with `ARCHIVED.md`. The results SHALL come from one real run of the flow and SHALL contain no content from a real backlog or repo. The `lexicon.csv` of the `proposed` stage is the one exception: it is written by hand, because the recorded run wrote no lexicon, and it SHALL pass the lexicon rules. The `archived` stage predates the glossary and holds no `Glossary.md`.

#### Scenario: Built stage holds a patch
- **WHEN** a person opens the `built` stage
- **THEN** the code appears as a patch that applies cleanly to the baseline app

#### Scenario: Designed stage holds only a pointer
- **WHEN** a person opens the `designed` stage
- **THEN** it holds `designs.json` and no artboard content

#### Scenario: Proposed stage holds a lexicon
- **WHEN** a person opens the `proposed` stage
- **THEN** it holds `lexicon.csv`, which passes the lexicon rules and holds at least one term the streaks slice's stories use and one they do not
