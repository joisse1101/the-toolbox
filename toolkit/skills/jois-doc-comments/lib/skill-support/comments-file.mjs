// GENERATED. Do not edit this copy.
// Reads the comments file of a reports folder and applies one action to it. The server uses it, and a copy of it serves the
// doc comments skill. Every step is synchronous, so two calls in one process cannot interleave. It does not check git.

import fs from 'node:fs';
import path from 'node:path';

import { COMMENTS_FILE, formatComments, parseComments, refuse } from '../docs/comments.mjs';
                                                                 
import { writeAtomic } from './write-atomic.mjs';

const WRITE_HINT = 'is it open in another program?';

// Whether the link `file` leads to a place outside `folder`. Throws for a broken link.
function leadsOutside(folder        , file        )          {
  const rel = path.relative(fs.realpathSync.native(folder), fs.realpathSync.native(file));
  return rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel);
}

/** The comments of the folder. No file means no comments; a file that cannot be trusted is refused as unreadable. */
export function readComments(folder        )               {
  const file = path.join(folder, COMMENTS_FILE);
  let text        ;
  try {
    const entry = fs.lstatSync(file, { throwIfNoEntry: false });
    if (!entry) return { ok: true, comments: [] };
    if (entry.isSymbolicLink() && leadsOutside(folder, file)) {
      return refuse('comments-unreadable', `${COMMENTS_FILE} is a link that leads outside the folder`);
    }
    text = fs.readFileSync(file, 'utf8');
  } catch (err) {
    return refuse('comments-unreadable', `${COMMENTS_FILE} cannot be read: ${(err         ).message}`);
  }
  return parseComments(text);
}

/**
 * Reads the file, applies `action` to its comments and writes the result, so a change that another program made before
 * this call is kept. A refusal, or an action that changes nothing, writes nothing. Throws when the write fails; the old
 * file then stays.
 */
export function updateComments(folder        , action                                       )               {
  const read = readComments(folder);
  if (!read.ok) return read;
  const result = action(read.comments);
  if (!result.ok || result.comments === read.comments) return result;
  const error = writeAtomic(folder, COMMENTS_FILE, formatComments(result.comments), WRITE_HINT);
  if (error !== null) throw new Error(error);
  return result;
}
