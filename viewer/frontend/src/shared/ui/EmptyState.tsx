import type { ReactNode } from 'react';

// What a tab shows when it has nothing to list: a title, one line of help and, where one applies, one action
// ({ label, onClick, id }). A tab shows this instead of any other empty message. Children (a form, more buttons) follow the help.
export default function EmptyState({ title, help, action, children }: { title: string; help?: string; action?: { label: string; onClick: () => void; id?: string }; children?: ReactNode }) {
  return (
    <div className="empty-state">
      <p className="empty-title">{title}</p>
      {help && <p className="muted">{help}</p>}
      {children}
      {action && <button type="button" id={action.id} onClick={action.onClick}>{action.label}</button>}
    </div>
  );
}
