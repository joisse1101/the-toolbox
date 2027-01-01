# figcraft-conversion Specification

## Purpose

Turns a claude.ai canvas export and its design system into one FigCraft file on disk, and shows for each screen how close the result is to the original.

## Requirements

### Requirement: The converter builds one FigCraft file from an export
The converter SHALL take an "Entire project" export zip and an output path, and SHALL write one FigCraft file with one page per canvas page and one frame per screen. A frame SHALL have the screen's name without `.dc.html`, its size, and its place on the canvas. No model SHALL be needed.

#### Scenario: Export with two pages
- **WHEN** an export holds three screens on two canvas pages
- **THEN** the file holds those two pages by name, and each screen as a frame of the same name and size on its own page

#### Scenario: Chosen screens only
- **WHEN** the user names two screens of an export with ten
- **THEN** the file holds those two frames and no other screen

### Requirement: The canvas keeps its arrangement
The converter SHALL keep the canvas's pages in their order, with each screen at its place, and SHALL let the file open on the page the canvas opened on, or else on the first. It SHALL turn the titles and notes that lie on the canvas between the screens into text layers at their place. The report SHALL give the number of screens and notes of each page in the export and in the file.

#### Scenario: Canvas with four pages
- **WHEN** an export holds four pages with 1, 3, 33 and 26 screens
- **THEN** the file holds the four pages in that order with 1, 3, 33 and 26 frames

#### Scenario: Title above a row of screens
- **WHEN** the canvas has a title above a row of screens
- **THEN** the page holds that text above the same row

#### Scenario: Page list that cannot be read
- **WHEN** the export names pages and a screen's page is not among them
- **THEN** the report names the screen, and the conversion is not reported as good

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

### Requirement: The design system's tokens are converted
The converter SHALL take a design system's zip or folder and turn its tokens into FigCraft variables under the same names, keeping each theme as a mode and each reference to another token as a reference. A token that a variable cannot hold, such as a shadow or a text style, SHALL become a FigCraft style of that name. The report SHALL name each token that became neither.

#### Scenario: Light and dark theme
- **WHEN** a colour token has a light and a dark value, and one of them refers to another token
- **THEN** the file holds one variable with both modes, and that value refers to the other variable

#### Scenario: Shadow token
- **WHEN** a design system holds the shadow token `raised`
- **THEN** the file holds an effect style named `raised`

### Requirement: Each example of a component becomes a component
The converter SHALL turn each separate example in a component's preview into a FigCraft component on the page `Design system`, and SHALL group the examples of one component under its name as variants. It SHALL bind a colour that equals a token's value to that token's variable when the source uses that token. It SHALL name each component it could not convert.

#### Scenario: Button with four looks
- **WHEN** the preview of `Button` shows a primary, a plain, a danger and a disabled button
- **THEN** the page holds one group `Button` with four variants that can each be placed on a screen

#### Scenario: Component drawn by a script
- **WHEN** a preview draws its component with the design system's own script
- **THEN** the component holds the layers the browser shows

### Requirement: The design system's written rules are kept
The converter SHALL carry the design system's own README and each component's README into the FigCraft file as documents on the page `Design system`, with their full text and the component's name. An agent SHALL be able to read them from the file through FigCraft.

#### Scenario: Rule for a button
- **WHEN** the README of `Button` says to use one primary button on a screen
- **THEN** the file's documents hold that sentence under `Button`

#### Scenario: Component without a README
- **WHEN** a component has a preview and no README
- **THEN** the component is converted and the report says that it has no written rules

### Requirement: The converted design system is checked for completeness
The report SHALL compare the design system's own list with the file: tokens, components and documents, each with the number in the source and in the file. The conversion SHALL be `poor` when a component or a document is missing, or when a component's picture is `poor`.

#### Scenario: One component missing
- **WHEN** the source lists 15 components and the file holds 14
- **THEN** the conversion is `poor` and the report names the missing one

### Requirement: Screens use the design system's components
Where a screen's source names a design system component, the converter SHALL place an instance of that component with the screen's own texts and settings. It SHALL add a variant for a combination of settings that no preview shows. When an instance would make the screen `poor`, the converter SHALL place plain layers with the component's name in its stead and count them.

#### Scenario: Component changed later
- **WHEN** a user changes the corner radius of the main component `Button` in a converted file
- **THEN** every screen with an instance of `Button` shows the new radius and keeps its own label

#### Scenario: Settings no preview shows
- **WHEN** a screen uses a small button with an icon and no preview has one
- **THEN** the group `Button` gains that variant and the screen holds an instance of it

#### Scenario: Component known only by its class
- **WHEN** a screen draws a button with the class `primary`, which the design system's preview of `Button` uses in the same way
- **THEN** the screen holds an instance, and an element that fits two components stays plain layers and is counted

### Requirement: Components that hold others are linked where it gives reuse
A component that holds other components, such as a table with buttons and badges, SHALL gain an added variant only when at least two uses share it. Otherwise that use SHALL be plain layers with the component's name, and the components inside it SHALL be instances. A use that cannot be an instance SHALL NOT make the other uses of its screen plain.

#### Scenario: Table that differs on every screen
- **WHEN** each screen shows a table with other rows, and no preview or second use has the same layout
- **THEN** the table is plain layers named after the component, its buttons and badges are instances, the group `Table` gains no variant, and the report counts the use with this reason

#### Scenario: One use that cannot be linked
- **WHEN** one of ten uses on a screen would move other parts of it as an instance
- **THEN** that use is plain layers and the other nine stay instances

### Requirement: Screens use the design system's tokens
Where a screen's source takes a colour, size, corner or text style from a token, the converter SHALL bind the layer to that token's variable or style. It SHALL keep a value written out in the source as a plain value, and the report SHALL count both and list the plain values that equal a token.

#### Scenario: Token changed later
- **WHEN** a user changes the variable `accent` in a converted file
- **THEN** every layer whose source used that token shows the new colour, on screens and in components

#### Scenario: Value written out
- **WHEN** a screen's source holds `#ffffff` and not the token `surface`
- **THEN** the layer keeps the plain colour, and the report lists it as equal to `surface`

### Requirement: The report shows how much is linked
The report SHALL give, for each component, the number of uses in the source, the instances placed and the uses left as plain layers with the reason, and the number of values bound to tokens.

#### Scenario: Some uses not linked
- **WHEN** 100 buttons are in the source and 97 became instances
- **THEN** the report gives 100, 97 and 3, with the reason for the 3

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

### Requirement: Small drawn details count in the comparison
A screen or component SHALL also be `poor` when a drawn detail of the original is missing or different in the file: the style of a border (solid, dashed or dotted), an outline, an underline, a strike-through, the `…` of a shortened text, or an edge of a box more than 2 px out of place. The converter SHALL read these from the original's drawn result and from the file, and SHALL NOT rely on the picture comparison alone.

#### Scenario: Dashed border drawn solid
- **WHEN** a box has a dashed border in the original and a solid one in the file
- **THEN** the screen is `poor` and the report names the box and both styles

#### Scenario: Link without its underline
- **WHEN** an underlined link has no underline in the file
- **THEN** the screen is `poor` and the report names the text

#### Scenario: Shortened text
- **WHEN** the original shows "Online Sales Orders,…" and the file shows it without the `…`
- **THEN** the screen is `poor` and the report gives both texts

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
