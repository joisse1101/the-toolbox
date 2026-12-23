# Decisions

## Task 1.1: what the download does (checked 2026-12-23 on mock artifacts)

The mock artifacts are one canvas and one design system, both made from their claude.ai types and holding made-up content.

- Where the files land: under the session's own temporary folder, outside the project, in `artifact-files/<artifact id>/`. Each tool result prints the full path of each file.
- How they are named: by their served path, so a board keeps its `<stem>.dc.html` name.
- Checksums: the board, `canvas.json` and `bundle.css` all match the sha256 that `list_files` gave.
- Refusals: none, for the canvas or the design system, both owned and written only by the user. A canvas that someone else has written to was not tried.

`bundle-artboard.mjs` bundled the downloaded board with the downloaded stylesheet with no unfilled hole.

## Run choices

- run: task 1.1 needs a test canvas | create a mock one, use a link, skip | create a mock one | the user chose it
- run: hand every task group to task-applier | task-applier, this session | this session for task 1.1 | the task needs a question to the user and artifact tools that task-applier does not have
- run: task 2.4 needs a plan run with the replacement tools, which only an interactive session has | one run, two parts | two parts | this session did the copy steps on the mock slice by the edited skill text (three boards downloaded, one written, checksums equal, `copies:` went from `no copy` to a path for all four), and a headless run of version 1.22.0 showed the question and the closing report
- run: archive asked which change to archive | the named change, another | save-plan-design-copies | the run was started for it
- run: archive asked whether to sync the delta spec into the main spec | sync now, archive without syncing, cancel | sync now | the run mode's default
