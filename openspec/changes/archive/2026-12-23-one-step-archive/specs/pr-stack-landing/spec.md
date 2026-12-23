# Spec Delta

## REMOVED Requirements

### Requirement: Land starts archive cleanup for merged slices
**Reason**: Archive reduces a slice before the PR opens, so a merge leaves nothing to clean.
**Migration**: Run `remove-working-files.mjs <backlog> <slice>` once for a slice archived earlier that still has its files.
