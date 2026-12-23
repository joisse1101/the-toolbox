# Document Editor

The Document editor is the viewer's second tool. It shows the Markdown reports of one folder on this computer, rendered, and keeps the open report up to date while something else edits it. It only reads: it never creates, changes or deletes a file in that folder. Start the viewer as [Viewer Guide](Viewer-Guide.md#run-the-portal) says, then choose **Document editor** on the home page or open `/docs-editor`.

| I want to | Do this |
| --- | --- |
| Read a folder's reports | [Link the folder](#link-a-folder), then choose a report in the list |
| Jump to a part of a report | Choose its heading in the outline |
| Read reports from another folder | Choose **Change folder** |
| See a file added to the folder | Choose **Refresh** |
| See where the reports come from | Open the **Settings** tab |

## Link a folder

A **report** is a file ending in `.md`, in any letter case, that lies directly in the linked folder. Files in subfolders are not listed.

1. Open the Document editor. With no folder linked, it asks for one.
2. Type the folder's absolute path, such as `C:\Users\<you>\reports`, in **Folder path**.
3. Choose **Link folder**.

The viewer remembers the folder on this computer, as the `docsFolder` key of its config file. **Change folder** links another one in its place, and **Cancel** keeps the current one.

Some folders are refused: a path that is not absolute, a file, a folder that does not exist or cannot be read, a drive root, a system folder, your home folder itself, and any folder inside the viewer's repository. The reason shows beside the field, your typed path stays, and the earlier folder stays linked. When a linked folder is later deleted or renamed, the page shows its path with a message and lets you link another.

## Read a report

The first report in the list opens by default. The page address names the open report, so reloading the page or using a bookmark shows the same one, and Back returns to the report before. When the address names a report that is no longer in the folder, the page says so and the list stays usable.

The outline beside the report lists its headings. A single top-level heading that opens the report is its title, so the outline leaves it out.

Placeholders are highlighted: `[TBC]`, and a name in angle brackets written in capitals, such as `<DEV1>`. A placeholder inside code or inside the text of a link is not highlighted.

## What is shown as text

A report cannot run anything in the page or make it fetch anything, so some parts of the Markdown show as plain text:

- HTML shows exactly as written, including a tag such as `<br>`.
- An image shows as its description and address, and is never loaded.
- A link is active only when its address starts with `http:`, `https:`, `mailto:` or `#`. Any other link, such as one to another file in the folder, shows as text.

## When a report changes on disk

While the page is visible, it reads the open report again every few seconds, so a saved change appears without any action from you and without moving your place. When you return to the browser tab, the page also reads the list of reports again. If a read fails, the last text stays on screen with a message, and the next successful read removes the message.

## Checked and unchecked

Checked by the automated tests: which files the server lists and serves, which folders it refuses, how a report's Markdown is turned into the page's elements, and what stays on screen after a failed read. The type check and the linter pass on the page's code.

Checked in a browser: the screens were compared with the design files at widths of 1440 and 390 pixels, in light and dark. A reload after an edit, a failed read, HTML shown as text, the Back button and refused folders were also tried there.

Unchecked: linking a real folder through the browser, and a file link that leads outside the folder, because the Windows user who ran the checks may not create one.
