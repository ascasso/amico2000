# Writing programs for the AMICO 2000

Amico is a small language for the AMICO 2000 in which every value is a byte.
`amicoc`, its compiler, runs on a computer with Node.js and turns a program
into native NMOS 6502 instructions for the board. The compiler and the source
text take up no space on the board. A program is a file ending in `.amico`.

Amico is new. It was written for this project in 2026; it is not ASEL's
software and was never part of the machine. What was decided for it, and
what is planned, is in [docs/amico-design.md](../docs/amico-design.md).

This is the reference: what a program does, with examples. Which texts are
programs at all is in [the specification](specification.md), the language's
grammar and the rules a program keeps beyond it, each with the compiler's
words. Where the two differ about whether a program is valid the
specification is right; about what a valid program does, this README is.

The same compiler also runs in a browser, on the site's
[page for Amico](https://ascasso.github.io/amico2000/amico.html), which
shows a program line by line beside its instructions and hands it to the
emulator. What follows is the command line.

## Try the square table

From the repository root, choose the output you need. Each command writes to
standard output. The compiler needs only Node.js.

```sh
node compiler/amicoc.js --asm  compiler/examples/squares.amico > squares.asm
node compiler/amicoc.js --bin  compiler/examples/squares.amico > squares.bin
node compiler/amicoc.js --tape compiler/examples/squares.amico > squares.amtape
```

- **At the emulator**, choose Instant cassette mode and import `squares.amtape`
  with **Load ROM or tape**. Key `AD 0000 DA 01 + 00 + FF`, then
  `AD FC54 RUN` to load program 01 at its recorded address. Key `AD 0200 RUN`
  to start it. Press A for `64` or F for `E1` on the two right-hand digits.
  The program runs until RES is pressed. The ordinary file picker's raw
  binary load address is `$0000`, so use the tape output for this workflow.
- **At a board**, enter the bytes from the listing starting at `$0200` and RUN
  there. The raw binary also starts at `$0200` and has no address header.
- **At an assembler**, the listing is 64tass source. The comments give the
  address, bytes, and originating source line for keypad entry and single step.
  An independent check is `64tass -b -o check.bin squares.asm` followed by
  `cmp check.bin squares.bin`.

The square-table program occupies 40 bytes, 16 of them its table. Open the
[example](examples/squares.amico) next to the assembly. The source variable
`key` stays in A for the comparison and moves to X for the lookup.

## Play a game of matches

[matches.amico](examples/matches.amico) is a simple game of matches written
for this project, not the supplement's 21 fiammiferi: for that, see
[matchsticks.amico](examples/matchsticks.amico) under the supplement's games
below. Compile matches.amico using the same commands
and keypad sequence, substituting `matches` for `squares`. If `squares` is
still running, press RES first: until then the keys go to it and not to the
monitor. Start with 21
matches. Press 1, 2, or 3 to take that many and leave at least one. The
AMICO replies. The three display pairs give your move, the board's move,
and the number left in decimal. The player left with the last match loses.
The final display reads `5AFE 01` or `DEAD 01`. Use RES and `AD 0200 RUN`
to play again.

This adaptation of the manual's game opens with a reply of one, giving the
human player an opening to discover. Subsequent moves aim to leave one match
modulo four. It responds as soon as a press is confirmed. Its 176-byte image
includes debouncing, and it uses five more bytes in zero page. The manual's
transcribed assembly listing occupies 148 bytes and has different timing and
opponent logic. [Original listing](../docs/manual-extraction/listings/21-fiammiferi-0200.hex)
The original written again as closely as Amico allows is
[matchsticks.amico](examples/matchsticks.amico), under Games from the
supplement.

## Games from the supplement

Among the games the supplement prints in machine code are, in Appendice
2, a lunar lander, Filetto, Battaglia navale, Asteroidi, a slot machine,
Duesette, Caccia al numero, Il labirinto, Il gioco del 21 and 21
fiammiferi, and at the
end of Capitolo V, the program on the kit's cassette, La tombola
elettronica, at the end of Capitolo VI, the master mind, and at the end
of Capitolo VII, La corsa dei cavalli, and at the end of Capitolo IX,
the tiro al bersaglio. The first two programs of Appendice 2, the
Calcolatrice elettronica and Operazioni aritmetico-logiche, are here too. Each written
again here keeps as close to the original as
the language allows, says at its top where it does not, and starts with
`AD 0200 RUN`. `tests/amico-games.test.js` plays each on the emulated
board: the lander, the battleship, the asteroids, the slot machine, the
two sevens, the number hunt, the maze, the 21, the tombola, the 21
matchsticks, the master mind, the horse race, the target shooting,
the calculator and the drill against the original, the same keys to both, and Filetto in every position of the
game.
What reading and running the originals found, faults included, is in the
[listings' README](../docs/manual-extraction/listings/README.md).

- [lander.amico](examples/lander.amico) is the lunar lander, Jim
  Butterfield's for the KIM-1. Its flight is the original's to the last
  digit: the same decimal numbers, in the same bytes at `$D5-$E2`, worked
  out in the same order. The four digits on the left are the altitude, the
  two on the right the speed. Keys 1 to 9 set the engines, 5 holds the
  speed, 0 stops them for good; C shows the fuel, another letter the
  altitude again. Land at a speed of 5 or less for `5AFE`. RUN flies
  again. Two things differ: the original reads the key after a key for the
  engines in decimal mode, where the monitor gives the letters and the
  function keys other codes, so that C does not show the fuel, D flies
  again and RUN does not; and a step of the flight takes 7% longer here,
  about 9.7 ms against 9.1, so the same flight is a little slower to
  watch. It is 422 bytes, where the original is 218: Amico adds a byte at
  a time, and each carry from one byte of a decimal number to the next is
  a test of its own.
  [Original listing](../docs/manual-extraction/listings/atterraggio-lunare-0200.hex)
- [tictactoe.amico](examples/tictactoe.amico) is Filetto, tic-tac-toe
  against the board. The board is the second, third and fourth displays, a
  column each, the top, middle and bottom bars its rows, numbered as on a
  numeric keypad, 7 8 9 over 4 5 6 over 1 2 3. Key a square. Our marks are
  steady and the board's blink; a line of three blinks slowly, and so does
  a full board. Then RUN starts a game the board opens, + one that we
  open, and REG shows ODDS and how well it plays, 00 to 0F, which a hex
  key sets; DA goes back. It plays a little better after losing and a
  little worse after winning. It takes a win, stops a line of ours, and
  else chooses between a good square and an edge by its number, as the
  original does; but it lays no forks and stops ours only by playing on a
  line we have begun: the original has room for more in its 614 bytes
  than 508 bytes of Amico hold. It answers when our key comes up, not after a pause of nearly
  two seconds; its corners and edges come in one order, not one drawn for
  each game; its random numbers are the time we take; and it blinks more
  slowly, written when the emulator hid the original's blinking, which
  the page now shows (#62). 471 bytes.
  [Original listing](../docs/manual-extraction/listings/filetto-0100.hex)
- [battleship.amico](examples/battleship.amico) hides a ship of three
  squares in a line in a sea of eight rows by eight columns, and gives
  twenty shots to sink it. Key a row and a column, 1 to 8 each, and F to
  fire. The left pair shows the square, the middle pair the shots left, the
  right pair the hits. Three hits show `DEAD` and the shots it took; after
  twenty shots the ship's squares are shown. RES and `AD 0200 RUN` play
  again. Three things differ. A square of the ship is a hit once: the
  original counts a square hit again, unless it was the shot just before,
  so that one square found sinks the ship. The ship is hidden at the first
  key, from numbers drawn while the displays waited for it, where the
  original hides it at once from whatever memory holds: noise on a board
  just switched on, but zeros in the emulator, which always gave the same
  first ship. And the displays stay lit while a key is held, and show the
  game again after HLT and RUN; so a key is read once to a showing of the
  displays, every 4.7 ms. The numbers are the original's, from memory
  that holds decimal digits, and so are the 168 ships it can lay, each as
  likely as there. It keeps only the ship's three squares, since the
  original's sea is in page zero, `$00-$99`, where Amico keeps its
  variables. 468 bytes, where the original is 334.
  [Original listing](../docs/manual-extraction/listings/battaglia-navale-0200.hex)
- [asteroids.amico](examples/asteroids.amico) is Asteroidi: a ship flies
  into a field of asteroids that comes down the six digits, three rows to
  a digit on their bottom, middle and top bars. The ship is the bottom bar
  that blinks; 0 moves it left and 3 right, and held they go on moving it.
  Each row passed is a point, and an asteroid on the ship ends the flight
  with the score on the displays. It flies as the original, read for read
  of the keys and digit for digit, at the original's speed to a thousandth:
  a row every 1.66 seconds. Two things differ. The original's field is
  meant to come round, but the program wraps it as if it began a page:
  past its 43rd row it reads its own code as asteroids, and no score above
  49 can be made, 48 on a board just switched on. Here the field comes
  round. And the score is kept apart
  from the display's fields, so that HLT and RUN do not lose it. It drives
  the digits itself, as the original does. 405 bytes, where the original
  is 278.
  [Original listing](../docs/manual-extraction/listings/asteroidi-0200.hex)
- [slot.amico](examples/slot.amico) is the slot machine. The two digits on
  the right are our tokens, 25 to begin with; a key plays one, and the
  reels on the second, third and fourth digits turn and stop from the
  left, each on the middle bar with nothing beside it, the upper right
  bar, the lower, or both. Three alike pay 15, 7, 5 or 4; else a left-hand
  reel with both bars pays 2. The tokens stop at 99, and at none the AMICO
  gives no credit. It plays as the original, showing for showing of the
  displays, with the same numbers in the same bytes, `$00-$09`, and a
  showing within four parts in a thousand of the original's time, at any
  step and count of tokens. The number the reels stop by is
  the time between letting go of a key and pressing the next, as there.
  The original's display routine is called from five places; Amico has no
  routines, so this is one loop that shows the displays each time round
  and does the step of the game the showing is for. 422 bytes, where the
  original is 209.
  [Original listing](../docs/manual-extraction/listings/slot-machine-0200.hex)
- [sevens.amico](examples/sevens.amico) is Duesette, a game for two. At
  RUN the digits' patterns turn over; REG leaves two on the data digits,
  the left the model. Each hex key moves the right one's bits up a place
  and lays the key's over them; make it the model and the address digits
  say "bEnE" and blink. Each player has four moves, each marked on an
  address digit. It plays as the original, showing for showing, with the
  same numbers in the same bytes, at its pace within a hundredth while
  the segments turn and blink, and up to four and a half hundredths
  slower while it waits for a key to be let go. It keeps the original's "settematto", which is not the page's: a
  right digit whose bits moved up are the leftmost digit's byte also wins,
  which in the first three moves is a blank right digit. It counts the
  pause between blinks in a variable, where the original uses the stack
  pointer. 272 bytes, where the original is 158.
  [Original listing](../docs/manual-extraction/listings/duesette-0200.hex)
- [hunt.amico](examples/hunt.amico) is Caccia al numero, played by ear:
  on the emulator set the bench's Speaker to On, and on a board wire a
  loudspeaker from Port C to ground, as the page has it. REG hides a
  number; in turns the bottom bars show and a note sounds, higher the
  nearer the number keyed. Each guess has to come nearer by less than the
  last, or the quarry flees. It plays as the original, read for read of
  the keys, with the same numbers in the same bytes, a round within a
  fiftieth of the original's time, and keeps its faults as part of the
  game: the keys read once a round, and a guess more than 80 away
  measured the other way round. Amico cannot wait as briefly as the
  original's `DEX`, so its note counts four at a time, in the time the
  original takes for four: from 48 up its period is within a thirteenth
  of the original's, from 100 up within a twenty-fifth, and nearer 0 it is
  longer. 393 bytes, where the original is 211.
  [Original listing](../docs/manual-extraction/listings/caccia-al-numero-0200.hex)
- [maze.amico](examples/maze.amico) is Il labirinto, which is Jim
  Butterfield's Multi-Maze for the KIM-1. We are the blinking middle bar
  of the third digit; each digit is a column of the maze, its bars the
  walls above, beside and below us. 9 goes up, 1 down, 4 left and 6
  right; out of the maze nothing shows but us. RUN makes a new maze from
  the last, turning over as many pairs of walls as bits were set in a
  count kept while it was down. It plays as the original, read for read
  of the keys, with the same numbers in the same bytes and the same
  writes to the 8255, at its pace within three thousandths, and keeps its
  faults. Its maze is in page zero, so AD 0200 RUN starts again from the
  maze on the page, where the original goes on from the last; and its
  count goes up a third as fast. 507 bytes, where the original is 288,
  its maze included.
  [Original listing](../docs/manual-extraction/listings/labirinto-0200.hex)
- [blackjack.amico](examples/blackjack.amico) is Il gioco del 21, which
  is Jim Butterfield's Blackjack for the KIM-1. RUN shuffles the pack,
  "CArtE-"; then "Pun?" and our tokens. A key 1 to 9 is the bet; 3, 4
  and 5 draw a card, 0 stands, and the dealer draws to 17. It plays as
  the original, read for read of the keys, with the same numbers in the
  same bytes, but for those the original keeps at `$40-$7B`, which are
  moved up by `$60`, and the same writes to the 8255 but a mode word before
  each look at the keys; a look at the keys within half a hundredth of
  the original's time, but up to a sixth slower where a step of the game
  comes between two. It keeps the
  original's faults, and leaves out the routine at `$03EC` whose number
  the game never reads. 1236 bytes, where the original is 514: it needs
  the RAM expansion, as the original does, and goes on over the vectors
  at `$03FC`.
  [Original listing](../docs/manual-extraction/listings/gioco-del-21-0200.hex)
- [tombola.amico](examples/tombola.amico) is La tombola elettronica,
  which is not one of Appendice 2's games: it is the second program on
  side 2 of the kit's cassette, whose use the supplement describes in
  Capitolo V, on pages 47 and 48, and whose bytes it prints on page 51,
  the chapter's last. The board is the bag the 90 numbers come out of.
  AD 0200 RUN shows VIA; F draws a number, shown on the data digits, and
  after the 90th shows FINE. Key a number and D says whether it is out,
  `24 i` or `24 o`; E shows how many are out, `09-E`; B and then C go
  through them in the order they came out, to `U---`; RUN starts again.
  The number drawn is where a count stands when F is seen, which goes
  round all 90 in 0.43 s, as there. It plays as the original, pass for
  pass of its loop, with the same numbers in the same bytes, `$08-$0F`, a
  round of the count within three thousandths of the original's while a
  number is left, and keeps its faults as part of the game: `56-E` before
  the first number, keys that have to be held near the end, a key let go
  between the look at the keys and the read that is taken for F, RUN among
  them, which held and let go can open a game with 09 drawn, and the RUN
  after HLT that starts a new game unless it is up before the next look.
  It starts at `0200`, where the original starts at `0230`; it keeps the
  order the numbers came out in a page up, at `$0110 + n`, since the
  original's `$10 + n` is where Amico keeps its variables; and it makes
  Port A an input before each look at the keys, which the original does
  not on a number already out (#88). With all 90 out both look at the keys
  twice a pass, and that pass is 92 cycles longer here, a round two
  hundredths. 498 bytes, where the original is 512, 68 of them NOPs: it
  fits below the vectors, as the original does.
  [Original listing](../docs/manual-extraction/listings/tombola-0200.hex)
- [matchsticks.amico](examples/matchsticks.amico) is 21 fiammiferi, of
  Appendice 2, page 103, where `matches.amico` above is a game of our own
  after it. 21 matches; we go first, and each side takes 1, 2 or 3 with
  the keys; whoever is left with the last loses. The digits show our
  move, the board's and how many are left, and the board answers 3.27 s
  after us; `DEAD 01` when it leaves us the last, `5AFE 00` when it takes
  it. It plays as the original, showing for showing, with the same
  numbers in the same bytes, through each of the 297 games the keys can
  play, and keeps its faults: the board leaves a count of 4n + 1 wherever
  it can but at 19, so that opening with 2 is the one way to win; it
  reads `$EAEA`, where nothing answers, and takes 2 when the byte there is
  below `A0`, which on the emulator and most likely on a board it is not;
  a key held past its answer is our next move; and HLT and RUN lose the
  count. It counts in decimal only for its three sums, where the original
  sets decimal mode at our first move and leaves it set, and answers
  three thousandths later. 187 bytes, where the original is 148.
  [Original listing](../docs/manual-extraction/listings/21-fiammiferi-0200.hex)
- [mastermind.amico](examples/mastermind.amico) is the master mind,
  Programma 2 of Capitolo VI, on page 62, the chapter's last, and not one
  of Appendice 2's games either. AD 0200 RUN chooses a number of four
  digits, the six digits flashing `0000 00`, until C is pressed. Key four
  digits, which come in on the address digits from the right, and F
  scores them: the right data digit says how many of them are in the
  number, the left how many are in their place, and `44` is the number
  found. It plays as the original, pass for pass, with the original's
  number, guess and counts in the same bytes, `$00-$0D`, and chooses the
  same number at the same pass. It keeps the original's faults as part of
  the game: a number with a digit twice, chosen 2.6% of the time, which
  the page says never happens; a score that counts every pair alike, so
  that such a number keyed scores `46` or `4A`; a key let go between the
  look at the keys and the read, which is taken for F; and HLT and RUN, which go
  on with the address the monitor showed as the guess. It starts at
  `0200`, where the original starts at `02A0` and has its game at `0200`.
  Amico takes nothing back from a call, so where the original asks the
  monitor's quick test whether a key is down it calls the key routine,
  which takes longer, and reads the key with decimal mode clear, where the
  original stays in decimal mode, which the monitor hands on after HLT.
  It has no shift, so it moves the digits keyed and splits the guess by
  counting sixteens. Its passes are the original's within 0.8% while it
  chooses, and in the game 79 cycles longer, 4,411 against 4,332, with
  no key down; the gap in which a key let go is taken for F is 116 to 277
  cycles, by the key, where the original's is 105 to 169. 436 bytes, where
  the original is 251: it fits below the vectors, as the original does.
  [Original listing](../docs/manual-extraction/listings/master-mind-0200.hex)
- [horses.amico](examples/horses.amico) is La corsa dei cavalli, the game
  that closes Capitolo VII, on pages 73 and 74. AD 0200 RUN puts three
  horses off the left of the displays, each one of the digits' three bars,
  and they race to the right; each time one reaches the seventh digit,
  off the right, all three come back six, and the eighth time a 1 lights
  on the right-hand digit and the first horse there wins. Up to three can
  play, each with a whip, the keys of one column: 6, D or REG for the top
  horse, 5, C or RUN for the middle one, 4, B or + for the bottom one. A
  horse whipped goes faster, but whipped too hard it may break and fall
  back until it mends. It races as the original, step for step, with the
  original's numbers in the same bytes moved up by `$40`, `$BC-$D6`,
  since Amico keeps its variables at `$20-$7F`. It keeps the original's
  faults as part of the game: the keys are not the page's, which gives +
  for the top horse and 4 for the middle, both of which whip the bottom
  one; a key is read only at its horse's step; and the random numbers
  come from RAM the program never sets, so on the emulator the first race
  after switching on is always the same, and RES races on from where they
  stopped. Where the
  original asks the monitor's TESTAS for the keys with Port A still an
  output, which on a real 8255A may give back the segments (#88), it
  makes Port A an input first and reads the three rows itself. Amico has
  no routines, so it draws the step's random numbers in one loop, and
  looks at the keys before them, where the original looks after one or
  two. It drives the digits itself: a showing is 4,235 cycles against
  the original's 4,236, and a race up to three ten-thousandths longer;
  once the race is over, 4,128 against 4,191. It keeps the digit it is
  lighting where the monitor does not write, so HLT and RUN go on with
  the showing as it was, where the original's goes on from the digit the
  monitor left at `$FC`.
  507 bytes, where the original is 243: it fits below the vectors, as the
  original does.
  [Original listing](../docs/manual-extraction/listings/corsa-dei-cavalli-0200.hex)
- [target.amico](examples/target.amico) is the tiro al bersaglio, on page
  89, the last of Capitolo IX. AD 0200 RUN: a target, the top bar and the
  upper left one, crosses the displays from the right, and a hex key fires
  a shot, which rises from the bottom bars to the top bar of the leftmost
  digit. It hits only there, with the target, and lights all the digit's
  segments. After twenty shots the displays show `0000` and the hits, in
  decimal, until RUN plays again. It plays as the original, pass for pass,
  with the original's numbers in the same bytes, `$D0-$D8`, `$91-$96` and
  `$F9`, and makes the same targets from any bytes there when RUN starts
  it with decimal mode clear; in decimal mode, which the monitor hands on
  from a program halted in it, the original makes its first number in
  that mode and Amico, which starts with `CLD`, in binary. It keeps the
  original's faults as part of the game: the function keys do not fire,
  though the page says any key does; a key pressed while a shot flies is
  lost, and one held under another fires when the other is let go; a key
  on the pass the twentieth shot leaves fires a twenty-first; and HLT and
  RUN nearly always lose the hits. Amico has no carry,
  so the random number is summed a byte at a time and a pass that makes a
  target is 105 to 122 cycles longer than the original's; any other pass
  of the game is 12 to 40 longer than the original's, 12,751 with no
  shot, key or target on the digits. The original's first digit waits as
  long as a byte it never sets says, Amico's as long as every other.
  Decimal mode is set only for the sum of a hit, so HLT leaves it clear
  unless it stops that sum. It also works in five bytes at `$20-$24`,
  which the original leaves alone. 330 bytes, where the original is 204,
  below the vectors.
  [Original listing](../docs/manual-extraction/listings/tiro-al-bersaglio-0200.hex)
- [calculator.amico](examples/calculator.amico) is the Calcolatrice
  elettronica, the first program of Appendice 2, on pages 97 to 99.
  AD 0200 RUN, then CL and SM: a calculator of five decimal digits and a
  sign, with a memory. The hex keys are the digits, A to F are = CL + -
  x :, and the function keys +/- SM RM AM MM, as the page's table has
  them; a result over 99999 shows OVR, a division by 0 Error. It shows
  what the original shows, key for key, after every key: the page's
  examples, every key, and keys pressed at random. The original keeps a
  number as six decimal digits and works in 24-bit binary; this one keeps
  a digit to a byte and reckons in decimal, seven digits at a time, and
  works out where the original's binary goes wrong, so as to keep its
  faults as part of the calculator: a negative multiple of 256 is 256
  out in a sum; a sum from 131072 to 1048575 shows its last five digits
  and no OVR; digits keyed after a result go after it; AM and MM do a
  pending operation into the memory; and +/- pressed twice can come
  back. One fault it keeps only in part: a quotient over 99999, which
  only those faults can bring about, the original divides again with
  what was left over in front. This one does too where nothing was left,
  so by 1 it divides for ever, the digits dark until RES, as there, and
  `2 x 1 = 00000 : 2 =` gives 50000; where something was it shows OVR,
  and the original goes on for ever or ends with a number that is no
  quotient. It looks at the keys every 4,312 cycles against the
  original's 4,217 and shows a digit as soon, but a product, a quotient,
  AM or MM takes up to twice the original's time, 0.17 s at most, and
  longer for a quotient divided again. It never sets decimal mode, keeps its numbers at `$AE-$BB`
  where the original's are at `$20-$28`, and its image sets the IRQ
  vector to `FE30`, where the listing's sets `F56F`. 1,443 bytes, where
  the original is 1,120: both need the RAM expansion, and this one goes
  on over the vectors.
  [Original listing](../docs/manual-extraction/listings/calcolatrice-0200.hex)

- [drill.amico](examples/drill.amico) is Operazioni aritmetico-logiche
  on page 100. At PRONTO press REG. Read the operation after ESEGUI,
  then the two hex bytes. Key the low byte of their sum (add), left
  minus right (sott), AND, OR or exclusive OR (Eor), in two digits.
  For example, for Eor and `2B 29` key `02`. AD recalls the operation.
  A quick right answer earns ESATTO and LODE. A mistake, a late answer
  or a timeout brings the same question back after RIPETI. The print
  stops there. This version also counts time normally while a key is
  down and charges one count for AD. Its extra look at the keys stretches
  the idle timeout from about 65 seconds to 68. It fits below the
  interrupt vectors in 507 bytes.
  [Original listing](../docs/manual-extraction/listings/operazioni-aritmetico-logiche-0200.hex)

## A sum, a word, the LEDs, a clock and a sliding text

Five more short programs. Each compiles with the commands above and starts
with `AD 0200 RUN`.

- [sum.amico](examples/sum.amico) is the manual's first program, Tabella 7:
  it adds the bytes at `0006` and `0007` into `0004`. Key the two numbers in
  first, `AD 0006 DA 09 + 01`, run it, and read the sum with `AD 0004`. Its 11
  bytes are a `CLD` and the manual's ten, with the `CLC` after the load where
  the manual has it before.
- [word.amico](examples/word.amico) writes the manual's word, ASEL, on the
  displays, a byte of segments to a digit. Change the six bytes for another
  word. RES ends it.
- [leds.amico](examples/leds.amico) counts in binary on the four LEDs D4 to
  D7, twice a second, by writing to the 8255's ports. The displays stay
  dark, as they should. RES ends it.
- [clock.amico](examples/clock.amico) is a clock, after the one in
  Sperimentare of May 1979: hours, minutes and seconds on the six digits,
  counted in a `decimal` block. Key the time to start from first, two decimal
  digits each for the seconds, the minutes and the hours:
  `AD 0000 DA 56 + 34 + 12` for 12:34:56. RUN at `0200` when that time comes.
  On the emulated board one of its seconds is 1,000,002 cycles of the
  processor. A board's crystal is not so exact, and a line of the program is
  there to set the clock by, thirteen millionths of a second to a step. It is
  90 bytes and two in page zero, where the article's is 63 and four.
  [The article's listing](../docs/manual-extraction/listings/orologio-1979-05.txt)
  The time is kept in the display fields, as the article keeps it, so HLT
  loses it. RES ends the clock.
- [slide.amico](examples/slide.amico) slides a text across the six displays,
  a digit at a time, four steps a second. The text is a line of the program,
  `table segments "..."`, in the manual's alphabet for seven segments, which
  cannot spell the machine's own name: it has no M. Change the text, and
  `last` with its length. 87 bytes, 31 of them the text. RES ends it.

## Language

Write one statement per line. Names start with a lowercase letter and may
contain lowercase letters, digits and underscores. The words of the language
cannot be names: `if`, `else`, `end`, `and`, `or`, `loop`, `for`, `break`,
`next`, `stop`, `decimal`, `const`, `table`, `byte`, `in`, `display`, `keypad`
and `call`.
A `#` begins a comment.
All values are unsigned bytes. Write decimal literals as `21` or hex as
`$15`. Leading zeros change nothing, so `021` is 21 and not an octal number,
and hex digits may be capitals or small letters: `$0f`, `$0F` and `15` are
one value. A literal above 255 is refused. Arithmetic wraps modulo 256.

| Source | Effect |
| --- | --- |
| `left = 21` | Introduce or update a byte. Reading a named variable requires an assignment on every path reaching that read. |
| `left = left - take` | Compute one binary operation per expression. The operators are `+`, `-`, `&`, `\|`, and `^`. Both operands are literals, constants, variables, display fields or named locations. |
| `if left >= 10` | Compare bytes using `<`, `<=`, `>`, `>=`, `==`, or `!=`. The left side may be an operation, a read from a table or a row, or a key read; the right side is one value: a literal, a constant, a variable, a display field or a named location. Several comparisons may be joined by `and` or by `or`. `else if` tries another condition, and an optional `else` starts the last arm. Close with `end`. See Conditions. |
| `loop` | Repeat the enclosed statements until a `break`, or for ever. Close with `end`. Blocks can nest. |
| `for i in 0..5` | Repeat the enclosed statements once for each value from the first to the last, both included, with the name holding the value. Close with `end`. See Loops. |
| `break` | Leave the `loop` or `for` the statement is in, and go on after its `end`. See Loops. |
| `next` | Go round the `loop` or `for` the statement is in again, at once. See Loops. |
| `decimal` | Count in decimal: in the enclosed statements `+` and `-` take a byte as two decimal digits, so that `$59 + 1` is `$60`. Close with `end`. See Decimal. |
| `stop` | Jump to the monitor's reset entry. Reaching the end of a program does the same. The monitor then puts its own address and data on the displays, `0000` and the byte there, so whatever the program was showing is gone. To end with a result showing, end with `display.hold()`. |
| `const start = 21` | Name a byte. The name may then stand in place of a literal: as an operand, on the right of a comparison, as a table's index or last index, among a table's bytes, in a table's formula, as a row's count and at either end of a `for`. It cannot stand for an address: `call` and `byte ... at` take an address only as a number. Another constant may be given in place of the literal. Declare it before executable statements. A constant cannot be assigned to. |
| `byte sum at $04` | Give a memory location a name. Reading the name reads that byte and assigning to it writes it, each time. Declare it before executable statements. See Memory and ports. |
| `byte segment[6] at $8f` | Give a row of bytes a name: here six, from `$8F`. `segment[2]` is the third of them, to read or to assign to. A literal index is checked and costs what a single byte costs; a variable index is not checked, and goes through X. A row has 1 to 256 bytes, and the count may be a constant. |
| `call $ff7e` | Call the routine at an address. When it comes back nothing is taken to be known: not what is in A, and not which way the routine has left Port A, so the next key read sets that again. Decimal mode is cleared, in case the routine set it; inside a `decimal` block it is cleared for the call and set again after it. See Memory and ports. |
| `const squares = table byte [n in 0..15] = n * n` | Build an inclusive, zero-based table at compile time. Declare it before executable statements. Its formula is a single term or two terms joined by `+`, `-`, or `*`. The index has a name of its own: not a constant's, a table's or a memory name's. |
| `const word = table byte = $77, $6d, $79, $38` | Build a table from its bytes, written out with commas between them. Each is a literal or a constant; there may be 256 of them. Declare it before executable statements. |
| `const hello = table segments "CIAO"` | Build a table from a text, a byte of segments to each character, for the six digits. The alphabet is the manual's. Declare it before executable statements. See Words on the displays. |
| `value = squares[key]` | Read a table entry. A literal index is checked and folded at compile time. A variable index becomes a native indexed load. Guard it with an `if` when its range is uncertain. An out-of-range variable index reads the byte at the resulting address. |

The compiler warns of a name that is assigned and never read:
`Line 3: lfet is assigned and never read`. It keeps no place in memory for
such a name, so the value goes nowhere. The program is compiled all the same,
and `amicoc` prints the warning on standard error. The usual cause is one name
spelt two ways.

## Conditions

An `if` compares two bytes as unsigned numbers, with `<`, `<=`, `>`, `>=`,
`==` or `!=`.

The 6502's compare answers four of the six with one flag, and so with one
branch. `>` and `<=` take two flags and two branches, two bytes more when the
statements under the `if` are short enough for a branch to cross. What a
branch costs when they are not is under The ROM and the memory budget. Against a
literal or a constant they cost nothing more: the compiler writes `x > 5`
as `x >= 6` and `x <= 5` as `x < 6`, as one would by hand. That leaves
`x > 255` and `x <= 255` with no next number, and they are refused: the first
is never so, and the second always.

Several comparisons can be joined into one condition, all by `and` or all by
`or`:

```
if take >= 1 and take < 4 and take < left
if key == keypad.run or key == keypad.reg
```

With `and` the condition holds if every comparison does, and with `or` if
any one does. They are tried in the order written, and no further than it
takes: after one that fails an `and` tries no more, and after one that holds
neither does an `or`. So a key read in a later comparison happens only if
the earlier ones have left the matter open.

The two words cannot be mixed in one condition, since the language has no
brackets and no rule for which would come first: put the second question in
an `if` of its own. `and` and `or` join comparisons; for the bits of a byte
the operators are `&` and `|`. A condition joined by `and` compiles to
exactly what the same comparisons cost as one `if` inside another.

An `if` can go on to try other conditions, each with `else if`, before its
`else` or its `end`:

```
if key < 10
    display.data = key
else if key == keypad.run
    display.data = $aa
else
    display.data = $ee
end
```

The conditions are tried in order. The statements under the first that holds
are run, or those under `else` if none holds and there is an `else`, and the
program goes on after the `end`. One `end` closes the whole. It is the same
bytes as an `if` inside the `else` of another, without the second `end` and
the deeper margin.

## Loops

`loop` repeats its statements until a `break` leaves it, and for ever if
there is none. `for` repeats them a counted number of times:

```
for i in 0..5
    display.segment[i] = word[i]
end
```

The statements run once for each value from the first to the last, both
included, and the name holds the value: here 0, 1, 2, 3, 4 and 5. The two
ends are literals or constants, so the count is known when the program is
compiled: once round at least, 256 times at most. When the first is the
greater the count goes down, and `for i in 5..0` takes 5, 4, 3, 2, 1 and 0.

The name is a variable like any other, and may be read inside the loop and
after it. Inside its own loop it cannot be assigned: the loop keeps the
count. When the loop is over, the name is one step past the last value: 6
after `0..5`. A byte wraps, so after `0..255` it is 0 and after `5..0` it is
255.

A `for` adds twelve bytes to its statements: four to start the count, and at
the foot an increment or a decrement, a load, a compare and a branch. When
the statements are too long for that branch to reach back over them it takes
its long form, and the `for` adds fifteen.

`break` leaves the loop it is in, a `loop` or a `for`, and the program goes
on with what follows that loop's `end`. `next` goes round again at once: to
the top of a `loop`, and in a `for` to the next value, or out of it if that
was the last. With one loop inside another, both concern the inner one. They
are nearly always inside an `if`:

```
loop
    key = keypad.press()
    if key == keypad.run
        break
    end
    if key >= 10
        next
    end
    display.data = key
end
display.hold()
```

That shows each digit from 0 to 9 as it is pressed, passes over the other
keys, and ends at RUN with the last digit still showing.

Nothing can follow a `break` or a `next` in the same block: no statement
there could be reached. What follows a `loop` is reached only through a
`break`, so after a `loop` with none there can be no statement at all.

A `for` left by `break` leaves its name at the value it had, which says how
far the loop got. This looks for a key's code in a row of six bytes, and
`i` is 6 only if it was not there:

```
for i in 0..5
    if codes[i] == key
        break
    end
end
```

Each `break` and each `next` is one jump, three bytes; one that leaves a
`decimal` block has a `CLD` before it, and is four. Alone in an `if` with no
`else`, as above, one that does not leave a `decimal` block costs nothing
while the `if`'s branch reaches where the jump would have gone: the branch
goes there, and the `if` is no longer than one that holds nothing. So does
a `stop`'s, by a `JMP $FE22` of the program's within its reach, or round
one of its own.

## Decimal

The hex displays show a byte as two digits, so a number that is there to be
read is best kept as two decimal digits, one in each half of its byte:
fifty-nine as `$59`. The 6502 adds and subtracts such bytes in its decimal
mode, and a `decimal` block is where a program asks for that:

```
decimal
    seconds = seconds + 1
end
```

Inside the block `+` and `-` count in decimal. `$59 + 1` is `$60`, where
outside the block it is `$5A`. A byte holds 00 to 99 and wraps there: `$99 +
1` is `$00`, and `$00 - 1` is `$99`. The numbers are written in hex, so that
they read in the program as they will on the displays.

The block is the 6502's `SED` at its head and `CLD` at its `end`, two bytes,
and the sums between are the instructions they are anywhere. Nothing else
changes inside it:

- `&`, `|` and `^` work on bits as before, and a comparison compares two
  bytes as they are. Bytes of decimal digits compare as their numbers do:
  `$10` is greater than `$09`.
- A `for` counts as it does anywhere, by one in binary, since its name is
  most often an index: after `$09` it holds `$0A`.
- `display.scan()`, `display.show()` and `display.hold()` do no sums and are
  called as they are.
- The monitor's key routine does add, and called in decimal mode it gives F
  and no key the same code. So for `keypad.read()` and `keypad.press()` the
  compiler leaves decimal mode and comes back to it, a `CLD` before the call
  and a `SED` after, two bytes more for each one inside a block, and the
  codes are the same inside a block as outside. It does the same for a
  `call`: a routine is always called in binary, and whatever it does with
  decimal mode, the block has it set again afterwards. That is one byte more
  than a `call` outside a block, which has a `CLD` after it already.
- A `break` or a `next` that leaves the block, for a loop the block is
  inside, clears decimal mode on its way, one byte more. `stop` needs none:
  the monitor clears it.

Both bytes of a sum have to be two decimal digits. A literal or a constant is
checked: `seconds + 10` is refused, because 10 is the byte `$0A`, and ten is
written `$10`. Only a sum is checked. A number that is assigned or compared
is a byte like any other, inside a block as outside, so `if seconds == 60`
compiles, and is never so for a count in decimal: sixty is `$60` there too.
What a variable holds cannot be checked. With a byte that is
not two decimal digits, such as a key's code above 9 or the count of a `for`
past 9, the result is whatever the 6502 makes of it, and that is the one
place where the emulator is known not to do what the chip does
([6502 conformance](../docs/6502-conformance.md)).

A block cannot be inside another: there is one decimal mode, and the inner
`end` would clear it for the rest of the outer block.

A program halted with HLT inside a block is resumed by RUN where it stopped,
still counting in decimal. But the monitor keeps the status it saved at the
halt, decimal mode with it, and gives it to whatever is RUN next, RES or no
RES. A program compiled from Amico begins with `CLD` and is not troubled. One
keyed in by hand without a `CLD`, as the manual's are, then adds in decimal;
the [monitor review](../docs/monitor-rom-review.md) has this as its first
bug.

## Display and keys

`display.high`, `display.low`, and `display.data` are the left, middle, and
right pairs of hex digits. Each names its byte in the monitor workspace:
`$FB`, `$FA` and `$F9`.
Assigning a field changes the value in RAM. `display.scan()` lights all six
digits once using the PROM. Call it repeatedly to keep a steady display.

`display.segment[0]` to `display.segment[5]` are the six digits again, from
the left, as raw segments: one byte to a digit, bit 0 for segment a, bit 1
for b, and so on round to bit 6 for g, the middle bar. They are the monitor's
bytes at `$8F-$94`, and are a row like any other. `display.show()` lights the
six digits once from them, as `display.scan()` does from the three hex
bytes. The two share the displays: what shows is whichever is being called.
The routine behind `display.show()` leaves the rightmost digit lit when it
returns, so a program that does much else between calls shows that digit
brighter; and it leaves Port A an output, so the next key read sets it to
input again.

## Words on the displays

`const hello = table segments "CIAO"` makes a table of four bytes, one to a
character: the segments that draw it on a digit. It is a table like any
other, read by an index, and the listing shows its bytes under the text they
came from. Put into `display.segment` and shown with `display.show()`, the
word is on the displays:

```
const hello = table segments "CIAO  "
for i in 0..5
    display.segment[i] = hello[i]
end
loop
    display.show()
end
```

The alphabet is the manual's own, Tabella 18 of the Sperimentare supplement,
"Esempio di alfabeto per display a sette segmenti":

```
0 $3F   1 $06   2 $5B   3 $4F   4 $66   5 $6D   6 $7D   7 $07   8 $7F   9 $6F
A $77   b $7C   C $39   d $5E   E $79   F $71   G $3D   H $76   I $06   J $1E
L $38   n $54   o $3F   P $73   q $67   r $50   S $6D   t $78   U $3E   Y $6E
- $40   space $00
```

Seven segments cannot draw every letter, and the manual's table has no K, M,
V, W, X or Z: a text with one of those, or with any other character, is
refused. Each letter has the one shape, printed above in the case that
looks like it, and a text may be written in either case: `"CIAO"` and
`"ciao"` are the same four bytes. Some shapes are shared: I is a 1, S is a 5,
and the manual's o is the round of a 0. A space is a dark digit, and spaces
count wherever they stand in the text, at its ends too.

The manual prints most of these bytes with bit 7 set as well, `F7` for A, as
the monitor's own table of the sixteen hex digits has every one of its own,
and says that bit 7 is not used. Here it is left clear, as in the manual's
first ASEL, `77 6D 79 38`.

A text is everything between its two double quotes, on the one line, and
the line ends at the second. It cannot hold a double quote, nor a `#`,
which begins a comment wherever it stands and so cuts the text short;
neither is in the alphabet.

For a shape that is not in the alphabet, write the table out, a byte to a
digit, as `const word = table byte = $77, $6d, $79, $38`. A text holds 256
characters at most. A character read by a literal index costs no table at
all: `hello[0]` is the byte `$39`.

`display.hold()` scans the six digits for ever. It is `loop`,
`display.scan()`, `end` in one word and the same six bytes, and nothing after
it is reached. Use it to end a program with its result showing; RES returns
to the monitor.

`keypad.read()` samples the keypad immediately. It returns 0 through 15 for
the hex keys, `$10-$14` for AD, DA, increment, RUN and REG, and `$15` for no
key. Those six have names, which are constants: `keypad.ad`, `keypad.da`,
`keypad.inc`, `keypad.run`, `keypad.reg` and `keypad.none`. A held key can be
sampled repeatedly. With several keys held the PROM
chooses one according to its scan order.

`keypad.press()` waits for three released scans and then three matching
samples of a pressed key. It refreshes the display as it waits. Use it for
one move per press in a game. The shared routine occupies 46 bytes and two
temporary zero-page bytes in a program that calls it. RES and HLT retain
their hardware functions.

After HLT, the RUN that resumes the program is itself returned by
`keypad.press()`, as `$13`. The helper waits for release when it is called,
not when a halted program takes up again, and a program waiting for a key is
nearly always halted inside it. A program should pass over a key it has no
use for, as the matchstick game passes over everything but 1, 2 and 3.

HLT also gives the three display fields to the monitor. It writes the address
at which the program was halted into `display.high` and `display.low` and the
byte at that address into `display.data`, and RUN does not put back what was
there. A program that keeps a count or a state in a display field has lost it
after a halt, and so has one stepped with the NOR/SS switch at SS. Keep what
matters in a variable and write the field from it.

## Memory and ports

`byte sum at $04` gives a memory location a name. From then on the name is
that byte: reading it reads the location and assigning to it writes there, at
once and every time, with nothing kept in a register between. So a name can
stand for a byte keyed in at the monitor before RUN, for a result to look at
afterwards, or for one of the 8255's ports.

The manual's first program, which adds the bytes at `$06` and `$07` into
`$04`, is four lines:

```
byte a at $06
byte b at $07
byte sum at $04
sum = a + b
```

It compiles to the manual's own ten bytes, the `CLC` after the load and not
before it, with a `CLD` in front. Key the two numbers in, RUN at `0200`, and
read the sum with `AD 0004`.

The four LEDs D4 to D7 are lit through three of the 8255's registers: the
mode word, then Port B, then Port A, whose four low bits are the LEDs.

```
byte port_a at $fd00
byte port_b at $fd01
byte control at $fd03
control = $89
port_b = $87
port_a = 5
loop
end
```

`call $ff7e` calls a routine by its address, with `JSR`: one of the monitor's,
or one keyed in somewhere else in memory. It has to end by returning. The
monitor's routine at `$FF7E` shows the six bytes at `$8F-$94` on the six
digits, one bit to a segment, which is how a program shows letters:

```
byte first at $8f
first = $77
loop
    call $ff7e
end
```

That puts an A on the leftmost digit. `display.scan()` is `call $ff0c`
without the two things the compiler does about a routine it does not know:
it clears decimal mode, with a `CLD` straight after the call, or before it
and a `SED` after in a `decimal` block, and it sets Port A to input again
before the next key read.

`byte segment[6] at $8f` names all six of those bytes at once, as a row.
`segment[0]` is the first and `segment[5]` the last, and the index may be a
variable. The manual's word, ASEL, copied out of a table:

```
const word = table byte = $77, $6d, $79, $38, 0, 0
byte segment[6] at $8f
for i in 0..5
    segment[i] = word[i]
end
loop
    call $ff7e
end
```

A table is read and never written; a row is memory, and is both. An index
that is a variable is not checked against the row's length: past the end it
reaches whatever byte the instruction then addresses.

An address is `$0000` to `$FFFF`, in hex or in decimal. `$20-$7F` is refused:
the compiler keeps the program's own variables there. A named location needs
no assignment before it is read, and is never warned of as unread. Two names
may be given to one byte, and a row may lie over a named byte or another row.
A named location over the program's own bytes is refused, since the program
would change itself as it ran; the interrupt vectors at `$03FC` are not the
program's, and may be named and set.
A store into a PROM is lost, as on the board. After a store anywhere in
`$FD00-$FDFF`, where the 8255 answers, the compiler no longer takes Port A to
be an input, and the next key read sets it so again. A store by a variable
index counts as one that may reach any of the 256 bytes from the row's
first, since the index is not checked: a row that starts at `$FC01` or above
costs a mode word before the next key read, however short it is.

## The ROM and the memory budget

RUN restores the status saved in RAM. Generated programs start with `CLD`,
so addition and subtraction are binary wherever a `decimal` block does not
ask otherwise, and F (`$0F`) and no key (`$15`) remain distinguishable in
TASTO, which is never called in decimal mode. A keypad read sets the 8255 to input mode
when needed. A preceding display scan has already done that work. Normal exit
goes through `$FE22`, which initializes the monitor before it scans again.

A 6502 branch reaches 127 bytes forward and 128 back. Where one has further
to go, it goes to a `JMP` to the same place that it does reach, if there is
one, and otherwise the compiler writes the opposite branch round a `JMP` of
its own, five bytes where a branch is two; the listing shows that as `*+5`.
So an `if`, an `else if` or a `for` whose statements come to more than that
costs three bytes more: there is one branch to cross them for most
conditions, and a `>` against anything but a literal or a constant has two,
one of which goes by the other's `JMP`.

The compiler writes what a hand would where it can see it. `x = x + 1`
and `x = x - 1` are `INC` and `DEC`, two bytes, for a variable, a display
field or a byte named in page zero that A does not hold already; a byte
named above page zero may be a port, and `INC` writes its byte twice. A comparison with zero has no `CMP`
when whatever put its left side in A set the flags from it, as a load, an
`AND` or a sum outside `decimal` does, and `x > 0` is `x != 0`. An `if`
that holds only a `break`, a `next` or a `stop` is one branch (see Loops). A
and X are not loaded again with a name or a number the compiler knows they
hold, also where the ways out of an `if` meet; A is known by one name at a
time, so after `x = 0` a `0` is loaded again. Inside a `decimal` block `+ 1` stays a sum,
since `INC` counts in binary, and a comparison after a sum keeps its `CMP`,
since on this 6502 a sum in decimal does not set the flags from its result.
A program that keeps time by counting its own steps, as the clock and
Caccia al numero do, keeps the time of the code the compiler writes for
it: a compiler that writes less may make it quicker, and its count has
then to be set again.

The compiler resolves branch addresses itself. Using the monitor's branch
calculator manually while a program is halted can still overwrite saved A,
and the calculator can count a bouncing key twice. The debouncing above
belongs to the running program. The original PROM behavior is documented in
the [monitor review](../docs/monitor-rom-review.md).

Code, used tables, and any input helper share the 508 bytes from `$0200`
through `$03FB`, which every board has. A longer program needs the RAM
expansion, IC13 and IC14 of the supplement's page 44, which the board on the
emulator's page has. It starts at `$0200` all the same: before the first
instruction or table that would leave no room below the vectors at `$03FC`,
the compiler writes `JMP $0400`, NOPs up to the vectors, and the vectors
themselves, and goes on at `$0400`, to `$07FF` at most: 1536 bytes, the jump
and the vectors among them. No instruction or table is split; a table that
does not fit below the vectors goes whole above them. The listing says at
its top that the program needs the RAM expansion, and the Amico page says so
beside its size. The vectors are part of the image, so a tape of the program
sets them: NMI to `$FE00`, the monitor's routine, so that HLT and single step
work as the manual has them, and IRQ to `$FE30`. Those are the values the
emulator starts with, so there loading a long program changes neither. A
larger image produces a compile error. An image that would
come to 257 bytes, or 513, 769, 1025 or 1281, is given one byte of filler at
its end: the cassette PROM's
routines lose the last byte of a block one byte longer than a whole number of
pages, and their checksum does not notice. The emulator's Instant cassette
hides that; its Real time cassette and a board do not. Program variables
that require storage occupy `$20-$7F` in zero page: 96 bytes, the two that
the routine of `keypad.press()` works in among them, in a program that calls
it. The 6502 hardware stack, monitor and cassette workspaces, and interrupt
vectors keep their own locations.
The first compiler targets the original 1 KB configuration. Its types and
control flow cover byte calculations, tables, and keypad programs.
