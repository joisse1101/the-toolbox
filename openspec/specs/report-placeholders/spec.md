# report-placeholders Specification

## Purpose

Lets the user see a report with private values in place of its placeholders, while the values stay in the browser and out of every file and request.

## Requirements

### Requirement: Fill the placeholders of a report
The Document editor SHALL have a Placeholders panel beside the open report, as a second tab next to Comments. It SHALL show one field for each named placeholder, which fills all places of that name in the report, and one field for each `[TBC]`. Each field SHALL say how many places it fills and whether it is unfilled.

#### Scenario: Named placeholder
- **WHEN** a report holds `<DEV1>` three times and the user types `alice` in its field
- **THEN** all three places have the value `alice`, and the field says 3 places

#### Scenario: Two [TBC]
- **WHEN** a report holds two `[TBC]` and the user fills the first
- **THEN** the second is still unfilled

#### Scenario: Same name in another report
- **WHEN** `<DEV1>` is filled in one report and another report also holds `<DEV1>`
- **THEN** it is unfilled in the other report

#### Scenario: Only white space
- **WHEN** the user leaves a field with nothing but spaces
- **THEN** the placeholder is unfilled

#### Scenario: No placeholders
- **WHEN** the open report holds no placeholder and has no saved value
- **THEN** the panel says that there is nothing to fill

### Requirement: Label each [TBC] by where it is
The field of a `[TBC]` SHALL be labelled with the heading above it and the words that name its place: the row and, in a table with more than two columns, the column, or else the words before it in its line. Before the first heading below the title the label SHALL say Cover. Two places with the same label SHALL be told apart by a number.

#### Scenario: In a table
- **WHEN** the table under the heading Budget has the row `Staff Cost | [TBC]`
- **THEN** the field is labelled "Budget, Staff Cost"

#### Scenario: On the cover
- **WHEN** `Prepared By: [TBC]` stands under the report's title and above every other heading
- **THEN** the field is labelled "Cover, Prepared By"

### Requirement: Keep values only in the browser
Values SHALL be kept in the browser and SHALL still be there after a reload and after the viewer or the browser restarts. No request to the server and no file SHALL hold a value that the user typed in the Placeholders panel. When the browser cannot keep a value, the panel SHALL say so.

#### Scenario: Reload
- **WHEN** the user fills a placeholder and reloads the page
- **THEN** the value is still there

#### Scenario: Nothing is sent
- **WHEN** the user fills placeholders, switches the view, saves a comment on a filled place, and reassigns, discards and clears values
- **THEN** no request holds any of the values, and no file in the linked folder holds one

#### Scenario: Storage refused
- **WHEN** the browser refuses to store the value
- **THEN** the panel says that the values are lost when the page closes

### Requirement: Switch between values and placeholders
The report's header SHALL have a switch that shows the report with values or with placeholders. With values, each filled placeholder SHALL show its value, marked as filled and naming its placeholder, and each unfilled one SHALL show as the placeholder. Until the user chooses, a report with no value SHALL show placeholders and one with values SHALL show values.

#### Scenario: Show values
- **WHEN** `<DEV1>` has the value `alice` and Values is chosen
- **THEN** the report shows `alice` at every place of `<DEV1>`, and unfilled placeholders as written

#### Scenario: Show placeholders
- **WHEN** the user then chooses Placeholders
- **THEN** the report shows `<DEV1>` again and the value is kept

#### Scenario: Value with markup
- **WHEN** the value is `<b>**x**</b>`
- **THEN** exactly those characters are shown

### Requirement: Comments keep the placeholder
A comment made while values are shown SHALL store the placeholder, not the value, in its quoted text and in every other field about its place. Highlights and numbers of comments SHALL stay on the same text in both views.

#### Scenario: Comment on a filled place
- **WHEN** the report shows `carol` for `<LEAD>` and the user comments on "carol held two demos"
- **THEN** the stored quote is "<LEAD> held two demos"

#### Scenario: Part of a value selected
- **WHEN** the user selects only some letters of a value and comments on them
- **THEN** the stored quote holds the whole placeholder

### Requirement: Count the unfilled placeholders
The report list SHALL show the number of unfilled placeholders of each report, and the header the number to fill in the open report. A named placeholder SHALL count once, and each `[TBC]` SHALL count once.

#### Scenario: Count
- **WHEN** a report holds `<DEV1>` three times and two `[TBC]`, and one `[TBC]` is filled
- **THEN** the list says 2 unfilled and the header says 2 placeholders to fill

#### Scenario: Report not opened yet
- **WHEN** the list shows a report that the user has not opened
- **THEN** its number of unfilled placeholders is shown too

### Requirement: Keep a value on its place
When the report changes on disk, a value SHALL stay with its placeholder as long as the place can be told for certain from its label or from the words on both sides of it. A value SHALL NOT move to another placeholder without an action by the user.

#### Scenario: Text added above
- **WHEN** paragraphs are added above a filled `[TBC]`
- **THEN** the `[TBC]` keeps its value

#### Scenario: Another [TBC] added
- **WHEN** a new `[TBC]` is added above a filled one with other words around it
- **THEN** the filled one keeps its value and the new one is unfilled

#### Scenario: Row replaced
- **WHEN** the row `Staff Cost | [TBC]` is replaced with `People and services | [TBC]`
- **THEN** the new place is unfilled and the value has no place

#### Scenario: One of two look-alikes removed
- **WHEN** two `[TBC]` with the same label and the same words around them are filled, and one is removed
- **THEN** neither value is put on the remaining place

### Requirement: Reassign or discard a value without a place
The Placeholders panel SHALL list each value whose placeholder is gone, with the place it had, and the page SHALL say above the report that values have lost their place. The user SHALL be able to put the value on an unfilled placeholder of the report or to discard it. Discarding SHALL ask first. When the placeholder returns and is unfilled, the value SHALL be on it again.

#### Scenario: Reassign
- **WHEN** the user chooses an unfilled place for the value and chooses Reassign
- **THEN** that place has the value and the value is no longer listed without a place

#### Scenario: Discard
- **WHEN** the user chooses Discard and confirms
- **THEN** the value is removed from the browser

#### Scenario: Nowhere to put it
- **WHEN** the report has no unfilled placeholder
- **THEN** Reassign is off and Discard is available

#### Scenario: Placeholder returns
- **WHEN** a named placeholder is removed and then added again
- **THEN** it has its value again

### Requirement: Clear all values of a report
The Placeholders panel SHALL offer to clear all values of the open report, including those without a place, after a question that says how many there are and that they cannot be brought back.

#### Scenario: Clear
- **WHEN** a report has 6 values and the user confirms Clear all values
- **THEN** none of them is in the browser any more, and values of other reports are kept

#### Scenario: Nothing to clear
- **WHEN** the open report has no value
- **THEN** Clear all values is off
