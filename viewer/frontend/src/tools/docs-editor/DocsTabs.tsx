import type { KeyboardEvent } from 'react';

const TABS = [
  { tab: 'documents', label: 'Documents' },
  { tab: 'settings', label: 'Settings' },
] as const;

export type DocsTab = (typeof TABS)[number]['tab'];

export const tabId = (tab: DocsTab) => `docsTab-${tab}`;
export const panelId = (tab: DocsTab) => `docsPanel-${tab}`;
// The Change folder button of each tab, so that Cancel can return the focus to it.
export const changeFolderId = (tab: DocsTab) => `docsChangeFolder-${tab}`;

// The tool's two tabs share one address. Arrow keys, Home and End move between them, and selection follows focus.
export default function DocsTabs({ active, onSelect }: { active: DocsTab; onSelect: (tab: DocsTab) => void }) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = TABS.findIndex((t) => t.tab === active);
    const targets: Record<string, number | undefined> = {
      ArrowLeft: (from + TABS.length - 1) % TABS.length,
      ArrowRight: (from + 1) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    };
    const to = targets[event.key];
    if (to === undefined) return;
    event.preventDefault();
    onSelect(TABS[to].tab);
    document.getElementById(tabId(TABS[to].tab))?.focus();
  };

  return (
    <div className="tabs" role="tablist" aria-label="Views" onKeyDown={onKeyDown}>
      {TABS.map(({ tab, label }) => (
        <button
          key={tab} type="button" role="tab" id={tabId(tab)} className="tab" aria-controls={panelId(tab)}
          aria-selected={tab === active} tabIndex={tab === active ? 0 : -1} onClick={() => onSelect(tab)}
        >{label}</button>
      ))}
    </div>
  );
}
