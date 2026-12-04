# protect-term-list Specification

## Purpose

Gives the user the jois-protect command to keep a private list of terms to block outside every repo, to scan paths, and to check the setup, run from any folder through a launcher in bin/.

## Requirements

### Requirement: Command runs from any folder
The toolbox SHALL ship `bin/jois-protect.cmd`, a launcher with no logic that runs the PowerShell script of the toolkit located from the launcher's own folder. After the user adds `bin/` to PATH, `jois-protect` SHALL run from any folder in `cmd.exe` and in PowerShell, whatever the script-execution policy.

#### Scenario: Run from another folder
- **WHEN** `bin/` is on PATH and the user runs `jois-protect list` in an unrelated folder
- **THEN** the command SHALL run and show the list

#### Scenario: Launcher holds no machine path
- **WHEN** the launcher file is read
- **THEN** it SHALL contain no absolute path, because it finds the script from its own location

### Requirement: List shows the entries
`jois-protect list` SHALL show every entry of the private term list, grouped by kind, and SHALL show none of them when the user passes `--mask`, printing only the count per kind.

#### Scenario: Plain list
- **WHEN** the list holds two terms and the user runs `jois-protect list`
- **THEN** both terms SHALL be shown

#### Scenario: Masked list
- **WHEN** the user runs `jois-protect list --mask`
- **THEN** the output SHALL show a count per kind and no term

### Requirement: Add and remove edit the list
`jois-protect add <term>` SHALL add the term with an optional `--kind` (brand, identity or link), and a repeat of an existing term SHALL change nothing and say so. `jois-protect remove <term>` SHALL remove the entry, print what it removed, and SHALL need `--yes` when the entry is a regular expression or when the removal would empty the list.

#### Scenario: Add a term
- **WHEN** the user runs `jois-protect add "Some Company" --kind brand`
- **THEN** the list SHALL hold the term under the kind brand

#### Scenario: Add a duplicate
- **WHEN** the term is already in the list
- **THEN** the list SHALL be unchanged and the command SHALL say the term already exists

#### Scenario: Remove the last entry
- **WHEN** the list holds one entry and the user runs `jois-protect remove` for it without `--yes`
- **THEN** the entry SHALL stay and the command SHALL exit with a non-zero code and say that `--yes` is needed

### Requirement: List lives outside every repo
The private term list SHALL be the file `pii-terms.txt` in the user's `~/.claude` folder, and no command of the tool SHALL write it, or a copy of it, inside a git repository.

#### Scenario: Run inside a repo
- **WHEN** the user runs `jois-protect add` while the current folder is inside a git repository
- **THEN** the repository SHALL show no new or changed file

### Requirement: Check scans a path
`jois-protect check <path>` SHALL scan a file or folder with the shared matching function and print each match as file, line and kind, without the matched text. It SHALL exit 0 when nothing matches and a non-zero code when something does.

#### Scenario: Folder with a match
- **WHEN** a scanned folder holds one file with a list entry
- **THEN** the output SHALL name that file, the line and the kind, and the exit code SHALL be non-zero

### Requirement: Doctor reports setup problems and changes nothing
`jois-protect doctor` SHALL report whether `bin/` is on PATH and whether it is the main checkout's folder rather than a worktree's, whether the term list exists, and whether the Claude hook and the pre-commit hook are wired. For each problem it SHALL print the exact fix command. It SHALL NOT change PATH, `settings.json` or any hook.

#### Scenario: PATH points to a worktree
- **WHEN** the PATH entry is a folder under a `.trees` worktree
- **THEN** doctor SHALL say that the worktree may be deleted and name the main checkout's `bin/` to use

#### Scenario: Doctor leaves the machine unchanged
- **WHEN** doctor finds three problems
- **THEN** it SHALL print three fix commands and SHALL NOT run any of them

### Requirement: Tool is tested on a fake list
The tool's tests SHALL run against a list file created under the project's `.scratch/` and SHALL NOT read or write the real `~/.claude/pii-terms.txt`.

#### Scenario: Test run
- **WHEN** the tool's tests run on a machine that has a real list
- **THEN** the real list SHALL be unchanged and no test SHALL read it
