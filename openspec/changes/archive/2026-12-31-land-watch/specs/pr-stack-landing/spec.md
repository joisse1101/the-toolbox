# Spec Delta

## ADDED Requirements

### Requirement: Land waits for the next merge by itself
After its summary the command SHALL start one background wait on the user's open requests, unless none is open. When a watched request leaves the open list, the command SHALL run its steps again in the same session, say which request is ready to merge next and start the wait again. No Claude run SHALL happen while the list stays the same.

#### Scenario: User merges the next request
- **WHEN** the user merges request 52 while the watch runs
- **THEN** the command SHALL prepare request 56 without being started again and give its merge command

#### Scenario: Request closed without a merge
- **WHEN** a watched request is closed without a merge
- **THEN** the command SHALL run its steps, find nothing merged, say which request closed and wait again

#### Scenario: Request waits for the word
- **WHEN** a request waits for the confirmation word and another watched request merges
- **THEN** the command SHALL prepare what the merge unlocked and show the waiting request again, still unpublished

### Requirement: The watch always ends with a message
The watch SHALL end when no open request of the user is left, when the host could not be read for 30 polls in a row, or when the user says stop. The command SHALL say that the watch ended and why. When something else stopped the wait, the command SHALL say so and name `/jois-git:land` to start it again.

#### Scenario: Stack is empty
- **WHEN** the last open request was merged
- **THEN** the command SHALL do its tidy-up, say that nothing is left and start no wait

#### Scenario: Host out of reach
- **WHEN** 30 polls in a row fail
- **THEN** the wait SHALL end, and the command SHALL report the host's last error and start no new wait

#### Scenario: Wait stopped by the system
- **WHEN** Claude Code stops the wait because memory runs low
- **THEN** the command SHALL say that merges are no longer noticed and how to start the watch again

### Requirement: Only one watch runs in a session
The command SHALL NOT start a second wait while one of its waits is running in the session. A new run SHALL replace the old wait, so that the watched list is the current one.

#### Scenario: Started twice
- **WHEN** the user types `/jois-git:land` while its watch runs
- **THEN** the command SHALL stop the old wait and end with one new wait

### Requirement: Land can run once
With the argument `once` the command SHALL do one run and start no wait.

#### Scenario: Single run
- **WHEN** the user types `/jois-git:land once`
- **THEN** the command SHALL do its steps, print the summary and leave nothing running

## MODIFIED Requirements

### Requirement: Land can be watched with a timer
The command SHALL be safe to run repeatedly: a run with nothing merged SHALL cost only reads, and a run that stopped for a word SHALL stop again at the same point until the user answers. The user MAY still run it on a timer by typing `/loop <interval> /jois-git:land once`.

#### Scenario: Repeated run with nothing to do
- **WHEN** the command runs twice in a row and nothing merged between
- **THEN** both runs SHALL change nothing

#### Scenario: Pending word survives the next run
- **WHEN** a changed update waited for the word and the next run starts
- **THEN** the run SHALL present the same stop again and publish nothing
