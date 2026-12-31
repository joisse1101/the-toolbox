// The rules of the slice queue (/jois-code:run-slices): what a slice's files say, which state it is in, where its branch
// starts and the order to run in. Pure: read-slice-queue.mjs reads git and passes the facts in. A slice is keyed `<backlog>/<slice>`.
import { countTasks } from './tasks.js';

export const ANSWERED = 'answered by the user before the run';
const WIP_SUBJECT = /^(?:[a-z]+(?:\([^)]*\))?!?:\s*)?wip\b/i;
const FILE_PATH = /\b[\w.-]+(?:\/[\w.-]+)*\.(?:py|js|jsx|mjs|cjs|ts|tsx|java|cs|go|rb|php|rs|kt|swift|sql|ya?ml|json|toml|xml|html|css|sh|ps1)\b/g;

export const isWip = (subject) => WIP_SUBJECT.test(subject ?? '');
export const featBranch = (key) => `feat/${key.slice(key.indexOf('/') + 1)}`;

// The lines under a heading, up to the next heading of the same or a higher level.
export function sectionLines(markdown, heading) {
  const lines = String(markdown ?? '').split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === heading);
  if (start === -1) return [];
  const level = heading.indexOf(' ');
  const out = [];
  for (const line of lines.slice(start + 1)) {
    const next = /^(#+)\s/.exec(line);
    if (next && next[1].length <= level) break;
    out.push(line);
  }
  return out;
}

const cellsOf = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '/'));
const isSeparator = (cells) => cells.every((c) => /^:?-{3,}:?$/.test(c));
const plain = (text) => String(text).replace(/\\?\|/g, '/').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

// Every row of "Design decisions" and "Open questions" that says TBC -> [{ kind: 'design' | 'question', id, text, answerPrefix }].
export function tbcDecisions(document) {
  const found = [];
  for (const [heading, kind] of [['## Design decisions', 'design'], ['## Open questions', 'question']]) {
    for (const line of sectionLines(document, heading)) {
      if (!/\bTBC\b/.test(line)) continue;
      const cells = line.trim().startsWith('|') ? cellsOf(line) : [line.trim().replace(/^[-*]\s+/, '')];
      if (isSeparator(cells)) continue;
      const id = kind === 'design' && cells.length > 1 ? cells[0].replace(/[`*]/g, '') : null;
      const text = id === null ? cells[0] : cells[1];
      found.push({ kind, id, text, answerPrefix: id ?? text });
    }
  }
  return found;
}

// The questions that decisions.md holds an answer for: `- take-it-away: <question> | <options> | <choice> | answered by the user before the run`.
export function answeredQuestions(...texts) {
  const questions = [];
  for (const text of texts) {
    for (const line of String(text ?? '').split(/\r?\n/)) {
      const m = /^\s*-\s*take-it-away:\s*(.*)$/.exec(line);
      if (!m) continue;
      const fields = m[1].split(' | ');
      if (fields.length >= 4 && fields.at(-1).trim() === ANSWERED) questions.push(fields[0]);
    }
  }
  return questions;
}

// The matching rule: an answer belongs to a TBC row when its question starts with the row's answerPrefix (the D id of a design
// decision, else the text of the row), followed by the end or by a character that is no letter or digit, so that D1 does not
// answer D10. Case, backticks, asterisks and runs of spaces are ignored.
export function isAnswered(decision, questions) {
  const prefix = plain(decision.answerPrefix);
  return questions.some((q) => {
    const question = plain(q);
    return question.startsWith(prefix) && !/[a-z0-9]/.test(question.charAt(prefix.length));
  });
}

// The texts of the list items among `lines`, without a "none" one.
export const bullets = (lines) => lines.map((l) => /^\s*-\s+(.*?)\s*$/.exec(l)?.[1]).filter((b) => b && !/^none\.?$/i.test(b));

// ARCHIVED.md (the format /jois-code:archive writes) -> { testedCommit, validation: { run, claims } | null, knownLimits, decisions }.
export function parseArchived(text) {
  const row = (lines, name) => {
    for (const line of lines) {
      if (!line.trim().startsWith('|')) continue;
      const cells = cellsOf(line);
      if (cells[0] === name) return (cells[1] ?? '').replace(/`/g, '') || null;
    }
    return null;
  };
  const validation = sectionLines(text, '## Validation');
  const run = row(validation, 'Run');
  const claims = row(validation, 'Claims');
  return {
    testedCommit: row(validation, 'Tested commit'),
    validation: run || claims ? { run, claims } : null,
    knownLimits: ['### Known, not fixed', '### Not fixed by design'].flatMap((h) => bullets(sectionLines(text, h))),
    decisions: bullets(sectionLines(text, '## Decisions made without review')),
  };
}

// The commits that no default branch holds, as Map sha -> parents. Answers every commit of the map reachable from `sha`.
export function reachable(graph, sha) {
  const seen = new Set();
  const todo = [sha];
  while (todo.length) {
    const next = todo.pop();
    if (seen.has(next) || !graph.has(next)) continue;
    seen.add(next);
    todo.push(...graph.get(next));
  }
  return seen;
}

// The lowest of the branches that hold one slice's record ([{ name, tip }], none wip): feat/<slice> unless another holder is
// below it, else the holder that no other holder is below, the one with the fewest commits first.
export function lowestHolder(holders, own, graph) {
  if (holders.length < 2) return holders[0] ?? null;
  const reach = new Map(holders.map((h) => [h.name, reachable(graph, h.tip)]));
  const below = (a, b) => a.tip !== b.tip && reach.get(b.name).has(a.tip);
  const sorted = [...holders].sort((a, b) => reach.get(a.name).size - reach.get(b.name).size || (b.name === own) - (a.name === own) || (a.name < b.name ? -1 : 1));
  const mine = holders.find((h) => h.name === own);
  if (mine && !holders.some((h) => below(h, mine))) return mine;
  return sorted.find((h) => !sorted.some((other) => below(other, h))) ?? sorted[0];
}

// -> { state, reason } by the table "How a state is decided" of the change run-several-slices: the first row that holds.
// facts: { merged, readyBranch, working, checkedOutIn, moreTicked: { branch, ticked }, reasonFile, wipRecord,
// unmet: [string], needsMissing, openDecisions: number }.
export function stateOf(facts) {
  const is = (state, reason = null) => ({ state, reason });
  if (facts.merged) return is('merged');
  if (facts.readyBranch) return is('ready');
  if (facts.working) return is('being built', 'a session is working in the build worktree');
  if (facts.checkedOutIn) return is('built elsewhere', `${facts.checkedOutIn.branch} is checked out in ${facts.checkedOutIn.path}`);
  if (facts.moreTicked) return is('built elsewhere', `the branch ${facts.moreTicked.branch} holds more ticked tasks (${facts.moreTicked.ticked})`);
  if (facts.reasonFile) return is('blocked', facts.reasonFile);
  if (facts.wipRecord) return is('blocked', `${facts.wipRecord} holds the record of the slice, but its newest commit is a wip commit`);
  if (facts.unmet.length) return is('waiting', `waiting for ${facts.unmet.join(', ')}`);
  const missing = [];
  if (facts.needsMissing) missing.push('it has no "Depends on:" line');
  if (facts.openDecisions) missing.push(`${facts.openDecisions} open TBC decision${facts.openDecisions === 1 ? '' : 's'}`);
  return missing.length ? is('needs the user', missing.join('; ')) : is('can start');
}

// The first cycle among the needs of `keys`, as [key, ..., key], or null. `needsOf` answers [] for a slice whose line is not read.
export function findCycle(keys, needsOf) {
  const done = new Set();
  const visit = (key, path) => {
    if (path.includes(key)) return [...path.slice(path.indexOf(key)), key];
    if (done.has(key)) return null;
    for (const need of needsOf(key)) {
      const cycle = visit(need, [...path, key]);
      if (cycle) return cycle;
    }
    done.add(key);
    return null;
  };
  for (const key of keys) {
    const cycle = visit(key, []);
    if (cycle) return cycle;
  }
  return null;
}

// Every slice a slice needs, directly or through another.
export function allNeeds(key, needsOf, seen = new Set()) {
  for (const need of needsOf(key)) {
    if (seen.has(need)) continue;
    seen.add(need);
    allNeeds(need, needsOf, seen);
  }
  return seen;
}

// Each key after the keys it needs, otherwise in the given order: again and again the first one whose needs are all placed.
// A need that is not among the keys counts as placed. There is no cycle when this is called.
export function runOrder(keys, needsOf, first = null) {
  const left = [...keys];
  const placed = [];
  if (first && left.includes(first)) placed.push(...left.splice(left.indexOf(first), 1));
  while (left.length) {
    const at = left.findIndex((key) => needsOf(key).every((need) => !left.includes(need)));
    placed.push(...left.splice(Math.max(at, 0), 1));
  }
  return placed;
}

// The keys of `candidates` whose every need is met or is itself one of the answer.
export function satisfiable(candidates, needsOf, isMet) {
  const kept = new Set(candidates);
  for (let changed = true; changed;) {
    changed = false;
    for (const key of kept) {
      if (needsOf(key).every((need) => isMet(need) || kept.has(need))) continue;
      kept.delete(key);
      changed = true;
    }
  }
  return candidates.filter((key) => kept.has(key));
}

// Where a branch starts. `open` are the unmerged needs, `contains(a, b)` says the branch of a contains the branch of b.
// -> { from: key | null (the default branch) } or { conflict: [the needs that no one branch holds together] }.
export function startingNeed(open, contains) {
  if (open.length === 0) return { from: null };
  const top = open.find((a) => open.every((b) => a === b || contains(a, b)));
  if (top) return { from: top };
  return { conflict: open.filter((a) => !open.some((b) => b !== a && contains(b, a))) };
}

// Pairs of slices where neither needs the other and both task lists name the same file -> [{ slices: [a, b], paths }].
export function overlaps(keys, tasksOf, needsOf) {
  const paths = new Map(keys.map((key) => [key, new Set(String(tasksOf(key)).match(FILE_PATH) ?? [])]));
  const found = [];
  keys.forEach((a, i) => {
    for (const b of keys.slice(i + 1)) {
      if (allNeeds(a, needsOf).has(b) || allNeeds(b, needsOf).has(a)) continue;
      const shared = [...paths.get(a)].filter((p) => paths.get(b).has(p)).sort();
      if (shared.length) found.push({ slices: [a, b], paths: shared });
    }
  });
  return found;
}

export const ticked = (tasksText) => countTasks(tasksText).done;

// The ready branches as a stack. `ready` is Map key -> { name, tip }, `needsOf` answers the ready keys a key needs.
// -> { stacked: keys, lowest first, baseOf: key -> the branch that key's branch is on }.
export function stackReady(ready, needsOf, graph, defaultName) {
  const keys = [...ready.keys()];
  const height = new Map(keys.map((key) => [key, reachable(graph, ready.get(key).tip).size]));
  const byHeight = [...keys].sort((a, b) => height.get(a) - height.get(b));
  const stacked = findCycle(keys, needsOf) ? byHeight : runOrder(byHeight, needsOf);
  // The nearest ready branch below this one; after a lower branch moved, the branch of a needed key; else the default branch.
  const baseOf = (key) => {
    const { name, tip } = ready.get(key);
    const reach = reachable(graph, tip);
    const below = stacked.map((k) => ready.get(k)).filter((b) => b.tip !== tip && reach.has(b.tip))
      .sort((a, b) => reachable(graph, a.tip).size - reachable(graph, b.tip).size);
    const needed = needsOf(key).map((k) => ready.get(k)).filter((b) => b.name !== name);
    return (below.at(-1) ?? needed.at(-1))?.name ?? defaultName;
  };
  return { stacked, baseOf };
}
