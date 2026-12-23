# report-comments Specification

## Purpose

Lets the user comment on the text of a report in the Document editor, hand all open comments to Claude in one go, and follow up on Claude's answers.

## Requirements

### Requirement: Comment on selected text
The Document editor SHALL let the user select text in the open report and save a comment on it. Selecting text SHALL offer a Comment action, which opens a box that shows the quoted text and its heading. A comment with no text SHALL NOT be saved.

#### Scenario: Save a comment
- **WHEN** the user selects a sentence, chooses Comment, types text and chooses Save comment
- **THEN** the sentence is highlighted with the comment's number, and the comment is listed as Open with its heading and quoted text

#### Scenario: Copy text without commenting
- **WHEN** the user selects text and copies it without choosing Comment
- **THEN** the selected text is copied and no comment box opens

#### Scenario: Cancel
- **WHEN** the user chooses Cancel in the comment box
- **THEN** the box closes and nothing is saved

#### Scenario: Placeholder in the selection
- **WHEN** the selected text holds `<LEAD>`
- **THEN** the saved quote holds `<LEAD>` as written in the report

### Requirement: Keep a comment being typed when the report changes
When the open report changes on disk while a comment box is open, the typed text SHALL be kept. If the selected text is no longer in the report, the box SHALL say so and Save SHALL stay off until the user selects text again.

#### Scenario: Selected text is gone
- **WHEN** a reload removes the selected sentence while the user is typing
- **THEN** the typed text stays, a message says that the selected text is no longer in the report, and Save comment is off

#### Scenario: Select again
- **WHEN** the user then selects other text
- **THEN** the box quotes the new text and Save comment is on

#### Scenario: Selected text is still there
- **WHEN** a reload changes another part of the report
- **THEN** the box stays open on the same text

### Requirement: Side panel of comments
The Document editor SHALL list the open report's comments beside it in number order, each with its status, heading, quoted text, text and replies. A comment SHALL keep its number. Resolved comments SHALL be hidden until the user chooses to show them. With no comment, the panel SHALL say how to add one.

#### Scenario: Choose a comment
- **WHEN** the user chooses a comment in the panel, or its highlight in the report
- **THEN** both are marked as current and the other one is brought into view

#### Scenario: Show resolved
- **WHEN** the report has resolved comments and the user chooses to show them
- **THEN** they are listed too, and the same control hides them again

### Requirement: Count the open comments
The report list and the open report's header SHALL show the number of open comments of each report.

#### Scenario: Two reports with comments
- **WHEN** one report has two open comments and one resolved comment, and another has none
- **THEN** the list shows 2 open comments for the first and 0 for the second

### Requirement: Edit and delete own text
The user SHALL be able to edit or delete their own comment while it is Open, and their own replies at any time. Claude's replies SHALL NOT be editable or deletable. Deleting SHALL ask for confirmation first.

#### Scenario: Edit an open comment
- **WHEN** the user edits an Open comment and saves it
- **THEN** the new text is shown and stored

#### Scenario: Comment no longer open
- **WHEN** a change to the text of an Addressed comment is requested
- **THEN** the server refuses it and the comment is unchanged

#### Scenario: Claude's reply
- **WHEN** a change to one of Claude's replies is requested
- **THEN** the server refuses it and the reply is unchanged

#### Scenario: Delete a comment
- **WHEN** the user chooses Delete on an Open comment and confirms
- **THEN** the comment and its replies are gone, and the other comments keep their numbers

### Requirement: Resolve, reopen and reply
The user SHALL be able to resolve an Open or Addressed comment, reopen an Addressed or Resolved one, and reply to any comment. A reply to an Addressed or Resolved comment SHALL reopen it, and the reply box SHALL say so. One action SHALL resolve all Addressed comments of the open report.

#### Scenario: Reply to an addressed comment
- **WHEN** the user saves a reply to an Addressed comment
- **THEN** the comment is Open again and holds the reply

#### Scenario: Resolve all addressed
- **WHEN** a report has three Addressed comments and one Open comment, and the user chooses Resolve all addressed
- **THEN** the three are Resolved and the Open one is unchanged

### Requirement: Store comments beside the reports
Comments SHALL be stored in `.doc-comments.json` directly in the linked folder. Each write SHALL read the file again and change only the comments it is about, so a change made by another program since the last read is kept.

#### Scenario: Restart
- **WHEN** the user saves a comment and restarts the viewer
- **THEN** the comment is shown again

#### Scenario: Another program wrote in between
- **WHEN** Claude's answer to comment 1 is written after the page last read the file, and the user then saves comment 2
- **THEN** the file holds both Claude's answer and comment 2

#### Scenario: Comment deleted meanwhile
- **WHEN** the user replies to a comment that is no longer in the file
- **THEN** the reply is not saved, a message says that the comment is gone, and the typed text stays

### Requirement: Keep the comments file out of git
Before it writes the comments file in a git repository, the viewer SHALL make sure that git ignores it, by adding a line to the linked folder's own `.gitignore` when needed. If that fails, the comment SHALL NOT be saved. If git already tracks the comments file, the page SHALL warn the user.

#### Scenario: First comment in a repository
- **WHEN** the linked folder lies in a git repository that does not ignore the file, and the user saves the first comment
- **THEN** the folder's `.gitignore` holds a line for `.doc-comments.json`, and its earlier lines are unchanged

#### Scenario: Already ignored
- **WHEN** git already ignores the file
- **THEN** no `.gitignore` is changed

#### Scenario: Not a repository
- **WHEN** the linked folder is in no git repository
- **THEN** no `.gitignore` is created

#### Scenario: File already tracked
- **WHEN** git already tracks `.doc-comments.json`
- **THEN** the comment is saved and a warning says that git tracks the file

### Requirement: Never overwrite an unreadable comments file
When `.doc-comments.json` cannot be read, is not valid or leads outside the linked folder, the report SHALL still show, and adding, changing and handing over comments SHALL be off. The server SHALL refuse every write to the file. The page SHALL offer Try again and Open folder.

#### Scenario: Broken file
- **WHEN** the comments file holds text that is not valid and the user opens a report
- **THEN** the report is shown, a message names the file, and no comment action is available

#### Scenario: Write to a broken file
- **WHEN** a request to add a comment arrives while the file is not valid
- **THEN** the server refuses it and the file has the same content as before

#### Scenario: File repaired
- **WHEN** the user repairs the file and chooses Try again
- **THEN** the comments are shown and commenting is on

### Requirement: Same-origin header on comment writes
The server SHALL refuse a request that changes a comment or opens the linked folder and does not carry the viewer's same-origin header.

#### Scenario: Request from another page
- **WHEN** a request to add a comment arrives without the header
- **THEN** the server answers 403 and no file is changed

### Requirement: Hand the open comments to Claude
The Document editor SHALL offer Hand to Claude while the open report has an open comment. It SHALL show the command `/jois-doc-comments <report name>`, without the `.md` ending, with a Copy action, and say to paste it into Claude Code started in the linked folder. The viewer SHALL NOT start Claude itself.

#### Scenario: Copy the command
- **WHEN** `week.md` has open comments and the user chooses Hand to Claude and then Copy
- **THEN** the clipboard holds `/jois-doc-comments week` and the dialog says it was copied

#### Scenario: Nothing to hand over
- **WHEN** the open report has no open comment
- **THEN** Hand to Claude is off and gives the reason

#### Scenario: Clipboard refused
- **WHEN** the browser refuses access to the clipboard
- **THEN** the dialog says so and the command can be selected and copied by hand

### Requirement: Show Claude's answers
While the page is visible, the Document editor SHALL show a change to the comments file within 5 seconds. It SHALL show Claude's reply with the text before and after its edit, and SHALL show a question from Claude as a question. A notice SHALL say how many comments Claude addressed and how many are now addressed, open and resolved.

#### Scenario: Claude addressed comments
- **WHEN** Claude's answers to three comments are written while the page is open
- **THEN** the three show as Addressed with the reply and the changed words, and the notice counts three

#### Scenario: Claude asks
- **WHEN** Claude could not handle a comment and wrote a question
- **THEN** the comment stays Open and shows the question, with a hint to reply and hand over again

#### Scenario: Typing while answers arrive
- **WHEN** answers arrive while the user is typing a reply
- **THEN** the typed text stays

### Requirement: Follow the commented text
The highlight SHALL follow the commented text when other parts of the report change, and SHALL move to Claude's new text after an edit. A repeated text SHALL be told apart by its heading and the words around it. When the text cannot be found, the comment SHALL say that it lost its place, and SHALL NOT be tied to other text.

#### Scenario: Text moves down
- **WHEN** paragraphs are added above the commented sentence
- **THEN** the same sentence is still highlighted

#### Scenario: Same words elsewhere
- **WHEN** a table has "Completed" in two rows, the user commented on the second, and the first row is deleted
- **THEN** the remaining commented "Completed" is highlighted

#### Scenario: Only a look-alike is left
- **WHEN** the commented "Completed" is deleted and the word remains under another heading with other words around it
- **THEN** the comment says that it lost its place, and the other word is not highlighted

#### Scenario: After Claude's edit
- **WHEN** Claude replaced the commented sentence and recorded the new one
- **THEN** the new sentence is highlighted with the comment's number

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
