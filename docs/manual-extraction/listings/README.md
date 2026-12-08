# Manual Code Listings

This directory contains transcribed AMICO 2000 code listings from the
Sperimentare sources.

## Status Levels

- `verified`: byte values were checked against the rendered page image.
- `candidate`: byte values came from OCR or a readable text extraction and still
  need visual confirmation.
- `blocked`: the source listing is too noisy to normalize without manual review.

For now, files should default to `candidate` unless the rendered scan has been
checked carefully. Hex listings are especially prone to OCR errors such as:

- `O` vs `0`
- `I`, `l`, `1`, and `!`
- `S` vs `5`
- `B` vs `8`
- stray punctuation inside bytes

## `.hex` Format

The tracked `.hex` files use a deliberately simple format:

```text
# comment
@0200
A9 00 85 F9
```

- Lines beginning with `#` are metadata comments.
- `@NNNN` sets the load address for the following bytes.
- Byte rows contain uppercase two-digit hexadecimal values separated by spaces.

These files are intended as a staging format. Once a listing is verified, it can
be converted into emulator-loadable binary data or a richer program fixture with
expected key/display behavior.

## Initial Focus

The first listings are short tutorial programs, not the long Appendix 2 games.
They establish the workflow and are easier to check:

| File | Status | Source | Start | Purpose |
| --- | --- | --- | --- | --- |
| `somma-000a.hex` | candidate | PDF page 31, `Tabella 7` | `000A` | Add two zero-page bytes and store the result. |
| `somma-carry-0201.hex` | candidate | PDF page 36 | `0201` | Add two zero-page bytes with configurable carry input. |
| `clear-page-zero-range-0200.hex` | verified | PDF page 59 | `0200` | Clear zero-page locations `0020` through `002F`. |
| `trasformazione-complemento-due-0200.hex` | candidate | PDF page 62, Programma 1 | `0230` | Convert positive/negative decimal numbers to two's complement. |
| `master-mind-0200.hex` | candidate | PDF page 62, Programma 2 | `02A0` | Master Mind game. |
| `21-fiammiferi-0200.hex` | candidate | PDF page 103, Appendix 2 | `0200` | Matchstick game against AMICO 2000. |
| `orologio-1979-05.txt` | verified transcription | May 1979 article, printed pages 436-438 | `0300` | Clock code, manual entry, use, and a flagged calibration-address discrepancy. |
| `atterraggio-lunare-0200.hex` | verified | PDF page 108, Appendix 2 | `0200` | Lunar lander. |
| `filetto-0100.hex` | verified | PDF page 109, Appendix 2 | `0100` | Tic-tac-toe against the board; crashes as printed, see below. |
| `battaglia-navale-0200.hex` | verified | PDF page 110, Appendix 2 | `0200` | Battleship on an 8 x 8 sea; a hit can be counted twice, see below. |
| `asteroidi-0200.hex` | verified | PDF page 102, Appendix 2 | `0200` | A ship steered through falling asteroids; its field runs into its own code, see below. |
| `slot-machine-0200.hex` | verified | PDF page 111, Appendix 2 | `0200` | Three reels and 25 tokens; no fault found, see below. |

Appendix 2 programs should be split into one file per program after visual
verification of the OCR-heavy listings.

## Smoke Check

The initial candidate files pass a basic syntax check: every non-comment,
non-address token is a two-digit hex byte. They also pass a small CPU-core smoke
check:

- `somma-000a.hex`: with `0006=03` and `0007=02`, stores `05` at `0004`.
- `somma-carry-0201.hex`: with `0006=02` and `0007=03`, stores `05` at `0000`
  with `CLC`; after changing byte `0201` to `38` (`SEC`), stores `06`.
- `clear-page-zero-range-0200.hex`: clears `0020` through `002F` and returns to
  the monitor vector at `FE22`; byte values were verified against PDF page 59 by
  the project owner.
- `trasformazione-complemento-due-0200.hex`: syntax-only checked so far. Entry
  point is inferred as `0230`.
- `master-mind-0200.hex`: syntax-only checked so far. The manual says to load at
  `0200` and RUN from `02A0`.
- `21-fiammiferi-0200.hex`: syntax-only checked so far. Runtime behavior depends
  on monitor routines and still needs visual verification.

These checks only prove that the transcribed bytes are internally plausible.
They do not replace visual verification against the scanned manual.

## Three Games of Appendice 2

The owner asked on 2026-12-08 for the supplement's Atterraggio lunare,
Filetto and Battaglia navale to be checked for bugs and written again in
Amico (`compiler/examples/`). This is what reading and running the
listings found.

**How they were read.** The three listings were cut from the scan at its
own resolution, 400 dpi, and read three times, by the session on Claude
Opus and by subagents on Claude Sonnet and Claude Haiku, none seeing the
others' reading. They agreed on 1,164 of 1,166 bytes. Both differences
are Filetto's, and both glyphs are damaged on the page: `020A`, read `03`
once, is `05`, as a zoomed scan and the code both say (it is the centre
square, 5, first in the order the board tries); `037C`, read `38` once,
is `3B`. At `$FF3B` the monitor lights a digit with the segments in A,
which is how Filetto draws its marks; at `$FF38`, the instruction before,
it first looks A up in its table of hex digits, so that the marks would
show as digits: run with `38`, the board's first marks show `342`.

**How they were run.** On the emulated board with the real monitor, in
Node (`tests/manual-games.test.js` keeps what is below), keys pressed as
on the keypad and the displays read back.

**Atterraggio lunare** is Jim Butterfield's Lunar Lander for the KIM-1
(*The First Book of KIM*), moved to this monitor: `JSR $FF0C` and
`JSR $FF57` where the KIM calls `$1F1F` and `$1F6A`, which keep the same
display bytes `$F9-$FB` and the same key codes, and the fuel shown after a
C, for carburante, where the KIM shows an F. No fault was found. Flown by
the manual's own advice, 1 at the start, 5 at a descent of 90, 9 at 1500
feet and 5 again at 15, it lands, `5AFE` with a descent of `04`, in about
a hundred seconds of the board's time. Two things a player may meet, both
the KIM's own: the descent shown is its last two digits, so a fall of 105
reads `05`, while the landing is judged on the whole of it; and for one
pass of the display after a thrust key the key routine is called in
decimal mode, where it adds 7 for each row of keys in decimal and every
key from A on gives another code. A key pressed in that moment of a few
milliseconds does other things: C shows the altitude instead of the fuel,
D starts a new flight and RUN does not, and E, F, AD, DA and + leave the
fuel showing instead of the altitude.

**Filetto** crashes as printed, before the board's first move. The routine
at `$03F2` draws a square for the board's random order of corners and
edges, and ends at `$03FB` in `C9 00 FE 6F F5`: a `CMP` and then the
four bytes `$03FC-$03FF`, which are the RAM's NMI and IRQ vectors. As
printed they hold `$FE00`, which the manual has the reader key in for
HLT (page 85), and `$F56F`. Run, the routine compares, increments the
byte at `$F66E`, where nothing answers, runs into the empty memory at
`$0400`, and the `BRK` there jumps
through `$F56F` to nowhere. Every value the routine may return has to be
a square, 1 to 9, and the five bytes from `$03FB` that make it so are
`C9 0A B0 F3 60`, `CMP #$0A`, `BCS $03F2`, `RTS`. With those the game
plays: the board wins, blocks, takes forks and blocks the player's, and
the IQ rises and falls. So the program fills the RAM to its last byte,
vectors and all, and the listing seems to have been printed from a board
on which the HLT vector had since been keyed in over its end. Smaller
things: the IQ the manual gives as 00 to 0F reaches 10 after a loss at
0F, where the board never makes a weak move; a `BEQ` after `JSR $FEDA` at
`$03AC` is never taken, since that routine leaves Z clear, and does no
harm, since the key routine after it returns `$15` for no key; the RUN
that starts the program at `0100` is still down when it reads the keys,
so a first game starts at once with the board to move; and the random
generator, Butterfield's again, loads `#$D4` where his loads `$D4`, which
was measured to make no difference to the orders of corners and edges it
deals.

**Battaglia navale** places its ship and plays as the page describes,
but counts a hit on a square already hit, unless that square was the shot
just before. Hit one square of the ship, fire elsewhere, hit it again,
fire elsewhere and hit it a third time: `DEAD`. A program that remembered
the squares hit would need a mark in its sea, which is page zero
`$00-$99`; it remembers only the last shot. Two quirks: the direction is
across four times in ten and each other way twice, because it is bits 1
and 2 of a decimal digit, which are clear for 0, 1, 8 and 9; fewer ships
fit on a diagonal, so of 4,000 ships laid in games one after another 43%
lay across, 23% down and 17% on each diagonal. And while a key is held
the displays are dark, since the program waits for the key's release
without scanning them.

## Asteroidi and Slot machine

The owner asked on 2026-12-08 for two more games of Appendice 2,
Asteroidi (page 102) and Slot machine (page 111), on the Amico page as the
three above are. This is what reading and running them found;
`tests/manual-games.test.js` holds it.

**How they were read.** The same way: cut from the scan at 400 dpi and
read by the session on Claude Sonnet and by subagents on Claude Opus and
Claude Haiku, none seeing the others' reading. Neither page is cut at its
edge. They agreed on 486 of 487 bytes. Haiku read `$026B` of Asteroidi as
`FD`, marking it as no doubt; the page, zoomed, has `F0`, the branch
back to `$025C` that ends the loop over the three rows. The owner had a
reading of all the Appendice's listings made outside the repository,
with help; it agrees with these but at `$026E`, where it has `C5`. The
page has `C4`, `CPY $E8`, which all three readings saw, and which the
code needs: Y is `$FF` there, and `$E8` turns from `$00` to `$FF` every
fifth showing, which is how the ship blinks.

**Asteroidi.** The six digits are the field, three rows to a digit, its
bottom, middle and top bars; the ship is a bottom bar that blinks. Keys
0 and 3 move it left and right, one digit at each read of the keys,
every fifth showing, so a held key goes on moving it; it stops at
either end. The program drives the digits itself, about 5.8 ms each.
Every 48 showings, 1.66 s, the field comes down a row and the score goes
up by one; an asteroid in the bottom row where the ship is ends the
game, and the monitor shows the score in decimal. The first row waits
for a count at `$E9` that the program never sets: from zero, as the
emulator's memory starts, it comes after 8.9 s. A ship left where it
starts is hit by the fourth row, for a score of 3.

The field is a fault. Its 51 bytes are at `$02D5-$0307`, most rows with
an empty one after them, and the program walks a pointer through them,
`$E2` and `$E3`, whose high byte never changes; it wraps the low byte to
`$00` when it reaches `$30`. That is right for a field that starts at
the beginning of a page and is 48 rows long, as this one is, with two
more for its last window to show and a spare; it is wrong at `$02D5`.
Past `$02FF` the low byte comes round to `$00` and the rows are the
program's own code from `$0200`, read as asteroids, until the next `$30`
takes them back to `$0200`. The field never comes back. The code is
dense, and `$0215` is `FF`, a row across all six digits; but the end
comes sooner. Searched over every key at every read of the keys, with
the game modelled showing by showing from its bytes, the furthest flight
from a board just switched on, `$E9` at zero, is hit by the row at
`$0205`, six rows into the code, for 48; flown by those keys on the
emulated board it is. The program moves the ship at a read of the keys
and tests it after each showing, so when a read falls just before a row
comes down the ship can step through a column the old row blocks. With
`$E9` at a multiple of five other than zero, which a flight before can
leave there, that happens at `$0205`, and the ship is hit by `$0206`,
for 49; no count does better. A first reading of the bytes gave 48 for
every flight; the review of the series found the 49 (log of
2026-12-08, Asteroidi and Slot machine Reviewed). The listing seems to have been moved to `$0200` from a
place where its field began a page. The delay at `$0308` that keeps each
digit lit, `LDA $00`, `STA $00`, `ORA ($EA,X)`, two `NOP`s and
`DEC $0100` round to the `STA`, looks like a slip for something plainer
but runs, 22 cycles a time round 256 times.

**Slot machine** has no fault. The page's text is its rules: 25 tokens
on the right-hand display to begin, a key to play, three reels on the
second, third and fourth digits that stop one by one from the left, one
token a play. A reel stops on the middle bar with, beside it, nothing,
the upper right bar, the lower one, or both: `$40`, `$42`, `$44` and
`$46`. Three alike pay 15, 7, 5 and 4 tokens in that order, and else a
left-hand reel at `$46` pays 2: 19 winning stops of 64, and for each
token played 61 sixty-fourths back. The tokens stop at 99, and at none
the game waits for ever, as the page says, "non fa credito". The
number behind the reels is the count, at `$09`, of showings of the
displays from the release of a key to the next press, some 270 a
second; the reels take two bits each from it. Each reel turns for 256
showings, the three for 2.9 s, and each token paid takes 128 more. The
page's table of winning stops draws 16 of the 19: three of `$44`, which
pays 5, is not among them, nor two of the fifteen that pay 2.

It drives its five digits with Port B at `$0A`, `$0C`, `$0E`, `$10` and
`$12`, bit 0 low, which the emulator took for a scan of the keys and
lit nothing. On the board that bit is the cassette latch's clear and
has nothing to do with the displays; the emulator was put right the same
day (`CHANGELOG.md`, Fixed).
