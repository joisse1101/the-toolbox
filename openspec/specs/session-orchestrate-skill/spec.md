# session-orchestrate-skill Specification

## Purpose

Lets the user run several pieces of planning or design work from one main session that starts a sub-session per task, recommends the next step and keeps the mission in a file, so a later session can carry on.

## Requirements

### Requirement: Only the user starts the orchestrator
The toolkit SHALL hold a skill `jois-session-orchestrate` that the user starts with an optional list of tasks. Claude SHALL NOT start it by itself. Once started, it SHALL apply to every later message of that session.

#### Scenario: Not offered to Claude
- **WHEN** a session starts with the skill installed
- **THEN** the skill's front matter carries `disable-model-invocation: true`

#### Scenario: Task mentioned later
- **WHEN** the user mentions a new task later in the session without asking for a sub-session
- **THEN** the main session hands it to a sub-session

### Requirement: The main session does no task itself
The main session SHALL NOT carry out a task, and SHALL read only what it needs to write a brief, track work and check a result. It SHALL do a task itself only when the user says to do it here.

#### Scenario: Task names a skill
- **WHEN** a task in the list names another skill or command
- **THEN** the main session puts that name in the sub-session's brief and does not run it

#### Scenario: User wants it here
- **WHEN** the user says "do it here" for a task
- **THEN** the main session does that one task and hands over the later ones again

### Requirement: Work goes to the right kind of helper
The main session SHALL give a task that needs the user's answers or corrections to a sub-session, and a lookup or check that needs no user to a subagent. It SHALL send a follow-up to the sub-session that already holds the topic when that one can still be reached, and SHALL start a new one otherwise.

#### Scenario: Follow-up on a known topic
- **WHEN** the user asks for a change to work that a reachable sub-session did
- **THEN** the main session sends it to that sub-session

#### Scenario: Sub-session is archived
- **WHEN** a message to a sub-session is refused because it is archived
- **THEN** the main session starts a new sub-session whose brief holds what the old one knew

### Requirement: Each brief stands on its own
A brief SHALL hold the task with the user's own words, the background and decisions that matter, what to read first, what the sub-session may and may not write, that the user answers questions in that sub-session, and what its final report lists.

#### Scenario: Sub-session has no other context
- **WHEN** a sub-session starts from its brief alone
- **THEN** it can do the task without the main conversation

### Requirement: One writer for a shared thing
The main session SHALL let only one running session write to the same shared thing, such as a design canvas, a backlog file or a branch. It SHALL hold back a task that needs a thing in use, and start it when the writer is done.

#### Scenario: Two tasks need the same canvas
- **WHEN** two tasks both write to one canvas
- **THEN** the second waits, the user is told what it waits for, and it starts after the first reports that it is done

### Requirement: Sub-sessions share the folder for planning
Sub-sessions for planning, stories and design SHALL work in the main session's folder, so that git-ignored files are shared, and their briefs SHALL forbid commits, branch switches, pushes and discarding uncommitted changes. A sub-session that changes code SHALL get its own worktree.

#### Scenario: Planning task
- **WHEN** a sub-session writes story proposals that git ignores
- **THEN** they are in the main session's folder without a copy step

### Requirement: The main session guides the next step
When work finishes, or the user asks what is next, the main session SHALL say what changed after checking it, recommend one next step with its reason, and say what can run beside it and what must wait. Next steps include a merge, a build, the next story and an open decision.

#### Scenario: Sub-session finishes
- **WHEN** a sub-session reports that its task is done
- **THEN** the main session checks the result in the files, git or the merge request before it calls it done, and recommends one next step

### Requirement: The main session stays silent when nothing is needed
The main session SHALL write to the user only when something is done, is blocked or needs the user, or when the user asks. For any other report it SHALL end its turn with at most one short line.

#### Scenario: Progress report
- **WHEN** a sub-session reports progress and needs nothing from the user
- **THEN** the main session writes no summary of it

### Requirement: The mission is kept in a file
The main session SHALL keep `.scratch/orchestrate/mission.md` in its folder, with the sections Goal, Now, Waiting, Next, Decided and Done in that order. It SHALL write the file before it starts the first sub-session, and update it after each decision, merge, start or finish of a task. The file SHALL hold no password, key or token.

#### Scenario: Session is cleared without warning
- **WHEN** the user clears the main session right after a decision
- **THEN** the file already holds that decision

#### Scenario: Folder is not ignored
- **WHEN** git does not ignore `.scratch/`
- **THEN** the main session adds it to `.gitignore` and tells the user before it writes the file

### Requirement: A later session resumes the mission
Started without tasks, the skill SHALL read the mission file, check it against git, the open pull or merge requests and the sub-sessions it names, correct what is out of date, and tell the user where the mission stands and the one next step. It SHALL NOT start or repeat a task before that.

#### Scenario: After a clear
- **WHEN** the user starts the skill without tasks in a new session and the file exists
- **THEN** the reply names the goal, what is running, what waits for the user and one next step

#### Scenario: File is out of date
- **WHEN** the file lists work as running that git shows as finished
- **THEN** the file is corrected and the reply says so

#### Scenario: Nothing to resume
- **WHEN** the skill is started without tasks and no mission file exists
- **THEN** the reply says so and asks for the goal and the tasks, and starts nothing

### Requirement: New tasks join the open mission
Started with tasks while a mission file exists, the skill SHALL resume the mission first and add the tasks to it. When the tasks clearly belong to another goal, it SHALL ask once whether to add them or start a new mission, and SHALL keep the old file under another name when a new one starts.

#### Scenario: Another goal
- **WHEN** the user chooses to start a new mission
- **THEN** the old mission file still exists under a name that holds its date

### Requirement: The skill works without a session tool
The skill SHALL look for a tool that starts sessions, including one that is available but not loaded. When there is none, it SHALL print each brief as a block to paste into a new session, and otherwise work the same.

#### Scenario: Terminal session
- **WHEN** no tool that starts sessions is available
- **THEN** the reply holds one block to paste per task that can start now, and the main session does none of the tasks

### Requirement: The user's approvals keep their meaning
The main session SHALL NOT push, merge, or write to an outside system without the approval the project's rules ask for, and SHALL NOT answer a sub-session's question on the user's behalf. It MAY pass on an answer the user gave in the main session, in the user's own words.

#### Scenario: Sub-session asks for a decision
- **WHEN** a sub-session waits for a decision the user has not made
- **THEN** the main session tells the user, with its recommendation, and does not decide it

### Requirement: The docs name what the skill needs
The Toolkit Guide SHALL list the skill, say when to use it instead of `/jois-session-handover` and `/jois-code:run-slices`, and say that starting sub-sessions needs the Claude desktop app and what happens without it.

#### Scenario: Reader works in a terminal
- **WHEN** a user reads the skill's entry in the Toolkit Guide
- **THEN** the entry says that the skill prints briefs to paste there
