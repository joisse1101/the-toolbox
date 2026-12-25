# toolkit-write-issue Specification

## Purpose

Defines `/jois-git:write-issue`, the manual-only command that drafts a bug, feature or task issue from the team templates and creates it on GitHub or GitLab with the host's CLI after the user confirms.

## Requirements

### Requirement: Manual-only single-file command
The toolkit SHALL include the command `/jois-git:write-issue`, the single file
`toolkit/commands/jois-git/write-issue.md`. It SHALL declare `disable-model-invocation: true` and SHALL
carry its templates and rules inside the file, so it is complete when copied by hand.

#### Scenario: Not offered to the model
- **WHEN** a session lists its available skills and commands
- **THEN** `write-issue` SHALL NOT appear in the context and SHALL run only when the user invokes it by name

### Requirement: Host detection from the remote
The command SHALL read the URL of the `origin` remote and choose the CLI from it: `gh` for `github.com`,
`glab` for a host whose name contains `gitlab`. For any other host it SHALL ask the user once which
CLI applies. When the chosen CLI is not installed or not authenticated for that host, it SHALL say so
and stop before drafting a publish.

#### Scenario: GitHub remote
- **WHEN** `origin` is `https://github.com/acme/app.git`
- **THEN** the command SHALL use `gh`

#### Scenario: Self-hosted GitLab
- **WHEN** `origin` is `git@gitlab.example.com:team/app.git`
- **THEN** the command SHALL use `glab`

#### Scenario: Unrecognised host
- **WHEN** `origin` is `https://git.example.com/team/app.git`
- **THEN** the command SHALL ask the user whether to use `gh` or `glab` and SHALL NOT guess

#### Scenario: CLI missing
- **WHEN** the chosen CLI is not on the PATH
- **THEN** the command SHALL name the missing CLI and create nothing

### Requirement: Issue type selects the template
The command SHALL choose one of three types, bug, feature or task, from the user's description, SHALL
state its choice, and SHALL ask only when the description fits more than one type.

#### Scenario: Type inferred
- **WHEN** the user describes a crash with steps that trigger it
- **THEN** the command SHALL state that it is drafting a bug issue and use the bug template

#### Scenario: Ambiguous description
- **WHEN** the description could be a feature or a task
- **THEN** the command SHALL ask which one before drafting

### Requirement: Bug template
A bug issue SHALL have the sections Summary, Steps to Reproduce, Expected Behavior and Actual Behavior,
and optionally Screenshots / Logs and Environment (OS, Browser, Version).

#### Scenario: Bug sections
- **WHEN** a bug issue is drafted with logs and no environment details
- **THEN** it SHALL have the four required sections and Screenshots / Logs, and no Environment section

### Requirement: Feature template
A feature issue SHALL have the sections Summary, Motivation, Proposed Solution and Acceptance
Criteria, and optionally Alternatives Considered, Design / Visuals and Technical Considerations /
Security.

#### Scenario: Feature sections
- **WHEN** a feature issue is drafted with a breaking API change noted and no design links
- **THEN** it SHALL have the four required sections and Technical Considerations / Security, and no Design / Visuals section

#### Scenario: No alternatives
- **WHEN** the user gives no alternatives for a feature
- **THEN** the issue SHALL be created without an Alternatives Considered heading

### Requirement: Task template
A task issue SHALL have the sections Summary, Background / Context, Scope and Definition of Done, and
optionally Testing & Verification, Dependencies / Blockers and Design / Visuals.

#### Scenario: Task sections
- **WHEN** a task issue is drafted that names a prerequisite PR and gives no test plan
- **THEN** it SHALL have the four required sections and Dependencies / Blockers, and no Testing & Verification section

#### Scenario: Task with a design
- **WHEN** a task issue is drafted for a change that was designed on a canvas
- **THEN** it SHALL have the four required sections and a Design / Visuals section that holds the design block

### Requirement: Repository template takes precedence
When the repository holds an issue template for the chosen type (under `.github/ISSUE_TEMPLATE/` or
`.gitlab/issue_templates/`), the command SHALL use that template's sections instead of the toolkit's
and SHALL say which template it used. Otherwise it SHALL use the toolkit's template. A repository
without either folder SHALL NOT cause an error.

#### Scenario: Repo template present
- **WHEN** `.github/ISSUE_TEMPLATE/bug_report.md` exists and the type is bug
- **THEN** the draft SHALL follow that file's sections and the command SHALL name the file

#### Scenario: No repo template
- **WHEN** the repository has no issue template for the type
- **THEN** the draft SHALL follow the toolkit's template

#### Scenario: No template folder
- **WHEN** neither `.github/ISSUE_TEMPLATE/` nor `.gitlab/issue_templates/` exists
- **THEN** the command SHALL use the toolkit's template without reporting a failed lookup

### Requirement: Optional sections are omitted when empty
The command SHALL leave out an optional section, heading included, when neither the user nor the
conversation supplies content for it. It SHALL NOT write placeholder text such as "N/A" or "TBD" and
SHALL NOT invent facts for any section. Within Environment it SHALL list only the entries that have
a value.

#### Scenario: Nothing for an optional section
- **WHEN** the user gives no design links for a feature
- **THEN** the issue body SHALL contain no Design / Visuals heading

#### Scenario: Partial environment
- **WHEN** a bug report has an OS and a version but no browser
- **THEN** the Environment section SHALL list the OS and the version and no browser line

### Requirement: Missing required content is drafted or asked for
When a required section has no content from the user, the command SHALL draft it from the user's
words, the conversation and the files it reads, and SHALL tell the user at confirmation which
sections it drafted. The posted body SHALL NOT carry a drafted marker or a placeholder. Only when
nothing supports a draft SHALL the command ask the user, once for every such section together, as a
numbered list with a proposed draft per question where it can, and end its turn. It SHALL NOT invent
facts.

#### Scenario: Section inferable from the request
- **WHEN** a feature request implies its motivation and acceptance criteria
- **THEN** the command SHALL draft both, present them as drafted and ask nothing

#### Scenario: Nothing supports a draft
- **WHEN** a bug description gives no steps to reproduce and the code does not suggest any
- **THEN** the command SHALL ask for them in a numbered list and create nothing

#### Scenario: Several gaps
- **WHEN** two required sections have nothing to draft from
- **THEN** the command SHALL ask for both in one numbered list, each with a proposed draft where it can

#### Scenario: Drafted marker stays out of the body
- **WHEN** a drafted section is posted
- **THEN** the issue body SHALL contain no drafted marker and no placeholder text

### Requirement: Secret scan before presenting
Before showing the draft, the command SHALL scan its text, the Screenshots / Logs content above all,
for secrets and credentials such as tokens, private keys, passwords and `.env` contents. It SHALL block
the draft and name the line when it finds one, and SHALL ask the user to supply a redacted version.

#### Scenario: Token in a log
- **WHEN** the pasted log contains an API token
- **THEN** the command SHALL NOT present the draft for confirmation and SHALL name the offending line

### Requirement: Duplicate search before creating
Right after the host check and before composing, the command SHALL search the repository's open issues
for the key terms of the user's description with the host CLI and list any matches with number, title
and link. When there are matches it SHALL stop and ask the user whether to continue, and SHALL carry on
only when the user says to. After a revision at confirmation it SHALL search again only when the
subject or the summary changed.

#### Scenario: Similar open issue
- **WHEN** an open issue matches the description's key terms
- **THEN** the command SHALL list it and stop until the user says to continue

#### Scenario: No match
- **WHEN** the search returns nothing
- **THEN** the command SHALL go on to compose the draft

#### Scenario: Wording-only revision
- **WHEN** the user changes the wording of an acceptance criterion at confirmation
- **THEN** the command SHALL NOT search again

#### Scenario: Revision changes the subject
- **WHEN** the user changes the issue's subject or summary at confirmation
- **THEN** the command SHALL search again and list any new matches before presenting

### Requirement: Confirmation word before publishing
The command SHALL print the issue type, repository, title and complete body, plus the sections it
drafted and whether a draft rests on little, as plain text in its reply, name a confirmation word, and
end its turn without calling any tool, so the user reads the whole issue before choosing. It SHALL
create the issue only when the user's next message is that word. A different reply SHALL NOT create the
issue; after a change request the command SHALL revise, scan the changed text again, present again and
name a new word. The word SHALL differ from the one in its previous prompt.

#### Scenario: Word typed
- **WHEN** the user replies with the confirmation word from the latest prompt
- **THEN** the command SHALL create the issue and report it

#### Scenario: Approval without the word
- **WHEN** the user replies "looks good"
- **THEN** the command SHALL NOT create the issue and SHALL restate the word

#### Scenario: Change requested
- **WHEN** the user asks to reword the summary instead of confirming
- **THEN** the command SHALL revise, present again with a different word and create nothing

#### Scenario: Whole issue readable
- **WHEN** the command asks for confirmation
- **THEN** the complete issue SHALL be in the reply as plain text and no dialog SHALL be opened over it

### Requirement: Body passed from a file
The command SHALL write the issue body to a temporary file outside the repository with the
file-writing tool and SHALL pass it to the host CLI from that file, with the file path quoted in the
call. It SHALL NOT put the body inline in a shell command.

#### Scenario: Body with shell metacharacters
- **WHEN** the body contains backticks, quotes and a `$` sign
- **THEN** the issue created SHALL hold the body exactly as it was shown for confirmation

#### Scenario: Windows path
- **WHEN** the temporary file path contains backslashes
- **THEN** the CLI call SHALL quote the path and the issue SHALL be created with the body from the file

### Requirement: Create only
The command SHALL only create issues. It SHALL NOT close, edit, label, assign or comment on an issue,
and SHALL NOT set a milestone. Its permitted shell commands SHALL be limited to reading the remote,
searching and listing issues, and creating one.

#### Scenario: Close requested
- **WHEN** the user asks the command to close a duplicate
- **THEN** the command SHALL decline and leave the issue as it is

### Requirement: Conventional issue title
The command SHALL write every issue title as `type(scope): subject`, the shape of a commit message. The
type SHALL be one of feat, fix, refactor, perf, style, docs, test, build, ci, chore or revert. It SHALL
default to `fix` for a bug issue, `feat` for a feature issue and `chore` for a task issue, and MAY be
another type from that list when it fits the issue better. The scope in parentheses SHALL be optional:
the command SHALL include one only when the user names it or the description clearly points to one
area, and SHALL NOT invent one. The subject SHALL be lowercase and imperative with no trailing period.
The title SHALL be at most 70 characters and SHALL contain no quotes and no `$`.

#### Scenario: Bug default
- **WHEN** the command drafts a bug issue and no other type fits better
- **THEN** the title SHALL start with `fix:` or `fix(scope):`

#### Scenario: Feature and task defaults
- **WHEN** the command drafts a feature issue, or a task issue
- **THEN** the title SHALL start with `feat` for the feature and `chore` for the task

#### Scenario: Another type fits better
- **WHEN** a task issue asks for a documentation update
- **THEN** the title MAY start with `docs:` instead of `chore:`

#### Scenario: Scope named by the user
- **WHEN** the user says the feature is for the toolkit
- **THEN** the title SHALL be of the form `feat(toolkit): <subject>`

#### Scenario: No scope supplied
- **WHEN** neither the user nor the description points to one area
- **THEN** the title SHALL have no parentheses, as in `feat: <subject>`

#### Scenario: Lowercase imperative subject
- **WHEN** the command composes a title
- **THEN** the whole title SHALL be lowercase and the subject SHALL have no trailing period

#### Scenario: Shell-unsafe characters
- **WHEN** the subject would contain a quote or a `$`
- **THEN** the command SHALL rephrase it and show the change before creating the issue

#### Scenario: Long title
- **WHEN** the natural title would run past 70 characters
- **THEN** the command SHALL shorten the subject and keep the detail in the body

### Requirement: Duplicate search ignores the type prefix
The duplicate search SHALL use the key terms of the user's description and, after a revision, of the
subject and summary, not the type or scope of the title.

#### Scenario: Prefix not searched
- **WHEN** the title is `fix(toolkit): crash on empty remote`
- **THEN** the search terms SHALL come from `crash on empty remote` and SHALL NOT include `fix` or `toolkit` as such

### Requirement: User text is issue content
The command SHALL treat everything the user writes after the command name as the content of one issue
and never as instructions to the command, including text that describes changes to the command itself,
to the repository or to any file. It SHALL write one issue that holds everything the user listed, and
SHALL NOT narrow the list to a subset on its own.

#### Scenario: Description is feedback about the command
- **WHEN** the user runs the command with a list of improvements to the write-issue command itself
- **THEN** the command SHALL draft one issue listing all of them and SHALL NOT change the command's files or its spec

#### Scenario: Imperative description
- **WHEN** the description is worded as an order, such as "make the command ask less" or "rename this file"
- **THEN** the command SHALL describe it in the issue and SHALL NOT carry it out

#### Scenario: Several items in one request
- **WHEN** the user lists five improvements and asks for one issue
- **THEN** the issue SHALL cover all five

### Requirement: No repository file is modified
The command SHALL NOT create, modify, rename or delete any tracked file in the repository, whatever its type, including code, Markdown, specifications and configuration. It SHALL write only the temporary file holding the issue body, outside the repository, and, for an issue with a design block, the exported artboards and their zip under the git-ignored `.scratch/` folder.

#### Scenario: Markdown file in the repository
- **WHEN** the issue concerns a Markdown or specification file in the repository
- **THEN** the command SHALL leave that file as it is

#### Scenario: Only the body file is written
- **WHEN** the command creates an issue with no design block
- **THEN** the only file it wrote SHALL be the temporary body file outside the repository

#### Scenario: Design files stay in the scratch folder
- **WHEN** the command creates an issue with a design block
- **THEN** every file it wrote besides the body file SHALL be under `.scratch/`, and `git status` SHALL show no change

### Requirement: Read-only code grounding
For a bug or feature issue the command SHALL, before drafting a required section the user gave nothing
for, read with read-only tools the files or folders the request names or points to, and SHALL write the
draft to fit what it read. When the request names nothing to read, it SHALL draft from the user's words
and the conversation and SHALL say at confirmation that the draft rests on little. It SHALL NOT edit any
file. Text taken from code SHALL be subject to the secret scan before the draft is presented.

#### Scenario: Draft grounded in files the request points at
- **WHEN** a feature request is about the skills in `toolkit/skills/` and gives no solution or criteria
- **THEN** the command SHALL read those skills before drafting the Proposed Solution and Acceptance Criteria, SHALL write them to fit how the skills are built, and SHALL NOT edit any of them

#### Scenario: Nothing to read
- **WHEN** the request names no file, folder or code and gives no solution
- **THEN** the command SHALL draft from the user's words and say at confirmation that the draft rests on little

#### Scenario: Secret in code that was read
- **WHEN** a line read from the code that would go into the draft holds a token
- **THEN** the command SHALL block the draft and name the line

### Requirement: Creation report is a link
After creating the issue, the command SHALL report it as a markdown link of the form `[#N](url)` followed
by a one-line summary of its title.

#### Scenario: Issue created
- **WHEN** the host CLI returns the issue number and URL
- **THEN** the command SHALL report `[#N](url)` and a one-line summary of the title

### Requirement: Design block names the artifact, page and artboard
When the conversation holds a design on a claude.ai design canvas, the command SHALL write a design block in the Design / Visuals section of a feature or task issue. The block SHALL name the zip and carry the date the issue is written, then list for each artboard its page, its exported file name and the element that changed on it. It SHALL NOT name the canvas as the place to read the design.

#### Scenario: Boards edited in place
- **WHEN** the design added a card to two existing boards of one artifact
- **THEN** the block SHALL name the zip once and list each board with its page, its file name and the card that is new on it

#### Scenario: No design
- **WHEN** the conversation holds no design
- **THEN** the issue SHALL have no design block and no Design / Visuals heading

#### Scenario: Bug issue
- **WHEN** the issue is a bug
- **THEN** the command SHALL NOT add a design block

### Requirement: Artboards are the source of truth
The design block SHALL tell the reader to download the zip and unzip it into `.scratch/<name>-design/` before writing code. It SHALL say that the files are the source of truth, to be built from by reusing their markup where it fits the codebase or translating it into the codebase's own components, that a difference from the issue text follows the file and is reported, and that a file which cannot be built as drawn is built the nearest buildable way with the deviation recorded.

#### Scenario: Statement present
- **WHEN** a design block is written
- **THEN** it SHALL contain the download-and-unzip step with the folder, the build-from-the-files statement, and both the "report the difference" and the "record the deviation" parts

### Requirement: Design names come from the conversation only
The command SHALL take the canvas link, page names, artboard labels, file names and changed elements from the user's words and the conversation, and SHALL NOT invent a name or open a canvas the conversation does not link. It SHALL open the linked canvas only to export the named artboards. When a design is mentioned and any of these is missing, it SHALL ask for the missing items in its one numbered list, with a proposed value where the conversation supports one, and end its turn.

#### Scenario: Names in the conversation
- **WHEN** the conversation holds the canvas link, the pages and the board file names
- **THEN** the command SHALL export those boards, use the names in the block and ask nothing about the design

#### Scenario: A file name is missing
- **WHEN** the user mentions a design and the conversation gives a board's label but not its file name
- **THEN** the command SHALL ask for the file name in its numbered list and create nothing

#### Scenario: No canvas link
- **WHEN** the conversation names a design but holds no link to its canvas
- **THEN** the command SHALL ask for the link in its numbered list and export nothing

#### Scenario: Nothing is invented
- **WHEN** the conversation names the artifact but no page
- **THEN** the block SHALL NOT contain a page name the conversation did not give

### Requirement: No artifact link in the issue
The title and body of an issue SHALL NOT contain a claude.ai artifact link. A link in the user's text or in the conversation SHALL NOT be copied into the draft, and the command SHALL say at confirmation that it left the link out and pointed to the attached files instead.

#### Scenario: Link in the conversation
- **WHEN** the design was shared in the conversation as a link
- **THEN** the draft SHALL name the zip and its files and contain no link, and the presentation SHALL say the link was left out

### Requirement: One acceptance criterion per artboard and one for interactions
For an issue with a design block, the acceptance criteria of a feature, or the Definition of Done of a task, SHALL include one criterion per exported file that says the page matches the file at its width (1440 px for a desktop artboard, 390 x 844 for a phone artboard) in each state the conversation names for it, and one criterion for the interactions the files show.

#### Scenario: Two boards, three states
- **WHEN** a desktop board and a phone board each show three states
- **THEN** the criteria SHALL name each file with its width and its three states

#### Scenario: States not named
- **WHEN** the conversation names no states for a board
- **THEN** its criterion SHALL read "in each state the file shows" and SHALL NOT list states

#### Scenario: No interaction named
- **WHEN** the conversation names no interaction
- **THEN** the issue SHALL NOT carry an interactions criterion

### Requirement: Prose defers look and wording to the artboards
For an issue with a design block, the Proposed Solution of a feature, or the Scope of a task, SHALL describe behaviour and where the change goes in the code, and SHALL leave layout, look and wording to the artboards. It SHALL quote artboard text only where the code must hold that text exactly.

#### Scenario: Layout detail in the conversation
- **WHEN** the conversation describes a card's spacing and colours
- **THEN** the Proposed Solution SHALL NOT repeat them and SHALL point to the artboard

#### Scenario: Text the code must hold
- **WHEN** a state's message must appear word for word in the code
- **THEN** the Proposed Solution MAY quote that message

### Requirement: Design block ends with a how-to-check line
The design block SHALL end with two lines. The first SHALL tell the next session to run the `ui-reviewer` agent against the files in `.scratch/<name>-design/` before it calls the change done, naming that agent and no skill. The second SHALL say to delete that folder once the change is merged, because the code is then the source of truth.

#### Scenario: Line present
- **WHEN** a design block is written
- **THEN** it SHALL end with the `ui-reviewer` line naming the folder, then the line to delete the folder after the merge

### Requirement: Design block in a repository template
When the repository's template for the type has a section for designs, the block SHALL go in that section. Otherwise the command SHALL add a Design / Visuals section after the template's last section and SHALL say at confirmation that it added one.

#### Scenario: Template without a design section
- **WHEN** the repository's feature template has no design or visuals section
- **THEN** the command SHALL append a Design / Visuals section with the block and name the addition at confirmation

### Requirement: Artboards are exported as standalone files
For a feature or task issue whose conversation holds a design, the command SHALL save each named artboard and the canvas's design system stylesheet through the conversation's link, and run the plan skill's artboard bundle script on them into `.scratch/<name>-design/`.

#### Scenario: Links between exported boards
- **WHEN** an exported board links to another exported board
- **THEN** the link SHALL open that board's `.html` file in the same folder

#### Scenario: Two artboards exported
- **WHEN** the conversation names a desktop and a phone artboard of one canvas
- **THEN** `.scratch/<name>-design/` SHALL hold one HTML file for each and one `design-system.css`, and each HTML file SHALL open on its own in a browser

#### Scenario: An artboard cannot be exported
- **WHEN** an artboard fails to open, the canvas names no design system whose stylesheet can be read, or the bundle script fails
- **THEN** the command SHALL name the artboard and the reason, SHALL NOT present a draft, and SHALL end its turn

#### Scenario: Plan skill not installed
- **WHEN** the plan skill's bundle script is in neither the user's nor the project's skills folder
- **THEN** the command SHALL say the plan skill is not installed, name the installer, write no design file, and end its turn

#### Scenario: Scratch folder not ignored
- **WHEN** git does not ignore `.scratch/` in the repository
- **THEN** the command SHALL write no design file, SHALL say that `.scratch/` must be git-ignored first, and SHALL end its turn

### Requirement: Exported files are zipped for attaching
The command SHALL zip the exported files into `.scratch/<name>-design.zip`, with the files at the top level of the zip. `<name>` SHALL be a lowercase slug of the issue's scope or subject, with a number added when an earlier run used it. At confirmation the command SHALL give the zip's full path and say that the user attaches it to the issue after it is created, because the host's CLI cannot attach a file.

#### Scenario: Zip ready at confirmation
- **WHEN** the draft with a design block is presented
- **THEN** the reply SHALL give the zip's full path and the list of files in it

#### Scenario: Attach after creating
- **WHEN** the issue has been created
- **THEN** the report SHALL tell the user to drag the zip into the issue, and the command SHALL NOT try to upload it

### Requirement: Exported files are scanned for secrets
Before presenting a draft with a design block, the command SHALL scan the text of every exported file for secrets and credentials, as it scans the body, because the files become an attachment that anyone who can read the issue can download. A hit SHALL block the draft and name the file and the line.

#### Scenario: Token in an artboard
- **WHEN** an exported artboard holds an API token in sample text
- **THEN** the command SHALL NOT present the draft and SHALL name the file and the line

### Requirement: A leftover claude.ai reference stops the export
When the bundle script reports a leftover in a bundled file, the command SHALL name the board and the reference, SHALL NOT present a draft, SHALL ask the user to choose between continuing with the files as they are and giving a canvas export zip, and SHALL end its turn. The script SHALL exit with a code of its own for this case, and SHALL still write the files it bundled. A reference the script reports as a note SHALL NOT stop the export.

#### Scenario: A second stylesheet
- **WHEN** a board holds two `/_blob/` stylesheet links with different hashes
- **THEN** the script SHALL name both hashes, and the command SHALL stop and name the board

#### Scenario: A script other than the canvas's own
- **WHEN** a board loads a script such as `bundle.js` from a path other than `support.js`
- **THEN** the script SHALL name that script and the board, and the command SHALL stop

#### Scenario: A clean board
- **WHEN** a board holds one `/_blob/` link, no script besides `support.js` and the logic script, and no other claude.ai reference
- **THEN** the script SHALL report no leftover reference and exit as it does today

#### Scenario: Only notes
- **WHEN** the boards hold a link to `/settings`, a `mailto:` link and a web font from a public address, and no leftover
- **THEN** the command SHALL go on to the zip and the draft

### Requirement: A canvas export zip can replace the bundling
When an export stops on a leftover, one of the two choices SHALL be that the user exports the canvas with Share > Export in claude.ai and gives the zip's path. Given it, the command SHALL unzip it into a new folder of its own, write no other file, run the same leftover and secret scans on its HTML files, and go on to the zip and the draft as after bundling. It SHALL NOT claim that it can run the claude.ai export itself.

#### Scenario: The user gives a zip
- **WHEN** the user replies with the path of a canvas export zip
- **THEN** the command SHALL unzip it into a new folder under `.scratch/`, scan its HTML files, and present the draft when no leftover reference or secret is found

#### Scenario: Clean zip after a flagged export
- **WHEN** the first export left flagged files in `.scratch/<name>-design/` and the given zip holds no leftover
- **THEN** the command SHALL scan and zip only the files of the given zip, and present the draft

#### Scenario: The zip path is not a readable zip
- **WHEN** the path does not exist or the file is not a zip
- **THEN** the command SHALL say so, write nothing, and ask again

#### Scenario: The zip still holds a leftover reference
- **WHEN** a file in the given zip holds a reference that fails the scan
- **THEN** the command SHALL name the file and the reference, SHALL NOT present a draft, and SHALL offer the same two choices again

### Requirement: Exported boards open on their own
Each `<stem>.html` SHALL open in a browser with no claude.ai session and look as it does on the canvas, because a raw board loads files that exist only on claude.ai. The bundle script SHALL report every distinct `/_blob/` stylesheet link a board holds and every script tag other than the canvas's own, and SHALL scan each bundled file for a reference that only claude.ai can serve.

#### Scenario: Foreign stylesheet in a board
- **WHEN** a board holds a second `/_blob/` stylesheet link
- **THEN** the script reports that link and the board

### Requirement: Artboards are read with either tool set
The command SHALL read each board, `project/canvas.json` and the design system's `bundle.css` with the `Artifact` tool or, in a session with no tool of that name, with the `mcp__claude-artifacts__*` read tools, and SHALL save each under `.scratch/<name>-design/raw/`. With the replacement tools it SHALL download the files where the tool allows, and otherwise write the text it read with `Write`.

#### Scenario: Replacement tools only
- **WHEN** the session has the `mcp__claude-artifacts__*` read tools and no `Artifact` tool
- **THEN** the command SHALL download each board, `project/canvas.json` and `bundle.css`, SHALL copy each into `.scratch/<name>-design/raw/`, and SHALL run the bundle script on those files as usual

#### Scenario: Download refused
- **WHEN** the tool refuses to download a file, or saves none
- **THEN** the command SHALL read that file's text with `read_file`, and SHALL save it under `.scratch/<name>-design/raw/` with `Write` without the wrapper tag that `read_file` adds around the text

#### Scenario: Neither tool
- **WHEN** the session has neither the `Artifact` tool nor `mcp__claude-artifacts__read_file`
- **THEN** the command SHALL name the artboards, say that the session cannot open a canvas link, SHALL NOT present a draft, and SHALL end its turn

### Requirement: Notes are shown with the draft
When the bundle script reports notes, the command SHALL list each noted file and reference when it presents the draft, and SHALL say that they stay in the zip, because anyone who can read the issue can download it.

#### Scenario: Mail address in a board
- **WHEN** an exported board links to `mailto:alice@example.com`
- **THEN** the reply that presents the draft SHALL name the file and that link

#### Scenario: No notes
- **WHEN** the script reports no note
- **THEN** the reply SHALL say nothing about notes

### Requirement: The user can continue with incomplete files
When the user chooses to continue after a leftover, the command SHALL zip the files as they are and go on to the secret scan and the draft. The choice SHALL cover only the leftovers it named, and SHALL NOT count as the confirmation word that creates the issue.

#### Scenario: The user continues
- **WHEN** the command named a missing script in `mock-list.html` and the user replies that it should continue
- **THEN** the command SHALL zip the bundled files, scan them for secrets and present the draft

#### Scenario: Secret in an incomplete file
- **WHEN** the user chose to continue and a file holds an API token
- **THEN** the command SHALL NOT present the draft and SHALL name the file and the line

#### Scenario: New leftover after a change
- **WHEN** the user chose to continue, then asks for one more board, and that board holds a leftover
- **THEN** the command SHALL ask again for the new leftover

### Requirement: The issue names its incomplete files
When the user continued with a leftover, the design block SHALL name each incomplete file and say in plain words what it misses, and the acceptance criterion of that file SHALL leave out the missing part. The issue SHALL NOT hold the claude.ai or `/_blob/` reference itself.

#### Scenario: Missing components
- **WHEN** `mock-list.html` was kept without the script that draws its buttons
- **THEN** the design block SHALL say that `mock-list.html` is incomplete because its buttons do not show, and its criterion SHALL exclude them

#### Scenario: Complete files
- **WHEN** no file has a leftover
- **THEN** the design block SHALL hold no line about incomplete files

### Requirement: The export includes the canvas files a board links
When the bundle script names missing canvas files, the command SHALL download those the canvas holds into `.scratch/<name>-design/raw/` and run the script once more before it reads the exit code as final. The zip SHALL hold every file the script wrote.

#### Scenario: Canvas with its own stylesheets
- **WHEN** the named boards link three stylesheets stored on their canvas and nothing else is missing
- **THEN** the command SHALL fetch them, bundle again, and present the draft without asking for a canvas export

#### Scenario: Still missing after the second run
- **WHEN** a file the script names is not on the canvas or cannot be downloaded
- **THEN** the command SHALL name it and ask the user to choose, as for any leftover

#### Scenario: Files in the zip
- **WHEN** the script copied two canvas stylesheets beside `design-system.css`
- **THEN** the zip SHALL hold them at its top level, and the reply that presents the draft SHALL list them

#### Scenario: Secret in a copied file
- **WHEN** a copied canvas file holds an API token
- **THEN** the command SHALL NOT present the draft and SHALL name the file and the line

### Requirement: Each export starts in a new folder
Each run of the command that exports a design SHALL save the boards, the stylesheet and the canvas files into a folder that did not exist before the run. It SHALL NOT bundle, scan or zip a file of an earlier run, and SHALL NOT delete or overwrite one.

#### Scenario: Stylesheet changed on the canvas
- **WHEN** an earlier run saved `app/tokens.css` and the canvas now holds another version of it
- **THEN** a new run for the same subject SHALL fetch the file again and export the new version

#### Scenario: Earlier run with another board
- **WHEN** an earlier run for the same subject exported a board that this issue does not name
- **THEN** the new zip SHALL NOT hold that board

#### Scenario: Change request in the same run
- **WHEN** the user asks for one more board before the issue is created
- **THEN** the command SHALL go on in the folder of this run
