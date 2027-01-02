// GENERATED. Do not edit this copy.
// The story index of a design (viewer/shared/guidelines/design-conventions.md): builds it from the rows of `design-index.csv`
// (see ../design/design-index-csv.ts), compares it with the backlog's stories by story ID and exact criterion text, and checks
// that every criterion has an artboard, except a `no-screen` one, which has nothing to draw. designStates joins the two checks
// into one state per story. Pure: no file is read or written, so the portal calls it directly and jois-story-design and
// jois-story-plan each run it from their own script.
// The comparison uses the categories of read-diagrams.mjs (changed, missing, new); a story with an open
// clarification is left out of a design on purpose, so it is never reported as new. A story marked `noDesign` is left out too:
// its rows are ignored, so it is never new, changed or a coverage gap.

                                         
import { clarificationsCellText } from '../backlog/model.mjs';
import { sameTitle } from '../backlog/story-ref.mjs';
import { openCount, parseClarifications } from '../backlog/story-text.mjs';
import { IndexError } from '../design/design-index-csv.mjs';
                                                                                             

export { IndexError };
                                        

                         
                                  
                                                      
                                                                    

// A canvas as `designs.json` records it. A current one is a FigCraft file (`file`, relative to the project root or a full
// path); `designSystem` says whether that file holds the design system. An old canvas holds its claude.ai link (`url`)
// and is still read, so that it can be converted. Never both.
                       
                                                
                                                                         

// One entry of `<backlog>/designs.json`: the scope a canvas designs and the canvas. A current entry names the canvas
// (`canvas`, a key of the file's `canvases`); an entry from before canvas names holds the link itself (`url`). Never both.
                              
                     
                  
               
 

// The whole of `<backlog>/designs.json`. Every key but `designs` is optional. An old file's `designSystem` is not read:
// the design system is now a page of the FigCraft file.
                                
                                      
                                                          
                         
 

const SCOPE_FIELDS                           = { epic: ['epic'], feature: ['epic', 'feature'], story: ['epic', 'feature', 'title'] };
const isRecord = (v         )                               => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v         )              => typeof v === 'string' && v.trim() !== '';

export const CANVAS_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ARTIFACT_LINK_PATTERN = /^https:\/\/claude\.ai\/(?:code\/)?artifact\/[A-Za-z0-9_-]+$/;
export const FIGCRAFT_FILE_PATTERN = /\.figcraft$/i;

function parseCanvasRef(value         , where        )            {
  if (!isRecord(value) || !isText(value.title)) throw new Error(`${where} must hold a title`);
  const { title, url, file, designSystem } = value;
  if ((url === undefined) === (file === undefined)) throw new Error(`${where} must hold a file or a url, and not both`);
  if (file === undefined) {
    if (!isText(url) || !ARTIFACT_LINK_PATTERN.test(url)) throw new Error(`${where}.url must be a claude.ai artifact link`);
    return { title, url };
  }
  if (!isText(file) || !FIGCRAFT_FILE_PATTERN.test(file)) throw new Error(`${where}.file must be a path that ends in .figcraft`);
  if (designSystem === undefined) return { title, file };
  if (typeof designSystem !== 'boolean') throw new Error(`${where}.designSystem must be true or false`);
  return { title, file, designSystem };
}

function parseCanvases(value         )                            {
  if (value === undefined) return {};
  if (!isRecord(value)) throw new Error('canvases must be an object of canvas names');
  const canvases                            = {};
  for (const [name, ref] of Object.entries(value)) {
    if (!CANVAS_NAME_PATTERN.test(name)) throw new Error(`canvases name "${name}" must be lowercase words joined by hyphens`);
    canvases[name] = parseCanvasRef(ref, `canvases.${name}`);
  }
  return canvases;
}

function parseEntry(entry         , i        , canvases                           )              {
  const scope = isRecord(entry) && isRecord(entry.scope) ? entry.scope : undefined;
  const fields = scope ? SCOPE_FIELDS[String(scope.type)] : undefined;
  if (!isRecord(entry) || !scope || !fields || !fields.every((f) => isText(scope[f]))) {
    throw new Error(`designs[${i}] must hold a scope (epic, feature or story) and a canvas`);
  }
  const hasCanvas = entry.canvas !== undefined;
  const hasUrl = entry.url !== undefined;
  if (hasCanvas && hasUrl) throw new Error(`designs[${i}] must hold a canvas name or a url, not both`);
  if (!hasCanvas && !hasUrl) throw new Error(`designs[${i}] must hold a canvas name or a url`);
  const designScope = scope                          ;
  if (hasUrl) {
    if (!isText(entry.url) || !ARTIFACT_LINK_PATTERN.test(entry.url)) throw new Error(`designs[${i}].url must be a claude.ai artifact link`);
    return { scope: designScope, url: entry.url };
  }
  if (!isText(entry.canvas) || !CANVAS_NAME_PATTERN.test(entry.canvas)) {
    throw new Error(`designs[${i}].canvas must be a canvas name in lowercase words joined by hyphens`);
  }
  if (!Object.hasOwn(canvases, entry.canvas)) throw new Error(`designs[${i}].canvas "${entry.canvas}" is not defined in canvases`);
  return { scope: designScope, canvas: entry.canvas };
}

// The text of `designs.json`, read in the current shape or the older one where each entry holds `{ scope, url }`. Throws an Error
// that names what is wrong, so a caller can put the file's name before it.
export function parseDesigns(text        )                {
  let parsed         ;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    throw new Error(`it is not valid JSON: ${err instanceof Error ? err.message : String(err)}`, { cause: err });
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.designs)) throw new Error('it must hold { "designs": [ ... ] }');
  const canvases = parseCanvases(parsed.canvases);
  const result                = { canvases, designs: [] };
  if (parsed.pages !== undefined) {
    if (!isText(parsed.pages) || !Object.hasOwn(canvases, parsed.pages)) throw new Error('pages must name a canvas defined in canvases');
    result.pages = parsed.pages;
  }
  const entries            = parsed.designs;
  result.designs = entries.map((entry, i) => parseEntry(entry, i, canvases));
  return result;
}

// The entries of the text of `designs.json` (see parseDesigns), for callers that need only the scopes.
export function parseDesignsText(text        )                {
  return parseDesigns(text).designs;
}

// What a Canvas cell of `design-index.csv` means:
// - `link`: the cell is a full claude.ai link (a row from before canvas names), returned as it is.
// - `file`: a canvas name some backlog's `designs.json` maps to a FigCraft file; `backlog` is the folder that defines it.
// - `old`: a canvas name that still maps to a claude.ai link.
// - `unresolved`: no file defines the name, or it is not a link and not a name.
                              
                                 
                                                                                
                                                                              
                                         

// Resolves a Canvas cell. `designsByBacklog` maps each backlog folder name of the data folder to its parsed `designs.json`
// (only `canvases` is read). A name is looked up in `ownBacklog` first, then in the other backlogs in sorted order. Names are
// unique in a data folder, so the order matters only for a file that breaks that rule. Pure: the caller reads the files, and
// checks that a FigCraft file exists.
export function resolveCanvas(
  cell        ,
  designsByBacklog                                                      ,
  ownBacklog        ,
)                   {
  const value = cell.trim();
  if (ARTIFACT_LINK_PATTERN.test(value)) return { kind: 'link', url: value };
  const others = [...designsByBacklog.keys()].filter((backlog) => backlog !== ownBacklog).sort();
  for (const backlog of [ownBacklog, ...others]) {
    const canvases = designsByBacklog.get(backlog)?.canvases;
    if (!canvases || !Object.hasOwn(canvases, value)) continue;
    const ref = canvases[value];
    if (ref.file !== undefined) return { kind: 'file', name: value, file: ref.file, title: ref.title, backlog };
    return { kind: 'old', name: value, url: ref.url, title: ref.title, backlog };
  }
  return { kind: 'unresolved', name: value };
}

                                 
               
                      
                      
                        
 

                             
                  
                
                                                             
                             
 

                              
                        
 

const ERROR_STATE = 'error';

// The index the rows hold: one entry per story ID, in the order its first row appears, with its criteria in row order.
export function buildDesignIndex(rows                           )              {
  const stories = new Map                    ();
  for (const row of rows) {
    let story = stories.get(row.storyId);
    if (!story) {
      story = { storyId: row.storyId, title: row.story, canvases: [], criteria: [] };
      stories.set(row.storyId, story);
    }
    if (!story.canvases.includes(row.canvas)) story.canvases.push(row.canvas);
    story.criteria.push({ text: row.criterion, kind: row.kind, artboards: row.artboards, viewports: row.viewports });
  }
  return { stories: [...stories.values()] };
}

const norm = (s         )         => String(s ?? '').trim().toLowerCase();

// The stories of the backlog the scope covers, by Epic, Feature and Title (the same match as the plan skill's source.json).
export function storiesInScope(backlogStories                  , scope             )          {
  return backlogStories.filter((s) => {
    if (norm(s.epic) !== norm(scope.epic)) return false;
    if (scope.type !== 'epic' && norm(s.feature) !== norm(scope.feature)) return false;
    if (scope.type === 'story' && !sameTitle(s.title, scope.title)) return false;
    return true;
  });
}

// The criteria of a story as the index holds them: the text after the `AC<n>:` label, in the story's order.
export function criterionTexts(story       )           {
  if (typeof story.rawCriteria === 'string') {
    return story.rawCriteria
      .split(/\r?\n/)
      .filter((l) => l.trim())
      .map((l) => (/^\s*AC\d+\s*:\s*(.*)$/i.exec(l)?.[1] ?? l).trim());
  }
  return story.criteria
    .filter((c) => c.given.trim() || c.when.trim() || c.then.trim())
    .map((c) => `Given ${c.given.trim()}, when ${c.when.trim()}, then ${c.then.trim()}`);
}

// The stories of the backlog that the scope of any `designs.json` entry covers, each once.
export function storiesInDesigns(backlogStories                  , designs                        )          {
  const found = new Set       ();
  for (const { scope } of designs) for (const story of storiesInScope(backlogStories, scope)) if (story.code) found.add(story);
  return [...found];
}

// A story with an open question is left out of a design on purpose. A clarification cell that does not parse counts as
// not open, as in the freeze writer.
function hasOpenClarification(story       )          {
  const parsed = parseClarifications(clarificationsCellText(story));
  return parsed.ok && openCount(parsed.pairs) > 0;
}

                               
                  
                                                        
                                                                      
                                                                                      
                                                                    
 

                            
                  
                
 

                                  
                          
                                                                                                   
                                                                                                                                   
                 
 

const sameTexts = (a                   , b                   )          => a.length === b.length && a.every((t, i) => t.trim() === b[i].trim());

// The rows' index against the stories of the backlog (loadBacklog's stories). A story is matched by its ID. It is `missing`
// when its ID is not in the backlog, and `changed` when its criteria texts or its Title differ from the rows. A story is `new`
// when it is in the scope of a `designs.json` entry, has no rows and has no open clarification. A story marked `noDesign` is
// never `changed` or `new`, whatever rows it holds (an ID the backlog lacks is still `missing`). Only the scopes of `designs`
// are searched, so a row whose Canvas has no entry (a migrated story) is checked for changed and missing and never makes its
// backlog report `new` stories.
export function compareIndex(index             , backlogStories                  , designs                        )                  {
  const changed                 = [];
  const missing              = [];
  const indexed = new Set(index.stories.map((entry) => entry.storyId));
  for (const entry of index.stories) {
    const story = backlogStories.find((s) => s.code === entry.storyId);
    if (!story) {
      missing.push({ storyId: entry.storyId, title: entry.title });
      continue;
    }
    if (story.noDesign) continue;
    const indexedTexts = entry.criteria.map((c) => c.text);
    const current = criterionTexts(story);
    const retitled = !sameTitle(story.title, entry.title);
    if (!retitled && sameTexts(indexedTexts, current)) continue;
    changed.push({
      storyId: entry.storyId,
      title: story.title.trim(),
      oldTitle: retitled ? entry.title : null,
      removed: indexedTexts.filter((t) => !current.some((c) => c.trim() === t.trim())),
      added: current.filter((c) => !indexedTexts.some((t) => t.trim() === c.trim())),
    });
  }
  const fresh = new Map                   ();
  for (const story of storiesInDesigns(backlogStories, designs)) {
    if (indexed.has(story.code) || fresh.has(story.code) || story.noDesign || hasOpenClarification(story)) continue;
    fresh.set(story.code, { storyId: story.code, title: story.title.trim() });
  }
  return { changed, missing, new: [...fresh.values()], stale: changed.length > 0 || missing.length > 0 || fresh.size > 0 };
}

                                  
                  
                
                    
 

                                
                                                                             
                                                                                                      
              
 

// What the index itself can prove. Whether each flow clicks through needs the artboards' links, which only a read of the
// canvas shows, so it is not checked here. A `no-screen` criterion is never a gap. With `backlogStories`, a story the backlog
// marks `noDesign` is skipped, so its rows never count as gaps.
export function checkCoverage(index             , backlogStories                   = [])                {
  const noArtboard                    = [];
  const noErrorArtboard                    = [];
  const marked = new Set(backlogStories.filter((s) => s.noDesign).map((s) => s.code));
  for (const story of index.stories) {
    if (marked.has(story.storyId)) continue;
    for (const criterion of story.criteria) {
      if (criterion.kind === 'no-screen') continue;
      const problem = { storyId: story.storyId, story: story.title, criterion: criterion.text };
      if (criterion.artboards.length === 0) noArtboard.push(problem);
      if (criterion.kind === 'failure' && !criterion.artboards.some((stem) => stem.includes(ERROR_STATE))) noErrorArtboard.push(problem);
    }
  }
  return { noArtboard, noErrorArtboard, ok: noArtboard.length === 0 && noErrorArtboard.length === 0 };
}

                                                            

                            
                    
                    
 

// How finished one story's design is. A changed story also lists the gaps of its rows, which hold the criteria as they were
// designed.
                         
                                 
                        
                                                                                                        
                                        
                          

// The design state of each story, keyed by its in-memory `story.id` (loadBacklog's stories), with the first that applies in
// the order of DesignState. The one answer to "is this design finished" for the portal and the freeze writer. A story with no
// ID never has rows. A failure criterion with no artboard at all is a gap for both reasons.
export function designStates(rows                           , backlogStories                  )                           {
  const index = buildDesignIndex(rows);
  // No designs entry is passed, so no story is reported as new: a story without rows is found here.
  const changed = new Map(compareIndex(index, backlogStories, []).changed.map((c) => [c.storyId, c]));
  const coverage = checkCoverage(index);
  const gaps = new Map                     (index.stories.map((s) => [s.storyId, []]));
  const addGaps = (problems                            , reason           )       => {
    for (const { storyId, criterion } of problems) gaps.get(storyId)?.push({ criterion, reason });
  };
  addGaps(coverage.noArtboard, 'no-artboard');
  addGaps(coverage.noErrorArtboard, 'no-error-artboard');

  const stateOf = (story       )              => {
    if (story.noDesign) return { state: 'no-design-needed' };
    const found = story.code ? gaps.get(story.code) : undefined;
    if (!found) return { state: 'no-rows' };
    const change = changed.get(story.code);
    if (change) return { state: 'changed', oldTitle: change.oldTitle, removed: change.removed, added: change.added, gaps: found };
    return found.length > 0 ? { state: 'gaps', gaps: found } : { state: 'complete' };
  };
  return new Map(backlogStories.map((story) => [story.id, stateOf(story)]));
}
