# Political Science (working title)

A political career game set in the United States. Start as a city council member, govern
well and campaign well, and climb office by office: mayor, state legislature, Congress,
governor, Senate, and finally the presidency. Every level is a real jurisdiction to run,
with budgets, laws whose effects land months later, a legislature of blocs, appointees,
scandals and events.

Laptop only, one month per turn.

- [Design: the game we're building](docs/DESIGN.md)

**Play:** https://fortisross14-pixel.github.io/political_science/

Status: **M1**: the opening chapter's first slice. You're a Watertown council member; the
clock runs day by day (Continue until the next event), you vote at council meetings, schedule
actions, answer events, and face re-election in November 2030.

## Development

```bash
npm install
npm run dev     # local dev server
npm test        # engine tests + balance guard
npm run build   # typecheck and build to dist/
```
