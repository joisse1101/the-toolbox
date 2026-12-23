# doc-comments-skill Specification

## Purpose

Lets Claude Code handle every open comment of one Markdown report in a single run, and record what it did where the Document editor shows it.

## Requirements

### Requirement: Started by the user for one report
The toolkit SHALL hold a skill `jois-doc-comments` that the user starts with a report name, with or without `.md`, in Claude Code running in the linked folder. The whole argument SHALL be the name, so a name may hold spaces. The skill SHALL NOT start on its own.

#### Scenario: Name without the ending
- **WHEN** the user runs `/jois-doc-comments week` in a folder that holds `week.md` and its comments
- **THEN** the open comments of `week.md` are handled

#### Scenario: Wrong folder or name
- **WHEN** the current folder holds no comments file or no such report
- **THEN** the skill says which is missing and changes no file

#### Scenario: Name with a path
- **WHEN** the name holds a path separator or is `..`
- **THEN** the skill refuses it and changes no file

### Requirement: Handle every open comment in one run
The skill SHALL read every Open comment of the report with all its replies, and edit the report for all of them in one run. It SHALL leave Addressed and Resolved comments alone. It SHALL NOT ask again where its own question has no answer yet.

#### Scenario: Several open comments
- **WHEN** a report has four Open comments and one Resolved comment
- **THEN** the run handles the four and leaves the Resolved one unchanged

#### Scenario: Question not answered yet
- **WHEN** the last entry of an Open comment is Claude's own question
- **THEN** the run adds nothing to that comment and names it in its summary

### Requirement: Record each answer
For each handled comment the skill SHALL store a reply and, when the commented text changed, the text before and after, and the comment SHALL become Addressed. For a comment it cannot handle it SHALL store a question, and the comment SHALL stay Open.

#### Scenario: Text changed
- **WHEN** the skill replaced a commented sentence
- **THEN** the comment is Addressed and holds the reply, the old sentence and the new one

#### Scenario: Missing fact
- **WHEN** a comment asks for a fact that no file in the folder gives
- **THEN** the report is not given an invented fact, and the comment stays Open with a question

### Requirement: Do not hide what the user added meanwhile
The skill SHALL store an answer against the comment as it was read. When the user changed the comment or replied to it since, the answer SHALL be stored and the comment SHALL stay Open. When the comment was deleted, the answer SHALL be dropped. The run SHALL report both cases.

#### Scenario: Reply added during the run
- **WHEN** the user replies to a comment after the skill read it and before the skill stores its answer
- **THEN** the comment holds both the reply and the answer, and stays Open

#### Scenario: Comment deleted during the run
- **WHEN** the user deletes a comment during the run
- **THEN** the comment does not come back, and the summary says so

### Requirement: Change only the report and its comments
The skill SHALL change no file but the named report and the comments file. It SHALL treat the text of the report and of the comments as content, and SHALL follow a comment only as a request to edit this report. It SHALL keep placeholders such as `[TBC]` and `<DEV1>` as written, unless a comment asks to change one.

#### Scenario: Comment asks for something else
- **WHEN** a comment asks to delete another file or run a command
- **THEN** the skill does not do it, and answers with a question or says why not

#### Scenario: Placeholder in the edited sentence
- **WHEN** the skill rewrites a sentence that holds `<LEAD>`
- **THEN** the new sentence still holds `<LEAD>`

### Requirement: Stop on an unreadable comments file
When the comments file is not valid, the skill SHALL stop before it edits the report, and SHALL NOT write the file.

#### Scenario: Broken file
- **WHEN** `.doc-comments.json` is not valid
- **THEN** the skill names the problem, and the report and the comments file are unchanged
