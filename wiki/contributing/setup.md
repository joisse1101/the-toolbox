# Setup

This page explains how to set up and run the-toolbox on a new machine.

```
cd viewer && npm ci          # found in .github/workflows/ci.yml
cd viewer && npm run build   # found in viewer/package.json
cd viewer && npm start       # found in viewer/package.json
```

## Prerequisites

- Node 24 or newer. CI uses Node 24 (found in `.github/workflows/ci.yml`), and the README says Node 24+ runs the `.ts` files directly.
- Python 3.12 and pytest 9.2 or newer, for the toolkit tests. CI uses Python 3.12 (found in `.github/workflows/ci.yml`), and `toolkit/requirements.txt` asks for `pytest>=9.2`.
- Assumed: Git is needed, because the repository is a git repository and the docs checker reads the file list through git.

## Set up by hand

1. Install the viewer packages from the `viewer/` folder: `npm ci` as CI does, or `npm install` as the README says (found in `.github/workflows/ci.yml` and README.md). The lock file is `viewer/package-lock.json`.
2. Install the toolkit test requirements: `pip install -r toolkit/requirements.txt` (found in `.github/workflows/ci.yml`). Assumed: a Python virtual environment in the project keeps this install local; no file says so.
3. Optional: copy `viewer/viewer.config.example.yaml` to `viewer/viewer.config.yaml` to name the project or point the viewer at another data folder (found in README.md). Without it the data folder is `viewer/data/`, which git ignores (found in .gitignore).

## Optional programs

The Document editor uses two programs that are not npm packages: Pandoc makes a Word file, and LibreOffice makes a PDF from that file. Neither is needed to build, run or test the viewer. The viewer looks for each on `PATH` and in its usual install folders, and the config keys `pandocPath` and `libreOfficePath` name one elsewhere (see [Portal](viewer/architecture/Portal.md#making-a-file-from-a-report)).

To try the feature without installing Pandoc on the machine, put it in a virtual environment inside the project. These commands are for Windows:

```
python -m venv .scratch/pandoc/.venv
.scratch\pandoc\.venv\Scripts\python.exe -m pip install pypandoc_binary
```

Then set `pandocPath` in the viewer config to the absolute path of `.scratch/pandoc/.venv/Lib/site-packages/pypandoc/files/pandoc.exe`. <!-- docs-check: ignore -->

## Build and run

Run these from the `viewer/` folder (found in `viewer/package.json`):

- `npm start` builds when needed, starts the server and opens the browser. Pass `-- --dev` for hot reload, `-- --build` to force a rebuild and `-- --no-open` to skip the browser (found in README.md).
- `npm run build` builds the frontend with Vite.
- `npm run dev` starts the Vite dev server. It needs the server running because it proxies `/api` (found in `viewer/frontend/vite.config.ts`).

The server listens on `127.0.0.1` only. With `PORT` unset it uses port 3000, or the next free one when that is taken, and prints the address. A set `PORT` is used exactly, and the server does not start when it is taken (see [Portal](viewer/architecture/Portal.md#the-port)).

`npm run dev` does not learn which port the server picked: it sends API requests to `PORT`, or to 3000, where another copy of the viewer may be answering. When you run the two commands yourself, set the same `PORT` for both. `npm start -- --dev` connects them for you.

## Checked and unchecked

Read: `.github/workflows/ci.yml`, `viewer/package.json`, `toolkit/requirements.txt`, .gitignore and README.md. No command was run while drafting.

- Unchecked: that each command succeeds on a clean machine.
- Unchecked: the `--build` option of `npm start`, which comes from README.md and not from a command that was run.
- Unchecked: other operating systems. The CI runs on Ubuntu.
- Unchecked: Python versions other than 3.12 and Node versions other than 24, because no version file pins them.
