import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBacklog } from '#shared/backlog/model.ts';
import { fillCurrent, splitAcrossBacklogs, validateFindings } from '#shared/review/review.ts';
import type { DataFolder, Finding, SplitResult, SplitTarget } from '#shared/review/review.ts';
import type { ReviewRow, Story } from '#shared/types.ts';

type Done = Extract<SplitResult, { stories: Story[] }>;

// Made-up backlogs: `core` (initials B1, the reviewed one), `payments` (B2) and `ledger` (B3).
const HEAD = 'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,User Acceptance Criteria,Notes\r\n';
const CORE =
  HEAD +
  'B1-IAM-0001,Identity & Access Management,Auth,Login,"As a user, I want to log in, so that I can access the portal",5,,,\r\n' +
  'B1-IAM-0002,Identity & Access Management,Auth,Logout,"As a user, I want to log out, so that I end my session",3,B1-IAM-0001,,\r\n' +
  'B1-IAM-0003,Identity & Access Management,SSO,SSO Login,"As a user, I want SSO, so that no credentials",55,,,\r\n';
const PAYMENTS =
  HEAD +
  'B2-P-0001,Payments,Cards,Pay by card,"As a user, I want to pay by card, so that I can buy",5,,,\r\n' +
  'B2-B-0001,Billing,Invoices,Send invoice,"As a user, I want an invoice, so that I can book it",3,,,\r\n' +
  'B2-B-0002,Billing,Invoices,Print invoice,"As a user, I want to print, so that I can file it",2,,,\r\n' +
  'B2-P-0002,Payments,Cards,Refund,"As a user, I want a refund, so that I get money back",3,,,\r\n';
const LEDGER =
  HEAD +
  'B3-L-0001,Ledger,Entries,Post entry,"As a user, I want to post, so that books balance",3,,,\r\n';

const core = () => loadBacklog(CORE, { initials: 'B1' });
const payments = () => loadBacklog(PAYMENTS, { initials: 'B2' });
const ledger = () => loadBacklog(LEDGER, { initials: 'B3' });
const target = (name: string, b: ReturnType<typeof core>, initials: string): SplitTarget => ({ name, stories: b.stories, headers: b.headers, initials });
const targets = (): SplitTarget[] => [target('payments', payments(), 'B2'), target('ledger', ledger(), 'B3')];

const row = (over: Partial<ReviewRow>): Finding => ({
  storyId: 'B1-IAM-0003', field: 'Title', action: 'replace', suggested: '', reason: 'Too large', area: 'INVEST', confidence: 'confirm', group: 'split-5', ...over,
});

// The split of B1-IAM-0003: narrowed, with NEW-1 created in `payments` (Epic Billing) and, optionally, a link to it.
const split = (extra: Finding[] = []): Finding[] => [
  row({ field: 'Title', suggested: 'SSO sign-in' }),
  row({ storyId: 'NEW-1', action: 'add-story', field: 'Title', suggested: 'Invoice by SSO' }),
  row({ storyId: 'NEW-1', action: 'add-story', field: 'Epic', suggested: 'Billing' }),
  row({ storyId: 'NEW-1', action: 'add-story', field: 'Backlog', suggested: 'payments' }),
  ...extra,
];
const link = row({ field: 'Depends On', action: 'add', suggested: 'NEW-1' });

const rowsOf = (findings: Finding[]): ReviewRow[] => fillCurrent(findings, core(), { backlog: 'core' });
const run = (findings: Finding[], over: { targets?: SplitTarget[]; source?: Story[] } = {}): SplitResult => {
  const c = core();
  return splitAcrossBacklogs({ source: over.source ?? c.stories, targets: over.targets ?? targets(), rows: rowsOf(findings), headers: c.headers, initials: 'B1' });
};
const ok = (r: SplitResult): Done => {
  assert.ok(!('error' in r), 'error' in r ? r.error : '');
  return r as Done;
};

test('the made-up split passes the writer with the data folder', () => {
  const folder: DataFolder = { backlog: 'core', others: [{ name: 'payments', stories: payments().stories }, { name: 'ledger', stories: ledger().stories }] };
  assert.deepEqual(validateFindings([...split([link])], core(), { dataFolder: folder }), []);
});

test('New story created in the target: the original is narrowed, the target gains the story after its last Epic story, core gains none', () => {
  const r = ok(run(split()));
  assert.equal(r.stories.length, 3);
  assert.equal(r.stories.find((s) => s.code === 'B1-IAM-0003')?.title, 'SSO sign-in');
  assert.equal(r.createdIds.length, 0);
  assert.deepEqual(r.targets.map((t) => t.name), ['payments']);
  const t = r.targets[0];
  assert.equal(t.stories.length, 5);
  assert.equal(t.created.length, 1);
  const made = t.created[0];
  assert.equal(made.title, 'Invoice by SSO');
  assert.equal(made.epic, 'Billing');
  assert.match(made.code, /^B2-/);
  assert.equal(t.stories.indexOf(made), t.stories.findIndex((s) => s.title === 'Print invoice') + 1);
  assert.deepEqual(t.stories.filter((s) => s !== made).map((s) => s.title), ['Pay by card', 'Send invoice', 'Print invoice', 'Refund']);
  assert.equal(made.cells.length, payments().headers.length);
});

test('a new story in a new Epic of the target goes to the end', () => {
  const r = ok(run(split().map((f) => (f.field === 'Epic' ? { ...f, suggested: 'Tax' } : f))));
  assert.equal(r.targets[0].stories.at(-1)?.title, 'Invoice by SSO');
});

test('Link to the new story: the original depends on the new ID in the target', () => {
  const r = ok(run(split([link])));
  const made = r.targets[0].created[0];
  const orig = r.stories.find((s) => s.title === 'SSO sign-in')!;
  assert.deepEqual(orig.dependsOn, [made.code]);
  assert.match(made.code, /^B2-/);
});

test('a remote new story may depend on the original, and a local new story on a remote one', () => {
  const r = ok(run(split([
    row({ storyId: 'NEW-1', action: 'add-story', field: 'Depends On', suggested: 'B1-IAM-0003' }),
    row({ storyId: 'NEW-2', action: 'add-story', field: 'Title', suggested: 'Local follow-up' }),
    row({ storyId: 'NEW-2', action: 'add-story', field: 'Depends On', suggested: 'NEW-1' }),
  ])));
  const made = r.targets[0].created[0];
  const orig = r.stories.find((s) => s.title === 'SSO sign-in')!;
  assert.deepEqual(made.dependsOn, [orig.code]);
  assert.equal(r.createdIds.length, 1);
  const local = r.stories.find((s) => s.id === r.createdIds[0])!;
  assert.equal(local.title, 'Local follow-up');
  assert.deepEqual(local.dependsOn, [made.code]);
});

test('new stories go to several targets, each placed and numbered with its own initials', () => {
  const r = ok(run(split([
    row({ storyId: 'NEW-2', action: 'add-story', field: 'Title', suggested: 'Post SSO entry' }),
    row({ storyId: 'NEW-2', action: 'add-story', field: 'Epic', suggested: 'Ledger' }),
    row({ storyId: 'NEW-2', action: 'add-story', field: 'Backlog', suggested: 'ledger' }),
  ])));
  assert.deepEqual(r.targets.map((t) => t.name), ['payments', 'ledger']);
  const second = r.targets[1].created[0];
  assert.match(second.code, /^B3-L-/);
  assert.equal(r.targets[1].stories.at(-1), second);
  assert.match(r.targets[0].created[0].code, /^B2-/);
});

test('the target keeps its own headers: the new story has one cell per target column', () => {
  const wideCsv = 'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,User Acceptance Criteria,Notes,Owner\r\n' +
    'B2-B-0001,Billing,Invoices,Send invoice,"As a user, I want an invoice, so that I can book it",3,,,,alice\r\n';
  const wide = loadBacklog(wideCsv, { initials: 'B2' });
  const wideTarget: SplitTarget = { name: 'payments', stories: wide.stories, headers: wide.headers, initials: 'B2' };
  const made = ok(run(split(), { targets: [wideTarget] })).targets[0].created[0];
  assert.ok(wide.headers.includes('Owner'));
  assert.equal(made.cells.length, wide.headers.length);
});

test('a missing target is an error and the source list is unchanged', () => {
  const c = core();
  const before = JSON.stringify(c.stories);
  const sameList = c.stories;
  const r = run(split([link]), { source: c.stories, targets: [target('ledger', ledger(), 'B3')] });
  assert.ok('error' in r);
  assert.match((r as { error: string }).error, /payments/);
  assert.equal(c.stories, sameList);
  assert.equal(JSON.stringify(c.stories), before);
});

test('nothing is changed in the inputs, also on success', () => {
  const c = core();
  const t = targets();
  const before = JSON.stringify([c.stories, t.map((x) => x.stories)]);
  ok(splitAcrossBacklogs({ source: c.stories, targets: t, rows: rowsOf(split([link])), headers: c.headers, initials: 'B1' }));
  assert.equal(JSON.stringify([c.stories, t.map((x) => x.stories)]), before);
});

test('a Depends On add in the group to a story of a backlog that is not a target is kept as its code', () => {
  const c = core();
  const links = split([row({ field: 'Depends On', action: 'add', suggested: 'B3-L-0001' }), link]);
  const refused = splitAcrossBacklogs({ source: c.stories, targets: [target('payments', payments(), 'B2')], rows: rowsOf(links), headers: c.headers, initials: 'B1' });
  assert.ok('error' in refused);
  const r = ok(splitAcrossBacklogs({ source: c.stories, targets: [target('payments', payments(), 'B2')], rows: rowsOf(links), headers: c.headers, initials: 'B1', otherCodes: new Set(['B3-L-0001']) }));
  const newCode = r.targets[0].created[0].code;
  assert.deepEqual(r.stories.find((s) => s.code === 'B1-IAM-0003')?.dependsOn, ['B3-L-0001', newCode]);
});

test('a split with no Backlog row behaves as applySuggestions: the new story stays in the source and no target changes', () => {
  const local = [row({ field: 'Title', suggested: 'SSO sign-in' }), row({ storyId: 'NEW-1', action: 'add-story', field: 'Title', suggested: 'Local' })];
  const r = ok(run(local));
  assert.equal(r.stories.length, 4);
  assert.deepEqual(r.targets, []);
  assert.equal(r.createdIds.length, 1);
});

test('a move or a delete row is refused, and so is a stale or frozen row', () => {
  const mv = row({ storyId: 'B1-IAM-0001', field: 'Backlog', action: 'move', suggested: 'payments', group: '' });
  assert.match((run([mv]) as { error: string }).error, /move/);
  const frozen = core().stories.map((s) => (s.code === 'B1-IAM-0003' ? { ...s, frozen: true } : s));
  assert.match((run(split(), { source: frozen }) as { error: string }).error, /frozen/);
  const edited = core().stories.map((s) => (s.code === 'B1-IAM-0003' ? { ...s, title: 'By hand' } : s));
  assert.match((run(split(), { source: edited }) as { error: string }).error, /edited since the review/);
});
