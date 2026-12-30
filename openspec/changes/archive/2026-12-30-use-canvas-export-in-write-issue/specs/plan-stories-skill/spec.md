# Spec Delta

## REMOVED Requirements

### Requirement: The artboard bundle script makes a board open on its own
**Reason**: Its last caller now uses the canvas export.
**Migration**: The capability `canvas-export`.

### Requirement: The bundle script tells a leftover from a note
**Reason**: The script is removed.
**Migration**: "A screen with a private link is not packed" and "The export script checks each screen in a browser" of `canvas-export`.

### Requirement: The bundle script includes the canvas files a board links
**Reason**: The script is removed.
**Migration**: "The export script packs the named screens" of `canvas-export`.

### Requirement: The bundle script names what is missing
**Reason**: The script is removed.
**Migration**: "The export script checks each screen in a browser" of `canvas-export`.

### Requirement: The bundle script can name the canvas in its file names
**Reason**: The script is removed, and each canvas has its own folder.
**Migration**: "Plan saves the packed screens as the design copies".
