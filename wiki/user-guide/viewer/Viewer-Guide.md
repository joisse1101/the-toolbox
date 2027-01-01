# Viewer Guide

The viewer is a local web page, titled Toolbox, with two tools: the backlog portal, for editing the user-story backlogs of a project, and the [Document editor](Document-Editor.md), for reading a folder of Markdown reports, commenting on them, handing the comments to Claude, filling their placeholders with values that stay in the browser and making Word or PDF files of them. The portal saves every edit to plain CSV files that Excel can open, and the story skills (see [Story Skills](Story-Skills.md)) write their suggestions into the same files, so the portal and the skills never talk to each other directly. This page says how to start the viewer and what each tab of the portal shows and edits. The step-by-step routines are on [User Flows](User-Flows.md).

## Words used on this page

A **backlog** is one folder of the data folder that holds a `user-stories.csv`. A **story** is one row of it, written as "As a ..., I want ..., so that ...", with acceptance criteria. Stories are grouped into a **feature**, and features into an **epic**. The **data folder** is the folder the portal reads and writes, and a **code base** is a project folder that keeps its backlogs in a `.plans` folder inside it. The layout of the data folder is on [Data Folder](../../contributing/viewer/architecture/Data-Folder.md). The rules for good epics, features and stories are in `viewer/shared/guidelines/product-backlog.md`, and the portal shows its sizing guideline next to the points selector.

## Run the portal

Run the commands from `viewer/`, which holds `package.json` and `node_modules/`. `npm install` once, then `npm start`: it builds the page if needed, starts the server on `127.0.0.1:3000` and opens the browser. `npm start -- --dev` runs the Vite development server with hot reload instead. After you change anything under `viewer/frontend/src/` or `viewer/shared/`, run `npm run build` before the server shows the change.

When port 3000 is taken, for example by a viewer that is already running, the new copy starts on the next free port, says that port 3000 is in use, and opens the browser there. The other program keeps running. The browser keeps stored data, such as [placeholder values](Document-Editor.md#where-values-are-kept), separately for each port, so what you typed on port 3000 does not show on another one. Set `PORT` to choose the port yourself: the viewer then uses that one only, and stops with a message when it is taken.

The server serves the folder named by `dataDir` in `viewer/viewer.config.yaml`, or by `codeBase` (then `<code base>/.plans`). Without a config file the folder is `viewer/data/`. The file `VIEWER_CONFIG` names, when set, is read instead of the config file. You can switch the folder from the Settings tab without editing the config by hand.

## Addresses

The viewer is one page, and each part has its own address that you can bookmark, reload or reach with the browser's Back and Forward buttons:

- `/` is the home page, titled Toolbox, with a link to each tool.
- `/docs-editor` opens the [Document editor](Document-Editor.md).
- `/backlog` opens the Editor, at `/backlog/editor`.
- `/backlog/editor`, `/backlog/stories`, `/backlog/graph`, `/backlog/proposed`, `/backlog/lexicon`, `/backlog/review` and `/backlog/settings` open the tab of that name.
- `/backlog-portal/` still works: it sends you to `/backlog`.

Choosing a tab changes the address and adds a history entry, so Back returns to the previous tab. When the address names a tab that cannot be shown, the portal replaces the address without adding a history entry. With no backlog open every tab but Settings has nothing to show, so the address becomes `/backlog/settings`. With no review file, `/backlog/review` becomes `/backlog/editor`. An address that names no tab shows the Not Found page.

## The top of the page

The header shows the project name and a save chip with three states, "Saved", "Saving" and "Save failed". Every tab saves by itself shortly after you stop typing, so there is no Save button. When a save fails, for example because the file is open in Excel, the unsaved edits stay on screen and the portal retries until the file is writable. The browser also warns if you close the tab while a save is pending.

The file bar under the header holds a project dropdown, the backlog dropdown, the backlog name (edit it and leave the field to rename the backlog), the **Initials** box (see [Story IDs, dependencies and frozen stories](#story-ids-dependencies-and-frozen-stories)), **New**, **Open folder** and a refresh button. New creates a backlog called `new-backlog` (`new-backlog-2` and so on when the name is taken) with empty starting files, opens it with one blank story and puts the cursor in its name. It never copies the backlog that is open. Open folder opens the data folder in Windows Explorer. Refresh re-reads every file from disk; the portal also does this when you return to the browser tab, and unsaved local edits win over what is on disk. When the data folder holds no backlog but holds the older layout, the file bar says so and points to the Settings tab.

The project dropdown lists the saved projects, with **Add Project...** first. Choosing a project saves its path as the active one and reloads the portal, and no file is touched. A project whose folder is gone is shown disabled. Add Project links a code base, with an optional name, and offers to create `.plans/` and a first backlog when it has none, or it creates a new project in `viewer/data/<name>`. The list of projects is the `projects` key of the config, described on [Data Folder](../../contributing/viewer/architecture/Data-Folder.md).

The keyboard shortcuts are listed behind the keyboard button in the header. Alt+N adds a story and Alt+D deletes the selected one, both only on the Editor tab. Ctrl+Up and Ctrl+Down select the previous and next story, and Alt+Shift+N creates a new backlog from any tab. On a Mac, Option replaces Alt.

## Editor tab

The Editor edits the stories of the open backlog in the file `<backlog>/user-stories.csv`. On the left the story list is grouped as epic, then feature, then story. Each epic and feature head folds and unfolds, and the folds are remembered per backlog in the browser. Two buttons fold every epic or every feature at once. Dragging a story reorders it inside its epic or moves it to another epic, and dragging an epic or feature head moves the whole group. A story row shows its ID, title, sprint points, a count of open review suggestions and a count of open questions.

Story IDs such as `B1-IAM-0003` are derived from the backlog's initials, the epic's initials and the story's position in the epic, so the ID of a story that is not frozen changes when stories are added, deleted, reordered or moved. The portal rewrites every `Depends On` link so that it follows its story. The **Renumber** button puts each feature's stories together in the order shown and renumbers them. This is why the skills and the portal name a story by its title and not by its ID alone.

A story with no epic has no ID yet, and one is assigned once an epic is set. The form on the right holds these fields:

- Epic, Feature and Title, with suggestions drawn from the names already in the backlog.
- The user story, split into "As", "I want" and "So that", with a preview of the single cell it is saved as.
- Sprint points on the scale 1, 2, 3, 5, 8, 13, 21, 34 and 55 (the buttons above 13 warn that the story should be split). An older file with a Priority column loses it when the portal opens the file.
- User acceptance criteria, each as Given, When and Then, which can be added, removed and reordered by dragging.
- Depends On, which lists the stories this one depends on and the stories that depend on it. A choice that would close a cycle is not offered.
- Notes, and Clarifications as numbered questions with answers, where an empty answer is an open question.

The story header has a **No design needed** checkbox, off by default, for a story that never needs screens (a data fix, a background job). Ticking it saves the mark with the story, and the Stories tab then shows No design needed in its Status column, unless the story is frozen. On a frozen story the checkbox is disabled and shows its saved value. On a phone the header controls wrap onto several lines, and the Stories table keeps all its columns and scrolls sideways.

A **frozen** story shows a snowflake mark in the list and says in its form that it is frozen and read-only: every field is read-only, and it cannot be dragged, moved to Proposed or deleted. The form has no control that freezes or unfreezes a story. **Move to Proposed** takes an unfrozen story out of the backlog and puts it in the Proposed tab under a new placeholder ID. **Delete story** removes it after a confirmation. When the review has suggestions for the open story, they appear next to the field they concern with Apply and Dismiss buttons; on a frozen story Apply stays off.

## Story IDs, dependencies and frozen stories

A story with an Epic has an ID such as `B1-IAM-0003`: the backlog's initials (`B1`), the initials of the epic's words (`IAM`), then the story's position within its epic, which is the row order. A new story goes to the bottom of its epic. If two epics have the same initials, the later one gets a digit added (`DD`, `DD1`).

The ID of a story that is not frozen is not fixed. It is recomputed when stories are added, deleted, reordered or moved to another epic, and when a file is opened, so reordering rows in Excel also renumbers them. Links in `Depends On` (IDs separated by `;`) are rewritten to follow their story, so they keep pointing at the same story. An ID quoted outside the file, in chat or in a ticket, can go stale until the story is frozen. To reorder stories, drag them in the Stories panel of the Editor tab, and drop onto another epic's group to move the story to that epic. The first time an older backlog is opened, its initials are saved, every ID gets them, and the file is saved with the new `ID` and `Depends On` columns and without the old `Locked` column.

A `Depends On` entry may also name a story of another backlog in the same data folder, which is possible because IDs are unique across backlogs. Every save that changes IDs, whatever the cause (adding, deleting, reordering, moving, Renumber, a new epic, accepting proposed stories, Move to Proposed, a change of initials, or the renumber when a backlog is opened), updates those links too. The portal rewrites the `Depends On` of the other backlogs' stories and proposed stories and their open review rows, and a link to a story that no longer exists is dropped. The open backlog's own proposed stories and review rows follow the same change. A save counts as complete only when every backlog is updated, so the chip stays on **Saving** until then. If another backlog's file cannot be written, for example because it is open in Excel, the chip turns to **Save failed**, the message names the backlog and the file, and the portal retries on its own, only for the backlogs that failed. A backlog that is already updated is never rewritten again. The page asks before it closes while an update is waiting.

The Editor opens one backlog, so it reads the other backlogs of the data folder (read-only) to understand such a link. In **Depends on**, a link to a story of another backlog shows its code, its Title and the backlog's name instead of "No story has this ID"; it is not a button, because the story is in another backlog. In **Required by**, the stories of other backlogs that depend on the open story are listed after the open backlog's own, each with its backlog's name. A link to a code that no backlog holds is still shown as missing. The portal reads the other backlogs again when a backlog opens, after each update of the other backlogs finishes and after each migration; a change made outside the portal shows after the next open.

**Initials** start the ID of every story of a backlog, so IDs are unique across the backlogs of one data folder. They are 1 to 6 letters or digits, start with a letter, have no hyphen and are stored in uppercase in `backlog.json` in the backlog's folder. A new backlog gets the lowest `B<n>` that no other backlog uses. Edit them in the **Initials** box next to the backlog name: the change is committed when you leave the box, the IDs of the stories that are not frozen follow, and every `Depends On` entry that named an old ID is rewritten to the new one. A value that is not valid, or that another backlog already uses (or whose frozen IDs start with it), is refused with a message that names that backlog, and nothing changes. The check looks only at the backlogs of the data folder being served. Renaming a backlog does not change its initials.

A **frozen** story is reference only. Only the `jois-story-plan` skill freezes stories, after you confirm a slice, so the portal has no lock, unlock or freeze control, and nothing in the system unfreezes a story. A frozen story keeps its ID for good, and its number is never given to another story, so numbering can have gaps. Its epic keeps the prefix written in its ID, so the other stories of that epic use that prefix. A change of initials leaves its ID alone, so a backlog can hold frozen IDs that start with earlier initials. It is read-only in every field, cannot be dragged, moved to Proposed or deleted, is not submitted for review (`jois-story-review` still reads it for context), and a change to it needs a new story that supersedes it (a later change defines that). Another story can still list it in its `Depends On`. The state is stored in the `Frozen` column as `Yes`. The old `Locked` column is ignored when a file is opened and dropped when it is saved, and no story becomes frozen because of it. A freeze made by mistake is undone only by editing the `Frozen` cell in the CSV by hand, because read-only is a rule of the portal and not of the file. The review no longer writes `unlock` rows; one already in a review file is shown as out of date and can only be dismissed.

## Stories tab

The Stories tab shows every story in one read-only table: ID, epic, feature, title, points, depends on and status. Click a column header to sort ascending, then descending, then back to backlog order, and drag a column border to resize it (double-click fits the column to its text). The search box looks for a word in any field of a story, and three filters narrow it by epic, feature and [status](#filtering-by-status). Clicking a title opens the story in the Editor.

### The Status column

The **Status** column shows how far each story has got, as a word with an icon. A story gets the first status that applies, in this order: Built, Planned, No design needed, Design in progress, Design complete, Not started. The tooltip says what the status means and names the next step. It shows on hover and when the cell has keyboard focus. A status is blank only while the files are being read or when [its file cannot be read](#when-a-file-cannot-be-read).

| Status | What it means | Next step |
| --- | --- | --- |
| Not started | The story has no design and is not frozen. | `jois-story-design`, or tick **No design needed** in the Editor tab when it has no screens |
| Design in progress | The story changed after its design, or the design has gaps. | `jois-story-design` |
| Design complete | The design matches the story and every criterion has an artboard (a failure criterion needs one whose name holds `error`), except a criterion the design marks `no-screen` because it has nothing to draw. | `jois-story-plan` |
| No design needed | You ticked **No design needed** on the story in the Editor tab. | `jois-story-plan` |
| Planned | The story is frozen. A [warning](#the-warning-on-a-planned-story) beside it means the design has gaps. | `/jois-code:apply`, after `jois-story-design` when there is a warning |
| Built | The story is frozen and its slice is archived. | Nothing left to do |

The design statuses come from the backlog's `design-index.csv`, the file the `jois-story-design` skill writes, which the viewer reads and never changes. A Design in progress tooltip lists what changed since the design (the old title, and the criteria removed and added) or, for an unchanged story, the criteria without an artboard or without an error screen. A `no-screen` criterion is never listed as either. The status follows the stories in memory, so rewording a criterion in the Editor tab shows Design in progress as soon as you switch to this tab, before the autosave. Design complete means that the index is complete and matches the story. It does not mean that you signed the design off, because the skill writes the rows while its review rounds are still running. A **No design needed** mark wins over any design rows the story has.

A frozen story is Built when a finished slice of its backlog lists it by ID and title and no unfinished slice lists it. A slice is finished when its folder holds `ARCHIVED.md` and no `tasks.md`, whether or not archive moved it to `slices/archived/<slice>/`. Built follows the data folder the viewer serves, so a story reads Planned until that folder holds the archived slice, for example while the archive commit is still on another branch.

Earlier versions had a Design column instead. Its Designed is now Design complete, its Out of date and Gaps are both Design in progress, and its Not needed is No design needed.

Sorting by the Status header orders the statuses as in the table, with blank cells last in both directions.

#### The warning on a Planned story

A Planned story whose design has gaps shows a warning sign (⚠) beside its status, which a screen reader reads as "Warning: the design has gaps". A gap is a criterion without an artboard, or a failure criterion without an error screen. The tooltip says the story is planned and frozen, lists those criteria, and says to fill the gaps with `jois-story-design` before `/jois-code:apply`. The status stays Planned, so the Status filter and the sort order treat it like any other Planned story.

No warning shows on a Built story, on a story marked **No design needed**, on a story with no design rows, or while `design-index.csv` cannot be read. A story changed after its design shows the warning only when its design rows also have a gap.

### Filtering by status

The **Status** button beside Epic and Feature opens a list of the six statuses with tick boxes. The table shows the stories with a ticked status, and every story when none is ticked. The filter combines with the search and the other two filters, the count and the X button cover it, and it is not saved.

1. Open the list with the **Status** button.
2. Tick one or more statuses, such as Design complete and No design needed to see what is ready to plan.
3. Close the list with Escape or by clicking outside it.

### When a file cannot be read

The design index and the slices are read when the backlog opens, when the browser tab regains focus and on Reload. A backlog with no `design-index.csv` shows no message.

A `design-index.csv` that cannot be read or parsed shows one warning above the table that names the file and the reason, such as the row with a Kind other than `main`, `failure` or `no-screen`, or a `no-screen` row that names an artboard. Built, Planned and No design needed still show, and every other status is blank. The filter disables Not started, Design in progress and Design complete, and ignores their ticks until the file can be read. When the slices, or the `source.json` of a finished slice, cannot be read, a second warning names what could not be read, and some built stories may show as Planned.

The tick boxes drive bulk actions on the selected stories: set Epic or Feature on all of them (confirmed first, because it cannot be undone and a new epic renumbers stories), delete, or **Migrate** them to another backlog of the data folder. Frozen stories are marked with a snowflake and cannot be ticked: their checkbox is disabled (hint: "A frozen story cannot be changed in bulk"), select-all and shift-click ranges skip them, and a story that becomes frozen while ticked drops out of the selection. The select-all box counts as fully ticked when every non-frozen row shown is ticked, and is disabled when every row shown is frozen. Shift-click ticks a range, and ticks the search or filters hide are left alone by select-all.

**Migrate (N)** moves the N ticked stories shown into another backlog of the same data folder. It is disabled, with a hint, when no ticked story is shown or when the project has no other backlog. Ticked stories hidden by the search or filters stay ticked and are not moved. A dialog lists the other backlogs as `name (initials)`, and its Migrate button stays disabled until one is chosen. A confirmation then names the number of stories, the target and that they get new IDs there, and how many open review suggestions on them move with them. There is no undo. The portal writes the target backlog first and changes the open backlog only after that worked, so if the target file is locked (for example open in Excel) nothing changes, the stories stay ticked and the note names the locked file. Each moved story goes after the last story of its Epic in the target (or at the end), and extra columns of the source are added to the target. Links to the moved stories, in this backlog and in every other one, follow them to their new IDs. The open review suggestions of the moved stories move to the target's review file (created when the target has none): each row names the story's new ID, a split moves whole, and a Group name the target already uses becomes the first free `<name>-2`, `-3` and so on. Applied and dismissed suggestions stay in the open backlog's review file. The target's review file is written after the target backlog; if that write fails (for example the file is open in Excel), the open backlog and its review file are unchanged, and the note says the stories are now in both backlogs. The result shows in the bar above the table, for example "3 stories moved to payments as B2-C-0004, B2-C-0005 and 1 more." If a third backlog's file is locked, the save chip shows "Save failed" with the file name and recovers by itself once the file is closed.

## Graph tab

The Graph tab draws the dependencies between stories as a graph that you can zoom, pan and edit. Stories are grouped into clusters of linked stories, and a colour bar on each node shows its epic. To add a dependency, drag from the dot on a story onto the story it depends on, or select a story, press **Link** and click the target. The portal refuses a link to itself and a link that would create a cycle, and says why. Select an arrow and press **Remove dependency** (or the Delete key) to remove it. Each story is drawn to the right of the stories it depends on. Each cluster of linked stories has its own labelled band, largest first, and arrows never pass through a story box. Ctrl and the mouse wheel zoom, the wheel alone and dragging the background pan, and **Fit** shows the whole graph. Double-click a story, or press **Open in Editor**, to edit it. The Features and Epics buttons fold the stories into groups and are read-only: they show how many story links lie behind each arrow, and **Show stories** goes back to the story level with those stories highlighted.

At the Stories level, a story of another backlog of the data folder that is linked with the open backlog is drawn as a dashed node, with its backlog name above it and an arrow to or from the open stories it is linked with. Links between two other backlogs' stories are not drawn. A dashed node is read-only: you can select it (its links stay bright and the hint names its backlog), but not open it in the Editor, link from it or drop a link on it, because a link to another backlog is added in the Editor. An arrow from an open story to a dashed node can be removed like any arrow. An arrow from a dashed node is stored in the other backlog, so it cannot be removed here. A link to a story that exists in another backlog is not listed as a missing story. If another backlog cannot be read, a note under the graph names it, because its links are then missing, and the list of missing stories leaves out codes that do not start with the open backlog's initials.

At the Features and Epics levels, each other backlog that the open backlog is linked with is drawn as one dashed node named after the backlog, showing how many of its stories are linked. The arrows to and from it carry the number of story links, as between groups. Select such an arrow or node to list the story links behind it: the open backlog's stories are buttons that open them, and the other backlog's stories are shown by ID, Title and backlog name only, because they cannot be opened here.

The Backlogs button shows the data folder as a whole: each backlog that has a link with another backlog is one node showing its name and initials, and the open backlog is marked with an accent fill and border and the words "open backlog". An arrow runs from a backlog to each backlog it depends on, labelled with the number of story links, and it includes links between two other backlogs. A backlog with no link to another is listed under "No dependencies" with its story count. Two backlogs that depend on each other get a note saying so, and no cycle warning. The level is read-only and uses the open backlog's stories as they are in the Editor, so an unsaved edit shows at once. Select a node or an arrow to list the story links behind it. **Show stories** goes back to the story level and highlights the open backlog's stories among those links, and it is disabled when none of them is in the open backlog, for example for a link between two other backlogs. Opening another backlog resets the graph to the Stories level.

## Proposed tab

The Proposed tab holds stories that are not in the backlog yet, in `<backlog>/user-stories/proposals.csv`. It is the Editor's list and form on that file, so you can add, edit, reorder and delete proposed stories, and it saves the same way. Proposed stories carry placeholder IDs `NEW-<n>` that never change, because their IDs are not derived from an epic. The tab label shows how many there are. The explore and propose skills write here, and so does Move to Proposed in the Editor.

Tick stories and press **Accept selected**, or press **Accept all**, to move them into the backlog. An accepted story goes after the last story of its epic, whatever its feature, and a story whose epic is new starts a new epic at the end. Backlog IDs are then recomputed and every `Depends On` link follows its story. Nothing moves if any story in the request has no epic, is benched, or would create a dependency cycle, and the tab says why. Open clarification questions do not block accepting, and the questions and answers move with the story when it is accepted or moved back to Proposed. A **benched** story is parked: the explore and propose skills ignore it, and Accept stays off until you un-bench it with the Benched checkbox.

## Lexicon tab

The Lexicon tab edits the defined terms of the whole data folder in `<data folder>/lexicon.csv`. Every backlog shares this one lexicon, so the tab shows the same terms whichever backlog is open. Each term has a name, a definition (required), an optional parent term in Part of, a list of Avoid words that stories must not use for this term, and notes. The list shows child terms indented under their parent, and the search matches name, definition and avoided words. An existing term saves when you leave a field, and a new one is added with the Add button.

The portal refuses a change that breaks a term rule and leaves what you typed on screen with the reason. The rules are: names are unique ignoring case, Part of must name another term and may not make a cycle, an Avoid word may not be the name of a term, and a term that other terms are part of cannot be deleted. Renaming a term updates its children's Part of. When the propose skill suggests renaming, deleting or editing a term, the suggestion appears at the top of the tab with Apply and Dismiss, and the term changes only when you apply it. The tab label shows how many suggestions are open.

Each suggestion shows its impact: the terms that use the old name in their wording, and the terms that are part of it. Apply does the same rename or delete as a change by hand. A rename also adds the old name to the term's Avoid list in the same save, along with any other suggested word (each is a checkbox), so the old name can be an Avoid word at once. A delete is refused while the term has children. A suggestion whose term is gone, or whose new name is now taken, can only be dismissed. The two skills that read the lexicon use its terms, and the propose skill can add or change terms too (see [Story Skills](Story-Skills.md)).

A data folder from an earlier version keeps a lexicon in each backlog folder. While any is left, the tab shows the merge panel instead of the terms. It names the files that wait and lists each term that two backlogs define differently, with each version's Definition, Part of, Avoid and Notes and the backlogs that hold it. Pick one version of each; the Merge button stays disabled until every conflict has a choice. The panel also lists problems the merged lexicon will have, such as an Avoid word that another backlog defines as a term, which you fix in the tab afterwards. Merge writes the shared lexicon and suggestions and renames each old file to `lexicon.merged.csv`, so you keep the originals. If a backlog file changed after the panel loaded, Merge writes nothing and the panel reloads.

## Review tab

The Review tab appears only while the backlog has a review file, `<backlog>/user-stories/review.csv`, which the review skill and the propose skill write. It lists every suggestion in one place, open ones grouped by area (Hierarchy, INVEST, Acceptance criteria and the others the skills use) and out-of-date ones last. Each entry names its story, shows the proposed value with the changed words marked, gives the reason, and offers **Apply** and **Dismiss**. Apply makes the edit in the same way as a manual edit, so IDs, links and saving behave as usual, and marks the row applied.

Open questions are suggested as `Clarifications` rows, and Apply adds them to the story as unanswered questions. A suggestion is out of date when the story no longer matches what the row expects, for example because you edited the field or the story was renumbered. An out-of-date entry can only be dismissed. A suggestion on a frozen story cannot be applied. **Accept all**, for everything or for one area, asks you to confirm the number a dry run will apply and then applies them as one edit. **Clear all** deletes every row, including applied and dismissed ones, and leaves an empty review file.

The review skill reads every backlog of the data folder, so some suggestions reach past the open backlog:

- **Move to <backlog>** suggests that a story belongs in another backlog. Apply marks the row applied and opens the Migrate dialog with that backlog already chosen, so the story moves exactly as **Migrate** on the Stories tab moves it (see [Stories tab](#stories-tab)). Cancel in the dialog sets the row back to open.
- **Delete story** suggests removing a story, for example a duplicate of a story in another backlog. Apply opens the same confirmation as the Editor's delete, and a cancelled confirmation leaves the row open.
- A split can create one of its new stories directly in another backlog. Apply writes that backlog first and changes the open backlog only after it worked.
- A `Depends On` suggestion may name a story of another backlog. Apply adds it as a link to that story, as a manual cross-backlog link does.

Move and delete suggestions always need your confirmation, so **Accept all** leaves them open. Neither is offered for a frozen story.

## Settings tab

The Settings tab shows the data folder, the code base and the path of the config file, and it is always available, even when the data folder holds no backlog. The data folder box is read-only: **Change folder** opens the system folder dialog, which the server opens because a browser cannot return a full path. The tab then relocates the current project: its backlogs are copied to the new folder and its saved path is replaced, not added. An empty or missing folder is copied to without a prompt. The path is saved only after every copied file has been read back, so a failed copy shows its reason and changes nothing, and the old folder keeps its files. When the new folder already holds backlog folders, the tab lists the files an overwrite would replace and asks **Overwrite** (same-named files take your data, other files stay), **Just switch** (copy nothing, use the files there) or **Cancel**.

**Create missing folders** (init) creates the data folder when it is missing, and a first backlog `new-backlog` when the folder holds none, and lists what it created and what was already there. **Change code base** is the same relocation to a project folder's `.plans` folder, and **Move data into a code base** is the same button for a `dataDir` setup. The older layout is never read as data: when the folder holds it, a **Migrate older layout** button copies it into one folder per backlog and leaves the old files alone. After a switch the tab reminds you that skill scripts and open Claude sessions use the new folder only after they are started again.

## Where the facts come from

The tab behaviour above was checked against the components in `viewer/frontend/src/tools/backlog/` and the specs `user-story-editor`, `story-proposals`, `backlog-review-suggestions`, `backlog-lexicon` and `project-config` in `openspec/specs/`. Where an older spec text and the component disagree, this page follows the component. Two examples are the `user-story-editor` spec, which still says the Open folder button opens `backlogs/` and that there is no apply-all in the Review tab, and `CLAUDE.md`, which says init creates only the data folder. The code opens the data folder, offers Accept all and Clear all, and creates `new-backlog`.

## Moving from planner/

The app used to live in `planner/` and now lives in `viewer/`. Git moves the tracked files, but not the files it ignores (your config, your data and `node_modules/`), so after pulling you move those by hand. Do these steps in order: <!-- docs-check: ignore -->

1. Move `planner/planner.config.yaml` to `viewer/viewer.config.yaml`. <!-- docs-check: ignore -->
2. Move everything in `planner/data/` to `viewer/data/`. <!-- docs-check: ignore -->
3. Run `npm install` in `viewer/`, because `node_modules/` did not move.
4. Delete the leftover `planner/` folder. <!-- docs-check: ignore -->
5. If a shell profile sets `PLANNER_CONFIG`, rename the variable to `VIEWER_CONFIG`, because the old name is no longer read.
