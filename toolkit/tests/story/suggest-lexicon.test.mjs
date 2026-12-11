import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { putFile, pathOf } from './helpers/backlog-tree.mjs';
import { lexiconFile, lexiconSuggestionsFile } from '../../skills/jois-story-propose/lib/storage/backlog-paths.mjs';
import { suggestLexicon, checkSuggestion } from '../../skills/jois-story-propose/suggest-lexicon.mjs';
import { tempProject } from './helpers/temp-project.mjs';

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/jois-story-propose/suggest-lexicon.mjs');
const LEXICON = 'Term,Part of,Definition,Avoid,Notes\r\nRole,,A set of privileges.,,\r\nUser,,A person with a login.,customer,\r\n';

function temp() {
  const root = tempProject().dataDir;
  fs.mkdirSync(path.dirname(pathOf(root, 'data', 'backlog')), { recursive: true });
  fs.writeFileSync(pathOf(root, 'data', 'backlog'), 'Epic,Title\r\nIdentity,Login\r\n');
  fs.writeFileSync(lexiconFile(root), LEXICON);
  return root;
}

const suggestionsPath = (root) => lexiconSuggestionsFile(root);
const backlogFolder = (root) => path.dirname(pathOf(root, 'data', 'backlog'));
const rename = { term: 'Role', action: 'rename', newName: 'Privilege', reason: 'Role clashes with job roles.' };

test('a suggestion appends an open row, reports its impact and leaves the lexicon alone', () => {
  const root = temp();
  const lexiconBefore = fs.readFileSync(lexiconFile(root));
  const r = suggestLexicon({ dataDir: root, name: 'data', items: [rename] });
  assert.deepEqual([r.ok, r.added, r.count], [true, 1, 1]);
  assert.match(fs.readFileSync(suggestionsPath(root), 'utf8'), /Role,rename,Privilege/);
  assert.deepEqual(fs.readFileSync(lexiconFile(root)), lexiconBefore);
  assert.deepEqual(fs.readdirSync(root).sort(), ['data', 'lexicon-suggestions.csv', 'lexicon.csv'], 'the row lands in the data folder');
  assert.deepEqual(fs.readdirSync(backlogFolder(root)), ['user-stories.csv'], 'the backlog folder gains no file');
});

test('a check reports the same problems and what it would add, and creates no file', () => {
  const root = temp();
  const ok = checkSuggestion({ dataDir: root, name: 'data', items: [rename] });
  assert.deepEqual([ok.ok, ok.added, ok.count], [true, 1, 1]);
  assert.equal(fs.existsSync(suggestionsPath(root)), false, 'a check writes nothing');
  const bad = checkSuggestion({ dataDir: root, name: 'data', items: [{ term: 'Nope', action: 'delete', reason: 'x' }] });
  assert.equal(bad.ok, false);
  assert.equal(suggestLexicon({ dataDir: root, name: 'data', items: [{ term: 'Nope', action: 'delete', reason: 'x' }] }).ok, false);
  assert.equal(fs.existsSync(suggestionsPath(root)), false);
});

test('a check leaves an existing suggestions file byte-for-byte as it was', () => {
  const root = temp();
  suggestLexicon({ dataDir: root, name: 'data', items: [rename] });
  const before = fs.readFileSync(suggestionsPath(root));
  const r = checkSuggestion({ dataDir: root, name: 'data', items: [{ term: 'User', action: 'delete', reason: 'Replaced.' }] });
  assert.deepEqual([r.ok, r.added, r.count], [true, 1, 2]);
  assert.deepEqual(fs.readFileSync(suggestionsPath(root)), before);
});

test('CLI: --check prints the impact and writes nothing; without it the row is written', () => {
  const root = temp();
  const cwd = path.dirname(root); // the temp project that holds this `.plans`
  const input = JSON.stringify([rename]);
  const check = spawnSync(process.execPath, [SCRIPT, 'data', '--check'], { input, cwd, encoding: 'utf8' });
  assert.equal(check.status, 0);
  assert.match(check.stdout, /^Check passed, nothing written\. Would add 1 suggestion to the lexicon suggestions/);
  assert.match(check.stdout, /rename "Role" to "Privilege"/);
  assert.equal(fs.existsSync(suggestionsPath(root)), false);
  const written = spawnSync(process.execPath, [SCRIPT, 'data'], { input, cwd, encoding: 'utf8' });
  assert.equal(written.status, 0);
  assert.match(written.stdout, /^Added 1 suggestion to the lexicon suggestions; 1 in the file now\./);
  assert.equal(fs.existsSync(suggestionsPath(root)), true);
  const bad = spawnSync(process.execPath, [SCRIPT, 'data', '--check'], { input: '[{"term":"Nope","action":"delete","reason":"x"}]', cwd, encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Nothing was written/);
  assert.equal(spawnSync(process.execPath, [SCRIPT], { input: '[]', cwd, encoding: 'utf8' }).status, 2);
});

test('a per-backlog lexicon file makes the suggestion and the check refuse, naming the file and the merge, and nothing is written', () => {
  const root = temp();
  putFile(root, 'other', 'backlog', 'Epic,Title\r\nIdentity,Login\r\n');
  fs.writeFileSync(path.join(root, 'other', 'lexicon.csv'), 'Term,Definition\r\nSecret,x\r\n');
  const written = suggestLexicon({ dataDir: root, name: 'data', items: [rename] });
  assert.equal(written.ok, false);
  assert.match(written.errors[0], /other\/lexicon\.csv/);
  assert.match(written.errors[0], /Run the merge in the viewer's Lexicon tab/);
  assert.deepEqual(checkSuggestion({ dataDir: root, name: 'data', items: [rename] }), written, 'the check refuses the same way');
  assert.equal(fs.existsSync(suggestionsPath(root)), false, 'nothing was written');
  const cli = spawnSync(process.execPath, [SCRIPT, 'data'], { input: JSON.stringify([rename]), cwd: path.dirname(root), encoding: 'utf8' });
  assert.equal(cli.status, 1);
  assert.match(cli.stderr, /^Nothing was written/);
  assert.match(cli.stderr, /other\/lexicon\.csv/);
});

test('a per-backlog suggestions file of an earlier version makes the suggestion refuse too', () => {
  const root = temp();
  fs.mkdirSync(path.join(backlogFolder(root), 'lexicon'));
  fs.writeFileSync(path.join(backlogFolder(root), 'lexicon', 'lexicon-suggestions.csv'), 'Term,Action\r\n');
  const r = suggestLexicon({ dataDir: root, name: 'data', items: [rename] });
  assert.equal(r.ok, false);
  assert.match(r.errors[0], /data\/lexicon\/lexicon-suggestions\.csv/);
  assert.equal(fs.existsSync(suggestionsPath(root)), false);
});
