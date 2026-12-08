'use strict';

// The 8255's Port B and Port C directions, and the place on Port C for a
// loudspeaker.
//
// A mode word sets each port's direction, and a reset leaves every port an
// input (the 8255's data sheet, docs/8255-data-sheet.md). Port B's lines,
// left floating, read high to the TTL they drive, so they select neither a
// digit nor a key row. The supplement's Caccia al numero (page 107) has the
// reader wire a loudspeaker from Port C to ground, and plays its clues on it
// with the mode word $92: Port C an output, Ports A and B inputs.
// tests/speaker.test.js has the sound.

const test = require('node:test');
const assert = require('node:assert/strict');

const { bootedMachine } = require('./helpers/machine');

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
    assert.equal(amico.cpu.read(PORT_B), 0xFF, 'the lines read high');
    assert.equal(amico.cpu.read(PORT_A) & 0x7F, 0x7F, 'no key row is selected');

    amico.cpu.write(CONTROL, 0x99);    // the monitor's INIZIO: Port B out
    assert.equal(amico.cpu.read(PORT_B), 0x01);
    assert.notEqual(amico.cpu.read(PORT_A) & 0x7F, 0x7F, 'now the 5 is heard');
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
    assert.deepEqual(levels(), [4]);
    amico.cpu.write(PORT_C, 0x3C);
    assert.deepEqual(levels(), [4, 2]);
    amico.cpu.write(PORT_C, 0x0C);
    assert.deepEqual(levels(), [4, 2], 'the same two lines, so no change');
    amico.cpu.write(CONTROL, 0x80);            // all of Port C out
    amico.cpu.write(PORT_C, 0xFF);
    assert.deepEqual(levels(), [4, 2, 8]);

    amico.res();
    assert.deepEqual(levels(), [4, 2, 8, 0], 'RES makes the port an input, and silent');
    assert.deepEqual(amico.speaker, { device: speaker, level: 0 });
});
