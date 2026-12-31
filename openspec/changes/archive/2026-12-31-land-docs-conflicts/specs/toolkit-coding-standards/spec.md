# Spec Delta

## ADDED Requirements

### Requirement: The push exception covers a resolved docs conflict
The `jois-git-commit-hygiene` rule SHALL let `/jois-git:land` push without the word also when it resolved a conflict in docs pages only and the request's own changes in every other file are unchanged. The rule SHALL say that a conflict in any other file needs the word.

#### Scenario: Docs conflict resolved
- **WHEN** `/jois-git:land` resolved a conflict in a wiki page and nothing else of the request changed
- **THEN** it MAY push with a plain `git push` without a confirmation word

#### Scenario: Code conflict resolved
- **WHEN** a conflict touched a file that is not a docs page
- **THEN** the push SHALL wait for the user's confirmation word
