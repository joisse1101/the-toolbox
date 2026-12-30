# Decisions

- take-it-away: Does the hands-off export stay as a first try? | yes, no | no, the canvas export is the only way | The user chose the native export, and the hands-off way lost content without a stop.
- take-it-away: Who writes the zip? | `Compress-Archive` and `zip`, the script | the script | PowerShell 5.1 writes `\` in zip paths, and the pack needs its folders.
- take-it-away: Can the user continue with a refused screen? | yes, no | no | It holds a claude.ai link, and the attachment can be public.
