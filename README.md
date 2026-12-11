# AMICO 2000 Web Emulator

A browser-based emulator for the Italian AMICO 2000 home computer (ASEL Milano, 1978).

**Run it in your browser: [ascasso.github.io/amico2000](https://ascasso.github.io/amico2000/)**

[![The AMICO 2000 board as the emulator draws it: the 6502 and its PROMs on the left, six seven-segment displays reading 0000 00 on the right, and the function and hex keys beneath them](docs/images/amico2000-board.png)](https://ascasso.github.io/amico2000/)

*The board as the emulator draws it, with the monitor running: a drawing,
measured part by part from photographs of two surviving boards. On the site
its keys work.*

The AMICO 2000 lives again. 🇮🇹💾✨

## 🚀 Quick Start

1. Open `index.html` in any modern web browser
2. Press **ESC** (or click RES) to hand control to the monitor
3. Use the hex keypad to enter programs
4. Press **Enter** (or click RUN) to run

See [How to use the AMICO 2000](guide.html) for a walkthrough of the controls,
program entry, supported file formats, and cassette LOAD/SAVE.

You can also write a program in [Amico](compiler/README.md), a small language
made for this board, on [its own page](amico.html): the page compiles it in the
browser, shows each line beside the instructions it became, and puts it in the
emulator's memory, or gives the bytes to key in on a real board and a sound for
its cassette interface. The same compiler runs under Node.js on the command
line. Amico is new: it was written for this project in 2026 and is not ASEL's
software. Among its examples are fourteen games of the 1980 Sperimentare
supplement written again in it, the Calcolatrice elettronica and a timed
hexadecimal drill, Operazioni aritmetico-logiche. The games are the
lunar lander, Filetto (tic-tac-toe),
Battaglia navale, Asteroidi, a slot machine, Duesette, Caccia al numero,
Il labirinto (a maze), Il gioco del 21 (twenty-one), 21 fiammiferi (a game
of matches), La tombola
elettronica, the program on the kit's cassette, the master mind that
ends Capitolo VI, La corsa dei cavalli (a horse race) that ends
Capitolo VII, and the tiro al bersaglio (target shooting) that ends
Capitolo IX. Each says at its top what
it does differently from the original. A program longer than 508 bytes
goes on past the interrupt vectors at `$03FC` into the second kilobyte, as
Il gioco del 21 and the calculator do, and needs the RAM expansion on a
real board.

**In italiano.** Il sito è anche in italiano: un browser impostato sull'italiano
apre la pagina in italiano, e in alto a destra c'è il collegamento per cambiare
lingua. La guida è [Come si usa l'AMICO 2000](guida.html).

The site is in English and Italian. A browser set to Italian opens the page in
Italian, and a link in the top right corner switches. This README and the rest
of the repository's documents are in English.

## 📁 Project Structure

```
amico2000/
├── index.html          # Main page: the board, drawn from photographs of real ones, and the bench controls
├── guide.html          # User guide and file-format reference
├── guida.html          # The same guide in Italian
├── amico.html          # The page where Amico is written and compiled
├── cpu6502.js          # Complete 6502 CPU emulator
├── amico2000.js        # Amico 2000 machine emulation
├── display.js           # SVG 7-segment display renderer
├── tape-audio.js        # The cassette as sound: WAV codec and emulated recorder
├── lang.js              # The page's two languages, English and Italian
├── main.js              # Application initialization
├── compiler/            # Amico and its compiler, amicoc
├── editor/              # The scripts of the Amico page
├── tests/               # Dependency-free regression tests
│   └── fixtures/        # Pinned third-party test suites
├── docs/                # Engineering logs and reference notes
│   └── images/          # The picture of the board at the top of this file
└── README.md           # This file
```

## ⌨️ Keyboard Mappings

| Amico Key | PC Key |
|-----------|--------|
| 0-9, A-F  | 0-9, A-F |
| AD        | ↑ (Arrow Up) |
| DA        | ↓ (Arrow Down) |
| ↑ (increment) | + or = |
| RUN       | Enter or G |
| REG       | R |
| RES       | Escape or Backspace |
| HLT       | H |

Each key reaches the monitor as the code its ROM expects: the emulator's key
matrix follows the monitor's own decode routine, and
`tests/keyboard-matrix.test.js` checks every key against it. HLT is not part
of that matrix. On the board it is wired to the processor's NMI line, and so
it is here: it interrupts a running program, the monitor shows the address it
had reached with the registers saved, and RUN takes it up again. A program
can also take the interrupt for itself; the user guide has both.

The NOR/SS slide switch above RES works too. Click it across to SS and each
RUN executes one instruction of your program and comes back to the monitor
showing the address of the next, with the registers there to be read.

RES is wired the way it is on the real board: it drives the processor's reset
line rather than sitting in the scanned key matrix (#30). So it stops whatever
is running at any moment, even a program that never reads the keyboard, or one
that has crashed the processor on an illegal opcode, and hands control back to
the monitor. Your program and anything you typed into RAM are left alone.

The **Cold reset** button under Bench controls is the harder one: it clears all
of RAM the way switching the board off and on does. Reach for it if a program
has overwritten the monitor's RAM-resident interrupt vectors at $03FC-$03FF,
which RES does not restore because on the real machine it cannot. HLT goes
through the first of them, so that is also how to get HLT back after a
program has pointed it somewhere of its own.

## 🎮 How to Use

On a phone or a tablet held upright the page gathers the displays, lamps,
switch and keys into one column at the top, sized for a finger, with a
picture of the whole board beneath. On a computer, or a phone or tablet
turned sideways, the board is used as drawn.

The AMICO 2000 Monitor ROM uses a state machine — follow the exact sequence for your task.

### Initial Setup

Press **RES** (Escape) to hand control back to the monitor. RAM is preserved;
use **Cold reset** under Bench controls if you want a cleared machine.

### Data Entry Mode (DA)

1. Press **DA** (Arrow Down) to enter data mode
2. Type 2 hex digits (e.g., `E A` for byte $EA)
3. Press **+** (Plus) to increment address and continue
4. Repeat steps 2-3 for each byte

Example: `DA → E A → + → E A → + → F0`

### Address Entry Mode (AD)

1. Press **AD** (Arrow Up) to enter address mode
2. Type 4 hex digits (e.g., `0 0 2 0` for address $0020)
3. Press **DA** (Arrow Down) to switch to data mode
4. Type 2 hex digits for the first data byte
5. Press **+** to continue entering data at subsequent addresses

Example: `AD → 0 0 2 0 → DA → E A → + → F0`

### Running Programs

1. Enter your program at the desired address
2. Press **AD**, then enter the start address
3. Press **RUN** (Enter) to run

### Recalling the Program Counter

- Press **REG** (R) to set the address display to the program counter saved
  at $00F6/$00F7. The manual uses it to restart a program: put its start
  address in $00F6/$00F7 once, then **REG** followed by **RUN** reruns it.

### ⚠️ Important Notes

- Hex digits go into the address after **AD** and into the byte at that
  address after **DA**; each digit shifts in from the right. Press **AD** or
  **DA** at any time to switch.
- If a program does not return to the monitor, press **RES**.
- Pressing **+** advances to the next address in memory; holding it repeats.

## 💾 Loading ROMs And Tapes

Nothing needs loading: the monitor ROM (IC9) and the cassette ROM (IC10) are
built in and fitted when the page opens. Click the **Load ROM or tape** button
under Bench controls only to replace one of them, import a tape, or load a
program:
- **prom.ic9** - Monitor ROM (replaces the built-in one at $FE00)
- **prom.ic10** - Cassette ROM (replaces the one fitted at $FB00-$FCFF; a
  PROM dump in chip order, so its first half appears at $FC00 and its second
  half at $FB00)
- **.amtape** - Mock cassette tape image for the IC10 LOAD routine; the file
  format is described in [docs/amtape-format.md](docs/amtape-format.md)
- **.wav** - A sound recording of an AMICO 2000 cassette; every program found
  in it is imported for the IC10 LOAD routine
- Other `.bin` files - Loaded as programs at $0000

The cassette ROM is fitted at startup, and its entry points are intercepted
at $FBBC (SAVE) and $FC54 (LOAD). This provides file-backed cassette behavior without running the
original routines against a tape signal. As on the original, control then returns to the
monitor at $FE22 rather than through an `RTS`. Use `debug.saveTape()` after running the cassette
SAVE routine to download the most recent mock tape image.

Under Bench controls, **Cassette: Real time** turns the interception off. LOAD
and SAVE are then the original routines working on an emulated recorder, in the
time the real machine took, about seven seconds to LOAD a short program and
thirteen to SAVE one, with the displays dark and the phase LEDs D4-D7 lit as
the manual describes.
**Instant** is the default.

The four LEDs are not only the cassette's. A program of your own can light
them at either setting, as it could on the board; the
[guide](guide.html#leds) has two short ones to key in.

Tapes can also be read and written as sound. Loading a `.wav` recording of a
cassette imports the programs on it, and `debug.saveTapeAudio()` downloads the
most recent save as the sound the board would have sent to the recorder. The
format was worked out from the cassette ROM and the schematic and is checked
against the ROM's own routines running in the emulator; it has not yet been
tried on a recording of a real tape or played to a real board.

The original Sperimentare supplement documents the cassette workflow in
Chapter V, "L'uso del registratore a cassette":

- `IC10` contains the cassette management ROM at $FB00-$FCFF.
- The hardware recorder connections are `GND`, `IN` (to recorder microphone
  input), and `OUT` (from recorder speaker output).
- Tape data is recorded at about 300 bit/s, so a 1KB program takes roughly
  45 seconds including leader/trailer sections.
- The tape record layout is: leader, start byte, program identifier, load
  address, byte count, program data, checksum, trailing leader.
- LOAD uses PC $FC54. Parameters are stored in zero page: $0000 is the program
  identifier, $0001 is the low byte of the desired load address, and $0002 is
  the high byte. Setting $0002 to $FF loads at the address recorded on tape.
- SAVE uses PC $FBBC. Parameters are stored in zero page: $0000/$0001 is the
  start address, $0002/$0003 is the end address, and $0004 is the program
  identifier.

## 🔧 Technical Details

### Memory Map

| Address | Content |
|---------|---------|
| $0000-$03FF | RAM (1KB standard) |
| $0400-$07FF | RAM (1KB expansion; the board drawn on the page has it) |
| $FB00-$FCFF | Cassette ROM (fitted at startup, read-only) |
| $FD00-$FDFF | 8255 PIA (I/O, partially decoded) |
| $FE00-$FFFF | Monitor ROM (read-only) |

Both PROM regions ignore writes from the running program, the way chips with no
write line do on the real board (#31). A `STA $FE00` is decoded and discarded
rather than patching the monitor, and that includes the $FFFA-$FFFF interrupt
and reset vectors, so Reset can always bring the machine back to the monitor.
Replacing a PROM is a separate, deliberate act: use the ROM file loader, or
`amico.loadMonitorROM()` / `amico.loadCassetteROM()` from the console.

### 8255 PIA Ports

The 8255 PIA exposes four registers at $FD00-$FD03. AMICO 2000 address
decoding is intentionally modeled as partial, so any address in $FD00-$FDFF
aliases back to those four registers using the low two address bits.

- **$FD00, $FD04, ...** (Port A): Display segments / Keyboard data
- **$FD01, $FD05, ...** (Port B): Digit select / Control
- **$FD02, $FD06, ...** (Port C): Expansion port
- **$FD03, $FD07, ...**: 8255 Control register

### CPU

- MOS 6502 @ 1MHz (emulated)
- All documented opcodes implemented
- BCD mode supported
- Accurate flag handling — the core passes the Klaus Dormann 6502 functional
  test suite, which exercises every documented NMOS opcode in every addressing
  mode. See [Testing](#-testing).

## 🐛 Debug Console

Open browser DevTools (F12) and use:

```javascript
// Dump memory
debug.mem(0x0000, 16)

// Show CPU state
debug.state()

// Access emulator directly
amico.cpu.PC        // Program Counter
amico.cpu.A         // Accumulator
amico.readMemory(0xFE00)  // Read memory
```

## 🧪 Testing

The checks are dependency-free and run on Node with no build step, no test
framework, and no network access:

```bash
node --test tests/          # everything
```

That includes the **Klaus Dormann 6502 functional test suite**, which the CPU
core passes — every documented NMOS opcode in every addressing mode, with heavy
emphasis on the status flags. It is vendored and pinned in
`tests/fixtures/6502-functional/`, so it needs no download and no assembler, and
it adds about 0.6s to the run. To run just that suite:

```bash
node --test tests/cpu6502-functional.test.js
```

A passing run means the instruction set is sound. It does **not** cover external
interrupt behaviour, NMOS decimal flag semantics, instruction timing,
undocumented opcodes, or any AMICO 2000 hardware. See
[`docs/6502-conformance.md`](docs/6502-conformance.md) for the full picture and
for how to diagnose a failure.

Alongside it, targeted checks protect each CPU fix the project has made, in the
areas the functional suite cannot reach — the physical layout of stack and
interrupt frames, decimal flag semantics swept across every valid BCD operand
pair, and the per-instruction cycle counts for all 151 documented opcodes.

## 📚 History

The **AMICO 2000** (Advanced MIcro COmputer) was published in the Italian
electronics magazine "Sperimentare" starting December 1978. It was designed
by ASEL (Milano) and sold as a kit for hobbyists to build.

Features:
- MOS 6502 CPU @ 1MHz
- 1KB RAM (expandable to 2KB)
- 512 bytes Monitor ROM
- 6 seven-segment LED displays
- Hexadecimal keypad (23 keys)
- Optional cassette interface (fitted in the emulator)
- Expansion bus for additional boards

### Original documentation

Scans on the Internet Archive:

- [Sperimentare, December 1978](https://archive.org/details/Sperimentare_1978_12/page/n19/mode/2up):
  the AMICO 2000's first appearance in the magazine
- [Sperimentare, May 1980 supplement](https://archive.org/details/Sperimentare_1980_05_supplemento):
  the AMICO 2000 manual, including the monitor keys and the cassette chapter
- [Istruzioni per il montaggio](https://archive.org/details/amico2000istruzionimontaggio):
  the kit's assembly instructions
- [Il BASIC del sistema AMICO 2000](https://archive.org/details/amico2000basic/)
- [MePC, page 44](https://archive.org/details/MePC011/page/44/mode/2up)

## 🙏 Credits

- **Original Design**: ASEL Milano, 1978
- **Documentation**: Sperimentare magazine
- **Preservation**: ComputerHistory.it, for its
  [page on the AMICO 2000](https://computerhistory.it/computer/asel/amico-2000)
  and its account of
  [rebuilding one](https://computerhistory.it/retrocomputing/retro-ricostruzioni/amico-2000),
  which is where the PROM images come from
- **Emulator**: Andrea Scasso, 2025

## 📄 License

MIT License - See source files for details.

The original AMICO 2000 ROM is included for preservation purposes.

## ⚠️ Known Limitations

1. **Background Tab Throttling**: Modern browsers throttle `requestAnimationFrame` when the tab is in the background. The emulator will pause or slow down significantly if you switch tabs. This is by design to save battery/CPU.

2. **Keyboard Ghosting**: The emulator does not simulate keyboard matrix ghosting that occurs on real hardware when pressing multiple keys simultaneously. For normal operation this doesn't matter, but some edge cases may behave differently.

3. **Timing Accuracy**: The emulator runs at approximately 1MHz but is not cycle-accurate: each instruction is charged its documented total, with no model of what happens within it. Those per-instruction totals are checked for all 151 documented opcodes, including page-crossing and branch penalties. This is sufficient for the monitor ROM and simple programs. The functional test suite the core passes never looks at cycles, so it says nothing about timing either way.

4. **Untested CPU Areas**: External interrupt *delivery* under load, decimal arithmetic with invalid BCD operands, and undocumented opcodes remain uncovered. Decimal flag semantics and per-instruction timing are covered by targeted checks even though the conformance suite does not reach them. See [`docs/6502-conformance.md`](docs/6502-conformance.md).

5. **Displays**: The displays show what a board's eye would see: each
   segment lit for at least a hundredth of the last sixtieth of a second,
   one frame of the page ([#62](https://github.com/ascasso/amico2000/issues/62)).
   Four quirks remain:
   - brightness is not shown;
   - a dark spell shorter than about two frames is not always seen. The
     monitor's blink at a key press is drawn at every press, for one
     frame, but a page that draws fewer than sixty frames a second can
     miss even a dark spell of two;
   - a segment dark for longer than about a frame between two lightings
     flickers at the page's frame rate, unevenly; one dark for less is
     drawn steady, however slow the scan;
   - a digit that changes faster than a frame shows its patterns laid
     over one another, as the eye sees them on a board.

6. **Interrupt Vectors at Power-On**: The emulator starts the vectors at
   `$03FC-$03FF` with values of its own, `$FE00` for HLT and `$FE30` for
   `BRK`, so HLT works without keying anything. A real board's RAM powers
   up with arbitrary contents, and the manual has the user key the vectors
   first ([#63](https://github.com/ascasso/amico2000/issues/63)).

What is still open, these included, is tracked as
[GitHub issues](https://github.com/ascasso/amico2000/issues), one to a
piece of work.
