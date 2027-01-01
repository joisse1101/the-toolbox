import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sampleTree, backlogPath } from './helpers/backlog-tree.mjs';
import { tempProject } from './helpers/temp-project.mjs';
import { writeDesignPointer } from '../../skills/jois-story-design/write-design-pointer.mjs';
import { writeDesignIndex } from '../../skills/jois-story-design/write-design-index.mjs';
import { checkDesignIndex, formatCheck } from '../../skills/jois-story-design/check-design-index.mjs';

// Pins the hand-off of jois-story-design to the shared design loop: no publish question, no own review or fix rounds,
// the guard before the first pointer write, the tools the loop needs, the FigCraft file and the old claude.ai canvas.

const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/jois-story-design');
const text = fs.readFileSync(path.join(SKILL_DIR, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
const flat = text.replace(/\s+/g, ' ');
const front = /^---\n([\s\S]*?)\n---\n/.exec(text)[1];
const tools = /^allowed-tools: (.*)$/m.exec(front)[1].split(/,\s*/);

test('the frontmatter carries the new major version and the date of the change', () => {
  assert.match(front, /version: "4\.0\.0"/);
  assert.match(front, /last_updated: "2027-01-01"/);
});

test('the connection is checked before any question, and a run with no FigCraft or no user draws nothing', () => {
  const check = flat.indexOf('"Before the first question" in `references/design-loop.md` first, before any question');
  assert.ok(check > 0 && check < flat.indexOf('## Find the file'));
  assert.match(flat, /say how to connect FigCraft \(the setup of `jois-figcraft-convert`\), draw nothing and stop/);
  assert.match(flat, /When the user cannot answer \(no `AskUserQuestion`\), say so, draw nothing and stop/);
  assert.match(flat, /need no FigCraft and draw nothing/);
});

test('the shared loop checks the connection, copies the file and stops on a failed read', () => {
  const loop = fs.readFileSync(path.join(SKILL_DIR, 'references', 'design-loop.md'), 'utf8').replace(/\s+/g, ' ');
  assert.match(loop, /## Before the first question/);
  assert.match(loop, /copy the file to `\.scratch\/design-undo\//);
  assert.match(loop, /`done:` line counts any failed read/);
  assert.match(loop, /Run no further round and stop the loop/);
  assert.match(loop, /has no `done:` line/);
  assert.match(loop, /`<n>` is lower than the number of artboards it was sent/);
  assert.match(loop, /do not resume the designer and do not ask the deletion question/);
  assert.match(loop, /Next, and first in every other run, come the canvas name/);
});

test('a failed read is an early stop with no next line', () => {
  assert.match(flat, /Never print it at an early stop \(nothing was saved, a check before the first question failed, the loop stopped on a failed read,/);
});

test('allowed-tools read comments with FigCraft and hold no claude.ai canvas tool', () => {
  for (const t of ['mcp__figcraft__open_file', 'mcp__figcraft__run_command', 'Bash(node *connect.mjs*)', 'Bash(sha256sum *)', 'Bash(cp *)', 'Bash(mkdir -p *)']) assert.ok(tools.includes(t), t);
  assert.ok(!tools.some((t) => /Artifact|claude-artifacts/.test(t)));
  assert.doesNotMatch(text, /Artifact|mcp__claude-artifacts__/);
  assert.match(flat, /`mcp__figcraft__run_command` is for `comment\.list` only/);
});

test('one question names the files found or a new one, and nothing about the design system', () => {
  assert.match(flat, /as \*\*one\*\* `AskUserQuestion`/);
  assert.match(flat, /connect\.mjs --where/);
  assert.match(flat, /proposed as `<backlog>-pages\.figcraft`/);
  assert.match(flat, /mkdir -p/);
  assert.match(flat, /Ask nothing about the design system: it is the page `Design system`/);
  assert.match(flat, /record it \*\*under the canvas name the index already uses\*\*/);
});

test('an old claude.ai canvas names the converter, nothing is drawn on it and the name is kept', () => {
  const old = flat.slice(flat.indexOf('## Old claude.ai canvases'), flat.indexOf('## The story index file'));
  assert.match(old, /`jois-figcraft-convert`/);
  assert.match(old, /This skill draws nothing on it/);
  assert.match(old, /record it under the \*\*same canvas name\*\*, so no row of the index changes/);
  assert.match(old, /\*\*On a no\*\*, change no file and draw nothing on the old canvas/);
  assert.match(old, /renameCanvas/);
});

test('the user checkpoint is in the description and the loop sentence, and the index rows follow it', () => {
  const description = /^description: (.*)$/m.exec(front)[1];
  assert.match(description, /user checkpoint/);
  assert.match(flat, /the user checkpoint \(the user corrects the first drawing by chat, comment in the file or hand edit until they say "go to review"\)/);
  assert.match(flat, /After both reviewers of a round return, run `node <skill folder>\/check-design-index\.mjs <backlog>`/);
  assert.match(flat, /Write no rows during the checkpoint passes\. After the user says "go to review", write the rows from the designer's latest summary/);
  assert.match(flat, /before round 1's index check, and write them again after each review round's designer summary/);
  assert.match(flat, /A correction at the checkpoint that shows a story problem/);
  assert.match(flat, /offer it to `jois-story-propose`/);
});

test('allowed-tools add the guard script and the agent tools', () => {
  for (const t of ['Bash(node *ensure-ignored.mjs*)', 'Agent', 'SendMessage', 'Bash(node *write-design-pointer.mjs*)', 'Bash(node *check-design-index.mjs*)']) assert.ok(tools.includes(t), t);
});

test('no publish question, own review rounds or fix rounds remain', () => {
  assert.doesNotMatch(text, /Publish this design\?/);
  for (const heading of ['Ask before you publish', 'Review after publishing', 'Fix, for up to two rounds', 'What the review could not see']) assert.ok(!text.includes(`## ${heading}`) && !text.includes(`### ${heading}`), heading);
  assert.doesNotMatch(flat, /up to 2 rounds|two rounds|asks one yes\/no and publishes/);
});

test('the description names the designer agent, three review rounds and the one deletion question', () => {
  const description = /^description: (.*)$/m.exec(front)[1];
  assert.match(description, /`ui-designer` agent/);
  assert.match(description, /up to 3 rounds/);
  assert.match(description, /deleting artboards/);
});

test('the brief and the loop hand-off are written', () => {
  assert.match(flat, /run the loop in `references\/design-loop\.md`/);
  assert.match(flat, /`<story ID> AC<n>`/);
  assert.match(flat, /lexicon terms/);
  assert.match(flat, /read no artboard yourself/);
  assert.ok(fs.existsSync(path.join(SKILL_DIR, 'references', 'design-loop.md')));
});

test('the guard runs before the first pointer write and no text asks the user to paste the block', () => {
  assert.match(flat, /Before the first write to `designs\.json` in a run, run `node <skill folder>\/ensure-ignored\.mjs/);
  assert.match(flat, /git rm --cached/);
  assert.doesNotMatch(flat, /adds it to `\.gitignore` themselves\. Whenever/);
  assert.ok(fs.existsSync(path.join(SKILL_DIR, 'ensure-ignored.mjs')));
});

test('the index is checked in each round and written after the deletion answer', () => {
  assert.match(flat, /### Check the index in each round/);
  assert.match(flat, /once more after the last review round and the deletion answer/);
  assert.match(flat, /so that no row names a deleted artboard/);
});

test('each decision is saved to the notes before the designer is resumed', () => {
  assert.match(flat, /`\.scratch\/plan\/<backlog>\/<scope-slug>\/notes\.md`/);
  assert.match(flat, /Add each decision, correction and deferral of the user, from chat, a comment in the file or a hand edit the designer reports, before you resume the designer/);
  assert.match(flat, /At "go to review", also add each rule the designer chose that the user left unchanged/);
  assert.match(flat, /Put no link in the file/);
  assert.match(flat, /With nothing to save, create no file/);
  for (const t of ['Write', 'Edit']) assert.ok(tools.includes(t), t);
});

test('the notes format matches the one plan reads', () => {
  assert.match(text, /```\n# Notes: habits, Feature "Streaks"\nStatus: open\n- N1 \[design\] .+ \(user\)\n- N2 \[design\] .+ \(designer\)\n- N3 \[design\] .+ \(deferred\)\n```/);
  assert.match(flat, /numbering on from the last entry/);
  assert.match(flat, /marks the old one `replaced by N<n>`/);
  assert.match(flat, /`Status: finished`, set `Status: open`/);
  const plan = fs.readFileSync(path.resolve(SKILL_DIR, '..', 'jois-story-plan', 'SKILL.md'), 'utf8').replace(/\s+/g, ' ');
  for (const part of ['.scratch/plan/<backlog>/<scope-slug>/', '(`<scope-slug>` is the hyphenated lowercase Title', 'replaced by N<n>']) {
    assert.ok(plan.includes(part) && flat.includes(part.replace(/\/$/, '')), part);
  }
});

test('the handoff ends with the plan command, after the notes path and the new session', () => {
  const close = text.slice(text.indexOf('## Close the run'));
  assert.match(close, /```\nNotes: \.scratch\/plan\/habits\/streaks\/notes\.md\nStart a new session in this folder, then run:\n\/jois-story-plan habits Feature "Streaks"\n```/);
  assert.match(flat, /The command is the last line of the reply, with nothing after it/);
  assert.match(flat, /Leave out the `Notes:` line when there is no notes file/);
  assert.match(flat, /Do not start plan yourself/);
});

test('an early stop prints no handoff', () => {
  assert.match(flat, /Print the handoff once per run\. Never print it at an early stop/);
});

// The two scripts the old-canvas path relies on, run on a made-up backlog that still points at a claude.ai canvas.
const OLD_LINK = 'https://claude.ai/artifact/mockhabits0001';

function oldCanvasProject(t) {
  const { cwd, dataDir } = tempProject();
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  sampleTree({ into: dataDir, withDesign: true });
  const folder = backlogPath(dataDir, 'sample');
  const designs = path.join(folder, 'designs.json');
  fs.writeFileSync(designs, JSON.stringify({ canvases: { 'habits-pages': { title: 'Habits Pages', url: OLD_LINK } }, pages: 'habits-pages', designs: [] }));
  const file = path.join(cwd, 'habits-pages.figcraft');
  fs.writeFileSync(file, 'mock');
  const record = () => writeDesignPointer({ dataDir, name: 'sample', input: JSON.stringify({ canvas: { name: 'habits-pages', title: 'Habits Pages', file, pages: true } }) });
  return { dataDir, designs, index: path.join(folder, 'design-index.csv'), record };
}

test('after a conversion the same name is recorded with the file, and the index stays as it is', (t) => {
  const project = oldCanvasProject(t);
  const before = fs.readFileSync(project.index, 'utf8');
  const recorded = project.record();
  assert.equal(recorded.ok, true, String(recorded.errors));
  assert.equal(JSON.parse(fs.readFileSync(project.designs, 'utf8')).canvases['habits-pages'].file, 'habits-pages.figcraft');
  assert.equal(fs.readFileSync(project.index, 'utf8'), before);
  const report = formatCheck(checkDesignIndex({ dataDir: project.dataDir, name: 'sample' }));
  assert.match(report, /habits-pages -> habits-pages\.figcraft/);
});

test('rows that hold the link are renamed before and after the file is recorded under the name', (t) => {
  const project = oldCanvasProject(t);
  const linked = fs.readFileSync(project.index, 'utf8').replaceAll(',habits-pages', `,${OLD_LINK}`);
  const rename = () => writeDesignIndex({ dataDir: project.dataDir, name: 'sample', input: JSON.stringify({ renameCanvas: { from: OLD_LINK, to: 'habits-pages' } }) });
  fs.writeFileSync(project.index, linked);
  assert.equal(rename().ok, true);
  assert.equal(project.record().ok, true);
  fs.writeFileSync(project.index, linked);
  assert.equal(rename().ok, true);
});
