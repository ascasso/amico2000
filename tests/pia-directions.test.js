'use strict';

// The 8255's Port B and Port C directions, and the place on Port C for a
// loudspeaker.
//
// A mode word sets each port's direction, and a reset leaves every port an
// input (the 8255's data sheet, docs/8255-data-sheet.md). Port B's lines,
// left floating, read high to the TTL they drive, so they select neither a
// digit nor a key row, but for PB5 and PB6, which REG IN's resistors pull
// low. The supplement's Caccia al numero (page 107) has the
// reader wire a loudspeaker from Port C to ground, and plays its clues on it
// with the mode word $92: Port C an output, Ports A and B inputs.
// tests/speaker.test.js has the sound.

const test = require('node:test');
const assert = require('node:assert/strict');

const { Amico2000, bootedMachine } = require('./helpers/machine');

const PORT_A = 0xFD00;
const PORT_B = 0xFD01;
const PORT_C = 0xFD02;
const CONTROL = 0xFD03;

/** A speaker that writes down what it is told. */
function listener() {
    const heard = [];
    return { heard, level: (level, time) => heard.push([level, time]) };
}

test('a reset leaves Port B an input, and its floating lines select no digit and no key row', () => {
    const amico = bootedMachine();
    amico.keyDown('5');
    amico.cpu.write(PORT_B, 0x01);
    assert.equal(amico.cpu.read(PORT_B), 0x9F, 'the lines read high, but for REG IN\'s two');
    assert.equal(amico.cpu.read(PORT_A) & 0x7F, 0x7F, 'no key row is selected');

    amico.cpu.write(CONTROL, 0x99);    // the monitor's INIZIO: Port B out
    assert.equal(amico.cpu.read(PORT_B), 0x00, 'the mode word clears the Port B latch');
    amico.cpu.write(PORT_B, 0x01);
    assert.equal(amico.cpu.read(PORT_B), 0x01);
    assert.notEqual(amico.cpu.read(PORT_A) & 0x7F, 0x7F, 'now the 5 is heard');
});

// The data sheet says the output registers are reset "whenever the mode is
// changed" (page 3-104). The emulator takes every mode-set word to set the
// mode afresh, the same word again included; that is its reading of the
// sheet, not seen on a chip (docs/8255-data-sheet.md).
test('even rewriting the same mode word clears every output latch (#75)', () => {
    const amico = bootedMachine();
    const aliasedControl = 0xFDFF;
    amico.cpu.write(CONTROL, 0x80);
    amico.cpu.write(PORT_A, 0x5A);
    amico.cpu.write(PORT_B, 0xA1);
    amico.cpu.write(PORT_C, 0x7E);

    amico.cpu.write(aliasedControl, 0x80);
    assert.equal(amico.pia.portA, 0);
    assert.equal(amico.cpu.read(PORT_B), 0);
    assert.equal(amico.cpu.read(PORT_C), 0);
    assert.equal(amico.pia.portAInput, false);
    assert.equal(amico.pia.portBInput, false);
    assert.equal(amico.pia.portCInputs, 0);
});

test('the control register leaves the data bus undriven on reads (#75)', () => {
    const { cpu } = bootedMachine();
    const aliasedControl = 0xFDFF;
    cpu.write(CONTROL, 0x80);
    assert.equal(cpu.read(CONTROL), 0xFF);
    assert.equal(cpu.read(aliasedControl), 0xFF);
    cpu.write(aliasedControl, 0x01);           // bit set/reset command
    assert.equal(cpu.read(CONTROL), 0xFF);
    assert.equal(cpu.read(aliasedControl), 0xFF);
});

test('the monitor makes Port B an output and never Port C, and never sounds', () => {
    const amico = bootedMachine();
    const speaker = amico.connectSpeaker(listener());
    amico.cpu.run(300000);
    for (const key of ['ArrowUp', '0', '2', '0', '0', 'ArrowDown', '5', '+']) {
        amico.keyDown(key);
        amico.cpu.run(60000);
        amico.keyUp(key);
        amico.cpu.run(60000);
    }
    assert.equal(amico.pia.portBInput, false);
    assert.equal(amico.pia.portCInputs, 0xFF);
    assert.deepEqual(speaker.heard, []);
    assert.equal(amico.getDisplay().filter(Boolean).length, 6, 'and it lights all six digits');
});

test('the mode word $92 darkens the displays and makes Port C an output', () => {
    const amico = bootedMachine();
    amico.cpu.run(300000);                     // the monitor shows 0000 00
    const speaker = amico.connectSpeaker(listener());

    // As Caccia al numero sounds: the mode word, and then a wait longer than
    // the emulator lets a digit stay lit undriven. The monitor's display
    // routine leaves its last digit selected and lit; Port B floating
    // selects none.
    amico.cpu.memory.set([0xA9, 0x92, 0x8D, 0x03, 0xFD, 0x4C, 0x05, 0x02], 0x0200);
    amico.cpu.PC = 0x0200;   // LDA #$92, STA $FD03, JMP to itself
    amico.cpu.run(200000);
    assert.deepEqual(amico.getDisplay(), [0, 0, 0, 0, 0, 0]);
    amico.cpu.write(PORT_C, 0xFF);
    amico.cpu.run(100);
    amico.cpu.write(PORT_C, 0x00);
    assert.deepEqual(speaker.heard.map(([level]) => level), [8, 0]);
    assert.ok(speaker.heard[1][1] > speaker.heard[0][1], 'each with the board time');

    // Ports A and B both float high, so the LEDs' gates see both inputs high:
    // all four light while the program sounds. Read from the schematic.
    assert.equal(amico._phaseLEDsNow(), 0x0F);

    amico.res();
    amico.cpu.run(300000);
    assert.equal(amico.getDisplay().filter(Boolean).length, 6, 'after RES the monitor lights them again');
});

test('the loudspeaker hears the lines that are outputs and high, and only a change', () => {
    const amico = bootedMachine();
    const speaker = amico.connectSpeaker(listener());
    const levels = () => speaker.heard.map(([level]) => level);

    amico.cpu.write(PORT_C, 0xFF);
    assert.deepEqual(levels(), [], 'an input drives nothing');
    amico.cpu.write(CONTROL, 0x88);            // Port C lines 0-3 out, 4-7 in
    assert.deepEqual(levels(), [], 'the mode word clears the old values');
    amico.cpu.write(PORT_C, 0xFF);
    assert.deepEqual(levels(), [4]);
    amico.cpu.write(PORT_C, 0x3C);
    assert.deepEqual(levels(), [4, 2]);
    amico.cpu.write(PORT_C, 0x0C);
    assert.deepEqual(levels(), [4, 2], 'the same two lines, so no change');
    amico.cpu.write(CONTROL, 0x80);            // all of Port C out
    assert.deepEqual(levels(), [4, 2, 0], 'the mode word silences the two lines');
    amico.cpu.write(PORT_C, 0xFF);
    assert.deepEqual(levels(), [4, 2, 0, 8]);

    amico.res();
    assert.deepEqual(levels(), [4, 2, 0, 8, 0], 'RES makes the port an input, and silent');
    assert.deepEqual(amico.speaker, { device: speaker, level: 0 });
});

test('a program that makes Port B an input after driving it: no digit, REG IN at rest, the latch\'s clear let go', () => {
    const amico = bootedMachine();
    let pulseAt = null;
    const levels = [];
    amico.connectRecorder({
        state: 'stopped',
        heard: (from, to) => pulseAt !== null && pulseAt > from && pulseAt <= to,
        level: (level) => levels.push(level),
        play() {}, record() {}, stop() { return null; }
    });
    // All three ports outputs; Port B at $68: output 4 of the 74LS145, the
    // leftmost display, REG IN at its top level, the latch held clear.
    // Then Port A out and Port B in, and the program goes on writing a
    // digit's segments to Port A.
    amico.cpu.memory.set([
        0xA9, 0x80, 0x8D, 0x03, 0xFD,   // LDA #$80, STA $FD03
        0xA9, 0x68, 0x8D, 0x01, 0xFD,   // LDA #$68, STA $FD01
        0xA9, 0x7F, 0x8D, 0x00, 0xFD,   // LDA #$7F, STA $FD00
        0xEA,                           // NOP: here Port B is switched
        0x8D, 0x00, 0xFD, 0x4C, 0x10, 0x02  // STA $FD00, JMP $0210
    ], 0x0200);
    amico.cpu.PC = 0x0200;
    while (amico.cpu.PC !== 0x020F) amico.cpu.step();
    // Lit for a few cycles yet, which the eye does not see: the loop after
    // the NOP keeps it lit for a frame of the page (#62).
    amico.cpu.run(Amico2000.DISPLAY_WINDOW_CYCLES);
    assert.equal(amico.getDisplay()[0], 0x7F, 'driven, the leftmost digit is lit');
    assert.deepEqual(levels, [2], 'REG IN at its top level');

    // A pulse with the clear held low: the latch is set by it, and then
    // cleared.
    pulseAt = amico.cpu.cycles / 1e6 + 0.0001;
    amico.cpu.cycles += 200;
    assert.equal(amico.cpu.read(PORT_A) >> 7, 1);
    amico.cpu.cycles += 200;
    assert.equal(amico.cpu.read(PORT_A) >> 7, 0, 'held clear');

    amico.cpu.write(CONTROL, 0x82);      // Port A out, Port B in
    amico.cpu.run(200000);
    assert.deepEqual(amico.getDisplay(), [0, 0, 0, 0, 0, 0], 'Port A still driven, no digit selected');
    assert.deepEqual(levels, [2, 0], 'REG IN pulled down');
    assert.equal(amico.cpu.read(PORT_B), 0x9F);

    // Floating, the clear is high: a pulse sets the latch and it stays.
    amico.cpu.write(CONTROL, 0x92);      // Port A in, to read the latch
    pulseAt = amico.cpu.cycles / 1e6 + 0.0001;
    amico.cpu.cycles += 200;
    assert.equal(amico.cpu.read(PORT_A) >> 7, 1);
    amico.cpu.cycles += 50000;
    assert.equal(amico.cpu.read(PORT_A) >> 7, 1, 'and nothing clears it');
});

test('a control word with bit 7 clear sets or clears one line of Port C, and changes no direction', () => {
    const amico = bootedMachine();
    const speaker = amico.connectSpeaker(listener());
    amico.cpu.write(CONTROL, 0x80);          // every port an output
    amico.cpu.write(PORT_A, 0x5A);
    amico.cpu.write(PORT_B, 0xA1);
    amico.cpu.write(CONTROL, 0x0F);          // line 7 set
    amico.cpu.write(CONTROL, 0x01);          // line 0 set
    amico.cpu.write(CONTROL, 0x0E);          // line 7 cleared
    amico.cpu.write(CONTROL, 0x7B);          // line 5 set: bits 6-4 do not matter
    assert.equal(amico.pia.portC, 0x21);
    assert.deepEqual(speaker.heard.map(([level]) => level), [1, 2, 1, 2]);
    assert.equal(amico.pia.portCInputs, 0x00, 'still outputs');
    assert.equal(amico.pia.portBInput, false);
    assert.equal(amico.pia.portA, 0x5A);
    assert.equal(amico.cpu.read(PORT_B), 0xA1);
});
