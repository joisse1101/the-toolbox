# Spec Delta

## ADDED Requirements

### Requirement: Design saves the user's decisions
Design SHALL add each decision, correction and deferral of the user, from chat or from a canvas comment, to `.scratch/plan/<backlog>/<scope>/notes.md` in the turn it receives it, in the format plan uses. It SHALL also save the rules the designer chose that the user accepted by going to review, marked as the designer's choice. The file SHALL hold no artifact link.

#### Scenario: Correction at the checkpoint
- **WHEN** the user says that search runs only on Enter
- **THEN** the notes hold that decision before the designer is resumed

#### Scenario: Accepted assumption
- **WHEN** the designer chose a page size of 20 and the user says "go to review" without changing it
- **THEN** the notes hold the page size, marked as the designer's choice

#### Scenario: Nothing decided
- **WHEN** a run ends with no decision, correction or accepted rule
- **THEN** design writes no notes file and the closing reply names none

## MODIFIED Requirements

### Requirement: Design prints the plan command at the end
A finished run SHALL end its final reply with a handoff: the path of the notes file, when there is one, then the advice to start a new session in the same folder, then one last line with the exact plan command, `/jois-story-plan` with the real backlog and scope. It SHALL NOT start plan itself, and SHALL NOT print the handoff at an early stop.

#### Scenario: Design finished
- **WHEN** the canvas is published, the pointer read back and the review done
- **THEN** the last line of the reply is the `/jois-story-plan` command with the backlog and scope, and the lines before it name the notes file and say to run the command in a new session

#### Scenario: Early stop
- **WHEN** the loop stopped on a failed read
- **THEN** the reply holds no handoff
