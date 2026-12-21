import { useEffect } from 'react';
import type { ChangeEvent } from 'react';
import type { Story } from '#shared/types.ts';
import type { ReviewUnit } from '#shared/review/review.ts';
import type { OtherBacklogsIndex } from '#shared/backlog/other-backlogs.ts';
import type { Edit, ListFields, SetField, SetStoryPart, StoryPart } from './formTypes.ts';
import { storyIssues } from '#shared/backlog/model.ts';
import { issueClass } from '../issues.ts';
import SuggestionList from '../Suggestions.tsx';
import { onNavKeyDown } from './storyFormNav.ts';
import { fieldCues } from './fieldCues.ts';
import StoryHeader from './StoryHeader.tsx';
import { WhereItFitsSection, UserStorySection } from './StoryFitSections.tsx';
import EstimateSection from './EstimateSection.tsx';
import CriteriaSection from './CriteriaSection.tsx';
import DependenciesSection from './DependenciesSection.tsx';
import ClarificationsSection from './ClarificationsSection.tsx';

const $ = (id: string) => document.getElementById(id);

const distinct = (values: string[]) => [...new Set(values.map((v) => v.trim()).filter(Boolean))];

// `focusRequest` = { id } or null: focus the element with that id (default: Epic) once rendered, then call onFocused.
// `suggestions`: the open review units for this story ({ key, group, rows }); see review.ts. Ungrouped ones sit next to
// their field, split groups in their own section.
// The proposed tab passes no suggestions, so it needs no suggestion handlers.
const noop = () => {};

export default function StoryForm({ story: s, stories, problems, others, suggestions = [], backlogs, focusRequest, onFocused, onEdit, onCommitEpic, onOpen, onApplySuggestion = noop, onDismissSuggestion = noop, onMoveToProposed, onDelete, onBench, onNoDesign }: {
  story: Story;
  stories: Story[];
  problems: Map<number, string[]>;
  others: OtherBacklogsIndex;
  suggestions?: ReviewUnit[];
  backlogs?: readonly string[]; // the data folder's backlog names, for the review's move suggestions
  focusRequest: { id: string | undefined } | null;
  onFocused: () => void;
  onEdit: (id: number, change: (draft: Story) => void) => void;
  onCommitEpic: (id: number) => void;
  onOpen: (id: number) => void;
  onApplySuggestion?: (unit: ReviewUnit) => void;
  onDismissSuggestion?: (unit: ReviewUnit) => void;
  onMoveToProposed?: (story: Story) => void;
  onDelete?: () => void;
  onBench?: (id: number, on: boolean) => void;
  onNoDesign?: (id: number, on: boolean) => void;
}) {
  useEffect(() => {
    if (!focusRequest) return;
    ($(focusRequest.id ?? 'epic') ?? $('epic'))?.focus();
    onFocused();
  }, [focusRequest, onFocused]);

  const frozen = !!s.frozen; // every field is read-only; the reducer refuses an edit too
  const edit: Edit = (change) => onEdit(s.id, change);
  const setField: SetField = (key) => (e) => {
    const value = e.target.value;
    edit((d) => { d[key] = value; });
  };
  // Editing any of As / I want / So that replaces the original cell text.
  const setStoryPart: SetStoryPart = (key: StoryPart) => (e) => {
    const value = e.target.value;
    edit((d) => { d[key] = value; d.rawUserStory = null; });
  };

  const { errors, warnings } = storyIssues(s, problems.get(s.id));

  // The Epic is committed (and the ID follows it) when the field is left, or a suggestion is picked.
  const onEpicInput = (e: ChangeEvent<HTMLInputElement>) => {
    setField('epic')(e);
    if ((e.nativeEvent as InputEvent).inputType === 'insertReplacementText') onCommitEpic(s.id);
  };
  // A benched story is parked, so it shows no red or yellow highlights.
  const cls = s.benched ? '' : issueClass(errors, warnings);
  // A missing field gets a red (required) or yellow (optional) border instead of a banner.
  const cues = fieldCues(s);
  const forField = (...fields: string[]) => suggestions.filter((u) => !u.group && fields.includes(u.rows[0]!.field));
  const groups = suggestions.filter((u) => u.group);
  const wholeStory = forField('Backlog', 'Story'); // a move or a delete: the story as a whole, not one of its fields
  const listOf = (units: ReviewUnit[]) => (
    <SuggestionList units={units} stories={stories} backlogs={backlogs} onApply={onApplySuggestion} onDismiss={onDismissSuggestion} />
  );
  const list: ListFields = (...fields) => listOf(forField(...fields));

  // Suggestions come from the open backlog: Feature is narrowed by Epic. Title has none.
  const sameEpic = stories.filter((o) => o.epic === s.epic);

  return (
    <section
      id="storyForm"
      className={`card story-form${cls === 'incomplete' ? ' incomplete' : ''}${cls === 'warn' ? ' warn' : ''}${frozen ? ' frozen' : ''}`}
      onKeyDown={(e) => onNavKeyDown(e, s)}
    >
      <StoryHeader story={s} cls={cls} frozen={frozen} onBench={onBench} onNoDesign={onNoDesign} onMoveToProposed={onMoveToProposed} onDelete={onDelete} />

      {wholeStory.length > 0 && (
        <fieldset>
          <legend>Move or delete</legend>
          {listOf(wholeStory)}
        </fieldset>
      )}

      <WhereItFitsSection story={s} frozen={frozen} cues={cues} list={list} setField={setField} onEpicInput={onEpicInput} onCommitEpic={onCommitEpic} />

      <UserStorySection story={s} frozen={frozen} cues={cues} list={list} setStoryPart={setStoryPart} />

      <EstimateSection story={s} frozen={frozen} cues={cues} list={list} edit={edit} />

      <CriteriaSection story={s} frozen={frozen} cues={cues} edit={edit} units={forField('User Acceptance Criteria')} listOf={listOf} />

      <DependenciesSection story={s} stories={stories} others={others} frozen={frozen} edit={edit} list={list} onOpen={onOpen} />

      <fieldset>
        <legend>Notes</legend>
        <label htmlFor="notes" className="sr-only">Notes</label>
        <textarea id="notes" rows={3} readOnly={frozen} value={s.notes} onChange={setField('notes')} />
        {list('Notes')}
      </fieldset>

      <ClarificationsSection story={s} frozen={frozen} edit={edit} list={list} />

      {groups.length > 0 && (
        <fieldset>
          <legend>Suggested split</legend>
          <SuggestionList units={groups} stories={stories} backlogs={backlogs} onApply={onApplySuggestion} onDismiss={onDismissSuggestion} />
        </fieldset>
      )}

      <datalist id="epicList">{distinct(stories.map((o) => o.epic)).map((v) => <option key={v} value={v} />)}</datalist>
      <datalist id="featureList">{distinct(sameEpic.map((o) => o.feature)).map((v) => <option key={v} value={v} />)}</datalist>
    </section>
  );
}
