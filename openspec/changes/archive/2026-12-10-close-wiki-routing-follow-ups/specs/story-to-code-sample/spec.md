# Spec Delta

## ADDED Requirements

### Requirement: A built mock repo passes its own checks
A mock repo built at the `built` stage or any later stage SHALL pass `scripts/check_docs.py`, and a mock repo built at the `validated` stage SHALL be accepted by the archive command's currency check, with no hand fix. The script SHALL reach this by correcting what the rebuild changes, and SHALL NOT edit the saved stage files or `built.patch` in the sample folder.

#### Scenario: Validated stage passes the docs check
- **WHEN** the script builds the mock repo at the stage `validated`
- **THEN** `python scripts/check_docs.py` run inside it reports no problem, including for the page the built code adds to `wiki/`

#### Scenario: Recorded commits follow the rebuilt repo
- **WHEN** the script builds the mock repo at the stage `validated`
- **THEN** the `Reviewed commit` of `review.md` and the `Tested commit` of `validation.md` in the mock repo both equal `git rev-parse HEAD` there, so the archive command finds each current

#### Scenario: Saved stage files stay as recorded
- **WHEN** the script has built a mock repo at any stage
- **THEN** every file under the sample's `stages/` folder is byte-for-byte what it was before the run

#### Scenario: Earlier stages keep their recorded text
- **WHEN** the script builds the mock repo at a stage before `built`
- **THEN** no commit id is rewritten, because no stage before `built` records one
