# Spec Delta

## MODIFIED Requirements

### Requirement: A claim carries its task's artboards
For a slice, a claim built from a task that has a `Design` line SHALL carry that line's artboard links, so that the agent testing the claim knows which artboards show the expected screen. Validate SHALL turn each canvas name into its link with the resolution that `read-diagrams.mjs` prints, and SHALL pass a link it cannot resolve as unresolved, never guessed.

#### Scenario: Claim from a screen task
- **WHEN** a task with a `Design` line naming two artboards satisfies a criterion
- **THEN** the claim for that criterion lists both artboard links

#### Scenario: Canvas name resolved
- **WHEN** a `Design` line names `habits-pages#artboard-streaks-list-default-desktop` and the local `designs.json` maps `habits-pages` to a link
- **THEN** the claim carries `<that link>#artboard-streaks-list-default-desktop`

#### Scenario: Canvas name unresolved
- **WHEN** no local `designs.json` defines the canvas name of a claim's artboard link
- **THEN** the agent reports the design comparison of that claim as `could not test`, with the reason that the canvas is not recorded on this machine

## ADDED Requirements

### Requirement: An interaction artboard is judged as behaviour
For an artboard whose stem ends in `-interaction`, the `code-validator` agent SHALL test the trigger, rules and edge cases that the artboard states against the running code. It SHALL NOT size the page to the artboard or compare its layout.

#### Scenario: Edge case not handled
- **WHEN** an interaction artboard says that an edit made during a name check drops the old result, and the page shows the old result
- **THEN** the claim is `not met`, with the artboard link and the observed behaviour as evidence
