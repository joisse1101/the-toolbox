// The append-only results table (toolkit/benchmark/results.csv) and the summary over its rows.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const COLUMNS = ['date', 'git_hash', 'versions', 'case', 'arm', 'run', 'valid', 'reason', 'quality', 'cost_usd', 'input_tokens', 'output_tokens', 'minutes'];

const quote = (v) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const formatRow = (row) => COLUMNS.map((c) => quote(row[c])).join(',');

// Parses CSV text (quotes, doubled quotes, CRLF or LF) into rows of objects keyed by the header.
export function parseCsv(text) {
  const records = [];
  let record = [];
  let field = '';
  let inQuotes = false;
  let any = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"') { inQuotes = true; any = true; }
    else if (ch === ',') { record.push(field); field = ''; any = true; }
    else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      if (any || field) { record.push(field); records.push(record); }
      record = []; field = ''; any = false;
    } else { field += ch; any = true; }
  }
  if (any || field) { record.push(field); records.push(record); }
  if (records.length === 0) return [];
  const [header, ...rest] = records;
  return rest.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
}

export function readResults(file) {
  return fs.existsSync(file) ? parseCsv(fs.readFileSync(file, 'utf8')) : [];
}

// Adds one row. Writes the header only when the file is missing or empty, and never rewrites an earlier byte: the row is appended.
export function appendRow(file, row) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const eol = existing.includes('\r\n') ? '\r\n' : '\n';
  let add = '';
  if (existing === '') add += `${COLUMNS.join(',')}${eol}`;
  else if (!/\n$/.test(existing)) add += eol;
  add += `${formatRow(row)}${eol}`;
  fs.appendFileSync(file, add);
}

const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

export function median(values) {
  const s = [...values].sort((a, b) => a - b);
  if (s.length === 0) return null;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const fmt = (n) => (n === null ? 'n/a' : String(Math.round(n * 1000) / 1000));
const spread = (values) => (values.length === 0 ? 'n/a' : `median ${fmt(median(values))} (range ${fmt(Math.min(...values))} to ${fmt(Math.max(...values))})`);

// One entry per case and arm: median and range of quality, cost and minutes over the valid runs, and the count of invalid runs.
export function summarize(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = `${row.case}\u0000${row.arm}`;
    if (!groups.has(key)) groups.set(key, { case: row.case, arm: row.arm, rows: [] });
    groups.get(key).rows.push(row);
  }
  return [...groups.values()].map((g) => {
    const valid = g.rows.filter((r) => String(r.valid).toLowerCase() === 'true');
    const column = (name) => valid.map((r) => num(r[name])).filter((n) => n !== null);
    return { case: g.case, arm: g.arm, total: g.rows.length, valid: valid.length, invalid: g.rows.length - valid.length, quality: column('quality'), cost: column('cost_usd'), minutes: column('minutes') };
  });
}

export function summaryLines(rows) {
  return summarize(rows).map((s) => {
    const invalid = s.invalid === 0 ? 'none invalid' : `${s.invalid} of ${s.total} runs ${s.invalid === 1 ? 'was' : 'were'} invalid and left out`;
    return `${s.case} | ${s.arm} | ${s.valid} valid of ${s.total} runs (${invalid}) | quality ${spread(s.quality)} | cost_usd ${spread(s.cost)} | minutes ${spread(s.minutes)}`;
  });
}

// "jois-code/apply=1.4.1;jois-code/review=..." read from each command file's metadata version.
export function commandVersions(commandsDir, names) {
  return names.map((n) => {
    const text = fs.readFileSync(path.join(commandsDir, `${n}.md`), 'utf8');
    const m = /^metadata:\s*\r?\n(?:[ \t]+.*\r?\n)*?[ \t]+version:\s*"?([^"\r\n]+)"?/m.exec(text);
    return `${n}=${m ? m[1].trim() : 'unknown'}`;
  }).join(';');
}

export function gitShortHash(cwd) {
  const r = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : 'unknown';
}
