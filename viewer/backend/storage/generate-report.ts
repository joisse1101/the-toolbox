// Makes a Word or PDF file from a report's text: Pandoc writes the Word file, and LibreOffice turns it into a PDF. Each run
// works in a folder of its own under the system's temp folder, which is removed when the run ends. One run at a time. The
// programs are started with an argument list and no shell, the report goes in through standard input, and nothing from a
// request becomes an argument.

import { spawn } from 'node:child_process';
import type { ChildProcess, SpawnOptions } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { HttpError } from '#shared/storage/file-name.ts';
import { messageOf } from './errors.ts';
import type { GenerateCode, GenerateFailure, GenerateFormat } from '#shared/types.ts';

// How Pandoc reads a report, as close to the reader as it goes. The options, in the order of the groups:
// - `-raw_html -native_divs -native_spans -tex_math_dollars -yaml_metadata_block` keep every placeholder as text: without
//   them `<DEV1>` or `<DIV>` is dropped as HTML, `$<MATH>$` becomes an equation and a YAML block at the top is swallowed.
// - `+lists_without_preceding_blankline -blank_before_header -blank_before_blockquote` start lists, headings and quotes
//   where the reader starts them.
// - `+autolink_bare_uris -smart -implicit_figures` turn bare addresses into links, keep quotes and `--` as typed, and stop
//   Pandoc from writing the description of a lone image twice.
// - The rest switches off marks that only Pandoc knows. The reader shows them as text, and Pandoc would change or drop the
//   text: a first line with `%`, `\begin{x}`, `[TBC]{.mark}` or `x^[TBC]^`. Lists such as `a)` stay on, because without
//   them `1)` is no list either.
export const PANDOC_READER = 'markdown-raw_html-native_divs-native_spans-tex_math_dollars-yaml_metadata_block'
  + '+lists_without_preceding_blankline-blank_before_header-blank_before_blockquote'
  + '+autolink_bare_uris-smart-implicit_figures'
  + '-pandoc_title_block-raw_tex-latex_macros-raw_attribute-definition_lists-example_lists-line_blocks-fenced_divs-bracketed_spans'
  + '-superscript-subscript-inline_notes-citations-header_attributes-inline_code_attributes-fenced_code_attributes-link_attributes'
  + '-grid_tables-multiline_tables-simple_tables-table_captions';

const MAX_MESSAGES = 4000;
const RUN_LIMIT_MS = 2 * 60 * 1000;
// How long a stopped or ended program may keep its output open before the run goes on without it.
const CLOSE_GRACE_MS = 5000;

export type ProgramLabel = GenerateFailure['program'];
export type ProgramStarter = (program: string, args: string[], options: SpawnOptions) => ChildProcess;

// One replaceable function, so tests start a script of their own instead of Pandoc or LibreOffice.
let startProgram: ProgramStarter = (program, args, options) => spawn(program, args, options);
export function setProgramStarter(fn?: ProgramStarter): void {
  startProgram = fn ?? ((program, args, options) => spawn(program, args, options));
}

// The time limit of a run; only tests change it.
let runLimit = RUN_LIMIT_MS;
export function setRunLimit(ms: number = RUN_LIMIT_MS): void {
  runLimit = ms;
}

// A request to make a file that is refused or fails. `detail` goes into the reply beside `error` and `code`.
export class GenerateError extends HttpError {
  detail?: object;

  constructor(status: number, message: string, code: GenerateCode | 'cancelled', detail?: object) {
    super(status, message, code);
    this.detail = detail;
  }
}

function failed(program: ProgramLabel, message: string, exitCode: number | null, messages: string): GenerateError {
  return new GenerateError(500, `${program} ${message}`, 'failed', { program, exitCode, messages });
}

// Nobody reads this reply: the browser has closed the request.
const cancelled = () => new GenerateError(499, 'The run was cancelled.', 'cancelled');

// ---------- one program ----------

// Ends the program and the programs it started. `soffice.exe` starts a second process, so the whole tree is ended.
function killTree(child: ChildProcess): void {
  const { pid } = child;
  if (pid === undefined) return;
  if (process.platform !== 'win32') {
    try {
      process.kill(-pid, 'SIGKILL'); // the process group, see `detached`
    } catch {
      child.kill('SIGKILL');
    }
    return;
  }
  // By its full path, so that no `taskkill` of the current folder is run.
  const taskkill = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe');
  const killer = spawn(taskkill, ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  const fallBack = () => { child.kill(); }; // does nothing for a program that has ended
  killer.on('error', fallBack);
  killer.on('exit', (code) => { if (code !== 0) fallBack(); });
}

interface Ran {
  exitCode: number | null;
  output: string; // the end of standard output and standard error, in the order they came
}

// Runs one program to its end. Rejects with the signal's reason when the run was stopped, after the program is gone.
function run(program: string, args: string[], input: string, cwd: string, signal: AbortSignal): Promise<Ran | { startError: string }> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    let child: ChildProcess;
    try {
      child = startProgram(program, args, { cwd, windowsHide: true, shell: false, stdio: 'pipe', detached: process.platform !== 'win32' });
    } catch (err) {
      resolve({ startError: messageOf(err) });
      return;
    }

    let output = '';
    let giveUp: NodeJS.Timeout | undefined;
    let done = false;
    const collect = (text: string) => {
      output += text;
      // Kept longer than the reply needs, because paths are taken out of it first.
      if (output.length > MAX_MESSAGES * 10) output = output.slice(-MAX_MESSAGES * 5);
    };
    const finish = (settle: () => void) => {
      if (done) return;
      done = true;
      clearTimeout(giveUp);
      signal.removeEventListener('abort', stop);
      settle();
    };
    const end = (exitCode: number | null) => finish(() => (signal.aborted ? reject(signal.reason) : resolve({ exitCode, output })));
    // When the program has ended but something still holds its output open, or when it cannot be ended.
    const stopWaiting = () => {
      giveUp ??= setTimeout(() => {
        child.stdout?.destroy();
        child.stderr?.destroy();
        child.unref();
        end(child.exitCode);
      }, CLOSE_GRACE_MS);
    };
    function stop(): void {
      // The process id of an ended program may belong to another one by now.
      if (child.exitCode === null && child.signalCode === null) killTree(child);
      stopWaiting();
    }

    child.stdout?.setEncoding('utf8').on('data', collect);
    child.stderr?.setEncoding('utf8').on('data', collect);
    // A program that ends before it has read its input closes the pipe (EPIPE); the exit code says what happened.
    child.stdin?.on('error', () => {});
    child.on('error', (err) => {
      // Without a process id the program never started. Any other error is from ending it.
      if (child.pid === undefined) finish(() => resolve({ startError: err.message }));
    });
    child.on('exit', stopWaiting);
    child.on('close', end);
    signal.addEventListener('abort', stop);
    child.stdin?.end(input, 'utf8');
  });
}

// ---------- the run ----------

// `text` without the run folder and the temp folder, in every form a program may print them.
function withoutPaths(text: string, folders: string[]): string {
  let result = text;
  for (const folder of folders) {
    // The URL first: the plain form is a part of it.
    for (const form of [pathToFileURL(folder).href, folder, folder.split(path.sep).join('/')]) {
      const escaped = form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      result = result.replace(new RegExp(`${escaped}[\\\\/]?`, process.platform === 'win32' ? 'gi' : 'g'), '');
    }
  }
  return result;
}

function realPath(folder: string): string {
  try {
    return fs.realpathSync.native(folder);
  } catch {
    return folder;
  }
}

// One program of the run: its exit code must be 0 and the file `made` must be there afterwards.
async function step(
  label: ProgramLabel, program: string, args: string[], input: string, folder: string, made: string, signal: AbortSignal,
): Promise<void> {
  // The long and the short form of each folder, the run folder first because it lies in the temp folder.
  const hidden = () => [...new Set([realPath(folder), folder, realPath(os.tmpdir()), os.tmpdir()])];
  const report = (message: string, exitCode: number | null, output: string) => failed(label, message, exitCode, withoutPaths(output, hidden()).slice(-MAX_MESSAGES).trim());

  const ran = await run(program, args, input, folder, signal);
  if ('startError' in ran) throw report('could not be started.', null, ran.startError);
  if (ran.exitCode !== 0) throw report('could not make the file.', ran.exitCode, ran.output);
  // LibreOffice can end with 0 and write nothing.
  if (!fs.existsSync(made)) throw report('ended without making the file.', ran.exitCode, ran.output);
}

// Removes a run's folder. Tried again for a short time, because Windows may still hold a file of a stopped program.
async function removeFolder(folder: string): Promise<void> {
  try {
    await fs.promises.rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  } catch (err) {
    console.error(`Could not remove the temporary folder ${folder}: ${messageOf(err)}`);
  }
}

export interface GenerateJob {
  content: string;
  format: GenerateFormat;
  pandoc: string;
  libreOffice: string | null; // needed for a PDF
  signal: AbortSignal; // aborted when the browser closes the request
}

let running = false;

/** The made file. Throws a GenerateError: `busy`, `failed`, `timeout`, or `cancelled` when `signal` is aborted. */
export async function generateFile({ content, format, pandoc, libreOffice, signal }: GenerateJob): Promise<Buffer> {
  if (signal.aborted) throw cancelled();
  if (running) throw new GenerateError(409, 'Another file is being made. Try again in a moment.', 'busy');
  running = true;

  const stopper = new AbortController();
  const cancel = () => stopper.abort(cancelled());
  signal.addEventListener('abort', cancel);
  const timer = setTimeout(() => {
    stopper.abort(new GenerateError(504, 'Making the file took too long, so it was stopped.', 'timeout'));
  }, runLimit);
  let folder: string | undefined;
  try {
    folder = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'viewer-docs-'));
    const word = path.join(folder, 'report.docx');
    const args = ['-f', PANDOC_READER, '-t', 'docx', '--sandbox', '--data-dir', folder, '-o', word];
    await step('Pandoc', pandoc, args, content, folder, word, stopper.signal);
    if (format === 'docx') return await fs.promises.readFile(word);

    if (libreOffice === null) throw new GenerateError(409, 'LibreOffice was not found.', 'no-libreoffice');
    const pdf = path.join(folder, 'report.pdf');
    // A profile of its own, so that a LibreOffice window that is already open does not get in the way.
    const profile = pathToFileURL(path.join(folder, 'lo-profile')).href;
    const convert = ['--headless', '--norestore', `-env:UserInstallation=${profile}`, '--convert-to', 'pdf', '--outdir', folder, word];
    await step('LibreOffice', libreOffice, convert, '', folder, pdf, stopper.signal);
    return await fs.promises.readFile(pdf);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
    if (folder !== undefined) await removeFolder(folder);
    running = false;
  }
}
