// GENERATED. Do not edit this copy.
// The comments on the reports of the Document editor: the format of the comments file and one function per action. Pure:
// no file, no clock and no random, so the caller passes every id and time. The server and the doc comments skill use it.

export const COMMENTS_FILE = '.doc-comments.json';

const VERSION = 1;

                                                              
                                            

                        
             
                      
               
                  
             
                                                      
                  
                                                                                
                                             
 

                          
             
                                 
                 
                                                                                             
                 
                                       
                
                                                                       
                  
                                                                           
                 
                
               
                        
                                                                                                                    
                   
                    
                    
                   
 

                                                                                         

                          
                    
                  
 

/** An action that changes nothing returns the very array it was given. */
                                                                                               

export function refuse(code             , message        )                                  {
  return { ok: false, refusal: { code, message } };
}

// ---- The file ----

                                      

const STATUSES                     = ['open', 'addressed', 'resolved'];
const AUTHORS                     = ['user', 'claude'];

const isFields = (value         )                  => typeof value === 'object' && value !== null && !Array.isArray(value);
const hasStrings = (value        , names          )          => names.every((name) => typeof value[name] === 'string');
const isCount = (value         )          => Number.isInteger(value) && (value          ) >= 1;

function isChange(value         )          {
  return isFields(value) && hasStrings(value, ['before', 'after']);
}

function isReply(value         )          {
  if (!isFields(value) || !hasStrings(value, ['id', 'text', 'at']) || !AUTHORS.includes(value.author)) return false;
  if (value.question !== undefined && value.question !== true) return false;
  return value.change === undefined || isChange(value.change);
}

function isComment(value         )                   {
  if (!isFields(value)) return false;
  if (!hasStrings(value, ['id', 'report', 'quote', 'heading', 'before', 'after', 'text', 'createdAt', 'updatedAt'])) return false;
  if (!isCount(value.number) || !isCount(value.revision) || !STATUSES.includes(value.status)) return false;
  return Array.isArray(value.replies) && value.replies.every(isReply);
}

/** The comments in the file's text. A file with one wrong part is refused as a whole, so a later write drops nothing. */
export function parseComments(text        )               {
  const unreadable = (why        ) => refuse('comments-unreadable', `${COMMENTS_FILE} ${why}`);
  let data         ;
  try {
    // An editor that a person repairs the file with may put a byte order mark first.
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (err) {
    return unreadable(`is not valid JSON: ${(err         ).message}`);
  }
  if (!isFields(data) || data.version !== VERSION) return unreadable(`is not a version ${VERSION} comments file`);
  const { comments } = data;
  if (!Array.isArray(comments)) return unreadable('holds no list of comments');
  if (!comments.every(isComment)) return unreadable('holds a comment with a missing or wrong field');
  return { ok: true, comments };
}

/** The text of the file, indented so that a person can repair it. */
export function formatComments(comments           )         {
  return `${JSON.stringify({ version: VERSION, comments }, null, 2)}\n`;
}

/** The text a comment is about now: what Claude last wrote there, else the quote. */
export function commentedText(comment                                    )         {
  const changed = comment.replies.findLast((reply) => reply.change !== undefined);
  return changed?.change ? changed.change.after : comment.quote;
}

// ---- The actions ----

// Replaces the comment `id` with what `change` makes of it. `change` returns a refusal, or the same comment for no change.
function changeComment(comments           , id        , change                                         )               {
  const found = comments.find((comment) => comment.id === id);
  if (!found) return refuse('not-found', 'The comment is gone');
  const next = change(found);
  if ('code' in next) return { ok: false, refusal: next };
  if (next === found) return { ok: true, comments };
  return { ok: true, comments: comments.map((comment) => (comment === found ? next : comment)) };
}

// A change by the user.
function byUser(comment         , at        , fields                  )          {
  return { ...comment, ...fields, revision: comment.revision + 1, updatedAt: at };
}

const NOT_OPEN          = { code: 'not-open', message: 'Only an open comment can be changed or deleted' };

                                                                                                            

export function addComment(comments           , added            , at        )               {
  const numbers = comments.filter((comment) => comment.report === added.report).map((comment) => comment.number);
  const comment          = {
    id: added.id,
    report: added.report,
    number: Math.max(0, ...numbers) + 1,
    quote: added.quote,
    heading: added.heading,
    before: added.before,
    after: added.after,
    text: added.text,
    status: 'open',
    revision: 1,
    createdAt: at,
    updatedAt: at,
    replies: [],
  };
  return { ok: true, comments: [...comments, comment] };
}

export function editComment(comments           , id        , text        , at        )               {
  return changeComment(comments, id, (comment) => (comment.status === 'open' ? byUser(comment, at, { text }) : NOT_OPEN));
}

export function deleteComment(comments           , id        )               {
  const found = comments.find((comment) => comment.id === id);
  if (!found) return refuse('not-found', 'The comment is gone');
  if (found.status !== 'open') return { ok: false, refusal: NOT_OPEN };
  return { ok: true, comments: comments.filter((comment) => comment !== found) };
}

/** A reply by the user. It opens an addressed or resolved comment again. */
export function addReply(comments           , id        , reply                            , at        )               {
  return changeComment(comments, id, (comment) =>
    byUser(comment, at, { status: 'open', replies: [...comment.replies, { id: reply.id, author: 'user', text: reply.text, at }] }),
  );
}

// Applies `change` to the user's own reply `replyId`; null removes it.
function changeOwnReply(comments           , id        , replyId        , at        , change                                )               {
  return changeComment(comments, id, (comment) => {
    const found = comment.replies.find((reply) => reply.id === replyId);
    if (!found) return { code: 'not-found', message: 'The reply is gone' };
    if (found.author !== 'user') return { code: 'not-yours', message: "Claude's replies cannot be changed or deleted" };
    const next = change(found);
    const replies = comment.replies.flatMap((reply) => {
      if (reply !== found) return [reply];
      return next ? [next] : [];
    });
    return byUser(comment, at, { replies });
  });
}

export function editReply(comments           , id        , replyId        , text        , at        )               {
  return changeOwnReply(comments, id, replyId, at, (reply) => ({ ...reply, text }));
}

export function deleteReply(comments           , id        , replyId        , at        )               {
  return changeOwnReply(comments, id, replyId, at, () => null);
}

/** `resolved` resolves the comment and `open` reopens it. A comment that already has the status stays as it is. */
export function setStatus(comments           , id        , status                     , at        )               {
  return changeComment(comments, id, (comment) => (comment.status === status ? comment : byUser(comment, at, { status })));
}

export function resolveAddressed(comments           , report        , at        )               {
  const isDue = (comment         ) => comment.report === report && comment.status === 'addressed';
  if (!comments.some(isDue)) return { ok: true, comments };
  return { ok: true, comments: comments.map((comment) => (isDue(comment) ? byUser(comment, at, { status: 'resolved' }) : comment)) };
}

/** Claude's answer to one comment: a reply, with the new text when it edited the report, or a question. */
                      
                  
                                                  
                   
               
                                                                               

/**
 * Stores Claude's answer. It does not raise the revision. The comment becomes addressed only when it is open, the answer
 * is not a question and the user has changed nothing since Claude read it.
 */
export function recordAnswer(comments           , id        , answer        , at        )               {
  return changeComment(comments, id, (comment) => {
    const reply        = { id: answer.replyId, author: 'claude', text: answer.text, at };
    if (answer.question) reply.question = true;
    else if (answer.after !== undefined) reply.change = { before: commentedText(comment), after: answer.after };
    const isAddressed = !answer.question && comment.status === 'open' && comment.revision === answer.revision;
    const status = isAddressed ? 'addressed' : comment.status;
    return { ...comment, status, updatedAt: at, replies: [...comment.replies, reply] };
  });
}
