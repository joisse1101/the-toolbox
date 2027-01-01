// The rows of /jois-session-status: facts about slices, Features and changes in, table rows out. Pure: read-status.mjs reads
// git and the files and passes the facts in.
//
// facts: {
//   names: [{ kind: 'slice' | 'backlog' | 'feature' | 'change', backlog?, name }]   empty means everything
//   slices: [{ backlog, slice, state, reason, branch, tasks: { done, total } | null, order, age }] | null when unreadable
//     state is a state of readSliceQueue or 'not-on-default'; order is the place in the run order (-1: none); age sorts the
//     merged ones, 0 the newest.
//   features: [{ backlog, epic, feature, stories: [{ frozen, designed }], designKnown }] | null when unreadable
//     designed: the design is finished, or the story needs none.
//   changes: [{ name, state: 'merged' | 'done' | 'blocked' | 'progress' | 'folder', branch, stage, tasks, depends, date }]
//   defaultBranch, canPickSlice
// }

const MAX_CELL = 160;
const MAX_MERGED = 5;
const MAX_OPEN = 10;
const MAX_MISSION_LINES = 40;
const NO_FEATURE = '(no feature)';
const MISSION_SECTIONS = ['Goal', 'Now', 'Waiting', 'Next'];
const NAME = /^(?:(slice|feature):([^/]+)\/(.+)|(backlog|change):([^/]+))$/;
// Rows that are never cut off.
const UNCAPPED = new Set(['running', 'in progress', 'next', 'blocked']);

// `change:<name>` and the other kinds -> { kind, backlog, name, text }, or null.
export function parseName(text) {
  const m = NAME.exec(text);
  if (!m) return null;
  const [, deep, backlog, inner, flat, name] = m;
  if (deep === 'slice' && inner.includes('/')) return null;
  return deep ? { kind: deep, backlog, name: inner, text } : { kind: flat, backlog: flat === 'backlog' ? name : null, name, text };
}

// The Goal, Now, Waiting and Next sections of the mission file, at most 40 lines.
export function missionLines(markdown) {
  const out = [];
  let keep = false;
  for (const line of String(markdown ?? '').split(/\r?\n/)) {
    const heading = /^##\s+(.*?)\s*$/.exec(line);
    if (heading) keep = MISSION_SECTIONS.includes(heading[1]);
    if (keep && line.trim()) out.push(line);
  }
  return out.slice(0, MAX_MISSION_LINES);
}

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const firstLine = (text) => String(text ?? '').split('\n')[0];
const taskCount = (tasks) => (tasks ? `${tasks.done} of ${plural(tasks.total, 'task')}` : null);

function cell(text) {
  const line = String(text ?? '').replace(/\s+/g, ' ').replace(/\|/g, '/').trim();
  return line.length > MAX_CELL ? `${line.slice(0, MAX_CELL - 3)}...` : line;
}

// -> { selected, others: count }
function pick(items, names, matches) {
  if (names.length === 0) return { selected: items, others: 0 };
  const selected = items.filter((item) => names.some((name) => matches(item, name)));
  return { selected, others: items.length - selected.length };
}

const isSlice = (s, n) => (n.kind === 'slice' && n.backlog === s.backlog && n.name === s.slice) || (n.kind === 'backlog' && n.name === s.backlog);
const isFeature = (f, n) => (n.kind === 'feature' && n.backlog === f.backlog && n.name === (f.feature || NO_FEATURE)) || (n.kind === 'backlog' && n.name === f.backlog);
const isChange = (c, n) => n.kind === 'change' && n.name === c.name;

// Splits the finished rows (kept: every unmerged one and the newest merged ones) and caps the open ones.
function fold(finished, open, { noun, maxMerged = MAX_MERGED }) {
  const merged = finished.filter((r) => r.merged);
  const unmerged = finished.filter((r) => !r.merged);
  let openSeen = 0;
  const listed = open.filter((r) => UNCAPPED.has(r.state) || (openSeen += 1) <= MAX_OPEN);
  const more = [];
  if (merged.length > maxMerged) more.push(`${merged.length - maxMerged} more ${noun}s are done and merged`);
  if (open.length > listed.length) more.push(`${open.length - listed.length} more open ${noun}s`);
  return { rows: [...unmerged, ...merged.slice(0, maxMerged), ...listed], more };
}

const RANK = ['running', 'in progress', 'next', 'blocked', 'needs you', 'can start', 'waiting', 'not started'];
const rankOf = (state) => (RANK.includes(state) ? RANK.indexOf(state) : RANK.length);
const byRank = (rows) => [...rows].sort((a, b) => rankOf(a.state) - rankOf(b.state));

function sliceRow(s, defaultBranch) {
  const row = (state, detail) => ({ name: `${s.backlog}/${s.slice}`, state, detail });
  const tasks = taskCount(s.tasks);
  switch (s.state) {
    case 'merged': return { ...row('done', 'merged'), merged: true };
    case 'ready': return { ...row('done', `on ${s.branch}, not merged`), merged: false };
    case 'being built': return row('running', tasks ?? firstLine(s.reason));
    case 'built elsewhere': return row('in progress', tasks ?? firstLine(s.reason));
    case 'blocked':
    case 'waiting': return row(s.state, firstLine(s.reason));
    case 'needs the user': return row('needs you', s.reason);
    case 'not-on-default': return row(`not on ${defaultBranch} yet`, `its plan must reach ${defaultBranch} first`);
    default: return row(s.state, '');
  }
}

function sliceTable(slices, { names, defaultBranch, canPickSlice }) {
  const { selected, others } = pick(slices, names, isSlice);
  const place = (s) => (s.order < 0 ? Number.MAX_SAFE_INTEGER : s.order);
  const inOrder = [...selected].sort((a, b) => place(a) - place(b));
  const next = canPickSlice ? inOrder.find((s) => s.state === 'can start') ?? inOrder.find((s) => s.state === 'waiting') : null;
  const rows = inOrder.map((s) => {
    const row = sliceRow(s, defaultBranch);
    if (s === next) return { ...row, state: 'next' };
    return { ...row, age: s.age };
  });
  const finished = rows.filter((r) => r.state === 'done').sort((a, b) => (a.age ?? 0) - (b.age ?? 0));
  return { ...fold(finished, byRank(rows.filter((r) => r.state !== 'done')), { noun: 'slice' }), others, selected };
}

function planningTable(features, names) {
  const { selected, others } = pick(features, names, isFeature);
  const openOf = (f) => f.stories.filter((s) => !s.frozen);
  const next = selected.find((f) => f.designKnown && openOf(f).length > 0 && openOf(f).every((s) => s.designed));
  const epicsOf = (f) => features.filter((o) => o.backlog === f.backlog && o.feature === f.feature).length;
  const rows = selected.map((f) => {
    const open = openOf(f);
    const frozen = f.stories.length - open.length;
    const label = `${f.backlog}/${f.feature || NO_FEATURE}${epicsOf(f) > 1 ? ` (${f.epic || 'no epic'})` : ''}`;
    if (open.length === 0) return { name: label, state: 'planned', detail: `${f.stories.length} ${f.stories.length === 1 ? 'story' : 'stories'}` };
    const counts = frozen ? `${frozen} of ${f.stories.length} stories` : null;
    const designed = f.designKnown ? `${open.filter((s) => s.designed).length} of ${open.length} open stories have a finished design or need none` : 'designs unknown';
    const state = f === next ? 'next' : frozen ? 'partly planned' : 'not planned';
    return { name: label, state, detail: [counts, designed].filter(Boolean).join('; ') };
  });
  // Backlog order, so the newest planned Features are the last ones.
  const planned = rows.filter((r) => r.state === 'planned');
  const hidden = new Set(planned.slice(0, -MAX_MERGED));
  let openSeen = 0;
  const listed = rows.filter((r) => (r.state === 'planned' ? !hidden.has(r) : r.state === 'next' || (openSeen += 1) <= MAX_OPEN));
  const cut = rows.length - listed.length - hidden.size;
  const more = [];
  if (hidden.size) more.push(`${hidden.size} more Features are planned`);
  if (cut) more.push(`${cut} more Features not fully planned`);
  return { rows: listed, more, others, selected };
}

function changeTable(changes, names) {
  const byName = new Map(changes.map((c) => [c.name, c]));
  const isDone = (name) => ['merged', 'done'].includes(byName.get(name)?.state);
  const asked = names.filter((n) => n.kind === 'change').map((n) => n.name);
  const place = (c) => (asked.includes(c.name) ? asked.indexOf(c.name) : asked.length);
  const { selected: picked, others } = pick(changes, names, isChange);
  const selected = [...picked].sort((a, b) => place(a) - place(b) || a.name.localeCompare(b.name));
  const unmetOf = (c) => (c.depends ?? []).filter((d) => !isDone(d));
  const isFresh = (c) => c.state === 'folder' && !c.tasks?.done;
  const next = selected.find((c) => isFresh(c) && unmetOf(c).length === 0) ?? selected.find(isFresh);
  const rows = selected.map((c) => {
    const row = (state, detail) => ({ name: c.name, state, detail });
    if (c.state === 'merged') return { ...row('done', 'merged'), merged: true, date: c.date };
    if (c.state === 'done') return { ...row('done', c.branch ? `on ${c.branch}, not merged` : 'in the working folder, not merged'), merged: false, date: c.date };
    if (c.state === 'blocked') return row('blocked', [c.stage || 'stopped', c.branch].filter(Boolean).join(' on '));
    if (c.state === 'progress' || !isFresh(c)) return row('in progress', taskCount(c.tasks) ?? '');
    const unmet = unmetOf(c);
    const waits = unmet.length ? `waits for ${unmet.join(', ')}` : '';
    return row(c === next ? 'next' : unmet.length ? 'waiting' : 'not started', waits);
  });
  const finished = rows.filter((r) => r.state === 'done').sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')));
  return { ...fold(finished, byRank(rows.filter((r) => r.state !== 'done')), { noun: 'change' }), others, selected };
}

// The names that match nothing. A part that could not be read answers for none of its names.
function missing(names, { slices, features }, tables) {
  return names.filter((n) => {
    if (n.kind === 'change') return !tables.changes.selected.some((c) => isChange(c, n));
    if (n.kind === 'slice') return slices !== null && !slices.some((s) => isSlice(s, n));
    if (n.kind === 'feature') return features !== null && !features.some((f) => isFeature(f, n));
    return slices !== null && features !== null && !slices.some((s) => isSlice(s, n)) && !features.some((f) => isFeature(f, n));
  }).map((n) => n.text);
}

// -> { tables: [{ title, column, rows: [{ name, state, detail }] }], more: [string], notFound: [string] }
export function buildReport(facts) {
  const { names = [], slices = null, features = null, changes = [] } = facts;
  const tables = {
    slices: slices === null ? null : sliceTable(slices, { ...facts, names }),
    features: features === null ? null : planningTable(features, names),
    changes: changeTable(changes, names),
  };
  const parts = [['Slices', 'Slice', tables.slices], ['Planning', 'Feature', tables.features], ['OpenSpec changes', 'Change', tables.changes]];
  const others = [['slice', tables.slices], ['Feature', tables.features], ['change', tables.changes]]
    .filter(([, t]) => t?.others).map(([noun, t]) => plural(t.others, noun));
  return {
    tables: parts.filter(([, , t]) => t?.rows.length).map(([title, column, t]) => ({ title, column, rows: t.rows.map(({ name, state, detail }) => ({ name: cell(name), state, detail: cell(detail) })) })),
    more: [...parts.flatMap(([, , t]) => t?.more ?? []), ...(others.length ? [`outside these names: ${others.join(', ')}`] : [])],
    notFound: missing(names, { slices, features }, tables),
  };
}

export function formatReport(report, { mission = [], notes = [] } = {}) {
  const blocks = [];
  if (mission.length) blocks.push(['Mission file (.scratch/orchestrate/mission.md):', ...mission].join('\n'));
  for (const { title, column, rows } of report.tables) {
    blocks.push([`## ${title}`, '', `| ${column} | State | Detail |`, '|---|---|---|', ...rows.map((r) => `| ${r.name} | ${r.state} | ${r.detail} |`)].join('\n'));
  }
  const lines = [
    ...report.more.map((text) => `more: ${text}`),
    ...report.notFound.map((text) => `not found: ${text}`),
    ...[...new Set(notes)].map((text) => `note: ${text}`),
  ];
  if (lines.length) blocks.push(lines.join('\n'));
  return blocks.join('\n\n');
}
