import type { KeyboardEvent } from 'react';

interface TabListProps<T extends string> {
  /** Names the list for assistive technology. */
  label: string;
  tabs: readonly { tab: T; label: string }[];
  active: T;
  tabId: (tab: T) => string;
  panelId: (tab: T) => string;
  onSelect: (tab: T) => void;
}

// A row of tabs. Arrow keys, Home and End move between them, and selection follows focus.
export default function TabList<T extends string>({ label, tabs, active, tabId, panelId, onSelect }: TabListProps<T>) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = tabs.findIndex((t) => t.tab === active);
    const targets: Record<string, number | undefined> = {
      ArrowLeft: (from + tabs.length - 1) % tabs.length,
      ArrowRight: (from + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    const to = targets[event.key];
    if (to === undefined) return;
    event.preventDefault();
    onSelect(tabs[to].tab);
    document.getElementById(tabId(tabs[to].tab))?.focus();
  };

  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map(({ tab, label: text }) => (
        <button
          key={tab} type="button" role="tab" id={tabId(tab)} className="tab" aria-controls={panelId(tab)}
          aria-selected={tab === active} tabIndex={tab === active ? 0 : -1} onClick={() => onSelect(tab)}
        >{text}</button>
      ))}
    </div>
  );
}
