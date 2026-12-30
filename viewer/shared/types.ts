// The data shapes the server, the browser and the story skills share. Each one comes from the parser that builds it
// (see the module named beside it); a type used by one module only stays in that module.

import type { Comment } from './docs/comments.ts';
import type { MergePlan } from './lexicon/lexicon-merge.ts';

// ---------- backlog (backlog/model.ts, backlog/story-text.ts) ----------

export interface Criterion {
  given: string;
  when: string;
  then: string;
}

// One question and its answer in the Clarifications cell; an empty answer is an open question.
export interface Clarification {
  q: string;
  a: string;
}

export interface Story {
  id: number; // internal, never saved
  cells: string[]; // every cell of the row, so columns the tool does not know round-trip
  code: string; // story ID, '' until the story has an epic (a proposed story holds NEW-<n>)
  dependsOn: string[];
  ambiguous: string[]; // dependsOn entries that named an ID several stories held in the loaded file
  epic: string;
  codedEpic: string; // the epic the ID was last computed for
  feature: string;
  title: string;
  asA: string;
  iWant: string;
  soThat: string;
  points: string;
  notes: string;
  benched: boolean; // proposed stories only
  frozen: boolean;
  noDesign: boolean; // the story needs no design
  criteria: Criterion[];
  rawUserStory: string | null; // original cell text when it did not follow the syntax
  rawCriteria: string | null;
  clarifications: Clarification[];
  rawClarifications: string | null;
}

// A story of the proposals file: the same shape, with a placeholder code `NEW-<n>`.
export type Proposal = Story;

// What serializeBacklog writes.
export interface Backlog {
  headers: string[];
  stories: Story[];
  hasBom: boolean;
}

// What loadBacklog returns: `changed` says the file needs saving (an old column was dropped, or IDs were recomputed).
// `parsed` is the story list as the file held it, before the renumber (same in-memory `id`s as `stories`), the baseline
// for `idChanges` on open.
export interface BacklogFile extends Backlog {
  changed: boolean;
  parsed: Story[];
}

// The kinds of file a backlog folder holds (storage/backlog-paths.ts).
export type BacklogKind = 'backlog' | 'review' | 'proposals' | 'design-index';

// ---------- review (review/review.ts) ----------

export type ReviewStatus = 'open' | 'applied' | 'dismissed';

export interface ReviewRow {
  storyId: string;
  field: string;
  action: string;
  current: string;
  suggested: string;
  reason: string;
  area: string;
  confidence: 'ready' | 'confirm';
  group: string;
  status: ReviewStatus;
}

// ---------- lexicon (lexicon/lexicon.ts, lexicon/lexicon-suggestions.ts) ----------

export interface LexiconTerm {
  name: string;
  partOf: string;
  definition: string;
  avoid: string[];
  notes: string;
  cells: string[];
}

export interface Lexicon {
  headers: string[];
  hasBom: boolean;
  terms: LexiconTerm[];
}

export type LexiconEditField = 'definition' | 'avoid' | 'notes' | 'partOf';

// The Edit cell of an edit suggestion: for each changed field the value it had and the value it should get.
export type LexiconEdit = Partial<Record<LexiconEditField, { from: string | string[]; to: string | string[] }>>;

export interface LexiconSuggestion {
  term: string;
  action: string; // rename, delete or edit; anything else is kept in the file but is not a suggestion
  newName: string;
  avoid: string[];
  reason: string;
  status: ReviewStatus;
  edit: LexiconEdit | null;
  cells: string[];
}

export interface LexiconSuggestionsFile {
  headers: string[];
  hasBom: boolean;
  rows: LexiconSuggestion[];
  skipped: number;
}

// ---------- project config (backend/storage/project-config.ts) ----------

// A saved project of the list: paths are absolute, and a code base's data folder is `<codeBase>/.plans`.
export interface SavedProject {
  name: string;
  codeBase: string | null;
  dataDir: string;
  synthetic?: boolean; // the active path when the list does not hold it (never written)
}

export interface ProjectConfig {
  projectName: string;
  codeBase: string | null;
  dataDir: string;
  docsFolder: string | null; // the folder of reports linked in the Document editor
  pandocPath: string | null; // the programs that make Word and PDF files, when the config names them
  libreOfficePath: string | null;
  projects: SavedProject[];
  activeProject: number;
  configPath: string;
  exists: boolean;
}

// ---------- API ----------

// The reply of POST /api/relink (backend/server.ts): the backlogs where at least one file was written, and one entry per file
// that could not be read, rewritten or written (`file` is relative to the backlog's folder).
export interface RelinkFailure {
  name: string;
  file: string;
  message: string;
}
export interface RelinkReply {
  updated: string[];
  failed: RelinkFailure[];
}

// The reply of GET /api/lexicon/merge (backend/server.ts): whether the data folder waits for the merge, the per-backlog files that make
// it wait (paths relative to the data folder) and the plan of the merge, which the server builds without writing anything.
export interface LexiconMergeStatus {
  waiting: boolean;
  files: string[];
  plan: MergePlan;
}

// The reply of POST /api/lexicon/merge (backend/server.ts): the shared files written (relative to the data folder), each per-backlog
// source renamed to its `.merged` name (paths relative to the data folder), and one entry per file that could not be written or renamed.
export interface LexiconMergeRenamed {
  from: string;
  to: string;
}
export interface LexiconMergeFailure {
  file: string;
  message: string;
}
export interface LexiconMergeReply {
  written: string[];
  renamed: LexiconMergeRenamed[];
  failed: LexiconMergeFailure[];
}

// The reply of GET /api/docs and PUT /api/docs/folder (backend/server.ts): the linked folder (`null` when none is linked) and
// its reports, sorted by name. `reports` is empty unless `status` is `ok`. A report's `stamp` is made of the file's size
// and time of change: a new stamp says that the file is to be read again.
export type DocsStatus = 'unlinked' | 'ok' | 'unreadable';
export interface ReportEntry {
  name: string;
  stamp: string;
}
export interface DocsReply {
  folder: string | null;
  status: DocsStatus;
  reports: ReportEntry[];
}

// The reply of GET /api/docs/reports/<name> (backend/server.ts).
export interface ReportReply {
  name: string;
  content: string;
}

// The reply of GET /api/docs/comments and of every request that changes a comment (backend/server.ts): the comments of all
// reports of the linked folder. `message` says why the file is `unreadable`, and `comments` is then empty. `gitTracked` is
// set only by a write, when git tracks the comments file.
export interface CommentsReply {
  status: 'ok' | 'unreadable';
  comments: Comment[];
  message?: string;
  gitTracked?: true;
}

// The bodies of the comment requests. POST /api/docs/comments takes a NewCommentRequest, PATCH of a comment a
// CommentChange, POST and PATCH of a reply a ReplyRequest, and POST .../resolve-addressed a ResolveAddressedRequest.
export type NewCommentRequest = Pick<Comment, 'report' | 'quote' | 'heading' | 'before' | 'after' | 'text'>;
export type CommentChange = { text: string; status?: never } | { status: 'open' | 'resolved'; text?: never };
export interface ReplyRequest {
  text: string;
}
export interface ResolveAddressedRequest {
  report: string;
}

// The reply of GET /api/docs/programs (backend/server.ts): whether each program that makes a file was found. `key` is the
// config key when the path it holds names no program.
export interface ProgramStatus {
  found: boolean;
  key: 'pandocPath' | 'libreOfficePath' | null;
}
export interface ProgramsReply {
  pandoc: ProgramStatus;
  libreOffice: ProgramStatus;
}

// The body and the reply of POST /api/docs/generate (backend/server.ts). `content` is the report's text that was used and
// `file` the made file in base64.
export type GenerateFormat = 'docx' | 'pdf';
export interface GenerateRequest {
  report: string;
  format: GenerateFormat;
}
export interface GenerateReply {
  content: string;
  file: string;
}

// The codes of a refused or failed request to make a file.
export type GenerateCode = 'no-pandoc' | 'no-libreoffice' | 'busy' | 'failed' | 'timeout';

// The error reply with the code `failed`: which program failed, its exit code (null when it did not start or was ended by a
// signal) and the last of its messages.
export interface GenerateFailure extends ApiError {
  code: 'failed';
  program: 'Pandoc' | 'LibreOffice';
  exitCode: number | null;
  messages: string;
}

// The body of an error reply (backend/server.ts).
export interface ApiError {
  error: string;
  code?: string;
}

// The reply of GET /api/built-stories/<backlog> (backend/storage/built-stories.ts): the stories that a finished slice lists
// and no unfinished one, and the finished slices whose source.json cannot be read.
export interface BuiltStoriesReply {
  stories: { id: string; title: string }[];
  unreadable: string[];
}
