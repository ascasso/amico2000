'use strict';

// The supplement's games written again in Amico, in compiler/examples/,
// played against the originals as transcribed in
// docs/manual-extraction/listings/: the same keys to both, on the emulated
// board with the real monitor, and what they show compared. Where an Amico
// version is meant to differ, its header says so and a test here shows it.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { bootedMachine } = require('./helpers/machine');
const { compile } = require('../compiler/compile');
const { boardWith, tick, press, runFrom, shown } = require('./helpers/listings');

const EXAMPLES = path.join(__dirname, '..', 'compiler', 'examples');

/** A board with an example compiled and loaded at $0200. */
function amicoBoard(file) {
    const { origin, binary } = compile(fs.readFileSync(path.join(EXAMPLES, file), 'utf8'));
    const m = bootedMachine();
    m.loadProgram(binary, origin);
    return m;
}

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

// ---- Lunar lander ------------------------------------------------------

const SCAN = 0xff0c;

/**
 * A flight, started at $0200 with no key down. At each call of the monitor's
 * scan the flight's fourteen bytes and the three display fields are noted;
 * a key chosen there is held until the next scan, so that both programs read
 * it on the same scan. `choose(scan, bytes)` names the key, or nothing;
 * `fuel`, three bytes, is put in at the first scan.
 */
function fly(m, scans, choose, fuel) {
    const seen = [];
    let held = null;
    m.cpu.PC = 0x0200;
    while (seen.length < scans) {
        if (m.cpu.PC === SCAN) {
            if (fuel && !seen.length) m.cpu.memory.set(fuel, 0xde);
            const bytes = [...m.cpu.memory.slice(0xd5, 0xe3)];
            seen.push(hex(bytes) + ' ' + hex([m.cpu.memory[0xfb], m.cpu.memory[0xfa], m.cpu.memory[0xf9]]));
            if (held) m.keyUp(held);
            held = choose ? choose(seen.length, bytes) : null;
            if (held) m.keyDown(held);
        }
        m.cpu.step();
    }
    return seen;
}

function sameFlight(scans, choose, fuel) {
    const original = fly(boardWith('atterraggio-lunare-0200.hex'), scans, choose && choose(), fuel);
    const amico = fly(amicoBoard('lander.amico'), scans, choose && choose(), fuel);
    const first = original.findIndex((state, n) => state !== amico[n]);
    assert.equal(first, -1, first < 0 ? '' : `scan ${first + 1}: ${original[first]} against ${amico[first]}`);
    return original;
}

/**
 * The manual's advice, and below 120 feet a pilot who holds the descent
 * between `low` and `high`, with 9, 5 and 1.
 */
const manualPilot = (low, high) => () => {
    let step = 'start';
    return (scan, bytes) => {
        const bcd = (b) => (b >> 4) * 10 + (b & 15);
        const altitude = bcd(bytes[0]) * 100 + bcd(bytes[1]);
        const velocity = bcd(bytes[3]) * 100 + bcd(bytes[4]) + bcd(bytes[5]) / 100;
        const descent = velocity >= 5000 ? 10000 - velocity : -velocity;
        const power = bcd(bytes[8]);
        if (step === 'start') { step = 'fall'; return '1'; }
        if (step === 'fall' && descent >= 90) { step = 'steady'; return '5'; }
        if (step === 'steady' && altitude <= 1500) { step = 'brake'; return '9'; }
        if (step === 'brake' && descent <= 15) { step = 'down'; return '5'; }
        if (step === 'down' && altitude < 120) step = 'land';
        if (step === 'land') {
            const want = descent > high ? 9 : descent < low ? 1 : 5;
            if (want !== power) return String(want);
        }
        return null;
    };
};

test('the lunar lander flies as the original, step for step, by the manual\'s advice, to either side of a safe landing', () => {
    // Down at 4.91: safe, and the display shows 05.
    let flight = sameFlight(21300, manualPilot(4.75, 4.95));
    assert.match(flight[flight.length - 1], /^0000009995\S{18} 5afe05$/);
    // Down at 5.23: too fast, though the display shows only that it is 06.
    flight = sameFlight(20700, manualPilot(5.05, 5.25));
    assert.match(flight[flight.length - 1], /^0000009994\S{18} dead06$/);
});

test('the lunar lander falls as the original with no key, and shows DEAD', () => {
    const flight = sameFlight(12000);
    assert.match(flight[flight.length - 1], / dead[0-9]{2}$/);
});

test('the lunar lander takes the original\'s keys, climbs too high as the original, and runs out of fuel as it', () => {
    sameFlight(3000, () => (scan) => ({
        10: 'c', 50: '9', 400: 'a', 600: '0', 700: '7', 900: 'c', 1000: 'e', 1500: '3', 2000: 'c',
        2200: 'ArrowUp', 2300: 'c', 2400: '+', 2500: 'ArrowDown', 2600: 'r', 2700: 'Enter'
    })[scan] || null);
    // Climbing on 9 past 7999 feet, which looks to both like the ground:
    // the flight is over, the engines are off, the fuel is left.
    let flight = sameFlight(20000, () => (scan) => ({ 5: '9', 3000: 'c' })[scan] || null);
    assert.match(flight[flight.length - 1], /^\S{16}000530030000 c53000$/);
    // With 1.00 of fuel, on 9: it is gone in twelve steps, the engines stop
    // and no key starts them again.
    flight = sameFlight(6000, () => (scan) => ({ 3: '9', 300: '9', 400: 'c' })[scan] || null, [0x00, 0x01, 0x00]);
    assert.match(flight[30], /^\S{12}9995000000000101 /);
    assert.match(flight[flight.length - 1], /^\S{12}9995000000000001 c000\d\d$/);
});

test('the lunar lander reads every key in binary, where the original reads C as another key after a key for the engines', () => {
    // A step shows the displays twice; the first is the odd scan. 7 on the
    // first and C on the second, which the original reads in decimal mode.
    const keys = () => (scan) => ({ 101: '7', 102: 'c' })[scan] || null;
    const original = fly(boardWith('atterraggio-lunare-0200.hex'), 110, keys());
    const amico = fly(amicoBoard('lander.amico'), 110, keys());
    assert.equal(original[104].slice(24, 26), '1e', 'the original takes it for the increment key');
    assert.equal(amico[104].slice(24, 26), '00', 'C, the fuel');
    assert.match(amico[104], / c7/);
});
