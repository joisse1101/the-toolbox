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

## Build and run

Run these from the `viewer/` folder (found in `viewer/package.json`):

- `npm start` builds when needed, starts the server and opens the browser. Pass `-- --dev` for hot reload, `-- --build` to force a rebuild and `-- --no-open` to skip the browser (found in README.md).
- `npm run build` builds the frontend with Vite.
- `npm run dev` starts the Vite dev server. The README says it needs the server running because it proxies `/api` (found in README.md).

The README says the server listens on `127.0.0.1` only, on port 3000 unless the `PORT` environment variable is set (found in README.md).

## Checked and unchecked

Read: `.github/workflows/ci.yml`, `viewer/package.json`, `toolkit/requirements.txt`, .gitignore and README.md. No command was run while drafting.

- Unchecked: that each command succeeds on a clean machine.
- Unchecked: the `npm start` options, the port and the `127.0.0.1` binding, which come from README.md and not from a command that was run.
- Unchecked: other operating systems. The CI runs on Ubuntu.
- Unchecked: Python versions other than 3.12 and Node versions other than 24, because no version file pins them.
