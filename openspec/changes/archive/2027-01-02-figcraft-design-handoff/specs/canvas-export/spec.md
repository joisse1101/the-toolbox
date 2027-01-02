# Spec Delta

## REMOVED Requirements

### Requirement: The script knows whether an export is still current
**Reason**: Planning and issues take screens from the FigCraft file on disk, which is always current. Only the converter still reads an export, once.
**Migration**: Convert the claude.ai canvas with `jois-figcraft-convert`. The commands `accept` and `status` of the export script are removed.
