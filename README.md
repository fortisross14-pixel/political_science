# Political Science (working title)

A political career game set in the United States. Start as a council member, govern well and
campaign well, and climb: mayor, then state office, governor and the presidency (the last
three are designed, not built yet). Every place is a living system you steer with policy
dials, answerable to its people and its council.

Laptop only, one month per turn.

- [Design: the game we're building](docs/DESIGN.md)

**Play:** https://fortisross14-pixel.github.io/political_science/

Status: **M5, the policy engine.** Eleven places in five states (New York, Ohio, Georgia,
Washington, Vermont), each a linked simulation of services, housing, money and six groups of
people. You own 34 policy dials in 11 areas. Every change shows who supports it, among the
people and on the council, and what it should do. Send it to the council, or decree it and
take the consequences: censure, removal, protests, recall. Play as a council member (voting on
every change, then running for the top job) or start as mayor.

**M7 adds the state level:** all five states are playable as state senator or governor, with
32 state dials (income tax, Medicaid, school aid, housing law, energy...), a legislature that
votes by seats, and a ladder from mayor to governor.

Game-dev agent skills used to build it live in [`.claude/skills/`](.claude/skills/README.md).

## Development

```bash
npm install
npm run dev     # local dev server
npm test        # engine tests + balance guard
npm run build   # typecheck and build to dist/
```
