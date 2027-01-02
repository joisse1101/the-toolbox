# UC-streaks - See habit streaks

| Field | Value |
|---|---|
| Slice | streaks |
| Scope | Feature "Streaks" of the Epic "Habit tracking" |
| Primary actor | Person |
| Maturity | implemented app, streaks planned |

Depends on: none

**Stories**

<!-- stories:start -->
- H1-HT-0001 See the current streak
- H1-HT-0002 See the best streak
<!-- stories:end -->

## Description

The habit list shows, under each Habit's name, its current Streak and its Best streak. Both are worked out on each draw of the list from the check-off days already stored in the browser.

## Preconditions

- The app is open in a browser.
- The habit list and each Habit's check-off days are read from browser local storage. An empty list is valid.

## Main flow

1. The Person opens the habit list.
2. The app loads the stored habits.
3. For each Habit the app counts the current Streak and the Best streak.
4. The list shows both numbers on one line under the Habit's name.
5. The Person checks a Habit off, or clears the check. The app saves and redraws the list with new numbers.

## Alternative and exception flows

- When today is not checked off, the current Streak counts back from yesterday.
- A Habit with no check-off shows a Streak of 0 days and a Best streak of 0 days.
- A count of one reads "1 day".
- Neither story has a failure criterion, so there is no failure path.

## Postconditions

- Each Habit in the list shows its current Streak and its Best streak.
- The stored data has the same shape as before.

## Acceptance criteria

| AC id | Story | Path | Flow | Given / when / then | Steps |
|---|---|---|---|---|---|
| AC-streaks-current | See the current streak | main | view-habit-list | Given a habit checked off on each of the last 3 days, when I open the habit list, then it shows a streak of 3. | 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.2', 2.4, 2.5, 3.1, 3.2, 3.3, 3.4 |
| AC-streaks-best | See the best streak | main | view-habit-list | Given a habit whose longest run was 5 days and whose current streak is 2, when I open the habit list, then it shows a best streak of 5. | 1.1, 2.1, 2.3, 2.4, 2.5 |

## Class diagram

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

## Data model

None - the app keeps its data in browser local storage, and the stored data does not change.

## Sequence diagrams

### Sequence: view-habit-list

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

## Design decisions

| D id | Decision | Alternatives | Why | Source | Steps |
|---|---|---|---|---|---|
| D1 | The current Streak counts back from today, and from yesterday when today is not checked off. An unchecked Habit with a Streak needs no screen of its own. | Count from today only | An open day does not break a Streak | user-confirmed | 2.2, 2.2' |
| D2 | The Best streak is the longest run of days in a row in the Habit's whole history. | A limited time window | It is the longest run the Habit has had | user-confirmed | 2.3 |
| D3 | A Habit with no check-off shows 0 and 0, as "0 days". | Hide the line | No artboard is needed for this state | user-confirmed | 2.4, 2.5 |
| D4 | A count of one reads "1 day". | "1 days" | Correct wording; no artboard is needed | user-confirmed | 2.5 |
| D5 | "Today" is the UTC day from `storage.ts::today`. Near midnight it can differ from the Person's local day. | The local day | It matches the stored check-off days | user-confirmed | 2.1, 2.2, 2.2' |
| D6 | The calculation is a new pure function `streaks(checks, day)` in `app/src/streak.ts`, tested in `app/src/streak.test.ts`. | Put it in `storage.ts` | It stays apart from storage | user-confirmed | 2.1, 2.4 |
| D7 | Nothing new is stored. Both numbers are worked out from the stored check-off days. | Store the counts | No change of stored data is wanted | user-confirmed | 1.5, 2.1 |
| D8 | One line under the name: "Streak: N days" in dark text, then "· Best streak: M days" in muted text (`text-slate-500`), the same at desktop and mobile. | Best streak on its own line | Artboards habits-pages#artboard-streaks-list-default-desktop, habits-pages#artboard-streaks-list-best-mobile | user-confirmed | 2.5 |
| D9 | The line is 14px text (`text-sm`) with a 4px gap (`gap-1`) and 21px left padding, directly under the label. | Align with the checkbox | It lines up with the name, as in habits-pages#artboard-streaks-list-best-desktop | user-confirmed | 2.5 |
| D10 | In `main.ts`: Start becomes `bg-emerald-700`; Add and Pause become `bg-slate-300` without `text-white`; the "New habit" input gets `placeholder:text-slate-500`. Reset does not change. | Keep the current classes | The page matches habits-pages#artboard-streaks-list-default-desktop | user-confirmed | 2.5 |
| D11 | A day is held at most once in a Habit's checks. | Allow repeats | `toggleCheck` adds a day or removes it | repo | 3.2 |
| D12 | Habit names stay unescaped in `innerHTML` and stored checks stay unvalidated in this slice. | Fix both here | Left out of this slice | user-confirmed | 2.5 |

## Interface contracts

| Flow | Method and path or message | Request | Success response | Steps |
|---|---|---|---|---|
| view-habit-list | `streaks(checks, day)` (a function call; the app has no server) | `checks`: days as YYYY-MM-DD in any order; `day`: today as YYYY-MM-DD | `{ current: number, best: number }` | 2.1, 2.4 |

## Failure responses

None - neither story has a failure criterion.

## Non-functional and security rules

| Rule | Source | Steps |
|---|---|---|
| The day is the UTC day, so near midnight it can differ from the Person's local day. | D5 | 2.1 |
| The stored data keeps its shape. | D7 | 1.5, 3.3 |

## Open questions

| Item | Blocking |
|---|---|
| None | no |

## Changes to existing specs

| Change | Wiki page | What changes | Reason |
|---|---|---|---|
| added | Streaks.md | A page on the current Streak and the Best streak, with the UTC-day limit | Both stories add the behaviour |
| modified | Future-Releases.md | Streaks is removed from Ideas; archiving the slice adds it to Released | The feature is built by this slice |
| modified | Home.md | Links the new Streaks page | Every page is linked from Home |
| modified | _Sidebar.md | Links the new Streaks page | Every page is listed in the sidebar |

## Implementation overview

- Add `app/src/streak.ts` with `streaks(checks, day)` and its tests in `app/src/streak.test.ts`.
- In `app/src/main.ts`, call it for each Habit inside `render` with the same `day` the checkbox uses, and add the streak line to the list item.
- In the same `render`, change the button and placeholder classes (D10).
- `app/src/storage.ts` does not change, and there is no database step.

## Traceability

| Step | What | Code |
|---|---|---|
| 1.1 | The page draws the list on load | `app/src/main.ts::render` |
| 1.2 to 1.5 | The stored state is read | `app/src/storage.ts::loadState` |
| 2.1 | `render` takes today and calls the planned streak function | `app/src/storage.ts::today` |
| 2.2 to 2.4 | The planned streak function, called from `render` | `app/src/main.ts::render` |
| 2.5 | The list item shows the streak line | `app/src/main.ts::render` |
| 3.1 | The checkbox change handler | `app/src/main.ts::render` |
| 3.2 | The check is toggled | `app/src/storage.ts::toggleCheck` |
| 3.3 | The state is saved | `app/src/storage.ts::saveState` |
| 3.4 | The list is drawn again | `app/src/main.ts::render` |
