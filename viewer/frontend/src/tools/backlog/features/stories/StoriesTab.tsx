import { useEffect, useMemo, useRef, useState } from 'react';
import type { BulkPatch } from '#frontend/src/tools/backlog/shell/useBacklog.ts';
import type { Story } from '#shared/types.ts';
import type { DesignIndex } from './useDesignIndex.ts';
import type { BuiltStories } from './useBuiltStories.ts';
import { statusSortValue, storyStatuses } from './story-status.ts';
import type { StatusEntry } from './story-status.ts';
import { fitWidths, makeRoom } from '#frontend/src/shared/lib/panel-size.ts';
import { displayOrder } from '#shared/backlog/model.ts';
import { matchesQuery } from '#shared/backlog/story-search.ts';
import { effectiveStatuses, filterOptions, filterStories, sortStories, tickRange, tickableIds, visibleChecked } from './story-table.ts';
import type { Filter, FilterKey, SortDir } from './story-table.ts';
import TabHeader from '#frontend/src/shared/ui/TabHeader.tsx';
import EmptyState from '#frontend/src/shared/ui/EmptyState.tsx';
import StoriesBulkBar from './StoriesBulkBar.tsx';
import StoriesFilters from './StoriesFilters.tsx';
import StoriesTable from './StoriesTable.tsx';
import type { MigrateFlow } from '#frontend/src/tools/backlog/shared/useMigrateFlow.ts';
import type { Column } from './storiesColumns.ts';
import {
  COLUMNS, SIZED, FIXED_TOTAL, CHECK_WIDTH, TABLE_MIN_WIDTH, COLUMN_LIMITS, COLUMN_DEFAULTS, SHRINK_ORDER, fittedWidth,
} from './storiesColumns.ts';
import { useConfirm } from '#frontend/src/shared/hooks/useConfirm.ts';
import usePanelSizes from '#frontend/src/shared/hooks/usePanelSizes.ts';

const distinct = (stories: readonly Story[], key: 'epic' | 'feature') => [...new Set(stories.map((o) => o[key].trim()).filter(Boolean))];

const NO_FILTER: Filter = { epic: '', feature: '', status: [] };
const NO_STATUSES: ReadonlyMap<number, StatusEntry> = new Map();

// What could not be read of the slices, or null. Either way a built story may be missing from the answer.
function slicesProblem({ error, unreadable }: BuiltStories): string | null {
  if (error !== null) return `The slices could not be read: ${error}`;
  if (unreadable.length === 0) return null;
  return `source.json could not be read in ${unreadable.length === 1 ? 'slice' : 'slices'}: ${unreadable.join(', ')}`;
}

// Every story in one table, with ticks and a bulk edit bar. The table itself is read-only.
export default function StoriesTab({ stories, headers, problems, checked, lastChecked, hidden, migrate, design, built, onOpen, onCheck, onCheckAll, onApplyBulk, onDeleteChecked }: {
  stories: Story[]; headers: readonly string[]; problems: ReadonlyMap<number, string[]>; checked: ReadonlySet<number>; lastChecked: number | null; hidden: boolean; migrate: MigrateFlow;
  design: DesignIndex; built: BuiltStories;
  onOpen: (id: number) => void; onCheck: (ids: number[], on: boolean, anchor: number | null) => void;
  onCheckAll: (on: boolean, ids: Iterable<number>) => void;
  onApplyBulk: (patch: BulkPatch, ids: ReadonlySet<number>) => { skipped: number };
  onDeleteChecked: (ids: ReadonlySet<number>, hiddenCount?: number) => Promise<{ deleted: number; skipped: number }>;
}) {
  const ask = useConfirm();
  const [epic, setEpic] = useState('');
  const [feature, setFeature] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(NO_FILTER);
  const [sort, setSort] = useState<{ key: string; dir: SortDir } | null>(null); // { key, dir } or null = backlog order
  const selectAll = useRef<HTMLInputElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(Infinity); // width the columns can share; unknown (or the tab hidden) = no limit
  const columns = usePanelSizes('planner.colWidth', COLUMN_DEFAULTS, COLUMN_LIMITS);
  // Stored widths scaled down when they do not fit the container, so the table does not scroll sideways (unless even the
  // minimum widths do not fit). The stored widths stay as the user set them and apply again in a wider window.
  const shown = useMemo(() => {
    const keys = SIZED.map((c) => c.key);
    const fitted = fitWidths(keys.map((k) => columns.widths[k]), available, COLUMN_LIMITS.min);
    return Object.fromEntries(keys.map((k, i) => [k, fitted[i]]));
  }, [columns.widths, available]);
  // The Title column takes the width the others leave, so the table fills its container with no empty column.
  const spare = Number.isFinite(available) ? Math.max(0, available - SIZED.reduce((sum, c) => sum + shown[c.key], 0)) : 0;
  const widthOf = ({ key, fixed }: Column) => fixed ?? shown[key]! + (key === 'title' ? spare : 0);

  useEffect(() => {
    const measure = () => setAvailable(wrap.current!.clientWidth ? Math.max(wrap.current!.clientWidth, TABLE_MIN_WIDTH) - CHECK_WIDTH - FIXED_TOTAL : Infinity);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrap.current!);
    return () => observer.disconnect();
  }, []);

  const allRows = useMemo(() => displayOrder(stories), [stories]);
  const searching = query.trim() !== '';
  const filtering = filter.epic !== '' || filter.feature !== '' || filter.status.length > 0;
  const narrowed = searching || filtering;
  // Computed from the live stories, so an edit in the Editor tab shows here before it is saved.
  // A status is shown only once both reads have answered, so no story flashes as Not started or Planned first.
  const statusesKnown = design.loaded && built.loaded;
  const designReadable = design.error === null;
  const statuses = useMemo(
    () => (statusesKnown ? storyStatuses({ stories, rows: design.rows, designReadable, built: built.stories }) : NO_STATUSES),
    [statusesKnown, stories, design.rows, designReadable, built.stories],
  );
  const rows = useMemo(() => {
    const status = statusesKnown ? effectiveStatuses(filter.status, designReadable) : [];
    const filtered = filterStories(allRows, { ...filter, status }, (story) => statuses.get(story.id)?.status);
    const found = searching ? filtered.filter((s) => matchesQuery(s, query, headers)) : filtered;
    return sort ? sortStories(found, sort.key, sort.dir, (story) => statusSortValue(statuses.get(story.id))) : found;
  }, [allRows, filter, searching, query, headers, sort, statusesKnown, designReadable, statuses]);
  const options = useMemo(() => ({
    epic: filterOptions(stories, 'epic'), feature: filterOptions(stories, 'feature'),
  }), [stories]);
  // Bulk actions work on the ticked rows on screen only. Ticked stories the search or filters hide keep their tick, are counted
  // as hidden and are never edited or deleted.
  const { ids: visibleIds, hiddenCount: hiddenChecked } = useMemo(() => visibleChecked(rows, checked), [rows, checked]);
  const n = visibleIds.size;
  const tickable = useMemo(() => tickableIds(rows), [rows]);
  const shownChecked = n;

  useEffect(() => {
    selectAll.current!.indeterminate = shownChecked > 0 && shownChecked < tickable.length;
  }, [shownChecked, tickable.length]);

  const slicesNote = slicesProblem(built);
  const patch = {
    epic: epic.trim(),
    feature: feature.trim(),
  };
  const isEmpty = !patch.epic && !patch.feature;

  // Double-click a column handle: the column gets the width of its widest text (up to the column maximum).
  // A column grows only into the room the others leave; the others keep the widths shown, so nothing else moves.
  const resize = (key: string, width: number) => {
    const others = SIZED.reduce((sum, c) => (c.key === key ? sum : sum + shown[c.key]), 0);
    columns.setWidths({ ...shown, [key]: Math.min(width, available - others) });
  };
  const commitAll = () => columns.commit(SIZED.map((c) => c.key));
  const fit = (key: string) => {
    const wanted = Math.min(fittedWidth(table.current!, COLUMNS.findIndex((c) => c.key === key) + 1), COLUMN_LIMITS.max);
    columns.setWidths(makeRoom(shown, key, wanted, available, COLUMN_LIMITS.min, SHRINK_ORDER));
    commitAll();
  };

  // Click a header: ascending, then descending, then back to backlog order.
  const toggleSort = (key: string) => setSort((cur) => (cur?.key !== key ? { key, dir: 'asc' } : cur.dir === 'asc' ? { key, dir: 'desc' } : null));
  const clearSearch = () => {
    setQuery('');
    setFilter(NO_FILTER);
  };
  const setFilterKey = (key: FilterKey, value: string) => setFilter((cur) => ({ ...cur, [key]: value }));

  const tick = (id: number, on: boolean, shift: boolean) => onCheck(tickRange(rows, id, lastChecked, shift), on, id);

  const apply = async () => {
    if (!n || isEmpty) return;
    const parts = [];
    if (patch.epic) parts.push(`Epic to "${patch.epic}"`);
    const renumbered = patch.epic ? stories.filter((s) => visibleIds.has(s.id) && s.epic.trim() !== patch.epic).length : 0;
    if (patch.feature) parts.push(`Feature to "${patch.feature}"`);
    const noun = n === 1 ? 'story' : 'stories';
    const hiddenNote = hiddenChecked ? `\n\n${hiddenChecked} ticked ${hiddenChecked === 1 ? 'story is' : 'stories are'} hidden by the search or filters and stay unchanged.` : '';
    const message = `Set ${parts.join(', ')} on ${n} visible ${noun}.${hiddenNote}${renumbered ? `\n\n${renumbered} ${renumbered === 1 ? 'story gets' : 'stories get'} new IDs, and links to them are updated.` : ''}\n\nThis cannot be undone.`;
    if (!(await ask({ title: `Change ${n} ${noun}?`, message, confirmLabel: 'Apply to selected' }))) return;
    onApplyBulk(patch, visibleIds);
    setEpic('');
    setFeature('');
  };

  // Migrate needs a ticked row on screen and another backlog to move it to; the hint says which is missing.
  const migrateHint = n === 0 ? 'Tick a story that is shown to migrate it.' : migrate.others.length === 0 ? 'There is no other backlog in this project.' : null;

  const remove = async () => {
    await onDeleteChecked(visibleIds, hiddenChecked);
  };

  return (
    <section id="storiesView" className="card stories-view" role="tabpanel" aria-labelledby="tabStories" hidden={hidden}>
      <TabHeader title="Stories" />
      <StoriesBulkBar
        checkedCount={checked.size} n={n} hiddenChecked={hiddenChecked} epic={epic} feature={feature}
        isEmpty={isEmpty} migrateHint={migrateHint} migrateBusy={migrate.busy} note={migrate.note} onEpic={setEpic} onFeature={setFeature}
        onApply={apply} onDelete={remove} onMigrate={() => migrate.openDialog({ ids: visibleIds })} onDeselectAll={() => onCheckAll(false, [...checked])}
      />
      <StoriesFilters
        query={query} filter={filter} options={options} filtering={filtering} designReadable={designReadable}
        onQuery={setQuery} onFilter={setFilterKey} onStatus={(status) => setFilter((cur) => ({ ...cur, status }))} onClear={() => setFilter(NO_FILTER)}
      />
      <p id="storiesCount" className="muted" role="status" aria-live="polite">{`${rows.length} of ${allRows.length} stories`}</p>
      {design.error && (
        <p id="designError" className="warning" role="status">
          {design.error}<br />Statuses that come from this file are blank. Fix the file, then return to this browser tab to load it again.
        </p>
      )}
      {slicesNote && <p id="slicesError" className="warning" role="status">{slicesNote}<br />Some built stories may show as Planned.</p>}
      <StoriesTable
        rows={rows} statuses={statuses} tickable={tickable} problems={problems} checked={checked} shownChecked={shownChecked} sort={sort} widthOf={widthOf}
        wrapRef={wrap} tableRef={table} selectAllRef={selectAll}
        onSort={toggleSort} onResize={resize} onCommitWidths={commitAll} onFit={fit}
        onCheckAll={onCheckAll} onTick={tick} onOpen={onOpen}
      />
      {rows.length === 0 && (narrowed && allRows.length
        ? <EmptyState title="No story matches" help="Change the search or the filters to see more stories." action={{ id: 'clearSearchBtn', label: 'Clear filters', onClick: clearSearch }} />
        : <EmptyState title="No stories yet" help="Add a story in the Editor tab, or propose some with the story skills." />)}
      <datalist id="bulkEpicList">{distinct(stories, 'epic').map((v) => <option key={v} value={v} />)}</datalist>
      <datalist id="bulkFeatureList">{distinct(stories, 'feature').map((v) => <option key={v} value={v} />)}</datalist>
    </section>
  );
}
