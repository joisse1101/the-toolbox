# Spec Delta

## ADDED Requirements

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
