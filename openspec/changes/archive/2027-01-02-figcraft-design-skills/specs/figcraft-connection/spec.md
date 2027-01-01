# Spec Delta

## ADDED Requirements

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
