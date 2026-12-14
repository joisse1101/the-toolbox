# Spec Delta

## MODIFIED Requirements

### Requirement: A claim carries its task's artboards
For a slice, a claim built from a task that has a `Design` line SHALL carry that line's artboards, so that the agent testing the claim knows which artboards show the expected screen. For each artboard the slice read script reports a copy for, the claim SHALL carry the copy's absolute path in the main checkout's slice folder, because the throwaway checkout does not hold the git-ignored copies. For an artboard with no copy, validate SHALL turn the canvas name into its link with the resolution that `read-diagrams.mjs` prints, and SHALL pass a link it cannot resolve as unresolved, never guessed.

#### Scenario: Claim from a screen task
- **WHEN** a task with a `Design` line naming two artboards satisfies a criterion, and both have copies
- **THEN** the claim for that criterion lists the absolute path of both copies

#### Scenario: Canvas name resolved
- **WHEN** a `Design` line names `habits-pages#artboard-streaks-list-default-desktop`, that artboard has no copy, and the local `designs.json` maps `habits-pages` to a link
- **THEN** the claim carries `<that link>#artboard-streaks-list-default-desktop`

#### Scenario: Canvas name unresolved
- **WHEN** an artboard of a claim has no copy and no local `designs.json` defines its canvas name
- **THEN** the agent reports the design comparison of that claim as `could not test`, with the reason that the canvas is not recorded on this machine

### Requirement: A user-interface claim is judged against its artboards
The `code-validator` agent SHALL have the `Artifact` tool. For a user-interface claim with artboards, it SHALL read each artboard's copy with `Read` when the claim gives one, and SHALL open its link only when the claim gives no copy. It SHALL compare the page it drives with the artboard's layout, copy and states. A difference that the claim's criterion covers SHALL make the claim `not met`, with the artboard's copy path or link and what differs as evidence.

#### Scenario: Error message differs
- **WHEN** the artboard shows "That name is taken" and the page shows "Error"
- **THEN** the claim is `not met`, with the artboard's copy path or link and both texts as evidence

#### Scenario: Copy read, canvas not opened
- **WHEN** a claim gives a copy for each of its artboards
- **THEN** the agent reads the copies and opens no link, also in a session with no `Artifact` tool

#### Scenario: Mobile artboard
- **WHEN** a claim names a mobile artboard
- **THEN** the agent drives the page at the mobile artboard's width and compares it with that artboard

#### Scenario: Artboard cannot be opened
- **WHEN** a copy cannot be read, or an artboard link with no copy fails to open
- **THEN** the claim is `could not test`, with the copy path or link and the error as evidence

### Requirement: Validate copies no artboard
Validate SHALL NOT copy an artboard, its markup or a screenshot of it into the checkout's tracked files or the slice folder. It SHALL NOT change the slice's `designs/` folder. A file that a read saves SHALL go under `.scratch/`.

#### Scenario: Validation with artboards
- **WHEN** a slice run with artboards ends
- **THEN** the only file validate added or changed in the slice folder is the result file, and the `designs/` folder is as plan left it
