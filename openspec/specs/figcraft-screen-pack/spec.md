# figcraft-screen-pack Specification

## Purpose

Takes named screens out of a FigCraft file into a folder that an agent or a colleague can build from without having FigCraft.

## Requirements

### Requirement: The pack script writes the named screens
The script SHALL take a FigCraft file, a list of screen names and an output folder. For each screen it SHALL write a picture (`<stem>.png`), a page that opens in a browser (`<stem>.html`) and its structure (`<stem>.json`) with texts, sizes, variables and component names. It SHALL write the images they use beside them. It SHALL need no open FigCraft window and SHALL never change the FigCraft file.

#### Scenario: Two screens of a large file
- **WHEN** two screens of a file with 500 are packed
- **THEN** the folder holds three files for each of the two, the images they use and the record, and nothing of the other screens

#### Scenario: Component on a screen
- **WHEN** a screen holds an instance of the component `Button`
- **THEN** its structure names `Button` and the values of its properties

### Requirement: A pack holds a record of its screens
The script SHALL write a record `pack.json` in the form the export script uses: each screen with its result and each file of the pack. A screen SHALL be recorded as incomplete, with the reason in plain words, when a font is missing, or when the page looks different from the picture. The record SHALL hold no machine path and no time.

#### Scenario: Font missing
- **WHEN** a screen uses a font that is not installed
- **THEN** the screen is recorded as incomplete and the record names the font

#### Scenario: Page could not be compared
- **WHEN** no browser tool is found
- **THEN** the files are kept and each screen is recorded as not checked

#### Scenario: Same file packed twice
- **WHEN** the same screens of an unchanged file are packed into two folders
- **THEN** the two folders are identical

### Requirement: A pack holds nothing private
The script SHALL leave out a screen that holds a claude.ai address, and SHALL leave comments and hidden layers out of every file it writes. It SHALL name each screen it left out and why.

#### Scenario: Hidden note
- **WHEN** a screen holds a hidden text layer and a comment
- **THEN** no file of the pack holds either text

### Requirement: The script says what it cannot use
The script SHALL stop, write nothing and say why when the FigCraft file is missing, cannot be opened or FigCraft is not installed. It SHALL name each screen the file does not hold or holds twice, and SHALL still pack the others.

#### Scenario: Unknown screen
- **WHEN** one of three names is not in the file
- **THEN** the other two are packed and the missing one is named

### Requirement: A new pack replaces only its own older files
When the output folder already holds a pack, the script SHALL remove the files that the older record lists and the new pack does not hold, also when the older pack came from a claude.ai export. It SHALL keep every other file.

#### Scenario: Redrawn slice
- **WHEN** a folder holds a pack from a claude.ai export and the same screens are packed from FigCraft
- **THEN** the older screens and their runtime are gone, and a file the user put there is kept
