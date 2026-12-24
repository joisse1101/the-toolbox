import { useEffect, useRef, useState } from 'react';
import { FileApiError } from '#frontend/src/shared/api/files.ts';
import type { GenerateFormat } from '#shared/types.ts';
import { CHECK_PROGRAMS_ID, GENERATE_ID, RUN_ACTION_ID, panelTabId, valueFieldId } from './card-ids.ts';
import { browserXml, download } from './download.ts';
import { failureOf } from './generate-messages.ts';
import type { Failure } from './generate-messages.ts';
import { fileName, makeFile } from './make-file.ts';
import type { MadeFile } from './make-file.ts';
import type { PlaceholderField } from './placeholder-fields.ts';
import { useFocusRequest } from './useFocusRequest.ts';
import { checkPrograms } from './usePrograms.ts';
import { valuesStore } from './useValuesStore.ts';

export type Run =
  | { status: 'idle' }
  | { status: 'running'; format: GenerateFormat; name: string }
  /** Some values have no certain place: nothing is downloaded until the user asks. */
  | { status: 'held'; made: MadeFile }
  | { status: 'done'; made: MadeFile }
  | { status: 'failed'; format: GenerateFormat; failure: Failure };

/**
 * The run that makes a file of the open report. Its caller is mounted anew for another report, which ends the run and
 * drops its message. `onShow` opens the Placeholders panel.
 */
export function useGenerate(folder: string, report: string, fields: PlaceholderField[] | null, onShow: () => void) {
  const [run, setRun] = useState<Run>({ status: 'idle' });
  const running = useRef<AbortController | null>(null);
  const focus = useFocusRequest();
  useEffect(() => () => running.current?.abort(), []);

  const show = (next: Run) => {
    // The buttons of the card go away with it. Focus that is elsewhere, as in a field, stays there.
    const hadFocus = document.activeElement?.id === RUN_ACTION_ID;
    setRun(next);
    if (hadFocus) focus(RUN_ACTION_ID, GENERATE_ID);
  };

  const start = async (format: GenerateFormat) => {
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setRun({ status: 'running', format, name: fileName(report, format) });
    focus(RUN_ACTION_ID); // Generate is off now, and Cancel is the way back

    const readValues = () => {
      const saved = valuesStore.read(folder, report);
      return saved.status === 'ok' ? saved.entry : null;
    };
    try {
      const made = await makeFile({ report, format, signal: controller.signal, readValues, xml: browserXml });
      if (controller.signal.aborted) return;
      if (made.result?.notPlaced) return show({ status: 'held', made });
      download(made);
      show({ status: 'done', made });
    } catch (error) {
      if (controller.signal.aborted) return;
      const isProgramMissing = error instanceof FileApiError && (error.code === 'no-pandoc' || error.code === 'no-libreoffice');
      // Waited for, because the focus goes to the card that the answer brings.
      const found = isProgramMissing ? await checkPrograms() : null;
      if (controller.signal.aborted) return;
      if (found?.pandoc.found === false) {
        // The card about the missing program says it.
        const hadFocus = document.activeElement?.id === RUN_ACTION_ID;
        setRun({ status: 'idle' });
        if (hadFocus) focus(CHECK_PROGRAMS_ID);
        return;
      }
      show({ status: 'failed', format, failure: failureOf(error) });
    }
  };

  return {
    run,
    start,
    cancel: () => {
      running.current?.abort();
      setRun({ status: 'idle' });
      focus(GENERATE_ID);
    },
    /** Downloads the file without the values that have no certain place. */
    downloadHeld: () => {
      if (run.status !== 'held') return;
      download(run.made);
      show({ status: 'done', made: run.made });
    },
    showUnfilled: () => {
      onShow();
      // With values that cannot be read the fields are off and take no focus.
      const isReadable = valuesStore.read(folder, report).status === 'ok';
      const first = isReadable ? fields?.find((field) => field.typed === null) : undefined;
      focus(...(first ? [valueFieldId(first.key)] : []), panelTabId('placeholders'));
    },
  };
}

export type Generate = ReturnType<typeof useGenerate>;
