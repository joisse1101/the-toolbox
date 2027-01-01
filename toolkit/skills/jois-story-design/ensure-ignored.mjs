// Makes sure git ignores a file that can hold private links and full paths with the user's name (designs.json). Usage: node <skill folder>/ensure-ignored.mjs <file>
// Exit codes: 0 git ignores the file, or the line that does was just added, or the folder is not a git repository (the check is
// skipped); 1 the check failed; 2 wrong command line; 3 git tracks the file (nothing is written; the user runs `git rm --cached`).

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ensureIgnored } from './lib/skill-support/git-ignore-guard.mjs';

export const EXIT_TRACKED = 3;

// -> { code, lines } for a file path; prints nothing itself.
export function run(file) {
  let result;
  try {
    result = ensureIgnored(file);
  } catch (err) {
    return { code: 1, lines: [`Could not check ${file}: ${err.message}`] };
  }
  const name = path.basename(file);
  if (result.status === 'not-a-repo') return { code: 0, lines: [`${file} is not inside a git repository, so the ignore check was skipped.`] };
  if (result.status === 'tracked') return { code: EXIT_TRACKED, lines: [`git tracks ${file}, so an ignore line would not help. Nothing was changed. Run \`git rm --cached ${name}\` yourself, then run this again.`] };
  if (result.added) return { code: 0, lines: [`Added the line ${result.added} to .gitignore: git now ignores ${file}.`] };
  return { code: 0, lines: [`git already ignores ${file}.`] };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  if (process.argv.length !== 3) {
    console.error('Usage: node ensure-ignored.mjs <file>');
    process.exit(2);
  }
  const { code, lines } = run(process.argv[2]);
  for (const line of lines) (code === 0 ? console.log : console.error)(line);
  process.exit(code);
}
