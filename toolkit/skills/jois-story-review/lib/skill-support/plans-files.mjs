// GENERATED. Do not edit this copy.
// The one table of the files written under the data folder: path, who writes it and how long it lives. A path is relative to
// `<data folder>/<backlog>/`, except a path that starts with `<data folder>/` (the shared lexicon and its suggestions), which
// sits directly in the data folder.
// viewer/shared/guidelines/plans-files.md shows the same table to people, and a test keeps the two equal. The .gitignore block
// the story skills print is built from these rows, so a file the table lacks is a file the block would not cover.
//
// A path that ends in `/` is a folder row: the folder and everything in it share the row's lifecycle. A `committed` folder row is
// re-included as a folder (its direct children are not ignored below it), followed by a line that ignores `*.dc.html` copies in it;
// any other folder row is never re-included (the contents of `slices/<slice>/` are already ignored, which covers the folder).
//
// Lifecycles: `committed` (belongs in git), `local` (stays on the machine, ignored), `user decides` (re-included so a plain
// `git add` works, untracked until the user commits it or declines), `removed by archive` (deleted when /jois-code:archive runs, after a local backup).
//
// gitignoreBlock({ dataDir, root }) answers the block as text for a data folder inside the project, or null when the folder
// is outside the project (or is the project itself), where no .gitignore of the project applies.

import path from 'node:path';

export const LIFECYCLES = ['committed', 'local', 'user decides', 'removed by archive']         ;

                                                    

                            
               
                 
                         
 

export const PLANS_FILES              = [
  { path: 'user-stories.csv', writer: 'portal, jois-story-plan (Frozen cell)', lifecycle: ['committed'] },
  { path: '<data folder>/lexicon.csv', writer: 'portal, jois-story-propose', lifecycle: ['committed'] },
  { path: 'backlog.json', writer: 'portal (story-ID initials)', lifecycle: ['committed'] },
  { path: 'context-map.json', writer: 'jois-story-plan', lifecycle: ['committed'] },
  { path: 'context-map.md', writer: 'jois-story-plan', lifecycle: ['committed'] },
  { path: 'design-index.csv', writer: 'jois-story-design', lifecycle: ['committed'] },
  { path: 'designs.json', writer: 'jois-story-design', lifecycle: ['local'] },
  { path: 'user-stories/proposals.csv', writer: 'jois-story-propose', lifecycle: ['local'] },
  { path: 'user-stories/review.csv', writer: 'jois-story-review, jois-story-propose, portal', lifecycle: ['local'] },
  { path: 'user-stories/review.csv.decided', writer: 'jois-story-review, jois-story-propose, portal', lifecycle: ['local'] },
  { path: '<data folder>/lexicon-suggestions.csv', writer: 'jois-story-propose, portal', lifecycle: ['local'] },
  { path: 'slices/<slice>/ARCHIVED.md', writer: '/jois-code:archive', lifecycle: ['committed'] },
  { path: 'slices/<slice>/source.json', writer: 'jois-story-plan', lifecycle: ['committed'] },
  { path: 'slices/<slice>/UC-<slice>.md', writer: 'jois-story-plan', lifecycle: ['user decides', 'removed by archive'] },
  { path: 'slices/<slice>/tasks.md', writer: 'jois-story-plan, /jois-code:apply (ticks)', lifecycle: ['user decides', 'removed by archive'] },
  { path: 'slices/<slice>/review.md', writer: '/jois-code:apply, /jois-code:review', lifecycle: ['local', 'removed by archive'] },
  { path: 'slices/<slice>/validation.md', writer: '/jois-code:validate', lifecycle: ['local', 'removed by archive'] },
  { path: 'slices/<slice>/validation.partial.md', writer: '/jois-code:validate', lifecycle: ['local', 'removed by archive'] },
  { path: 'slices/<slice>/decisions.md', writer: '/jois-code:run, /jois-code:apply and /jois-code:archive (run mode)', lifecycle: ['local', 'removed by archive'] },
  { path: 'slices/<slice>/review-comments.md', writer: '/jois-code:triage, /jois-code:apply (fix mode marks entries fixed)', lifecycle: ['local', 'removed by archive'] },
  { path: 'slices/<slice>/designs/', writer: 'jois-story-plan', lifecycle: ['committed', 'removed by archive'] },
  { path: 'slices/archived/<slice>/ARCHIVED.md', writer: '/jois-code:archive', lifecycle: ['committed'] },
  { path: 'slices/archived/<slice>/source.json', writer: '/jois-code:archive', lifecycle: ['committed'] },
];

// The start of a row's path when the file sits directly in the data folder, not in a backlog folder.
const DATA_FOLDER_PREFIX = '<data folder>/';

// A row's path as a gitignore pattern under the backlog folder: `<slice>` stands for any slice name.
const pattern = (rowPath        )         => rowPath.replace(/<slice>/g, '*');
const inDataFolder = (row           )          => row.path.startsWith(DATA_FOLDER_PREFIX);
const isFolder = (row           )          => row.path.endsWith('/');
// A folder row is re-included only when it is `committed`; its contents need no line, because the ignore line of the folder level above
// matches direct children only. A `user decides` folder row is not re-included.
const kept = (row           )          => (isFolder(row)
  ? row.lifecycle.includes('committed')
  : row.lifecycle.includes('committed') || row.lifecycle.includes('user decides'));
// Raw and flagged board copies are saved as `<stem>.dc.html` (they can carry artifact links), so git ignores them inside a committed folder.
const RAW_COPY_PATTERN = '*.dc.html';
// Archived slices sit one level deeper than open ones, so their rows get their own lines in the block.
const ARCHIVED_PREFIX = 'slices/archived/';

export const BLOCK_COMMENT = '# planner data: committed files only (printed by jois-story-plan/print-gitignore.mjs)';

// The data folder as a path relative to the project root with `/` separators, or null when it is outside the root or is the root.
export function relativeDataDir({ dataDir, root }                                   )                {
  const rel = path.relative(path.resolve(root), path.resolve(dataDir));
  if (!rel || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) return null;
  return rel.split(path.sep).join('/');
}

export function gitignoreBlock({ dataDir, root }                                   )                {
  const base = relativeDataDir({ dataDir, root });
  if (base === null) return null;
  const shared = PLANS_FILES.filter((row) => kept(row) && inDataFolder(row));
  const direct = PLANS_FILES.filter((row) => kept(row) && !inDataFolder(row) && !row.path.startsWith('slices/'));
  const inSlices = PLANS_FILES.filter((row) => kept(row) && row.path.startsWith('slices/') && !row.path.startsWith(ARCHIVED_PREFIX));
  const inArchived = PLANS_FILES.filter((row) => kept(row) && row.path.startsWith(ARCHIVED_PREFIX));
  const lines = [
    BLOCK_COMMENT,
    // Each folder level ignores its contents (`x/*`), never the folder, so a file below can still be re-included.
    `!${base}/`,
    `${base}/*`,
    // A file directly in the data folder is re-included right after the folder's contents are ignored.
    ...shared.map((row) => `!${base}/${row.path.slice(DATA_FOLDER_PREFIX.length)}`),
    `!${base}/*/`,
    `${base}/*/*`,
    ...direct.map((row) => `!${base}/*/${pattern(row.path)}`),
    `!${base}/*/slices/`,
    `${base}/*/slices/*`,
    `!${base}/*/slices/*/`,
    `${base}/*/slices/*/*`,
    ...inSlices.map((row) => `!${base}/*/${pattern(row.path)}`),
    ...inSlices.filter(isFolder).map((row) => `${base}/*/${pattern(row.path)}${RAW_COPY_PATTERN}`),
    // Last, because a later line wins: these undo the re-includes above for everything in an archived slice's folder but its rows.
    `!${base}/*/${ARCHIVED_PREFIX}*/`,
    `${base}/*/${ARCHIVED_PREFIX}*/*`,
    ...inArchived.map((row) => `!${base}/*/${pattern(row.path)}`),
  ];
  return `${lines.join('\n')}\n`;
}
