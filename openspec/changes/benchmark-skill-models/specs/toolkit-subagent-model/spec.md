# Spec Delta

## MODIFIED Requirements

### Requirement: Toolkit agents pin their model
Each agent under `toolkit/agents/` SHALL declare in its frontmatter the model that `toolkit/benchmark/model-choices.md` names for it. The starting record names `sonnet` for `task-applier`, `code-validator` and `jois-worker`, and `haiku` for `test-runner`. Each changed agent SHALL have its `metadata.version` and `metadata.last_updated` updated.

#### Scenario: Pinned agents
- **WHEN** the files under `toolkit/agents/` are read
- **THEN** each SHALL declare the model the record names for it, which at the start are `sonnet` for `task-applier`, `code-validator` and `jois-worker` and `haiku` for `test-runner`

#### Scenario: Record changes a model
- **WHEN** the record names another model for an agent
- **THEN** the agent file SHALL declare it and its `metadata.version` and `metadata.last_updated` SHALL be updated
