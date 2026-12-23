import { useEffect, useMemo, useRef, useState } from 'react';
import { readReport } from '#frontend/src/shared/api/docs.ts';
import { emptyEntry } from '#shared/docs/placeholder-values.ts';
import type { Place } from '#shared/docs/placeholder-values.ts';
import type { ReportEntry } from '#shared/types.ts';
import { placesOf } from './report-places.ts';
import { createTaskQueue, keepListed, reportsToRead, unfilledCounts, withReport } from './unfilled-counts.ts';
import type { KnownReports } from './unfilled-counts.ts';
import { useStoredValues } from './useValuesStore.ts';

const READS_AT_ONCE = 4;

async function readPlaces(name: string): Promise<Place[] | null> {
  try {
    return placesOf((await readReport(name)).content);
  } catch {
    // The report shows no count. Opening it says why it cannot be read.
    return null;
  }
}

// The unfilled count of each listed report: the open one from the places of its text, the others read once per stamp.
export function useUnfilledCounts(folder: string, reports: ReportEntry[], openName: string | null, openPlaces: Place[] | null) {
  const [known, setKnown] = useState<KnownReports>(() => new Map());
  const [queue] = useState(() => createTaskQueue(READS_AT_ONCE));
  const asked = useRef(new Set<string>()); // the reads under way or waiting

  useEffect(() => {
    if (openName !== null && openPlaces) setKnown((before) => withReport(before, openName, { stamp: null, places: openPlaces }));
  }, [openName, openPlaces]);

  useEffect(() => {
    setKnown((before) => keepListed(before, reports));
  }, [reports]);

  useEffect(() => {
    for (const { name, stamp } of reportsToRead(reports, known, openName)) {
      const key = JSON.stringify([name, stamp]);
      if (asked.current.has(key)) continue;
      asked.current.add(key);
      queue(async () => {
        const places = await readPlaces(name);
        setKnown((before) => withReport(before, name, { stamp, places }));
        asked.current.delete(key);
      });
    }
  }, [reports, known, openName, queue]);

  const stored = useStoredValues();
  return useMemo(() => {
    const entryOf = (name: string) => {
      const saved = stored.read(folder, name);
      return saved.status === 'ok' ? saved.entry : emptyEntry();
    };
    return unfilledCounts(reports, known, openName, openPlaces, entryOf);
  }, [stored, folder, reports, known, openName, openPlaces]);
}
