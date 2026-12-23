# report-reader Specification

## Purpose

Lets the user link a folder of Markdown reports and read each one, rendered, safe and up to date, without the viewer ever changing a report.

## Requirements

### Requirement: Link one folder
The Document editor SHALL let the user link one existing folder by its absolute path, and SHALL remember it on this computer across restarts. With no folder linked, it SHALL show an empty state that asks for the path. Linking another folder SHALL replace the earlier one.

#### Scenario: First use
- **WHEN** the user opens `/docs-editor` and no folder is linked
- **THEN** an empty state asks for a folder path and offers Link folder

#### Scenario: Folder linked
- **WHEN** the user enters the path of a readable folder and chooses Link folder
- **THEN** the folder's reports are listed, and they are still listed after the viewer restarts

#### Scenario: Cancel a change of folder
- **WHEN** the user chooses Change folder and then Cancel
- **THEN** the earlier folder stays linked

### Requirement: Refuse an unusable folder
The server SHALL refuse a path that is not absolute, does not exist, cannot be read or is a file. It SHALL also refuse a drive root, a system folder, the home folder itself and a folder inside the viewer's repository. A refusal SHALL keep the earlier link and show the reason beside the path field.

#### Scenario: Missing folder
- **WHEN** the user links a path that does not exist
- **THEN** the message says that the folder cannot be opened and to check that the path exists and can be read, and the typed path is kept

#### Scenario: Drive root
- **WHEN** the user links `C:\`
- **THEN** the link is refused with the reason, and nothing is saved

#### Scenario: Linked folder goes away
- **WHEN** a linked folder is deleted or renamed and the user opens the Document editor
- **THEN** the same message is shown with the linked path, and the user can link another folder

### Requirement: List the folder's reports
The Document editor SHALL list the files with the extension `.md`, in any letter case, that lie directly in the linked folder, sorted by name. It SHALL NOT list files in subfolders. A Refresh action SHALL read the list again.

#### Scenario: Mixed content
- **WHEN** the folder holds `a.md`, `B.MD`, `notes.txt` and `archive/old.md`
- **THEN** only `a.md` and `B.MD` are listed

#### Scenario: No reports
- **WHEN** the linked folder holds no Markdown file
- **THEN** an empty state says so, names the folder and offers Change folder and Refresh

### Requirement: Reach only the linked folder's reports
The server SHALL return only the content of a report that it would list. It SHALL refuse a name with a path separator, the name `..`, and a link whose target lies outside the linked folder.

#### Scenario: Path in the name
- **WHEN** a request asks for the report `..\secret.md`
- **THEN** the server refuses it and returns no file content

#### Scenario: Dots inside a file name
- **WHEN** the folder holds `q3..final.md`
- **THEN** it is listed and can be opened

#### Scenario: Link to the outside
- **WHEN** `report.md` in the folder is a symbolic link to a file outside the folder
- **THEN** the server refuses it and returns no file content

### Requirement: Never change the linked folder
Linking a folder, listing it, and reading or reloading a report SHALL NOT create, change or delete any file in the linked folder. The viewer SHALL NOT change a report in any case. The only files it may write there are `.doc-comments.json` and `.gitignore`, and only when the user saves a change to a comment.

#### Scenario: Read a report
- **WHEN** the user links a folder, opens each report and chooses Refresh
- **THEN** every file in the folder has the same content as before, and no file was added

#### Scenario: Save a comment
- **WHEN** the user saves a comment on a report
- **THEN** every report in the folder has the same content as before, and only `.doc-comments.json` and `.gitignore` may be new or changed

### Requirement: Same-origin header on linking
The server SHALL refuse a request to link a folder that does not carry the viewer's same-origin header.

#### Scenario: Request from another page
- **WHEN** a request to link a folder arrives without the header
- **THEN** the server answers 403 and the link is unchanged

### Requirement: Show a report as rendered Markdown
The Document editor SHALL show the chosen report as rendered Markdown, including headings, nested lists, tables, task lists, links and code. The address SHALL name the open report, so a reload shows it again. With no report named, the first in the list SHALL open.

#### Scenario: Open a report
- **WHEN** the user chooses a report in the list
- **THEN** it is shown rendered, it is marked as current in the list, and a reload shows the same report

#### Scenario: Report in the address is gone
- **WHEN** the address names a report that is not in the folder
- **THEN** a message says that the report is no longer in the folder, and the list stays usable

### Requirement: Outline of the open report
The Document editor SHALL list the open report's headings in order, indented by level, and choosing one SHALL bring that heading into view. A single top-level heading that opens the report is its title and SHALL be left out.

#### Scenario: Choose a heading
- **WHEN** the user chooses "Budget" in the outline
- **THEN** the Budget heading of the report is in view

#### Scenario: Same heading twice
- **WHEN** a report has two headings named "Notes" and the user chooses the second one in the outline
- **THEN** the second Notes heading is in view

### Requirement: HTML in a report is shown as text
HTML inside a report SHALL be shown as plain text and SHALL NOT be run or added to the page as elements. A link whose address could run code SHALL NOT be active.

#### Scenario: Script in a report
- **WHEN** a report contains `<script>alert(1)</script>`
- **THEN** that text is shown and no script runs

#### Scenario: Unsafe link
- **WHEN** a report contains `[open](javascript:alert(1))`
- **THEN** choosing the link runs nothing

### Requirement: Images are named, not loaded
The Document editor SHALL show an image in a report as its description and address in text, and SHALL NOT load it.

#### Scenario: Remote image
- **WHEN** a report contains an image with a web address
- **THEN** its description and address are shown, and the browser sends no request to that address

### Requirement: Placeholders are visible and highlighted
The Document editor SHALL show and highlight each `[TBC]` and each named placeholder: a capital letter followed by capitals, digits, `_` or `-`, inside angle brackets. A filled placeholder MAY show its private value instead, highlighted in another way. Text inside code, and `[TBC]` used as the text of a link, SHALL NOT count as a placeholder.

#### Scenario: Named placeholder in a sentence
- **WHEN** a report contains `<DEV1> finished the import`
- **THEN** `<DEV1>` is shown and highlighted, and the rest of the sentence is shown as normal text

#### Scenario: Named placeholder alone on a line
- **WHEN** a line holds only `<LEAD>` and the next line holds `**Summary**`
- **THEN** `<LEAD>` is highlighted and Summary is shown in bold

#### Scenario: Placeholder in code
- **WHEN** a report contains `[TBC]` inside a code block
- **THEN** it is shown as code without a highlight

### Requirement: Reload a report that changed on disk
While the page is visible, the Document editor SHALL show a change to the open report's file within 5 seconds, without an action by the user and without moving to another report. When the page becomes visible again, it SHALL also read the list again.

#### Scenario: Claude edits the open report
- **WHEN** the file of the open report is saved with new text
- **THEN** the new text is shown within 5 seconds

#### Scenario: Read fails for a moment
- **WHEN** a reload cannot read the file
- **THEN** the last shown text stays, with a message that it could not be reloaded, and the next successful read removes the message

### Requirement: Settings show the linked folder
The Document editor SHALL have a Documents tab and a Settings tab. Settings SHALL show the linked folder's whole path and its number of reports, and offer Change folder.

#### Scenario: Open Settings
- **WHEN** a folder with 6 reports is linked and the user opens Settings
- **THEN** the whole path, "6 Markdown files" and Change folder are shown
