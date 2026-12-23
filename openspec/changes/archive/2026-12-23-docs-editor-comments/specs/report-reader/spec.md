# Spec Delta

## MODIFIED Requirements

### Requirement: Never change the linked folder
Linking a folder, listing it, and reading or reloading a report SHALL NOT create, change or delete any file in the linked folder. The viewer SHALL NOT change a report in any case. The only files it may write there are `.doc-comments.json` and `.gitignore`, and only when the user saves a change to a comment.

#### Scenario: Read a report
- **WHEN** the user links a folder, opens each report and chooses Refresh
- **THEN** every file in the folder has the same content as before, and no file was added

#### Scenario: Save a comment
- **WHEN** the user saves a comment on a report
- **THEN** every report in the folder has the same content as before, and only `.doc-comments.json` and `.gitignore` may be new or changed
