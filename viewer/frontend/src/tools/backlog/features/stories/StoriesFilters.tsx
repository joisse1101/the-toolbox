import type { Filter, FilterKey } from './story-table.ts';
import type { StoryStatus } from './story-status.ts';
import StatusFilter from './StatusFilter.tsx';

// The search box, the Epic / Feature / Status filters and the clear button.
export default function StoriesFilters({ query, filter, options, filtering, designReadable, onQuery, onFilter, onStatus, onClear }: {
  query: string; filter: Filter; options: Record<FilterKey, string[]>; filtering: boolean; designReadable: boolean;
  onQuery: (query: string) => void; onFilter: (key: FilterKey, value: string) => void; onStatus: (status: StoryStatus[]) => void;
  onClear: () => void;
}) {
  return (
    <div className="row stories-search">
      <div className="grow">
        <input id="storiesSearch" type="text" autoComplete="off" value={query} placeholder="Search any word in any field of a story" onChange={(e) => onQuery(e.target.value)} />
      </div>
      {([['epic', 'Epic'], ['feature', 'Feature']] as const).map(([key, label]) => (
        <div key={key}>
          <label htmlFor={`filter-${key}`}>{label}</label>
          <select id={`filter-${key}`} value={filter[key]} onChange={(e) => onFilter(key, e.target.value)}>
            <option value="">All</option>
            {options[key].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
      ))}
      <StatusFilter ticked={filter.status} designReadable={designReadable} onChange={onStatus} />
      <button type="button" id="clearFiltersBtn" aria-label="Clear filters" title="Clear filters" disabled={!filtering} onClick={onClear}>X</button>
    </div>
  );
}
