# Spec Delta

## MODIFIED Requirements

### Requirement: Plan uses the artboards as a source
Plan SHALL treat the artboards a criterion points to as a source for the slice, next to the stories, the lexicon and the code. It SHALL open an artboard through the link the design checker resolves for the row's canvas name. A decision an artboard settles, such as an error message's text or a field's order, SHALL NOT be asked again at the design checkpoint, and its decision row SHALL cite the artboard as `<canvas name>#artboard-<stem>`, never a link.

#### Scenario: Error text shown on an artboard
- **WHEN** an error-state artboard shows the message for a taken name
- **THEN** plan draws that message in the failure branch, cites the artboard, and does not ask the user for the text

#### Scenario: Artboard contradicts a criterion
- **WHEN** an artboard shows a behaviour that its criterion does not describe
- **THEN** plan reports the difference as a finding and asks the user which one holds, and draws nothing of it before the answer

#### Scenario: Interaction artboard as a source
- **WHEN** a criterion points to an interaction artboard that lists an edge case
- **THEN** plan draws that edge case in the flow and cites the interaction artboard

## ADDED Requirements

### Requirement: Plan works on when a canvas name is unresolved
When the design checker reports a canvas name of the scope as unresolved on this machine, plan SHALL say once that it cannot open those artboards and name `jois-story-design` to record the canvas. It SHALL still read the index from the file and write the `Design` lines from it, and SHALL ask at the design checkpoint what an artboard would have settled.

#### Scenario: Clone without designs.json
- **WHEN** a teammate plans a designed Feature in a clone that has no `designs.json`
- **THEN** plan says the artboards cannot be opened, writes the `Design` lines from the index, and asks the error texts at the design checkpoint
