# Document Editor

The Document editor is the viewer's second tool. It shows the Markdown reports of one folder on this computer, rendered, and keeps the open report up to date while something else edits it. You can comment on the text of a report and hand the open comments to Claude. You can also fill its placeholders with private values that stay in your browser, and make a Word file or a PDF of the report. The viewer never changes a report. The only files it writes in that folder are the one that holds the comments and, when git needs it, the folder's `.gitignore`. Start the viewer as [Viewer Guide](Viewer-Guide.md#run-the-portal) says, then choose **Document editor** on the home page or open `/docs-editor`.

| I want to | Do this |
| --- | --- |
| Read a folder's reports | [Link the folder](#link-a-folder), then choose a report in the list |
| Comment on a sentence | [Select it and choose **Comment**](#comment-on-a-report) |
| Have Claude act on the comments | [Choose **Hand to Claude**](#hand-the-comments-to-claude) |
| Answer Claude, or close a comment | [Follow up](#follow-up) in the panel |
| See a report with real names or amounts in it | [Fill its placeholders](#fill-placeholders) |
| Get a Word file with the real values in it | [Choose **Generate Word**](#make-a-word-file-or-a-pdf) |
| Get a PDF of a report | [Choose **PDF** in the menu beside **Generate Word**](#make-a-word-file-or-a-pdf) |
| Understand why a comment was not saved | [Remove the private value](#a-comment-that-is-refused) |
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

## Fill placeholders

A **place** is one placeholder at one position in a report. The panel beside the report has a **Placeholders** tab next to **Comments**.

1. Choose **Placeholders**.
2. Type a value in a field. It is saved as you type, so there is no Save button.
3. To remove a value, empty its field. A field with only spaces counts as empty.

A named placeholder such as `<DEV1>` has one field, which fills every place of that name in this report. Another report has its own values. Each `[TBC]` has a field of its own, labelled with the heading above it and the words that name its place, such as "Budget, Staff Cost". Above the first heading below the title the label starts with "Cover". Equal labels get a number.

The report list shows how many placeholders of each report are unfilled, and the report's header how many are left to fill. A name counts once, and each `[TBC]` once. A report that cannot be read shows no number.

### Show values or placeholders

**Show**, in the report's header, switches between **Values** and **Placeholders**. A report with no value opens with placeholders, and the first value you type turns it to values. Once you choose one yourself, it holds for every report until you load the page again. With values shown, a filled place is marked and names its placeholder when you point at it. A comment made there stores the placeholder, never the value. The outline always shows the placeholders.

### Where values are kept

Values are kept in this browser's storage on this computer. They are not sent to the viewer's server and are not written to any file in the folder. The storage is not encrypted, so other software on the computer can read it.

A value belongs to the folder's path and the report's name, and to the browser and the address you use. Values seem to vanish when:

- you use another browser or browser profile, or a private window that was closed,
- you open the viewer on another port, whether `PORT` names it or the viewer picked it because port 3000 was taken, or on the Vite development server (port 5173 or a later one),
- the report is renamed or the folder is moved. Rename it back to see them again,
- you clear the browser's data for `localhost`.

When the browser refuses to store values, the panel says that they are lost when the page closes. When the saved values of a report cannot be read, the panel says so and leaves them as they are until you choose **Clear all values**.

### When a value loses its place

A value stays with its placeholder while the place can be told for certain from its label or from the words around it. When a change on disk removes the place, or leaves it unsure which place it is, the value is not moved. A warning shows above the report, and the panel lists the value under **Values without a place**, with where it was.

- To put it on an unfilled placeholder, choose it under **Put it on** and choose **Reassign**.
- To remove it, choose **Discard**. The page asks first.

When the same placeholder returns and is unfilled, the value is on it again by itself.

### Clear the values of a report

**Clear all values** removes every value of the open report, also those without a place. The page says how many there are and asks first. They cannot be brought back. Values of other reports stay.

## Make a Word file or a PDF

The button and its menu are in the report's header. The downloaded file has the report's name with `.docx` or `.pdf` in place of `.md`, and it is made from the report as it is on disk at that moment. The report itself is not changed.

1. Choose **Generate Word** for a Word file with your values. To get a PDF, choose the arrow beside it, then **PDF, keeps the placeholders**.
2. Wait while the page says which program is building the file. **Cancel** stops it. A PDF can take a minute, and a run that is not finished after 2 minutes is stopped.
3. Read the message about the download. It says how many values were filled in at how many places and which placeholders remain. **Show them** opens the **Placeholders** tab.

A Word file always gets your values, also while the page shows placeholders. A value you type while the file is being built still counts. The values are added by the browser after the file has arrived, so they are never sent to the server. A placeholder without a value stays as written, and the menu says how many there are.

A PDF keeps its placeholders, and no value is added to it. For a PDF with your values, save one from the filled Word file.

What a file holds differs from the page in two ways:

- An image appears as its description. A name such as `<DEV1>` in it gets its value, and a `[TBC]` in it stays. Nothing that a report names is read from your computer or fetched from the network.
- A placeholder inside code or inside the text of a link stays as written, as on the page.

The files look as Pandoc styles them, not as the page does.

### The programs that make the files

Pandoc makes the Word file, and LibreOffice turns that file into the PDF. Install both yourself; the viewer installs nothing. It looks for them on the program path (`PATH`) and in their usual install folders.

When a program lies elsewhere, give its full path in `viewer/viewer.config.yaml`, with the key `pandocPath` or `libreOfficePath`. The path must be absolute and name the program itself, such as `C:\tools\pandoc\pandoc.exe`. A path that names no program makes the program count as missing, so that a typing error is seen, and the page names the key. The page cannot change these keys.

Without Pandoc, **Generate Word** is off and a message says what to do. Without LibreOffice, only the PDF is off, and the menu says so. After you install a program or edit the config, choose **Check again**. The viewer does not need a restart.

### When a value cannot be placed

Pandoc makes the Word file from the report, so the browser has to find each filled placeholder again in that file. When it cannot tell the place for certain, nothing is downloaded. The message names each such placeholder, never its value, with one of these reasons:

- the Word file has fewer places of this name than the report,
- the Word file has no `[TBC]` left at this place,
- two places in the file look the same.

Choose **Download without these values** to get the file with all other values; those placeholders stay as written, and you can type them in the Word file yourself. Or choose **Cancel**, change the words around the placeholder in the report so that they differ from the words around the others, and generate again.

### When making a file fails

When Pandoc or LibreOffice ends with an error, nothing is downloaded. The page shows the program's exit code and messages, with **Try again**. Only one file is made at a time, so a second run, such as one from another browser tab, is refused until the first has ended.

## What is shown as text

A report cannot run anything in the page or make it fetch anything, so some parts of the Markdown show as plain text:

- HTML shows exactly as written, including a tag such as `<br>`.
- An image shows as its description and address, and is never loaded.
- A link is active only when its address starts with `http:`, `https:`, `mailto:` or `#`. Any other link, such as one to another file in the folder, shows as text.

## Comment on a report

1. Select text in the report. A **Comment** button appears beside the selection; pressing Enter does the same. Copying the text works as before.
2. Choose **Comment**. A box opens below the text, with the quoted text and the heading above it.
3. Type the comment and choose **Save comment**. **Cancel** closes the box, and so does Escape while nothing is typed.

The commented text is highlighted and gets the comment's number. The panel beside the report lists the comments in number order, and choosing a comment there or in the report marks it in both places. A comment keeps its number, also when another one is deleted. The report list and the report's header show the number of open comments.

A comment is **Open** until Claude handles it, then **Addressed**, and **Resolved** once you close it. You can edit or delete your comment while it is Open, and your own replies at any time. Claude's replies cannot be changed or deleted. Resolved comments are hidden until you choose **Show resolved**.

If the report changes while you type and the selected text is gone, the box moves above the report and says so. Your text is kept. Select other text, and then save.

### A comment that is refused

Comments, replies and edits are written to a file in the folder, so one that holds a private value is not saved and not sent. When you choose the save button, the page says which placeholder the value belongs to, never the value. A value saved for another listed report of the folder counts too, and the message then names that report.

- Choose **Replace with** to write the placeholder in place of the value, then save. When the text holds another value, the message moves on to that one.
- Or change the words yourself. While a text is refused it is checked as you type, and the save button comes back when the value is gone.
- **Cancel** drops the text.

A value is found as a whole word, in any letter case. So a value `5` does not stop "15 May", but it does stop "5 rows": replace it or use other words. The check does not find:

- the value written another way, such as only a first name, another spelling or `1200` for `1,200`,
- a value with letters or digits joined to it, such as `alices` for `alice`,
- the values of a report that was renamed or deleted, or that lies in another folder,
- the values of a report whose saved values cannot be read,
- a value in comments that were saved before you typed it in a field, and in the report itself, which the quoted text of a comment is taken from.

## Hand the comments to Claude

The viewer does not start Claude. It gives you the command to run.

1. Choose **Hand to Claude**. It is off when the report has no open comment.
2. Choose **Copy**. If the browser refuses the clipboard, the command is selected for you to copy by hand.
3. Paste the command, such as `/jois-doc-comments week`, into Claude Code started in the linked folder.

The command comes from the `jois-doc-comments` skill, so the skill must be installed where Claude Code can find it (see the [Toolkit Guide](../toolkit/Toolkit-Guide.md)). Claude reads every open comment with its replies, edits the report and records a reply for each. Text you typed but did not save is not handed over, and the page asks before it goes on.

## Follow up

While the page is visible, Claude's answers show within a few seconds, with a notice that counts the addressed comments. A reply from Claude shows the words it removed and added. When Claude could not handle a comment, it shows **Claude asks:** and the comment stays Open. Reply, and hand over again.

- **Reply** adds to the thread. A reply to an Addressed or Resolved comment opens it again.
- **Resolve** closes a comment, and **Resolve all addressed** closes all Addressed ones of the report.
- **Reopen** puts an Addressed or Resolved comment back to Open.

## Text you have typed

A comment, reply or edit that you have typed stays while the page reads the file again, and when you open the **Settings** tab. The page asks before you open another report (also with the Back button) or change the folder, and the browser warns before a reload or close. Leaving the Document editor for another page of the viewer drops the text without a question.

## Where comments are kept

The comments of all reports of a folder are in `.doc-comments.json` in that folder. It is meant to stay out of git, so in a git repository the viewer adds it to the folder's `.gitignore` before it saves, when git does not ignore it yet. If git already tracks the file, the page warns you. Because the file is not in git, the comments are lost when the folder is deleted. A renamed report does not show the comments made under its old name.

## When a comment loses its place

The highlight follows the commented text when other parts of the report change, and moves to Claude's new text after an edit. When the text cannot be found, the comment says **Lost its place** and is not tied to any text. It stays in the panel with its replies.

## When the comments file cannot be read

If `.doc-comments.json` is not valid, cannot be read or is a link that leads outside the folder, the report still shows, but adding, changing and handing over comments are off. The viewer never overwrites such a file. Choose **Open folder**, repair or remove the file, then choose **Try again**.

## When a report changes on disk

While the page is visible, it reads the open report again every few seconds, so a saved change appears without any action from you and without moving your place. When you return to the browser tab, the page also reads the list of reports again. If a read fails, the last text stays on screen with a message, and the next successful read removes the message.

## Checked and unchecked

Checked by the automated tests: which files the server lists and serves, which folders it refuses, how a report's Markdown is turned into the page's elements, what stays on screen after a failed read, how comments are stored, found again and highlighted, which changes to them the server refuses, how git is kept from the comments file, what a reload does to an open comment box, and the hand-over command. For placeholders they cover where each place is and its label, how values are stored, moved and resolved after a change, the unfilled counts, the refusal of a comment that holds a value, and that no request holds one. For making files they cover how the server finds the programs, runs them, stops them and refuses requests, with stand-ins in place of Pandoc and LibreOffice, how a value is matched to its place and written into a Word file, what the messages say, and that no request holds a value. The type check and the linter pass on the page's code.

Checked in a browser: the reading screens were compared with the design files at widths of 1440 and 390 pixels, in light and dark. A reload after an edit, a failed read, HTML shown as text, the Back button and refused folders were also tried there.

For commenting, these worked at 1440 pixels, in light and dark: selecting with the mouse, copying, saving, a scripted keyboard selection, typed text kept over a reload and a tab switch, choosing a comment on either side, reply, edit, delete, resolve, resolve all, reopen, the question before another report opens or on Back, the hand-over dialog with copying and a simulated refusal of the clipboard, the notice, the warning that git tracks the comments file, and an unreadable comments file with **Try again**. The layout was looked at for some screens at 1000 and 390 pixels.

For placeholders, a browser check on 2026-12-23 at 1440 pixels, in light and dark, covered filling, switching, a value without a place, reassign, discard, clear, a refused comment, reload, browser restart, two tabs and an unreadable entry. No request or file held a value.

For making files, a browser check on 2026-12-24 at 1440 pixels, in light and dark, compared the button, its menu and the messages with the design files. It covered the keyboard, **Cancel**, **Try again**, **Show them** and **Check again**, and most screens at 390 pixels. A failed program, a run over the limit and a value that cannot be placed were simulated answers. With the real Pandoc 3.9 and LibreOffice, a made-up report became a Word file with every value at its place and a PDF with none. LibreOffice opened the Word file, no request held a value, and nothing was left behind after a cancelled run.

The `jois-doc-comments` skill was run once on a made-up report. It handled a rewrite, a removal, a missing fact and a request to run a command correctly.

Unchecked: opening a made file in Microsoft Word, and the messages with a screen reader. Also unchecked: a real keyboard selection in the browser's caret browsing mode, the first-use screen, what **Open folder** does and the messages when a save fails. Also linking a real folder through the browser, and a file link that leads outside the folder, because the Windows user who ran the checks may not create one.
