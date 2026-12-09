# Spec Delta

## ADDED Requirements

### Requirement: A push needs the word except an unchanged restack
The `jois-git-commit-hygiene` rule SHALL keep requiring the user's confirmation word for every push, in every flow, with one exception: `/jois-git:land` MAY push a restacked branch without the word only when `git range-diff` shows every commit unchanged and the push uses `--force-with-lease` with the expected old head. The rule SHALL name only that command and SHALL NOT restate the command's other conditions.

#### Scenario: Unchanged restack pushed
- **WHEN** `/jois-git:land` has rebased a branch and the range-diff shows every commit as `=`
- **THEN** it MAY push with `--force-with-lease` and the old head without a confirmation word

#### Scenario: Changed restack still needs the word
- **WHEN** the range-diff shows a changed commit
- **THEN** the push SHALL wait for the user's confirmation word

#### Scenario: No other push shares the exception
- **WHEN** any other command, or a direct request, is about to push
- **THEN** Claude SHALL name a confirmation word and end its turn before pushing
