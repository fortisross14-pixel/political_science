# Political Science: Design v0.4

> A political **career** game set in the United States. You start small, as a city council
> member in one city. You **govern well** and **campaign well** to climb office by office,
> up to the presidency.
>
> - **Campaigning and career** come from our own **Political Chronicle**: the ladder,
>   traits, voter model, campaign trail and election night.
> - **Governing** takes its depth from "run the country" sims such as *Project President*:
>   a jurisdiction with real numbers, budgets, laws with delayed consequences, a legislature
>   of blocs, appointees, scandals, media and hundreds of events. Its own mechanics and
>   content are original.
>
> **Platform:** laptop only (designed at 1440 × 900). **Time:** day by day, with Continue until the next event.

---

## 1. Pillars

| Pillar | What it means |
| --- | --- |
| **A career, not a single term** | One run is one politician's life in politics, from city hall to (maybe) the White House. Each office is a chapter. |
| **Governing is real at every level** | A city, a state and the nation are each a working model: indicators, a budget, laws that take months to land, a legislature with blocs, appointees and events. Governing well is how you earn the next step. |
| **Campaigns are earned, not bought** | Your record in office is your strongest campaign asset. Chronicle's campaign tools (trail, ads, debates, election night) decide the close races. |
| **Depth grows as you climb** | A city has about 6 indicators and a 9-member council. The nation has the full economy, Congress, the courts and the world. You learn the systems at a small scale first. |
| **Readable** | You always see the deciding number first: the vote count, the forecast and the main risk. Each card is a headline and one line, with details one click away. |
| **Choices outlive the office** | A law you pass as mayor is still running when you run for governor. Opponents bring it up, and voters remember. |

---

## 2. The career ladder

| Tier | Office | Term | Jurisdiction | How you govern | To move up you need |
| --- | --- | --- | --- | --- | --- |
| 1 | **City council member** (start) | 4 yr | One city ward | *Legislator*: vote, bargain, sponsor ordinances, ward services (§14) | Ward approval, citywide name recognition |
| 2 | **Mayor** | 4 yr | City | *Executive*: city budget, departments, council, events | City approval, a record of results, money |
| 3 | **State legislator** (optional) | 2 yr | State district | *Legislator* in the state house | Party standing, a statewide profile |
| 4a | **U.S. House** | 2 yr | Congressional district | *Legislator* in Congress | Statewide recognition, money, party |
| 4b | **Governor** | 4 yr | State | *Executive*: state budget, agencies, legislature | State approval, national profile |
| 5 | **U.S. Senate** | 6 yr | State | *Legislator* with a national stage | National profile, donors, party |
| 6 | **President** | 4 yr | Nation | *Executive*: the full national model (§6.3) | Legacy |

- The ladder is **flexible**, as in Chronicle. You can go Mayor → Governor → President, or
  Council → House → Senate → President. Each path plays differently: legislators build
  networks and national profile, while executives build a record.
- **Executive vs legislative play** are two different games on the same engine:
  - **Executives** (mayor, governor, president) *run* the jurisdiction. They propose budgets,
    appoint department heads, sign or veto, handle crises, and own the results.
  - **Legislators** (council, state house, House, Senate) *shape* it. They sponsor and pass
    bills, sit on committees, trade votes, bring projects home and attack or back the
    executive. Their approval comes from their district and from what they visibly delivered.
- **Age and time**: you start at 25–45 and the career runs until 80. That's about 13–18
  elections, and not every run reaches the top.

---

## 3. Time: a live calendar, day by day

The game runs **day by day**, the way a football management game does. There are no fixed
turns. You press **Continue** and the days roll by on the clock until something needs you.
Then the game stops.

```
Mon 12 Jan ─► Tue 13 ─► Wed 14: ⏸ Council meeting — 3 votes on the agenda ─► ... ─► Mon 26: ⏸ Reporter asks about the bus depot
```

### 3.1 What stops the clock
| Stop | Example |
| --- | --- |
| **Scheduled milestone** on your calendar | Council meeting (votes), committee hearing, budget deadline, debate, filing deadline, election night |
| **Decision event** | A water main breaks in your ward; a reporter calls; a colleague offers a deal |
| **Action finished** | Your 5-day ward canvass is done: here's what you learned |
| **Inbox item flagged urgent** | The party chair wants an answer by Friday |
| **Your own pause** | You can set "stop on" rules (any news, only urgent) or stop on any day |

Everything else plays out on its own while the days pass: approval drifts, news stories rise
and fade, bills move through committee, opponents campaign and laws reach their effect dates.

### 3.2 Your time is days, not slots
- **Actions take days**: office hours (1 day), a ward canvass (5 days), drafting a bill
  (10 days), a fundraising swing (3 days). You **schedule** them on the calendar, and they
  run while you press Continue.
- **Some days are fixed**: council meetings, hearings, debates. You can't be in two places at
  once, so the calendar is your main tradeoff, especially in election years when campaign
  days compete with governing days.
- **Political capital** (PC) and **energy** recover day by day.

### 3.3 The yearly rhythm
```
Jan–Feb: new session ── spring: budget season (proposal, hearings, adoption by 30 June)
── Mar–Jun: primaries (election years) ── Jul–Oct: general campaign ── early Nov: ELECTION DAY ── Dec: transition
```
- **Off-years**: all governing. Laws, budget, crises, building your record.
- **Election years**: campaign days overlap with governing. Neglect the office and a crisis
  lands on your record. Neglect the trail and you lose.
- **The budget year** sets the rhythm at each level: proposal, negotiation, adoption, and a
  shutdown if it isn't adopted in time. City and state budgets must **balance**; the federal
  one doesn't.

### 3.4 The screens that make it work
- **Inbox**: messages, reports and decisions as they arrive, newest first.
- **Calendar**: a month view with milestones (fixed) and your scheduled actions.
- **Continue** button, always in the same place: the date, then "Continue → next: Council
  meeting, Wed 14".
- **Weekly summary** every Monday: approval change and its top causes.

---

## 4. The politician (from Chronicle, kept)

- **Home and resident state**, **age**, **background** (7, each with a perk and a weakness),
  **party** (Democrat, Republican or Independent), and **stances** on Chronicle's 16 issues
  (7 steps each).
- **7 skills** (CHA, ECO, DIP, STR, ADM, LEA, LAW), capped by tier and trained by doing. Their
  governing roles get stronger here:
  - **ADM**: how well your laws are carried out.
  - **ECO**: budget control.
  - **DIP**: winning votes in the legislature.
  - **LAW**: drafting bills and surviving court challenges.
  - **LEA**: running the team and handling crises.
  - **STR**: how precise your forecasts are.
  - **CHA**: the press and the campaign.
- **People cards** (staff and appointees, with stars and roles) and **trinkets and abilities**
  carry over between offices.
- **Promises** are a platform per campaign, tracked through the term. Breaking them costs
  integrity and votes.
- **Integrity**, **party standing**, **money** (campaign funds) and **recognition** (by area)
  persist all career.

---

## 5. The governing engine: one model, three scales

The *Project President* depth lives here. One engine runs a **jurisdiction** (city, state or
nation). The levels differ only in data and in which systems are switched on.

### 5.1 Indicators (the state of the jurisdiction)
Each indicator has a value, a trend and a 12-month forecast. The forecast gets sharper with
STR and good advisers.

| Area | City | State | Nation |
| --- | --- | --- | --- |
| Economy | Local jobs, business climate, housing costs | Unemployment, growth, cost of living | GDP growth, unemployment, inflation, rates (independent Fed), markets, gas prices |
| Public safety | Crime, police trust | Crime, prisons | Crime, terrorism threat, military readiness |
| Services | Roads and transit, schools, sanitation, parks | Education, health and Medicaid, infrastructure | Health coverage and costs, education, infrastructure |
| Society | Neighborhood cohesion, homelessness | Environment, housing | Immigration, climate, civil rights, unrest |
| World | – | – | Relations with ~12 countries, trade, conflicts |

### 5.2 Budget
- **Revenue** (property and sales taxes, fees, state aid / income and sales taxes / federal
  taxes and tariffs) against **spending** by department, plus debt and its interest.
- A **yearly cycle**: the executive proposes, the legislature amends, then it's adopted. Missing
  the deadline means a shutdown or a stopgap.
- City and state budgets **must balance**, so every promise has a price. The federal
  government can borrow, at the cost of debt, interest and confidence.
- Higher governments send **aid** down, and its rules are part of the game. A governor can
  reward or squeeze a mayor, even the one you used to be.

### 5.3 Laws with delayed consequences
A policy catalog is shared across levels. Each policy says which levels can enact it (a local
minimum wage, a state minimum wage, a federal one).

```ts
{ id, name, family, levels: ['city','state','nation'], size: 'small'|'medium'|'large',
  cost: { year1, ongoing },
  effects: [{ indicator: 'housingCost', delta: -0.4, startsIn: 9, rampMonths: 24 }],
  voterViews,           // Chronicle electorate: each group's stance and salience
  blocViews,            // how each legislative bloc sees it
  legalRisk, executiveVersion?, repealable }
```

- **Pipeline view**: everything you've enacted, what it is doing now, and what is still to
  land and when. A bill you pass as mayor can pay off just as you run for governor, or blow
  up then.
- **Implementation**: ADM and the competence of the department head scale how much of the
  intended effect you actually get.
- **Executive actions** (mayoral directive, executive order): fast, narrow, and reversible
  by the next executive or a court.

### 5.4 The legislature as blocs
No more single dice roll. Every legislature is made of **blocs** with seats, an ideology, a
leader, a **relationship to you** and **demands**:

| Level | Body | Blocs (examples) |
| --- | --- | --- |
| City | City council (7–15 seats) | Progressive members, business-friendly, neighborhood/NIMBY, outer-borough moderates |
| State | Assembly + Senate | Urban caucus, suburban moderates, rural caucus, each party's hardliners |
| Nation | House + Senate | Progressive, mainstream D, Blue Dog, bipartisan problem-solvers, mainstream R, Freedom caucus, named swing senators |

- **The bill pipeline**: draft → committee → floor → second chamber (state and nation) →
  signature or veto → courts → implementation. The Senate filibuster applies at the national
  level only.
- **The whip count**: Yes, Lean yes, Undecided, Lean no and No per bloc, with what each bloc
  wants. You can trade: riders, district projects (they cost budget), future votes,
  appointments, or a smaller bill.
- **As a legislator**, the same screen is your main tool. You're one of the votes, you can
  sponsor bills, and your bloc membership matters. Committee seats and chairs come with
  seniority and party standing.

### 5.5 Administration and appointees
- Executives appoint **department heads**: about 5 at city level (Police, Transit, Schools,
  Housing, Budget), about 8 at state level, and 15 departments plus key posts for the nation.
- Each is a **person card** with competence, loyalty, ideology and a hidden scandal risk.
  Above city level they need confirmation by the legislature.
- **Delegate** an agenda item to a department head to save your own time, at the cost of
  less control. Fire people (costs PC and makes the news) or back them up.
- Good people **follow you up the ladder**. Your city budget director can become your state
  budget director.

### 5.6 Forces around you
- **Media**: a news cycle of 2–3 dominant stories. Change the subject with speeches,
  announcements or trips. Local press at first, national press later.
- **Scandals**: escalate in stages: rumor, report, investigation, hearings, then
  recall, impeachment or indictment. At each stage you can get ahead of it, deny, stonewall or
  sacrifice someone. Low integrity makes every stage worse.
- **Interest groups and protests**: unions, business, advocates. They grow where policy goes
  against a group that cares. They can become an endorsement, or unrest.
- **Other governments**: the governor and the president above you, mayors and governors
  around you. Their party and their relationship with you affect aid, disaster help and
  endorsements.
- **Courts**: lawsuits against laws and actions. Federal court vacancies matter at the
  national level.

### 5.7 What changes at each level

| System | City | State | Nation |
| --- | --- | --- | --- |
| Indicators | ~6 | ~10 | ~18 + world |
| Legislature | 1 chamber, 3–4 blocs | 2 chambers, 4–5 blocs | 2 chambers, 6–8 blocs, filibuster |
| Appointees | ~5 | ~8 | 20+ |
| Budget | Must balance, depends on state aid | Must balance, depends on federal aid | Borrows, debt ceiling, independent Fed |
| Decision events per month (rough) | 2–3 | 3–5 | 6–10 |
| Extra systems | – | National Guard, state courts | Foreign policy and wars (public and private goals), Supreme Court, the Fed |

---

## 6. Campaigning (from Chronicle, extended)

Chronicle's campaign is its strong part. It stays, with three changes: it runs on the daily
calendar, it uses your **record**, and it scales from a ward to the 50-state map.

- **Running for office**: an **opening** card appears when a seat is up or vacant (retirement,
  scandal, term limit). You choose to file. Some jumps require leaving your current office
  (resign-to-run, as some states require), so a run is a real gamble.
- **Primary → general**: primaries matter when the seat is safe for one party. Party standing
  and the base's view of your record decide them.
- **The trail**: campaign actions that take days, scheduled across the areas of the race. Use Chronicle's events
  (rallies, town halls, TV, social, radio, door-knocking) and decision cards, opponents who act
  on their own calendar, fundraising, endorsements and debates.
- **Your record is ammunition**: every law and outcome from your past offices can be **run on**
  ("Crime fell 12% under my watch") or **attacked** by opponents. Each counts more where
  voters care about that issue.
- **Election night**: Chronicle's night, kept: waves of poll closings, the needle, area calls,
  night actions with tokens and items. Scale: wards → city → districts → state → **Electoral
  College** (270) for the presidency.
- **Voter model**: Chronicle's electorate (age × class × education × lean → stance and
  salience per issue) is used everywhere. It drives elections and how every law lands in
  each area.

---

## 7. Moving up, and failing

- **Your profile per area**: recognition and favorability are tracked across the city, the
  state and the nation. Governing well in a city builds a statewide profile slowly; a big
  success or scandal spreads further.
- **The next level unlocks** when an opening appears and you meet soft thresholds. The game
  shows your **odds before you file** ("Governor: 34% if you run now, 52% in 2 years").
- **Losing** is not game over. You can wait, take an appointment, run again or drop a tier.
  The career ends at age 80, with an unrecoverable scandal (conviction), or when you retire.
- **Scenarios** (later): Chronicle-style missions on the same engine, such as *Fix a bankrupt
  city in one term*, *Win the governorship from the minority party* or *Survive a hostile
  legislature*.

---

## 8. Events

- Target: about **300 at launch** (cities ~100, states ~80, nation ~120), growing toward 600.
  They're data, as in Chronicle.
- **Kinds**: crisis (storm, water main break, plant closing, pandemic, attack), scandal,
  opportunity (federal grant, bipartisan window), requests from blocs and interest groups,
  personal, and the opposition's agenda.
- **Triggered by the jurisdiction's state**: housing cost too high → tenant movement; deferred
  road budget → bridge closure. They're not only random.
- **Chains** that resolve months later. Some follow you to your next office.

---

## 9. Score

- **Report card per office**, a grade at the end of each term. It's built from the change in
  indicators, laws that stuck, crises handled, promises kept and approval when you left.
- **Career legacy**: the highest office reached plus the sum of your report cards. As
  president, a historians' ranking ("#12 of 47").
- **Career record**: every run is saved and comparable, as in Chronicle.

---

## 10. Presentation (laptop only)

- Designed at **1440 × 900**, using the width: no phone layout.
- **The office screen** (the same layout at every level, restyled per office):
  - **Left rail**: date, approval, PC, time slots, money, the next election.
  - **Centre**: switchable views: **Map** (wards / districts / states, with any indicator or
    approval), **Legislature** (chamber diagram and whip counts), **Budget**, **Team**
    (appointees and staff), **Pipeline** (laws over time), **World** (nation only).
  - **Right rail**: the next milestones and today's news.
- Keyboard shortcuts for views, and **Space** for Continue.
- **Text cap**: headline, one line and one big deciding number per card. Details on demand.
- **Visual tone**: decided at the art milestone. Chronicle's painted style is a candidate.

---

## 11. What we take from Political Chronicle, and what we fix

**Reuse (ideas, and where it fits, code):**
- Traits, backgrounds, 7 skills, people cards, trinkets, abilities, promises, integrity and
  party standing.
- The electorate model (`demographics.ts`, `opinion.ts`) and the 16 issues with 7-step stances.
- The campaign trail, opponents, fundraising, milestones and items, election night, the
  tracker map, scenarios and the career record.
- Engineering: seeded RNG, a reducer engine, data-driven cards, save migrations, a balance
  bot, and CI with deploy to GitHub Pages.

**Fix (Chronicle's governing):**

| Chronicle today | Political Science |
| --- | --- |
| Approval per area is the only lasting number, and it wears down every turn | Each jurisdiction has persistent indicators that drive approval |
| A decision card is an instant, flat approval nudge | Policies move indicators over months, with lags, ramps and implementation |
| Passage is one roll: chamber control + LAW + DIP | Blocs, whip counts, trades, committees, vetoes, courts |
| No city, state or national budget; "economy" means your campaign funds | A yearly budget cycle with a balanced-budget rule (city and state), aid, shutdowns |
| 4 staff roles that add skill points | Department heads with competence, loyalty and delegation, confirmed by the legislature |
| Events are mostly random | Events triggered by the jurisdiction's state, with chains |
| Legislators and executives govern the same way | Two distinct ways to play |
| US states are only names; NY is the only playable state | Data for all 50 states + DC (electoral votes, lean, demographics, map) |

---

## 12. Build plan

The order is **a vertical slice first**: a whole mayoral career step that is fun, then
climbing.

| # | Milestone | Playable result |
| --- | --- | --- |
| M1 | Repo setup: engine with the daily clock and Continue-until-event, inbox, calendar, saves, seeded RNG, laptop layout, CI + Pages. First content: a Watertown council member's term with council meetings and votes | **The clock runs and you vote** |
| M2 | Governing engine at **city** level: indicators, balanced budget, 30 city policies with delays, pipeline view | Run a city's numbers |
| M3 | City council as blocs: whip count, trades, veto | Pass laws through a real council |
| M4 | Department heads, city events (~60), media and scandals | **A full mayoral term** |
| M5 | **Council member chapter** (§14): ward race, voting and bargaining, own bills, ward service, career prep | **The opening chapter** |
| M6 | Campaign port from Chronicle on the daily calendar: mayoral race, election night, record-as-ammunition; state legislator play | **Council → mayor → re-election** |
| M7 | **State** level: governor, legislature, state budget and aid, ~80 events | Climb to governor |
| M8 | Congress: House and Senate as legislators | |
| M9 | **Nation**: the presidency, full economy, Congress as blocs, cabinet, the world, Electoral College night | Reach the White House |
| M10 | Report cards, legacy, career record, scenarios, balance bots, art pass | |

---

## 13. Decisions so far

| Question | Decision |
| --- | --- |
| Platform | Laptop only, 1440 × 900 |
| Time | Day by day, Continue until the next event (Football Manager style) |
| Geography | **New York** first, reusing Chronicle's districts and neighborhoods. Other states come later |
| Politics | Real parties, states and cities. **No real politicians** |
| Start | **Always as a city council member** (§14) |
| Repo | Work goes to `main` |

**M1 as built (Dec 2026):** Watertown, 7 wards and 7 seats; council meets on the 1st and 3rd
Monday; 22 council bills and 6 bills you can draft; 12 decision events; 8 actions; 5 city
indicators with delayed law effects; ward approval from your record (votes) and the city's
state. Election Day resolves on approval and money until the campaign arrives (M6). A balance
test checks that voting with your ward beats random voting, which beats doing nothing.

**M2 as built (Dec 2026):** the live clock (days visibly roll by at Slow / Normal / Fast /
Instant; Continue again pauses), vote deals (*Trade votes* action and the colleague-deal event:
each side owes a Yes; breaking your word costs integrity and the friendship), budget season (the
mayor proposes in April, you fight to write ward projects into it, the council votes at the
first June meeting, projects open months later with a ribbon cutting), 22 events. Feel and
UI follow the vendored game-dev skills in `.claude/skills/`: votes revealed seat by seat with a
stamped result, stats that tween and float their change, synthesized sounds on buses with a
volume slider, number keys for choices, a Reduce motion setting, and 15 px base text.

**M3 as built (Dec 2026): the first campaign.**
- *Standing across the city.* Every ward tracks how well it knows you and whether it likes
  you. Council votes echo citywide (each ward judges them by its own opinions); press,
  projects and campaign work move it. The Campaign tab shows it on a schematic ward map.
- *The mayor's race (November 2028).* On 12 January 2028 the mayor either retires (open seat:
  a council colleague and a self-funding car dealer run) or seeks another term. You can run
  then, or file until 1 June. Losing keeps your council seat.
- *Campaigning.* Rallies and door-knocking per ward, TV ads, attack ads (cost integrity).
  Weekly polls; opponents pick a move each week by utility scoring (rally where they're
  unknown, TV when they have money, attack when behind), mostly from September.
  A live televised debate in October with three styles.
- *Election night.* Wards report in half-hour waves from 8 pm with early returns that drift,
  calls per ward, a needle, and up to 6 volunteer teams to send where little is counted yet.
- *Council re-election (2030)* is now a real race: a challenger appears on 1 September.
- *Winning the mayoralty* ends the chapter (saved). The mayor's office is the next milestone.
- Measured: council re-election odds ~89% careful / ~40% random voting / ~7% idle; a
  campaigning council member wins an open mayoral seat about 5 times in 7, rarely against
  the incumbent.

**M4 as built (Dec 2026): the mayor's office.** Winning the mayoralty no longer ends the
game: you take the oath on 1 January.
- *Departments.* Police, Public Works, Parks & Recreation, Planning & Housing and Economic
  Development each have a yearly budget, a *need* (what keeps service steady) and a head.
  Every day each indicator drifts toward what its department can deliver:
  `50 + 30 × (funding/need − 1)` (capped), `+ 4.5 × (head competence − 3)`, minus a tax drag
  on jobs and affordability. Underfunding shows up over months, not overnight.
- *Money.* Property tax (mills × $1.3M), sales tax (tracks jobs), state aid and fees, against
  departments, fixed costs (pensions, debt, insurance), the running cost of every law and any
  borrowing. The reserve absorbs the balance daily; when it runs dry a fiscal emergency
  forces a choice: an emergency tax, across-the-board cuts or borrowing (adds yearly payments).
- *The budget.* On 1 April you write it: fund each department (±2.5% steps), set the tax rate,
  and watch the balance, each service's direction and the council forecast live. Blocs judge
  it by their priorities (progressives: parks and housing; business: development and low
  taxes; neighborhood: police, streets and low taxes) and their ward's priorities, and dislike
  deficits. A failed budget leaves the city on last year's numbers and marks your record.
- *The council across the table.* You no longer vote. You send bills (5 days of staff work),
  lobby and trade; members pass their own bills, which land on your desk: sign (the city judges
  the law; the sponsor owes you) or veto (5 of 7 override).
- *Directives.* Seven one-time mayoral directives act without the council; some draw lawsuits.
- *Team.* Heads have competence (1–5), loyalty and a hidden scandal risk. Candidates show only a
  range of stars. Scandals and resignations arrive as events; appointing costs 10 capital.
- *Approval* is tracked in every ward from how the city is doing (weighted by what each ward
  cares about), taxes, the reserve, your record and integrity. It feeds re-election in November 2032.
- *15 mayor events* (main breaks, record snow, state aid cuts, a police incident, union talks,
  a riverfront developer, a credit review, an employer shopping for a site, and more).
- Measured over a term (6 seeds each): a steady mayor (funds departments, hires well, proposes
  what the city wants, vetoes what it doesn't) ends at ~57% approval and is always re-elected;
  an austerity mayor whose budgets keep failing ~50% (83%); an idle mayor ~48% (33%).

Still open: whether to copy Chronicle's engine code into this repo (my suggestion) or share
it, and the final name.

---

## 14. The opening chapter: city council member

Every career starts on a city council. This chapter teaches the engine at its smallest
scale, so it has to be fun on its own.

- **Pick a city** (difficulty): **Watertown** (small, easy, 7 seats), **Buffalo** (mid-size,
  9 seats) or **New York City** (51 seats, hard, crowded field). Then pick a **ward** from
  Chronicle's neighborhoods.
- **Your first race** is a short ward campaign of about 4 months. It's the campaign tutorial.
- **Your job is voting.** At each council meeting (twice a month) the mayor and other members bring bills to the floor.
  You vote Yes or No, or **bargain** your vote: support for your own bill, a project for your
  ward, a committee seat. Every vote is recorded and your ward judges it.
- **Your own bills**: you sponsor small ordinances (a ward project, a local rule) and build a
  coalition of blocs to pass them. That's the bloc system at its simplest.
- **Ward service**: potholes, a school crossing, a zoning fight. Small events that build
  approval and name recognition.
- **Preparing your career** is half the chapter:
  - **Recognition** beyond your ward, through press, citywide issues and committee work.
  - **Relationships**: allies on the council, the party chair, unions, business.
  - **Money**: a war chest for a citywide race.
  - **Skills** trained through what you do (votes build LAW and DIP, press builds CHA).
- **The next step** comes when an **opening** appears (the mayor retires, faces a scandal or
  becomes beatable). You can also move sideways (council speaker, a state legislature seat).
  The game shows your odds before you file.
- **Length**: about 1–2 council terms (roughly 2–4 hours of play) before most players
  are ready to run for mayor.
