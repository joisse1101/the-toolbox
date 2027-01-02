Run kind: full
Date: 2027-01-02
Tested commit: 1b1abad75f9c31d2b19ed7242f920cce2b20dad4
Validated: yes (a slice is validated only when its latest full run has every claim met; a partial run, a not met or a could not test claim never makes it validated)

8 met, 0 not met, 0 could not test. Pictures are in `.plans/habits/slices/streaks/designs/habits-pages/`.

| Claim | Source | Verdict | Evidence |
|---|---|---|---|
| C1 | T-streaks-count-current (AC-streaks-current) | met | `app/src/streak.test.ts` lines 8-28 assert each case; `npm test` exit 0, 10 passed. The UTC day was confirmed by reading `storage.ts:42` and `main.ts:29`, not by a test. |
| C2 | T-streaks-show-current (AC-streaks-current) | met | Page text "Streak: 3 days", 2 after clearing, 3 after ticking, "1 day", "0 days"; 14px dark text, aligned with the name, one line at 1440 and 390; stored fields unchanged. Pictures `streaks-list-default-desktop.png`, `streaks-list-default-mobile.png`. |
| C3 | T-streaks-count-best (AC-streaks-best) | met | `streak.test.ts` lines 36-44 assert current 2 and best 5 in both orders, and current 0 and best 1; `npm test` exit 0. |
| C4 | T-streaks-show-best (AC-streaks-best) | met | Page text "Streak: 2 days · Best streak: 5 days" on one line at 1440 and 390, best part slate-500; today only reads "Best streak: 1 day". Pictures `streaks-list-best-desktop.png`, `streaks-list-best-mobile.png`. |
| C5 | T-streaks-match-styles (AC-streaks-current) | met | Start emerald-700 with white text; Add, Pause, Reset slate-300 with dark text; placeholder slate-500; all four buttons work (Start showed "24:58", Reset "25:00", Add created a habit). Pictures `streaks-list-default-desktop.png`, `streaks-list-default-mobile.png`. |
| C6 | T-streaks-test (AC-streaks-current, AC-streaks-best) | met | `npm test` exit 0 (10 passed); `npm run build` exit 0; `python scripts/check_docs.py` exit 0 ("docs check passed"). |
| C7 | H1-HT-0001 AC1 | met | With 3 days in a row checked, page text "Streak: 3 days" at 1440 and 390. Pictures `streaks-list-default-desktop.png`, `streaks-list-default-mobile.png`. |
| C8 | H1-HT-0002 AC1 | met | With a longest run of 5 and a current streak of 2, page text "Streak: 2 days · Best streak: 5 days" at both widths. Pictures `streaks-list-best-desktop.png`, `streaks-list-best-mobile.png`. |
