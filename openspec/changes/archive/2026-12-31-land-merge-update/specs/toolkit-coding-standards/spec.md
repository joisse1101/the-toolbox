# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: A push needs the word except an unchanged restack`
- TO: `### Requirement: A push needs the word except an unchanged update by land`

## MODIFIED Requirements

### Requirement: A push needs the word except an unchanged update by land
The `jois-git-commit-hygiene` rule SHALL keep requiring the user's confirmation word for every push, in every flow, with one exception: `/jois-git:land` MAY push without the word only when its check shows the request's own changes unchanged and the push is not a force-push. The rule SHALL name only that command and SHALL NOT restate the command's other conditions.

#### Scenario: Unchanged restack pushed
- **WHEN** `/jois-git:land` has merged the default branch into a request's branch and the request's own changes are unchanged
- **THEN** it MAY push with a plain `git push` without a confirmation word

#### Scenario: Changed restack still needs the word
- **WHEN** the check shows that the request's own changes differ
- **THEN** the push SHALL wait for the user's confirmation word

#### Scenario: No other push shares the exception
- **WHEN** any other command, or a direct request, is about to push
- **THEN** Claude SHALL name a confirmation word and end its turn before pushing
