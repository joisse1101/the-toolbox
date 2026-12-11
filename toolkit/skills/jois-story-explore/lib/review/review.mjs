// GENERATED. Do not edit this copy.
// Review suggestions: the review CSV format, validation (used by the write script) and the pure logic that
// decides whether a suggestion is still current and applies it to the stories (used by the portal).
// No DOM and no file access. One row = one field edit; rows that share a Group are applied together.

                                                               
import { parseCsv, toCsv } from '../backlog/csv.mjs';
import { parseStory, roleIsBlank, parseCriteria } from '../backlog/story-text.mjs';
import { POINTS, newStory, storyCellText, emptyCriterion } from '../backlog/model.mjs';
import { renumber, commitEpics, wouldCycle } from '../backlog/ids.mjs';
import { resolveStoryRef } from '../backlog/story-ref.mjs';
import { placeAfterEpic } from '../backlog/proposals.mjs';

// A finding as the model sends it: loose until validateFindings has checked it.
                                              

// The rows applied together: a group is one unit, an ungrouped row is its own unit. `indexes` are the rows' positions in the file.
                             
              
                
                    
                    
 

                                                                                                        

                                                       

                                                                                         

// A criterion or a question found by its text: where it is, or why it is not there exactly once.
                          
               
                 
               
 

export const REVIEW_COLUMNS = [
  'Story ID', 'Field', 'Action', 'Current', 'Suggested', 'Reason', 'Area', 'Confidence', 'Group', 'Status',
];
export const FIELDS = [
  'Epic', 'Feature', 'Title', 'User Story', 'Sprint points', 'Depends On', 'User Acceptance Criteria', 'Notes', 'Clarifications',
  'Backlog', 'Story', // whole-story rows: Backlog (a move, or the backlog a new story is created in) and Story (a delete)
];
export const ACTIONS = ['replace', 'add', 'remove', 'append', 'resolve', 'add-story', 'move', 'delete'];
// Actions an older version wrote. The writer rejects them; a file that holds one still loads, and the row is shown as stale.
const LEGACY_ACTIONS = ['unlock'];
export const AREAS = ['Hierarchy', 'INVEST', 'Acceptance criteria', 'Clarification', 'Consistency'];
export const CONFIDENCES = ['ready', 'confirm'];
export const STATUSES = ['open', 'applied', 'dismissed'];

// Which actions each field accepts on an existing story. `add-story` rows (a story to create) accept any field.
const ALLOWED_ACTIONS                           = {
  Epic: ['replace'],
  Feature: ['replace'],
  Title: ['replace'],
  'User Story': ['replace'],
  'Sprint points': ['replace'],
  Notes: ['replace', 'append'],
  Clarifications: ['append', 'resolve'], // append: the question to ask, Apply adds it with an empty answer; resolve: the decision for Notes, Apply also removes the question
  'Depends On': ['add', 'remove'],
  'User Acceptance Criteria': ['add', 'replace', 'remove'],
  Backlog: ['move'], // an `add-story` row may also use it, to name the backlog the new story is created in
  Story: ['delete'],
};
// The one field each whole-story action fits.
const WHOLE_STORY_FIELD                         = { move: 'Backlog', delete: 'Story' };

// The data folder as the validator needs it: the reviewed backlog's name and every other backlog with its stories.
                             
                  
                                               
 

const NEW_ID = /^NEW-\d+$/;
const AC_LABEL = /^\s*AC(\d+)\s*:/i;
const AC_ONLY = /^\s*AC(\d+)\s*$/i; // the label alone, as a remove row's Suggested
const AC_NUMBER = /^\s*AC(\d+)\b/i; // the label alone (remove) or the start of a criterion line (replace)
const BOM = '﻿';

const str = (v         )         => (typeof v === 'string' ? v.trim() : '');
const norm = (s         )         => String(s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
const blank = (v         )          => !String(v ?? '').trim();

// ---------- CSV <-> rows ----------

export function serializeReview(rows                      )         {
  return BOM + toCsv([REVIEW_COLUMNS, ...rows.map((r) => [
    r.storyId, r.field, r.action, r.current, r.suggested, r.reason, r.area, r.confidence, r.group, r.status,
  ])]);
}

// Rows with an unknown Field/Action are skipped (counted), a bad Status reads as open.
export function parseReview(text         )                                                                                  {
  const table = parseCsv(String(text ?? ''));
  if (!table.length) return { ok: true, rows: [], skipped: 0 };
  const idx                         = {};
  table[0].forEach((h, i) => {
    const col = REVIEW_COLUMNS.find((c) => c.toLowerCase() === h.trim().toLowerCase());
    if (col && !(col in idx)) idx[col] = i;
  });
  const missing = REVIEW_COLUMNS.filter((c) => !(c in idx));
  if (missing.length) return { ok: false, error: `The review file is missing the column${missing.length > 1 ? 's' : ''} ${missing.join(', ')}.` };
  const rows              = [];
  let skipped = 0;
  for (const r of table.slice(1)) {
    if (!r.some((c) => c !== '')) continue;
    const get = (c        )         => r[idx[c]] ?? '';
    const status = get('Status').trim();
    const row            = {
      storyId: get('Story ID').trim(),
      field: get('Field').trim(),
      action: get('Action').trim(),
      current: get('Current'),
      suggested: get('Suggested'),
      reason: get('Reason'),
      area: get('Area').trim(),
      confidence: get('Confidence').trim() === 'confirm' ? 'confirm' : 'ready',
      group: get('Group').trim(),
      status: status === 'applied' || status === 'dismissed' ? status : 'open',
    };
    const legacy = LEGACY_ACTIONS.includes(row.action);
    const fieldOk = legacy ? row.field === '' : FIELDS.includes(row.field); // an old unlock row has no Field
    if (!row.storyId || !fieldOk || !(legacy || ACTIONS.includes(row.action))) {
      skipped++;
      continue;
    }
    rows.push(row);
  }
  return { ok: true, rows, skipped };
}

// ---------- story helpers ----------

export const criterionText = (c           , n        )         => `AC${n}: Given ${c.given}, when ${c.when}, then ${c.then}`;

// The live value of a field as the review's `Current` column holds it.
export function fieldValue(story       , field        )         {
  switch (field) {
    case 'Epic': return story.epic;
    case 'Feature': return story.feature;
    case 'Title': return story.title;
    case 'User Story': return storyCellText(story);
    case 'Sprint points': return story.points;
    case 'Notes': return story.notes;
    case 'Depends On': return story.dependsOn.join(';');
    default: return '';
  }
}

const hasBlankOnly = (criteria                      )          => criteria.every((c) => blank(c.given) && blank(c.when) && blank(c.then));

// One criterion line -> { given, when, then }, or null when it does not parse as exactly one criterion.
function parseOneCriterion(text        )                   {
  const r = parseCriteria(text);
  return r.ok && r.criteria.length === 1 ? r.criteria[0] : null;
}

const criterionBody = (c           )         => norm(`Given ${c.given}, when ${c.when}, then ${c.then}`);

// The criterion a replace or remove row targets, found by the text the writer recorded in `current` (the label is
// only a hint, since earlier removals renumber the criteria): the one named by the label if its text matches,
// else the only criterion with that text. { pos } is 1-based; { why } says why there is no single match.
export function locateCriterion(story       , row                                          )          {
  const wanted = norm(String(row.current ?? '').replace(AC_LABEL, ''));
  const n = Number(AC_NUMBER.exec(row.suggested)?.[1]);
  const named = story.criteria[n - 1];
  if (named && criterionBody(named) === wanted) return { pos: n };
  const hits = story.criteria.flatMap((c, i) => (criterionBody(c) === wanted ? [i + 1] : []));
  if (hits.length === 1) return { pos: hits[0] };
  return { why: hits.length ? `AC${n} matches ${hits.length} criteria with the same text` : `AC${n} was edited or removed since the review` };
}

// The pairs of a story's Clarifications as the story read numbers them: n = position among the pairs that are not blank.
const readPairs = (story       )                          => story.clarifications.filter((p) => !blank(p.q) || !blank(p.a));

// The pair a resolve row targets, found by the question text the writer recorded in `current` (a removal renumbers the
// pairs, so a number would not hold). { index } is the position in story.clarifications; { why } says why there is no
// single match.
export function locatePair(story       , row                            )          {
  const wanted = norm(row.current);
  const hits = story.clarifications.flatMap((p, i) => (norm(p.q) === wanted ? [i] : []));
  if (hits.length === 1) return { index: hits[0] };
  return { why: hits.length ? 'several questions have the same text' : 'the question was edited or removed since the suggestion' };
}

// A resolve row's effect: its Suggested text goes to the end of Notes on a new line, and the question is removed.
function resolvePair(story       , row           )        {
  const found = locatePair(story, row);
  const v = row.suggested.trim();
  return {
    ...story,
    notes: story.notes.trim() ? `${story.notes.replace(/\s+$/, '')}\n${v}` : v,
    clarifications: story.clarifications.filter((_, i) => i !== found.index),
  };
}

const sameCriterion = (a           , b           )          => norm(a.given) === norm(b.given) && norm(a.when) === norm(b.when) && norm(a.then) === norm(b.then);

// A resolve finding names its pair by number, as a number or as the digits ("2", "Q2"); NaN when it names none.
const pairNumber = (v         )         => (typeof v === 'number' ? v : Number(/^\s*Q?(\d+)\s*$/i.exec(String(v ?? ''))?.[1]));

// ---------- validation (the write script runs this on the model's findings) ----------

// findings: [{ storyId, field, action, suggested, reason, area, confidence, group }]. Returns every problem found.
// A finding on a frozen story is rejected. A finding may carry `storyTitle` (the Title of the story it
// names) and a Depends On finding `targetTitle` (the Title of the story in Suggested): a Title that is given is checked against the
// backlog, and with `requireTitles` it must be given. The Titles are not part of the stored row.
// `dataFolder` (the reviewed backlog's name and the other backlogs) lets a move or a split's new story name another
// backlog, and a Depends On add name a story of another backlog; without it those rows are rejected as unchecked and
// a Depends On add may name only a story of this backlog.
export function validateFindings(
  findings         ,
  backlog                      ,
  { requireTitles = false, dataFolder }                                                       = {},
)           {
  if (!Array.isArray(findings)) return ['The input must be a JSON array of findings.'];
  const errors           = [];
  const stories = backlog.stories;
  const byCode = new Map                 ();
  for (const s of stories) if (s.code) byCode.set(s.code, [...(byCode.get(s.code) ?? []), s]);
  const others = dataFolder?.others ?? [];
  const otherCodes = new Set(others.flatMap((o) => o.stories.map((s) => s.code)).filter(Boolean));
  const holdsStory = (code        )          => byCode.has(code) || otherCodes.has(code);

  const rows = (findings                                  ).map((f) => ({
    storyId: str(f?.storyId), field: str(f?.field), action: str(f?.action), suggested: str(f?.suggested),
    reason: str(f?.reason), area: str(f?.area), confidence: str(f?.confidence), group: str(f?.group),
    storyTitle: str(f?.storyTitle), targetTitle: str(f?.targetTitle), pair: pairNumber(f?.pair),
  }));
  const refOf = (s       ) => ({ code: s.code, title: s.title, epic: s.epic, feature: s.feature });
  const refs = stories.filter((s) => s.code).map(refOf);
  // Every story a Depends On entry may name: this backlog's and, with the data folder, the other backlogs'.
  const linkRefs = [...refs, ...others.flatMap((o) => o.stories.filter((s) => s.code).map(refOf))];

  // New stories declared per group, for Depends On targets and the Title check.
  const newIds = new Map                     (); // group -> Set of NEW ids
  const newTitles = new Map                 (); // group|id -> true
  for (const r of rows) {
    if (r.action !== 'add-story' || !NEW_ID.test(r.storyId)) continue;
    if (!newIds.has(r.group)) newIds.set(r.group, new Set());
    newIds.get(r.group) .add(r.storyId);
    if (r.field === 'Title' && r.suggested) newTitles.set(`${r.group}|${r.storyId}`, true);
  }
  // Findings per story: a story with a move or a delete takes no other finding.
  const findingsOn = new Map                ();
  for (const r of rows) findingsOn.set(r.storyId, (findingsOn.get(r.storyId) ?? 0) + 1);
  const backlogRowOf = new Set        (); // group|id of the new stories that already have a Backlog row

  rows.forEach((r, i) => {
    const at = `Finding ${i + 1}${r.storyId ? ` (${r.storyId} ${r.field})` : ''}`;
    const bad = (msg        )         => errors.push(`${at}: ${msg}`);

    if (!FIELDS.includes(r.field)) bad(`Field "${r.field}" is not one of ${FIELDS.join(', ')}.`);
    if (!ACTIONS.includes(r.action)) bad(`Action "${r.action}" is not one of ${ACTIONS.join(', ')}.`);
    if (!AREAS.includes(r.area)) bad(`Area "${r.area}" is not one of ${AREAS.join(', ')}.`);
    if (!CONFIDENCES.includes(r.confidence)) bad(`Confidence "${r.confidence}" is not one of ${CONFIDENCES.join(', ')}.`);
    if (!r.suggested && r.action !== 'delete') bad('Suggested is empty: every finding must carry a field edit.');
    if (!r.reason) bad('Reason is empty.');
    if (!r.storyId) {
      bad('Story ID is empty.');
      return;
    }

    // A backlog named by a move, or by a split's new story: another backlog of the data folder.
    const checkTarget = (target        )       => {
      if (!dataFolder) bad(`the backlog ${target} cannot be checked: the data folder was not given.`);
      else if (target === dataFolder.backlog) bad(`${target} is the reviewed backlog: name another backlog of the data folder.`);
      else if (!others.some((o) => o.name === target)) bad(`${target} is not a backlog of the data folder (the others are ${others.map((o) => o.name).join(', ') || 'none'}).`);
    };

    const isNew = r.action === 'add-story';
    let story               = null;
    if (isNew) {
      if (!NEW_ID.test(r.storyId)) bad(`an add-story row needs a Story ID like NEW-1, not "${r.storyId}".`);
      if (!r.group) bad('an add-story row needs a Group.');
      else if (!newTitles.get(`${r.group}|${r.storyId}`)) bad(`new story ${r.storyId} in group "${r.group}" has no Title row.`);
      if (r.field === 'Backlog') {
        const own = `${r.group}|${r.storyId}`;
        if (backlogRowOf.has(own)) bad(`new story ${r.storyId} has more than one Backlog row: it is created in one backlog.`);
        backlogRowOf.add(own);
      }
    } else {
      if (NEW_ID.test(r.storyId)) bad(`${r.storyId} is a new-story ID, so the Action must be add-story.`);
      const ref = resolveStoryRef(refs, { id: r.storyId, title: r.storyTitle }, { required: requireTitles });
      if (!ref.ok) {
        bad(ref.message);
        return;
      }
      const matches = byCode.get(r.storyId) ?? [];
      if (!matches.length) bad(`the backlog has no story ${r.storyId}.`);
      else if (matches.length > 1) bad(`${r.storyId} is held by more than one story.`);
      else story = matches[0];
      if (story?.frozen) bad(`${r.storyId} is frozen: leave it out of the review and suggest a superseding story in the report.`);
      if (FIELDS.includes(r.field) && ACTIONS.includes(r.action) && !ALLOWED_ACTIONS[r.field].includes(r.action)) {
        const only = WHOLE_STORY_FIELD[r.action];
        bad(`Action ${r.action} does not fit Field ${r.field}${only ? `: ${r.action} fits only ${only}` : ` (allowed: ${ALLOWED_ACTIONS[r.field].join(', ')})`}.`);
      }
      if (r.action === 'move' || r.action === 'delete') {
        if (r.confidence !== 'confirm') bad(`a ${r.action} is always confirm, so the user decides at Apply.`);
        if (r.group) bad(`a ${r.action} row takes no Group.`);
        if (r.action === 'delete' && r.suggested) bad('a delete row has an empty Suggested: there is no new value to suggest.');
        if ((findingsOn.get(r.storyId) ?? 0) > 1) bad(`${r.storyId} is ${r.action === 'move' ? 'moved' : 'deleted'}, and a ${r.action === 'move' ? 'moved' : 'deleted'} story takes no other suggestion in the same review.`);
      }
    }

    // Value checks per field.
    if (r.suggested && FIELDS.includes(r.field)) {
      if (r.field === 'Backlog') {
        if (r.action === 'move' || isNew) checkTarget(r.suggested);
      } else if (r.field === 'User Story') {
        const us = parseStory(r.suggested);
        if (!us.ok || roleIsBlank(us.asA) || blank(us.iWant) || blank(us.soThat)) bad('User Story must read "As a ..., I want ..., so that ...".');
      } else if (r.field === 'Sprint points') {
        if (!POINTS.map(String).includes(r.suggested)) bad(`Sprint points must be one of ${POINTS.join(', ')}.`);
      } else if (r.field === 'User Acceptance Criteria' && r.action === 'remove') {
        const m = AC_ONLY.exec(r.suggested);
        if (!m) bad('a remove on User Acceptance Criteria takes just the label of the criterion, e.g. "AC4".');
        else if (story && (story.rawCriteria !== null || hasBlankOnly(story.criteria) || Number(m[1]) < 1 || Number(m[1]) > story.criteria.length)) {
          bad(`${r.storyId} has no criterion AC${m[1]} that can be removed.`);
        }
      } else if (r.field === 'User Acceptance Criteria') {
        if (!parseOneCriterion(r.suggested)) bad('User Acceptance Criteria must be one line: "AC<n>: Given ..., when ..., then ...".');
        if (r.action === 'replace' && story) {
          const m = AC_LABEL.exec(r.suggested);
          if (!m) bad('a replace on User Acceptance Criteria must start with the label of the criterion to replace, e.g. "AC3:".');
          else if (story.rawCriteria !== null) bad(`${r.storyId}'s User Acceptance Criteria cell is free text, so a single criterion cannot be replaced.`);
          else if (Number(m[1]) < 1 || Number(m[1]) > story.criteria.length || hasBlankOnly(story.criteria)) bad(`${r.storyId} has no criterion AC${m[1]}.`);
        }
        if (r.action === 'add' && story && story.rawCriteria !== null) bad(`${r.storyId}'s User Acceptance Criteria cell is free text, so a criterion cannot be added.`);
      } else if (r.field === 'Clarifications') {
        const resolve = r.action === 'resolve';
        if (r.group) bad('a Clarifications row takes no Group.');
        if (/^\s*[QA]\d+\s*:/im.test(r.suggested)) bad(resolve ? 'Suggested is the decision for Notes, without a "Q<n>:" or "A<n>:" label.' : 'Suggested is the question text alone, without a "Q<n>:" label.');
        if (story && story.rawClarifications !== null) bad(`${r.storyId}'s Clarifications cell is free text, so a question cannot be ${resolve ? 'resolved' : 'added'}.`);
        else if (resolve && story) {
          const count = readPairs(story).length;
          if (!Number.isInteger(r.pair)) bad('a resolve row names the question by its number in "pair", e.g. 2.');
          else if (r.pair < 1 || r.pair > count) bad(`${r.storyId} has ${count ? `no question ${r.pair} (it has ${count})` : 'no questions'}.`);
        }
      } else if (r.field === 'Depends On') {
        const target = r.suggested;
        const inGroup = r.group && newIds.get(r.group)?.has(target);
        if (r.action === 'remove') {
          // A remove deletes an entry the story lists, whether or not a story holds it (a missing code, itself, a NEW-<n>).
          if (story && !story.dependsOn.includes(target)) bad(`${r.storyId} does not depend on ${target}.`);
          else if (holdsStory(target) && target !== r.storyId) {
            const named = resolveStoryRef(linkRefs, { id: target, title: r.targetTitle }, { required: requireTitles, key: 'targetTitle' });
            if (!named.ok) bad(`Suggested: ${named.message}`);
          }
        } else if (target === r.storyId) bad('a story cannot depend on itself.');
        else if (NEW_ID.test(target)) {
          if (!inGroup) bad(`${target} is not a new story in group "${r.group}".`);
        } else {
          const named = resolveStoryRef(linkRefs, { id: target, title: r.targetTitle }, { required: requireTitles, key: 'targetTitle' });
          if (!named.ok) bad(`Suggested: ${named.message}`);
          else if (!holdsStory(target)) bad(`${target} is not a story in the backlog${dataFolder ? ' or in another backlog of the data folder' : ''}.`);
        }
      }
    }
  });

  // A group is applied as one unit, so every row in it needs the user's confirmation.
  const groups = new Map                     ();
  rows.forEach((r) => {
    if (r.group) groups.set(r.group, [...(groups.get(r.group) ?? []), r]);
  });
  for (const [g, list] of groups) {
    if (list.some((r) => r.confidence !== 'confirm')) errors.push(`Group "${g}": every row in a group must have Confidence confirm.`);
  }
  return errors;
}

// Adds Current (from the backlog as read) and Status open. Assumes validateFindings found no errors.
// A move's Current is the reviewed backlog's name (`dataFolder.backlog`), a delete's the story's Title.
export function fillCurrent(findings                    , backlog                      , dataFolder                              )              {
  const byCode = new Map(backlog.stories.filter((s) => s.code).map((s) => [s.code, s]));
  return findings.map((f) => {
    const row            = {
      storyId: str(f.storyId), field: str(f.field), action: str(f.action), current: '', suggested: str(f.suggested),
      reason: str(f.reason), area: str(f.area), confidence: str(f.confidence)                           , group: str(f.group), status: 'open', // validateFindings checked the confidence
    };
    const story = byCode.get(row.storyId);
    if (row.action === 'move') {
      row.current = dataFolder?.backlog ?? '';
      return row;
    }
    if (row.action === 'delete') {
      row.current = story?.title ?? '';
      return row;
    }
    if (story && row.action === 'resolve') {
      row.current = readPairs(story)[pairNumber(f.pair) - 1]?.q ?? '';
      return row;
    }
    if (!story || row.action === 'add' || row.action === 'add-story' || row.field === 'Clarifications') return row;
    if (row.field === 'User Acceptance Criteria') {
      const n = Number(AC_NUMBER.exec(row.suggested)?.[1]);
      const c = story.criteria[n - 1];
      row.current = c ? criterionText(c, n) : '';
    } else {
      row.current = fieldValue(story, row.field);
    }
    return row;
  });
}

const rowKey = (r           )         => [r.storyId, r.field, r.action, r.suggested].join('\u0000');

// A re-run replaces the rows, but a row identical to one already decided keeps its Status.
export function mergeStatus(newRows                      , oldRows                      )              {
  const old = new Map(oldRows.map((r) => [rowKey(r), r.status]         ));
  return newRows.map((r) => {
    const status = old.get(rowKey(r));
    return status ? { ...r, status } : r;
  });
}

// ---------- portal side: is a suggestion still current, and apply it ----------

const findStory = (stories                  , code        )               => {
  const hits = stories.filter((s) => s.code === code);
  return hits.length === 1 ? hits[0] : null;
};

// { state: 'open' }, { state: 'stale', why } or { state: 'frozen' } (current, but its story is frozen, so it can never
// be applied). add-story rows are never stale on their own (their group decides).
// An old unlock row is always stale: a story cannot be unlocked or unfrozen any more.
// `backlogs` are the names of the data folder's backlogs: with it a move is stale when its target is not one of them
// (without it the target is not checked). A move or a delete of a frozen story is frozen.
export function suggestionState(row           , stories                  , backlogs                    )                  {
  if (LEGACY_ACTIONS.includes(row.action)) return { state: 'stale', why: 'unlock rows are no longer used: a frozen story cannot be unfrozen' };
  const base = editState(row, stories, backlogs);
  if (base.state === 'open' && row.action !== 'add-story' && findStory(stories, row.storyId)?.frozen) return { state: 'frozen' };
  return base;
}

function editState(row           , stories                  , backlogs                    )                  {
  if (row.action === 'add-story') return { state: 'open' };
  const story = findStory(stories, row.storyId);
  if (!story) return { state: 'stale', why: `${row.storyId} no longer exists or was renumbered` };
  const stale = (why        )                  => ({ state: 'stale', why });

  if (row.action === 'delete') return { state: 'open' };
  if (row.action === 'move') {
    return backlogs && !backlogs.includes(row.suggested) ? stale(`the backlog ${row.suggested} no longer exists`) : { state: 'open' };
  }

  if (row.field === 'Depends On') {
    const has = story.dependsOn.includes(row.suggested);
    if (row.action === 'add' && has) return stale(`already depends on ${row.suggested}`);
    if (row.action === 'remove' && !has) return stale(`no longer depends on ${row.suggested}`);
    return { state: 'open' };
  }
  if (row.field === 'User Acceptance Criteria') {
    if (story.rawCriteria !== null) return stale('the criteria are free text');
    if (row.action === 'remove') {
      const found = locateCriterion(story, row);
      return found.pos ? { state: 'open' } : stale(found.why ?? '');
    }
    const wanted = parseOneCriterion(row.suggested);
    if (!wanted) return stale('the suggested criterion is not valid');
    if (row.action === 'add') {
      return story.criteria.some((c) => sameCriterion(c, wanted)) ? stale('that criterion already exists') : { state: 'open' };
    }
    const found = locateCriterion(story, row);
    return found.pos ? { state: 'open' } : stale(found.why ?? '');
  }
  if (row.field === 'Clarifications') {
    if (story.rawClarifications !== null) return stale('the Clarifications are free text');
    if (row.action === 'resolve') {
      if (norm(story.notes).includes(norm(row.suggested))) return stale('Notes already contain this text');
      const found = locatePair(story, row);
      return found.why ? stale(found.why) : { state: 'open' };
    }
    return story.clarifications.some((p) => norm(p.q) === norm(row.suggested)) ? stale('this question was already asked') : { state: 'open' };
  }
  if (row.action === 'append') {
    return norm(story.notes).includes(norm(row.suggested)) ? stale('Notes already contain this text') : { state: 'open' };
  }
  if (norm(fieldValue(story, row.field)) !== norm(row.current)) return stale(`${row.field} was edited since the review`);
  return { state: 'open' };
}

// Units shown and applied together: a group is one unit, an ungrouped row is its own unit.
export function unitsOf(rows                      )               {
  const units               = [];
  const byGroup = new Map                    ();
  rows.forEach((row, index) => {
    if (row.status !== 'open') return;
    if (!row.group) {
      units.push({ key: `row-${index}`, group: '', rows: [row], indexes: [index] });
      return;
    }
    if (!byGroup.has(row.group)) {
      const u = { key: `group-${row.group}`, group: row.group, rows: [], indexes: [] };
      byGroup.set(row.group, u);
      units.push(u);
    }
    byGroup.get(row.group) .rows.push(row);
    byGroup.get(row.group) .indexes.push(index);
  });
  return units;
}

// { state: 'open' }, { state: 'stale', why } or { state: 'frozen' } for a whole unit (stale wins over frozen).
// `backlogs` as for suggestionState.
export function unitState(unit            , stories                  , backlogs                    )                  {
  let frozen = false;
  for (const row of unit.rows) {
    const s = suggestionState(row, stories, backlogs);
    if (s.state === 'stale') return s;
    if (s.state === 'frozen') frozen = true;
  }
  return frozen ? { state: 'frozen' } : { state: 'open' };
}

// A row this module does not apply as an edit of the one backlog: a move, a delete, or a split's new story in another
// backlog. The viewer applies these by its own paths (the migration, the delete, splitAcrossBacklogs).
const needsOwnPath = (r           )          => r.action === 'move' || r.action === 'delete' || r.field === 'Backlog';

// Why Accept all leaves a unit alone before trying it, or null when it may be tried: a `confirm` default needs a
// human check (so does a move, a delete or a split into another backlog), and a frozen story cannot be edited.
function skipReason(unit            , stories                  )                    {
  if (unit.rows.some((r) => r.confidence === 'confirm' || needsOwnPath(r))) return 'check';
  return unitState(unit, stories).state === 'frozen' ? 'frozen' : null;
}

// Accept all: apply the units in order, each on the stories the previous one left. A unit that is skipped, stale or
// refused stays open and the run goes on. Returns { stories, applied: [units], skipped: [{ unit, reason }] } with
// reason `check`, `frozen` or `failed`; `stories` is the input when nothing was applied. `initials` are the backlog's.
export function acceptAll(
  stories         ,
  units                       ,
  headers                   ,
  initials        ,
  otherCodes                      = new Set(),
)                                                                                                   {
  let current = stories;
  const applied               = [];
  const skipped                                             = [];
  for (const unit of units) {
    const reason = skipReason(unit, current);
    if (reason) {
      skipped.push({ unit, reason });
      continue;
    }
    const result              = unitState(unit, current).state === 'stale' ? { error: 'stale' } : applySuggestions(current, unit.rows, headers, initials, otherCodes);
    if ('error' in result) {
      skipped.push({ unit, reason: 'failed' });
      continue;
    }
    current = result.stories;
    applied.push(unit);
  }
  return { stories: current, applied, skipped };
}

const SKIP_LABEL                             = { frozen: 'frozen story', check: 'needs a check', failed: 'could not be applied' };

// One line for the end of an Accept all run: how many were applied and how many stayed open, by reason.
export function acceptSummaryText(appliedCount        , skipped                                   )         {
  const applied = `Applied ${appliedCount}.`;
  if (!skipped.length) return applied;
  const counts = new Map                    ();
  for (const { reason } of skipped) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  const why = (Object.keys(SKIP_LABEL)                ).filter((r) => counts.has(r)).map((r) => `${counts.get(r)} ${SKIP_LABEL[r]}`).join(', ');
  return `${applied} Left ${skipped.length} open (${why}).`;
}

// The position of the criterion a unit's single replace or remove row targets in the story, or null for anything
// else (an add, another field, a split group, a criterion that cannot be found). The story form shows such a unit
// under that criterion.
export function criterionNumberOf(unit            , story       )                {
  const row = unit.rows[0];
  if (unit.group || row.field !== 'User Acceptance Criteria' || (row.action !== 'replace' && row.action !== 'remove')) return null;
  if (story.rawCriteria !== null) return null;
  return locateCriterion(story, row).pos ?? null;
}

// The row as the screen shows it: the AC<n> labels are generated numbers, so a criterion row shows the number its
// criterion has now (a replace or remove) or will get (an add: the end of the list), not the one the review saw.
// A move reads "Move to <backlog>" and a delete "Delete story" (the Title stays in `current`).
// Display only: the stored row, and so the matching, is untouched.
export function displayRow(row           , stories                  )            {
  if (row.action === 'move') return { ...row, suggested: `Move to ${row.suggested}` };
  if (row.action === 'delete') return { ...row, suggested: 'Delete story' };
  if (row.field !== 'User Acceptance Criteria' || !['replace', 'remove', 'add'].includes(row.action)) return row;
  const story = findStory(stories, row.storyId);
  if (!story || story.rawCriteria !== null) return row;
  const pos = row.action === 'add'
    ? (hasBlankOnly(story.criteria) ? 1 : story.criteria.length + 1)
    : locateCriterion(story, row).pos;
  if (!pos) return row;
  const relabel = (text        )         => text.replace(AC_NUMBER, `AC${pos}`);
  return { ...row, current: relabel(row.current), suggested: relabel(row.suggested) };
}

function editExisting(story       , row           )        {
  const v = row.suggested.trim();
  switch (row.field) {
    case 'Epic': return { ...story, epic: v };
    case 'Feature': return { ...story, feature: v };
    case 'Title': return { ...story, title: v };
    case 'Sprint points': return { ...story, points: v };
    case 'Notes':
      return { ...story, notes: row.action === 'append' && story.notes.trim() ? `${story.notes.replace(/\s+$/, '')}\n${v}` : v };
    case 'Clarifications':
      return row.action === 'resolve' ? resolvePair(story, row) : { ...story, clarifications: [...story.clarifications, { q: v, a: '' }] };
    case 'User Story': {
      const us = parseStory(v);
      if (!us.ok) return story; // suggestionState does not parse it; a text that does not read as a story changes nothing
      return { ...story, asA: us.asA, iWant: us.iWant, soThat: us.soThat, rawUserStory: null };
    }
    case 'User Acceptance Criteria': {
      // Found by text; rows of one unit edited in sequence may no longer match, so fall back to the labelled slot.
      const n = locateCriterion(story, row).pos ?? Number((AC_NUMBER.exec(v)                   )[1]);
      if (row.action === 'remove') {
        const left = story.criteria.filter((_, i) => i !== n - 1);
        return { ...story, criteria: left.length ? left : [emptyCriterion()] }; // a story always keeps one (blank) row
      }
      const c = parseOneCriterion(v);
      if (!c) return story; // suggestionState already refused a row whose criterion is not valid
      if (row.action === 'replace') {
        return { ...story, criteria: story.criteria.map((x, i) => (i === n - 1 ? { ...c } : x)) };
      }
      const base = hasBlankOnly(story.criteria) ? [] : story.criteria;
      return { ...story, criteria: [...base, { ...c }] };
    }
    default: return story;
  }
}

function buildNewStory(headers                   , rows                      , original                   )        {
  const s = newStory(headers);
  if (original) {
    s.epic = original.epic;
    s.feature = original.feature;
  }
  const criteria              = [];
  for (const row of rows) {
    const v = row.suggested.trim();
    switch (row.field) {
      case 'Epic': s.epic = v; break;
      case 'Feature': s.feature = v; break;
      case 'Title': s.title = v; break;
      case 'Sprint points': s.points = v; break;
      case 'Notes': s.notes = s.notes ? `${s.notes}\n${v}` : v; break;
      case 'Clarifications': s.clarifications = [...s.clarifications, { q: v, a: '' }]; break;
      case 'User Story': {
        const us = parseStory(v);
        if (us.ok) {
          s.asA = us.asA;
          s.iWant = us.iWant;
          s.soThat = us.soThat;
        }
        break;
      }
      case 'User Acceptance Criteria': {
        const c = parseOneCriterion(v);
        if (c) criteria.push({ ...c });
        break;
      }
      default: break;
    }
  }
  if (criteria.length) s.criteria = criteria;
  s.codedEpic = s.epic;
  return s;
}

// The error for a row that is not an edit of this backlog, or null.
function ownPathError(row           )                {
  if (row.action === 'move') return 'Cannot apply: a move is applied by migrating the story to its backlog, not as an edit of this one.';
  if (row.action === 'delete') return 'Cannot apply: a delete is applied by deleting the story, not as an edit of its fields.';
  if (row.field === 'Backlog') return 'Cannot apply: a new story in another backlog is created in that backlog, not in this one.';
  return null;
}

// The error for a row whose suggestion is stale or whose story is frozen, or null.
function stateError(row           , stories                  )                {
  const s = suggestionState(row, stories);
  if (s.state === 'stale') return `Cannot apply: ${s.why}.`;
  if (s.state === 'frozen') return `Cannot apply: ${row.storyId} is frozen and cannot be edited.`;
  return null;
}

// Apply the rows of one unit (one row, or a whole group) to the stories. Pure: returns { stories } or { error }
// and never changes the input. Edits go through the same helpers as manual edits (commitEpics / renumber), so IDs
// and Depends On links keep following their stories. `initials` are the backlog's.
// A unit that holds a move, a delete or a `Backlog` row is refused here: the viewer applies it by its own path.
// `otherCodes` are the codes of the data folder's other backlogs' stories: a Depends On `add` that names one is added as the
// text of the code, as a manual edit adds a link to another backlog's story (without it such a link is refused as a missing story).
export function applySuggestions(
  stories         ,
  rows                      ,
  headers                   ,
  initials        ,
  otherCodes                      = new Set(),
)              {
  for (const row of rows) {
    const refused = ownPathError(row) ?? stateError(row, stories);
    if (refused) return { error: refused };
  }

                           
                             
                   
                   
                  
   
  const idOf = (code        )                     => findStory(stories, code)?.id;
  const edits = new Map                                 (); // story id -> rows
  const newGroups = new Map                               (); // group|NEW-n -> { rows, anchor id }
  const depRows                  = []; // { fromId | newKey, action, targetId | targetNew }
  const firstExisting = rows.find((r) => r.action !== 'add-story');
  const anchorId = firstExisting ? idOf(firstExisting.storyId) : undefined;

  for (const row of rows) {
    if (row.action === 'add-story') {
      const key = `${row.group}|${row.storyId}`;
      if (!newGroups.has(key)) newGroups.set(key, { rows: [] });
      newGroups.get(key) .rows.push(row);
    } else if (row.field === 'Depends On') {
      depRows.push({ from: idOf(row.storyId), action: row.action, target: row.suggested, group: row.group });
    } else {
      const id = idOf(row.storyId);
      edits.set(id, [...(edits.get(id) ?? []), row]);
    }
  }

  // Edit existing stories (criterion replaces before adds so AC labels still mean what the review saw).
  const epicChanged = new Set        ();
  let next = stories.map((s) => {
    const list = edits.get(s.id);
    if (!list) return s;
    // Labels mean what the review saw: replace first, then removes from the last criterion up, then adds.
    const rank = (r           )         => (r.action === 'replace' ? 0 : r.action === 'remove' ? 1 : 2);
    const label = (r           )         => Number(AC_NUMBER.exec(r.suggested)?.[1] ?? 0);
    const ordered = [...list].sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? label(b) - label(a) : 0));
    let out = s;
    for (const row of ordered) {
      out = editExisting(out, row);
      if (row.field === 'Epic') epicChanged.add(s.id);
    }
    return out;
  });

  // Create the new stories (they take the Epic and Feature of the story the group narrows).
  const created = new Map               (); // group|NEW-n -> story
  const original = next.find((s) => s.id === anchorId);
  for (const [key, { rows: newRows }] of newGroups) {
    const fields = newRows.filter((r) => r.field !== 'Depends On');
    const s = buildNewStory(headers, fields, original);
    created.set(key, s);
    next = [...next, s];
  }

  next = commitEpics(next, epicChanged, initials);
  next = renumber(next, initials);

  // Depends On last, once every story has its final code. Targets are resolved by story, not by old code.
  const codeOf = (id                    )         => next.find((s) => s.id === id)?.code ?? '';
  const links                  = [...depRows];
  for (const [key, { rows: newRows }] of newGroups) {
    for (const r of newRows.filter((x) => x.field === 'Depends On')) {
      links.push({ from: created.get(key)?.id, action: 'add', target: r.suggested, group: r.group });
    }
  }
  const resolved = links.map((l) => ({
    ...l,
    targetId: NEW_ID.test(l.target) ? created.get(`${l.group}|${l.target}`)?.id : idOf(l.target),
  }));
  // Existing codes may have changed in the renumber above, so look targets up by story id captured before.
  for (const l of resolved) {
    const fromCode = codeOf(l.from);
    if (l.action === 'remove' && !l.targetId) {
      // No story holds the entry (a missing code or a NEW-<n>): remove the text the story lists.
      next = next.map((s) => (s.id === l.from ? { ...s, dependsOn: s.dependsOn.filter((c) => c !== l.target), ambiguous: s.ambiguous.filter((c) => c !== l.target) } : s));
      continue;
    }
    if (l.action === 'add' && !l.targetId && otherCodes.has(l.target)) {
      if (!fromCode) return { error: 'Cannot apply: a dependency needs both stories to have an ID (set their Epic).' };
      next = next.map((s) => (s.id === l.from && !s.dependsOn.includes(l.target) ? { ...s, dependsOn: [...s.dependsOn, l.target] } : s));
      continue;
    }
    const toCode = codeOf(l.targetId);
    if (!fromCode || !toCode) return { error: 'Cannot apply: a dependency needs both stories to have an ID (set their Epic).' };
    if (l.action === 'add') {
      if (wouldCycle(next, fromCode, toCode)) return { error: `Cannot apply: ${fromCode} depending on ${toCode} would create a dependency cycle.` };
      next = next.map((s) => (s.id === l.from && !s.dependsOn.includes(toCode) ? { ...s, dependsOn: [...s.dependsOn, toCode] } : s));
    } else {
      next = next.map((s) => (s.id === l.from ? { ...s, dependsOn: s.dependsOn.filter((c) => c !== toCode), ambiguous: s.ambiguous.filter((c) => c !== toCode) } : s));
    }
  }
  return { stories: next, createdIds: [...created.values()].map((s) => s.id) };
}

// A backlog a split may create stories in: its name (as a `Backlog` row writes it), its stories, its own headers (the
// source's are used when absent) and its initials.
                              
               
                   
                              
                   
 

                         
                                                                                                               
                      

// Apply a split group whose new stories may go to other backlogs: a new story with a `Backlog` row is created in that
// target, the others in the source as applySuggestions creates them. `source` is the reviewed backlog's stories,
// `headers` and `initials` its own. The original is narrowed, each remote new story is built from its rows and placed
// in its target as a migrated story is (after the last story of its Epic, numbered with the target's initials), and the
// group's Depends On rows then name the final codes, also between backlogs.
// `otherCodes` are the codes of the other backlogs' stories, as for applySuggestions: a link to one that is not a target is kept as text.
// Pure: nothing is changed in the input. Returns the source's stories, `createdIds` (the new stories kept in the source)
// and, for each target that gained stories, its new list and the stories created (with their final IDs); or { error } and
// nothing is applied, for example when a target is not given.
export function splitAcrossBacklogs(args   
                  
                                  
                             
                             
                   
                                   
 )              {
  const { source, targets, rows, headers, initials, otherCodes = new Set        () } = args;
  const keyOf = (r           )         => `${r.group}|${r.storyId}`;
  const remoteTarget = new Map                (); // group|NEW-n -> name of the backlog it is created in
  for (const r of rows) if (r.action === 'add-story' && r.field === 'Backlog') remoteTarget.set(keyOf(r), r.suggested.trim());

  for (const row of rows) {
    const refused = row.action === 'move' || row.action === 'delete' ? ownPathError(row) : stateError(row, source);
    if (refused) return { error: refused };
  }
  const byName = new Map(targets.map((t) => [t.name, t]         ));
  for (const name of new Set(remoteTarget.values())) {
    if (!byName.has(name)) return { error: `Cannot apply: the backlog ${name} is not available.` };
  }

  // The rows of a remote new story, and the links that name one, wait until every story has its final code.
  const isRemote = (r           )          => r.action === 'add-story' && remoteTarget.has(keyOf(r));
  const linksRemote = (r           )          => r.field === 'Depends On' && r.action !== 'remove' && remoteTarget.has(`${r.group}|${r.suggested}`);
  const deferred = rows.filter((r) => isRemote(r) || linksRemote(r));
  const local = rows.filter((r) => !deferred.includes(r));

  const applied = applySuggestions(source, local, headers, initials, otherCodes);
  if ('error' in applied) return applied;
  const localKeys = [...new Set(local.filter((r) => r.action === 'add-story').map(keyOf))]; // in the order applySuggestions creates them
  const localId = new Map(localKeys.map((k, i) => [k, applied.createdIds[i]]         ));
  const anchor = rows.find((r) => r.action !== 'add-story');
  const anchorId = anchor ? findStory(source, anchor.storyId)?.id : undefined;
  const original = applied.stories.find((s) => s.id === anchorId);

  // Build each remote new story and place it in its target.
  let nextId = Math.max(0, ...applied.stories.map((s) => s.id), ...targets.flatMap((t) => t.stories.map((s) => s.id))) + 1;
  const made = new Map               (); // group|NEW-n -> the story, as built
  for (const [key, name] of remoteTarget) {
    const target = byName.get(name)               ; // checked above
    const fields = rows.filter((r) => isRemote(r) && keyOf(r) === key && r.field !== 'Depends On' && r.field !== 'Backlog');
    made.set(key, { ...buildNewStory(target.headers ?? headers, fields, original), id: nextId++ });
  }
  const placed = new Map                 (); // target name -> its list with the new stories
  for (const target of targets) {
    const mine = [...made].filter(([key]) => remoteTarget.get(key) === target.name).map(([, s]) => s);
    if (mine.length) placed.set(target.name, placeAfterEpic(target.stories, mine, target.initials));
  }

  // Depends On last. Every story is found by its id, because its code may have changed in the renumbers above.
  let list = applied.stories;
  const lists = new Map(placed);
  const everyStory = [...source, ...targets.flatMap((t) => t.stories)];
  const finalCode = (id                    )         => [list, ...lists.values()].flat().find((s) => s.id === id)?.code ?? '';
  const targetId = (r           )                     => {
    const t = r.suggested;
    if (NEW_ID.test(t)) return made.get(`${r.group}|${t}`)?.id ?? localId.get(`${r.group}|${t}`);
    return everyStory.find((s) => s.code === t)?.id;
  };
  for (const r of deferred.filter((x) => x.field === 'Depends On')) {
    const fromId = r.action === 'add-story'
      ? (made.get(keyOf(r))?.id ?? localId.get(keyOf(r)))
      : findStory(source, r.storyId)?.id;
    const fromCode = finalCode(fromId);
    const toId = targetId(r);
    const toCode = toId === undefined && otherCodes.has(r.suggested) ? r.suggested : finalCode(toId); // a story of a backlog the split does not write to
    if (!fromCode || !toCode) return { error: 'Cannot apply: a dependency needs both stories to have an ID (set their Epic).' };
    const addTo = (s       )        => (s.id === fromId && !s.dependsOn.includes(toCode) ? { ...s, dependsOn: [...s.dependsOn, toCode] } : s);
    const sameList = (stories                  )          => stories.some((s) => s.id === fromId) && stories.some((s) => s.code === toCode);
    if (sameList(list) && wouldCycle(list, fromCode, toCode)) return { error: `Cannot apply: ${fromCode} depending on ${toCode} would create a dependency cycle.` };
    list = list.map(addTo);
    for (const [name, stories] of lists) lists.set(name, stories.map(addTo));
  }

  return {
    stories: list,
    createdIds: applied.createdIds,
    targets: targets.filter((t) => lists.has(t.name)).map((t) => {
      const stories = lists.get(t.name)           ;
      const ids = new Set([...made].filter(([key]) => remoteTarget.get(key) === t.name).map(([, s]) => s.id));
      return { name: t.name, stories, created: stories.filter((s) => ids.has(s.id)) };
    }),
  };
}

// The story a unit is shown on: the story of its first row that edits an existing story (a split group is shown
// on the story it narrows). undefined for a unit that only creates stories.
export const unitStoryCode = (unit            )                     => unit.rows.find((r) => r.action !== 'add-story')?.storyId;

// Open suggestions per story code (stale ones do not count; ones held back because the story is frozen do). A group counts once.
// `backlogs` as for suggestionState.
export function openCounts(rows                      , stories                  , backlogs                    )                      {
  const counts = new Map                ();
  for (const unit of unitsOf(rows)) {
    const code = unitStoryCode(unit);
    if (!code || unitState(unit, stories, backlogs).state === 'stale') continue;
    counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return counts;
}

// The open units (applicable or stale) shown on a story code: what moving the story away leaves without a target.
// Applied and dismissed rows are not units. Dismiss them with `indexes`.
export const openUnitsFor = (rows                      , code        )               => unitsOf(rows).filter((u) => code && unitStoryCode(u) === code);

// A migration takes the open units of the stories in `codes` (their codes in the source) from the source review to the
// target review. A split group moves whole; applied and dismissed rows stay in the source. The rows keep their IDs as
// written: the relink that follows the migration renames them in the target's file. A Group name the target already
// uses becomes the first free `<name>-<n>`. Returns the source rows without the moved ones, the target rows with them
// appended, how many moved, and `indexes` (the moved rows' positions in the source rows, for removing them from a live review).
export function moveReviewRows(
  source                      ,
  target                      ,
  codes                  ,
)                                                                                 {
  const wanted = new Set(codes);
  const units = unitsOf(source).filter((u) => wanted.has(unitStoryCode(u) ?? ''));
  const indexes = units.flatMap((u) => u.indexes).sort((a, b) => a - b);
  const leaving = new Set(indexes);

  const taken = new Set([...target, ...source.filter((_, i) => leaving.has(i))].map((r) => r.group).filter(Boolean));
  const renamed = new Map                ();
  for (const u of units) {
    if (!u.group || !target.some((r) => r.group === u.group)) continue;
    let n = 2;
    while (taken.has(`${u.group}-${n}`)) n++;
    renamed.set(u.group, `${u.group}-${n}`);
    taken.add(`${u.group}-${n}`);
  }

  const moving = indexes.map((i) => {
    const row = source[i];
    return renamed.has(row.group) ? { ...row, group: renamed.get(row.group)  } : row;
  });
  return { source: source.filter((_, i) => !leaving.has(i)), target: [...target, ...moving], moved: moving.length, indexes };
}

// Open rows follow their story when IDs are recomputed: `recoded` maps old code -> new code. Applied and dismissed rows
// are history and stay as written. Depends On rows also name other stories, in Current and Suggested.
// A '' in `recoded` means the story is gone. A row on such a story keeps its ID, so it is shown as out of date instead of
// getting an empty ID, and a deleted entry leaves Current. Only an entry that is a key of `recoded` is rewritten, so the
// text of a list that names none stays as written. Suggested holds one story, so it keeps its text when that story is gone.
// Same array when nothing changes.
export function retargetRows(rows             , recoded                             )              {
  const to = (code        )         => recoded.get(code) || code;
  const list = (text        )         => {
    const entries = String(text).split(';').map((c) => c.trim());
    if (!entries.some((c) => recoded.has(c))) return text;
    const out           = [];
    for (const c of entries) {
      const target = recoded.get(c) ?? c;
      if (target && !out.includes(target)) out.push(target);
    }
    return out.join(';');
  };
  let changed = false;
  const out = rows.map((r) => {
    if (r.status !== 'open') return r;
    const next = { ...r, storyId: to(r.storyId) };
    if (r.field === 'Depends On') {
      next.current = list(r.current);
      next.suggested = list(r.suggested) || r.suggested;
    }
    if (next.storyId === r.storyId && next.current === r.current && next.suggested === r.suggested) return r;
    changed = true;
    return next;
  });
  return changed ? out : rows;
}

// Units whose story is not in the backlog any more (renumbered, moved or deleted): shown as stale in one place.
export function orphanUnits(rows                      , stories                  )               {
  const codes = new Set(stories.map((s) => s.code).filter(Boolean));
  return unitsOf(rows).filter((u) => !codes.has(unitStoryCode(u) ?? ''));
}

// The Review tab: open suggestions grouped by Area (in backlog order within an Area), and a separate list of the
// ones that are out of date (stale, or their story is gone). Every unit still has its row indexes for Dismiss.
// `backlogs` (the data folder's names) lets a move to a backlog that is gone show as out of date.
export function reviewOverview(
  rows                      ,
  stories                  ,
  backlogs                    ,
)                                                                                                    {
  const order = new Map                ();
  stories.forEach((s, i) => {
    if (s.code && !order.has(s.code)) order.set(s.code, i);
  });
  const sections = AREAS.map((area) => ({ area, units: []                 }));
  const outOfDate               = [];
  for (const unit of unitsOf(rows)) {
    const code = unitStoryCode(unit);
    const state                  = code !== undefined && order.has(code) ? unitState(unit, stories, backlogs) : { state: 'stale', why: `${code ?? 'the story'} no longer exists or was renumbered` };
    if (state.state === 'stale') {
      outOfDate.push(unit);
      continue;
    }
    const section = sections.find((s) => s.area === unit.rows[0].area) ?? sections[0];
    section.units.push(unit);
  }
  const rank = (u            )         => order.get(unitStoryCode(u) ?? '') ?? Infinity;
  const byStory = (a            , b            )         => rank(a) - rank(b) || a.indexes[0] - b.indexes[0];
  sections.forEach((s) => s.units.sort(byStory));
  const openCount = sections.reduce((n, s) => n + s.units.length, 0);
  return { sections, outOfDate, openCount };
}
