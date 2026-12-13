# AMICO 2000 Next Session

What to work on next. Open work is on GitHub, one issue to a piece of
work (`gh issue list`); the North Star and the rules are in `AGENTS.md`.

## Next

#99, the open bus, once the owner decides how to model it.

## Waiting for the Owner

- #63: the interrupt vectors at power-on. The authentic choice is to seed
  nothing, and HLT then needs `00 FE` keyed at `$03FC`, as in the manual.
- Amico's small print, not yet seen (`docs/amico-design.md`, Built).
- The loudspeaker on Port C, heard by no person: Caccia al numero with the
  bench's Speaker On.
- #99: reads at `$EAEA` and `$FD03` (plan in the log of 2026-12-09).
- #76 and #77: the `.amtape` reader's checks, and whether Instant SAVE
  loses the byte the PROM loses.
- #83: a table's length as a constant in Amico, not yet put to the owner.
- What is on `develop` goes live through the next pull request, when asked.
