import type { AddressInfo } from 'node:net';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tempConfig } from '../helpers/temp-config.ts';
import { parseLexicon } from '#shared/lexicon/lexicon.ts';
import { parseSuggestions } from '#shared/lexicon/lexicon-suggestions.ts';
import type { MergePlan } from '#shared/lexicon/lexicon-merge.ts';

// The one-off lexicon merge. Mock data only: made-up `iam` and `reports` lexicons in a temp data folder under .scratch/.
const here = path.dirname(fileURLToPath(import.meta.url));
const scratch = path.resolve(here, '..', '..', '..', '.scratch');
fs.mkdirSync(scratch, { recursive: true });
const root = fs.mkdtempSync(path.join(scratch, 'server-lexicon-merge-'));
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
process.env.VIEWER_CONFIG = tempConfig(root);
const { server } = await import('#backend/server.ts');

const HEADERS = { 'X-Requested-With': 'the-toolbox', 'Content-Type': 'application/json' };
let origin: string;
test.before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
test.after(() => {
  server.close();
  fs.rmSync(root, { recursive: true, force: true });
});

const LEXICON_HEADER = 'Term,Part of,Definition,Avoid,Notes\r\n';
const SUGGESTION_HEADER = 'Term,Action,New name,Add to Avoid,Reason,Status,Edit\r\n';
const IAM = `${LEXICON_HEADER}User,,A person with a login.,Account; Login,\r\nRole,,A set of permissions.,,\r\n`;
const REPORTS = `${LEXICON_HEADER}User,,A person with a login.,login;account,\r\nRole,,A job title.,,\r\nReport,,A saved query result.,,\r\n`;
const IAM_SUGGESTIONS = `${SUGGESTION_HEADER}Role,rename,Permission set,,Clearer,open,\r\n`;

const at = (...parts: string[]) => path.join(root, ...parts);
const put = (file: string, text: string) => {
  fs.mkdirSync(path.dirname(at(file)), { recursive: true });
  fs.writeFileSync(at(file), text);
};
// A data folder with the backlogs `iam` and `reports`, each holding its lexicon, and a suggestions file in `iam` only.
function reset() {
  for (const entry of fs.readdirSync(root)) fs.rmSync(at(entry), { recursive: true, force: true });
  put('iam/user-stories.csv', 'ID\r\n');
  put('reports/user-stories.csv', 'ID\r\n');
  put('iam/lexicon.csv', IAM);
  put('reports/lexicon.csv', REPORTS);
  put('iam/lexicon/lexicon-suggestions.csv', IAM_SUGGESTIONS);
}
const files = () => fs.readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => path.relative(root, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
  .sort();
const snapshot = () => Object.fromEntries(files().map((f) => [f, fs.readFileSync(at(f))]));
const getMerge = async () => (await (await fetch(`${origin}/api/lexicon/merge`)).json()) as { waiting: boolean; files: string[]; plan: MergePlan };
const post = (body: unknown) => fetch(`${origin}/api/lexicon/merge`, { method: 'POST', headers: HEADERS, body: JSON.stringify(body) });

test('GET plan: waiting, one conflict for Role naming both backlogs, three terms, one suggestion, and nothing written', async () => {
  reset();
  const before = snapshot();
  const { waiting, files: waitingFiles, plan } = await getMerge();
  assert.equal(waiting, true);
  assert.deepEqual(waitingFiles, ['iam/lexicon.csv', 'iam/lexicon/lexicon-suggestions.csv', 'reports/lexicon.csv'], 'the files that make it wait, relative to the data folder');
  assert.equal(plan.conflicts.length, 1);
  assert.equal(plan.conflicts[0].key, 'role');
  assert.deepEqual(plan.conflicts[0].versions.map((v) => v.sources), [['iam'], ['reports']]);
  assert.equal(plan.termCount, 3, 'User (same in both), Role and Report');
  assert.equal(plan.suggestionCount, 1);
  assert.deepEqual(snapshot(), before);
});

test('GET plan: a data folder with no per-backlog file is not waiting', async () => {
  reset();
  fs.rmSync(at('iam/lexicon.csv'));
  fs.rmSync(at('reports/lexicon.csv'));
  fs.rmSync(at('iam/lexicon'), { recursive: true });
  const status = await getMerge();
  assert.equal(status.waiting, false);
  assert.deepEqual(status.files, []);
});

test('POST without a choice answers 409 naming the term and changes no file', async () => {
  reset();
  const before = snapshot();
  const { plan } = await getMerge();
  const res = await post({ fingerprint: plan.fingerprint, choices: {} });
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.code, 'unsettled');
  assert.deepEqual(body.unsettled, ['Role']);
  assert.deepEqual(snapshot(), before, 'every file keeps its bytes and no file appears');
});

test('POST with a version that does not exist answers 409 and changes no file', async () => {
  reset();
  const before = snapshot();
  const { plan } = await getMerge();
  assert.equal((await post({ fingerprint: plan.fingerprint, choices: { role: 5 } })).status, 409);
  assert.equal((await post({ fingerprint: plan.fingerprint, choices: { role: 'iam' } })).status, 409);
  assert.deepEqual(snapshot(), before);
});

test('POST with a stale fingerprint answers 409 saying the lexicons changed and changes no file', async () => {
  reset();
  const { plan } = await getMerge();
  put('reports/lexicon.csv', `${REPORTS}Extra,,Added after the plan.,,\r\n`);
  const before = snapshot();
  const res = await post({ fingerprint: plan.fingerprint, choices: { role: 0 } });
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.code, 'changed');
  assert.equal(body.changed, true);
  assert.deepEqual(snapshot(), before);
});

test('POST with a malformed body answers 400', async () => {
  reset();
  assert.equal((await post({ choices: {} })).status, 400, 'no fingerprint');
  assert.equal((await post({ fingerprint: 'x', choices: [] })).status, 400, 'choices is a list');
  assert.equal((await fetch(`${origin}/api/lexicon/merge`, { method: 'POST', body: '{}' })).status, 403, 'no header');
});

test('POST with the choice writes the shared files, renames the sources and the data folder stops waiting', async () => {
  reset();
  const { plan } = await getMerge();
  const res = await post({ fingerprint: plan.fingerprint, choices: { role: 0 } });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {
    written: ['lexicon.csv', 'lexicon-suggestions.csv'],
    renamed: [
      { from: 'iam/lexicon.csv', to: 'iam/lexicon.merged.csv' },
      { from: 'iam/lexicon/lexicon-suggestions.csv', to: 'iam/lexicon/lexicon-suggestions.merged.csv' },
      { from: 'reports/lexicon.csv', to: 'reports/lexicon.merged.csv' },
    ],
    failed: [],
  });

  const merged = parseLexicon(fs.readFileSync(at('lexicon.csv'), 'utf8'));
  assert.deepEqual(merged.terms.map((t) => [t.name, t.definition]), [
    ['User', 'A person with a login.'],
    ['Role', 'A set of permissions.'],
    ['Report', 'A saved query result.'],
  ]);
  const suggestions = parseSuggestions(fs.readFileSync(at('lexicon-suggestions.csv'), 'utf8'));
  assert.deepEqual(suggestions.rows.map((r) => [r.term, r.action, r.newName]), [['Role', 'rename', 'Permission set']]);

  assert.equal(fs.readFileSync(at('iam/lexicon.merged.csv'), 'utf8'), IAM, 'the original keeps its bytes under the new name');
  assert.equal(fs.readFileSync(at('reports/lexicon.merged.csv'), 'utf8'), REPORTS);
  assert.equal(fs.existsSync(at('iam/lexicon.csv')), false);
  assert.equal(fs.existsSync(at('reports/lexicon.csv')), false);
  assert.equal((await getMerge()).waiting, false);
  assert.deepEqual(files().filter((f) => f.endsWith('.tmp')), [], 'no temp file is left');
});

test('choosing the other version keeps that definition', async () => {
  reset();
  const { plan } = await getMerge();
  assert.equal((await post({ fingerprint: plan.fingerprint, choices: { role: 1 } })).status, 200);
  const role = parseLexicon(fs.readFileSync(at('lexicon.csv'), 'utf8')).terms.find((t) => t.name === 'Role');
  assert.equal(role?.definition, 'A job title.');
});

test('a rerun after a source was restored under its old name adds no duplicate term or suggestion row', async () => {
  reset();
  const { plan } = await getMerge();
  await post({ fingerprint: plan.fingerprint, choices: { role: 0 } });
  const lexiconAfterFirst = fs.readFileSync(at('lexicon.csv'));
  const suggestionsAfterFirst = fs.readFileSync(at('lexicon-suggestions.csv'));

  // The rename of two sources "failed": they are back under their old names, and the shared files are among the sources.
  fs.renameSync(at('reports/lexicon.merged.csv'), at('reports/lexicon.csv'));
  fs.renameSync(at('iam/lexicon/lexicon-suggestions.merged.csv'), at('iam/lexicon/lexicon-suggestions.csv'));
  const again = await getMerge();
  assert.equal(again.waiting, true);
  assert.deepEqual(again.plan.conflicts.map((c) => c.key), ['role'], 'reports still holds its own Role, which the shared file now outranks');
  assert.equal(again.plan.suggestionCount, 0, 'the suggestion row is already in the shared file');

  const res = await post({ fingerprint: again.plan.fingerprint, choices: { role: 0 } });
  assert.equal(res.status, 200);
  assert.equal(fs.readFileSync(at('lexicon.csv')).equals(lexiconAfterFirst), true, 'same terms, no duplicate');
  assert.equal(fs.readFileSync(at('lexicon-suggestions.csv')).equals(suggestionsAfterFirst), true, 'same suggestion rows, no duplicate');
  assert.equal((await getMerge()).waiting, false);
  assert.equal(fs.readFileSync(at('reports/lexicon.merged.csv'), 'utf8'), REPORTS, 'the restored source is renamed again');
  assert.equal(fs.existsSync(at('iam/lexicon/lexicon-suggestions.merged.csv')), true);
});

test('a renamed source whose .merged name is taken gets -2', async () => {
  reset();
  put('reports/lexicon.merged.csv', 'an older merge');
  const { plan } = await getMerge();
  const res = await post({ fingerprint: plan.fingerprint, choices: { role: 0 } });
  assert.equal(res.status, 200);
  assert.equal(fs.readFileSync(at('reports/lexicon.merged.csv'), 'utf8'), 'an older merge', 'the taken name is kept');
  assert.equal(fs.readFileSync(at('reports/lexicon.merged-2.csv'), 'utf8'), REPORTS);
});

test('only one backlog holds a lexicon: no conflict, and the merge copies its terms', async () => {
  reset();
  fs.rmSync(at('reports/lexicon.csv'));
  const { waiting, plan } = await getMerge();
  assert.equal(waiting, true);
  assert.deepEqual(plan.conflicts, []);
  assert.equal((await post({ fingerprint: plan.fingerprint, choices: {} })).status, 200);
  assert.deepEqual(parseLexicon(fs.readFileSync(at('lexicon.csv'), 'utf8')).terms.map((t) => t.name), ['User', 'Role']);
});
