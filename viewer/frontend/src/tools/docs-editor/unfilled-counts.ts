// Which reports are read again for their unfilled counts, and the counts. Only the places of a report are kept. Pure.

import { countUnfilled } from '#shared/docs/placeholder-values.ts';
import type { Place, StoredEntry } from '#shared/docs/placeholder-values.ts';
import type { ReportEntry } from '#shared/types.ts';

export interface KnownReport {
  /** The stamp of the list when the report was read; null for places that are to be read again once it is closed. */
  stamp: string | null;
  /** null when the read failed. */
  places: Place[] | null;
}

export type KnownReports = ReadonlyMap<string, KnownReport>;

/** The listed reports whose stamp is new. The open one is left out: its text is read anyway. */
export function reportsToRead(reports: readonly ReportEntry[], known: KnownReports, openName: string | null): ReportEntry[] {
  return reports.filter(({ name, stamp }) => name !== openName && known.get(name)?.stamp !== stamp);
}

/** Without the reports that left the list; `known` itself when none did. */
export function keepListed(known: KnownReports, reports: readonly ReportEntry[]): KnownReports {
  const listed = new Set(reports.map((report) => report.name));
  if ([...known.keys()].every((name) => listed.has(name))) return known;
  return new Map([...known].filter(([name]) => listed.has(name)));
}

export function withReport(known: KnownReports, name: string, report: KnownReport): KnownReports {
  return new Map(known).set(name, report);
}

/**
 * The unfilled placeholders of each listed report; a report that was not read is not in the map. The open report counts
 * from `openPlaces`, its text as last read. `entryOf` gives the report's stored values.
 */
export function unfilledCounts(
  reports: readonly ReportEntry[],
  known: KnownReports,
  openName: string | null,
  openPlaces: Place[] | null,
  entryOf: (name: string) => StoredEntry,
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const { name } of reports) {
    const places = (name === openName ? openPlaces : null) ?? known.get(name)?.places;
    if (places) counts.set(name, countUnfilled(places, entryOf(name)));
  }
  return counts;
}

/** Runs the tasks it is given, at most `limit` at a time. A task handles its own errors. */
export function createTaskQueue(limit: number) {
  const waiting: (() => Promise<void>)[] = [];
  let running = 0;
  const startNext = (): void => {
    while (running < limit && waiting.length) {
      running += 1;
      void waiting.shift()!().finally(() => {
        running -= 1;
        startNext();
      });
    }
  };
  return (task: () => Promise<void>): void => {
    waiting.push(task);
    startNext();
  };
}
