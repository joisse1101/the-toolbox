# FigCraft

This page says what the toolkit uses FigCraft for and how to connect Claude Code to it. [FigCraft](https://getartcraft.com/apps/figcraft) is an open-source design app, separate from Figma, that keeps each design in a `.figcraft` file on your own disk. It also serves MCP (Model Context Protocol, the way Claude Code connects to outside tools), so Claude can read and change those files with no FigCraft window open.

| I want to | Do this |
| --- | --- |
| Connect Claude Code to FigCraft | [Connect once](#connect-once) |
| Know what Claude may read and write | [The folder limit](#the-folder-limit) |
| Test the connection | [Check the connection](#check-the-connection) |
| Change the folder | [Change the folder](#change-the-folder) |

## What it is for

A claude.ai canvas holds at most 512 files, and FigCraft states no limit on pages or frames. The toolkit is gaining a converter that turns a claude.ai canvas into a FigCraft file. No design skill uses FigCraft yet.

## What you need

Install FigCraft and Node. The toolkit was tested with FigCraft 0.21.0 and warns when another version is installed. It looks for `figcraft-cli`, FigCraft's command line tool, in this order:

1. The path in the `FIGCRAFT_CLI` environment variable.
2. The folders of your `PATH`.
3. On Windows, the folder FigCraft installs itself in for one user, under `%LOCALAPPDATA%\Programs\ArtCraft\FigCraft`.

On macOS and Linux only the first two are searched, so set `FIGCRAFT_CLI` when the tool is not on your `PATH`.

## Connect once

The connection is one entry named `figcraft` in your own Claude Code settings, so every project can use it. Run these from the folder that holds this repo.

1. Pick the folder that holds your projects, such as `C:\Users\<you>\Documents\Repos`.
2. Preview the entry, which changes nothing:

   ```
   node toolkit/skills/jois-figcraft-convert/connect.mjs --folder C:\Users\<you>\Documents\Repos
   ```

3. Add it by running the same command with `--write`.
4. Start a new Claude Code session.

The setup adds the entry with `claude mcp add --scope user`. When a `figcraft` entry with other values already exists, it shows both, changes nothing and names the command that removes the old one.

## The folder limit

FigCraft is started with your folder as the only place it may read and write. Every project's session can therefore open and save design files anywhere under that folder, so name one no wider than you need. The setup refuses a folder that does not exist, the root of a drive and your home folder itself. It does not refuse a folder above your home folder, so never name one.

The limit covers FigCraft's tools only, and Claude's other tools follow your Claude Code permissions. Assumed: FigCraft refuses a file outside the folder, because the folder is passed as its read and write root; no run has tried it.

## Check the connection

Run the command with `--check`. It starts FigCraft's server, prints the version and the folder, and says whether every tool the toolkit needs is there, naming each one that is missing. It changes nothing.

```
node toolkit/skills/jois-figcraft-convert/connect.mjs --folder C:\Users\<you>\Documents\Repos --check
```

The check starts its own server, so it does not show that the entry was added. `claude mcp get figcraft` shows the entry.

## Change the folder

1. Remove the entry with `claude mcp remove figcraft --scope user`.
2. [Connect once](#connect-once) again with the new folder.

## Checked and unchecked

Known: `--check` passes on Windows with FigCraft 0.21.0, and the preview and `--write` pass tests that use a stand-in for the `claude` command.

Unchecked: `--write` against the real `claude` command, and any run on macOS or Linux.
