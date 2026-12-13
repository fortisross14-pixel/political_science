# Political Science: Design v0.6

> A political **career** game set in the United States. You start small, govern well and
> campaign well, and climb: council member → mayor → state office → governor → president.
>
> - **Campaigning and career** build on our own *Political Chronicle*.
> - **Governing** is an open, interlinked simulation in the spirit of "run the country" sims
>   such as *Project President*: you own the policy dials, and the place reacts.
>
> **Platform:** laptop only (1440 × 900). **Time:** day by day; Continue runs until something
> needs you.

---

## 1. Pillars

| Pillar | What it means |
| --- | --- |
| **You own the dials** | Every policy is a slider or a set of options: tax rates, department funding, zoning, policing, rent rules, edicts. You can move any of them, in any direction, at any time. |
| **Everything is connected** | Dials feed one simulation. Cut property taxes and more people want to move in; if you don't let anyone build, prices climb, renters are pushed out, and the town changes under you. |
| **Two audiences for every move** | Each change shows **people's support** (by group) and **council support** (by member) before you make it. What is popular is not always what works. |
| **You can go around the council, at a price** | Any change can be made by decree. The council's anger builds; past a point they censure you, then vote to remove you. |
| **The people can throw you out too** | Sustained low approval brings protests, then a recall. Elections do the rest. |
| **Doing little can be right** | A place that works starts in balance. Every change costs some goodwill (people dislike churn). In a healthy town the best mayor may be the one who fixes two things and leaves the rest alone. In a declining city, doing nothing is the slow way to lose. |
| **One engine, every level** | Town, city, state and nation run on the same model with different dials and different numbers. |
| **Readable** | The deciding number first; one line per card; details one click away. |

---

## 2. The universe

Five states, eleven places. States are real; towns and cities are fictional, so each can be a
clear archetype. Real parties, no real politicians.

| State | Place | What it is | Core tension | Difficulty |
| --- | --- | --- | --- | --- |
| **New York** | **Maple Hollow** (9,400) | Small, comfortable suburb | It works. Don't break it; neighbors fight every new building | ★ |
| | **Ashford Heights** (52,000) | Large inner suburb | Growth, traffic, high taxes, ageing pipes | ★★ |
| | **Pine Notch** (3,600) | Rural mountain town | Too few people, too many miles of road; the clinic is failing | ★★ |
| **Ohio** | **Millhaven** (140,000) | Industrial city in decline | Jobs leaving, shrinking tax base, a budget in the red | ★★★ |
| | **Oberfield** (31,000) | College town | Students vs homeowners: rentals, nightlife, who the town is for | ★★ |
| **Georgia** | **Oakmont** (210,000) | Fast-growing southern city | Low taxes, thin services, sprawl; the state limits what you may do | ★★ |
| | **Twin Forks** (18,000) | Very segregated town | Two towns divided by the railroad: services, policing, trust | ★★★ |
| **Washington** | **Port Sterling** (380,000) | Tech city, modern, progressive | Booming jobs, housing costs out of control, homelessness | ★★★ |
| | **Juniper Flats** (44,000) | Booming high-desert exurb | Growing faster than its roads and schools | ★★ |
| **Vermont** | **Granite Falls** (8,200) | Tiny state capital | Ageing, careful, well run; little money to spare | ★ |
| | **Sugar Gap** (4,900) | Ski resort town | Second homes and short-term rentals; workers can't afford to live there | ★★ |

**States matter already**: each sets state aid, a partisan lean, and **state law that locks
some local dials** (Georgia forbids local rent control, a local minimum wage and sanctuary
policies; Ohio forbids rent control and a local wage; Washington caps rent rules at
stabilization). Locked options show a lock and the reason.

Each place is data: population, groups, districts, starting conditions, starting policy
settings, yearly trends (a declining economy, booming demand), cost factors, a council and
a mayor.

---

## 3. People: six groups

Every place is a mix of the same six groups; districts have their own mix. A group has
priorities (what it cares about), a position on two axes (economic left–right, social
progressive–conservative, shifted by the place's lean), a share of homeowners, and a tolerance
for change.

| Group | Cares most about | Leans | Owns a home |
| --- | --- | --- | --- |
| **Working families** | Jobs, services, rent, safety | Left on money | 25% |
| **Middle-class homeowners** | Schools, safety, taxes, home values | Centre | 80% |
| **Affluent households** | Parks and quality of life, safety, schools, taxes | Right on money, liberal socially | 90% |
| **Retirees** | Health, safety, property tax, stability | Conservative, dislike change most | 80% |
| **Young adults** | Jobs, rent, nightlife, transit, climate | Progressive | 10% |
| **Business owners** | The economy, business tax, rules, roads | Right on money | 70% |

Each group has a **mood** (how life in the place is going for them) and an **approval of
you**. Mood comes from the indicators they care about, housing (owners like rising prices,
renters hate rising rents), their tax burden, how close the policy set is to their views,
visible homelessness and displacement, and **churn** (recent changes; fades over months).
Approval follows mood plus your **record** with that group: how they judged each decision you
made, fading over about a year.

Groups also **move**: when rents run far above normal, working families are pushed out and
affluent and young households replace them. The electorate you answer to changes.

---

## 4. The simulation

One model per place, stepped every day. A place that works starts **in balance**: with its
starting policies, every indicator sits at its target. Only trends, shocks and your changes
move it.

### 4.1 Indicators (0–100)
Economy · Safety · Health · Schools · Roads & utilities · Parks & amenities · Transit ·
Environment · Safety net · Cohesion · Trust in government.

Each drifts toward a **target** over months:

```
target = base(place) + funding effect(department level)
       + policy options in force + links from other indicators + yearly trend
```

- **Funding** has five levels (70% to 130% of need). Cuts hurt more than extra money helps.
- **Links** are what make it a system. Examples: the economy lifts safety and the safety net
  and hurts the environment; roads, schools, safety, parks and transit lift the economy; the
  safety net and cohesion lift safety; rent pressure and displacement erode cohesion and the
  safety net; population growth strains roads and schools.

### 4.2 Housing (the example loop)
```
demand  grows with: the place's trend, jobs, safety, schools, amenities, LOW property tax
        shrinks with: high prices
stock   grows with: zoning (moratorium → build by right) × how high prices are
        slowed by: rent control, affordable-unit mandates;  helped by: public housing money
price   follows (demand ÷ stock)²
```
- Rising prices: owners are happier, the tax base grows, renters suffer.
- **Displacement** starts when rents pass a threshold: working families leave.
  Rent rules and affordable mandates soften it and slow building.
- **Homelessness** follows rents, the safety net and the chosen approach.
- **Population** follows the homes that exist: block building and the town stops growing
  while prices climb.

So "cut the property tax, permit nothing" gives exactly what you'd expect: a boom in demand,
soaring prices, happy owners, displaced renters, and a different town five years later.

### 4.3 Money
Revenue: property tax (rate × value of all homes, so it rises with prices), sales tax
(follows the economy), business tax, fees, state aid. Spending: eleven funded services, the
running cost of policies, fixed costs (pensions, debt). The balance flows into the reserve
every day. An empty reserve is a **fiscal emergency**: raise taxes now, cut everything, or
borrow.

---

## 5. Policy: areas and dials

34 dials in 11 areas. Sliders have ordered levels; choices have named options. Every option
carries its effects on the model, a cost or revenue, a position on the two axes, and any
direct appeal to a group.

| Area | Dials |
| --- | --- |
| **Taxes & fees** | Property tax (7 levels) · Local sales tax · Business tax · Fines and fees |
| **Public safety** | Police funding · Fire & EMS funding · Policing style · Surveillance cameras |
| **Health** | Public health funding · Drugs and addiction (arrest / treatment / harm reduction) |
| **Social** | Social services funding · Homelessness approach · Local minimum wage · Immigration stance |
| **Housing** | Zoning (moratorium → build by right) · Rent rules · Affordable-unit mandate · Housing programs funding · Short-term rentals |
| **Education & youth** | Schools funding · Youth programs |
| **Parks & culture** | Parks funding · Libraries & culture funding · Nightlife |
| **Streets & transit** | Roads funding · Transit funding · Street design |
| **Economy** | Business regulation · Business incentives funding · Cannabis |
| **Environment** | Climate and green rules |
| **Civic & edicts** | Youth curfew · Where the money goes (by tax base / equal / by need) · Open government |

### 5.1 Before you move a dial
Pick any option and the game shows:
- **People**: support overall and by group. It combines their views (is the new option closer
  to what they believe?), their first-order self-interest (what they expect it to do to the
  things they care about), taxes and direct appeal. People judge the obvious effect, not the
  second-order one. That gap is the game.
- **Council**: how each member is likely to vote. A member weighs their district, their own
  views and their relationship with the sponsor.
- **Outlook**: the first-order effect on indicators, the yearly budget and housing.
- Any **request** it would satisfy, and any **state law** that blocks it.

### 5.2 Three ways to change policy
| Route | Who | Cost | Risk |
| --- | --- | --- | --- |
| **Send to the council** | Mayor | 8 capital; voted two meetings later; you can lobby, trade votes | It can fail |
| **Decree** | Mayor | 15 capital; takes effect today | Council anger; money matters may be struck down in court |
| **Sponsor** | Council member | 10 days of work, 25 capital | It can fail; the mayor may be against it |

The council also passes its own changes. As mayor you **sign or veto** them (two-thirds
override). As a council member you **vote** on everything.

### 5.3 The council's patience
Every decree raises **council anger** (more if they would have voted no; more for taxes and
budgets, which are the council's power). Vetoes add a little. It cools slowly.
- **40**: a public warning.
- **60**: **censure**. Your proposals get a harder hearing.
- **80**: a **removal hearing** in 30 days. Two-thirds of the council removes you. Members
  vote on anger and on how they feel about you personally.

### 5.4 The people's patience
- A sizeable group below 25% approval **protests** (meet them, ignore them, or crack down).
- City approval under 30% for 45 days starts a **recall**; the vote is 60 days later.
- Elections every four years judge you district by district.

### 5.5 Requests
Groups and council members bring **requests**: "Retirees ask for a lower property tax",
"Council Member Ruiz wants more transit money for the East Side". They are generated from
what that group or district would gain most. Meeting one earns goodwill with them; letting it
lapse costs a little. You can't meet them all, and many contradict each other.

---

## 6. The seats (one system, different chairs)

| Seat | What you do with the dials | Who you answer to |
| --- | --- | --- |
| **Council member** (start) | Vote on every change; sponsor your own; lobby and trade | Your district |
| **Mayor** | Propose, decree, sign or veto; manage money; handle events and requests | The whole place, by group and district |
| **State legislator / Governor** (next) | State dials: income tax, school aid, Medicaid, highways, state police, preemption of local dials. Towns and cities are the constituencies; their mayors bring requests | A district / the state |
| **U.S. House / Senate / President** (later) | National dials: federal taxes, defense, health, immigration, trade, foreign policy; Congress as blocs; the 50 states as constituencies | A district / state / the nation |

A career moves up when a seat opens: from council to mayor (the 2028 election), later from
mayor to state office in the same state, then national office.

---

## 7. Time

Day by day, Football Manager style. **Continue** rolls the calendar until something needs
you: a council meeting with votes, a bill on your desk, a request, an event, a finished
action, a hearing, election night. Actions (coffee with a member, a town hall, a canvass)
take days and are scheduled on the calendar. The council meets on the 1st and 3rd Monday.

---

## 8. Campaigns (from Political Chronicle)

Recognition and goodwill per district; polls every Monday; opponents who choose moves by
utility scoring; rallies, door-knocking, TV and attack ads; a televised debate; election
night with districts reporting in waves, calls, a needle and volunteer teams. An incumbent is
judged on approval, district by district, so the record is the campaign.

---

## 9. Presentation

- **Policies** screen: areas across the top; each dial is a track of options with the
  current one lit, pending changes marked, locked options shown. A side panel shows people,
  council and outlook for the option you are considering, with the buttons to act.
- **City** screen: indicators with where each is heading; housing (demand, homes, prices,
  displacement, homelessness); money in and out; population.
- **People** screen: the six groups (share, mood, approval of you, what they care about) and
  the districts.
- **Council** screen: members, relationships, anger meter, the agenda with vote forecasts.
- Feel: tweened numbers, a seat-by-seat vote reveal with a stamped result, sound, reduced
  motion option (vendored game-dev skills in `.claude/skills/`).

### The look: "The Official Record"

The game is paper on the office-holder's desk: forms, memos, ballots and rubber stamps.
All of it lives in `src/ui/styles.css`; the colours are variables at the top of that file.

- **Colours:** white paper on a grey-green desk, black ink, ballpoint blue for everything
  the player marks or owns, rubber-stamp red for bad news and opponents, green ink for good
  news, highlighter yellow for a number that just changed. No rounded corners anywhere.
- **Type:** Besley (a sturdy slab) for titles, big figures and stamps; Public Sans (the
  typeface of U.S. government forms) for everything else. Both ship with the game in
  `src/ui/fonts/`, so nothing is loaded from another site.
- **Layout:** a letterhead with a double rule, a row of form boxes for the figures, folder
  tabs down the left, sheets of paper in the middle.
- **Dials** are ballot questions: an oval per option. The law today is filled in black, your
  choice fills in pen blue, a change on its way has a dashed oval.
- **Decisions** arrive as a memo addressed to you, with tick boxes. The tick is drawn before
  the memo leaves.
- **Results** are rubber-stamped (PASSED, FAILED, the legacy grade).
- **Elections:** you are pen blue, the main opponent stamp red. The 50 states and D.C. are
  laid out as a tile map, roughly where they sit in the country.
- **Motion** is quick and quiet (about 120–260 ms, no bounce) and all of it switches off
  with "Reduce motion" or the system setting.

---

## 10. Build plan

| # | Milestone | Status |
| --- | --- | --- |
| M1–M4 | Daily clock, council seat, campaigns, election night, a first mayor's office (Watertown) | Done; superseded by M5 |
| **M5** | **The policy engine**: places and states as data (11 places), six groups, the linked model with housing and money, 34 dials, people and council support, council route / decree / sponsor, anger and removal, protests and recall, requests, both seats on the same engine | **Done** (§12) |
| **M6** | **Appointees** on the new engine at every executive level (competence, loyalty, scandals, confirmation) | **Done** (§14). More events per place and landmark projects are still open |
| **M7** | **State level**: 32 state dials, a legislature that votes by seats, governor and state senator in all five states, a mayor's run for governor | **Done** (§13) |
| **M8** | **National level**: 30 national dials, Congress as six caucuses, the 50 states and the Electoral College, president and U.S. senator, a governor's run for president | **Done** (§14) |
| **M9a** | **Legacy scoring**: every office graded, a historians' ranking for presidents | **Done** (§14) |
| Next | **Visual pass**, then **balance pass** (the owner's order). After that: scenarios, primaries, two chambers | |

---

## 11. Decisions so far

| Question | Decision |
| --- | --- |
| Platform | Laptop only |
| Time | Day by day, Continue until the next event |
| Politics | Real parties and real states; fictional towns and politicians |
| States | New York, Ohio, Georgia, Washington, Vermont |
| Start | Council member by default; any seat at any level can be chosen at the start, for jumping straight into governing |
| Repo | Finished work goes to `main` and deploys to GitHub Pages |

---

## 12. M5 as built (December 2026)

**Code map.** `src/world/` is the universe and the model: `places.ts` (5 states, 11 places),
`groups.ts`, `levers.ts` (34 dials), `model.ts` (indicators, housing, money, mood),
`politics.ts` (people's and council support). `src/engine/` is the game: `sim.ts` (clock,
council, decrees, patience, requests, events, actions), `campaign.ts`, `core.ts`.

**Numbers that matter** (all tunable in `model.ts` and `sim.ts`):
- Funding effect on a service: +5.5 / +10 points at 115% / 130%; −10 / −22 at 85% / 70%.
- Housing: build rate per zoning level 0 / 0.25 / 0.6 / 1.4 / 2.4% a year × (price/100)²;
  each property-tax step moves demand 0.6% a year; price follows (demand/stock)².
- A change adds 0.6 churn per step (fades with a 139-day half-life).
- Council anger: decree +8 to +22 (×1.5 for taxes and budgets), veto +3, −0.04 a day.
- Your record with a group fades with a 173-day half-life.

**Measured** (automated play, 3.6 years as mayor, only answering what comes up):
healthy towns end at 65–66% approval (Maple Hollow, Granite Falls); Millhaven 51%,
Oberfield 54%, Port Sterling 57%. In Port Sterling over five years, "rock-bottom property
tax + building moratorium" takes home prices from 158 to about 217 and working families'
mood to the teens; "build by right" brings prices to about 137. A mayor who decrees
whatever the council likes least is warned, censured and removed within three years; one who
taxes hard and guts services is recalled. A decree cutting Port Sterling's property tax to
the bottom opens a $200M hole and a fiscal emergency in seven months.

**Not in yet / changed from earlier milestones:**
- Department heads (competence, loyalty, scandals) are out until M6; so are ward projects and
  the April budget season (taxes and funding are dials you can move at any time; the yearly
  balance and the reserve keep score).
- Watertown is gone; every place uses the same engine and both seats.
- State and national levels are designed (§6) but not playable. States already act through
  aid and through laws that lock local dials.
- Old saves don't load; the game starts a new career.

---

## 13. The state level, as built (December 2026)

The same engine, one size up. A state is a place like any other (`src/world/statehouses.ts`),
with its own dials, its own numbers, and regions instead of districts.

**Regions and the legislature.** Each state has 5 to 7 regions (New York: the city, Long
Island, the Hudson Valley, the Capital Region, Central and Western New York, the North
Country). Each sends a **delegation** with a number of seats (New York 63, Georgia 56,
Washington 49, Ohio 33, Vermont 30) and its own political tilt. Votes are counted in seats: a
majority passes, two-thirds overrides a veto or removes a governor. Our eleven towns sit inside
their regions, and their **mayors bring requests** to the governor.

**32 state dials in 11 areas:**

| Area | Dials |
| --- | --- |
| Taxes | Income tax (7 levels, none to 10%) · who pays it (flat, graduated, millionaires' surcharge) · state sales tax · corporate tax |
| Crime & justice | State police & prisons funding · sentencing · gun laws |
| Health | Hospitals funding · Medicaid (minimum, expanded, public option) · abortion law |
| Work & welfare | Welfare funding · minimum wage (federal to $18) · unions |
| Housing | State housing law (leave it to towns → override local zoning) · rent control law · housing funding |
| Education | School aid · public universities · school choice |
| Parks & land | State parks funding |
| Transportation | Highways · transit aid · gas tax |
| Economy | Regulation · business incentives · cannabis · gambling |
| Energy & climate | Energy policy (drill and burn → carbon-free by 2040) |
| Government | Aid to cities and towns · voting rules · open government · immigration stance |

**What is new in the model.** An **income tax**: it is the largest source of money in most
states (half of New York's revenue), it falls hardest on the affluent and on business, and
each point costs the economy 1.2 points and slows the number of people moving in. State
budgets are far bigger and are mostly health and school aid. **Washington's constitution bars
an income tax**, so that state lives on a 7% sales tax; other constitutions can lock dials the
same way.

**The seats.** State senator (one seat in your region's delegation; you vote, sponsor, trade)
and governor (propose, decree, sign or veto; censure and impeachment by the legislature;
recall by the people). Both can be chosen at the start.

**The ladder.** Legislators' and executives' elections alternate, so running for the next
office never costs you the one you hold:

| You are | Your own election | The next office | Its election |
| --- | --- | --- | --- |
| Council member | 2030 | Mayor of your town | 2028 |
| Mayor | 2028 | Governor of your state | 2030 |
| State senator | 2028 | Governor | 2030 |
| Governor | 2030 | (President: M8) | |

A mayor's campaign for governor is statewide: you are known in your home region and almost
nowhere else, your approval as mayor travels with you, and the sitting governor may or may not
run again. Winning moves you to the state on 1 January.

**Events.** 12 for governors (blizzards, hurricanes and fire seasons by state, a chip maker
shopping for subsidies, rural hospitals closing, a teachers' strike, a town asking for a
bailout, a prison riot, a windfall) and 5 for legislators. The treasury cost of event choices
is scaled by one number (`EVENT_COST` in `src/data/events.ts`).

**Measured** (hands-off governors, 3.6 years): approval 58–62% in every state; New York's home
prices drift from 140 to 138 as people leave, Georgia's rise from 105 to 114.

**Not yet:** a state's dials don't change what its towns may do while you play (state law
locks are fixed at the start); only one chamber is modelled; department heads and a budget
season are still to come at every level.

---

## 14. The presidency, appointees and legacy, as built (December 2026)

### 14.1 The nation is the same engine, one tier up

| Piece | Town or city | State | Nation |
| --- | --- | --- | --- |
| Executive | Mayor | Governor | President |
| Lawmakers | Council, one seat per district | Legislature, seats by region | Congress: 535 seats in six caucuses |
| Constituencies | Districts | Regions | The 50 states and D.C. |
| Dials | 34 | 32 | 30 |
| Money | Must balance; an empty reserve is an emergency | The same | Runs on debt; pays interest; debt-ceiling fights |
| Election | Popular vote | Popular vote | Electoral College, 270 to win |

**National dials (30, in 11 areas):** taxes and trade (income tax, who pays, corporate tax,
tariffs), defense and the world (defense budget, posture, border), health (Medicare and
Medicaid, coverage, abortion law), work and retirement (Social Security and welfare,
retirement age, minimum wage, immigration), housing, education and science, public lands,
infrastructure, economy (regulation, industrial policy, cannabis), energy and climate,
government (aid to states, voting rules, open government).

**A twelfth indicator, standing in the world,** exists only at this level. It moves with
defense, posture, trade and events, and feeds the economy and safety.

**Congress** is six caucuses that vote as weighted blocs: Progressive Caucus (100), Mainstream
Democrats (140), Blue Dogs (28), Problem Solvers (32), Mainstream Republicans (160), Freedom
Caucus (75). A change needs 268; removal needs two-thirds. You lobby and trade with the six
leaders. A U.S. senator holds one of those seats and answers to one state.

**The debt.** The country starts about six years of revenue in debt and about 29% short every
year. Interest is a spending line that grows with the debt. Rising debt drags the economy, and
every 0.6 years of revenue added triggers a debt-ceiling fight: trade it for cuts, demand a
clean raise (Congress fumes), or go to the brink (markets and standing suffer).

**The Electoral College.** Each state leans by its own tilt and mix of people. A presidential
race is a two-way race decided state by state; party counts for more and personal standing for
less than in a local race. Measured in test games: a president at 50% approval wins narrowly
(about 51% of the vote, around 290 electoral votes); at 44% loses (about 47%, around 190); at
56% wins comfortably (about 54%, around 375). Election night shows all 51 tiles, called votes
on a bar with the 270 line, and volunteers are sent by clicking a state still counting.

**Events (11 national):** an ally under threat, an attack at home, recession, hurricane,
outbreak, a court ruling, a government shutdown, a trade war, a border surge, a summit, the
debt ceiling.

**Two terms.** A president who wins twice serves out the second term and the career ends there.

### 14.2 The full ladder

| You are | Your own election | Next office | Its election |
| --- | --- | --- | --- |
| Council member | 2030 | Mayor | 2028 |
| Mayor | 2028 | Governor of your state | 2030 |
| State senator | 2028 | Governor | 2030 |
| Governor | 2030 | President | 2028 |
| U.S. senator | 2030 | President | 2028 |
| President | 2028 | (two terms, then history judges) | |

### 14.3 Appointees (every executive)

Five posts for a mayor and a governor, six for a president (the cabinet adds a Secretary of
State). Each holder has competence (1–5 stars), loyalty and a hidden risk of scandal. Each star
above three lifts the services they run by 2 points; each below drags them; an empty post costs
4. Candidates show only a range of stars until hired. Naming someone costs 10 political capital.
At state and national level the lawmakers confirm, and an angry body refuses picks. Scandals
and resignations arrive as events.

### 14.4 Legacy

Every office you leave is graded A to F. For an executive: services and the economy (30%),
approval (25%), money or debt (15%), the cost of a home (10%), integrity (10%), and how you
worked with the lawmakers (10%). A legislator is graded on approval at home, integrity and
standing with colleagues. The career grade weighs higher offices more, and a president gets a
historians' rank from 1 to 47. The Legacy tab shows the grade as if you left today.

---

## 15. Requirements check (December 2026)

Everything the owner has asked for so far, and where it stands.

| Asked for | Status |
| --- | --- |
| United States only | Done |
| A career: start small, govern well, campaign well, move up | Done: council → mayor → governor → president, with legislator seats at state and national level |
| Laptop only | Done (1440 × 900) |
| Day by day, Continue until the next event, actions and vote milestones | Done |
| New York first; real parties; no real politicians | Done (fictional towns and people in real states) |
| Start as a council member, voting and preparing a career | Done (the default start) |
| Game-dev skills in the repo | Done (`.claude/skills/`) |
| The executive's job is the heart of the game | Done at all three levels |
| Open systems: sliders and multi-option dials, taxes you own | Done: 96 dials across the three levels |
| Property tax ↔ demand ↔ building permits ↔ prices ↔ gentrification | Done (§4.2) |
| Areas: security, health, social, parks, taxes, edicts and more | Done: 11 areas per level |
| Every change shows support among the people and the lawmakers | Done |
| Move dials in several directions | Done |
| Go around the lawmakers, at a price that ends in removal | Done: warning, censure, removal or impeachment |
| Act against the people and be thrown out | Done: protests, recall for mayors and governors, defeat at the polls |
| Doing little can be right for a place that works | Done, and covered by a test |
| Seven named kinds of town and city | Done: Maple Hollow, Ashford Heights, Pine Notch, Millhaven, Port Sterling, Oberfield, Oakmont |
| Five states (New York, Midwest, South, West, a small one), about ten places | Done: 11 places |
| Then the presidency | Done (§14) |
| Each level has its own laws, people and requests | Done |
| Appointees, legacy score (from the first design) | Done (§14) |

**Thin or missing, to be honest about:**

- **One chamber everywhere.** No House and Senate, no filibuster. Congress is six blocs.
- **No primaries.** A presidential run goes straight to the general election.
- **The world is one number.** Standing in the world, two dials and a handful of events; no
  individual countries, wars or treaties.
- **Courts** only strike down decrees on money. No judges to appoint.
- **Levels do not talk during play.** A state's limits on its towns are fixed at the start;
  when you move up, the place you left stops being simulated.
- **Ladder gaps.** No U.S. House seat; a council member cannot move to the state senate; a
  governor cannot run for the U.S. Senate.
- **No budget season, no scenarios, no art.** Budgets are dials you move at any time.
- **Balance** has had its first full pass (§16); what is still outside its target is listed
  there.

---

## 16. Balance pass (December 2026)

Measured with bots (`src/engine/bots.ts`) playing full terms in the 11 towns, the 5 states
and the nation, several seeds each. `src/engine/balance.test.ts` holds 17 guard tests with
wide bands so later changes cannot quietly undo this.

### What changed

- **Support weighs money.** People and lawmakers now read the budget number. A change that
  digs the yearly gap deeper loses support, more so in a place that is visibly broke;
  closing a gap earns some. Retirees and homeowners mind red ink most, the young least.
  Views also level off, so no change is loved or hated without limit. The Policies screen
  says when the budget is costing a change support.
- **Approval moves votes less steeply:** about 1.3 vote points per approval point (was 2.4).
- **Campaign money is scaled to the office:** one unit is $1 in a town, $200 in a state,
  $20,000 in a presidential race (`moneyScale`, `fundsLabel` in `src/engine/core.ts`). A
  message explains the change when you enter or leave a bigger race.
- **Decrees escalate.** One a year never draws a warning; four in a year reach censure. A
  veto costs far less than a decree.
- **Fiscal emergencies are no longer free.** The hole becomes bonds with yearly payments,
  and a third loan is refused.
- **Events:** the same event cannot return within 300 days; the most punishing options were
  softened; legislators get more votes to cast.
- **Legacy grades** count emergencies, debt and censure.

### Results

| | Before | After |
|---|---|---|
| Federal income tax to zero | 81% of people, 83% of Congress | 53% of people, 37% of Congress |
| Most / least popular opening move, any place | 98% / 2% | 67–74% / 15–23% |
| Idle executive re-elected (town / state / nation) | 68% / 47% / 0% | 57% / 80% / 40% |
| Sensible executive re-elected | 77% / 67% / n.a. | 89% / 88% / 5 of 5 |
| Giveaway populist re-elected | 100% | 25% / 8% / 0% |
| Rules by decree | removed 11 of 44 | removed 42 of 44 towns, 23 of 25 states, 5 of 5 nation |
| Legislator voting with the district / at random / idle | 100 / 17–33 / 8–17% | town 92 / 56 / 39%, state 100 / 61 / 28%, nation 100 / 33 / 0% |
| President at 45 / 50 / 55% approval | n.a. | 195 / 319 / 376 electoral votes |
| Hands-off budget drift per year (town / state) | −2.5% / −1.9% of revenue | −1.8% / −0.9% |

### Still outside its target

- An idle governor is re-elected 80% of the time (target 35–60%): states start healthier
  than towns.
- Running for the next office with a good record wins 75–100% for mayor to governor and
  governor to president (target 50–65%).
- Legislators who vote with their district win 92–100% (target 80–90%).
- A giveaway populist in a town grades C, not D: the council blocks most giveaways.
- The harshest event options at state and national level cost 8–10 approval points.
- An idle local legislator gets about two decisions a month, the low end of the target.


## 17. Depth pass: areas, measures, interest groups, you and your staff (December 2026)

Built after the first full play-through. The layout changed with it.

### Layout

- **Home.** Three save slots. "Home" in the corner of the game goes back there at any time;
  the career is saved as you leave.
- **Tabs.** Inbox, Calendar, City Hall (the Capitol, the White House), People, You, My team,
  Campaign, Legacy.
- **Calendar.** Replaces the old Actions list. Three parts to a day (morning, afternoon,
  evening). Pick a day, click a free part, choose what to do. Activities started from other
  screens take the next free part.
- **City Hall.** Three sheets: *The city* (area cards and the comparison with the other towns
  in the state), *Legislation* (the council's patience, what is on the agenda, members, recent
  votes) and *Interest groups*.
- **Inbox impact.** A finished activity lists what it changed, before and after.

### Areas and measures (towns and cities)

- Clicking an area opens its window: score, month-by-month trend, rank in the state, the finer
  scores it is made of, who is content, who has a stake, and every measure in the area.
- About 85 measures on top of the 34 dials, in seven kinds: budget, tax rates, rules,
  contracts, programs, facilities and building projects.
- **Programs** can run citywide or in chosen districts. A citywide program replaces the
  district ones.
- **Facilities** (schools, clinics, stations...) are counted per district.
- **Building projects** (a rail line, a subway, a college campus) are borrowed for at once and
  open after their months of construction. Availability and cost depend on the size of the place.
- **Districts** see what is put on their doorstep: a district's approval includes its own
  programs and facilities.
- **Ranking.** Each area is ranked against the other towns of the state. A place near the top
  for schools or safety draws people in, which lifts home prices, rents and the tax base.
- **Credit.** Proposing something a group wants earns a little with them; getting it enacted
  earns the rest.
- State and national area windows show their existing dials; the deeper measures are local.

### Interest groups

- 22 named groups across the three tiers (unions, business, a hospital system, landlords,
  tenants, civic groups...), each with things it wants and a standing with you.
- They approach with money and political capital for a result by a deadline. The money is
  yours when you accept; they judge only the outcome. Deliver and they remember it at the next
  election (endorsement, money); fail and it costs standing and integrity.
- "Take a meeting" on the calendar hears a proposal from a group, a set of voters or a district.
- Lobbying a colleague can push for or against a bill, and can be backed with your own money.

### You

- Character: name, age (the law's minimums apply: 30 for governor or U.S. senator, 35 for
  president), gender, party, one of ten backgrounds.
- Eight skills from 1 to 20: charisma, oratory, attractiveness, intelligence, negotiation,
  legal, social and economic knowledge. You start at 3, the background adds up to 6 to its
  main strength, and 8 spare points finish the sheet: at most two skills above 10, none above 13.
- **Par rises with the office:** 6 for a council member, 9 for a mayor or state senator, 12 for
  a governor or U.S. senator, 15 for a president. Every effect is measured from par, so skills
  that were fine in a town hall are a handicap in the White House.
- **Growth:** your three best skills are your strengths and can reach 20; the rest learn at
  half speed and no course takes them past 10. You learn by doing (each activity, each bill in
  its area) and from courses: +2 a course below 10, +1 from 10, +0.5 from 14, +0.25 from 17.
  What you lack, advisors add.
- What they do: bigger lobby deals (intelligence, negotiation); voters warm faster (charisma,
  negotiation); your bills start likelier (knowledge of the area, oratory); fundraisers raise
  more (charisma, oratory); lobbying lands harder (charisma, attractiveness); measures you
  write do more good and less harm (intelligence, knowledge of the area).
- Courses take a part of every weekday for two to four weeks and cost money.

### My team

- No positions at the start. **Create new position**: kind (manager, advisor, assistant,
  temporary contract), job, seniority (junior, experienced, senior). Résumés arrive within a
  week; you see a star range, the salary asked and any group of voters the person is trusted by.
- Several people can hold the same job. The second adds about 60% of the first, the third
  about a third.
- Salaries (about $400, $900 or $2,000 a month in a town; 30 times that in a state, 600 times
  in Washington) are paid from the war chest on the 1st. A first missed month is forgiven;
  after a second the person leaves.
- An advisor adds about 2, 3 or 5 to 6 points to a skill, by seniority and stars.
- Jobs: chief of staff (lifts everyone else), campaign manager, finance director, legislative
  director, press secretary; legal, economic, social and policy advisors; personal assistant,
  community liaison, speechwriter; personal trainer and stylist, speech coach (three-month
  contracts that leave half a point behind).
- Advisors add to your skills; a person's own standing adds approval among their voters.
- An office has room for 3, 6, 9 or 12 positions (council member, mayor or state senator,
  governor or U.S. senator, president). Most jobs open from mayor or state senator.
- **People you served with.** Every colleague is known for one skill (shown on the Legislation
  sheet). When you move to a bigger office they go into your address book, and the ones you
  got on with can be hired directly, at a known quality, with no posting.
- Executives still appoint department heads or a cabinet on the same page.

### Not yet

- Voters are grouped by the six groups, not by gender, so a hire's pull is with one of those groups.
- Colleagues can be hired only after you leave the office you shared.

## 18. What each level alone does (December 2026)

The three levels now differ in systems, not only in scale. Nothing below is shared between them.

### A town or city

Districts, neighborhood facilities, local programs, the housing loop, and ranking against the
other towns of the state (section 17). No headline numbers.

### A state

- **Headline numbers** (`src/world/macro.ts`), each trailing a target set by the state as it
  stands, the measures in force and the business cycle: job growth, unemployment, people
  moving in from other states, the poverty rate, the uninsured, people in prison, the pension
  fund, and the credit rating.
- **The pension fund** is a stock: it runs down unless the yearly payment is made, and can be
  caught up at a price. **The credit rating** follows reserves, the yearly balance, debt and the
  pension fund, and sets what the state pays to borrow for everything it builds.
- **About 55 state measures** on top of the 32 dials: programs that can be aimed at regions
  (state police surge, bridge repairs, aid for struggling school districts, addiction
  treatment), institutions counted region by region (prisons, regional hospitals, university
  campuses, community colleges), megaprojects (interstate widening, high-speed rail, a port, a
  megasite, wind and solar, a nuclear plant), contracts (troopers, state employees, teachers),
  and laws (bail, paid leave, non-competes, redistricting, a carbon price).
- **Finer scores of its own** (33, such as rural hospitals, prisons and re-entry, public
  universities, bridges, the rural economy, health of town budgets) and a **ranking against the
  other 50** on every area and every headline number. The other states are sketched from
  what kind of state each is and how it votes.
- **Its own stories:** a national recession reaching the state, a rating-agency warning, the
  pension fund running dry.

### The nation

- **Headline numbers:** economic growth, unemployment, inflation, the trade balance, military
  strength (with the debt and world standing as before). Growth, jobs and prices answer to the
  business cycle and to what you do; they move approval directly.
- **About 55 national measures:** trade agreements, Buy American, export financing, a carbon
  border tax; a shipbuilding program, missile defense, forces overseas, cyber command, foreign
  aid, veterans' care; drug prices, Social Security's shortfall, a jobs guarantee, paid leave;
  the central bank (growth and jobs now against prices later); chips, antitrust, farm supports;
  a research moonshot, the Moon; rebuilding the interstates, national high-speed rail, the
  grid, the ports; clean power, a carbon tax; and more.
- **War and peace** (`src/engine/wars.ts`), for the president alone. A crisis abroad offers
  five answers: stay out, arms and advisers, air and naval strikes, ask Congress for ground
  troops, or send them on your own authority. A war then runs month by month on military
  strength, the level of commitment and public support, costing money and lives, until it is
  won, settled, abandoned or lost. You can escalate, draw down, seek a settlement, ask Congress
  to authorize it, or withdraw. Crises come sooner when the country looks weak.
- **Judged over time.** The numbers are counted from the day of the oath, recorded every
  1 January, and shown year by year on the Legacy page. They are a fifth of the historians'
  score, and the wars move it directly.
- The nation is not ranked against anyone; it is measured against itself.

## 19. Initiatives, plans, works and your record (December 2026)

### The area window

- It opens on **the area at a glance**: one card for each part of the area (for transit: buses,
  rail, bikes and walking, stops and stations, plus money, rules and contracts), with its
  score, its rank, how many measures are in use, and what is being built or waiting for a vote.
- **See details** opens one part: every measure that belongs to it.
- Budgets, tax rates, rules, contracts and simple programs are still set with ovals.
  Initiatives, facilities and building projects are **planned**.

### Initiatives

- Every program that used to be "yes or no, here or everywhere" is now an initiative: decided
  district by district (region by region in a state), at a **level of scope**. Bike lanes run
  from "only main streets" to "most of the grid"; lead pipes from "schools and day cares" to
  "every pipe". The first level does the most for the money.
- Some depend on others: a bike share needs bike lanes at "main streets and connectors" in the
  same district. Without them it opens at about a third of what it could, and is reported as a flop.
- New in transit: bike lanes and bike share are separate, and transit's parts are buses, rail,
  bikes and walking, and stops and stations.

### A plan

- **Where and how far:** a slider for each district, and one that moves them all.
- **Who delivers it** (where there is a choice): run it yourselves, or find a partner who pays
  most of the set-up, costs less to run, and achieves a little less.
- **How well:** basic, standard or premium. Premium does about a fifth more and costs about a
  third more to set up and to run.
- **How fast:** rush it (60% of the time, 15% dearer), normal, or spread it out (60% longer,
  less each month, 7% more in the end).
- The plan is one decision: one vote in the council, one decree, or one bill to sponsor. The
  outlook, public support, interest groups and the vote count are shown for the whole plan.
- Under the hood a plan is a dial of its own whose id carries everything in it
  (`src/world/levers.ts`), so proposals, votes, lobbying, requests and decrees all work on it.

### Works

- An approved plan is built over its months and **paid for out of the budget while the work
  lasts** (a "works" line in spending). Megaprojects passed directly by the council are still
  borrowed for.
- About once in nine months of work something goes wrong: the bids come in high, the work
  falls behind, or the neighbors object. You choose between money (pay from the reserve),
  time (it opens late) and quality (it opens on time, about a tenth less good).
- When it is finished the districts move to their new levels, built to the plan's terms.

### Your record, area by area

- Each area has a grade from A+ to F and a place between progressive and conservative. Both
  start blank ("N/A", in the middle).
- Proposing something moves them a little (1.5 points); getting your own measure enacted moves
  them a lot (5); delivering works on time and as designed adds 3.5, late 1, cheapened less;
  a failed proposal costs 1.5 and a flop 5. A legislator's votes count for a little.
- What actually changed in the area on your watch is added in proportion to how much of it was
  your doing.
- Where you stand moves with the side each measure takes.
- **It moves voters:** each group weighs your grade in the areas it cares about, and likes you
  more when you stand where it stands there. It is worth up to six points of approval with a
  group, and it follows you to every office you run for.
- Shown on the You page (all areas) and at the top of each area window.
- A governor is expected to have a record: from the second year, having nothing of your own
  passed or delivered in the areas a group cares about costs up to four points with that group.
  Towns are exempt (a town that works can be left alone), and so is the president, who is
  already judged on the nation's numbers.

### Balance after this pass (bots, first term)

| Office | Left alone | Careful | Giveaways |
|---|---|---|---|
| Mayor (5 places, 2 seeds) | 80% re-elected, approval 57 | 90%, approval 64 | 70%, approval 63 |
| Governor (4 states, 2 seeds) | 50%, approval 53 | 100%, approval 63 | 25%, approval 51 |
| President (5 seeds) | 20%, approval 44 | 100%, approval 54 | 0%, approval 24 |

Open: a mayor who hands out giveaways now survives more often than before, because each
initiative step is small; and a careful governor or president is never beaten by these bots.


## 20. Balance pass: winnable, not easy (December 2026)

Measured with bots over 12 to 24 first terms for each row (several places and seeds).

### What was wrong

Careful play could not lose above town level: careful governors and presidents were
re-elected 100% of the time, senators who voted with their state 100%, council members 94%.
Giveaway mayors won 79%. Running for president from a governor's mansion worked 65% of the time.

### What changed

- **The bar for incumbents.** A serious opponent now starts ahead of where your approval alone
  would put you: a little in a town, more across a state, most for a seat in Congress
  (`CAMPAIGN.bar`).
- **Bigger arenas are harder to move.** Votes follow opinion less sharply in a statewide race
  or a Senate race than in a town (`CAMPAIGN.temperature`), so approval and campaigning each
  buy less there.
- **Presidents.** A sitting president starts each state further behind (`ecFatigue` 0.02 to
  0.10), and the whole country can swing by a few points on election night beyond what the
  polls showed (`swing`). The odds shown during the race include that uncertainty.
- **Running for president** from outside: the other party's head start went from 0.06 to 0.12.
- **Challengers for a seat vary more** in a state legislature or in Congress: now and then a
  star makes a real race of it (`seatSwing`).
- **Governors with no record** lose up to 2.5 points with a group (was 4).
- The giveaway bot now picks the biggest popular giveaway, as it was meant to; it had been
  picking cheap ones, which is simply sensible play.

### Where it stands

Share of first terms that end in re-election:

| | Does nothing | Campaigns only | Careful and campaigns | Giveaways |
|---|---|---|---|---|
| Mayor | 50% | 71% | 79% | 8% |
| Governor | 10% | 55% | 80% | 0% |
| President | 0% | 5% | 70% | 0% |

| | Votes with home | Votes at random | Never votes |
|---|---|---|---|
| Council member | 89% | 39% | 11% |
| State senator | 80% | 27% | 0% |
| U.S. senator | 83% | 8% | 0% |

Moving up, with a good record and a full campaign: council member to mayor 58%, mayor to
governor 50%, governor to president 50%.

A careful mayor with an ordinary character sheet (two strong skills, the rest weak) and a
staff wins 75%; the same as governor 90%, as president 80%.

### Reading it

- A town can still be left alone half the time. Higher up, governing is what wins: campaigning
  alone is a coin toss for a governor and hopeless for a president.
- Careful play wins about four times in five at every level, never always.
- Each step up the ladder is close to even, so a career to the White House takes luck or
  more than one try.

`src/engine/balance.test.ts` guards these with wide bands (18 tests).
