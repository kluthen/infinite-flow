# The repository split

Status: v2 (2026-12-04, D637, D638). Approved by the owner with his rulings on the plan's gates
at their defaults.

The owner, 2026-12-04: "I'll let you initiates new projects under github (kluthen hosted, private
for now) for the lib and the game. and plan for the split. It'll be enacted this weekend. v5 and
following goes to the game." (D637, which closed O314.)

This folder holds the plan that turns one repository into three:

| Repository | Visibility | Holds after the split |
| --- | --- | --- |
| `kluthen/infinite-flow` (this one) | public | This app, paused after v4.x, with its own frozen copy of the library code |
| `kluthen/infinite-flow-lib` | private | The library: the music core, seeded from this repository with its history |
| `kluthen/infinite-flow-game` | private | The game: v5 and every later version, consuming the library |

- [Split plan](split-plan.md): what the library is, how each repository starts, the invariants
  that must survive the split, the owner's rulings it needs, and its two waves of chunks.

It is not a version: it adds no behaviour to this app. Its wave log, once it runs, sits next to
the plan (`wave-log.md`) and belongs to the wave driver.
