# Spec Delta

## Purpose

Turns a claude.ai canvas export and its design system into one FigCraft file on disk, and shows for each screen how close the result is to the original.

## ADDED Requirements

### Requirement: The converter builds one FigCraft file from an export
The converter SHALL take an "Entire project" export zip and an output path, and SHALL write one FigCraft file with one page per canvas page and one frame per screen. A frame SHALL have the screen's name without `.dc.html`, its size, and its place on the canvas. No model SHALL be needed.

#### Scenario: Export with two pages
- **WHEN** an export holds three screens on two canvas pages
- **THEN** the file holds those two pages by name, and each screen as a frame of the same name and size on its own page

#### Scenario: Chosen screens only
- **WHEN** the user names two screens of an export with ten
- **THEN** the file holds those two frames and no other screen

### Requirement: Visible content becomes editable layers
The converter SHALL turn each visible text into a text layer with its words, font, size, weight, colour and alignment, and SHALL carry over boxes, borders, rounded corners, shadows, images and inline drawings as layers. It SHALL NOT turn a whole screen into one picture.

#### Scenario: Text filled in by a script
- **WHEN** a screen's list is filled in by the screen's own script
- **THEN** the frame holds one text layer for each item the browser shows

#### Scenario: Content the browser does not show
- **WHEN** a screen holds a hidden menu
- **THEN** the frame does not show the menu

### Requirement: Flexible layouts are kept when they give the same result
The converter SHALL keep a row or column that spaces its items automatically as an automatic layout in FigCraft when every item then stays within 1 px of the original. Otherwise it SHALL place the items at fixed positions and count that in the report.

#### Scenario: Row of buttons
- **WHEN** a row holds three buttons with an equal gap and the automatic layout puts each within 1 px
- **THEN** the row is an automatic layout in the file

#### Scenario: Layout that moves its items
- **WHEN** the automatic layout would move an item by 3 px
- **THEN** the items keep fixed positions and the report counts one fixed layout

### Requirement: The design system is converted
The converter SHALL turn the tokens of a design system folder into FigCraft variables under the same names, and each component's preview into a FigCraft component on a page named `Design system`. It SHALL name each token and component it could not convert.

#### Scenario: Colour and spacing tokens
- **WHEN** a design system holds a colour token and a spacing token
- **THEN** the file holds a colour variable and a number variable with those names and values

#### Scenario: Token type with no match
- **WHEN** a token holds a shadow and FigCraft variables cannot hold one
- **THEN** the report names the token and the rest is converted

### Requirement: Links between screens are kept
The converter SHALL turn a link from one screen to another into a FigCraft prototype link between the two frames. It SHALL name a link whose target is not in the file.

#### Scenario: Link to the next screen
- **WHEN** a button on one screen links to another converted screen
- **THEN** a click on that button in FigCraft's prototype opens the other frame

### Requirement: Each screen is compared with its original
The converter SHALL compare each frame with a picture of the original screen taken in the browser, and SHALL give each screen the result `good`, `poor` or `not checked`. A screen SHALL be `poor` when a visible text is missing or changed, when a text wraps into a different number of lines, or when an element is more than 2 px out of place.

#### Scenario: Missing text
- **WHEN** a frame lacks one word that the original shows
- **THEN** the screen is `poor` and the report gives the word

#### Scenario: Picture could not be taken
- **WHEN** no browser tool is found
- **THEN** each screen is `not checked` with the reason, and none is `good`

### Requirement: The conversion ends with a report
The converter SHALL write a report beside the file that lists each screen with its result and reasons, the counts of screens, layers, automatic and fixed layouts, and everything that was not carried over. It SHALL exit with a code that tells all good, some poor, not checked, and unusable input apart.

#### Scenario: One poor screen of three
- **WHEN** two screens are good and one is poor
- **THEN** the file is written, the report names the poor one with its reason, and the exit code says that some are poor

#### Scenario: Zip that is not an export
- **WHEN** the zip holds no canvas runtime
- **THEN** nothing is written and the converter says why

### Requirement: A large export can be converted in parts
The converter SHALL convert a large export a few screens at a time, SHALL print its progress, and SHALL continue after an interruption without converting finished screens again.

#### Scenario: Interrupted run
- **WHEN** a run over 500 screens stops after 200 and is started again with the same input
- **THEN** it converts the other 300 and the file holds all 500

#### Scenario: Changed export
- **WHEN** the zip differs from the one of the interrupted run
- **THEN** the converter starts over and says so

### Requirement: The original and the user's files are safe
The converter SHALL read the export and the design system only from disk, SHALL contact no outside address, and SHALL never change the original. It SHALL refuse to replace an existing FigCraft file unless the user asks for that by a flag.

#### Scenario: File exists
- **WHEN** the output path already holds a FigCraft file and no flag is given
- **THEN** the converter stops, leaves the file as it is and names the flag
