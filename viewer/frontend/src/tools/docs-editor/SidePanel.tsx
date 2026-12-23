import type { ReactNode } from 'react';
import TabList from './TabList.tsx';
import { panelBodyId, panelTabId } from './card-ids.ts';
import type { PanelTab } from './card-ids.ts';
import styles from './docs-editor.module.css';

interface SidePanelProps {
  active: PanelTab;
  onSelect: (tab: PanelTab) => void;
  /** How many cards and fields the tabs hold; null when there is no count to show. */
  commentCount: number | null;
  fieldCount: number | null;
  comments: ReactNode;
  placeholders: ReactNode;
}

const counted = (label: string, count: number | null) => (count === null ? label : `${label} (${count})`);

// The panel beside the report. Both tab panels stay, so that what is typed in one is there again.
export default function SidePanel({ active, onSelect, commentCount, fieldCount, comments, placeholders }: SidePanelProps) {
  const tabs = [
    { tab: 'comments', label: counted('Comments', commentCount) },
    { tab: 'placeholders', label: counted('Placeholders', fieldCount) },
  ] as const;
  const bodies = { comments, placeholders };
  return (
    <aside className={`card ${styles.stack} ${styles.panel}`} aria-label="Side panel">
      <TabList label="Side panel" tabs={tabs} active={active} tabId={panelTabId} panelId={panelBodyId} onSelect={onSelect} />
      {tabs.map(({ tab }) => (
        <div key={tab} className={styles.stack} role="tabpanel" id={panelBodyId(tab)} aria-labelledby={panelTabId(tab)} hidden={tab !== active}>
          {bodies[tab]}
        </div>
      ))}
    </aside>
  );
}
