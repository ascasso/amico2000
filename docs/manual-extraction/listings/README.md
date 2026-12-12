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
| `master-mind-0200.hex` | verified | PDF page 62, Programma 2 | `02A0` | Master Mind: the board chooses a number of four digits and scores each guess; it can choose one with a digit twice, see below. |
| `21-fiammiferi-0200.hex` | verified | PDF page 103, Appendix 2 | `0200` | Matchstick game against AMICO 2000; won only by opening with 2, see below. |
| `orologio-1979-05.txt` | verified transcription | May 1979 article, printed pages 436-438 | `0300` | Clock code, manual entry, use, and a flagged calibration-address discrepancy. |
| `atterraggio-lunare-0200.hex` | verified | PDF page 108, Appendix 2 | `0200` | Lunar lander. |
| `filetto-0100.hex` | verified | PDF page 109, Appendix 2 | `0100` | Tic-tac-toe against the board; crashes as printed, see below. |
| `battaglia-navale-0200.hex` | verified | PDF page 110, Appendix 2 | `0200` | Battleship on an 8 x 8 sea; a hit can be counted twice, see below. |
| `asteroidi-0200.hex` | verified | PDF page 102, Appendix 2 | `0200` | A ship steered through falling asteroids; its field runs into its own code, see below. |
| `slot-machine-0200.hex` | verified | PDF page 111, Appendix 2 | `0200` | Three reels and 25 tokens; no fault found, see below. |
| `duesette-0200.hex` | verified | PDF page 106, Appendix 2 | `0200` | Two digits made alike key by key; "settematto" is not as the page says, see below. |
| `caccia-al-numero-0200.hex` | verified | PDF page 107, Appendix 2 | `0200` | A number found by ear on Port C; the keys are read once a round, see below. |
| `gioco-del-21-0200.hex` | verified | PDF page 104, Appendix 2 | `0200` | Butterfield's Blackjack against the board, with tokens; stops at its start as printed, see below. |
| `labirinto-0200.hex` | verified | PDF page 105, Appendix 2 | `0200` | Butterfield's Multi-Maze, seen a column at a time; every maze can be left, see below. |
| `tombola-0200.hex` | verified | PDF page 51, Capitolo V | `0230` | The board draws the 90 numbers of a tombola; E shows 56-E before the first, and near the end a key may need more than one press, see below. |
| `calcolatrice-0200.hex` | verified | PDF pages 97-99, Appendix 2 | `04DC` | A calculator of five decimal digits and a sign, with a memory; a sum can be 256 out or pass 99999 unseen, see below. |
| `operazioni-aritmetico-logiche-0200.hex` | verified | PDF page 100, Appendix 2 | `0200` | Five operations on two hex bytes against the clock. A held key can cost a grade and RIPETI halts the program, see below. |
| `corsa-dei-cavalli-0200.hex` | verified | PDF page 74, Capitolo VII | `0200` | Three horses race on the displays' bars, whipped with the keys; the keys are not the page's, see below. |
| `tiro-al-bersaglio-0200.hex` | verified | PDF page 89, Capitolo IX | `0200` | A target crosses the displays and is hit with a hex key at the leftmost digit; 20 shots, the score at the end, see below. |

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
- `master-mind-0200.hex`: verified and run since; see Master Mind below.
- `21-fiammiferi-0200.hex`: verified and run since; see 21 fiammiferi below.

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

## Duesette and Caccia al numero

The owner asked on 2026-12-08 for the next two games of Appendice 2,
Duesette (page 106) and Caccia al numero (page 107), to be treated as
Asteroidi and Slot machine were. This is what reading and running them
found; `tests/manual-games.test.js` holds it. Caccia plays its clues on a
loudspeaker wired to Port C, which the board does not have; the emulator
was given one for it the same day (`CHANGELOG.md`, Added).

**How they were read.** Cut from the scan at 400 dpi and read four times,
by the session on Claude Sonnet and by subagents on Claude Opus, Claude
Haiku and Claude Fable, none seeing another's reading. They agreed on 368
of 369 bytes. The other is the last of Caccia al numero, `$02D2`, whose
lower stroke is gone on the page: three readings have `DD`, Opus `D0`.
The glyph is nearer the table's other D's than its 0's, and `F0 DD` is a
branch back to `$02B0`, the start of the loop the program ends in, where
`D0` would land in the judging of a guess. Both listings are code from
the first byte to the last, with no branch into the middle of an
instruction.

The faults below were found by a subagent on Claude Fable, which read
the two programs and ran them, with models of both games held to the
listings on the board, and reproduced by the session before being
written here.

**Duesette.** At RUN the six digits' patterns turn over together, all
256 in ten seconds. REG stops them: the two data digits keep two
patterns, the left one the model, the right one the model with four of
its bars turned over (`EOR #$55`), and the address digits go blank. Each
hex key moves the right digit's bits one place up, losing the top one,
and lays its own bits over them, as the page says: "modifica il byte già
presente nella locazione 0094 con l'istruzione ASL e vi si sovrappone
con l'istruzione ORA". When the right digit's seven bars are the
model's, the address digits say "bene" and blink. A key is taken once
however long it is held, and the function keys are passed over. Each
move adds one to an address digit, from the right, four moves to a
player, so that from the second round the marks count in binary; the
program knows no players and no loss. No position is lost for good: any
pattern can be reached from any other in seven keys.

- **Settematto is not as the page has it.** "Tener presente la
  possibilità di vittoria anche quando si raggiunge una configurazione
  uguale a quella del primo display a sinistra (settematto)." The
  program compares the right digit with its bits moved up, as it does
  for the model, against the leftmost digit's byte as it is. While the
  leftmost is blank, in the first three moves, that is a blank right
  digit. From the fourth move the leftmost holds the count of rounds,
  and a right digit equal to it never wins, while one of half its value
  does: seven 0s and a 1, from most models, win at the eighth key with
  the right digit's top bar against the leftmost's upper right one.
- **The model is always even.** It is the count at `$04` when REG is
  read, which goes up by ten a pass of the turning and is left at 0 by a
  win. From a board switched on, in the emulator, and after every win,
  only the 128 even models come, and none of them can make the page's
  settematto, a right digit blank in three moves: that needs a model
  ending in 5. 38 of the 128 need seven keys, the most there is. A real
  board's memory may start odd, for the first game, and RES while the
  segments turn, or during "bEnE", may leave the count odd, in the
  emulator too: then the page's settematto can come.
- **RUN for half a second** starts a new game, the page says. RUN is
  looked at once in each blink, every 1.35 s, and half a second catches
  it about one time in three; held 1.35 s, always.
- **The pause between blinks counts in the stack pointer**, with `TXS`
  and `TSX`, and leaves it at `$01`. At `$0200` nothing comes of it. The
  page calls the program relocatable, and it is, but not to `$0100`:
  there the next `JSR` after a win writes over the program's first
  bytes.
- A key is taken the moment it closes, with no wait for it to settle;
  how much a real key bounces is not known.

**Caccia al numero.** At RUN the six digits count; REG hides the quarry
at the count at `$04`, any number from 00 to FF, and lights the six
bottom bars. Then, round after round, the bars show for a second, Port C
sounds 256 periods of a note, all eight lines together, and the keys are
read once. The note's period is exactly 10 x N + 31 cycles, N the byte
at `$03` and 256 for 00: 386 Hz for 00, 387 for FF, 1,490 for 40 and
24,390 for 01. N is the hiding place itself at first, so the first note
says where the quarry is, and after each guess the distance from it. Two
hex digits make a guess; they show on the data digits. A guess whose
distance changed by no less than the last guess's did makes the quarry
flee: "ogni passo che non sia più breve del precedente provoca la
fuga". Keyed exactly, it is found: the program squawks for ever, through
every note, and reads no key; only RES ends it. It is always possible to
win: the first note's period, keyed as (period - 31) / 10, finds it at
the first guess.

- **The keys are read once a round**, a moment after each note, and not
  waited for. A round is 1.07 to 1.72 s, so a short press is lost and one
  held over two reads is two digits. A key held until its digit shows
  and then let go works.
- **The distance goes round from FF to 00.** It is the difference taken
  as a signed number, so a guess more than 80 away is measured the other
  way round: with the quarry at 10, F0 sounds as near as 30.
- **The first step after it hides is measured from the hiding place's
  own number**, the note's byte, as if the last guess had been 00: for
  a quarry below 80, a first guess at twice the hiding place is a step
  of nothing, and the next miss makes it flee, however near.
- **A step is the change of distance**, not of the guess: the same guess
  twice, or a jump across the quarry to the same distance, is a step of
  nothing, after which any miss makes it flee.
- **Where it goes is a count.** The page's "condizioni imprevedibili":
  every flight puts it at the count at `$04`, which is the old hiding
  place plus the rounds since. Left alone, or with a function key at a
  read, it flees when the count has bits 0 to 3 and 5 clear (`AND
  #$2F`, written twice in a row, the second doing nothing): to 00, 10,
  40, 50, 80, 90, C0 or D0, within 48 rounds. A digit equal to the count
  makes it flee to that digit.
- **The right number can be refused**, when its second digit is the
  count at that read: six cases of 5,248 from a fresh hunt, for example
  hidden at F0, fourteen rounds waited, F and 0, and it flees to 00.
- Near the quarry the note leaves hearing: 01 to 03 away it is above
  16 kHz and lasts 11 to 16 ms.

The two were written again in Amico as `sevens.amico` and `hunt.amico`
(`compiler/examples/`). Each keeps the original's rules, the faults above
included, and says at its top what it does otherwise.

## Il gioco del 21 and Il labirinto

The owner asked on 2026-12-08 for the rest of Appendice 2 to be taken on
as Duesette and Caccia al numero were. These are its last two games, Il
gioco del 21 (page 104, which the catalog had called "Carte" before its
title was read on the scan) and Il labirinto (page 105). This is what
reading and running them found; `tests/manual-games.test.js` holds it.

**Where they come from.** Both are Jim Butterfield's, from *The First
Book of KIM* (Hayden, 1978): Blackjack and Multi-Maze, moved to this
monitor and this 8255 as Atterraggio lunare was, and the pages are
translations of the book's descriptions: "KIM uses a 'real' deck of cards
in this game" is "L'AMICO 2000 usa per questo gioco un 'vero' mazzo di
carte". The book is at `https://archive.org/details/The_First_Book_of_KIM`
(opened on 2026-12-08); Multi-Maze's listing and hex dump are on its page
90, the PDF's page 91. Il labirinto differs from the book in the
monitor's and the 8255's addresses, the mode word, and six bytes of the
maze (below). Il gioco del 21 differs in the same addresses, its words
(SHUFFL, BET? and TOT become CArtE-, Pun? and tot-), and one routine
added; the book's listing was compared by program from archive.org's
OCR text of it and, where that did not read clean, by eye.

**How they were read.** Cut from the scan at 400 dpi and read four
times, by the session on Claude Sonnet and by subagents on Claude Opus,
Claude Haiku and Claude Fable, none seeing another's reading. They agree
on 801 of 802 bytes. Haiku read `$02FA` of the 21 as `95`; the page has
`99`, its second 9 a little broken at the top, and the code wants 99, the
most tokens there are (`LDY #$99`). Fable also compared all 1,808
characters of the two tables as pictures, each against every other, and
found every reading's nearest shapes to be the same character. Il
labirinto is code and tables from first byte to last. Il gioco del 21 is
too, but for its last six bytes.

The findings below were made by a subagent on Claude Fable, which read
the two programs and ran them, with models of both games held to the
listings on the board: 2,400 hands and 291 shuffles of the 21, 12,989
moves in 365 mazes. The session ran its scripts again, checked the page
of the supplement and the page of the book that it cites, and wrote its
own tests.

**Il gioco del 21 cannot start as printed.** The listing runs from
`$0200` to `$0401`, across the RAM vectors at `$03FC-$03FF`, and its row
`03F0` ends in `CA 00 FE 6F F5`, then `0400 =00 60`. `00 FE 6F F5` are a
board's vectors, NMI `$FE00` and IRQ `$F56F`: the same four bytes end
the `$03F0` row of five listings in the supplement, among them the
calculator's on page 99, which steps over them on purpose. Here they
stand where the routine's own bytes were. The routine at `$03EC`, called
once at `$0212`, is the Corsa dei cavalli's of page 74, `$02C5`, sixteen
bytes the same to its `DEX`, and there it goes on `10 F9 60`: `BPL` back
to its loop and `RTS`. As printed, the `DEX` is followed by `BRK`, which
goes through the IRQ vector the same row sets to `$F56F`, where there is
nothing, and the game never deals. On the emulator the CPU stops there.
So `$03FC-$03FD` were surely `10 F9`. Tiro al bersaglio, page 89, read on
2026-12-10 (#93), has the same routine ending `10 F9 AD 92 00 60`, a
`LDA $0092` before the `RTS`; in the 21 that makes `$03FC-$03FF` `10 F9
AD 92`, and the `00 60` printed at `$0400` the routine's last two bytes,
which nothing else on the page accounts for. The page itself prints only
the vectors there, so that is the likeliest reading, not a reading of the
scan. The tests put `10 F9 AD 92` at `$03FC` as a stand-in; until
2026-12-11 they put the Corsa's `10 F9 60`, which gives back the same
number, since the loop has just stored it at `$92`. With either in place
the vectors are gone: HLT, and single step, jump to `$F910`.

**Il gioco del 21**, with the routine's end in place. RUN: `CArtE-`
while the pack is shuffled, 0.66 to 1.06 s, not the page's "circa 2
secondi". Then `Pun?20`, the tokens at the right. A key 1 to 9, and not
more than the tokens, is the bet; 0, the letters and the function keys
are passed over. The player's two cards show at the left and the
dealer's first at the right; F is a ten and every figure. For 1.63 s
the keys are dead. Then 0 stands and the key one more than the cards
held, 3, then 4, then 5, draws. Over 21, aces counted 1, is `5bALLA`
and the bet lost; a fifth card that is not over 21 wins the bet at
once. On 0, `tot-` and the total, an ace counted 11 if that does not
pass 21; the dealer then shows both cards and draws, each 1.63 s, while
under 17, standing on 17 with an ace counted 11 if it fits. Over 21 is
`5bALLA` and the player wins. Five cards for the dealer win at once,
against any total, 21 included. Otherwise `tot-` and the dealer's total,
and the higher wins; a tie changes nothing. The tokens are kept in
decimal and stop at 99. RES, and AD 0200 RUN, start again with 20.

- **The routine's number is never used.** `$0215` stores it in `$80`,
  which the shuffle writes before it reads it; Butterfield's own seed,
  the KIM's timer, goes the same way. The packs depend only on
  `$81-$85` at RUN, and a shuffle mixes the pack where it lies, so how
  the hands are played changes nothing either. On the emulator, whose
  RAM starts at zero, every sitting deals the same packs in the same
  order, and the first hand is F 2 against an F, with a 2 hidden. What a
  real board's memory holds when it is switched on is not known.
- **The first shuffle of a game is uneven.** It swaps each place, 51
  down to 0, with any of the 52, which does not make every order equally
  likely, and `$0200` puts the pack in order first, aces at the bottom
  and the sixteen tens at the top. The first cards of a game are aces
  0.75 as often as by chance and tens 1.22 as often. Later shuffles,
  from a mixed pack, are even.
- **No tokens is `Pun?00` for ever:** no bet can be made. RES.
- **Keys are not waited for.** A bet key still down 1.63 s later is the
  key for the third card when it is a 3; a press in those 1.63 s is
  lost.
- **The pack is shuffled when fewer than ten cards are left** at the
  start of a hand, so the last one to nine are never dealt, and a player
  counting aces, as the page advises, counts against a pack that ends
  early.
- The page gives the dealer's total and its rule nowhere, nor that the
  dealer's five cards win too.

**Il labirinto.** RUN at `$0200`: while the key is down the program
counts, 11,639 a second, and the displays are dark. When it is let go
each set bit of the count turns over one pair of cells of the maze, which
is the program's own bytes at `$02DE-$02FB`: each RUN makes a new maze
from the last, 256 in all. Each digit is a column of the maze, its three
bars the rows above, at and below the player, who is the middle bar of
the third digit, blinking 6.6 times a second. 9, 1, 4 and 6 move up,
down, left and right, unless the bar that way is lit; a key is one move
however long it is held; other keys do nothing. The maze scrolls past
the player, who stays where the page says. RUN in a game is a new maze.

- **Every maze can be left**, in 29 to 61 moves; the printed one in 43.
  Out is a column four steps past the one gap, where nothing but the
  player shows, as the page says, in rows 3 to 16. One step further the
  table at `$0308` shows as wall, and there it stops.
- **The printed maze is Butterfield's after four RUNs' worth of
  change.** Six bytes differ from the book's, exactly the pairs of bits 2
  to 5 turned over: the page was printed from a board the game had been
  played on. A player never sees it, since RUN changes it first; with 13
  keyed into `$00D7` and AD 0227 RUN it can be had as printed.
- **The changes are never undone**: only keying the program in again
  brings the printed maze back.
- **`$D5`, the count to the next blink, is never set.** On the emulator
  page zero is 0 and the player shows at once; on a board the player may
  be dark for up to 1.6 s.

**Both write a digit's pattern before they select the digit.** Both
games write a digit's pattern to Port A four cycles before Port B moves
on to that digit, so the digit still selected has the next one's pattern
for 4 cycles of some 2,000. A board's eye sees nothing of it. The
emulator once showed it as the pattern of the digit still selected: the
21 read `PPun?2` for `Pun?20`, and the maze was drawn a digit to the
left, with two steady bars where out should show nothing. Since #62 it
shows what the eye sees, and the tests check the displays beside the
games' own bytes.

## La tombola elettronica

The owner asked on 2026-12-09 for Tombola to be taken on as the games of
Appendice 2 were (#87). It is not one of them. La tombola elettronica is
the second program on side 2 of the kit's cassette, and the supplement
has it in its chapter on the recorder, Capitolo V: how to load it and
play it on pages 47 and 48 ("Utilizzo della cassetta registrata"), before
the chapter's "Software" and "Esercitazione", and its 512 bytes,
`$0200-$03FF`, in a box on page 51, the chapter's last printed page,
"Codice oggetto ovvero lista delle istruzioni che compongono il
programma della 'Tombola elettronica'". The box has no number; Fig. 35,
above it, is a NAND gate.
This is what reading and running it found; `tests/manual-games.test.js`
holds it.

**How it was read.** Cut from the scan and read four times, on Claude
Opus, Claude Sonnet, Claude Haiku and Claude Fable, none seeing another's
reading. They agree on all 512 bytes. The readers' doubts are settled by
the code: `$0253` is `91`, where `97` would let 91 and 95 into the
numbers drawn; `$023C` is `77`, the A of VIA; `$03E0` is `A8`, `TAY`,
where `AB` is no documented instruction.

A transcription of the magazine's earlier printing, made outside the
repository, differs from the page in five bytes, each tried on the
emulated board:

- `$0253` `10`: the numbers come round in tens, and once 1 to 9 and 00
  are out no key is read again.
- `$0363` `8F`: D's mark goes over the number's first digit, `i2` for 82,
  where the page has "24 i".
- `$0381` `10`: A starts a new game and RUN does nothing. The
  transcription's note reasons that the monitor's key routine cannot give
  19; in decimal mode it does (below).
- `$03FE-$03FF` `00 FE` for `6F F5`: the IRQ vector, which the game does
  not use.

Where they change the game, the page has it right, and the supplement
is the source. The errata corrige the transcription records, `$0294`
`4F` to `4B` and `$02F1` `0F` to `0B`, are on the page already; before
them every key but F showed the count, and the count's second digit was
the wrong byte. The transcription's own correction at `$02BE`, `D5` to
`95`, is what the page has.

**It starts at `0230`**, as the page says: "La prima istruzione del
programma è stata caricata nella locazione 0200, mentre l'istruzione di
inizio è posizionata nella locazione 0230." `$0200` is a routine, and AD
0200 RUN ends in its `RTS`, which takes where to go from `$0100-$0101`,
the foot of the stack, where nothing has been written. The emulator
clears RAM at power on, so there it returns into page zero, and the
`BRK` there goes through the IRQ vector the page prints, `$F56F`, where
there is nothing; the emulator's CPU stops there. On a board those two
bytes are whatever the RAM holds; with side 2's first program loaded,
the numbers 00 to 32 at `$0100-$0132`, it goes to `$0101`. The page's
row `03F0` ends in `00 FE 6F F5`, the board's vectors, as other
listings' rows `03F0` do (Il gioco del 21, above); here the code ends at
`$03F4` and nothing runs into them. HLT goes through `$FE00`, as it
should.

**The game.** AD 0230 RUN: `VIA`, the V a U. F draws a number, which
shows on the data digits. A number keyed shows on the first two digits,
and D then says whether it is out, `24 i` for si or `24 o` for no; D with
nothing keyed shows `00`. E shows how many are out, `09-E`. B shows `P`,
and each C the next number in the order they came out, then `U---`, as
the page has it. After the 90th, F shows `FINE`. The key that starts a
new game, which the scan of page 48 has lost ("Per ricominciare basterà
premere ~"), is RUN. A, AD, DA, + and REG do nothing. The data digits
keep the last number drawn while the others show the rest.

**How it draws.** A byte at `$0F` goes through the numbers in a fixed
round: eight on each pass of the program's loop, in decimal, and past 90
only the units, with 1 and 2 changed round, so that 83 goes on to 2 and
84 to 1 and the odd numbers and the even make one round of 90. A pass is
the monitor's showing of the six digits and the number turned into binary
by counting, 4.27 to 5.26 ms, and the round takes 0.43 s. The program
reads the keys only when that byte stands on a number not yet out, and F
draws that number. So the number drawn is the first not out that the
round reaches after the press, and the only chance in it is the moment of
the press. Each number comes out once; a table at `$10 + n` keeps the
order n came out in, in binary. The program runs in decimal mode from its
first pass and never leaves it, so the monitor's key routine gives it
decimal codes (the [monitor review](../../monitor-rom-review.md), bug 2):
F 15, which it compares with, E 14, D 13, C 12, B 11, A 10, and RUN 19.

- **E before the first number shows `56-E`.** The count is made decimal
  by adding 1 as many times as it says, with X counting down; at 0 the
  loop goes round 256 times.
- **Near the end every key is slow, not only F.** With k numbers left the
  keys are read k times in 0.43 s, and a press between two readings is
  lost. With one left a press of a tenth of a second is taken about one
  time in four, of a fifth about one time in two, and one held 0.43 s
  always. The page warns of it for F in the last ten numbers; it is so
  for E, B, C, D and the digits too. Played by a model of a person,
  presses of 60 to 140 ms some 0.4 s apart, the 81st to 89th numbers took
  two presses each on average and the 90th three and a half. Once all 90
  are out the keys are read at every pass.
- **A key let go between the program's look and its read is F.** It asks
  the monitor whether a key is down and, 103 to 167 cycles later, which
  one; a key up by then reads as no key, 15 in decimal mode, which is F,
  and a number is drawn. A press is rarely so short, but a key that
  bounces open in that tenth of a millisecond would do it; how the board's
  keys bounce is not known. RUN needs no short press. While it is held
  the program starts a new game at every pass, which clears the flag that
  makes a press count once, and so looks at the keys and reads them at
  every pass: whenever RUN is let go, it may go up between the two, 167
  cycles of each pass of 6,389, one moment in 38. The game then opens
  with `    09` and 9 out, the first number a new game comes to, in place
  of `VIA`.
- **HLT and RUN start a new game.** The RUN that resumes it is usually
  still down when the program next looks at the keys, and RUN is the key
  for a new game. A RUN let go before that look goes on with the game.
  HLT mostly stops the program in the monitor's routine that lights the
  digits, START, which keeps the digit it is on at `$FC`; the monitor's
  own showing writes there too, and START, taken up again, lights more
  digits before it returns. At 60 moments of HLT tried with five numbers
  out, the look came 3.2 to 4.9 ms after the RUN at 52 and under 0.7 ms
  at the other 8. Near the end, where the keys are looked at rarely, a
  RUN can be held a good while: with one number left, a RUN of a tenth of
  a second after HLT went on with the game 35 times in 40.
- **The draw is not even.** A number's chance is the time from the
  reading before it in the round to its own. For the first number that is
  0.90 of an even chance for 1 and 1.10 for 90, since the counting takes
  longer for higher numbers; with two left, the one after the longer
  stretch of numbers out has on average three chances in four.
- The rightmost digit is lit nearly twice as long as the others, 26% of
  the time against 14%, because the monitor's routine leaves it lit and
  the counting comes next.

**It reads Port A while Port A is an output.** On a number already out
the program asks the monitor whether a key is down straight after the
monitor has shown the digits, without first making Port A an input. The
emulator reads the keys whatever Port A's direction, so there the game
plays as above; it is the first program known to read the port as an
output. What a real 8255A gives back there, the pins or its own output
latch, is not settled (#88, `docs/8255-data-sheet.md`). Run with a
stand-in that gives back the latch, which is a guess, a held F after a
number ending in 8 drew a second number, 6 times in 102 presses. On the
stand-in the program, asking on a number out, sees the pattern of the
last digit lit, a key down unless it is an 8, and so never notices there
a key let go; only its look at the keys, with Port A an input, does,
which with one number left comes once a round. With 20 left, E held over
the look and let go, and C pressed 0.13 s later and held over the next
look, the stand-in still shows `89-E`, where the emulator shows the
first number out.

Nothing was tried on a board. The bytes at `$03F5-$03FB`, `99 09 69 A2
19 69 98`, are never reached, and 57 of the program's 68 NOPs are never
run; what the seven bytes were is not known.

It was written again in Amico as `tombola.amico` (`compiler/examples/`).
It keeps the original's rules, the faults above included, and says at
its top what it does otherwise.

## 21 fiammiferi

The owner asked on 2026-12-09 for 21 fiammiferi to be taken on next, with
Master Mind (#91). It is in Appendice 2, page 103: 148 bytes,
`$0200-$0293`, loaded and started at `0200`. This is what reading and
running it found; `tests/manual-games.test.js` holds it.

**How it was read.** Cut from the scan at its own 400 dpi and read four
times, on Claude Opus, Claude Sonnet, Claude Haiku and Claude Fable, none
seeing another's reading. An assisted transcription of the magazine's
printing, kept outside the repository, is a fifth reading. All five agree
on all 148 bytes, and no reader doubted a glyph. The candidate the file
held before, from the OCR, had `0F` at `$0233` and `AD` at `$0254`; the
page has `01`, with a speck of ink beside the 1, and `A0`, whose second
glyph is round at all four corners as every 0 is, where a D is square on
the left. Neither changes the game in the emulator: `$0233` is the operand
of a `BIT` whose flags are not used, and `$0254` is compared with the byte
read at `$EAEA`, below, which is `FF` there.

**The game.** AD 0200 RUN: `0000 21`. "Ci sono 21 fiammiferi. Ogni
giocatore può coglierne, al suo turno, 1 - 2 o 3. Chi rimane con l'ultimo
fiammifero perde." We move first, with 1, 2 or 3; every other key does
nothing. The keys are read at every showing of the displays, a pass of
4.4 ms, and a key is taken at once, with no wait for it to settle. The
displays show, from the left, our move, the board's last move and how
many are left, in decimal. The board moves 3.27 s after us, eight times
96 showings, "dopo qualche secondo". When it leaves 1 the displays say
`DEAD 01`, and when it takes the last, `5AFE 00`; either stays until RES.

**How the board plays.** The program runs in decimal mode from our first
move to its end. From the count our move leaves, less one, it adds 2 if
the tens digit is odd, in decimal, and takes the low two bits, 1 for 0.
That is the move that leaves a count of 4n + 1, from which the side to
move cannot win, wherever there is one; at a count of 4n + 1 it takes 1.
21 is 4n + 1, so the game is the board's from the start, but for one
slip: at 19 the sum is `$18 + 2`, `$20` in decimal, and the board takes 1
and leaves 18. Opening with 2 and then leaving 4n + 1 each time, 2 1 3 3
3 3, is the one way to win: of the 297 games the keys can play, it is the
one won. The page does not say whether the slip was meant. At 20 and 10
the count less one is `$1F` and `$0F`, which the 6502 adds in decimal all
the same, and the moves come out right: 3 and 1.

**What else running it found.**

- **It reads `$EAEA`, where nothing answers.** Between working out the
  move and making it, the program loads X from `$EAEA`, and if that is
  below `A0` it takes 2, whatever it worked out (`$0250`: `LDX $EAEA`,
  `CPX #$A0`, `BCS`). No chip on the board is selected at `$EA00-$EAFF`:
  the decoding PROMs select one only on pages `$00-$07` and `$FB-$FF`
  (`docs/computerhistory-amico2000.md`). An NMOS 6502 that reads where
  nothing drives the bus most likely gets the last byte that was on it,
  the high byte of the address, `EA`, fetched the cycle before; with
  pull-ups on the bus it would be `FF`. The emulator reads `FF`, which its
  CPU fills the address space with and nothing above the RAM changes.
  Each is `A0` or more, so the board's move stands, on the emulator as on
  a board with nothing on its expansion connector. Below `A0` the board
  would take 2 every time, and lose easily. The bytes round it look like
  code taken out by writing NOPs over it: `AE EA EA` where three NOPs
  would be `EA EA EA`, and in the wait five NOPs, a `BIT $0100` and two
  more. What was there is not known.
- **A key held is a second move.** Nothing waits for the key to be let
  go: held past the board's answer, it is taken again at once. After our
  move the program calls the monitor's START (`$FF7E`), which lights the
  digits from the six bytes at `$8F-$94`, and branches back to the call
  while Z is clear; START returns with Z set, from its last `CPY #$06`, so
  the branch is never taken and the call is one showing of those bytes,
  4 ms of dark digits with RAM cleared, too short to see. With two keys
  down it takes the lower, as the monitor's key routine gives it.
- **Our move is not checked against what is left.** A count of 0 or less
  after our move ends SAFE, whatever the board takes. Play cannot reach
  it: the board always leaves 1, or 4 or more.
- **HLT and RUN lose the count.** The monitor's NMI routine puts the
  address of the halt at `$FA-$FB` and the byte there at `$F9`, which are
  the program's moves and count. The halt is nearly always in the
  monitor's showing, in its delay loop at `$FF48`, so the count becomes
  88 or `D0`; the program takes such a count for a negative one, and the
  board's next answer ends SAFE. The status the monitor keeps for RUN has
  decimal mode set, which the next program RUN starts with, after RES too
  (the [monitor review](../../monitor-rom-review.md), bug 1).

Nothing was tried on a board.

It was written again in Amico as `matchsticks.amico` (`compiler/examples/`),
beside `matches.amico`, the project's own earlier game after it.

## Master Mind

The owner asked on 2026-12-09 for Master Mind next, with 21 fiammiferi
(#92). "Un gioco: il 'master mind'" ends Capitolo VI, on page 62, the
chapter's last: the game in the text, and its 251 bytes, `$0200-$02FA`,
in the box "Programma 2", beside Programma 1. "Il programma deve essere
fatto partire (RUN) una volta caricato dalla locazione 02A0." This is
what reading and running it found; `tests/manual-games.test.js` holds it.

**How it was read.** Read four times off the scan, on Claude Opus, Claude
Sonnet, Claude Haiku and Claude Fable, none seeing another's reading.
They agree on all 251 bytes. The candidate this file replaces, made from
the rendered page and never checked, differed in five: `$0264` `0C` for
`02`, and `85` for `B5` at `$0287`, `$0290`, `$0294` and `$02C3`. Each was
settled on the scan enlarged, where this face's B has a straight left
side and its 8 a waist, and by the code: `D0 0C` would branch into an
operand, and `85` would store where the turning of the digits and their
check load. No errata corrige is printed on the page.

**It starts at `02A0`**, as the page says, where the program chooses the
number; `$0200` is the game. AD 0200 RUN plays against whatever is at
`$05-$08`: on a board the emulator has just cleared, 0000, which 0000 and
F find with `50` (below).

**The game.** While it chooses, the six digits show `0000 00` once a
pass, and a pass is mostly 57 ms, so they flash, "con una frequenza
abbastanza elevata". C ends the choice: `0000 00`, "tutte le cifre sono
zeri". The digits keyed come in on the address digits from the right,
the last four kept, and F scores the four shown: the right data digit
says how many of them are in the number, the left how many are in their
place, and `44` is the number found. A key counts once a press, F again
scores again, and C, A, B, D, E, AD, DA, +, RUN and REG do nothing.
Nothing ends a game: `44` stays until the next guess, and RES and AD
02A0 RUN start another, the choice going on from where it stopped.

**How it chooses.** The number is four bytes, `$05-$08`, a decimal digit
each. A pass adds to each digit, in decimal, keeping the units, the low
three bits of a count at `$0C`, which goes down one at each digit. Then
it looks for a digit twice: it compares the first digit with the other
three, and a digit alike is made one more than the first and the look
begins again; after a clean look it turns the four round by one place,
the guess's four at `$01-$04` with them, and looks at the new first. A
count at `$0B`, up one for each digit put right and down one for each
clean look, ends the check when a clean look brings it to 0. Then the
pass shows the digits and reads the keys, and C is seen there. So the
number chosen is the one the pass ended on, and nothing but the moment
of the press enters it: the numbers follow one another in a fixed order.
The program runs in decimal mode from its first pass and never leaves it,
so the monitor's key routine gives it decimal codes (the [monitor
review](../../monitor-rom-review.md), bug 2): F 15, C 12, which it
compares with, A to E 10 to 14 and the function keys 16 to 20, which
it passes over.

- **It can choose a number with a digit twice**, which the page says it
  never does: "il numero generato dal micro ha sempre tutte le cifre
  diverse". With nothing to put right the check looks 256 times and turns
  the digits 255 times, 57 ms, and the number has four different digits.
  But when the first look puts a digit right, the next clean look ends
  it, a look at the first digit alone, and the other three are never
  compared among themselves: 1122 becomes 1222. From RAM as the emulator clears it the choice comes round
  every 120 passes, 3.7 s, by way of 120 numbers, 20 of them with a digit
  two or three times: `0111`, `0171`, `1222`, `1282`, `2333`, `2393`,
  `3404`, `3444`, `4515`, `4555`, `5626`, `5666`, `6737`, `6777`, `7848`,
  `7888`, `8959`, `8999`, `9000` and `9060`. Their passes are short, 4.6
  to 4.9 ms, so a C pressed at a moment taken at random finds one 2.6% of
  the time. Of the 5,040 numbers with four different digits that round
  has 100; RES keeps RAM, so a board keeps to its round game after game.
- **The score counts every pair alike.** For each digit of the guess it
  counts each digit of the number equal to it, so a digit twice counts
  twice, and lays the count in place over the other with an `ORA`. With
  four different digits on both sides that is the page's score. Against
  `1222`, `1234` scores `24`, and the number itself, keyed, `4A`: no guess
  of four different digits, as the page asks for ("inserite sempre NUMERI
  CON CIFRE UNA DIVERSA DALLA ALTRA"), ever scores `44`. Against 0000,
  0000 has 16 pairs, which over the 4 in place is `50`.
- **A key let go between the program's look and its read is F.** It asks
  the monitor whether a key is down and then which; a key up by then reads
  as no key, 15 in decimal mode, which is F: the guess is scored again and
  the digit is lost. The gap is 105, 137 or 169 cycles, by the row of the
  key, in a pass of 4,332.
- **HLT and RUN go on with the address as the guess.** HLT stops the
  program mostly in the monitor's showing of the digits, and the monitor
  puts the address it stopped at on the address digits, `FF49` and the
  like. RUN goes on with the game, and those four are now the guess: F
  scores them, the F a 15 that no digit of the number is. The program is
  in decimal mode, which the monitor keeps and gives to the next program
  RUN, after RES too (the monitor review, bug 1).

**What may not be as on a board.** Every read of the keys comes after
the monitor has made Port A an input, at `$FF2D` or with the mode word
`$99` at `$0213` and `$02E9`, so #88 does not touch it; and nothing in it
depends on time but the flashing and the gap above. From RAM that holds
other bytes, as a board's does when it is switched on, the first pass
adds in decimal to bytes that are not decimal digits, where the
emulator's arithmetic has not been checked against the chip
([6502 conformance](../../6502-conformance.md)); in the emulator a digit
of 10 to 12 can come of it, for that one pass, after which every digit is
a decimal digit. Nothing was tried on a board. Of the program's NOPs,
`$0237-$0239` and `$0299-$029F` are never reached.

It was written again in Amico as `mastermind.amico` (`compiler/examples/`).
It keeps the original's rules, the faults above included, and says at
its top what it does otherwise.

## Calcolatrice elettronica

The calculator is the first program of Appendice 2 (#95): its title on
page 97, its use on pages 98 and 99, and its 1,120 bytes, `$0200-$065F`,
in the box "Programma" across the two, rows `0200-0350` on page 98 and
`0360-0650` on page 99. It is the longest program in the supplement and
needs the RAM expansion. "Quindi si potrà impostare l'indirizzo 04 DC
(entry point del programma) premendo il tasto RUN seguito da quello CL e
SM." This is what reading and running it found;
`tests/manual-games.test.js` holds it.

**How it was read.** Read four times off the scan, on Claude Opus, Claude
Sonnet, Claude Haiku and Claude Fable, none seeing another's reading.
They agree on all 1,120 bytes. An assisted transcription of the
magazine's printing, kept outside the repository, agrees on 1,116 and
differs only at `$03FC-$03FF`, which it read as the page has them, `00 FE
6F F5`, and replaced with NOPs on purpose; that is a change, not a
reading, and the file keeps the page's bytes. The glyphs the readers
doubted were each looked at again on the scan enlarged, and the code
agrees with every one: `85` at `$0304`, under a blot of ink, is the last
of five stores that clear `$33-$37`; `20` at `$0588`, blotted at its top
left, is the `JSR` of MM, which the page's example needs; `86` at
`$0254`, `$02AB` and `$03AA` is the middle byte of 99999, `01 86 9F`;
`C8` at `$0260` is round on the left, as every 8 is, where this face's B
is straight; `F0` and `A0`, which one reader thought might be `FD` and
`AD`, would put the code out of step with its own branches. The dot
before `AC` at `$0532` is a speck. No errata corrige is printed.

**The keys.** The page's table gives each key a second name: the hex keys
0-9 are the digits, A is =, B is CL, C D E F are + - x :, AD is +/-, DA
is SM, + is RM, RUN is AM and REG is MM. A number is five decimal digits,
keyed from the right, with a sixth digit on the left for the sign; a key
is taken at the third look in a row, 12.6 ms after it goes down, and its
digit shows 40.8 ms after. From the read to the next showing the six
digits are dark, after every key, for some 27 to 53 ms by the work it
does. A key held is one press,
and one down for less than three looks is lost. The keys are read only
after the mode word `$98` has made Port A an input, so #88 does not touch
it, and the program reads nothing where nothing answers.

**What the page says, and the program does.** AD 04DC RUN shows `0` on
the right-hand digit at once, and CL and SM leave it. More than five
digits are ignored. `8 + 9 : 2 x 10 =` gives 80, each operation key
showing the result so far ("le operazioni vengono eseguite nell'ordine
in cui sono scritte"); `4 x 2 =` gives 8, `19 : 5 =` 3 and `31 : 6 =` 5,
the quotient rounded towards 0, also for a negative one; a result under 1
is 0. The page's example with the memory, `- (4 + (8 x 2)) / ((-7 + 4) x
(-9 + 11)) + 15 + 4`, keyed as printed, ends with 22 from RM. SM, RM, AM
and MM do as the page says, CL keeps the memory and CL SM clears it. A
result over 99999 shows `OVR`, the V as a u, and a division by 0 `Error`;
CL clears either. The memory keys show neither: an AM or MM that would
pass 99999 leaves the memory's digits as they were, as the page warns
("le operazioni sulla memoria non danno segnalazioni di errore"), but
halves its sign's byte, as every operation halves the display's: a
negative memory, whose byte is 1, comes back positive, and one whose
byte +/- twice made 2 comes back negative.

**How it computes.** It keeps the display's number at `$20-$23`, the sign
in bit 0 of `$20` and six BCD digits after it, and the memory the same
way at `$25-$28`. For each operation it makes the numbers binary, a sign
bit and 23 bits of magnitude (`$0400`, `$02F9`), works in binary, and
makes the result decimal digits again in decimal mode (`$0326`), the one
routine that runs with D set; every routine that adds starts with `CLD`.
A sum (`$037F`) makes both numbers two's complement first; a product
(`$0269`) and a quotient (`$021E`) are of the magnitudes, with the signs
taken together.

**Where it goes wrong.**

- **A negative number that is a multiple of 256 is 256 out in a sum.**
  The negation at `$0366` inverts the three bytes and adds 1 to the low
  byte alone, and the carry out of it is lost. So -256 enters a sum as
  -512, and a negative sum whose magnitude is a multiple of 256 comes out
  256 smaller: `256 +/- + 1 =` gives -511, `1 - 257 =` gives -0, `512 +/-
  + 1000 =` gives 232, and `0 +/- - 0 =` gives -256. Products and
  quotients are right.
- **Sums from 131072 to 1048575 pass with no OVR.** The check at `$039D`
  shows OVR for a high byte of `$10` or more, and for `$01` above `86 9F`;
  a high byte of `$02` to `$0F` passes. `99999 + 99999 =` shows 99998,
  its 1 kept behind the sign, and `- 99999 =` then gives 99999. Two
  numbers of five digits come to 199998 at most; with a sixth digit keyed
  after a result, `9 x 1 = 48576 + 99999 =` is 1048575 and shows 48575,
  and one more is OVR. The
  product's check compares all three bytes and is right.
- **A quotient over 99999 is divided again.** The quotient's check at
  `$024B` branches back to `$0229`, the start of the division, three
  times over, where `$0227`, `SEC` and `RTS` just before it, would show
  OVR. What it divides then is the 48 bits at `$16-$1B`: what was left
  over, at `$16-$18`, in front of the quotient, at `$19-$1B`. A number
  over 99999 is needed for it, which only the fault above or digits keyed
  after a result give, so the divisor is 1 to 9. By 1 nothing is ever
  left over and the quotient never changes: `99999 + 99999 = : 1 =`
  leaves the digits dark until RES. Where nothing is left over the
  quotient is divided again, which ends with the right number:
  `2 x 1 = 00000 : 2 =` gives 50000 in a second round. Where something
  is, the division goes on for ever, as `2 x 1 = 00003 : 2 =` does, or
  ends after some rounds with a number that is no quotient: `1 x 1 =
  739061 +/- : 3 =` gives -38469 in the eighth. `$0227` itself is never
  reached; the division by 0 that would reach it is refused at `$0644`.
- **Digits keyed after a result go after it.** The page says so,
  "altrimenti il vecchio numero viene semplicemente spostato a
  sinistra", and gives `4 x 2 = 8; premendo ora 43 sul display appare
  438`. The program shows 843. After =, AM and MM the count of digits is
  6, and only a count of 5 refuses one, so a sixth digit can be keyed,
  which takes the sign's place on the display and stays behind the sign
  in the number.
- **The RUN that starts it is AM.** The program starts while RUN is
  still down, and takes it for AM, which adds the display, 0, to the
  memory. The same RUN after HLT is AM too, which does any pending
  operation into the memory: `12 + 3`, HLT, RUN leaves 3 on the display,
  15 added to the memory and nothing pending.
- **AM and MM do a pending operation into the memory.** They put the
  display aside, start their own operation through the operation keys'
  routine, which first does the pending one, and then put the display
  back: `5 + 3 AM` shows 3 and adds 8 to the memory.
- **+/- pressed twice can come back.** +/- counts up `$20`, and making
  the number binary shifts that byte right, so after +/- twice and an
  operation key the number behind the display is negative: `5 +/- +/- +
  =` gives 0, -5 + 5; and `5 +/- +/- + SM` stores -5, which RM then
  shows.

**The vectors.** Row `03F0` ends in `00 FE 6F F5`, a board's vectors,
NMI `$FE00` and IRQ `$F56F`, as other listings' rows `03F0` do (Il gioco
del 21, above). Here the program steps over them: the routine of +/-
ends in the `RTS` at `$03F9`, two NOPs follow, and the next routine,
`$0400`, is reached only by `JSR`. Keying the listing in sets them: NMI
to the monitor's routine at `$FE00`, which the manual has the reader key
in for HLT, and IRQ to `$F56F`, where nothing answers, which only a
`BRK` would reach and the program has none. HLT stops it, and the monitor
shows the address; RUN goes on, as AM (above).

Nothing in it depends on the 8255 beyond the keys and the digits, and
nothing was tried on a board. Of its NOPs, `$03FA-$03FB`, `$0455-$0457`,
`$04AC-$04AE`, `$0594` and `$05A1-$05A3` are never reached.

It was written again in Amico as `calculator.amico` (`compiler/examples/`),
when the owner decided on 2026-12-11 that it should be. It shows what the
original shows, key for key, the faults above included, but for one: a
quotient over 99999 that leaves something over shows OVR, where the
original divides it again with what was left over in front; one that
leaves nothing is divided again there too. It says at its top what it
does otherwise.

## La corsa dei cavalli

"Un gioco: 'la corsa dei cavalli'" closes Capitolo VII: its description is
the right-hand column of page 73, and page 74 prints its 243 bytes,
`$0200-$02F2`, as "Programma della 'Corsa dei cavalli'". "Il programma
viene dato come al solito nel codice oggetto e parte dalla locazione
0200." It was taken on with Tiro al bersaglio and the calculator (#94,
#93, #95). This is what reading and running it found;
`tests/manual-games.test.js` holds it.

**How it was read.** Cut from the scan at 400 dpi and read four times, on
Claude Opus, Claude Sonnet, Claude Haiku and Claude Fable, none seeing
another's reading. They agree on all 243 bytes. Where a reader wrote down
a doubt, every reader had chosen the same: a speck under the C of `C5` at
`$02B2`, like a cedilla, and marks by the `2A` at `$02C3` and the `65` at
`$02CA`, all blemishes of the print; and the usual pairs of this face, B
and 8, 0 and D, told apart on the page enlarged by the B's flat top and
the 8's pointed one, the 0's round corners and the D's square left side.
The code settles each of them too: `B6` at `$0235` and `B5` at `$0264`
are loads where `B8` and `85` would be `CLV` and a store; `2B` at `$024D`
and `0B` at `$0293` branch to instructions, where `28` and `08` would
branch into operands; `1B` at `$0253` goes to the count of laps, where
`18` would go into the loop that moves the track; `B0` at `$0298` is a
branch where `B8` would be `CLV`; `38`, `98` and `18` at `$0258`, `$02AC`
and `$02B9` are the `SEC`, `TYA` and `CLC` the arithmetic needs; and
`FE BF F7` at `$02ED` clear the top, middle and bottom bars. Every
branch lands on an instruction, and every address the code names is its
own or the monitor's. No other transcription of this listing was known,
and the owner's external folder has none.

**The game.** AD 0200 RUN. Three horses race along the six digits, each
one of their three bars: the top bar, the middle and the bottom, "i tre
segmenti paralleli di ogni cifra". They start off the left, and each moves
a digit to the right at its own pace, counted in showings of the
displays: 128 at first, a step in 0.54 s, all three together for the first
steps. A showing is 4,236 cycles, and a step adds some 390. A horse that
reaches the seventh digit, off the right, takes the race with it: all
three come back six digits, so the leader is on the left-hand digit again
and the others are where they were behind it, off the left if they are a
lap or more down. The eighth time this happens the right-hand digit shows
a 1, bars b and c, "la barriera di arrivo", and the first horse to reach
that digit ends the race, 54 steps from the start. The displays then stay
as they are, the winner's bar beside the 1, and no key does anything until
RES; AD 0200 RUN runs another.

**The whip.** At each step of a horse the program looks at the keys, and
if one of that horse's keys is down the horse's pace goes down by 1 or 0
showings; if not it goes up by 0 or 1, so a horse left alone slows. Below
its first pace of 128 a horse may break, "rompere": at each step a random
number's bits 3 to 5 against those of its pace, none from 120 to 127, one
chance in eight from 112 to 119, two from 104 to 111, and so on down. No
horse takes more than the winner's 54 steps, so none is whipped below 74,
where the chance is six in eight. A broken
horse slows by 1 or 2 showings a step, and by 2 or 3 if it is whipped,
"andateci piano allora", until a random number with bits 2 to 5 clear,
one in sixteen, mends it. Left alone no horse breaks. Over 400 races left
alone, each from five random bytes, the wins were 123, 141 and 136 for the
top, middle and bottom horse, and a race took 31.0 to 33.1 s; from RAM
as the emulator clears it, 31.2 s, and the bottom horse wins. Whipped at
every other step a horse won 40 races of 40 against two left alone, and
held to the whip throughout it still won 37, breaking 55 times in all.

**The keys are not the page's.** "La frusta è rappresentata dai tasti [↑]
per il cavallo in alto, [4] per quello di mezzo e [C] per quello in
basso." TESTAS (`$FEEB`) gives the column bits of the keys that are down,
in any row, and each horse looks at one of them: `01`, `02` and `04` at
`$02F0`. The top horse is whipped by 6, D and REG, the middle by 5, C and
RUN, the bottom by 4, B and ↑. So of the page's three, ↑ and 4 both whip
the bottom horse, C whips the middle one, and the top horse has none.
Keys of two columns held together whip two horses, as three players need.

**What else running it found.**

- **A key is read only at its horse's step**, once in some 0.54 s at
  first, and a press that is down and up between two steps is lost. The
  page says to press again and again, "pigiando ripetutamente"; holding
  the key does the most.
- **It reads the keys with Port A an output.** Every pass writes the mode
  word `$89`, which makes Port A an output, and calls TESTAS without
  making it an input; the monitor's own reads come after its mode word
  `$99`. La tombola elettronica does this on a number already out; this
  game does it at every step, and the whip is nothing but that read.
  The emulator gives the keys whatever Port A's direction, and there the
  game is as above. What a real 8255A gives back is not known (#88). On a
  stand-in that gives back Port A's latch, which is a guess, the latch
  holds the right-hand digit's pattern, whose low three bits are clear
  unless the top horse or the barrier is lit there, and those read as
  keys down: every horse is whipped at nearly every step whatever is
  held, the first breaks within the race's first 40 steps, and no key
  changes the race. The
  page describes a whip that works; whether its author's board read the
  pins, or the description was not tried against this listing, as its
  keys suggest, the page does not say.
- **Each race is the RAM's.** The random routine at `$02C5` works on five
  bytes at `$92-$96` that the program never sets. From the same RAM and
  the same keys at the same steps the race is the same; on the emulator,
  whose RAM starts at zero, the first race after switching on is always
  the same. RES keeps RAM, so the next race goes on from where the
  numbers stopped.
- **HLT and RUN** take the race up again as it was, but for the rest of
  the showing that HLT stopped. The program keeps the digit it is
  lighting in Y, which the monitor's DD saves at `$FC` and takes back,
  and the monitor's own showing after HLT leaves its own digit there; so
  the showing goes on from another digit, and may select a seventh, `$15`
  on Port B, where none is. Stopped at the third digit, it went on with
  the fourth, fifth, sixth and that seventh. The race is not changed.
- Horses a lap or more behind are drawn in page zero below the displays'
  bytes, at `$4B` at the lowest, where nothing else is; it is never seen.
- In a showing the horses step from the bottom one up, so two can reach
  the barrier in the same showing, by the code: the race ends at the
  first, and the other is drawn beside it. None did in the 400 races.
- `$02D8`, a `00` between the routine and the table it copies at the
  start, is never read. Nothing reads an address where no chip answers
  (#99), and nothing is done in decimal mode.

**The routine Il gioco del 21 borrows.** The section on Il gioco del 21
above has the routine at its `$03EC` as this one at `$02C5`, sixteen
bytes the same to the `DEX`. The four readings have this program go on
`10 F9 60`, `BPL` back to the loop and `RTS`, at `$02D5-$02D7`. Tiro al
bersaglio, page 89, has the same routine and, after the `DEX`, `10 F9 AD
92 00 60`, a `LDA $0092` before the `RTS`, as its own reading confirms
(below). In the 21 that ending makes `$03FC-$03FF` `10 F9 AD 92` and the
`00 60` printed at `$0400` the routine's last two bytes, as the 21's
section now says. Either way the routine gives back the same number in
A, since its loop has just stored it at `$92`.

Nothing was tried on a board.

It was written again in Amico as `horses.amico` (`compiler/examples/`).
It keeps the original's rules, the faults above included, and says at
its top what it does otherwise.

## Tiro al bersaglio

Issue #93. "Un gioco: il 'tiro al bersaglio'" ends Capitolo IX, on page
89, the chapter's last: the game in a few lines of text, and its 204
bytes, `$0200-$02CB`, in the box "Programma del tiro a bersaglio.
Locazione di partenza del programma 0200." This is what reading and
running it found; `tests/manual-games.test.js` holds it.

**How it was read.** Read four times off the scan, on Claude Opus, Claude
Sonnet, Claude Haiku and Claude Fable, none seeing another's reading, and
compared afterwards with an assisted transcription of the magazine's
printing, kept outside the repository, a fifth reading. The four agree on
145 of the 204 bytes. The printer's dot matrix often leaves out its lowest
row of dots and sometimes its second from the top, so a 6 looks like an
A, a 2 like a 7, an E like an F, and an 8 and a B differ only in whether
the bars meet the left side. Of the 59 bytes where the readings differ,
24 are not named below: at each one reader alone differed, Haiku, or
Sonnet at `$02C1`, and the scan bears out the other three: `$0215`,
`$0218`, `$021E`, `$022B`, `$022F`, `$0233`, `$0238`, `$023D`, `$0259`,
`$025C`, `$026B`, `$026C`, `$026E`, `$0270`, `$0277`, `$0278`, `$027D`,
`$028A`, `$028E`, `$02A2`, `$02B6`, `$02BF`, `$02C1` and `$02C4`. The
other 35, each glyph in doubt, were settled on the scan enlarged against
glyphs of the same page whose value the code fixes, and by the code:

- **6 or A**, wherever the readers differed on one: `86` at `$0204`,
  `$020D`, `$0251` and `$0253`, `B6` at `$0216`, `C6` six times, `D6`
  twice, `06` at `$0250`, `69`, `F6`, `65`, `96` and `60`. This face's A
  has its top dot centred over a `\` stroke; its 6 has the dot right of
  centre over a `/` stroke, and its right side only in the lower half. The
  code agrees at each: `8A` would be `TXA`, followed at `$0204` and
  `$0253` by an opcode the NMOS 6502 does not document, and at `$020D`
  and `$0251` by a `CMP (zp),Y` and then such an opcode, `JSR $02BA` lands inside an instruction, `CA`
  for `C6` turns `DEC` into `DEX` and shifts every instruction after it,
  and `F6` at `$02AC`, the branch back at the end, is the one that waits
  for RUN: `FA` would branch into an operand, `$02A7`, an undocumented
  opcode on which the emulator stops. The 6 at `$0250` and the D6 at
  `$0242` and `$0246` the code does not fix: `$0250` is where a shot
  starts, `06` the place just off the right edge and `0A` four places
  further, and `$D6` or `$DA` is only where the last key is kept. Both
  were read as the scan shows them.
- **2 or 7**, at `$0254`, `$0274`, `$0282`. `D7` at all three. The scan
  shows it: the 7's top bar is 25 to 26 pixels long at 400 dpi, a 2's on
  the page 19 to 21. And the code: a shot sets the flag at `$D7` that
  lets one hit count, and the hit tests and sets it. With `D2` at `$0254`, a shot would put the target back at the right,
  and the shot could never meet it at the left.
- **E or F**, at `$0262`, `$0269` and `$0291`. `E4`, `CPX`, at the two
  first, where no lowest row printed: `F4` is not a documented opcode.
  `CE` at `$0291`, where one dot of the lowest row shows, and `CF` would
  branch into the operand of `LDA #$00`.
- **8 or B**, at `$021F`, `$0237`, `$0266`, `$0267` and `$02B2-$02B5`.
  Where the left side is one straight stroke from top to bottom it is a B:
  `0B` at `$021F`, where Sonnet's 8 would start every target 8 places off;
  `BD B0`, `LDA $02B0,X`, the table of the shot's shapes. Where the top
  and middle bars stop short of the left side it is an 8: `08` at `$0237`,
  a step of the shot every 8 passes, and `08` four times in the table, the
  bottom bar.
- `$02B9` is `65`, `ADC`, as in the same routine in Il gioco del 21, where
  `LDA` would throw the first byte away, and the scan shows a 6, its bar on
  the third row of dots; `$023A` is `D8`, `CLD`, with the
  square corner of a D.

The fifth reading agrees with what was settled on all 204 bytes. It has
ten bytes more, `$02CC-$02D5`, after the `RTS`, which its notes call left
over and never reached; the page prints none of them, and after `$02CB`
only the monitor's prompt. It asks for two places to be checked on paper:
`$021E-$021F`, `29 0B`, which the scan has, as above; and `$0271-$0272`,
`D0 10`, which all four readers read and the code needs, the branch past
the hit.

**The game.** AD 0200 RUN: the six digits dark. A target, the top bar and
the upper left one, comes in at the right and goes left a digit at a time,
and out past the leftmost, "un bersaglio mobile che parte dalla destra del
display per poi 'sparire' al di là dell'ultima cifra a sinistra". Then the
next. A hex key fires: 8 passes later the shot comes in at the right, and
goes left a digit every 8 passes: the bottom bar of the four right-hand
digits, the middle bar of the second from the left and the top bar of the
leftmost, rising as it goes; it is gone 56 passes after the key. Where it
shares a digit with the target both show, and nothing more. Only at the
leftmost digit does it hit: there the shot's top bar and the target make
all the segments lit, "facendo accendere tutti i segmenti di quest'ultima
cifra", and the score goes up one, in decimal at `$F9`. The score is not
shown during the game. After the twentieth shot is gone, "I colpi a
disposizione sono 20", the program shows the score with the monitor's
SCAND1, `0000` and the hits, and waits for RUN, which starts a new game.
The page does not say what comes after the twentieth shot. The end is a
pass with no shot in flight and the count of shots, `$D0`, past zero; a
key pressed on the very pass that the twentieth shot leaves is read after
it has gone and before that test, and fires a twenty-first, and the game
goes on until that one has gone. Kept up, the count wraps round after the
148th shot, and the game cannot end until the 276th.

**How it runs.** A pass makes a target when there is none, moves the
target and the shot when their counts run out, calls the monitor's INIZIO
and TASTO for a key, then lights the six digits one after another, each
for a wait of 256 times round a `DEC` and `BNE`. A pass is 12,751 or
12,752 cycles, about 12.75 ms, ten more when the target steps.

- **The target.** A number from the routine at `$02B6`, its low six bits
  ORed with `$0C`, is the passes to each of the target's steps: 12 to 15,
  28 to 31, 44 to 47 or 60 to 63, 0.15 to 0.80 s a digit. Those bits ANDed
  with `$0B` are where it starts, 8 to 11 digits from the left, so three
  to six steps before it shows at the rightmost digit, 5. The routine is Il gioco del 21's at `$03EC`,
  the Corsa dei cavalli's at `$02C5`, to its `DEX`; here the `BPL` back is
  followed by `LDA $0092` before the `RTS`. From RAM as the emulator
  clears it the first target is at 9 and steps every 13 passes, after a
  first wait of 256 from the count at `$D4`, which nothing sets at the
  start; a board's RAM gives another.
- **The shots.** A key fires only if it is not the last key read, kept at
  `$D6`, and no shot is in flight: one shot at a time, and a key held
  fires once. A key pressed while a shot flies is read, and so does not
  fire when the shot is gone; it has to be let go and pressed again. "si
  possono sparare anche in successione, ma senza sprecarli". What counts
  is the key the monitor reads, not a key's going down: a key held under
  another reads as the other, and fires when the other is let go. The page says
  "un tasto qualsiasi"; AD, DA, +, RUN and REG do not fire, since the
  program takes only codes below `$10`.
- **A hit,** found as the shot's `01` and the target's `21` XORed to `20`,
  is counted once a shot, by the flag at `$D7` the shot sets. The leftmost
  digit stays all lit while both are there, and the shot then goes with
  the target: both leave together, and the next shot can be fired only
  then. To meet a target that steps every 13 passes, as the first does
  from cleared RAM, the key has to come at one of 20 passes, a quarter of
  a second: the 13 the target is at the leftmost digit and 7 more.
- **HLT and RUN lose the score**, nearly always. The monitor's NMI
  routine puts the address of the halt at `$FA-$FB` and the byte there at
  `$F9`, the score.
  The halt is nearly always in the wait while a digit is lit, at
  `$0289-$028C`, so HLT shows `028B D0` or `0289 C6`, about two times in
  three the first, RUN goes on with the game, and the end shows that
  address and a score that began at its byte. The next hit adds 1 to `D0`
  in decimal, which on the emulator gives `31`, or to `C6`, `27`: a sum of
  a byte that is not decimal, for which the emulator's arithmetic has not
  been checked against the chip ([6502
  conformance](../../6502-conformance.md)). Only a halt between a hit's
  sum and its store, `STA $F9`, keeps the score: RUN gives the sum back
  in A, and the store puts it over the byte the monitor left.
- **Decimal mode** is set for a hit's sum and stays set to the `CLD`
  before the program next calls the monitor; it is clear at every call of
  INIZIO, TASTO and SCAND1 and at every new number. Only the first number
  of a game is made in whatever mode RUN gives, and the monitor gives
  decimal mode to the next program RUN after one halted in it (the
  [monitor review](../../monitor-rom-review.md), bug 1); from cleared RAM
  the number is the same.

**What may not be as on a board.** It reads nothing but its own bytes,
page zero and the stack, and every read of the keys follows INIZIO's mode
word `$99`, so neither #88 nor #99 touches it. Its timing is all its own
loops. The first target and its speed come from RAM the program never
sets, `$91-$96` and `$D4`, and so does the first wait, at `$D8`, which a
board fills with whatever it powers up with. Nothing was
tried on a board.

It was written again in Amico as `target.amico` (`compiler/examples/`).
It keeps the original's rules, the faults above included, and says at
its top what it does otherwise.

## Operazioni aritmetico-logiche

Page 100 of Appendice 2 gives both the instructions and the 512 bytes
of [the drill](operazioni-aritmetico-logiche-0200.hex). The file keeps
the print. Two independent readings agreed throughout. The third
differed at six places, checked on the scan enlarged:

- At `$026A`, `$0332` and `$0353` the letter has the straight left
  edge of B and dots on the right, faint in the first. All three are
  `7B`, the same E as in LODE, here in EOR, ERRATO and ESATTO.
- `$0310` is `05`, with the rounded zero, and `$032A` is `B7`, with
  the straight left edge. The branches land at `$0316` for a digit
  and `$02E2` for the next scan. `$03FE` is `6F`, the lower loop
  clear, the same IRQ vector as in the calculator.

**A round.** AD 0200 RUN shows PRONTO. Each time round, INCPT at
`$FF50` advances the monitor's address. REG mixes the low byte into the
high by exclusive OR. Those two bytes, high first, are the question.
ESEGUI and then the operation show for about a second each, then the
two numbers and 00. The last hex digit of the second number chooses
the operation. Halve it, dropping the remainder, until it is below 5.

| Last digit | Operation | Result |
| --- | --- | --- |
| 0 | add | left plus right, low byte |
| 1 | sott | left minus right, low byte |
| 2, 5, A, B | and | bitwise AND |
| 3, 6, 7, C to F | or | bitwise OR |
| 4, 8, 9 | Eor | exclusive OR |

Key two hex digits, including a leading zero. AD shows the operation
again without losing the first digit. With the timing of `runFrom` and
`press` in `tests/helpers/listings.js`, REG gives `11 13 00` after
or. The first 1 gives `11 13 01`. The 3 completes the answer and the
program goes straight to ESATTO, without another scan of the numbers.

**The clock.** A scan with no key takes 4,261 cycles, four more when
`$06` wraps and advances `$07`. The grade is by that second byte, in
units of about 1.09 seconds at 1 MHz. From 0 through 10 it is LODE,
11 through 20 BENE, 21 through 35 SUFF, 36 through 50 POCO, then back
to PRONTO. From 51 through 59 even ESATTO leads to RIPETI. At 60
the program asks for a repeat without waiting for an answer, 65,444,960
cycles from `$02E2` to `$03E3` if left alone. A wrong answer gives
ERRATO then RIPETI.

**Where the print goes wrong.** The assisted copy supplied separately
changes six bytes. Here is what running the two versions found.

- A key still down at `$02FF` branches to `$02E1`, the operand of
  `STA $F9`. The CPU reads `F9 E6 06` as `SBC $06E6,Y`, skipping
  `INC $06`. The branch at `$02E4` now tests that subtraction. A zero
  advances `$07` by a whole unit on a single scan. With RAM initially
  zero, holding the 1 of the example for 60,000 cycles adds 13 units.
  The immediate answer earns BENE. With `E1` for `E0` at `$0300`
  the branch goes to `$02E2`, and the same answer earns LODE.
- AD charges one unit explicitly at `$0311`. After the word the branch
  at `$0316` lands at `$02DF`, in `STA $05`. It runs `ORA $85` and
  the same subtraction, now with Y equal to 6. On cleared RAM that
  costs a second unit. With `CA` for `C7` at `$0317` it too goes
  straight to `$02E2`.
- After RIPETI the routine at `$03E3` needs to return. At `$03FC` the
  page has `00 FE 6F F5`, a board's RAM vectors. The first byte is
  BRK. Through the monitor the CPU reaches `$F56F`, where the emulator
  halts on `FF`. Changing just `$03FC` to `60` (RTS) lets the same
  question come round again. The supplied copy also puts three NOPs
  after that return. Those are padding. The repairs are a reconstruction,
  not evidence of what the author had in memory.

**In Amico.** [The new drill](../../../compiler/examples/drill.amico)
uses those two branch targets and retries after RIPETI. One edge of the
repaired clock remains. If AD advances the count to 60 just before
`$06` wraps, the next test sees 61 and misses the timeout. From 139
through 255 the first signed branch (`CMP #$0B`, `BMI`) awards LODE
again. `tests/amico-games.test.js` checks both versions at that edge.
