// GENERATED. Do not edit this copy.
// CSV <-> story model for the user story tool. Pure functions, no DOM.
// Recognised columns are matched by header name; every other column is carried through in
// `story.cells` untouched. Unparseable User Story / User Acceptance Criteria cells keep their raw text.

                                                                          
import { parseCsv, toCsv } from './csv.mjs';
import { renumber } from './ids.mjs';
import { composeStory, parseStory, roleIsBlank, composeCriteria, parseCriteria, composeClarifications, parseClarifications } from './story-text.mjs';

export const COLUMNS = [
  'ID', 'Epic', 'Feature', 'Title', 'User Story', 'Sprint points', 'Depends On', 'User Acceptance Criteria', 'Notes', 'Frozen', 'Clarifications', 'No design',
];
// Columns that used to exist. `locked` held the lock (never read as frozen); `priority` held an unused rating.
// Both are dropped on load, so they are not written back.
const OLD_COLUMNS = ['locked', 'priority'];
// Only a proposals file has this column (see proposalHeaders): `Yes` or empty. A benched proposed story is parked: the
// explore and propose skills do not see it, and it cannot be accepted until it is un-benched.
export const BENCHED_COLUMN = 'Benched';
export const POINTS = [1, 2, 3, 5, 8, 13, 21, 34, 55];
export const SPLIT_ABOVE = 13;

const BOM = '﻿';
const COLUMN_BY_LOWER = new Map                ([...COLUMNS, BENCHED_COLUMN].map((c) => [c.toLowerCase(), c]));

let nextId = 1;

// Column name -> position in the row, for the recognised columns the headers hold.
                                          

function columnIndex(headers                   )              {
  const idx              = {};
  headers.forEach((h, i) => {
    const col = COLUMN_BY_LOWER.get(h.trim().toLowerCase());
    if (col && !(col in idx)) idx[col] = i;
  });
  return idx;
}

export function emptyCriterion()            {
  return { given: '', when: '', then: '' };
}

export function newStory(headers                    )        {
  return {
    id: nextId++,
    cells: headers.map(() => ''),
    code: '', // story ID, derived from epic and position (see ids.js); '' until the story has an epic
    dependsOn: [], // IDs of the stories this one depends on
    ambiguous: [], // dependsOn entries that named an ID several stories held in the loaded file
    epic: '', codedEpic: '', feature: '', title: '', // codedEpic: the epic the ID was last computed for
    asA: '', iWant: '', soThat: '',
    points: '', notes: '',
    benched: false, // proposed stories only: parked, hidden from the explore and propose skills
    frozen: false, // reference only: read-only, keeps its ID, is not moved, deleted or reviewed (valid only with a code)
    noDesign: false, // the story needs no design: the Status column shows No design needed (kept when the story is frozen)
    criteria: [emptyCriterion()],
    rawUserStory: null, // original cell text when it did not follow the syntax
    rawCriteria: null,
    clarifications: [], // { q, a } pairs; an empty answer = an open question
    rawClarifications: null, // original cell text when it did not follow the Q<n>:/A<n>: form
  };
}

function storyFromCells(cells          , idx             )        {
  const get = (col        )         => cells[idx[col]] ?? '';
  const story = newStory(cells);
  story.cells = cells;
  story.epic = get('Epic');
  story.codedEpic = story.epic;
  story.code = get('ID').trim();
  story.dependsOn = [...new Set(get('Depends On').split(';').map((e) => e.trim()).filter(Boolean))];
  story.feature = get('Feature');
  story.title = get('Title');
  story.points = get('Sprint points');
  story.notes = get('Notes');
  story.benched = get(BENCHED_COLUMN).trim().toLowerCase() === 'yes';
  story.frozen = get('Frozen').trim().toLowerCase() === 'yes' && !!story.code;
  story.noDesign = get('No design').trim().toLowerCase() === 'yes';

  const us = parseStory(get('User Story'));
  if (us.ok) {
    story.asA = us.asA;
    story.iWant = us.iWant;
    story.soThat = us.soThat;
  } else {
    story.rawUserStory = get('User Story');
  }

  const ac = parseCriteria(get('User Acceptance Criteria'));
  if (ac.ok) story.criteria = ac.criteria.length ? ac.criteria : [emptyCriterion()]; // always show one; blank composes to an empty cell
  else {
    story.criteria = [];
    story.rawCriteria = get('User Acceptance Criteria');
  }

  const cl = parseClarifications(get('Clarifications'));
  if (cl.ok) story.clarifications = cl.pairs;
  else story.rawClarifications = get('Clarifications');
  return story;
}

// The headers of a proposals file: the backlog's, plus the Benched column when missing.
export const proposalHeaders = (headers                   )           => (headers.some((h) => h.trim().toLowerCase() === 'benched') ? [...headers] : [...headers, BENCHED_COLUMN]);

// `placeholderIds`: a proposals file, whose NEW-<n> IDs are kept as written instead of being derived (see proposals.js).
// `initials`: the backlog's initials, which start every derived ID (required unless `placeholderIds`).
// An old `Locked` or `Priority` column is removed here, so it is neither read nor written back; `changed` then says
// the file needs saving.
export function loadBacklog(text        , { placeholderIds = false, initials }                                                  = {})              {
  const parsed = parseCsv(text);
  const oldAt = new Set        ();
  if (parsed.length) parsed[0].forEach((h, i) => { if (OLD_COLUMNS.includes(h.trim().toLowerCase())) oldAt.add(i); });
  const rows = oldAt.size === 0 ? parsed : parsed.map((r) => r.filter((_, i) => !oldAt.has(i)));
  const headers = rows.length ? rows[0].slice() : [...COLUMNS];
  const idx = columnIndex(headers);
  for (const col of placeholderIds ? [...COLUMNS, BENCHED_COLUMN] : COLUMNS) {
    if (!(col in idx)) {
      idx[col] = headers.length;
      headers.push(col);
    }
  }
  const loaded = rows
    .slice(1)
    .filter((r) => r.some((c) => c !== ''))
    .map((r) => {
      const cells = r.slice();
      while (cells.length < headers.length) cells.push('');
      return storyFromCells(cells, idx);
    });
  // IDs follow position, so recompute them (this also gives IDs to files that have none). `changed` = needs saving.
  // Proposed stories are never frozen.
  const stories = placeholderIds ? loaded.map((s) => (s.frozen ? { ...s, frozen: false } : s)) : renumber(loaded, initials          );
  const changed = oldAt.size > 0 || (!placeholderIds && stories !== loaded);
  return { headers, stories, hasBom: text.charCodeAt(0) === 0xfeff, changed, parsed: loaded };
}

// The text written into the User Story / User Acceptance Criteria cells (also feeds the previews).
export function storyCellText(story       )         {
  return story.rawUserStory ?? composeStory(story);
}

export function criteriaCellText(story       )         {
  return story.rawCriteria ?? composeCriteria(story.criteria);
}

export function clarificationsCellText(story       )         {
  return story.rawClarifications ?? composeClarifications(story.clarifications);
}

export function serializeBacklog(backlog         )         {
  const idx = columnIndex(backlog.headers);
  const rows = backlog.stories.map((s) => {
    const cells = s.cells.slice();
    while (cells.length < backlog.headers.length) cells.push('');
    cells[idx['ID']] = s.code;
    cells[idx['Epic']] = s.epic;
    cells[idx['Feature']] = s.feature;
    cells[idx['Title']] = s.title;
    cells[idx['User Story']] = storyCellText(s);
    cells[idx['Sprint points']] = s.points;
    cells[idx['Depends On']] = s.dependsOn.join(';');
    cells[idx['User Acceptance Criteria']] = criteriaCellText(s);
    cells[idx['Notes']] = s.notes;
    cells[idx['Frozen']] = s.frozen && s.code ? 'Yes' : '';
    cells[idx['Clarifications']] = clarificationsCellText(s);
    cells[idx['No design']] = s.noDesign ? 'Yes' : '';
    if (BENCHED_COLUMN in idx) cells[idx[BENCHED_COLUMN]] = s.benched ? 'Yes' : '';
    return cells;
  });
  return (backlog.hasBom ? BOM : '') + toCsv([backlog.headers, ...rows]);
}

// Header-only content for a brand-new backlog (BOM so Excel opens it as UTF-8).
export function newBacklogText()         {
  return BOM + toCsv([COLUMNS]);
}

// Advisory only: derived from the points, never stored. Off-scale values above 13 count too.
export function shouldSplit(story                       )          {
  return Number(story.points) > SPLIT_ABOVE;
}

const blank = (v         )          => !String(v ?? '').trim();

// Advisory completeness check. errors = incomplete (red), warnings = estimate problems (yellow).
// A cell kept as raw text counts as present.
// `problems` = dependency warnings for this story from backlogProblems().
export function storyIssues(story       , problems                    = [])                                           {
  const errors           = [];
  for (const [key, label] of [['epic', 'Epic'], ['feature', 'Feature'], ['title', 'Title']]         ) {
    if (blank(story[key])) errors.push(`${label} is missing`);
  }
  if (story.rawUserStory === null) {
    for (const [key, label] of [['asA', 'As'], ['iWant', 'I want'], ['soThat', 'So that']]         ) {
      if (key === 'asA' ? roleIsBlank(story[key]) : blank(story[key])) errors.push(`${label} is missing`);
    }
  }
  if (story.rawCriteria === null) {
    if (!story.criteria.length) errors.push('Acceptance criteria are missing');
    else if (story.criteria.some((c) => blank(c.given) || blank(c.when) || blank(c.then))) {
      errors.push('Acceptance criteria are incomplete: each needs Given, When and Then');
    }
  }
  const warnings = [...problems];
  if (blank(story.points)) warnings.push('Sprint points are missing');
  if (shouldSplit(story)) warnings.push('Consider splitting this story: estimates above 13 points are usually too big for one sprint.');
  return { errors, warnings };
}

export const NO_EPIC = '(No epic)';

// Display grouping, never stored: groups in order of first occurrence, stories in backlog order within a group.
// Blank and whitespace-only epics share one group whose `epic` is ''.
export const NO_FEATURE = '(No feature)';

// Each epic group also has `features`: the same stories split by Feature, in order of first occurrence
// (blank feature = one group whose `feature` is '').
                               
                  
                
                   
 

                            
               
                
                   
                           
 

export function groupByEpic(stories                  )              {
  const groups = new Map                                                                               ();
  for (const s of stories) {
    const epic = String(s.epic ?? '').trim();
    if (!groups.has(epic)) groups.set(epic, { epic, label: epic || NO_EPIC, stories: [], features: new Map() });
    const group = groups.get(epic) ;
    group.stories.push(s);
    const feature = String(s.feature ?? '').trim();
    if (!group.features.has(feature)) group.features.set(feature, { feature, label: feature || NO_FEATURE, stories: [] });
    group.features.get(feature) .stories.push(s);
  }
  return [...groups.values()].map((g) => ({ ...g, features: [...g.features.values()] }));
}

// The order stories are shown in (panel, Stories tab, Ctrl+Up/Down): epic, then feature. The file order is untouched.
export function displayOrder(stories                  )          {
  return groupByEpic(stories).flatMap((g) => g.features.flatMap((f) => f.stories));
}

// Bulk edit. Only defined fields are set: a blank epic or feature means no change. A frozen story is read-only in every field, so it is skipped completely.
// Returns { changed, skipped }: the stories changed, and the frozen listed ones left as they were.
export function applyBulk(
  stories         ,
  ids                     ,
  { epic, feature }                                      = {},
)                                       {
  const patch                                           = {};
  if (!blank(epic)) patch.epic = (epic          ).trim();
  if (!blank(feature)) patch.feature = (feature          ).trim();
  let changed = 0;
  let skipped = 0;
  for (const s of stories) {
    if (!ids.has(s.id)) continue;
    if (s.frozen) {
      skipped++;
      continue;
    }
    Object.assign(s, patch);
    changed++;
  }
  return { changed, skipped };
}

// Story list label: the title, or 'New story' while it is blank.
export function storyLabel(story                      )         {
  return String(story.title ?? '').trim() || 'New story';
}
