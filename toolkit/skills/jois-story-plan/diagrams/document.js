// Reads a slice's document (UC-<slice>.md) into its diagrams: each fenced `mermaid` block with the heading it sits under.
// A diagram is named by its heading (`## Class diagram`, `## Data model`, `### Sequence: <flow>`), so a block under another
// heading, a diagram heading with no block or with two, and a repeated heading are problems. `## Data model` may hold no block
// when it reads `None`, so the reader allows none there and the checks judge the text. Pure: the caller passes the text.

const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';
const HEADING = /^(#{1,6})\s+(.*?)\s*$/;
const CLASS_HEADING = '## Class diagram';
const DATA_MODEL_HEADING = '## Data model';
const SEQUENCE_HEADING = new RegExp(`^### Sequence: (${SLUG})$`);
const FENCE_OPEN = /^\s*```+\s*([\w-]*)/;
const FENCE_CLOSE = /^\s*```+\s*$/;

// Which diagram a heading names: { kind: 'class' } | { kind: 'data-model' } | { kind: 'sequence', flow } | null.
function diagramOf(heading) {
  if (heading === CLASS_HEADING) return { kind: 'class' };
  if (heading === DATA_MODEL_HEADING) return { kind: 'data-model' };
  const sequence = SEQUENCE_HEADING.exec(heading);
  return sequence ? { kind: 'sequence', flow: sequence[1] } : null;
}

const SECTION_START = /^##\s/;
const DEPENDS_ON = /^Depends on:(.*)$/;

// The `Depends on:` lines of a document's header, the lines before its first `##` heading -> [{ line, names }]. `names` is []
// for `none`, else the comma-separated names as written; an empty value or a stray comma gives an empty name.
export function dependsOnLines(markdown) {
  const found = [];
  for (const [i, raw] of String(markdown ?? '').split(/\r?\n/).entries()) {
    if (SECTION_START.test(raw)) break;
    const value = DEPENDS_ON.exec(raw)?.[1].trim();
    if (value === undefined) continue;
    found.push({ line: i + 1, names: value === 'none' ? [] : value.split(',').map((name) => name.trim()) });
  }
  return found;
}

// The slices a document says must be built first: null when it has no `Depends on:` line, [] for `none`, else the names,
// each `<slice>` (of the same backlog) or `<backlog>/<slice>`.
export const readDependsOn = (markdown) => dependsOnLines(markdown)[0]?.names ?? null;

// markdown -> { diagrams: [{ kind, flow?, heading, line, text }], dataModel, problems: [{ message, line? }] }
// `line` is the line of the opening fence, `text` the block's content (the parser's line n is document line `line` + n).
// `dataModel` is null without a `## Data model` heading, else { line, prose: [{ text, line }] }: the heading's line and the lines of the
// section outside its fence (the `None` line and the constraints table).
export function readDocument(markdown) {
  const diagrams = [];
  const problems = [];
  const headings = new Map(); // diagram heading -> { line, blocks }
  let heading = null;
  let fence = null; // { lang, line, body }
  let dataModel = null;

  String(markdown ?? '').split(/\r?\n/).forEach((raw, i) => {
    const n = i + 1;
    if (fence) {
      if (!FENCE_CLOSE.test(raw)) {
        fence.body.push(raw);
        return;
      }
      if (fence.lang === 'mermaid') {
        const named = heading && diagramOf(heading);
        if (!named) problems.push({ line: fence.line, message: `the mermaid block is not under "${CLASS_HEADING}", "${DATA_MODEL_HEADING}" or a "### Sequence: <flow>" heading` });
        else {
          headings.get(heading).blocks += 1;
          diagrams.push({ ...named, heading, line: fence.line, text: fence.body.join('\n') });
        }
      }
      fence = null;
      return;
    }
    const open = FENCE_OPEN.exec(raw);
    if (open) {
      fence = { lang: open[1].toLowerCase(), line: n, body: [] };
      return;
    }
    const h = HEADING.exec(raw);
    if (!h) {
      if (heading === DATA_MODEL_HEADING && dataModel) dataModel.prose.push({ text: raw, line: n });
      return;
    }
    heading = `${h[1]} ${h[2]}`;
    if (heading === DATA_MODEL_HEADING && !dataModel) dataModel = { line: n, prose: [] };
    if (!diagramOf(heading)) return;
    if (headings.has(heading)) problems.push({ line: n, message: `the heading "${heading}" appears twice` });
    else headings.set(heading, { line: n, blocks: 0 });
  });
  if (fence?.lang === 'mermaid') problems.push({ line: fence.line, message: 'the mermaid block is never closed' });

  for (const [name, { line, blocks }] of headings) {
    if (name === DATA_MODEL_HEADING) {
      if (blocks > 1) problems.push({ line, message: `the heading "${name}" must have at most one mermaid block (found ${blocks})` });
    } else if (blocks !== 1) problems.push({ line, message: `the heading "${name}" must have exactly one mermaid block (found ${blocks})` });
  }
  return { diagrams, dataModel, problems };
}
