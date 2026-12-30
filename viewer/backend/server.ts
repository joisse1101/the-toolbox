// Local server for the team-lead tools: the built app from dist/ plus a CSV file API
// restricted to the four kinds of file of a backlog folder (shared/storage/backlog-paths.ts), the data folder's lexicon and
// suggestions files, the one-off lexicon merge and the Document editor's linked folder: its reports, which are only read, and
// their comments file. A report is made into a Word or PDF file by Pandoc and LibreOffice. It also answers which stories the
// finished slices of a backlog list, without giving access to any slice file. Node built-ins only.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { HttpError, validateBacklogName } from '#shared/storage/file-name.ts';
import { writeBacklogFiles } from './storage/backlog-files.ts';
import { readBuiltStories } from './storage/built-stories.ts';
import { startingFiles } from './storage/starting-files.ts';
import { readMergeSources, waitingFiles, writeMerge } from './storage/lexicon-merge-files.ts';
import { listReports, readReport } from './storage/report-files.ts';
import {
  changeComment, changeReply, createComment, createReply, readFolderComments, removeComment, removeReply, resolveReportComments,
} from './storage/report-comments.ts';
import { confineDocsFolder } from './storage/project-folders.ts';
import { generateFile } from './storage/generate-report.ts';
import { findProgram } from './storage/programs.ts';
import { listenOnFreePort, FIRST_PORT } from './listen.ts';
import { codeOf, messageOf } from './storage/errors.ts';
import { validateInitials, readInitials, writeInitials, findConflict, defaultInitials } from '#shared/storage/backlog-initials.ts';
import { PLANS_DIR, KINDS, BACKLOG_FILE, backlogDir, backlogFile, lexiconFile, lexiconSuggestionsFile, listBacklogs, detectOlderLayout } from '#shared/storage/backlog-paths.ts';
import { planMerge, applyMerge } from '#shared/lexicon/lexicon-merge.ts';
import { loadBacklog } from '#shared/backlog/model.ts';
import { relinkBacklogText, relinkProposalsText, relinkReviewText, relinkDesignIndexText } from '#shared/backlog/relink-text.ts';
import {
  ROOT, loadConfig, saveConfig, configPath, confineDir, confineCodeBase, checkFolder, checkCodeBase, initFolders, initCodeBase, copyData, copyToCodeBase, planCopy, migrateOlderLayout,
} from './storage/project-config.ts';
import type { ConfigChanges } from './storage/project-config.ts';
import type {
  ApiError, DocsReply, GenerateFormat, GenerateReply, LexiconMergeStatus, ProgramStatus, ProgramsReply, ProjectConfig, RelinkReply,
} from '#shared/types.ts';

// The config is read when paths.ts loads. Run as the server, a bad config ends the process with the message that names the key.
let paths: typeof import('./storage/paths.ts');
try {
  paths = await import('./storage/paths.ts');
} catch (err) {
  if (!import.meta.main) throw err;
  console.error(`Cannot start: ${messageOf(err)}`);
  process.exit(1);
}
const { getDataDir, setDataDir, legacyDataHint } = paths;

// A JSON request body. Each handler checks the fields it reads; a body that is not an object fails there, as before.
type Body = Record<string, unknown>;
// An error reply: the status and code of an HttpError, and for a failed copy the copy's result.
type ReplyError = HttpError & { detail?: object };
type FolderDialog = (startDir: string) => Promise<string | null>;
type FolderOpener = (folder: string) => void;

// Built by `npm run build`. VIEWER_DIST_DIR points the server at another folder (the static-file test uses a temp one).
const DIST_DIR = process.env.VIEWER_DIST_DIR ? path.resolve(process.env.VIEWER_DIST_DIR) : path.join(import.meta.dirname, '..', 'frontend', 'dist');
const MAX_BODY = 10 * 1024 * 1024;

// Allow-list of the kinds of file the API reaches by backlog: `backlog`, `review`, `proposals` and `design-index`.
// A request names a backlog, and shared/storage/backlog-paths.ts maps (backlog, kind) to the fixed file in the backlog's folder.
// `slices`, `designs` (designs.json) and `logs` are not kinds, so the API cannot reach them. The lexicon and its suggestions belong
// to the data folder, not to a backlog: they are no kinds and have their own routes (handleSharedLexicon).
const STORES = new Set<string>(KINDS);

// Number of requests that write (file save, create, rename, init, copy) and have not finished.
// A switch of data folder is refused while it is not zero.
let busy = 0;

// Points the server at `dir`. Synchronous, so no request sees a half-switched server.
function switchTo(dir: string): void {
  setDataDir(dir);
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

// ---------- helpers ----------

function send(res: http.ServerResponse, status: number, body: unknown, type = 'application/json; charset=utf-8'): void {
  const data = type.startsWith('application/json') ? JSON.stringify(body) : (body as string); // a non-JSON reply is text
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(data);
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new HttpError(413, 'Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJson(req: http.IncomingMessage): Promise<Body> {
  const text = await readBody(req);
  if (!text) return {};
  try {
    return JSON.parse(text) as Body; // see Body
  } catch {
    throw new HttpError(400, 'Body must be JSON', 'invalid-body');
  }
}

function mapFsError(err: unknown, name: string): ReplyError {
  if (err instanceof HttpError) return err;
  const code = codeOf(err);
  if (code === 'ENOENT') return new HttpError(404, `${name} was not found`, 'not-found');
  if (code && ['EBUSY', 'EPERM', 'EACCES'].includes(code)) {
    return new HttpError(423, `${name} is locked or not writable (is it open in Excel?)`, 'locked');
  }
  if (code === 'EEXIST') return new HttpError(409, `${name} already exists`, 'exists');
  return new HttpError(500, messageOf(err) || 'Server error');
}

// ---------- file operations ----------

// The backlogs that have a file of `kind` (every backlog for kind `backlog`), by folder name, sorted.
async function listFiles(dataDir: string, kind: string): Promise<string[]> {
  return listBacklogs(dataDir).filter((name) => kind === 'backlog' || fs.existsSync(backlogFile(dataDir, name, kind)));
}

async function writeNew(file: string, content: string): Promise<void> {
  const fh = await fs.promises.open(file, 'wx');
  try {
    await fh.writeFile(content, 'utf8');
  } finally {
    await fh.close();
  }
}

// The other backlogs of the data folder as { name, initials, frozenCodes } for the initials checks. A sibling whose file cannot be read counts as holding no frozen IDs.
function siblingsOf(dataDir: string, name: string) {
  return listBacklogs(dataDir)
    .filter((other) => other !== name)
    .map((other) => {
      const initials = readInitials(dataDir, other);
      let frozenCodes: string[] = [];
      try {
        const text = fs.readFileSync(backlogFile(dataDir, other, 'backlog'), 'utf8');
        const { stories } = loadBacklog(text, { initials: initials || 'B0' });
        frozenCodes = stories.filter((s) => s.frozen && s.code).map((s) => s.code);
      } catch { /* an unreadable sibling is reported when it is opened, not here */ }
      return { name: other, initials, frozenCodes };
    });
}

// The backlog's initials: the saved ones, or (first open of a backlog without backlog.json) the default, which is then saved.
function openInitials(dataDir: string, name: string): string {
  const saved = readInitials(dataDir, name);
  if (saved) return saved;
  return writeInitials(dataDir, name, defaultInitials(siblingsOf(dataDir, name)));
}

// Creates a backlog: its folder holding the five starting files (header only) and backlog.json with the default initials.
// A taken name gets the next free number. Returns the name used. When backlog.json cannot be written the folder is removed, so no partial backlog is left.
async function createBacklog(dataDir: string, requested: unknown): Promise<string> {
  const name = await writeBacklogFiles(dataDir, requested, startingFiles());
  try {
    writeInitials(dataDir, name, defaultInitials(siblingsOf(dataDir, name)));
  } catch (err) {
    await fs.promises.rm(backlogDir(dataDir, name), { recursive: true, force: true });
    throw err;
  }
  return name;
}

// Changes a backlog's initials: validated, refused when a sibling clashes (the message names it), written atomically.
// The backlog's own current value is not a clash. Returns the stored initials.
function updateInitials(dataDir: string, name: string, value: unknown): string {
  if (!fs.existsSync(backlogFile(dataDir, name, 'backlog'))) throw new HttpError(404, `${name} was not found`, 'not-found');
  const initials = validateInitials(value);
  if (initials === readInitials(dataDir, name)) return initials;
  const clash = findConflict(initials, siblingsOf(dataDir, name));
  if (clash) throw new HttpError(409, `The initials ${initials} are already used by the backlog "${clash.name}".`, 'initials-taken');
  return writeInitials(dataDir, name, initials);
}

// Creates the file of another kind in an existing backlog; it never overwrites.
async function createKindFile(dataDir: string, name: unknown, kind: string, content: string): Promise<string> {
  const backlog = validateBacklogName(name);
  if (!fs.existsSync(backlogFile(dataDir, backlog, 'backlog'))) {
    throw new HttpError(404, `${backlog} was not found`, 'not-found');
  }
  const file = backlogFile(dataDir, backlog, kind);
  await fs.promises.mkdir(path.dirname(file), { recursive: true });
  await writeNew(file, content);
  return backlog;
}

// Renames a backlog by renaming its folder, so every file and slice moves with it.
async function renameBacklog(dataDir: string, from: unknown, toRaw: unknown): Promise<string> {
  const fromName = validateBacklogName(from);
  const toName = validateBacklogName(toRaw);
  const src = backlogDir(dataDir, fromName);
  const dst = backlogDir(dataDir, toName);
  if (!fs.existsSync(path.join(src, BACKLOG_FILE))) throw new HttpError(404, `${fromName} was not found`, 'not-found');
  if (fromName === toName) return toName;
  // A case-only rename targets the same folder on Windows; otherwise refuse to clobber.
  if (src.toLowerCase() !== dst.toLowerCase() && fs.existsSync(dst)) {
    throw new HttpError(409, `${toName} already exists`, 'exists');
  }
  await fs.promises.rename(src, dst);
  return toName;
}

// The files POST /api/relink rewrites in each other backlog, with the helper that rewrites each one's text.
const RELINK_FILES = [
  { kind: 'backlog', relink: relinkBacklogText },
  { kind: 'proposals', relink: relinkProposalsText },
  { kind: 'review', relink: relinkReviewText },
  { kind: 'design-index', relink: relinkDesignIndexText },
] as const;

// The one file of the changing backlog itself that the request rewrites: no screen holds its design index, so the frontend
// cannot follow the IDs for it. It is not idempotent under a swap of two IDs, so it runs once per change list (see relinkBacklogs).
const OWN_RELINK_FILES = RELINK_FILES.filter(({ kind }) => kind === 'design-index');

// Validates the body of POST /api/relink. Returns `from`, the ID changes as a Map and the backlogs to update (every other
// backlog of the data folder, or those `only` names).
// `from` is the changing backlog and `own` says whether its own design index is rewritten in this request: when the request has
// no `only` list, or `only` names `from` itself (the retry of a failed own file).
function parseRelinkBody(dataDir: string, body: Body): { from: string; changes: Map<string, string>; targets: string[]; own: boolean } {
  const refuse = (message: string) => new HttpError(400, message, 'refused');
  const backlogs = listBacklogs(dataDir);
  if (typeof body.from !== 'string' || !body.from) throw refuse('from must name a backlog.');
  const from = validateBacklogName(body.from);
  if (!backlogs.includes(from)) throw refuse(`${from} was not found`);

  const { changes } = body;
  if (typeof changes !== 'object' || changes === null || Array.isArray(changes)) throw refuse('changes must be an object of old ID to new ID.');
  const entries = Object.entries(changes);
  if (entries.some(([, to]) => typeof to !== 'string')) throw refuse('changes must map each old ID to a new ID, or to "" when deleted.');

  let targets = backlogs.filter((name) => name !== from);
  let own = true;
  if (body.only !== undefined) {
    const { only } = body;
    if (!Array.isArray(only) || only.some((n) => typeof n !== 'string')) throw refuse('only must be a list of backlog names.');
    const names = only.map((n: string) => validateBacklogName(n));
    const unknown = names.find((n) => !backlogs.includes(n));
    if (unknown !== undefined) throw refuse(`${unknown} was not found`);
    targets = targets.filter((name) => names.includes(name));
    own = names.includes(from);
  }
  return { from, changes: new Map(entries as [string, string][]), targets, own };
}

// Writes `content` to a temp file beside `file`, then renames it over `file`; the temp file is removed when either step fails.
async function writeAtomic(file: string, content: string): Promise<void> {
  const temp = `${file}.${process.pid}.tmp`;
  try {
    await fs.promises.writeFile(temp, content, 'utf8');
    await fs.promises.rename(temp, file);
  } catch (err) {
    await fs.promises.rm(temp, { force: true });
    throw err;
  }
}

// POST /api/relink: { from, changes: { oldCode: newCode ('' = deleted) }, only? }. Rewrites the links to the changed IDs in the
// stories, proposals, review and design index files of every other backlog (or of `only`), and the design index of `from`
// itself (once per change list, see parseRelinkBody). Writes only the files that change; a missing proposals, review or design
// index file is skipped, never created. A file that fails is listed in `failed` and the other files go on.
async function relinkBacklogs(dataDir: string, body: Body): Promise<RelinkReply> {
  const { from, changes, targets, own } = parseRelinkBody(dataDir, body);
  const reply: RelinkReply = { updated: [], failed: [] };
  if (!changes.size) return reply;
  const jobs = [...targets.map((name) => ({ name, files: RELINK_FILES })), ...(own ? [{ name: from, files: OWN_RELINK_FILES }] : [])];
  for (const { name, files } of jobs) {
    let written = false;
    for (const { kind, relink } of files) {
      const full = backlogFile(dataDir, name, kind);
      const file = path.relative(backlogDir(dataDir, name), full).split(path.sep).join('/');
      try {
        const text = await fs.promises.readFile(full, 'utf8').catch((err: unknown) => {
          if (codeOf(err) === 'ENOENT' && kind !== 'backlog') return null;
          throw err;
        });
        const next = text === null ? null : relink(text, changes);
        if (next === null) continue;
        await writeAtomic(full, next);
        written = true;
      } catch (err) {
        reply.failed.push({ name, file, message: mapFsError(err, file).message });
      }
    }
    if (written) reply.updated.push(name);
  }
  return reply;
}

// One replaceable function (see setFolderOpener) so tests never open a real window.
let openFolder: FolderOpener = function openInExplorer(folder) {
  // Isolated so an `open` / `xdg-open` branch is trivial later. Arguments are an array: no shell.
  const child = spawn('explorer.exe', [folder], { detached: true, stdio: 'ignore' });
  child.on('error', () => {});
  child.unref();
};

export function setFolderOpener(fn: FolderOpener): void {
  openFolder = fn;
}

// ---------- folder dialog ----------

// A browser cannot return a folder's full path, so the server opens the system folder dialog (Windows only).
// The start folder travels in an environment variable, never inside the script text.
const PICK_SCRIPT = [
  '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
  'Add-Type -AssemblyName System.Windows.Forms',
  '$owner = New-Object System.Windows.Forms.Form',
  '$owner.TopMost = $true',
  '$dialog = New-Object System.Windows.Forms.FolderBrowserDialog',
  '$dialog.SelectedPath = $env:PLANNER_PICK_START',
  "if ($dialog.ShowDialog($owner) -eq 'OK') { [Console]::Out.Write($dialog.SelectedPath) }",
].join('; ');

// Resolves to the chosen folder, or null when the dialog is closed without a choice; rejects when it cannot open.
// One replaceable function (see setFolderDialog) so tests never open a real window.
let folderDialog: FolderDialog = function windowsFolderDialog(startDir) {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') {
      reject(new Error('The folder dialog is only available on Windows.'));
      return;
    }
    const args = ['-NoProfile', '-NonInteractive', '-STA', '-Command', PICK_SCRIPT];
    const child = spawn('powershell.exe', args, { env: { ...process.env, PLANNER_PICK_START: startDir }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.setEncoding('utf8').on('data', (d: string) => { out += d; });
    child.stderr.setEncoding('utf8').on('data', (d: string) => { err += d; });
    child.on('error', (e) => reject(new Error(`Could not open the folder dialog: ${e.message}`)));
    child.on('close', (code) => {
      if (code !== 0) reject(new Error(`Could not open the folder dialog: ${err.trim() || `PowerShell exited with ${code}`}`));
      else resolve(out.trim() || null);
    });
  });
};

export function setFolderDialog(fn: FolderDialog): void {
  folderDialog = fn;
}

// ---------- project settings ----------

function requireHeader(req: http.IncomingMessage): void {
  if (req.headers['x-requested-with'] !== 'the-toolbox') {
    throw new HttpError(403, 'Missing X-Requested-With header', 'forbidden');
  }
}

function settingsReply() {
  const config = loadConfig({ file: configPath() });
  const dataDir = getDataDir();
  // `olderLayout`: the folders of the earlier layout still in the data folder; only detected, never read as data.
  const reply: Record<string, unknown> = { projectName: config.projectName, dataDir, configPath: config.configPath, olderLayout: detectOlderLayout(dataDir) };
  // `codeBase` appears only when the config names one; dataDir is then its `.plans` folder.
  if (config.codeBase) reply.codeBase = config.codeBase;
  // `projects`: the saved projects (the active path is listed too when the config has no list), each with `label` (its name,
  // or the last segment of its path) and `exists` (its data folder is there); `activeProject` is the index of the active one.
  reply.projects = config.projects.map((p) => ({
    name: p.name,
    label: p.name || path.basename(p.codeBase || p.dataDir),
    codeBase: p.codeBase,
    dataDir: p.dataDir,
    exists: isFolder(p.dataDir),
    ...(p.synthetic ? { synthetic: true } : {}),
  }));
  reply.activeProject = config.activeProject;
  return reply;
}

function isFolder(p: string): boolean {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

// Two data folders are the same when their resolved paths match (ignoring case on Windows).
function sameFolder(a: string, b: string): boolean {
  const x = path.resolve(a);
  const y = path.resolve(b);
  return process.platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y;
}

// Folder names and project names are compared ignoring case, because Windows folders ignore case.
function sameName(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

// The folder that holds the folders of new projects: viewer/data. Tests point it at a temp folder (setNewProjectParent).
let newProjectParent = path.join(ROOT, 'viewer', 'data');
export function setNewProjectParent(dir: string): void {
  newProjectParent = dir;
}

// Options passed to every copy a relocation makes (`copyFile` / `readFile`); only tests set them (setCopyOptions).
type CopyOptions = { copyFile?: (from: string, to: string, mode?: number) => void; readFile?: (file: string) => Buffer };
let copyOptions: CopyOptions = {};
export function setCopyOptions(options?: CopyOptions): void {
  copyOptions = options || {};
}

// A switch or relocation is refused while a write runs. `others` is how many running requests are not the caller's own.
function refuseWhenBusy(others = 0): void {
  if (busy > others) throw new HttpError(409, 'A save is running. Try again in a moment.', 'busy');
}

// Saves a switch of the active project and points the served folder at it. No await: no request starts in between.
function saveAndSwitch(changes: ConfigChanges) {
  let saved;
  try {
    saved = saveConfig(changes, { file: configPath() });
  } catch (err) {
    throw new HttpError(400, messageOf(err), 'refused');
  }
  switchTo(saved.dataDir);
  return saved;
}

// POST /api/project/add: { codeBase, name?, init? } links a code base, { newName } creates viewer/data/<newName>.
// A project already in the list is switched to, not added twice. Replies the settings plus `added` and `switched`.
async function addProject(body: Body) {
  refuseWhenBusy();
  const config = loadConfig({ file: configPath() });
  const known = (dir: string) => config.projects.findIndex((p) => !p.synthetic && sameFolder(p.dataDir, dir));
  const nameTaken = (name: string) => config.projects.some((p) => (p.name && sameName(p.name, name)));
  busy++;
  try {
    if (body.newName !== undefined) {
      if (body.codeBase !== undefined) throw new HttpError(400, 'Add either a code base or a new project, not both.', 'refused');
      const name = validateBacklogName(body.newName);
      let taken = nameTaken(name);
      try {
        taken = taken || fs.readdirSync(newProjectParent).some((f) => sameName(f, name));
      } catch { /* the parent folder is not there yet: no folder can clash */ }
      if (taken) throw new HttpError(409, `A project or folder named "${name}" already exists.`, 'exists');
      const target = confined(path.join(newProjectParent, name));
      let init;
      try {
        init = await initFolders(target);
      } catch (err) {
        throw new HttpError(500, messageOf(err), 'init-failed');
      }
      refuseWhenBusy(1);
      saveAndSwitch({ dataDir: target, addProject: { dataDir: target, name } });
      return { ...settingsReply(), added: true, switched: true, init };
    }

    if (typeof body.codeBase !== 'string') throw new HttpError(400, 'Give a code base or a new project name.', 'refused');
    const c = confinedCodeBase(body.codeBase);
    const name = body.name === undefined ? '' : body.name;
    if (typeof name !== 'string') throw new HttpError(400, 'The project name must be text.', 'refused');
    const entry = known(path.join(c.dir, PLANS_DIR));
    if (entry >= 0) {
      // Already saved: no second entry; switch to the existing one.
      const p = config.projects[entry];
      if (sameFolder(p.dataDir, config.dataDir)) return { ...settingsReply(), added: false, switched: false };
      refuseWhenBusy(1);
      saveAndSwitch(p.codeBase ? { codeBase: p.codeBase } : { dataDir: p.dataDir });
      return { ...settingsReply(), added: false, switched: true };
    }
    if (sameFolder(path.join(c.dir, PLANS_DIR), config.dataDir)) {
      return { ...settingsReply(), added: false, switched: false };
    }
    if (name.trim() && nameTaken(name.trim())) throw new HttpError(409, `A project named "${name.trim()}" already exists.`, 'exists');
    const status = checkCodeBase(c.dir).status;
    let init: Awaited<ReturnType<typeof initCodeBase>> | null = null;
    if (status === 'missing' || status === 'empty') {
      // No planner files there: nothing changes until the user agrees to create them (`init: true`).
      if (body.init !== true) return { ...settingsReply(), added: false, switched: false, needsInit: true, status };
      try {
        init = await initCodeBase(c.dir);
      } catch (err) {
        throw new HttpError(500, messageOf(err), 'init-failed');
      }
      if ('refused' in init) throw new HttpError(400, init.refused, 'refused');
    }
    refuseWhenBusy(1);
    saveAndSwitch({ codeBase: c.dir, addProject: { codeBase: c.dir, name } });
    return { ...settingsReply(), added: true, switched: true, ...(init ? { init } : {}) };
  } finally {
    busy--;
  }
}

// The target of a relocation named by the browser: { dir (the data folder), status } from the folder check.
type Target = { codeBase?: string; dir: string; status: string };
function relocationTarget(body: Body): Target {
  let t: Target;
  if (body.codeBase !== undefined) {
    const c = confinedCodeBase(body.codeBase);
    t = { codeBase: c.dir, dir: c.plansDir, status: checkCodeBase(c.dir).status };
  } else {
    const dir = confined(body.dir);
    t = { dir, status: checkFolder(dir).status };
  }
  // A path that another saved project already holds would give the list two entries with one path.
  const config = loadConfig({ file: configPath() });
  const other = config.projects.findIndex((p, i) => i !== config.activeProject && !p.synthetic && sameFolder(p.dataDir, t.dir));
  if (other >= 0) throw new HttpError(409, `The folder is already the saved project "${config.projects[other].name || path.basename(config.projects[other].codeBase || config.projects[other].dataDir)}". Choose it in the Project dropdown instead.`, 'exists');
  return t;
}

// What a relocation to this target needs: `copy` (empty or missing: copies without a prompt), `choose` (it holds a backlog
// folder: overwrite, switch or cancel) or `switch` (only the older layout: switch, then the migration can run).
const RELOCATION_ACTION: Record<string, string> = { missing: 'copy', empty: 'copy', 'has-planner-files': 'choose', 'older-layout': 'switch' };

// POST /api/project/relocate-plan: read-only. Replies { status, dir, action, needsChoice, exists } (`exists`: the files an overwrite would replace).
function planRelocation(body: Body) {
  const t = relocationTarget(body);
  const plan = planCopy(getDataDir(), t.dir);
  if ('refused' in plan) throw new HttpError(400, plan.refused, 'refused');
  const action = RELOCATION_ACTION[t.status];
  return { status: t.status, dir: t.dir, action, needsChoice: action === 'choose', exists: action === 'choose' ? plan.exists : [] };
}

// POST /api/project/relocate-apply: { dir | codeBase, choice? } with choice `overwrite`, `switch` or `cancel`. In order: plan, copy,
// read-back (inside copyData), then the config save. The config is left alone when any step fails; the old folder is never touched.
function applyRelocation(body: Body) {
  refuseWhenBusy();
  const t = relocationTarget(body);
  const choice = body.choice;
  if (choice !== undefined && !['overwrite', 'switch', 'cancel'].includes(choice as string)) {
    throw new HttpError(400, 'The choice must be overwrite, switch or cancel.', 'refused');
  }
  if (choice === 'cancel') return { ...settingsReply(), relocated: false, cancelled: true };
  const plan = planCopy(getDataDir(), t.dir);
  if ('refused' in plan) throw new HttpError(400, plan.refused, 'refused');
  const action = RELOCATION_ACTION[t.status];
  if (action === 'choose' && choice === undefined) {
    throw new HttpError(409, 'The folder already holds planner files: choose overwrite, switch or cancel.', 'choice-needed');
  }
  let result: ReturnType<typeof copyData> | null = null;
  if (action === 'copy' || (action === 'choose' && choice === 'overwrite')) {
    busy++;
    try {
      const overwrite = action === 'choose';
      result = t.codeBase !== undefined
        ? copyToCodeBase(getDataDir(), t.codeBase, { overwrite, ...copyOptions })
        : copyData(getDataDir(), t.dir, { overwrite, ...copyOptions });
    } finally {
      busy--;
    }
    if ('refused' in result) throw new HttpError(400, result.refused, 'refused');
    if (result.stopped) {
      const e: ReplyError = new HttpError(500, `Copy stopped at ${result.stopped.file}: ${result.stopped.message}`, 'copy-stopped');
      e.detail = result;
      throw e;
    }
    if (result.failed.length) {
      const e: ReplyError = new HttpError(500, `Copy failed for ${result.failed.map((f) => f.file).join(', ')}: ${result.failed[0]!.message}`, 'copy-failed');
      e.detail = result;
      throw e;
    }
  }
  saveAndSwitch(t.codeBase !== undefined ? { codeBase: t.codeBase, replaceActive: true } : { dataDir: t.dir, replaceActive: true });
  return { ...settingsReply(), relocated: true, switched: true, action, ...(result ? { copy: result } : {}) };
}

// A code base named by the browser: refused with 400 unless confineCodeBase accepts it. Returns { dir, plansDir }.
function confinedCodeBase(codeBase: unknown) {
  const c = confineCodeBase(codeBase);
  if (!c.ok) throw new HttpError(400, c.reason, 'refused');
  return c;
}

// A folder named by the browser: refused with 400 unless confineDir accepts it. Returns the real path.
function confined(dir: unknown): string {
  const c = confineDir(dir);
  if (!c.ok) throw new HttpError(400, c.reason, 'refused');
  return c.dir;
}

// /api/project (GET reads the settings and the saved projects, PUT saves and switches, which is also how a saved project is chosen),
// /api/project/check, /api/project/init, /api/project/copy, /api/project/pick, /api/project/migrate,
// /api/project/add (link a code base or create a new project), /api/project/relocate-plan (read-only) and
// /api/project/relocate-apply (copy, read back, then save the new path of the active project).
// They reach the config file and the folders init and the copy create, nothing else.
async function handleProject(req: http.IncomingMessage, res: http.ServerResponse, segments: string[]): Promise<void> {
  const [, , sub, ...rest] = segments;
  if (rest.length) throw new HttpError(404, 'Not found', 'not-found');

  if (sub === undefined) {
    if (req.method === 'GET') {
      try {
        return send(res, 200, settingsReply());
      } catch (err) {
        throw new HttpError(500, messageOf(err), 'config-invalid');
      }
    }
    if (req.method === 'PUT') {
      requireHeader(req);
      const body = await readJson(req);
      const changes: ConfigChanges = {};
      if (body.projectName !== undefined) changes.projectName = body.projectName;
      if (body.dataDir !== undefined) changes.dataDir = body.dataDir;
      // From here to the switch there is no await: no request can start between the check and the switch.
      if (body.codeBase !== undefined) changes.codeBase = body.codeBase;
      const switches = changes.dataDir !== undefined || changes.codeBase !== undefined;
      if (switches && busy > 0) {
        throw new HttpError(409, 'A save is running. Try again in a moment.', 'busy');
      }
      if (changes.codeBase !== undefined) {
        if (changes.dataDir !== undefined) throw new HttpError(400, 'Save either a code base or a data folder, not both.', 'refused');
        if (typeof changes.codeBase !== 'string') throw new HttpError(400, 'The code base must be text.', 'refused');
        const c = confinedCodeBase(changes.codeBase);
        if (!fs.existsSync(c.plansDir)) {
          throw new HttpError(400, 'The code base has no .plans folder: it must be created by init or the copy first.', 'refused');
        }
        changes.codeBase = c.dir;
      }
      let saved;
      try {
        saved = saveConfig(changes, { file: configPath() });
      } catch (err) {
        throw new HttpError(400, messageOf(err), 'refused');
      }
      if (switches) switchTo(saved.dataDir);
      return send(res, 200, { ...settingsReply(), switched: switches });
    }
    throw new HttpError(405, 'Method not allowed');
  }

  if (!['check', 'init', 'copy', 'pick', 'migrate', 'add', 'relocate-plan', 'relocate-apply'].includes(sub as string)) throw new HttpError(404, 'Not found', 'not-found'); // sub is set here
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  requireHeader(req);

  if (sub === 'add') return send(res, 200, await addProject(await readJson(req)));
  if (sub === 'relocate-plan') return send(res, 200, planRelocation(await readJson(req)));
  if (sub === 'relocate-apply') return send(res, 200, applyRelocation(await readJson(req)));

  // Runs only when asked: copies the older layout of the served folder into backlog folders (no body).
  if (sub === 'migrate') {
    busy++;
    try {
      const result = migrateOlderLayout(getDataDir());
      if ('refused' in result) throw new HttpError(400, result.refused, 'refused');
      return send(res, 200, result);
    } finally {
      busy--;
    }
  }

  // Only asks for a folder: nothing is saved, switched or created here; the path then goes through check.
  if (sub === 'pick') {
    let dir;
    try {
      dir = await folderDialog(getDataDir());
    } catch (err) {
      throw new HttpError(500, messageOf(err), 'picker-unavailable');
    }
    return send(res, 200, dir ? { dir } : { cancelled: true });
  }

  const body = await readJson(req);

  // A body with `codeBase` works on `<codeBase>/.plans`; a body with `dir` works on the folder itself.
  const forCodeBase = body.codeBase !== undefined;
  if (sub === 'check') return send(res, 200, forCodeBase ? checkCodeBase(body.codeBase) : checkFolder(body.dir));

  busy++;
  try {
    if (forCodeBase) {
      const c = confinedCodeBase(body.codeBase);
      if (sub === 'init') {
        try {
          return send(res, 200, await initCodeBase(c.dir));
        } catch (err) {
          throw new HttpError(500, messageOf(err), 'init-failed');
        }
      }
      const result = copyToCodeBase(getDataDir(), c.dir);
      if ('refused' in result) throw new HttpError(400, result.refused, 'refused');
      if (result.stopped) {
        return send(res, 500, { error: `Copy stopped at ${result.stopped.file}: ${result.stopped.message}`, code: 'copy-stopped', ...result });
      }
      return send(res, 200, result);
    }
    const dir = confined(body.dir);
    if (sub === 'init') {
      try {
        return send(res, 200, await initFolders(dir));
      } catch (err) {
        throw new HttpError(500, messageOf(err), 'init-failed');
      }
    }
    const result = copyData(getDataDir(), dir);
    if ('refused' in result) throw new HttpError(400, result.refused, 'refused');
    if (result.stopped) {
      return send(res, 500, { error: `Copy stopped at ${result.stopped.file}: ${result.stopped.message}`, code: 'copy-stopped', ...result });
    }
    return send(res, 200, result);
  } finally {
    busy--;
  }
}

// ---------- Document editor ----------

function docsConfig(): ProjectConfig {
  try {
    return loadConfig({ file: configPath() });
  } catch (err) {
    throw new HttpError(500, messageOf(err), 'config-invalid');
  }
}

function linkedFolder(): string | null {
  return docsConfig().docsFolder;
}

async function docsReply(): Promise<DocsReply> {
  const folder = linkedFolder();
  if (folder === null) return { folder, status: 'unlinked', reports: [] };
  const reports = await listReports(folder);
  return reports === null ? { folder, status: 'unreadable', reports: [] } : { folder, status: 'ok', reports };
}

// PUT /api/docs/folder: { dir }. A refused folder saves nothing, so the earlier link stays.
function linkFolder(dir: unknown): void {
  const c = confineDocsFolder(dir);
  if (!c.ok) throw new HttpError(400, c.reason, 'refused');
  try {
    saveConfig({ docsFolder: c.dir }, { file: configPath() });
  } catch (err) {
    throw new HttpError(400, messageOf(err), 'refused');
  }
}

function requireLinkedFolder(): string {
  const folder = linkedFolder();
  if (folder === null) throw new HttpError(404, 'No folder is linked', 'not-found');
  return folder;
}

function decodeSegment(encoded: string, what: string): string {
  try {
    return decodeURIComponent(encoded);
  } catch {
    throw new HttpError(400, `Bad ${what}`, 'invalid-name');
  }
}

async function sendReport(res: http.ServerResponse, encoded: string): Promise<void> {
  const name = decodeSegment(encoded, 'report name');
  const folder = requireLinkedFolder();
  try {
    send(res, 200, await readReport(folder, name));
  } catch (err) {
    throw mapFsError(err, name);
  }
}

// /api/docs/comments (GET: every comment of the linked folder, POST adds one), /api/docs/comments/resolve-addressed (POST),
// /api/docs/comments/<id> (PATCH, DELETE), .../<id>/replies (POST) and .../<id>/replies/<reply id> (PATCH, DELETE).
// `parts` are the path segments after `comments`. Every request but the GET needs the same-origin header.
async function handleComments(req: http.IncomingMessage, res: http.ServerResponse, parts: string[]): Promise<void> {
  const [first, second, third, ...rest] = parts;
  if (rest.length || (second !== undefined && second !== 'replies')) throw new HttpError(404, 'Not found', 'not-found');
  if (first === undefined && req.method === 'GET') return send(res, 200, readFolderComments(requireLinkedFolder()));

  const isAllowed = (...methods: string[]) => {
    if (!methods.includes(req.method ?? '')) throw new HttpError(405, 'Method not allowed');
    requireHeader(req);
  };

  if (first === undefined) {
    isAllowed('POST');
    const body = await readJson(req);
    return send(res, 200, await createComment(requireLinkedFolder(), body));
  }
  if (first === 'resolve-addressed' && second === undefined) {
    isAllowed('POST');
    const body = await readJson(req);
    return send(res, 200, resolveReportComments(requireLinkedFolder(), body));
  }
  const id = decodeSegment(first, 'comment id');
  if (second === undefined) {
    isAllowed('PATCH', 'DELETE');
    if (req.method === 'DELETE') return send(res, 200, removeComment(requireLinkedFolder(), id));
    const body = await readJson(req);
    return send(res, 200, changeComment(requireLinkedFolder(), id, body));
  }
  if (third === undefined) {
    isAllowed('POST');
    const body = await readJson(req);
    return send(res, 200, createReply(requireLinkedFolder(), id, body));
  }
  const replyId = decodeSegment(third, 'reply id');
  isAllowed('PATCH', 'DELETE');
  if (req.method === 'DELETE') return send(res, 200, removeReply(requireLinkedFolder(), id, replyId));
  const body = await readJson(req);
  return send(res, 200, changeReply(requireLinkedFolder(), id, replyId, body));
}

// GET /api/docs/programs: searches again on each request, so a program installed meanwhile is found.
function programsReply(): ProgramsReply {
  const config = docsConfig();
  const status = (program: Parameters<typeof findProgram>[0]): ProgramStatus => {
    const { path: found, key } = findProgram(program, config);
    return { found: found !== null, key };
  };
  return { pandoc: status('pandoc'), libreOffice: status('libreOffice') };
}

function requireProgram(program: Parameters<typeof findProgram>[0], label: string, code: string, config: ProjectConfig): string {
  const { path: found, key } = findProgram(program, config);
  if (found !== null) return found;
  const why = key ? ` The config key ${key} names no program.` : '';
  throw new HttpError(409, `${label} was not found.${why}`, code);
}

// POST /api/docs/generate: { report, format }. Checks the body, then the programs, then runs; a refused request runs
// nothing. Closing the request stops the run. The report is read once, and that text comes back with the file, because the
// page places its values by it.
async function generate(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  const stopped = new AbortController();
  // Before the first await, so that no close is missed.
  res.once('close', () => {
    if (!res.writableFinished) stopped.abort();
  });
  requireHeader(req);
  const body: unknown = await readJson(req);
  const { report, format } = (typeof body === 'object' && body !== null ? body : {}) as Body;
  if (typeof report !== 'string') throw new HttpError(400, 'report must be text.', 'invalid-body');
  if (format !== 'docx' && format !== 'pdf') throw new HttpError(400, 'format must be docx or pdf.', 'invalid-body');
  const folder = requireLinkedFolder();
  const { content } = await readReport(folder, report).catch((err: unknown) => {
    throw mapFsError(err, report);
  });
  const config = docsConfig();
  const pandoc = requireProgram('pandoc', 'Pandoc', 'no-pandoc', config);
  const libreOffice = format === 'pdf' ? requireProgram('libreOffice', 'LibreOffice', 'no-libreoffice', config) : null;
  const file = await generateFile({ content, format: format as GenerateFormat, pandoc, libreOffice, signal: stopped.signal });
  const reply: GenerateReply = { content, file: file.toString('base64') };
  send(res, 200, reply);
}

// /api/docs (GET: the linked folder and its reports), /api/docs/folder (PUT links a folder), /api/docs/reports/<name>
// (GET one report), /api/docs/open (POST opens the linked folder in the file explorer), /api/docs/programs (GET says which
// programs that make files are found), /api/docs/generate (POST makes a Word or PDF file of a report) and the comment
// routes (see handleComments). Reports are only read. A change to a comment writes the comments file in the linked folder, and the
// folder's .gitignore when git needs it.
async function handleDocs(req: http.IncomingMessage, res: http.ServerResponse, segments: string[]): Promise<void> {
  const [, , sub, name, ...rest] = segments;
  if (sub === 'comments') return handleComments(req, res, segments.slice(3));
  const onlyMethod = (method: string) => {
    if (req.method !== method) throw new HttpError(405, 'Method not allowed');
  };
  if (sub === undefined) {
    onlyMethod('GET');
    return send(res, 200, await docsReply());
  }
  if (sub === 'folder' && name === undefined) {
    onlyMethod('PUT');
    requireHeader(req);
    linkFolder((await readJson(req)).dir);
    return send(res, 200, await docsReply());
  }
  if (sub === 'reports' && name !== undefined && !rest.length) {
    onlyMethod('GET');
    return sendReport(res, name);
  }
  if (sub === 'programs' && name === undefined) {
    onlyMethod('GET');
    return send(res, 200, programsReply());
  }
  if (sub === 'generate' && name === undefined) {
    onlyMethod('POST');
    return generate(req, res);
  }
  if (sub === 'open' && name === undefined) {
    onlyMethod('POST');
    requireHeader(req);
    // Never a path from the request. A folder that is gone is not handed to the explorer, which would show another one.
    const folder = requireLinkedFolder();
    if (!isFolder(folder)) throw new HttpError(404, `${folder} was not found`, 'not-found');
    openFolder(folder);
    return send(res, 200, { ok: true });
  }
  throw new HttpError(404, 'Not found', 'not-found');
}

// ---------- API ----------

// POST /api/relink counts as a write, so a switch of data folder cannot land in the middle of it.
async function handleRelink(req: http.IncomingMessage, res: http.ServerResponse, segments: string[]): Promise<void> {
  if (segments.length > 2) throw new HttpError(404, 'Not found', 'not-found');
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  requireHeader(req);
  const body = await readJson(req);
  busy++;
  try {
    send(res, 200, await relinkBacklogs(getDataDir(), body));
  } finally {
    busy--;
  }
}

// The shared files of the data folder: `/api/lexicon` and `/api/lexicon-suggestions`. GET reads the file (a missing file reads as an
// empty one); PUT writes the body and creates the file when it is missing, because no backlog could have created it.
const SHARED_FILES: Record<string, { file: (dataDir: string) => string; name: string }> = {
  lexicon: { file: lexiconFile, name: 'lexicon.csv' },
  'lexicon-suggestions': { file: lexiconSuggestionsFile, name: 'lexicon-suggestions.csv' },
};

async function handleSharedLexicon(req: http.IncomingMessage, res: http.ServerResponse, route: string): Promise<void> {
  const { file, name } = SHARED_FILES[route];
  const full = file(getDataDir());
  if (req.method !== 'GET') requireHeader(req);
  try {
    if (req.method === 'GET') {
      const content = await fs.promises.readFile(full, 'utf8').catch((err: unknown) => {
        if (codeOf(err) === 'ENOENT') return '';
        throw err;
      });
      return send(res, 200, { content });
    }
    if (req.method === 'PUT') {
      const content = await readBody(req);
      busy++;
      try {
        await fs.promises.writeFile(full, content, 'utf8');
      } finally {
        busy--;
      }
      return send(res, 200, { ok: true });
    }
  } catch (err) {
    throw mapFsError(err, name);
  }
  throw new HttpError(405, 'Method not allowed');
}

// The unsettled terms of a refused merge, as the 409 reply names them.
function refusedMerge(unsettled: string[], changed: boolean): ReplyError {
  const message = changed
    ? 'The lexicons changed since the merge was planned. Reload the plan and choose again.'
    : `Choose a version of each term before merging: ${unsettled.join(', ')}.`;
  const e: ReplyError = new HttpError(409, message, changed ? 'changed' : 'unsettled');
  e.detail = { unsettled, changed };
  return e;
}

// GET /api/lexicon/merge: { waiting, files, plan }, read only. `waiting` is true while a backlog folder holds a lexicon or suggestions
// file; `files` names those files, relative to the data folder.
// POST /api/lexicon/merge: { fingerprint, choices: { <term key>: <version index> } }. Refused with 409 (naming the unsettled terms,
// or `changed`) and nothing written unless every conflict has a valid choice and the sources are the ones the fingerprint was made for;
// otherwise writes the two shared files, then renames each merged source, and replies { written, renamed, failed }.
async function handleLexiconMerge(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  const dataDir = getDataDir();
  if (req.method === 'GET') {
    const { input, files } = readMergeSources(dataDir);
    const status: LexiconMergeStatus = { waiting: files.length > 0, files: waitingFiles(dataDir, files), plan: planMerge(input) };
    return send(res, 200, status);
  }
  requireHeader(req);
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const body = await readJson(req);
  const { fingerprint, choices } = body;
  if (typeof fingerprint !== 'string') throw new HttpError(400, 'fingerprint must be text.', 'refused');
  if (typeof choices !== 'object' || choices === null || Array.isArray(choices)) throw new HttpError(400, 'choices must be an object of term to version.', 'refused');
  busy++;
  try {
    const { input, files } = readMergeSources(dataDir);
    const merged = applyMerge(input, { fingerprint, choices: choices as Record<string, number> });
    if (!merged.ok) throw refusedMerge(merged.unsettled, merged.changed === true);
    send(res, 200, writeMerge(dataDir, files, merged));
  } finally {
    busy--;
  }
}

// A backlog name as a path segment gives it: percent-encoded.
function decodeName(raw: string): string {
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    throw new HttpError(400, 'Bad backlog name', 'invalid-name');
  }
  return validateBacklogName(decoded);
}

// GET /api/built-stories/<backlog>: { stories, unreadable } (BuiltStoriesReply), read only. Slices are no kind of the file API:
// that would open their files to reads and writes, so this route answers only what the finished slices list.
async function handleBuiltStories(req: http.IncomingMessage, res: http.ServerResponse, segments: string[]): Promise<void> {
  const [, , nameRaw, ...rest] = segments;
  if (nameRaw === undefined || rest.length) throw new HttpError(404, 'Not found', 'not-found');
  if (req.method !== 'GET') throw new HttpError(405, 'Method not allowed');
  const dataDir = getDataDir();
  const name = decodeName(nameRaw);
  if (!fs.existsSync(backlogFile(dataDir, name, 'backlog'))) throw new HttpError(404, `${name} was not found`, 'not-found');
  try {
    send(res, 200, await readBuiltStories(dataDir, name));
  } catch (err) {
    throw mapFsError(err, `The slices of ${name}`);
  }
}

// Counts a write as busy for as long as it runs, so a switch of data folder cannot land in the middle of it.
async function handleApi(req: http.IncomingMessage, res: http.ServerResponse, segments: string[]): Promise<void> {
  if (segments[1] === 'project') return handleProject(req, res, segments);
  if (segments[1] === 'relink') return handleRelink(req, res, segments);
  if (segments[1] === 'docs') return handleDocs(req, res, segments);
  if (segments[1] === 'built-stories') return handleBuiltStories(req, res, segments);
  if (segments[1] === 'lexicon' && segments[2] === 'merge' && segments.length === 3) return handleLexiconMerge(req, res);
  if ((segments[1] === 'lexicon' || segments[1] === 'lexicon-suggestions') && segments.length === 2) return handleSharedLexicon(req, res, segments[1]);
  const writes = req.method !== 'GET' && req.method !== 'HEAD';
  if (writes) busy++;
  try {
    return await handleStoreApi(req, res, segments);
  } finally {
    if (writes) busy--;
  }
}

// A missing optional file (proposals, review, design-index) of a backlog that exists reads as an empty file,
// because the browser logs every failed request. A missing backlog folder, or a missing user-stories.csv, is still not found.
async function readOrEmpty(dataDir: string, name: string, kind: string, full: string): Promise<string> {
  try {
    return await fs.promises.readFile(full, 'utf8');
  } catch (err) {
    if (codeOf(err) !== 'ENOENT' || kind === 'backlog' || !fs.existsSync(backlogFile(dataDir, name, 'backlog'))) throw err;
    return '';
  }
}

async function handleStoreApi(req: http.IncomingMessage, res: http.ServerResponse, segments: string[]): Promise<void> {
  const [, kind, resource, fileRaw, ...rest] = segments;
  if (kind === undefined || !STORES.has(kind)) throw new HttpError(404, `Unknown kind "${kind}"`, 'unknown-store');
  const dataDir = getDataDir();

  if (req.method !== 'GET' && req.headers['x-requested-with'] !== 'the-toolbox') {
    throw new HttpError(403, 'Missing X-Requested-With header', 'forbidden');
  }
  if (rest.length) throw new HttpError(404, 'Not found', 'not-found');

  if (resource === 'open' && fileRaw === undefined) {
    if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
    openFolder(dataDir);
    return send(res, 200, { ok: true });
  }

  if (resource !== 'files') throw new HttpError(404, 'Not found', 'not-found');

  if (fileRaw === undefined) {
    if (req.method === 'GET') return send(res, 200, { files: await listFiles(dataDir, kind) });
    if (req.method === 'POST') {
      const body = await readJson(req);
      // A backlog's content is the server's: a `content` field is ignored for kind `backlog`.
      const content = typeof body.content === 'string' ? body.content : '';
      const name = kind === 'backlog'
        ? await createBacklog(dataDir, body.name)
        : await createKindFile(dataDir, body.name, kind, content);
      return send(res, 201, { name });
    }
    throw new HttpError(405, 'Method not allowed');
  }

  const name = decodeName(fileRaw);
  const full = backlogFile(dataDir, name, kind);

  try {
    if (req.method === 'GET') {
      const content = await readOrEmpty(dataDir, name, kind, full);
      // A backlog comes with its initials; one without backlog.json is given the default, saved on this first open.
      if (kind === 'backlog') return send(res, 200, { name, content, initials: await openInitials(dataDir, name) });
      return send(res, 200, { name, content });
    }
    if (req.method === 'PUT') {
      const content = await readBody(req);
      await fs.promises.access(full); // PUT never creates; 404 if missing
      await fs.promises.writeFile(full, content, 'utf8');
      return send(res, 200, { name });
    }
    if (req.method === 'PATCH' && kind === 'backlog') {
      const body = await readJson(req);
      // { initials } changes the initials; { name } renames (the folder moves, so backlog.json and the initials stay).
      if (body.initials !== undefined) return send(res, 200, { name, initials: await updateInitials(dataDir, name, body.initials) });
      const newName = await renameBacklog(dataDir, name, body.name);
      return send(res, 200, { name: newName });
    }
  } catch (err) {
    throw mapFsError(err, name);
  }
  throw new HttpError(405, 'Method not allowed');
}

// ---------- static files ----------

// Which kind of request a path is: `api` (/api or under /api/, never the app page), `file` (the last segment has an extension: a built file, or a 404)
// or `app` (a page address: the app's index.html, so a reload on any tab works).
export function staticTarget(pathname: string): 'api' | 'file' | 'app' {
  if (pathname === '/api' || pathname.startsWith('/api/')) return 'api';
  const last = pathname.slice(pathname.lastIndexOf('/') + 1);
  return path.extname(last) ? 'file' : 'app';
}

// The browser keeps what the viewer stores per host name, so pages open on `localhost` only: a page asked on `127.0.0.1`
// is sent there with the port of the Host header and the path and query as they were sent. The redirect is temporary and
// never stored, so a browser does not remember it after a rollback. Answers whether it replied.
function redirectToLocalhost(req: http.IncomingMessage, res: http.ServerResponse): boolean {
  const host = /^127\.0\.0\.1(:\d+)?$/.exec(req.headers.host ?? '');
  // A path only: a full address as the request target cannot be appended to `localhost`.
  if (!host || !req.url?.startsWith('/')) return false;
  res.writeHead(302, { Location: `http://localhost${host[1] ?? ''}${req.url}`, 'Cache-Control': 'no-store' });
  res.end();
  return true;
}

async function handleStatic(req: http.IncomingMessage, res: http.ServerResponse, pathname: string): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed');
  let rel: string;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    throw new HttpError(404, 'Not found');
  }
  const kind = staticTarget(rel);
  // Before the build check: the page on `localhost` then says that the app is not built.
  if (kind === 'app' && redirectToLocalhost(req, res)) return;
  if (!fs.existsSync(DIST_DIR)) throw new HttpError(503, 'The app has not been built yet. Run `npm run build`, then reload.');
  if (kind === 'api') throw new HttpError(404, 'Not found');
  const full = kind === 'app' ? path.join(DIST_DIR, 'index.html') : path.resolve(DIST_DIR, '.' + rel);
  if (full !== DIST_DIR && !full.startsWith(DIST_DIR + path.sep)) throw new HttpError(404, 'Not found');
  const target = full;
  try {
    const st = await fs.promises.stat(target);
    if (st.isDirectory()) throw new Error('directory');
  } catch {
    throw new HttpError(404, 'Not found');
  }
  const data = await fs.promises.readFile(target);
  const type = MIME[path.extname(target).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : data);
}

// ---------- server ----------

export const server = http.createServer(async (req, res) => {
  try {
    // Guard against DNS rebinding: only accept loopback host names.
    const host = (req.headers.host || '').replace(/:\d+$/, '');
    if (host !== 'localhost' && host !== '127.0.0.1') throw new HttpError(403, 'Forbidden');

    const { pathname } = new URL(req.url ?? '/', 'http://localhost');
    if (pathname.startsWith('/api/')) {
      await handleApi(req, res, ['', ...pathname.split('/').filter(Boolean).slice(1)]);
    } else {
      await handleStatic(req, res, pathname);
    }
  } catch (err) {
    const e = mapFsError(err, 'File');
    if (res.headersSent) return res.end();
    const reply: ApiError = { error: e.message, code: e.code };
    send(res, e.status, { ...reply, ...(e.detail || {}) });
  }
});

if (import.meta.main) {
  try {
    const { port, firstTaken } = await listenOnFreePort(server, { portValue: process.env.PORT });
    console.log(`Toolbox running at http://localhost:${port}/`);
    if (firstTaken) console.log(`Port ${FIRST_PORT} is in use.`);
    const { projectName } = loadConfig({ file: configPath() });
    if (projectName) console.log(`Project: ${projectName}`);
    console.log(`Data folder: ${getDataDir()}`);
    if (!fs.existsSync(DIST_DIR)) console.log('The app has not been built yet. Run `npm run build` first.');
    const hint = legacyDataHint();
    if (hint) console.log(hint);
    // Only a start script that opened a message channel is told; `process.send` is absent otherwise.
    process.send?.({ port });
  } catch (err) {
    console.error(`Cannot start: ${messageOf(err)}`);
    process.exit(1);
  }
}
