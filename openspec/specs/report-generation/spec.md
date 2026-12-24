# report-generation Specification

## Purpose

Makes a Word or PDF file from a report in the Document editor, with the user's private values added to the Word file by the browser and never sent to the server.

## Requirements

### Requirement: Generate a Word file
The Document editor SHALL offer Generate Word for the open report. It SHALL download a Word file with the report's name and the ending `.docx`, made from the report as it is on disk at that moment. The file SHALL hold the report's headings, lists, tables, links, code and footnotes, and every placeholder that has no value, as written.

#### Scenario: Generate
- **WHEN** the user opens `week.md` and chooses Generate Word
- **THEN** `week.docx` is downloaded with the report's content

#### Scenario: Unfilled placeholders
- **WHEN** a report holds `<DEV1>`, `[TBC]` and `<DIV>` without values, in sentences, table cells and alone on a line
- **THEN** each of them is in the Word file as written

#### Scenario: List without a blank line above
- **WHEN** a list follows a paragraph without a blank line
- **THEN** it is a list in the Word file, as in the reader

### Requirement: Put the private values into the Word file
Each filled placeholder SHALL be replaced with its value in the downloaded Word file, also when the file splits the placeholder over several pieces of text. The text around it and its formatting SHALL stay the same. Placeholders inside code and link text SHALL stay as written.

#### Scenario: Filled and unfilled
- **WHEN** `<DEV1>` has the value `alice` and a `[TBC]` has none, and the user generates a Word file
- **THEN** every place of `<DEV1>` reads `alice` and the `[TBC]` is still there

#### Scenario: Split over pieces
- **WHEN** the Word file holds a filled placeholder in several pieces of text with different formatting
- **THEN** the value stands there once and no part of the placeholder is left

#### Scenario: Special characters
- **WHEN** a value holds `&`, `<` and quotes
- **THEN** the file opens and shows exactly those characters

#### Scenario: Several [TBC]
- **WHEN** a report holds five `[TBC]` and the second and fourth are filled
- **THEN** each value is at its own place and the other three are still `[TBC]`

### Requirement: Keep values away from the server
No request for a Word or PDF file SHALL hold a private value, and the server SHALL write none to a file.

#### Scenario: Requests of a run
- **WHEN** the user generates a Word file and a PDF with values filled in
- **THEN** no request holds any of the values

### Requirement: Stop when a value cannot be placed
When the place of a value in the Word file cannot be told for certain, nothing SHALL be downloaded. The message SHALL name each such placeholder by its label with the reason, and SHALL NOT show the value. It SHALL offer to download the file without those values.

#### Scenario: Place is missing
- **WHEN** the Word file has no `[TBC]` left at the place of a filled one
- **THEN** nothing is downloaded, and the message names the place and says that the file has no `[TBC]` there

#### Scenario: Two places look the same
- **WHEN** the Word file holds an extra `[TBC]`, and two of them have the same words around them as a filled one
- **THEN** nothing is downloaded, and the message says that the right one cannot be told apart

#### Scenario: Download without them
- **WHEN** the user chooses to download without the 2 values
- **THEN** the file is downloaded with the other values, and those 2 placeholders are in it as written

### Requirement: Generate a PDF
The menu SHALL offer a PDF, made from the Word file so that both look alike. It SHALL keep its placeholders, and the menu SHALL say so before the user chooses it.

#### Scenario: Generate a PDF
- **WHEN** `<DEV1>` has a value and the user chooses PDF
- **THEN** `week.pdf` is downloaded and holds `<DEV1>`

### Requirement: Menu with what each file holds
Generate Word SHALL have a menu that offers Word with the user's values and the PDF. When placeholders are unfilled, the menu SHALL say how many stay in the Word file.

#### Scenario: Two unfilled
- **WHEN** the open report has 2 unfilled placeholders and the user opens the menu
- **THEN** it says that 2 placeholders are still unfilled and stay in the file

### Requirement: Show the run and its result
While a file is being made, the page SHALL say which one and SHALL offer Cancel. After a download it SHALL say how many values were filled in at how many places, and which placeholders remain. When the run fails, it SHALL say that nothing was downloaded, show the program's message and offer Try again.

#### Scenario: Finished
- **WHEN** a Word file with 6 values at 10 places and 2 unfilled placeholders was downloaded
- **THEN** the message says so and names the 2, and Show them opens the Placeholders panel

#### Scenario: Cancel
- **WHEN** the user chooses Cancel during a run
- **THEN** the program is stopped, nothing is downloaded and the button is available again

#### Scenario: Program fails
- **WHEN** the program ends with an error
- **THEN** nothing is downloaded, and its exit code and message are shown with Try again

#### Scenario: Program hangs
- **WHEN** the program has not finished after 2 minutes
- **THEN** it is stopped and the page says that it took too long

### Requirement: Find the programs
The viewer SHALL look for Pandoc and LibreOffice on the computer's program path and in their usual install folders. The optional config keys `pandocPath` and `libreOfficePath`, each an absolute path to the program, SHALL win over the search. The viewer SHALL run only a program found in one of these ways, never one from the linked folder or named in a request.

#### Scenario: Not on the path
- **WHEN** LibreOffice is in its usual install folder and not on the program path
- **THEN** it is found

#### Scenario: Path in the config
- **WHEN** `pandocPath` names a Pandoc inside a `.venv`
- **THEN** that Pandoc is used

#### Scenario: Path is wrong
- **WHEN** `pandocPath` names a file that does not exist
- **THEN** the viewer starts, Pandoc counts as missing and the message names the key

#### Scenario: Path is not absolute
- **WHEN** the config holds `pandocPath: pandoc`
- **THEN** loading the config fails and the error names `pandocPath`

### Requirement: Name a missing program
Without Pandoc, Generate Word SHALL be off, and the page SHALL say that Pandoc is not installed and what to do. Without LibreOffice, only the PDF SHALL be off, and the menu SHALL say so. After installing a program, the user SHALL be able to check again without restarting the viewer.

#### Scenario: No Pandoc
- **WHEN** Pandoc is not found
- **THEN** Generate Word is off, and a message names Pandoc, its config key and Check again

#### Scenario: No LibreOffice
- **WHEN** only Pandoc is found and the user opens the menu
- **THEN** Word is available, and PDF is off with the note that LibreOffice is not installed

### Requirement: A report cannot reach other files or the network
Making a file from a report SHALL NOT read any other file that the report names, and SHALL NOT send a request to an address in it. An image SHALL appear in the file as its description. The linked folder SHALL be unchanged, and the files made during a run SHALL be removed when it ends.

#### Scenario: Remote image
- **WHEN** a report holds an image with a web address
- **THEN** no request goes to that address, and the file holds the image's description

#### Scenario: Local file as an image
- **WHEN** a report names a file outside the folder as an image
- **THEN** that file is not in the Word file

#### Scenario: Nothing left behind
- **WHEN** a run ends, fails or is cancelled
- **THEN** the linked folder has the same files as before, and the run's temporary files are gone

### Requirement: Same-origin header on generating
The server SHALL refuse a request to make a file that does not carry the viewer's same-origin header or that names a report the list does not hold.

#### Scenario: Request from another page
- **WHEN** a request to make a file arrives without the header
- **THEN** the server answers 403 and runs nothing

#### Scenario: Path in the name
- **WHEN** a request names the report `..\secret.md`
- **THEN** the server refuses it and runs nothing
