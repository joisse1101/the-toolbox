# FigCraft

This page says what the toolkit uses FigCraft for and how to connect Claude Code to it. [FigCraft](https://getartcraft.com/apps/figcraft) is an open-source design app, separate from Figma, that keeps each design in a `.figcraft` file on your own disk. It also serves MCP (Model Context Protocol, the way Claude Code connects to outside tools), so Claude can read and change those files with no FigCraft window open.

| I want to | Do this |
| --- | --- |
| Connect Claude Code to FigCraft | [Connect once](#connect-once) |
| Design screens in a FigCraft file | [Design in FigCraft](#design-in-figcraft) |
| Find the folder for a project's designs | [Find a project's designs folder](#find-a-projects-designs-folder) |
| Turn a claude.ai canvas into a FigCraft file | [Convert a canvas](#convert-a-canvas) |
| Take screens out of a file, to build from | [Pack screens](#pack-screens) |
| Know what Claude may read and write | [The folder limit](#the-folder-limit) |
| Test the connection | [Check the connection](#check-the-connection) |
| Change the folder | [Change the folder](#change-the-folder) |

## What it is for

The design skills `jois-design` and `jois-story-design` draw and review screens in a FigCraft file, so they need the [connection](#connect-once). A claude.ai canvas holds at most 512 files, and FigCraft states no limit on pages or frames.

A canvas you already have on claude.ai is converted first. The toolkit's converter turns it into a FigCraft file, and the `jois-figcraft-convert` skill runs it for you: ask Claude to convert your canvas to FigCraft. The design skills never draw on claude.ai.

In these skills a **canvas** is the FigCraft file, a canvas page is a page of it, an **artboard** (one screen in one state at one size) is a top-level frame with the artboard's name, and to publish is to save the file.

## What you need

Install FigCraft and Node. The toolkit was tested with FigCraft 0.21.0 and warns when another version is installed. It looks for `figcraft-cli`, FigCraft's command line tool, in this order:

1. The path in the `FIGCRAFT_CLI` environment variable.
2. The folders of your `PATH`.
3. On Windows, the folder FigCraft installs itself in for one user, under `%LOCALAPPDATA%\Programs\ArtCraft\FigCraft`.

On macOS and Linux only the first two are searched, so set `FIGCRAFT_CLI` when the tool is not on your `PATH`.

## Connect once

The connection is one entry named `figcraft` in your own Claude Code settings, so every project can use it. Run these from the folder that holds this repo.

1. Create a folder for designs only, such as `C:\Users\<you>\Documents\Designs`, as [Lay out the designs folder](#lay-out-the-designs-folder) says. The setup refuses a folder that does not exist.
2. Preview the entry, which changes nothing:

   ```
   node toolkit/skills/jois-figcraft-convert/connect.mjs --folder C:\Users\<you>\Documents\Designs
   ```

3. Add it by running the same command with `--write`.
4. Start a new Claude Code session.

The setup adds the entry with `claude mcp add --scope user`. When a `figcraft` entry with other values already exists, it shows both, changes nothing and names the command that removes the old one.

### Lay out the designs folder

Keep the designs folder beside your projects folder, with the same subfolders:

| A project's code | Its designs |
| --- | --- |
| `C:\Users\<you>\Documents\Repos\personal\mock-app` | `C:\Users\<you>\Documents\Designs\personal\mock-app` |

Name the `Designs` folder in the setup, not one project's subfolder, so one connection serves every project. FigCraft needs no access to code, because Claude reads the code itself. A design file kept inside a repo cannot be opened through the connection.

### Find a project's designs folder

Run this from the project to print the folder for its designs. It changes nothing. Here `<jois-figcraft-convert folder>` is where the skill is installed, which for a global install is the `skills` folder of your Claude Code settings.

```
node <jois-figcraft-convert folder>/connect.mjs --where
```

The folder lies inside the designs folder of the connection, under the subfolders the project has in the projects folder beside it. With designs in `<parent>/Designs`, the project `<parent>/Repos/team/app` gets `<parent>/Designs/team/app`. Every worktree of a project gets the same folder, so they share one design file, and a project that lies elsewhere gets a folder with its own name. Without a `figcraft` entry the command says how to connect and prints no folder.

## Design in FigCraft

Ask for a design, in the words of the request or of your accepted stories, and answer one question the first time: which FigCraft file to use, one from the project's designs folder or a new one there. A project that still records only a claude.ai canvas is told to [convert it](#convert-a-canvas) first. The skill then records the file in `designs.json`, which git ignores, and does not ask again.

The designer agent draws and saves, and the run stops for you to look at the drawing in the FigCraft app. Correct it in any of three ways:

- Type the change in the chat.
- Comment in the file, save it in FigCraft, then type "check comments".
- Edit the file by hand and save it.

Type "go to review" when you are done. Two reviewer agents then look at a rendered picture and the layers of each screen for up to 3 rounds, the skill asks whether to delete screens that are no longer needed, and it reports what it added and changed. Nothing running is checked, such as hover, focus or real data.

The designs folder lies outside your project. When your Claude Code settings block reads outside the working folders, the skill asks you to run `/add-dir` with the designs folder first, because it copies the file and checks whether it changed.

Run one design at a time on a file. FigCraft refuses a save over a change made by someone else, so two runs on one file would keep refusing each other.

The skill never commits the design file. Before a run changes an existing file, it copies it to `.scratch/design-undo/`, and to go back you put that copy back in place of the file.

`jois-story-plan` and `/jois-git:write-issue` take the screens they need from this file, so a design drawn in FigCraft can be planned with its screens and turned into an issue.

## Convert a canvas

The converter builds one FigCraft file from a canvas export: one page for each canvas page, one frame for each screen at its place, the canvas's titles and notes, with text, boxes, images and drawings as layers you can edit, and links between screens as prototype links. It uses no model and contacts no outside address.

You need FigCraft, `playwright-cli` (`npm install -g @playwright/cli`) and the `jois-story-plan` skill installed beside `jois-figcraft-convert`. The commands below are what the skill runs.

The converter reads screens with Playwright's headless shell, a small browser without a window, which you install with `playwright-cli install-browser chromium --only-shell`. It never uses your installed Chrome or Edge, because on Windows each new profile of those can cause a failed sign-in of your account, and enough of those lock it.

1. On claude.ai, open the canvas and choose Share, then Export, then Entire project. Save the zip.
2. Run the converter from the folder that holds this repo:

   ```
   node toolkit/skills/jois-figcraft-convert/convert.mjs <zip> --out C:\Users\<you>\Documents\Designs\personal\mock-app\mock.figcraft
   ```

3. Read `mock.report.md` beside the file, then open the file in FigCraft.

To design on the converted file, keep it in the [project's designs folder](#find-a-projects-designs-folder) and choose it when the design skill asks. The skill records it under the canvas name the project already uses, so the story index needs no new rows.

To bring the design system too, add `--design-system <its zip or folder>`; its zip comes from the same Share, then Export menu, on the design system. It gets a page named `Design system` with its components, rules and, as variables and styles, its tokens, and the screens are linked to it (see [What stays linked](#what-stays-linked)). Leave the canvas zip out to convert the design system alone; one whose previews use React needs the canvas zip, which carries React.

| To | Add |
| --- | --- |
| Convert only some screens | `--screen <name>`, once for each |
| Replace a file that exists | `--replace` |
| Change how many screens are converted at a time (9) | `--batch <number>` |

A screen takes about 6 seconds on a quiet computer and several times that on a busy one, so a large canvas takes a while. When a run stops, run the same command again. It goes on where it stopped, using the folder `<file>.figcraft.work` beside the output, which it removes when every screen is converted. When the zip, the design system or the chosen screens differ, it starts over and says so. The converted design system is also kept, in `<file>.figcraft.design-system`, and a later run with the same input takes it from there.

### Read the report

| Result | Meaning |
| --- | --- |
| good | Everything under [What the check covers](#what-the-check-covers) holds. |
| poor | One of those does not hold. The report says which. |
| not checked | The screen could not be read or compared with a picture. The report says why. |

"Looks different, which does not count" lists layers whose pixels differ, mostly because the two draw letter edges and shadows differently. "Not carried over" lists what is lost, such as a video or a filter, links to a screen that is not in the file, and fonts that are not on your computer. A screen can be good and still have an item there.

### What the check covers

- Every text the browser shows is there, on the same number of lines. This includes a word cut by an edge.
- Nothing is more than 2 px out of place.
- Small drawn details are there: borders and their style, outlines, underlines, strike-throughs and the "…" of a shortened text.
- A date field shows its text and calendar icon, and check boxes and radio buttons show their marks.
- Where two things overlap, the same one lies on top.
- A turned or flipped drawing is turned the same way.

The check cannot see everything, so look at a few screens beside the original, also good ones.

### Known limits

- A symbol such as a check mark looks thinner when the browser fakes its bold.
- Text smoothing differs between the browser and FigCraft.
- File, range and colour fields are not drawn as the browser draws them. The report lists them.
- Time, date-and-time, month and week fields are not drawn as the browser draws them, and the report does not list them.
- The highlight on the chosen part of a date field that has the focus is not drawn, and the report does not list it.
- A turned, scaled or skewed element that is not a drawing is not turned in the file. The report lists it.
- A fade is drawn only when it runs from top to bottom over one plain colour. A fade over a picture or a gradient is listed and not drawn.

## What stays linked

With a design system, a screen is tied to it in two ways, so that one change shows everywhere.

| Part of a screen | In the file | A change that shows on it |
| --- | --- | --- |
| A component the screen uses | An instance: a copy that follows its main component on the `Design system` page, with its own texts and icons | A change of that main component |
| A colour, size, corner or text style taken from a token | A value bound to the token's variable or style | A change of the variable or style |

A screen drawn in another theme, such as dark, is set to that theme's variable mode, so its components take that theme's colours.

A component with several looks has one variant for each, and a look that only your screens use becomes a new variant. A change of one variant reaches the instances of that variant, so restyle every variant to restyle the component.

A component that holds other components, such as a table with buttons and badges, gets a new variant only when at least two uses share it. A look that occurs once, such as a table that only one screen has, stays plain layers with the component's name, and the components inside it are still instances.

How a use is recognised depends on the component:

- A component made only of classes is linked when the element's classes fit it.
- A component that the design system's script draws is linked only where the screen uses that component. A table that a screen draws itself is therefore plain.

Some uses stay plain layers, which follow nothing. The report gives each component's uses, instances and plain ones with the reason, such as a text that would move its neighbours. A value written out in the design stays plain too, and the report lists the plain values that equal a token.

### What the trial showed

Two real canvases were converted with their design systems, and the pictures of their screens were compared with the originals.

| | Small canvas | Large canvas |
| --- | --- | --- |
| Screens | 63 | 494, on 11 pages |
| Screens that are good | 63 | 494 |
| Components in the design system | 15 | 26 |
| Uses of a component that became instances | 489 of 526 | 10,043 of 10,383 |
| Size of the file | 1.4 MB | 7.8 MB |
| Time | not measured | about 90 minutes |

On the large canvas 340 uses stayed plain. These kinds were the most common:

- Text fields, 143 of them, mostly because a text would move its neighbours.
- Page controls, buttons and banners, 113 together, mostly because they would be out of place or a text would move its neighbours.

The pictures still differed a little on 158 screens of the large canvas. On the 24 screens looked at, the 20 most different among them, the differences were text smoothing, a shift of 1 px where the screen's edge cuts a line, and the missing highlight of a focused date field.

## Pack screens

A pack is a folder with some screens of a FigCraft file, which a person or an agent can build from without FigCraft. The script `pack.mjs` of the `jois-figcraft-convert` skill makes it, and the `jois-story-plan` skill must be installed beside it. Run it from the folder that holds this repo, naming each screen by the name of its frame:

```
node toolkit/skills/jois-figcraft-convert/pack.mjs <file>.figcraft --screens signup-form-default-desktop --out <folder>
```

For each screen the folder holds these files, beside the images they use.

| File | What it holds |
| --- | --- |
| `<screen>.png` | The picture of the screen |
| `<screen>.html` | A page that opens from disk in a browser, at the screen's size |
| `<screen>.json` | The structure: texts, sizes, variables, components and their properties |
| `pack.json` | The record: each screen with its result, and each file of the pack |

The pack holds no comment, no hidden layer, no machine path and no time, and your FigCraft file is not changed. A screen that holds a claude.ai address, in a text, a link or a prototype target, is left out and named. Packing into a folder that already holds a pack, from a claude.ai export too, removes the older files that are no longer part of it and keeps every other file.

Each screen gets one result.

| Result | Meaning |
| --- | --- |
| complete | The page has every text of the screen and looks like the picture. |
| incomplete | A font is missing or the page looks different from the picture. The record says how. Use the picture and the structure for that screen. |
| not checked | The page could not be compared with the picture, because `playwright-cli` or its headless shell is missing. |

The page shows where things are, and is not code to copy: most layers stand at fixed positions. A browser draws a text with the fonts of your computer, so a font that only FigCraft brings, such as Inter, shows as another one. A star is drawn as a plain box, so a screen with one is reported as incomplete.

## The folder limit

FigCraft is started with your folder as the only place it may read and write. Every project's session can therefore open and save design files anywhere under that folder, so name a folder that holds designs only. The setup refuses a folder that does not exist, the root of a drive, your home folder and any folder that contains your home folder.

The limit covers FigCraft's tools only, and Claude's other tools follow your Claude Code permissions. Assumed: FigCraft refuses a file outside the folder, because the folder is passed as its read and write root; no run has tried it.

## Check the connection

Run the command with `--check`. It starts FigCraft's server, prints the version and the folder, and says whether every tool the toolkit needs is there, naming each one that is missing. It changes nothing.

```
node toolkit/skills/jois-figcraft-convert/connect.mjs --folder C:\Users\<you>\Documents\Designs --check
```

The check starts its own server, so it does not show that the entry was added. `claude mcp get figcraft` shows the entry.

## Change the folder

1. Remove the entry with `claude mcp remove figcraft --scope user`.
2. [Connect once](#connect-once) again with the new folder.

## Checked and unchecked

Known: `--check` passes on Windows with FigCraft 0.21.0, and `--write` added the entry there with the real `claude` command. The tests use a stand-in for that command.

Known: on a made-up request, a live run drew five screens, applied a comment, kept a hand edit, and ran two review rounds in which both reviewers read every screen. The designer used 29 of its 80 turns. Tests with an installed FigCraft show that a save is refused after another process changed the file, and that comments can be read, answered and resolved with no window.

Known: tests pack made-up files with FigCraft 0.21.0, from a file with 500 frames too, and compare the pages in the headless shell.

Unchecked: packing screens of a real design.

Unchecked: opening a converted file in the FigCraft app's own window, a design run with a person looking at the drawing in the app, a design run on a file with hundreds of screens, and any run on macOS or Linux.
