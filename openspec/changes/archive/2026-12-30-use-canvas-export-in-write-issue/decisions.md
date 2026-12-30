# Decisions

- take-it-away: Does the hands-off export stay as a first try? | yes, no | no, the canvas export is the only way | The user chose the native export, and the hands-off way lost content without a stop.
- take-it-away: Who writes the zip? | `Compress-Archive` and `zip`, the script | the script | PowerShell 5.1 writes `\` in zip paths, and the pack needs its folders.
- take-it-away: Can the user continue with a refused screen? | yes, no | no | It holds a claude.ai link, and the attachment can be public.
- run: How are screens of two canvases zipped? | one zip, one zip per canvas | one zip per canvas | Two canvases can hold different files at one path; added to the spec.
- archive: Which change is archived? | the active changes | use-canvas-export-in-write-issue | It is the name the run gave.
- archive: Sync the delta specs into the main specs? | sync, archive without syncing | sync | Run mode answers yes.
