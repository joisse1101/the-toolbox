# Spec Delta

## ADDED Requirements

### Requirement: Refuse a text that holds a private value
The Document editor SHALL NOT save a comment, a reply or an edit of either whose text holds a private value saved for a listed report of the linked folder. The value SHALL be matched as a whole word, without regard to upper and lower case. The message SHALL name the placeholder, and SHALL offer to write the placeholder in place of the value. The refused text SHALL NOT be sent to the server.

#### Scenario: Comment with a value
- **WHEN** `<LEAD>` has the value `carol` and the user saves the comment "Ask carol about this"
- **THEN** nothing is saved or sent, and the message says that the comment holds the value for `<LEAD>`

#### Scenario: Replace
- **WHEN** the user then chooses Replace with `<LEAD>`
- **THEN** the text reads "Ask <LEAD> about this" and can be saved

#### Scenario: Reply and edit
- **WHEN** the user saves a reply, or an edit of a comment or reply, that holds a saved value
- **THEN** it is refused in the same way and the typed text stays

#### Scenario: Part of a longer word
- **WHEN** a saved value is `5` and the comment says "Finish by 15 May"
- **THEN** the comment is saved

#### Scenario: Other letter case
- **WHEN** a saved value is `carol` and the comment says "Carol agreed"
- **THEN** the comment is refused

#### Scenario: Value of another report
- **WHEN** a comment on one report holds a value saved for another listed report
- **THEN** it is refused, and the message names that report and its placeholder
