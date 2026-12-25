# Spec Delta

## MODIFIED Requirements

### Requirement: Commits never rewrite pushed history
Claude SHALL NOT amend, rebase, reset or otherwise rewrite a commit that a remote branch already holds, because undoing it would need a force-push. A commit that no remote branch holds MAY be rewritten. The rule SHALL say that `/jois-git:update-pr` MAY rebase the branch of its own PR locally, and that the push of it still needs the user's confirmation word.

#### Scenario: Amend a local commit
- **WHEN** the last commit is on no remote branch and Claude wants to correct its message
- **THEN** Claude MAY amend it

#### Scenario: Amend a pushed commit
- **WHEN** `git branch -r --contains <commit>` lists a branch
- **THEN** Claude SHALL NOT amend or rebase that commit, and SHALL make a new commit instead

#### Scenario: Update-pr rebases an open PR
- **WHEN** `/jois-git:update-pr` finds that the default branch moved
- **THEN** it MAY rebase the PR's branch locally, and SHALL push it only after the word
