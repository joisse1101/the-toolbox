import { statusIcon, statusLabel } from './story-status.ts';
import type { StoryStatus } from './story-status.ts';

// A status as its icon and its word, so colour is never the only sign. The colour comes from the element around it.
export default function StatusWord({ status }: { status: StoryStatus }) {
  return (
    <>
      <span aria-hidden="true">{statusIcon(status)}</span> <span className="status-word">{statusLabel(status)}</span>
    </>
  );
}
