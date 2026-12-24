import { spawn } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { PANDOC_READER, generateFile, setProgramStarter, setRunLimit } from '#backend/storage/generate-report.ts';
import type { GenerateJob, GenerateError } from '#backend/storage/generate-report.ts';
import { allEnded, fakeProgram, until } from '../helpers/fake-program.ts';

// A small Node script stands for Pandoc and LibreOffice. The run folders go into a temp folder of this test, so it can
// see that none is left.
const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'generate-report-test-')));
const runs = path.join(tmp, 'runs');
fs.mkdirSync(runs);
const fake = fakeProgram(tmp);
Object.assign(process.env, { TMPDIR: runs, TEMP: runs, TMP: runs });

const PANDOC = path.join(tmp, 'pandoc.exe');
const OFFICE = path.join(tmp, 'soffice.exe');
const REPORT = '# Week\n\n<DEV1> ![a chart](https://example.com/chart.png) é\n';

test.beforeEach(() => {
  fake.reset();
  setProgramStarter(fake.start);
  setRunLimit(30000);
});
test.afterEach(() => assert.deepEqual(fs.readdirSync(runs), [], 'no run folder is left'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function make(job: Partial<GenerateJob> = {}) {
  return generateFile({ content: REPORT, format: 'docx', pandoc: PANDOC, libreOffice: OFFICE, signal: new AbortController().signal, ...job });
}

async function refusal(promise: Promise<unknown>): Promise<GenerateError & { detail?: { program: string; exitCode: number | null; messages: string } }> {
  try {
    await promise;
  } catch (err) {
    return err as GenerateError & { detail?: { program: string; exitCode: number | null; messages: string } };
  }
  throw new Error('the run did not fail');
}

test('a Word file: Pandoc gets exactly these arguments and the report on standard input', async () => {
  const file = await make();

  assert.equal(file.toString('utf8'), `DOCX of ${REPORT}`);
  const [{ program, args, input, folder, cwd }, ...rest] = fake.ran();
  assert.deepEqual(rest, []);
  assert.equal(program, PANDOC);
  assert.equal(path.dirname(folder), runs);
  assert.equal(cwd, folder);
  assert.deepEqual(args, ['-f', PANDOC_READER, '-t', 'docx', '--sandbox', '--data-dir', folder, '-o', path.join(folder, 'report.docx')]);
  assert.equal(input, REPORT);
  const { shell, windowsHide } = fake.starts[0]!.options;
  assert.deepEqual({ shell, windowsHide }, { shell: false, windowsHide: true });
});

test('the reader is the one of the design', () => {
  assert.equal(PANDOC_READER, 'markdown-raw_html-native_divs-native_spans-tex_math_dollars-yaml_metadata_block'
    + '+lists_without_preceding_blankline-blank_before_header-blank_before_blockquote+autolink_bare_uris-smart-implicit_figures'
    + '-pandoc_title_block-raw_tex-latex_macros-raw_attribute-definition_lists-example_lists-line_blocks-fenced_divs-bracketed_spans'
    + '-superscript-subscript-inline_notes-citations-header_attributes-inline_code_attributes-fenced_code_attributes-link_attributes'
    + '-grid_tables-multiline_tables-simple_tables-table_captions');
});

test('a PDF is made from the Word file by LibreOffice, with its profile in the run folder', async () => {
  const file = await make({ format: 'pdf' });

  assert.equal(file.toString('utf8'), 'PDF of ');
  const [pandoc, office] = fake.ran();
  assert.equal(office!.program, OFFICE);
  assert.equal(office!.folder, pandoc!.folder);
  assert.deepEqual(office!.args, [
    '--headless', '--norestore', `-env:UserInstallation=${pathToFileURL(path.join(office!.folder, 'lo-profile')).href}`,
    '--convert-to', 'pdf', '--outdir', office!.folder, path.join(office!.folder, 'report.docx'),
  ]);
});

test('a failure names the program, the exit code and the end of its messages, without the run and temp folders', async () => {
  fake.reset('fail');

  const err = await refusal(make());

  assert.deepEqual([err.status, err.code, err.detail?.program, err.detail?.exitCode], [500, 'failed', 'Pandoc', 7]);
  const { messages } = err.detail!;
  assert.ok(messages.length <= 4000 && messages.length > 3900, String(messages.length));
  assert.match(messages, /bad file report\.docx lo-profile in /);
  assert.ok(messages.endsWith('last line'));
  assert.ok(!messages.includes('viewer-docs-'), messages.slice(-200));
  assert.ok(!messages.includes(runs) && !messages.includes(path.basename(tmp)), messages.slice(-200));
});

test('a program that ends without the file is a failure, also LibreOffice with exit code 0', async () => {
  fake.reset('no-file');
  const pandoc = await refusal(make());
  fake.reset('no-pdf');
  const office = await refusal(make({ format: 'pdf' }));

  assert.deepEqual([pandoc.code, pandoc.detail?.program, pandoc.detail?.exitCode], ['failed', 'Pandoc', 0]);
  assert.deepEqual([office.code, office.detail?.program, office.detail?.exitCode], ['failed', 'LibreOffice', 0]);
});

test('a program that ends without reading a large report is a failure with its exit code', async () => {
  fake.reset('no-read');

  const err = await refusal(make({ content: 'x'.repeat(5_000_000) }));

  assert.deepEqual([err.code, err.detail?.exitCode], ['failed', 3]);
});

test('a program that cannot be started is a failure without an exit code, and the next run works', async () => {
  setProgramStarter((_program, args, options) => spawn(path.join(tmp, 'no-such-program'), args, options));
  const gone = await refusal(make());
  setProgramStarter(() => { throw new Error('spawn UNKNOWN'); });
  const thrown = await refusal(make());

  for (const err of [gone, thrown]) assert.deepEqual([err.code, err.detail?.program, err.detail?.exitCode], ['failed', 'Pandoc', null]);
  assert.match(gone.detail!.messages, /ENOENT/);
  assert.equal(thrown.detail!.messages, 'spawn UNKNOWN');
  setProgramStarter(fake.start);
  assert.ok(await make());
});

test('the time limit ends the program and the process it started', async () => {
  fake.reset('hang');
  setRunLimit(1500);

  const err = await refusal(make());

  assert.deepEqual([err.status, err.code], [504, 'timeout']);
  assert.equal(fake.pids().length, 2);
  await allEnded(fake.pids());
});

test('the time limit counts for the whole run, LibreOffice included', async () => {
  fake.reset('hang-office');
  setRunLimit(2000);

  const err = await refusal(make({ format: 'pdf' }));

  assert.equal(err.code, 'timeout');
  assert.equal(fake.ran().length, 2);
  await allEnded(fake.pids());
});

test('a cancel ends the processes; a second run is busy until the first is over', async () => {
  fake.reset('hang');
  const controller = new AbortController();
  const first = refusal(make({ signal: controller.signal }));
  await until(() => fake.lines().length === 2);

  const second = await refusal(make());
  controller.abort();

  assert.deepEqual([second.status, second.code], [409, 'busy']);
  assert.equal((await first).code, 'cancelled');
  await allEnded(fake.pids());
  fake.reset();
  assert.ok(await make());
});

test('a cancel before the program started starts nothing', async () => {
  const controller = new AbortController();
  controller.abort();
  assert.equal((await refusal(make({ signal: controller.signal }))).code, 'cancelled');

  const later = new AbortController();
  const run = refusal(make({ signal: later.signal }));
  later.abort(); // while the run folder is being made

  assert.equal((await run).code, 'cancelled');
  assert.equal(fake.starts.length, 0);
});

test('a cancel between Pandoc and LibreOffice does not start LibreOffice', async () => {
  const controller = new AbortController();
  setProgramStarter((program, args, options) => {
    const child = fake.start(program, args, options);
    child.on('close', () => controller.abort());
    return child;
  });

  const err = await refusal(make({ format: 'pdf', signal: controller.signal }));

  assert.equal(err.code, 'cancelled');
  assert.equal(fake.starts.length, 1);
});
