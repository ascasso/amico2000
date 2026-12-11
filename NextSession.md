# AMICO 2000 Next Session

What to work on next. Open work is on GitHub, one issue to a piece of
work (`gh issue list`); the North Star and the rules are in `AGENTS.md`.

## Next

#96, the last of the supplement's programs not yet done.

## Waiting for the Owner

- #63: the interrupt vectors at power-on. The authentic choice is to seed
  nothing, and HLT then needs `00 FE` keyed at `$03FC`, as in the manual.
- Amico's small print, not yet seen (`docs/amico-design.md`, Built).
- The loudspeaker on Port C, heard by no person: Caccia al numero with the
  bench's Speaker On.
- #95: whether to write the Calcolatrice elettronica again in Amico. It
  is 1,120 bytes, of Amico's 1,532, and needs a 24-bit multiplication and
  division and BCD conversions, none of which Amico has.
- #99, the open bus that 21 fiammiferi reads at `$EAEA`, and since #75
  the `$FF` a read of `$FD03` gives in its place: planned in the log of
  2026-12-09, for after #96.
- What is on `develop` goes live through the next pull request, when asked.
