## MODIFIED Requirements

### Requirement: A claim carries its task's artboards
A claim built from a task with a `Design` line SHALL carry that line's artboards. For an artboard with a copy, it SHALL carry the copy's path in the throwaway checkout when the tested commit tracks it, and otherwise its absolute path in the main checkout. For an artboard with no copy, it SHALL carry the canvas link that `read-diagrams.mjs` resolves, or pass the name as unresolved, never guessed.

#### Scenario: Claim from a screen task
- **WHEN** a task with a `Design` line naming two artboards satisfies a criterion, and the tested commit tracks both copies
- **THEN** the claim for that criterion lists the path of both copies inside the throwaway checkout

#### Scenario: Claim from a screen task with local copies only
- **WHEN** both copies exist only in the main checkout's slice folder
- **THEN** the claim lists the absolute path of both copies in the main checkout

#### Scenario: Canvas name resolved
- **WHEN** a `Design` line names `habits-pages#artboard-streaks-list-default-desktop`, that artboard has no copy, and the local `designs.json` maps `habits-pages` to a link
- **THEN** the claim carries `<that link>#artboard-streaks-list-default-desktop`

#### Scenario: Canvas name unresolved
- **WHEN** an artboard of a claim has no copy and no local `designs.json` defines its canvas name
- **THEN** the agent reports the design comparison of that claim as `could not test`, with the reason that the canvas is not recorded on this machine
