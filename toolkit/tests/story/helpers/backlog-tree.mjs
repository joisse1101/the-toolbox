// Builds a data folder in the one-folder-per-backlog layout inside a temp folder, for the tests of the story skill
// scripts. Paths come from a skill's own copy of the path module, so a test never spells the layout itself.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as bp from '../../../skills/jois-story-review/lib/storage/backlog-paths.mjs';
import { loadBacklog } from '../../../skills/jois-story-plan/lib/backlog/model.mjs';
import { serializeDesignIndex } from '../../../skills/jois-story-plan/lib/design/design-index-csv.mjs';
import { criterionTexts } from '../../../skills/jois-story-plan/lib/skill-support/design-index.mjs';

// A new empty data folder (the tests use no other).
export const tempData = (prefix = 'backlog-tree-') => fs.mkdtempSync(path.join(os.tmpdir(), prefix));

// Writes one file of a backlog (kind: backlog, review, proposals) and returns its path.
export function putFile(dataDir, name, kind, text) {
  const target = bp.backlogFile(dataDir, name, kind);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, text);
  return target;
}

// The path of a file of a backlog (nothing is created).
export const pathOf = (dataDir, name, kind) => bp.backlogFile(dataDir, name, kind);
export const decidedPath = (dataDir, name) => bp.reviewDecidedFile(dataDir, name);

// ---- the plan skill's mock backlog, slice and context map: hand-written, kept in fixtures/habits/ (the story-to-code sample's
// recorded stages are not read here, so recording the sample again never changes these tests) ----
const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'habits');
// The same two design files in the shape from before canvas names: full claude.ai links in designs.json and in the Canvas cells.
const OLD_LINK_FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'habits-old-links');
const SAMPLE_BACKLOG_SETTINGS = path.join(FIXTURES, 'backlog.json');
export const FIXTURE_BACKLOG_CSV = path.join(FIXTURES, 'user-stories.csv');
export const SAMPLE_SLICE_NAME = 'streaks';
export const SAMPLE_SLICE = path.join(FIXTURES, 'slices', SAMPLE_SLICE_NAME);

// Gives a backlog the initials of the sample (H1), for a test that writes its own backlog text with `putFile`.
export function putSampleInitials(dataDir, name) {
  const dir = bp.backlogDir(dataDir, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(SAMPLE_BACKLOG_SETTINGS, path.join(dir, 'backlog.json'));
}

// A temp data folder holding the sample backlog `sample` and, on request, the mock slice, the mock context map and the mock
// design files (design-index.csv and designs.json, with a made-up canvas link; `withDesign: 'old'` gives the old link shape).
// `into` names an existing data folder to fill, such as a temp project's `.plans`.
export function sampleTree({ withSlice = false, withMap = false, withDesign = false, into } = {}) {
  const root = into ?? tempData('sample-tree-');
  putFile(root, 'sample', 'backlog', fs.readFileSync(FIXTURE_BACKLOG_CSV, 'utf8'));
  const dir = bp.backlogDir(root, 'sample');
  putSampleInitials(root, 'sample');
  if (withSlice) fs.cpSync(SAMPLE_SLICE, path.join(bp.slicesDir(root, 'sample'), SAMPLE_SLICE_NAME), { recursive: true });
  if (withMap) {
    for (const f of ['context-map.json', 'context-map.md']) fs.copyFileSync(path.join(FIXTURES, f), path.join(dir, f));
  }
  if (withDesign) {
    const from = withDesign === 'old' ? OLD_LINK_FIXTURES : FIXTURES;
    for (const f of ['design-index.csv', 'designs.json']) fs.copyFileSync(path.join(from, f), path.join(dir, f));
  }
  return root;
}
export const slicesPath = (dataDir, name) => bp.slicesDir(dataDir, name);
export const backlogPath = (dataDir, name) => bp.backlogDir(dataDir, name);

// Index rows that give every story of a backlog's text that has an ID a finished design: one row per criterion, each with a
// made-up artboard. A test changes the rows to make a gap.
export function finishedDesignRows(csv, initials = 'H1') {
  return loadBacklog(csv, { initials }).stories.filter((s) => s.code).flatMap((s) => criterionTexts(s).map((criterion) => ({
    storyId: s.code,
    story: s.title,
    criterion,
    kind: 'main',
    artboards: ['mock-list-default-desktop'],
    viewports: ['desktop'],
    canvas: 'mock-pages',
    extra: {},
  })));
}

// Writes the rows as the backlog's design-index.csv and returns its path.
export function putDesignRows(dataDir, name, rows) {
  const target = path.join(bp.backlogDir(dataDir, name), 'design-index.csv');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, serializeDesignIndex(rows));
  return target;
}
