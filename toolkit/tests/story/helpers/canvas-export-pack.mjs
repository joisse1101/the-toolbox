// A temp folder to pack made-up exports in, shared by the canvas export tests.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pack } from '../../../skills/jois-story-plan/canvas-export/pack.mjs';
import { notChecked } from '../../../skills/jois-story-plan/canvas-export/check.mjs';
import { folderFiles, zipBytes } from './canvas-export-zip.mjs';

export const HOME = 'mock-home-desktop';
export const LIVE = 'mock-live-desktop';
export const CARDS = 'mock-cards-desktop';

// A check that finds every screen complete, in place of the browser.
export const allComplete = async ({ screens }) => screens.map(({ path: screenPath }) => ({ path: screenPath, result: 'complete' }));

// Every file under `folder` as { path: text }, or null when the folder does not exist.
export const tree = (folder) =>
  fs.existsSync(folder) ? Object.fromEntries(Object.entries(folderFiles(folder)).map(([name, bytes]) => [name, bytes.toString('utf8')])) : null;

export function workspace(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'canvas-export-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const zip = path.join(root, 'mock-export.zip');
  const out = path.join(root, 'work', 'designs');
  // Zips `extra` on top of the made-up export and packs `boards` of it. No browser is opened unless a test gives its own check.
  const run = (boards, { extra = {}, files, into = out, check = notChecked } = {}) => {
    fs.writeFileSync(zip, zipBytes(files ?? { ...folderFiles(), ...extra }));
    return pack({ zip, boards, out: into, check });
  };
  return { root, zip, out, run };
}
