# Project skills

Agent skills (SKILL.md format) that Claude Code loads for this project. They're vendored copies
of third-party skills, reviewed before being added. Each skill's own text is unchanged.

| Skill | Use it for | Source |
| --- | --- | --- |
| `frontend-design` | Visual direction, type, palette, avoiding templated UI | [anthropics/skills](https://github.com/anthropics/skills) @ `2c5958e` (see its LICENSE.txt), copied from Political Chronicle |
| `game-ui-ux` | Layout, screen stack, focus, accessibility minimums (text size, contrast, not colour alone) | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) @ `38c4a02` |
| `game-feel` | Juice: easing, pops, number tweens, flashes, a reduce-motion toggle | same |
| `audio-design` | Buses, volume sliders in dB, SFX variation | same |
| `create-game-assets` | Art direction briefs, consistent asset families, provenance | same (the `agents/` folder was left out) |
| `save-systems` | Save slots, autosave, atomic writes, versioned migration | same |
| `ai-behavior-trees-utility-ai` | Utility scoring for how council members, opponents and blocs decide | same |
| `game-docs` | Keeping `docs/DESIGN.md` true to the code | same (the `agents/` folder was left out) |

The awesome-gamedev skills are Apache-2.0 (`LICENSE-awesome-gamedev-agent-skills`,
`NOTICE-awesome-gamedev-agent-skills`). Their engine examples are Godot/Unity; for this project,
apply the engine-neutral rules to React, CSS, the Web Animations API and the Web Audio API.
