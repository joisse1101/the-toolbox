# Spec Delta

## MODIFIED Requirements

### Requirement: Placeholders are visible and highlighted
The Document editor SHALL show and highlight each `[TBC]` and each named placeholder: a capital letter followed by capitals, digits, `_` or `-`, inside angle brackets. A filled placeholder MAY show its private value instead, highlighted in another way. Text inside code, and `[TBC]` used as the text of a link, SHALL NOT count as a placeholder.

#### Scenario: Named placeholder in a sentence
- **WHEN** a report contains `<DEV1> finished the import`
- **THEN** `<DEV1>` is shown and highlighted, and the rest of the sentence is shown as normal text

#### Scenario: Named placeholder alone on a line
- **WHEN** a line holds only `<LEAD>` and the next line holds `**Summary**`
- **THEN** `<LEAD>` is highlighted and Summary is shown in bold

#### Scenario: Placeholder in code
- **WHEN** a report contains `[TBC]` inside a code block
- **THEN** it is shown as code without a highlight
