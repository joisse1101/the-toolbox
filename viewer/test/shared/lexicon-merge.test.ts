import test from 'node:test';
import assert from 'node:assert/strict';
import { planMerge, applyMerge, DATA_FOLDER_SOURCE } from '#shared/lexicon/lexicon-merge.ts';
import type { MergeInput } from '#shared/lexicon/lexicon-merge.ts';
import { parseLexicon } from '#shared/lexicon/lexicon.ts';
import { parseSuggestions } from '#shared/lexicon/lexicon-suggestions.ts';

// Made-up lexicons that disagree. Each helper joins lines with CRLF, as the writer does.
const csv = (...lines: string[]): string => lines.join('\r\n') + '\r\n';
const HEAD = 'Term,Part of,Definition,Avoid,Notes';
const SUGGESTION_HEAD = 'Term,Action,New name,Add to Avoid,Reason,Status,Edit';

const lexicon = (...rows: string[]): string => csv(HEAD, ...rows);
const suggestions = (...rows: string[]): string => csv(SUGGESTION_HEAD, ...rows);
const input = (over: Partial<MergeInput>): MergeInput => ({ shared: null, backlogs: [], suggestions: [], sharedSuggestions: null, ...over });
const termNames = (text: string): string[] => parseLexicon(text).terms.map((t) => t.name);

const ROLE_IAM = 'Role,,A set of permissions.,,';
const ROLE_REPORTS = 'Role,,A job title.,,';

// Applies a merge that is expected to succeed.
function merged(merge: MergeInput, choices: Record<string, number> = {}): { lexicon: string; suggestions: string } {
  const plan = planMerge(merge);
  const result = applyMerge(merge, { fingerprint: plan.fingerprint, choices });
  assert.ok(result.ok, JSON.stringify(result));
  return result;
}

test('the same definition with the Avoid words in another order, and extra white space, is no conflict', () => {
  const plan = planMerge(input({
    backlogs: [
      { backlog: 'iam', text: lexicon('User,,A person with a login.,customer;member,Admins are separate.') },
      { backlog: 'reports', text: lexicon('User,,"  A person   with a login. ",Member; CUSTOMER,Admins are   separate.') },
    ],
  }));
  assert.deepEqual(plan.conflicts, []);
  assert.equal(plan.termCount, 1);
});

test('two definitions of one term are listed as two versions, in source order', () => {
  const plan = planMerge(input({
    backlogs: [{ backlog: 'iam', text: lexicon(ROLE_IAM) }, { backlog: 'reports', text: lexicon(ROLE_REPORTS) }],
  }));
  assert.equal(plan.conflicts.length, 1);
  const [conflict] = plan.conflicts;
  assert.equal(conflict.key, 'role');
  assert.equal(conflict.name, 'Role');
  assert.equal(conflict.versions.length, 2);
  assert.equal(conflict.versions[0].index, 0);
  assert.equal(conflict.versions[0].fields.definition, 'A set of permissions.');
  assert.deepEqual(conflict.versions[0].sources, ['iam']);
  assert.equal(conflict.versions[1].index, 1);
  assert.equal(conflict.versions[1].fields.definition, 'A job title.');
  assert.deepEqual(conflict.versions[1].sources, ['reports']);
});

test('a difference in Part of or Notes, or in the Avoid set, is a conflict', () => {
  const plan = planMerge(input({
    backlogs: [
      { backlog: 'a', text: lexicon('Team,,A group.,squad,', 'Squad,,A small group.,,', 'Unit,,One part.,,note') },
      { backlog: 'b', text: lexicon('Team,,A group.,squad;crew,', 'Squad,Team,A small group.,,', 'Unit,,One part.,,other note') },
    ],
  }));
  assert.deepEqual(plan.conflicts.map((c) => c.name), ['Team', 'Squad', 'Unit']);
});

test('three backlogs with two versions group the sources by version', () => {
  const plan = planMerge(input({
    backlogs: [
      { backlog: 'a', text: lexicon('Team,,A group of people.,,') },
      { backlog: 'b', text: lexicon('Team,,A sports side.,,') },
      { backlog: 'c', text: lexicon('Team,,A group of people.,,') },
    ],
  }));
  assert.equal(plan.conflicts.length, 1);
  assert.deepEqual(plan.conflicts[0].versions.map((v) => v.sources), [['a', 'c'], ['b']]);
});

test('a difference in the case of the name only is no conflict, and the first source names the term', () => {
  const merge = input({
    backlogs: [{ backlog: 'iam', text: lexicon('user,,A person.,,') }, { backlog: 'reports', text: lexicon('User,,A person.,,') }],
  });
  assert.deepEqual(planMerge(merge).conflicts, []);
  assert.deepEqual(termNames(merged(merge).lexicon), ['user']);
});

test('an avoided word that another backlog defines is a warning, not a conflict', () => {
  const plan = planMerge(input({
    backlogs: [
      { backlog: 'iam', text: lexicon('User,,A person with a login.,customer,') },
      { backlog: 'reports', text: lexicon('Customer,,Someone who buys.,,') },
    ],
  }));
  assert.deepEqual(plan.conflicts, []);
  assert.equal(plan.warnings.length, 1);
  assert.match(plan.warnings[0], /"User" avoids "customer", which is a defined term/);
});

test('a missing parent in the merged lexicon is a warning', () => {
  const plan = planMerge(input({ backlogs: [{ backlog: 'iam', text: lexicon('Seat,Venue,A place to sit.,,') }] }));
  assert.deepEqual(plan.warnings, ['"Seat" is part of "Venue", which is not a term']);
});

test('the data folder lexicon is the first source and names itself in the versions', () => {
  const plan = planMerge(input({
    shared: lexicon(ROLE_IAM),
    backlogs: [{ backlog: 'reports', text: lexicon(ROLE_REPORTS) }],
  }));
  assert.deepEqual(plan.conflicts[0].versions.map((v) => v.sources), [[DATA_FOLDER_SOURCE], ['reports']]);
});

test('the merged lexicon holds each term once, in the order of first appearance, with the chosen version of a conflict', () => {
  const merge = input({
    backlogs: [
      { backlog: 'iam', text: lexicon('User,,A person.,,', ROLE_IAM) },
      { backlog: 'reports', text: lexicon('Report,,A page of figures.,,', ROLE_REPORTS, 'USER,,A person.,,') },
    ],
  });
  const plan = planMerge(merge);
  assert.equal(plan.termCount, 3);
  const second = parseLexicon(merged(merge, { role: 1 }).lexicon);
  assert.deepEqual(second.terms.map((t) => t.name), ['User', 'Role', 'Report']);
  assert.equal(second.terms[1].definition, 'A job title.');
  const first = parseLexicon(merged(merge, { role: 0 }).lexicon);
  assert.equal(first.terms[1].definition, 'A set of permissions.');
});

test('a conflict left open is refused, naming the unsettled term', () => {
  const merge = input({
    backlogs: [
      { backlog: 'iam', text: lexicon(ROLE_IAM, 'Team,,A group.,,') },
      { backlog: 'reports', text: lexicon(ROLE_REPORTS, 'Team,,A side.,,') },
    ],
  });
  const plan = planMerge(merge);
  assert.deepEqual(applyMerge(merge, { fingerprint: plan.fingerprint, choices: { role: 0 } }), { ok: false, unsettled: ['Team'] });
  assert.deepEqual(applyMerge(merge, { fingerprint: plan.fingerprint, choices: {} }), { ok: false, unsettled: ['Role', 'Team'] });
});

test('a version index that does not exist leaves the conflict unsettled', () => {
  const merge = input({ backlogs: [{ backlog: 'iam', text: lexicon(ROLE_IAM) }, { backlog: 'reports', text: lexicon(ROLE_REPORTS) }] });
  const { fingerprint } = planMerge(merge);
  for (const bad of [2, -1, 0.5, Number.NaN, '1', null, undefined]) {
    const choices = { role: bad } as unknown as Record<string, number>;
    assert.deepEqual(applyMerge(merge, { fingerprint, choices }), { ok: false, unsettled: ['Role'] }, `choice ${String(bad)}`);
  }
});

test('a choice for a term that is not a conflict is ignored', () => {
  const merge = input({ backlogs: [{ backlog: 'iam', text: lexicon('User,,A person.,,') }] });
  const { fingerprint } = planMerge(merge);
  assert.ok(applyMerge(merge, { fingerprint, choices: { user: 7, ghost: 1 } }).ok);
});

test('a changed fingerprint is refused as changed and gives no files', () => {
  const merge = input({ backlogs: [{ backlog: 'iam', text: lexicon(ROLE_IAM) }, { backlog: 'reports', text: lexicon(ROLE_REPORTS) }] });
  const { fingerprint } = planMerge(merge);
  const edited = input({ backlogs: [{ backlog: 'iam', text: lexicon(ROLE_IAM, 'Team,,A group.,,') }, merge.backlogs[1]] });
  assert.deepEqual(applyMerge(edited, { fingerprint, choices: { role: 0 } }), { ok: false, unsettled: [], changed: true });
  const suggestionsOnly = input({ ...merge, suggestions: [{ backlog: 'iam', text: suggestions('Role,delete,,,No longer used.,open,') }] });
  assert.equal(applyMerge(suggestionsOnly, { fingerprint, choices: { role: 0 } }).ok, false);
});

test('the fingerprint is stable for the same texts and differs when any text, backlog name or order differs', () => {
  const merge = input({ backlogs: [{ backlog: 'iam', text: lexicon(ROLE_IAM) }, { backlog: 'reports', text: lexicon(ROLE_REPORTS) }] });
  const { fingerprint } = planMerge(merge);
  assert.match(fingerprint, /^[0-9a-f]{28}$/);
  assert.equal(planMerge({ ...merge }).fingerprint, fingerprint);
  const others = [
    input({ ...merge, shared: '' }),
    input({ ...merge, backlogs: [{ backlog: 'iam', text: lexicon(ROLE_IAM) }, { backlog: 'other', text: lexicon(ROLE_REPORTS) }] }),
    input({ ...merge, backlogs: [merge.backlogs[1], merge.backlogs[0]] }),
    input({ ...merge, sharedSuggestions: '' }),
  ];
  for (const other of others) assert.notEqual(planMerge(other).fingerprint, fingerprint);
});

test('unknown columns are kept after the known ones, each cell from the source that gave the term', () => {
  const merge = input({
    backlogs: [
      { backlog: 'iam', text: csv('Term,Owner,Definition,Avoid,Notes,Part of', 'User,alice,A person.,,,') },
      { backlog: 'reports', text: csv('Term,Part of,Definition,Avoid,Notes,Source', 'Report,,A page of figures.,,,wiki', 'user,,A person.,,,ignored') },
    ],
  });
  const text = merged(merge).lexicon;
  const result = parseLexicon(text);
  assert.deepEqual(result.headers, ['Term', 'Part of', 'Definition', 'Avoid', 'Notes', 'Owner', 'Source']);
  assert.deepEqual(result.terms.map((t) => t.name), ['User', 'Report']);
  assert.deepEqual(result.terms[0].cells.slice(5), ['alice', '']);
  assert.deepEqual(result.terms[1].cells.slice(5), ['', 'wiki']);
});

test('a difference only in an unknown column is no conflict and the first source cell stays', () => {
  const merge = input({
    backlogs: [
      { backlog: 'iam', text: csv('Term,Part of,Definition,Avoid,Notes,Owner', 'User,,A person.,,,alice') },
      { backlog: 'reports', text: csv('Term,Part of,Definition,Avoid,Notes,Owner', 'User,,A person.,,,bob') },
    ],
  });
  assert.deepEqual(planMerge(merge).conflicts, []);
  assert.equal(parseLexicon(merged(merge).lexicon).terms[0].cells[5], 'alice');
});

test('suggestions are appended once: rows already there stay, an identical row is skipped, and a different one is carried over', () => {
  const rename = 'Role,rename,Permission set,,Clearer.,open,';
  const merge = input({
    backlogs: [{ backlog: 'iam', text: lexicon(ROLE_IAM) }],
    sharedSuggestions: suggestions('Team,delete,,,Unused.,open,'),
    suggestions: [
      { backlog: 'iam', text: suggestions(rename, 'Team,delete,,,Unused.,open,') },
      { backlog: 'reports', text: suggestions(rename, 'Role,rename,Permission set,,Clearer.,dismissed,') },
    ],
  });
  assert.equal(planMerge(merge).suggestionCount, 2);
  const file = parseSuggestions(merged(merge).suggestions);
  assert.deepEqual(file.rows.map((r) => [r.term, r.action, r.status]), [
    ['Team', 'delete', 'open'],
    ['Role', 'rename', 'open'],
    ['Role', 'rename', 'dismissed'],
  ]);
});

test('suggestions with no data folder file are all carried over, and the columns of a file in another order are matched by name', () => {
  const merge = input({
    backlogs: [{ backlog: 'iam', text: lexicon(ROLE_IAM) }],
    suggestions: [{ backlog: 'iam', text: csv('Action,Term,Reason,Status,New name,Add to Avoid,Edit,Owner', 'rename,Role,Clearer.,open,Permission set,,,alice') }],
  });
  const file = parseSuggestions(merged(merge).suggestions);
  assert.equal(file.headers[file.headers.length - 1], 'Owner');
  assert.deepEqual(file.rows.map((r) => [r.term, r.action, r.newName, r.cells[file.headers.length - 1]]), [['Role', 'rename', 'Permission set', 'alice']]);
});

test('with no suggestions anywhere the merged suggestions file holds only its header', () => {
  const file = parseSuggestions(merged(input({ backlogs: [{ backlog: 'iam', text: lexicon(ROLE_IAM) }] })).suggestions);
  assert.deepEqual(file.rows, []);
  assert.equal(file.headers.join(','), SUGGESTION_HEAD);
});

test('a rerun with the data folder files already holding the merged result gives no conflict and the same files', () => {
  const first = input({
    backlogs: [
      { backlog: 'iam', text: lexicon('User,,A person.,,', ROLE_IAM) },
      { backlog: 'reports', text: lexicon('User,,A person.,,', 'Report,,A page of figures.,,') },
    ],
    suggestions: [{ backlog: 'iam', text: suggestions('Role,rename,Permission set,,Clearer.,open,') }],
  });
  const firstResult = merged(first);
  // The merge wrote the data folder files and renamed `iam`'s files, but `reports/lexicon.csv` could not be renamed.
  const rerun = input({
    shared: firstResult.lexicon,
    sharedSuggestions: firstResult.suggestions,
    backlogs: [first.backlogs[1]],
    suggestions: [],
  });
  const plan = planMerge(rerun);
  assert.deepEqual(plan.conflicts, []);
  assert.equal(plan.suggestionCount, 0);
  assert.equal(plan.termCount, 3);
  const second = merged(rerun);
  assert.deepEqual(termNames(second.lexicon), ['User', 'Role', 'Report']);
  assert.equal(second.suggestions, firstResult.suggestions);
});

test('a rerun with a source restored under its old name adds no duplicate term or suggestion row', () => {
  const first = input({
    backlogs: [{ backlog: 'iam', text: lexicon('User,,A person.,,', ROLE_IAM) }],
    suggestions: [{ backlog: 'iam', text: suggestions('Role,rename,Permission set,,Clearer.,open,') }],
  });
  const firstResult = merged(first);
  const rerun = input({ ...first, shared: firstResult.lexicon, sharedSuggestions: firstResult.suggestions });
  assert.deepEqual(planMerge(rerun).conflicts, []);
  const second = merged(rerun);
  assert.deepEqual(termNames(second.lexicon), ['User', 'Role']);
  assert.equal(parseSuggestions(second.suggestions).rows.length, 1);
});

test('with one backlog only there is no conflict and its terms are copied', () => {
  const merge = input({ backlogs: [{ backlog: 'iam', text: lexicon('User,,A person.,,', ROLE_IAM) }] });
  const plan = planMerge(merge);
  assert.deepEqual(plan.conflicts, []);
  assert.equal(plan.termCount, 2);
  assert.equal(plan.suggestionCount, 0);
  assert.deepEqual(plan.warnings, []);
  const result = parseLexicon(merged(merge).lexicon);
  assert.deepEqual(result.terms.map((t) => [t.name, t.definition]), [['User', 'A person.'], ['Role', 'A set of permissions.']]);
});

test('rows without a name are carried over one by one and reported', () => {
  const merge = input({
    backlogs: [{ backlog: 'iam', text: lexicon(',,First orphan.,,') }, { backlog: 'reports', text: lexicon(',,Second orphan.,,') }],
  });
  const plan = planMerge(merge);
  assert.deepEqual(plan.conflicts, []);
  assert.equal(plan.termCount, 2);
  assert.ok(plan.warnings.includes('A term needs a name'));
});

test('the same term twice in one source with different fields is a conflict that names the source once', () => {
  const plan = planMerge(input({ backlogs: [{ backlog: 'iam', text: lexicon(ROLE_IAM, ROLE_REPORTS, ROLE_IAM) }] }));
  assert.deepEqual(plan.conflicts[0].versions.map((v) => v.sources), [['iam'], ['iam']]);
  assert.equal(plan.termCount, 1);
});

test('planning and applying do not change the input', () => {
  const merge = input({
    shared: lexicon(ROLE_IAM),
    backlogs: [{ backlog: 'reports', text: lexicon(ROLE_REPORTS) }],
    suggestions: [{ backlog: 'reports', text: suggestions('Role,delete,,,Unused.,open,') }],
  });
  const before = JSON.stringify(merge);
  const plan = planMerge(merge);
  applyMerge(merge, { fingerprint: plan.fingerprint, choices: { role: 0 } });
  assert.equal(JSON.stringify(merge), before);
});
