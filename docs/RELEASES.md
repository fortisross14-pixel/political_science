# Release plan (from the developer audit of 13 December 2026)

The audit (`fc1d1de`) found a strong game that needs **integration, feedback, pacing and
polish** more than new dials. Its findings are grouped here into five releases. Each one is
playable on its own and goes to `main` (and GitHub Pages) when it is done.

Status words: **Done** = built and tested in this repo. **Partly** = a first slice is built;
the rest is listed. **Open** = not started. **Needs people** = cannot be done by code alone
(playtests with real players, commissioned art or music).

| Release | Theme | Audit items | Status |
|---|---|---|---|
| **R1 · 0.7 "Solid ground"** | Nothing lost, nothing doubled | Q01 Q02 Q03 Q04 Q05 Q06 | See below |
| **R2 · 0.8 "The briefing"** | Always know what to do next | F01 B03 V02 F02 (first slice) | See below |
| **R3 · 0.9 "Rivals and promises"** | Choices that come back | D03 D04 F03 B01 B02 | See below |
| **R4 · 1.0 "A career that remembers"** | The past follows you up | D01 F04 D02 D06 F02 (mandates) | See below |
| **R5 · 1.1 "Premium pass"** | Look and sound like a finished game | V01 V03 D05, full quality gate, B01 human calibration | See below |

---

## R1 · 0.7 "Solid ground" (audit M0)

Goal: a career can never be silently lost, an action never applies twice, and the rules hold
whatever the clock speed.

| ID | What | Exit check |
|---|---|---|
| Q01 | Saves report success or failure; a save is read back before an old copy is removed; the previous good save is kept as a backup; broken or newer-version files are kept, not wiped; export and import of a career file; a visible "Saved" / "Not saved" mark | Tests with a full or blocked storage, a damaged file, a file from a newer version, a failed migration, backup recovery, three slots kept apart |
| Q02 | Live play saves a checkpoint every few seconds and when the tab is hidden or closed; every change carries a revision, and a change made from an out-of-date screen is refused instead of overwriting the clock; the clock loop checks for a blocking decision every day | Tests: step-by-step equals Continue for the same seed; stale change refused |
| Q03 | Fiscal emergencies: one explicit path for an executive, one for a legislator, neither hidden behind the staff check | Test: a legislator's deficit on a staff-stop day still resolves, exactly once |
| Q04 | One accessible dialog: focus kept inside, returned on close, Escape only where the choice is optional; number-key tab shortcuts off while a dialog is open; the side rail shows numbers that fit the office (state and nation, not home prices) | Keyboard checks in the browser smoke run |
| Q05 | Content checks (every event follow-up, lever option, district, action and place reference resolves); regression tests for every confirmed defect; a browser smoke test (Playwright) | `npm test`, `npm run e2e` |
| Q06 | Measured, not guessed: day tick time, 400-day Continue, save size and save/load time for a long career, written down | Numbers recorded in this file |

## R2 · 0.8 "The briefing" (audit M1)

Goal: a new player knows what to do in under 15 seconds, and routine work can be batched.

| ID | What |
|---|---|
| F01 | A **Briefing** tab becomes the landing page: the top three priorities with the reason and the deadline, decisions waiting (requests, deals, votes), works under way with their next milestone, and progress to the next election. The Inbox stays as the archive |
| F01 | Continue modes: until something needs you (as today), to the end of the week, to the next vote |
| B03 | A skippable five-step first-session guide (read the briefing, book an activity, open an area and pick an option, see what changed, continue), which can be reopened |
| V02 | Messages link to where they happened (an area, a vote, the calendar); a disabled button says why |
| F02 | Chief of staff, first slice: fill the rest of the week with a template (campaign week, district week, rest), clear everything optional; same costs and rules as booking by hand |

## R3 · 0.9 "Rivals and promises" (audit M2)

| ID | What |
|---|---|
| D03 | Opponents get an archetype (activist, centrist, machine, outsider, self-funder, technocrat) with their own issue, budget habits and a memory of who attacked them; in three-way races they pick targets by threat |
| D04 | "Why?" on approval: the top drivers up and down, in plain words. **Pledges**: choose up to three promises for the term with a baseline and a target; kept or broken, voters remember |
| F03 | Multi-stage story arcs triggered by the state of the place (first ones: budget shortfall, transit overrun, corruption probe, labor dispute) with named people and lasting outcomes |
| B01 | Difficulty: Relaxed, Standard, Expert, chosen at the start, with the rules shown openly (forecast noise, opponent skill, event severity, money margins). Never a hidden thumb on the result |
| B02 | Exploit bots in the test suite: repeated cheap actions, flip-flopping, decree cycling, hire/fire cycling, money hoarding before a promotion |

## R4 · 1.0 "A career that remembers" (audit M3)

| ID | What |
|---|---|
| D01 | A compact career record carried from office to office: places governed, works finished, laws passed, promises, allies and enemies, scandals; former places checked in on each quarter |
| F04 | A career timeline; after an ordinary defeat a comeback chapter (party role, a local race) instead of the end |
| D02 | Bills with up to four clauses, amendments and a whip count, over the existing dials; one-dial bills stay |
| D06 | Office-specific first-month missions (council casework, mayor's capital plan, governor's grants and emergencies, president's cabinet agenda) |
| F02 | Staff mandates: recommend, draft for approval, or act within a cost cap; never signs, goes to war or spends big without you |

## R5 · 1.1 "Premium pass" (audit M4)

| ID | What |
|---|---|
| V03 | Separate music / ambience / interface / effects volumes; a quiet generated music bed per mood (office, campaign, election night, crisis); recorded sounds later (**needs people** for licensed or commissioned music) |
| V01 | Icon set, portraits for recurring characters, office backgrounds, an election map (**needs people** for final art; placeholders in code first) |
| D05 | Overlapping voter cohorts under the six headline groups, only if profiling and playtests say it is worth it |
| B01 | Calibrate Standard against 8–12 real first-time players (**needs people**) |
| — | Full quality gate: browser tests at 1280×720 and 1440×900, 100+ seeds per scenario, long-career stress |

---

## Progress log

Filled in as each release lands.

### R1 · 0.7 "Solid ground" — done

| ID | Built | Proof |
|---|---|---|
| Q01 | `src/storage/save.ts` rewritten: every save returns ok/failed with a reason (full, blocked, did not read back); the save before the latest is kept as `.bak` and opened automatically if the latest is damaged; a career from a newer version is refused and left untouched; a shape check (place, district, office, date) runs before any career is played; the old single save is removed only after its slot reads back; download a career as a file and load one into an empty slot. Home screen: damaged or newer files offer "Open the save before it", "Download the file" and "Delete". In game: "Saved 11:04 / Download", or a red "Not saved" box with "Download a copy" | `src/storage/save.test.ts` (12 tests: full storage, blocked storage, storage that does not read back, backup recovery, newer version, bad place/date/office/district, every start passes the checks, slot isolation, export/import, old-save adoption under a full storage, damaged old save) |
| Q02 | The running clock saves a checkpoint every 5 s of real time and when the tab is hidden or closed; every committed state is numbered (`rev`) and a change made from a screen drawn before the clock moved on is refused with a note instead of undoing days; Continue's loop stops on a blocking decision even without a reason | `stability.test.ts`: day-by-day stepping and Continue give byte-identical careers over six stops in three places; Continue/step refuse to run past a decision |
| Q03 | A legislator's fiscal emergency is its own path (`state.seat === 'council'`), no longer an `else` of the staff check | Tests: a council member's deficit on a staff-stop day resolves that day, once; a mayor's deficit raises exactly one decision |
| Q04 | `src/ui/dialogs.ts`: every `aria-modal` dialog keeps Tab focus inside, the page behind it is made `inert`, focus returns where it was; number-key tabs and Space are off while a dialog is open; the right rail shows jobs, unemployment and poverty for a state, growth, unemployment and inflation for the nation (with the number when you took office on hover) | Browser smoke test checks focus stays in the dialog and the side menu is inert |
| Q05 | Content checks: every engine-raised event and follow-up exists, chain-only events are reachable, district ids unique, district towns real, every place's settings inside its dial's options, activities unique, a first Continue in all 17 places leaves no broken number. **Found and fixed:** the event "An ally is attacked" could never happen (chain-only, nothing raised it; the war-crisis system replaced it), so it was removed. Browser smoke test `npm run e2e` (Playwright) runs in CI as its own job, uploads screenshots, fails on console errors, sideways scrolling, focus escaping a dialog, or a reload losing the day | `npm test` 126 tests; `npm run e2e` |
| Q06 | `npm run measure` (not part of `npm test`) | Results below |

**Measured** on this build machine (Node 22, no browser; numbers are engine time only):

| What | Result | Audit budget |
|---|---|---|
| One day, town (Maple Hollow), careful mayor | p50 0.5 ms · p95 4.1 ms | p95 < 20 ms |
| One day, city (Port Sterling) | p50 0.6 ms · p95 3.5 ms | |
| One day, state (New York) | p50 0.5 ms · p95 4.0 ms | |
| One day, nation | p50 0.4 ms · p95 3.3 ms | |
| Eight years as governor of Ohio (2,920 days, careful bot) | 3.0 s to simulate · save 179 KB · write 1 ms · read and update 5 ms | save/load < 500 ms |

With the backup, three full slots take about 1 MB of the browser's ~5 MB. Not yet measured:
click-to-screen time in a real browser on a mid-range laptop (needs the target machine).

**Not done in R1, moved:** a lint step (ESLint) and a coverage gate are left for R5's quality gate; they add tooling without changing what players see.

### R2 · 0.8 "The briefing" — done

| ID | Built | Proof |
|---|---|---|
| F01 | **Briefing** is the first tab and the landing page (`src/engine/briefing.ts`, `src/ui/views/Briefing.tsx`): up to three priorities ranked by urgency (removal or recall votes, an empty treasury, lawmakers' anger, Election Day, the filing deadline, your own bills, promises to interest groups, requests, a group turning against you, the weakest of what people care about most, an empty week, exhaustion, empty posts, waiting applications), each with the reason, the date and a button that opens the exact place to act (a request opens the dial with the option asked for already picked). Below: everything else in one line each, works being built, what changed in the last two weeks, and the days to the next election with the odds. The Inbox stays as the archive | `briefing.test.ts` |
| F01 | **Continue ▾**: until something needs you (Space), to the end of the week, to the next meeting. **Stop the clock for: Decisions / Everything** in Settings. With "Decisions" (the default) a finished activity, arriving applications, a finished course or a new request go to the inbox and the briefing without stopping the days; anything that asks you to choose still stops it | Tests: quiet mode does not stop for a finished activity and still writes its message; quiet Continue and quiet stepping give identical careers; "end of the week" stops on Monday or sooner |
| B03 | **First steps** guide in the right rail for new careers: read the briefing, book one activity, change a policy or vote, see what it changed, continue. Steps tick themselves off in any order; "Skip the guide"; once done it explains energy, political capital, the war chest and approval. Can be turned off for new careers in Settings | Browser smoke test checks it appears |
| V02 | Messages link to where they happened (requests to the dial, openings to the area, votes to Legislation, finished activities to the Calendar); every briefing line is a link | Test on `goOf` |
| F02 | **Plan the next 7 days** on the Calendar: a week with the voters, a campaign week (only in a race), a week for colleagues, a quiet week, or clear the week. One booking a day, weekdays first; each goes through `scheduleAction` with the same checks and costs as booking by hand; what does not fit is listed with the reason. With a chief of staff the campaign week aims doors at the second-weakest district rather than the obvious one | `delegate.test.ts`: identical to booking the same slots by hand; never spends money or energy you lack; clearing the week refunds everything |

Not yet: delegated *mandates* (recommend / draft / act within a cost cap) are R4. The briefing is not yet measured against the audit's "next step in under 15 seconds" with real players (needs people).
