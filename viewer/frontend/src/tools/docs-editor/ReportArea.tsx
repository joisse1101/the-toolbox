import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useConfirm } from '#frontend/src/shared/hooks/useConfirm.ts';
import type { ReportText, TextRange } from '#shared/docs/find-quote.ts';
import type { Place } from '#shared/docs/placeholder-values.ts';
import CommentBox from './CommentBox.tsx';
import { NoticeCard, UnreadableComments } from './CommentMessages.tsx';
import CommentPanel from './CommentPanel.tsx';
import HandoverDialog from './HandoverDialog.tsx';
import PlaceholderPanel from './PlaceholderPanel.tsx';
import ReportHeader from './ReportHeader.tsx';
import ReportView from './ReportView.tsx';
import SidePanel from './SidePanel.tsx';
import { cardId } from './card-ids.ts';
import type { PanelTab } from './card-ids.ts';
import { draftRange } from './comment-draft.ts';
import { placeComments } from './comment-marks.ts';
import { lostText } from './placeholder-fields.ts';
import { createPrivateGuard, valuesToCheck } from './private-guard.ts';
import { buildReportText } from './report-markdown.ts';
import { scrollTo } from './scroll.ts';
import { cardsOf, isTyped } from './typed-drafts.ts';
import { useActions } from './useActions.ts';
import type { ShownSaveState } from './useActions.ts';
import { useCardControls } from './useCardControls.ts';
import { useCommentDraft } from './useCommentDraft.ts';
import { usePlaceholders } from './usePlaceholders.ts';
import type { useReport } from './useReport.ts';
import { useTextDrafts } from './useTextDrafts.ts';
import { valuesStore } from './useValuesStore.ts';
import styles from './docs-editor.module.css';

const ARTICLE_ID = 'docsReport';
const DRAFT_KEY = 'draft';
const UNSENT = {
  title: 'Hand over without what you typed?',
  message: 'What you typed is not saved, so Claude will not read it. It stays on the page.',
  confirmLabel: 'Hand over',
};

type ReportData = ReturnType<typeof useReport>;

interface ReportAreaProps {
  folder: string;
  name: string;
  /** The names of the listed reports, whose values no comment may hold. */
  reportNames: string[];
  /** The placeholders of the report's text; null before it is read. */
  places: Place[] | null;
  data: ReportData;
  columnRef: RefObject<HTMLDivElement | null>;
  onSave: (state: ShownSaveState) => void;
  /** Whether there is typed text that is not saved. */
  onTyped: (typed: boolean) => void;
}

// The open report with its comments and placeholders: the report column and the side panel. Give it `key={name}`, so that another report
// starts with nothing typed, chosen or shown.
export default function ReportArea({ folder, name, reportNames, places, data, columnRef, onSave, onTyped }: ReportAreaProps) {
  const { shown, comments, commentsError, gitTracked, notice, dismissNotice, refresh, write } = data;
  const content = shown?.content ?? null;
  const reportText = useMemo(() => (content === null ? null : buildReportText(content)), [content]);
  const isUnreadable = comments?.status === 'unreadable';
  const reportComments = useMemo(
    () => (comments?.status === 'ok' ? comments.comments.filter((comment) => comment.report === name).sort((a, b) => a.number - b.number) : null),
    [comments, name],
  );

  const ask = useConfirm();
  const actions = useActions(write, onSave);
  const texts = useTextDrafts();
  const box = useCommentDraft(name, reportText);
  const guard = createPrivateGuard(() => valuesToCheck(valuesStore, folder, name, reportNames));
  const controls = useCardControls(name, actions, texts, guard);
  const [showResolved, setShowResolved] = useState(false);
  const [current, setCurrent] = useState<{ id: string; from: 'panel' | 'report' } | null>(null);
  const [isHanding, setIsHanding] = useState(false);
  const [panelTab, setPanelTab] = useState<PanelTab>('comments');
  const placeholders = usePlaceholders(folder, name, places);
  const article = useRef<HTMLElement | null>(null);

  const { draft } = box;
  const isTyping = (draft !== null && draft.text.trim() !== '') || Object.values(texts.drafts).some(isTyped);
  useEffect(() => {
    onTyped(isTyping);
    return () => onTyped(false);
  }, [isTyping, onTyped]);

  const placed = useMemo(
    () => (reportText && reportComments ? placeComments(reportText, reportComments) : { marks: [], lost: [] }),
    [reportText, reportComments],
  );
  const lost = useMemo(() => new Set(placed.lost), [placed]);
  // The highlights must stay the same object while a comment is typed, so that typing does not render the report again.
  const range = reportText && draft && !draft.isLost ? draftRange(reportText, draft) : null;
  const start = range?.start;
  const end = range?.end;
  const marks = useMemo(() => {
    const resolved = new Set(reportComments?.filter((comment) => comment.status === 'resolved').map((comment) => comment.id));
    const visible = placed.marks.filter((mark) => showResolved || !resolved.has(mark.id));
    return start === undefined || end === undefined ? visible : [...visible, { id: DRAFT_KEY, start, end }];
  }, [placed, reportComments, showResolved, start, end]);

  // Choosing on one side brings the other one into view.
  useEffect(() => {
    if (!current) return;
    if (current.from === 'panel') scrollTo(article.current?.querySelector('mark.report-mark-current'), 'center');
    else scrollTo(document.getElementById(cardId(current.id)), 'nearest');
  }, [current]);
  const chooseInReport = useCallback((id: string) => {
    setPanelTab('comments'); // the card must be on screen to be scrolled to
    setCurrent({ id, from: 'report' });
  }, []);
  const chooseInPanel = useCallback((id: string) => setCurrent({ id, from: 'panel' }), []);

  const { select } = box;
  const { clearError } = actions;
  const onSelect = useCallback((text: ReportText, selected: TextRange) => {
    clearError(DRAFT_KEY);
    select(text, selected);
  }, [clearError, select]);

  const backToReport = () => article.current?.focus({ preventScroll: true });
  const cancelComment = () => {
    box.close();
    clearError(DRAFT_KEY);
    backToReport();
  };
  const saveComment = async () => {
    if (!draft || draft.isLost || draft.text.trim() === '') return;
    const { report, quote, heading, before, after, text } = draft;
    if (guard.check(text, 'comment')) {
      box.refuse();
      actions.holdBack(DRAFT_KEY);
      return;
    }
    if (!(await actions.run(DRAFT_KEY, () => guard.addComment({ report, quote, heading, before, after, text })))) return;
    box.close(text);
    backToReport();
  };

  const open = reportComments ? reportComments.filter((comment) => comment.status === 'open').length : null;
  const handOver = async () => {
    if (isTyping && !(await ask(UNSENT))) return;
    dismissNotice();
    setIsHanding(true);
  };

  let selection: 'offer' | 'take' | 'off' = 'off';
  if (reportComments && reportText) {
    if (!draft) selection = 'offer';
    else if (draft.isLost) selection = 'take';
  }

  const commentCount = reportComments && !isUnreadable ? cardsOf(reportComments, controls.drafts, showResolved).length : null;
  const unfilled = placeholders.fields?.filter((field) => field.typed === null).length ?? null;
  const lostCount = placeholders.unplaced.length;

  return (
    <>
      <div className={`${styles.stack} ${styles.reportColumn}`} ref={columnRef}>
        <ReportHeader
          name={name} open={open} isUnreadable={isUnreadable} unfilled={unfilled}
          view={placeholders.view} onView={placeholders.choose} onHandOver={handOver}
        />
        {lostCount > 0 && (
          <div className="warning" role="status"><strong>⚠ The file changed on disk.</strong> {lostText(lostCount)} See the Placeholders panel.</div>
        )}
        {isUnreadable && <UnreadableComments detail={comments?.message} onRetry={refresh} />}
        {commentsError !== null && <p className={`warning ${styles.flush}`} role="status">The comments could not be read. {commentsError}</p>}
        {gitTracked === true && (
          <p className={`warning ${styles.flush}`} role="status">⚠ Git tracks .doc-comments.json in this folder, so your comments can be committed.</p>
        )}
        {notice && !isUnreadable && <NoticeCard key={notice.claude} notice={notice} />}
        <ReportView
          shown={shown} marks={marks} values={placeholders.shownValues} isAsWritten={placeholders.view === 'placeholders'} currentId={current?.id ?? null} onComment={chooseInReport} articleRef={article} articleId={ARTICLE_ID}
          selection={selection} onSelect={onSelect} isBoxLost={draft?.isLost === true}
          box={draft && (
            <CommentBox
              draft={draft} gitTracked={gitTracked} error={actions.errors[DRAFT_KEY]}
              refusal={draft.isRefused ? guard.check(draft.text, 'comment') : null} isOff={!reportComments}
              onType={box.type} onSave={saveComment} onCancel={cancelComment}
            />
          )}
        />
        {isHanding && open !== null && <HandoverDialog report={name} open={open} onClose={() => setIsHanding(false)} />}
      </div>
      <SidePanel
        active={panelTab} onSelect={setPanelTab} commentCount={commentCount} fieldCount={placeholders.fields?.length ?? null}
        comments={(
          <CommentPanel
            comments={reportComments} isUnreadable={isUnreadable} lost={lost} currentId={current?.id ?? null}
            showResolved={showResolved} onShowResolved={setShowResolved} onChoose={chooseInPanel} controls={controls}
          />
        )}
        placeholders={<PlaceholderPanel placeholders={placeholders} />}
      />
    </>
  );
}
