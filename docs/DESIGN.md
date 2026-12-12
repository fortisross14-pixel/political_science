# Political Science: Design v0.1

> A governing-first presidential strategy game, United States only for now.
> It takes its genre cues from deep "run the country" sims (for example *Project President*):
> laws with delayed consequences, Congress, scandals, media, protests, the economy, budget,
> security, health, education, trade and diplomacy, with hundreds of events.
> Its own mechanics, content and look are original. It borrows the **campaign** ideas that
> work in our own **Political Chronicle** and fixes Chronicle's weak point, **governing**.

---

## 1. What this game is

| Pillar | What it means |
| --- | --- |
| **Governing is the game** | About 80% of play happens in office. The campaign is a short prologue and the re-election and midterms are checkpoints. |
| **The world has state** | The country is a set of numbers that persist and interact: economy, budget, society, security and the world. Your choices change those numbers, and the numbers change your approval. In Chronicle, a law only nudges approval. |
| **Delayed consequences** | Most laws act over months or years. A tax cut feels good now and shows up in the deficit later. A climate bill costs now and pays off in your second term, or your successor's. |
| **Nothing passes by itself** | Laws go through a real pipeline: committee, House, Senate (filibuster), conference, signature or veto, and then the courts. Votes come from caucuses with demands, not from one dice roll. |
| **Readable odds** | You always see the whip count, the forecast with its error bars, and the main risk. Text is capped: a headline, one line, and the details one click away. |
| **Legacy is the score** | The run ends with a historians' ranking built from what actually changed in the country, not only from whether you were re-elected. |

**A run** is one presidency: 4 years (48 monthly turns), plus 4 more if re-elected.
A turn takes 2–4 minutes, so a term takes about 2–3 hours, saved anywhere.

---

## 2. Run structure

```
Create president ─► [Optional short campaign] ─► Inauguration & first 100 days
   ─► Year 1 ─► Year 2 ─► MIDTERMS ─► Year 3 ─► Year 4 ─► RE-ELECTION
   ─► (second term, lame duck after the second midterm) ─► LEGACY
```

- **Start options**
  - **Inauguration day**: skip the campaign. You pick a "mandate" (won big, won narrowly, or
    won the Electoral College but lost the popular vote), which sets your starting approval,
    political capital and Congress.
  - **Run for it**: a short primary and general election (§9), about 30–45 minutes, using
    Chronicle's campaign trail and election night at the national scale. The result sets the
    mandate.
- **Scenarios** (later): preset starts with goals, such as *Recession inheritance*,
  *Divided government*, *Pandemic year*, *War president* or *Shutdown standoff*.
- **The run ends early** if you are removed from office (impeachment by the House, then 67
  Senate votes), resign (when a scandal reaches its last stage) or are removed under the 25th
  Amendment (a rare event chain). It also ends when you lose re-election.

---

## 3. Creating the president

Reuses Chronicle's creation screen, trimmed for a national office.

- **Party**: Democrat, Republican, or Independent (hard mode: no caucus of your own in Congress).
- **Ideology**: a position on 6 axes: economic, social, immigration, climate/energy,
  foreign/defense and institutions/reform. It sets which caucuses trust you and which promises
  you start with.
- **Background** (one, with a perk and a weakness): Governor, Senator, General, Business
  executive, Celebrity, Prosecutor or Community organizer. For example, a *Senator* knows the
  chamber (+DIP in the Senate) but is seen as a career politician. A *General* has credibility
  on security but starts with low standing with Congress.
- **Skills** (Chronicle's 7, kept): CHA, ECO, DIP, STR, ADM, LEA, LAW. On the presidency they
  map to: CHA for the bully pulpit and press; ECO for the budget and markets; DIP for Congress
  and foreign leaders; STR for forecast precision and intel; ADM for agency execution; LEA for
  the cabinet and crises; LAW for bill drafting, executive-order court survival and judicial
  picks.
- **Platform**: 5–7 promises picked from the policy catalog. Promises are tracked all game.
  Kept promises build trust with your base. Broken or abandoned ones cost integrity and
  approval with the voters who cared.

---

## 4. The country: the state of the world

These are the numbers the whole simulation runs on. Each has a current value, a trend, and an
"expected in 12 months" forecast. The forecast is precise at high STR or with a good economic
adviser.

### 4.1 Economy
| Indicator | Driven by |
| --- | --- |
| GDP growth | Spending, taxes, trade, confidence, the global cycle, shocks |
| Unemployment | Growth (with a lag), sector policies |
| Inflation | Stimulus, energy prices, tariffs, supply shocks |
| Interest rates | **The Fed**, which is independent. You can only appoint the chair and jawbone (at a market-confidence cost) |
| Market confidence | Surprises, deficits, stability, Fed pressure |
| Gas prices | The world oil event deck, energy policy |

A light macro model is enough: each indicator moves toward a target set by policy levers plus
noise, with lags. We don't need a real economic model. It must be **legible and consistent**.

### 4.2 Budget
- **Revenue** (income, corporate and payroll taxes, tariffs) and **spending** (mandatory items
  such as Social Security, Medicare and Medicaid, discretionary defense and non-defense,
  interest).
- **Deficit and debt**. A high debt-to-GDP ratio raises interest costs and lowers confidence.
- **Yearly calendar**: the budget proposal (February), appropriations (due by 1 October, or a
  continuing resolution or a **shutdown**), and the **debt ceiling** as a recurring standoff
  event.
- **Reconciliation**: once a year, one budget bill can pass the Senate with 51 votes.

### 4.3 Society (each 0–100, plus voter salience)
Health coverage, healthcare costs, education, crime and safety, immigration and the border,
housing affordability, climate and energy, civil rights, infrastructure, social cohesion
(protests and unrest).

### 4.4 Security & world
- Military readiness, intelligence, terrorism threat.
- **Relations** with about 12 actors: allies (EU, UK, Canada, Japan, South Korea, Israel,
  NATO as a bloc), rivals (China, Russia, Iran, North Korea), others (Mexico, India, Gulf
  states). Each has relation, trade volume and a threat level.
- **Crises and conflicts**: you set **public** and **private objectives** at the start. At the
  end you're judged against both. Doing well privately while failing a loud public goal still
  hurts at home.

### 4.5 People
- **National approval**, plus approval **per state** and **per voter group**. Chronicle's
  electorate model (age × class × education × lean) is reused: laws are judged by each group's
  own views and how much it cares.
- **Political capital**: the main action currency (§5.1).
- **Integrity**: falls with broken promises and scandals. Low integrity makes every scandal
  worse.

---

## 5. A turn (one month)

1. **Briefing** (the daily brief, condensed): 3–5 headline cards showing what changed, what's
   urgent and what's coming. Each card has one large deciding number and one line.
2. **Events**: 1–3 event cards that need a decision (crisis, scandal, foreign incident,
   natural disaster, court ruling, opportunity). Each offers 2–4 responses with visible costs
   and forecasts. Ignoring one is an option with its own consequences.
3. **Actions**: spend **political capital** (PC) and the president's **time** (4 slots a
   month) on the agenda (§5.1).
4. **Resolution**: Congress votes, laws that are due take effect, the economy ticks, the
   world moves, and polls update.
5. **Report**: approval change, broken down by its main causes ("Gas prices +$0.40: −1.2"),
   so the player learns the model.

### 5.1 Actions and political capital

| Action | Time | PC | Notes |
| --- | --- | --- | --- |
| Push a bill (introduce, lobby a caucus, whip a vote) | 1 | 1–3 | §6 |
| Executive order | 1 | 1 | Instant, narrower, reversible. Lawsuit risk depends on LAW and legal reach |
| Address the nation / press conference | 1 | 0 | Spend CHA to shift salience or approval on one issue. Overusing it lowers the effect |
| Travel (rally in a state, or a foreign trip) | 1 | 0 | State approval, midterm help, or diplomacy |
| Meet a leader (call or summit) | 1 | 1 | Relations, deals |
| Nominate (cabinet, judge, Fed chair, ambassador) | 1 | 1 | Senate confirmation fight |
| Manage the cabinet (fire, reassign, back someone up) | 0–1 | 0–1 | §7 |
| Fundraise / party work | 1 | 0 | Money for midterms and re-election, party standing |

- **PC income** each month: base + approval above 45% + honeymoon (first 6 months) + a
  majority of your own party. PC is spent by pushing, banked up to a cap, and lost in scandals.
- **Time** is fixed (4 a month) and makes the "only so many hours" choice obvious. People
  cards can add a slot (a strong chief of staff gives +1).

---

## 6. Congress and laws (the core fix over Chronicle)

### 6.1 Congress as caucuses
Congress isn't one dice roll. Each chamber is **6–8 caucuses**, each with seats, ideology,
a leader with a personality, **relationship to you**, and **demands**:

| Example caucus | Seats (sample) | Wants |
| --- | --- | --- |
| Progressive caucus | 95 House / 12 Senate | Climate, healthcare expansion, no defense increases |
| Mainstream Democrats | 110 / 25 | Party wins, deals that poll well |
| Blue Dogs / moderate Dems | 15 / 5 | Deficit control, rural jobs |
| Problem Solvers (bipartisan) | 20 / 6 | Bipartisan credit, infrastructure |
| Mainstream Republicans | 130 / 30 | Tax cuts, defense, business |
| Freedom caucus | 40 / 8 | Spending cuts, border, oppose by default |
| Swing senators (named characters) | – / 2–4 | Home-state projects, personal attention |

- Seat counts come from the start or mandate and change at the **midterms**.
- **Leadership** (Speaker, Majority Leader) decides which bills get floor time. A hostile
  Speaker can bury a bill. Then your options are a discharge petition, public pressure or a deal.

### 6.2 The bill pipeline
```
Draft (pick a policy and its size) ─► Committee (marked up and amended)
 ─► House floor (218) ─► Senate (60 to beat a filibuster, or 51 for reconciliation)
 ─► Conference ─► Sign or veto (override needs 2/3) ─► Courts (lawsuit chance)
 ─► Implementation (ADM and the cabinet secretary) ─► Effects over time
```
- Each step takes 1+ months, and you can push one step a month.
- **The whip count** shows Yes, Lean yes, Undecided, Lean no and No per caucus, with what each
  undecided bloc wants. You can **trade**: add a rider (a caucus's demand), a pork project
  (raises the deficit), a promise of future support, an appointment, or water the bill down
  (smaller effect, more votes).
- **Amendments** in committee can change the bill. A hostile committee adds poison pills that
  you can accept or fight.
- **Veto**: Congress passes its own bills too (the opposition agenda). Signing or vetoing is
  a regular decision.

### 6.3 Policy catalog
About 120 policies at launch (target 300), in families: taxes, spending, healthcare,
education, energy & climate, immigration, crime & justice, trade, defense, infrastructure,
housing, labor, tech & privacy, civil rights, government reform.

Each policy is **data**:
```ts
{ id, name, family, size: 'small' | 'medium' | 'large',
  cost: { year1, ongoing },              // budget
  effects: [{ target: 'unemployment', delta: -0.3, startsIn: 6, rampMonths: 18 }, ...],
  voterViews: { [group]: stance },       // reused electorate model
  caucusViews: { [caucus]: -2..+2 },
  legalRisk, repealable, executiveOrderVersion? }
```
Delayed effects show in a **"pipeline" view**: what you've passed, what it's doing now, and
what is still to land and when. This "watch it pay off" feeling is the heart of governing.

---

## 7. Cabinet and administration

- **15 departments** plus key posts (Chief of Staff, National Security Adviser, Press
  Secretary, Fed Chair, UN Ambassador).
- Each appointee is a **person card** (reusing Chronicle's people cards and stars) with
  **competence**, **loyalty**, **ideology** and a hidden **scandal risk**.
- **Confirmation**: the Senate votes with the same caucus model. A controversial pick costs PC.
- **What they do**: competence multiplies the effect of laws in their area (implementation)
  and their crisis responses. Loyalty decides whether they leak, resign in protest or go rogue.
- **Delegation**: give a secretary an **agenda item** to pursue on their own (saves your time,
  less control). This is how the cabinet turns into a real tool.
- **Turnover**: firing costs PC and makes the news. Resignations come from events.

---

## 8. Other branches & forces

- **Courts**: lawsuits against laws and executive orders resolve after months. **Supreme Court
  vacancies** are rare, major events (a confirmation fight, then a long-term change in court
  lean). Court rulings arrive as event cards.
- **Media**: a **news cycle** with 2–3 dominant stories per month. You can try to change the
  subject (an address, a trip, an announcement). Scandals grow when they lead the cycle.
- **Scandals**: a chain of stages: rumor, report, investigation, hearings, then impeachment
  risk. At each stage you choose: get ahead of it, deny, stonewall, or sacrifice someone. A
  low-integrity president gets worse odds at every stage.
- **Protests & movements**: build where an issue's salience is high and policy runs against a
  group. They can turn into unrest (cohesion falls) or wins (a policy window opens).
- **Governors**: the 50 states have governors with a party and a relationship to you. They
  matter for disasters, Medicaid-style programs and midterm help.
- **Your party**: standing with the party (Chronicle's mechanic, kept) affects primaries, the
  midterm campaign and whether Congress backs you when you fall in the polls.

---

## 9. Elections (borrowed from Chronicle and scaled up)

Chronicle's campaign is its strong part, so we reuse its systems at the national scale:

| Chronicle system | Here |
| --- | --- |
| Campaign trail (turns, events by region × topic × medium) | Short presidential campaign by state (50 + DC) |
| Electorate (age × class × education × lean, per area) | Per state, and approval per voter group |
| Tracker map (who leads, shift since the last turn) | National map, used in office too as the approval map |
| Election night (waves of poll closings, needle, calls, night actions) | Electoral College night, 270 to win, with polls closing by time zone |
| Milestones & loot items | Campaign items (endorsements, ad reservations, a ground game) |
| Debates | 2–3 presidential debates as a mini-game |

- **Midterms (year 2)**: you aren't on the ballot, but your approval and the national mood
  move every House seat and a third of the Senate. You can campaign (travel, fundraise) for
  your party's candidates. Losing a chamber changes the caucus maths for the next 2 years.
- **Re-election (year 4)**: a full campaign of about 6 turns layered over governing. Your
  record matters: the economy, kept promises, scandals. You can't campaign full time; every
  time slot spent on the trail is one not spent in the Oval Office.

---

## 10. Events

- Target about **250 events at launch, aiming for 600**. They are data, the same way
  Chronicle's event cards are data.
- **Kinds**: crisis (disaster, attack, pandemic, financial panic), scandal, foreign incident,
  economic shock, court ruling, opportunity (a policy window, a bipartisan moment), personal
  (health, family), and the opposition agenda.
- **Triggered by the state of the world** (high inflation → strike wave; low readiness →
  adversary probe), not only random. The world changes which events show up.
- **Chains**: many events have follow-ups months later, depending on your choice.

---

## 11. Score: legacy

At the end, a **historians' ranking** (0–100, with a letter grade and a "ranked #N of 47
presidents") is built from:

- **Change in country indicators**, from inauguration to the end (economy, society, security).
- **Major accomplishments**: big laws that stuck (not repealed or struck down), crises handled
  well, peace deals.
- **Promises kept**, integrity, scandals.
- **Re-election** and the shape of the party you leave behind.
- **Long-tail effects**: laws whose payoff lands after you leave still count, so long-term
  thinking pays.

Run summaries are saved so presidencies can be compared (as in Chronicle's career record).

---

## 12. Presentation

- **Main screen: the Oval Office desk.** Top bar: date, approval, PC, time slots,
  key indicators (growth, unemployment, inflation, deficit). The centre switches between the
  **US map** (approval by state, or any indicator), **Congress** (the caucus chamber diagram
  and whip counts), the **cabinet table**, the **world** and the **pipeline** of laws.
- **Text cap**: each card is a headline, one line and one large deciding number. Details open
  on demand. The 2–3 risks that matter are shown, and the rest stays folded away.
- **Device**: to be decided (§15). A governing sim with dense panels suits laptop landscape
  best, with the layout using the width.
- Visual tone: to be decided. One option is Chronicle's "Prime Time" broadcast style, adapted
  to a White House briefing look.

---

## 13. What we take from Political Chronicle, and what we fix

**Reuse (ideas, and where it fits, code):**
- Skills (7), backgrounds with perks and weaknesses, people cards with stars and roles.
- The electorate model: demographics → per-topic stance and salience → uneven effects of laws.
- Campaign trail, tracker map, election night with its needle and calls, milestones and items.
- The opinion and vote model (`opinion.ts`: recognition × favorability, softmax vote with undecided, partisan baseline) and the 16 issues with 7-step stances.
- Seeded RNG, a reducer-based engine, data-driven cards, save migrations, a balance-bot sim,
  and the CI and GitHub Pages setup.

**Fix (why Chronicle's governing is weak):**
| Chronicle today | Political Science |
| --- | --- |
| Approval is the only lasting governing number; it wears down each turn | A persistent country model (economy, budget, society, world) that drives approval |
| A bill's effect is instant and flat (approval or favorability) | Policies change world indicators over time, with lags and ramps |
| Passage is one roll: base chance by chamber control + LAW + DIP | Caucuses, whip counts, trades, filibuster, veto, courts |
| No budget, deficit or money for the country | A full yearly budget calendar, shutdowns, the debt ceiling |
| Cabinet is 4 roles that add skill boosts | 15 departments with competence, loyalty, delegation and confirmations |
| Events are mostly random | Events triggered by the state of the world, with chains |
| Governing is the time between campaigns | Governing is the game, and campaigns are checkpoints |

---

## 14. Build plan (milestones)

| # | Milestone | Playable result |
| --- | --- | --- |
| M1 | Engine skeleton: the country model, the monthly tick, saves, seeded RNG, Pages deploy. **US data for all 50 states + DC** (electoral votes, population, lean, demographic mix, a map). Chronicle only has state names and New York | Indicators move month by month in a bare UI |
| M2 | Laws v1: 30 policies with delayed effects, the pipeline view, a simple Congress (2 parties) | Pass laws and watch them land |
| M3 | Congress v2: caucuses, whip counts, trades, filibuster, veto | The legislative game feels real |
| M4 | Budget year: proposal, appropriations, shutdowns, the debt ceiling, reconciliation | |
| M5 | Cabinet & appointments, confirmations, delegation | |
| M6 | Events v1: 80 events, state triggers, chains, scandals, media cycle | A full first term playable |
| M7 | Elections: midterms, then re-election using the ported Chronicle campaign and election night | Two-term runs |
| M8 | World: foreign relations, crises with public and private objectives, trade | |
| M9 | Legacy score, run history, scenarios, balance pass with bots | |
| M10 | Content to 120 policies and 250 events, plus a visual pass | |

---

## 15. Open questions for you

1. **Device**: laptop only (like Lasting Empires), or laptop and phone?
2. **Real or fictional politics**: real parties and real countries (as above), but no real
   politicians? I'd suggest yes.
3. **Start**: should the default start be *Inauguration day*, with the campaign optional?
4. **Turn length**: one month per turn (48 per term), or one quarter (16 per term, faster)?
5. **Code sharing**: should we copy Chronicle's engine pieces into this repo (simplest), or
   share them through a common package?
6. **Name**: keep "Political Science", or pick a title?
