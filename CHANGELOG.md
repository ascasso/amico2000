# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.2.1] - 2026-12-12

### Fixed
- A program sent from the Amico page reaches an emulator open in another
  tab without loading it again, whether or not that emulator opened the
  page (#111). The page used to read the emulator's address only from the
  window that opened it, and sent the program to plain `index.html`
  otherwise. An Amico page reached from a guide opened on its own has no
  such window, so an emulator at `index.html?lang=it`, as the Italian
  guide opens it, or at the site's bare address was loaded afresh and lost
  its memory. The page now finds the emulator's window by name, as the
  link back to it does (`back.js`), and changes only the part of that
  window's own address after the `#`. A blank window, or one that shows
  another page, still gets the link's own address. From pages opened as
  files the emulator's address cannot be read, and an emulator there at
  `index.html?lang=it` is still loaded afresh.
- "Back to the emulator" in the two guides now brings forward the
  emulator already open in another tab, as the Amico page's link does,
  without reloading it, so the machine keeps its memory. It used to load
  a new emulator in the guide's tab. Where no emulator is found, one now
  opens in a new tab and the guide stays. The three pages share the new
  `back.js`.
- `back.js` loads under Node (#114). It read `document.querySelectorAll`
  before asking whether there was a document, so `require('./back.js')`
  threw a ReferenceError before its export; the pages were not affected.
  A test in `tests/guide-languages.test.js` now requires it in Node.
- The test that `back.js` wires the guides' links gives it two, as each
  guide has, the header's and the footer's, and holds each to its click
  handler (#112). With one, a loop that stopped after the first link
  passed, and the footer's link would have loaded the emulator again.
- What `AGENTS.md` and a comment in `index.html` say of the links between
  the pages (#113). They still said that a guide's own link back loads a
  second emulator in the guide's window, and that the guides run no
  script. `AGENTS.md`'s account of the hand-off now says what `back.js`
  does for each link, the program sent to the emulator's own address
  (#111) among them, and names the limit from `file://` under Known
  Limitations.

## [2.2.0] - 2026-12-11

### Added
- Arithmetic and logic / Operazioni aritmetico-logiche on the Amico
  page (#96). The new `drill.amico` fits in 507 bytes, keeps the five
  operations and four grades of page 100, and repeats the question
  after RIPETI. Its header explains the repairs and the timing. Tests
  compare it with the printed and repaired programs on the emulator.
- The 512 bytes of Operazioni aritmetico-logiche on page 100 of the
  Sperimentare supplement (#96), as printed. The listings' README and
  `tests/manual-games.test.js` show why holding a key can cost a grade
  and why the drill stops after RIPETI. The proposed repairs are kept
  separate from the transcription.
- A specification of Amico, `compiler/specification.md`, beside its README
  (#104). It says which texts are programs: the grammar, in the W3C's EBNF
  from its characters to its blocks, and the rules a program keeps beyond
  it, each with the compiler's words, with the limits of size and memory
  apart, the refusals of shape and the one warning. It is normative on
  which programs are valid, and the README stays normative on what a valid
  program does, as the owner decided on 2026-12-10; the two link to each
  other, and `docs/amico-design.md` records the three decisions. It writes
  down what the compiler did and the README never said: a lone carriage
  return and Unicode's line and paragraph separators end a line,
  indentation means nothing, and `at` and `segments` are names outside a
  declaration. The README no longer says that a constant may stand
  wherever a literal may: `call` and `byte ... at` take an address only as
  a number, and the README now lists where a constant does stand. The
  limit on page zero is stated on the compiled program, as the limit on
  size is: 96 bytes, the two that the routine of `keypad.press()` works in
  among them, and none for a variable that no instruction takes from
  memory; the README says of those 96 that the routine's two are among
  them. The compiler is unchanged.
- `tests/amico-specification.test.js`, which reads the specification's
  grammar and tables out of the document, through a recogniser and a maker
  of random texts in `tests/helpers/amico-grammar.js`, and holds the
  compiler to its one sentence: `amicoc` accepts a program if and only if
  it derives from the grammar and breaks none of the rules and limits
  listed (#104). Every example, the README's programs, the strings of the
  compiler's tests and 300 of the differential test's programs derive;
  each of the 147 mistakes of the corpus is in a table and is refused for
  its shape, or by a rule or a limit, as the grammar has it, and so is
  each of the 70 lines that are nearly statements; random derivations of
  thirteen kinds of statement and declaration compile or are refused by a
  rule or a limit; over 3,555 code units the grammar's spaces, line ends, comments,
  names, numbers and alphabet are the compiler's; its words are the
  compiler's; and the programs above, their pieces spread apart or
  squeezed together, are still programs to both. The limit on page zero is
  held at its edge, from both sides, by the bytes the compiled program
  keeps: 96 variables fit and 97 do not, 94 and a `keypad.press()` fit and
  95 do not, and 200 that no instruction takes from memory fit. No copy of
  the grammar is kept in the test. AGENTS.md adds the specification and
  its test to what a new construct changes.
- The Calcolatrice elettronica, the first program of the supplement's
  Appendice 2 (pages 97-99), read off the scan and run on the emulated
  board (#95): `docs/manual-extraction/listings/calcolatrice-0200.hex`,
  1,120 bytes at `$0200-$065F`, started at `$04DC`. Four readings on
  Claude models agree on every byte; an assisted transcription of the
  magazine's printing kept outside the repository agrees on all but the
  board's vectors at `$03FC-$03FF`, which it replaced with NOPs and the
  file keeps as printed, `00 FE 6F F5`, since the program steps over
  them. It does the page's sums, its example with the memory gives 22,
  and it shows OVR and Error where the page says. It also has faults the
  page does not mention: a negative number that is a multiple of 256 is
  256 out in a sum, as its negation loses a carry; sums from 131072 to
  1048575 pass with no OVR, the sixth digit kept behind the sign; a
  division of such a number with a quotient over 99999 goes round again,
  for ever by 1, and by 2 to 9 to the right quotient, for ever or to a
  number that is no quotient, by what each round leaves over; the
  RUN that starts it, or goes on after HLT, is taken for AM; and AM and
  MM do a pending operation into the memory. The page's "4 x 2 = 8;
  premendo ora 43 sul display appare 438" is 843 on the program.
  `tests/manual-games.test.js` gains thirteen tests, one of them a model
  of its arithmetic held to 200 sums keyed in, and pins the bytes.

- La corsa dei cavalli, the game that closes the supplement's Capitolo
  VII (pages 73 and 74), read off the scan and run on the emulated board
  (#94). Four readings on Claude models agree on all 243 bytes. Three
  horses, the displays' top, middle and bottom bars, race along the six
  digits for eight laps and finish at a 1 lit on the right; a horse
  whipped with its key goes faster, and whipped below its first pace may
  break, as the page says. The keys are not the page's: each horse looks
  at one column of the keypad, 6, D and REG for the top horse, 5, C and
  RUN for the middle, 4, B and the increment key for the bottom, so the
  page's increment key and 4 whip the same horse and none of its keys
  whips the top one. A key is read only at its horse's step, so holding
  it does more than pressing it again and again. The program reads the
  keys with Port A an output, at every step, and on a stand-in for the
  8255 that gives back the port's latch no key changes the race (#88). Its
  random routine at `$02C5` ends `10 F9 60`, as the section on Il gioco
  del 21, which borrows it, supposed. `tests/manual-games.test.js` gains
  nine tests and pins the bytes.

- La corsa dei cavalli written again in Amico, as
  `compiler/examples/horses.amico`, on the Amico page's menu as "The
  horse race", in Italian "La corsa dei cavalli" (#94). It races as the
  original, step for step, with the original's numbers in the same bytes
  moved up by `$40`, and keeps its faults: the keys that are not the
  page's, a key read only at its horse's step, and a race that is the
  RAM's, so that on the emulator the first race after switching on is
  always the same. Where the original reads the keys with Port A an
  output, it makes Port A an input first, so its whips work on any 8255
  (#88). It drives the digits itself, a showing in 4,235 cycles against
  the original's 4,236 while the race runs and 4,128 against 4,191 once
  it is over, and keeps the digit it is lighting where the monitor does
  not write, so that HLT and RUN do not move the showing on; and draws the random numbers in one loop, since
  Amico has no routines. 507 bytes against the original's 243, below the
  vectors. `tests/amico-games.test.js` races the two from the same random
  bytes with the same keys held, and gains a test for each difference.
- The supplement's Tiro al bersaglio, read off the scan and run (#93):
  `docs/manual-extraction/listings/tiro-al-bersaglio-0200.hex`, the 204
  bytes the last page of Capitolo IX prints, verified by four readings on
  Claude models and an assisted transcription of the magazine's printing,
  every byte where they differ settled on the scan enlarged and by the
  code. A target crosses the displays from the right, and a hex key fires
  a shot that hits only at the leftmost digit, lighting all its segments;
  after 20 shots the score shows as `0000 NN` until RUN. Found running it:
  the function keys do not fire, though the page says any key does; a key
  pressed while a shot flies is lost, and one held under another fires
  when the other is let go; a key on the pass the twentieth shot leaves
  fires a twenty-first; and HLT and RUN nearly always lose the score. The
  listings' README has the whole, and `tests/manual-games.test.js` holds
  it in eight tests and pins its bytes.
- Target shooting, the supplement's tiro al bersaglio written again in
  Amico (#93): `compiler/examples/target.amico`, on the Amico page's menu
  as "Target shooting" and "Il tiro al bersaglio". It plays as the
  original, pass for pass, with the original's numbers in the same bytes,
  makes the same targets from any bytes there when RUN starts it with
  decimal mode clear, and keeps the original's faults. What it does
  otherwise is at its top: its passes are 12 to 40 cycles longer, 105 to
  122 where it makes a target, since Amico has no carry for the random
  sum; its first digit waits as long as every other, where the original's
  waits as a byte it never sets says; started in decimal mode it makes its
  first number in binary; decimal mode is set for a hit's sum only, so
  HLT leaves it clear unless it stops that sum; and it works in five
  bytes at `$20-$24`. 330 bytes, below the vectors, against the
  original's 204. `tests/amico-games.test.js` gains seven tests.
- Tests of the Calcolatrice elettronica at the edges of its checks (#95):
  a product of exactly 2^24, a divisor of 10000 and one of -0, a sum
  keyed to 1048575 and one to 1048576, a quotient of exactly 100000, and a
  key let go between the look that sees it and the read of its code. A
  review that planted defects in the listing found six that passed every
  test, each a check moved by one or looking at the wrong byte; each new
  case fails on one of them.
- Two tests of Tiro al bersaglio that could not see what they claimed
  (#93). None ran the original from AD 0200 RUN, as the page starts it, to
  its end, so the instruction that clears `$FB`, where the monitor leaves
  02, could be lost with no test failing; the end test now plays such a
  game and reads `000003`. And the test of what it reads took each read
  as the instruction's at PC when the read was made, which for the `RTS`
  at `$02CB` is already past the program; reads are now the instruction's
  that began the step, and the stack shows among them.
- A race of `horses.amico` against the original with a horse on the
  second digit at a lap (#94). The lap moves every digit's pattern on,
  the second's too; no race the tests ran had a horse there at a lap, so
  a lap that left the second digit as it was passed them all. The race
  with the top and middle horses whipped from the random bytes of 1 has
  one, and the test now counts it.
- Target shooting's tests now compare what the board shows, not only the
  patterns the two programs write, and count hits past 9 (#93). A pass's
  six digits, as the eye sees them over the pass, are compared with the
  original's in every game the tests play, as the horse race's tests do;
  a `target.amico` that lit its second and third digits the wrong way
  round wrote the same patterns and passed. And a game with nine hits
  before the first target's checks that the tenth makes `10`, not `0A`:
  every test played three hits at most, so the `decimal` block could go.
- The electronic calculator, the supplement's Calcolatrice elettronica
  written again in Amico (#95), as the owner decided on 2026-12-11:
  `compiler/examples/calculator.amico`, on the Amico page's menu as "The
  electronic calculator" and "La calcolatrice elettronica". It shows what
  the original shows, key for key, after every key, from the page's
  examples to keys pressed at random, and keeps the original's faults: a
  negative multiple of 256 is 256 out in a sum, a sum from 131072 to
  1048575 shows no OVR, digits keyed after a result go after it, AM and
  MM do a pending operation into the memory, and +/- pressed twice can
  come back. Amico has no shift, so it reckons in decimal, a digit to a
  byte, and works out where the original's binary goes wrong. What it does
  otherwise is at its top: a quotient over 99999 that leaves something
  over shows OVR, where the original divides it again with what was left
  in front and goes on for ever or ends with a number that is no
  quotient, though one that leaves nothing is divided again as there, for
  ever by 1; it starts at 0200, not 04DC; a product, a quotient, AM or MM
  takes up to twice the original's time, 0.17 s at most, more for a
  quotient divided again, and a key is read up to some 2 ms sooner or
  later; it never sets decimal mode; its numbers are at `$AE-$BB`, not
  `$20-$28`; and its image sets the IRQ vector to `FE30`, not `F56F`.
  1,443 bytes, over the vectors, against the original's 1,120.
  `tests/amico-games.test.js` gains fifteen tests.

### Fixed
- The test that every example on the Amico page is coloured with room to
  spare (#95). It asked for under half the box's limit of 3,000 coloured
  pieces, and the calculator, the largest example, has 1,839, a tenth of
  them comments; it now asks for under two thirds, which still leaves a
  thousand pieces for editing. The calculator was coloured all along.
- What the documents say of the Calcolatrice elettronica and its Amico
  version (#95). An AM or MM that would pass 99999 does not leave the
  memory as it was: it keeps the digits and halves the sign's byte, so a
  negative memory comes back positive; the listings' README, the log of
  2026-12-10 and a test's title said otherwise, and the test now holds
  the halving. The Amico version's top names three more things that are
  as there, each with its keys in a test: 00 AM shows 0, `12345 = 6`
  stays 12345, and Error shows no sign. The log of 2026-12-11 gives the
  keys of `-38469` as they are keyed, counts the defects its author
  planted consistently, and no longer says that a bound of a negative
  sum cannot show: one of 9000000 can. The changelog's entry says a key
  is read up to some 2 ms sooner or later, not 0.3 ms later.
- The calculator's tests gain what a review that planted defects found
  missing (#95): minus by minus, a sign's byte above 1, what OVR and
  Error leave behind, numbers of six digits at the edges of the faults,
  the cases only one random sequence caught, a key that bounces, RAM that
  is not zeros at RUN, the RUN that starts it seen as AM by the next
  digit, the count of digits kept through HLT and RUN, and HLT at the two
  moments where one trial alone caught a defect. A new test shows that
  the Amico version reads a key up to some 2 ms sooner or later than the
  original, by the moment it goes down, so HLT between the two reads
  leaves the key to one and not the other, and that both pass over the
  RUN after HLT when a key was still down at HLT; the top says both.
- The calculator's tests of time hold it to the figures at its top, not to
  the cycle (#95). They pinned cycle counts that any harmless byte moved,
  as a review found by adding two that nothing reads; they now hold each
  figure to the precision the top gives it, for every digit, not the 7
  alone. The top pairs each figure with the keys that reach it, gives the
  key's and the digit's times by the key, says that a sum that is OVR is
  slower than the original's, and that the times hold for the code as it
  lies: a page crossed by the pause's loop would add 2 ms.
- Tests of the three supplement programs read on 2026-12-10 that could
  run for ever no longer do (#93, #94, #95). Six loops over the processor
  in `tests/manual-games.test.js` and `tests/amico-games.test.js` had no
  bound: a defect that kept a race from ending, stopped its horses or
  never let a shot hit left the suite running with no message, as a
  review that planted defects found. Each now fails with a message at a
  bound in cycles, steps or passes, well beyond what the game takes.
- The 8255 emulation now clears the Port A, B and C output latches whenever
  a mode-set word is written; a Port C bit set/reset command leaves them
  alone. The data sheet says the output registers are reset "whenever the
  mode is changed"; the emulator clears them at every mode-set word, the
  same mode written again included, which is a reading of the sheet and has
  not been seen on a chip. Reads of the write-only control register now
  return `$FF` as a placeholder until open-bus behavior is modelled (#99).
  Port A output reads remain unresolved in #88 (#75).
- A program sent from the Amico page, reached by way of a guide, no longer
  opens a second emulator (#69). The home page opened the two guides
  without their opener, so the guide's window could not keep the emulator
  as its own; the Amico page, loaded in that window by the guide's link to
  it, could not find the window named `amico2000-emulator`. The four links
  to the guides now keep the opener, as the link to the Amico page does,
  and the program goes to the emulator the guide was opened from. A guide
  opened on its own still has no emulator to find, and one opens. Taking
  the guide's own link back to the emulator loads a second emulator in the
  guide's window, with the same name; a program sent after that goes to the
  first one, in Chrome, and no window opens. Each program sent also leaves
  its words about what to key on the tape's status line, shortened to
  "In memory from $0200: key AD 0200, then RUN" (in Italian, "In memoria
  da $0200: premiamo AD 0200 e RUN"), so that they are on the page
  whatever a browser does with the alert; a browser that stops a page's
  dialogs when they come often would have left only the program in memory.
- The coloured text box of the Amico page closes four of the small ends
  that the reviews of 2026-12-08 left (#71).
  - A rule of the page that parts the two layers is now seen with
    nothing else happening. Before, it was seen only at the next edit,
    resize or font load. The box looks at its fit again when the text box
    takes the focus, and every two seconds while the page is in sight. A
    look that finds the box as it was draws nothing. In headless Chrome
    it took about 10 ms of the page's time on the largest example.
  - Going to a line of the compiler's that starts after a U+2028 far
    along a line of the text box now scrolls the box sideways to it.
  - When the box gives the plain text box back after it was made, the
    text box keeps the box's view: the columns that were in sight, and,
    with the page scrolled down the program, the line that was at the
    window's top, now at the top of the text box. Before, the text box
    showed its first column and first line, above the window.
  - The highlights' names are taken out of the page's registry when the
    last box that used them is refused or taken down. Before, they were
    left there registered and empty.

  Eight cases in `tools/box/amico-page-box-more.mjs`, outside the
  repository, check these. The first six failed on the box before the
  change. The seventh guards the count of boxes that share the names.
  The eighth reaches, for the first time, the guard that leaves alone an
  edit replacing a stretch with what it already holds; it fails with that
  guard taken out.
- The list of words on the Amico page no longer offers words that the
  compiler then refuses on the line where they are typed (#70). A name is
  offered only below the line that declares it, so on the line of
  `const text` in `slide.amico` the list no longer has `last`, which is
  declared on the line below; a variable is offered to be read only below
  the line that first assigns it, and to be assigned anywhere, as before.
  At the start of a line `end` is offered only where a block is open above,
  `else` only in an `if` that has not had its plain `else`, `break` and
  `next` only inside a `loop` or a `for`, `decimal` only outside another,
  and `const` and `byte` only before the first statement. A constant
  offered as a fixed index is inside its row or table, so the key names, 16
  and more, are no longer offered as an index of `display.segment` or of a
  short row; one offered as a row's count is 1 to 256, so not a constant of
  zero, and after `byte name[` only the constants declared above the line
  are offered. The box tells the editor which line is being typed, so two
  lines that read alike up to the cursor, two blank ones above all, one
  inside a loop and one not, each get their own list; a caller that gives
  no line has it looked for by its text. A line that cannot be reached,
  after a `stop`, still has every word offered. It is a workaround, and
  the issue says what is left. `tests/editor-language.test.js` tries the offers in
  the real program, on the line where they are typed, against the
  compiler, and its test that every offer compiles no longer lets a key
  name through past the end of a row. Each new test fails without the fix,
  and 23 defects planted one at a time were all caught.
- What `target.amico` says it does otherwise than the original is now
  all of it, and true (#93). A review by Codex found five differences the
  top did not list and two claims it got wrong, each reproduced: the
  original's first digit after RUN waits as long as `$D8` says, which it
  never sets, and Amico's 183 times; a RUN in decimal mode, which the
  monitor hands on from a program halted in it, makes the original's
  first number in decimal and Amico's, which starts with `CLD`, in
  binary; the eye's sixtieth of a second after RUN starts a new game may
  show a digit of the hits a frame less; it works in five bytes at
  `$20-$24`; and a pass that makes a target is up to 122 cycles longer,
  not 116, with the pass that ends the game -1 to 5. HLT hands decimal
  mode on if it stops the sum of a hit itself, and a halt between that
  sum and its store keeps the hit, in both. The top, the compiler's
  README, the listings' README and `docs/amico-design.md` say so, and
  `tests/amico-games.test.js` has a test for each; the Amico page shows
  the new top.
- Two faults of Tiro al bersaglio, kept by `target.amico`, are now
  described as they are (#93). What fires is a change in the key the
  monitor reads, so a key held under another, which reads as the other,
  fires when the other is let go, with no new press. And the game ends
  on a pass with no shot in flight: a key pressed on the very pass the
  twentieth shot leaves fires a twenty-first, and the game goes on until
  that one has gone, so that kept up it may not end before the 276th
  shot. A target is made 8 to 11 digits from the left, so three to six
  steps before it shows, not two to five. The listings' README, the top
  of `target.amico`, the compiler's README and the tests of both say so.
- What `horses.amico` says it does otherwise than La corsa dei cavalli
  now takes in HLT and the race's end (#94). The original keeps the
  digit it is lighting where the monitor's DD keeps its own, at `$FC`,
  so after HLT and RUN the showing that was stopped goes on from the
  digit the monitor left there, and may select a seventh that is not
  there; the Amico version goes on as it was. Once the race is over a
  showing is 4,128 cycles against the original's 4,191. And the first
  race is always the same on the emulator, whose RAM starts at zero, not
  on a board. The listings' README no longer says the original keeps
  nothing where the monitor writes. Each has a test in
  `tests/amico-games.test.js`.
- The documents of the three listings read on 2026-12-10 say what was
  found, where a review found them wrong (#93, #94, #95). The program
  shelf counts eleven of Appendice 2's thirteen programs verified, the
  calculator the last. The calculator lets sums through to 1048575, not
  199998, with a sixth digit keyed after a result; and `5 +/- +/- + =`
  gives 0, where SM in place of `=` stores -5. Tiro al bersaglio's
  reading names all 59 bytes the readings differed on, says the scan
  too settles its three 7s and its 6 at `$02B9`, that the print drops the
  second row from the top, not the one above the lowest, and where an
  `8A` would be followed by an undocumented opcode. The log of 2026-12-10
  counts nine bytes against the first reading, not six, and a target's
  start from the left.
- Il gioco del 21's lost bytes at `$03FC-$03FF` are now read as Tiro al
  bersaglio has the same routine end (#93): `10 F9 AD 92`, a `LDA $0092`
  before the `RTS`, so that the `00 60` the page prints at `$0400` are
  the routine's last two bytes. The listings' README said `$03FE` was
  very likely `60` and the `00 60` unexplained, while its section on the
  Corsa dei cavalli pointed the other way. The page itself prints the
  board's vectors there, and the 21's bytes are unchanged; the tests' stand-in,
  `10 F9 60`, is now `10 F9 AD 92`, which gives back the same number,
  and a test holds it to Tiro's bytes.

## [2.1.0] - 2026-12-10

### Added
- 21 fiammiferi of the supplement as an example of Amico,
  `compiler/examples/matchsticks.amico`, on the Amico page's menu as "21
  matchsticks" and "21 fiammiferi" (#91), beside `matches.amico`, the
  project's own earlier game after it. It plays as its original, the same
  keys to both, showing for showing of the monitor's display routine: the
  same moves and count in the same bytes, through each of the 297 games
  the keys can play, every other key, a key held past the board's answer,
  and HLT. It keeps the original's faults, the board's slip at 19 among
  them, and its read of `$EAEA`. It counts in decimal only for its three
  sums, so that HLT leaves decimal mode clear, and the board answers
  three thousandths later than the original's 3.27 s. 187 bytes against
  the original's 148, below the vectors. Asked for by the owner.
- 21 fiammiferi, of the supplement's Appendice 2 (page 103), read off the
  scan and run on the emulated board (#91). Five readings, four on Claude
  models and an assisted transcription of the magazine's printing kept
  outside the repository, agree on all 148 bytes; the candidate it
  replaces had two wrong, from the OCR. The board answers 3.27 s after
  our move and leaves a count of 4n + 1 wherever it can, so the game is
  its from the start but for one slip: at 19 a sum in decimal mode makes
  it take 1, and opening with 2 is the one way to win, one game of the
  297 the keys can play. It reads `$EAEA`, where nothing on the board
  answers, and takes 2 if the byte is below `A0`; the emulator reads `FF`
  there and a board most likely `EA`, so its move stands on both. A key
  held past its answer is a second move, and HLT and RUN lose the count,
  which the monitor writes over. `tests/manual-games.test.js` gains six
  tests and pins the bytes; of 32 defects planted in the listing, the one
  that passes changes nothing the game can show.
- The supplement's master mind, Programma 2 on page 62, read off the scan
  and run on the emulated board (#92). Four readings, on four models,
  agree on its 251 bytes; the candidate in `docs/manual-extraction/listings/`
  had five of them wrong, and is replaced. It plays as the page says,
  started at `02A0`: the digits flash while it chooses, C starts the game,
  and F scores four digits keyed, the right data digit those found and the
  left those in their place. Its faults are in the listings' README: it
  can choose a number with a digit twice, which the page says it never
  does, and then no guess of four different digits scores 44; its choice
  goes round 120 numbers; a key let go between its look and its read is
  taken for F; and HLT and RUN make the address it stopped at the guess.
  `tests/manual-games.test.js` gains seven tests and pins the bytes. Asked
  for by the owner.
- The master mind as an example of Amico, `compiler/examples/mastermind.amico`,
  on the Amico page's menu as "Master Mind" and "Il master mind" (#92). It
  plays as its original, the same keys to both, pass for pass: the same
  number, guess and counts in the same bytes, `$00-$0D`, and the same six
  digits, through the choice, a whole game and every key, keys pressed at
  random over several games, and a second game after RES; it chooses the
  same number at the same pass, a digit twice among them. It keeps the
  original's faults, starts at `0200` where the original starts at `02A0`,
  and reads the keys with decimal mode clear, so that HLT leaves it clear.
  Its passes are within 0.8% of the original's while it chooses, 79 cycles
  longer in the game, and a key let go is taken for F over 116 to 277
  cycles where the original's are 105 to 169. 436 bytes, below the vectors,
  against the original's 251. Asked for by the owner.

### Changed
- The Amico page's menu calls `matches.amico` "Matches, a simple version"
  and "Fiammiferi, versione semplice", where it was "The game of matches"
  and "Il gioco dei fiammiferi". Beside "21 fiammiferi", the supplement's
  game written again (#91), the old Italian title read as the same game.
  `compiler/README.md` titles its section on it "Play a game of matches",
  not "Play 21 fiammiferi", and says which of the two is the original's.

## [2.0.0] - 2026-12-09

### Added
- La tombola elettronica of the supplement as an example of Amico,
  `compiler/examples/tombola.amico`, on the Amico page's menu as "The
  electronic tombola" and "La tombola elettronica" (#87). It plays as its
  original, the same keys to both, pass for pass of its loop: the same
  numbers in the same bytes, `$08-$0F`, the order the numbers came out in
  a page up, at `$0110 + n`, and the same six digits, through a whole
  game and every key after it, keys pressed at random over several games,
  the keys near the end, a key let go between the look and the read, and
  HLT; with no key down a round of its count within three thousandths of
  the original's 0.43 s while a number is left. It keeps the original's
  faults, starts at `0200` where the original starts at `0230`, and makes
  Port A an input before each look at the keys, which the original does
  not on a number already out (#88). 498 bytes, below the vectors, against
  the original's 512. Asked for by the owner.

  Three reviews on other models found its tests short in places, and
  they are made stronger. A program that halts on an opcode the emulator
  does not know now fails the games' tests at its next step, where loops
  bounded in cycles went round for ever, since a halted processor counts
  none. E is compared with the original at every count from 0 to 90 and D
  on every number from 00 to 99, which let three wrong answers of D and
  one of E through before; C is played after B pressed twice; the pass
  that acts on a key is held to the cycle, by the key, from 2108 cycles
  quicker than the original's to 1062 slower, which a loop of some 700
  cycles planted there went through before; a key held and not acted on
  is timed with numbers out as well as with none; RUN let go between the
  look at the keys and the read is held to draw 09, at one moment in 26
  where the original's is one in 38; and the RUN after HLT is held to go
  on with the game if it is up before the next look, both a few
  milliseconds after the monitor returns and near the end. Each defect
  the reviews planted that passed before is now caught.

  The reviews also found claims in the documents that were not so, and
  they are corrected in the header of `tombola.amico`, in
  `compiler/README.md`, in the listings' README and the listing's own
  header, in `docs/manual-extraction/catalog.md` and in
  `docs/amico-design.md`. RUN held and let go can draw a number, 09 at the
  start of a game, however long it was held, and so AD 0200 RUN does not
  always show VIA; the RUN after HLT goes on with the game if it is up
  before the next look at the keys, mostly 3.2 to 4.9 ms after the monitor
  returns and near the end a good while, not "within about a millisecond";
  a key held and not acted on makes a showing up to 186 cycles slower or
  77 quicker, not 181 and 71, and the showing that acts on a key, which
  the header did not set apart, from 2108 cycles quicker to 1062 slower;
  pages 47 and 48, which describe the game, are not the end of Capitolo V,
  whose last page is the listing's, 51; run from 0200 the original returns
  into page zero only with RAM cleared, as the emulator starts, since its
  `RTS` takes the address from `$0100-$0101`; a pass of the original is
  4.27 to 5.26 ms, not 5.25; its rightmost digit is lit nearly twice as
  long as the others, 1.83 times; and the original calls its routines from
  two to four places each, not five.

  A fourth review, of the code, found a difference in play that the header
  did not list, and it is made as the original. With all 90 out the
  original asks twice a pass whether a key is down: on the number out,
  where no key down makes it forget the key it acted on, and then at the
  look. `tombola.amico` called the monitor there only for the time it
  takes and threw the answer away, so that a key up at the first and down
  at the second, a new press to the original, was none to it. It now asks
  the key routine there, with Port A an input as at every look, and a test
  plays the review's case on both. The key routine is slower than the
  original's quick test, and the wait makes up the difference once a pass;
  it cannot make it up a second time without a cost to every other pass.
  So with all out a pass with no key down is 92 cycles longer than the
  original's, a round two hundredths, a key held and not acted on up to
  367 cycles slower, and the pass that acts on a key up to 1182; the
  header says so, and the tests hold each figure. While a number is left
  the figures above move by a cycle or two, as the code moved: a key held
  and not acted on is 71 cycles quicker to 184 slower, and the pass that
  acts on a key 2107 quicker to 1063 slower. 498 bytes, where it was 505.

  The same review found the tests short in four places, now closed. C is
  played through all 90 in the order a whole game drew them: a C that
  never found 1, 90 or 45 passed every test the review had, and since then
  only the test of the pass that acts, which has the numbers out in order,
  caught it. A test holds the size the header gives, 498 bytes and below
  the vectors, and the number keyed in binary at `$07`; three stores that
  took the program over the vectors, or the number at `$06`, passed every
  test the review had. A number keyed and then FINE, or U---, is played in
  the tests of both versions, and in the original's a number keyed and
  then a draw, where a program that kept the number passed. And the test
  of keys at random fails unless RUN starts at least two new games, which
  a changed seed could have lost without a word.

  The review found a second difference on the stand-in for an 8255 that
  gives back its own pattern on Port A as an output (#88), beside the F
  held from a number ending in 8. There the original, asking on a number
  out, sees a key down unless the last digit lit is an 8, and forgets a
  key let go only at its look at the keys; so with one number left, E
  acted on and let go and C pressed 0.13 s later, it still shows 89-E
  where the Amico version shows the first number out. The header of
  `tombola.amico` and the listings' README say so, and a test plays it on
  the stand-in.
- La tombola elettronica, the second program on side 2 of the kit's
  cassette, whose use the supplement describes on pages 47 and 48 and
  whose 512 bytes it prints on page 51, transcribed in
  `docs/manual-extraction/listings/` and run on the emulated board (#87).
  Four readings of the scan, on four models, agree on every byte; a
  transcription of the magazine's earlier printing differs in five, three
  of which would change the game, and two the IRQ vector, which it does
  not use. It starts at `0230`, as the page says. Run, it keeps
  faults of its own: E shows 56-E before the first number; near the end
  every key, not only F, has to be held until the program looks, up to
  0.43 s with one number left; a key let go between its look and its read
  draws a number, RUN among them, which held and let go can open a game
  with 09 drawn; and the RUN that resumes it after HLT starts a new game
  unless it is up before the next look at the keys.
  It reads Port A while Port A is an output, the first program known to;
  what a real 8255A gives back there is #88, and
  `docs/8255-data-sheet.md` says so. `tests/manual-games.test.js`. Asked
  for by the owner. After three reviews its tests fail when an address
  they wait for is not reached, where thirteen waits threw the answer
  away, and hold a pass to 4,274 to 5,264 cycles, where one assertion
  compared a value with itself.
- Il gioco del 21 of the supplement as an example of Amico,
  `compiler/examples/blackjack.amico`, on the Amico page's menu as
  "Twenty-one" and "Il gioco del 21". It plays as its original, the same
  keys to both, read for read: the same pack and numbers, those the
  original keeps at `$40-$7B` moved up by `$60`, and the same writes to
  the 8255 but a mode word before each look at the keys, over a dozen
  hands from its own shuffles, every way a hand ends, bets taken and
  refused, keys passed over and the shuffle at fewer than ten cards; a
  look at the keys within half a hundredth of the original's time, but up
  to a sixth slower where a step of the game comes between two. It leaves out
  the routine at `$03EC`, whose number the game never reads. 1236 bytes,
  the first example to go on over the vectors into the second kilobyte.
  Asked for by the owner.
- The second kilobyte for Amico: a program longer than the 508 bytes below
  the interrupt vectors at `$03FC` starts at `$0200` all the same, jumps
  over them to `$0400` and goes on, to `$07FF` at most, on a board with the
  RAM expansion. Its listing says so, and the Amico page gives its size out
  of 1536 "with the RAM expansion", and its Tavola gives the listing's
  two notes about it in Italian too. Its image holds the vectors, `$FE00`
  and `$FE30`, the values the emulator starts with. The emulator takes a
  program handed over from the Amico page anywhere in `$0200-$07FF`. A
  named location over the program's own bytes is now refused. Decided by
  the owner earlier, and built for Il gioco del 21, which needs it.
- Il labirinto of the supplement as an example of Amico,
  `compiler/examples/maze.amico`, on the Amico page's menu as "The maze"
  and "Il labirinto". It plays as its original, the same keys to both,
  read for read: the same numbers in the same bytes, the same writes to
  the 8255 but a mode word, the maze as printed walked out and on to its
  far end, a maze made by RUN and walked to its top row, five other
  counts and keys that do nothing; at the original's pace within three
  thousandths. Its maze is copied to page zero at the start, so AD 0200
  RUN starts from the maze on the page, and its count goes up a third as
  fast. 507 bytes. Asked for by the owner.
- Il gioco del 21 and Il labirinto, the supplement's games of pages 104
  and 105, transcribed in `docs/manual-extraction/listings/` and run on
  the emulated board. Both are Jim Butterfield's, from *The First Book of
  KIM*. Four readings of the scan, on four models, agree but at one byte,
  settled by the page and the code. The 21 cannot start as printed: its
  routine at `$03EC`, the Corsa dei cavalli's of page 74, runs into the
  board's vectors, printed at `$03FC` where its last bytes were, and the
  tests put back `10 F9 60` from page 74. Its packs on the emulator are
  the same at every sitting, and its first shuffle is short of aces.
  Every one of the maze's 256 mazes can be left; the printed one is the
  book's after four RUNs' worth of change. `tests/manual-games.test.js`.
  Asked for by the owner.
- Caccia al numero of the supplement as an example of Amico,
  `compiler/examples/hunt.amico`, on the Amico page's menu as "Number
  hunt" and "Caccia al numero", played through the bench's new Speaker.
  It plays as its original, the same keys to both, read for read of the
  keys: a find, flights from a guess, from waiting and from a digit
  equal to the count, a guess more than 80 away and the right number
  refused, as the original's faults have it; a round within a fiftieth
  of its time. Its note's period is within a thirteenth of the
  original's from 48 up and longer nearer 0, which its header says;
  `tests/amico-games.test.js`. Asked for by the owner.
- Duesette of the supplement as an example of Amico,
  `compiler/examples/sevens.amico`, on the Amico page's menu as "Two
  sevens" and "Duesette". It plays as its original, the same keys to
  both, showing for showing of the displays, through REG, rounds of
  moves, both kinds of win, the blinking and RUN, at its pace within a
  hundredth while the segments turn and blink, and up to four and a half
  slower while it waits for a key to be let go; `tests/amico-games.test.js`. It keeps the
  original's "settematto", which is not the page's, and says so at its
  top. Asked for by the owner.
- Duesette and Caccia al numero, the supplement's games of pages 106
  and 107, transcribed in `docs/manual-extraction/listings/` and run on
  the emulated board. Four readings of the scan, on four models, agree
  but at one damaged byte, settled by the code. Duesette's "settematto"
  is not the page's, and its model is always even, so the page's
  settematto never comes; Caccia al numero reads its keys once a round
  and measures a guess more than 80 away the other way round. Its note's
  period is 10 x N + 31 cycles. `tests/manual-games.test.js`. Asked for
  by the owner, for the Amico page.
- A loudspeaker on Port C, the bench's **Speaker**, Off or On, which the
  board does not have and the supplement's Caccia al numero (page 107)
  has the reader wire, so that the game, which is played by ear, can be
  played. Asked for by the owner. `speaker.js` turns the level of Port
  C's lines into sound through Web Audio, a frame at a time, with the
  steady part taken off as a loudspeaker's cone does; off by default and
  remembered. Both guides say what it is. `tests/speaker.test.js`; in
  headless Chrome the tone was seen to be played, and no person has
  listened to it yet.
- Tests of Asteroids that the review found missing: its time row by row
  through the dense part of the field and the moment of a hit, its
  whole field, and its score carried past 9999. Five defects planted by
  the review that passed every test before are caught by them.
- Asteroidi and Slot machine of the supplement as examples of Amico,
  `compiler/examples/asteroids.amico` and `compiler/examples/slot.amico`,
  on the Amico page's menu as "Asteroids" and "Asteroidi", and "Slot
  machine" in both languages. Asked for by the owner. Each plays as its
  original, the same keys to both, in `tests/amico-games.test.js`:
  Asteroids read for read of the keys and digit for digit, at the
  original's speed to a thousandth; the slot machine showing for showing
  of the displays, through each kind of win and a loss, and for all 64
  stops of its reels what it pays. Asteroids puts right the
  original's field, which runs into the program's own code and lets no
  one score more than 49, and keeps its score through HLT and RUN. A
  pilot that flies the best path through the field flies it past 100.
  The test of every word the list of words offers found that it offers a
  constant as a row's count where the compiler refuses it; noted under
  item 15 of `docs/open-work.md`, not mended.
- Asteroidi and Slot machine, two more games of the supplement's
  Appendice 2 (pages 102 and 111), transcribed in
  `docs/manual-extraction/listings/` and run on the emulated board.
  Three readings of the scan, on three models, agree byte for byte.
  Asteroidi has a fault: its field runs into its own code, and no
  player can score more than 49, or 48 on a board just switched on,
  which a search over every key at every read shows in
  `tests/manual-games.test.js`. Slot machine has none;
  its payouts, 15, 7, 5, 4 and 2 tokens, are checked for all 64 stops of
  the reels, and the page's table of them leaves out three. Asked for by
  the owner, for the Amico page.
- Filetto of the supplement as an example of Amico,
  `compiler/examples/tictactoe.amico`, on the Amico page's menu as
  "Tic-tac-toe" and "Filetto". The game as a player sees it: the board on
  three displays, the board's marks blinking, ODDS and the IQ that rises
  after a loss and falls after a win. It takes every win and stops every
  line, which `tests/amico-games.test.js` shows in every position of the
  game; it lays no forks, which did not fit in 508 bytes, and says so at
  its top with what else it does otherwise. Asked for by the owner.
  Writing it found two faults of the emulator's displays, not mended: a
  dark time under a tenth of a second is shown steady, so the original
  Filetto's blinking marks never blink on the page, and a display lit one
  segment at a time shows only the last segment, so a column with two
  marks shows one. They are item 16 of `docs/open-work.md`, beside item
  14, which has the same cause.
- Sharpened the tests of the three games, after reviews on Codex and
  Claude Opus planted defects of their own in copies of them and found
  that some passed: a key of the lander never pressed, the battleship's
  second game, Filetto's IQ at the start and the share of its weak moves,
  among others. The listings' bytes are pinned by SHA-256, since most of
  them change nothing a test of a game can see. Every defect the two
  reviews planted is now caught.
- Battaglia navale of the supplement as an example of Amico,
  `compiler/examples/battleship.amico`, on the Amico page's menu as
  "Battleship" and "Battaglia navale". It plays as the original, shot for
  shot, with the original's fault put right: a square of the ship found
  once no longer sinks it when it is hit three times. The ship is hidden at
  the first key, so that the emulator, whose memory starts at zero, does
  not lay the same first ship every time; that key is then taken as any
  other, however short, and REG hides the ship too. The displays show the
  game again after HLT and RUN. `tests/amico-games.test.js` plays it
  against the original. Asked for by the owner.
- The lunar lander of the supplement as an example of Amico,
  `compiler/examples/lander.amico`, on the Amico page's menu as "Lunar
  lander" and "Atterraggio lunare". Its flight is the original's, number
  for number, and `tests/amico-games.test.js` flies both side by side to
  show it, with every key of the keypad; what is not as there, a key read
  in decimal mode and a step 7% slower, is written at its top, and the
  keys that read differently are tested. Asked for by the owner.
- Three games of the supplement's Appendice 2 transcribed and checked:
  Atterraggio lunare, Filetto and Battaglia navale, in
  `docs/manual-extraction/listings/`, each read three times from the scan,
  on three models, and run on the emulated board. Filetto crashes as
  printed: its last four bytes are the RAM's interrupt vectors, not the end
  of a routine, which is put back in the notes. Battaglia navale counts a
  hit on a square already hit, so one square found sinks the ship. The
  lunar lander, Jim Butterfield's for the KIM-1, has no fault and lands by
  the manual's advice. `tests/manual-games.test.js` holds the listings to
  what was found. Asked for by the owner.
- The text box where Amico is written offers the words that can finish
  the one being typed, each with a line on what it is, in the page's
  language: as a word or a dot is typed, or on Ctrl+Space. Up and Down
  choose, Enter, Tab or a tap take, Escape closes. Enter keeps the
  margin of the line, one level more after a line that opens a block;
  Tab and Shift+Tab move lines in and out; Backspace in a margin takes a
  whole level. Each is one step of undo. Since Tab indents, Escape then
  Tab leaves the box, and a note read out with it says so. Step 13 of
  the page, by the same subagent.
- The program on the page where Amico is written is in colour, its lines
  are numbered, the caret's line is lit, and each line the compiler has
  something to say about has a mark beside it: a disc for a mistake, a
  triangle for a warning, which shows the message and goes to the line.
  The browser's own text box still does all the editing, so the caret,
  undo, a phone's keyboard and a screen reader are its own; a coloured
  copy of the text is laid exactly over it. Where the two would not draw
  every character in the same place, the page keeps the plain box.
  Step 12 of the page, `editor/box.js`, written by a subagent on Claude
  Opus and tried on the page itself in headless Chrome.
- Links to the page where Amico is written: one under the emulator's
  buttons, beside the guides' ("Amico, a language of 2026 for this
  board"), and a paragraph in each guide, after the way to load a program
  without keying it. The emulator now names its window, and the home page
  opens the Amico page with its opener, so a program sent from there comes
  back to the emulator it was opened from, not to a second one.
- The page where Amico is written, `amico.html`, in English and in
  Italian. A program is written in a text box, plain for now, and
  compiled a moment after each change: the page shows its size beside the
  room there is, or its mistake, worded in the page's language, with a
  button that takes the cursor to the line; the program line by line as
  the manual's Tavola A, the rows of the cursor's line lit; a link that
  puts it in the emulator's memory at 0200, in a window of its own that a
  second program reuses; its bytes as the manual prints a program for
  keying in; its sound for a real board's cassette interface, and a
  minute of leader to set the volume by, both marked as never tried on a
  real board, with the manual's steps for loading; the listing, the tape
  image and the binary as files; and the language on one page. It says
  that Amico is new, written in 2026, and not ASEL's. The seven examples
  are a menu, a file of the visitor's own can be opened and saved, and the
  program is kept in the browser between visits. `editor/page.js` joins
  the parts; `tests/amico-page.test.js` holds the page to its scripts,
  its policy and its two languages, and compiles every sample of its
  short reference. The home page and the guides link to it, and the
  sitemap lists it.
- What the editor on the page where Amico is written knows of the
  language, as plain functions, for the coloured text box; the plain box
  the page has until then does not use them:
  `editor/language.js`. It colours a line, lists the names a program makes
  up, offers the words, built-in names and program names that fit where
  the cursor is, each with a short hint in English or Italian, and works
  out what Enter, Tab, Shift+Tab and Backspace do to the margins, four
  spaces to a level, with `end` and `else` put back at the margin of the
  line that opened their block. It reads a line by the compiler's own
  rules, taken from the compiler and never copied, and
  `tests/editor-language.test.js` compiles every option it offers, at
  every point of every line of the seven examples, to show that the
  compiler takes it there.
- What the page where Amico is written shows of a program, as plain
  functions: `editor/program.js`. From one
  compilation it makes the sizes beside the room there is ("40 of 508
  bytes, 0 of 96 in page zero"), each problem with its line and in the
  page's language, the bytes as the manual prints a dump (`0200 =D8 A5 06
  ...`, sixteen to a row), the manual's Tavola A for the program (each
  line beside its instructions and their bytes), the link that hands the
  program to the emulator, the `.amtape` image `amicoc --tape` makes, the
  program as sound for a real board's LOAD routine, and the minute of
  leader. `tests/editor-program.test.js` holds each to what it is for: the
  link to the emulator's reader, the tape image to `amicoc`, the sound to
  the PROM's own LOAD routine, and a program handed over, started with
  `AD 0200 RUN` on the real monitor, to the sum its source says.
- Amico's seven example programs as a script, `editor/examples.js`, for the
  page where Amico is written: a page opened from `file://` cannot
  read the `.amico` files, so they travel inside a script, each with a
  title for the menu in English and in Italian. The file is generated,
  `node tests/helpers/editor-examples.js > editor/examples.js`, and is not
  edited by hand; `tests/editor-examples.test.js` fails if it is not what
  the generator writes now, if a source differs from its file by a byte, or
  if an example is added to `compiler/examples/` and not to the menu.
- The emulator takes a program from its own address. A link of the form
  `index.html#program=0200.<bytes>`, the bytes in base64url, puts them in
  memory from the address given, clears the fragment and says in an alert,
  in the page's language, what was loaded and how to start it. Nothing is
  started: the visitor keys `AD 0200 RUN`, as for a program keyed in by
  hand. It is how the page where Amico is written hands a compiled
  program over, in a link that can also be copied and sent. Arriving in a tab where the emulator is
  already open, a program stops whatever is running with RES, which keeps
  the rest of RAM as it was. The link is read strictly, because anyone can
  write one: capitals only in the address, base64url with no padding and
  no spare bits, one to 508 bytes, and a block that lies inside
  `$0200-$03FB`, where the compiler puts its code and below the vectors at
  `$03FC`. Anything else is refused whole, memory is not touched, and the
  alert says so without repeating any of the link.
- Everything Amico's compiler says has an Italian. The compiler refuses a
  program in one English sentence, "Line 3: Byte literal out of range:
  300", and stays as it is: `amicoc` and its tests keep those words.
  `editor/messages-it.js` finds the Italian from the English, a pattern
  and a sentence for each of the 71 things the compiler can say, as
  `lang.js` does for what the machine says: "Riga 3: Un byte va da 0 a
  255, e 300 non ci sta". It is for the page where Amico is written,
  which is in both languages. The Italian takes the
  Sperimentare supplement's words where it has them (locazione, tabella,
  contatore, giro, "vettori di restart" for the bytes at `$03FC`), leaves
  the words of the language as they are typed, and speaks of the program
  and not to its reader. `tests/compiler-messages-it.test.js` fails when
  the compiler gains or rewords a message without its Italian, when an
  Italian drops a name or a number the message took from the program, and
  when one of 3,000 programs spoilt at random is refused in words the
  table does not know. The Italian was read against the manual by a
  second model, and by no person.
- A leader as sound, to set a recorder's volume by.
  `AmicoTapeAudio.encodeLeaderWav()` makes a `.wav` that is a leader and
  nothing else, a minute of it unless told otherwise. Side 1 of the cassette
  that came with the kit was one: "Il lato 1 della cassetta contiene solo la
  registrazione di una lunga coda (tutti zeri) e serve proprio a tarare il
  volume di uscita del registratore" (supplement, page 46). With LOAD
  running and the leader playing, D4 and D7 light, and if they do not the
  volume is raised. It is for the page where Amico is written, from
  which a program goes to a real board as sound out of a phone or a
  computer that may be too quiet, and the six seconds of leader before a
  program are short for finding that out. Nothing on the site uses it yet.
  `tests/tape-leader.test.js` plays it to the PROM's own LOAD routine in the
  emulator: D4 and D7 are lit for as long as it plays and go dark when it
  ends. As with the rest of the cassette's sound, no real board has heard
  it.
- A test holds everything Amico's compiler can say when it refuses a program
  to a corpus of mistakes. `tests/helpers/amico-mistakes.js` has 131 small
  programs, each with the exact words it is refused with, and two that
  compile with a warning. `tests/compiler-messages.test.js` reads the
  compiler's own text, numbers each of the 74 places in it that refuse a
  program, and fails if a place is not reached, if a wording a place can
  give is not given, or if a part that comes from the program, a name or a
  number, is the same in every entry. It is the ground for the Italian the
  messages have on the page where Amico is written: a refusal
  that nothing provokes is one whose Italian nobody would ever see. One
  place is left out by name, the back end's check on the compiler itself,
  which no program reaches.
- Amico's compiler gives its listing a second time, as `rows`: one record
  for each line of the text listing, saying what kind of line it is (the
  origin, a variable, a label, a comment, an instruction, bytes of data),
  its address, its bytes, and the line of the program it was made from, 0
  for what the compiler adds of its own. It is for the page where Amico is
  written, which sets a program out as the manual's Tavola A does, each
  line beside its instructions and its bytes, without reading them back
  out of text. The text listing, the bytes and `amicoc` are
  unchanged. `tests/compiler-rows.test.js` writes the text again from the
  rows alone and holds it to the compiler's own.
- A test holds `NextSession.md` to 120 lines, to the documents it names,
  and to an entry in `docs/open-work.md` for each open item it lists. The
  file had been cut short once before and grew back in three days.
- Amico makes a table from a text, for the displays:
  `const hello = table segments "CIAO"` is four bytes, the segments that
  draw each character on a digit, and the listing shows them under the text
  they came from. The alphabet is the manual's own, Tabella 18 of the
  Sperimentare supplement: the ten digits, twenty letters, the dash and the
  space. It has no K, M, V, W, X or Z, and a text with one of those is
  refused by name, as is every other character; a table written out still
  holds any pattern. A letter has one shape and may be written in either
  case. The manual prints most of the
  bytes with bit 7 set, which it says is not used; here it is clear.
- Amico has another example, `compiler/examples/slide.amico`: a text that
  slides across the six displays, a digit at a time, four steps a second.
  87 bytes, 31 of them the text.
- Amico has a `decimal` block. Between `decimal` and its `end`, `+` and `-`
  count in two decimal digits to a byte, which is how the hex displays show
  one: `$59 + 1` is `$60`, and a byte wraps at a hundred. It is the 6502's
  decimal mode, a `SED` and a `CLD`, two bytes, and the sums between are the
  instructions they are anywhere. The monitor's key routine adds, and in
  decimal mode gives F and no key the same code, so for `keypad.read()` and
  `keypad.press()` inside a block the compiler leaves decimal mode and comes
  back to it; it does the same for a `call`. The routines that show the
  displays do no sums and are called as they are. A `break` or a `next` that
  leaves a block clears decimal mode on its way. A number added or
  subtracted in a block has to be two decimal digits itself, so `x + 10` is
  refused there and ten is written `$10`. A block cannot be inside another,
  and `decimal` joins the words that cannot be names.
- Amico has another example, `compiler/examples/clock.amico`: a clock after
  the one in Sperimentare of May 1979, with hours, minutes and seconds on
  the six digits, counted in a `decimal` block. The time to start from is
  keyed into `0000` to `0002`, as the article has it. On the emulated board
  one of its seconds is 1,000,002 cycles, and a line of the program is there
  to set it by on a board whose crystal is less exact. It is 90 bytes and
  two in page zero; the article's is 63 and four, and the same clock
  written in Amico before it had `for` and `decimal` came to 140.
- Amico has `else if`: an `if` can go on to try other conditions before its
  `else` or its `end`, and one `end` closes the whole chain. The conditions
  are tried in order and the statements under the first that holds are run.
  It is the same bytes as an `if` inside the `else` of another, which is
  what a program wrote until now, with one more `end` and one more margin
  for every condition.
- Amico joins comparisons into one condition: `if take >= 1 and take < 4`,
  `if key == keypad.run or key == keypad.reg`. With `and` every comparison
  has to hold and with `or` any one. They are tried in the order written
  and no further than it takes, so a key read in a later comparison happens
  only if the earlier ones left the matter open. The two words cannot be
  mixed in one condition: the language has no brackets and no rule for
  which would come first. Joined by `and`, a condition is the same bytes as
  one `if` inside another, which is what a program wrote until now. `and`
  and `or` join the words that cannot be names.
- Amico compares with `>` and `<=` as well as `<`, `>=`, `==` and `!=`. The
  6502's compare answers those two with two flags, so against a variable
  they are two branches, and two bytes more than the others where the
  statements under them are short enough for a branch to cross. Against a
  literal or a constant they cost nothing more: `x > 5` is compiled as
  `x >= 6`. `x > 255` and `x <= 255` are refused, the first as never so and
  the second as always. A comparison with nothing on its left is told so.
- Amico has two words for the inside of a loop. `break` leaves the `loop` or
  `for` it is in, and the program goes on after that loop's `end`; `next`
  goes round again at once, to the top of a `loop` and to the next value of
  a `for`. Until now nothing left a `loop` but `stop`, which ends the
  program, so no statement could follow one. What follows a loop is reached
  through its `break`s, and a name may be read there if every way out had
  assigned it. A `for` left by `break` leaves its name at the value it had,
  which says how far it got. Each is one jump, three bytes. `break` and
  `next` join the words that cannot be names.
- Amico has a loop that counts: `for i in 0..5`, closed with `end`. Its
  statements run once for each value from the first to the last, both
  included, and the name holds the value. The two ends are literals or
  constants, so the count is known when the program is compiled; when the
  first is the greater it counts down, as `for i in 5..0` does. Inside its
  loop the name is read and cannot be assigned, and afterwards it is one step
  past the last value. The manual's word is now copied to the displays in
  three lines where it took seven. A `for` costs twelve bytes besides its
  statements, and fifteen when they are too long for a branch to reach back
  over. `for` joins the words that cannot be names.
- Amico names the six digits as raw segments, `display.segment[0]` to
  `display.segment[5]`, and the monitor's routine that shows them,
  `display.show()`, beside the three hex bytes and `display.scan()` it
  already had. Three examples use what the language can now reach:
  `sum.amico`, the manual's first program, which compiles to a `CLD` and the
  manual's ten bytes, the `CLC` moved after the load; `word.amico`, the
  manual's word ASEL on
  the displays; and `leds.amico`, which counts in binary on the LEDs D4-D7.
- Amico can name a row of bytes: `byte segment[6] at $8f`, and then
  `segment[i]` to read or to assign to. A literal index is checked and is
  a plain address; a variable index goes through X. With a table written
  out and a call, the manual's word ASEL is copied to the displays a byte
  at a time in twelve lines. A row has 1 to 256 bytes anywhere outside
  `$20-$7F`.
- Amico can call a routine by its address: `call $ff7e`. With a name for a
  memory location, that reaches the monitor's routine for showing six raw
  patterns, which is how a program puts letters on the displays: the
  manual's word ASEL is six names, six assignments and a call in a loop.
  When a call comes back the compiler takes nothing to be known, not the
  accumulator and not Port A's direction. `call` joins the words that
  cannot be names. The third of the three additions that open the whole
  board to Amico.
- Amico can name a memory location: `byte sum at $04`. Reading the name
  reads that byte and assigning to it writes it, each time, so a name can
  stand for a byte keyed in before RUN, a result to look at afterwards, or
  a port. The manual's first program, the sum of two bytes, is now four
  lines and compiles to a `CLD` and the manual's own ten bytes, with the
  `CLC` after the load where the manual has it before;
  the LEDs D4-D7 are lit by naming three of the 8255's registers. Until now
  the language reached the hex digits and the keypad and nothing else. The
  second of the three additions that open the whole board to it.
- Amico's tables can be written out: `const word = table byte = $77, $6d,
  $79, $38, 0, 0`. Until now a table came only from a formula over its
  index, which makes squares and cannot make the segment patterns of a
  word. Each byte is a literal or a constant, up to 256 of them, and the
  table is read as any other. The first of the three additions that let
  the language reach the whole board.
- Amico has `display.hold()`, which scans the six digits until RES. A
  program that ended with `stop`, or ran off its end, handed the board to
  the monitor, which shows `0000` and the byte there, so a result put on
  the displays was gone as soon as it was reached. `display.hold()` is
  `loop`, `display.scan()`, `end` in one word and the same six bytes; the
  matchstick example ends with it now, byte for byte as before. The README
  says what `stop` does to the displays. The third of the small fixes
  agreed for Amico.
- Amico has named constants: `const start = 21`. The name stands wherever a
  literal may, as an operand, on the right of a comparison, as a table's
  index or last index and in its formula, and costs nothing: it is gone by
  the time code is made. The keys that are not hex digits have names of the
  same kind, `keypad.ad`, `keypad.da`, `keypad.inc`, `keypad.run`,
  `keypad.reg` and `keypad.none`, so that a program no longer compares a
  key with `$15`. The reference interpreter and the random generator of the
  differential test learned both from the README. The second of the small
  fixes agreed for Amico.
- `amicoc` now warns of a name that is assigned and never read, such as a
  name spelt two ways: `Line 3: lfet is assigned and never read`. The
  compiler keeps no place in memory for such a name, so until now its value
  went nowhere without a word. The program is compiled all the same; the
  warning goes to standard error, and `compile()` returns it in
  `warnings`. The first of the small fixes agreed for Amico.
- Added `tests/compiler-assignment.test.js`, which tries two rules of Amico
  on every small program there is: that a name is assigned on every path
  before it is read, and that every statement can be reached. Some 45,000
  nestings of `if`, `else`, `loop` and `stop` are given to the compiler and
  to an oracle that decides the same questions on a control-flow graph;
  the two have to accept the same programs and refuse the rest at the same
  line. It covers what the random programs cannot, since those are all
  valid. `AMICO_STATEMENTS=7` goes deeper. It too comes from the check of
  the compiler.
- Added `tests/compiler-differential.test.js`, which holds the Amico compiler
  to an interpreter written from the README alone. A thousand random
  programs are compiled, run on the emulated board with registers and
  flags randomised, and compared with it: the display bytes, every
  variable, and that nothing else in RAM was written. Six programs written
  by hand cover the top of a loop, which the random ones cannot. It is the
  net under the compiler's front end before that is reworked;
  `AMICO_PROGRAMS=30000` runs more. It comes from the check of the compiler
  (`NextSession.md`, item 13), where it was one reviewer's harness.
- Added a playable `21 fiammiferi` compiler example. Its 186-byte program
  accepts moves at the keypad and shows both players' moves and the number
  of matches left on the six digits.
- Added `amicoc`, a byte-oriented cross-compiler for the 1 KB AMICO.
  It produces annotated assembly, raw NMOS 6502 code and loadable cassette
  images. Its 40-byte square-table example runs through the original monitor.
  Generated programs clear inherited decimal mode and can wait for a debounced
  keypress while refreshing the six displays.
- Added a picture of the board to the top of the README, at the owner's
  request: `docs/images/amico2000-board.png`, a screenshot of the emulator's
  own drawing with the monitor running and `0000 00` on the displays. It
  links to the live site. It is a drawing and not a photograph; the
  photographs of real boards stay out of the repository.
- Added `google7a632e30a7a507df.html` at the site root, the file Google
  Search Console asks for to verify that the owner controls the site. It is
  Google's own one line, committed as downloaded. It is served once it
  reaches `master`, and has to stay there for the verification to hold.
- Added `docs/monitor-rom-review.md`, a review of the original monitor PROM
  (IC9) for bugs and security issues, at the owner's request. It finds five
  bugs in the ROM as ASEL shipped it. RUN restores the status of the last
  program halted, so an ordinary program can start in decimal mode, even
  after RES; the manual's first program, which has no `CLD`, then adds 09 and
  01 to get 10. In decimal mode the key routine at `$FF57` returns 15 for F
  and for no key alike, where the manual's Tabella 17 promises 21 for no key.
  Entered at `$FE30` in decimal mode, the main loop scrambles the keypad, so
  that D acts as RUN. And the branch calculator at `$FF97` overwrites a halted
  program's saved A and does not debounce its keys. The review also lists
  where the manual describes the ROM wrongly, smaller faults of the design,
  what was checked and found sound, and what a tape could do: take over HLT
  and BRK until the board is switched off, but never start itself. Each
  finding was reproduced by running the ROM, and the document gives the keys
  that show it. Nothing in the emulator was changed. Its IRQ vector seed,
  `$FE30`, is what makes the keypad bug reachable here, which bears on the
  seed AGENTS.md leaves undecided.
- Added Italian to the home page. A browser set to Italian now opens the
  page in Italian with nothing to press, and a word in the page's top right
  corner, `Italiano` or `English`, changes it where it stands: nothing is
  reloaded, so the machine and whatever is in its memory are left alone. The
  choice is remembered in this browser, under `amico2000.lang`, and
  `?lang=it` or `?lang=en` in the address sets it, which is how the Italian
  guide links back. In Italian are the bench controls, every tooltip, the
  three notes under the board, the tab's title, the word beside the run lamp,
  the tape's status line and the messages after a file is loaded. The board
  keeps its own legends, and the browser console stays in English.
  - `index.html` carries its text twice, English and then Italian, and a
    style rule shows one; a new script, `lang.js`, loaded in `<head>`,
    chooses which before anything is drawn. `tests/languages.test.js` fails
    if a sentence, a tooltip or a message is added in one language only.
  - In the handheld layout the link is two letters, `IT` or `EN`, in the
    corner the title leaves free. It takes no room: the first screen holds
    what it held.
  - The English page is laid out exactly as before, with the link added.
  - The reasons the machine gives when it refuses a file, a LOAD or a SAVE
    are in Italian as well: "Non registrato: l'indirizzo finale precede
    quello iniziale". `amico2000.js` and `tape-audio.js` go on making them in
    English and know nothing of the page; `lang.js` has the Italian for each,
    found by its shape, and the test makes every one of them for real, 32
    messages of 27 kinds, so a new or reworded one cannot reach an Italian
    reader unnoticed.
  - One address serves both languages, so a search engine or a link preview
    reads the page's English. The Italian guide has an address of its own.
- Added the guide in Italian, `guida.html`: all of `guide.html`, for the
  people who used this board around 1980, many of whom do not read English.
  It uses the manual's own words where the manual has them, "locazione",
  "passo singolo", "coda" for the leader, "lettura" and "registrazione" for
  LOAD and SAVE, and speaks in the manual's voice, its "noi" (at first it
  gave orders to "voi"; see under Changed). Each guide has a link to the
  other at its top and names it to search engines
  with `hreflang`, and `sitemap.xml` lists both. The Italian guide's links
  back to the emulator carry `?lang=it`. `tests/guide-languages.test.js`
  holds the two files to the same sections, anchors, listings and code, so
  that one is not changed without the other.
- Added a description, a canonical address and Open Graph and Twitter tags to
  `index.html` and `guide.html`, plus `SoftwareApplication` data on the home
  page, and gave the home page a longer title naming the 6502 and the 1978
  ASEL Milano machine, so a search result says what the page is. There is no
  preview image: the only pictures of the board are private photographs.
- Added `robots.txt` and `sitemap.xml` at the site root, so search engines are
  told plainly that the page may be crawled and where its two pages are
  (`index.html`'s address and `guide.html`). Nothing on the site blocked
  crawlers before; the files make that explicit and give Google Search Console
  a sitemap to take. They reach the live site only when `master` does.
- Added a section to the guide, The four LEDs in your own program, with two
  short programs to key in: one lights any of D4 to D7, the other counts in
  binary on them. The manual gives the four LEDs to the cassette, but on its
  schematic nothing ties them to it: each is lit while Port B bit 7 and one
  of Port A's lines 0-3 are both high, and a program can set those. The
  emulator has modelled them that way since the cassette interface was
  added, so this needed no change to the machine; what it adds is the
  programs, a test that runs them as the guide prints them
  (`tests/user-leds.test.js`), and the account in `AGENTS.md`. It follows
  from the schematic and the cassette PROM and has not been tried on a real
  board.
- Added a layout for phones held upright. The board is drawn three times as
  wide as it is tall, so on a phone in portrait the page showed its left half
  and left the displays and the whole keypad off screen to the right, behind
  a sideways scroll. On such a screen the page now brings the six displays,
  the four LEDs, the NOR/SS switch and all 23 keys together in one column at
  the top, the function keys above the hex keys, with keys between 45 and 65
  px across depending on the phone, and the board's maker's mark at the
  foot. A picture of the whole board, the width of the screen, follows
  beneath. Everything works as before, by touch. Turning the phone sideways
  gives the board as drawn again. Desktop computers are not affected: the
  layout needs a touch screen, and the desktop page was checked to be
  identical pixel for pixel at five window sizes.
- Added the cassette interface circuit to the machine layer (#20), so that
  the real IC10 routines have something to work against when the traps are
  off (`amico.cassette.interceptROM = false`). Port A bit 7 now reads the
  interface's latch, which a pulse from the tape sets and Port B bit 0 low
  clears; Port B bits 5 and 6 are the level sent to the recorder; and the four
  phase LEDs D4-D7 follow Port B bit 7 and Port A's lines 0-3, as the
  supplement's schematic wires them. `amico.connectRecorder()` plugs in
  anything that can say when the tape gave a pulse and take note of the
  output level, and the board works its motor: entering LOAD plays the tape,
  entering SAVE records, and the monitor's reset entry, where both routines
  end and RES leads, stops it. `amico.takePhaseLEDs()` reports how much of
  the time each LED was on, since the routines switch them far faster than a
  screen can show. Run for real, SAVE lights D4 and D6, then D5 and D6, then
  D4 and D6 again, and LOAD flashes D4 and D7, then D5 and D7, as the manual
  describes. Nothing on the page uses this yet, and with the traps on, which
  is the default, LOAD and SAVE behave as before.
- Added single step: the NOR/SS slide switch on the board drawing now works.
  It was drawn and did nothing. On the board it sits on the same NMI line as
  HLT, through a gate that fires for every instruction fetched from outside
  the monitor, so at SS the processor executes one instruction of a program
  and hands back to the monitor. Click the switch across to SS and each RUN
  executes one instruction and shows the address of the next, with the
  registers at `$F3-$FE` to be read or changed; click it back to NOR and RUN
  lets the program go. The monitor itself is never stepped. This is the
  board's own single step, apart from the bench **Step** button, which is the
  emulator's. The page always opens with the switch at NOR. The user guide
  has the manual's procedure under Step through a program.
- Added the HLT key. It did nothing here, because its description in the
  manual says only that it raises an interrupt and not which. The manual's
  chapter on interrupts and the CPU schematic settle it: HLT puts a falling
  edge on the 6502's NMI line, and the monitor sends an NMI wherever the two
  bytes of RAM at `$03FC/$03FD` point. The key now does that, on the board
  drawing and as **H** on the keyboard. With the vector the emulator starts
  with, a running program stops, the monitor shows the address it had
  reached with the registers saved at `$F3-$FE`, and RUN takes it up again.
  A program can also store its own routine's address there and take the
  interrupt for itself; the manual's example of that, which lights every
  digit with an 8 for about sixteen seconds at each press, runs as printed.
  The user guide has a new section, HLT and interrupts.
- Added `tests/build-stamp.test.js`, which checks the home page's build date
  against the date of the latest commit as git records it, in the time zone
  the commit was made in (review of PR #47). The rule was written down in
  `AGENTS.md` but could only be checked by hand, and checking it from a time
  that GitHub shows, which is in UTC, gives the wrong day for an evening
  commit made west of Greenwich.
- Added `docs/amtape-format.md`, a reference for the `.amtape` file the
  emulator saves programs in (#19): the magic, the version byte, the
  identifier, the start and end addresses, the checksum and what it covers,
  the length, the data, a worked example, what a reader refuses and what it
  lets through, the limits, and what a future version must keep. Until now
  the format was defined only by the code that reads and writes it.
  `tests/amtape-format-doc.test.js` reads the document and checks its example
  and its table against what the emulator writes. The README links to it.
- Added a **Cassette** setting under Bench controls: **Instant**, the
  default, is LOAD and SAVE as they have always been here, done at once by
  the emulator; **Real time** runs the board's own routines from the cassette
  PROM against an emulated recorder (#20). In real time the page shows what
  the manual describes: the six displays go dark, the phase LEDs D4-D7 light
  in turn, D6 with D4 then D5 then D4 during SAVE and D7, dimmer, with D4
  then D5 during LOAD, and the routine takes about thirteen seconds for a
  short program. LOAD starts from the beginning of the tape and passes over
  the programs before the one asked for. A status line beside the buttons
  says what the recorder is doing. The page remembers the choice. The user
  guide has a new section, The cassette in real time, which also lists where
  the real routines behave differently from the instant ones.
- Added a cassette recorder, `AmicoTapeAudio.createRecorder()`, to plug into
  the board's interface (#20). With it connected and the traps off, LOAD and
  SAVE are the real IC10 routines working on a tape, in the time the board
  takes: about 13 seconds for a short program, more for a long one or for one
  further along the tape. Playing, the recorder lays out the programs on the
  emulator's cassette one after another as the pulses SAVE would have made;
  recording, it notes the board's pulses and reads the programs back out of
  them when it stops. Run this way the emulator keeps the PROM's own
  behaviour where the traps differ from it: SAVE leaves its parameters in
  `$0000-$0004` alone, a LOAD for a program that is not on the tape waits
  until RES, and a block one byte longer than whole pages loses its last
  byte. The page does not offer this yet.
- Added `tape-audio.js`, a codec between tape records and the sound the
  board's cassette interface puts on tape (#20). It writes a record as a WAV
  file and reads the records back out of a WAV recording of a tape. No
  recording of a real tape was available, so the format is taken from the
  cassette PROM and the supplement's schematic of the interface, and
  `tests/tape-audio.test.js` holds the codec to the PROM itself: the bytes and
  pulse timing it writes are compared with the real SAVE routine running in
  the emulator, the real LOAD routine has to load a WAV file it wrote, and it
  has to read the signal the real SAVE routine produces. The decoder is also
  run against simulated tape faults: inverted polarity, band-limiting, hum,
  hiss, wow, wrong tape speed, dropouts and cut recordings. Those are guesses
  at what a deck does; the first real recording may still call for tuning.
  This entry adds the codec only; the page does not use it yet.
- Added `amico.addTapeRecord()` and `amico.findTape()` (#20). The mock
  cassette could be filled only by a SAVE or by an `.amtape` image; a program
  decoded from a sound recording is neither. `addTapeRecord()` takes a program
  identifier, a start address and the bytes, checks that the block fits the
  address space and the `.amtape` byte count, and puts it where the trapped
  LOAD will find it. `findTape()` returns the record an export should use,
  by the rule `exportTape()` already followed. `exportTape()` itself is
  unchanged.
- Added reading and writing of cassette tapes as sound on the page (#20).
  **Load ROM or tape** now takes a `.wav` recording of an AMICO 2000 cassette
  and imports every program it finds, ready for LOAD at `$FC54`; the message
  lists each program's identifier, addresses and place in the recording, and
  names any that could not be read and why. `debug.saveTapeAudio()` in the
  browser console downloads the most recent SAVE, or a program chosen by
  identifier, as the sound the board would have sent to the recorder. The
  recording must be uncompressed WAV and at most 64 MB. The user guide has a
  new section, Tapes as sound. The format has not yet been tried on a
  recording of a real tape or played to a real board; see the codec's entry
  above. The trapped LOAD and SAVE are unchanged and still instant.
- Added a choice of how the six displays are drawn, under Bench controls:
  **Readable**, now the default, keeps each segment solid with only a narrow
  glow and dims the unlit segments, so digits read easily at the size a page
  draws them; **Authentic** is the blooming look of a real powered board that
  the displays had before. Only the drawing changes, never which segments are
  lit. The page remembers the choice in the browser.
- Added `tests/display-renderer.test.js`, the first check of the seven-segment
  renderer. `display.js` draws into the DOM, so nothing in Node could see it;
  the test stands it on a small stand-in for the handful of DOM calls it makes.
  Fifteen checks pin which pattern bit lights which segment, that each of the
  six patterns reaches its own digit, that the digits are drawn left to right
  as four address digits and then two data digits, that the monitor's own
  table at `$FFEA` draws 0 to F, and that a booted monitor's display reaches
  the renderer as `0000 00`. Two of them read the geometry rather than the
  names: every lit segment has to be drawn over its own package, on top of
  its unlit window, and the named segments have to sit where a seven-segment
  digit has them, leaning the right way, with two decimal points at the foot,
  one each side.
  It was first written against the renderer as it stood, ahead of redrawing
  the displays, so the redraw had something to hold it.
- Added a link to the published emulator, `https://ascasso.github.io/amico2000/`,
  near the top of the README, so a visitor to the repository can run it
  without downloading anything.
- Added a build date beneath the home page credits (`Build YYYYMMDD`) so the
  emulator revision's date is visible, including when used offline.
- Added a linked AMICO 2000 user guide covering controls, memory entry, raw
  binary ROM/program formats, file routing, and cassette LOAD/SAVE. The home
  page now explains the accepted formats beside the loader, and the file
  picker includes `.ic9` and `.ic10` PROM dumps.

### Changed
- What the documents said of the displays now says what they show since
  #62: the Known Limitations of `README.md` and `AGENTS.md`, which list
  the quirks that remain; the display bullet of `AGENTS.md`; the notes on
  the 21 and the maze in `docs/manual-extraction/listings/README.md`;
  `docs/program-shelf.md`; and the headers of `maze.amico` and
  `tictactoe.amico`, with `editor/examples.js` made again from them.
  Three reviews then found claims and figures in them that were not so,
  and they are corrected: the blink at a key press is drawn on the page
  at every press, not in two presses of three, which is what a look from
  an arbitrary moment sees; "a dark spell of two frames is always drawn"
  holds at sixty frames a second; a segment is drawn dark when less than
  a hundredth of the frame was lit, not only when all of it was dark, and
  so it is how long a segment stays dark, not the pace of the scan, that
  makes it flicker; Butterfield's scans repeat every 12.6 ms or so, not
  12.4; `maze.amico` writes a pattern 11 cycles before its digit, not 4;
  the 21's word is `Pun?`, with a small u, in the documents, the
  listings' README and `blackjack.amico`; `compiler/README.md` gives
  Filetto's slow blink the header's reason; and a test's comment named a
  method that is gone.
- `AGENTS.md`, Agent Operating Contract: most of the work is done through
  subagents, at the owner's request. The session that talks with the owner
  plans, briefs, checks and commits; subagents investigate, write, run the
  long checks, review and open the pull requests asked for. The rule says
  what a brief carries and when several may run at once.
- Open work is tracked as GitHub issues, one to a piece of work, at the
  owner's request: "individual slices/bugs/features etc should be GitHub
  items". `docs/open-work.md` is retired. Its items 5, 6, 7, 8, 10, 11,
  14 to 16 and the cassette's ends became issues #62 to #77, the shelf of
  programs #85, and what is not built in Amico #78 to #84. Items 2, 3, 4,
  9 and 12 were closed by the owner and not carried over. The log of
  2026-12-09 has which became which. `NextSession.md` is cut to what comes
  next and what waits for the owner, 18 lines, and its North Star moved
  to `AGENTS.md`. `AGENTS.md` says how open work is tracked, and that an
  agent opens an issue for open work without being asked.
  `tests/next-session.test.js` holds the file to 40 lines and fails if
  anything but the history still points at an item of the retired
  document. Every such pointer, in code comments, tests, `maze.amico` and
  the documents, now names its issue.
- `README.md` brought up to date: nine games of the supplement written
  again in Amico, not seven; a long program's second kilobyte and the RAM
  expansion it needs; two more Known Limitations, the displays (#62) and
  the interrupt vectors at power-on (#63); and where open work is tracked.
- The owner confirmed on 2026-12-09 that Amico refuses a named location
  over a program's own bytes (`docs/amico-design.md`, The second
  kilobyte).
- **Tighter code for Amico.** The compiler writes what a hand would
  where it can see it, and no word of the language changes: `INC` and
  `DEC` for one more or one less than a variable, a display field or a
  byte named in page zero; no `CMP #$00` where the flags already answer;
  an `if` that holds only a `break`, a `next` or a `stop` as one branch;
  what A, X and Port A's direction hold kept where the ways out of an
  `if` meet; X not loaded with what it holds; and a branch that cannot
  reach goes by a `JMP` to the same place, where there is one, instead
  of round one of its own, the layout made from the last branch and
  from the first and the shorter kept. Inside a `decimal` block `+ 1` stays a sum and
  a comparison after a sum keeps its `CMP`. Of 6,000 generated programs,
  compiled beside the compiler before it, none is longer and 4,911 are
  shorter, 5% fewer bytes; the supplement's seven games are 21 to 110
  bytes shorter and `matches` six. `tests/compiler-tighter.test.js`;
  `tests/helpers/amico-sizes.js` makes the comparison. Asked for by the
  owner.
- **Four games set to the original's time again**, since they count
  their own steps and the code is quicker: Asteroidi's pause between
  digits, the slot machine's after a showing, Duesette's dark spell
  between blinks, and Caccia al numero's note, whose wait is now in page
  zero at `$02` and counts by four. Its period is within a thirteenth of
  the original's from 48 up, where it was a fourteenth, and within a
  twenty-fifth from 100 up, with four numbers in a row alike where five
  were. The game tests hold each to its original, as before.
- **Back to the emulator**, at the top of the page where Amico is
  written, brings the emulator's own window forward as it is, if the page
  can find it, instead of loading the emulator again in the Amico page's
  window, which cleared its memory and left two emulators open. With no
  emulator to find, it opens one in a new window, which the programs sent
  from the page then go to. A browser finds a window by name only among
  those related to the page, so an emulator opened on its own, not from
  this page or by the link that opened it, is not found and another
  opens. A window gone to another site is brought back to the emulator,
  an emulator at `/index` is found as at `/index.html`, and where the
  browser refuses the window the link opens the emulator beside the page,
  not in its place. Asked for by the owner. Tried in headless Chrome.
- `AGENTS.md` names every browser check of the coloured text box and
  says to run them all after changing it; `docs/open-work.md`, item 15,
  lists what the two reviews of the box left open.
- Sharpened the tests of the coloured text box, after a review on Claude
  Fable planted 114 defects in copies of it and found 37 of the 77 that
  need a page caught by no check at all. In `tests/editor-box.test.js`:
  Backspace over a selection, every property shared with the textarea,
  the largest inset and a pixel of rounding in both directions, the list
  placed under the caret in a tie, no rule of the box's CSS reaching past
  it, a piece in a span taking only a colour, a ground and a line, and
  no rule colouring the text unread by the contrast test; and in
  `tests/editor-page.test.js`, five more ways of putting markup in the
  page. Each of the ten defects these were for is now caught. The
  browser checks kept outside the repository gained the review's own 66.
- Sharpened the tests of the page where Amico is written, after a review
  on Claude Opus planted 52 defects and the whole suite let 29 through.
  `tests/editor-page.test.js` is new: it starts the page's script in Node
  on a stand-in for the page, which nothing did before, and holds the
  plain text box, the link and the files of a refused program, the
  program kept, the link to the emulator that opened the page, a change
  of language and the files. The hand-off's test holds more shapes of a
  damaged link, the English console on an Italian page, the order of
  main.js's start-up, and the alerts' Italian whole. The page's own test
  holds what each Italian twin says, not only where it is, and the links
  from the other pages. And the Tavola under every kind of line end, the
  lexicon, the filler flag, completion after a line already refused, and
  floors nearer what the sweep of mistakes reaches. Of the 29, all but
  two that change nothing today are now caught.
- What completion on the Amico page offers that the compiler then
  refuses is written down under item 15 of `docs/open-work.md`: a
  statement word where no block is open or after the first statement, a
  key's code as a fixed index of a short row, and a constant of zero as a
  row's length, found by reviews on Codex and Claude Opus. Nothing is
  lost but a moment, since the compiler names each as a mistake.
- The documents describe the page where Amico is written: `AGENTS.md` has
  a section on it, The Amico Page, and no longer says the compiler is on
  no page of the site; the README and the compiler's README point to it;
  `NextSession.md` says the North Star's sentence as it now stands, Amico
  having a page of its own; and `docs/open-work.md` has the page's loose
  ends as item 15.
- Amico's compiler says what it takes a program's text to be made of, as
  `lexicon` beside `compile`: where a line ends, the mark that starts a
  comment, the patterns for a piece and for a name, and the language's
  eighteen words. They are the rules the compiler reads by, handed out as
  text and frozen, for the editor of the page where Amico is written:
  an editor with rules of its own would sooner or later number a line or
  colour a word differently from the compiler. The rule for the end of a
  line and the comment mark, which stood inside the loop that reads a
  program, are now named constants; nothing a program compiles to has
  changed. `tests/compiler-lexicon.test.js` holds each to what the compiler
  does.
- Amico's compiler can be loaded by a page as well as by Node.
  `compiler/emit.js` and `compiler/compile.js` are each wrapped so that
  Node still gets a module, and a page that loads them with two `<script>`
  tags gets one global from each, `AmicoEmit` and `AmicoCompiler`. No page
  loads them yet; it is the first step towards the one where Amico is to be
  written. Nothing a program compiles to has changed: the compiler as it
  was and as it is gave the same listing, bytes, warnings and refusals for
  the seven examples, 30,000 generated programs and a spoilt copy of each.
  `amicoc` and the existing tests are as they were, and a new test,
  `tests/compiler-browser.test.js`, loads the two files as a page does and
  holds them to the modules.
- Amico is to have a page of its own on the site, by the owner's decision
  of 2026-12-07: an editor, the compiler running in the browser, and a way
  to hand the program to the emulator as bytes in memory, for the people
  who have a working AMICO 2000 today. Until now the rule was that the
  compiler stays off the site. It still stays off the emulator's page.
  `docs/amico-design.md`, A Page of Its Own, records what the owner settled
  and the order the page is built in; `NextSession.md` has it as the next
  piece of work, ahead of tighter code. Nothing of the page is built by
  this entry.
- `NextSession.md` is short again: 89 lines where it had 1,000. It says what
  to work on next, what is waiting for the owner, and what else is open, a
  line or two to an item. Nothing was thrown away that is not in the
  changelog, the logs or `AGENTS.md` already. What the owner decided about
  Amico, the small print still to be looked at and what is not built are in
  `docs/amico-design.md`; the plan for the shelf of programs is in
  `docs/program-shelf.md`; the detail of every other open item is in
  `docs/open-work.md`, under the number it had. How to check the page in a
  browser moved to `AGENTS.md`, which also says now where each kind of
  thing goes, so that the file stays short.
- `AGENTS.md` records what the review of Amico's loops and conditions
  showed about testing tests: the author's 51 planted defects were all
  caught, and 20 of a reviewer's 51 others were not, most of them of a
  kind the author had not thought to plant. It asks that the reviewer of
  tests plant its own, and that a new kind of statement add its lines to
  the test of lines that are nearly statements. `NextSession.md` notes
  that the series was reviewed and what was found.
- Sharpened the tests of Amico's loops and conditions, after two reviewers
  of the unpushed series planted defects that no test noticed. Which way
  Port A is taken to face where an `else` or an `else if` begins is now
  checked on the board, at the entry of the monitor's key routine. Every
  question the compiler asks of a line's shape has a line that only it
  refuses, fifty of them: `x = a + b + 4` was one question away from
  compiling as `x = a + b`. That a name needs every way out of a loop is
  tested with the ways in both orders. The branches the new words make are
  run across statements too long for a branch to reach over.
- `NextSession.md` and `AGENTS.md` say what Amico now has. Item 13 marks
  `for`, `break`, `next` and the richer conditions done, records how the
  small print of `for` was settled, which the owner has not yet seen, lists
  three places where the code could be tighter, and names decimal mode as
  the next step. `AGENTS.md` says that the compiler reads a line as pieces
  and is to go on doing so, what the oracle now covers, and that each new
  construct has defects planted against its tests.
- Two of Amico's examples are written with its new words. The matchstick
  game accepts a move with one condition, `if take >= 1 and take <= 3 and
  take < left`, where it had three `if`s one inside another, and its two
  reasons to reply with one match are joined by `or`: 182 bytes, from 186.
  The LED counter is three `for` loops, one that counts on the LEDs and two
  that wait, where it kept three counts by hand: 53 bytes, from 64, and
  still half a second to a step. The README's copy of the manual's word to
  the displays is a `for` of three lines.
- Amico's compiler reads a line as pieces, where it had one regular
  expression for each kind of statement: terms, which are numbers and names,
  marks, which are operators, brackets and commas, and anything else a
  character at a time. A statement is then known by its pieces. Nothing a
  program compiles to has changed: the old compiler and the new were run
  side by side on 20,000 valid programs and 600,000 edited ones, and every
  source both accept gives the same bytes, the same listing and the same
  warnings. A malformed line may be refused in other words than before, and
  `byte row[6]at $8f`, with no space after the bracket, is now taken, as
  `x[0]=5` always was. It is the groundwork for conditions joined by `and`
  and `or`, which one regular expression could not have read.
- Corrected statements that the day's work on Amico had left untrue. The
  sum was said to compile to "the manual's ten bytes with a `CLD` in
  front"; they are the manual's ten, with the `CLC` after the load where
  the manual has it before. `NextSession.md` still said that nothing of
  the agreed design was built and that the compiler had not changed since
  Codex wrote it. `AGENTS.md`, A Review by Several Agents, gains what the
  third round of reviews showed: tell a reviewer what new code is meant to
  do.
- Sharpened the tests of what Amico can now reach, after a review of them
  showed five breaks they let through. That nothing is taken as known
  after `call` or `display.show()` was tested only at the start of a
  program, where nothing is known anyway; it is now tested after a scan,
  for Port A's direction and for the accumulator. The edges of where a
  name may be are tested byte by byte: `$1F` and `$80`, a row ending at
  `$FFFF` and one that would pass it. And the reference interpreter and
  the random generator have `display.segment` and `display.show()`, which
  the rule in `AGENTS.md` asks of every new construct.
- Corrected two statements that a review of the documents found. The log
  said a thousand random programs had passed a compiler with a planted
  defect; that is true of the mended generator, and the old one had caught
  it three times. `AGENTS.md` said generated code always leaves through
  `$FE22`, which a program ending in `display.hold()` does not, and its
  account of the oracle test did not mention `display.hold()`.
- `compiler/README.md` now warns that HLT gives the three display fields to
  the monitor: it writes the halted address into `display.high` and
  `display.low` and the byte there into `display.data`, and RUN does not
  put back what the program had in them. A program that keeps its state
  in a display field loses it at a halt or under single step; the advice
  is to keep it in a variable. A test pins the behaviour. The last of the
  four small fixes agreed for Amico.
- Mended the random program generator behind
  `tests/compiler-differential.test.js`. Its seeds are small numbers, and
  the first choice it made from one came out the same way for nearly every
  seed, so that nearly every program had tables, by accident. The seed is
  now spread before use, tables are in four programs of five by choice, and
  the test's floors are measured again. Four programs written by hand now
  hold what the accumulator contains after the left side of a comparison,
  which the random programs caught only now and then.
- Recorded the owner's choice of words for leaving a loop in Amico, in
  `NextSession.md`, item 13: `for i in 0..5`, `break` and `next`, with
  `loop ... end` staying the endless loop. Nothing is built yet.
- `compiler/README.md` now says how a number may be spelt: leading zeros
  change nothing, so `021` is 21 and not octal, and hex digits may be of
  either case. The compiler already read them so, and so did the reference
  interpreter the tests hold it to, but the README, which that interpreter
  is meant to be written from, said nothing, so the two could have been
  wrong together. A test holds the spellings and the sentence.
- Raised the floors in `tests/compiler-differential.test.js` to what its
  comment says they are, about half of what the generator makes; the one
  for table reads was under a third. Corrected the header of
  `tests/compiler-assignment.test.js`, which gave its deeper run as 4.1
  million programs when it is 5.6 million. Both were found by a review of
  the tests. `AGENTS.md`, A Review by Several Agents, now says how the
  fixes themselves were reviewed and what that was good for.
- Corrected `compiler/README.md` where the check of the compiler found it
  wrong or silent. "The square table occupies 40 bytes" was the size of
  the whole program, 16 bytes of it the table. `squares` runs for ever, and
  nothing said to press RES before keying the LOAD for the next program:
  until then the keys go to `squares`. And after HLT, the RUN that resumes
  a program is returned by `keypad.press()` as key `$13`; the README now
  warns of it, and a test holds the README to the behaviour.
- Recorded what a check of the compiler found, in `NextSession.md`, item 13:
  no ordinary program compiles to wrong code, and a short list of faults at
  the edges, each reproduced. The owner had it run by five reviewers on
  five models, four Claude subagents and one Codex instance. `AGENTS.md`
  has a new section, A Review by Several Agents, on how that was done,
  what made it work and how to run the next one, which the owner asked
  for. Nothing in the compiler changed.
- Named the compiler's language Amico, the owner's decision, and said in both
  READMEs that it is new: written for this project in 2026, not ASEL's
  software and never part of the machine. They called it "the AMICO's
  byte-oriented language", which read as something that came with the board.
  `NextSession.md`, item 13, now records the design the owner settled the
  same day: what the language is to gain, what stays out of it, how programs
  longer than 508 bytes will use the second kilobyte, and what is still open.
  `AGENTS.md` has a section on the compiler, which it did not mention. The
  compiler itself is unchanged.
- Tablets held upright now get the handheld layout that phones have: the
  displays, LEDs, switch and keys in one column, with a picture of the board
  beneath. The owner found the board as drawn too small on an iPad Pro 11"
  held upright, with keys of 32 px and displays 188 px across; in the
  handheld layout they are 99 px and 480 px. The layout now applies up to
  1100 px wide instead of 640, which takes in every iPad held upright. A
  tablet or phone in landscape, and every desktop, keep the board as drawn.
  The guides and the README say "phone or tablet". Checked in emulation, and
  tried by the owner on a real iPad Pro 11" and, for the phone layout, a
  OnePlus 7T in Chrome: both passed.
- Corrected `NextSession.md`, which still said the Italian was not live after
  pull request 53 had put it on the site. Documentation only.
- The Italian now speaks as the manual does, in "noi". The supplement does
  at the keys what it describes, together with its reader: "Premiamo quindi i
  tasti", "non ci resta altro che indicare al nostro Amico 2000 l'indirizzo
  nel quale inizia il programma". The site gave orders to "voi", which the
  manual also does, but less. The owner asked for the "noi", and wherever
  the site teaches or walks through something it is now that:
  - All of `guida.html`: "Premiamo RES, poi AD e le quattro cifre
    dell'indirizzo", "A questo punto possiamo esaminare il contenuto di
    qualsiasi registro", "il nostro programma". Cautions are the author's
    "Avvertiamo che", "Consigliamo", "Attenzione:" or an impersonal "va
    lasciato", as in the manual. Five headings follow, among them
    "Introduciamo un piccolo programma", after the manual's "Introduciamo
    un primo programma". Every address, listing, key and link is where it
    was; only the prose changed.
  - On the home page, the notes under the board ("quello che abbiamo scritto
    in RAM", "Portiamolo su SS con un clic") and the tooltips of the LEDs
    ("può accenderlo anche un nostro programma").
  - The line at the end of the alert after a recording is read: "scriviamo
    il suo numero in $0000 e FF in $0002, poi facciamo partire il programma
    di lettura da $FC54", which is the manual's own sentence.
  - "Voi" stays in two kinds of place, as it does in the manual: a prompt at
    the moment something has to be done, "Premete RES." on the tape's status
    line, and the advice in an error about a file of the reader's own.
  - The English is unchanged. `tests/languages.test.js` fails if a "voi"
    comes back into the guide or onto the home page, and `AGENTS.md` has the
    rule under Two Languages.
- Wrote down in `AGENTS.md` how the Italian is to be written, after the owner
  asked that it keep the style and tone of the original documentation and
  not only its words: build each sentence on the manual's own sentence for
  the same thing, how the manual sounds, the kinds of English carried across
  word for word that a second agent's review found on the site, and that a
  reviewer's Italian points at a passage without being the text to use. The
  table of the Italian's words gains the program's number, the two cassette
  routines and the halves of an address, each with its page. `NextSession.md`
  records the review, a question it leaves for the owner, and something
  noticed on the way and left alone: a LOAD takes about seven seconds where
  the page says thirteen, in both languages. Documentation only.
- Recorded that the handheld layout for phones held upright was opened by the
  owner in Safari on an iPhone 17 Pro and looked right, with everything
  working. It had been checked only in headless Chrome emulation before. No
  other phone or browser has been tried on a real device. Documentation only.
- Changed the `AGENTS.md` guidance on attribution: an agent no longer puts a
  link to its session anywhere it is published. Commit messages ended with a
  `Claude-Session:` line and pull request descriptions with the session's
  address, both at the tool's own prompting. The owner asked for neither. The
  line saying an agent did the work stays, `Co-Authored-By:` on a commit and
  "Generated with" on a pull request. The three pull requests that still
  carried the link, 44, 45 and 50, had it removed; commits already pushed
  keep theirs, since removing it would rewrite history.
- Changed the NMI vector the emulator starts with, at `$03FC/$03FD`, from
  `$FE30` to `$FE00`. On the board those bytes hold whatever the RAM powered
  up with, the monitor never writes them, and the manual has the user key in
  `00` and `FE` to use the monitor's own interrupt routine; the emulator now
  starts with that, so that HLT halts a program without the step. `$FE30`,
  the monitor's main loop, was chosen before anything could raise an NMI and
  saved nothing of the program it interrupted. The IRQ vector, where a `BRK`
  goes, is unchanged at `$FE30`. RES leaves both alone, as before.
- Changed the links to ComputerHistory.it from Wayback Machine snapshots to
  the live site, which is back. The README's credit now links the site's
  main page on the machine,
  `https://computerhistory.it/computer/asel/amico-2000`, and its account of
  rebuilding one,
  `https://computerhistory.it/retrocomputing/retro-ricostruzioni/amico-2000`.
  `docs/computerhistory-amico2000.md` names both, and each of its 73 links
  was checked: the 39 that still answer are given as they are, 26 that do
  not are given as the Wayback Machine's real capture of them instead of a
  link built from one snapshot's date, and two that are gone with no copy
  say so. Most of the magazine scans on other sites are among the 26.
- Changed the `AGENTS.md` guidance on pushing. An agent used to need an
  explicit request before every `git push`, so finished work sat as commits
  on one machine until somebody asked. The final step after any commit, or
  the series of commits that makes up a piece of work, is now a push of the
  branch to the remote branch it tracks. Forcing a push is ruled out, and a
  rejected one is reported. Opening or merging a pull request, and every
  other change to GitHub state except closing an issue, still needs a request.
- Changed what an instant cassette LOAD or SAVE leaves in memory, to match
  the real routines in the cassette PROM (#41). SAVE no longer writes
  anything: it used to clear the start address at `$0000/$0001` when it
  worked and put `$FF` in `$0000` when it did not, and the real routine does
  neither. The addresses and identifier you keyed are still there afterwards,
  so a program can be changed and saved again without keying them a second
  time. A range that cannot be saved, an end address before the start or the
  whole `$0000-$FFFF`, now returns to the monitor with memory untouched, as
  the real routine does for the first of those. LOAD no longer overwrites
  `$0001/$0002` with the address it loaded at. What happened is shown beside
  the **Cassette** buttons and in the browser console instead: "Saved
  program 13", "Loaded program 13 at $0200", or "Not saved" and why.
  A LOAD that cannot be done still answers at once with `$FF` in `$0000`;
  that is the emulator's own convention and is kept, since the real routine
  would search for the program until RES. `amico.onCassetteTrap` is the hook
  the page uses. Anything that read `$FF` at `$0000` after a refused SAVE
  will no longer find it.
- The home page's "board photographs on ComputerHistory.it" link points at
  the live article again, `https://computerhistory.it/computer/asel/amico-2000`,
  instead of a Wayback Machine snapshot taken while the site was down.
- The guide's "What files can I load?" section and the README now say first
  that nothing needs loading: both ROMs are built in and fitted when the page
  opens, and loading a ROM file only replaces one. The home page's **File
  formats** link jumps straight to that section, past the guide's Getting
  started, and its table, which led with the ROM rows, read as if a monitor
  had to be loaded. `AGENTS.md` no longer calls `prom.ic9` "required".
- The cassette PROM (IC10) is now fitted when the page opens, beside the
  monitor, as on a board built with the cassette interface, which is the board
  the page draws. AD now shows `FBBC D8` and `FC54 A9`, as the manual prints
  them, where the empty socket showed `FF`, and programs can call its routines.
  Cassette LOAD and SAVE behave exactly as before: the emulator still
  intercepts both entry points and uses `.amtape` files. On the real machine
  IC10 was part of the optional cassette interface; to present a board
  without it, run `amico.loadCassetteROM(new Uint8Array(512).fill(0xFF))` in
  the browser console.
- `AGENTS.md` now records how the four LEDs D4-D7 are wired, read from the
  schematic on page 28 of the supplement and checked against the cassette
  PROM: each is lit while Port B bit 7 and its own Port A bit are both high.
  The assignment of the LEDs to Port A bits 0-3 had been an inference. The
  monitor never sets that bit, so the LEDs are dark on an idle board, as the
  home page draws them. No behaviour changed.
- `AGENTS.md` has a Board Artwork section: how the board drawing in
  `index.html` is organised, what in it is measured, read or guessed, what
  the scripts depend on, and the rule that the photographs it was drawn from
  are private and their owners are never named. `NextSession.md` records the
  redraw and what is left unverified, and notes a way to check the page in a
  browser without the workarounds it described before.
- The two part drawings the board reuses, the resistor and the ceramic bead,
  have the ids `part-resistor` and `part-bead` instead of `res` and `bead`.
  An element's id becomes a property of the page's `window`, and `res` is too
  close to the documented console command `amico.res()`. No visible change.
- The whole board now carries the parts a real one does, each where a
  photograph of a surviving board has it. On the left: the 6502
  standing upright at the edge beside the 40-pad bus field, the four
  glue-logic chips along the top, the crystal can, the monitor and cassette
  PROMs with the orange and yellow stickers of that board, the two decode
  PROMs, and the 5 V regulator on its black finned heatsink over an aluminium
  plate, with the power tabs and the two electrolytic capacitors. In the
  middle: the four 2114 RAMs, the 8255 standing upright, the 10-pin expansion
  header, the 3-pin RECORD header with its IN, OUT and GND legends, the
  cassette interface chips, and the rows of resistors along the top edge. On
  the right: the display driver and decoder, the ladder of seven segment
  resistors, and above the displays the six digit transistors, each with its
  two resistors and its printed `TR`. The four LEDs are in their real place,
  in a row under the resistors at the top edge. The NOR/SS slide switch is
  the white and pale blue part the board has. All of it replaces an invented
  arrangement that included a transformer the board never had, a 6502 lying
  on its side, a 2716 EPROM and gold pins.
- The board itself is redrawn from a photograph of a real one. It is the deep,
  slightly blue green of the real solder mask instead of a bright grass green,
  and it has the real proportions, 300 x 100 mm, where it was a little too
  tall. The copper under the mask follows the runs visible on the real board:
  the bus off the processor, the comb between the memory chips, the fan from
  the 8255, the six lines up to the display transistors and the lines into the
  keys, with their vias. The six mounting holes are where the board has them,
  the four corners and the middle of each long edge, in place of five plated
  ones.
- The board's printed legends are now the mustard yellow of a real board's
  silkscreen instead of white, and the maker's mark is the real one: the boxed
  monogram, `A.S.EL` and `AMICO 2000` running up the right-hand edge and
  reading from the bottom, with `1 79` further along and a bar of ink in the
  corner. It had read `A.S.E.L.` from the top down. `NOR` and `SS` and the
  printed box around the slide switch sit where the board has them. Four
  legends that the board never carried are gone: BUS, J1 EXP, MONITOR ROM and
  7805.
- The board now carries the four LEDs the real one has, D4 to D7, drawn as
  5 mm red LEDs with their designators beneath, in place of five invented
  ones labelled PWR, RUN, IRQ, NMI and RW. They belong to the cassette
  interface and stay dark, because the emulator's file-backed cassette never
  runs the routines that light them. Whether the processor is running, which
  the invented RUN LED used to show, is now a small lamp beside the registers
  under Processor state; it still follows the Run/Stop button and a console
  `amico.start()` or `amico.stop()`. It also turns amber and reads "halted"
  when the processor meets an opcode the emulator does not implement, where
  the RUN LED went on showing a running machine; RES or a cold reset clears
  it. The decorative power LED is gone.
- Lit display segments are now the deep red of the real displays instead of
  an orange-red, and they bloom: a lit segment swells past its window, the
  hairlines between segments close, and a faint red halo lies on the package
  around the digit, as in a photograph of a powered board. The indicator LEDs
  take the same red.
- The display is now drawn as the board has it: six separate display packages,
  four for the address and two for the data with a gap between the groups,
  hard against the top right corner. The digits lean by the 10 degrees of
  the part's data sheet, and an unlit segment stays faintly visible in dusty
  red, so a blank digit shows a ghost 8 as the real parts do. Each package
  shows its two decimal points, which the board never lights. The colon and
  the ADDRESS and DATA captions are gone; the board has neither. A steady display no longer touches the page at all: the
  renderer redraws only the segments that change.
- The on-screen keys now look like the caps on a real board. The legends are
  printed in white on the caps, where earlier they sat beneath blank caps; the
  caps are square and sculpted, in the red and blue sampled from a photograph
  of a surviving board; and the hex keys and function keys share one tight
  switch pitch with their bottom rows in line. A pressed key darkens whether
  it was pressed with the mouse, a finger or the computer keyboard. The keys
  themselves, their `data-key` values and the keyboard handling are unchanged.
- The README and two `main.js` comments now call the loader button by its
  on-screen name, **Load ROM or tape**, instead of "Load ROM/Tape" and
  "Load ROM".
- `main.js` keeps one key-to-button table for the on-screen key animation
  instead of identical copies in `highlightButton()` and
  `unhighlightButton()`, so press and release cannot drift apart. No visible
  change.
- Cross-referenced the two memory initializations in comments: `CPU6502`
  fills all 64KB with `$FF`, and `Amico2000.reset()` then clears the board's
  2KB of RAM to `$00` for the monitor; each comment now points at the other.
  The same block in `reset()` had the RAM vectors swapped: `$03FC` is the NMI
  vector (`$FFFA` -> `$FE1C`: `JMP ($03FC)`) and `$03FE` the IRQ/BRK vector, not
  the reverse. Comments only; behavior is unchanged.
- `main.js` now has a single startup sequence: `window.amico` is published as
  soon as the emulator is created, instead of being set to `null` and filled
  in by a second `DOMContentLoaded` handler. The console commands behave as
  before.
- Clarified that GitHub Pages runs a managed Jekyll build; the footer's
  committed date still needs to be maintained because that build does not
  generate the stamp.

### Removed
- Removed `original-documentation.html`, a bare page of Internet Archive links
  that nothing linked to. The links, each with a note on what it is, are now
  under History in `README.md`.
- Removed the keyboard-discovery scaffolding: `keyboard-test.html`,
  `keyboard-debug.html`, `keyboard-matrix-test.js` and
  `KEYBOARD_TESTING_GUIDE.md`. They found matrix positions by trial and error,
  the method that produced the wrong keypad map, and the key positions are now
  derived from the monitor ROM and checked by `tests/keyboard-matrix.test.js`.
  The two pages were also published on GitHub Pages and wrote typed input
  into the page as HTML (a self-XSS, harmless to other visitors), and could
  not take the site's Content Security Policy because their scripts are
  inline. They remain in git history.

### Fixed
- The two tables of the transcribed listings name every listing: the
  listings' README lacked Il gioco del 21 and Il labirinto, and the
  catalog's Duesette and Caccia al numero, each added with its section
  but not its row.
- The displays show what a board's eye would see (#62). Each segment shows
  if it was lit for at least a hundredth of the last sixtieth of a second,
  one frame of the page, where before a digit kept the last pattern it was
  given for a tenth of a second. Four faults go with it:
  - the 21 and the maze of the supplement no longer show their digits a
    place out (`PPun?2` for `Pun?20`);
  - the Slot machine's blank reel no longer shows the tokens' 5;
  - a place of a sliding text turned to a space goes dark within a frame;
  - Filetto's blink, some 58 ms dark, and the monitor's blink while a key
    bounces, all six digits dark together for some 27 ms, are seen; the
    page draws that one at every press, for one frame. A digit lit a bar
    at a time shows all its bars.

  A digit selected while Port A is an input now shows all seven segments.
  The key columns' pull-ups hold the lines high, as the LEDs already had
  it. `getDisplay()` takes an optional shorter window, which the Slot
  machine's comparison with its original now uses a showing at a time.
  `tests/display-persistence.test.js` has a test for each claim, and the
  games' tests check the displays beside the bytes they read. Twenty
  defects planted one at a time were all caught.

  Three reviews on other models found the tests short in places, and
  they are made stronger: the threshold and the start of the frame are
  held to the cycle, a spell partly before the frame is looked at after
  the write that lets older spells go, a look at a shorter window is held
  to change nothing, what is kept of the past is held to a frame's worth
  at every millisecond, and the blink at a key press is held as the page
  draws it, at every press, and as a look from any moment sees it. The
  bounds on that blink and on Filetto's now fail with a window a fifth
  shorter or longer than a frame. The Slot machine's comparison with its
  original also compares the last pattern each digit was given, which
  keeps the order of the writes; a version that wrote each pattern before
  it chose the digit passed it before. Each of the 42 defects the reviews
  planted is now caught.
- An Amico `if` with an `else if`, whose every arm ends in a `stop`,
  left a label at the end of the listing with nothing after it, where
  nothing jumps; it is no longer written. The binary was not affected.
  Found by `tests/compiler-rows.test.js` on a generated program.
- A control word with bit 7 clear now sets or clears one line of Port C,
  as the 8255's data sheet has it (Figure 7, page 3-105); it was stored
  and did nothing. Neither ROM writes one, and no known program does; a
  program could click the loudspeaker with it. Found by a review on
  Claude Fable. `tests/pia-directions.test.js`.
- The 8255's Port B and Port C now take their directions from a mode word,
  as Port A did, and a reset leaves all three inputs, as the data sheet
  has it. Port B set to input lets its lines float, and the board's TTL
  reads them high: no digit is lit and no key row selected, where the
  emulator went on driving the digit last selected. PB5 and PB6 go only to
  REG IN's resistors, which pull them low, so the recorder hears its
  lowest level and the port reads `$9F`; a review on Claude Opus found
  that they had been taken high too. Neither ROM makes
  Port B an input; the supplement's Caccia al numero does, with the mode
  word `$92`, while it sounds a loudspeaker on Port C, and on the board
  its displays are dark then. Port C's lines that are outputs and high
  can be heard by a loudspeaker connected with `connectSpeaker()`.
  `tests/pia-directions.test.js`; four tests that drove Port B on a board
  just reset now give it the monitor's mode word first.
- The home page's date in `sitemap.xml` is 2026-12-08, for the fix that
  day that lights a digit selected with Port B bit 0 low, which changes
  what the board on the page shows. Found by the automated review of
  pull request 61; `AGENTS.md` now names `amico2000.js` in the rule.
- The Slot machine, the Amico version, kept the original's time only near
  25 tokens: it worked out the tokens' digits at every showing, and a
  showing at 99 tokens was 5.5% slow, at 5 tokens 2% fast. It now draws
  them only when they change, as the original does, and a showing is
  within 0.4% of the original's at every step of a play and any count of
  tokens. It also left 0 at `$07` after a play that won nothing, where
  the original leaves the byte alone. 496 bytes. Both found by the
  review, with three gaps in its tests: a key held through a play, plays
  from tokens whose bit 3 a play changes, and the time away from 25
  tokens.
- Asteroids, the Amico version, set the count to its first row at every
  start, where the original sets it never: on the emulator only a first
  flight after power-on was alike, and a second one waited nine seconds
  for its first row, where the original waits 1.66. It now leaves `$E9`
  as it finds it, and is two bytes shorter. Found by the review; a test
  flies both programs twice in a sitting and from five counts left in
  memory.
- A key row is chosen by Port B's bits 1 to 4, as the board's 74LS145 has
  it, whatever bit 0 is. The emulator heard a key only with Port B at
  exactly 1, 3 or 5, the values the monitor uses, so a program that scans
  the keys itself with bit 0 low was deaf, and a digit's select, `$11` or
  `$13`, read a key row. The twin of the display fix below, found by the
  review of Asteroidi and Slot machine; nothing in either ROM or in the
  tests had shown it. `tests/keyboard-matrix.test.js` tries every value.
- The emulator lights a digit that a program selects with Port B bit 0
  low. It took a Port B value with that bit low for a scan of the keys and
  left the displays dark, but on the board the bit is only the cassette
  latch's clear, and the 74LS145 picks a digit from PB1-PB4 alone
  (supplement, page 28). The monitor's own scan sets the bit, so nothing
  showed it, until the supplement's Slot machine (page 111), which drives
  its digits with `$0A` to `$12`: on the emulator its reels and tokens
  were dark. `tests/display-persistence.test.js` holds both, and that the
  key rows and the monitor's resting `$07` light nothing.
- In the coloured text box, a list of words longer than its room could
  not be scrolled: Ctrl+Space on an empty program offers 19 words, and
  in a window of ordinary height the last few could be chosen with the
  arrow keys but not seen, and the list went back to its top under the
  wheel. Each time the list scrolled the box placed it again, measuring
  it at its whole height, which put it back at its top; it now keeps
  where it was scrolled to. Found by Claude Fable.
- A text with a great deal to colour, such as a file of something else
  opened by mistake, made every key in the coloured text box wait: three
  and a half seconds or more for a line of 25,000 numbers and signs. A
  text with more than 3,000 coloured pieces, or longer than 64 KB, is
  now shown uncoloured, and a key takes as long as in a plain text box.
  Every example has under 120, and a program that fits on the board
  about a thousand at most. Found by Codex.
- In the coloured text box, Tab over a selection of blank lines, which
  has nothing to indent, turned a selection made backwards into one made
  forwards, so that Shift and an arrow then grew it from the wrong end.
  An edit that would change nothing is now left alone. Found by Codex.
- A rule of the page marked `!important` could move the coloured text
  box's own text box away from the colours drawn over it, or make its
  hidden text show, and nothing noticed. What holds it in place and
  hides its text is now itself `!important`, which no rule of the page
  can beat. Found by Codex.
- Should a browser throw while the coloured text box is made or drawn,
  the program could be left in invisible ink: the text box's own text is
  transparent, and the coloured copy over it was left half made or out
  of date. The page now gets the plain text box back, as it does when
  the two would not agree, and a browser whose highlights cannot be set
  up gets the colours another way. Found by Codex, by making Chrome
  throw on purpose; no browser is known to.
- Ctrl+Space in the coloured text box, with the page scrolled away from
  the caret, threw an exception in the console. The list rightly stays
  closed there, and now nothing is thrown. Found by Codex.
- In the coloured text box, undo after opening a file saved with Windows
  line ends (CR LF), or old Mac ones (CR), mixed the program it replaced
  with the file's, and the page kept the mixture. The box now gives the
  browser the text with LF, which is all a text box holds, and one undo
  brings back the program before the file. Found by Codex.
- In the coloured text box, a program loaded from the menu of examples or
  from a file could not be undone, where the plain box lets one undo
  bring back what it replaced. It now goes in through the browser's
  editing, as the plain box's does.
- In the coloured text box, Shift+Tab on a line with no margin to take
  away left the box backwards, where Tab never leaves it forwards. It now
  does nothing there; Escape then Shift+Tab still leaves.
- Two edges of the leader the Amico page makes, and one of its completion,
  found by a review on Codex: at a sample rate above 44.1 kHz the
  longest leader allowed made a file larger than the page reads, and the
  limit is now the same size of file at any rate; a length too short to
  count, such as 1e-17 seconds, made a file of no sound, and now makes
  one pulse; and completion took a second to find the word before the
  cursor after a name of 40,000 letters, and now takes none.
- The Italian of the page where Amico is written, read against the manual
  by a review on Claude Fable: "Listing", the manual's word, for the
  listing; the instructions "del 6502"; the keys as the manual writes them,
  `AD 0200 RUN`, and the key "Incremento"; the steps for loading by sound
  say that the displays go dark and what D4 and D7 mean, in both
  languages; the alerts for a refused link say "contiene", and give a
  block's ends as "le locazioni da ... a ..."; two of the compiler's
  messages no longer leave a one-letter name standing alone; "della ASEL",
  on the page and in the Italian guide. A few English sentences beside
  them say more exactly what they meant.
- Four things on the page where Amico is written, found by a review on
  Codex: a problem's button could scroll the text box away from the line
  it went to, when lines before it ended in U+2028 or U+2029, which the
  compiler counts as line ends and a text box does not; a file the page
  had saved could be refused when opened again, past 64 KB, and the limit
  is now 1 MB; a long message, a word with no space in it, widened the
  page on a phone; and the Tavola showed the compiler's English note
  beside a table made from a text, `"CIAO" on the displays`, on the
  Italian page, now `"CIAO" sui display`.
- A program sent from the page where Amico is written could clear the
  emulator it was sent to. The link named `index.html`; an emulator opened
  at the site's bare address, or at `index.html?lang=it`, is another page
  to the browser, which loaded it afresh, its memory cleared, where it
  should have changed only the fragment. When the emulator is the window
  that opened the Amico page, the link now keeps the emulator's own
  address. Also: a download or the link used in the moment between a
  change and its compilation acted on the program as it was before the
  change, and a reload in that moment lost the change. The page now
  compiles first, and keeps the text at every change. Found by a review
  on Codex.
- Sentences of the documents that a review on a second model found
  untrue or loose: entries of this changelog that still spoke of the page
  for Amico as to come, and one that said nothing linked to it; item 15
  of `docs/open-work.md` gave a width the page was not checked at and
  counted the Amico page among those with the typographic apostrophe
  before it had it, and it now lists that a program sent from a page
  opened by a guide goes to a second emulator; `AGENTS.md` says that the
  editor's language file is not used by the plain text box, and that one
  internal message of the compiler has no Italian.
- The English of the page where Amico is written had ten apostrophes
  straight, where the home page has the typographic one; its Italian
  already had it. `tests/amico-page.test.js` now holds the English to it
  too. Found by a review of the documents on a second model.
- A sentence of Amico's README that points to its section The ROM and the
  memory budget had lost its shape and read as a broken sentence.
- Amico refuses a table index named after a constant, a table or a memory
  name. The index hid the other without a word: with `const k = 2`, the
  table `[k in 0..3] = k` held 0, 1, 2, 3 and not four 2s, and an index
  could even have the name of the table being declared. The compiler now
  says the name is already a constant, a table or a memory name, as it
  does for a declaration that takes one. Two tables may still each call
  their index `n`.
- `AGENTS.md` and a comment in `tape-audio.js` gave the extra time the SAVE
  routine leaves between two bytes of a leader as 28 cycles. Measured on
  the routine in the emulator it is 24: 3033 cycles from a byte's last cell
  to the next byte's first, against 3009 between cells inside a byte. The
  56 given for the header and the text is right. No code depended on the
  number: the codec has one gap for every byte, 56, which makes its leader
  0.13% slow, far inside what LOAD accepts.
- Three of the things Amico's compiler says were not true, or not whole. A
  name that cannot be one was called an "Invalid byte variable" whatever it
  was to name, a constant or a table too, and was not told why; it is now
  told the rule: "Max cannot be a name: a name starts with a lowercase
  letter and may contain lowercase letters, digits and underscores". A
  name of the language's own, declared by a program, was said to be
  "declared twice", as `const keypad.run = 5` was, by a program that had
  declared it once; it is now told the same rule, since no name of a
  program's own has a dot. And an index left empty on the left of an `=`,
  `r[] = 1`, got a sentence that ended at "got" with nothing after it; it
  now gets what a row named with no brackets gets, "r is a row of bytes:
  say which one, as r[0]". No program that compiled is changed.
- Amico: a store into a row by a variable index that went past the row's
  end into the 8255 left the compiler taking Port A to be an input, so the
  next key read entered the monitor's key routine with Port A an output,
  which on the board drives the key lines. `byte r[4] at $fcfc`, `i = 7`
  and `r[i] = $89` writes a mode word to `$FD03`. The README says that an
  unchecked index reaches whatever byte it addresses and that any store
  into `$FD00-$FDFF` makes the next key read set Port A again; the compiler
  kept only the row's length. It now counts the 256 bytes such a store can
  reach. No example changes by a byte. Found by Codex in its review of pull
  request 58.
- Amico's README gave two costs that hold only while a branch is short: a
  `for` as twelve bytes and `>` or `<=` against a name as two bytes more
  than the other comparisons. Over statements too long for a branch to
  cross, the branch takes five bytes for two, so a long `for` adds fifteen
  and a `>` five more. A program of 496 bytes in a `for` was refused as 511
  where the README promised 508. The README now says what a branch reaches
  and what the long form costs, and tests hold it to the numbers. Found by
  Codex in the review of the series.
- Amico: a line of source ends at either of Unicode's two separators,
  U+2028 and U+2029, as it does at LF, CR LF and CR. They are spaces to the
  compiler's reading of a line as pieces, so `display.data = 1+`, a
  separator and `2`, which an editor shows as two lines, was compiled as one
  sum. Before the series it was refused, for another reason. Found by Codex
  in the review of the series.
- Amico: a line such as `byte()` or `if()`, a word of the language with a
  bracket hard against it, is an unknown statement again. Since the compiler
  began reading a line as pieces, earlier in the same unpushed series, such
  a line after the first statement was told to move above it, and after a
  `stop` that it could not be reached; neither would have mended it. Found
  by Codex in the review of the series.
- Fixed the README and two of `amicoc`'s messages listing what may stand as
  an operand, or on the right of a comparison, as "literals, variables or
  display fields". A constant and a named location may too, and the
  README's own sum uses one. The messages now say "a value".
- Fixed `r [0]`, with a space before the index, being taken as a row's
  byte on the left of `=` and refused on the right of one, and refused for
  a table. It is taken in both places now.
- Fixed a key read made with Port A an output. After `display.scan()` the
  compiler knows Port A is an input and does not set it again before a key
  read; a program that then wrote a mode word to the 8255 through a named
  location or a row turned the port round without the compiler noticing.
  A store anywhere in `$FD00-$FDFF` now makes the next key read set the
  direction again. The emulator reads keys either way, so only the
  direction showed it. Found by a review of the new code before it was
  pushed.
- Fixed sums going decimal after `call`. A routine that sets decimal mode
  and returns leaves it set, and the program's `CLD` is only at its start:
  after such a call `9 + 1` was `$10`, and the key routine gave F and no
  key the same code. A `CLD` now follows every `call`. Found by a review of
  the new code before it was pushed.
- Fixed four of `amicoc`'s messages about tables and constants, found by a
  review of the constants. A third dot in a table's range, `0... 3`, was
  "A table's index starts at 0, not at 0.": a term of the declaration could
  end in a dot, and now a dot needs something on both sides. A constant
  and a table of one name said the name was "not a variable"; they say
  which of the two already has it. A table's last index that is neither a
  number nor a constant is shown, and the message, like the one for an
  operand, now allows for constants.
- Fixed a named constant costing two bytes more than the number it stands
  for. The compiler skips a load when the accumulator already holds the
  value, and knew what it held by how the value had been written, so
  `keypad.none` followed by `21`, or `$15` followed by `21`, was loaded
  twice. A literal is now known by its value. Two bytes had decided
  whether a full program fitted: one that compiled at 507 bytes with `21`
  was refused at 509 with `keypad.none`. Found by a review of the
  constants, the day they were written.
- Fixed three of `amicoc`'s messages that a review of the fixes above found
  still pointing the wrong way. `if 0 ==`, with nothing on the right, was
  told which operators exist; `if 0 =< 1+1` was told its right side was
  too much, when its operator is wrong. `x == 1` and `if.scan()` after a
  `stop` were unreachable statements, and are no statements at all. And
  `if = 1` and `const = 1` were read as a comparison and a declaration
  gone wrong, where `byte = 1` was already told that `byte` is a word of
  the language.
- Fixed `amicoc` reporting a file with no statement in it at a line past
  the file's end: a one-line file holding only a comment was wrong at
  "Line 2". It is now refused as a whole, "The program has no statement
  to run", as a program that is too long is. Found by the check of the
  compiler.
- Fixed two things `amicoc` refused that it should take. `keypad.read ()`
  and `display.scan ()`, with a space before the brackets or inside them,
  were refused, where spaces are free round an operator. And a table's
  first index had to be the character `0`: `$0` and `00`, which are the
  same byte, were refused with the general message for a table. A table
  that starts anywhere else is now told "A table's index starts at 0".
  Found by the check of the compiler.
- Fixed `amicoc` calling a misspelt line unreachable when it followed a
  `stop` or a loop: `ennd` after `stop` was "Unreachable statement". A line
  that is no statement is now "Unknown statement" wherever it stands.
  Found by the check of the compiler.
- Fixed three of `amicoc`'s messages that named the wrong mistake. A
  comparison with an operation on its right, `if a == b + 1`, was told
  which operators exist; it is now told that the right side is a single
  value and the operation goes on the left. A word of the language used as
  a name, such as `byte` or `in`, and a table declared twice were both
  "Invalid byte variable"; each now says what it is. The README gives the
  rule for a comparison's two sides and lists the eleven words. Found by
  the check of the compiler.
- Fixed `amicoc` reading a source file with CR-only line endings, as old
  Macs wrote them, as a single line. With a `#` comment in it, every
  statement after the comment was dropped and the compile succeeded;
  without one the error quoted the whole file. A line now ends at LF, at
  CR LF or at a CR alone. Found by the check of the compiler.
- Fixed a compiled program of exactly 257 bytes that the board's own LOAD
  routine could not load. The cassette PROM loses the last byte of a block
  one byte longer than a whole number of pages, so the program's closing
  `JMP $FE22` arrived as `JMP $0022`; the cassette's Instant setting hid
  it. `amicoc` now ends such an image with one byte of filler, and says so
  in the listing. Found by the check of the compiler (`NextSession.md`,
  item 13).
- The site no longer publishes the repository's documents as web pages. A
  check of the live site for search engines found that GitHub Pages was
  running Jekyll over the repository and serving every Markdown document as
  a page of its own, each with a title such as "AGENTS.md | amico2000" and a
  canonical address: 22 pages, among them the guidance for agents, the
  session handover, the engineering logs and the text of the 1980
  supplement, beside the three pages the site means to have. An empty
  `.nojekyll` at the root turns the Jekyll build off. The home page and the
  guides were never touched by it and are served as before; the documents
  stay readable on GitHub and as plain files. `robots.txt` said the rest of
  the repository "is not served as pages", which is now true.
  `tests/site-files.test.js` holds `.nojekyll`, Google's verification file,
  the sitemap's addresses and the guides' `hreflang` pairs.
- `sitemap.xml` gave 2026-11-22 as the last change to all three pages; the
  tablet layout changed the guides and the home page on 2026-11-23, and
  their `lastmod` now says so. The file was checked against the
  sitemaps.org schema and each address answers on the live site.
- `robots.txt` no longer implies that search engines find the sitemap
  through it. They read `robots.txt` only at the root of a host, and the
  site is served from `/amico2000/` on `ascasso.github.io`, so its Sitemap
  line is never read. A comment in the file says so; the sitemap is given
  to Google in Search Console.
- Corrected how long the page says a LOAD takes with **Cassette: Real
  time**, in English and in Italian. The tooltip of **Real time** promised
  "thirteen seconds or more" and both guides "about thirteen seconds for a
  short program", for LOAD and SAVE alike. Thirteen is a SAVE. A LOAD of the
  first program on the tape is done in about seven, because the routine
  returns to the monitor once the program has been read and does not wait
  for the leader that closes it, as the manual says: "Quando la lettura del
  testo è finita sul display appare 0000 01". The tooltip, the two guides
  and the README now give both figures, and `tests/tape-recorder.test.js`
  holds the guides to what the routines take: about 12.5 s for a SAVE and
  6.8 s for a LOAD, each plus a second for every 41 bytes.
- Fixed the message shown after a sound recording is read, which told its
  reader how to LOAD a program in a way that put it at the wrong address, in
  English and in Italian alike. It said to put the program's number in
  `$0000` and run from `$FC54`. The LOAD routine loads at the address in
  `$0001/$0002` unless `$0002` holds `FF`, and after a cold reset both are
  zero, so a program recorded at `$0200` went to `$0000`, on top of the
  number just keyed. The message now says to put `FF` in `$0002` as well,
  which loads the program where it was recorded, as the manual has it and as
  the guide already said. Found by a second agent's review of the Italian.
  `tests/languages.test.js` now follows the message's own keys on a board
  just switched on.
- Corrected three passages of the Italian that said something the English
  beside them does not, found by the same review:
  - The tooltip of **Tempo reale** promised "i quattro LED accesi", all four
    lit. They are never lit together: two at a time, as the guide describes.
    It now says that the LEDs show the phase.
  - The Italian guide said a ROM file shorter than 512 bytes is "scritto in
    parte", written in part, as if some of the file were dropped. Every byte
    of it is copied; it is the ROM that is only partly replaced, and the
    guide now says that.
  - A WAV file without its data was said to "contain no sound", which reads
    as a silent recording. A silent recording is read like any other. The
    message now says the file has no audio data.
- Reworded Italian that was correct in what it meant but did not read as
  Italian, most of it English carried across word for word. Three passages
  are the review's and four turned up when the rest was read again for the
  same faults:
  - The tooltips of the LEDs D4-D7 joined "si accende durante..." to "oppure
    da un vostro programma", which Italian grammar does not allow. Each now
    ends "può accenderlo anche un vostro programma".
  - In the guide, "Guardatevi intorno" for "Look around" is now the manual's
    own way of saying it, "A questo punto potete esaminare il contenuto di
    qualsiasi registro o locazione di memoria"; and "Comprendete il
    ticchettio", which reads first as "understand the ticking", is
    "Conservate il ticchettio".
  - Also in the guide: "RES vi rimedia" and "reintroducetevi", where "vi"
    can be read as "you"; and two sentences that had the reader "start an
    address" with RUN.
- The Italian now calls the NOR/SS switch "interruttore", the manual's word
  for it, on the home page, in its tooltip and in the guide. It said
  "commutatore", which is a fair name for a two-way slide switch but appears
  nowhere in the manual: the parts list has "SS, interruttore unipolare",
  the assembly instructions "l'interruttore SS", and the chapter on single
  step "l'interruttore del single step". Likewise a program on the home page
  "gira in un loop", as the manual and the guide say, and is no longer
  "chiuso in un ciclo". The table of the Italian's words in `AGENTS.md` has
  both.
- Corrected what the page and the documentation said about the LEDs D4-D7:
  that they light only with **Cassette: Real time**. They light for any
  program that drives them, at either setting. What is true is that the
  monitor and the instant cassette never do. The LEDs' tooltips, the README,
  `AGENTS.md` and `NextSession.md` now say so.
- Fixed the sound decoder returning nothing from a recording in which one
  program's length was damaged (review of PR #47). A block is as long as its
  own byte count says, and a spoiled count can claim thousands of bytes the
  block does not have. The decoder read on through the programs that
  followed, found the recording short, and then carried on searching from
  where that had left it, which was the end. It now looks again from just
  past the damaged block's start byte, as it already did after a checksum
  mismatch, so the programs after the damage are still read.
- Fixed the displays staying lit when nothing was refreshing them (#20). The
  board has no display latch: a digit is alight only while it is driven, and
  the monitor keeps all six visible by scanning them every few milliseconds.
  The emulator kept the last pattern each digit was ever given, so under a
  program that does not scan the displays, or during the cassette routines,
  the page showed a frozen readout where the real board is dark. A digit is
  now shown only if it was driven within the last tenth of a second of
  processor time, or is being driven at that moment. With the monitor
  running nothing looks different. Pausing with **Stop** still freezes the
  picture, since the processor's clock stops with it.
- Fixed the keypad map, which sent the wrong codes to the monitor for `0`, AD,
  RUN and REG. Typing `0` reset the address instead of entering a zero; AD ran
  the program at the displayed address; RUN and HLT acted as DA; and REG ran
  code. Each matrix position is now derived from the monitor's own GETKEY
  routine (`$FF57`), which decodes code = 7 x row + (6 - bit), so all 21
  positions hold distinct keys and the keypad sequences in the manual and the
  user guide work: entering bytes with AD/DA/+, AD then RUN, and REG then RUN.
  The guide's warning that the keypad might not work is removed. REG is
  described as what the ROM and manual say it is, recalling the saved program
  counter at `$00F6/$00F7`, rather than "show registers". HLT is not part of
  the matrix (on the board it raises a CPU interrupt, line undocumented), so it
  is no longer mapped to `P`, where it typed DA; it is documented as not
  emulated. Covered by `tests/keyboard-matrix.test.js`, which checks every key
  against the ROM decode and drives the keypad workflows end to end.
- Fixed the keyboard scan throwing `ReferenceError: window is not defined`
  outside a browser whenever it found a pressed key. `_scanKeyboard()` read
  `window.debugKeyboard` directly instead of through the existing
  `_keyboardDebug()` guard, so keypad behavior could not be tested in Node.
  The browser was unaffected. Covered by `tests/keyboard-matrix.test.js`.
- Fixed the bench Run/Stop label and RUN LED falling out of step when the
  machine was started or stopped from the browser console, as the user guide's
  own examples do. `main.js` kept a separate copy of the run state that only
  the bench button updated, so after a console `amico.stop()` the label still
  read Stop and the Step button refused to step a paused machine. The machine
  now reports run-state changes through `Amico2000.onRunStateChange`, the bench
  controls read `amico.running`, and the guide no longer warns about the
  mismatch. Covered by `tests/run-state.test.js`.
- Fixed cassette SAVE of the whole `$0000-$FFFF` range reporting success while
  exporting a tape that could never be loaded back. The `.amtape` header holds
  the byte count in 16 bits, so 65,536 bytes was recorded as 0 and `loadTape()`
  rejected the image. SAVE now refuses that range with the routine's `$0000 =
  $FF` error status, as it does for an end address before the start; every
  smaller range, up to 65,535 bytes, saves and loads as before. The user guide
  lists both failure cases. Covered by `tests/cassette-tape-length.test.js`.
- Fixed the cassette PROM (IC10) being installed with its two halves the wrong
  way round (#35). A PROM image is in chip order, and a 512-byte PROM is
  addressed by A0-A8 alone. The IC10 socket at `$FB00-$FCFF` starts on an odd
  page, so the first 256 bytes of the image belong at `$FC00` and the last 256
  at `$FB00`. The loader copied the image in file order from `$FB00` instead,
  which left both documented entry points, `$FBBC` and `$FC54`, in the middle
  of instructions: a fitted cassette ROM could not run, and REG showed the
  wrong byte at each address. `loadCassetteROM()` and a `prom.ic10` file chosen
  with **Load ROM or tape** now place the image by the chip's address pins, so
  REG shows `FBBC D8` and `FC54 A9` as the manual prints them. The embedded
  `CASSETTE_ROM` bytes are unchanged. They were never at fault: they are
  byte-identical to the dump ComputerHistory.it publishes. File-backed cassette
  LOAD and SAVE are unaffected, because the traps act before any ROM byte
  executes, and the PROM is still not fitted by default. Covered by
  `tests/cassette-rom-mapping.test.js`.
- Fixed the four PROM image links in `docs/computerhistory-amico2000.md`. They
  pointed at a Wayback Machine snapshot that never held the files, and
  returned 404. The files were captured from the live site on 2026-11-21, and
  the links now point at those captures, with each file's size and SHA-256
  recorded beside them.
- Fixed an uncaught console error when releasing the `"` key. The on-screen
  key highlight built its CSS selector from the raw key name, so a double quote
  produced an invalid selector; the name is now escaped with `CSS.escape()`. The emulator itself was unaffected, because the key had
  already been released in the machine before the error was thrown.
- Fixed the user guide's console example so memory is inspected in a separate
  command after execution. Pasting the original block could report the old
  byte before the first animation frame ran (PR #39).

### Security
- Added a Content Security Policy to `index.html` and `guide.html` as a
  `<meta>` tag, since GitHub Pages cannot send response headers. Scripts may
  load only from the site's own files; plugins, form submissions and `<base>`
  changes are refused; inline styles stay allowed for the board layout. A security
  review found no injection bug for it to stop; it is there so a future one
  could not run code. The emulator runs unchanged from a web server and from
  a file opened directly.
- The ROM and tape loader now refuses a file over 128KB before reading it.
  Every loader already rejected such a file, but only after reading all of it
  into memory, so a very large file picked by mistake could stall the tab.
  128KB is twice the 6502's address space, so no file a loader would accept is
  turned away.

## [1.1.0] - 2026-09-29

This section was written when 2.0.0 was released, from the changelog as it
stood at the `release-v1.1.0` tag, because 1.1.0 was published without one.

### Added
- Added a visually checked text transcription of the May 1979 clock program,
  including its hex bytes, assembly, loading steps, use, and a note on the
  printed calibration-address discrepancy.
- Added the May 1979 Sperimentare AMICO 2000 article scan under `docs/` so
  its clock program and operating instructions have a stable, reviewable source.
- Added `tests/cpu6502-cycles.test.js`, the timing contract from #5 (#17). It
  checks all 151 documented opcodes against a reference table of NMOS base
  cycles and asserts the instruction table holds that set and nothing more, so
  a typo or an accidentally added undocumented opcode fails the run. Dynamic
  penalties are then measured through `step()` rather than read off the table:
  indexed reads pay one extra cycle only when the page changes; stores and
  read-modify-write never pay it, because their extra address cycle is already
  in the base cost; branches cost 2, 3 or 4 by outcome, with the page test
  taken against the address after the operand. A sweep over all eight
  addressing modes confirms decimal `ADC`/`SBC` costs exactly what binary does,
  since the extra decimal cycle is 65C02 behaviour and the AMICO 2000 is NMOS.
- Added `tests/cpu6502-decimal-flags.test.js`, which checks decimal-mode
  `ADC`/`SBC` against an independent restatement of the documented NMOS
  algorithm (#4, #22, #17). It sweeps all 20,000 valid-BCD operand pairs with
  both carry inputs per instruction — 40,000 comparisons of result, `N`, `V`,
  `Z` and `C`, in about 3ms — and the core agrees on every one. Because the
  emulator reaches those answers by a visibly different route, agreement is a
  real cross-check rather than a restatement of the implementation. Named
  vectors then pin the specific regressions #4 and #22 fixed: `N`/`V` taken
  from before the high-nibble correction, `Z` taken from the binary sum rather
  than the wrapped BCD accumulator, and `N` taken from the binary difference
  rather than the adjusted result. A final check marks the boundary: invalid
  BCD operands diverge from real silicon here, and that is asserted explicitly
  so it cannot be mistaken for coverage.
- Added `tests/cpu6502-stack-frames.test.js`, nine checks that pin the physical
  layout of every 6502 stack frame (#3, #17). They assert the individual bytes
  in page one rather than only the round trip, because a core that pushes the
  two halves in the wrong order still returns to the right place — its own pull
  is wrong in the same way — and the defect only surfaces when a program reads
  the frame, as the AMICO monitor does when it displays the interrupted PC.
  Covered: `JSR` return-address order and `RTS` resumption, nested frames,
  `BRK` pushing the address past its padding byte with `B` set, `RTI` returning
  without the `RTS` increment, `IRQ` and `NMI` frames with `B` clear and the
  correct vector, `IRQ` masking, and a frame that wraps within page one.
- Added `docs/6502-conformance.md`, the reference for the conformance workflow
  (#18): the current result, the single-suite command and its relationship to
  `node --test tests/`, provenance, how a pass is decided and why it is
  trustworthy, how to diagnose a failure against the upstream listing, and an
  explicit table of what the suite does **not** cover — external interrupts,
  NMOS decimal flags, instruction timing, undocumented opcodes, and AMICO 2000
  hardware integration.
- Added `tests/conformance-runner.test.js`, 18 checks that the conformance
  runner itself reports correctly (#18). They drive it with small synthetic
  programs whose outcome is known by construction and assert that only a
  self-loop at the verified success address is ever a pass: a failure trap, an
  illegal-opcode halt, an exception, and a multi-instruction loop that exhausts
  the budget must all report as failures. Also covers rejection of a missing,
  truncated or corrupted fixture, the entry-without-reset behaviour, and the
  contents of the diagnostic report and instruction trace.
- Added `tests/helpers/6502-conformance.js` and
  `tests/cpu6502-functional.test.js`, which run the pinned Klaus Dormann 6502
  functional suite against the CPU core (#18). **The core passes**, reaching the
  suite's success trap at $3469 after 30,646,177 instructions and 96,241,367
  cycles in about 0.6s. The runner validates the fixture's checksum before
  executing it, enters at $0400 without vectoring through reset, treats only a
  self-loop at the verified success address as a pass, and bounds execution with
  an instruction budget independent of the CPU's own cycle counter. On failure it
  reports the address, opcode, registers, decoded status flags, instruction and
  cycle counts, and a trace of the last 16 instructions. Run it alone with
  `node --test tests/cpu6502-functional.test.js`.
- Added `tests/fixtures/6502-functional/`, the Klaus Dormann 6502 functional
  test suite pinned at upstream revision `7954e2d` (2020-01-05) as a vendored,
  offline fixture: the 64KB test image, its corresponding assembler source, the
  upstream GPL-3.0 license, and a `manifest.json` recording the revision,
  download URLs, SHA-256 checksums, load and trap addresses, assembly-time
  configuration, and coverage limits. The suite itself is not wired up yet;
  this commit only pins and documents the fixture (#18).
- Added `Amico2000.res()`, the board's RES key as a distinct operation from the
  power-on reset (#30). `reset()` keeps its existing cold-start behavior and
  now delegates the CPU/PIA/display half to `res()`.
- Added `tests/res-reset.test.js`, dependency-free regression coverage for
  issue #30: Escape, Backspace, the on-screen RES button and `res()` each break
  a tight loop and clear an illegal-opcode halt, RES preserves RAM while the
  power-on reset clears it, and no reset alias leaves a matrix key stuck or
  types AD or 5.
- Added `tests/rom-write-protection.test.js`, dependency-free regression
  coverage for issue #31: guest stores into either PROM region are ignored, the
  reset vector survives, the monitor still boots and runs afterwards, and RAM,
  the PIA, and the explicit ROM loaders all keep working.
- Added `tests/helpers/machine.js`, shared dependency-free test scaffolding so
  the monitor ROM image is scraped out of `main.js` in one place instead of
  once per test file.
- Added `tests/cassette-trap-stack.test.js`, a regression check for issue #24
  confirming the cassette ROM traps leave no stack residue: the monitor's
  reset entry at $FE22 reinitialises SP with `TXS`, so 300 consecutive
  `JSR $FC54` traps never drift the stack pointer.
- Added preservation notes for the archived ComputerHistory.it AMICO 2000
  reconstruction article under `docs/`.
- Added the December 1978 Sperimentare AMICO 2000 Archive.org source link to
  `original-documentation.html`.
- Added the MePC page 44 Archive.org source link to
  `original-documentation.html`.
- Added file-backed mock cassette tape support for issue #2, including IC10 ROM
  entry-point traps for SAVE ($FBBC) and LOAD ($FC54), `.amtape` import, and
  `debug.saveTape()` export.
- Added `AGENTS.md` to direct Codex and other agents to the existing
  repository guidance in `CLAUDE.md`.
- Added `.gitignore` entries for the local scanned manual PDF and generated
  manual-extraction artifacts in `docs/`.
- Added initial manual extraction process notes and a first-pass content catalog
  for the Sperimentare AMICO 2000 supplement.
- Added a Markdown extraction of the Sperimentare supplement text in the
  original Italian for local search and future verification work.
- Added an initial manual code-listing workspace with candidate transcriptions
  for short tutorial programs and the first Appendix 2 game from the
  Sperimentare supplement.
- Added candidate transcriptions for the two page 62 listings and marked the
  page 59 clear-range listing as verified from project-owner review.

### Changed
- Reconciled the guidance that recorded #17 as open and unsatisfied. `AGENTS.md`,
  `README.md`, `NextSession.md` and `docs/6502-conformance.md` now state that
  the per-fix harness is done and, more usefully, draw the line the two pieces
  of work fall on either side of: the conformance suite proves the instruction
  set, while the #17 checks cover what it structurally cannot see — cycles, and
  the layout of a stack frame in memory. The remaining CPU gaps are narrowed to
  external interrupt *delivery*, invalid BCD operands and undocumented opcodes,
  and the machine layer is named as the clearest gap overall.
- Reconciled guidance that predated the conformance suite (#18). `README.md`
  gains a Testing section and records that the CPU core passes the functional
  suite; `AGENTS.md` documents the command, rewrites Known Limitations #5, and
  narrows Pending Verification Work to what the suite genuinely settles;
  `NextSession.md` no longer defers the suite as future work. All three now
  state the same remaining gaps — external interrupts, NMOS decimal flags,
  instruction timing, undocumented opcodes, and the machine layer — so that a
  passing run is not read as broader assurance than it is.
- Tightened the `AGENTS.md` commit guidance to require small commits: one
  commit per unit of work, each standing on its own with its changelog and
  engineering-log entries alongside it, and Conventional Commits subject lines.
  The previous wording allowed "one or more focused logical commits", which did
  not rule out batching a whole session into a single commit.
- Recorded completed re-verification and closure of #30 and #31 on
  `develop` at `8f1fa3d`, matching the remote branch. Reviewed all four fix/docs
  commits, their engineering-log sections, and every issue acceptance criterion
  against the current code and tests; no additional implementation was needed.
  `node --test tests/` passed all 32 tests (16 for #30, 11 for #31, five existing
  regressions); individual syntax checks passed for `amico2000.js`, `main.js`,
  `cpu6502.js`, and `display.js`, and `git diff --check` passed. Git status
  showed only the pre-existing untracked `docs/.DS_Store`, left untouched.
  Chrome checks against a local Python server confirmed Escape, Backspace, and
  mouse RES recover a running loop, and Escape recovers an illegal-opcode halt;
  Backspace prevents browser navigation, reset aliases inject no matrix input,
  and Escape/Backspace/Arrow Up/Arrow Down/Enter depress and release the correct
  keycaps. Screenshot and computed-style checks confirmed the rendered 3px
  depression and its release. Keypad-entered `$AB` survived RES and Backspace,
  then **Cold reset** cleared it; the control label and both reset tooltips were
  checked. ROM write attempts preserved `$FE00 = $85`, `$FFFC = $22`, and the
  `$FE22` reset vector. Loading a 513-byte monitor file through the native picker
  produced the expected size-error alert without changing any monitor byte or
  `$0000`; a normal eight-byte `.bin` loaded at `$0000` and executed, storing
  `$42` at `$0300` and looping at `$0005` without halting. Both issues were
  closed with item-by-item evidence and browser results. Browser coverage was
  limited to Chrome on this machine; touch input and other browsers were not
  exercised. See [the complete verification record](docs/logs/2026-09-06.md#verification-and-closure-of-30-and-31).
- Renamed the bench **Reset** control to **Cold reset** and described both
  resets in the on-page help (#30). Two controls named "Reset" with different
  RAM behavior was the confusion the issue reported; the bench control is the
  emulator's power-on reset, the board's RES key is the reset line.
- Documented in `amico2000.js`, `AGENTS.md`, and `README.md` why the IC10
  cassette traps redirect to $FE22 without unwinding the JSR frame (issue #24).
  $FE22 is the monitor reset entry ($FFFC vector target) and its `TXS` restores
  SP to $FF, so no stack leak is possible; pulling the frame would instead
  corrupt the stack on the ROM's own `JMP $FC54` re-entry path. No behavioural
  change.
- Corrected the `AGENTS.md` testing instructions, which named only the single
  decimal-SBC test file; the committed checks now run with `node --test tests/`.
- Recorded the resolution of #24 and the newly filed #35 (`CASSETTE_ROM` is not
  a valid `prom.ic10` dump) in `NextSession.md`.
- Let the bottom "About this board" text use the full panel width and added
  a GitHub repository link alongside the page credits.
- Reworked the emulator front end in `index.html` so the interface recreates the
  appearance of the real ASEL board instead of presenting generic display and
  keypad panels. The layout, silkscreen legends, keycap colours, and component
  placement follow the board photographs archived on ComputerHistory.it.
- Renamed the on-screen `GO` and `PC` keys to `RUN` and `HLT` to match the
  legends silkscreened on the original board. The keyboard shortcuts and the
  underlying key matrix positions are unchanged, so only the labels differ.
- Replaced the glyph-prefixed run/stop button labels in `main.js` with plain
  text to match the reworked control panel.
- Updated the manual-extraction checklist to reference the active `AGENTS.md`
  guidance file instead of the removed `CLAUDE.md`.
- Clarified that all changes must be fully documented, logged, and committed
  in one or more focused logical commits.
- Reworked `AGENTS.md` into an agent-first repository contract with explicit
  source-of-truth, scope, verification, changelog, and external-state rules.
- Consolidated the repository guidance from `CLAUDE.md` into `AGENTS.md` so
  agents use a single active guidance file.
- Corrected the README project-structure diagram to match the repository's
  root-level JavaScript files and test directory.
- Renamed the original documentation mounting-instructions link label to
  "Istruzioni per il montaggio".
- Documented Sperimentare-derived cassette operation details, including IC10
  entry points, zero-page LOAD/SAVE parameters, tape record layout, approximate
  300 bit/s rate, and recorder wiring (#2).
- Documented that the 8255 PIA uses partial address decoding, with
  $FD00-$FDFF aliasing to the four PIA registers ($FD00-$FD03) (#1).
- Documented CPU cycle-counting behavior: base instruction cycles are added in
  `step()`, dynamic penalties are added by handlers, and NMOS 6502 decimal
  ADC/SBC does not incur a 65C02-style extra cycle (#5).
- Added a Codex first-pass project review to `archived/REVIEW.md` with architecture
  impressions, verification gaps, and concrete cleanup findings.
- Appended Codex freshness notes to `CLAUDE.md` so a future Claude pass can
  reconcile stale agent guidance without losing the original text.
- Expanded the pending cleanup guidance in `CLAUDE.md` with agreed findings
  from the Gemini and Opus review notes, including documentation drift,
  keyboard-matrix caveats, and CPU verification work.
- Moved the Gemini and Opus review notes into `archived/` so root-level
  documentation stays focused on active project guidance.
- Clarified that loading a raw `.bin` program at $0000 via the file loader
  preserves machine state and intentionally does not call `amico.reset()`,
  because `Amico2000.reset()` clears all 2KB of RAM ($0000-$07FF) and would
  erase the program just loaded. The other load paths (monitor ROM, cassette
  ROM, 512-byte fallback) write to ROM regions unaffected by reset, so they
  continue to reset after loading. This documents the asymmetry introduced
  in #21 and resolves #25.

### Fixed
- Corrected the clock transcription and reset documentation's calibration
  guidance: the May 1979 article prints `$0312`, which is an opcode, while
  `$030E` is the adjustment byte that matches its stated speed direction.
- Added `.gitattributes`, exempting the vendored
  `tests/fixtures/6502-functional/6502_functional_test.a65` from `git diff
  --check`'s whitespace checks. The file is pinned byte-for-byte identical to
  upstream and verified against its git blob SHA-1 (see the fixture README);
  its trailing whitespace and missing final newline are upstream's formatting,
  not a defect to "fix" by editing vendored bytes. `git diff --check
  master...develop` now passes cleanly; previously it reported 565 whitespace
  errors in that one file, which had gone unnoticed because `git diff --check`
  with no range only inspects uncommitted changes, not historical commits.

- Fixed RES not resetting a running or halted CPU (#30). Escape, Backspace and
  the on-screen RES button only set a bit in the scanned key matrix, so they
  could not reach a program that never reads the keyboard, nor a CPU stopped on
  an illegal opcode. All three now drive the processor's reset line, as RES
  does on the real board, and vector through $FFFC to the monitor.
- Fixed Escape typing AD and Backspace typing 5 (#30). Both aliases sat at
  matrix positions shared with other keys; RES is no longer a matrix key at
  all, and a reset also clears any key being held.
- Fixed the on-screen key highlight for named keys, which indexed a lowercase
  lookup table with a cased key name, so pressing Escape, Arrow Up, Arrow Down
  or Enter never animated the matching cap (#30).
- Fixed `Amico2000.keyDown()` throwing a `ReferenceError` outside a browser by
  guarding its bare `window.debugKeyboard` reference, which had made the
  keyboard path untestable from Node (#30). The unconditional key-press logging
  it sits next to is now gated behind the same flag, as the rest of the file
  already does.
- Fixed `loadProgram()` accepting a load address outside the 6502's 16-bit
  address space, which defeated its own PROM check (#31). `CPU6502.loadBinary()`
  masks every write with `& 0xFFFF`, so `loadProgram(data, 0x1FE00)` and
  `loadProgram(data, -0x200)` both landed on `$FE00` and overwrote the monitor
  while the unmasked address overlapped no region. The destination is now
  bounded before it is compared against the PROM regions, and an out-of-range
  address is rejected rather than masked.
- Fixed guest CPU writes corrupting the monitor PROM and surviving Reset (#31).
  The IC9 ($FE00-$FFFF) and IC10 ($FB00-$FCFF) regions are now read-only to the
  running program, as chips with no write line are on the real board. This
  covers the $FFFA-$FFFF vectors, which matters because `CPU6502.reset()` takes
  its new PC from $FFFC: a single `STA $FFFC` previously left the machine with
  no way back to the monitor, defeating the Reset control too. Deliberate PROM
  installation through `loadMonitorROM()` / `loadCassetteROM()` is unchanged,
  and is now bounded to the size of the socket instead of wrapping past $FFFF.
- Fixed two direct-memory paths that bypassed the new protection (#31):
  `loadProgram()` now refuses a destination overlapping a PROM, and the trapped
  IC10 tape LOAD refuses a guest-supplied load address that would land on one,
  reporting the routine's own `$0000 = $FF` error status.
- Corrected the recreated board's I/O package from MCS 6532 to the documented
  8255 PIA (IC15), with a 40-pin depiction.
- Fixed decimal-mode SBC to derive the negative flag from the NMOS 6502 binary
  subtraction result, with a dependency-free regression test for the edge case
  where BCD adjustment changes bit 7 (#22).
- Fixed `original-documentation.html` markup by replacing loose text and
  placeholder metadata with a titled source list of valid links.
- Fixed decimal-mode ADC/SBC flag behavior so binary-derived flags and BCD carry
  adjustment are handled consistently with NMOS 6502 behavior (#4).
- Fixed 6502 16-bit stack byte order so JSR, BRK, IRQ, and NMI stack frames
  match real hardware while preserving RTS/RTI behavior (#3).

## [1.0.0] - 2026-01-12

### 🎉 Major Milestone: Emulator Fully Functional

This release marks the completion of the core AMICO 2000 emulator. All critical functionality is working correctly.

### Added
- Added comprehensive debugging tools in main.js console: `debug.trackPC()` to monitor PC register over time and detect tight loops, `debug.enableKeyboardDebug()` to log keyboard scans when keys are detected
- Added keyboard scan debugging in amico2000.js `_scanKeyboard()` that logs portB value, row, and result when keys are pressed (controlled by window.debugKeyboard flag)
- Added display state logging in keyDown() showing hex values, CPU halted status, and PC after each key press when debugging is enabled

### Fixed
- Fixed critical ROM initialization crash - ALL RAM ($0000-$07FF) now initializes to $00 on reset (not just zero page), and IRQ/NMI vectors at $03FC-$03FF initialize to $FE30 (main monitor loop) to provide valid indirect jump targets. Also unhalts CPU on reset to allow recovery from errors. This matches real AMICO 2000 power-up behavior where RAM is cleared and the ROM expects zero-filled RAM for its indirect jumps and function pointers
- Fixed memory initialization - RAM now initializes to $FF instead of $00 to match real hardware behavior where RAM typically powers up with bits high. Using $FF prevents issues with indirect jumps reading uninitialized RAM as $FF interpreted as address points to $FFFF (ROM space) and $FF as opcode produces clear invalid opcode error
- **All 16 hex keys now working!** - Keyboard matrix expanded to 7 columns (3 rows × 7 columns):
  - **Key 7 at [1, 6]** (Row 1, Column 6) - CONFIRMED working!
  - **Key E at [2, 6]** (Row 2, Column 6) - CONFIRMED working!
  - All hex keys 0-F now fully functional
  - Function keys (AD, DA, +, GO, REG, PC, RES) also working correctly
- Updated keyboard scanning to read all 7 columns (bits 0-6) instead of 6
- Added console debug logging to keyDown/keyUp functions showing key name and matrix position
- Note: Final keyboard layout determined through systematic empirical testing

### Added
- Added authentic cassette ROM data (prom.ic10) as optional constant in main.js for tape loading/saving functionality
- Added keyboard-debug.html - interactive visual grid for testing keyboard matrix positions
- Added keyboard-matrix-test.js - console-based testing helper with commands for systematically finding keys 7 and E (testKey, testUnknownPositions, findKey, etc.)

### Changed
- Updated CLAUDE.md with comprehensive development guidelines including code commenting standards (focus on "why" not "what", document hardware behavior, avoid redundant comments), changelog maintenance requirements, and GitHub issue reference practices
- Updated NEXT_SESSION.md with alternative theories for missing keys 7 and E (mode-dependent entry, shared positions with function keys, original keyboard limitations) and comprehensive testing strategies using new debugging tools
- Replaced placeholder Monitor ROM with authentic ASEL Amico 2000 ROM data from prom.ic9 binary dump for accurate hardware emulation
- Updated seven-segment display patterns in display.js to use authentic ASEL segment table from ROM address $FFEA - ensures digits appear exactly as the original designers intended
- Documented that hardware address decoding PROMs (prom.ic6 and prom.ic7) are not needed in software emulation, as address decoding is handled by CPU memory callbacks

### Fixed
- Fixed display flashing/flickering by implementing proper persistence of vision - the ROM blanks digits between multiplexing updates to prevent ghosting, but the emulator now ignores blank patterns (0x00) to maintain stable display output
- Fixed display multiplexing to correctly decode port B digit selection - bit 0 distinguishes keyboard scan mode (0) from display mode (1), and bits 1-4 encode a counter value (4-10) that maps to digit indices (0-5) after subtracting 4
- Fixed keyboard matrix layout by empirically determining ROM's expected key positions through systematic testing - Row 0: bits 0-5 = keys 6,5,4,3,2,1; Row 1: bits 0-5 = keys D,C,B,A,9,8; Row 2: bits 0,2,5 = keys 0,+,F (14/16 hex keys working; keys 7 and E positions still unknown)
- Fixed seven-segment display to mask off decimal point bit (bit 7) in PIA write handler - original AMICO 2000 hardware did not use decimal points
- Fixed emulator initialization to ensure CPU starts at correct reset vector ($FE22) - browser cache issues could cause CPU to start at wrong address, preventing proper monitor ROM initialization
- Fixed keyboard matrix mapping to match actual AMICO 2000 hardware layout determined through systematic testing and schematic analysis - all keys (0-F, AD, DA, PC, REG, +, GO, RES) now map to correct row/column positions
- Fixed keyboard matrix layout to use only 3 rows (portB values 1, 3, 5) instead of 4 rows, matching the ROM's keyboard scanning routine which only scans 3 rows
- Fixed keyboard event handler in main.js to preserve case for special keys (ArrowUp, Enter, Escape) while lowercasing only single-character hex keys - this was preventing ArrowUp (AD) and ArrowDown (DA) from being recognized
- Fixed emulator to auto-start on initialization (main.js) - CPU now runs continuously like real hardware, allowing keyboard input to be processed by the monitor ROM
- Fixed keyboard scanning logic in amico2000.js to match exact port B values (1, 3, 5, 7) to specific keyboard rows instead of checking individual bits - this was causing multiple rows to scan simultaneously and preventing proper key input detection
- Fixed JavaScript file paths in index.html (changed from `js/` subdirectory to root level) to correctly load cpu6502.js, amico2000.js, display.js, and main.js - this was preventing the emulator from initializing
- Implemented partial address decoding for 8255 PIA ($FD00-$FDFF now aliases to $FD00-$FD03) to match real 6502 hardware behavior and prevent incompatibility with software that relies on common partial decoding practices

## [0.1.0] - 2025-12-13

### Added
- Initial release of AMICO 2000 emulator
- Complete 6502 CPU emulation with all 56 opcodes and 151 instruction variants
- 8255 PIA emulation for display and keyboard I/O
- SVG-based seven-segment display rendering with authentic LED appearance
- Hexadecimal keyboard support with PC keyboard mapping
- Monitor ROM support (512 bytes at $FE00-$FFFF)
- Browser-based emulation running at authentic 1MHz speed
- Debug console commands for memory inspection and CPU state monitoring
