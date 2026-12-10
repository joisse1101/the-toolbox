import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBacklog } from '#shared/backlog/model.ts';
import {
  parseReview, serializeReview, validateFindings, fillCurrent, mergeStatus, suggestionState, applySuggestions,
  unitsOf, unitState, acceptAll, acceptSummaryText, criterionNumberOf, displayRow, openCounts, openUnitsFor, moveReviewRows, retargetRows, reviewOverview, REVIEW_COLUMNS,
} from '#shared/review/review.ts';
import type { ApplyResult, DataFolder, Finding, ReviewUnit, SkipReason } from '#shared/review/review.ts';
import type { Criterion, ReviewRow, Story } from '#shared/types.ts';

type Applied = Extract<ApplyResult, { stories: Story[] }> & { error?: undefined };
type Refused = { error: string; stories?: undefined };
type Parsed = { ok: true; rows: ReviewRow[]; skipped: number }; // a successful parseReview

const INITIALS = 'B1';
const load = (text: string) => loadBacklog(text, { initials: INITIALS });

const CSV =
  'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,User Acceptance Criteria,Notes\r\n' +
  'B1-IAM-0001,Identity & Access Management,Auth,Login,"As a user, I want to log in, so that I can access the portal",5,,"AC1: Given a, when b, then c\nAC2: Given d, when e, then f",\r\n' +
  'B1-IAM-0002,Identity & Access Management,Auth,Logout,"As a user, I want to log out, so that I end my session",3,B1-IAM-0001,"AC1: Given g, when h, then i",note one\r\n' +
  'B1-IAM-0003,Identity & Access Management,SSO,SSO Login,"As a user, I want SSO, so that no credentials",55,,,\r\n';

const backlog = () => load(CSV);

const finding = (over: Finding = {}): Finding => ({
  storyId: 'B1-IAM-0001', field: 'Title', action: 'replace', suggested: 'Log in with a password', reason: 'Clearer title',
  area: 'Hierarchy', confidence: 'ready', group: '', ...over,
});

test('review CSV round-trips values with commas, quotes and line breaks', () => {
  const rows: ReviewRow[] = [{
    storyId: 'B1-IAM-0001', field: 'User Acceptance Criteria', action: 'add', current: '',
    suggested: 'AC3: Given "x", when y,\nz, then w', reason: 'Missing, "failure" path', area: 'Acceptance criteria',
    confidence: 'ready', group: '', status: 'open',
  }];
  const text = serializeReview(rows);
  assert.equal(text.charCodeAt(0), 0xfeff);
  const back = parseReview(text) as Parsed;
  assert.equal(back.ok, true);
  assert.deepEqual(back.rows, rows);
  assert.deepEqual(parseCsvHeader(text), REVIEW_COLUMNS);
});

function parseCsvHeader(text: string) {
  return text.replace(/^﻿/, '').split('\r\n')[0].split(',');
}

test('parseReview reports a missing column and skips unknown fields', () => {
  assert.equal(parseReview('Story ID,Field\r\nA,Title\r\n').ok, false);
  const text = serializeReview([
    { storyId: 'A-1', field: 'Bogus', action: 'replace', current: '', suggested: 'x', reason: 'r', area: 'INVEST', confidence: 'ready', group: '', status: 'open' },
  ]);
  const r = parseReview(text) as Parsed;
  assert.equal(r.rows.length, 0);
  assert.equal(r.skipped, 1);
});

test('valid findings pass validation', () => {
  assert.deepEqual(validateFindings([finding()], backlog()), []);
});

test('unknown story, bad enums and empty suggestion are all reported together', () => {
  const errors = validateFindings(
    [finding({ storyId: 'ZZ-0009' }), finding({ action: 'archive' }), finding({ suggested: '' }), finding({ area: 'Misc' })],
    backlog(),
  );
  assert.ok(errors.some((e) => e.includes('ZZ-0009')));
  assert.ok(errors.some((e) => e.includes('Action "archive"')));
  assert.ok(errors.some((e) => e.includes('Suggested is empty')));
  assert.ok(errors.some((e) => e.includes('Area "Misc"')));
});

test('action must fit the field', () => {
  const errors = validateFindings([finding({ action: 'add' })], backlog());
  assert.ok(errors.some((e) => e.includes('does not fit Field Title')));
});

test('value checks: user story syntax, points scale, unknown field, criterion shape', () => {
  const b = backlog();
  assert.ok(validateFindings([finding({ field: 'User Story', suggested: 'free text' })], b).length);
  assert.ok(validateFindings([finding({ field: 'Sprint points', suggested: '7' })], b).length);
  assert.ok(validateFindings([finding({ field: 'Priority', suggested: 'Urgent' })], b).length);
  assert.ok(validateFindings([finding({ field: 'User Acceptance Criteria', action: 'add', suggested: 'not a criterion' })], b).length);
  assert.deepEqual(validateFindings([finding({ field: 'Sprint points', suggested: '8' })], b), []);
});

test('criterion replace needs an existing AC label', () => {
  const b = backlog();
  const ok = finding({ field: 'User Acceptance Criteria', action: 'replace', suggested: 'AC2: Given x, when y, then z' });
  assert.deepEqual(validateFindings([ok], b), []);
  assert.ok(validateFindings([{ ...ok, suggested: 'AC9: Given x, when y, then z' }], b).some((e) => e.includes('no criterion AC9')));
  assert.ok(validateFindings([{ ...ok, suggested: 'Given x, when y, then z' }], b).some((e) => e.includes('label')));
});

test('Depends On targets and removal are checked', () => {
  const b = backlog();
  const dep = (over: Finding) => finding({ field: 'Depends On', action: 'add', suggested: 'B1-IAM-0003', ...over });
  assert.deepEqual(validateFindings([dep({})], b), []);
  assert.ok(validateFindings([dep({ suggested: 'ZZ-1' })], b).length);
  assert.ok(validateFindings([dep({ suggested: 'B1-IAM-0001' })], b).some((e) => e.includes('itself')));
  assert.ok(validateFindings([dep({ storyId: 'B1-IAM-0002', action: 'remove', suggested: 'B1-IAM-0003' })], b).some((e) => e.includes('does not depend')));
});

test('split groups need NEW ids, a Title per new story and all rows confirm', () => {
  const b = backlog();
  const group = (over: { extra?: Finding[] } = {}) => [
    finding({ storyId: 'B1-IAM-0003', field: 'Title', suggested: 'SSO sign-in', confidence: 'confirm', group: 'split-3' }),
    finding({ storyId: 'NEW-1', field: 'Title', action: 'add-story', suggested: 'SSO sign-out', confidence: 'confirm', group: 'split-3' }),
    finding({ storyId: 'NEW-1', field: 'Depends On', action: 'add-story', suggested: 'B1-IAM-0003', confidence: 'confirm', group: 'split-3' }),
    ...(over.extra ?? []),
  ];
  assert.deepEqual(validateFindings(group(), b), []);
  const noTitle = group().filter((r) => !(r.storyId === 'NEW-1' && r.field === 'Title'));
  assert.ok(validateFindings(noTitle, b).some((e) => e.includes('no Title')));
  const notConfirm = group().map((r, i) => (i === 0 ? { ...r, confidence: 'ready' } : r));
  assert.ok(validateFindings(notConfirm, b).some((e) => e.includes('every row in a group')));
  const noGroup = group().map((r) => ({ ...r, group: '' }));
  assert.ok(validateFindings(noGroup, b).some((e) => e.includes('needs a Group')));
});

test('fillCurrent reads Current from the backlog and ignores what the caller sent', () => {
  const b = backlog();
  const rows = fillCurrent([
    { ...finding({ field: 'User Story', suggested: 'As a user, I want x, so that y' }), current: 'LIES', status: 'applied' },
    finding({ field: 'User Acceptance Criteria', action: 'replace', suggested: 'AC2: Given x, when y, then z' }),
    finding({ field: 'User Acceptance Criteria', action: 'add', suggested: 'AC3: Given x, when y, then z' }),
    finding({ storyId: 'B1-IAM-0002', field: 'Depends On', action: 'remove', suggested: 'B1-IAM-0001' }),
  ], b);
  assert.equal(rows[0].current, 'As a user, I want to log in, so that I can access the portal');
  assert.equal(rows[0].status, 'open');
  assert.equal(rows[1].current, 'AC2: Given d, when e, then f');
  assert.equal(rows[2].current, '');
  assert.equal(rows[3].current, 'B1-IAM-0001');
});

test('re-run keeps the status of identical rows', () => {
  const b = backlog();
  const fresh = fillCurrent([finding(), finding({ suggested: 'Another title' })], b);
  const old: ReviewRow[] = [{ ...fresh[0], status: 'dismissed' }];
  const merged = mergeStatus(fresh, old);
  assert.equal(merged[0].status, 'dismissed');
  assert.equal(merged[1].status, 'open');
});

const rowsFor = (findings: Finding[], b = backlog()) => fillCurrent(findings, b);

test('replace is open until the field is edited, then stale', () => {
  const b = backlog();
  const [row] = rowsFor([finding()], b);
  assert.equal(suggestionState(row, b.stories).state, 'open');
  const edited = b.stories.map((s) => (s.code === 'B1-IAM-0001' ? { ...s, title: 'Changed by hand' } : s));
  assert.equal(suggestionState(row, edited).state, 'stale');
  assert.equal(suggestionState(row, []).state, 'stale');
});

test('applying replace, append and criterion add/replace', () => {
  const b = backlog();
  const rows = rowsFor([
    finding({ field: 'Title', suggested: 'New title' }),
    finding({ storyId: 'B1-IAM-0002', field: 'Notes', action: 'append', suggested: 'Question: split or merge?', confidence: 'confirm' }),
    finding({ field: 'User Acceptance Criteria', action: 'replace', suggested: 'AC1: Given A, when B, then C' }),
    finding({ field: 'User Acceptance Criteria', action: 'add', suggested: 'AC3: Given x, when y, then z' }),
  ], b);
  const r = applySuggestions(b.stories, rows, b.headers, INITIALS) as Applied;
  assert.equal(r.error, undefined);
  const s1 = r.stories.find((s) => s.code === 'B1-IAM-0001')!;
  assert.equal(s1.title, 'New title');
  assert.deepEqual(s1.criteria.map((c) => c.given), ['A', 'd', 'x']);
  assert.equal(r.stories.find((s) => s.code === 'B1-IAM-0002')!.notes, 'note one\nQuestion: split or merge?');
  assert.equal(b.stories.find((s) => s.code === 'B1-IAM-0001')!.title, 'Login', 'input is not mutated');
});

test('applying a User Story replace parses it into the three fields', () => {
  const b = backlog();
  const rows = rowsFor([finding({ field: 'User Story', suggested: 'As a visitor, I want in, so that I see things' })], b);
  const s = (applySuggestions(b.stories, rows, b.headers, INITIALS) as Applied).stories.find((x) => x.code === 'B1-IAM-0001')!;
  assert.deepEqual([s.asA, s.iWant, s.soThat], ['a visitor', 'in', 'I see things']);
});

test('applying a User Story replace with "As an" keeps the sentence as written', () => {
  const b = backlog();
  const rows = rowsFor([finding({ field: 'User Story', suggested: 'As an auditor, I want in, so that I see things' })], b);
  const s = (applySuggestions(b.stories, rows, b.headers, INITIALS) as Applied).stories.find((x) => x.code === 'B1-IAM-0001')!;
  assert.equal(s.asA, 'an auditor');
});

test('adding a criterion to a story with only the blank placeholder replaces the placeholder', () => {
  const b = backlog();
  const rows = rowsFor([finding({ storyId: 'B1-IAM-0003', field: 'User Acceptance Criteria', action: 'add', suggested: 'AC1: Given x, when y, then z' })], b);
  const s = (applySuggestions(b.stories, rows, b.headers, INITIALS) as Applied).stories.find((x) => x.code === 'B1-IAM-0003')!;
  assert.equal(s.criteria.length, 1);
  assert.equal(s.criteria[0].then, 'z');
});

test('Depends On add and remove, and a cycle is refused', () => {
  const b = backlog();
  const add = rowsFor([finding({ storyId: 'B1-IAM-0003', field: 'Depends On', action: 'add', suggested: 'B1-IAM-0002' })], b);
  const r = applySuggestions(b.stories, add, b.headers, INITIALS) as Applied;
  assert.deepEqual(r.stories.find((s) => s.code === 'B1-IAM-0003')!.dependsOn, ['B1-IAM-0002']);

  const remove = rowsFor([finding({ storyId: 'B1-IAM-0002', field: 'Depends On', action: 'remove', suggested: 'B1-IAM-0001' })], b);
  assert.deepEqual((applySuggestions(b.stories, remove, b.headers, INITIALS) as Applied).stories.find((s) => s.code === 'B1-IAM-0002')!.dependsOn, []);

  const cycle = rowsFor([finding({ storyId: 'B1-IAM-0001', field: 'Depends On', action: 'add', suggested: 'B1-IAM-0002' })], b);
  const bad = applySuggestions(b.stories, cycle, b.headers, INITIALS) as Applied;
  assert.match((bad as unknown as Refused).error, /cycle/);
  assert.equal(bad.stories, undefined);
});

test('a Depends On add naming a story of another backlog adds its code and is not refused as a missing story', () => {
  const b = backlog();
  const others = new Set(['B2-PAY-0001']);
  const rows = rowsFor([finding({ storyId: 'B1-IAM-0003', field: 'Depends On', action: 'add', suggested: 'B2-PAY-0001' })], b);
  assert.equal(suggestionState(rows[0], b.stories).state, 'open');

  const refused = applySuggestions(b.stories, rows, b.headers, INITIALS) as Refused;
  assert.match(refused.error, /needs both stories/); // without the other codes it is still a missing story

  const r = applySuggestions(b.stories, rows, b.headers, INITIALS, others) as Applied;
  assert.equal(r.error, undefined);
  assert.deepEqual(r.stories.find((s) => s.code === 'B1-IAM-0003')!.dependsOn, ['B2-PAY-0001']);
  assert.deepEqual(r.stories.find((s) => s.code === 'B1-IAM-0001')!.dependsOn, []); // nothing else changes

  const again = applySuggestions(r.stories, rows, b.headers, INITIALS, others) as Refused;
  assert.match(again.error, /already depends on B2-PAY-0001/); // the row is now stale, so a second apply adds no repeat
});

test('a Depends On add to a code no backlog holds is still refused', () => {
  const b = backlog();
  const rows = rowsFor([finding({ storyId: 'B1-IAM-0003', field: 'Depends On', action: 'add', suggested: 'B9-ZZZ-0001' })], b);
  assert.match((applySuggestions(b.stories, rows, b.headers, INITIALS, new Set(['B2-PAY-0001'])) as Refused).error, /needs both stories/);
});

test('Accept all applies a ready Depends On add to a story of another backlog when given its code', () => {
  const b = backlog();
  const rows = rowsFor([finding({ storyId: 'B1-IAM-0003', field: 'Depends On', action: 'add', suggested: 'B2-PAY-0001' })], b);
  const r = acceptAll(b.stories, unitsOf(rows), b.headers, INITIALS, new Set(['B2-PAY-0001']));
  assert.equal(r.applied.length, 1);
  assert.deepEqual(r.stories.find((s) => s.code === 'B1-IAM-0003')!.dependsOn, ['B2-PAY-0001']);
});

// B1-IAM-0003 lists a missing code, itself, a proposed story and a real one.
const DANGLING_CSV = CSV.replace('SSO Login,"As a user, I want SSO, so that no credentials",55,,,', 'SSO Login,"As a user, I want SSO, so that no credentials",55,B1-IAM-0099;B1-IAM-0003;NEW-4;B1-IAM-0001,,');
const danglingBacklog = () => load(DANGLING_CSV);
const removeRow = (suggested: string, over: Finding = {}) => finding({ storyId: 'B1-IAM-0003', field: 'Depends On', action: 'remove', suggested, storyTitle: 'SSO Login', area: 'INVEST', ...over });

test('a Depends On remove is accepted for an entry no story holds, itself or a proposed story', () => {
  const b = danglingBacklog();
  for (const entry of ['B1-IAM-0099', 'B1-IAM-0003', 'NEW-4']) assert.deepEqual(validateFindings([removeRow(entry)], b), [], entry);
  assert.ok(validateFindings([removeRow('B1-IAM-0098')], b).some((e) => e.includes('does not depend on B1-IAM-0098')));
  // add keeps its checks
  const add = (suggested: string) => removeRow(suggested, { action: 'add' });
  for (const entry of ['B1-IAM-0099', 'B1-IAM-0003', 'NEW-4']) assert.ok(validateFindings([add(entry)], b).length, entry);
});

test('a Depends On remove names the Title only when a story holds the code', () => {
  const b = danglingBacklog();
  const opts = { requireTitles: true };
  assert.deepEqual(validateFindings([removeRow('B1-IAM-0099'), removeRow('B1-IAM-0003'), removeRow('NEW-4')], b, opts), []);
  assert.ok(validateFindings([removeRow('B1-IAM-0001')], b, opts).some((e) => e.includes('targetTitle')));
  assert.deepEqual(validateFindings([removeRow('B1-IAM-0001', { targetTitle: 'Login' })], b, opts), []);
  assert.ok(validateFindings([removeRow('B1-IAM-0001', { targetTitle: 'Logout' })], b, opts).length);
});

test('applying a Depends On remove drops only the entry, held by a story or not', () => {
  const b = danglingBacklog();
  const apply = (entry: string) => applySuggestions(b.stories, rowsFor([removeRow(entry)], b), b.headers, INITIALS) as Applied;
  const deps = (r: Applied) => r.stories.find((s) => s.code === 'B1-IAM-0003')!.dependsOn;
  assert.deepEqual(deps(apply('B1-IAM-0099')), ['B1-IAM-0003', 'NEW-4', 'B1-IAM-0001']);
  assert.deepEqual(deps(apply('B1-IAM-0003')), ['B1-IAM-0099', 'NEW-4', 'B1-IAM-0001']);
  assert.deepEqual(deps(apply('NEW-4')), ['B1-IAM-0099', 'B1-IAM-0003', 'B1-IAM-0001']);
  assert.deepEqual(deps(apply('B1-IAM-0001')), ['B1-IAM-0099', 'B1-IAM-0003', 'NEW-4']);
});

test('a Depends On remove stays open while the entry is listed and is stale once it is gone', () => {
  const b = danglingBacklog();
  const [row] = rowsFor([removeRow('B1-IAM-0099')], b);
  assert.equal(suggestionState(row, b.stories).state, 'open');
  const edited = b.stories.map((s) => (s.code === 'B1-IAM-0003' ? { ...s, dependsOn: s.dependsOn.filter((c) => c !== 'B1-IAM-0099') } : s));
  assert.equal(suggestionState(row, edited).state, 'stale');
  // an unrelated renumber leaves the row as written
  assert.equal(retargetRows([row], new Map([['B1-IAM-0001', 'B1-B-0001']]))[0].suggested, 'B1-IAM-0099');
});

test('changing the Epic renumbers and links follow the story', () => {
  const b = backlog();
  const rows = rowsFor([finding({ storyId: 'B1-IAM-0001', field: 'Epic', suggested: 'Billing' })], b);
  const r = applySuggestions(b.stories, rows, b.headers, INITIALS) as Applied;
  const moved = r.stories.find((s) => s.title === 'Login')!;
  assert.match(moved.code, /^B1-B-/);
  assert.deepEqual(r.stories.find((s) => s.title === 'Logout')!.dependsOn, [moved.code]);
});

test('a split group narrows the original and creates new stories', () => {
  const b = backlog();
  const rows = rowsFor([
    finding({ storyId: 'B1-IAM-0003', field: 'Title', suggested: 'SSO sign-in', confidence: 'confirm', group: 'split-3' }),
    finding({ storyId: 'B1-IAM-0003', field: 'Sprint points', suggested: '13', confidence: 'confirm', group: 'split-3' }),
    finding({ storyId: 'NEW-1', field: 'Title', action: 'add-story', suggested: 'SSO sign-out', confidence: 'confirm', group: 'split-3' }),
    finding({ storyId: 'NEW-1', field: 'Sprint points', action: 'add-story', suggested: '5', confidence: 'confirm', group: 'split-3' }),
    finding({ storyId: 'NEW-1', field: 'User Acceptance Criteria', action: 'add-story', suggested: 'AC1: Given a, when b, then c', confidence: 'confirm', group: 'split-3' }),
    finding({ storyId: 'NEW-1', field: 'Depends On', action: 'add-story', suggested: 'B1-IAM-0003', confidence: 'confirm', group: 'split-3' }),
  ], b);
  const r = applySuggestions(b.stories, rows, b.headers, INITIALS) as Applied;
  assert.equal(r.error, undefined);
  assert.equal(r.stories.length, 4);
  const orig = r.stories.find((s) => s.title === 'SSO sign-in')!;
  assert.equal(orig.points, '13');
  const created = r.stories.find((s) => s.title === 'SSO sign-out')!;
  assert.equal(created.epic, "Identity & Access Management");
  assert.equal(created.feature, 'SSO');
  assert.equal(created.code, 'B1-IAM-0004');
  assert.deepEqual(created.dependsOn, [orig.code]);
  assert.equal(created.criteria.length, 1);
});

test('a group is stale as a whole when one row is stale, and nothing is applied', () => {
  const b = backlog();
  const rows = rowsFor([
    finding({ storyId: 'B1-IAM-0003', field: 'Title', suggested: 'SSO sign-in', confidence: 'confirm', group: 'g' }),
    finding({ storyId: 'NEW-1', field: 'Title', action: 'add-story', suggested: 'Other', confidence: 'confirm', group: 'g' }),
  ], b);
  const edited = b.stories.map((s) => (s.code === 'B1-IAM-0003' ? { ...s, title: 'By hand' } : s));
  const [unit] = unitsOf(rows);
  assert.equal(unitState(unit, edited).state, 'stale');
  assert.ok((applySuggestions(edited, rows, b.headers, INITIALS) as Refused).error);
});

test('open counts skip stale and decided rows and do not count new-story rows', () => {
  const b = backlog();
  const rows = rowsFor([finding(), finding({ suggested: 'Second' }), finding({ storyId: 'B1-IAM-0002', field: 'Title', suggested: 'X' })], b);
  rows[1].status = 'dismissed';
  const edited = b.stories.map((s) => (s.code === 'B1-IAM-0002' ? { ...s, title: 'edited' } : s));
  const counts = openCounts(rows, edited);
  assert.equal(counts.get('B1-IAM-0001'), 1);
  assert.equal(counts.get('B1-IAM-0002'), undefined);
});

// ---- criterion remove, Priority not reviewed, Review tab overview ----

const removeAc = (n: number, over: Finding = {}) => finding({ field: 'User Acceptance Criteria', action: 'remove', suggested: `AC${n}`, ...over });

test('Priority is not a reviewable field', () => {
  const errors = validateFindings([finding({ field: 'Priority', suggested: 'High' })], backlog());
  assert.ok(errors.some((e) => e.includes('Field "Priority"')));
});

test('remove on User Acceptance Criteria takes the label alone and needs an existing criterion', () => {
  const b = backlog();
  assert.deepEqual(validateFindings([removeAc(2)], b), []);
  assert.ok(validateFindings([removeAc(9)], b).some((e) => e.includes('no criterion AC9')));
  assert.ok(validateFindings([removeAc(1, { suggested: 'AC1: Given a, when b, then c' })], b).some((e) => e.includes('just the label')));
  assert.ok(validateFindings([removeAc(1, { storyId: 'B1-IAM-0003' })], b).length, 'blank placeholder criteria cannot be removed');
});

test('remove fills Current with the criterion text and is stale when that criterion changed', () => {
  const b = backlog();
  const [row] = fillCurrent([removeAc(2)], b);
  assert.equal(row.current, 'AC2: Given d, when e, then f');
  assert.equal(suggestionState(row, b.stories).state, 'open');
  const edited = b.stories.map((s) => (s.code === 'B1-IAM-0001' ? { ...s, criteria: [s.criteria[0], { ...s.criteria[1], then: 'changed' }] } : s));
  assert.equal(suggestionState(row, edited).state, 'stale');
});

test('applying remove drops the criterion; several removes use the labels the review saw', () => {
  const b = backlog();
  const one = applySuggestions(b.stories, fillCurrent([removeAc(1)], b), b.headers, INITIALS) as Applied;
  assert.deepEqual(one.stories.find((s) => s.code === 'B1-IAM-0001')!.criteria.map((c) => c.given), ['d']);

  const both = applySuggestions(b.stories, fillCurrent([removeAc(1), removeAc(2)], b), b.headers, INITIALS) as Applied;
  const left = both.stories.find((s) => s.code === 'B1-IAM-0001')!.criteria;
  assert.equal(left.length, 1, 'a story keeps one (blank) criterion row');
  assert.equal(left[0].given, '');

  const mixed = applySuggestions(b.stories, fillCurrent([
    removeAc(1),
    finding({ field: 'User Acceptance Criteria', action: 'replace', suggested: 'AC2: Given x, when y, then z' }),
    finding({ field: 'User Acceptance Criteria', action: 'add', suggested: 'AC3: Given n, when o, then p' }),
  ], b), b.headers, INITIALS) as Applied;
  assert.deepEqual(mixed.stories.find((s) => s.code === 'B1-IAM-0001')!.criteria.map((c) => c.given), ['x', 'n']);
});

test('overview groups open suggestions by Area in backlog order and lists out-of-date ones apart', () => {
  const b = backlog();
  const rows = fillCurrent([
    finding({ storyId: 'B1-IAM-0002', field: 'Title', suggested: 'Log out', area: 'INVEST' }),
    finding({ storyId: 'B1-IAM-0001', field: 'Title', suggested: 'Log in', area: 'INVEST' }),
    finding({ storyId: 'B1-IAM-0001', field: 'Feature', suggested: 'Sign in', area: 'Hierarchy' }),
    finding({ storyId: 'B1-IAM-0003', field: 'Title', suggested: 'SSO', area: 'Acceptance criteria' }),
    finding({ storyId: 'ZZ-0001', field: 'Title', suggested: 'Gone', area: 'INVEST' }),
  ].filter((f) => f.storyId !== 'ZZ-0001'), b);
  rows.push({ ...rows[0], storyId: 'ZZ-0001', suggested: 'Gone' });
  const staleRow = rows.find((r) => r.storyId === 'B1-IAM-0003')!;
  const edited = b.stories.map((s) => (s.code === 'B1-IAM-0003' ? { ...s, title: 'By hand' } : s));
  const o = reviewOverview(rows, edited);
  assert.deepEqual(o.sections.map((s) => [s.area, s.units.length]), [['Hierarchy', 1], ['INVEST', 2], ['Acceptance criteria', 0], ['Clarification', 0], ['Consistency', 0]]);
  assert.deepEqual(o.sections[1].units.map((u) => u.rows[0].storyId), ['B1-IAM-0001', 'B1-IAM-0002']);
  assert.equal(o.outOfDate.length, 2, 'the hand-edited title and the missing story');
  assert.equal(o.openCount, 3);
  assert.ok(o.outOfDate.some((u) => u.rows[0] === staleRow));
});

test('overview shows a split group once, under the story it narrows', () => {
  const b = backlog();
  const rows = fillCurrent([
    finding({ storyId: 'B1-IAM-0003', field: 'Title', suggested: 'SSO sign-in', confidence: 'confirm', group: 'g', area: 'INVEST' }),
    finding({ storyId: 'NEW-1', field: 'Title', action: 'add-story', suggested: 'Other', confidence: 'confirm', group: 'g', area: 'INVEST' }),
  ], b);
  const o = reviewOverview(rows, b.stories);
  assert.equal(o.openCount, 1);
  assert.equal(o.sections[1].units[0].rows.length, 2);
});

test('openUnitsFor: open and stale units of the story, not applied or dismissed ones', () => {
  const b = backlog();
  const rows = rowsFor([finding(), finding({ suggested: 'Second' }), finding({ storyId: 'B1-IAM-0002', field: 'Title', suggested: 'X' })], b);
  rows[1].status = 'dismissed';
  assert.deepEqual(openUnitsFor(rows, 'B1-IAM-0001').map((u) => u.indexes), [[0]]);
  assert.equal(openUnitsFor(rows, 'B1-IAM-0002').length, 1);
  rows[0].status = 'applied';
  assert.equal(openUnitsFor(rows, 'B1-IAM-0001').length, 0);
  assert.equal(openUnitsFor(rows, ''). length, 0);
});

test('openUnitsFor: a stale suggestion still counts, a split group is one unit', () => {
  const b = backlog();
  const rows = rowsFor([finding({ group: 'g1' }), finding({ group: 'g1', suggested: 'B' })], b);
  const edited = b.stories.map((s) => (s.code === 'B1-IAM-0001' ? { ...s, title: 'Changed by hand' } : s));
  assert.equal(unitState(openUnitsFor(rows, 'B1-IAM-0001')[0], edited).state, 'stale');
  assert.deepEqual(openUnitsFor(rows, 'B1-IAM-0001').map((u) => u.indexes), [[0, 1]]);
});

test('retargetRows: open rows follow renumbered stories, history stays, Depends On targets follow too', () => {
  const b = backlog();
  const rows = rowsFor([
    finding({ storyId: 'B1-IAM-0002', field: 'Title', suggested: 'X' }),
    finding({ storyId: 'B1-IAM-0002', field: 'Depends On', action: 'add', suggested: 'B1-IAM-0003' }),
    finding({ storyId: 'B1-IAM-0003', field: 'Title', suggested: 'Y' }),
  ], b);
  rows[2].status = 'dismissed';
  const out = retargetRows(rows, new Map([['B1-IAM-0002', 'B1-IAM-0001'], ['B1-IAM-0003', 'B1-IAM-0002']]));
  assert.deepEqual(out.map((r) => r.storyId), ['B1-IAM-0001', 'B1-IAM-0001', 'B1-IAM-0003']);
  assert.equal(out[1].suggested, 'B1-IAM-0002');
  assert.equal(retargetRows(rows, new Map()), rows);
});

test('retargetRows: a deleted story keeps its open rows, a deleted Depends On entry leaves Current, an untouched list keeps its text', () => {
  const b = backlog();
  const rows = rowsFor([
    finding({ storyId: 'B1-IAM-0002', field: 'Title', suggested: 'X' }),
    finding({ storyId: 'B1-IAM-0002', field: 'Depends On', action: 'add', suggested: 'B1-IAM-0003' }),
  ], b);
  rows[1].current = 'B1-IAM-0001; B1-IAM-0003';
  const gone = retargetRows(rows, new Map([['B1-IAM-0002', ''], ['B1-IAM-0001', '']]));
  assert.deepEqual(gone.map((r) => r.storyId), ['B1-IAM-0002', 'B1-IAM-0002']);
  assert.equal(gone[1].current, 'B1-IAM-0003');
  assert.equal(gone[1].suggested, 'B1-IAM-0003');
  assert.equal(retargetRows(rows, new Map([['B1-IAM-0050', 'B1-IAM-0051']])), rows); // "A; B" is not rewritten
});

// ---------- frozen stories ----------

// B1-IAM-0002 (Logout) frozen.
const frozenBacklog = () => {
  const b = backlog();
  b.stories = b.stories.map((s) => (s.code === 'B1-IAM-0002' ? { ...s, frozen: true } : s));
  return b;
};
// A row an older version wrote: it has no Field, and the story was locked.
const oldUnlockRow = (over: Partial<ReviewRow> = {}): ReviewRow => ({
  storyId: 'B1-IAM-0002', field: '', action: 'unlock', current: '', suggested: '', reason: 'Far too vague to build', area: 'INVEST', confidence: 'ready', group: '', status: 'open', ...over,
});
const editLogout = (over = {}) => finding({ storyId: 'B1-IAM-0002', ...over });

test('the writer rejects a finding for a frozen story and names it', () => {
  const errors = validateFindings([editLogout()], frozenBacklog());
  assert.equal(errors.length, 1);
  assert.match(errors[0], /B1-IAM-0002 is frozen/);
  assert.deepEqual(validateFindings([editLogout()], backlog()), []); // the same finding on an unfrozen story is fine
  assert.deepEqual(validateFindings([finding()], frozenBacklog()), []); // other stories are not affected
});

test('the writer rejects the unlock action, on a frozen story and on any other', () => {
  const unlock = { storyId: 'B1-IAM-0002', field: '', action: 'unlock', suggested: '', reason: 'Far too vague to build', area: 'INVEST', confidence: 'ready', group: '' };
  for (const b of [frozenBacklog(), backlog()]) {
    const errors = validateFindings([unlock], b);
    assert.ok(errors.some((e) => e.includes('Action "unlock"')), errors.join('|'));
  }
});

test('a split group that narrows a frozen story is rejected', () => {
  const group = [
    editLogout({ confidence: 'confirm', group: 'split', suggested: 'Sign out' }),
    { storyId: 'NEW-1', field: 'Title', action: 'add-story', suggested: 'Expire session', reason: 'r', area: 'INVEST', confidence: 'confirm', group: 'split' },
  ];
  assert.ok(validateFindings(group, frozenBacklog()).some((e) => e.includes('frozen')));
  assert.deepEqual(validateFindings(group, backlog()), []);
});

test('an old unlock row loads without error and is stale, with or without a frozen story', () => {
  const back = parseReview(serializeReview([oldUnlockRow()])) as Parsed;
  assert.equal(back.ok, true);
  assert.equal(back.skipped, 0);
  assert.deepEqual(back.rows, [oldUnlockRow()]);
  for (const b of [backlog(), frozenBacklog()]) {
    assert.equal(suggestionState(back.rows[0], b.stories).state, 'stale');
    const overview = reviewOverview(back.rows, b.stories);
    assert.equal(overview.openCount, 0);
    assert.equal(overview.outOfDate.length, 1);
    assert.equal(openCounts(back.rows, b.stories).size, 0);
    assert.ok((applySuggestions(b.stories, back.rows, b.headers, INITIALS) as Refused).error);
  }
});

test('Accept all leaves an old unlock row open and counts it as not applied', () => {
  const b = backlog();
  const [unit] = unitsOf([oldUnlockRow()]);
  const r = acceptAll(b.stories, [unit], b.headers, INITIALS);
  assert.equal(r.applied.length, 0);
  assert.deepEqual(r.skipped.map((s) => s.reason), ['failed']);
  assert.equal(r.stories, b.stories);
});

test('suggestions on a frozen story are in the frozen state; stale wins over frozen', () => {
  const b = frozenBacklog();
  const [edit] = fillCurrent([editLogout({ suggested: 'Sign out' })], backlog());
  assert.deepEqual(suggestionState(edit, b.stories), { state: 'frozen' });
  assert.deepEqual(suggestionState(edit, backlog().stories), { state: 'open' });
  // the field was edited since the review
  const edited = b.stories.map((s) => (s.code === 'B1-IAM-0002' ? { ...s, title: 'Other' } : s));
  assert.equal(suggestionState(edit, edited).state, 'stale');
});

test('a suggestion written before the story was frozen can never be applied', () => {
  const [row] = fillCurrent([editLogout({ suggested: 'Sign out' })], backlog());
  const b = frozenBacklog();
  assert.match((applySuggestions(b.stories, [row], b.headers, INITIALS) as Refused).error, /frozen/);
});

test('unitState: a group with a frozen story is frozen; applying it is refused', () => {
  const rows = fillCurrent([
    editLogout({ confidence: 'confirm', group: 'split', suggested: 'Sign out' }),
    { storyId: 'NEW-1', field: 'Title', action: 'add-story', suggested: 'Expire session', reason: 'r', area: 'INVEST', confidence: 'confirm', group: 'split' },
  ], backlog());
  const [unit] = unitsOf(rows);
  const b = frozenBacklog();
  assert.equal(unitState(unit, b.stories).state, 'frozen');
  assert.ok((applySuggestions(b.stories, unit.rows, b.headers, INITIALS) as Refused).error.includes('frozen'));
  const open = backlog();
  assert.equal(unitState(unit, open.stories).state, 'open');
  assert.ok((applySuggestions(open.stories, unit.rows, open.headers, INITIALS) as Applied).stories);
});

test('a suggestion held back by a frozen story still counts as open', () => {
  const rows = fillCurrent([editLogout({ suggested: 'Sign out' })], backlog());
  const b = frozenBacklog();
  assert.equal(openCounts(rows, b.stories).get('B1-IAM-0002'), 1);
  const overview = reviewOverview(rows, b.stories);
  assert.equal(overview.openCount, 1);
  assert.equal(overview.outOfDate.length, 0);
});

const ask = (over = {}) => finding({ field: 'Clarifications', action: 'append', suggested: 'Which export format?', area: 'Clarification', confidence: 'confirm', ...over });

test('clarification suggestions: valid rows pass, labels, groups and other actions are rejected', () => {
  assert.deepEqual(validateFindings([ask(), ask({ area: 'Hierarchy', storyId: 'B1-IAM-0002' })], backlog()), []);
  assert.match(validateFindings([ask({ suggested: 'Q1: Which?' })], backlog())[0], /without a "Q<n>:" label/);
  assert.match(validateFindings([ask({ group: 'g' })], backlog())[0], /takes no Group/);
  assert.match(validateFindings([ask({ action: 'replace' })], backlog())[0], /does not fit Field Clarifications/);
});

test('clarification suggestion: Apply adds an open question; asking twice is out of date', () => {
  const b = backlog();
  const [row] = fillCurrent([ask()], b);
  assert.equal(row.current, '');
  assert.equal(suggestionState(row, b.stories).state, 'open');
  const out = applySuggestions(b.stories, [row], b.headers, INITIALS) as Applied;
  const story = out.stories.find((s) => s.code === 'B1-IAM-0001')!;
  assert.deepEqual(story.clarifications, [{ q: 'Which export format?', a: '' }]);
  assert.equal(b.stories[0].clarifications.length, 0, 'input is not mutated');
  const again = suggestionState(row, out.stories);
  assert.equal(again.state, 'stale');
  assert.match(again.why, /already asked/);
  const dup = { ...row, suggested: '  which EXPORT format?  ' };
  assert.equal(suggestionState(dup, out.stories).state, 'stale');
});

test('clarification suggestion on a frozen story waits for nothing, it is never applied; free text cells are stale', () => {
  const b = backlog();
  const frozen = b.stories.map((s) => (s.code === 'B1-IAM-0001' ? { ...s, frozen: true } : s));
  const [row] = fillCurrent([ask()], b);
  assert.equal(suggestionState(row, frozen).state, 'frozen');
  assert.match((applySuggestions(frozen, [row], b.headers, INITIALS) as Refused).error, /frozen/);
  const raw = b.stories.map((s) => (s.code === 'B1-IAM-0001' ? { ...s, rawClarifications: 'Ask Sam' } : s));
  assert.equal(suggestionState(row, raw).state, 'stale');
});

test('clarification rows round trip through the review CSV and show in the Clarification section', () => {
  const b = backlog();
  const rows = fillCurrent([ask({ reason: 'Matters, "a lot"' })], b);
  const back = parseReview(serializeReview(rows)) as Parsed;
  assert.deepEqual(back.rows, rows);
  const o = reviewOverview(back.rows, b.stories);
  assert.deepEqual(o.sections.find((s) => s.area === 'Clarification')!.units.length, 1);
});

// resolve rows: a decision for Notes that also removes the question

const withPairs = (pairs = [{ q: 'Who owns approvals?', a: '' }, { q: 'Is SSO needed?', a: 'Yes' }, { q: 'Which format?', a: '' }]) => {
  const b = backlog();
  return { ...b, stories: b.stories.map((s) => (s.code === 'B1-IAM-0001' ? { ...s, clarifications: pairs, notes: 'Existing.' } : s)) };
};
const resolveRow = (over = {}) => finding({
  field: 'Clarifications', action: 'resolve', pair: 1, suggested: 'Approvals are owned by Finance', area: 'Clarification', confidence: 'ready', ...over,
});

test('resolve findings: valid rows pass; pair, labels, groups and free text are checked', () => {
  const b = withPairs();
  assert.deepEqual(validateFindings([resolveRow(), resolveRow({ pair: 'Q2', suggested: 'SSO is needed' }), resolveRow({ pair: '3', suggested: 'CSV' })], b), []);
  assert.match(validateFindings([resolveRow({ pair: undefined })], b)[0], /names the question by its number in "pair"/);
  assert.match(validateFindings([resolveRow({ pair: 4 })], b)[0], /no question 4 \(it has 3\)/);
  assert.match(validateFindings([resolveRow({ pair: 0 })], b)[0], /no question 0/);
  assert.match(validateFindings([resolveRow({ suggested: 'A1: Finance' })], b)[0], /without a "Q<n>:" or "A<n>:" label/);
  assert.match(validateFindings([resolveRow({ group: 'g' })], b)[0], /takes no Group/);
  assert.match(validateFindings([resolveRow({ pair: 1, storyId: 'B1-IAM-0002' })], b)[0], /has no questions/);
  const raw = { ...b, stories: b.stories.map((s) => (s.code === 'B1-IAM-0001' ? { ...s, rawClarifications: 'Ask Sam' } : s)) };
  assert.match(validateFindings([resolveRow()], raw)[0], /free text, so a question cannot be resolved/);
});

test('resolve: fillCurrent stores the question of the pair, the filled and the open one alike', () => {
  const b = withPairs();
  const rows = fillCurrent([resolveRow(), resolveRow({ pair: 2, suggested: 'SSO is needed' })], b);
  assert.deepEqual(rows.map((r) => r.current), ['Who owns approvals?', 'Is SSO needed?']);
  assert.equal('pair' in rows[0], false, 'pair is not part of the stored row');
});

test('resolve: Apply adds the note on a new line and removes the question; the input is not changed', () => {
  const b = withPairs();
  const [row] = fillCurrent([resolveRow()], b);
  assert.equal(suggestionState(row, b.stories).state, 'open');
  const out = applySuggestions(b.stories, [row], b.headers, INITIALS) as Applied;
  const story = out.stories.find((s) => s.code === 'B1-IAM-0001')!;
  assert.equal(story.notes, 'Existing.\nApprovals are owned by Finance');
  assert.deepEqual(story.clarifications.map((p) => p.q), ['Is SSO needed?', 'Which format?']);
  assert.equal(b.stories[0].clarifications.length, 3, 'input is not mutated');
  assert.equal(b.stories[0].notes, 'Existing.');
  assert.equal(suggestionState(row, out.stories).state, 'stale');
  const noNotes = b.stories.map((s) => (s.code === 'B1-IAM-0001' ? { ...s, notes: '' } : s));
  assert.equal((applySuggestions(noNotes, [row], b.headers, INITIALS) as Applied).stories.find((s) => s.code === 'B1-IAM-0001')!.notes, 'Approvals are owned by Finance');
});

test('resolve: rows of one story apply in any order because the pair is found by its text', () => {
  const b = withPairs();
  const rows = fillCurrent([resolveRow(), resolveRow({ pair: 3, suggested: 'CSV only' })], b);
  for (const order of [rows, [...rows].reverse()]) {
    let stories = b.stories;
    for (const row of order) {
      assert.equal(suggestionState(row, stories).state, 'open');
      stories = (applySuggestions(stories, [row], b.headers, INITIALS) as Applied).stories;
    }
    const story = stories.find((s) => s.code === 'B1-IAM-0001')!;
    assert.deepEqual(story.clarifications.map((p) => p.q), ['Is SSO needed?']);
    assert.equal(story.notes.split('\n').length, 3);
  }
});

test('resolve: stale when the question is gone, repeated, or the note is already in Notes; frozen and free text too', () => {
  const b = withPairs();
  const [row] = fillCurrent([resolveRow()], b);
  const set = (patch: Partial<Story>) => b.stories.map((s) => (s.code === 'B1-IAM-0001' ? { ...s, ...patch } : s));
  assert.match((suggestionState(row, set({ clarifications: [] })) as { why: string }).why, /edited or removed/);
  assert.match((suggestionState(row, set({ clarifications: [{ q: 'who OWNS approvals?', a: '' }, { q: 'Who owns approvals?', a: '' }] })) as { why: string }).why, /same text/);
  assert.match((suggestionState(row, set({ notes: 'x\napprovals are owned by finance' })) as { why: string }).why, /Notes already contain/);
  assert.equal(suggestionState(row, set({ rawClarifications: 'Ask Sam' })).state, 'stale');
  assert.equal(suggestionState(row, set({ frozen: true })).state, 'frozen');
  assert.match((applySuggestions(set({ frozen: true }), [row], b.headers, INITIALS) as Refused).error, /frozen/);
});

test('resolve: Accept all applies it, rows round trip through the CSV, and the Clarification section lists it', () => {
  const b = withPairs();
  const rows = fillCurrent([resolveRow({ reason: 'Matters, "a lot"' })], b);
  const back = parseReview(serializeReview(rows)) as Parsed;
  assert.deepEqual(back.rows, rows);
  const result = acceptAll(b.stories, unitsOf(back.rows), b.headers, INITIALS);
  assert.equal(result.applied.length, 1);
  assert.equal(result.stories.find((s) => s.code === 'B1-IAM-0001')!.clarifications.length, 2);
  assert.equal((reviewOverview(back.rows, b.stories)).sections.find((s) => s.area === 'Clarification')!.units.length, 1);
});

test('criterionNumberOf places a replace or remove row on the criterion its Current text names, only', () => {
  const story = backlog().stories.find((s) => s.code === 'B1-IAM-0001')!;
  // the unit is partial on purpose: criterionNumberOf reads only its rows
  const unit = (over: Finding, group = '') => ({ group, rows: [finding({
    field: 'User Acceptance Criteria', suggested: 'AC2: Given d, when e, then x', current: 'AC2: Given d, when e, then f', ...over,
  })] }) as unknown as ReviewUnit;
  assert.equal(criterionNumberOf(unit({}), story), 2);
  assert.equal(criterionNumberOf(unit({ action: 'remove', suggested: 'AC1', current: 'AC1: Given a, when b, then c' }), story), 1);
  assert.equal(criterionNumberOf(unit({ suggested: 'AC9: Given d, when e, then x' }), story), 2, 'a moved criterion is found by its text');
  assert.equal(criterionNumberOf(unit({ current: 'AC2: Given d, when e, then gone' }), story), null);
  assert.equal(criterionNumberOf(unit({ action: 'add', suggested: 'AC4: Given a, when b, then c' }), story), null);
  assert.equal(criterionNumberOf(unit({ field: 'Title', suggested: 'AC2: x' }), story), null);
  assert.equal(criterionNumberOf(unit({}, 'split-1'), story), null);
});

// ---- criteria are tracked by their text, not their position ----

const criteriaCsv = (count: number) => {
  const cells = Array.from({ length: count }, (_, i) => `AC${i + 1}: Given g${i + 1}, when w${i + 1}, then t${i + 1}`).join('\n');
  return 'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,User Acceptance Criteria,Notes\r\n' +
    `B1-DAM-0001,Data Asset Management,Sets,Big,"As a user, I want data, so that I know",5,,"${cells}",\r\n`;
};
const acRow = (action: string, suggested: string) => finding({ storyId: 'B1-DAM-0001', field: 'User Acceptance Criteria', action, suggested });
const givens = (stories: Story[]) => stories.find((s) => s.code === 'B1-DAM-0001')!.criteria.map((c) => c.given);

test('rows on one story can be applied one at a time after a removal', () => {
  const b = load(criteriaCsv(17));
  const rows = fillCurrent([
    acRow('remove', 'AC12'),
    acRow('remove', 'AC15'),
    acRow('replace', 'AC16: Given g16, when w16, then new'),
    acRow('add', 'AC18: Given extra, when w, then t'),
  ], b);
  let stories: Story[] = b.stories;
  for (const row of rows) {
    assert.equal(suggestionState(row, stories).state, 'open', `${row.action} ${row.suggested} stays current`);
    const out = applySuggestions(stories, [row], b.headers, INITIALS) as Applied;
    assert.equal(out.error, undefined);
    stories = out.stories;
  }
  const left = givens(stories);
  assert.equal(left.length, 16);
  assert.ok(!left.includes('g12') && !left.includes('g15'));
  assert.equal(stories.find((s) => s.code === 'B1-DAM-0001')!.criteria[left.indexOf('g16')]!.then, 'new');
  assert.equal(left.at(-1), 'extra');
});

test('rows applied in any order give the same story', () => {
  const b = load(criteriaCsv(17));
  const rows = fillCurrent([acRow('remove', 'AC12'), acRow('remove', 'AC15'), acRow('replace', 'AC16: Given g16, when w16, then new')], b);
  const run = (order: number[]) => order.reduce((stories: Story[], i: number) => (applySuggestions(stories, [rows[i]], b.headers, INITIALS) as Applied).stories, b.stories);
  assert.deepEqual(givens(run([0, 1, 2])), givens(run([2, 1, 0])));
  assert.deepEqual(givens(run([1, 0, 2])), givens(run([0, 2, 1])));
});

test('a criterion deleted by hand moves the rows of the others instead of staling them', () => {
  const b = load(criteriaCsv(5));
  const rows = fillCurrent([acRow('replace', 'AC5: Given g5, when w5, then new'), acRow('remove', 'AC4')], b);
  const handDeleted = b.stories.map((s) => ({ ...s, criteria: s.criteria.filter((_, i) => i !== 1) }));
  assert.equal(suggestionState(rows[0], handDeleted).state, 'open');
  assert.equal(suggestionState(rows[1], handDeleted).state, 'open');
  const out = applySuggestions(handDeleted, [rows[1]], b.headers, INITIALS) as Applied;
  assert.deepEqual(givens(out.stories), ['g1', 'g3', 'g5']);
});

test('a criterion edited by hand, or whose text appears twice away from its slot, is stale', () => {
  const b = load(criteriaCsv(4));
  const [row] = fillCurrent([acRow('remove', 'AC3')], b);
  const edit = (fn: (c: Criterion[]) => Criterion[]) => b.stories.map((s) => ({ ...s, criteria: fn(s.criteria) }));

  const edited = edit((c) => c.map((x, i) => (i === 2 ? { ...x, then: 'changed' } : x)));
  assert.match((suggestionState(row, edited) as { why: string }).why, /edited or removed/);

  const twice = edit((c) => [c[2], { ...c[2] }, c[0], c[1]]); // slot 3 now holds g1, g3 sits at slots 1 and 2
  const dup = suggestionState(row, twice);
  assert.equal(dup.state, 'stale');
  assert.match(dup.why, /2 criteria/);

  const nameSlot = edit((c) => [c[0], c[1], { ...c[2] }, { ...c[2] }]); // the named slot is one of the two matches
  assert.equal(suggestionState(row, nameSlot).state, 'open');
});

test('displayRow shows the number a criterion has now, not the one the review saw; the stored row is untouched', () => {
  const b = load(criteriaCsv(17));
  const rows = fillCurrent([
    acRow('remove', 'AC12'), acRow('remove', 'AC15'), acRow('replace', 'AC16: Given g16, when w16, then new'), acRow('add', 'AC18: Given x, when y, then z'),
  ], b);
  const after = (applySuggestions(b.stories, [rows[0]], b.headers, INITIALS) as Applied).stories; // AC12 gone: g15 is AC14, g16 is AC15, 16 criteria
  const [, rm, rep, add] = rows.map((r) => displayRow(r, after));
  assert.equal(rm.suggested, 'AC14');
  assert.equal(rm.current, 'AC14: Given g15, when w15, then t15');
  assert.equal(rep.suggested, 'AC15: Given g16, when w16, then new');
  assert.equal(rep.current, 'AC15: Given g16, when w16, then t16');
  assert.equal(add.suggested, 'AC17: Given x, when y, then z', 'an add is labelled with the number it will get');
  assert.equal(rows[1].suggested, 'AC15', 'the stored row keeps its label');
  // finding() is a loose record; the row is complete enough for displayRow
  assert.deepEqual(displayRow(finding() as unknown as ReviewRow, after), finding(), 'other rows are returned as they are');
  const gone = displayRow({ ...rows[1], current: 'AC15: Given nope, when w, then t' }, after);
  assert.equal(gone.suggested, 'AC15', 'a row that matches no criterion is left as written');
});

// ---- acceptAll ----

const open = (over: Partial<ReviewRow> = {}) => ({ ...finding(), current: 'Login', status: 'open', ...over }) as unknown as ReviewRow; // finding() is a loose record: the rest of the row is what the case sets
const unitsFor = (rows: ReviewRow[]) => unitsOf(rows);

test('acceptAll applies every eligible unit in order', () => {
  const b = backlog();
  const rows = [open(), open({ storyId: 'B1-IAM-0002', suggested: 'Sign out', current: 'Logout' })];
  const r = acceptAll(b.stories, unitsFor(rows), b.headers, INITIALS);
  assert.equal(r.applied.length, 2);
  assert.equal(r.skipped.length, 0);
  assert.equal(r.stories.find((s) => s.code === 'B1-IAM-0001')!.title, 'Log in with a password');
  assert.equal(r.stories.find((s) => s.code === 'B1-IAM-0002')!.title, 'Sign out');
});

test('acceptAll skips a confirm default and leaves it untouched', () => {
  const b = backlog();
  const rows = [open({ confidence: 'confirm' })];
  const r = acceptAll(b.stories, unitsFor(rows), b.headers, INITIALS);
  assert.equal(r.applied.length, 0);
  assert.deepEqual(r.skipped.map((s) => s.reason), ['check']);
  assert.equal(r.stories, b.stories);
});

test('acceptAll skips a unit of a frozen story', () => {
  const b = backlog();
  const stories = b.stories.map((s) => (s.code === 'B1-IAM-0001' ? { ...s, frozen: true } : s));
  const r = acceptAll(stories, unitsFor([open()]), b.headers, INITIALS);
  assert.deepEqual(r.skipped.map((s) => s.reason), ['frozen']);
  assert.equal(r.applied.length, 0);
});

test('acceptAll skips a unit made stale by an earlier one and still applies the next', () => {
  const b = backlog();
  const rows = [
    open({ suggested: 'First' }),
    open({ suggested: 'Second' }), // expects the old title, gone after the first
    open({ storyId: 'B1-IAM-0002', suggested: 'Sign out', current: 'Logout' }),
  ];
  const r = acceptAll(b.stories, unitsFor(rows), b.headers, INITIALS);
  assert.equal(r.applied.length, 2);
  assert.deepEqual(r.skipped.map((s) => s.reason), ['failed']);
  assert.equal(r.stories.find((s) => s.code === 'B1-IAM-0001')!.title, 'First');
});

test('acceptAll with nothing eligible returns the stories unchanged', () => {
  const b = backlog();
  const r = acceptAll(b.stories, [], b.headers, INITIALS);
  assert.equal(r.stories, b.stories);
  assert.deepEqual(r.applied, []);
});

test('acceptAll skips a unit whose apply is refused (dependency cycle) and applies the rest', () => {
  const b = backlog();
  const rows = [
    open({ field: 'Depends On', action: 'add', current: '', suggested: 'B1-IAM-0002' }), // B1-IAM-0002 already depends on B1-IAM-0001
    open({ storyId: 'B1-IAM-0002', suggested: 'Sign out', current: 'Logout' }),
  ];
  const r = acceptAll(b.stories, unitsFor(rows), b.headers, INITIALS);
  assert.deepEqual(r.skipped.map((s) => s.reason), ['failed']);
  assert.equal(r.applied.length, 1);
});

test('acceptAll counts a split group as one unit; groups are always confirm defaults, so it is skipped as a check', () => {
  const b = backlog();
  const group = [
    open({ storyId: 'B1-IAM-0003', field: 'Title', current: 'SSO Login', suggested: 'SSO sign-in', confidence: 'confirm', group: 'split-3' }),
    open({ storyId: 'NEW-1', field: 'Title', action: 'add-story', current: '', suggested: 'SSO sign-out', confidence: 'confirm', group: 'split-3' }),
  ];
  const r = acceptAll(b.stories, unitsFor(group), b.headers, INITIALS);
  assert.equal(r.skipped.length, 1);
  assert.equal(r.skipped[0].reason, 'check');
  assert.equal(r.skipped[0].unit.rows.length, 2);
});

test('acceptSummaryText says how many were applied and why the rest stayed open', () => {
  assert.equal(acceptSummaryText(3, []), 'Applied 3.');
  const skipped: { reason: SkipReason }[] = [{ reason: 'check' }, { reason: 'frozen' }, { reason: 'check' }];
  assert.equal(acceptSummaryText(0, skipped), 'Applied 0. Left 3 open (1 frozen story, 2 needs a check).');
});

test('Consistency is an allowed Area, and an unknown Area names the five allowed ones', () => {
  assert.deepEqual(validateFindings([finding({ area: 'Consistency' })], backlog()), []);
  const errors = validateFindings([finding({ area: 'Cohesion' })], backlog());
  assert.equal(errors.length, 1);
  assert.match(errors[0], /Area "Cohesion" is not one of Hierarchy, INVEST, Acceptance criteria, Clarification, Consistency/);
});

test('overview puts Consistency rows in their own section after the others', () => {
  const b = backlog();
  const rows = fillCurrent([
    finding({ storyId: 'B1-IAM-0002', field: 'Title', suggested: 'Log out', area: 'Consistency' }),
    finding({ storyId: 'B1-IAM-0001', field: 'Feature', suggested: 'Sign in', area: 'Hierarchy' }),
  ], b);
  const o = reviewOverview(rows, b.stories);
  assert.equal(o.sections.at(-1)!.area, 'Consistency');
  assert.deepEqual(o.sections.map((s) => s.units.length), [1, 0, 0, 0, 1]);
  assert.equal(o.openCount, 2);
});

test('a review file without Consistency rows loads as before', () => {
  const text = serializeReview(fillCurrent([finding({ area: 'INVEST' })], backlog()));
  const back = parseReview(text) as Parsed;
  assert.equal(back.ok, true);
  assert.equal((reviewOverview(back.rows, backlog().stories)).sections.find((s) => s.area === 'Consistency')!.units.length, 0);
});

test('moveReviewRows: the open suggestions of the moved stories move, the rest stay, IDs are kept', () => {
  const b = backlog();
  const rows = rowsFor([finding(), finding({ suggested: 'Second' }), finding({ storyId: 'B1-IAM-0002', field: 'Title', suggested: 'X' })], b);
  const out = moveReviewRows(rows, [], ['B1-IAM-0001']);
  assert.equal(out.moved, 2);
  assert.deepEqual(out.indexes, [0, 1]);
  assert.deepEqual(out.source, [rows[2]]);
  assert.deepEqual(out.target, [rows[0], rows[1]]);
  assert.equal(out.target[0].storyId, 'B1-IAM-0001');
});

test('moveReviewRows: a split group moves whole, with every row of its unit', () => {
  const b = backlog();
  const rows = rowsFor([
    finding({ group: 'g1', confidence: 'confirm' }),
    finding({ storyId: 'B1-IAM-0002', field: 'Title', suggested: 'X' }),
    finding({ storyId: 'NEW-1', field: 'Title', action: 'add-story', suggested: 'Part', group: 'g1', confidence: 'confirm' }),
  ], b);
  const out = moveReviewRows(rows, [], ['B1-IAM-0001']);
  assert.equal(out.moved, 2);
  assert.deepEqual(out.indexes, [0, 2]);
  assert.deepEqual(out.source, [rows[1]]);
  assert.deepEqual(out.target.map((r) => r.group), ['g1', 'g1']);
});

test('moveReviewRows: a group name the target already uses becomes the first free <name>-<n>', () => {
  const b = backlog();
  const rows = rowsFor([finding({ group: 'g1', confidence: 'confirm' })], b);
  const targetRow = { ...rows[0], storyId: 'T1-X-0001', group: 'g1' };
  const taken = { ...rows[0], storyId: 'T1-X-0002', group: 'g1-2', status: 'applied' as const };
  const out = moveReviewRows(rows, [targetRow, taken], ['B1-IAM-0001']);
  assert.equal(out.target.at(-1)!.group, 'g1-3');
  assert.deepEqual(out.target.slice(0, 2), [targetRow, taken]);
  assert.equal(moveReviewRows(rows, [{ ...targetRow, group: 'other' }], ['B1-IAM-0001']).target.at(-1)!.group, 'g1');
});

test('moveReviewRows: applied and dismissed rows stay in the source', () => {
  const b = backlog();
  const rows = rowsFor([finding(), finding({ suggested: 'Second' }), finding({ suggested: 'Third' })], b);
  rows[0].status = 'applied';
  rows[1].status = 'dismissed';
  const out = moveReviewRows(rows, [], ['B1-IAM-0001']);
  assert.equal(out.moved, 1);
  assert.deepEqual(out.source.map((r) => r.status), ['applied', 'dismissed']);
  assert.equal(out.target[0].suggested, 'Third');
});

test('moveReviewRows: an empty target gets the moved rows alone, and nothing moves for a story with no open rows', () => {
  const b = backlog();
  const rows = rowsFor([finding()], b);
  assert.deepEqual(moveReviewRows(rows, [], ['B1-IAM-0001']).target, rows);
  const none = moveReviewRows(rows, [], ['B1-IAM-0003']);
  assert.equal(none.moved, 0);
  assert.deepEqual(none.source, rows);
  assert.deepEqual(none.target, []);
  assert.deepEqual(moveReviewRows([], [], ['B1-IAM-0001']), { source: [], target: [], moved: 0, indexes: [] });
});

// ---------- whole-story rows and other backlogs (move, delete, Backlog, Depends On across backlogs) ----------

// The data folder as the writer sees it from `core` (the reviewed backlog): one other backlog, `payments`.
const PAYMENTS_CSV =
  'ID,Epic,Feature,Title,User Story,Sprint points,Depends On,User Acceptance Criteria,Notes\r\n' +
  'B2-P-0001,Payments,Cards,Pay by card,"As a user, I want to pay by card, so that I can buy",5,,,\r\n' +
  'B2-B-0001,Billing,Invoices,Send invoice,"As a user, I want an invoice, so that I can book it",3,,,\r\n';
const payments = () => loadBacklog(PAYMENTS_CSV, { initials: 'B2' });
const folder = (): DataFolder => ({ backlog: 'core', others: [{ name: 'payments', stories: payments().stories }] });

const move = (over: Finding = {}): Finding => finding({
  storyId: 'B1-IAM-0003', field: 'Backlog', action: 'move', suggested: 'payments', confidence: 'confirm', area: 'Hierarchy', ...over,
});
const remove = (over: Finding = {}): Finding => finding({
  storyId: 'B1-IAM-0001', field: 'Story', action: 'delete', suggested: '', confidence: 'confirm', ...over,
});
const withFolder = { dataFolder: folder() };

test('Move written: the row holds the reviewed backlog in Current and stays confirm', () => {
  const b = backlog();
  assert.deepEqual(validateFindings([move()], b, withFolder), []);
  const [row] = fillCurrent([move()], b, withFolder.dataFolder);
  assert.equal(row.current, 'core');
  assert.equal(row.suggested, 'payments');
  assert.equal(row.confidence, 'confirm');
  assert.equal(row.status, 'open');
  assert.equal(row.group, '');
});

test('Unknown move target: a backlog the data folder lacks, or the reviewed backlog itself, is rejected naming it', () => {
  const b = backlog();
  const unknown = validateFindings([move({ suggested: 'billing' })], b, withFolder);
  assert.equal(unknown.length, 1);
  assert.match(unknown[0], /billing is not a backlog of the data folder/);
  const same = validateFindings([move({ suggested: 'core' })], b, withFolder);
  assert.equal(same.length, 1);
  assert.match(same[0], /core is the reviewed backlog/);
  assert.ok(validateFindings([move()], b).some((e) => e.includes('payments cannot be checked'))); // no data folder: the target cannot be trusted
});

test('A moved story takes no other suggestion in the same review', () => {
  const b = backlog();
  const errors = validateFindings([move(), finding({ storyId: 'B1-IAM-0003', field: 'Title', suggested: 'SSO sign-in' })], b, withFolder);
  assert.ok(errors.some((e) => /moved story takes no other suggestion in the same review/.test(e)), errors.join('|'));
  assert.deepEqual(validateFindings([move(), finding({ storyId: 'B1-IAM-0001' })], b, withFolder), []); // another story is free
});

test('Move fits only the Backlog field, is always confirm and takes no Group', () => {
  const b = backlog();
  assert.ok(validateFindings([move({ field: 'Epic' })], b, withFolder).some((e) => e.includes('move fits only Backlog')));
  assert.ok(validateFindings([move({ confidence: 'ready' })], b, withFolder).some((e) => e.includes('move is always confirm')));
  assert.ok(validateFindings([move({ group: 'g' })], b, withFolder).some((e) => e.includes('takes no Group')));
  assert.ok(validateFindings([move({ suggested: '' })], b, withFolder).some((e) => e.includes('Suggested is empty')));
});

test('Delete written: Current is the story Title and Suggested stays empty', () => {
  const b = backlog();
  assert.deepEqual(validateFindings([remove()], b, withFolder), []);
  assert.deepEqual(validateFindings([remove()], b), []); // a delete needs no data folder
  const [row] = fillCurrent([{ ...remove(), current: 'LIES' }], b);
  assert.equal(row.current, 'Login');
  assert.equal(row.suggested, '');
  assert.equal(row.confidence, 'confirm');
});

test('Delete must be confirmed, with an empty Suggested, no Group and no other suggestion', () => {
  const b = backlog();
  assert.ok(validateFindings([remove({ confidence: 'ready' })], b).some((e) => e.includes('delete is always confirm')));
  assert.ok(validateFindings([remove({ suggested: 'x' })], b).some((e) => e.includes('empty Suggested')));
  assert.ok(validateFindings([remove({ group: 'g' })], b).some((e) => e.includes('takes no Group')));
  assert.ok(validateFindings([remove({ field: 'Title' })], b).some((e) => e.includes('delete fits only Story')));
  const both = validateFindings([remove(), finding()], b); // finding() is a Title replace on the same story
  assert.ok(both.some((e) => e.includes('deleted story takes no other suggestion')), both.join('|'));
  assert.ok(validateFindings([remove(), move({ storyId: 'B1-IAM-0001' })], b, withFolder).length >= 2); // a story is moved or deleted, not both
});

test('Move and delete of a frozen story are rejected naming the story', () => {
  const frozen = frozenBacklog();
  for (const f of [move({ storyId: 'B1-IAM-0002' }), remove({ storyId: 'B1-IAM-0002' })]) {
    const errors = validateFindings([f], frozen, withFolder);
    assert.ok(errors.some((e) => e.includes('B1-IAM-0002 is frozen')), errors.join('|'));
  }
});

test('Frozen after the review: a move or a delete row shows as frozen and is never applied', () => {
  const b = backlog();
  const rows = rowsFor([move({ storyId: 'B1-IAM-0002' }), remove({ storyId: 'B1-IAM-0003' })], b);
  const frozen = b.stories.map((s) => ({ ...s, frozen: s.code === 'B1-IAM-0002' || s.code === 'B1-IAM-0003' }));
  assert.deepEqual(suggestionState(rows[0], frozen), { state: 'frozen' });
  assert.deepEqual(suggestionState(rows[1], frozen), { state: 'frozen' });
  assert.equal(unitState(unitsOf(rows)[0], frozen).state, 'frozen');
  assert.ok((applySuggestions(frozen, rows, b.headers, INITIALS) as Refused).error);
});

test('A split group may create a new story in another backlog: one Backlog row per new story, naming another backlog', () => {
  const b = backlog();
  const group = (extra: Finding[] = []) => [
    finding({ storyId: 'B1-IAM-0003', field: 'Title', suggested: 'SSO sign-in', confidence: 'confirm', group: 'split-3' }),
    finding({ storyId: 'NEW-1', field: 'Title', action: 'add-story', suggested: 'Send invoice by SSO', confidence: 'confirm', group: 'split-3' }),
    finding({ storyId: 'NEW-1', field: 'Backlog', action: 'add-story', suggested: 'payments', confidence: 'confirm', group: 'split-3' }),
    ...extra,
  ];
  assert.deepEqual(validateFindings(group(), b, withFolder), []);
  const second = finding({ storyId: 'NEW-1', field: 'Backlog', action: 'add-story', suggested: 'payments', confidence: 'confirm', group: 'split-3' });
  assert.ok(validateFindings(group([second]), b, withFolder).some((e) => e.includes('more than one Backlog row')));
  const unknown = group().map((r) => (r.field === 'Backlog' ? { ...r, suggested: 'billing' } : r));
  assert.ok(validateFindings(unknown, b, withFolder).some((e) => e.includes('billing is not a backlog of the data folder')));
  const reviewed = group().map((r) => (r.field === 'Backlog' ? { ...r, suggested: 'core' } : r));
  assert.ok(validateFindings(reviewed, b, withFolder).some((e) => e.includes('core is the reviewed backlog')));
  assert.ok(validateFindings(group(), b).some((e) => e.includes('cannot be checked'))); // without the data folder
  const [back] = fillCurrent(group(), b).filter((r) => r.field === 'Backlog');
  assert.equal(back.current, '');
  assert.equal(back.suggested, 'payments');
});

test('Depends On a story of another backlog: accepted with the data folder, still rejected for a story no backlog holds', () => {
  const b = backlog();
  const dep = (over: Finding = {}) => finding({ storyId: 'B1-IAM-0003', field: 'Depends On', action: 'add', suggested: 'B2-P-0001', ...over });
  assert.deepEqual(validateFindings([dep()], b, withFolder), []);
  assert.deepEqual(validateFindings([dep({ storyTitle: 'SSO Login', targetTitle: 'Pay by card' })], b, { ...withFolder, requireTitles: true }), []);
  assert.ok(validateFindings([dep()], b).length); // without the data folder nothing changes: not a story of this backlog
  const none = validateFindings([dep({ suggested: 'B9-ZZZ-0001' })], b, withFolder);
  assert.ok(none.some((e) => e.includes('B9-ZZZ-0001')), none.join('|'));
  const title = validateFindings([dep({ targetTitle: 'Something else' })], b, withFolder);
  assert.ok(title.some((e) => e.includes('B2-P-0001 is now "Pay by card"') && e.includes('not "Something else"')), title.join('|'));
  assert.ok(validateFindings([dep()], b, { ...withFolder, requireTitles: true }).some((e) => e.includes('needs the story\'s current Title')));
});

test('a Depends On remove names a story of another backlog by its Title only when the data folder holds it', () => {
  const linked = loadBacklog(CSV.replace('SSO Login,"As a user, I want SSO, so that no credentials",55,,,', 'SSO Login,"As a user, I want SSO, so that no credentials",55,B2-P-0001,,'), { initials: INITIALS });
  const rm = finding({ storyId: 'B1-IAM-0003', field: 'Depends On', action: 'remove', suggested: 'B2-P-0001', targetTitle: 'Wrong' });
  assert.deepEqual(validateFindings([rm], linked), []);
  assert.ok(validateFindings([rm], linked, withFolder).some((e) => e.includes('B2-P-0001 is now "Pay by card"')));
});

test('a file with a move row and a delete row round-trips and loads as two suggestions, each with its own unit', () => {
  const b = backlog();
  const rows = rowsFor([move(), remove()], b);
  rows[0].current = 'core';
  const back = parseReview(serializeReview(rows)) as Parsed;
  assert.equal(back.skipped, 0);
  assert.deepEqual(back.rows, rows);
  const units = unitsOf(back.rows);
  assert.equal(units.length, 2);
  assert.deepEqual(back.rows.map((r) => [r.field, r.action]), [['Backlog', 'move'], ['Story', 'delete']]);
  assert.deepEqual(suggestionState(back.rows[0], b.stories, ['core', 'payments']), { state: 'open' });
  assert.deepEqual(suggestionState(back.rows[1], b.stories), { state: 'open' });
});

test('Target gone: a move is stale when its backlog is not listed or its story is gone; without a list the target is not checked', () => {
  const b = backlog();
  const [row] = rowsFor([move()], b).map((r) => ({ ...r, current: 'core' }));
  assert.equal(suggestionState(row, b.stories).state, 'open');
  assert.equal(suggestionState(row, b.stories, ['core', 'payments']).state, 'open');
  const gone = suggestionState(row, b.stories, ['core', 'payments-2']);
  assert.equal(gone.state, 'stale');
  assert.match('why' in gone ? gone.why : '', /payments/);
  assert.equal(suggestionState(row, b.stories.filter((s) => s.code !== 'B1-IAM-0003'), ['payments']).state, 'stale');
  assert.equal(unitState(unitsOf([row])[0], b.stories, ['payments-2']).state, 'stale');
  const overview = reviewOverview([row], b.stories, ['payments-2']);
  assert.equal(overview.outOfDate.length, 1);
  assert.equal(reviewOverview([row], b.stories, ['payments']).openCount, 1);
  assert.equal(openCounts([row], b.stories, ['payments-2']).size, 0);
});

test('a delete is stale when its story is gone', () => {
  const b = backlog();
  const [row] = rowsFor([remove()], b);
  assert.equal(suggestionState(row, b.stories.filter((s) => s.code !== 'B1-IAM-0001')).state, 'stale');
});

test('applySuggestions refuses a move, a delete and a split with a Backlog row, naming the action', () => {
  const b = backlog();
  const [mv, del] = rowsFor([move(), remove()], b);
  assert.match((applySuggestions(b.stories, [mv], b.headers, INITIALS) as Refused).error, /move/);
  assert.match((applySuggestions(b.stories, [del], b.headers, INITIALS) as Refused).error, /delete/);
  const split = rowsFor([
    finding({ storyId: 'B1-IAM-0003', field: 'Title', suggested: 'SSO sign-in', confidence: 'confirm', group: 'g' }),
    finding({ storyId: 'NEW-1', field: 'Title', action: 'add-story', suggested: 'Elsewhere', confidence: 'confirm', group: 'g' }),
    finding({ storyId: 'NEW-1', field: 'Backlog', action: 'add-story', suggested: 'payments', confidence: 'confirm', group: 'g' }),
  ], b);
  assert.match((applySuggestions(b.stories, split, b.headers, INITIALS) as Refused).error, /another backlog/);
});

test('Accept all leaves a move, a delete and a split into another backlog open, as needs a check', () => {
  const b = backlog();
  const rows = rowsFor([move(), remove(), finding({ storyId: 'B1-IAM-0002', suggested: 'Sign out' })], b);
  // Even a row written as `ready` is left alone: this module never moves or deletes.
  const loose = rows.map((r) => (r.action === 'move' || r.action === 'delete' ? { ...r, confidence: 'ready' as const } : r));
  const r = acceptAll(b.stories, unitsOf(loose), b.headers, INITIALS);
  assert.equal(r.applied.length, 1);
  assert.deepEqual(r.skipped.map((s) => s.reason), ['check', 'check']);
  assert.equal(r.stories.length, 3);
  assert.ok(r.stories.some((s) => s.code === 'B1-IAM-0001'));
  assert.ok(r.stories.some((s) => s.code === 'B1-IAM-0003'));
});

test('displayRow reads a move as "Move to <backlog>" and a delete as "Delete story", leaving the stored row alone', () => {
  const b = backlog();
  const [mv, del] = rowsFor([move(), remove()], b);
  assert.equal(displayRow(mv, b.stories).suggested, 'Move to payments');
  assert.equal(displayRow(del, b.stories).suggested, 'Delete story');
  assert.equal(displayRow(del, b.stories).current, 'Login');
  assert.equal(mv.suggested, 'payments');
  assert.equal(del.suggested, '');
});
