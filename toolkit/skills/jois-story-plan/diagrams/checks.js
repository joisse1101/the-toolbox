// The structural checks of a slice (references/diagram-conventions.md). They read the slice's one document and
// return problems; whether a diagram is valid Mermaid is for the parser step (parse-mermaid.mjs) to judge, because these
// checks are pure and have no DOM. Pure: the caller reads the file.
import { sameTitle } from '../lib/backlog/story-ref.mjs';
import { criteriaOf } from './source.js';
import { layerForStereotype } from './limits.js';
import { readDocument, dependsOnLines } from './document.js';
import { readEr, columnOf, isStubTable, isJoinTable, nullability, pluralize, singulars, snakeCase } from './er.js';

const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';
const STORY_ID = /\b[A-Z][A-Z0-9]*(?:-[A-Z][A-Z0-9]*)*-\d{4}\b/;
const FILE_PATH = /\b[\w.-]+(?:\/[\w.-]+)*\.(?:py|js|jsx|mjs|cjs|ts|tsx|java|cs|go|rb|php|rs|kt|swift|sql|ya?ml|json|toml|xml|html|css|sh|ps1)\b/;
const GREENFIELD_MATURITY = /^planned\s*\(greenfield\)/i;
const CONVENTIONS_MODES = 'section 5, Modes';
const GREENFIELD_HINT = `a story that builds the code from scratch uses greenfield mode (conventions, ${CONVENTIONS_MODES}): Maturity "planned (greenfield)"`;
const FAILURE_WORDS = /\b(fail\w*|invalid|wrong|reject\w*|refus\w*|denied|error\w*|expired|unauthori[sz]ed)\b/i;
const TYPES = { class: 'classDiagram', 'data-model': 'erDiagram', sequence: 'sequenceDiagram' };
// The line every sequence diagram opens with (conventions, "Readable in both themes"): it fixes the message text color so
// the diagram reads on GitHub and in the VS Code preview in either theme. The conventions show the same text.
export const SEQUENCE_INIT = "%%{init: {'themeVariables': {'signalTextColor':'#1f2328','labelTextColor':'#1f2328','loopTextColor':'#1f2328','signalColor':'#444','labelBoxBkgColor':'#dde3ea','labelBoxBorderColor':'#444'}}}%%";
const CLASS_DECL =/^class\s+([A-Za-z_]\w*)(?:\[[^\]]*\]|~[^~]*~)?\s*(\{)?(.*)$/;
const STEREOTYPE_LINE = /^<<([^>]+)>>\s+([A-Za-z_]\w*)\s*$/;
const PARTICIPANT = /^(actor|participant)\s+([A-Za-z_]\w*)(?:\s+as\s+(.*))?$/;
const PHASE_NOTE = /^Note\s+over\s+[^:]*:\s*Phase\s+(\d+)\b/i;
const BLOCK_OPEN = /^(rect|alt|opt|loop|par|critical|break|box)\b/;
const MESSAGE = /^([A-Za-z_]\w*)\s*(?:-->>|->>|--x|-x|--\)|-\)|-->|->)\s*[+-]?([A-Za-z_]\w*)\s*:\s*(.*)$/;
const STEP = /^(\d+)\.(\d+)('*)(?=\s|$)/;

const SPEC_HEADINGS = ['## Description', '## Preconditions', '## Main flow', '## Alternative and exception flows', '## Postconditions', '## Acceptance criteria', '## Class diagram', '## Data model', '## Sequence diagrams', '## Design decisions', '## Interface contracts', '## Failure responses', '## Non-functional and security rules', '## Open questions', '## Changes to existing specs', '## Implementation overview', '## Traceability'];
const DESIGN_SECTIONS = ['## Design decisions', '## Interface contracts', '## Failure responses', '## Non-functional and security rules', '## Open questions', '## Changes to existing specs'];
const DECISION_SOURCES = ['user-confirmed', 'repo', 'TBC'];
const SPEC_CHANGES = '## Changes to existing specs';
const SPEC_CHANGE_WORDS = ['added', 'modified', 'removed'];
const NAMESPACE_OPEN = /^namespace\s+([A-Za-z_]\w*)\s*\{\s*$/;
const RELATIONSHIP = /^([A-Za-z_]\w*)\s*(?:"[^"]*"\s*)?[<|*o]?(?:--|\.\.)[>|*o]?\s*(?:"[^"]*"\s*)?([A-Za-z_]\w*)/;
const STUB_NOTE = /^note\s+for\s+([A-Za-z_]\w*)\s+"\(see\s/;
const RULE_NOTE = /^note\s+for\s+([A-Za-z_]\w*)\s+"Rule:\s*\S/;
const AGGREGATE_SUFFIX = 'Aggregate';
const ROOT_STEREOTYPE = 'root entity';
const STORED_STEREOTYPES = [ROOT_STEREOTYPE, 'entity'];
const CLASS_HEADING = '## Class diagram';
const DATA_MODEL = '## Data model';
const NOTE_FOR = /^note\s+for\s+([A-Za-z_]\w*)\s+"(.*)"\s*$/;
const TABLES_OVERRIDE = /Tables:\s*([a-z][a-z0-9_]*(?:\s*,\s*[a-z][a-z0-9_]*)*)/;
const MEMBER_LINE = /^([A-Za-z_]\w*)\s*:\s*(.+)$/;
const NONE_WITH_REASON = /^None\s+[-\u2013\u2014]\s*\S/;
const SNAKE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;
const ON_DELETE = ['RESTRICT', 'CASCADE', 'SET NULL'];
const CONSTRAINT_COLUMNS = 'Table.column | References | On delete | Index | Source | Steps';
const QUERY_START = /^(?:SELECT|INSERT|UPDATE|DELETE)\b/;
const QUERY_TABLES = [/\bUPDATE\s+(\w+)/g, /\bDELETE\s+FROM\s+(\w+)/g, /\bDELETE\s+(?!FROM\b)(\w+)/g, /\bINSERT\s+INTO\s+(\w+)/g, /\bFROM\s+(\w+)/g, /\bJOIN\s+(\w+)/g];
const COLUMN_REFERENCE = /`([a-z][a-z0-9_]*)\.([A-Za-z_]\w*)`/g;

const problem = (file, message, line) => ({ file, ...(line ? { line } : {}), message });
const sliceKey = (name, backlog) => (name.includes('/') ? name : `${backlog}/${name}`);
const squash = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Every class states a stereotype as the first line of its body (`<<service>>`) or as a `<<service>> Name` line.
// -> the classes declared, name -> { line, stereotype, namespace }.
function checkClasses(lines, comment, stereotypeProblem) {
  const classes = new Map();
  let open = null; // the class whose body is open
  let namespace = null; // the namespace whose braces are open
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (comment(raw)) return;
    if (open) {
      if (line.startsWith('}')) open = null;
      else {
        const stereotype = /^<<([^>]+)>>$/.exec(line)?.[1].trim();
        if (stereotype) classes.get(open).stereotype ??= stereotype;
        else if (!line.includes('(')) classes.get(open).fields.push({ line: i + 1, text: line });
      }
      return;
    }
    const ns = NAMESPACE_OPEN.exec(line);
    if (ns) {
      namespace = ns[1];
      return;
    }
    if (line === '}' && namespace) {
      namespace = null;
      return;
    }
    const decl = CLASS_DECL.exec(line);
    if (decl) {
      const [, name, brace, rest] = decl;
      classes.set(name, { line: i + 1, namespace, fields: [], stereotype: brace ? /^<<([^>]+)>>/.exec(rest.trim())?.[1].trim() : undefined });
      if (brace && !line.includes('}')) open = name;
      return;
    }
    const standalone = STEREOTYPE_LINE.exec(line);
    if (standalone && classes.has(standalone[2])) classes.get(standalone[2]).stereotype = standalone[1].trim();
    const member = MEMBER_LINE.exec(line);
    if (member && classes.has(member[1]) && !member[2].includes('(')) classes.get(member[1]).fields.push({ line: i + 1, text: member[2].trim() });
  });
  for (const [name, { line, stereotype }] of classes) stereotypeProblem(line, name, stereotype);
  return classes;
}

// The aggregate boundary (conventions, section 3): a root entity sits in a `<Root>Aggregate` namespace with its rule
// line, and a class outside the namespace is linked only to the root.
function checkAggregates(lines, comment, classes, at) {
  const stubs = new Set();
  const rules = new Set();
  const relations = [];
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (comment(raw)) return;
    const stub = STUB_NOTE.exec(line);
    if (stub) stubs.add(stub[1]);
    const rule = RULE_NOTE.exec(line);
    if (rule) rules.add(rule[1]);
    const rel = RELATIONSHIP.exec(line);
    if (rel && classes.has(rel[1]) && classes.has(rel[2])) relations.push({ line: i + 1, from: rel[1], to: rel[2] });
  });
  const roots = new Map(); // namespace -> its root entity
  for (const [name, { line, stereotype, namespace }] of classes) {
    if (stereotype !== ROOT_STEREOTYPE || stubs.has(name)) continue;
    if (!namespace?.endsWith(AGGREGATE_SUFFIX)) at(line, `the root entity ${name} is not inside an aggregate boundary: draw it in "namespace ${name}${AGGREGATE_SUFFIX} { ... }" with the classes it owns`);
    else roots.set(namespace, name);
    if (namespace?.endsWith(AGGREGATE_SUFFIX) && !rules.has(name)) at(line, `the aggregate ${namespace} has no line naming its rule: add note for ${name} "Rule: <what the aggregate protects>" after the namespace`);
  }
  const namespaces = new Set([...classes.values()].map((c) => c.namespace).filter((n) => n?.endsWith(AGGREGATE_SUFFIX)));
  for (const ns of namespaces) if (!roots.has(ns)) at(0, `the aggregate ${ns} holds no root entity`);
  for (const { line, from, to } of relations) {
    for (const [inner, outer] of [[to, from], [from, to]]) {
      const ns = classes.get(inner).namespace;
      if (ns?.endsWith(AGGREGATE_SUFFIX) && classes.get(outer).namespace !== ns && roots.get(ns) !== inner) {
        at(line, `${outer} is outside the aggregate ${ns} but is linked to ${inner}, which is not its root; link ${outer} to the root only`);
      }
    }
  }
}

// The notes of the class diagram that the data model reads: the stubs of another slice's entity (`note for X "(see <slice>)"`) and
// the `Tables: <name>` override of an irregular plural in a rule note. -> { stubs: Set of class names, tables: Map class -> [names] }
function readNotes(lines, comment) {
  const stubs = new Set();
  const tables = new Map();
  for (const raw of lines) {
    if (comment(raw)) continue;
    const note = NOTE_FOR.exec(raw.trim());
    if (!note) continue;
    if (STUB_NOTE.test(raw.trim())) stubs.add(note[1]);
    const override = TABLES_OVERRIDE.exec(note[2]);
    if (override) tables.set(note[1], override[1].split(',').map((t) => t.trim()));
  }
  return { stubs, tables };
}

// A query step (conventions, "The data model"): after its step id the message starts with SELECT, INSERT, UPDATE or DELETE in
// capitals. Only the capitalised keywords are read, WHERE is not, and any other step is left alone.
function checkQuery({ at, n, id, flow, text, tables }) {
  if (!QUERY_START.test(text)) return;
  const known = [...tables.keys()].join(', ');
  const named = new Set();
  for (const re of QUERY_TABLES) for (const m of text.matchAll(re)) named.add(m[1]);
  for (const name of named) {
    if (!tables.has(name)) at(n, `step ${id} of the flow ${flow} names the table ${name}, which is not a table of "${DATA_MODEL}" (${known})`);
  }
  const target = /\bUPDATE\s+(\w+)/.exec(text)?.[1];
  const set = /\bSET\s+(.*?)(?:\bWHERE\b|$)/.exec(text)?.[1];
  if (!target || set === undefined || !tables.has(target)) return;
  for (const pair of splitTopLevel(set)) {
    const column = /^\s*(\w+)\s*=/.exec(pair)?.[1];
    if (column && !columnOf(tables.get(target), column)) at(n, `step ${id} of the flow ${flow} sets the column ${target}.${column}, which the table ${target} does not declare in "${DATA_MODEL}"`);
  }
}

// "a = 1, b = f(x, y)" -> ["a = 1", " b = f(x, y)"]: commas inside parentheses do not split.
function splitTopLevel(text) {
  const parts = [];
  let depth = 0;
  let start = 0;
  [...text].forEach((c, i) => {
    if (c === '(') depth += 1;
    else if (c === ')') depth -= 1;
    else if (c === ',' && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  });
  parts.push(text.slice(start));
  return parts;
}

// Participants declared before use, a stereotype in each label, `phase.step` ids and the rect/Note phase.
// -> { hasAlt, ids } (whether the diagram has an alt branch, and the step ids it holds).
function checkSequence(lines, comment, at, stereotypeProblem, query) {
  const declared = new Set();
  const blocks = []; // the open blocks: { type, line, phase }
  const state = { alt: false, last: null, ids: new Set() };
  const phaseOf = () => blocks.findLast((b) => b.phase != null)?.phase ?? null;
  lines.forEach((raw, i) => {
    const n = i + 1;
    const line = raw.trim();
    if (comment(raw)) return;
    const decl = PARTICIPANT.exec(line);
    if (decl) {
      const [, keyword, id, label = ''] = decl;
      declared.add(id);
      if (keyword === 'participant') stereotypeProblem(n, id, /«([^»]+)»/.exec(label)?.[1]?.trim());
      return;
    }
    const note = PHASE_NOTE.exec(line);
    if (note) {
      const open = blocks[blocks.length - 1];
      if (open?.type === 'rect' && open.phase == null) open.phase = Number(note[1]);
      else at(n, 'a phase note must be the first line of a rect block');
      state.last = null;
      return;
    }
    const block = BLOCK_OPEN.exec(line);
    if (block) {
      blocks.push({ type: block[1], line: n });
      if (block[1] === 'alt') state.alt = true;
      return;
    }
    if (/^end\b/.test(line)) {
      const closed = blocks.pop();
      if (closed?.type === 'rect') {
        if (closed.phase == null) at(closed.line, 'a rect block must open with "Note over <participants>: Phase <n> - <name>"');
        state.last = null;
      }
      return;
    }
    const msg = MESSAGE.exec(line);
    if (!msg) return;
    for (const who of [msg[1], msg[2]]) if (!declared.has(who)) at(n, `names the participant ${who}, which is not declared before this line`);
    const step = STEP.exec(msg[3].trim());
    if (!step) return;
    const [, phaseNo, stepNo, primes] = step;
    const id = `${phaseNo}.${stepNo}${primes}`;
    if (query) checkQuery({ at, n, id, flow: query.flow, text: msg[3].trim().slice(step[0].length).trim(), tables: query.tables });
    const phase = phaseOf();
    if (phase !== null && Number(phaseNo) !== phase) at(n, `step ${id} is in Phase ${phase}; its first number must be ${phase}`);
    if (state.ids.has(id)) at(n, `step ${id} is used twice in this diagram`);
    state.ids.add(id);
    const key = [Number(stepNo), primes.length];
    if (state.last && (key[0] < state.last[0] || (key[0] === state.last[0] && key[1] <= state.last[1]))) at(n, `step ${id} does not come after the step before it in Phase ${phaseNo}`);
    state.last = key;
  });
  for (const b of blocks) at(b.line, `the ${b.type} block is never closed with end`);
  return { hasAlt: state.alt, ids: state.ids };
}

// One diagram of the document. -> { problems: [{ line, message }], hasAlt, ids }
function checkDiagram({ diagram, limits, tables }) {
  const problems = [];
  const at = (n, message) => problems.push({ line: diagram.line + n, message: `${diagram.heading}: ${message}` });
  const lines = diagram.text.split('\n');
  const comment = (l) => l.trim() === '' || l.trim().startsWith('%%');

  const typeLine = lines.findIndex((l) => !comment(l));
  const type = typeLine === -1 ? '' : lines[typeLine].trim().split(/\s+/)[0];
  if (type !== TYPES[diagram.kind]) {
    const expected = TYPES[diagram.kind];
    at(Math.max(typeLine, 0) + 1, `the block opens with "${type}" but must be ${/^[aeiou]/.test(expected) ? 'an' : 'a'} ${expected}; an erDiagram is accepted only under "${DATA_MODEL}", a classDiagram under "${CLASS_HEADING}" and a sequenceDiagram under "### Sequence: <flow>"`);
    return { problems, hasAlt: false, ids: new Set() };
  }
  const first = lines.find((l) => l.trim() !== '');
  if (diagram.kind === 'sequence' && first.trim() !== SEQUENCE_INIT) {
    at(lines.indexOf(first) + 1, `a sequence diagram must open with the init line of diagram-conventions.md section 3 (Readable in both themes), exactly: ${SEQUENCE_INIT}`);
  }
  lines.forEach((raw, i) => {
    if (!comment(raw) && STORY_ID.test(raw)) at(i + 1, `holds text shaped like a story ID (${STORY_ID.exec(raw)[0]}); story IDs live only in source.json`);
  });
  const stereotypeProblem = (n, name, stereotype) => {
    if (!stereotype) at(n, `${name} has no stereotype`);
    else if (!layerForStereotype(limits, stereotype)) at(n, `${name} has the stereotype ${stereotype}, which is not in the conventions (${Object.keys(limits.stereotypes).join(', ')})`);
  };
  if (diagram.kind === 'class') {
    const classes = checkClasses(lines, comment, stereotypeProblem);
    if (classes.size > limits.maxClasses) at(0, `declares ${classes.size} classes; the limit is ${limits.maxClasses} (diagram-conventions.md); split the slice by Feature`);
    checkAggregates(lines, comment, classes, at);
    const notes = readNotes(lines, comment);
    if (tables) {
      for (const [name, c] of classes) {
        if (!isStored(c, name, notes.stubs)) continue;
        for (const f of c.fields) at(f.line, `${name} is a stored entity and lists the attribute "${f.text}"; its columns belong in "${DATA_MODEL}", so the class carries its stereotype and no attribute`);
      }
    }
    return { problems, hasAlt: false, ids: new Set(), classInfo: { classes, notes } };
  }
  if (diagram.kind === 'data-model') return { problems, hasAlt: false, ids: new Set() };
  return { problems, ...checkSequence(lines, comment, at, stereotypeProblem, tables ? { tables, flow: diagram.flow } : null) };
}

const isStored = (c, name, stubs) => STORED_STEREOTYPES.includes(String(c.stereotype ?? '').toLowerCase()) && !stubs.has(name);

const tableRows = (lines) =>
  lines
    .map((text, i) => ({ text, line: i }))
    .filter(({ text }) => text.trim().startsWith('|'))
    .map(({ text, line }) => ({ line, cells: text.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()) }))
    .filter(({ cells }) => !cells.every((c) => /^:?-{3,}:?$/.test(c)));

// Greenfield mode (conventions, section 5): the code does not exist yet, so the Implementation overview is the build plan,
// each traceability row names a planned `file::symbol`, and a file path needs a user-confirmed layout or stack decision.
function checkGreenfield({ lines, heading, bodyOf, at }) {
  const overview = '## Implementation overview';
  const body = bodyOf(overview).join('\n').trim();
  if (heading.has(overview) && (body === '' || body === 'TBC')) at(heading.get(overview) + 1, `"${overview}" must hold the build plan in greenfield mode; it may not be empty or read TBC`);

  const trace = bodyOf('## Traceability');
  if (trace.join('\n').trim() !== 'TBC') {
    for (const { line, cells } of tableRows(trace).slice(1)) {
      const code = cells[2] ?? '';
      const row = heading.get('## Traceability') + 2 + line;
      if (!/`[^`:]+?::[^`]+`/.test(code)) at(row, `traceability row "${cells[0]}" names no \`file::symbol\``);
      else if (!/\bplanned\b/i.test(code)) at(row, `traceability row "${cells[0]}" is not marked planned; in greenfield mode the file is not there yet, so write \`file::symbol\` planned`);
    }
  }

  const layoutDecided = tableRows(bodyOf('## Design decisions')).slice(1).some(({ cells }) => cells[4] === 'user-confirmed' && /\b(layout|stack)\b/i.test(cells[1] ?? ''));
  if (!layoutDecided) {
    lines.forEach((l, i) => FILE_PATH.test(l) && at(i + 1, `names a file path (${FILE_PATH.exec(l)[0]}) but no user-confirmed row of "## Design decisions" records the project layout or stack`));
  }
}

// The specification. Returns the problems; `flows` maps each flow to { hasAlt, ids }: whether its diagram has an alt branch
// and the step ids it holds.
function checkSpec({ file, text, slice, stories, flows, repo }) {
  const problems = [];
  const lines = text.split(/\r?\n/);
  const at = (n, message) => problems.push(problem(file, message, n));

  if (!new RegExp(`^# UC-${escapeRe(slice)} - \\S`).test(lines[0] ?? '')) at(1, `the first line must be "# UC-${slice} - <name>"`);
  for (const row of ['Slice', 'Scope', 'Primary actor', 'Maturity']) if (!new RegExp(`^\\|\\s*\\*{0,2}${row}\\*{0,2}\\s*\\|`, 'm').test(text)) at(null, `the header table has no ${row} row`);
  if (!/<!-- stories:start -->[\s\S]*<!-- stories:end -->/.test(text)) at(null, 'has no <!-- stories:start --> ... <!-- stories:end --> block');

  const heading = new Map();
  lines.forEach((l, i) => {
    if (/^## /.test(l) && !heading.has(l.trim())) heading.set(l.trim(), i);
  });
  let previous = -1;
  for (const h of SPEC_HEADINGS) {
    if (!heading.has(h)) at(null, `has no "${h}" heading`);
    else if (heading.get(h) < previous) at(heading.get(h) + 1, `"${h}" is out of order`);
    else previous = heading.get(h);
  }
  const bodyOf = (h) => {
    if (!heading.has(h)) return [];
    const start = heading.get(h) + 1;
    const next = [...heading.values()].filter((v) => v > heading.get(h)).sort((a, b) => a - b)[0] ?? lines.length;
    return lines.slice(start, next);
  };
  const maturity = /^\|\s*\*{0,2}Maturity\*{0,2}\s*\|\s*(.*?)\s*\|/m.exec(text)?.[1] ?? '';

  const greenfield = GREENFIELD_MATURITY.test(maturity);

  if (greenfield && repo) {
    at(null, `Maturity is "${maturity}" (greenfield mode) but --repo was given; greenfield mode and repo mode are not combined (conventions, ${CONVENTIONS_MODES})`);
  } else if (greenfield) {
    checkGreenfield({ lines, heading, bodyOf, at });
  } else if (!repo) {
    if (maturity && !/^planned\b/i.test(maturity)) at(null, `Maturity is "${maturity}"; without a repo it is "planned"`);
    for (const h of ['## Implementation overview', '## Traceability']) {
      const body = bodyOf(h).join('\n').trim();
      if (heading.has(h) && body !== 'TBC') at(heading.get(h) + 1, `"${h}" must read TBC without a repo; ${GREENFIELD_HINT}`);
    }
    lines.forEach((l, i) => FILE_PATH.test(l) && at(i + 1, `names a file path (${FILE_PATH.exec(l)[0]}) with no repo read; a slice without a repo names no path; ${GREENFIELD_HINT}`));
  } else {
    // With a repo the skill names only files and symbols it has read itself; that is the skill's rule and is not checked here.
    const trace = bodyOf('## Traceability');
    if (trace.join('\n').trim() !== 'TBC') {
      for (const { line, cells } of tableRows(trace).slice(1)) {
        const refs = [...(cells[2] ?? '').matchAll(/`([^`:]+?)(?:::[^`]*)?`/g)];
        if (refs.length === 0) at(heading.get('## Traceability') + 2 + line, `traceability row "${cells[0]}" names no \`file::symbol\``);
      }
    }
  }

  const acIds = new Set();
  const acBody = bodyOf('## Acceptance criteria');
  const rows = tableRows(acBody);
  const rowAt = (r) => heading.get('## Acceptance criteria') + 2 + r.line;
  const dataRows = rows.length > 1 && /^AC id$/i.test(rows[0].cells[0].replace(/\*/g, '')) ? rows.slice(1) : rows;
  if (heading.has('## Acceptance criteria') && rows.length === 0) at(heading.get('## Acceptance criteria') + 1, 'has no acceptance-criteria table');
  const seen = new Set();
  const covered = new Set();
  for (const r of dataRows) {
    const [rawId = '', storyTitle = '', path = '', flow = '', criterion = '', stepCell = ''] = r.cells;
    const id = rawId.replace(/\*/g, '');
    acIds.add(id);
    if (r.cells.length !== 6) at(rowAt(r), `row "${id}" must have the six columns AC id | Story | Path | Flow | Given / when / then | Steps`);
    if (!new RegExp(`^AC-${escapeRe(slice)}-${SLUG}$`).test(id)) at(rowAt(r), `AC id "${id}" must be AC-${slice}-<name> in kebab-case`);
    if (seen.has(id)) at(rowAt(r), `AC id ${id} is used twice`);
    seen.add(id);
    const story = stories.find((s) => sameTitle(s.title, storyTitle));
    if (!story) at(rowAt(r), `${id} names the story "${storyTitle}", which is not in the slice`);
    if (path !== 'main' && path !== 'failure') at(rowAt(r), `${id} Path must be main or failure`);
    if (!flows.has(flow)) at(rowAt(r), `${id} names the flow "${flow}", which has no "### Sequence: ${flow}" heading`);
    else if (path === 'failure' && !flows.get(flow).hasAlt) at(rowAt(r), `${id} is a failure path but the "### Sequence: ${flow}" diagram has no alt branch for it`);
    const stepIds = stepCell.split(/[\s,]+/).filter(Boolean);
    if (stepIds.length === 0) at(rowAt(r), `${id} names no step in Steps; give the step ids of the "${flow}" diagram that realise it`);
    if (flows.has(flow)) for (const stepId of stepIds) if (!flows.get(flow).ids.has(stepId)) at(rowAt(r), `${id} names the step ${stepId}, which the "### Sequence: ${flow}" diagram does not contain`);
    if (path === 'main' && FAILURE_WORDS.test(criterion)) at(rowAt(r), `${id} describes a failure (“${FAILURE_WORDS.exec(criterion)[0]}”) but is marked main; mark it failure and draw an alt branch`);
    if (story) covered.add(`${story.title.trim().toLowerCase()}\n${squash(criterion)}`);
  }
  for (const story of stories) {
    for (const c of criteriaOf(story)) {
      if (!covered.has(`${story.title.trim().toLowerCase()}\n${squash(c.text)}`)) {
        problems.push(problem(file, `the story "${story.title.trim()}" has ${c.label} (${c.text}) with no row; add it verbatim`));
      }
    }
  }
  checkDesignSections({ bodyOf, heading, at, repo, acIds });
  return problems;
}

// The five design sections (conventions, section 4): present and not empty, decisions with a valid source, and a failure
// response that names an acceptance criterion of the table.
function checkDesignSections({ bodyOf, heading, at, repo, acIds }) {
  for (const h of DESIGN_SECTIONS) {
    if (heading.has(h) && bodyOf(h).join('\n').trim() === '') at(heading.get(h) + 1, `"${h}" is empty; fill it, or say why it does not apply`);
  }
  const dataRowsOf = (h, first) => {
    const rows = tableRows(bodyOf(h));
    return rows.length > 0 && first.test(rows[0].cells[0].replace(/\*/g, '')) ? rows.slice(1) : rows;
  };
  const rowAt = (h, r) => heading.get(h) + 2 + r.line;
  const decisions = '## Design decisions';
  for (const r of dataRowsOf(decisions, /^D id$/i)) {
    const id = r.cells[0] ?? '';
    if (r.cells.length !== 6) at(rowAt(decisions, r), `decision "${id}" must have the six columns D id | Decision | Alternatives | Why | Source | Steps`);
    const source = r.cells[4] ?? '';
    if (!DECISION_SOURCES.includes(source)) at(rowAt(decisions, r), `decision "${id}" has the source "${source}"; it must be one of ${DECISION_SOURCES.join(', ')}`);
    else if (source === 'repo' && !repo) at(rowAt(decisions, r), `decision "${id}" has the source repo, but no repo was read`);
  }
  const failures = '## Failure responses';
  for (const r of dataRowsOf(failures, /^Failure$/i)) {
    const ac = (r.cells[3] ?? '').replace(/\*/g, '');
    if (!acIds.has(ac)) at(rowAt(failures, r), `failure "${r.cells[0] ?? ''}" names the acceptance criterion "${ac}", which is not a row of the Acceptance criteria table`);
  }
  checkSpecChanges({ bodyOf, heading, at });
}

// `## Changes to existing specs` (conventions, section 4): the word None, or rows of Change | Wiki page | What changes | Reason.
// Structural only: the wiki is never opened, so an `added` row may name a page that does not exist yet.
function checkSpecChanges({ bodyOf, heading, at }) {
  if (!heading.has(SPEC_CHANGES)) return;
  const body = bodyOf(SPEC_CHANGES);
  if (body.join('\n').trim() === 'None') return;
  const rows = tableRows(body);
  const dataRows = rows.length > 0 && /^Change$/i.test(rows[0].cells[0].replace(/\*/g, '')) ? rows.slice(1) : rows;
  if (body.join('\n').trim() !== '' && dataRows.length === 0) at(heading.get(SPEC_CHANGES) + 1, `"${SPEC_CHANGES}" holds neither a table nor the word None`);
  for (const r of dataRows) {
    const row = heading.get(SPEC_CHANGES) + 2 + r.line;
    const [change = '', page = ''] = r.cells;
    if (r.cells.length !== 4) at(row, `the row "${change}" must have the four columns Change | Wiki page | What changes | Reason`);
    if (!SPEC_CHANGE_WORDS.includes(change)) at(row, `the change "${change}" must be ${SPEC_CHANGE_WORDS.join(', ')}`);
    if (!page.endsWith('.md') || page.startsWith('wiki/')) at(row, `the wiki page "${page}" must be a path under wiki/ that ends in .md, written without the wiki/ prefix`);
  }
}

// The tables of the document's ER diagram, or null when `## Data model` holds none (`None`, a missing section or a block of
// another type). -> Map table name -> table (see er.js).
export function erTablesOf(diagrams) {
  const diagram = diagrams.find((d) => d.kind === 'data-model');
  if (!diagram) return null;
  const type = diagram.text.split('\n').find((l) => l.trim() !== '' && !l.trim().startsWith('%%'));
  return type?.trim().split(/\s+/)[0] === 'erDiagram' ? readEr(diagram.text).tables : null;
}

// Column references (conventions, "The data model"): a backticked `name.column` whose `name` is a table of the ER diagram must
// name a column that table declares; any other `name.ext` is not read. `skip` holds the lines already judged elsewhere.
// -> [{ file, line, message }]
export function columnReferenceProblems({ file, text, tables, skip = new Set() }) {
  const problems = [];
  String(text ?? '').split(/\r?\n/).forEach((raw, i) => {
    if (skip.has(i + 1)) return;
    for (const m of raw.matchAll(COLUMN_REFERENCE)) {
      const table = tables.get(m[1]);
      if (table && !columnOf(table, m[2])) problems.push(problem(file, `names the column ${m[1]}.${m[2]}, which the table ${m[1]} does not declare in "${DATA_MODEL}"`, i + 1));
    }
  });
  return problems;
}

// `## Data model` (conventions, section 4, "The data model"): the section's form, the ER diagram's names, keys and links, the
// constraints table, and the entity-to-table mapping. Returns { problems: [{ line, message }], constraintLines: Set }.
// `diagram` is the section's block (or undefined), `er` its reading (null when it is not an erDiagram), `section` the document's
// { line, prose }, `classes` the class diagram's { diagram, classes, notes } (or undefined).
function checkDataModel({ diagram, er, section, classes, limits }) {
  const problems = [];
  const constraintLines = new Set();
  const add = (line, message) => problems.push({ line, message });
  if (!section) return { problems, constraintLines };
  const prose = section.prose.filter((p) => p.text.trim() !== '');
  const rows = prose
    .filter((p) => p.text.trim().startsWith('|'))
    .map((p) => ({ line: p.line, cells: p.text.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim().replace(/`/g, '')) }))
    .filter(({ cells }) => !cells.every((c) => /^:?-{3,}:?$/.test(c)) && !/^Table\.column$/i.test(cells[0]));
  const none = prose.find((p) => !p.text.trim().startsWith('|') && /^None\b/.test(p.text.trim()));

  if (!diagram) {
    if (rows.length > 0) add(rows[0].line, `"${DATA_MODEL}" holds a constraints table but no erDiagram block; draw the tables, or write None and its reason and no table`);
    else if (prose.length === 0) add(section.line, `"${DATA_MODEL}" is empty; hold one erDiagram block, or write "None - <reason>"`);
    else if (!none) add(prose[0].line, `"${DATA_MODEL}" holds neither an erDiagram block nor "None - <reason>"`);
    if (none && !NONE_WITH_REASON.test(none.text.trim())) add(none.line, `"${DATA_MODEL}" reads None without its reason; write "None - <reason>"`);
    return { problems, constraintLines };
  }
  if (none) add(none.line, `"${DATA_MODEL}" says None but also holds an erDiagram block; keep one of the two`);
  if (!er) return { problems, constraintLines };

  const at = (n, message) => add(diagram.line + n, `${DATA_MODEL}: ${message}`);
  for (const p of er.problems) at(p.line, p.message);
  const { tables, relationships } = er;
  if (tables.size > limits.maxTables) at(0, `declares ${tables.size} tables; the limit is ${limits.maxTables} (diagram-conventions.md); stubs count; split the slice by Feature`);

  // The stored entities of the class diagram and the tables they map to (a `Tables:` note names an irregular plural).
  const stored = classes ? [...classes.classes].filter(([name, c]) => isStored(c, name, classes.notes.stubs)) : [];
  const expected = new Map(); // table name -> entity name
  for (const [name] of stored) for (const table of classes.notes.tables.get(name) ?? [pluralize(snakeCase(name))]) expected.set(table, name);
  const overrides = new Map(stored.filter(([name]) => classes.notes.tables.has(name)).flatMap(([name]) => classes.notes.tables.get(name).map((t) => [t, name])));
  const singularForms = (table) => (overrides.has(table) ? [snakeCase(overrides.get(table)), ...singulars(table)] : singulars(table));

  for (const t of tables.values()) {
    const join = isJoinTable(t);
    const stub = isStubTable(t);
    if (!SNAKE.test(t.name)) at(t.line, `the table "${t.name}" is not snake_case`);
    if (!overrides.has(t.name) && !t.name.split('_').pop().endsWith('s')) {
      at(t.line, `the table "${t.name}" is not plural: table names are plural (the last word ends in "s"); name an irregular plural with "Tables: <name>" in the aggregate's rule note`);
    }
    if (!t.declared) at(t.line, `the table "${t.name}" is named only in a relationship; declare it with its columns`);
    else if (!join && !t.columns.some((c) => c.name === 'id' && c.keys.includes('PK'))) at(t.line, `the table "${t.name}" has no "id PK" column; every table has a primary key named id, except a pure join table`);
    for (const c of t.columns) {
      if (!SNAKE.test(c.name)) at(c.line, `the column ${t.name}.${c.name} is not snake_case`);
      const { nullable, reason } = nullability(c);
      if (nullable && reason === '') at(c.line, `the column ${t.name}.${c.name} is nullable but gives no reason; write "nullable: <the business reason the value can be absent>"`);
      if (nullable && c.keys.includes('PK')) at(c.line, `the column ${t.name}.${c.name} is a primary key and cannot be nullable`);
    }
    if (classes && !join && !stub && !expected.has(t.name)) {
      at(t.line, `the table "${t.name}" has no stored entity in the class diagram: draw the entity, mark the table a stub with "(see <slice>)" on its id, or make it a join table`);
    }
  }
  for (const rel of relationships) {
    if (rel.fromMany && rel.toMany) at(rel.line, `the link ${rel.from} }o--o{ ${rel.to} is many-to-many; add a join table such as ${singulars(rel.from)[0] ?? rel.from}_${rel.to} that holds a foreign key to each side`);
  }
  if (classes) {
    for (const [name, c] of stored) {
      for (const table of classes.notes.tables.get(name) ?? [pluralize(snakeCase(name))]) {
        if (!tables.has(table)) add(classes.diagram.line + c.line, `${CLASS_HEADING}: the stored entity ${name} has no table; expected "${table}" in "${DATA_MODEL}" (an irregular plural is named with "Tables: <name>" in the aggregate's rule note)`);
      }
    }
  }

  // The constraints table.
  const byColumn = new Map(); // "table.column" -> { line, references }
  for (const { line, cells } of rows) {
    constraintLines.add(line);
    const key = cells[0];
    const label = `the constraints row "${key}"`;
    if (cells.length !== 6) {
      add(line, `${DATA_MODEL}: ${label} must have the six columns ${CONSTRAINT_COLUMNS}`);
      continue;
    }
    const [tableName, columnName] = key.split('.');
    const table = tables.get(tableName);
    const column = table && columnOf(table, columnName);
    if (!columnName) add(line, `${DATA_MODEL}: ${label} must name Table.column`);
    else if (!table) add(line, `${DATA_MODEL}: ${label} names the table ${tableName}, which is not a table of the ER diagram`);
    else if (!column) add(line, `${DATA_MODEL}: ${label} names the column ${key}, which the table ${tableName} does not declare`);
    else if (!column.keys.includes('FK')) add(line, `${DATA_MODEL}: ${label} names ${key}, which the ER diagram does not mark FK; a row names only a foreign key`);
    else if (byColumn.has(key)) add(line, `${DATA_MODEL}: ${label} appears twice; a foreign key has exactly one row`);
    const [, references, onDelete, index, source, steps] = cells;
    const [refTable, refColumn] = references.split('.');
    if (!refTable || !refColumn) add(line, `${DATA_MODEL}: ${label} has References "${references}"; write table.column`);
    else if (!tables.has(refTable)) add(line, `${DATA_MODEL}: ${label} references the table ${refTable}, which is not a table of the ER diagram`);
    else if (!columnOf(tables.get(refTable), refColumn)) add(line, `${DATA_MODEL}: ${label} references the column ${references}, which the table ${refTable} does not declare`);
    if (!ON_DELETE.includes(onDelete)) add(line, `${DATA_MODEL}: ${label} has On delete "${onDelete}"; it must be one of ${ON_DELETE.join(', ')}`);
    if (index === '') add(line, `${DATA_MODEL}: ${label} has an empty Index; every foreign key is indexed, so name the index`);
    if (source === '') add(line, `${DATA_MODEL}: ${label} has an empty Source; name a decision id of "## Design decisions" or a data-model rule`);
    if (steps === '') add(line, `${DATA_MODEL}: ${label} has an empty Steps; name the steps that rely on the constraint`);
    if (column) byColumn.set(key, { line, refTable });
  }

  // Foreign keys: a row each, and the name after the table referred to.
  for (const t of tables.values()) {
    for (const c of t.columns.filter((col) => col.keys.includes('FK'))) {
      const row = byColumn.get(`${t.name}.${c.name}`);
      if (!row) at(c.line, `the foreign key ${t.name}.${c.name} has no row in the constraints table of "${DATA_MODEL}"`);
      const linked = relationships.filter((r) => (r.from === t.name && r.fromMany) || (r.to === t.name && r.toMany)).map((r) => (r.from === t.name ? r.to : r.from));
      const refs = row && tables.has(row.refTable) ? [row.refTable] : linked;
      const forms = refs.flatMap(singularForms);
      const named = forms.some((f) => c.name === `${f}_id` || c.name.endsWith(`_${f}_id`));
      if (!c.name.endsWith('_id') || (forms.length > 0 && !named)) {
        const example = forms.length > 0 ? ` (for ${refs[0]}: ${forms[0]}_id)` : '';
        at(c.line, `the foreign key ${t.name}.${c.name} is not named after its table: a foreign key is named <singular_table>_id${example}`);
      }
    }
  }
  return { problems, constraintLines };
}

// The path of needs that leads from `from` back to `target` -> ['<backlog>/<slice>', ..., target], or null.
function pathBack(from, target, slices, seen = new Set()) {
  if (from === target) return [target];
  if (seen.has(from)) return null;
  seen.add(from);
  const backlog = from.slice(0, from.indexOf('/'));
  for (const name of slices.get(from) ?? []) {
    const rest = pathBack(sliceKey(name, backlog), target, slices, seen);
    if (rest) return [from, ...rest];
  }
  return null;
}

// The `Depends on:` line, when the document has one: each name is another slice of the data folder, and no cycle comes back.
function checkDependsOn({ file, text, slice, backlog, slices }) {
  const [first, ...more] = dependsOnLines(text);
  if (!first) return [];
  const self = `${backlog}/${slice}`;
  const shownName = (key) => (key.startsWith(`${backlog}/`) ? key.slice(backlog.length + 1) : key);
  const problems = more.map((other) => problem(file, 'the header has a second "Depends on:" line; keep one', other.line));
  const at = (message) => problems.push(problem(file, message, first.line));
  for (const name of first.names) {
    const key = sliceKey(name, backlog);
    if (name === '') at('"Depends on:" has an empty name; write "none" or the slices, separated by commas');
    else if (key === self) at(`"Depends on:" names the slice itself, "${name}"`);
    else if (!slices.has(key)) at(`"Depends on:" names "${name}", which is not a slice of the data folder (write <slice>, or <backlog>/<slice> for another backlog)`);
    else {
      const back = pathBack(key, self, slices);
      if (back) at(`"Depends on:" makes a cycle: ${[self, ...back].map(shownName).join(' needs ')}`);
    }
  }
  return problems;
}

// The whole slice. Input:
//   backlog      backlog file name without .csv          slice   the slice name
//   files        { 'UC-<slice>.md': text }: a slice is one document plus source.json
//   stories      the backlog stories in the slice's scope (loadBacklog stories)
//   limits       parseLimits(...)
//   repo         null (no repo read) or any object (the skill read the repo, so the no-repo limits are lifted)
//   slices       every slice of the data folder, `<backlog>/<slice>` -> the names on its `Depends on:` line ([] when it has none)
// -> { ok, problems: [{ file, line?, message }], diagrams: [{ heading, line, text }] }; `diagrams` are the document's mermaid
// blocks, for the caller's parser step.
export function checkSlice({ slice, files, stories, limits, repo = null, backlog = '', slices = new Map() }) {
  const problems = [];
  const specName = `UC-${slice}.md`;
  if (!new RegExp(`^${SLUG}$`).test(slice)) problems.push(problem('', `the slice name "${slice}" must be a lowercase slug`));
  if (!(specName in files)) problems.push(problem(specName, 'is missing'));
  for (const f of Object.keys(files)) if (f !== specName) problems.push(problem(f, `is not part of a slice: a slice is one document (${specName}) plus source.json`));
  if (!(specName in files)) return { ok: false, problems, diagrams: [] };

  const document = readDocument(files[specName]);
  for (const p of document.problems) problems.push(problem(specName, p.message, p.line));
  if (!document.diagrams.some((d) => d.kind === 'class')) problems.push(problem(specName, 'has no "## Class diagram" heading with a mermaid block'));
  if (!document.diagrams.some((d) => d.kind === 'sequence')) problems.push(problem(specName, 'the slice needs at least one "### Sequence: <flow>" heading with a mermaid block'));

  const flows = new Map();
  const tables = erTablesOf(document.diagrams);
  let classes;
  for (const diagram of document.diagrams) {
    const r = checkDiagram({ diagram, limits, tables });
    problems.push(...r.problems.map((p) => problem(specName, p.message, p.line)));
    if (diagram.kind === 'sequence') flows.set(diagram.flow, { hasAlt: r.hasAlt, ids: r.ids });
    if (diagram.kind === 'class' && r.classInfo) classes = { diagram, ...r.classInfo };
  }
  const model = document.diagrams.find((d) => d.kind === 'data-model');
  const dataModel = checkDataModel({ diagram: model, er: tables && readEr(model.text), section: document.dataModel, classes, limits });
  problems.push(...dataModel.problems.map((p) => problem(specName, p.message, p.line)));
  if (tables) problems.push(...columnReferenceProblems({ file: specName, text: files[specName], tables, skip: dataModel.constraintLines }));
  problems.push(...checkSpec({ file: specName, text: files[specName], slice, stories, flows, repo }));
  problems.push(...checkDependsOn({ file: specName, text: files[specName], slice, backlog, slices }));
  return { ok: problems.length === 0, problems, diagrams: document.diagrams.map(({ heading, line, text }) => ({ heading, line, text })) };
}

// One line per problem: `file:line: message` (or `file: message`).
export const formatProblems = (problems) => problems.map((p) => `${p.file ? p.file + (p.line ? `:${p.line}` : '') + ': ' : ''}${p.message}`);
