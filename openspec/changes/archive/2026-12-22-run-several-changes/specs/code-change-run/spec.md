## REMOVED Requirements

### Requirement: Run names the model pair once
**Reason**: The built-in `/advisor` is being deprecated, so the Sonnet and Opus advisor pair can no longer be relied on.
**Migration**: Run the change form in an Opus session, as the requirement "Run suggests an Opus session once" says.

## ADDED Requirements

### Requirement: Run suggests an Opus session once
At the start of the change form, the run SHALL say once that an Opus session suits it and that the command cannot set the session model. It SHALL NOT name `/advisor`, and it SHALL NOT stop or ask because of the model.

#### Scenario: Reminder shown
- **WHEN** the change form starts
- **THEN** its first message suggests an Opus session, and the run goes on to its checks
