// Which stories the finished slices of one backlog list, for the Stories tab. Slices are only read: whether a slice folder
// holds `ARCHIVED.md` and `tasks.md`, and the text of its `source.json`. A slice is finished when it has `ARCHIVED.md` and no
// `tasks.md`, in `slices/<slice>/` or `slices/archived/<slice>/` alike.

import fs from 'node:fs';
import path from 'node:path';

import { slicesDir } from '#shared/storage/backlog-paths.ts';
import { sameTitle } from '#shared/backlog/story-ref.ts';
import type { BuiltStoriesReply } from '#shared/types.ts';
import { codeOf } from './errors.ts';

type Listed = BuiltStoriesReply['stories'][number];

// The folder of `slices` that holds the archived slices; it is no slice itself.
const ARCHIVED_DIR = 'archived';

// The slice folders directly inside `dir`, none when `dir` is missing. Any other failure to list it throws.
async function foldersOf(dir: string): Promise<{ name: string; dir: string }[]> {
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (codeOf(err) === 'ENOENT') return [];
    throw err;
  }
  return entries.filter((entry) => entry.isDirectory()).map((entry) => ({ name: entry.name, dir: path.join(dir, entry.name) }));
}

// The entries of the `stories` list of a slice's `source.json`, or null when the file cannot be read or parsed or has no list.
async function sourceStories(dir: string): Promise<unknown[] | null> {
  try {
    const source = JSON.parse(await fs.promises.readFile(path.join(dir, 'source.json'), 'utf8')) as { stories?: unknown } | null;
    return Array.isArray(source?.stories) ? source.stories : null;
  } catch {
    return null;
  }
}

function isListed(entry: unknown): entry is Listed {
  const story = entry as Partial<Listed> | null;
  return typeof story?.id === 'string' && typeof story.title === 'string';
}

const sameStory = (a: Listed, b: Listed): boolean => a.id === b.id && sameTitle(a.title, b.title);

// The stories listed by a finished slice and by no unfinished one, each once, and the finished slices whose record cannot be
// read. An unfinished slice with no readable record says nothing: it could only keep a story at Planned.
export async function readBuiltStories(dataDir: string, name: unknown): Promise<BuiltStoriesReply> {
  const root = slicesDir(dataDir, name);
  const slices = [
    ...(await foldersOf(root)).filter((slice) => slice.name !== ARCHIVED_DIR),
    ...(await foldersOf(path.join(root, ARCHIVED_DIR))),
  ];
  const finished: Listed[] = [];
  const unfinished: Listed[] = [];
  const unreadable = new Set<string>();
  for (const slice of slices) {
    const has = (file: string) => fs.existsSync(path.join(slice.dir, file));
    const archived = has('ARCHIVED.md');
    // A folder with none of the three files is a leftover of a git pull, not a slice.
    if (!archived && !has('tasks.md') && !has('source.json')) continue;
    const entries = await sourceStories(slice.dir);
    if (!archived || has('tasks.md')) {
      unfinished.push(...(entries ?? []).filter(isListed));
    } else if (entries?.every(isListed)) {
      finished.push(...entries);
    } else {
      unreadable.add(slice.name);
    }
  }
  const stories: Listed[] = [];
  for (const { id, title } of finished) {
    const story = { id, title };
    if (![...unfinished, ...stories].some((other) => sameStory(other, story))) stories.push(story);
  }
  return { stories, unreadable: [...unreadable].sort() };
}
