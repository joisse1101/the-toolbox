# lexicon-suggestions Specification

## Purpose

Lets the agent suggest renaming, deleting or editing a lexicon term without changing the lexicon itself: suggestions are stored per backlog, reported with their impact, and applied or dismissed by the user in the Lexicon tab.

## Requirements

### Requirement: Agent tool writes suggestions
The `jois-story-propose` skill SHALL write suggestions with its bundled script `suggest-lexicon.mjs`, run with Bash. The `jois-story-explore` skill SHALL NOT run it. The script SHALL take a backlog and a list of items `{ term, action, newName?, avoid?, avoidOldName?, definition?, notes?, partOf?, reason }` and SHALL append one `open` row per item to `lexicon-suggestions/<backlog>`, keeping every row already there. It SHALL write nothing unless every item is valid: the term exists (ignoring case); `action` is `rename`, `delete` or `edit`; a rename gives a `newName` that is not blank, differs from the term and is not the name of another term; a delete gives no `newName`; an edit gives no `newName` or `avoidOldName`, names at least one of `definition`, `avoid`, `notes` and `partOf`, changes each field it names from the term's value now, and leaves the lexicon within the term rules of `backlog-lexicon` once applied (so an `avoid` word may not be a term name); `reason` is not blank; no open suggestion for the same term and action exists; and the words in `avoid` are not names of terms other than the one being renamed. For a rename the old name SHALL be added to `Add to Avoid` unless the item sets `avoidOldName` to false. It SHALL NOT change `lexicons/`, `backlogs/`, `proposals/` or `reviews/`. The skill's instructions SHALL state that the user applies the suggestion in the Lexicon tab, that a delete is refused while the term has children, and that an edit replaces each field it names (`avoid` as a whole list).

#### Scenario: Rename suggested
- **WHEN** the script is run with term "Role", action `rename`, newName "Privilege"
- **THEN** one open row is appended with `Add to Avoid` "role", and `lexicons/` is unchanged

#### Scenario: Old name not avoided
- **WHEN** the item sets `avoidOldName` to false
- **THEN** `Add to Avoid` holds only the words given in `avoid`

#### Scenario: Unknown term
- **WHEN** an item names a term the lexicon does not have
- **THEN** the run is rejected naming the item and nothing is written

#### Scenario: New name taken
- **WHEN** a rename's `newName` is already another term
- **THEN** the run is rejected and nothing is written

#### Scenario: Duplicate open suggestion
- **WHEN** an open rename of "Role" is already in the file and the script is run with another rename of "Role"
- **THEN** the run is rejected and the file is unchanged

#### Scenario: Not in a read-only session
- **WHEN** a user explores a term change in `jois-story-explore`
- **THEN** the skill only discusses it and runs no writer

#### Scenario: Edit suggested
- **WHEN** the script is run with term "User", action `edit` and `avoid` ["customer", "account holder"]
- **THEN** one open row is appended holding the old and new Avoid list, and `lexicons/` is unchanged

#### Scenario: Edit that changes nothing
- **WHEN** an edit gives a `definition` equal to the term's definition now
- **THEN** the run is rejected naming the item and nothing is written

#### Scenario: Edit breaks a term rule
- **WHEN** an edit adds "dataset" to the Avoid list of "Table" and "Dataset" is a term
- **THEN** the run is rejected naming "dataset" and nothing is written

#### Scenario: Duplicate open edit
- **WHEN** an open edit of "User" exists and the script is run with another edit of "User"
- **THEN** the run is rejected and the file is unchanged

#### Scenario: Edit and rename together
- **WHEN** an open rename of "Role" exists and an edit of "Role" is suggested
- **THEN** both are written as open rows

### Requirement: Impact report
For every item the writer SHALL return the impact of the change on the lexicon as it is now: the terms whose `Part of` names the term (for a rename they follow the new name automatically; for a delete they block it), the other terms whose Definition or Notes contain the term's name as a whole word, the terms that list the new name or the old name in `Avoid`, and, for a rename, whether adding the old name to Avoid is allowed. The same impact SHALL be computed by one pure function shared with the Lexicon tab, so the agent's report and the screen agree.

#### Scenario: Definitions that use the old name
- **WHEN** "Role" is renamed and the definitions of "Data owner" and "Data manager" contain "role"
- **THEN** the report lists "Data owner" and "Data manager" as terms whose wording mentions the old name

#### Scenario: Delete blocked by children
- **WHEN** "Dataset" has the child "Dataset attribute" and a delete of "Dataset" is suggested
- **THEN** the report says the delete is blocked by "Dataset attribute"

### Requirement: Apply and dismiss in the Lexicon tab
The Lexicon tab SHALL list the open suggestions with the term, the action, the new name, the reason and the impact, each with Apply and Dismiss. Apply SHALL perform the same change as the tab's own rename or delete, using the same rules (`backlog-lexicon`), and for a rename SHALL also add the checked words of `Add to Avoid` to the renamed term's Avoid list, in the same save, so a word that names the term before the rename is accepted. Each word of `Add to Avoid` SHALL be a checkbox that is checked by default. The suggestion SHALL become `applied` only when the lexicon was changed; Dismiss SHALL set `dismissed` and change no term. A refused Apply SHALL leave the lexicon and the suggestion unchanged and show the reason. Statuses SHALL be saved automatically with the same retry behaviour as the other tabs.

#### Scenario: Rename applied with Avoid
- **WHEN** the user applies "Role" -> "Privilege" with "role" checked
- **THEN** the term is "Privilege", its children's `Part of` follow, "role" is in its Avoid list, and the suggestion is `applied`

#### Scenario: Avoid word unchecked
- **WHEN** the user clears "role" and applies
- **THEN** the term is renamed and "role" is not added to Avoid

#### Scenario: Delete refused
- **WHEN** the user applies a delete of "Dataset" while "Dataset attribute" is part of it
- **THEN** the lexicon is unchanged, the suggestion stays `open` and the message names "Dataset attribute"

#### Scenario: Dismiss
- **WHEN** the user dismisses a suggestion
- **THEN** it is `dismissed` and the lexicon is unchanged

### Requirement: Stale suggestions
A suggestion SHALL be stale, shown with the reason and with Apply disabled (Dismiss stays available), when its term no longer exists (ignoring case) or, for a rename, when `New name` is now the name of another term, or, for an edit, when a field it names no longer equals the old value stored in the suggestion (the term was changed after the suggestion was written). Opening a backlog SHALL NOT change statuses by itself.

#### Scenario: Term already deleted
- **WHEN** a suggestion names "Role" and the user deleted "Role" by hand
- **THEN** the suggestion shows "term no longer exists" and Apply is disabled

#### Scenario: Name taken since
- **WHEN** a rename to "Privilege" is open and the user added another term "Privilege"
- **THEN** the suggestion is stale and Apply is disabled

#### Scenario: Edited by hand since
- **WHEN** an edit of "User" changes the Avoid list from [customer] to [customer, member] and the user has since added "client" to the Avoid list
- **THEN** the suggestion is stale and Apply is disabled

### Requirement: Edit suggestions
An `edit` suggestion SHALL change one or more of a term's Definition, Avoid list, Notes and Part of. It SHALL replace each field it names as a whole (an Avoid list is replaced, not merged); `partOf` "" clears the parent and `avoid` [] clears the list. The Lexicon tab SHALL list it with the term, the reason and, for each changed field, a word-level difference between the old and the new value (removed words struck through, added words highlighted, as for story suggestions), showing an Avoid list as its words. It SHALL have Apply and Dismiss for the suggestion as a whole. Apply SHALL save the term with the new values under the same rules as editing the term by hand (`backlog-lexicon`), SHALL show a refusal and leave the lexicon and the suggestion unchanged, and SHALL set `applied` only when the lexicon was changed. The old values SHALL be those stored in the suggestion, and the view SHALL compare them with the term now (see "Stale suggestions"). The impact report for an edit SHALL list the fields it changes.

#### Scenario: Avoid list shown as a diff
- **WHEN** an edit changes the Avoid list of "User" from "customer; member" to "customer; account holder"
- **THEN** the tab shows "member" removed and "account holder" added, with the reason

#### Scenario: Apply
- **WHEN** the user applies the edit
- **THEN** the term has the new Avoid list, its name, definition, notes and position are unchanged, and the suggestion is `applied`

#### Scenario: Apply refused
- **WHEN** an edit's new Avoid list holds "dataset" and a term "Dataset" was added after the suggestion was written
- **THEN** Apply shows that "dataset" is a defined term, the lexicon is unchanged and the suggestion stays `open`

#### Scenario: Dismiss
- **WHEN** the user dismisses an edit
- **THEN** it is `dismissed` and the term is unchanged

#### Scenario: Unknown column kept
- **WHEN** the file has an extra column and the user applies an edit
- **THEN** the saved suggestions file still holds that column with its values

### Requirement: One suggestions file for the data folder
A data folder SHALL have at most one lexicon suggestions file, `lexicon-suggestions.csv` directly inside the data folder, holding the suggestions for its one lexicon (see `backlog-lexicon`). The portal SHALL reach it through its own route, not through a backlog's file kind. The columns, matched by header name ignoring case, SHALL be `Term`, `Action` (`rename`, `delete` or `edit`), `New name` (a rename only), `Add to Avoid` (`;`-separated words, a rename only), `Reason`, `Status` (`open`, `applied` or `dismissed`; anything else reads as `open`) and `Edit` (an `edit` row only: the fields it changes, each with its old and new value, as JSON). A row whose `Action` is not `rename`, `delete` or `edit` SHALL be kept in the file and not shown. A data folder without the file SHALL work without error, and the file SHALL be created when the first suggestion is written. An unknown column SHALL be kept unchanged when the file is saved. No reader SHALL read a `lexicon/lexicon-suggestions.csv` inside a backlog folder as suggestions; only the merge of `lexicon-merge` reads one.

#### Scenario: No file yet
- **WHEN** the data folder has no `lexicon-suggestions.csv`
- **THEN** the Lexicon tab shows no suggestions and no error

#### Scenario: Same suggestions in every backlog
- **WHEN** `suggest-lexicon.mjs` writes a rename of "Role" while working on `iam`, and the user opens the Lexicon tab of `reports`
- **THEN** the tab of `reports` shows the open rename, and the row is in `<data folder>/lexicon-suggestions.csv`

#### Scenario: Unknown column kept
- **WHEN** the file has an extra column and the user dismisses a suggestion
- **THEN** the saved file still holds that column with its values
