# Streaks

The habit list shows two counts under each habit's name: `Streak: N days · Best streak: M days`. Both are worked out from the stored check-off days each time the list is drawn (`app/src/streak.ts`), so nothing new is stored.

## Current streak

The current streak is the number of days in a row the habit was checked off, counting back from today. An open day does not break it: when today is not checked off, the count starts from yesterday.

## Best streak

The best streak is the longest run of days in a row in the habit's whole history.

## Days are UTC days

A day is the UTC day, the same one the check-off stores. Near midnight it can differ from your local day.

## Function

The counting is the function `streaks(checks, day)`, which returns `{ current, best }`. `checks` are a [habit](Glossary.md#habit)'s check-off days as `YYYY-MM-DD` in any order, and `day` is today in the same form.

## Current design

<!-- Current design: edit this section for any change to the design. Keep each row's key at the start of its Source cell, and never delete a row: rewrite it as "Superseded by ...". The archive blocks below are history; only /jois-code:archive writes them. -->

| Decision | Why | Source |
|---|---|---|
| The current Streak counts back from today, and from yesterday when today is not checked off. An unchecked Habit with a Streak needs no screen of its own. | An open day does not break a Streak | habits/streaks D1 |
| The Best streak is the longest run of days in a row in the Habit's whole history. | It is the longest run the Habit has had | habits/streaks D2 |
| A Habit with no check-off shows 0 and 0, as "0 days". | No artboard is needed for this state | habits/streaks D3 |
| A count of one reads "1 day". | Correct wording; no artboard is needed | habits/streaks D4 |
| "Today" is the UTC day from `storage.ts::today`. Near midnight it can differ from the Person's local day. | It matches the stored check-off days | habits/streaks D5 |
| The calculation is a new pure function `streaks(checks, day)` in `app/src/streak.ts`, tested in `app/src/streak.test.ts`. | It stays apart from storage | habits/streaks D6 |
| Nothing new is stored. Both numbers are worked out from the stored check-off days. | No change of stored data is wanted | habits/streaks D7 |
| One line under the name: "Streak: N days" in dark text, then "· Best streak: M days" in muted text (`text-slate-500`), the same at desktop and mobile. | Artboards habits-pages#artboard-streaks-list-default-desktop, habits-pages#artboard-streaks-list-best-mobile | habits/streaks D8 |
| The line is 14px text (`text-sm`) with a 4px gap (`gap-1`) and 21px left padding, directly under the label. | It lines up with the name, as in habits-pages#artboard-streaks-list-best-desktop | habits/streaks D9 |
| In `main.ts`: Start becomes `bg-emerald-700`; Add and Pause become `bg-slate-300` without `text-white`; the "New habit" input gets `placeholder:text-slate-500`. Reset does not change. | The page matches habits-pages#artboard-streaks-list-default-desktop | habits/streaks D10 |
| A day is held at most once in a Habit's checks. | `toggleCheck` adds a day or removes it | habits/streaks D11 |
| Habit names stay unescaped in `innerHTML` and stored checks stay unvalidated in this slice. | Left out of this slice | habits/streaks D12 |

<!-- archive:habits/streaks:start -->
## Feature "Streaks" of the Epic "Habit tracking"

### Behaviour

#### See the current streak

| Situation | Result | AC id |
|---|---|---|
| A habit was checked off on each of the last 3 days, and the habit list is opened | It shows a [streak](Glossary.md#streak) of 3 | AC-streaks-current |
| Today is not checked off | The current streak counts back from yesterday | none |
| A habit has no check-off | Both counts read "0 days" | none |
| A count is one | It reads "1 day" | none |
| It is near midnight | The day counted is the UTC day, which can differ from the local day | none |
| The list is drawn | Nothing new is stored | none |

#### See the best streak

| Situation | Result | AC id |
|---|---|---|
| A habit's longest run was 5 days and its current streak is 2, and the habit list is opened | It shows a [best streak](Glossary.md#best-streak) of 5 | AC-streaks-best |

### How it fits together

```mermaid
classDiagram
    class HabitList {
        <<boundary>>
        render()
    }
    class StreakCalculator {
        <<service>>
        streaks(checks, day) Streak
    }
    class HabitStore {
        <<repository>>
        loadState(store) State
        saveState(store, state)
        toggleCheck(state, habitId, day) State
    }
    class LocalStorage {
        <<infra>>
        getItem(key)
        setItem(key, value)
    }
    namespace HabitAggregate {
        class Habit {
            <<root entity>>
            id
            name
            checks
        }
    }
    note for Habit "Rule: a day is checked off at most once for a Habit"
    class Streak {
        <<value object>>
        current
    }
    class BestStreak {
        <<value object>>
        days
    }
    Streak *-- BestStreak
    HabitList ..> HabitStore
    HabitList ..> StreakCalculator
    HabitList ..> Habit
    StreakCalculator ..> Streak
    HabitStore ..> Habit
    HabitStore ..> LocalStorage
```

#### view-habit-list

```mermaid
%%{init: {'themeVariables': {'signalTextColor':'#1f2328','labelTextColor':'#1f2328','loopTextColor':'#1f2328','signalColor':'#444','labelBoxBkgColor':'#dde3ea','labelBoxBorderColor':'#444'}}}%%
sequenceDiagram
    actor Person
    participant List as «boundary»<br/>HabitList (main.ts render)
    participant Calc as «service»<br/>StreakCalculator (streak.ts)
    participant Repo as «repository»<br/>HabitStore (storage.ts)
    participant Disk as «infra»<br/>LocalStorage

    rect rgb(235, 242, 250)
    Note over Person,Disk: Phase 1 - Load
    Person->>List: 1.1 open the habit list
    List->>Repo: 1.2 loadState(localStorage)
    Repo->>Disk: 1.3 getItem("habit-focus-tracker")
    Disk-->>Repo: 1.4 stored JSON or nothing
    Repo-->>List: 1.5 State with habits and their checks
    end

    rect rgb(235, 242, 250)
    Note over Person,Calc: Phase 2 - Count and show
    loop each Habit
        List->>Calc: 2.1 streaks(checks, today())
        alt today is in checks
            Calc->>Calc: 2.2 count days in a row back from today
        else today is not in checks
            Calc->>Calc: 2.2' count days in a row back from yesterday
        end
        Calc->>Calc: 2.3 take the longest run of days in a row in all checks
        Calc-->>List: 2.4 current and best
    end
    List-->>Person: 2.5 show "Streak: N days · Best streak: M days" under each name
    end

    rect rgb(235, 242, 250)
    Note over Person,Disk: Phase 3 - Check off
    Person->>List: 3.1 tick or clear a habit's checkbox
    List->>Repo: 3.2 toggleCheck then saveState
    Repo->>Disk: 3.3 setItem("habit-focus-tracker", JSON)
    List-->>Person: 3.4 redraw the list, repeating 2.1 to 2.5
    end
```

### Decisions

| Decision | Why | Who chose |
|---|---|---|
| The current Streak counts back from today, and from yesterday when today is not checked off. An unchecked Habit with a Streak needs no screen of its own. | An open day does not break a Streak | user-confirmed |
| The Best streak is the longest run of days in a row in the Habit's whole history. | It is the longest run the Habit has had | user-confirmed |
| A Habit with no check-off shows 0 and 0, as "0 days". | No artboard is needed for this state | user-confirmed |
| A count of one reads "1 day". | Correct wording; no artboard is needed | user-confirmed |
| "Today" is the UTC day from `storage.ts::today`. Near midnight it can differ from the Person's local day. | It matches the stored check-off days | user-confirmed |
| The calculation is a new pure function `streaks(checks, day)` in `app/src/streak.ts`, tested in `app/src/streak.test.ts`. | It stays apart from storage | user-confirmed |
| Nothing new is stored. Both numbers are worked out from the stored check-off days. | No change of stored data is wanted | user-confirmed |
| One line under the name: "Streak: N days" in dark text, then "· Best streak: M days" in muted text (`text-slate-500`), the same at desktop and mobile. | Artboards habits-pages#artboard-streaks-list-default-desktop, habits-pages#artboard-streaks-list-best-mobile | user-confirmed |
| The line is 14px text (`text-sm`) with a 4px gap (`gap-1`) and 21px left padding, directly under the label. | It lines up with the name, as in habits-pages#artboard-streaks-list-best-desktop | user-confirmed |
| In `main.ts`: Start becomes `bg-emerald-700`; Add and Pause become `bg-slate-300` without `text-white`; the "New habit" input gets `placeholder:text-slate-500`. Reset does not change. | The page matches habits-pages#artboard-streaks-list-default-desktop | user-confirmed |
| A day is held at most once in a Habit's checks. | `toggleCheck` adds a day or removes it | repo |
| Habit names stay unescaped in `innerHTML` and stored checks stay unvalidated in this slice. | Left out of this slice | user-confirmed |
<!-- archive:habits/streaks:end -->

## Sources

| Slice | Scope | Date | Review | Stories | Commit |
|---|---|---|---|---|---|
| habits/streaks | Feature "Streaks" of the Epic "Habit tracking" | 2027-01-02 | review: run | See the current streak (afb3d4cdba1b); See the best streak (3cbcd75e0d93) | 1b1abad75f9c31d2b19ed7242f920cce2b20dad4 |
