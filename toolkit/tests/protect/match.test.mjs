import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// "One matching function serves every entry point" (sensitive-info-guard): each scenario of the guard's matching rules is fed to
// Find-ProtectMatch on a fake term list under .scratch/. The real ~/.claude/pii-terms.txt is never read: every run passes -ListPath,
// and JOIS_PROTECT_TERMS is cleared. Sample text is built from pieces so that this committed file holds no real-looking link or secret.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const LIB = path.join(REPO, 'toolkit', 'protect', 'Protect-Common.ps1');
const scratch = path.join(REPO, '.scratch');
fs.mkdirSync(scratch, { recursive: true });
const dir = fs.mkdtempSync(path.join(scratch, 'protect-match-'));
test.after(() => fs.rmSync(dir, { recursive: true }));

const ARTIFACT = 'https://claude.ai/' + 'artifact/';
const fakeList = path.join(dir, 'terms.txt');
fs.writeFileSync(fakeList, 'brand\tAcme\nidentity\tre:Zed[0-9]+\n# a comment\n\nlink\tinternal.example.net\n');
const emptyList = path.join(dir, 'empty.txt');
fs.writeFileSync(emptyList, '');
const missingList = path.join(dir, 'missing.txt');

let counter = 0;
// Runs Windows PowerShell 5.1 with the text in a file, so no quoting reaches the shell.
function find(text, listPath = fakeList, file = 'sample.md') {
  const textFile = path.join(dir, `text-${counter++}.txt`);
  fs.writeFileSync(textFile, text);
  const command = '. $env:PROTECT_LIB; $t = [IO.File]::ReadAllText($env:PROTECT_TEXT); '
    + '$r = Find-ProtectMatch -Text $t -File $env:PROTECT_NAME -ListPath $env:PROTECT_LIST; '
    + 'ConvertTo-Json -InputObject @($r) -Compress';
  const result = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', command], {
    encoding: 'utf8',
    env: { ...process.env, JOIS_PROTECT_TERMS: '', PROTECT_LIB: LIB, PROTECT_TEXT: textFile, PROTECT_NAME: file, PROTECT_LIST: listPath },
  });
  assert.equal(result.status, 0, result.stderr);
  return { matches: JSON.parse(result.stdout), stderr: result.stderr, stdout: result.stdout };
}
const kinds = (r) => r.matches.map((m) => `${m.Line}:${m.Kind}`);

test('a real artifact link is reported by file, line and kind', () => {
  const r = find(`first line\nsee ${ARTIFACT}zz9Xy for the design\n`);
  assert.deepEqual(r.matches, [{ File: 'sample.md', Line: 2, Kind: 'link' }]);
});

test('a code-path canvas link is reported too', () => {
  assert.deepEqual(kinds(find('https://claude.ai/' + 'code/artifact/zz9Xy')), ['1:link']);
});

test('an artifact link whose ID starts with mock is a placeholder', () => {
  assert.deepEqual(find(`${ARTIFACT}mockhabits0001#artboard-x`).matches, []);
});

test('an artifact link with an <id> placeholder is not a match', () => {
  assert.deepEqual(find(`${ARTIFACT}<id>`).matches, []);
});

test('a home-folder path with a real-looking name is reported', () => {
  assert.deepEqual(kinds(find('open C:\\' + 'Users\\' + 'Zara' + '\\notes.txt')), ['1:path']);
  assert.deepEqual(kinds(find('{"p": "C:\\\\' + 'Users\\\\' + 'Zara' + '\\\\x"}')), ['1:path']);
  assert.deepEqual(kinds(find('/' + 'home/' + 'zara/notes')), ['1:path']);
});

test('generic and fake-name home-folder paths are placeholders', () => {
  const text = ['C:\\Users\\<you>\\x', 'C:\\Users\\Public\\x', 'C:\\Users\\alice\\x', '/home/<you>/x'].join('\n');
  assert.deepEqual(find(text).matches, []);
});

test('credential shapes are reported with no list needed', () => {
  const key = '-----BEGIN ' + 'RSA PRIVATE KEY-----';
  const aws = 'AK' + 'IA' + 'ABCDEFGHIJKLMNOP';
  const gh = 'gh' + 'p_' + 'a'.repeat(36);
  const conn = 'postgres' + '://user:' + 'pw@host/db';
  const r = find([key, aws, gh, conn, 'plain line'].join('\n'), missingList);
  assert.deepEqual(kinds(r), ['1:secret', '2:secret', '3:secret', '4:secret']);
});

test('a plain list term matches case-insensitively as a whole word', () => {
  assert.deepEqual(find('acme corp ships').matches, [{ File: 'sample.md', Line: 1, Kind: 'brand' }]);
  assert.deepEqual(kinds(find('x\nvisit ACME.')), ['2:brand']);
});

test('a list term inside a longer word is not a match', () => {
  assert.deepEqual(find('an acmeter and a pacme').matches, []);
});

test('a re: entry is matched as a regular expression, with its own kind', () => {
  assert.deepEqual(kinds(find('id zed42 here\nzed alone')), ['1:identity']);
});

test('a link-kind term is matched and reported as link', () => {
  assert.deepEqual(kinds(find('host internal.example.net')), ['1:link']);
});

test('a match never holds the matched text or the list entry', () => {
  const text = `Acme ${ARTIFACT}zz9Xy zed42 C:\\` + `Users\\Zara\\x`;
  const r = find(text);
  assert.equal(r.matches.length, 4);
  for (const m of r.matches) assert.deepEqual(Object.keys(m).sort(), ['File', 'Kind', 'Line']);
  for (const secret of ['Acme', 'zz9Xy', 'zed42', 'Zara', 'internal']) {
    assert.ok(!r.stdout.includes(secret), `${secret} must not be printed`);
  }
});

test('a missing list keeps the built-in patterns and prints one notice on stderr', () => {
  const r = find(`${ARTIFACT}zz9Xy\nAcme`, missingList);
  assert.deepEqual(kinds(r), ['1:link']);
  assert.equal(r.stderr.match(/does not exist/g).length, 1, r.stderr);
  assert.ok(!r.stderr.includes('zz9Xy'));
});

test('an empty list gives no notice and no list matches', () => {
  const r = find('Acme only', emptyList);
  assert.deepEqual(r.matches, []);
  assert.equal(r.stderr, '');
});

test('clean text gives an empty result', () => {
  assert.deepEqual(find('nothing to see here\n').matches, []);
  assert.deepEqual(find('').matches, []);
});

test('the approved fake names live in one file that the function reads', () => {
  const names = fs.readFileSync(path.join(REPO, 'toolkit', 'protect', 'placeholder-names.txt'), 'utf8');
  assert.match(names, /^alice$/m);
});
