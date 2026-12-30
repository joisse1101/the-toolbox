// Packs the named screens of a canvas export into a folder that opens without claude.ai. Each file is copied byte for byte, nothing is
// written outside the folder and nothing is fetched.

import fs from 'node:fs';
import path from 'node:path';
import { checkScreens } from './check.mjs';
import { RUNTIME_SCRIPT, filesOfScreen, screensByStem } from './choose-files.mjs';
import { recordText, recordedFiles, RECORD_NAME } from './record.mjs';
import { replacePack } from './replace-pack.mjs';
import { readZip } from './zip.mjs';

export const EXIT = { done: 0, unusable: 1, usage: 2, problem: 3, notChecked: 4 };

const unusable = (...errors) => ({ code: EXIT.unusable, errors, lines: [] });

function openExport(zip) {
  let buffer;
  try {
    buffer = fs.readFileSync(zip);
  } catch (err) {
    return { reason: `${zip} cannot be read: ${err.message}` };
  }
  const read = readZip(buffer);
  if (!read.ok) return { reason: `${zip}: ${read.reason}` };
  if (!read.entries.has(RUNTIME_SCRIPT)) return { reason: `${zip} is not an "Entire project" export: it holds no canvas runtime (${RUNTIME_SCRIPT}). Use Share > Export > Entire project.` };
  return read;
}

// Sorts the requested stems into the screens to pack and the sentences about the others.
function chooseScreens(entries, boards) {
  const stems = screensByStem(entries);
  const screens = [];
  const lines = [];
  for (const screen of new Set(boards)) {
    const paths = stems.get(screen) ?? [];
    if (paths.length === 0) lines.push(`missing screen: ${screen} is not in the export; reload the canvas and export it again`);
    else if (paths.length > 1) lines.push(`missing screen: ${screen} fits more than one screen (${paths.join(', ')}); rename one on the canvas`);
    else {
      const found = filesOfScreen(entries, paths[0]);
      if (found.refusals.length) lines.push(`refused ${screen}: ${found.refusals.join('; ')}`);
      else screens.push({ screen, path: paths[0], files: found.files, problems: found.problems });
    }
  }
  return { screens, lines };
}

// What the check says of each screen. A screen it gives no answer for is not checked, never complete, and a problem found by reading
// makes a screen incomplete whatever the check says.
async function judge(check, dir, screens) {
  let answers = [];
  let failure = 'the check gave no result for this screen';
  try {
    answers = await check({ dir, screens: screens.map(({ screen, path: screenPath }) => ({ screen, path: screenPath })) });
  } catch (err) {
    failure = `the check failed: ${err.message}`;
  }
  return screens.map(({ screen, path: screenPath, problems }) => {
    const answer = answers.find((a) => a.path === screenPath);
    const all = [...new Set([...problems, ...(answer?.result === 'incomplete' ? (answer.problems ?? []) : [])])];
    if (all.length || answer?.result === 'incomplete') return { screen, path: screenPath, result: 'incomplete', problems: all };
    if (answer?.result === 'complete') return { screen, path: screenPath, result: 'complete' };
    return { screen, path: screenPath, result: 'not checked', reason: answer?.reason ?? failure };
  });
}

const screenLine = ({ screen, result, problems, reason }) => `${screen}: ${result}${problems ? `: ${problems.join('; ')}` : ''}${reason ? `: ${reason}` : ''}`;

function writeFiles(folder, entries, files) {
  for (const name of files) {
    const target = path.join(folder, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, entries.get(name)());
  }
}

// -> { code: one of EXIT, lines: [what was done], errors: [why nothing was written] }
export async function pack({ zip, boards, out, check = checkScreens }) {
  const opened = openExport(zip);
  if (opened.reason) return unusable(opened.reason);
  const { entries, unsafe } = opened;
  const outside = unsafe.map((name) => `problem: the zip entry ${name} names a path outside the folder; nothing was written for it`);
  const outDir = path.resolve(out);
  const older = recordedFiles(outDir);
  if (older.error) return unusable(older.error);

  let staging;
  try {
    const { screens, lines } = chooseScreens(entries, boards);
    if (screens.length === 0) return unusable(...outside, ...lines, 'no screen could be packed, so nothing was written');
    const files = [...new Set(screens.flatMap((s) => s.files))].filter((name) => name !== RECORD_NAME);
    // Beside the folder, so that the finished files can be renamed into it.
    fs.mkdirSync(path.dirname(outDir), { recursive: true });
    staging = fs.mkdtempSync(path.join(path.dirname(outDir), '.canvas-pack-'));
    const staged = path.join(staging, 'pack');
    writeFiles(staged, entries, files);
    const judged = await judge(check, staged, screens);
    fs.writeFileSync(path.join(staged, RECORD_NAME), recordText(judged, files));
    const errors = replacePack({ staged, backup: path.join(staging, 'old'), out: outDir, files, oldFiles: older.files });
    if (errors.length) return unusable(...errors);
    const incomplete = outside.length > 0 || lines.length > 0 || judged.some((s) => s.result === 'incomplete');
    const code = incomplete ? EXIT.problem : judged.some((s) => s.result === 'not checked') ? EXIT.notChecked : EXIT.done;
    return { code, errors: [], lines: [...outside, ...lines, ...judged.map(screenLine), `wrote ${judged.length} screen(s), ${files.length} file(s) and ${RECORD_NAME} to ${out}`] };
  } catch (err) {
    return unusable(`the pack could not be made: ${err.message}`);
  } finally {
    if (staging) fs.rmSync(staging, { recursive: true, force: true });
  }
}
