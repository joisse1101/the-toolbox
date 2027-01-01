# figcraft-connection Specification

## Purpose

Finds the FigCraft installed on the user's computer and connects Claude Code to it once for all projects, limited to a folder the user names.

## Requirements

### Requirement: The toolkit finds the installed FigCraft
The toolkit SHALL look for FigCraft's command line tool at a path the user sets, then on the PATH, then in its usual install folder. It SHALL say how to install FigCraft when it finds none, and SHALL warn when the version is not the one the toolkit was tested with.

#### Scenario: Usual install folder
- **WHEN** FigCraft is installed for the current user and is not on the PATH
- **THEN** the toolkit finds it and gives its version

#### Scenario: Other version
- **WHEN** the installed version is newer than the tested one
- **THEN** the toolkit names both versions and goes on

### Requirement: The setup connects all projects once
The setup SHALL add one FigCraft entry to the user's own Claude Code settings through Claude Code's own command, so that every project can use it. The entry SHALL work with no FigCraft window open. The setup SHALL show the entry before it writes, and SHALL write only when it is started with a flag that confirms it.

#### Scenario: Preview
- **WHEN** the setup runs without the confirming flag
- **THEN** it prints the entry it would add and changes nothing

#### Scenario: Entry exists
- **WHEN** a FigCraft entry with other values already exists
- **THEN** the setup shows both, changes nothing and names the command that removes the old one

### Requirement: Access is limited to a named folder
The setup SHALL need a folder from the user and SHALL limit FigCraft's reading and writing to it. It SHALL ask for a folder of designs only, beside the projects, because FigCraft needs no access to code. It SHALL refuse a folder that does not exist, the root of a drive, the user's home folder itself and any folder that holds the home folder.

#### Scenario: Home folder
- **WHEN** the user names their home folder
- **THEN** the setup refuses and asks for the folder that holds the designs

#### Scenario: Folder above the home folder
- **WHEN** the user names the folder that holds all users' home folders
- **THEN** the setup refuses it in the same way

### Requirement: The connection can be checked
The setup SHALL offer a check that starts the connection, lists its tools, and names each tool that the toolkit needs and the installed version lacks. The check SHALL change nothing.

#### Scenario: Working connection
- **WHEN** the check runs with FigCraft installed and an existing folder
- **THEN** it reports the version, the folder and that every needed tool is there

### Requirement: A project's designs folder can be found
The setup SHALL offer a call that prints the folder for the designs of the current project and changes nothing. That folder SHALL lie in the folder FigCraft is limited to, under the same subfolders that the project has in the projects folder beside it. Every worktree of a project SHALL get the same folder. A project that lies elsewhere SHALL get a folder with its own name.

#### Scenario: Project beside the designs folder
- **WHEN** FigCraft is limited to `Designs` and the call runs in `Repos/team/app` beside it
- **THEN** it prints the folder `Designs/team/app`

#### Scenario: Worktree
- **WHEN** the call runs in a worktree of that project
- **THEN** it prints the same folder

#### Scenario: No connection
- **WHEN** no FigCraft entry exists
- **THEN** it says how to connect FigCraft and prints no folder
