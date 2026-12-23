# Spec Delta

## MODIFIED Requirements

### Requirement: Triage removes restored files when no work is left
When triage restored a slice, it SHALL remove the working files again, backing them up first, and move the slice back to `slices/archived/<slice>/`, once no entry of `review-comments.md` is `open` or `proposed` and no reply waits for the confirmation word. Otherwise it SHALL keep them and say the next archive removes them.

#### Scenario: Only questions
- **WHEN** the new comments are all questions
- **THEN** the slice folder is reduced again after the replies and is back in `slices/archived/`, and git shows no change in the slice's two folders

#### Scenario: A bug to fix
- **WHEN** an entry is `open`
- **THEN** the files stay for apply's fix mode
