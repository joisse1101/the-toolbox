# Spec Delta

## ADDED Requirements

### Requirement: The export includes the canvas files a board links
When the bundle script names missing canvas files, the command SHALL download those the canvas holds into `.scratch/<name>-design/raw/` and run the script once more before it reads the exit code as final. The zip SHALL hold every file the script wrote.

#### Scenario: Canvas with its own stylesheets
- **WHEN** the named boards link three stylesheets stored on their canvas and nothing else is missing
- **THEN** the command SHALL fetch them, bundle again, and present the draft without asking for a canvas export

#### Scenario: Still missing after the second run
- **WHEN** a file the script names is not on the canvas or cannot be downloaded
- **THEN** the command SHALL name it and ask the user to choose, as for any leftover

#### Scenario: Files in the zip
- **WHEN** the script copied two canvas stylesheets beside `design-system.css`
- **THEN** the zip SHALL hold them at its top level, and the reply that presents the draft SHALL list them

#### Scenario: Secret in a copied file
- **WHEN** a copied canvas file holds an API token
- **THEN** the command SHALL NOT present the draft and SHALL name the file and the line
