# Amico: What Was Decided, and What Is Next

`compiler/` holds Amico, a small language for the AMICO 2000 in which every
value is a byte, and `amicoc`, which compiles it under Node into 6502 code
for `$0200`, as a listing, a binary or a tape. Four documents describe it,
and each has its own job:

- `compiler/README.md` is the reference for the language as it is: what a
  program does.
- `compiler/specification.md` says which texts are programs: the grammar,
  and the rules beyond it (The specification, below).
- `AGENTS.md`, under Amico, says how the compiler is built and tested, and
  what an agent has to know before touching it.
- This document has what the owner decided, what the agent settled on the
  owner's behalf, what is not built yet, and how the compiler was checked.

It was the thirteenth item of Outstanding in `NextSession.md` until
2026-11-24, and the logs up to that day call it "`NextSession.md`, item 13".

**Ask before starting a step.** The owner asked on 2026-11-23 for "a
conversation about this before you start making any changes", and has
since said yes to one step at a time. What is next is in `NextSession.md`.

## Settled by the owner

All on 2026-11-23, in conversation.

- **How it began.** In the owner's words, "a thought experiment": asked
  whether such a language was feasible, Codex built all of it in one
  prompt.
- **The name is Amico:** "I'm gonna stick with Amico, .amico. It's the
  obvious choice." Source files end in `.amico`, all lowercase, and the
  compiler is `amicoc`. Write the language Amico and the machine
  AMICO 2000. Adda, Otto and Caro were offered and refused, Adda because
  search engines and people would take it for Ada. Do not reopen it.
- **The direction:** "the language should be fairly simple and be optimized
  for this board, not a generic portable language."
- **The North Star's test does not judge it.** That test is about the
  emulator, and Amico is a tool beside it. It stays off the emulator's
  page. On 2026-12-07 the owner asked for a page of its own; see A Page of
  Its Own. It is new, and wherever it is described it says so, so that
  nobody takes it for ASEL's.
- **No Italian words in the language:** "Italians prefer English for
  programming (Nuova Elettronica around the time of the Amico 2000 tried
  BASIC in Italian and it was hated)".
- **Whether a program shows addresses** was left to the agent, which chose
  both: friendly names for what the board and its monitor have, and
  `byte x at $addr` and `call $addr` for the rest.

### Stays out

A list the owner approved. Do not propose these again.

- anything wider than a byte, carry, pointers;
- more than one operation on a line, parentheses, precedence;
- multiplying or dividing at run time, which a table does;
- strings and records;
- a run-time library, beyond a helper that is asked for and shows in the
  listing, and run-time checks;
- parameters, local variables and recursion;
- any other machine, and the expansion boards;
- include, modules and macros;
- `goto`, and inline assembly, since the listing is assembler source to
  carry on from;
- random numbers: a program counts while it waits for a key, as programs
  did then;
- `while`, `repeat`, `until`, `leave` and `again`: the owner chose `for`,
  `break` and `next` from five forms of loop put to it.

The compiler itself stays small, with no dependencies.

### The second kilobyte

Decided, and built on 2026-12-08, when Il gioco del 21 needed it, and
Il gioco del 21 is the first program to use it. No new
word in the language. A program that fits in 508 bytes is laid out as
before and runs on any board. A longer one starts at `$0200` all the same
and steps over the vectors at `$03FC-$03FF`, with the NMI vector set to
`$FE00`, and the listing says that it needs the RAM expansion. RUN is always
from `0200`. The owner chose this over leaving the limit where it is and
over starting long programs at `$0400`.

How it was built, the agent's choices within that:

- The step over the vectors is `JMP $0400` with NOPs after it up to the
  vectors, put before the first instruction or table that would leave it
  no room. It never splits an item, so a table that does not fit below
  the vectors goes whole above them, with whatever room was left below
  filled. It goes in before the labels of the item it precedes: put after
  them, a table's label named the jump, which the differential test found
  in its first run.
- The image puts `$FE30` in the IRQ vector, the emulator's own power-on
  value, so that loading a long program into the emulator changes
  neither vector. Which value it should be is still open, with the
  emulator's choice of it (GitHub issue #63), and is the
  owner's to change.
- At most 1536 bytes, to `$07FF`, the jump and the vectors among them.
- A named location over the program's own bytes is refused, since a long
  program can now reach rows that were safe in the second kilobyte. The
  vectors are not the program's, and may be named. The owner confirmed
  the refusal on 2026-12-09.
- The emulator takes a handed-over program anywhere in `$0200-$07FF`, and
  the Amico page gives a long program's size out of 1536, "with the RAM
  expansion", "con l'espansione RAM", the supplement's words.

What the supplement has on the matter, each read on the scan:

- The second kilobyte is in one parts list with the cassette interface,
  Tabella 10 on page 44: IC13 and IC14. The same page says the expanded
  board has "circa 1,5 kbyte di RAM nella quale possono essere scritti i
  programmi". Page 47 has its test: from `0400` to `07FF` "deve essere
  possibile scrivere dei dati". The board the home page draws has all four
  RAMs.
- Two programs of Appendix 2 run across the vectors, and both print
  `00 FE 6F F5` at `$03FC`. The calculator's row on page 99 is
  `03F0 =85 23 8A 60 E6 20 20 1F 06 60 EA EA 00 FE 6F F5`: a routine ends,
  two `NOP`s, the vectors, and the code goes on at `$0400`. The row of "Il
  gioco del 21" on page 104 is
  `03F0 =95 65 96 85 91 A2 04 B5 91 95 92 CA 00 FE 6F F5`, followed by
  `0400 =00 60`: the same four bytes straight after a `DEX`, in what reads
  as the middle of a loop. Run on 2026-12-08, it does not work as
  printed: the routine is the Corsa dei cavalli's of page 74, which goes
  on `10 F9 60` where this row has the board's vectors, and the game
  stops at its start (the listings' README, Il gioco del 21 and Il
  labirinto). The Corsa, read off page 74 on 2026-12-10 (#94), has the
  routine so. Tiro al bersaglio, read off page 89 the same day (#93), has
  it end `10 F9 AD 92 00 60`, which in the 21 puts `10 F9 AD 92` under
  the vectors and makes the `00 60` printed at `$0400` its last two
  bytes; the 21's tests now use that.

### The specification

Decided on 2026-12-10, when the owner had a formal specification of the
language written (GitHub issue #104), in three answers, each chosen among
options the session offered:

- **Where.** A file of its own, `compiler/specification.md`, beside the
  README, each linking the other. The README stays the readable reference,
  with its examples; the specification is compact.
- **Which wins.** Split by kind. The specification is normative on which
  programs are valid: the grammar, and the rules beyond it. The README stays
  normative on what a valid program does, since the reference interpreter of
  the differential test, `tests/helpers/amico-reference.js`, is written from
  it alone.
- **The test.** Dependency-free. It reads the grammar out of the
  specification itself, with no second copy of it, accepts every example
  and every program the differential test's generator makes, and refuses
  the lines that are nearly statements that the compiler refuses:
  `tests/amico-specification.test.js`.

What the specification holds the compiler to is one sentence: `amicoc`
accepts a program if and only if it derives from the grammar and breaks none
of the rules and limits the specification lists.

The agent's choices within that:

- The grammar is in the W3C's EBNF, from XML 1.0, and is over characters,
  with no separate list of tokens, so that where a space is needed and where
  it may stand is in the grammar and nothing else.
- What the grammar says is what the compiler does, also where the README
  says nothing: a lone carriage return and Unicode's two separators end a
  line, indentation means nothing, and `at` and `segments` are names
  outside a declaration.
- Declarations before the first statement, an `end` for every block, and
  the alphabet of a text for the displays are the grammar's. A name declared
  twice, a name read before it is assigned, `break` outside a loop, a
  statement that cannot be reached, a number too large and an index past a
  row are rules. Refusals about size or memory are a list of their own,
  Limits.

## A Page of Its Own

Decided on 2026-12-07 and built on `develop` the same day: the page is
`amico.html`, and nothing of it is on the live site until a pull request.
`NextSession.md` says where the work stands, the log of 2026-12-07 what
was done, and `AGENTS.md`, The Amico Page, how it is made.

**Why.** Until that day Amico ran only under Node, on the command line.
A reader of the site had written to the owner, who thought of the people
in Italy who have a working AMICO 2000 today: Amico "could be really
beneficial" to them. So the site should have a page where Amico is written
in a simple editor with autocomplete, "not a full-blown IDE", compiled in
the browser, and loaded into the emulator with little effort. "The current
pages should not really change, but it would be cool to add a link to
another page".

**Settled by the owner**, in conversation that day:

- **The editor is our own**, on the browser's own text box. The owner first
  chose CodeMirror, "not reinvent the wheel", and dropped it the same day
  on hearing what it costs here. Version 6 is published as modules: "it is
  not currently practical to run the library without some kind of bundler
  or module loader" (`https://codemirror.net/docs/guide/`), and its page on
  bundling gives about 250 kB for a minimal editor and 400 kB for the usual
  one, with comments and spaces taken out
  (`https://codemirror.net/examples/bundle/`; both read on 2026-12-07). So
  one such file would have been built with npm and checked in, the first
  code on the site that is not ours, to replace about 400 lines. What the
  editor knows of Amico is ours either way. The page reaches its editor
  through a handful of functions, so another can take its place if ours
  proves poor on a telephone.
- **The hand-off puts bytes in memory and starts nothing.** The program
  goes to `$0200` in the emulator and the visitor keys `AD 0200 RUN`, which
  is what the North Star's test allows.
- **The compiler's messages are in Italian too**, every one, as whatever
  the site says while it is used is.
- **The page offers the program as sound**, a `.wav` of what the board's
  SAVE routine writes, for playing into a real board's cassette input, and
  says plainly that no real board has heard it.

**Settled by the agent** and put to the owner with the plan, which the
owner approved without striking any of them:

- The page is `amico.html`, one address for both languages, as the home
  page is.
- The home page gains one link, beside its links to the guide, and each
  guide a paragraph. Nothing else on them changes for a visitor.
- The hand-off travels in the address, as `index.html#program=0200.`
  followed by the bytes in base64url. It needs no storage, works from
  `file://`, and can be sent to someone. `docs/program-shelf.md` had "a
  link that opens the page with a chosen program" as something for later.
- The page shows a program as the manual's Tavola A does (page 16): each
  line of Amico beside its instructions and its bytes.
- For a real board the bytes are also printed as the manual prints a dump,
  sixteen to a row, to be keyed in.
- A second sound, a minute of leader to set the volume by, as side 1 of
  the kit's cassette was: "serve proprio a tarare il volume di uscita del
  registratore" (page 46). The manual warns that a recorder with no
  amplifier "è possibile che non vada bene data la sua bassa tensione di
  uscita" (page 45), so a telephone may be too quiet.
- Whoever tries the sound on a board is asked to say so through the
  repository's issues on GitHub, the one public way to write that exists.
  How visitors write back is the owner's to decide.
- It comes before tighter code, which stays the next step of the language.

**What it has to keep:** the statement that Amico is new; an emulator's
page with no compiler on it and nothing that starts a program; nothing
fetched from another host; and a page that opens from `file://`.

**The steps,** one to a commit, in this order:

1. these decisions, in the documents;
2. the compiler's two files loaded by a page's `<script>` as well as by
   Node, with no program changed by a byte;
3. the listing as rows, beside the text, for the page's table;
4. what the compiler takes a line and a piece to be, for an editor to use;
5. Italian for every message of the compiler, with a test that none is
   missing;
6. the seven examples as a script, since a page opened from `file://` can
   fetch nothing;
7. the leader to set the volume by;
8. what the page shows of a compiled program: sizes, problems, dump,
   Tavola, link, tape and sound, as plain functions;
9. what the editor knows of Amico: colours, completion, indentation, keys,
   as plain functions;
10. the emulator takes a program from its address;
11. `amico.html` over a plain text box, the whole page working;
12. colours, line numbers and marks on the text box;
13. completion and indentation in it;
14. the links from the home page and the guides;
15. the documents.

## Built, and the Small Print the Owner Has Not Seen

Everything here was built on 2026-11-23, and the README describes it. The
owner agreed to each construct. Its small print was the agent's to settle,
and the owner has not yet looked at it settled: these are the choices most
likely to be changed.

- **Names for the key codes** are `keypad.none`, `keypad.run` and four
  more. The agent's recap had `key.none`; a program's own variable is very
  often called `key`, and `if key == key.none` reads badly.
- **`for`:**
  - its two ends are literals or constants, never variables: the language
    has no run-time checks, and with both ends known the loop always runs
    at least once. A count that varies is a `loop` with a `break`. Ends
    that may be variables would be the change most likely to be asked for,
    and would need a decision on what a loop does when its first value
    turns out the greater;
  - it counts down when the first value is the greater, `for i in 5..0`,
    with no word for it;
  - when the loop has run its course its name is one step past the last
    value, 6 after `0..5`, and a byte wraps; left by `break`, the name
    keeps the value it had;
  - inside its own loop the name cannot be assigned, and it is a variable
    of the program's own, not a display field or a named location.
- **Conditions:** `and` and `or` cannot be mixed in one condition, since
  the language has no brackets and no precedence; they are tried in order
  and no further than it takes. `x > 255` and `x <= 255` are refused, as
  deciding nothing.
- **`decimal ... end`:**
  - the monitor's two routines that show the displays do no sums, which was
    found by running them and by following every path of them, so
    `display.scan()`, `display.show()` and `display.hold()` are called with
    decimal mode set, as the 1979 article's clock calls the scan. The key
    routine, and any routine reached by `call`, is called between a `CLD`
    and a `SED` (`docs/monitor-rom-review.md`, bug 2): two bytes more for a
    key read inside a block, and one more for a `call`;
  - a `break` or a `next` that leaves a block, for a loop the block is
    inside, clears decimal mode on its way; `stop` leaves that to the
    monitor;
  - a `for` counts in binary inside a block, as outside;
  - a literal or a constant added or subtracted in a block has to be two
    decimal digits, so `x + 10` is refused and ten is written `$10`. Only
    a sum is checked: `if seconds == 60` compiles and is never so, which
    the README warns of. The agent considered reading `10` as ten inside a
    block and did not, because the same line would then mean two things by
    where it stands. What a variable holds is not checked;
  - a block cannot be inside another;
  - with a byte that is not two decimal digits a sum is whatever the 6502
    makes of it, and that is where the emulator's CPU is known not to match
    the chip (`docs/6502-conformance.md`). Nothing in the tests depends on
    it.
- **`table segments "CIAO"`.** The owner left the alphabet to the agent
  ("I accept your suggestions"):
  - it is the manual's own, Tabella 18 on PDF page 80 of the supplement,
    and no more: the ten digits, the dash, the space, and
    A b C d E F G H I J L n o P q r S t U Y. Read it off the scan, not the
    extracted text, which has three of its bytes wrong; three readings
    made apart agree on all 32 bytes;
  - a character that is not in it is refused by name, K, M, V, W, X and Z
    among them, so the machine cannot spell AMICO; a table written out
    holds any other pattern. The agent did not add shapes the manual
    lacks, a small c, h or u, an underline, a Z drawn as a 2;
  - a letter has one shape and may be written in either case;
  - bit 7 is left clear, though the table prints it set;
  - `segments` is not a word of the language, so it may be a name;
  - a text cannot hold a `#`, which begins a comment anywhere on a line,
    or a double quote. Neither is in the alphabet;
  - **a new character goes in six places:** `ALPHABET` in `compile.js`;
    the message beside it, which lists the alphabet; the README's list;
    the test's `printed` in `tests/compiler.test.js`; `SEGMENTS_OF` in the
    reference interpreter; and the generator's string of characters.

## Tighter Code

Built on 2026-12-08, at the owner's word of 2026-11-23 and 2026-12-08. It
changes no word of the language. What it does, the README has under The
ROM and the memory budget, and `tests/compiler-tighter.test.js` holds:

- `x = x + 1` and `x = x - 1` are `INC` and `DEC` for a variable, a
  display field or a byte named in page zero, outside a `decimal` block,
  when A does not hold the name. Not for a byte named above page zero,
  which may be a port: `INC` writes its byte twice;
- a comparison with zero has no `CMP` when the flags are A's, which
  `emit()` keeps track of instruction by instruction; `> 0` and `>= 1` are
  `!= 0`, and `<= 0` and `< 1` are `== 0`;
- an `if` with only a `break`, a `next` or a `stop` in it is one branch to
  where the jump goes, made again at its `end`;
- where the ways out of an `if` meet, what A, X and Port A's direction are
  on every way is kept, not forgotten;
- X is not loaded with the index it holds, and a table byte read by a
  number is remembered in A as the number would be;
- in the back end, a branch that cannot reach goes by a `JMP` to the same
  place that it can reach, the program's own or the one in a long branch,
  and only otherwise round a `JMP` of its own. A `stop` in an `if` goes by
  a `JMP $FE22` so. Which branches are made long depends on the order
  they are settled in, and neither order is the shorter for every
  program, so the layout is made from the last branch and from the
  first, and the shorter kept.

What was left alone inside a `decimal` block, and must stay so: `+ 1` is a
sum, since `INC` and `DEC` count in binary; a comparison after a sum keeps
its `CMP`, since on this 6502 the flags after a sum in decimal are not
those of its result; a `break` or a `next` that clears decimal mode on its
way stays a jump; and a `SED` straight followed by a `CLD` is not taken
out.

How it was shown. `node tests/helpers/amico-sizes.js <commit>` compiles
the examples and thousands of generated programs beside the compiler at a
commit. Against the one before, no program of 6,000 came out longer, in
code or in page zero, each held on its own, and 4,911 shorter; over those
that fit both times, 5% fewer bytes. The differential test ran 30,000
programs and the test of assignment six statements deep, both passing.
Defects were planted in a copy, one at a time, to see the tests fail, and
the series went to Codex for the code and to Claude Opus for the tests
and the documents before it was pushed (the log of the day has what each
found). Codex found programs made longer where an `or` holding a `stop`
was made one branch, one of which no longer fitted; the layout from both
ends was the fix.

The games: each changed size is under How to Steer It. Four keep time by
counting their own steps and had to be set again: Asteroidi's pause
between digits is four rounds of 106 for two of 213; the slot machine's
pause after a showing six rounds for three; Duesette's dark spell between
blinks 87 rounds for 54; Caccia al numero's wait is in page zero,
counting by four (below). The clock, `leds` and `slide` did not change.

What is left, found while doing it, for a later step if asked (GitHub
issue #84):

- whether `x = x + 1` is `INC` or a sum is decided where it stands, by
  whether A holds `x`. Where it does, the sum is chosen, since `INC` would
  read `x` from memory and keep a place for it that nothing else may need.
  Where something else reads `x` anyway, as the top of a loop does, `INC`
  would be three bytes shorter. Only the back end knows which, and the code
  after the statement depends on the choice;
- A is known by one name at a time: after `x = 0`, A holds `x`, and a `0`
  that follows is loaded again;
- the foot of a `for` whose count ends at zero, `0..255` or `n..1`, could
  branch on the `INC` or `DEC` and skip its load and compare; it would
  change every such loop's time, and the clock's second is one;
- Caccia al numero counts its showings between squawks in a variable of
  its own, where the original uses `$01`, for want of the bytes when it
  was written. It now has 115 to spare, and could count at `$01` as the
  original does.

## Not Built

### Next, in no settled order

Each is a GitHub issue since 2026-12-09, numbered below; what was decided
about it stays here. Subroutines, the HLT routine and the listing were
agreed with the owner.
Shifts and operand reads are from the agent's recap, as tighter code was,
which the owner liked as a whole and did not take one by one.

- **Subroutines** (#78) with no parameters: `sub tick ... end`, called as
  `tick()`. The spelling is the agent's proposal.
- **A routine for the HLT key** (#79). The owner said in. The agent had voted to
  leave it for now, as the hardest thing on the list: registers to save,
  and the monitor's routines shared with the program it interrupts. Its
  form is not designed.
- **Shifts** (#80), `a << 1` and `a >> 1`. The owner said in on
  2026-12-10, once it was put plainly: not now, but wanted. The use is
  `>>`, which Amico cannot write today: halving a byte, and `>> 4` for
  its high digit, which five of the supplement's games written again
  (Master Mind, the tombola, the 21, the slot machine and 21 fiammiferi)
  get by counting sixteens or fours, or by a table. `<< 1` adds little,
  since `a + a` doubles already, one byte longer than `ASL`.
- **A key read or a table read as an operand** (#81):
  `k = keypad.read() & 15`.
- **The listing as the manual's Tavola A** (#82). The supplement's page 15 has a
  program written first "nel nostro linguaggio", and Tavola A on page 16
  sets three columns side by side: "linguaggio discorsivo (il nostro, non
  comprensibile dal microelaboratore)", "linguaggio simbolico" and
  "linguaggio macchina". Amico is that first column made exact, and its
  listing is nearly the table: it has the mnemonics, the addresses and the
  bytes, and of the source only a line number. The agent proposed printing
  each source line above its instructions, with address and bytes first,
  as the manual prints a listing. The manual's word for a program that
  translates is "traduttore" (page 15), should the site ever need an
  Italian one for the compiler.
- **A table's length as a constant** (#83) would spare `slide.amico` its `last`,
  worked out by hand. It has not been put to the owner.

Subroutines and the HLT routine are new ways for control to move, and need
their edges in the oracle of `tests/compiler-assignment.test.js`.

## How to Steer It

By the project's own programs: the manual's sum (Tabella 7), the word on
the displays, the guide's LED counter, the sliding text, the 1979 clock
and 21 fiammiferi. Amico is good enough when each reads well and comes out
close to its hand-written size. All six are in `compiler/examples/`. In
bytes, with what a hand wrote where there is something to compare:

| Program | Amico | By hand |
| --- | --- | --- |
| `sum` | 11 | 10, the manual's, which has no `CLD` |
| `word` | 29 | 6, the manual's loop, and its six bytes keyed into page zero by hand |
| `leds` | 53 | 32, the guide's counter, which waits in a delay loop of two registers |
| `clock` | 90, and 2 in page zero | 63, and 4 in page zero |
| `matches` | 176, and 5 in page zero | 148, with other timing and another opponent |
| `slide` | 87, 31 of them its text | none written yet (`docs/program-shelf.md`) |

They read well. Where there is a like to compare with, they are from a
tenth to two thirds longer than the hand's. Tighter code, on 2026-12-08,
took six bytes off `matches` and left the other five as they were: their
statements are of kinds it does not touch. The games below are where it
told.

Two of the supplement's games, written again on 2026-12-08, are longer by
more. The sizes in these paragraphs are after tighter code; the parts of a
game measured line by line were measured before it, which took from 21 to
94 bytes off each game, and 16 more off Caccia al numero when its wait
moved to page zero. The lunar lander is 422 bytes against the
original's 218. Most of the
difference is its sums of decimal numbers three bytes long: the original
adds them with the carry going on from byte to byte, which a statement of
Amico cannot, so each carry is a comparison and a sum of its own. A way to
add with the carry would bring it near the original. Not put to the owner.
Battaglia navale is 468 against 334. Before tighter code, at 500, its generator of numbers was 118
bytes against 24, for the same reason: three sums in decimal, each with
its carry worked out. The game, its start and its displays and keys were
272 against 185. Laying the ship, with the check of a square's row and
column that the original's sea makes for it, was 102 bytes, where the
original's sea and placement are 125. Counted by source line, so near.
Filetto is the other way: 471 bytes against the original's 614, because
it leaves out what did not fit, its forks above all, and keeps the game
as seen; its top says what it leaves out.

Asteroidi and the slot machine came the same day. Asteroidi is 405 bytes
against 278: a shift of a bit is a table of the six digits' bits, and
its score of three decimal bytes is a sum with a comparison for each
carry, as the lander's are. The slot machine is 422 against 209, and was
496, nearly all of the 508 there are, before tighter code. The original calls its display routine from
five places; with no subroutines, the Amico version is one loop with a
step for each place, and that loop, its halving by counting fours and its
tokens' tens by counting sixteens cost what the original's `JSR`s and
shifts do not. Keeping its time took bytes too: the tokens are drawn
only when they change, as the original draws them, which a showing that
always counted sixteens made up to five hundredths slow at 99. Subroutines and shifts (issues #78 and #80)
would bring both near their originals.

Duesette came next, 272 bytes against 158. The original makes its moves
with `ASL` and `ORA`, where Amico adds a byte to itself, and counts its
pause between blinks in the stack pointer, where Amico counts a
variable; most of the rest is a comparison and a branch for each of the
original's, the same in number.

Caccia al numero is 393 bytes against 211. It was 503, near the 508 there
are, before tighter code. Its note is the tight part. The original waits
with `DEX`, five cycles a unit. Amico waits by counting a variable a step
at a time. Before tighter code that was 21 cycles a step in page zero and
24 outside it, so the wait counted by five in `$0100`, and the note was
the original's within a fourteenth from 48 up, with five numbers in a row
alike; in page zero the program was 16 bytes smaller, but the note up to
a sixth fast counted by five and a seventh slow counted by four. Tighter
code made the step 20 cycles in page zero and 23 outside, and the note at
`$0100` more than a fourteenth fast at the top, 7.5%. So the wait went to
`$02`, which the original does not use, counting by four: 20 cycles for
four units, the original's own five a unit. The note is within a
thirteenth from 48 up, 7.3% at 49, where it was within a fourteenth, and
within a twenty-fifth from 100 up, with four numbers in a row alike; over
48 to 255 its mean error is 1.8%, as it was. That was the agent's choice,
and the owner's to undo. Fitting it found where Amico spends: a
round's outcome kept in a variable and tested after it cost 18 bytes
more than leaving the round loop for a flight and going on for a good
guess, as the original branches.

Il labirinto is 507 bytes against 288, and was 602 at first. The
original moves each column of its maze up a row at a time with `ASL` and
`ROL` through three bytes; Amico adds each byte to itself and tests its
top bit first, eleven lines for the original's three instructions. Its
maze, which the original changes in its own bytes, is a table copied to
page zero at the start, 48 bytes and the loop that copies them. What took
it under 508 was spending less on the same work: separate `if`s for the
four keys, where `else if` put a `JMP` after each; the bytes of the walls
a RUN turns over read before the maze, so that the index is loaded once;
and a second name for the maze two bytes on, so that the next column
needs no sum.

Il gioco del 21 is 1236 bytes against 514, and goes on over the vectors,
as its original does; the second kilobyte was built for it. The original
calls its routines from fifteen places, and Amico, which has none, makes
the game one loop: each time round it does one step of the game, the
step named in a variable, and then shows the six digits and reads the
keys, as the original's display routine does. Each step that the
original reaches by `JSR` sets the step to go on to after it, in a
second variable, which is what the return address does there. Most of
the bytes are those steps, each a comparison of the step's number and a
branch round it, and the assignments to the two variables; the shifts
that find a card's rank and a number's tens are counts. Nothing was done
to make it smaller: there was room. The steps cost time where they come
between two looks at the keys, up to a sixth more than the original's.
Subroutines (issue #78) would bring it near its
original.

La tombola elettronica, the program on the kit's cassette and not one of
Appendice 2's, is 498 bytes against the original's 512, and like the
original it fits below the vectors. The original is less full than its
size: 68 of its bytes are NOPs, seven are never reached and four are the
vectors, and its instructions come to 433 bytes, so the Amico version is
about a seventh longer. Like Filetto it is shorter than its original, but it
keeps the whole game. The original calls five of its routines from two
to four places each. The Amico version has none, and does what they do
once, where its loop gathers: each key leaves a number to show and the
digit to show it from, and one place turns it into two digits. It keeps
the count in binary beside the original's in decimal, so that it needs
no conversion by counting, and waits instead for the time the original's
conversion takes, but for the eight numbers after 90. Where the original shifts, it has two tables, of tens
and of sixteens, and a count of tens.

21 fiammiferi, which `matches` stands for among the steering programs
above with another opponent, is 187 bytes in `matchsticks.amico` against the
original's 148, of which eight do nothing: seven NOPs and a `BIT`. Most
of the difference is in three places. The original's three `LSR`s, which
turn the tens' bit into a 2, are a branch round a store of 2 here; each of
its three sums in decimal mode, which it sets once and leaves set, is a
`SED` and a `CLD` round the sum; and its count of the wait's showings,
which it keeps at `$0100`, takes four instructions here, where the
original's is a `DEC`. The faithful version is eleven bytes longer than
`matches`, the project's own game after it, and plays the original's
game, slip and all.

The master mind of Capitolo VI is 436 bytes against the original's 251,
and like the original it fits below the vectors. The original's 237
bytes of instructions do much with few: its routine that turns the eight
digits round one place is a loop of indexed loads and stores, called from
the choice and from the score, and its four shifts move a digit into the
guess. The Amico version turns the digits with ten assignments written
out, since as a loop of eight it made the choice's long passes 44%
longer, where the choice has to keep the original's time, and adds a wait
of three times round after them, so that a look and a turn take what the original's do. It moves a
digit in, and splits the guess in two for the score, by counting
sixteens, with a table of sixteens to put a digit back in the high half.
And it asks the key routine twice a pass, to look and to read, where the
original asks the monitor's quick test, which answers in a register.
Subroutines (issue #78) and a shift would bring it near its original.

La corsa dei cavalli of Capitolo VII is 507 bytes against the original's
243, one byte short of the vectors. The original leans on the monitor:
DD lights a digit and TESTAS reads the key columns, where the Amico
version writes the ports itself and waits in a loop of its own. Its
random routine, called from three places, is one loop here, drawing the
step's numbers one after another, with the carry of the original's `SEC`
and first `ADC` made by a comparison. And the original walks
its twenty bytes with X and Y, which in Amico is a variable loaded at
every use. Subroutines (issue #78) would bring it near its original.

The tiro al bersaglio of Capitolo IX is 330 bytes against the original's
204, below the vectors as the original is. It does what the original
does in the same order, and the bytes go to three things. Amico has no
carry, so the random number, the sum of three bytes and one with the
carries going on, is worked out a byte at a time with the carry kept in
a variable, 45 bytes where the original's are 9; and since a byte of a
row cannot be an operand (#81), the three bytes are named one by one
beside the row. Amico takes nothing it knows from the flags, so each
`DEC` is followed by a load, and each test of a byte's sign is a `CMP
#$80` where the original has `BPL` or `BMI`. And the digit and its
pattern are variables in memory, where the original keeps them in X and
A, and the digit's Port B value comes from a table, where the original
counts Y down by two. None of it changes what a pass shows, and the time
it costs is 12 to 40 cycles in a pass of 12,751, and 105 to 122 in one
that makes a target.

The Calcolatrice elettronica of Appendice 2, written again on 2026-12-11
when the owner decided it should be (#95), is 1,443 bytes against the
original's 1,120, both over 1 KB and so on the RAM expansion. It is the
one program of the shelf that does its sums another way. The original
turns six decimal digits into 24-bit binary, adds, multiplies or divides
by shifting, and turns the result back with decimal mode set. Amico has
no shift (#80), no carry and no subroutine (#78), so the Amico version
keeps a digit to a byte and reckons in decimal, seven digits at a time:
one adder of seven digits, its pointers walking down a row, does every
sum, and a product or a quotient is that adder run again and again, a
digit of the display at a time. What the original shows depends on its
binary, faults included, and those are worked out in decimal: a negative
number is 256 out in a sum when its size leaves nothing over 256, which
the adder finds from what each digit leaves over 256; and a sum over
99999 shows OVR only below 131072 or beyond 1048575, two comparisons
with those numbers. The one fault not kept whole is a quotient over 99999,
which the original divides again with what was left over in front, 24
bits up: by 1 it goes on for ever, and by 2 to 9 it ends with the right
quotient, goes on for ever or ends with a number that is no quotient, by
what each round leaves over. The Amico version divides again where
nothing was left over, as the original does, and shows OVR where
something was, since a number of 24 bits in front of the quotient is
beyond its seven digits. The steps a
key takes are a table, read by one loop, since Amico has no routines to
call. It is up to twice as slow as the original in a product, a quotient
and AM or MM, 0.17 s at most and more for a quotient divided again, and
within a few milliseconds of it in a key and a sum.

Operazioni aritmetico-logiche, page 100, also written again on
2026-12-11 (#96), ends at the vectors. The print needs an RTS where
the NMI vector begins. The Amico version fits in 507 bytes by keeping
the words in one table, six segment patterns each. The index of a word
also tells the program what to do after showing it. All four grades
are consecutive, with RIPETI immediately after the last. Advancing by
six for each time limit reached thus selects the right message without
a separate branch for each grade. Amico cannot use the flags returned
by SCAND1, so the program reads the keys again. The extra read costs
about four percent of a scan while waiting for an answer.

## How a Step Is Done

One unit to a commit, each with its test, and the finished series to
reviewers on other models before it is pushed: Codex on the code and a
Claude Opus subagent on the tests and the documents (`AGENTS.md`, A Review
by Several Agents, which also has what each review of 2026-11-23 taught).
Before and after touching the front end, run `AMICO_PROGRAMS=30000` on
`tests/compiler-differential.test.js` and `AMICO_STATEMENTS=6` on
`tests/compiler-assignment.test.js`. The log of 2026-11-23 has what each
series' review found; none found wrong code in an ordinary program.

Not verified by anyone: that 64tass accepts the listing, since it is not
installed, though Codex reports that a copy it had built assembled three
listings to the compiler's bytes; and a real board, and with it a real
8255A. The emulator now also clears its output latches on a mode word (#75).

## History

### The first look, before anything was added

On 2026-11-23, in the compiler as Codex wrote it, by reading it, running
its tests and writing three programs in it, a clock, a die and a hex
entry, each of which ran correctly on the emulated board the first time.
What it found wanting has since been built, apart from carry.

- It is honest about cost. A line is a load, one operation and a
  store, and `squares` comes out at 40 bytes, within a byte of
  hand-written code.
- It knows the monitor: `CLD` first, Port A set to input before the
  key routine, the way out through `$FE22`, a program that would reach
  the vectors refused, and a key wait that begins by waiting for
  release, so that the RUN which started the program is not a move.
- It has no delay statement, so a program waits by scanning and cannot
  darken the displays by idling.
- It reaches the hex digits and the keypad and nothing else: no memory
  address, no port, no call, and a table only from a formula. It
  cannot write the word on the displays or the sliding text of the shelf,
  the guide's two LED programs, or the manual's first program, the
  sum, whose result it works out and stores nowhere.
- Nothing leaves a `loop`, and there is no `and` or `else if`: the
  matchstick game needs three nested `if`s to accept a move (it has
  all of them now, and the game one condition).
- It hides what the 6502 is good at: decimal mode, indexing, carry. A
  24-hour clock written in it is 140 bytes; the May 1979 article's is
  63, and four in page zero: its three limits and a count.
- Quiet surprises. A value assigned to a name nobody reads is dropped
  without a word, a misspelt name on the left of `=` included (it is
  warned of now). `stop`
  hands the board back showing `0000 00`. HLT overwrites the display
  fields, which the examples use as variables. Key codes are bare
  numbers (they have names now).

### The check of the compiler as Codex wrote it

Read only, which the owner asked for on 2026-11-23 before anything was
built on it. Five reviewers, each with its own angle and its own model:
four Claude subagents, on Opus, Sonnet, Haiku and Fable, and one Codex
instance on Astra. `AGENTS.md`, A Review by Several Agents, has how it was
run. The session that ran them reproduced every finding below. **No
ordinary program was found to compile to wrong code.** What turned up is
at the edges:

1. **A program of exactly 257 bytes cannot be loaded by the board's
   own LOAD routine.** The PROM loses the last byte of a block one
   byte longer than whole pages (`AGENTS.md`, Cassette Sound Format),
   so `$0300` keeps what it had and the closing `JMP $FE22` becomes
   `JMP $0022`. The trap, Cassette: Instant, hides it. **Fixed:**
   such an image now ends with one byte of filler, and a test loads
   it with the PROM's own routine.
2. **A source file with CR-only line endings**, as old Macs wrote
   them, is read as one line. With a `#` comment in it, everything
   after the comment is dropped and the compile succeeds. Without one
   the error is "Unknown statement", with the whole file in it.
   **Fixed:** a line ends at LF, at CR LF or at a CR alone.
3. **After HLT, the RUN that resumes the program comes back from
   `keypad.press()` as a key**, `$13`. The helper waits for release
   only when it is called, and a halted program is nearly always
   inside it. The RUN that starts a program is ignored, as designed.
   The matchstick game is safe because it discards codes above 3.
   **Noted** in the README, as the owner chose; a test pins the
   behaviour, so that a later fix changes both.
4. **When one key directly replaces another**, with no scan between
   them that shows no key, `keypad.press()` wants four samples of the
   new key where the README says three: the sample that showed the
   change is thrown away. About 4 ms.
5. **Messages and gaps in the README.**
   - The right side of a comparison must be a single value. `if a ==
     b + 1` is refused with a message naming the operator that is
     already there, and the README does not give the rule. **Fixed:**
     the message says which side, and the README has the rule.
   - The words of the language cannot be names: `byte`, `in`, `table`,
     `display`, `keypad` and the rest. The README does not list them,
     and the message is "Invalid byte variable". **Fixed:** the
     message says so, and the README lists the eleven; a test holds
     the list to the compiler's.
   - A table declared twice gets that same message. **Fixed.**
   - A misspelt `end` after `stop` is called unreachable. **Fixed:**
     it is an unknown statement.
   - `keypad.read ()` with a space is refused, where spacing is free
     everywhere else. A table's first index must be the character
     `0`, and `$0` is refused. **Fixed:** both are taken.
   - A file with no statement in it is reported at a line past its
     end. **Fixed:** it is refused as a whole, with no line.
   - The README says "The square table occupies 40 bytes", which is
     the whole program, 16 of them the table. It never says to press
     RES to leave `squares`, which runs for ever. **Fixed.**

Found sound, by the reviewers' own counts:

- Some 26,000 random programs, each run on the emulated board with its
  registers and flags randomised, decimal mode among them, and
  compared with an interpreter written from the README alone: no
  mismatch, and no write outside the program's variables and the
  display bytes.
- The rule that a name is assigned on every path before it is read,
  against an independent control-flow oracle over 5.7 million small
  programs.
- What the accumulator is taken to hold: 116,000 programs against a
  copy of the compiler with that shortcut off, and a program halted
  at every instruction and resumed.
- Port A's direction at every key read, in 402,000 programs.
- 700,000 malformed sources, none of which made the compiler throw
  anything but a "Line N:" error.
- The opcodes, the 127 and 128-byte edge of a branch, the 508-byte
  limit, the 96 variables, and the listing against the binary on
  1,102 programs.
- Every checkable claim in the README but the one above.
- The README's own instructions on the page as served, in headless
  Chrome: the tape through the file picker, the LOAD and the RUN
  keyed on the board, 64 for A and E1 for F, and the game played
  through to `DEAD 01`. The log had this down as not tried.

Not verified: that 64tass accepts the listing, since it is not
installed. Codex reports that a copy it had built assembled three
listings to the compiler's bytes; the session that ran the check did
not run it. Nor a real board, and with it a real 8255A, which clears
its output latches when a mode word is written, where the emulator
does not. (Since #75, on 2026-12-10, the emulator does.)

The owner's decisions on it, the same day: record this; bring the
random-program tester and the oracle into `tests/`, as a net under
the front end before it is reworked; fix findings 1, 2 and 5, each in
its own commit with a test; and give finding 3 a note in the README.
Finding 4 is left as it is.
