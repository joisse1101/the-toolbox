# Tasks

## view-habit-list

- [x] T-streaks-count-current Count the current streak in `app/src/streak.ts`
  Satisfies: AC-streaks-current (steps 2.1, 2.2, 2.2', 2.4)
  Design: habits-pages#artboard-streaks-list-default-desktop, habits-pages#artboard-streaks-list-default-mobile
  Verify: In `app/src/streak.test.ts` call `streaks(checks, '2026-03-10')`. Days 08, 09, 10 of March give current 3. Days 07, 08, 09 (today open) also give 3. Day 08 alone gives 0, and no days give current 0 and best 0. Unsorted days give the same result, and a run over a month end (`2026-02-28`, `2026-03-01`, day `2026-03-01`) gives 2. The day passed in is the UTC day, as `today()` returns it.
  result: npm test -> 7 passed

- [x] T-streaks-show-current Show the current streak under each habit name
  Satisfies: AC-streaks-current (steps 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.5, 3.1, 3.2, 3.3, 3.4)
  Design: habits-pages#artboard-streaks-list-default-desktop, habits-pages#artboard-streaks-list-default-mobile
  Verify: Run `npm run dev` from `app/`. In the browser's developer tools set local storage key `habit-focus-tracker` to `{"habits":[{"id":"mock1","name":"Read 20 pages","checks":[...]}],"category":"coding"}` with today, yesterday and the day before as UTC dates, then reload. Under the name, indented to line up with it, "Streak: 3 days" shows in dark 14px text. Clear the checkbox and it reads "Streak: 2 days"; tick it and it reads 3 again, and the stored value keeps the same fields. With only today it reads "Streak: 1 day", and with no days "Streak: 0 days". The line stays on one line at 1440 and 390 pixels wide.
  result: playwright-cli run-code at 1440 and 390 -> 3, cleared 2, ticked 3, 1 day, 0 days; one 14px line aligned with the name; stored fields unchanged

- [x] T-streaks-count-best Count the best streak in `app/src/streak.ts`
  Satisfies: AC-streaks-best (steps 2.1, 2.3, 2.4)
  Design: habits-pages#artboard-streaks-list-best-desktop, habits-pages#artboard-streaks-list-best-mobile
  Verify: In `app/src/streak.test.ts` call `streaks` with day `2026-03-10` and checks of March 01 to 05 plus 09 and 10. It returns current 2 and best 5, also when the checks are out of order. A single old day gives current 0 and best 1.
  result: npm test -> 10 passed

- [x] T-streaks-show-best Show the best streak after the current one
  Satisfies: AC-streaks-best (steps 1.1, 2.5)
  Design: habits-pages#artboard-streaks-list-best-desktop, habits-pages#artboard-streaks-list-best-mobile
  Verify: Store a habit as for the current streak, with checks on today, yesterday and the five days from ten to six days ago (UTC), then reload. The line reads "Streak: 2 days · Best streak: 5 days", with "· Best streak: 5 days" in muted slate-500 text, on one line at 1440 and 390 pixels wide. A habit whose only check is today reads "· Best streak: 1 day".
  result: playwright-cli run-code at 1440 and 390 -> "Streak: 2 days · Best streak: 5 days" on one line, best part slate-500; today only -> best 1 day; npm run build -> passed

- [x] T-streaks-match-styles Match the button and placeholder colours to the artboards
  Satisfies: AC-streaks-current (steps 2.5)
  Design: habits-pages#artboard-streaks-list-default-desktop, habits-pages#artboard-streaks-list-default-mobile
  Verify: Open the habit list. Start is emerald-700 with white text. Add, Pause and Reset are slate-300 with dark text. The empty "New habit" input shows its placeholder in slate-500. Start, Pause, Reset and Add still work.
  result: playwright-cli run-code -> colours as specified; Start, Pause, Reset and Add work

- [x] T-streaks-test Run the tests and the checks of the whole slice and fix what fails
  Satisfies: AC-streaks-current, AC-streaks-best (steps 2.1, 2.2, 2.3, 2.5)
  Design: habits-pages#artboard-streaks-list-default-desktop, habits-pages#artboard-streaks-list-best-desktop
  Verify: From `app/`, `npm test` and `npm run build` exit 0, which shows that the storage and streak tests pass (3 in a row gives 3, a longest run of 5 with current 2 gives best 5) and the types check. From the project folder, `python scripts/check_docs.py` exits 0.
  result: npm test -> exit code 0 (10 passed); npm run build -> exit code 0; python scripts/check_docs.py -> exit code 0
