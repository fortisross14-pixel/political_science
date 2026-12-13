# Political Science: Design v0.5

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

---

## 10. Build plan

| # | Milestone | Status |
| --- | --- | --- |
| M1–M4 | Daily clock, council seat, campaigns, election night, a first mayor's office (Watertown) | Done; superseded by M5 |
| **M5** | **The policy engine**: places and states as data (11 places), six groups, the linked model with housing and money, 34 dials, people and council support, council route / decree / sponsor, anger and removal, protests and recall, requests, both seats on the same engine | **Done** (§12) |
| M6 | Appointees return on the new engine (department heads with competence, loyalty, scandals); more events per place; place-specific laws and landmark projects | Next |
| **M7** | **State level**: 32 state dials, a legislature that votes by seats, governor and state senator in all five states, a mayor's run for governor | **Done** (§13) |
| M8 | National level: Congress, presidency, the 50 states | |
| M9 | Legacy scoring, scenarios, art pass | |

---

## 11. Decisions so far

| Question | Decision |
| --- | --- |
| Platform | Laptop only |
| Time | Day by day, Continue until the next event |
| Politics | Real parties and real states; fictional towns and politicians |
| States | New York, Ohio, Georgia, Washington, Vermont |
| Start | Council member by default; "start as mayor" is offered for jumping straight into governing |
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
