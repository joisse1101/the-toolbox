import TabList from './TabList.tsx';

const TABS = [
  { tab: 'documents', label: 'Documents' },
  { tab: 'settings', label: 'Settings' },
] as const;

export type DocsTab = (typeof TABS)[number]['tab'];

export const tabId = (tab: DocsTab) => `docsTab-${tab}`;
export const panelId = (tab: DocsTab) => `docsPanel-${tab}`;
// The Change folder button of each tab, so that Cancel can return the focus to it.
export const changeFolderId = (tab: DocsTab) => `docsChangeFolder-${tab}`;

// The tool's two tabs share one address.
export default function DocsTabs({ active, onSelect }: { active: DocsTab; onSelect: (tab: DocsTab) => void }) {
  return <TabList label="Views" tabs={TABS} active={active} tabId={tabId} panelId={panelId} onSelect={onSelect} />;
}
