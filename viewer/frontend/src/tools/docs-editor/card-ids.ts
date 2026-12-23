// The ids of the panel's elements, so that focus and scrolling can find them.

export type PanelTab = 'comments' | 'placeholders';

export const panelTabId = (tab: PanelTab) => `docsPanelTab-${tab}`;
export const panelBodyId = (tab: PanelTab) => `docsPanelBody-${tab}`;
export const COMMENTS_TAB_ID = panelTabId('comments');
export const cardId = (id: string) => `docsCard-${id}`;
export const cardTitleId = (id: string) => `docsComment-${id}`;
export const replyButtonId = (id: string) => `docsReplyButton-${id}`;
export const editButtonId = (id: string) => `docsEditButton-${id}`;
export const fieldId = (key: string) => `docsField-${key}`;
export const valueFieldId = (key: string) => `docsValue-${key}`;
export const LOST_HEADING_ID = 'docsLostHeading';
