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

### R3 · 0.9 "Rivals and promises" — done

| ID | Built | Proof |
|---|---|---|
| D03 | Every rival has a style (`src/engine/rivalry.ts`): activist, centrist, machine, outsider, self-funder, technocrat. Each style raises money, rallies, buys TV and attacks at its own rate, and has a signature move tied to the place. An activist or technocrat runs against your record (the debt, or the group you have let down most); a machine politician works the precincts; a centrist collects endorsements. In three-way races rivals attack whoever threatens them most, which is sometimes each other. Rivals remember: someone you attacked, or beat, comes back with a grudge, and the blurb says "Ran against you in 2028" | `rivalry.test.ts` (4 tests: style shown; same race, same dice, a technocrat and a machine politician campaign differently; rival-on-rival attacks in a three-way race; a grudge carried to the next race) |
| D04 | **Why?** on approval (click the number): what approval is heading toward and why, split into home prices, rents, taxes, the economy, change fatigue, your decisions, integrity, staff and your record by area, with whatever is left shown as "Everything else" so the parts add up (`src/engine/why.ts`). **Promises** (`src/engine/pledges.ts`, Briefing): a mayor, governor or president makes up to three in the first year of a term, picked from what people care about most, the budget, no tax rises, or jobs. Each has a starting point and a target; on track or off track shows on the briefing, and voters judge it when the re-election campaign starts: kept is a boost, broken costs more. Raising a tax breaks a no-new-taxes promise on the spot | `pledges.test.ts` (4 tests: the parts add up within 0.11 points; limits and timing; kept and broken are judged; a tax rise breaks the pledge) |
| F03 | **Story arcs** (`src/data/arcs.ts`, `src/engine/arcs.ts`): four, each 3–4 stages over two to five months: *The budget hole* (starts when the reserve is nearly gone), *The overrun* (a big project under way), *The questions* (integrity under 55), *The contract* (workers unhappy and money short). Each has named, fictional people who stay the same through the arc. The next stage is picked from how things stand when it comes due (your reserve, your integrity, how lawmakers feel about you, the workers' mood), not from a coin. Outcomes ("balanced", "censured", "held firm") are recorded. At most one at a time, each at most once in about three years; whether one starts is decided by a hash of the career's seed, so arcs do not reshuffle every other random draw. The briefing shows when the next part lands; choice cards show what an option does to a project and that "the story continues in about N weeks" | `arcs.test.ts` (3 tests: from every stage, over 144 varied states, the next stage is real and in the same arc, every stage is reachable and every path ends; a probe runs to censure with names filled in and the outcome kept; arcs start in ordinary careers, never two at once) |
| B01 | **Difficulty** chosen on the character screen, shown in Settings, fixed for the career (`src/engine/modes.ts`). Every difference is a number the player can read: Relaxed +30% energy and capital recovery, −30% surprises, −20% opponents' money, −50% blame for budget emergencies; Expert −15%, +25%, +20%, +50%. Standard is the game as balanced and tested, and leaves no trace in the save | `exploits.test.ts`: Standard changes nothing; Relaxed ends ahead of Expert on the same play |
| B02 | Exploit bots (`exploits.test.ts`, 5 tests, each against an honest baseline with the same seed). **Found and fixed:** (1) a press conference, town hall or office hours every day earned ~4× what spacing them did, because repeats never fell below 15% value; now a repeat earns in proportion to the time since the last one, down to one day's worth, so daily never beats monthly. (2) Fundraisers had no fatigue at all: a town mayor could bank about $800,000 in a year. Donors now give less if asked again within three days. (3) Money hoarded in a small office carried straight into a race for a bigger one; it is now capped at twice the richest rival's war chest, and the race opening says so. **Checked and fine:** flip-flopping a tax by decree ends in censure; hiring and firing at once costs two months' pay and teaches nothing | Tests: daily press conferences vs monthly; daily fundraisers vs every three days; a $5M war chest capped on entering a governor's race; decree flip-flopping reaches censure; hire-fire cycle |

**Balance after R3.** Two existing balance tests rested on one or two careers and failed when the new
content changed the dice. They now use more careers:

- *An incumbent at 40% loses, at 60% wins*: averaged over 8 careers per place. Measured share at 60%:
  Maple Hollow 0.54, Port Sterling 0.52, New York 0.51 (0.56 / 0.53 / 0.50 with arcs switched off, so
  arcs are not what moves it). The single-career version had been hiding that New York sat at 0.48 on
  three careers even in 0.8.
- *A mayor with staff*: over 12 careers, a staffed town mayor's vote share is about 3 points behind an
  unstaffed one in 0.8 and about 5 points behind in 0.9, mostly because rivals now raise and spend in
  character while the payroll comes out of your war chest. The test now says so ("not much worse off",
  floor −6.5 points) instead of claiming staff help. **Open**: whether staff should pay for themselves
  in a town is a design question for the human calibration in R5.

Not yet: arcs are mayor/governor/president only; a legislator gets none. Promises are not yet part of
the career record (R4, D01).

### R4 · 1.0 "A career that remembers" — done except D02

| ID | Built | Proof |
|---|---|---|
| D01 | **Career record** (`src/engine/chronicle.ts`): offices taken, races won and lost, policies you passed, works you opened, promises kept and broken, how each story arc ended, censures and removals, and, when you leave a place, up to three lawmakers who stood with you and three who fought you. When you move up, a message "Your record follows you" names what you built, your promises (kept and broken), your enemies and your allies there. Every place you used to govern is snapshotted when you leave; each quarter the inbox gets "News from …": what still stands, and how the numbers you moved are holding under your successor (they drift back about 20% a year toward where the place started). Promises still open when you leave are judged then, where they were made. Memory, not a bonus: approval in the new office starts from the new place | `chronicle.test.ts` (5 tests: a mayor who built, made an enemy and made a promise sees all three after becoming governor; the record survives save and load; the quarterly note arrives without stopping the clock; no head start in approval) |
| F04 | **Timeline** on the Legacy tab: the career year by year (policy changes behind a checkbox) and the places you used to govern, then and now. **Comeback** (`src/engine/comeback.ts`): after losing an election, the career-over screen offers a next chapter: two years out of office, then a seat on your home town's council, or in your state's legislature if you have held office above the local level. Skills, integrity, record, chronicle, contacts, rivals' memories and 40% of the war chest carry over. Removal, recall and term limits end the career | `chronicle.test.ts`: a comeback starts on 1 January two years later, carries skills, record and memory, and plays; removal offers none |
| D06 | **First-month missions** (`src/data/missions.ts`): three decisions on days 5, 14 and 24 that only that office faces. Council member: a resident's casework, committee assignments, a district fund. Mayor: the capital plan, a service failure, department budgets. Governor: grant formulas for cities and towns, a flood warning, the first state budget. President: the first hundred days, an ally asking for help, a market fall | `missions.test.ts` (5 tests: each office sees its three in its first 30 days; none shared; every number they move exists at that level) |
| F02 | **Standing orders for staff** on the Calendar: Off, Recommend, or Book my week. Recommend says what your staff would do with the week and why (rest when worn out, campaign in a race, colleagues when lawmakers are angry or cool, else the voters), with a link to do it. Book my week needs a chief of staff: each Monday, if the coming week is empty, they book it, within a weekly spending limit you choose (nothing, or two amounts), and say so in the inbox. They only make bookings you could make on the Calendar; they never vote, sign, decree, hire or go to war | `delegate.test.ts` (3 more: books on Monday with a chief; nothing without one or when only recommending; a campaign week that costs money is refused at a limit of nothing and stays within a higher one) |

**Moved: D02** (bills of up to four clauses, amendments, whip counts). It changes how every vote is
counted, so it needs its own release and its own balance pass; one-dial bills are unchanged. Planned as
the first item of the next release.

**Balance after R4.** The first-month decisions change each career's early weeks, so several
fixed-seed balance tests moved. Measured on larger samples:

- A mayor who never campaigns, in the two easiest towns, 16 careers: re-elected in 8 (11 without the
  first-month decisions). No one decision causes it (each alone gives about 10 of 16). About two standard
  errors; the test now asks for at least 40% re-elected and says why. **Open** for R5's human calibration.
- An incumbent at 60% approval, 16 careers per place: Maple Hollow 0.52+, New York above 0.50, Port
  Sterling 0.51. The hard city is now held to the same "ahead, narrowly" bar as a whole state.
- Exploit check: daily fundraisers earn at most 1.35× fundraisers every three days (per day they earn
  the same; the steady bot loses days to rest). The difficulty test now measures one day's recovery
  from the same tired start instead of a 4-month run.

### 1.1 "Depth" — measures you design, arrows before, numbers after

Asked for after 1.0: no more plain yes/no, cleaner areas, more ways to solve each problem, deals that
name the bills, and a population you can read.

| Built | Where | Proof |
|---|---|---|
| **Designed measures.** 90 measures (every program, tax and rule that used to be yes/no) are now designed: where (every district, business only, residential only, or picked on the map), how much (slider plus typed number), for whom or what (multiple choice), and how it is run (own team or contracted, light to heavy scrutiny, penalties). Proposals go from one design to another ("No → 1.5% · Mill Pond, Brookside · hotels, short-term rentals"), and a later change can adjust just one part. Benefits grow less than in proportion as a measure gets bigger, opposition grows more than in proportion, and money grows in proportion, so a small targeted version passes where a large blanket one does not | `src/world/designs.ts`, `src/world/measures.ts`, `src/ui/Designer.tsx` | `designs.test.ts` (7) |
| **Cleaner areas and more options.** The "Money, rules, and contracts" catch-all is gone: every measure sits under the problem it addresses. About 38 new measures, from left, right and neither, for big cities and small towns: police training, civilian oversight, outreach campaigns, neighborhood patrols, hot-spot policing, gun buybacks; permit fast-track, building code, parking minimums, public land, housing vouchers, land trusts, retrofits, blight, encampment rules; and more in every area. Housing gets a new "New homes" part | `src/world/topics.ts`, `src/world/areas.ts` | every local measure maps to a part of an area |
| **Arrows before, numbers after.** Before you vote, sign, decree or choose in an event, each district shows ↑ / ↑↑ / ↓ / ↓↓ (one arrow from 0.3 points, two from 1.5). Afterwards a "How it landed" message gives exact approval points per district. Each district lands a little differently from the forecast, and moves under 0.5 that showed no arrow are marked "unexpected" | `src/engine/impact.ts`, `src/ui/DistrictArrows.tsx` | `impact.test.ts` |
| **The people of each district.** Population by belief (conservative, in between, liberal), schooling (four levels), household (with children, without, retired, students) and income (three levels), with an Info button on each district that shows how each of the 14 segments takes the change. Belief and schooling drift each year: schooling rises where schools are good | `src/world/people.ts` | `impact.test.ts` |
| **Deals name the bills.** A deal names the bill they will vote yes on and, on the council, the one you owe a yes vote on. Shown in the message and on the lawmaker's row in City Hall; a debt only counts as repaid on that bill | `src/engine/sim.ts` (`strikeDeal`, `dealTerms`) | `impact.test.ts` |

Still yes/no: curfew, and the big building projects (public housing, a college, an arena, rail…), which
are planned through the building tools instead. **Open for human calibration:** the 38 new measures
have starting numbers that look right next to their neighbors, but nobody has played them yet.

**Balance and speed after 1.1.**
- The extra random draws (each district landing a little differently) moved two fixed-seed tests:
  - The flip-flop exploit test now averages four towns. One town had hit a budget storyline that cut
    services for the do-nothing mayor.
  - The 60%-incumbent test now averages 32 careers. Port Sterling: 51.2% (±1.4) against 51.6% before,
    the same within noise; 16 careers had put it at 49.7%.
- Speed: compiled designs are cached, and the model works out a design change from the one in force
  rather than from scratch. A big-city council career still runs about 40% slower than in 1.0, because
  the council's AI now weighs every designed measure. That's about 2 ms per game day, so players won't
  notice; the slowest balance test gets a longer time limit.

### 1.2 "Pocket" — phones, and who approves of you by kind of resident

- **Phones** (about 390 × 844 and up to 760 px wide): tabs move to a bar along the bottom, and the
  figures become a row you swipe. Panels stack in one column, and dialogs fill the screen. The area
  window shows one pane at a time: the list, then the measure, with "Back to the list". Laptop
  layouts are unchanged. The browser check (`npm run e2e`) now also runs at 390 × 844 and fails if a
  page scrolls sideways.
- **Who approves of you** (People tab): pick everyone or one district, then split by beliefs,
  schooling, household or income, and optionally by a second one or by district. Each square shows
  how many people and what share approve of you. "Worth winning over" lists the biggest groups
  between 35% and 55% approval.
  - A slice's approval comes from the six groups it's made of, plus how its beliefs sit with your
    record: your party at first, your record as it builds.
  - Within a district, the slices average back to the district's own number.
  - Source: `src/engine/segments.ts`, `cellsOf` in `src/world/people.ts`.
  - Test: `impact.test.ts`.

### 1.3 "Bills" — laws take time, aimed at the people you mean
- Installable app: manifest, icons, offline cache (Add to Home Screen on iPhone, Install on Android
  and desktop Chrome/Edge).
- Catalogue: about 80 more measures (seniors, walking and bikes, child care, newcomers, schools,
  libraries, streets, rail, stations, environment, civic). Every part of every area has at least
  five in a big city, a town and a village (tested). `docs/CATALOGUE.md` lists all 252 with the
  choices each one asks for.
- Bills replace the one-click proposal. Pieces from any area (up to 8) go into a bill; drafting
  takes 14–90 days by size; release quietly or with the press; two weeks of study; on the agenda the
  week before the vote; in force a week after it passes. Voted as one: members weigh the pieces
  together, a little less keen on long bills; a public bill makes members weigh their district more.
  "Make the case in the media" once a week while it is studied. Decrees are unchanged.
- Target groups: any mix of beliefs, schooling, household, income and districts. The bill shows,
  for everyone and for each group, approval now and each piece's likely effect as colored arrows
  (exact numbers still only after the fact).
- Each area window has four views: Overview (active votes, scores, ranks, districts), Proposal
  history (result and your vote), Voter opinion (bubble chart of how much the area matters to each
  kind of resident against how content they are, ranked list, "Aim a bill at them"), New proposals.
- One diverging color scale everywhere (green ↔ gray ↔ red, five steps a side, checked for color
  blindness at the floor level, so every colored cell also has arrows or a number).
- Not changed: the computer players and the balance tests still use the old quick proposal.

### 1.4 "Statehouse" — the state and federal levels catch up
- State: 179 new measures, every part of every state area has at least six (it was one to four,
  and violent crime, affordability and jobs had none of their own). Local aid formula, preemption and home rule,
  receivership of struggling towns, debt and reserve rules, ethics, lobbying and campaign finance,
  redistricting, voter ID and mail voting, sentencing and parole, Medicaid design, scope of practice,
  minimum wage and paid leave, a state housing law over towns, school funding formula and savings
  accounts, farmland preservation, intercity rail, energy policy, water rights and more.
  `docs/CATALOGUE-STATE.md` lists them.
- Federal: 166 new measures, every part has at least seven (energy prices had none of its own). Brackets, capital gains, wealth and estate taxes, tariffs by sector, force structure,
  asylum courts, veterans' private care, drug prices, Social Security solvency, student loans, drilling on
  federal land, permitting reform, antitrust, emissions rules, flood insurance, aid to states,
  inspectors general, court and statehood questions. `docs/CATALOGUE-NATION.md` lists them.
  Choices that cut or raise (estate tax, debt ceiling) are a short list of positions, not a slider.
- City: four new parts. Trash and recycling (pickup, bulky items, pay as you throw, illegal
  dumping, compost, hazardous waste, litter crews); Borrowing and budget rules (bond votes, reserve
  rule, stormwater fee, tax increment districts, clawbacks, income-based fines, business improvement
  districts); Running city hall (purchasing, hiring freeze, pensions, shared services, ombudsman,
  grants office, cybersecurity); Disability and caregivers (respite, independent living, home
  accessibility grants, visitors, elder abuse, jobs, caregiver pay). Parks gain a pool, splash pads,
  playgrounds, sports fields, dog parks, a community center, a museum, historic preservation and park
  cafés; clean water gains septic upgrades and lawn chemical limits. 291 city measures in all.
- Residents: two more breakdowns, homeowners or renters and with or without a disability (576 kinds
  of resident). They show in every slice, target group and Info panel.
- Tests: the state and federal catalogues are checked like the city's (`tiers-catalogue.test.ts`).
  The flip-flop test now reads the idle mayor on the same day the flipping one was removed. The
  small-town staffing floor is −10% (it measured −4.6% and −7.3% before and after this release;
  luck alone moves it about four points).

### 1.5 "Drafting table" — design in a window of its own, cost as a range, careers to unlock
- Designing or planning a measure opens its own full-screen window: the choices on the left, each
  as a numbered card (tick tiles, choice cards, a slider with its ends shown), and what they would
  do on the right. On a phone the two stack. Escape or "‹ Back" returns to the list.
- Every proposal shows an estimated cost as a range ("$37k–$63k a year · $44k–$75k to set up"),
  leaning toward costing more; anything built or complicated is less certain. A bill shows the
  range for all its pieces.
- While a bill is studied its estimate can be revised (at most twice: a high quote, a union's
  staffing demand, a cheaper bid, a grant). Members weigh a rise against it. Once it is law, two
  pieces in five that cost money show a surprise in their first year's accounts, mostly over.
  `src/engine/budgetRisk.ts`, `budgetRisk.test.ts`.
- "Who it moves": the three kinds of resident (belief · income · household) it pleases most and the
  three it angers most, with arrows and how many people, on every proposal and bill.
- Arrows were too rare: two thirds of measures showed none and none reached two. One arrow now
  starts at 0.1 approval points in a district and two at 0.5 (measured: half of all measures move
  a district by 0.2–0.3). The bill table's colors use the same steps.
- Careers unlock: a new player starts on the council of a small town in New York, Vermont or Ohio.
  Winning the top job of a town opens starting there as its mayor and on any council in any state;
  a governor's race opens that governorship and every legislature; the presidency opens the nation.
  Kept on the device. "Open every start" makes a sandbox. `src/engine/unlocks.ts`.
- Not yet: starting as a candidate for your first council seat (every start is in office), and
  unlocks for races won before this version.

### 1.6 "On the trail" — candidates, the platform you run on, and projects that slip
- A career can start with no office: "Candidate for council member" on the start screen puts you
  on the trail on 1 July of the year your district's seat is open, four months before Election Day,
  against one opponent. No votes, bills or requests: rallies, doors, ads, fundraisers, meetings.
  Win and you take the seat; lose and the career never starts. Measured over 40 starts: a bot that
  campaigns wins about two in three, one that does nothing about one in three.
- Resign to run: in a year you can run for the next office, the Campaign tab offers to resign and
  campaign full time. Campaign actions go 1.6× as far, fundraisers raise twice as much and energy
  comes back 1.4× as fast; your bills, requests and deals end that day, and losing ends the career.
  For the same bot it is worth about two points of the vote in a governor's race, before counting
  the time office duties take from a real player.
- The platform: while campaigning (or in the first 90 days of a term begun without one) pick up to
  two core areas and three secondary. Measures of yours in them please their supporters 2× (core)
  or 1.5× (secondary), and so does the credit when a project there opens. When the term is up (the
  next campaign starts, or you leave the office) each item is judged on whether you acted and
  whether its score moved two points: core acted and better +3, idle and better +0.8, acted and
  worse −2, idle and no change −1.5, idle and worse −3.5; secondary at half. The briefing shows the
  program with where each item would land if judged today. `src/engine/program.ts`.
- Projects against their plan: every project and program being set up keeps the date it was due and
  what it was to cost. Each month it can run into trouble (now told for its kind of work: a late
  fleet, drivers who cost more, utilities in the way, classrooms not ready) or, less often, a nice
  surprise (ahead of schedule, under budget, a grant). Running-cost overruns found while it is
  built count too. The credit when it opens shrinks with how late, how far over budget and how much
  smaller it is (down to about a quarter at worst, never below), and early or cheap adds up to 15%.
  Every list of projects shows progress, schedule, budget and the credit it would earn.
- Tests: `program.test.ts` (10).

### 1.7 "Backers" — endorsements, your party, volunteers, lobby pledges
- The Campaign tab has a backers panel: volunteers, endorsements, lobby trust and your campaign
  manager at the top, then every possible endorser with the odds they say yes and what they bring.
- Endorsements are asked for with political capital (interest group 12, party 20, paper 8; one
  ask each per race). The odds come from what they think of you, how well your platform speaks to
  their people, your negotiation and charisma, and your campaign manager. A yes brings money,
  volunteers and the groups who trust them; unions and business each cool the other side. Your
  party brings the most volunteers and its voters; an independent can ask either party, at worse
  odds. The paper makes you better known and a little better liked. Groups that already love or
  loathe you still declare when the race opens.
- Volunteers: rallies, doors and endorsements bring them. Each week they canvass for you, and
  every 80 of them is one more team on election night.
- Lobby pledges: lobbies offer money and political capital for one step on the law they care about
  most, written into your platform as a core item (more) or secondary (about half). Win, and it
  must pass this term. Kept, every lobby trusts you more (lobby trust +10) and offers grow;
  broken, trust −18 for all, −5 integrity, and below 22 no lobby offers at all. Taking business or
  donor money costs a point of integrity; every pledge cools the groups on the other side. A lost
  race voids its pledges.
- Campaign managers now have a specialty, shown when hiring: field (more volunteers, harder
  working), finance (fundraisers and pledges pay 20% more), press (endorsements more likely),
  digital (ads 15% stronger).
- Tuning: the first-race opponent is stronger, because 1.6's bigger full-time boost had made first
  races too easy (37 of 40 wins). Over 40 first races: campaigning wins 68%, doing nothing 18%,
  campaigning plus endorsements 80%, campaigning plus three lobby pledges 65% (their cost comes
  later, in office). `src/engine/backing.ts`, `backing.test.ts` (6).

### 1.7.1 — finer arrows
- Most bills read flat. Measured over every possible change in two towns: 36% (Maple Hollow) to
  59% (Oakmont) of district cells showed no arrow, because a typical measure pleases some groups
  and angers others in the same district and nets out small. One arrow now starts at 0.05 points
  and two at 0.4 (were 0.1 and 0.5); the bill table's colors use 0.05 / 0.15 / 0.4 / 0.8. What
  happens after a vote is unchanged.

### 1.7.2 — measures move people twice as much
- Passing, proposing, voting for and decreeing a measure now shifts each group's view of you twice
  as much (`IMPACT = 2` in `src/engine/impact.ts`, used by forecasts and by what actually happens).
  District cells showing an arrow: Maple Hollow 62% → 70%, Oakmont 52% (41% before 1.7.1). The full suite (218
  tests) passed unchanged, so no balance test needed retuning.

### 1.8 "Designed campaign actions"
- Every campaign move is designed, not switched on (`src/engine/plays.ts`, `src/ui/PlayWindow.tsx`):
  - Ad campaign: one or more media (newspapers and mailers, billboards, radio, TV, online, social
    media), each reaching its own people district by district; about you, a core or secondary
    platform item, or an attack on a chosen opponent (integrity, a 25% chance to backfire); where
    (print, billboards, online and social can be aimed; radio and TV can't); budget low/medium/high;
    one week, two weeks or a month. Ads run day by day and wear out with repetition per medium. In a
    one-district race airtime costs 70%.
  - Door-knocking: where, 300/1,000/3,000 homes, what you say (who you are, your plan, or listening),
    who knocks (you, only when you hold no office; or volunteers, who are needed in numbers).
  - Rally: where, a hall, a park or an arena (an arena where you are little known can play to empty
    seats), about you or your plan.
  - Fundraiser: small-donor dinner; big-donor reception (2.2×, capital, 20% chance of a "bought"
    story); online drive (grows with volunteers and a digital manager).
  - Get out the vote (last three weeks): phone banks or phones and rides, by district; more teams.
  - Debates: two or three invitations per race with debates (forum, business debate, the televised
    one). Accept or decline; a declined debate is an empty chair that helps your opponents. Debate
    prep (up to 3) makes a punch likelier, policy answers stronger and stories warmer.
- Arrows by district before booking (in points of your vote share); after a move lands, a
  "how it landed" message with exact points, never quite the forecast, small surprises marked
  unexpected. Long ad runs are forecast with the fading that happens while they run.
- Opponents start with their party, often a lobby, and volunteers who canvass each week and knock
  on doors; their ads name the media they buy. Shown on the Campaign page.
- Four strategy players (`strategyPlay` in `bots.ts`), 20 first races each: money 16 wins, digital
  17, grassroots 16, machine 16; the old plain campaign 13, doing nothing 1. Big-donor money had made
  the money route win 19 of 20 until local ads were priced up and repeated ads wore out faster.
- `plays.test.ts` (9). The browser check designs and books an ad at laptop and phone sizes.

### 1.9 "On the map" — tabs instead of scrolling, maps, planning ahead

- **Campaign tabs:** Polls · Moves · Endorsements · Lobbies · Platform. Endorsements shows three columns: ones you can ask for, ones backing you, ones backing your opponents. The tabs stay at the top while you scroll.
- **Reach out to a lobby** (5 capital, 5 energy): a negotiation. Win and their offer is about a third bigger; lose and they walk away for this race. Odds rise with negotiation and lobby trust.
- **Maps:** the start screen picks a state on a map of the country, then a town on the state's map (regions drawn from real outlines). The Campaign polls and standing show the place's districts colored by who leads, or by your approval.
- **Plan ahead:** the move designer has a calendar: "First free time", or pick any day up to 90 days ahead (or the day before the election) and a part of that day. Busy days show dots; election and debate days are marked.
- **+7 days** next to +1 day and Continue.
- Fixed: the page column squashed tall headers when content overflowed.
- Maps are generated by `npm run maps` (us-atlas outlines, Voronoi regions) into `src/world/geometry.ts`.

### 1.10 "The party" — connections and primaries, a specific platform, a book of promises, meetings

- **My team → Party** (My team now has Staff and Party tabs): your party, your connections in it (0–100), and the work that builds them: the committee meeting, knocking doors for its candidates, giving to it, dinner with the chair, a speech at the party dinner. Each once a fortnight; connections fade after 60 idle days. Join a party (10 capital, start at 10) or leave one (back to zero; its loyal voters cool). Not during a race.
- **Primaries:** an open race for a bigger office (mayor from the council, governor, president) starts with a primary a few weeks in. Odds come mostly from connections (zero: about 5%; 80: about 90%). Lose and you stay on the ballot as an independent, with the party against you. The party's endorsement now also depends on connections: under 5, it won't endorse you.
- **Platform, more specific:** each core or secondary item can say how: one part of the area (bike lanes rather than roads). Measures done that way count in full; others get half the extra. At judgement, acting only some other way earns half credit for acting. The briefing shows each item's "as promised" count.
- **City Hall → Promises:** your program, your term promises, deals with interest groups and campaign pledges to lobbies (open, done, kept, broken), and the votes you and other lawmakers owe each other.
- **Meet a stakeholder** (campaign move, also "Meet…" on each endorser): coffee, dinner with their leaders, a seat on your stage, or a visit to their people. Costs time and capital (you pay for the meal, never them). Raises the odds of their endorsement, less each time, up to +30 points; a group that said no will hear a new ask.

### 1.11 "Campaign HQ" — tabs on every page, a new look
- **Tabs everywhere:** Briefing (Now, Program, On your desk, What changed), Inbox (filters with unread counts), Calendar (Month, Plan the week, Booked), Bills (Being written, Before the body, Earlier), People (Districts map, Who approves, Six groups, Asking for, Trend), You (Skills, Record, What skills do, Courses), Legacy (Verdict, Terms, Timeline), plus Campaign, My team and City Hall. Each page remembers its tab.
- **New look:** a navy campaign-HQ theme with a gold Continue button, the Archivo typeface, icons on every tab, stat and button, and pill-shaped tabs and toggles.
- **Art:** each page opens over a drawn skyline of the place you serve (houses and a steeple for a town, towers for a city, a capitol dome for state and nation) with seasonal skies and drifting clouds; your initials appear on a campaign button.
- **Motion:** tabs slide in, numbers count up, the Continue button shimmers while days pass. Reduced-motion settings turn it off.
- **Less text:** explanations are folded behind "How this works".
- **Phone:** a one-line top bar; tabs no longer slide under it.

### 1.12 "Sights and sounds" — music, landmarks, restyled windows
- **Music, generated as you play (no files):** calm while you govern, a pulse under it while you campaign, tense on election night. Changes on the bar, dips under big moments (a vote result, the gavel), stops when the tab is hidden. Its own Music slider in Settings.
- **Every place has its own skyline:** mountains and pines in Pine Notch, ski slopes and a lift in Sugar Gap, the harbor and ships in Port Sterling, smoking stacks in Millhaven, the college on the hill in Oberfield, the railroad through Twin Forks, desert mesas in Juniper Flats, the gold dome and river in Granite Falls, a river bridge in Oakmont, a train past Maple Hollow's station. States get theirs too. Trains roll and smoke drifts (off with reduced motion).
- **Windows restyled:** the policy-area window (dark header, icons on each area, gold for the open one), the measure designer (dark header, numbered steps, pill toggles, rounded choices, a dark cost card) and the decision pop-ups (rounded cards that lift on hover, round check marks).

### 1.13 "The city at a glance" — icons on the city tiles, voter opinion reworked
- **City Hall → The city:** each area is a rounded tile with its own icon, tinted green, gray or red by how it's doing, with a colored bar. Tiles lift on hover. Fits two to a row on a phone.
- **Voter opinion:** a dark "Start here" column next to the chart lists the groups who care more than most and like it less, each with its size, contentment, approval of you and an "Aim a bill at them" button. The table shows the top 8 (Show all for the rest). The explanations fold behind "How to read the chart" and "How the table is sorted".
- **Overview:** each block is a padded card. **Proposal history:** an empty area shows a proper empty state. **New proposals:** the "How to use this" text folds away; part cards are rounded and lift on hover.

### 1.14 "Faces and nights" — election night scene, ad previews, drawn faces
- **Election night:** the count plays out under your place's skyline after dark: stars, searchlights, each candidate's face beside their total. The final screen shows your portrait over the skyline, with fireworks if you win and rain (and a grayer town) if you lose.
- **Ad previews:** the ad designer shows what you're buying, one mock-up per medium: a billboard with your face and slogan, an ad in the local paper, a TV spot with a name banner, a radio script with a moving waveform, a news-site banner and a sponsored social post. The message follows your choice (you, a core or secondary issue); attack ads turn black and white with your opponent's face.
- **Faces:** every person gets a simple drawn portrait, the same each time, ringed in party color where it matters: you (in the top bar), opponents on the Campaign page and on election night, council members in City Hall, your staff, and job applicants.
