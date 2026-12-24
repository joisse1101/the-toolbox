import type { Refusal } from './private-guard.ts';

/** Why a text is not saved, under its field. The field names `id` as its description. */
export default function RefusalMessage({ id, refusal }: { id: string; refusal: Refusal }) {
  return <div className="error" id={id} role="alert"><strong>Not saved.</strong> {refusal.message}</div>;
}
