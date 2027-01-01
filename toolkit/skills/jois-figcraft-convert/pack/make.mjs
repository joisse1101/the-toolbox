// Makes the pack: reads the screens from a copy of the FigCraft file, writes their files beside the output folder, compares each page
// with its picture and moves the pack into place with the record and the replace rules of the export script.

import fs from 'node:fs';
import path from 'node:path';
import { EXIT, judge, removeOlderCopies, screenLine } from '../../jois-story-plan/canvas-export/pack.mjs';
import { privateLinks } from '../../jois-story-plan/canvas-export/private-links.mjs';
import { recordText, recordedFiles, RECORD_NAME } from '../../jois-story-plan/canvas-export/record.mjs';
import { replacePack } from '../../jois-story-plan/canvas-export/replace-pack.mjs';
import { findFigcraft, readVersion, versionWarning } from '../figcraft/cli.mjs';
import { comparePages } from './compare-pages.mjs';
import { pageOf } from './page.mjs';
import { readScreens, withCopy } from './read.mjs';
import { structureOf } from './structure.mjs';

const unusable = (...errors) => ({ code: EXIT.unusable, errors, lines: [] });

// -> { files: Map<name, bytes>, problems, expected }, or { refused } for a screen that may not be written.
function filesOfScreen(screen) {
  const { structure, links, problems, expected } = structureOf(screen);
  const page = pageOf(screen, expected);
  const files = new Map([
    [`${screen.stem}.png`, screen.picture],
    [`${screen.stem}.html`, Buffer.from(page.html)],
    [`${screen.stem}.json`, Buffer.from(`${JSON.stringify(structure, null, 2)}\n`)],
    ...screen.images.files,
    ...page.files,
  ]);
  // The links of the visible layers are checked too: the page and the structure do not keep every one of them.
  const checked = [...files, ['its links', Buffer.from(links.join('\n'))]];
  if (checked.some(([name, bytes]) => privateLinks(name, bytes, () => false).length)) {
    return { refused: 'a text, a link or a prototype target on it holds a claude.ai address; remove the address in FigCraft and pack again' };
  }
  return { files, problems: [...problems, ...page.problems], expected };
}

// -> { code: one of EXIT, lines: [what was done], errors: [why nothing was written] }
export async function makePack({ file, screens: wanted, out, replaceOlder, check = comparePages, say = (line) => console.error(line) }) {
  const outDir = path.resolve(out);
  // The pack's own screens would be taken for the older copies.
  if (replaceOlder && path.resolve(replaceOlder) === outDir) return unusable('--replace-older names the output folder itself; give the folder that holds the older copies');
  if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return unusable(`${file} cannot be read: there is no such file`);
  const older = recordedFiles(outDir);
  if (older.error) return unusable(older.error);

  let staging;
  try {
    const cli = findFigcraft();
    const warning = versionWarning(await readVersion(cli));
    if (warning) say(warning);
    const read = await withCopy(file, (copy, work) => readScreens({ cli, copy, work, wanted: [...new Set(wanted)] }));

    const lines = [...read.lines];
    const screens = [];
    const files = new Map();
    for (const screen of read.screens) {
      const found = filesOfScreen(screen);
      if (found.refused) lines.push(`refused ${screen.stem}: ${found.refused}`);
      else {
        for (const [name, bytes] of found.files) files.set(name, bytes);
        screens.push({ screen: screen.stem, path: `${screen.stem}.html`, problems: found.problems, expected: found.expected });
      }
    }
    if (screens.length === 0) return unusable(...lines, 'no screen could be packed, so nothing was written');

    // Beside the folder, so that the finished files can be renamed into it.
    fs.mkdirSync(path.dirname(outDir), { recursive: true });
    staging = fs.mkdtempSync(path.join(path.dirname(outDir), '.figcraft-pack-'));
    const staged = path.join(staging, 'pack');
    fs.mkdirSync(staged);
    for (const [name, bytes] of files) fs.writeFileSync(path.join(staged, name), bytes);
    const compare = ({ dir }) => check({ dir, screens: screens.map(({ path: screenPath, expected }) => ({ path: screenPath, ...expected })) });
    const judged = await judge(compare, staged, screens);
    const names = [...files.keys()];
    fs.writeFileSync(path.join(staged, RECORD_NAME), recordText(judged, names));
    const errors = replacePack({ staged, backup: path.join(staging, 'old'), out: outDir, files: names, oldFiles: older.files });
    if (errors.length) return unusable(...errors);
    const replaced = replaceOlder ? removeOlderCopies(path.resolve(replaceOlder), replaceOlder, judged.map((s) => s.screen)) : { lines: [], failed: false };
    const incomplete = replaced.failed || lines.length > 0 || judged.some((s) => s.result === 'incomplete');
    const code = incomplete ? EXIT.problem : judged.some((s) => s.result === 'not checked') ? EXIT.notChecked : EXIT.done;
    return { code, errors: [], lines: [...lines, ...judged.map(screenLine), `wrote ${judged.length} screen(s), ${names.length} file(s) and ${RECORD_NAME} to ${out}`, ...replaced.lines] };
  } catch (error) {
    return unusable(`the pack could not be made: ${error.message}`);
  } finally {
    if (staging) fs.rmSync(staging, { recursive: true, force: true });
  }
}
