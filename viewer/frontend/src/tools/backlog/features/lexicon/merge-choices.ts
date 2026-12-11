// The choices of the lexicon merge panel, without the DOM. A conflict is settled when `choices` holds a version of it that exists;
// `choices` maps a conflict's key to the index of the version to keep, which is the body the server's merge reads.

import type { MergeConflict } from '#shared/lexicon/lexicon-merge.ts';

export type MergeChoices = Readonly<Record<string, number>>;

const hasChoice = (conflict: MergeConflict, choices: MergeChoices): boolean => {
  if (!Object.hasOwn(choices, conflict.key)) return false;
  return conflict.versions.some((version) => version.index === choices[conflict.key]);
};

// The choices with `index` picked for the conflict `key`.
export const choose = (choices: MergeChoices, key: string, index: number): MergeChoices => ({ ...choices, [key]: index });

// The conflicts that still have no choice, in the plan's order.
export const unchosen = (conflicts: readonly MergeConflict[], choices: MergeChoices): MergeConflict[] =>
  conflicts.filter((conflict) => !hasChoice(conflict, choices));

// True when every conflict has a choice (also when there is no conflict): the merge may be sent.
export const isSettled = (conflicts: readonly MergeConflict[], choices: MergeChoices): boolean => unchosen(conflicts, choices).length === 0;

// The choices to send: one per conflict of the plan, so a choice left over from an earlier plan is not sent.
export function choicesToSend(conflicts: readonly MergeConflict[], choices: MergeChoices): Record<string, number> {
  const send: Record<string, number> = {};
  for (const conflict of conflicts) if (hasChoice(conflict, choices)) send[conflict.key] = choices[conflict.key];
  return send;
}
