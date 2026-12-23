// The parts of a change as they are shown. Pure: no DOM.
import type { DiffPart } from '#frontend/src/shared/lib/word-diff.ts';

// A text's last word has no white space after it, so it runs into a part that follows from the other text. A space goes
// between two parts that have none where they meet.
export function spaceParts(parts: readonly DiffPart[]): DiffPart[] {
  return parts.flatMap((part, index) => {
    const before = parts[index - 1];
    const isJoined = before !== undefined && !/\s$/.test(before.text) && !/^\s/.test(part.text);
    return isJoined ? [{ text: ' ', kind: 'same' as const }, part] : [part];
  });
}
