import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBacklog } from '../../skills/jois-story-plan/lib/backlog/model.mjs';
import { parseLimits } from '../../skills/jois-story-plan/diagrams/limits.js';
import { scopeStories } from '../../skills/jois-story-plan/diagrams/source.js';
import { readDocument } from '../../skills/jois-story-plan/diagrams/document.js';
import { checkSlice, formatProblems, SEQUENCE_INIT } from '../../skills/jois-story-plan/diagrams/checks.js';
import { checkTasks } from '../../skills/jois-story-plan/diagrams/tasks.js';
import { SAMPLE_SLICE, FIXTURE_BACKLOG_CSV } from './helpers/backlog-tree.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONVENTIONS = path.join(HERE, '..', '..', 'skills', 'jois-story-plan', 'references', 'diagram-conventions.md');
const SLICE_DIR = SAMPLE_SLICE;
const SPEC = 'UC-streaks.md';
const limits = parseLimits(fs.readFileSync(CONVENTIONS, 'utf8'));
const stories = scopeStories(loadBacklog(fs.readFileSync(FIXTURE_BACKLOG_CSV, 'utf8'), { initials: 'H1' }).stories, { type: 'feature', epic: 'Habit tracking', feature: 'Streaks' });

// A Windows checkout may hold CRLF; the tests edit the text with "\n" strings.
const mock = fs.readFileSync(path.join(SLICE_DIR, SPEC), 'utf8');
const run = (text, extra = {}) => checkSlice({ slice: 'streaks', files: { [SPEC]: text }, stories, limits, ...extra });
const messages = (r) => formatProblems(r.problems).join('\n');
const changed = (from, to) => {
  assert.ok(mock.includes(from), `the mock holds "${from}"`);
  return mock.replace(from, to);
};

test('the mock slice passes every check and yields its three diagrams', () => {
  const r = run(mock);
  assert.deepEqual(formatProblems(r.problems), []);
  assert.deepEqual(r.diagrams.map((d) => d.heading), ['## Class diagram', '### Sequence: current', '### Sequence: best'], 'None holds no block');
});

test('a second document and a missing document are reported', () => {
  const text = messages(checkSlice({ slice: 'streaks', files: { [SPEC]: mock, 'UC-streaks-extra.md': 'x' }, stories, limits }));
  assert.match(text, /UC-streaks-extra\.md: is not part of a slice: a slice is one document \(UC-streaks\.md\) plus source\.json/);
  assert.match(messages(checkSlice({ slice: 'streaks', files: {}, stories, limits })), /UC-streaks\.md: is missing/);
});

test('a heading with no block, a heading with two blocks and a block under no diagram heading are named', () => {
  const noBlock = readDocument('## Class diagram\n\ntext\n\n## Sequence diagrams\n\n### Sequence: a\n');
  assert.match(noBlock.problems[0].message, /"## Class diagram" must have exactly one mermaid block \(found 0\)/);
  const two = readDocument('## Class diagram\n\n```mermaid\nclassDiagram\n```\n\n```mermaid\nclassDiagram\n```\n');
  assert.match(two.problems[0].message, /exactly one mermaid block \(found 2\)/);
  const orphan = readDocument('## Notes\n\n```mermaid\nclassDiagram\n```\n');
  assert.deepEqual([orphan.problems[0].line, /not under/.test(orphan.problems[0].message)], [3, true]);
});

test('a block of another diagram type is rejected and names its heading', () => {
  const r = run(changed('classDiagram\n  namespace', 'pie\n  namespace'));
  assert.match(messages(r), /UC-streaks\.md:\d+: ## Class diagram: the block opens with "pie" but must be a classDiagram/);
});

test('a document with no class diagram or no sequence diagram is reported', () => {
  const noClass = mock.replace('## Class diagram', '## Other');
  assert.match(messages(run(noClass)), /has no "## Class diagram" heading/);
  const noSequence = mock.slice(0, mock.indexOf('### Sequence: current'));
  assert.match(messages(run(noSequence)), /at least one "### Sequence: <flow>"/);
});

test('a sequence diagram without the init line, or with another one, is rejected and shows the line', () => {
  const missing = changed(`${SEQUENCE_INIT}\nsequenceDiagram\n  actor U as Person\n  participant LIST`, 'sequenceDiagram\n  actor U as Person\n  participant LIST');
  assert.match(messages(run(missing)), /### Sequence: current: a sequence diagram must open with the init line .*%%\{init:/);
  const other = changed(SEQUENCE_INIT, "%%{init: {'theme': 'dark'}}%%");
  assert.match(messages(run(other)), /must open with the init line/);
});

test('the conventions show the same init line the check requires', () => {
  const conventions = fs.readFileSync(CONVENTIONS, 'utf8');
  assert.ok(conventions.includes(SEQUENCE_INIT));
});

test('an undeclared participant is named with its diagram', () => {
  assert.match(messages(run(changed('LIST->>SVC: 1.2', 'LIST->>GHOST: 1.2'))), /### Sequence: current: names the participant GHOST, which is not declared/);
});

test('a class or participant with no stereotype, or an unknown one, is named', () => {
  assert.match(messages(run(changed('<<service>>\n    +currentStreak', '+currentStreak'))), /## Class diagram: StreakService has no stereotype/);
  assert.match(messages(run(changed('<<service>>\n    +currentStreak', '<<magic>>\n    +currentStreak'))), /StreakService has the stereotype magic, which is not in the conventions/);
  assert.match(messages(run(changed('participant SVC as «service»<br/>StreakService', 'participant SVC as StreakService'))), /SVC has no stereotype/);
  assert.match(messages(run(changed('«service»<br/>StreakService', '«magic»<br/>StreakService'))), /SVC has the stereotype magic/);
});

test('an actor needs no stereotype and a stereotype line before the name is accepted', () => {
  assert.deepEqual(formatProblems(run(mock).problems), []);
  const standalone = changed('    class DaySet {\n      <<value object>>\n    }', '    class DaySet\n    <<value object>> DaySet');
  assert.deepEqual(formatProblems(run(standalone).problems), []);
});

test('text shaped like a story ID is rejected inside a diagram', () => {
  assert.match(messages(run(changed('Habit ..> DaySet', 'Habit ..> DaySet : H1-HT-0001'))), /story ID \(H1-HT-0001\)/);
});

test('step ids: a duplicate, a step out of order and a step in the wrong phase are rejected', () => {
  assert.match(messages(run(changed('REPO-->>SVC: 2.2 none', 'REPO-->>SVC: 2.1 none'))), /step 2\.1 is used twice/);
  assert.match(messages(run(changed('2.5 checkedDays', '2.0 checkedDays'))), /step 2\.0 does not come after/);
  assert.match(messages(run(changed('CLOCK: 3.1 today(', 'CLOCK: 4.1 today('))), /step 4\.1 is in Phase 3; its first number must be 3/);
});

test('a primed step may follow its step', () => {
  const r = run(changed('        SVC-->>LIST: 2.7 {days: 0}', "        SVC-->>LIST: 2.7 {days: 0}\n        SVC->>HABIT: 2.7' recheck()"));
  assert.deepEqual(formatProblems(r.problems), []);
});

test('a rect block must open with a phase note, and a phase note must open a rect', () => {
  const note = '    Note over U,SVC: Phase 1 - Validate the request\n';
  assert.match(messages(run(changed(note, ''))), /a rect block must open with "Note over/);
  assert.match(messages(run(changed(note, `${note}    Note over U,SVC: Phase 9 - Again\n`))), /a phase note must be the first line of a rect block/);
});

test('thirteen classes break the limit and name it, and the namespace is not counted', () => {
  assert.doesNotMatch(messages(run(mock)), /declares/);
  const extra = ['One', 'Two', 'Three'].map((n) => `  class Extra${n} {\n    <<value object>>\n  }`).join('\n');
  assert.match(messages(run(changed('  class LocalStore {', `${extra}\n  class LocalStore {`))), /## Class diagram: declares 13 classes; the limit is 12/);
});

test('a story criterion with no row names the story by Title and the criterion', () => {
  const r = run(mock.split('\n').filter((l) => !l.includes('AC-streaks-best')).join('\n'));
  assert.match(messages(r), /the story "See the best streak" has AC1 \(Given a habit whose longest run was 5 days and whose current streak is 2, when I open the habit list, then it shows a best streak of 5\.\) with no row/);
});

test('a criterion changed in the row is not verbatim, so the story criterion has no row', () => {
  assert.match(messages(run(changed('it shows a streak of 3', 'it shows a page'))), /"See the current streak" has AC1/);
});

test('a failure row needs an alt branch in its flow, and a flow with no diagram is named', () => {
  const failureRow = changed('| main | best |', '| failure | best |');
  const flat = `### Sequence: best\n\n\`\`\`mermaid\n${SEQUENCE_INIT}\nsequenceDiagram\n  actor U as Person\n  U->>U: 1.1 ask\n\`\`\`\n\n`;
  const noAlt = failureRow.slice(0, failureRow.indexOf('### Sequence: best')) + flat + failureRow.slice(failureRow.indexOf('## Design decisions'));
  assert.match(messages(run(noAlt)), /failure path but the "### Sequence: best" diagram has no alt branch/);
  assert.doesNotMatch(messages(run(changed('| main | current |', '| failure | current |'))), /no alt branch/);
  assert.match(messages(run(changed('| main | current |', '| main | nowhere |'))), /flow "nowhere", which has no "### Sequence: nowhere" heading/);
});

test('a criterion that describes a failure but is marked main is reported', () => {
  assert.match(messages(run(changed('it shows a best streak of 5', 'the request is rejected'))), /describes a failure/);
});

test('a bad AC id and an unknown story are reported', () => {
  assert.match(messages(run(changed('AC-streaks-current', 'AC-A1-dashboard'))), /must be AC-streaks-<name>/);
  assert.match(messages(run(changed('| See the best streak | main |', '| Not a story | main |'))), /story "Not a story"/);
});

test('analysis level: maturity, TBC sections and file paths, inside a diagram too', () => {
  assert.match(messages(run(changed('| **Maturity** | planned |', '| **Maturity** | done |'))), /Maturity is "done"/);
  assert.match(messages(run(changed('## Traceability\nTBC', '## Traceability\n| Step | What | Code |\n|---|---|---|\n| 1.2 | x | `a.js::f` |'))), /Traceability" must read TBC/);
  assert.match(messages(run(changed('participant LIST as «boundary»<br/>HabitList', 'participant LIST as «boundary»<br/>HabitList ui/habit-list.tsx'))), /names a file path \(ui\/habit-list\.tsx\)/);
});

test('repo level: Maturity may be built, and a traceability row has to name a file::symbol (which files were read is the skill\'s rule)', () => {
  const traced = (code) => changed('| **Maturity** | planned |', '| **Maturity** | built |').replace('## Traceability\nTBC', `## Traceability\n| Step | What | Code |\n|---|---|---|\n| 1.2 | sign in | ${code} |`).replace('## Implementation overview\nTBC', '## Implementation overview\n| Layer | File |\n|---|---|\n| API | `src/streak.ts` |');
  const repo = {};
  assert.deepEqual(formatProblems(run(traced('`src/streak.ts::currentStreak`'), { repo }).problems), []);
  assert.match(messages(run(traced('signs in'), { repo })), /traceability row "1\.2" names no `file::symbol`/);
  assert.match(messages(run(traced('`src/streak.ts::currentStreak`'))), /Maturity is "built"; without a repo it is "planned"/);
});

test('every problem of a failing slice is reported together', () => {
  const r = run(changed('LIST->>SVC: 1.2', 'LIST->>GHOST: 1.2').replace('<<service>>\n    +currentStreak', '+currentStreak'));
  assert.equal(r.ok, false);
  assert.equal(r.problems.length >= 2, true);
});

test('a missing design section is named by its heading, and an empty one is reported', () => {
  assert.match(messages(run(changed('## Design decisions', '## Decisions'))), /has no "## Design decisions" heading/);
  assert.match(messages(run(changed('## Open questions', '## Open questions\n\n## Notes'))), /"## Open questions" is empty/);
});

const CHANGES_TABLE = '| modified | Home.md | the habit list shows a streak next to each habit | See the current streak adds it |\n| added | Streaks.md | a page describing how a streak is counted | no page describes it yet |\n';
const withChanges = (body) => changed(`## Changes to existing specs\n\n| Change | Wiki page | What changes | Reason |\n|---|---|---|---|\n${CHANGES_TABLE}`, `## Changes to existing specs\n\n${body}`);

test('changes to existing specs: a valid row is accepted, and an added row may name a page that does not exist', () => {
  assert.deepEqual(formatProblems(run(mock).problems), []);
  assert.deepEqual(formatProblems(run(withChanges('| Change | Wiki page | What changes | Reason |\n|---|---|---|---|\n| modified | viewer/Story-Skills.md | one role becomes many | Story says a user can hold many roles |\n')).problems), []);
  assert.deepEqual(formatProblems(run(withChanges('| Change | Wiki page | What changes | Reason |\n|---|---|---|---|\n| added | no/such/Page.md | a new page | nothing covers it |\n')).problems), []);
});

test('changes to existing specs: the word None is accepted', () => {
  assert.deepEqual(formatProblems(run(withChanges('None\n')).problems), []);
});

test('changes to existing specs: a missing heading is named, and an empty section or free text is rejected', () => {
  assert.match(messages(run(changed('## Changes to existing specs', '## Changes'))), /has no "## Changes to existing specs" heading/);
  assert.match(messages(run(withChanges(''))), /"## Changes to existing specs" is empty/);
  assert.match(messages(run(withChanges('some prose\n'))), /"## Changes to existing specs" holds neither a table nor the word None/);
});

test('changes to existing specs: an unknown change word is rejected and says which words are allowed', () => {
  assert.match(messages(run(withChanges('| Change | Wiki page | What changes | Reason |\n|---|---|---|---|\n| updated | viewer/Story-Skills.md | x | y |\n'))), /the change "updated" must be added, modified, removed/);
});

test('changes to existing specs: a page that is not a wiki path is rejected and named', () => {
  const row = (page) => `| Change | Wiki page | What changes | Reason |\n|---|---|---|---|\n| modified | ${page} | x | y |\n`;
  assert.match(messages(run(withChanges(row('viewer/Story-Skills')))), /the wiki page "viewer\/Story-Skills" must be a path under wiki\//);
  assert.match(messages(run(withChanges(row('wiki/viewer/Story-Skills.md')))), /the wiki page "wiki\/viewer\/Story-Skills\.md" must be a path under wiki\//);
});

test('changes to existing specs: a fifth cell, such as a status, is rejected', () => {
  assert.match(messages(run(withChanges('| Change | Wiki page | What changes | Reason | Status |\n|---|---|---|---|---|\n| modified | viewer/Story-Skills.md | x | y | applied |\n'))), /must have the four columns Change \| Wiki page \| What changes \| Reason/);
});

test('the Steps column is required and each step id must exist in the flow of the row', () => {
  assert.match(messages(run(changed('| 1.1, 1.2, 2.1, 2.4, 2.5, 2.8, 3.1, 3.3, 3.5 |', ''))), /must have the six columns/);
  assert.match(messages(run(changed('| 1.1, 1.2, 2.1, 2.4, 2.5, 2.8, 3.1, 3.3, 3.5 |', '| 1.1, 9.9 |'))), /AC-streaks-current names the step 9\.9, which the "### Sequence: current" diagram does not contain/);
  assert.match(messages(run(changed('| 1.1, 1.2, 2.1, 2.4, 2.5, 2.8, 3.1, 3.3, 3.5 |', '|  |'))), /names no step in Steps/);
});

test('a step id of another flow is not accepted for the row', () => {
  assert.match(messages(run(changed('| 1.1, 1.2, 2.1, 2.4, 2.5, 2.7, 2.10, 2.11 |', '| 1.1, 3.5 |'))), /AC-streaks-best names the step 3\.5/);
});

test('a design decision needs a source of user-confirmed, repo or TBC, and repo only with a repo', () => {
  assert.match(messages(run(changed('| user-confirmed | current 3.1 |', '|  | current 3.1 |'))), /decision "D1" has the source ""/);
  assert.match(messages(run(changed('| user-confirmed | current 3.1 |', '| guessed | current 3.1 |'))), /decision "D1" has the source "guessed"; it must be one of user-confirmed, repo, TBC/);
  assert.match(messages(run(changed('| user-confirmed | current 3.1 |', '| repo | current 3.1 |'))), /source repo, but no repo was read/);
  assert.match(messages(run(changed('| user-confirmed | current 2.9 |', '| TBC | current 2.9 |'))), /^((?!has the source).)*$/s);
});

test('a failure response names an acceptance criterion that is a row of the table', () => {
  assert.match(messages(run(changed('| current unknown habit | no habit has the id | error `habit not found`, the same as for a best streak on purpose (D3) | AC-streaks-current |', '| current unknown habit | no habit has the id | error | AC-streaks-nothing |'))), /failure "current unknown habit" names the acceptance criterion "AC-streaks-nothing"/);
});

test('the aggregate boundary: a root outside a namespace is named', () => {
  const text = changed('  namespace HabitAggregate {', '  namespace Habits {');
  assert.match(messages(run(text)), /the root entity Habit is not inside an aggregate boundary/);
});

test('the aggregate boundary: a namespace without a rule line is named', () => {
  const text = changed('  note for Habit "Rule: a habit holds each day at most once"\n', '');
  assert.match(messages(run(text)), /the aggregate HabitAggregate has no line naming its rule/);
});

test('the aggregate boundary: a class outside the namespace may not link to an inner class', () => {
  const text = changed('  StreakService ..> Habit : checkedDays\n', '  StreakService ..> Habit : checkedDays\n  StreakService ..> DaySet : read\n');
  assert.match(messages(run(text)), /StreakService is outside the aggregate HabitAggregate but is linked to DaySet, which is not its root/);
  assert.match(messages(run(changed('  StreakService ..> Habit : checkedDays\n', '  Day <.. StreakService : read\n  StreakService ..> Habit : checkedDays\n'))), /StreakService is outside the aggregate HabitAggregate but is linked to Day/);
});

test('the aggregate boundary: a stub of a root another slice owns needs no namespace', () => {
  const stub = changed('  class HabitList {', '  class Account {\n    <<root entity>>\n  }\n  note for Account "(see accounts)"\n  class HabitList {');
  assert.doesNotMatch(messages(run(stub)), /Account/);
});

const LAYOUT_ROW = '| D7 | A grace day for one missed day | none | not decided | TBC | current 2.9 |';
const greenfield = ({ code = '`src/streak.ts::currentStreak` planned', layout = true, overview = '- Build the streaks service in `src/streak.ts`.' } = {}) => {
  let text = changed('| **Maturity** | planned |', '| **Maturity** | planned (greenfield) |')
    .replace('## Implementation overview\nTBC', `## Implementation overview\n${overview}`)
    .replace('## Traceability\nTBC', `## Traceability\n| Step | What | Code |\n|---|---|---|\n| 1.2 | sign in | ${code} |`);
  if (layout) text = text.replace(LAYOUT_ROW, `${LAYOUT_ROW}\n| D8 | Project layout and stack: a Node service under src/ | none | the user chose it | user-confirmed | current 3.1 |`);
  return text;
};

test('greenfield: a valid document passes, with a build plan, planned rows and a layout decision', () => {
  assert.deepEqual(formatProblems(run(greenfield()).problems), []);
});

test('greenfield: a planned path with no layout or stack decision is named', () => {
  assert.match(messages(run(greenfield({ layout: false }))), /names a file path \(src\/streak\.ts\) but no user-confirmed row of "## Design decisions" records the project layout or stack/);
});

test('greenfield: a layout decision that is not user-confirmed does not allow a path', () => {
  const text = greenfield({ layout: false }).replace(LAYOUT_ROW, `${LAYOUT_ROW}\n| D8 | Project layout and stack | none | guess | TBC | current 3.1 |`);
  assert.match(messages(run(text)), /no user-confirmed row/);
});

test('greenfield: a traceability row without the planned mark, or without a file::symbol, is named', () => {
  assert.match(messages(run(greenfield({ code: '`src/streak.ts::currentStreak`' }))), /traceability row "1\.2" is not marked planned/);
  assert.match(messages(run(greenfield({ code: 'signs in planned' }))), /traceability row "1\.2" names no `file::symbol`/);
});

test('greenfield: an Implementation overview that reads TBC or is empty is named', () => {
  assert.match(messages(run(greenfield({ overview: 'TBC' }))), /Implementation overview" must hold the build plan in greenfield mode/);
  assert.match(messages(run(greenfield({ overview: '' }))), /Implementation overview" must hold the build plan in greenfield mode/);
});

test('greenfield: a decision with the source repo is refused', () => {
  const text = greenfield().replace('| the user chose it | user-confirmed |', '| the user chose it | repo |');
  assert.match(messages(run(text)), /decision "D8" has the source repo, but no repo was read/);
});

test('greenfield: --repo with a greenfield Maturity reports the contradiction', () => {
  assert.match(messages(run(greenfield(), { repo: {} })), /\(greenfield mode\) but --repo was given/);
});

test('the same greenfield document gives the same result every run, since the mode is read from the document', () => {
  assert.deepEqual(run(greenfield({ layout: false })).problems, run(greenfield({ layout: false })).problems);
});

test('outside greenfield mode, the TBC and file-path errors name greenfield mode and its conventions section', () => {
  const overview = messages(run(changed('## Implementation overview\nTBC', '## Implementation overview\nBuild it.')));
  assert.match(overview, /must read TBC without a repo; a story that builds the code from scratch uses greenfield mode \(conventions, section 5, Modes\)/);
  const path = messages(run(changed('streak shown next to the habit', 'streak shown next to the habit in habit-list.json')));
  assert.match(path, /names a file path \(habit-list\.json\).*greenfield mode \(conventions, section 5, Modes\)/);
});

test('greenfield errors do not carry the greenfield hint', () => {
  assert.doesNotMatch(messages(run(greenfield({ layout: false }))), /builds the code from scratch/);
});

test('without a repo, a path in the text is rejected and the message does not call it a lower level', () => {
  const text = messages(run(changed('streak shown next to the habit', 'streak shown next to the habit in habit-list.json')));
  assert.match(text, /a slice without a repo names no path/);
});

// ---- the data model (## Data model): the new relational fixture slice `accounts/sign-in`, and the mock's `None` ----
const ACCOUNTS = path.join(HERE, 'fixtures', 'accounts');
const accountsSlice = path.join(ACCOUNTS, 'slices', 'sign-in');
const accountsDoc = fs.readFileSync(path.join(accountsSlice, 'UC-sign-in.md'), 'utf8');
const accountsTasks = fs.readFileSync(path.join(accountsSlice, 'tasks.md'), 'utf8');
const accountsStories = scopeStories(loadBacklog(fs.readFileSync(path.join(ACCOUNTS, 'user-stories.csv'), 'utf8'), { initials: 'A1' }).stories, { type: 'feature', epic: 'Accounts', feature: 'Sign in' });
const SIGN_IN = 'UC-sign-in.md';
const runAccounts = (text, extra = {}) => checkSlice({ slice: 'sign-in', files: { [SIGN_IN]: text }, stories: accountsStories, limits, ...extra });
const acc = (from, to) => {
  assert.ok(accountsDoc.includes(from), `the accounts slice holds "${from}"`);
  return accountsDoc.replace(from, to);
};
const NO_PROBLEMS = [];

test('the relational fixture slice passes: two tables, one foreign key, one stub and one query step, and its tasks pass', () => {
  const r = runAccounts(accountsDoc);
  assert.deepEqual(formatProblems(r.problems), NO_PROBLEMS);
  assert.deepEqual(r.diagrams.map((d) => d.heading), ['## Class diagram', '## Data model', '### Sequence: password']);
  assert.deepEqual(formatProblems(checkTasks({ tasksText: accountsTasks, document: accountsDoc, slice: 'sign-in' })), NO_PROBLEMS);
});

// Specification content
test('data model heading missing: a document with no "## Data model" heading is rejected and names it', () => {
  assert.match(messages(run(changed('## Data model\n\nNone - the app keeps its data in browser local storage\n\n', ''))), /has no "## Data model" heading/);
});

test('slice with no relational store: None with its reason is accepted and runs no mapping, field, reference or query check', () => {
  assert.deepEqual(formatProblems(run(mock).problems), NO_PROBLEMS);
  // the mock's Habit root entity lists fields and has no table, and that is fine under None
  assert.match(mock, /-days : DaySet/);
});

test('None without a reason, an empty section, and a section with neither a block nor None are rejected', () => {
  assert.match(messages(run(changed('None - the app keeps its data in browser local storage', 'None'))), /UC-streaks\.md:\d+: "## Data model" reads None without its reason/);
  assert.match(messages(run(changed('None - the app keeps its data in browser local storage\n', ''))), /"## Data model" is empty/);
  assert.match(messages(run(changed('None - the app keeps its data in browser local storage', 'The app has tables.'))), /holds neither an erDiagram block nor "None - <reason>"/);
});

test('constraints table without a diagram: the section is rejected', () => {
  const table = '| Table.column | References | On delete | Index | Source | Steps |\n|---|---|---|---|---|---|\n| `sessions.user_account_id` | `user_accounts.id` | CASCADE | `i` | D1 | 1.1 |';
  assert.match(messages(run(changed('None - the app keeps its data in browser local storage', table))), /"## Data model" holds a constraints table but no erDiagram block/);
  assert.match(messages(run(changed('None - the app keeps its data in browser local storage', `None - x\n\n${table}`))), /holds a constraints table but no erDiagram block/);
});

test('slice with tables: the section holds an erDiagram with both tables and a constraints row for the foreign key', () => {
  assert.match(accountsDoc, /\| `sessions\.user_account_id` \| `user_accounts\.id` \|/);
  assert.deepEqual(formatProblems(runAccounts(accountsDoc).problems), NO_PROBLEMS);
});

test('None together with an erDiagram block is rejected', () => {
  assert.match(messages(runAccounts(acc('## Data model\n\n```mermaid', '## Data model\n\nNone - x\n\n```mermaid'))), /says None but also holds an erDiagram block/);
});

test('a second block under ## Data model is rejected and names the heading', () => {
  const two = readDocument('## Data model\n\n```mermaid\nerDiagram\n```\n\n```mermaid\nerDiagram\n```\n');
  assert.match(two.problems[0].message, /"## Data model" must have at most one mermaid block \(found 2\)/);
});

test('a mermaid block under no diagram heading names the three headings that take one', () => {
  const orphan = readDocument('## Notes\n\n```mermaid\nerDiagram\n```\n');
  assert.deepEqual([orphan.problems[0].line, /"## Class diagram", "## Data model" or a "### Sequence: <flow>"/.test(orphan.problems[0].message)], [3, true]);
});

// Mermaid diagram content rules
test('ER diagram under the wrong heading: under the class heading or a sequence heading, and a non-ER block under ## Data model', () => {
  const er = 'erDiagram\n  roles {\n    uuid id PK\n  }';
  assert.match(messages(run(changed('classDiagram\n  namespace', `${er}\n  namespace`))), /## Class diagram: the block opens with "erDiagram" but must be a classDiagram/);
  const flow = run(changed(`${SEQUENCE_INIT}\nsequenceDiagram\n  actor U as Person\n  participant LIST`, `${er}\n  actor U as Person\n  participant LIST`));
  assert.match(messages(flow), /### Sequence: current: the block opens with "erDiagram" but must be a sequenceDiagram/);
  const wrong = messages(runAccounts(acc('erDiagram\n    user_accounts ||--o{', 'classDiagram\n    user_accounts ||--o{')));
  assert.match(wrong, /UC-sign-in\.md:\d+: ## Data model: the block opens with "classDiagram" but must be an erDiagram/);
});

// Slice size limit
test('thirteen tables break the table limit and name it, and twelve do not', () => {
  const tables = (n) => Array.from({ length: n }, (_, i) => `    extras_${String.fromCharCode(97 + i)} {\n        uuid id PK "(see other)"\n    }`).join('\n');
  const add = (n) => runAccounts(acc('    sessions {', `${tables(n)}\n    sessions {`));
  assert.match(messages(add(11)), /## Data model: declares 13 tables; the limit is 12/);
  assert.doesNotMatch(messages(add(10)), /declares/);
});

test('the table limit is read from the conventions, not the code', () => {
  assert.match(messages(runAccounts(accountsDoc, { limits: { ...limits, maxTables: 1 } })), /declares 2 tables; the limit is 1/);
});

// Table and column names
test('singular table name is rejected, named, and says table names are plural', () => {
  const text = acc('    sessions {', '    session {').replace('o{ sessions :', 'o{ session :').replace('`sessions.user_account_id`', '`session.user_account_id`').replace('INSERT INTO sessions', 'INSERT INTO session');
  assert.match(messages(runAccounts(text)), /## Data model: the table "session" is not plural: table names are plural/);
});

test('a table or column that is not snake_case is named', () => {
  assert.match(messages(runAccounts(acc('        varchar token_hash UK', '        varchar tokenHash UK'))), /the column sessions\.tokenHash is not snake_case/);
  assert.match(messages(runAccounts(acc('    sessions {', '    Sessions {').replace('o{ sessions :', 'o{ Sessions :'))), /the table "Sessions" is not snake_case/);
});

const PERSON_CLASS = '  namespace PersonAggregate {\n    class Person {\n      <<root entity>>\n    }\n  }\n';
const withPerson = (note) => acc('  class UserAccount {', `${PERSON_CLASS}  note for Person "${note}"\n  class UserAccount {`).replace('    sessions {', '    people {\n        uuid id PK\n    }\n    sessions {');

test('irregular plural: people is accepted when the note of Person reads Tables: people', () => {
  assert.deepEqual(formatProblems(runAccounts(withPerson('Rule: a person is one human. Tables: people')).problems), NO_PROBLEMS);
});

test('irregular plural without the note is rejected: the name is not plural and no entity maps to it', () => {
  const text = messages(runAccounts(withPerson('Rule: a person is one human')));
  assert.match(text, /the table "people" is not plural/);
  assert.match(text, /the stored entity Person has no table; expected "persons"/);
  assert.match(text, /the table "people" has no stored entity/);
});

test('table without an id is rejected and named, and a pure join table needs none', () => {
  assert.match(messages(runAccounts(acc('        uuid id PK\n        uuid user_account_id FK', '        uuid user_account_id FK'))), /the table "sessions" has no "id PK" column/);
  assert.match(messages(runAccounts(acc('        uuid id PK\n        uuid user_account_id FK', '        uuid id\n        uuid user_account_id FK'))), /the table "sessions" has no "id PK" column/);
  const join = acc('    sessions {', '    account_roles {\n        uuid user_account_id PK, FK\n        uuid role_id PK, FK\n    }\n    roles {\n        uuid id PK "(see roles)"\n    }\n    sessions {')
    .replace('| `sessions.user_account_id` |', '| `account_roles.user_account_id` | `user_accounts.id` | CASCADE | `a_idx` | D1 | 2.5 |\n| `account_roles.role_id` | `roles.id` | CASCADE | `b_idx` | D1 | 2.5 |\n| `sessions.user_account_id` |');
  assert.deepEqual(formatProblems(runAccounts(join).problems), NO_PROBLEMS);
});

test('foreign key named after nothing is rejected and says how it is named', () => {
  const text = acc('uuid user_account_id FK', 'uuid owner FK').replace('`sessions.user_account_id`', '`sessions.owner`').replace('(user_account_id, token_hash)', '(owner, token_hash)');
  assert.match(messages(runAccounts(text)), /the foreign key sessions\.owner is not named after its table: a foreign key is named <singular_table>_id \(for user_accounts: user_account_id\)/);
  const wrongTable = acc('uuid user_account_id FK', 'uuid role_id FK').replace('`sessions.user_account_id`', '`sessions.role_id`');
  assert.match(messages(runAccounts(wrongTable)), /sessions\.role_id is not named after its table/);
  const prefixed = acc('uuid user_account_id FK', 'uuid manager_user_account_id FK').replace('`sessions.user_account_id`', '`sessions.manager_user_account_id`');
  assert.doesNotMatch(messages(runAccounts(prefixed)), /not named after its table/);
});

// Nullable columns
test('nullable column with a reason is accepted, and one with no reason or on a primary key is rejected', () => {
  assert.deepEqual(formatProblems(runAccounts(accountsDoc).problems), NO_PROBLEMS);
  assert.match(messages(runAccounts(acc('"nullable: still active until the person signs out"', '"nullable:"'))), /the column sessions\.revoked_at is nullable but gives no reason/);
  assert.match(messages(runAccounts(acc('        uuid id PK\n        uuid user_account_id FK', '        uuid id PK "nullable: never"\n        uuid user_account_id FK'))), /the column sessions\.id is a primary key and cannot be nullable/);
});

// Foreign keys
test('foreign key with no row names the column', () => {
  const noRow = acc('| `sessions.user_account_id` | `user_accounts.id` | CASCADE | `sessions_user_account_id_idx` | D1 | password 2.5 |\n', '');
  assert.match(messages(runAccounts(noRow)), /the foreign key sessions\.user_account_id has no row in the constraints table/);
});

test('a missing or unknown ON DELETE is rejected and lists the allowed values', () => {
  assert.match(messages(runAccounts(acc('| CASCADE |', '|  |'))), /On delete ""; it must be one of RESTRICT, CASCADE, SET NULL/);
  assert.match(messages(runAccounts(acc('| CASCADE |', '| NO ACTION |'))), /On delete "NO ACTION"; it must be one of RESTRICT, CASCADE, SET NULL/);
  assert.deepEqual(formatProblems(runAccounts(acc('| CASCADE |', '| SET NULL |')).problems), NO_PROBLEMS);
});

test('a missing index is rejected and says every foreign key is indexed', () => {
  assert.match(messages(runAccounts(acc('| `sessions_user_account_id_idx` |', '|  |'))), /has an empty Index; every foreign key is indexed/);
});

test('a constraints row must have six columns, a Source and Steps, and may name only a foreign key once', () => {
  assert.match(messages(runAccounts(acc('| D1 | password 2.5 |\n', '| D1 |\n'))), /the constraints row "sessions\.user_account_id" must have the six columns/);
  assert.match(messages(runAccounts(acc('| D1 | password 2.5 |\n', '|  | password 2.5 |\n'))), /has an empty Source/);
  assert.match(messages(runAccounts(acc('| D1 | password 2.5 |\n', '| D1 |  |\n'))), /has an empty Steps/);
  const row = '| `sessions.user_account_id` | `user_accounts.id` | CASCADE | `sessions_user_account_id_idx` | D1 | password 2.5 |\n';
  assert.match(messages(runAccounts(acc(row, row + row))), /appears twice; a foreign key has exactly one row/);
  assert.match(messages(runAccounts(acc(row, `${row}| \`sessions.token_hash\` | \`user_accounts.id\` | CASCADE | \`i\` | D1 | 1.1 |\n`))), /names sessions\.token_hash, which the ER diagram does not mark FK/);
  assert.match(messages(runAccounts(acc(row, `${row}| \`sessions.nope\` | \`user_accounts.id\` | CASCADE | \`i\` | D1 | 1.1 |\n`))), /names the column sessions\.nope, which the table sessions does not declare/);
  assert.match(messages(runAccounts(acc('`user_accounts.id` | CASCADE', '`accounts.id` | CASCADE'))), /references the table accounts, which is not a table of the ER diagram/);
  assert.match(messages(runAccounts(acc('`user_accounts.id` | CASCADE', '`user_accounts.uuid` | CASCADE'))), /references the column user_accounts\.uuid, which the table user_accounts does not declare/);
});

test('many-to-many link is rejected and names a join table', () => {
  const text = acc('    user_accounts ||--o{ sessions', '    user_accounts }o--o{ roles : "hold"\n    user_accounts ||--o{ sessions').replace('    sessions {', '    roles {\n        uuid id PK "(see roles)"\n    }\n    sessions {');
  assert.match(messages(runAccounts(text)), /the link user_accounts \}o--o\{ roles is many-to-many; add a join table such as user_account_roles/);
});

// Stored entities and tables
test('entity without a table is rejected and names the entity and the table it expected', () => {
  const text = acc('  class UserAccount {', '  namespace OrderAggregate {\n    class Order {\n      <<root entity>>\n    }\n  }\n  note for Order "Rule: an order is paid once"\n  class UserAccount {');
  assert.match(messages(runAccounts(text)), /UC-sign-in\.md:\d+: ## Class diagram: the stored entity Order has no table; expected "orders"/);
});

test('table without an entity is rejected and named, but a stub and a join table need none', () => {
  const text = acc('    sessions {', '    invoices {\n        uuid id PK\n    }\n    sessions {');
  assert.match(messages(runAccounts(text)), /the table "invoices" has no stored entity in the class diagram/);
  assert.doesNotMatch(messages(runAccounts(accountsDoc)), /user_accounts/);
});

test('an entity under a stub note is not stored by this slice and needs no table', () => {
  assert.doesNotMatch(messages(runAccounts(acc('  note for UserAccount "(see registration)"\n', '  note for UserAccount "(see registration)"\n'))), /UserAccount/);
  const noStub = acc('  note for UserAccount "(see registration)"\n', '');
  assert.match(messages(runAccounts(noStub)), /root entity UserAccount is not inside an aggregate boundary/);
});

// Stored entities carry no columns
test('entity with fields is rejected when the slice has an ER diagram, and says its columns belong in the data model', () => {
  const text = acc('    class Session {\n      <<root entity>>\n    }', '    class Session {\n      <<root entity>>\n      +tokenHash string\n    }');
  assert.match(messages(runAccounts(text)), /UC-sign-in\.md:\d+: ## Class diagram: Session is a stored entity and lists the attribute "\+tokenHash string"; its columns belong in "## Data model"/);
  const methods = acc('    class Session {\n      <<root entity>>\n    }', '    class Session {\n      <<root entity>>\n      +revoke()\n    }');
  assert.deepEqual(formatProblems(runAccounts(methods).problems), NO_PROBLEMS);
  const colon = acc('  note for Session', '  Session : +tokenHash string\n  note for Session');
  assert.match(messages(runAccounts(colon)), /Session is a stored entity and lists the attribute/);
});

// Column references
test('unknown column in the document names the file, the line and the table', () => {
  const text = acc('Only a hash of the token is stored, in `sessions.token_hash`', 'Only a hash of the token is stored, in `sessions.last_seen_at`');
  assert.match(messages(runAccounts(text)), /UC-sign-in\.md:\d+: names the column sessions\.last_seen_at, which the table sessions does not declare in "## Data model"/);
});

test('unknown column in tasks.md names tasks.md, the line and the table', () => {
  const tasks = accountsTasks.replace('`sessions.user_account_id`', '`sessions.last_seen_at`');
  const r = formatProblems(checkTasks({ tasksText: tasks, document: accountsDoc, slice: 'sign-in' }));
  assert.equal(r.length, 1);
  assert.match(r[0], /^tasks\.md:7: names the column sessions\.last_seen_at, which the table sessions does not declare/);
});

test('a backticked name that is not a table is not read, and a stub counts as a table', () => {
  const text = acc('Only a hash of the token is stored, in `sessions.token_hash`', 'Only a hash of the token is stored, in `sessions.token_hash`, never in `routes.ts` or `user_accounts.email`');
  const repo = {}; // a file name in the text is only allowed with a repo read
  assert.deepEqual(formatProblems(runAccounts(text, { repo }).problems), NO_PROBLEMS);
  assert.match(messages(runAccounts(text.replace('`user_accounts.email`', '`user_accounts.phone`'), { repo })), /names the column user_accounts\.phone/);
});

test('with None there is no table, so a column reference is never read', () => {
  const text = changed('`StreakService` loads the habit', '`StreakService` loads `habits.nothing` and the habit');
  assert.deepEqual(formatProblems(run(text).problems), NO_PROBLEMS);
});

// Query steps
test('query on an unknown table names the step, its flow and the table', () => {
  const text = acc('INSERT INTO sessions (', 'INSERT INTO session (');
  assert.match(messages(runAccounts(text)), /### Sequence: password: step 2\.5 of the flow password names the table session, which is not a table of "## Data model" \(user_accounts, sessions\)/);
});

test('query on an unknown column names the column', () => {
  const update = acc('2.5 INSERT INTO sessions (user_account_id, token_hash) VALUES (account, hash)', '2.5 UPDATE sessions SET last_seen_at = now(), revoked_at = coalesce(a, b) WHERE id matches');
  assert.match(messages(runAccounts(update)), /step 2\.5 of the flow password sets the column sessions\.last_seen_at, which the table sessions does not declare/);
  assert.doesNotMatch(messages(runAccounts(update)), /revoked_at/);
  assert.deepEqual(formatProblems(runAccounts(acc('INSERT INTO sessions (user_account_id, token_hash) VALUES (account, hash)', 'UPDATE sessions SET revoked_at = now(), updated_at = now() WHERE id matches')).problems), NO_PROBLEMS);
});

test('the tables of SELECT, DELETE and JOIN steps are read too', () => {
  assert.match(messages(runAccounts(acc('INSERT INTO sessions (user_account_id, token_hash) VALUES (account, hash)', 'SELECT id FROM sessions JOIN accounts ON x WHERE y'))), /names the table accounts/);
  assert.match(messages(runAccounts(acc('INSERT INTO sessions (user_account_id, token_hash) VALUES (account, hash)', 'DELETE FROM session WHERE y'))), /names the table session,/);
  assert.match(messages(runAccounts(acc('INSERT INTO sessions (user_account_id, token_hash) VALUES (account, hash)', 'DELETE session WHERE y'))), /names the table session,/);
});

test('a prose step with a lowercase keyword, or one that does not start with SQL, is not read', () => {
  const prose = acc('2.1 findAccount(email)', '2.1 opens a page, or the browser restores one from its back-forward cache');
  assert.deepEqual(formatProblems(runAccounts(prose).problems), NO_PROBLEMS);
  const lower = acc('2.1 findAccount(email)', '2.1 update the row in nothing set x = 1');
  assert.deepEqual(formatProblems(runAccounts(lower).problems), NO_PROBLEMS);
});

// Stubs
test('a stub is not matched with an entity and keeps the owner columns marked', () => {
  const r = runAccounts(acc('        varchar email UK "(see registration)"', '        varchar email UK "(see registration)"\n        timestamptz last_activity_at'));
  assert.deepEqual(formatProblems(r.problems), NO_PROBLEMS);
});

test('every problem of the data model is reported together, each naming its table or column', () => {
  const text = acc('    sessions {', '    session {').replace('o{ sessions :', 'o{ session :').replace('uuid user_account_id FK', 'uuid owner FK');
  const m = messages(runAccounts(text));
  assert.match(m, /table "session" is not plural/);
  assert.match(m, /session\.owner/);
});

test('the writer-level problems keep the file, the line and the heading', () => {
  const r = runAccounts(acc('| CASCADE |', '|  |'));
  const p = r.problems.find((x) => /On delete/.test(x.message));
  assert.equal(p.file, SIGN_IN);
  assert.equal(accountsDoc.split('\n')[p.line - 1].includes('sessions.user_account_id'), true, 'the line is the row');
});
