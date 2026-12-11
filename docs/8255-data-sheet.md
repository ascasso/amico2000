# The 8255 Data Sheet: What the Emulator Takes From It

The AMICO 2000's keyboard, displays and cassette interface all hang on one
Intel 8255 at `$FD00-$FD03`. Most of what the emulator does with it is taken
from the board's own ROMs and the supplement's schematic. A few facts are the
chip's and not the board's, and this file records where each was read, with
the links, so that nobody has to take them on trust or look them up again.

Checked on 2026-11-21; the bit set/reset of Port C read on 2026-12-08.

## The Source to Use

Intel, *8255A/8255A-5 Programmable Peripheral Interface*, August 1991, order
number 231308-003, pages 3-100 onward of the data book it was printed in.

- Scan: `https://www.seriss.com/opcs/a800/parts/8255A-5.pdf` (24 pages, images
  with no text layer; it was read page by page)

This is Intel's own sheet. It is a later printing than the board, which dates
from 1978, of the same part.

## What It Says

Quoted as printed, with the page of the data book.

| Fact | Where | The sheet's words |
| --- | --- | --- |
| A reset leaves every port an input | 3-102, "(RESET)" | "A "high" on this input clears the control register and all ports (A, B, C) are set to the input mode." |
| Inputs float | 3-104 | "all 24 lines will be in the high impedance state" |
| A mode word clears the outputs | 3-104 | "All of the output registers, including the status flip-flops, will be reset whenever the mode is changed." |
| Bit 4 of a mode word is Port A's direction | 3-104, Figure 6, Mode Definition Format | "PORT A 1 = INPUT 0 = OUTPUT", on D4, with "MODE SET FLAG 1 = ACTIVE" on D7 |
| Bit 1 is Port B's, bits 3 and 0 are Port C's halves | the same figure | Port B on D1; "PORT C (UPPER)" on D3 and "PORT C (LOWER)" on D0, each "1 = INPUT 0 = OUTPUT" |
| A control word with bit 7 clear sets or clears one line of Port C | 3-104, Single Bit Set/Reset Feature; 3-105, Figure 7, Bit Set/Reset Format | "Any of the eight bits of Port C can be Set or Reset using a single OUTput instruction." The figure: "BIT SET/RESET FLAG 0 = ACTIVE" on D7, D6-D4 "DON'T CARE", "BIT SELECT" on D3-D1 (B2, B1, B0), "BIT SET/RESET 1 = SET 0 = RESET" on D0 |
| Mode 0 outputs hold their value | 3-105, Mode 0 Basic Functional Definitions | "Outputs are latched." "Inputs are not latched." |
| The control register cannot be read | 3-102 | "No Read operation of the Control Word Register is allowed." |
| The pins | 3-103, Pin Configuration | PA7 is pin 37; PB0 to PB7 are pins 18 to 25; RESET is pin 35 |

## What the Emulator Does With Each

- **Reset.** `Amico2000.res()` clears the ports and sets `pia.portAInput`,
  as the sheet has it. The board ties the 8255's RESET to the CPU's.
- **Port A's direction.** Taken from bit 4 of a mode word. The ROMs agreed
  before the sheet was read: they write only `$89` and `$99`, which differ in
  that bit alone. Only the phase LEDs depend on it.
- **Port B's and Port C's directions.** Taken from bits 1, 3 and 0 since
  2026-12-08, when the supplement's Caccia al numero (page 107) was found
  to write `$92`: Port C an output for a loudspeaker, Ports A and B inputs.
  Port B set to input lets its lines float. Six of them go to TTL, which
  reads a floating input as high: the 74LS145 gets 15 and lights no digit
  and selects no key row, the LEDs' gates see bit 7 high, and the latch's
  clear sees bit 0 high. PB5 and PB6 go only to REG IN, through R39 and
  R40 to R41 and ground, which pulls them low: the recorder hears level
  0. So the emulator gives the board `$9F`, and reading `$FD01` gives the
  same.
  Port C's lines that are outputs and high are what the loudspeaker hears
  (`AGENTS.md`, The Loudspeaker on Port C). A reset leaves all three ports
  inputs, so a program that drives Port B without first writing a mode word
  selects nothing; the monitor's `$FEDA` writes `$99` before anything else.
  That floating lines read high is TTL's behaviour, and that REG IN's
  pull them low is the schematic's; neither is this sheet's fact, and
  neither is seen on a board.
- **Port C's bit set/reset.** Modelled since 2026-12-08, when a review on
  Claude Fable noticed that a word with bit 7 clear did nothing: it sets
  or clears the line its bits 3-1 name, and the loudspeaker hears it if
  the line is an output. Neither ROM writes one; Caccia al numero does
  not either.
- **The pins.** The supplement's schematic (page 28) labels the 8255 by pin
  number, and these are what turn its pins 37, 18, 23, 24 and 25 into Port A
  bit 7 and Port B bits 0, 5, 6 and 7. See Cassette Sound Format in
  `AGENTS.md`.
- **A mode word clears the outputs.** A mode-set write to `$FD03` clears
  the output latches of Ports A, B and C (#75). A bit set/reset word does
  not clear them. The sheet says only "whenever the mode is changed"; the
  emulator clears them at every mode-set word, the same mode written again
  included. That is a reading of the sheet, taking any mode-set word to
  set the mode afresh, and has not been seen on a chip. Neither ROM
  depends on the clearing: each writes the ports afresh after every mode
  word.
- **The control register cannot be read.** `$FD03` returns `$FF` as a
  placeholder; the value on the undriven bus remains to be modelled (#99).
  Nothing in the ROMs reads it.
- **Reading Port A does not depend on its direction.** It always returns the
  key columns and the cassette latch. The ROMs read it only as an input. The
  supplement's La tombola elettronica (page 51) reads it as an output, on a
  number already drawn; the emulator gives it the keys there, and whether a
  real chip does is not known (#88).
- **Reading Port C does not depend on its direction either.** It returns
  the last value written. On the chip an input port reads its pins: open
  on the board as it is, low with the supplement's loudspeaker wired to
  ground. Nothing known reads Port C.

The last two are differences from the chip. One program depends on a read:
La tombola elettronica reads
Port A while it is an output. What a real 8255A returns there, its output
latch or the pins, has not been looked up, so whether the game as printed
has a fault that the emulator hides is not known (#88).

## Other Copies, and Why Not to Use Them

These came up first in a search and were cited before the scan above was
found. They are kept here because they were cited.

- `https://lwlin.me.berkeley.edu/me102B/8255.pdf` is a print of a web page
  that retyped the data sheet, not the sheet. It has the reset and mode-word
  sentences word for word, but under Mode 0 it reads "Outputs are not
  latched", which is the opposite of what Intel printed. Do not quote it.
- `https://flex.phys.tohoku.ac.jp/riron/vhdl/up1/altera/ds/ds8255.pdf` was
  listed by the search. It refused the connection when it was fetched, so
  nothing in this file rests on it.
- `https://en.wikipedia.org/wiki/Intel_8255` agrees on the reset and on the
  direction bits and says nothing about a mode word clearing the outputs.
