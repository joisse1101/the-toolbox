import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useConfirm } from '#frontend/src/shared/hooks/useConfirm.ts';
import type { DocsReply } from '#shared/types.ts';
import DocsTabs, { changeFolderId, panelId, tabId } from './DocsTabs.tsx';
import type { DocsTab } from './DocsTabs.tsx';
import DocumentsTab from './DocumentsTab.tsx';
import { ChangeFolderScreen, UnlinkedScreen, UnreadableScreen } from './FolderScreens.tsx';
import SettingsTab from './SettingsTab.tsx';
import type { SaveState } from './useActions.ts';
import { useDocsFolder } from './useDocsFolder.ts';
import styles from './docs-editor.module.css';

const SAVE_TEXT: Record<SaveState, string> = { saving: 'Saving comments…', saved: 'Comments saved', failed: 'Comments not saved' };
const DISCARD = { title: 'Change the folder?', message: 'What you typed is not saved and will be lost.', confirmLabel: 'Discard', danger: true };

const folderName = (folder: string) => folder.split(/[\\/]/).filter(Boolean).pop() ?? folder;

// The reader takes the page's full width; every other screen is narrower.
function isWide(docs: DocsReply | null, tab: DocsTab, isChanging: boolean) {
  return !isChanging && tab === 'documents' && docs?.status === 'ok' && docs.reports.length > 0;
}

export default function DocsEditorTool() {
  const { docs, error, refresh, link } = useDocsFolder();
  const [tab, setTab] = useState<DocsTab>('documents');
  const [isChanging, setIsChanging] = useState(false);
  const [, setParams] = useSearchParams();
  const [saveState, setSaveState] = useState<SaveState | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const ask = useConfirm();
  const onTyped = useCallback((typed: boolean) => setIsTyping(typed), []);

  // A reload or close with typed text gets the browser's own warning.
  useEffect(() => {
    if (!isTyping) return undefined;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isTyping]);

  useEffect(() => {
    document.title = 'Document editor';
    return () => { document.title = 'Toolbox'; }; // the title of the home page
  }, []);

  // The control to focus once it is on screen, after a screen change took away the one that had the focus.
  const focusNext = useRef<string | null>(null);
  useEffect(() => {
    const target = focusNext.current === null ? null : document.getElementById(focusNext.current);
    if (!target) return;
    focusNext.current = null;
    target.focus();
  });

  // A newly linked folder opens on its documents, without the report named for the earlier one.
  const linkFolder = async (dir: string) => {
    const reason = await link(dir);
    if (reason !== null) return reason;
    focusNext.current = tabId('documents');
    setIsChanging(false);
    setSaveState(null);
    setTab('documents');
    setParams({}, { replace: true });
    return null;
  };

  const folder = docs?.folder ?? null;
  const cancelChange = () => {
    focusNext.current = changeFolderId(tab);
    setIsChanging(false);
  };

  const renderScreen = () => {
    if (!docs) return error === null && <p className="muted" role="status">Loading…</p>;
    if (docs.folder === null) return <UnlinkedScreen onLink={linkFolder} />;
    if (isChanging) return <ChangeFolderScreen folder={docs.folder} onLink={linkFolder} onCancel={cancelChange} />;
    if (docs.status === 'unreadable') return <UnreadableScreen folder={docs.folder} onLink={linkFolder} onRefresh={refresh} />;
    // The documents and what is typed there go away with this screen.
    const onChangeFolder = async () => {
      if (isTyping && !(await ask(DISCARD))) return;
      setIsChanging(true);
    };
    return (
      <>
        <DocsTabs active={tab} onSelect={setTab} />
        <div role="tabpanel" id={panelId('documents')} aria-labelledby={tabId('documents')} hidden={tab !== 'documents'}>
          <DocumentsTab
            key={docs.folder} folder={docs.folder} reports={docs.reports} onChangeFolder={onChangeFolder} onRefresh={refresh}
            onSave={setSaveState} isTyping={isTyping} onTyped={onTyped}
          />
        </div>
        <div role="tabpanel" id={panelId('settings')} aria-labelledby={tabId('settings')} hidden={tab !== 'settings'}>
          <SettingsTab folder={docs.folder} count={docs.reports.length} onChangeFolder={onChangeFolder} />
        </div>
      </>
    );
  };

  return (
    <main className={isWide(docs, tab, isChanging) ? 'page' : `page ${styles.narrow}`}>
      <header className="top">
        <h1>
          <Link to="/" className="home" title="All tools" aria-label="All tools">&larr;</Link> Document editor
          {folder !== null && <span className="muted"> - {folderName(folder)}</span>}
        </h1>
        <div className="top-right">
          {saveState !== null && <span className={`status-chip ${saveState}`} role="status">{SAVE_TEXT[saveState]}</span>}
        </div>
      </header>
      {error !== null && (
        <p className="warning" role="alert">{error} <button type="button" className="link-btn" onClick={refresh}>Try again</button></p>
      )}
      {renderScreen()}
    </main>
  );
}
