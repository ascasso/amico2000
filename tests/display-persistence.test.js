'use strict';

// The board has no display latch: a digit is alight only while it is being
// driven, and the six stay visible because the monitor scans them every few
// milliseconds. The emulator used to keep the last pattern each digit was
// given for ever, so a display that is dark on the board, under a program
// that does not scan it or during the cassette routines (#20), stayed frozen
// on the page. Then it showed a digit for a tenth of a second after it was
// last driven, with the last pattern it was given. Now it shows what the eye
// would: each segment lit for at least a hundredth of the last sixtieth of a
// second (#62). The games of the supplement that showed what this was for
// are in tests/manual-games.test.js; here are the monitor and programs made
// to try one thing each.

const test = require('node:test');
const assert = require('node:assert/strict');

const { Amico2000, bootedMachine } = require('./helpers/machine');

const ms = (amico, n) => amico.cpu.run(1000 * n);  // 1 MHz
const lit = (amico) => amico.getDisplay().filter((pattern) => pattern !== 0).length;

/** Start the program at $0200 from the keypad, as a user does: AD 0200 RUN. */
function runFromKeypad(amico) {
    ms(amico, 50);
    for (const key of ['ArrowUp', '0', '2', '0', '0', 'Enter']) {
        amico.keyDown(key);
        ms(amico, 80);
        amico.keyUp(key);
        ms(amico, 80);
    }
}

test('an idling monitor keeps all six digits lit', () => {
    const amico = bootedMachine();
    ms(amico, 100);
    assert.equal(lit(amico), 6);
    assert.deepEqual(amico.getDisplay(), amico.display, 'and what is lit is what was driven');
});

test('the displays go dark under a program that does not scan them', () => {
    const amico = bootedMachine();
    amico.cpu.memory.set([0x4C, 0x00, 0x02], 0x0200);   // JMP $0200
    runFromKeypad(amico);
    assert.ok(amico.cpu.PC >= 0x0200 && amico.cpu.PC <= 0x0202, 'the program must be running');

    ms(amico, 2 * Amico2000.DISPLAY_WINDOW_CYCLES / 1000);
    assert.equal(lit(amico), 0, 'nothing has driven a digit for two frames');
    assert.equal(amico.getDisplayHex(), '00 00 00 00 00 00');
    assert.ok(amico.display.some((pattern) => pattern !== 0), 'the last patterns driven are still on record');

    // RES hands the board back to the monitor, which starts scanning again.
    amico.res();
    assert.equal(lit(amico), 0, 'RES itself blanks the displays');
    ms(amico, 50);
    assert.equal(lit(amico), 6);
});

test('a digit that a program selects and leaves on stays lit', () => {
    const amico = bootedMachine();
    amico.cpu.memory.set([
        0xA9, 0x89, 0x8D, 0x03, 0xFD,   // LDA #$89 / STA $FD03   Port A as an output
        0xA9, 0x06, 0x8D, 0x00, 0xFD,   // LDA #$06 / STA $FD00   segments b and c: a 1
        0xA9, 0x09, 0x8D, 0x01, 0xFD,   // LDA #$09 / STA $FD01   the leftmost digit
        0x4C, 0x0F, 0x02                // JMP $020F
    ], 0x0200);
    runFromKeypad(amico);

    ms(amico, 5 * Amico2000.DISPLAY_WINDOW_CYCLES / 1000);
    assert.deepEqual(amico.getDisplay(), [0x06, 0x00, 0x00, 0x00, 0x00, 0x00],
        'driven without a pause, it never goes dark; the other five do');
});

test('a digit lights whatever Port B bit 0 is, as the 74LS145 has it', () => {
    // PB1-PB4 alone choose the digit; bit 0 is the cassette latch's clear.
    // The supplement's Slot machine (page 111) drives its digits with $0A to
    // $12, bit 0 low, and the emulator once showed them dark. Bit 7 is the
    // LEDs' and plays no part in it either.
    for (const [portB, digit] of [[0x0A, 1], [0x0B, 1], [0x12, 5], [0x13, 5], [0x8A, 1]]) {
        const amico = bootedMachine();
        amico.cpu.memory.set([
            0xA9, 0x89, 0x8D, 0x03, 0xFD,   // LDA #$89 / STA $FD03
            0xA9, 0x06, 0x8D, 0x00, 0xFD,   // LDA #$06 / STA $FD00
            0xA9, portB, 0x8D, 0x01, 0xFD,  // LDA #portB / STA $FD01
            0x4C, 0x0F, 0x02                // JMP $020F
        ], 0x0200);
        runFromKeypad(amico);
        ms(amico, 5 * Amico2000.DISPLAY_WINDOW_CYCLES / 1000);
        const expected = [0, 0, 0, 0, 0, 0];
        expected[digit] = 0x06;
        assert.deepEqual(amico.getDisplay(), expected, `Port B $${portB.toString(16)}`);
    }
});

test('the key rows and the monitor\'s resting Port B light no digit', () => {
    // Port A as an output with a pattern on it, and Port B at each value
    // that selects no digit: the three key rows, output 3, which goes
    // nowhere, and two the cassette's SAVE routine writes.
    for (const portB of [0x01, 0x03, 0x05, 0x07, 0x00, 0xE1]) {
        const amico = bootedMachine();
        amico.cpu.memory.set([
            0xA9, 0x89, 0x8D, 0x03, 0xFD,
            0xA9, 0x06, 0x8D, 0x00, 0xFD,
            0xA9, portB, 0x8D, 0x01, 0xFD,
            0x4C, 0x0F, 0x02
        ], 0x0200);
        runFromKeypad(amico);
        ms(amico, 5 * Amico2000.DISPLAY_WINDOW_CYCLES / 1000);
        assert.equal(lit(amico), 0, `Port B $${portB.toString(16)}`);
    }
});

test('a key pressed blinks the displays once, as the monitor waits out its bounce', () => {
    // While it waits out a key's bounce the monitor stops scanning, its
    // longest pause, and on the board the displays blink: each digit is dark
    // for some 30,750 cycles, and all six together for some 27,300. The page
    // shows what was lit in the last sixtieth of a second (#62), so looked at
    // every millisecond they are all dark for that pause less a frame, 10 or
    // 11 ms, once at each press and never while the key is held or let go.
    // They used to be shown lit throughout. The bounds hold the window to a
    // frame: one of 0.8 of a frame gives 14 ms, and one of 1.2 gives 8.
    const amico = bootedMachine();
    ms(amico, 50);
    for (const key of ['5', 'ArrowUp', '+', 'r']) {
        amico.keyDown(key);
        let strip = '';
        for (let t = 0; t < 400; t++) {
            ms(amico, 1);
            strip += lit(amico);
        }
        const darkRuns = strip.match(/0+/g) || [];
        assert.equal(darkRuns.length, 1, `one blink holding ${key}: ${strip}`);
        assert.ok(darkRuns[0].length >= 9 && darkRuns[0].length <= 13, `dark for ${darkRuns[0].length} ms`);
        // The digits go out and come back one at a time, in the order the
        // monitor drove them, a few milliseconds each way.
        assert.ok(strip.replace(/[06]/g, '').length <= 10, `between: ${strip}`);
        assert.match(strip, /^6+[1-5]*0+[1-5]*6+$/, `lit before and after the blink: ${strip}`);
        amico.keyUp(key);
        for (let t = 0; t < 100; t++) {
            ms(amico, 1);
            assert.equal(lit(amico), 6, `all six lit ${t} ms after letting go of ${key}`);
        }
    }
});

test('on the page, at sixty frames a second, every key pressed blinks all six displays for one frame', () => {
    // The page runs a frame's worth of the processor in one go and then
    // draws it, and a key event comes between two frames, so the monitor
    // always meets a press at the start of a frame. It stops lighting the
    // digits 8,500 to 12,700 cycles later, at whatever point of its scan
    // the press fell, and all six stay dark for some 27,300 cycles: the
    // whole of the second frame after the press, and no other. The page's
    // frame is `cyclesPerFrame`, what _runFrame() runs at sixty a second.
    for (const key of ['5', 'ArrowUp', '+', 'r']) {
        for (let phase = 0; phase < 4255; phase += 185) {
            const amico = bootedMachine();
            assert.equal(amico.cyclesPerFrame, 16667);
            amico.cpu.run(50000 + phase);
            let strip = '';
            const draw = () => {
                amico.cpu.run(amico.cyclesPerFrame);
                strip += lit(amico);
            };
            for (let n = 0; n < 3; n++) draw();
            amico.keyDown(key);
            strip += '|';
            for (let n = 0; n < 8; n++) draw();
            amico.keyUp(key);
            strip += '|';
            for (let n = 0; n < 8; n++) draw();
            assert.equal(strip, '666|60666666|66666666', `${key} pressed ${phase} cycles into the monitor's scan`);
        }
    }
});

test('looked at from any moment, the blink at a key press darkens all six at some frame in two presses of three, and three or more in nine of ten', () => {
    // As a test may look, or a page whose frames fall where they will
    // against the press: the first look comes at a moment spread evenly
    // over a frame after the press, the press at moments spread over the
    // monitor's scan. All six are dark at a look only when the frame before
    // it falls almost whole inside the 27,300 cycles they are dark together.
    // 39 and 53 of these 60.
    const frame = 16667;
    const presses = 60;
    let six = 0;
    let three = 0;
    for (let k = 0; k < presses; k++) {
        const amico = bootedMachine();
        amico.cpu.run(50000 + (k * 7919) % 4255);
        amico.keyDown('5');
        amico.cpu.run(Math.floor(k * frame / presses));
        let least = lit(amico);
        for (let n = 0; n < 5; n++) {
            amico.cpu.run(frame);
            least = Math.min(least, lit(amico));
        }
        amico.keyUp('5');
        if (least === 0) six++;
        if (least <= 3) three++;
    }
    assert.ok(six >= 36 && six <= 44, `all six dark at a frame in ${six} presses of ${presses}`);
    assert.ok(three >= 50 && three <= 57, `three or more dark at a frame in ${three} presses of ${presses}`);
});

const PORT_A = 0xFD00;
const PORT_B = 0xFD01;
const CONTROL = 0xFD03;
const SEGMENTS = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40];

/**
 * A booted board with nothing lit for a frame: the monitor's Port B moved to
 * output 3, which selects nothing, and the clock moved on past the window.
 * The monitor is not run again; the tests write the 8255 and move the clock.
 */
function quietBoard() {
    const amico = bootedMachine();
    ms(amico, 20);
    amico.cpu.write(CONTROL, 0x89);
    amico.cpu.write(PORT_B, 0x07);
    amico.cpu.cycles += 2 * Amico2000.DISPLAY_WINDOW_CYCLES;
    assert.equal(lit(amico), 0);
    return amico;
}

test('the idling monitor is seen lit at every frame for a second', () => {
    // Sampled as the page samples it, once a sixtieth of a second, at any
    // phase of the monitor's scan of 4,255 cycles.
    const amico = bootedMachine();
    ms(amico, 50);
    for (let frame = 0; frame < 60; frame++) {
        amico.cpu.run(Amico2000.DISPLAY_WINDOW_CYCLES + frame * 71);
        assert.deepEqual(amico.getDisplay(), [0x3f, 0x3f, 0x3f, 0x3f, 0x3f, 0x3f], `frame ${frame}`);
    }
});

test('a segment shows if it was lit for a hundredth of the last frame, and not for less', () => {
    const amico = quietBoard();
    const visible = Amico2000.DISPLAY_VISIBLE_CYCLES;
    assert.ok(visible > 0 && visible < Amico2000.DISPLAY_WINDOW_CYCLES / 50);
    // The leftmost digit, $09, lit with a 1 for less than that, then dark.
    amico.cpu.write(PORT_A, 0x06);
    amico.cpu.write(PORT_B, 0x09);
    amico.cpu.cycles += visible - 10;
    assert.deepEqual(amico.getDisplay(), [0, 0, 0, 0, 0, 0], 'lit now, but not for long enough yet');
    amico.cpu.write(PORT_A, 0x00);
    amico.cpu.cycles += 1000;
    assert.deepEqual(amico.getDisplay(), [0, 0, 0, 0, 0, 0], 'a flash too short to see');
    // Once more for longer: seen, and still seen while the frame holds it.
    amico.cpu.write(PORT_A, 0x06);
    amico.cpu.cycles += visible + 10;
    amico.cpu.write(PORT_A, 0x00);
    assert.deepEqual(amico.getDisplay(), [0x06, 0, 0, 0, 0, 0]);
    amico.cpu.cycles += Amico2000.DISPLAY_WINDOW_CYCLES - 2 * visible;
    assert.deepEqual(amico.getDisplay(), [0x06, 0, 0, 0, 0, 0], 'seen until the frame lets it go');
    amico.cpu.cycles += 2 * visible;
    assert.deepEqual(amico.getDisplay(), [0, 0, 0, 0, 0, 0], 'a frame later, dark');
    // A spell partly before the frame counts for its part in it, also after
    // a write has let go of the spells that ended before the frame: lit for
    // 5,000 cycles, of which the last 334 are in the frame, it is seen, and
    // with the last 100, not. Spells are let go only at a write that changes
    // what is lit, so each look here comes after one.
    amico.cpu.write(PORT_A, 0x06);
    amico.cpu.cycles += 5000;
    amico.cpu.write(PORT_A, 0x00);
    amico.cpu.cycles += Amico2000.DISPLAY_WINDOW_CYCLES - 2 * visible;
    amico.cpu.write(PORT_B, 0x07);           // no digit
    assert.deepEqual(amico.getDisplay(), [0x06, 0, 0, 0, 0, 0], '334 cycles of it in the frame');
    amico.cpu.cycles += 2 * visible - 100;
    amico.cpu.write(PORT_B, 0x09);           // the leftmost again, with nothing on it
    assert.deepEqual(amico.getDisplay(), [0, 0, 0, 0, 0, 0], 'a hundred cycles of it in the frame');
    // Bit 7 of Port A lights no segment: the board does not wire the
    // decimal points.
    amico.cpu.write(PORT_A, 0x86);
    amico.cpu.cycles += 1000;
    assert.deepEqual(amico.getDisplay(), [0x06, 0, 0, 0, 0, 0]);
    assert.equal(amico.display[0], 0x06, 'the last pattern given, for the console');
    // Asked for a shorter stretch, the share is the same: a flash of 40
    // cycles is a fiftieth of the last 2,000, and less than a hundredth of
    // a frame.
    amico.cpu.write(PORT_A, 0x00);
    amico.cpu.cycles += 2 * Amico2000.DISPLAY_WINDOW_CYCLES;
    amico.cpu.write(PORT_A, 0x5b);
    amico.cpu.cycles += 40;
    amico.cpu.write(PORT_A, 0x00);
    amico.cpu.cycles += 1000;
    assert.deepEqual(amico.getDisplay(2000), [0x5b, 0, 0, 0, 0, 0], 'in the last 2,000 cycles');
    assert.deepEqual(amico.getDisplay(), [0, 0, 0, 0, 0, 0], 'in the last frame');
    assert.deepEqual(amico.getDisplay(900), [0, 0, 0, 0, 0, 0], 'not in the last 900');
    // A longer stretch than a frame is not kept, and is taken as a frame:
    // 1,000 cycles lit are a sixteenth of it, and would be a hundred and
    // sixtieth of ten frames.
    amico.cpu.write(PORT_A, 0x4f);
    assert.equal(amico.display[0], 0x4f, 'the pattern given, at once');
    amico.cpu.cycles += 1000;
    assert.deepEqual(amico.getDisplay(10 * Amico2000.DISPLAY_WINDOW_CYCLES), [0x4f, 0, 0, 0, 0, 0]);
});

test('the threshold to the cycle: 167 cycles of a frame show and 166 do not, and of the last 2,000 cycles, 21 and 20', () => {
    // 167 is a hundredth of 16,667, rounded up. Of a shorter window the
    // share is the same: a hundredth of 2,000 cycles is 20.04, which takes
    // 21 whole ones. Each is looked at while the spell is still open, and
    // again when it is closed.
    for (const [window, seen, unseen] of [[undefined, 167, 166], [2000, 21, 20]]) {
        for (const [cycles, expected] of [[seen, 0x06], [unseen, 0x00]]) {
            const amico = quietBoard();
            amico.cpu.write(PORT_A, 0x06);
            amico.cpu.write(PORT_B, 0x09);
            amico.cpu.cycles += cycles;
            assert.equal(amico.getDisplay(window)[0], expected, `${cycles} cycles lit, open, window ${window}`);
            amico.cpu.write(PORT_A, 0x00);
            amico.cpu.cycles += 100;
            assert.equal(amico.getDisplay(window)[0], expected, `${cycles} cycles lit, closed, window ${window}`);
        }
    }
});

test('a frame begins exactly 16,667 cycles back: a bar lit for more than a frame is seen while 167 of its cycles are in the frame, and not 166', () => {
    // Lit for longer than a frame, so its spell began before the frame by the
    // time it closes; then dark. The look comes after a write that lets go of
    // the spells that ended before the frame, which must keep this one.
    const amico = quietBoard();
    const frame = Amico2000.DISPLAY_WINDOW_CYCLES;
    amico.cpu.write(PORT_A, 0x40);
    amico.cpu.write(PORT_B, 0x09);
    amico.cpu.cycles += frame + 1;
    amico.cpu.write(PORT_A, 0x00);
    assert.deepEqual(amico.getDisplay(), [0x40, 0, 0, 0, 0, 0], 'just turned off, lit the whole of the frame');
    amico.cpu.cycles += frame - Amico2000.DISPLAY_VISIBLE_CYCLES;
    amico.cpu.write(PORT_B, 0x07);           // no digit
    assert.deepEqual(amico.getDisplay(), [0x40, 0, 0, 0, 0, 0], 'its last 167 cycles in the frame');
    amico.cpu.cycles += 1;
    assert.deepEqual(amico.getDisplay(), [0, 0, 0, 0, 0, 0], 'its last 166 cycles in the frame');
});

test('asking for a shorter window changes nothing the next frame sees', () => {
    // getDisplay() only reads: spells are let go at a write, never at a look,
    // however short the stretch it was asked about.
    const amico = quietBoard();
    amico.cpu.write(PORT_A, 0x5b);
    amico.cpu.write(PORT_B, 0x0B);           // the second digit
    amico.cpu.cycles += 1000;
    amico.cpu.write(PORT_A, 0x00);
    amico.cpu.cycles += 5000;
    const kept = JSON.stringify(amico.segments);
    assert.deepEqual(amico.getDisplay(), [0, 0x5b, 0, 0, 0, 0]);
    for (const window of [0, 1, 100, 2000, 5000, 6000]) amico.getDisplay(window);
    assert.equal(JSON.stringify(amico.segments), kept);
    assert.deepEqual(amico.getDisplay(), [0, 0x5b, 0, 0, 0, 0]);
    amico.cpu.write(PORT_B, 0x07);
    assert.deepEqual(amico.getDisplay(), [0, 0x5b, 0, 0, 0, 0], 'and after a write');
});

test('a digit lit a segment at a time shows every segment it was given', () => {
    // As the supplement's Filetto draws its marks. The emulator once kept the
    // last pattern a digit was given, and showed one bar of three.
    const amico = bootedMachine();
    const bars = [0x01, 0x08, 0x40];
    amico.cpu.memory.set([
        0xA9, 0x89, 0x8D, 0x03, 0xFD,   // LDA #$89 / STA $FD03
        0xA9, 0x0B, 0x8D, 0x01, 0xFD,   // LDA #$0B / STA $FD01   the second digit
        ...bars.flatMap((bar) => [0xA9, bar, 0x8D, 0x00, 0xFD]),
        0x4C, 0x0A, 0x02                // JMP $020A
    ], 0x0200);
    runFromKeypad(amico);
    for (let frame = 0; frame < 30; frame++) {
        ms(amico, 17);
        assert.deepEqual(amico.getDisplay(), [0, 0x49, 0, 0, 0, 0], `frame ${frame}`);
    }
    assert.ok(bars.includes(amico.display[1]), 'the last pattern given is one bar');
});

test('a digit whose pattern changes faster than a frame shows all it was given', () => {
    // On a board the eye sees the patterns of a digit counting fast laid one
    // over another. Here 1, 2 and 3 in turn, a few hundred cycles each.
    const amico = quietBoard();
    amico.cpu.write(PORT_B, 0x13);           // the rightmost digit
    for (let k = 0; k < 30; k++) {
        amico.cpu.write(PORT_A, [0x06, 0x5b, 0x4f][k % 3]);
        amico.cpu.cycles += 600;
    }
    assert.deepEqual(amico.getDisplay(), [0, 0, 0, 0, 0, 0x06 | 0x5b | 0x4f]);
    // Then held at 2: within a frame the others are gone.
    amico.cpu.write(PORT_A, 0x5b);
    amico.cpu.cycles += Amico2000.DISPLAY_WINDOW_CYCLES;
    assert.deepEqual(amico.getDisplay(), [0, 0, 0, 0, 0, 0x5b]);
});

test('a digit selected while Port A is an input is lit with every segment, the key columns\' pull-ups holding them high', () => {
    // As _phaseLEDsNow() has Port A's lines for the LEDs. No digit selects a
    // key row, so no key held pulls a line low: a key of each of the three
    // rows is held in turn, then all three, then none. The lines are read
    // when the 8255 is written, so the keys go down first.
    const selected = (keys) => {
        const board = quietBoard();
        for (const key of keys) board.keyDown(key);
        board.cpu.write(PORT_A, 0x00);
        board.cpu.write(CONTROL, 0x99);      // Port A in, Port B out
        board.cpu.write(PORT_B, 0x0D);       // the third digit
        board.cpu.cycles += 1000;
        assert.deepEqual(board.getDisplay(), [0, 0, 0x7F, 0, 0, 0], `holding ${keys.join(' ') || 'no key'}`);
        return board;
    };
    for (const keys of [['5'], ['c'], ['+'], ['5', 'c', '+']]) selected(keys);
    const amico = selected([]);
    // Port A an output again, with nothing on it: dark within a frame.
    amico.cpu.write(CONTROL, 0x89);
    amico.cpu.cycles += Amico2000.DISPLAY_WINDOW_CYCLES;
    assert.deepEqual(amico.getDisplay(), [0, 0, 0, 0, 0, 0]);
    // A key row selected lights no digit, whatever the keys do to Port A.
    amico.cpu.write(CONTROL, 0x99);
    amico.cpu.write(PORT_B, 0x03);
    amico.cpu.cycles += 1000;
    assert.deepEqual(amico.getDisplay(), [0, 0, 0, 0, 0, 0]);
});

test('RES forgets what was lit before it, and the clock starting again from zero brings none of it back', () => {
    // A program flashes the leftmost digit's middle bar, on and off every
    // few cycles, for a second; RES; the monitor then shows 0000 00, whose
    // 0 has no middle bar. RES starts the clock again from zero, so the
    // moments the program lit the bar at come round again by the new clock.
    const amico = bootedMachine();
    amico.cpu.memory.set([
        0xA9, 0x89, 0x8D, 0x03, 0xFD,   // LDA #$89 / STA $FD03
        0xA9, 0x09, 0x8D, 0x01, 0xFD,   // LDA #$09 / STA $FD01
        0xA9, 0x40, 0x8D, 0x00, 0xFD,   // LDA #$40 / STA $FD00
        0xA9, 0x00, 0x8D, 0x00, 0xFD,   // LDA #$00 / STA $FD00
        0x4C, 0x0A, 0x02                // JMP $020A
    ], 0x0200);
    runFromKeypad(amico);
    ms(amico, 1000);
    assert.deepEqual(amico.getDisplay(), [0x40, 0, 0, 0, 0, 0]);
    const before = amico.cpu.cycles;
    amico.res();
    assert.deepEqual(amico.getDisplay(), [0, 0, 0, 0, 0, 0], 'RES blanks the displays');
    assert.deepEqual(amico.display, [0, 0, 0, 0, 0, 0], 'and the last patterns given, for the console');
    while (amico.cpu.cycles < before + 50000) {
        amico.cpu.run(2000);
        if (amico.cpu.cycles > 50000) assert.deepEqual(amico.getDisplay(), [0x3f, 0x3f, 0x3f, 0x3f, 0x3f, 0x3f], `at ${amico.cpu.cycles}`);
    }
});

test('what is kept of the past stays as short as the frame it serves', () => {
    // Spells that ended before the window are let go, or a long session
    // would keep every one of them. The monitor lights 24 spells or so a
    // frame, and no more are in use at any moment; kept for two frames,
    // there would be 48.
    const amico = bootedMachine();
    for (let second = 0; second < 5; second++) {
        let most = 0;
        for (let k = 0; k < 1000; k++) {
            amico.cpu.run(997);
            most = Math.max(most, amico.segments.spells.length - amico.segments.first);
        }
        const kept = amico.segments.spells.length;
        assert.ok(kept < 300 + 64, `${kept} spells kept after ${second + 1} s`);
        assert.ok(most <= 30, `and no more than a frame's worth in use: ${most} at most`);
    }
    assert.deepEqual(amico.getDisplay(), [0x3f, 0x3f, 0x3f, 0x3f, 0x3f, 0x3f]);
});
