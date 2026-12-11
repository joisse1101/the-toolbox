// GENERATED. Do not edit this copy.
// Where each file of a backlog lives. A backlog is one folder in the data folder, named by the backlog's name, and every
// file has a fixed name inside it. This is the one place that builds those paths; callers pass a name and a kind.
//
//   <dataDir>/<name>/user-stories.csv                       kind `backlog`
//   <dataDir>/<name>/user-stories/review.csv (+ .decided)   kind `review`
//   <dataDir>/<name>/user-stories/proposals.csv             kind `proposals`
//   <dataDir>/<name>/design-index.csv                       kind `design-index` (written by the design skill, never created at New)
//   <dataDir>/<name>/slices/<slice>/                        slices
//
// The lexicon belongs to the whole data folder, not to a backlog, so it is no kind:
//   <dataDir>/lexicon.csv                                   lexiconFile
//   <dataDir>/lexicon-suggestions.csv                       lexiconSuggestionsFile
// The per-backlog lexicon files of earlier versions (<name>/lexicon.csv, <name>/lexicon/lexicon-suggestions.csv) are read
// only by the one-off merge (legacyLexiconFiles).

import fs from 'node:fs';
import path from 'node:path';
                                               
import { HttpError, validateBacklogName } from './file-name.mjs';

export { validateBacklogName };

export const BACKLOG_FILE = 'user-stories.csv';

// The folder directly inside a code base that holds its planner data (`<codeBase>/.plans`).
export const PLANS_DIR = '.plans';

// Kind -> path inside the backlog folder.
export const KIND_FILES                                = {
  backlog: [BACKLOG_FILE],
  review: ['user-stories', 'review.csv'],
  proposals: ['user-stories', 'proposals.csv'],
  'design-index': ['design-index.csv'],
};
export const KINDS = Object.keys(KIND_FILES)                 ;

// The lexicon and its suggestions: one file each, directly inside the data folder.
export const LEXICON_FILE = 'lexicon.csv';
export const LEXICON_SUGGESTIONS_FILE = 'lexicon-suggestions.csv';

// The per-backlog lexicon files of earlier versions (path inside a backlog folder), which the merge folds into the two above.
export const LEGACY_LEXICON_FILES                                              = {
  lexicon: ['lexicon.csv'],
  suggestions: ['lexicon', 'lexicon-suggestions.csv'],
};

// Folders of the layout earlier versions used: one folder per kind of file, one file per backlog in each.
export const OLDER_LAYOUT_FOLDERS = ['backlogs', 'reviews', 'proposals', 'lexicons', 'lexicon-suggestions', 'diagrams'];

function checkKind(kind        )                              {
  if (!Object.prototype.hasOwnProperty.call(KIND_FILES, kind)) {
    throw new HttpError(404, `Unknown kind "${kind}"`, 'unknown-store');
  }
}

// The backlog's folder. Validates the name (a trailing .csv is dropped), so a name with a separator never gets here.
export function backlogDir(dataDir        , name         )         {
  return path.join(dataDir, validateBacklogName(name));
}

// The fixed file of a kind in a backlog's folder.
export function backlogFile(dataDir        , name         , kind        )         {
  checkKind(kind);
  return path.join(backlogDir(dataDir, name), ...KIND_FILES[kind]);
}

// The data folder's lexicon and its suggestions file.
export function lexiconFile(dataDir        )         {
  return path.join(dataDir, LEXICON_FILE);
}

export function lexiconSuggestionsFile(dataDir        )         {
  return path.join(dataDir, LEXICON_SUGGESTIONS_FILE);
}

// The `.decided` sidecar the review skill keeps beside the review file.
export function reviewDecidedFile(dataDir        , name         )         {
  return backlogFile(dataDir, name, 'review') + '.decided';
}

export function slicesDir(dataDir        , name         )         {
  return path.join(backlogDir(dataDir, name), 'slices');
}

export function contextMapFiles(dataDir        , name         )                               {
  const dir = backlogDir(dataDir, name);
  return { json: path.join(dir, 'context-map.json'), md: path.join(dir, 'context-map.md') };
}

// The backlogs: subfolders of the data folder that hold user-stories.csv, sorted by name, each by its folder name.
// A folder whose name is not a valid backlog name (`logs`, a name with a trailing dot) is not listed.
export function listBacklogs(dataDir        )           {
  let entries             ;
  try {
    entries = fs.readdirSync(dataDir, { withFileTypes: true });
  } catch (e) {
    const code = (e                         ).code; // a failed readdir always carries a code
    if (code === 'ENOENT' || code === 'ENOTDIR') return [];
    throw e;
  }
  const names           = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    let name        ;
    try {
      name = validateBacklogName(entry.name);
    } catch {
      continue;
    }
    if (name !== entry.name) continue;
    try {
      if (fs.statSync(path.join(dataDir, entry.name, BACKLOG_FILE)).isFile()) names.push(entry.name);
    } catch {
      // no user-stories.csv: not a backlog
    }
  }
  return names.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

// The folders of the older layout that exist in the data folder (empty when there are none). Detected only, never read.
export function detectOlderLayout(dataDir        )           {
  return OLDER_LAYOUT_FOLDERS.filter((folder) => {
    try {
      return fs.statSync(path.join(dataDir, folder)).isDirectory();
    } catch {
      return false;
    }
  });
}

// A per-backlog lexicon file of earlier versions that still exists: the merge waits while there is one.
                                    
                  
                                   
               
 

// The per-backlog lexicon files that exist in the listed backlogs, sorted by backlog name (a backlog's lexicon first).
export function legacyLexiconFiles(dataDir        )                      {
  const found                      = [];
  for (const backlog of listBacklogs(dataDir)) {
    for (const which of ['lexicon', 'suggestions']         ) {
      const file = path.join(backlogDir(dataDir, backlog), ...LEGACY_LEXICON_FILES[which]);
      try {
        if (fs.statSync(file).isFile()) found.push({ backlog, which, path: file });
      } catch {
        // not there: nothing to merge from this backlog
      }
    }
  }
  return found;
}
