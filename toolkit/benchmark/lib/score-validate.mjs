// The validate scorer. Claims of a validation.md are matched to the case's expected verdicts by Source (a task id or a story criterion),
// never by claim ID, because a model numbers its claims its own way.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const normalizeSource = (s) => s.replace(/`/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const normalizeVerdict = (v) => v.replace(/[*`]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

// The key of the expected Source that appears in `cell` as a whole term, or null. A term is bounded by the start or end of the cell, whitespace,
// or punctuation (parentheses, comma, semicolon, colon, brackets, slash, dot), so `H1-HT-0001 AC1` is not found in `H1-HT-0001 AC12` and
// `T-streaks-best` is not found in `T-streaks-best-cache`. When the cell holds several expected Sources, the one that appears first counts.
function matchSource(cell, expected) {
  const text = normalizeSource(cell);
  let best = null;
  for (const e of expected) {
    let from = 0;
    for (;;) {
      const at = text.indexOf(e.key, from);
      if (at === -1) break;
      const before = at === 0 ? '' : text[at - 1];
      const after = text[at + e.key.length] ?? '';
      if (/^[\s()[\],;:.\/]?$/.test(before) && /^[\s()[\],;:.\/]?$/.test(after)) {
        if (!best || at < best.at) best = { at, key: e.key };
        break;
      }
      from = at + 1;
    }
  }
  return best?.key ?? null;
}

// The rows of the claims table: [{ claim, source, verdict, evidence }]. Rows are the lines with at least four cells after the header row.
export function parseValidation(text) {
  const claims = [];
  let inTable = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith('|')) { inTable = false; continue; }
    const cells = line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
    if (cells.every((c) => /^:?-+:?$/.test(c))) { inTable = true; continue; }
    if (!inTable || cells.length < 4) continue;
    claims.push({ claim: cells[0], source: cells[1], verdict: normalizeVerdict(cells[2]), evidence: cells.slice(3).join('|') });
  }
  return claims;
}

// expected: [{ source, verdict, browser? }]. backendOnly leaves out the expected claims that need a browser, and ignores a run's claims for them.
// Per expected Source the first claim counts; a missing one is wrong; later claims for the same Source are ignored.
// An extra claim is one whose Source is expected nowhere. Score = (right - extra) / expected, never below 0.
export function scoreValidate(claims, expected, { backendOnly = false } = {}) {
  const all = expected.map((e) => ({ ...e, key: normalizeSource(e.source) }));
  const kept = backendOnly ? all.filter((e) => !e.browser) : all;
  const ignored = new Set(all.filter((e) => !kept.includes(e)).map((e) => e.key));
  // A claim belongs to the expected Source it names as a whole term; a cell with no expected Source keeps its own text as its key (an extra claim).
  const byKey = new Map();
  for (const c of claims) {
    const key = matchSource(c.source, all) ?? normalizeSource(c.source);
    if (!byKey.has(key)) byKey.set(key, c);
  }
  let right = 0;
  const wrong = [];
  const missing = [];
  for (const e of kept) {
    const c = byKey.get(e.key);
    if (!c) { missing.push(e.source); wrong.push(e.source); }
    else if (c.verdict === normalizeVerdict(e.verdict)) right += 1;
    else wrong.push(e.source);
  }
  const knownKeys = new Set(all.map((e) => e.key));
  const extra = [...byKey.entries()].filter(([key]) => !knownKeys.has(key) && !ignored.has(key)).map(([, c]) => c.source);
  const quality = kept.length === 0 ? 0 : Math.max(0, (right - extra.length) / kept.length);
  return { quality, right, expected: kept.length, wrong, missing, extra, backendOnly };
}

export function scoreValidationFile({ runDir, caseDef }) {
  const [backlog, slice] = caseDef.slice.split('/');
  const file = path.join(runDir, '.plans', backlog, 'slices', slice, 'validation.md');
  const claims = fs.existsSync(file) ? parseValidation(fs.readFileSync(file, 'utf8')) : [];
  return scoreValidate(claims, caseDef.expected, { backendOnly: caseDef.backendOnly === true });
}

// Whether the defect patch applies cleanly to the app files in `dir` (git apply --check). Uses git only, no PowerShell.
export function defectApplies(dir, patchFile) {
  const r = spawnSync('git', ['apply', '--check', '--whitespace=nowarn', patchFile], { cwd: dir, encoding: 'utf8' });
  return { ok: r.status === 0, stderr: r.stderr };
}
