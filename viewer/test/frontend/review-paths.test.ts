import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBacklog } from '#shared/backlog/model.ts';
import { fillCurrent, unitsOf } from '#shared/review/review.ts';
import type { Finding } from '#shared/review/review.ts';
import { planSplit, unitPath } from '#frontend/src/tools/backlog/shared/review-paths.ts';

// Made-up backlogs: `core` (B1, the reviewed one) and `payments` (B2).
const HEAD = 'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,User Acceptance Criteria,Notes\r\n';
const CORE =
  HEAD +
  'B1-IAM-0001,Identity & Access Management,Auth,Login,"As a user, I want to log in, so that I can access the portal",5,,,\r\n' +
  'B1-IAM-0002,Identity & Access Management,SSO,SSO Login,"As a user, I want SSO, so that no credentials",55,,,\r\n';
const PAYMENTS =
  HEAD +
  'B2-P-0001,Payments,Cards,Pay by card,"As a user, I want to pay by card, so that I can buy",5,,,\r\n' +
  'B2-B-0001,Billing,Invoices,Send invoice,"As a user, I want an invoice, so that I can book it",3,,,\r\n' +
  'B2-P-0002,Payments,Cards,Refund,"As a user, I want a refund, so that I get money back",3,,,\r\n';

const core = () => loadBacklog(CORE, { initials: 'B1' });
const finding = (over: Finding): Finding => ({
  storyId: 'B1-IAM-0002', field: 'Title', action: 'replace', suggested: '', reason: 'Too large', area: 'INVEST', confidence: 'confirm', group: 'split-1', ...over,
});
const split = (extra: Finding[] = []): Finding[] => [
  finding({ field: 'Title', suggested: 'SSO sign-in' }),
  finding({ storyId: 'NEW-1', action: 'add-story', field: 'Title', suggested: 'Invoice by SSO' }),
  finding({ storyId: 'NEW-1', action: 'add-story', field: 'Epic', suggested: 'Billing' }),
  finding({ storyId: 'NEW-1', action: 'add-story', field: 'Backlog', suggested: 'payments' }),
  ...extra,
];
const unitOf = (findings: Finding[]) => unitsOf(fillCurrent(findings, core(), { backlog: 'core' }))[0];
const plan = (findings: Finding[], over: Partial<Parameters<typeof planSplit>[0]> = {}) => {
  const c = core();
  return planSplit({
    source: c.stories, headers: c.headers, initials: 'B1', rows: fillCurrent(findings, c, { backlog: 'core' }),
    reads: [{ name: 'payments', content: PAYMENTS, initials: 'B2' }], otherCodes: new Set(), ...over,
  });
};

test('a move row is its own path, with the story and the target', () => {
  const unit = unitOf([finding({ storyId: 'B1-IAM-0001', field: 'Backlog', action: 'move', suggested: ' payments ', group: '' })]);
  assert.deepEqual(unitPath(unit), { kind: 'move', code: 'B1-IAM-0001', target: 'payments' });
});

test('a delete row is its own path', () => {
  const unit = unitOf([finding({ storyId: 'B1-IAM-0001', field: 'Story', action: 'delete', suggested: '', group: '' })]);
  assert.deepEqual(unitPath(unit), { kind: 'delete', code: 'B1-IAM-0001' });
});

test('a split with a Backlog row names its targets once, and a plain split or edit is an edit', () => {
  assert.deepEqual(unitPath(unitOf(split())), { kind: 'split-across', targets: ['payments'] });
  const local = [finding({ field: 'Title', suggested: 'SSO sign-in' }), finding({ storyId: 'NEW-1', action: 'add-story', field: 'Title', suggested: 'Local' })];
  assert.deepEqual(unitPath(unitOf(local)), { kind: 'edit' });
  assert.deepEqual(unitPath(unitOf([finding({ storyId: 'B1-IAM-0001', group: '', suggested: 'Log in' })])), { kind: 'edit' });
});

test('planSplit narrows the original, places the new story in the target and writes only that target', () => {
  const link = finding({ field: 'Depends On', action: 'add', suggested: 'NEW-1' });
  const r = plan(split([link]));
  assert.ok(!('error' in r), 'error' in r ? r.error : '');
  assert.equal(r.stories.length, 2); // core gains no story
  const sso = r.stories.find((s) => s.code === 'B1-IAM-0002')!;
  assert.equal(sso.title, 'SSO sign-in');
  assert.equal(r.writes.length, 1);
  const written = loadBacklog(r.writes[0].text, { initials: 'B2' });
  assert.deepEqual(written.stories.map((s) => s.title), ['Pay by card', 'Send invoice', 'Invoice by SSO', 'Refund']); // right after the last Billing story
  assert.equal(written.stories.length, 4);
  const added = written.stories.find((s) => s.title === 'Invoice by SSO')!;
  assert.match(added.code, /^B2-/);
  assert.deepEqual(sso.dependsOn, [added.code]);
  assert.equal(r.writes[0].changes.size, 0);
});

test('planSplit follows the IDs a target changed when its file was read, in the open backlog too', () => {
  // `payments` has its stories out of order: loading puts them in order, so B2-P-0002 is renumbered.
  const reordered = HEAD +
    'B2-P-0002,Payments,Cards,Pay by card,"As a user, I want to pay by card, so that I can buy",5,,,\r\n' +
    'B2-B-0001,Billing,Invoices,Send invoice,"As a user, I want an invoice, so that I can book it",3,,,\r\n';
  const c = core();
  const source = c.stories.map((s) => (s.code === 'B1-IAM-0001' ? { ...s, dependsOn: ['B2-P-0002'] } : s));
  const r = plan(split(), { source, reads: [{ name: 'payments', content: reordered, initials: 'B2' }] });
  assert.ok(!('error' in r), 'error' in r ? r.error : '');
  assert.equal(r.writes[0].changes.get('B2-P-0002'), 'B2-P-0001');
  assert.deepEqual(r.stories.find((s) => s.code === 'B1-IAM-0001')!.dependsOn, ['B2-P-0001']);
});

test('planSplit is an error when a target is not read, and nothing is planned', () => {
  const r = plan(split(), { reads: [] });
  assert.ok('error' in r);
  assert.match(r.error, /payments/);
});

test('planSplit keeps a link to a story of a backlog that is not written to', () => {
  const r = plan(split([finding({ field: 'Depends On', action: 'add', suggested: 'B3-L-0001' })]), { otherCodes: new Set(['B3-L-0001']) });
  assert.ok(!('error' in r), 'error' in r ? r.error : '');
  assert.ok(r.stories.find((s) => s.code === 'B1-IAM-0002')!.dependsOn.includes('B3-L-0001'));
});
