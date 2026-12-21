import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv } from '#shared/backlog/csv.ts';
import {
  loadBacklog, serializeBacklog, newStory, newBacklogText, shouldSplit, storyIssues, storyLabel, COLUMNS,
  groupByEpic, displayOrder, applyBulk,
} from '#shared/backlog/model.ts';
import { idChanges } from '#shared/backlog/ids.ts';

const load = (text: string, options: { placeholderIds?: boolean } = {}) => loadBacklog(text, { initials: 'B1', ...options });

const SAMPLE =
  '﻿Jira Key,Title,Sprint points,Epic,User Story,Feature,User Acceptance Criteria,Notes\r\n' +
  'ABC-1,Export,4,Reporting,As a lead I want export so that share,Files,"AC1: Given a, when I b, then c\nAC2: Given d, when I e, then f","line1\nline2"\r\n' +
  'ABC-2,Import,100,Reporting,Free text story,Files,,\r\n';

test('loads by header name in any order, keeps extras and odd values', () => {
  const b = load(SAMPLE);
  assert.equal(b.hasBom, true);
  assert.equal(b.stories.length, 2);
  const s = b.stories[0];
  assert.equal(s.epic, 'Reporting');
  assert.equal(s.title, 'Export');
  assert.equal(s.feature, 'Files');
  assert.equal(s.iWant, 'export');
  assert.equal(s.criteria.length, 2);
  assert.equal(s.points, '4');
  assert.equal(s.notes, 'line1\nline2');
  const bad = b.stories[1];
  assert.equal(bad.rawUserStory, 'Free text story');
  assert.equal(shouldSplit(bad), true);
  assert.equal(shouldSplit(s), false);
});

test('save keeps extra column, malformed cell, and odd points unchanged', () => {
  const b = load(SAMPLE);
  b.stories[0].epic = 'Reporting v2';
  const rows = parseCsv(serializeBacklog(b));
  assert.deepEqual(rows[0], b.headers);
  const jira = rows[0].indexOf('Jira Key');
  const us = rows[0].indexOf('User Story');
  const pts = rows[0].indexOf('Sprint points');
  assert.equal(rows[1][jira], 'ABC-1');
  assert.equal(rows[2][jira], 'ABC-2');
  assert.equal(rows[2][us], 'Free text story');
  assert.equal(rows[1][pts], '4');
  assert.equal(rows[1][rows[0].indexOf('Epic')], 'Reporting v2');
  // missing commas are normalised on save
  assert.equal(rows[1][us], 'As a lead, I want export, so that share');
});

test('new story round-trips through a header-only file', () => {
  const b = load(newBacklogText());
  assert.deepEqual(b.headers, COLUMNS);
  assert.equal(b.stories.length, 0);
  const s = newStory(b.headers);
  Object.assign(s, { asA: 'lead', iWant: 'x', soThat: 'y', points: '5', notes: 'a\nb' });
  s.criteria = [{ given: 'g', when: 'w', then: 't' }];
  b.stories.push(s);
  const again = load(serializeBacklog(b));
  assert.equal(again.stories[0].asA, 'lead');
  assert.equal(again.stories[0].points, '5');
  assert.equal(again.stories[0].notes, 'a\nb');
  assert.deepEqual(again.stories[0].criteria, s.criteria);
});

test('missing recognised columns are appended', () => {
  const b = load('Epic\r\nE1\r\n');
  assert.deepEqual(b.headers, ['Epic', ...COLUMNS.filter((c) => c !== 'Epic')]);
  assert.equal(b.stories[0].epic, 'E1');
});

const complete = () => {
  const s = newStory(COLUMNS);
  Object.assign(s, {
    epic: 'E', feature: 'F', title: 'T', asA: 'a user', iWant: 'b', soThat: 'c', points: '5',
  });
  s.criteria = [{ given: 'g', when: 'w', then: 't' }];
  return s;
};

test('complete story has no issues', () => {
  assert.deepEqual(storyIssues(complete()), { errors: [], warnings: [] });
});

test('blank feature is an error', () => {
  const s = complete();
  s.feature = '  ';
  const { errors } = storyIssues(s);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /Feature/);
});

test('blank title is an error', () => {
  const s = complete();
  s.title = '';
  const { errors } = storyIssues(s);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /Title/);
});

test('an old Capability column is kept as an unknown column and not copied into Feature or Title', () => {
  const b = load('Epic,Capability\r\nE,Authentication\r\n');
  const s = b.stories[0];
  assert.equal(s.feature, ''); // headers are matched by name, so nothing is translated
  assert.equal(s.title, '');
  const rows = parseCsv(serializeBacklog(b));
  assert.equal(rows[1][rows[0].indexOf('Capability')], 'Authentication');
  assert.equal(rows[1][rows[0].indexOf('Feature')], '');
  assert.equal(rows[1][rows[0].indexOf('Title')], '');
});

test('a file without a Title column gets one on save', () => {
  const b = load('Epic,Feature\r\nE,F\r\n');
  const rows = parseCsv(serializeBacklog(b));
  assert.ok(rows[0].includes('Title'));
  assert.equal(rows[1][rows[0].indexOf('Feature')], 'F');
});

test('half-filled criterion is an error; no criterion is an error', () => {
  const s = complete();
  s.criteria = [{ given: 'g', when: 'w', then: '' }];
  assert.match(storyIssues(s).errors[0], /Acceptance criteria/);
  s.criteria = [];
  assert.match(storyIssues(s).errors[0], /Acceptance criteria/);
});

test('missing points is a warning only', () => {
  const s = complete();
  s.points = '';
  const r = storyIssues(s);
  assert.equal(r.errors.length, 0);
  assert.deepEqual(r.warnings, ['Sprint points are missing']);
});

test('a story with points and no priority field has no warning', () => {
  assert.deepEqual(storyIssues(complete()).warnings, []);
});

test('an old Priority column is dropped on load, marks the file changed, and is not written back', () => {
  const text =
    'ID,Epic,Feature,Title,User Story,Sprint points,Priority,Depends On,User Acceptance Criteria,Notes,Frozen,Clarifications\r\n' +
    ',E,F,T,As a lead I want x so that y,3,High,,AC1: Given a when b then c,n,,\r\n';
  const b = load(text);
  assert.equal(b.changed, true);
  assert.equal('priority' in b.stories[0], false);
  assert.equal(b.headers.includes('Priority'), false);
  const out = serializeBacklog(b);
  const rows = parseCsv(out);
  assert.deepEqual(rows[0], COLUMNS);
  assert.equal(rows[1][rows[0].indexOf('Sprint points')], '3');
  assert.equal(rows[1][rows[0].indexOf('Notes')], 'n');
  assert.equal(rows[1].includes('High'), false);
  const again = load(out);
  assert.equal(again.changed, false);
  assert.equal(serializeBacklog(again), out);
});

test('Locked and Priority columns are both dropped in one load', () => {
  const b = load('Epic,Locked,Priority,Title\r\nE,Yes,High,T\r\n');
  assert.equal(b.changed, true);
  assert.deepEqual(b.headers.slice(0, 2), ['Epic', 'Title']);
  assert.equal(b.headers.some((h) => ['locked', 'priority'].includes(h.toLowerCase())), false);
  assert.equal(b.stories[0].title, 'T');
});

test('red and split together', () => {
  const s = complete();
  s.epic = '';
  s.points = '21';
  const r = storyIssues(s);
  assert.equal(r.errors.length, 1);
  assert.match(r.warnings[0], /splitting/);
});

test('raw text cells count as present', () => {
  const s = complete();
  Object.assign(s, { asA: '', iWant: '', soThat: '', rawUserStory: 'free text', rawCriteria: 'free', criteria: [] });
  assert.equal(storyIssues(s).errors.length, 0);
});

test('storyLabel', () => {
  const s = newStory(COLUMNS);
  assert.equal(storyLabel(s), 'New story');
  s.feature = 'Authentication';
  assert.equal(storyLabel(s), 'New story');
  s.title = '  Local Login ';
  assert.equal(storyLabel(s), 'Local Login');
});

test('loaded story with empty criteria cell shows one blank criterion and saves an empty cell', () => {
  const text = COLUMNS.join(',') + String.fromCharCode(13,10) + 'B1-E-0001,E,C,F,,,,,,,,' + String.fromCharCode(13,10) + '';
  const b = load(text);
  assert.equal(b.changed, false);
  assert.deepEqual(b.stories[0].criteria, [{ given: '', when: '', then: '' }]);
  assert.equal(serializeBacklog(b), text);
});

const withEpic = (epic: string, id: number) => Object.assign(newStory(COLUMNS), { epic, id });

test('groupByEpic and displayOrder group by first occurrence without reordering the input', () => {
  const stories = [withEpic('Billing', 1), withEpic('Onboarding', 2), withEpic('Billing', 3), withEpic('  ', 4), withEpic('', 5)];
  const groups = groupByEpic(stories);
  assert.deepEqual(groups.map((g) => [g.label, g.stories.map((s) => s.id)]), [
    ['Billing', [1, 3]], ['Onboarding', [2]], ['(No epic)', [4, 5]],
  ]);
  assert.deepEqual(displayOrder(stories).map((s) => s.id), [1, 3, 2, 4, 5]);
  assert.deepEqual(stories.map((s) => s.id), [1, 2, 3, 4, 5]);
});

test('groupByEpic splits each epic by feature and displayOrder follows epic then feature', () => {
  const s = (id: number, epic: string, feature: string) => Object.assign(withEpic(epic, id), { feature });
  const stories = [s(1, 'Billing', 'Invoices'), s(2, 'Billing', 'Refunds'), s(3, 'Billing', 'Invoices'), s(4, 'Billing', ' '), s(5, 'Onboarding', '')];
  const groups = groupByEpic(stories);
  assert.deepEqual(groups.map((g) => [g.label, g.features.map((f) => [f.label, f.stories.map((x) => x.id)])]), [
    ['Billing', [['Invoices', [1, 3]], ['Refunds', [2]], ['(No feature)', [4]]]],
    ['Onboarding', [['(No feature)', [5]]]],
  ]);
  assert.deepEqual(groups[0].stories.map((x) => x.id), [1, 2, 3, 4]);
  assert.deepEqual(displayOrder(stories).map((x) => x.id), [1, 3, 2, 4, 5]);
  assert.deepEqual(stories.map((x) => x.id), [1, 2, 3, 4, 5]);
});

test('applyBulk sets only the chosen fields on the selected stories', () => {
  const stories = [1, 2, 3].map((id) => Object.assign(newStory(COLUMNS), { id, epic: 'E', feature: 'C' }));
  assert.deepEqual(applyBulk(stories, new Set([1, 3]), { epic: ' ', feature: 'New' }), { changed: 2, skipped: 0 });
  assert.deepEqual(stories.map((s) => [s.epic, s.feature]), [['E', 'New'], ['E', 'C'], ['E', 'New']]);
  applyBulk(stories, new Set([1]), { epic: 'Billing' });
  assert.deepEqual([stories[0].epic, stories[0].feature], ['Billing', 'New']);
  applyBulk(stories, new Set([2]), {});
  assert.deepEqual([stories[1].epic, stories[1].feature], ['E', 'C']);
});

const PROPOSED =
  'ID,Epic,Feature,Title,Depends On\r\n' +
  'NEW-3,Billing,Invoices,Create invoice,NEW-1;IAM-0002\r\n' +
  'NEW-1,Billing,Invoices,Send invoice,\r\n';

test('loadBacklog derives IDs by default, placeholderIds keeps the written ones', () => {
  const derived = load(PROPOSED);
  assert.deepEqual(derived.stories.map((s) => s.code), ['B1-B-0001', 'B1-B-0002']);
  assert.equal(derived.changed, true);

  const kept = load(PROPOSED, { placeholderIds: true });
  assert.deepEqual(kept.stories.map((s) => s.code), ['NEW-3', 'NEW-1']);
  assert.deepEqual(kept.stories[0].dependsOn, ['NEW-1', 'IAM-0002']);
  assert.equal(kept.changed, false);
});

test('placeholder IDs and their Depends On survive a load/serialize round trip', () => {
  const kept = load(PROPOSED, { placeholderIds: true });
  const again = load(serializeBacklog(kept), { placeholderIds: true });
  assert.deepEqual(again.stories.map((s) => [s.code, s.dependsOn]), [['NEW-3', ['NEW-1', 'IAM-0002']], ['NEW-1', []]]);
});

test('Frozen column: Yes loads as frozen and round-trips', () => {
  const text = COLUMNS.join(',') + '\r\nB1-E-0001,E,F,One,,,,,,Yes,,\r\nB1-E-0002,E,F,Two,,,,,,,,\r\n';
  const b = load(text);
  assert.deepEqual(b.stories.map((s) => s.frozen), [true, false]);
  assert.equal(b.changed, false);
  assert.equal(serializeBacklog(b), text);
});

test('an older file gains the Frozen column on save', () => {
  const b = load('ID,Epic,Title\r\nB1-E-0001,E,One\r\n');
  assert.ok(b.headers.includes('Frozen'));
  assert.equal(b.stories[0].frozen, false);
  assert.match(serializeBacklog(b), /Frozen,Clarifications,No design\r\n/);
});

test('Frozen: Yes without an ID, or any other value, loads unfrozen', () => {
  const b = load('ID,Epic,Title,Frozen\r\n,,One,Yes\r\nB1-E-0001,E,Two,maybe\r\nB1-E-0002,E,Three, YES \r\n');
  assert.deepEqual(b.stories.map((s) => s.frozen), [false, false, true]);
});

test('an old Locked file loads unfrozen and saves without the Locked column', () => {
  const text = 'ID,Epic,Title,Locked,Notes\r\nB1-E-0001,E,One,Yes,keep\r\nB1-E-0002,E,Two,,keep too\r\n';
  const b = load(text);
  assert.deepEqual(b.stories.map((s) => s.frozen), [false, false]);
  assert.equal(b.changed, true); // the dropped column needs a save
  assert.ok(!b.headers.some((h) => h.toLowerCase() === 'locked'));
  const rows = parseCsv(serializeBacklog(b));
  assert.ok(!rows[0].some((h) => h.toLowerCase() === 'locked'));
  assert.equal(rows[0].indexOf('Frozen') > 0, true);
  assert.equal(rows[1][rows[0].indexOf('Frozen')], '');
  assert.equal(rows[1][rows[0].indexOf('Notes')], 'keep'); // the other columns keep their values
  assert.equal(rows[2][rows[0].indexOf('Notes')], 'keep too');
  assert.equal(load(serializeBacklog(b)).changed, false);
});

test('an old Locked column does not hide or replace a Frozen column', () => {
  const b = load('ID,Locked,Epic,Frozen\r\nB1-E-0001,Yes,E,\r\nB1-E-0002,,E,Yes\r\n');
  assert.deepEqual(b.stories.map((s) => s.frozen), [false, true]);
  assert.deepEqual(b.headers.slice(0, 3), ['ID', 'Epic', 'Frozen']);
});

test('proposed stories are never frozen, and an old Locked column is dropped from a proposals file too', () => {
  const b = load('ID,Epic,Title,Frozen,Locked\r\nNEW-1,E,One,Yes,Yes\r\n', { placeholderIds: true });
  assert.equal(b.stories[0].frozen, false);
  assert.ok(!b.headers.includes('Locked'));
});

test('load passes the initials to renumber', () => {
  assert.deepEqual(loadBacklog('ID,Epic\r\n,Billing\r\n', { initials: 'XY' }).stories.map((s) => s.code), ['XY-B-0001']);
  assert.throws(() => loadBacklog('ID,Epic\r\n,Billing\r\n'), /initials/);
});

test('applyBulk: a frozen story is skipped completely and counted', () => {
  const stories = [1, 2, 3].map((id) => Object.assign(newStory(COLUMNS), { id, epic: 'E', feature: 'C', frozen: id === 2 }));
  assert.deepEqual(applyBulk(stories, new Set([1, 2, 3]), { epic: 'Billing' }), { changed: 2, skipped: 1 });
  assert.deepEqual(stories.map((s) => s.epic), ['Billing', 'E', 'Billing']);
  assert.deepEqual(applyBulk(stories, new Set([2]), { epic: 'Billing', feature: 'F' }), { changed: 0, skipped: 1 });
  assert.deepEqual([stories[1].epic, stories[1].feature], ['E', 'C']);
  assert.deepEqual(applyBulk(stories, new Set([1, 2]), { feature: 'G' }), { changed: 1, skipped: 1 });
  assert.deepEqual(stories.map((s) => s.feature), ['G', 'C', 'C']);
});

test('Benched: only a proposals file has the column, and it round-trips', async () => {
  const { serializeBacklog, proposalHeaders } = await import('#shared/backlog/model.ts');
  assert.ok(!load('ID,Epic\r\n').headers.includes('Benched'));
  const loaded = load('ID,Epic,Benched\r\nNEW-1,IAM,Yes\r\nNEW-2,IAM,\r\n', { placeholderIds: true });
  assert.deepEqual(loaded.stories.map((s) => s.benched), [true, false]);
  assert.match(serializeBacklog(loaded), /NEW-1,IAM,.*Yes/);
  assert.ok(load('ID,Epic\r\n', { placeholderIds: true }).headers.includes('Benched'));
  assert.deepEqual(proposalHeaders(['ID', 'Benched']), ['ID', 'Benched']);
  assert.equal(proposalHeaders(['ID']).at(-1), 'Benched');
});

test('Clarifications column: pairs load, an open pair is counted, and the cell round-trips', () => {
  const cell = 'Q1: Which format?\nA1: CSV\nQ2: Who owns it?\nA2:';
  const text = COLUMNS.join(',') + '\r\n' + `B1-E-0001,E,F,One,,,,,,,"${cell}",\r\n`;
  const b = load(text);
  assert.deepEqual(b.stories[0].clarifications, [{ q: 'Which format?', a: 'CSV' }, { q: 'Who owns it?', a: '' }]);
  assert.equal(b.stories[0].rawClarifications, null);
  assert.equal(b.changed, false);
  assert.equal(serializeBacklog(b), text);
});

test('Clarifications column: free text is kept raw and saved unchanged', () => {
  const text = COLUMNS.join(',') + '\r\nB1-E-0001,E,F,One,,,,,,,Ask Sam first,\r\n';
  const b = load(text);
  assert.equal(b.stories[0].rawClarifications, 'Ask Sam first');
  assert.equal(serializeBacklog(b), text);
});

test('an older file gains the Clarifications column on save with every cell empty', () => {
  const b = load('ID,Epic,Title,Notes\r\nB1-E-0001,E,One,keep\r\n');
  assert.ok(b.headers.includes('Clarifications'));
  assert.deepEqual(b.stories[0].clarifications, []);
  assert.match(serializeBacklog(b), /Clarifications,No design\r\nB1-E-0001,E,One,keep,,,,,,,,\r\n$/);
});

test('No design column: Yes loads as marked, round-trips, and any other value loads unmarked', () => {
  const text = COLUMNS.join(',') + '\r\nB1-E-0001,E,F,One,,,,,,,,Yes\r\nB1-E-0002,E,F,Two,,,,,,,,\r\n';
  const b = load(text);
  assert.deepEqual(b.stories.map((s) => s.noDesign), [true, false]);
  assert.equal(b.changed, false);
  assert.equal(serializeBacklog(b), text);
  assert.deepEqual(load('ID,Epic,Title,No design\r\nB1-E-0001,E,A,maybe\r\nB1-E-0002,E,B, YES \r\n').stories.map((s) => s.noDesign), [false, true]);
  assert.equal(newStory(COLUMNS).noDesign, false);
});

test('an older file gains the No design column on save, every cell empty', () => {
  const b = load('ID,Epic,Title,Frozen,Clarifications\r\nB1-E-0001,E,One,,\r\n');
  assert.ok(b.headers.includes('No design'));
  assert.equal(b.stories[0].noDesign, false);
  const rows = parseCsv(serializeBacklog(b));
  assert.equal(rows[0].at(-1), 'No design');
  assert.equal(rows[1].at(-1), '');
});

test('No design is written only for a marked story, and an unmarked save clears the cell', () => {
  const b = load(COLUMNS.join(',') + '\r\nB1-E-0001,E,F,One,,,,,,,,Yes\r\n');
  b.stories[0].noDesign = false;
  const rows = parseCsv(serializeBacklog(b));
  assert.equal(rows[1][rows[0].indexOf('No design')], '');
});

test('unknown columns survive next to the No design column', () => {
  const b = load('ID,Epic,Title,Owner,No design\r\nB1-E-0001,E,One,Sam,Yes\r\n');
  assert.equal(b.stories[0].noDesign, true);
  const rows = parseCsv(serializeBacklog(b));
  assert.equal(rows[1][rows[0].indexOf('Owner')], 'Sam');
  assert.equal(rows[1][rows[0].indexOf('No design')], 'Yes');
});

test('the No design mark is kept when a story is frozen and across a renumber', () => {
  const b = load('ID,Epic,Title,Frozen,No design\r\nB1-E-0001,E,One,Yes,Yes\r\n,E,Two,,Yes\r\n');
  assert.deepEqual(b.stories.map((s) => [s.frozen, s.noDesign]), [[true, true], [false, true]]);
  const reloaded = load(serializeBacklog(b));
  assert.deepEqual(reloaded.stories.map((s) => [s.frozen, s.noDesign]), [[true, true], [false, true]]);
});

test('a proposals file reads and writes No design too', () => {
  const b = load('ID,Epic,Title,Benched\r\nNEW-1,E,One,\r\n', { placeholderIds: true });
  assert.ok(b.headers.includes('No design'));
  assert.equal(b.stories[0].noDesign, false);
  const marked = load('ID,Epic,Title,No design\r\nNEW-1,E,One,Yes\r\n', { placeholderIds: true });
  assert.equal(marked.stories[0].noDesign, true);
  assert.match(serializeBacklog(marked), /NEW-1,E,One,.*Yes/);
});

test('"As an" survives load and save as typed', () => {
  const text = 'Title,Epic,User Story\r\nT,E,"As an approver, I want to sign off, so that it is controlled"\r\n';
  const b = load(text);
  const s = b.stories[0];
  assert.equal(s.rawUserStory, null);
  assert.equal(s.asA, 'an approver');
  assert.equal(parseCsv(serializeBacklog(b))[1][2], 'As an approver, I want to sign off, so that it is controlled');
});

test('loadBacklog returns the stories as parsed, so idChanges names the IDs the load renumbered', () => {
  // The second row sits in the first one's place: the load renumbers both.
  const text =
    'ID,Epic,Title\r\n' +
    'B1-B-0002,Billing,Second\r\n' +
    'B1-B-0001,Billing,First\r\n';
  const b = load(text);
  assert.equal(b.changed, true);
  assert.deepEqual(b.parsed.map((s) => s.code), ['B1-B-0002', 'B1-B-0001']);
  assert.deepEqual(b.stories.map((s) => s.code), ['B1-B-0001', 'B1-B-0002']);
  assert.deepEqual([...idChanges(b.parsed, b.stories)], [['B1-B-0002', 'B1-B-0001'], ['B1-B-0001', 'B1-B-0002']]);
});

test('loadBacklog: a file whose IDs are already right has an empty change list', () => {
  const b = load('ID,Epic,Title\r\nB1-B-0001,Billing,First\r\nB1-B-0002,Billing,Second\r\n');
  assert.equal(idChanges(b.parsed, b.stories).size, 0);
});
