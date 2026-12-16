# Political Science (working title)

A political career game set in the United States. Start as a council member, govern well and
campaign well, and climb: mayor, governor, president. Every place is a living system you
steer with policy dials, answerable to its people and its lawmakers.

Time advances day by day. Press Continue to run until a decision or scheduled stop.

## Your first week

1. Choose **Start playing** and take a council seat. Choose Relaxed for a shorter route to your first invitation.
2. In **Briefing → Now**, open **Plan your week**. Preview the dates, energy and spending for **Build momentum**. Book the activities and press Continue to play them.
3. Open **Spotlight** to track your marks. Earn one per kind of completed work. A bill you sponsor earns a mark when it passes. Relaxed needs two kinds, Standard three and Expert four.
4. Choose how to use your invitation. For example, a campaign can recruit volunteers and an officeholder can build a relationship with a lawmaker. A first response unlocks the unity summit for officeholders. New marks become available after 30 days.
5. Open **What voters care about** to explore the three top issues and design policies. Use **Find action** or press **/** for a shortcut to a specific task or policy area.

On phones, swipe the bottom navigation to see more screens. On tablets, open **Schedule & guide** for upcoming events and first steps.

- [Design: the game we're building](docs/DESIGN.md)

**Play:** https://fortisross14-pixel.github.io/political_science/

## Game systems

**M5, the policy engine.** Eleven places in five states (New York, Ohio, Georgia,
Washington, Vermont), each a linked simulation of services, housing, money and six groups of
people. You own 34 policy dials in 11 areas. Every change shows who supports it, among the
people and on the council, and what it should do. Send it to the council, or decree it and
take the consequences: censure, removal, protests, recall. Play as a council member (voting on
every change, then running for the top job) or start as mayor.

**M7 adds the state level:** all five states are playable as state senator or governor, with
32 state dials (income tax, Medicaid, school aid, housing law, energy...), a legislature that
votes by seats, and a ladder from mayor to governor.

**M8 adds the presidency:** the United States is playable as president or U.S. senator, with
30 national dials, Congress as six caucuses, a national debt, the 50 states and the Electoral
College. Governors can run for president. Every executive now names a team of appointees, and
every office is graded for its legacy. See the requirements check at the end of the design.

**The depth pass** adds three save slots and a day-part calendar; an area window for every
part of government with its trend, state ranking and about 85 further measures (programs by
district, facilities, building projects); interest groups that pay for results; a character
with eight skills and courses to raise them; and a staff you create positions for, hire and pay.

**Each level now has systems of its own.** States have headline numbers (jobs, poverty, the
uninsured, prisons, a pension fund, a credit rating), regional programs, institutions and
megaprojects, and are ranked against the other 50. The nation has growth, unemployment,
inflation, the trade balance and military strength, about 55 measures of its own, and wars
that only a president runs. Skills run from 1 to 20 against a par that rises with the office.

**Initiatives are planned, not switched:** district by district, at a level of scope, with a
choice of who delivers them, how well and how fast. Works are paid for while they last and can
run into trouble. Everything you propose, pass and deliver builds a grade (A+ to F) and a
progressive-to-conservative stance in each area, which voters who care about that area notice.

Game-dev agent skills used to build it live in [`.claude/skills/`](.claude/skills/README.md).

## Development

```bash
npm install
npm run dev     # local dev server
npm test        # engine tests + balance guard
npm run build   # typecheck and build to dist/
```
