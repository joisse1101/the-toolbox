// A pure reader for the `erDiagram` subset that references/diagram-conventions.md allows (section 4, "The data model"), and the
// plural and singular helpers the data-model checks share. Mermaid's own parser judges the syntax (parse-mermaid.mjs); this reader
// only turns text that already parses into structure, so the checks stay DOM-free. It reads:
//   an entity block   name { type column PK|FK|UK "comment" ... }
//   a relationship    a ||--o{ b : "label"
// Anything else inside an entity block is returned as a problem, never skipped.

const ENTITY_OPEN = /^([A-Za-z_]\w*)\s*\{\s*(\})?\s*$/;
const COLUMN = /^([A-Za-z_]\w*)\s+([A-Za-z_]\w*)((?:\s+(?:PK|FK|UK)(?:\s*,\s*(?:PK|FK|UK))*)?)\s*(?:"([^"]*)")?\s*$/;
const RELATIONSHIP = /^([A-Za-z_]\w*)\s+([|o}{]{2})(--|\.\.)([|o}{]{2})\s+([A-Za-z_]\w*)\s*(?::\s*(.*?))?\s*$/;
const STUB_COMMENT = /\(see\s+[^)]+\)/;
const NULLABLE = /^nullable:/;

const isVowel = (c) => 'aeiou'.includes(c);

// The plural of a word by the conventions' simple rules: consonant + `y` becomes `ies`; a word ending in `s`, `x`, `ch` or `sh`
// adds `es`; anything else adds `s`. Only the end of the string changes, so a snake_case name pluralises its last word.
export function pluralize(word) {
  const w = String(word);
  if (/[^aeiou]y$/.test(w)) return `${w.slice(0, -1)}ies`;
  if (/(?:s|x|ch|sh)$/.test(w)) return `${w}es`;
  return `${w}s`;
}

// The singulars a plural may come from, most likely first, because the reverse rules are ambiguous (`addresses` is `address`,
// `responses` is `response`). A word that does not end in `s` has none.
export function singulars(word) {
  const w = String(word);
  if (w.endsWith('ies') && w.length > 3 && !isVowel(w[w.length - 4])) return [`${w.slice(0, -3)}y`];
  if (/(?:s|x|ch|sh)es$/.test(w)) return [w.slice(0, -2), w.slice(0, -1)];
  if (w.endsWith('s') && !w.endsWith('ss')) return [w.slice(0, -1)];
  return [];
}

export const singular = (word) => singulars(word)[0] ?? String(word);

// A PascalCase class name as snake_case: `UserAccount` -> `user_account`.
export const snakeCase = (name) => String(name).replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2').replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

// erDiagram text -> { tables: Map name -> { name, line, declared, columns: [{ name, type, keys, comment, line }] },
//   relationships: [{ line, from, to, fromMany, toMany, label }], problems: [{ line, message }] }
// `line` is the line within the block (the first line is 1). `declared` is false for a table that only a relationship names.
export function readEr(text) {
  const tables = new Map();
  const relationships = [];
  const problems = [];
  let open = null;
  const table = (name, line, declared) => {
    if (!tables.has(name)) tables.set(name, { name, line, declared, columns: [] });
    else if (declared) Object.assign(tables.get(name), { declared: true, line });
    return tables.get(name);
  };

  String(text ?? '').split('\n').forEach((raw, i) => {
    const n = i + 1;
    const line = raw.trim();
    if (line === '' || line.startsWith('%%') || line === 'erDiagram') return;
    if (open) {
      if (line === '}') {
        open = null;
        return;
      }
      const column = COLUMN.exec(line);
      if (!column) {
        problems.push({ line: n, message: `the line "${line}" in the table ${open.name} is not "type column [PK|FK|UK] [\\"comment\\"]"` });
        return;
      }
      const [, type, name, keys, comment = ''] = column;
      open.columns.push({ name, type, keys: keys.split(/[\s,]+/).filter(Boolean), comment, line: n });
      return;
    }
    const entity = ENTITY_OPEN.exec(line);
    if (entity) {
      const t = table(entity[1], n, true);
      if (!entity[2]) open = t;
      return;
    }
    const rel = RELATIONSHIP.exec(line);
    if (rel) {
      const [, from, left, , right, to, label = ''] = rel;
      table(from, n, false);
      table(to, n, false);
      relationships.push({ line: n, from, to, fromMany: left[0] === '}', toMany: right[1] === '{', label: label.replace(/^"|"$/g, '') });
      return;
    }
    problems.push({ line: n, message: `the line "${line}" is neither a table block nor a relationship` });
  });
  if (open) problems.push({ line: open.line, message: `the table ${open.name} is never closed with }` });
  return { tables, relationships, problems };
}

export const columnOf = (table, name) => table.columns.find((c) => c.name === name);

// A stub of another slice's table: its `id` comment names the owner, `(see <slice>)`.
export const isStubTable = (table) => STUB_COMMENT.test(columnOf(table, 'id')?.comment ?? '');

// A pure join table: no `id`, exactly two columns, both PK and FK.
export const isJoinTable = (table) => !columnOf(table, 'id') && table.columns.length === 2 && table.columns.every((c) => c.keys.includes('PK') && c.keys.includes('FK'));

// A column is NOT NULL unless its comment starts with `nullable:`. -> { nullable, reason }
export function nullability(column) {
  if (!NULLABLE.test(column.comment)) return { nullable: false, reason: '' };
  return { nullable: true, reason: column.comment.slice('nullable:'.length).trim() };
}
