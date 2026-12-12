# Manual Content Catalog

This catalog is a first-pass inventory from the embedded OCR layer. Italian
headings are kept in the original language; English notes explain why each
section matters to the emulator project.

## Main Contents

| Manual heading | Printed page | Project relevance |
| --- | ---: | --- |
| `CAPITOLO I - Cosa è un microelaboratore` | 9 | General introduction and AMICO 2000 overview. |
| `CAPITOLO II - Il linguaggio del microelaboratore` | 15 | Programming model, 6502 instruction introduction, program counter. |
| `CAPITOLO III - Montaggio e collaudo del microelaboratore` | 21 | Hardware architecture, assembly, first programs, key descriptions. |
| `CAPITOLO IV - Il sistema di indirizzamento` | 35 | Addressing, zero page, memory map, early AMICO exercises. |
| `CAPITOLO V - L'uso del registratore a cassette` | 43 | Cassette interface and software behavior: IC10 at $FB00-$FCFF, LOAD at $FC54, SAVE at $FBBC, zero-page parameters, 300 bit/s tape rate, GND/IN/OUT wiring, and the tape record layout. Pages 47 and 48 describe La tombola elettronica, program 02 on side 2 of the kit's cassette, before the chapter's Software and Esercitazione, and page 51, its last printed page, prints its bytes; transcribed in `listings/`. |
| `CAPITOLO VI - I numeri negativi` | 53 | Arithmetic, status flags, branching, indexed addressing, games. Page 62, its last, prints Programma 2, the master mind, and how to play it; transcribed in `listings/`. |
| `CAPITOLO VII - Registro indice Y e Stack Pointer` | 63 | Y register, stack pointer, subroutines, shift/rotate, multiplication. Page 73, near its end, describes a game, La corsa dei cavalli, and page 74 prints its bytes; transcribed in `listings/`. |
| `CAPITOLO VIII - Uso della porta utente` | 75 | 8255 usage, display and keyboard monitor routines, interrupts, single step. |
| `CAPITOLO IX - Ultime istruzioni di indirizzamento` | 87 | Remaining addressing modes and target-practice example. Page 89, its last, prints the tiro al bersaglio, its bytes and how to play it; transcribed in `listings/`. |
| `CAPITOLO X - Il Listing del monitor` | 91 | Monitor listing, labels, vectors, display/key routines. High-value emulator reference. |
| `APPENDICE 1 - Sommario istruzioni 6502` | 95 | Italian 6502 instruction summary. Useful for historical documentation, less important than external CPU conformance tests. |
| `APPENDICE 2 - Programmi applicativi per il microcomputer AMICO 2000` | 97 | Main source of runnable example programs for emulator validation. |

## Appendix 2 Program Targets

These titles are extracted from the manual and should be verified visually before
creating runnable program assets.

| Italian title | Printed page | Start address observed | Notes |
| --- | ---: | --- | --- |
| `Calcolatrice elettronica` | 97 | `04DC` entry point, listing begins at `0200` | Calculator of five decimal digits and a sign, with a memory, OVR and ERROR; 1,120 bytes, so it needs the RAM expansion. Transcribed in `listings/`. |
| `Operazioni aritmetico-logiche` | 100 | `0200` | A timed hexadecimal drill in five operations. Transcribed in `listings/`. |
| `Traduzione da notazione binaria in esadecimale e viceversa` | 101 | `0200` | Binary/hex conversion exercise; OCR is noisy in the listing. |
| `Asteroidi` | 102 | `0200` | Game using display segments for an asteroid field. |
| `21 fiammiferi` | 103 | `0200` | Matchstick game against AMICO 2000. Transcribed in `listings/`. |
| `Il gioco del 21` | 104 | `0200` | Blackjack against the board, with tokens; Butterfield's Blackjack for the KIM-1. Title confirmed on the scan; transcribed in `listings/`. |
| `Il labirinto` | 105 | `0200` | A maze seen a column at a time; Butterfield's Multi-Maze for the KIM-1. Transcribed in `listings/`. |
| `Duesette` | 106 | `0200` | Make the right data digit's segments the left's, key by key. Title confirmed on the scan; transcribed in `listings/`. |
| `Caccia al numero` | 107 | `0200`, relocatable | A number found by ear, through a loudspeaker on Port C; transcribed in `listings/`. |
| `Atterraggio lunare` | 108 | `0200` | Lunar landing game with altitude, velocity, fuel, and keypad thrust. |
| `Filetto` | 109 | `0100` and `0200` sections | Tic-tac-toe style game against the computer. |
| `Battaglia navale` | 110 | `0200` | Battleship-style game on an 8 x 8 sea. Title confirmed on the scan. |
| `Slot machine` | 111 | `0200` | Slot machine game with token counter and segment combinations. |

## High-Value Technical Extraction Targets

- `Tabella 6 - DESCRIZIONE DEI TASTI FUNZIONALI DELL'AMICO 2000`: compare with current keyboard handling and comments.
- `Tabella 7 - PROGRAMMA PER ESEGUIRE UNA OPERAZIONE DI SOMMA`: first small program candidate.
- `Mappa della memoria dell'AMICO 2000/A`: compare with `AGENTS.md` and emulator memory map.
- Cassette chapter: identify monitor/cassette routines and expected user workflow.
- Monitor listing pages 91-93: compare labels, vectors, display routines, and keyboard routines against embedded ROM data.
- Appendix 2 listings: convert each verified listing into a machine-readable local format and document expected display/key behavior.

## Listing Extraction Status

Initial candidate listing files live in `docs/manual-extraction/listings/`.
They are intentionally marked `candidate` until byte values are checked against
rendered page images.

| Listing file | Source page | Status |
| --- | ---: | --- |
| `somma-000a.hex` | 31 | candidate |
| `somma-carry-0201.hex` | 36 | candidate |
| `clear-page-zero-range-0200.hex` | 59 | verified |
| `trasformazione-complemento-due-0200.hex` | 62 | candidate |
| `master-mind-0200.hex` | 62 | verified; starts at 02A0, and can choose a number with a digit twice |
| `21-fiammiferi-0200.hex` | 103 | verified; won only by opening with 2 |
| `atterraggio-lunare-0200.hex` | 108 | verified |
| `filetto-0100.hex` | 109 | verified; crashes as printed |
| `battaglia-navale-0200.hex` | 110 | verified |
| `asteroidi-0200.hex` | 102 | verified; its field runs into its code |
| `slot-machine-0200.hex` | 111 | verified |
| `duesette-0200.hex` | 106 | verified |
| `caccia-al-numero-0200.hex` | 107 | verified |
| `gioco-del-21-0200.hex` | 104 | verified; stops at its start as printed |
| `labirinto-0200.hex` | 105 | verified |
| `tombola-0200.hex` | 51 | verified; starts at 0230, not at its first byte |
| `calcolatrice-0200.hex` | 98-99 | verified; starts at 04DC, and a sum can be 256 out or pass 99999 |
| `operazioni-aritmetico-logiche-0200.hex` | 100 | verified, halts after RIPETI as printed |
| `corsa-dei-cavalli-0200.hex` | 74 | verified; its keys are not the page's |
| `tiro-al-bersaglio-0200.hex` | 89 | verified; the function keys do not fire, though the page says any key does |
