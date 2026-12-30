# canvas-export Specification

## Purpose

Turns the zip that claude.ai's Share > Export > Entire project gives into a checked folder of design screens that open without claude.ai, so that a plan or an issue can carry its designs.

## Requirements

### Requirement: The export script packs the named screens
The plan skill SHALL hold a script that takes a canvas export zip, a list of screen stems and an output folder, and writes each named screen with every file it loads at the path it has in the zip. It SHALL copy each file byte for byte, SHALL write nothing outside the output folder, and SHALL fetch nothing.

#### Scenario: Two screens with shared files
- **WHEN** two named screens load `_runtime/support.js`, `app/tokens.css` and `ds/mock/components/bundle.js`, and the zip holds 10 other screens
- **THEN** the output folder holds the two screens and one copy of each of the three files at the same paths, and none of the other screens

#### Scenario: File loaded by a stylesheet
- **WHEN** a packed stylesheet loads `../img/mock-logo.png` through `url(...)` or another stylesheet through `@import`
- **THEN** the output folder holds that file too

#### Scenario: Screen that imports another screen
- **WHEN** a named screen mounts `<dc-import name="MockCard">`
- **THEN** the output folder holds `MockCard.dc.html` and the files it loads

#### Scenario: Types of the components
- **WHEN** a packed `bundle.js` has an `index.d.ts` beside it in the zip
- **THEN** the output folder holds that file too, because it documents the settings of each component

#### Scenario: Path that climbs out
- **WHEN** a zip entry or a reference names a path outside the folder, such as `../outside.css`
- **THEN** the script writes no file for it and names it as a problem

### Requirement: The export script says what it cannot use
The script SHALL stop, write nothing and say why when the file is missing, is not a zip, or holds no canvas runtime. It SHALL name each requested screen the zip does not hold, and SHALL still pack the others.

#### Scenario: Wrong kind of export
- **WHEN** the user gives a zip of PNG files
- **THEN** the script writes nothing, says that the zip is not an "Entire project" export, and exits with the code for an unusable input

#### Scenario: Screen added after the export
- **WHEN** a requested screen is not in the zip
- **THEN** the script packs the other screens and names the missing one

### Requirement: A screen with a private link is not packed
The script SHALL leave out a screen when it, or a file it loads, holds a claude.ai address or a `/_blob/` reference to a file the export does not hold. It SHALL name the file and what it found.

#### Scenario: Link to an artifact
- **WHEN** one of two named screens links to an address on claude.ai
- **THEN** the output folder holds only the other screen with its files, and the script names the first screen as refused

#### Scenario: Harmless references
- **WHEN** a screen holds a link to `https://example.com/help`, a `mailto:` link, a web font address and an unfilled `{{ i.href }}` in its source
- **THEN** the script packs the screen and reports no problem for them

### Requirement: The export script checks each screen in a browser
The script SHALL open every packed screen in a browser through a web server on this computer only, with every outside address blocked. For each screen it SHALL report a visible unfilled `{{...}}` value, a component that is not defined, a script error, a file that is missing, and a screen that shows nothing.

#### Scenario: Complete screen
- **WHEN** a packed screen fills its list and draws its components
- **THEN** the script reports it as complete

#### Scenario: Component script missing
- **WHEN** a screen mounts `Mock.Button` and no packed script defines it
- **THEN** the script reports the screen as incomplete and names `Mock.Button`

#### Scenario: Unfilled value
- **WHEN** a drawn screen shows the text `{{ i.label }}`
- **THEN** the script reports the screen as incomplete and names that value

#### Scenario: Web font blocked
- **WHEN** a screen loads a web font from a public address
- **THEN** the screen is not reported as incomplete because of the font

### Requirement: The check is never reported as passed when it did not run
When no browser tool is found, or the browser gives no result in time, the script SHALL keep the packed files, report each screen as not checked with the reason, and exit with a code of its own.

#### Scenario: No browser tool
- **WHEN** the browser tool is not installed
- **THEN** the script says that the screens were not checked, names the tool, and reports no screen as complete

### Requirement: A pack holds a record of its check
The script SHALL write one record file into the output folder that lists each screen with its path and its result (complete, incomplete with each problem, or not checked), and every file of the pack. The record SHALL hold no link, no machine path and no time.

#### Scenario: Pack read later
- **WHEN** another session reads the record of a pack with one incomplete screen
- **THEN** it finds that screen's name and what is missing in plain words

#### Scenario: Same zip packed twice
- **WHEN** the script packs the same screens of the same zip into two folders and the check gives the same result
- **THEN** the two folders are identical

### Requirement: A new pack replaces the older one in its folder
When the output folder already holds a pack, the script SHALL remove the files that the older record lists and the new pack does not hold. It SHALL keep every file that no record lists, and SHALL change nothing when the new pack cannot be made.

#### Scenario: Screen dropped
- **WHEN** a folder holds a pack of two screens and the script packs only one of them again
- **THEN** the other screen is gone, and a file `notes.md` that the user put there is still there

### Requirement: The script knows whether an export is still current
The script SHALL record the canvas's version and the fingerprint of each of its files when an export is accepted, and SHALL answer later, from a new file list of the canvas, whether the named screens and the files they load are unchanged. It SHALL answer "changed" when a needed file has no recorded fingerprint.

#### Scenario: Nothing changed
- **WHEN** the canvas has the same version as recorded
- **THEN** the script answers that the export is current

#### Scenario: Another screen changed
- **WHEN** the canvas has a newer version and only a screen that is not named has another fingerprint
- **THEN** the script answers that the export is current

#### Scenario: Shared stylesheet changed
- **WHEN** `app/tokens.css`, which a named screen loads, has another fingerprint
- **THEN** the script answers that the export is out of date and names the file

#### Scenario: No export yet
- **WHEN** the export folder holds no zip or no record
- **THEN** the script answers that a new export is needed

### Requirement: Agents read the record of a pack
An agent that builds from a packed screen, or checks a page against one, SHALL read the pack's record first. It SHALL NOT take a part that the record names as missing for the design: a builder reports that part as unknown, and a checker gives no "not met" or "differs" verdict because of it.

#### Scenario: Building from an incomplete screen
- **WHEN** a task's screen is recorded as incomplete because `Mock.NavBar` does not draw
- **THEN** the task agent builds the rest, takes the navigation bar's name and settings from the screen's source, and reports that its look could not be read

#### Scenario: Checking against an incomplete screen
- **WHEN** a page shows a navigation bar and the packed screen is recorded as not drawing it
- **THEN** the validate and review agents report that part as not checked, with the record as the reason

### Requirement: Agents see a packed screen as it was drawn
An agent that compares a page with a packed screen SHALL open the screen through a local web server, because its values and components are filled in when it opens. An agent that only reads SHALL take texts, sample data, component names and settings from the screen's source, its script included.

#### Scenario: Comparing a list
- **WHEN** a packed screen fills a list of three rows from its script
- **THEN** the review agent compares the page with the three rows it sees in the opened screen, and not with the `{{ }}` text of the source

#### Scenario: Browser not available
- **WHEN** the agent cannot open a browser
- **THEN** it reads the source and says that it did not see the screen drawn

### Requirement: The export script can zip a pack
The export script SHALL write a pack into a zip file that keeps its folders, with `/` in every path, so that the zip opens the same way on every system. It SHALL zip only the files the pack's record lists and the record itself, and SHALL refuse to overwrite an existing zip unless it is told to.

#### Scenario: Zip made on Windows
- **WHEN** a pack with `_runtime/support.js` is zipped on Windows
- **THEN** the zip holds the entry `_runtime/support.js`, and the script can read that zip back with the same content

#### Scenario: Other file in the folder
- **WHEN** the pack's folder also holds `notes.md`, which the record does not list
- **THEN** the zip does not hold it

#### Scenario: Zip exists
- **WHEN** the target file exists and the caller did not allow a replacement
- **THEN** the script writes nothing and says that the file exists
