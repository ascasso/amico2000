'use strict';

// Three games of the Sperimentare supplement's Appendice 2, as transcribed in
// docs/manual-extraction/listings/, run on the emulated board with the real
// monitor: Atterraggio lunare (page 108), Filetto (109) and Battaglia navale
// (110). The README there says what reading and running them found; this
// holds the transcriptions to it, so that a byte changed by mistake, or a
// finding written wrong, shows.
//
// The games written again in Amico, in compiler/examples/, are tested with
// the compiler's other examples.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { bootedMachine } = require('./helpers/machine');

const LISTINGS = path.join(__dirname, '..', 'docs', 'manual-extraction', 'listings');

/** The blocks of a listing in the .hex format: `@addr` and rows of bytes. */
function listing(file) {
    const blocks = [];
    for (const line of fs.readFileSync(path.join(LISTINGS, file), 'utf8').split('\n')) {
        if (line.startsWith('#') || !line.trim()) continue;
        if (line.startsWith('@')) blocks.push({ at: parseInt(line.slice(1), 16), bytes: [] });
        else blocks[blocks.length - 1].bytes.push(...line.trim().split(/\s+/).map((b) => parseInt(b, 16)));
    }
    return blocks;
}

/** A board with the listing in memory, as keyed in, and `patch` over it. */
function boardWith(file, patch = {}) {
    const m = bootedMachine();
    for (const { at, bytes } of listing(file)) m.cpu.memory.set(bytes, at);
    for (const [at, value] of Object.entries(patch)) m.cpu.memory[Number(at)] = value;
    return m;
}

const tick = (m, cycles = 60000) => m.cpu.run(cycles);
function press(m, key, hold = 60000) {
    m.keyDown(key);
    tick(m, hold);
    m.keyUp(key);
    tick(m);
}
/** AD, the address, RUN: the RUN is still down when the program starts. */
function runFrom(m, address) {
    tick(m);
    for (const key of ['ArrowUp', ...address.toLowerCase(), 'Enter']) press(m, key);
}

/** The six displays as text, read through the monitor's own table of digits. */
function shown(m) {
    const digits = new Map([[0, ' ']]);
    for (let n = 0; n < 16; n++) digits.set(m.cpu.memory[0xffea + n] & 0x7f, n.toString(16).toUpperCase());
    return m.getDisplay().map((p) => digits.get(p & 0x7f) ?? '?').join('');
}

test('the three listings are as long as the pages print them', () => {
    const lengths = (file) => listing(file).map(({ at, bytes }) => [at, bytes.length]);
    assert.deepEqual(lengths('atterraggio-lunare-0200.hex'), [[0x0200, 218]]);
    assert.deepEqual(lengths('filetto-0100.hex'), [[0x0100, 102], [0x0200, 512]]);
    assert.deepEqual(lengths('battaglia-navale-0200.hex'), [[0x0200, 334]]);
});

// ---- Atterraggio lunare ------------------------------------------------

/** The lander's altitude and descent from its bytes, as numbers. */
function flight(m) {
    const bcd = (at) => (m.cpu.memory[at] >> 4) * 10 + (m.cpu.memory[at] & 15);
    const velocity = bcd(0xd8) * 100 + bcd(0xd9) + bcd(0xda) / 100;
    return {
        altitude: bcd(0xd5) * 100 + bcd(0xd6),
        descent: velocity >= 5000 ? 10000 - velocity : -velocity,
        thrust: bcd(0xdd)
    };
}

test('Atterraggio lunare lands safely flown by the manual\'s own advice', () => {
    const m = boardWith('atterraggio-lunare-0200.hex');
    runFrom(m, '0200');
    // "Per conservare il carburante inizialmente premi 1 [...] Quando la
    // velocità sarà di 90 premi il tasto 5 [...] Quando l'altitudine sarà di
    // circa 1500 piedi premi il tasto 9 [...] Quando la velocità sarà scesa
    // al valore 15 puoi stabilizzarla premendo il tasto 5." The last of it
    // is the player's own: here, 9 above a descent of 4, 4 below 2, else 5.
    press(m, '1');
    let step = 'start';
    for (let t = 0; t < 20000 && !/DEAD|5AFE/.test(shown(m)); t++) {
        tick(m, 20000);
        const { altitude, descent, thrust } = flight(m);
        if (step === 'start' && descent >= 90) { press(m, '5'); step = 'steady'; }
        else if (step === 'steady' && altitude <= 1500) { press(m, '9'); step = 'brake'; }
        else if (step === 'brake' && descent <= 15) { press(m, '5'); step = 'down'; }
        else if (step === 'down' && altitude < 120) step = 'land';
        else if (step === 'land') {
            const want = descent > 4 ? 9 : descent < 2 ? 4 : 5;
            if (want !== thrust) press(m, String(want), 4000);
        }
    }
    tick(m, 200000);
    assert.match(shown(m), /^5AFE0[0-5]$/);
    // C shows the fuel left after a C, carburante.
    press(m, 'c');
    tick(m, 200000);
    assert.match(shown(m), /^C[0-7]\d\d0[0-5]$/);
});

test('Atterraggio lunare left alone falls too fast, and RUN flies again', () => {
    const m = boardWith('atterraggio-lunare-0200.hex');
    runFrom(m, '0200');
    for (let t = 0; t < 400 && !/DEAD|5AFE/.test(shown(m)); t++) tick(m, 500000);
    assert.match(shown(m), /^DEAD/);
    press(m, 'Enter');
    tick(m, 200000);
    assert.match(shown(m), /^4[45]\d\d[12]\d$/);
});

// ---- Filetto -----------------------------------------------------------

// The end of the routine at $03F2, which the page prints as the RAM's two
// vectors: CMP #$0A, BCS $03F2, RTS from $03FB.
const FILETTO_END = { 0x03fc: 0x0a, 0x03fd: 0xb0, 0x03fe: 0xf3, 0x03ff: 0x60 };
const PLAYER = 0x40;
const BOARD = 0x80;
const cell = (m, n) => m.cpu.memory[0xbf + n];
const LINES = [[1, 2, 3], [4, 5, 6], [7, 8, 9], [1, 4, 7], [2, 5, 8], [3, 6, 9], [1, 5, 9], [3, 5, 7]];

test('Filetto as printed runs off its end before the board\'s first move', () => {
    const m = boardWith('filetto-0100.hex');
    assert.deepEqual([...m.cpu.memory.slice(0x03fb, 0x0400)], [0xc9, 0x00, 0xfe, 0x6f, 0xf5]);
    const quiet = console.warn;
    const said = [];
    console.warn = console.error = console.log = (...parts) => said.push(parts.join(' '));
    try {
        runFrom(m, '0100');
        for (let t = 0; t < 40 && !m.cpu.halted; t++) tick(m, 100000);
    } finally {
        console.warn = quiet;
        delete console.error; delete console.log;
    }
    assert.ok(m.cpu.halted || m.cpu.PC >= 0x0400, `PC ${m.cpu.PC.toString(16)}`);
    for (let n = 1; n <= 9; n++) assert.equal(cell(m, n), 0);
});

test('Filetto with the end of its routine put back: the RUN that starts it opens a game, the board first', () => {
    const m = boardWith('filetto-0100.hex', FILETTO_END);
    runFrom(m, '0100');
    for (let t = 0; t < 40; t++) tick(m, 100000);
    const marks = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => cell(m, n) === BOARD);
    assert.equal(marks.length, 1);
    // Its orders: four even squares, the centre, four odd ones.
    const order = [...m.cpu.memory.slice(0xb7, 0xc0)];
    assert.deepEqual([...order.slice(0, 4)].sort(), [1, 3, 7, 9]);
    assert.equal(order[4], 5);
    assert.deepEqual([...order.slice(5)].sort(), [2, 4, 6, 8]);
});

/**
 * The board's move from a position given as nine characters, squares 1 to 9:
 * 0 empty, 1 the player's, 4 the board's. The line sums are made as the
 * program makes them, the orders are fixed, and the board is set going at
 * its move ($028D) with the IQ and the count of moves given.
 */
function boardMove(position, { iq = 0x10, moves = 3 } = {}) {
    const m = boardWith('filetto-0100.hex', FILETTO_END);
    const mem = m.cpu.memory;
    const values = [...position].map(Number);
    values.forEach((v, i) => { mem[0xc0 + i] = v === 1 ? PLAYER : v === 4 ? BOARD : 0; });
    for (let y = 1; y <= 8; y++) {
        // The program's three tables of the lines' squares.
        const squares = [mem[0x0117 + y], mem[0x011f + y], mem[0x0127 + y]];
        mem[0xc8 + y] = squares.reduce((sum, n) => sum + values[n - 1], 0);
    }
    // Corners, centre, edges: the program tries each four from the last,
    // so its corners in the order 7, 9, 1, 3.
    mem.set([3, 1, 9, 7, 5, 8, 2, 6, 4], 0xb7);
    mem[0xd2] = iq;
    mem[0xb5] = moves;
    mem[0xdb] = 1;
    m.cpu.PC = 0x028d;
    for (let steps = 0; steps < 3e6; steps++) {
        m.cpu.step();
        const taken = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((n) => values[n - 1] === 0 && cell(m, n) === BOARD);
        if (taken) return taken;
    }
    throw new Error('the board did not move');
}

test('Filetto\'s board wins, blocks, makes a fork and blocks one, before anything else it might like', () => {
    // The tables give the eight lines.
    const mem = boardWith('filetto-0100.hex').cpu.memory;
    const tables = [1, 2, 3, 4, 5, 6, 7, 8].map((y) => [mem[0x0117 + y], mem[0x011f + y], mem[0x0127 + y]]);
    assert.deepEqual(tables, LINES);
    // With no such move it takes the centre, and then the corner 7.
    assert.equal(boardMove('100000000'), 5);
    assert.equal(boardMove('100040000'), 7);
    // Each of these has its one answer elsewhere.
    assert.equal(boardMove('110000440'), 9, 'a win before a block');
    assert.equal(boardMove('110040000'), 3, 'a block');
    assert.equal(boardMove('400114000'), 3, 'a fork: 1 and 6 are the board\'s');
    assert.equal(boardMove('100041000'), 3, 'a fork of the player\'s blocked: 1 and 6');
});

test('Filetto\'s IQ rises after the board loses, falls after it wins, and passes 0F', () => {
    const after = (iq, boardLost) => {
        const m = boardWith('filetto-0100.hex', FILETTO_END);
        m.cpu.memory[0xd2] = iq;
        m.cpu.memory[0xdb] = boardLost ? 1 : 0;
        m.cpu.PC = 0x02fe;
        while (m.cpu.PC !== 0x0315) m.cpu.step();
        return m.cpu.memory[0xd2];
    };
    assert.equal(after(0x0c, true), 0x0d);
    assert.equal(after(0x0c, false), 0x0b);
    assert.equal(after(0x00, false), 0x00);
    // The manual says 00 to 0F; a loss at 0F makes it 10, where the board
    // never chooses a weak move, and it stays there.
    assert.equal(after(0x0f, true), 0x10);
    assert.equal(after(0x10, true), 0x10);
});

// ---- Battaglia navale --------------------------------------------------

function battle() {
    const m = boardWith('battaglia-navale-0200.hex');
    runFrom(m, '0200');
    tick(m, 200000);
    const ship = [];
    for (let at = 0x11; at <= 0x88; at++) if (m.cpu.memory[at] === 1) ship.push(at);
    const fire = (square) => {
        const [row, column] = square.toString(16);
        press(m, row);
        press(m, column);
        press(m, 'f');
    };
    return { m, ship, fire };
}

test('Battaglia navale lays a ship of three squares in a line in the sea', () => {
    const { m, ship } = battle();
    assert.equal(shown(m), '002000');
    assert.equal(ship.length, 3);
    const step = ship[1] - ship[0];
    assert.ok([0x01, 0x10, 0x11, 0x0f].includes(step), step.toString(16));
    assert.equal(ship[2] - ship[1], step);
    for (const square of ship) assert.ok((square >> 4) >= 1 && (square >> 4) <= 8 && (square & 15) >= 1 && (square & 15) <= 8);
});

test('Battaglia navale sinks the ship when it is hit three times, and reveals it after twenty shots', () => {
    const fair = battle();
    for (const square of fair.ship) fair.fire(square);
    assert.equal(shown(fair.m), 'DEAD03');

    const missed = battle();
    const sea = new Set(missed.ship);
    const misses = [0x11, 0x88, 0x18, 0x81].filter((s) => !sea.has(s));
    for (let shot = 0; shot < 20; shot++) missed.fire(misses[shot % 2]);
    tick(missed.m, 200000);
    const revealed = missed.ship.slice().reverse().map((s) => s.toString(16).toUpperCase()).join('');
    assert.equal(shown(missed.m), revealed);
});

test('Battaglia navale counts a square hit again, unless it was the shot just before', () => {
    const { m, ship, fire } = battle();
    const miss = [0x11, 0x88].find((s) => !ship.includes(s));
    fire(ship[0]);
    fire(ship[0]);
    assert.equal(shown(m).slice(2), '1801', 'the same square twice running counts once');
    fire(miss);
    fire(ship[0]);
    fire(miss);
    fire(ship[0]);
    assert.equal(shown(m), 'DEAD06', 'one square, hit three times, sinks the ship');
});
