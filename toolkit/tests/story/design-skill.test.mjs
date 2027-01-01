import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Pins the hand-off of jois-story-design to the shared design loop: no publish question, no own review or fix rounds,
// the guard before the first pointer write, and the tools the loop needs.

const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/jois-story-design');
const text = fs.readFileSync(path.join(SKILL_DIR, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
const flat = text.replace(/\s+/g, ' ');
const front = /^---\n([\s\S]*?)\n---\n/.exec(text)[1];
const tools = /^allowed-tools: (.*)$/m.exec(front)[1].split(/,\s*/);

test('the frontmatter carries the new version and the date of the change', () => {
  assert.match(front, /version: "3\.4\.0"/);
  assert.match(front, /last_updated: "2026-12-31"/);
});

test('the stop rule accepts the replacement tools and stops only for neither', () => {
  assert.match(flat, /The `mcp__claude-artifacts__\*` tools count as the `Artifact` tool/);
  assert.match(flat, /Stop only when the session has neither/);
  assert.match(flat, /use `mcp__claude-artifacts__read_file` with the canvas link as `slug` and the same `path`/);
});

test('the shared loop stops on a failed read and names the replacement tools', () => {
  const loop = fs.readFileSync(path.join(SKILL_DIR, 'references', 'design-loop.md'), 'utf8').replace(/\s+/g, ' ');
  assert.match(loop, /`done:` line counts any failed read/);
  assert.match(loop, /Run no further round and stop the loop/);
  assert.match(loop, /`get_artifact`/);
  assert.match(loop, /has no `done:` line/);
  assert.match(loop, /`<n>` is lower than the number of artboards it was sent/);
  assert.match(loop, /do not resume the designer and do not ask the deletion question/);
  assert.match(loop, /Next, and first in every other run, come the canvas name/);
});

test('a failed read is an early stop with no next line', () => {
  assert.match(flat, /Never print it at an early stop \(nothing was published, the loop stopped on a failed read,/);
  assert.match(flat, /call `list_artifacts` with the same `type`; `get_artifact` gives the version/);
});

test('allowed-tools add the verified comment tools', () => {
  for (const t of ['ArtifactComments', 'mcp__claude-artifacts__get_artifact', 'mcp__claude-artifacts__list_artifacts', 'mcp__claude-artifacts__read_comments', 'mcp__claude-artifacts__reply_comment', 'mcp__claude-artifacts__resolve_comment']) assert.ok(tools.includes(t), t);
});

test('the user checkpoint is in the description and the loop sentence, and the index rows follow it', () => {
  const description = /^description: (.*)$/m.exec(front)[1];
  assert.match(description, /user checkpoint/);
  assert.match(flat, /the user checkpoint \(the user corrects the first drawing by chat, canvas comment or hand edit until they say "go to review"\)/);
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
  assert.match(flat, /Add each decision, correction and deferral of the user, from chat, a canvas comment or a hand edit the designer reports, before you resume the designer/);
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

// The text of one section, from its heading to the next second-level heading, with its white space collapsed.
const section = (heading) => {
  const start = text.indexOf(`\n## ${heading}\n`);
  assert.notEqual(start, -1, heading);
  const end = text.indexOf('\n## ', start + 1);
  return text.slice(start, end === -1 ? undefined : end).replace(/\s+/g, ' ');
};

test('a full design run proposes the no-screen mark with the reason when the criteria are listed, and the user confirms it', () => {
  const marks = section('Criteria with nothing to draw');
  assert.match(marks, /Propose the mark, with the reason/);
  assert.match(marks, /with the scope question above, where you list each story's criteria/);
  assert.match(marks, /never because a screen is missing or hard to draw/);
  assert.match(marks, /The user confirms each mark\*\* before it is saved and before anything is drawn/);
  assert.match(marks, /needs a screen goes to the designer like any other/);
  assert.match(marks, /name the "No design needed" box of the portal's Editor instead: write no row and draw nothing/);
});

test('the answer is saved to the notes and an unchanged mark is kept without asking', () => {
  const marks = section('Criteria with nothing to draw');
  assert.match(marks, /Save the answer to the notes/);
  assert.match(marks, /An unchanged mark is kept without asking/);
  assert.match(marks, /show the old and the new text and ask the user to confirm the mark again/);
});

test('a marked criterion is left out of the designer keys and of the round check, and gets its row in the index', () => {
  assert.match(flat, /left out of the criterion keys and named as one the designer draws nothing for/);
  assert.match(flat, /The other keys keep their positions/);
  assert.match(flat, /except a criterion marked `no-screen`, and send them/);
  assert.match(flat, /A marked criterion has no key, so it is not one/);
  assert.match(flat, /add a row for each criterion with a confirmed mark yourself, in the story's criterion order, with `"kind": "no-screen"` and an empty `artboards` list/);
  assert.match(flat, /a `kind` other than `main`, `failure` or `no-screen`, a `no-screen` criterion with an artboard/);
});

test('update mode takes the gaps as candidates and shows each mark under its one question', () => {
  const mode = section('Update-index mode');
  assert.match(mode, /The checker's gaps are candidates too\*\*, also when no story changed/);
  assert.match(mode, /Show in the same list each mark you would set, keep on a reworded criterion or remove/);
  assert.match(mode, /The one question covers the marks too/);
  assert.equal(mode.split('"Update the story index?"').length - 1, 1);
});

test('update mode asks again for a reworded marked criterion and treats a removed mark as a gap', () => {
  const mode = section('Update-index mode');
  assert.match(mode, /A paired `no-screen` row is a reworded marked criterion, so its mark is asked about again/);
  assert.match(mode, /A removed mark leaves the row `main` or `failure` with no artboards, a gap that a full design run must draw/);
});

test('a full design run draws the missing artboards of a frozen story, changes no cell and says to run plan again', () => {
  const changes = section('Changes to stories go through propose');
  assert.match(changes, /draws the missing artboards of a frozen story whose title and criteria match its rows, or that has no rows, writes its rows and changes no cell of the story/);
  assert.match(changes, /lacks a criterion, offer a superseding story and draw nothing for that criterion/);
  assert.match(changes, /the slice gets the new `Design` lines only when `jois-story-plan` is run on it again/);
});

test('update mode marks a frozen story only when its text matches, and sends all rows of each story, one canvas per call', () => {
  const mode = section('Update-index mode');
  assert.match(mode, /A frozen story is not rewritten/);
  assert.match(mode, /on a frozen story whose text matches its rows you may set or remove it/);
  assert.match(mode, /Send \*\*all rows of each named story\*\*/);
  assert.match(mode, /stories on different canvases go in separate calls/);
});
