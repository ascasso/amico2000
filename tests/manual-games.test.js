'use strict';

// Fourteen games, a calculator and a drill from the Sperimentare supplement,
// transcribed in docs/manual-extraction/listings/, run on the emulated
// board with the real monitor: from Appendice 2, the Calcolatrice
// elettronica (pages 98 and 99), Operazioni aritmetico-logiche (100),
// Asteroidi (102), 21 fiammiferi (103), Il gioco del 21 (104),
// Il labirinto (105), Duesette (106), Caccia al numero (107),
// Atterraggio lunare (108), Filetto (109), Battaglia navale (110) and Slot
// machine (111); from Capitolo V, La tombola elettronica (51), the
// second program on side 2 of the kit's cassette; from Capitolo VI,
// the master mind (62), its Programma 2; from Capitolo VII, La corsa
// dei cavalli (74); and from Capitolo IX, the tiro al bersaglio (89). The README there says
// what reading and running them found; this holds the transcriptions to
// it, so that a finding written wrong shows, and pins their bytes, so that
// a byte changed by mistake shows.
//
// The games written again in Amico, in compiler/examples/, are played
// against these in tests/amico-games.test.js.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { listing, boardWith, tick, press, runFrom, shown } = require('./helpers/listings');

test('the sixteen listings are as long as the pages print them', () => {
    const lengths = (file) => listing(file).map(({ at, bytes }) => [at, bytes.length]);
    assert.deepEqual(lengths('atterraggio-lunare-0200.hex'), [[0x0200, 218]]);
    assert.deepEqual(lengths('filetto-0100.hex'), [[0x0100, 102], [0x0200, 512]]);
    assert.deepEqual(lengths('battaglia-navale-0200.hex'), [[0x0200, 334]]);
    assert.deepEqual(lengths('asteroidi-0200.hex'), [[0x0200, 278]]);
    assert.deepEqual(lengths('slot-machine-0200.hex'), [[0x0200, 209]]);
    assert.deepEqual(lengths('duesette-0200.hex'), [[0x0200, 158]]);
    assert.deepEqual(lengths('caccia-al-numero-0200.hex'), [[0x0200, 211]]);
    assert.deepEqual(lengths('gioco-del-21-0200.hex'), [[0x0200, 514]]);
    assert.deepEqual(lengths('labirinto-0200.hex'), [[0x0200, 288]]);
    assert.deepEqual(lengths('tombola-0200.hex'), [[0x0200, 512]]);
    assert.deepEqual(lengths('21-fiammiferi-0200.hex'), [[0x0200, 148]]);
    assert.deepEqual(lengths('master-mind-0200.hex'), [[0x0200, 251]]);
    assert.deepEqual(lengths(DRILL), [[0x0200, 512]]);
    assert.deepEqual(lengths('calcolatrice-0200.hex'), [[0x0200, 1120]]);
    assert.deepEqual(lengths('corsa-dei-cavalli-0200.hex'), [[0x0200, 243]]);
    assert.deepEqual(lengths('tiro-al-bersaglio-0200.hex'), [[0x0200, 204]]);
});

test('the sixteen listings hold the bytes settled on the page after at least three readings', () => {
    // Most of a listing's bytes change nothing that a test of the game can
    // see: a segment of Filetto's marks, its first IQ, a step of the
    // battleship. Change a byte here only after reading the page again.
    const sha256 = (file) => {
        const hash = crypto.createHash('sha256');
        for (const { at, bytes } of listing(file)) hash.update(at.toString(16).padStart(4, '0') + ':').update(Buffer.from(bytes));
        return hash.digest('hex');
    };
    assert.equal(sha256('atterraggio-lunare-0200.hex'), 'a91f2d68cbfd7af1ff45afe2cce83abf112ba8af6453229bb8969d376bbbba5a');
    assert.equal(sha256('filetto-0100.hex'), '184a424df8fadd9af7986d23306a2eb033b3d55f9f65b23e0c72ffca398db05e');
    assert.equal(sha256('battaglia-navale-0200.hex'), 'c3a6fb6c3957f22c9997543d7dae512b35206f756669ad41923e636f59ab5192');
    assert.equal(sha256('asteroidi-0200.hex'), '72f68de93ed70c08d0187927e8097a7ea3ccf46b63543ccf406737f75e92bcb7');
    assert.equal(sha256('slot-machine-0200.hex'), 'd4fce6e99ca11eb7f791d1834413dc931bae527308dcc2cd9bb39ab3ddeed596');
    assert.equal(sha256('duesette-0200.hex'), 'dbd8d9794ded6eb8f0cbc68b6bc526571633683526fafded77540bbde1e9fd6f');
    assert.equal(sha256('caccia-al-numero-0200.hex'), '15053822457278c4baac876ec9af7e987c39f4fed6533d1f2cb5c51bf8c5edfc');
    assert.equal(sha256('gioco-del-21-0200.hex'), '67316902c68f2e40e39d8b605d16e4c468bc771a251868a3f7866f677c1bc29f');
    assert.equal(sha256('labirinto-0200.hex'), 'e3de8b9d90cb34482f8e9d6c0bae9e62059200025e3d0dc01d6a03c7c9e65536');
    assert.equal(sha256('tombola-0200.hex'), '0fa962183f1f8628c725241e83393b50c0ce872a70ecffa101d89e730c865211');
    assert.equal(sha256('21-fiammiferi-0200.hex'), '47b5effb39e042639ad81af2d4f9ee425bf5edc2a104c34117201a6254d066d5');
    assert.equal(sha256('master-mind-0200.hex'), 'a1685bc88102932b889057eb348f2a34571bb43e23f86d752eba6c4ecd2c5b6e');
    assert.equal(sha256(DRILL), 'cb70c75ac42cd3b8f64a8ce3af8db9fb3f10abd5f150de7067e1c5700297fc63');
    assert.equal(sha256('calcolatrice-0200.hex'), 'a9891481878d16fbbc7c84a4fa49e38de18579357a2fe7de3a403203e60931f2');
    assert.equal(sha256('corsa-dei-cavalli-0200.hex'), '519eb960cc8e95c580bf9ec006dba3d4e0a0f01c7f6d3e0c928baa4c090db535');
    assert.equal(sha256('tiro-al-bersaglio-0200.hex'), '2c788584f8d1c08badf039b3aecdd886d2331332230939ea830d4c433901dfba');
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

test('Filetto lights a display a bar at a time, and the page shows every bar of a column, the board\'s blinking', () => {
    // Each column of the board is a display and each row a bar: the top row
    // the bottom bar, $08, the middle the middle, $40, the bottom the top,
    // $01. The program lights them in turn, ours steady and the board's
    // dark for some 58 ms at a time. The emulator once kept a display's last
    // pattern and showed one bar or another, never all (#62).
    const m = boardWith('filetto-0100.hex', FILETTO_END);
    runFrom(m, '0100');
    tick(m, 4e6);
    for (let n = 1; n <= 9; n++) m.cpu.memory[0xbf + n] = 0;
    m.cpu.memory[0xbf + 1] = PLAYER;
    m.cpu.memory[0xbf + 4] = BOARD;
    m.cpu.memory[0xbf + 7] = PLAYER;
    const seen = new Map();
    for (let frame = 0; frame < 60; frame++) {
        tick(m, 16667);
        const lit = m.getDisplay();
        assert.deepEqual([lit[0], ...lit.slice(2)], [0, 0, 0, 0, 0], `frame ${frame}`);
        seen.set(lit[1], (seen.get(lit[1]) || 0) + 1);
    }
    // All three bars, and the two of ours while the board's is dark.
    assert.deepEqual([...seen.keys()].sort((a, b) => a - b), [0x09, 0x49]);
    assert.ok(seen.get(0x09) >= 10 && seen.get(0x49) >= 10, JSON.stringify([...seen]));
});

test('Filetto with the end of its routine put back: the RUN that starts it opens a game, the board first', () => {
    const m = boardWith('filetto-0100.hex', FILETTO_END);
    runFrom(m, '0100');
    for (let t = 0; t < 40; t++) tick(m, 100000);
    const marks = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => cell(m, n) === BOARD);
    assert.equal(marks.length, 1);
    // Its order: the four corners, the centre, the four edges.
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

// ---- Asteroidi ---------------------------------------------------------

const { plan, fly, furthest, keyed, columnOf } = require('./helpers/asteroids');

/** The score of Asteroidi, kept at $F9-$FB in decimal, as a number. */
function asteroidsScore(m) {
    const bcd = (at) => (m.cpu.memory[at] >> 4) * 10 + (m.cpu.memory[at] & 15);
    return bcd(0xfb) * 10000 + bcd(0xfa) * 100 + bcd(0xf9);
}

/**
 * The rows the original brings down, as printed: from $02D5, then, when the
 * low byte of its pointer at $E2 comes round past $FF, from $0200, and back
 * to $0200 each time that byte reaches $30. The pointer's high byte stays 2.
 */
function asteroidsRows(m, count) {
    const rows = [];
    for (let low = 0xd5; rows.length < count; low = (low + 1) & 0xff) {
        if (low === 0x30) low = 0;
        rows.push(m.cpu.memory[0x0200 + low]);
    }
    return rows;
}

test('Asteroidi brings a row down every 48 showings, and an asteroid falls on a ship left alone', () => {
    const m = boardWith('asteroidi-0200.hex');
    m.cpu.PC = 0x0200;
    const rows = [];
    while (m.cpu.PC !== 0x02c8 && m.cpu.cycles < 30e6) {
        if (m.cpu.PC === 0x02b1) rows.push(m.cpu.cycles);    // INC $E2
        m.cpu.step();
    }
    // The first row waits for $E9 to come round from what memory held,
    // zero here; then $30 showings to a row, of six digits each.
    assert.equal(rows.length, 3);
    const seconds = (cycles) => cycles / 1e6;
    assert.ok(Math.abs(seconds(rows[0]) - 8.87) < 0.05, seconds(rows[0]));
    assert.ok(Math.abs(seconds(rows[1] - rows[0]) - 1.66) < 0.02, seconds(rows[1] - rows[0]));
    // The ship starts in the fourth digit, and the fourth row, $02D8, has
    // an asteroid there. The score is shown, in decimal.
    assert.equal(m.cpu.memory[0xe7], 0x04);
    assert.equal(m.cpu.memory[0x02d8], 0x04);
    tick(m, 200000);
    assert.equal(asteroidsScore(m), 3);
    assert.equal(shown(m), '000003');
});

test('Asteroidi moves the ship with 0 and 3, and stops it at either end', () => {
    const m = boardWith('asteroidi-0200.hex');
    m.cpu.PC = 0x0200;
    const ship = () => m.cpu.memory[0xe7];
    // A key down for `reads` reads of the keys, every fifth showing.
    const hold = (key, reads) => {
        m.keyDown(key);
        for (let n = 0; n < reads; n++) {
            while (m.cpu.PC !== 0x0229) m.cpu.step();
            m.cpu.step();
        }
        m.keyUp(key);
        while (m.cpu.PC !== 0x0212) m.cpu.step();   // the move made
    };
    while (m.cpu.PC !== 0x0212) m.cpu.step();   // past copying its numbers in
    assert.equal(ship(), 0x04);
    hold('0', 1);
    assert.equal(ship(), 0x08, 'one place left for one read of the keys');
    hold('0', 5);
    assert.equal(ship(), 0x20, 'held, it goes on, as far as the leftmost digit');
    hold('3', 8);
    assert.equal(ship(), 0x01, 'and right as far as the rightmost');
    hold('5', 2);
    assert.equal(ship(), 0x01, 'other keys do nothing');
});

test('the pilots find the furthest flight through fields whose answer is known', () => {
    // A place is counted from the leftmost digit, 0, to the rightmost, 5;
    // a row's bits from $20, the leftmost, to $01. The ship starts on the
    // fourth digit, place 3.
    const fields = [
        // Nothing in the way: through all of it.
        [[0, 0, 0, 0], Infinity, 4],
        // A wall across every digit.
        [[0, 0, 0x3f], 2, 2],
        // Only the leftmost digit free: three places to go in one row.
        [[0, 0x1f, 0x1f], Infinity, 3],
        // The leftmost, then only the rightmost: no way across the wall.
        [[0, 0x1f, 0x3e], 2, 2],
        // An empty row between them gives the time to cross.
        [[0, 0x1f, 0, 0x3e], Infinity, 4]
    ];
    for (const [rows, best, reached] of fields) {
        assert.equal(furthest(rows).score, best, `furthest ${rows}`);
        assert.equal(plan(rows, 2).reached, reached, `plan ${rows}`);
    }
});

test('Asteroidi reads its own code as asteroids after its field, and scores 48 at most from a board just on, 49 from some counts', () => {
    const m = boardWith('asteroidi-0200.hex');
    // After $02FF the pointer's low byte comes round to $00, its high byte
    // stays $02: the rows are the program from $0200. $0215 is $FF, a row
    // across all six digits, but the field ends sooner: six rows into the
    // program the ship can be nowhere.
    const rows = asteroidsRows(m, 200);
    assert.deepEqual(rows.slice(43, 46), [0xa9, 0x00, 0x85]);
    assert.equal(m.cpu.memory[0x0215] & 0x3f, 0x3f);
    assert.equal(plan(rows, columnOf(0x04)).reached, 48);

    // Searched over every key at every read, for every count at $E9 the
    // program can start from: 48 at most, and 49 when a read of the keys
    // falls just before the row at $0205 comes down, which it does when
    // the count is a multiple of five other than 0.
    for (let count = 0; count < 256; count++) {
        const best = count && count % 5 === 0 ? 49 : 48;
        assert.equal(furthest(rows, { count }).score, best, `$E9 at ${count}`);
    }

    // Flown with those keys on the original: 48 from a board just on, hit
    // by the row at $0205; 49 from $E9 at 5, hit by the next.
    for (const [count, score, row] of [[0, 48, 0x05], [5, 49, 0x06]]) {
        const b = boardWith('asteroidi-0200.hex', { 0xe9: count });
        b.cpu.PC = 0x0200;
        keyed(b, furthest(rows, { count }).keys, {
            atKeyRead: (x) => x.cpu.PC === 0x0226,
            over: (x) => x.cpu.PC === 0x02c8,
            cycles: 120e6
        });
        assert.equal(b.cpu.PC, 0x02c8, 'the ship was hit');
        assert.equal(asteroidsScore(b), score, `$E9 at ${count}`);
        assert.equal(b.cpu.memory[0xe2], row);
    }
});

// ---- Slot machine ------------------------------------------------------

/** The reels from the left: $04, $03 and $02. */
const reels = (m) => [0x04, 0x03, 0x02].map((at) => m.cpu.memory[at]);

/**
 * One play of the Slot machine from `tokens`, with its number at $09 made,
 * just after it is shifted, to give the reels the patterns `[left, middle,
 * right]`, each 0 to 3 for $40, $42, $44 and $46. Ends when the program
 * waits for the next key, or after twenty seconds.
 */
function spin(stops, tokens = 0x25) {
    const m = boardWith('slot-machine-0200.hex');
    m.cpu.PC = 0x0200;
    tick(m, 300000);
    m.cpu.memory[0x05] = tokens;
    const [left, middle, right] = stops;
    m.keyDown('1');
    const start = m.cpu.cycles;
    let made = false;
    while (m.cpu.cycles - start < 20e6) {
        if (m.cpu.cycles - start > 50000) m.keyUp('1');
        if (m.cpu.PC === 0x0228 && !made) {
            m.cpu.memory[0x09] = (left << 1) | (middle << 3) | (right << 5) | 1;
            made = true;
        }
        if (made && m.cpu.PC === 0x020b) break;
        m.cpu.step();
    }
    return { m, seconds: (m.cpu.cycles - start) / 1e6 };
}

test('Slot machine starts with 25 tokens on the two right-hand digits', () => {
    const m = boardWith('slot-machine-0200.hex');
    runFrom(m, '0200');
    tick(m, 200000);
    // Its five digits are driven with Port B at $0A to $12, bit 0 low.
    assert.equal(shown(m).slice(4), '25');
    assert.equal(m.cpu.memory[0x05], 0x25);
    // The reels are blank until the first play. The program selects each
    // digit before it writes its pattern, so for a few cycles the left
    // reel has the 5 of the tokens; a board's eye sees nothing of it, and
    // since #62 neither does the page, at any frame.
    for (let frame = 0; frame < 30; frame++) {
        tick(m, 16667);
        assert.equal(shown(m), '    25', `frame ${frame}`);
    }
});

test('Slot machine pays as its code says, and the page\'s table leaves out three', () => {
    const paid = {};
    for (let left = 0; left < 4; left++) {
        for (let middle = 0; middle < 4; middle++) {
            for (let right = 0; right < 4; right++) {
                const { m } = spin([left, middle, right]);
                assert.deepEqual(reels(m), [left, middle, right].map((n) => 0x40 | (n << 1)));
                // A play costs one: 25 becomes 24 before anything is paid.
                const won = Number(m.cpu.memory[0x05].toString(16)) - 24;
                paid[won] = (paid[won] || 0) + 1;
                if (left === middle && middle === right) {
                    assert.equal(won, [15, 7, 5, 4][left], `three of $${(0x40 | (left << 1)).toString(16)}`);
                } else {
                    assert.equal(won, left === 3 ? 2 : 0, `${left} ${middle} ${right}`);
                }
            }
        }
    }
    // 19 combinations win of 64. The page draws 16: the three triples that
    // pay 15, 7 and 4, and 13 of the 15 that pay 2. Three of $44, which
    // pays 5, is not among them.
    assert.deepEqual(paid, { 0: 45, 2: 15, 4: 1, 5: 1, 7: 1, 15: 1 });
});

test('Slot machine stops at 99 tokens, and gives no credit at none', () => {
    const top = spin([0, 0, 0], 0x99);
    assert.equal(top.m.cpu.memory[0x05], 0x99, '98 and 15 more is 99');
    const broke = spin([0, 1, 2], 0x01);
    assert.equal(broke.m.cpu.memory[0x05], 0x00);
    assert.ok(broke.seconds >= 20, 'with nothing left it never waits for another key');
    press(broke.m, '1');
    tick(broke.m, 4e6);
    assert.equal(broke.m.cpu.memory[0x05], 0x00);
    assert.equal(shown(broke.m).slice(4), '00');
});

test('Slot machine\'s number is the time the key took, and the reels stop from the left', () => {
    // At each showing of the displays while no key is down $09 goes up by
    // one; it is shifted once, and the reels take two bits each from it.
    const m = boardWith('slot-machine-0200.hex');
    m.cpu.PC = 0x0200;
    tick(m, 300000);
    const before = m.cpu.memory[0x09];
    let showings = 0;
    const start = m.cpu.cycles;
    while (m.cpu.cycles - start < 1e6) {
        if (m.cpu.PC === 0x0210) showings++;      // INC $09
        m.cpu.step();
    }
    assert.equal((m.cpu.memory[0x09] - before) & 0xff, showings & 0xff);
    assert.ok(showings > 200 && showings < 300, `${showings} showings in a second`);

    const { m: played, seconds } = spin([1, 2, 3]);
    assert.deepEqual(reels(played), [0x42, 0x44, 0x46]);
    // 256 showings to each reel, some 3.7 ms each.
    assert.ok(seconds > 2.8 && seconds < 2.9, `${seconds} seconds to stop three reels`);
});

// ---- Duesette ------------------------------------------------------------

/** Duesette's six digits' bytes, $8F-$94, as hex. */
const digits = (m) => [...m.cpu.memory.slice(0x8f, 0x95)].map((b) => b.toString(16).padStart(2, '0')).join(' ');

/** Duesette from $0200 until REG fixes its model, which is then made `model`. */
function sevensFrom(model) {
    const m = boardWith('duesette-0200.hex');
    runFrom(m, '0200');
    tick(m, 500000);
    press(m, 'r');
    m.cpu.memory[0x93] = model;
    m.cpu.memory[0x94] = model ^ 0x55;
    return m;
}

test('Duesette turns the digits together until REG, which fixes two configurations on the data digits', () => {
    const m = boardWith('duesette-0200.hex');
    runFrom(m, '0200');
    tick(m, 500000);
    // The ten bytes from $8F go up by one each pass, the six digits' and
    // four more past them: a pass is ten showings and a look at the keys.
    const pass = () => {
        do m.cpu.step(); while (m.cpu.PC !== 0x0212);
        return [...m.cpu.memory.slice(0x8f, 0x99)];
    };
    const before = pass();
    assert.deepEqual(before, Array(10).fill(before[0]));
    assert.deepEqual(pass(), Array(10).fill((before[0] + 1) & 0xff));
    press(m, 'r');
    const model = m.cpu.memory[0x93];
    // The model is the count at $04, which goes up by ten each pass from
    // a board switched on: always even.
    assert.equal(model % 2, 0);
    assert.equal(m.cpu.memory[0x94], model ^ 0x55, 'the right digit is the model with every other bit turned over');
    assert.equal(digits(m).slice(0, 11), '00 00 00 00');
});

test('Duesette moves the right digit up at each hex key, puts the key in, and marks the move on the address digits, four to a player', () => {
    // Page 106's own words: each figure "modifica il byte già presente
    // nella locazione 0094 con l'istruzione ASL e vi si sovrappone con
    // l'istruzione ORA".
    const m = sevensFrom(0x50);
    const after = [];
    for (const key of ['1', '2', '3', '4', '5']) {
        press(m, key);
        after.push(digits(m));
    }
    assert.deepEqual(after, [
        '00 00 00 01 50 0b',
        '00 00 01 01 50 16',
        '00 01 01 01 50 2f',
        '01 01 01 01 50 5e',
        '01 01 01 02 50 bd'
    ]);
    // A key held is one move, and the function keys are none.
    press(m, '6', 3e6);
    for (const key of ['ArrowUp', 'ArrowDown', '+', 'Enter']) press(m, key);
    assert.equal(digits(m), '01 01 02 02 50 7e');
});

test('Duesette writes "bene" when the right digit is the model, its dot aside, and on "settematto": the right digit moved up equal to the leftmost digit\'s byte', () => {
    const bene = '7c 7b 37 7b';
    // 05 to 50: four 0s move it up four places, the eighth bit, the dot,
    // aside.
    const equal = sevensFrom(0x50);
    for (const key of ['0', '0', '0', '0']) press(equal, key);
    assert.equal(equal.cpu.memory[0x94], 0x50);
    tick(equal, 2e6);
    assert.equal(digits(equal).slice(0, 11), bene);
    // 5F against 0A: seven 0s leave it blank and the leftmost digit at 02;
    // a 1 makes it 01, which moved up is 02. The page: "configurazione
    // uguale a quella del primo display a sinistra (settematto)".
    const mate = sevensFrom(0x0a);
    for (const key of ['0', '0', '0', '0', '0', '0', '0']) press(mate, key);
    assert.equal(digits(mate), '01 02 02 02 0a 80');
    press(mate, '1');
    tick(mate, 2e6);
    assert.equal(digits(mate).slice(0, 11), bene);
});

test('Duesette blinks "bene" with the stack, and RUN held for half a second starts it again only now and then', () => {
    const m = sevensFrom(0x50);
    for (const key of ['0', '0', '0', '0']) press(m, key);
    // The pause between blinks counts with the stack pointer, TXS and TSX,
    // so the stack pointer is the count and runs down page one.
    let lowest = 0xff;
    for (const end = m.cpu.cycles + 3e6; m.cpu.cycles < end;) {
        m.cpu.step();
        lowest = Math.min(lowest, m.cpu.SP);
    }
    assert.ok(lowest <= 0x01, `the stack pointer went down to ${lowest}`);
    assert.equal(digits(m).slice(0, 11), '7c 7b 37 7b');
    // RUN is looked at once a round, 1.35 s, for a moment: held half a
    // second it starts a new game in some of the tries, not all.
    let restarted = 0;
    const tries = 12;
    for (let i = 0; i < tries; i++) {
        const game = sevensFrom(0x50);
        for (const key of ['0', '0', '0', '0']) press(game, key);
        tick(game, 2e6 + i * 112000);
        game.keyDown('Enter');
        // A new game begins at the shuffle's first look at the displays.
        let shuffled = false;
        for (const end = game.cpu.cycles + 500000; game.cpu.cycles < end && !shuffled;) {
            game.cpu.step();
            shuffled = game.cpu.PC === 0x0204;
        }
        if (shuffled) restarted++;
    }
    assert.ok(restarted > 0 && restarted < tries, `${restarted} of ${tries}`);
});

// ---- Caccia al numero ----------------------------------------------------

/**
 * Caccia al numero run until REG hides the quarry, with the count at $04
 * made `count` first; the speaker's levels are kept in `levels`.
 */
function huntFrom(count) {
    const m = boardWith('caccia-al-numero-0200.hex');
    const levels = [];
    m.connectSpeaker({ level: (level, time) => levels.push([level, time]) });
    runFrom(m, '0200');
    tick(m, 200000);
    m.cpu.memory[0x04] = count;
    // REG is read at the next pass, which counts $04 up once first.
    press(m, 'r');
    return { m, levels };
}

/** Caccia's bytes: the hiding place, the note, the last step and $04. */
const hunt = (m) => ({ place: m.cpu.memory[0x07], note: m.cpu.memory[0x03], step: m.cpu.memory[0x08], count: m.cpu.memory[0x04] });

/**
 * `key` held for one reading of the keys, which comes once a round, after
 * the bars and the sound; and the program run until it has judged it.
 */
function keyOnce(m, key) {
    m.keyDown(key);
    while (m.cpu.PC !== 0xff57) m.cpu.step();
    do m.cpu.step(); while (m.cpu.PC !== 0xff7e && m.cpu.PC !== 0xff57);
    m.keyUp(key);
}

/** A guess keyed as two digits. */
function guess(m, value) {
    for (const digit of value.toString(16).padStart(2, '0')) keyOnce(m, digit);
}

test('Caccia al numero counts on the displays until REG, which hides the quarry where the count is and lights the six bottom bars', () => {
    const m = boardWith('caccia-al-numero-0200.hex');
    runFrom(m, '0200');
    tick(m, 200000);
    const fields = () => [0xfb, 0xfa, 0xf9].map((at) => m.cpu.memory[at]);
    const before = fields();
    tick(m, 44590);
    // Ten passes, 4,459 cycles each: each of the three fields goes up by ten.
    assert.deepEqual(fields(), before.map((b) => (b + 10) & 0xff));
    const { m: hidden } = huntFrom(0x43);
    const { place, note, step } = hunt(hidden);
    assert.deepEqual({ place, note, step }, { place: 0x44, note: 0x44, step: 0x7f });
    assert.equal(digits(hidden), '08 08 08 08 08 08');
});

test('Caccia al numero sounds on all eight lines of Port C, 256 periods at a time, of 10 x N + 31 cycles for the note N', () => {
    // "un segnale in uscita il cui periodo è proporzionale a un numero
    // esadecimale di due cifre che rappresenta il nascondiglio".
    for (const note of [0x01, 0x10, 0x44, 0x80, 0xff, 0x00]) {
        const { m, levels } = huntFrom(0x43);
        m.cpu.memory[0x03] = note;
        levels.length = 0;
        tick(m, 2.5e6);
        const rises = levels.filter(([level]) => level === 8).map(([, time]) => time);
        assert.ok(levels.every(([level]) => level === 0 || level === 8), 'all eight lines, or none');
        // Rises within one burst, a period apart.
        const periods = rises.slice(1).map((t, i) => Math.round((t - rises[i]) * 1e6)).filter((p) => p < 3000);
        const expected = 10 * (note || 256) + 31;
        assert.ok(periods.length >= 250, `note ${note}: ${periods.length} periods`);
        assert.ok(periods.every((p) => Math.abs(p - expected) <= 1), `note ${note}: ${[...new Set(periods)]} against ${expected}`);
    }
});

test('Caccia al numero flees from a step no shorter than the last, and is found when the guess is the hiding place', () => {
    // Fable's walk through it, hiding place $44.
    const { m } = huntFrom(0x43);
    assert.equal(hunt(m).place, 0x44);
    // 84 is 40 away: the note becomes 40, the step 4, from 44.
    guess(m, 0x84);
    assert.deepEqual([hunt(m).place, hunt(m).note, hunt(m).step], [0x44, 0x40, 0x04]);
    // 64 is 20 away, a step of 20 from 40: not shorter than 4, it flees.
    guess(m, 0x64);
    assert.notEqual(hunt(m).place, 0x44);
    assert.equal(hunt(m).step, 0x7f);
    assert.equal(digits(m), '08 08 08 08 08 08');
    // A step as long as the last makes it flee too. A guess 10 away is a
    // step from its own number; a second as much further is the same step.
    const before = hunt(m).place;
    assert.ok(before > 0x10 && before < 0x70, `hidden at ${before}`);
    guess(m, before + 0x10);
    assert.equal(hunt(m).place, before);
    const step = before - 0x10;
    assert.equal(hunt(m).step, step);
    guess(m, before + 0x10 + step);
    assert.notEqual(hunt(m).place, before);
    // Then straight to it.
    const place = hunt(m).place;
    guess(m, place);
    tick(m, 3e6);
    assert.equal(hunt(m).place, place, 'found, it stays');
    assert.equal(m.cpu.memory[0xf9], place);
});

test('Caccia al numero flees also while we wait, and at a digit keyed that is its own count', () => {
    // "persino mentre si è... in agguato": with no key down, when the count
    // at $04 has bits 0-3 and 5 clear, once in 64 rounds or so.
    const { m } = huntFrom(0x43);
    const places = new Set();
    for (let round = 0; round < 40; round++) {
        tick(m, 1.2e6);
        places.add(hunt(m).place);
    }
    assert.ok(places.size >= 2, `${[...places]}`);
    // A digit equal to the count when the key is read.
    const { m: same } = huntFrom(0x0a);
    const before = hunt(same).place;
    assert.equal(before, 0x0b);
    // The count goes up once a round, to $0C when the key is read.
    keyOnce(same, 'c');
    assert.notEqual(hunt(same).place, before);
    assert.equal(hunt(same).step, 0x7f);
});

// ---- Il gioco del 21 -----------------------------------------------------

// The game is read in its own bytes, $90-$95, which say what each step put
// there at the moment it did; and its words have letters that shown() does
// not know. It writes a digit's pattern four cycles before it moves Port B
// on, and the emulator's displays once showed each digit's pattern a place
// out: PPun?2 for Pun?20. A board's eye sees nothing of it, and since #62
// neither does the page: `onDisplays()` reads them, and a test below holds
// them to the bytes.
const LETTERS = new Map([[0x00, ' '], [0x06, '1'], [0x5b, '2'], [0x4f, '3'], [0x66, '4'], [0x6d, '5'], [0x7d, '6'],
    [0x07, '7'], [0x7f, '8'], [0x6f, '9'], [0x77, 'A'], [0x7c, 'b'], [0x39, 'C'], [0x79, 'E'], [0x71, 'F'],
    [0x50, 'r'], [0x5c, 'o'], [0x78, 't'], [0x73, 'P'], [0x1c, 'u'], [0x54, 'n'], [0x53, '?'], [0x40, '-'], [0x38, 'L'], [0x3f, '0']]);
const letters = (bytes) => [...bytes].map((b) => LETTERS.get(b & 0x7f) ?? '<' + b.toString(16) + '>').join('');
const words21 = (m) => letters(m.cpu.memory.slice(0x90, 0x96));
/** The 21's words as the six displays show them, a frame on. */
const onDisplays = (m) => {
    tick(m, 16667);
    return letters(m.getDisplay());
};

// What the page lost under the vectors, as Tiro al bersaglio on page 89 has
// the same routine end: BPL $03F7 and LDA $0092, whose last byte and the
// RTS are the `00 60` printed at $0400. The Corsa dei cavalli's, page 74,
// ends BPL and RTS, and gives back the same number.
const ROUTINE_END = { 0x3fc: 0x10, 0x3fd: 0xf9, 0x3fe: 0xad, 0x3ff: 0x92 };

/**
 * Steps until PC is one of `pcs`; the cycles it took, or -1 past `max`. A
 * halted CPU fails it, as it fails every loop of steps here (`failOnHalt()`).
 */
function until(m, pcs, max = 4e7) {
    const start = m.cpu.cycles;
    while (m.cpu.cycles - start < max) {
        m.cpu.step();
        if (pcs.includes(m.cpu.PC)) return m.cpu.cycles - start;
    }
    return -1;
}

/**
 * The 21 at its first question, with `ROUTINE_END` in place, and ways to play
 * it: `stack('A2F')` puts those cards next on the deck, first dealt first
 * (F a ten, its four suits in turn); `key(k)` holds a key 40 ms; `go()` runs
 * to the next question ($025C) or wait for a card ($0287) and gives the
 * words of each pause on the way, $0328 being where a pause begins.
 */
function game21(patch = ROUTINE_END) {
    const m = boardWith('gioco-del-21-0200.hex', patch);
    runFrom(m, '0200');
    assert.notEqual(until(m, [0x025c]), -1, 'the first question');
    const ranks = 'A23456789F';
    const g = {
        m,
        pauses: [],
        stack(order) {
            const used = {};
            [...order].forEach((card, i) => {
                const rank = ranks.indexOf(card);
                used[rank] = (used[rank] ?? 0) + 1;
                m.cpu.memory[0x40 + 51 - i] = rank * 4 + ((used[rank] - 1) & 3);
            });
            m.cpu.memory[0x76] = 51;
        },
        key(k, hold = 40000) {
            m.keyDown(k);
            const end = m.cpu.cycles + hold;
            while (m.cpu.cycles < end) {
                m.cpu.step();
                if (m.cpu.PC === 0x0328) g.pauses.push(words21(m));
            }
            m.keyUp(k);
        },
        go() {
            const end = m.cpu.cycles + 4e7;
            while (m.cpu.cycles < end) {
                m.cpu.step();
                if (m.cpu.PC === 0x0328) g.pauses.push(words21(m));
                if (m.cpu.PC === 0x025c || m.cpu.PC === 0x0287) {
                    const seen = g.pauses.splice(0);
                    return { at: m.cpu.PC === 0x025c ? 'question' : 'cards', seen };
                }
            }
            return assert.fail('neither a question nor a wait for a card in 4e7 cycles');
        },
        tokens: () => m.cpu.memory[0x77].toString(16).padStart(2, '0')
    };
    return g;
}

test('Il gioco del 21 as printed runs into the vectors at $03FC and stops before it deals', () => {
    const m = boardWith('gioco-del-21-0200.hex');
    assert.deepEqual([...m.cpu.memory.slice(0x3fc, 0x400)], [0x00, 0xfe, 0x6f, 0xf5], 'the board\'s vectors, NMI $FE00, IRQ $F56F');
    const warn = console.warn;
    const log = console.log;
    console.warn = console.log = () => {};
    try {
        runFrom(m, '0200');
        tick(m, 2e6);
    } finally {
        console.warn = warn;
        console.log = log;
    }
    // JSR $03EC at $0212 reaches the BRK at $03FC, which goes through the
    // IRQ vector to $F56F, where there is nothing.
    assert.equal(m.cpu.halted, true);
    assert.ok(m.cpu.PC >= 0xf56f && m.cpu.PC <= 0xf570, m.cpu.PC.toString(16));
    assert.equal(m.cpu.memory[0x0090], 0x00, 'nothing shown');
});

test('Il gioco del 21 with the routine\'s end: CArtE-, Pun?20, and a first hand that the routine\'s number does not change', () => {
    // The routine at $03EC is the Corsa dei cavalli's, page 74, $02C5, to
    // its DEX: the same sixteen bytes.
    const m = boardWith('gioco-del-21-0200.hex', ROUTINE_END);
    assert.deepEqual([...m.cpu.memory.slice(0x3ec, 0x3fc)],
        [0x38, 0xa5, 0x92, 0x65, 0x95, 0x65, 0x96, 0x85, 0x91, 0xa2, 0x04, 0xb5, 0x91, 0x95, 0x92, 0xca]);
    // The end put under the vectors and the `00 60` printed at $0400 are
    // Tiro al bersaglio's, page 89, after its DEX.
    const tiro = listing('tiro-al-bersaglio-0200.hex')[0].bytes;
    assert.deepEqual([...m.cpu.memory.slice(0x3fc, 0x402)], tiro.slice(0xc6, 0xcc));
    runFrom(m, '0200');
    assert.notEqual(until(m, [0x0328, 0x0330]), -1);
    assert.equal(words21(m), 'CArtE-');
    assert.equal(onDisplays(m), 'CArtE-', 'on the displays, each in its place');
    until(m, [0x025c]);
    assert.equal(words21(m), 'Pun?20');
    const pack = [...m.cpu.memory.slice(0x40, 0x74)];
    // Waiting for the bet it scans the displays every 12.6 ms, slower than
    // the monitor's 4.3 ms, and is seen steady at every frame for a second.
    for (let frame = 0; frame < 60; frame++) assert.equal(onDisplays(m), 'Pun?20', `frame ${frame}`);
    // On a board switched on, page zero 00, the first hand is F 2 against
    // an F, with a 2 hidden ($7A, the rank, 1).
    const g = game21();
    g.key('5');
    const hand = g.go();
    assert.equal(hand.at, 'cards');
    assert.equal(words21(g.m), 'F2   F');
    assert.equal(g.m.cpu.memory[0x7a], 1);
    // The routine's number goes to $80, which the shuffle writes before it
    // reads: without the call, or with another number there, the same pack.
    // $81-$85 at RUN are all that decide it.
    const packOf = (patch, before = {}) => {
        const b = boardWith('gioco-del-21-0200.hex', { ...ROUTINE_END, ...patch });
        for (const [at, v] of Object.entries(before)) b.cpu.memory[Number(at)] = v;
        runFrom(b, '0200');
        until(b, [0x025c]);
        return [...b.cpu.memory.slice(0x40, 0x74)];
    };
    assert.deepEqual(packOf({ 0x212: 0xea, 0x213: 0xea, 0x214: 0xea }), pack);
    assert.deepEqual(packOf({}, { 0x80: 0x77, 0x92: 0x5a, 0x95: 0x13 }), pack);
    assert.notDeepEqual(packOf({}, { 0x81: 0x01 }), pack);
});

test('Il gioco del 21 plays as the page says: a bet, cards on the keys 3 4 5, 0 to stand, tot-, SBALLA, tokens', () => {
    // The first hand of a board switched on: F 2 against F and a hidden 2.
    // Stand on 12; the dealer draws 4 and 6 and goes over.
    let g = game21();
    g.key('5');
    g.go();
    g.key('0');
    let r = g.go();
    assert.deepEqual(r.seen, ['tot-12', '    2F', '   42F', '  642F', '5bALLA']);
    assert.equal(r.at, 'question');
    assert.equal(g.tokens(), '25');
    assert.equal(words21(g.m), 'Pun?25');
    // A bet above the purse, and 0, are passed over.
    g = game21();
    g.m.cpu.memory[0x77] = 0x05;
    for (const k of ['9', '6', '0']) {
        g.m.keyDown(k);
        assert.equal(until(g.m, [0x026d], 200000), -1, k);
        g.m.keyUp(k);
    }
    // A card at the key one more than the cards held, and over 21.
    g = game21();
    g.stack('F2F2F');
    g.key('1');
    g.go();
    g.key('4');
    assert.equal(g.m.cpu.memory[0x96], 2, 'not the key for the third card');
    g.key('3');
    r = g.go();
    assert.deepEqual(r.seen, ['FFF  2', '5bALLA']);
    assert.equal(g.tokens(), '19');
});

test('Il gioco del 21: the dealer draws to 17, an ace 11 if it fits; five cards win for either; a tie changes nothing', () => {
    const hand = (cards, stand = true, draw = []) => {
        const g = game21();
        g.stack(cards);
        g.key('5');
        g.go();
        for (const k of draw) g.key(k);
        if (stand) g.key('0');
        const r = g.go();
        return { seen: r.seen, tokens: g.tokens() };
    };
    // Player A F, dealer 2 2 2 2 3: the dealer's five cards beat 21.
    assert.deepEqual(hand('A2F2223'), { seen: ['tot-21', '    22', '   222', '  2222', ' 32222'], tokens: '15' });
    // Player 2 2 2 3 3, five cards under 21, against F F: won, the dealer
    // not played.
    assert.deepEqual(hand('2F2F233', false, ['3', '4', '5']), { seen: ['22233F'], tokens: '25' });
    // A F and a third card A is 12: the ace counted 11 would pass 21.
    assert.deepEqual(hand('AFF7A', true, ['3']), { seen: ['tot-12', '    7F', 'tot-17'], tokens: '15' });
    // A 6 against A 6: the dealer stands on a soft 17, and a tie.
    assert.deepEqual(hand('AA66'), { seen: ['tot-17', '    6A', 'tot-17'], tokens: '20' });
});

test('Il gioco del 21: no tokens is Pun?00 for ever, and the purse stops at 99', () => {
    let g = game21();
    g.m.cpu.memory[0x77] = 0x01;
    g.stack('5F6F');
    g.key('1');
    g.go();
    g.key('0');
    g.go();
    assert.equal(g.tokens(), '00');
    for (const k of ['1', '9', '0', 'f', 'Enter']) {
        g.m.keyDown(k);
        assert.equal(until(g.m, [0x026d], 200000), -1, k);
        g.m.keyUp(k);
    }
    tick(g.m, 1e7);
    assert.equal(words21(g.m), 'Pun?00');
    g = game21();
    g.m.cpu.memory[0x77] = 0x95;
    g.stack('F9F8');
    g.key('9');
    g.go();
    g.key('0');
    g.go();
    assert.equal(g.tokens(), '99');
});

test('Il gioco del 21 does not wait for keys: a bet kept down draws a card, and a press during the first 1.63 s is lost', () => {
    let g = game21();
    g.stack('2345F');
    g.m.keyDown('3');
    g.go();
    assert.equal(g.m.cpu.memory[0x96], 2);
    tick(g.m, 100000);
    g.m.keyUp('3');
    assert.equal(g.m.cpu.memory[0x96], 3, 'the 3 of the bet, still down, is the key for the third card');
    g = game21();
    g.stack('2345F');
    g.key('1');
    tick(g.m, 300000);
    g.key('3', 500000);
    g.go();
    assert.equal(g.m.cpu.memory[0x96], 2);
});

test('Il gioco del 21 shuffles when fewer than ten cards are left at the start of a hand', () => {
    // A hand of four, F 9 F 8: player F F stands on 20, dealer 9 8 on 17,
    // from `left` cards.
    const fromLeft = (left) => {
        const g = game21();
        g.stack('F9F8');
        for (let i = 0; i < 4; i++) g.m.cpu.memory[0x40 + left - 1 - i] = g.m.cpu.memory[0x40 + 51 - i];
        g.m.cpu.memory[0x76] = left - 1;
        g.key('1');
        g.go();
        g.key('0');
        assert.equal(g.go().at, 'question');
        return g.m.cpu.memory[0x76];
    };
    assert.equal(fromLeft(14), 9, 'ten left: no shuffle');
    // Nine left: a new pack, dealt again from the top.
    assert.equal(fromLeft(13) > 40, true);
});

// ---- Il labirinto ----------------------------------------------------------

/** The maze's six digits, left to right, the player's blink taken out. */
const mazeDigits = (m) => [0xe2, 0xe0, 0xde, 0xdc, 0xda, 0xd8]
    .map((at) => (m.cpu.memory[at] & (at === 0xde ? 0x3f : 0x7f)).toString(16).padStart(2, '0')).join(' ');
const mazePlace = (m) => [m.cpu.memory[0xd2], m.cpu.memory[0xd4]];

/**
 * What the maze's six displays show over 400 ms, frame by frame: for each,
 * the patterns seen, in hex, joined by '/'. The player blinks, its bar on
 * for some 76 ms and off as long. The scan writes each digit's pattern four
 * cycles before it selects the digit, and the emulator once drew the maze
 * a digit to the left, with two steady bars out where nothing but the
 * player should show (#62).
 */
function mazeSeen(m) {
    const seen = [0, 1, 2, 3, 4, 5].map(() => new Set());
    for (let frame = 0; frame < 24; frame++) {
        tick(m, 16667);
        m.getDisplay().forEach((pattern, digit) => seen[digit].add(pattern.toString(16).padStart(2, '0')));
    }
    return seen.map((patterns) => [...patterns].sort().join('/')).join(' ');
}

/**
 * The maze as the page prints it. RUN at $0200 changes it first, so the
 * program is entered at $0227, past the changes, with RUN's code, 13, in
 * $D7, the last key seen, so that the RUN still down is not taken for a
 * new maze.
 */
function printedMaze() {
    const m = boardWith('labirinto-0200.hex', { 0xd7: 0x13 });
    runFrom(m, '0227');
    tick(m, 100000);
    return m;
}

test('Il labirinto as printed is left in 43 moves, and out nothing shows but the player', () => {
    const m = printedMaze();
    assert.deepEqual(mazePlace(m), [0xda, 8]);
    assert.equal(mazeDigits(m), '09 09 01 49 40 00');
    assert.equal(mazeSeen(m), '09 09 01/41 49 40 00', 'the player blinking on the third');
    const walk = '1144111111144944144944144999999966994444444';
    for (const k of walk.slice(0, 2)) press(m, k, 30000);
    assert.equal(mazeDigits(m), '01 09 00 49 00 48');
    assert.equal(mazeSeen(m), '01 09 00/40 49 00 48');
    for (const k of walk.slice(2)) press(m, k, 30000);
    assert.deepEqual(mazePlace(m), [0xfc, 8]);
    assert.equal(mazeDigits(m), '00 00 00 00 00 00');
    assert.equal(mazeSeen(m), '00 00 00/40 00 00 00', 'out, the player alone');
    // One step further the table at $0308 shows as wall, and that is as
    // far as it goes.
    press(m, '4', 30000);
    assert.equal(mazeDigits(m), '09 00 00 00 00 00');
    assert.equal(mazeSeen(m), '09 00 00/40 00 00 00');
    for (let i = 0; i < 3; i++) press(m, '4', 30000);
    assert.deepEqual(mazePlace(m), [0xfe, 8]);
});

test('Il labirinto moves once a press, stops at walls, and passes other keys over', () => {
    const m = printedMaze();
    press(m, '1', 2e6);
    assert.deepEqual(mazePlace(m), [0xda, 9], 'held two seconds, one move');
    press(m, '9', 30000);
    press(m, '6', 30000);
    assert.deepEqual(mazePlace(m), [0xda, 8], 'a wall to the right');
    press(m, '9', 30000);
    assert.deepEqual(mazePlace(m), [0xda, 8], 'a wall above');
    for (const k of ['0', '2', '5', 'a', 'f', 'ArrowUp', 'ArrowDown', '+', 'r']) press(m, k, 30000);
    assert.deepEqual(mazePlace(m), [0xda, 8]);
    press(m, '4', 30000);
    assert.deepEqual(mazePlace(m), [0xdc, 8]);
    press(m, '1', 30000);
    assert.deepEqual(mazePlace(m), [0xdc, 8], 'a wall below');
    // From the start, down to the maze's own bottom edge, row 17, and no
    // further.
    const edge = printedMaze();
    for (let i = 0; i < 12; i++) press(edge, '1', 30000);
    assert.deepEqual(mazePlace(edge), [0xda, 17]);
});

test('Il labirinto makes each maze from the last: RUN turns over one pair of cells for each bit of a count', () => {
    // The eight pairs, as bytes of the maze and the bits turned in each.
    const pairs = [0, 1, 2, 3, 4, 5, 6, 7].map((bit) => {
        const m = boardWith('labirinto-0200.hex');
        const before = [...m.cpu.memory.slice(0x2de, 0x2fc)];
        m.cpu.memory[0xd0] = 1 << bit; // the count at RUN, already one less
        m.cpu.PC = 0x0207;
        until(m, [0x0227]);
        const after = [...m.cpu.memory.slice(0x2de, 0x2fc)];
        return before.map((b, i) => b ^ after[i]).flatMap((x, i) => (x ? [[0x2de + i, x]] : []));
    });
    assert.deepEqual(pairs, [
        [[0x2e3, 0x01], [0x2e5, 0x02]],
        [[0x2e9, 0x04], [0x2eb, 0x02]],
        [[0x2ee, 0x80], [0x2f0, 0x40]],
        [[0x2ee, 0x10], [0x2f0, 0x01]],
        [[0x2f2, 0x80], [0x2f4, 0x10]],
        [[0x2f6, 0x02], [0x2f8, 0x04]],
        [[0x2f5, 0x40], [0x2f7, 0x80]],
        [[0x2ee, 0x40], [0x2f0, 0x10]]
    ]);
    // The page's maze is Butterfield's (The First Book of KIM, page 90)
    // with the pairs of bits 2 to 5 turned over: printed from a board on
    // which the game had been run.
    const m = boardWith('labirinto-0200.hex');
    for (const bit of [2, 3, 4, 5]) for (const [at, x] of pairs[bit]) m.cpu.memory[at] ^= x;
    assert.deepEqual([...m.cpu.memory.slice(0x2ea, 0x2f9)],
        [0x51, 0x7d, 0x5d, 0x04, 0x51, 0xb6, 0x54, 0x14, 0xf7, 0xd5, 0x04, 0x54, 0x7f, 0x5e, 0x01]);
    // RUN in the middle of a game: back at the start, the maze changed.
    const g = printedMaze();
    for (const k of '114411') press(g, k, 30000);
    const before = [...g.cpu.memory.slice(0x2de, 0x2fc)];
    press(g, 'Enter', 150000);
    tick(g, 100000);
    assert.deepEqual(mazePlace(g), [0xda, 8]);
    assert.notDeepEqual([...g.cpu.memory.slice(0x2de, 0x2fc)], before);
});

// ---- La tombola elettronica ---------------------------------------------

const TOMBOLA = 'tombola-0200.hex';

// Its words have letters that shown() does not know: VIA, P, U---, the i and
// o of D, -E and FINE. The digits are the monitor's, bit 7 and all.
const TOMBOLA_LETTERS = new Map([[0x00, ' '], [0x3f, '0'], [0x06, '1'], [0x5b, '2'], [0x4f, '3'], [0x66, '4'],
    [0x6d, '5'], [0x7d, '6'], [0x07, '7'], [0x7f, '8'], [0x6f, '9'], [0x3e, 'U'], [0x30, 'I'], [0x77, 'A'],
    [0x10, 'i'], [0x5c, 'o'], [0x40, '-'], [0x79, 'E'], [0x73, 'P'], [0x71, 'F'], [0x37, 'N']]);
const tombolaLetters = (bytes) => [...bytes].map((b) => TOMBOLA_LETTERS.get(b & 0x7f) ?? '<' + b.toString(16) + '>').join('');
/** What the program has put in the six digits' bytes, $8F-$94. */
const tombolaWords = (m) => tombolaLetters(m.cpu.memory.slice(0x8f, 0x95));
/** What the six displays show, a frame on. */
const tombolaSeen = (m) => {
    tick(m, 16667);
    return tombolaLetters(m.getDisplay());
};
const tombolaDecimal = (b) => (b >> 4) * 10 + (b & 15);
/** The numbers out, in the order they came out: the table at $11-$6A. */
function tombolaOut(m) {
    const order = [];
    for (let n = 1; n <= 90; n++) if (m.cpu.memory[0x10 + n]) order[m.cpu.memory[0x10 + n] - 1] = n;
    return order;
}
/**
 * Steps until PC is one of `pcs`, and gives the cycles it took; fails past
 * `max` cycles, and at a halt (`failOnHalt()`), so that every target is
 * reached and none is waited for for ever.
 */
function tombolaUntil(m, pcs, max = 4e7) {
    const start = m.cpu.cycles;
    while (m.cpu.cycles - start < max) {
        m.cpu.step();
        if (pcs.includes(m.cpu.PC)) return m.cpu.cycles - start;
    }
    return assert.fail(`none of ${pcs.map((pc) => pc.toString(16))} in ${max} cycles, PC ${m.cpu.PC.toString(16)}`);
}
/** The game started as the page says, AD 0230 RUN, and RUN let go. */
function tombola(patch) {
    const m = boardWith(TOMBOLA, patch);
    runFrom(m, '0230');
    tick(m, 200000);
    return m;
}
/** F held until a number comes out, then let go: one draw. */
function tombolaDraw(m) {
    const before = m.cpu.memory[0x0c];
    m.keyDown('f');
    for (let t = 0; t < 40 && m.cpu.memory[0x0c] === before; t++) tick(m, 20000);
    m.keyUp('f');
    tick(m, 60000);
    return tombolaOut(m)[before];
}
/** A number keyed as two digits. */
function tombolaKey(m, n) {
    for (const digit of String(n).padStart(2, '0')) press(m, digit);
}
/** A board with every number out but those in `left`, as if drawn 1 to 90 in order. */
function tombolaLeft(left) {
    const m = tombola();
    let order = 0;
    for (let n = 1; n <= 90; n++) if (!left.includes(n)) m.cpu.memory[0x10 + n] = ++order;
    m.cpu.memory[0x0c] = order;
    return m;
}

test('La tombola elettronica starts at 0230 with VIA, as the page says; from 0200 it stops at the page\'s IRQ vector', () => {
    // "l'istruzione di inizio è posizionata nella locazione 0230 [...] AD
    // 0230 RUN apparirà sul display la parola VIA". The V is a U.
    const m = tombola();
    assert.equal(tombolaWords(m), 'UIA   ');
    assert.equal(tombolaSeen(m), 'UIA   ');
    // $0200 is a routine. Run from there, its RTS at $020C takes where to
    // go from $0100-$0101, the foot of the stack, which nothing has written.
    // The emulator clears RAM at power on, so it returns into page zero, and
    // the BRK at $0001 goes through the IRQ vector the page prints at $03FE,
    // $F56F, where there is nothing.
    const from0200 = boardWith(TOMBOLA);
    assert.deepEqual([...from0200.cpu.memory.slice(0x3fc, 0x400)], [0x00, 0xfe, 0x6f, 0xf5]);
    const warn = console.warn;
    const log = console.log;
    console.warn = console.log = () => {};
    try {
        runFrom(from0200, '0200');
        tick(from0200, 2e6);
    } finally {
        console.warn = warn;
        console.log = log;
    }
    assert.equal(from0200.cpu.halted, true);
    assert.ok(from0200.cpu.PC >= 0xf56f && from0200.cpu.PC <= 0xf570, from0200.cpu.PC.toString(16));
    // On a board those two bytes are whatever the RAM holds. With side 2's
    // first program loaded, the numbers 00 to 32 at $0100-$0132, the RTS
    // goes into it, to $0101.
    for (const [first, to] of [[false, 0x0001], [true, 0x0101]]) {
        const m = boardWith(TOMBOLA);
        if (first) m.cpu.memory.set(Array.from({ length: 0x33 }, (_, i) => i), 0x0100);
        tick(m);
        for (const key of ['ArrowUp', '0', '2', '0', '0']) press(m, key);
        m.keyDown('Enter');
        tombolaUntil(m, [0x020c]);
        assert.equal(m.cpu.SP, 0xff);
        m.cpu.step();
        assert.equal(m.cpu.PC, to);
    }
});

test('La tombola elettronica walks round all 90 numbers, eight on at each showing of the displays, in 0.43 s', () => {
    const m = tombola();
    // $0F at each pass, as it is looked up in the table.
    tombolaUntil(m, [0x0268]);
    const walk = [];
    const passes = [];
    for (let i = 0; i <= 90; i++) {
        walk.push(tombolaDecimal(m.cpu.memory[0x0f]));
        passes.push(tombolaUntil(m, [0x0268]));
    }
    assert.equal(walk[90], walk[0]);
    assert.deepEqual([...walk.slice(0, 90)].sort((a, b) => a - b), Array.from({ length: 90 }, (_, i) => i + 1));
    // In decimal, eight on; past 90, the units, but 1 and 2 change places,
    // which joins the odd numbers and the even into one round.
    const after = (n) => walk[(walk.indexOf(n) + 1) % 90];
    assert.equal(after(24), 32);
    assert.equal(after(82), 90);
    assert.equal(after(90), 8);
    assert.equal(after(83), 2);
    assert.equal(after(84), 1);
    // A pass is the monitor's showing of the six digits, 4119 cycles, and the
    // number's conversion to binary, 11 cycles a unit: 4.27 to 5.26 ms. Each
    // pass counted here begins with the conversion of `walk[i]`, and the
    // step past 90 that follows 83 to 90 takes ten to twelve cycles more.
    passes.slice(0, 90).forEach((cycles, i) => {
        const n = walk[i];
        const more = cycles - 11 * n - 4263;
        if (n >= 83) assert.ok(more >= 10 && more <= 12, `${n}: ${cycles}`);
        else assert.equal(more, 0, `${n}: ${cycles}`);
    });
    assert.equal(Math.min(...passes.slice(0, 90)), 4274);
    assert.equal(Math.max(...passes.slice(0, 90)), 5264);
    assert.equal(passes.slice(0, 90).reduce((a, b) => a + b, 0), 428803);
});

test('La tombola elettronica draws each number once at F, on the data digits, and FINE after the 90th', () => {
    const m = tombola();
    const drawn = [];
    for (let i = 0; i < 90; i++) {
        const n = tombolaDraw(m);
        drawn.push(n);
        const two = String(n).padStart(2, '0');
        assert.equal(tombolaWords(m), '    ' + two);
        assert.equal(tombolaSeen(m), '    ' + two);
    }
    assert.deepEqual([...drawn].sort((a, b) => a - b), Array.from({ length: 90 }, (_, i) => i + 1));
    // The count at $0C and the table at $10 + n, the order n came out in,
    // are binary; the walk at $0F and the number at $0E are decimal.
    assert.equal(m.cpu.memory[0x0c], 90);
    drawn.forEach((n, i) => assert.equal(m.cpu.memory[0x10 + n], i + 1));
    assert.equal(m.cpu.memory[0x10], 0);
    // "Dopo aver estratto il 90° numero, se premiamo ancora il tasto F
    // comparirà sul display la parola FINE."
    press(m, 'f');
    tick(m, 100000);
    assert.equal(tombolaWords(m), 'FINE  ');
    assert.equal(tombolaSeen(m), 'FINE  ');
    assert.equal(m.cpu.memory[0x0c], 90);
    press(m, 'f');
    tick(m, 100000);
    assert.equal(tombolaWords(m), 'FINE  ');
    // A number keyed and then F: FINE forgets it, and D shows 00.
    tombolaKey(m, 45);
    assert.equal(tombolaWords(m), '45    ');
    press(m, 'f');
    tick(m, 100000);
    assert.equal(tombolaWords(m), 'FINE  ');
    press(m, 'd');
    tick(m, 100000);
    assert.equal(tombolaWords(m), '00    ');
    // All out, every key is read at every pass: E, then B and C through the
    // 90 in the order they came out, and D on the last of the table.
    press(m, 'e');
    tick(m, 100000);
    assert.equal(tombolaWords(m), '90-E  ');
    press(m, 'b');
    for (const n of drawn) {
        press(m, 'c');
        assert.equal(tombolaWords(m), String(n).padStart(2, '0') + '    ');
    }
    press(m, 'c');
    assert.equal(tombolaWords(m), 'U---  ');
    tombolaKey(m, 90);
    press(m, 'd');
    assert.equal(tombolaWords(m), '90 i  ');
});

test('La tombola elettronica says at D whether a number keyed is out, "24 i" or "24 o", and 00 with none keyed', () => {
    const m = tombola();
    press(m, 'd');
    tick(m, 100000);
    assert.equal(tombolaWords(m), '00    ', 'D with no number');
    const out = [tombolaDraw(m), tombolaDraw(m), tombolaDraw(m)];
    const last = String(out[2]).padStart(2, '0');
    // The number keyed shows on the first two digits as it is keyed.
    tombolaKey(m, out[0]);
    assert.equal(tombolaWords(m), String(out[0]).padStart(2, '0') + '  ' + last);
    press(m, 'd');
    tick(m, 100000);
    assert.equal(tombolaWords(m), String(out[0]).padStart(2, '0') + ' i' + last);
    assert.equal(tombolaSeen(m), String(out[0]).padStart(2, '0') + ' i' + last);
    let notOut = 1;
    while (out.includes(notOut)) notOut++;
    tombolaKey(m, notOut);
    press(m, 'd');
    tick(m, 100000);
    assert.equal(tombolaWords(m), String(notOut).padStart(2, '0') + ' o' + last);
    // A number past 90 is not out; D again, with the number used up, is 00.
    tombolaKey(m, 95);
    press(m, 'd');
    tick(m, 100000);
    assert.equal(tombolaWords(m), '95 o' + last);
    press(m, 'd');
    tick(m, 100000);
    assert.equal(tombolaWords(m), '00  ' + last);
    // Only the last two digits keyed count.
    for (const digit of '123') press(m, digit);
    assert.equal(tombolaWords(m), '23  ' + last);
    // A number keyed and then F: the draw forgets it, and D shows 00.
    tombolaKey(m, 45);
    const drawn = String(tombolaDraw(m)).padStart(2, '0');
    assert.equal(tombolaWords(m), '    ' + drawn);
    press(m, 'd');
    tick(m, 100000);
    assert.equal(tombolaWords(m), '00  ' + drawn);
});

test('La tombola elettronica counts at E, NN-E, but shows 56-E before the first number; B shows P, and C the numbers in order, then U---', () => {
    const m = tombola();
    // The count is turned into decimal by adding 1 as many times as it
    // says, and with X at 0 the loop goes round 256 times.
    press(m, 'e');
    tick(m, 100000);
    assert.equal(tombolaWords(m), '56-E  ');
    press(m, 'c');
    tick(m, 100000);
    assert.equal(tombolaWords(m), 'U---  ', 'nothing out to see');
    // A number keyed and then C: U--- forgets it, and D shows 00.
    tombolaKey(m, 45);
    press(m, 'c');
    tick(m, 100000);
    assert.equal(tombolaWords(m), 'U---  ');
    press(m, 'd');
    tick(m, 100000);
    assert.equal(tombolaWords(m), '00    ');
    const out = [];
    for (let i = 0; i < 5; i++) out.push(tombolaDraw(m));
    const two = (n) => String(n).padStart(2, '0');
    const last = two(out[4]);
    press(m, 'e');
    tick(m, 100000);
    assert.equal(tombolaWords(m), '05-E' + last);
    // C needs no B first: a game starts at the first number out.
    press(m, 'c');
    tick(m, 100000);
    assert.equal(tombolaWords(m), two(out[0]) + '  ' + last);
    press(m, 'b');
    tick(m, 100000);
    assert.equal(tombolaWords(m), 'P   ' + last);
    for (const n of out) {
        press(m, 'c');
        tick(m, 100000);
        assert.equal(tombolaWords(m), two(n) + '  ' + last);
    }
    press(m, 'c');
    tick(m, 100000);
    assert.equal(tombolaWords(m), 'U---' + last);
    press(m, 'c');
    tick(m, 100000);
    assert.equal(tombolaWords(m), 'U---' + last);
    // C goes on from where it stopped when another number comes out.
    const sixth = tombolaDraw(m);
    press(m, 'c');
    tick(m, 100000);
    assert.equal(tombolaWords(m), two(sixth) + '  ' + two(sixth));
});

test('La tombola elettronica reads the keys in decimal mode: RUN, 19, starts a new game, and A, AD, DA, + and REG do nothing', () => {
    // The code the monitor's key routine gives at $0291, for each key.
    const codeOf = (key) => {
        const m = tombola();
        m.keyDown(key);
        tombolaUntil(m, [0x0291]);
        m.keyUp(key);
        return m.cpu.A;
    };
    const keys = [...'0123456789abcdef', 'ArrowUp', 'ArrowDown', '+', 'Enter', 'r'];
    assert.deepEqual(keys.map(codeOf), [0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09,
        0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17, 0x18, 0x19, 0x20]);
    // "Per ricominciare basterà premere" a key the scan of the page has lost;
    // $0380 compares with 19, which is RUN.
    const m = tombola();
    tombolaDraw(m);
    tombolaDraw(m);
    press(m, 'Enter');
    tick(m, 100000);
    assert.equal(tombolaWords(m), 'UIA   ');
    assert.equal(m.cpu.memory[0x0c], 0);
    assert.deepEqual(tombolaOut(m), []);
    for (const key of ['a', 'ArrowUp', 'ArrowDown', '+', 'r']) {
        const g = tombola();
        tombolaDraw(g);
        const before = [...g.cpu.memory.slice(0x08, 0x0d), ...g.cpu.memory.slice(0x10, 0x95)];
        press(g, key);
        tick(g, 100000);
        assert.deepEqual([...g.cpu.memory.slice(0x08, 0x0d), ...g.cpu.memory.slice(0x10, 0x95)], before, key);
    }
});

test('La tombola elettronica reads the keys only when the walk is on a number not out: with one left, once in 0.43 s', () => {
    // "alla estrazione degli ultimi dieci numeri [...] Può capitare di
    // dover premere più di una volta il tasto F per estrarre il numero."
    const m = tombolaLeft([45]);
    tombolaUntil(m, [0x0276]);
    // A look comes once a round of the walk.
    const revolution = tombolaUntil(m, [0x0276]);
    assert.ok(revolution > 425000 && revolution < 432000, String(revolution));
    // A press of a tenth of a second just after a look is lost, F or any
    // other key.
    for (const key of ['f', 'e']) {
        const words = tombolaWords(m);
        tombolaUntil(m, [0x0249]);
        m.keyDown(key);
        tick(m, 100000);
        m.keyUp(key);
        tombolaUntil(m, [0x0276]);
        tombolaUntil(m, [0x0249]);
        assert.equal(m.cpu.memory[0x0c], 89, key);
        assert.equal(tombolaWords(m), words, key);
    }
    // Held over the next look, it is taken.
    m.keyDown('f');
    tick(m, 450000);
    m.keyUp('f');
    tick(m, 100000);
    assert.equal(m.cpu.memory[0x0c], 90);
    assert.equal(tombolaWords(m), '    45');
    // All out, the keys are read at every pass again.
    tombolaUntil(m, [0x0249]);
    tombolaUntil(m, [0x0276], 6000);
});

test('La tombola elettronica takes a key let go between its look and its read for F, as no key reads 15 in decimal mode', () => {
    const m = tombola();
    tombolaDraw(m);
    m.keyDown('5');
    tombolaUntil(m, [0x028e]);
    m.keyUp('5');
    tick(m, 100000);
    assert.equal(m.cpu.memory[0x0c], 2);
    assert.equal(m.cpu.memory[0x09], 0, 'the 5 was not keyed');
});

test('La tombola elettronica stops at HLT through the page\'s NMI vector, and the RUN that resumes it starts a new game unless it is up before the next look at the keys', () => {
    const m = tombola();
    for (let i = 0; i < 5; i++) tombolaDraw(m);
    press(m, 'h');
    tick(m, 100000);
    assert.equal(m.cpu.memory[0x0c], 5);
    // The monitor shows where it stopped: in START, which is most of a pass.
    assert.match(shown(m), /^FF[34]/);
    press(m, 'Enter');
    tick(m, 100000);
    assert.equal(tombolaWords(m), 'UIA   ');
    assert.equal(m.cpu.memory[0x0c], 0);
    // Let go before the program next looks at the keys, RUN goes on with
    // the game. HLT stopped it in START, whose digit at $FC the monitor's
    // own showing overwrites, so that it lights more digits before it
    // returns: up 3 ms after the monitor's RTI, RUN goes on; 6 ms after,
    // it starts a new game.
    for (const [after, count] of [[3000, 5], [6000, 0]]) {
        const g = tombola();
        for (let i = 0; i < 5; i++) tombolaDraw(g);
        press(g, 'h');
        tick(g, 100000);
        assert.match(shown(g), /^FF[34]/);
        g.keyDown('Enter');
        tombolaUntil(g, [0xfed9]);
        g.cpu.step();
        tick(g, after);
        g.keyUp('Enter');
        tick(g, 100000);
        assert.equal(g.cpu.memory[0x0c], count, `let go ${after} cycles after the RTI`);
    }
});

test('La tombola elettronica as a transcription of the magazine\'s earlier printing has it: three of the five bytes where it differs from the page change the game, two only the IRQ vector', () => {
    // $0253 10 for 91: the walk is a round of ten, 1 9 7 5 3 2 0 8 6 4, and
    // once 1 to 9 and 00 are out the keys are never read again.
    {
        const m = tombola({ 0x253: 0x10 });
        tombolaUntil(m, [0x0268]);
        const walk = new Set();
        for (let i = 0; i < 40; i++) {
            walk.add(tombolaDecimal(m.cpu.memory[0x0f]));
            tombolaUntil(m, [0x0268]);
        }
        assert.deepEqual([...walk].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (let i = 0; i < 12; i++) press(m, 'f', 100000);
        assert.equal(m.cpu.memory[0x0c], 10);
        const words = tombolaWords(m);
        press(m, 'e', 500000);
        assert.equal(tombolaWords(m), words, 'E is not read');
    }
    // 97, which the glyph of $0253 might also be read as, lets 91 and 95
    // into the walk.
    {
        const m = tombola({ 0x253: 0x97 });
        tombolaUntil(m, [0x0268]);
        const walk = new Set();
        for (let i = 0; i < 120; i++) {
            walk.add(tombolaDecimal(m.cpu.memory[0x0f]));
            tombolaUntil(m, [0x0268]);
        }
        assert.ok(walk.has(91) && walk.has(95));
    }
    // $0363 8F for 92: D's i or o goes over the number's first digit.
    {
        const m = tombola({ 0x363: 0x8f });
        const n = tombolaDraw(m);
        tombolaKey(m, n);
        press(m, 'd');
        tick(m, 100000);
        const two = String(n).padStart(2, '0');
        assert.equal(tombolaWords(m), 'i' + two[1] + '  ' + two);
    }
    // $0381 10 for 19: A starts a new game, and RUN does nothing.
    {
        const m = tombola({ 0x381: 0x10 });
        tombolaDraw(m);
        press(m, 'Enter');
        tick(m, 100000);
        assert.equal(m.cpu.memory[0x0c], 1);
        press(m, 'a');
        tick(m, 100000);
        assert.equal(m.cpu.memory[0x0c], 0);
        assert.equal(tombolaWords(m), 'UIA   ');
    }
    // $03FE-$03FF 00 FE for 6F F5: the IRQ vector, which the game never
    // uses; from 0200 the BRK then brings the monitor back.
    {
        const m = boardWith(TOMBOLA, { 0x3fe: 0x00, 0x3ff: 0xfe });
        runFrom(m, '0200');
        tick(m, 2e6);
        assert.equal(m.cpu.halted, false);
        assert.equal(shown(m), '000300');
    }
});

test('La tombola elettronica on the displays is what it writes, frame for frame, early in a game and with one number left', () => {
    const m = tombola();
    tombolaDraw(m);
    for (let frame = 0; frame < 60; frame++) assert.equal(tombolaSeen(m), tombolaWords(m), `frame ${frame}`);
    const late = tombolaLeft([7]);
    for (let frame = 0; frame < 60; frame++) assert.equal(tombolaSeen(late), tombolaWords(late), `frame ${frame}`);
});

// ---- 21 fiammiferi -------------------------------------------------------

const FIAMMIFERI = '21-fiammiferi-0200.hex';
/** The three display bytes, $FB $FA $F9: our move, the board's, and what is left. */
const fiammiferiBytes = (m) => [0xfb, 0xfa, 0xf9].map((at) => m.cpu.memory[at].toString(16).padStart(2, '0')).join('');
const fiammiferiDecimal = (b) => (b >> 4) * 10 + (b & 15);
const fiammiferiBcd = (n) => (Math.floor(n / 10) << 4) | (n % 10);
// The answers of the board by the count our move leaves, as running the
// listing finds them (below): what it takes, and DEAD or SAFE when that
// ends the game. 19 is its one slip; 0 cannot come in play.
const FIAMMIFERI_ANSWERS = {
    0: [3, 'SAFE'], 1: [1, 'SAFE'], 2: [1, 'DEAD'], 3: [2, 'DEAD'], 4: [3, 'DEAD'], 5: [1], 6: [1], 7: [2], 8: [3], 9: [1], 10: [1],
    11: [2], 12: [3], 13: [1], 14: [1], 15: [2], 16: [3], 17: [1], 18: [1], 19: [1], 20: [3]
};
/** Steps until PC is one of `pcs`, and gives the cycles it took; fails past `max` and at a halt. */
function fiammiferiUntil(m, pcs, max = 2e7) {
    const start = m.cpu.cycles;
    while (m.cpu.cycles - start < max) {
        m.cpu.step();
        if (pcs.includes(m.cpu.PC)) return m.cpu.cycles - start;
    }
    return assert.fail(`none of ${pcs.map((pc) => pc.toString(16))} in ${max} cycles, PC ${m.cpu.PC.toString(16)}`);
}
/** The game started as the page says, AD 0200 RUN, and RUN let go. */
function fiammiferi(patch) {
    const m = boardWith(FIAMMIFERI, patch);
    runFrom(m, '0200');
    return m;
}
/**
 * Our move: the key held until the program takes it, 60 ms in all, and let
 * go; then the board's answer, and the game back at the keys or at its end.
 * Gives the cycles from the move taken to the answer.
 */
function fiammiferiMove(m, key) {
    m.keyDown(key);
    const before = m.cpu.cycles;
    fiammiferiUntil(m, [0x0216], 5000);
    const taken = m.cpu.cycles;
    tick(m, 60000 - (taken - before));
    m.keyUp(key);
    fiammiferiUntil(m, [0x0259]);
    const answer = m.cpu.cycles - taken;
    fiammiferiUntil(m, [0x0208, 0x0272]);
    return answer;
}
/**
 * The board's answer to a count our move leaves, worked out by the
 * listing's own code from $023C, where the wait ends, in decimal mode as
 * the program has it there: what it takes, X from $EAEA, what is left, and
 * what the displays then say, `DEAD`, `SAFE`, or nothing when the game goes
 * on. `bus` is put at $EAEA.
 */
function fiammiferiAnswer(count, bus) {
    const m = boardWith(FIAMMIFERI, bus === undefined ? {} : { 0xeaea: bus });
    m.cpu.memory[0xf9] = fiammiferiBcd(count);
    m.cpu.PC = 0x023c;
    m.cpu.flags.D = 1;
    fiammiferiUntil(m, [0x0259], 200);
    const take = m.cpu.A;
    const x = m.cpu.X;
    fiammiferiUntil(m, [0x0208, 0x0272], 200);
    const end = m.cpu.PC === 0x0208 ? undefined : { dead01: 'DEAD', '5afe00': 'SAFE' }[fiammiferiBytes(m)];
    return { take, x, left: m.cpu.memory[0xf9], end };
}

test('21 fiammiferi starts at 0200 with 21 on the data digits, takes 1, 2 or 3 as soon as it is down and no other key, and shows our move, the board\'s and what is left', () => {
    // "il display mostra da sinistra le mosse del giocatore (2 digit) quelle
    // del calcolatore (2 digit) ed il totale dei fiammiferi ancora in gioco".
    const m = fiammiferi();
    tick(m, 100000);
    assert.equal(shown(m), '000021');
    for (const key of ['0', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f', 'ArrowUp', 'ArrowDown', '+', 'Enter', 'r']) {
        press(m, key);
        assert.equal(fiammiferiBytes(m), '000021', key);
    }
    // A key is read at every showing, with no wait for it to settle: taken
    // within one pass of the loop, which with no key down is 4,404 cycles.
    const pass = fiammiferiUntil(m, [0x0208]);
    assert.equal(fiammiferiUntil(m, [0x0208]), 4404);
    assert.ok(pass <= 4404);
    m.keyDown('2');
    assert.ok(fiammiferiUntil(m, [0x0216], 5000) <= 4420);
    tick(m, 1e6);
    m.keyUp('2');
    assert.equal(shown(m), '020019', 'our 2 and what is left, the board\'s move still 00');
    fiammiferiUntil(m, [0x0208]);
    tick(m, 100000);
    assert.equal(shown(m), '020118', 'the board takes 1');
});

test('21 fiammiferi answers 3.27 s after our move, and leaves a count of 4n + 1 where it can but at 19, where it takes 1; it says DEAD 01 when it leaves 1, and SAFE when it takes the last', () => {
    // "dopo qualche secondo anche l'AMICO 2000 farà il suo gioco": eight
    // times 96 showings of the displays.
    const m = fiammiferi();
    for (const key of ['1', '3', '3']) assert.ok(Math.abs(fiammiferiMove(m, key) - 3265478) <= 2, key);
    assert.equal(fiammiferiBytes(m), '030109', '21 less 1, 3, 3, 1, 3 and 1');
    // Every count our move can leave, worked out by the listing's code.
    // From the count less one, the tens' parity doubled and added to it in
    // decimal mode, the low two bits are the move; 0 is 1. For 19 that is
    // $18 + 2 = $20 in decimal, 0, and it takes 1 where 2 would leave 17.
    for (let count = 0; count <= 20; count++) {
        const [take, end] = FIAMMIFERI_ANSWERS[count];
        const answer = fiammiferiAnswer(count);
        assert.equal(answer.take, take, `count ${count}`);
        assert.equal(answer.end, end, `count ${count}`);
        if (!end) {
            assert.equal(fiammiferiDecimal(answer.left), count - take);
            // A count of 4n + 1 cannot be answered so: it takes 1.
            if (count % 4 === 1) assert.equal(take, 1);
            else if (count !== 19) assert.equal((count - take) % 4, 1, `count ${count}`);
        }
    }
    // Our move is never held against what is left: a count of 0 or below,
    // which play cannot reach (next test), is SAFE.
    for (const bcd of [0x00, 0x99, 0x98, 0x97]) {
        const below = boardWith(FIAMMIFERI);
        below.cpu.memory[0xf9] = bcd;
        below.cpu.PC = 0x023c;
        below.cpu.flags.D = 1;
        fiammiferiUntil(below, [0x0208, 0x0272], 200);
        assert.equal(fiammiferiBytes(below), '5afe00', bcd.toString(16));
    }
});

test('21 fiammiferi is won by one game of the 297 the keys can play, 2 1 3 3 3 3; every other ends DEAD 01, and we never face fewer than four', () => {
    const answers = new Map();
    for (let count = 0; count <= 20; count++) answers.set(count, fiammiferiAnswer(count));
    const won = [];
    const faced = new Set();
    let games = 0;
    const play = (left, keys) => {
        faced.add(left);
        for (const take of [1, 2, 3]) {
            const count = left - take;
            const { take: board, end } = answers.get(count);
            if (end) {
                games++;
                if (end === 'SAFE') won.push(keys + take);
            } else {
                play(count - board, keys + take);
            }
        }
    };
    play(21, '');
    assert.equal(games, 297);
    assert.deepEqual(won, ['213333']);
    assert.deepEqual([...faced].sort((a, b) => a - b), [4, 5, 8, 9, 12, 13, 16, 17, 18, 21]);
    // The two played on the board with the keys.
    const m = fiammiferi();
    for (const key of '213333') fiammiferiMove(m, key);
    tick(m, 100000);
    assert.equal(shown(m), '5AFE00');
    const lost = fiammiferi();
    for (const key of '13333') fiammiferiMove(lost, key);
    tick(lost, 100000);
    assert.equal(shown(lost), 'DEAD01');
    // The end goes on for ever, in decimal mode, which the first move set.
    tick(lost, 1e7);
    assert.equal(shown(lost), 'DEAD01');
    assert.equal(lost.cpu.flags.D, 1);
});

test('21 fiammiferi does not wait for a key to be let go: one held past the board\'s answer is a second move; with two down it takes the lower', () => {
    const m = fiammiferi();
    m.keyDown('1');
    fiammiferiUntil(m, [0x0216], 5000);
    fiammiferiUntil(m, [0x0259]);
    fiammiferiUntil(m, [0x0216], 5000);
    m.keyUp('1');
    fiammiferiUntil(m, [0x0208]);
    assert.equal(fiammiferiBytes(m), '010313', '21 less 1, 3, 1 and 3');
    // Let go before the answer, a key is one move.
    const once = fiammiferi();
    fiammiferiMove(once, '3');
    tick(once, 5e6);
    assert.equal(fiammiferiBytes(once), '030117');
    const two = fiammiferi();
    two.keyDown('3');
    two.keyDown('1');
    fiammiferiUntil(two, [0x0218], 5000);
    assert.equal(fiammiferiBytes(two), '010021');
});

test('21 fiammiferi reads $EAEA, where nothing answers: the emulator gives FF, a board most likely EA, and either keeps the board\'s answers; below A0 it would take 2 every time', () => {
    // LDX $EAEA, CPX #$A0, BCS: 2 in place of the move worked out when X
    // is below A0. No chip is selected at $EA00-$EAFF; an NMOS 6502 reads
    // there what the bus last held, the address's high byte, EA. The
    // emulator has FF everywhere above its 2 KB of RAM but where a chip is.
    assert.equal(boardWith(FIAMMIFERI).cpu.memory[0xeaea], 0xff);
    for (let count = 0; count <= 20; count++) {
        const [take, end] = FIAMMIFERI_ANSWERS[count];
        assert.equal(fiammiferiAnswer(count).x, 0xff);
        for (const bus of [0xea, 0xa0]) {
            const answer = fiammiferiAnswer(count, bus);
            assert.deepEqual([answer.x, answer.take, answer.end], [bus, take, end], `count ${count}, ${bus.toString(16)}`);
        }
        for (const bus of [0x9f, 0x00]) {
            const answer = fiammiferiAnswer(count, bus);
            assert.equal(answer.take, 2, `count ${count}, ${bus.toString(16)}`);
            assert.equal(answer.end, count <= 2 ? 'SAFE' : count === 3 ? 'DEAD' : undefined, `count ${count}`);
        }
    }
});

test('21 fiammiferi stops at HLT, and the RUN that takes it up again finds the count lost: the monitor has put the halted address and its byte in the three display bytes, and from 88 the board\'s answer is SAFE', () => {
    const m = fiammiferi();
    fiammiferiMove(m, '2');
    m.keyDown('1');
    fiammiferiUntil(m, [0x0216], 5000);
    tick(m, 1e6 - 60000);
    m.keyUp('1');
    tick(m, 60000);
    assert.equal(fiammiferiBytes(m), '010117', 'in the wait');
    m.hlt();
    tick(m, 200000);
    // The halt is in the monitor's showing, in its delay loop; the status
    // it keeps at $FD has decimal mode set, for the next RUN of anything.
    assert.equal(shown(m), 'FF4888');
    assert.equal(m.cpu.memory[0xfd] & 0x08, 0x08);
    press(m, 'Enter');
    fiammiferiUntil(m, [0x0272]);
    tick(m, 100000);
    assert.equal(shown(m), '5AFE00');
});

// ---- Master Mind -----------------------------------------------------------

const MASTER_MIND = 'master-mind-0200.hex';

// What the program does, in JavaScript: the score it puts on the data
// digits, on the left the digits in their place and on the right every pair
// of a digit of the guess and one of the number that are alike, each
// counted by an INC, so that a digit twice counts twice.
function mindScore(code, guess) {
    let right = 0;
    let found = 0;
    for (let i = 0; i < 4; i++) {
        if (guess[i] === code[i]) right++;
        for (let j = 0; j < 4; j++) if (guess[i] === code[j]) found++;
    }
    return ((right << 4) | found).toString(16).toUpperCase().padStart(2, '0');
}
/** The number chosen, $05-$08, a digit to a byte. */
const mindCode = (m) => [...m.cpu.memory.slice(0x05, 0x09)].join('');
/** Started as the page says, AD 02A0 RUN, and RUN let go: it is choosing. */
function masterMind(patch) {
    const m = boardWith(MASTER_MIND, patch);
    runFrom(m, '02a0');
    return m;
}
/** Chosen with C: the game, on "0000 00". */
function mindGame(patch) {
    const m = masterMind(patch);
    tick(m, 300000);
    press(m, 'c');
    return m;
}
/** Four digits keyed and F: what the six digits show. */
function mindTry(m, guess) {
    for (const digit of guess) press(m, digit);
    press(m, 'f');
    return shown(m);
}
/**
 * The choice from its first instruction, pass by pass: the number at
 * $02E6, where the program has done with it and goes to show the digits
 * and read the keys, and the cycles since the last. tombolaUntil() fails
 * at a halt and past its bound.
 */
function mindChoices(m, passes) {
    m.cpu.PC = 0x02a0;
    const seen = [];
    for (let i = 0; i < passes; i++) {
        const cycles = tombolaUntil(m, [0x02e6]);
        seen.push({ code: mindCode(m), cycles });
    }
    return seen;
}
const twice = (code) => new Set(code).size < 4;

test('Master Mind starts at 02A0 with its digits flashing while it chooses, and C starts the game on 0000 00, as the page says', () => {
    // "tutte le cifre del display lampeggiano con una frequenza abbastanza
    // elevata": the digits are shown once a pass of the choice, and a pass
    // is mostly 57 ms, so they are dark in most frames and lit in some.
    const m = masterMind();
    const frames = [];
    for (let i = 0; i < 60; i++) {
        tick(m, 16667);
        frames.push(shown(m));
    }
    assert.ok(frames.filter((f) => f === '      ').length >= 30, frames.join('|'));
    assert.ok(frames.includes('000000'), frames.join('|'));
    // "si preme il tasto C, a questo punto tutte le cifre sono zeri".
    press(m, 'c');
    for (let frame = 0; frame < 30; frame++) {
        tick(m, 16667);
        assert.equal(shown(m), '000000');
    }
    assert.match(mindCode(m), /^[0-9]{4}$/);
    // At 0200 is the game itself, on the number in RAM: 0000 on a board the
    // emulator has just cleared. 0000 and F find it, with 16 pairs alike,
    // which laid over the 4 in place is 50 and not 44.
    const from0200 = boardWith(MASTER_MIND);
    runFrom(from0200, '0200');
    assert.equal(mindCode(from0200), '0000');
    assert.equal(mindTry(from0200, '0000'), '000050');
});

test('Master Mind scores a guess as the page says: on the right the digits found, on the left those in their place, and 44 for the number', () => {
    const m = mindGame();
    const code = mindCode(m);
    const turned = code.slice(1) + code[0];
    const swapped = code[1] + code[0] + code.slice(2);
    const none = [...'0123456789'].filter((d) => !code.includes(d)).slice(0, 4).join('');
    for (const [guess, score] of [[none, '00'], [turned, '04'], [swapped, '24'], [code, '44']]) {
        assert.equal(mindTry(m, guess), guess + score, `${guess} against ${code}`);
    }
    // Every guess of four different digits, the scoring at $0247 run on it
    // from the address digits: the score as the model's, and the guess and
    // the number put back where they were.
    for (let n = 0; n < 10000; n++) {
        const guess = String(n).padStart(4, '0');
        if (twice(guess)) continue;
        m.cpu.memory[0xfb] = parseInt(guess.slice(0, 2), 16);
        m.cpu.memory[0xfa] = parseInt(guess.slice(2), 16);
        m.cpu.PC = 0x0247;
        tombolaUntil(m, [0x0282]);
        assert.equal(m.cpu.memory[0xf9].toString(16).toUpperCase().padStart(2, '0'), mindScore(code, guess), guess);
        assert.equal([...m.cpu.memory.slice(0x01, 0x05)].join(''), guess);
        assert.equal(mindCode(m), code);
    }
});

test('Master Mind takes a digit once a press and keeps the last four; F scores again; C, A, B, D, E and the function keys do nothing', () => {
    const m = mindGame();
    const code = mindCode(m);
    for (const digit of '12345') press(m, digit);
    assert.equal(shown(m), '234500');
    press(m, '7', 600000);
    assert.equal(shown(m), '345700', 'a 7 held is one 7');
    press(m, 'f');
    const scored = '3457' + mindScore(code, '3457');
    assert.equal(shown(m), scored);
    press(m, 'f', 600000);
    assert.equal(shown(m), scored);
    for (const key of ['c', 'a', 'b', 'd', 'e', 'ArrowUp', 'ArrowDown', '+', 'Enter', 'r']) {
        const before = [...m.cpu.memory.slice(0x00, 0x0d)];
        press(m, key);
        assert.equal(shown(m), scored, key);
        assert.deepEqual([...m.cpu.memory.slice(0x00, 0x0d)], before, key);
    }
});

test('Master Mind chooses among the 120 numbers of a round, 20 with a digit twice, against the page; then 44 cannot be shown', () => {
    // From RAM as the emulator clears it the choice comes round every 120
    // passes, 3.7 s, by way of 120 numbers. A pass that ends on four
    // different digits is 4,623 to 57,602 cycles, one with a digit twice
    // no more than 4,880: the check of the digits stops after a clean look
    // at the first digit once it has looked as often as it has put one
    // right, and with nothing to put right it goes round all four 256
    // times.
    const seen = mindChoices(boardWith(MASTER_MIND), 340);
    assert.deepEqual(seen.slice(0, 8).map((s) => s.code), ['5076', '9307', '2906', '6237', '6902', '2340', '2015', '6337']);
    const round = seen.slice(100, 220);
    assert.deepEqual(seen.slice(220, 340), round);
    assert.equal(new Set(round.map((s) => s.code)).size, 120);
    const doubled = round.filter((s) => twice(s.code));
    assert.deepEqual(doubled.map((s) => s.code).sort(), ['0111', '0171', '1222', '1282', '2333', '2393', '3404', '3444', '4515',
        '4555', '5626', '5666', '6737', '6777', '7848', '7888', '8959', '8999', '9000', '9060']);
    assert.ok(doubled.every((s) => s.cycles <= 4880));
    assert.ok(round.every((s) => s.cycles >= 4623 && s.cycles <= 57602));
    // C is seen at the end of the pass it is pressed in, so a number's
    // chance is its pass's time: a digit twice 2.6% of the time.
    const total = round.reduce((sum, s) => sum + s.cycles, 0);
    assert.equal(total, 3714340);
    const share = doubled.reduce((sum, s) => sum + s.cycles, 0) / total;
    assert.ok(share > 0.0255 && share < 0.0257, share);
    // "il numero generato dal micro ha sempre tutte le cifre diverse": not
    // 1222, C held from where it is chosen. Every pair alike counts, so the
    // number keyed scores 4A, and no guess of four different digits scores
    // 44.
    const m = boardWith(MASTER_MIND);
    tick(m);
    m.cpu.PC = 0x02a0;
    do tombolaUntil(m, [0x02e6]); while (mindCode(m) !== '1222');
    m.keyDown('c');
    tick(m, 60000);
    m.keyUp('c');
    tick(m, 60000);
    assert.equal(mindCode(m), '1222');
    assert.equal(mindTry(m, '1234'), '123424');
    assert.equal(mindTry(m, '1222'), '12224A');
    assert.equal(mindTry(m, '2222'), '22223C');
    assert.equal(mindTry(m, '2221'), '22212A');
});

test('Master Mind takes a key let go between its look and its read for F, in 105 to 169 cycles of a pass of 4,332, by the key\'s row', () => {
    // It asks the monitor whether a key is down, at $0203, and then which
    // one, in decimal mode, where no key reads 15, which is F.
    const m = mindGame();
    tombolaUntil(m, [0x0200]);
    assert.equal(tombolaUntil(m, [0x0200]), 4332);
    for (const [key, first, last] of [['1', 30, 134], ['9', 47, 183], ['e', 64, 232]]) {
        for (const [after, scores] of [[first - 1, false], [first, true], [last, true], [last + 1, false]]) {
            const g = mindGame();
            tombolaUntil(g, [0x0200]);
            g.keyDown(key);
            tombolaUntil(g, [0x0203]);
            const start = g.cpu.cycles;
            while (g.cpu.cycles - start < after) g.cpu.step();
            g.keyUp(key);
            tombolaUntil(g, [0x0247, 0x0200]);
            assert.equal(g.cpu.PC === 0x0247, scores, `${key} let go ${after} cycles after the look`);
        }
    }
});

test('Master Mind stops at HLT, and RUN goes on with the address it stopped at as the guess, in decimal mode, which the monitor keeps for the next RUN', () => {
    const m = mindGame();
    const code = mindCode(m);
    for (const digit of '1234') press(m, digit);
    tick(m, 12345);
    press(m, 'h');
    tick(m, 100000);
    // Most of a pass is the monitor's showing of the digits.
    const stopped = shown(m).slice(0, 4);
    assert.match(stopped, /^FF[0-4]/);
    assert.equal(m.cpu.memory[0xfd] & 0x08, 0x08, 'decimal mode saved');
    press(m, 'Enter');
    tick(m, 100000);
    assert.equal(shown(m).slice(0, 4), stopped);
    press(m, 'f');
    // Its hex digits are digits to the scoring, F a 15 that no digit of
    // the number is.
    const asDigits = [...stopped].map((d) => String.fromCharCode(48 + parseInt(d, 16))).join('');
    assert.equal(shown(m), stopped + mindScore(code, asDigits));
});

test('Master Mind runs all its instructions but ten NOPs, at 0237-0239 and 0299-029F', () => {
    const m = boardWith(MASTER_MIND);
    const run = new Set();
    const step = m.cpu.step;
    m.cpu.step = () => {
        run.add(m.cpu.PC);
        return step();
    };
    runFrom(m, '02a0');
    tick(m, 2e6);
    press(m, 'c');
    for (const key of '1234f5678f9012f0abcdef') press(m, key);
    // Followed from 0200, each instruction that is not a NOP was run.
    const three = new Set([0x20, 0x4c, 0x8d]);
    const one = new Set([0x0a, 0x18, 0x48, 0x4a, 0x60, 0x68, 0x88, 0xca, 0xe8, 0xea, 0xf8]);
    const nops = [];
    for (let at = 0x0200; at <= 0x02fa;) {
        const op = m.cpu.memory[at];
        if (op === 0xea && !run.has(at)) nops.push(at.toString(16));
        else assert.ok(run.has(at), `${at.toString(16)} not run`);
        at += three.has(op) ? 3 : one.has(op) ? 1 : 2;
    }
    assert.deepEqual(nops, ['237', '238', '239', '299', '29a', '29b', '29c', '29d', '29e', '29f']);
});

// ---- Calcolatrice elettronica ------------------------------------------

const CALCOLATRICE = 'calcolatrice-0200.hex';

// The keys as the page's table names them: the hex keys give the digits,
// A to F = CL + - x :, and the function keys +/- SM RM AM MM.
const CALC_KEYS = {
    '=': 'a', CL: 'b', '+': 'c', '-': 'd', x: 'e', ':': 'f',
    '+/-': 'ArrowUp', SM: 'ArrowDown', RM: '+', AM: 'Enter', MM: 'r',
};
/** The six displays as the eye sees them: digits, the minus sign, OVR and Error. */
function calcSeen(m) {
    const letters = new Map([[0x00, ' '], [0x40, '-'], [0x5c, 'o'], [0x1c, 'v'], [0x50, 'r']]);
    for (let n = 0; n < 16; n++) letters.set(m.cpu.memory[0xffea + n] & 0x7f, n.toString(16).toUpperCase());
    return m.getDisplay().map((p) => letters.get(p & 0x7f) ?? '?').join('');
}
/** Keys pressed one after another: names from CALC_KEYS, anything else digit by digit. */
function calcKeys(m, keys) {
    for (const key of keys.split(' ').filter(Boolean)) {
        if (CALC_KEYS[key]) press(m, CALC_KEYS[key]);
        else for (const digit of key) press(m, digit);
    }
    return calcSeen(m);
}
/** Started as the page says: AD 04DC RUN, then CL and SM. */
function calculator(patch) {
    const m = boardWith(CALCOLATRICE, patch);
    runFrom(m, '04dc');
    calcKeys(m, 'CL SM');
    return m;
}
/** The keys that put a number on the display: its digits, and +/- after them if it is negative. */
const calcNumber = (n) => (n < 0 || Object.is(n, -0) ? `${Math.abs(n)} +/-` : `${n}`);
/** The memory, $25-$28: the sign's byte and three bytes of BCD. */
const calcMemory = (m) => [...m.cpu.memory.slice(0x25, 0x29)].map((b) => b.toString(16).padStart(2, '0')).join(' ');

// What the program computes, from its code. A number is a sign and five
// decimal digits; the program makes it a sign and a magnitude in 24 bits
// ($0400), and works on that.
// - A sum ($037F) makes both numbers two's complement ($0366): a negative
//   one has its bits inverted and 1 added to the low byte alone, the carry
//   lost, and the sum is turned back the same way. So where the low byte
//   of a negative number's magnitude is 0 it comes out 256 out.
// - The sum's check ($039D) shows OVR for a magnitude whose high byte is
//   0x10 or more, or 0x01 with the rest over 0x869F, which is 99999; a high
//   byte of 0x02 to 0x0F passes, so 131072 to 1048575 are let through, to
//   199998 from two numbers of five digits.
// - A product ($0269) or a quotient ($021E) is of the magnitudes, with the
//   sign of the two together; a product over 99999 is OVR, a quotient is
//   rounded towards 0, and a division by 0 is ERROR ($0644).
// The display shows the sign on the left-hand digit and five digits; a
// sixth is kept behind the sign.
function calcModel(a, op, b) {
    const negative = (n) => n < 0 || Object.is(n, -0);
    const twos = (neg, mag) => {
        if (!neg) return mag;
        const inverted = ~mag & 0xffffff;
        return (inverted & 0xffff00) | ((inverted + 1) & 0xff);
    };
    const shown = (neg, mag) => (neg ? '-' : ' ') + (mag > 99999 ? String(mag % 100000).padStart(5, '0') : String(mag).padStart(5, ' '));
    if (op === '+' || op === '-') {
        const sum = (twos(negative(a), Math.abs(a)) + twos(negative(b) !== (op === '-'), Math.abs(b))) & 0xffffff;
        let neg = false;
        let mag = sum;
        if (sum & 0x800000) {
            neg = true;
            mag = twos(true, sum & 0x7fffff) & 0x7fffff;
        }
        const high = mag >> 16;
        if (high >= 0x10 || (high === 0x01 && (mag & 0xffff) > 0x869f)) return 'ovr   ';
        return shown(neg, mag);
    }
    const neg = negative(a) !== negative(b);
    if (op === 'x') return Math.abs(a) * Math.abs(b) > 99999 ? 'ovr   ' : shown(neg, Math.abs(a) * Math.abs(b));
    if (b === 0) return ' Error';
    return shown(neg, Math.floor(Math.abs(a) / Math.abs(b)));
}

test('Calcolatrice elettronica starts at 04DC with a 0 on the right-hand digit, takes the RUN still down for AM, and takes five digits at most, which come in from the right', () => {
    // "Quindi si potrà impostare l'indirizzo 04 DC [...] premendo il tasto
    // RUN seguito da quello CL e SM. Se tutto è a posto dovrà apparire uno
    // zero sulla cifra più a destra".
    const m = boardWith(CALCOLATRICE, { 0x25: 0x00, 0x26: 0x00, 0x27: 0x12, 0x28: 0x34 });
    let am = 0;
    const step = m.cpu.step;
    m.cpu.step = () => {
        if (m.cpu.PC === 0x05f6) am++;
        return step();
    };
    runFrom(m, '04dc');
    assert.equal(calcSeen(m), '     0');
    // RUN is AM to the program, and it is still down when the program
    // starts: it adds the display, 0, to the memory, which keeps it.
    assert.equal(am, 1);
    assert.equal(calcMemory(m), '00 00 12 34');
    assert.equal(calcKeys(m, 'CL SM'), '     0');
    assert.equal(calcMemory(m), '00 00 00 00');
    // "Si inseriscono al massimo 5 cifre dopo di che le ulteriori vengono
    // ignorate."
    assert.equal(calcKeys(m, '1'), '     1');
    assert.equal(calcKeys(m, '2'), '    12');
    assert.equal(calcKeys(m, '3456'), ' 12345');
    assert.equal(calcKeys(m, '+/-'), '-12345');
    assert.equal(calcKeys(m, '+/-'), ' 12345');
    assert.equal(calcKeys(m, '+ 1 ='), ' 12346');
});

test('Calcolatrice elettronica does the page\'s sums, in the order they are keyed, each operation key showing the result so far, and rounds a quotient towards 0', () => {
    // "Esempio: 8 + 9 : 2 x 10 = 80. Basta premere = solo alla fine; un
    // tasto di operazione provoca l'esecuzione dell'operazione precedente
    // e ne mostra il risultato parziale."
    let m = calculator();
    assert.equal(calcKeys(m, '8 + 9'), '     9');
    assert.equal(calcKeys(m, ':'), '    17');
    assert.equal(calcKeys(m, '2 x'), '     8');
    assert.equal(calcKeys(m, '10 ='), '    80');
    // "4 x 2 = 8", and "19 : 5 = 3   31 : 6 = 5": "il risultato di una
    // divisione è arrotondato per difetto".
    for (const [keys, result] of [['4 x 2 =', '     8'], ['19 : 5 =', '     3'], ['31 : 6 =', '     5'],
        ['1 : 2 =', '     0'], ['19 +/- : 5 =', '-    3'], ['7 +/- + 4 =', '-    3'], ['5 + =', '    10'], ['5 =', '     5']]) {
        m = calculator();
        assert.equal(calcKeys(m, keys), result, keys);
    }
});

test('Calcolatrice elettronica puts a digit keyed after a result after it: 4 x 2 = then 43 shows 843, not the page\'s 438, and a sixth digit takes the sign\'s place', () => {
    // "Per eseguire un nuovo conto bisogna prima cancellare il risultato
    // precedente, altrimenti il vecchio numero viene semplicemente spostato
    // a sinistra. Esempio: 4 x 2 = 8; premendo ora 43 sul display appare
    // 438." The old number moves to the left, and the page's 438 is not
    // what the program shows.
    const m = calculator();
    assert.equal(calcKeys(m, '4 x 2 ='), '     8');
    assert.equal(calcKeys(m, '43'), '   843');
    // After a result the limit of five digits is gone: the count of digits
    // is 6 after =, and only a count of 5 refuses a digit.
    assert.equal(calcKeys(m, '210'), '843210');
    assert.equal(calcKeys(m, '9'), '432109');
    // The sign covers the sixth digit, which the number keeps.
    assert.equal(calcKeys(m, '+/-'), '-32109');
    assert.equal(calcKeys(m, '+/- + 0 ='), ' 32109');
    assert.deepEqual([...m.cpu.memory.slice(0x21, 0x24)], [0x43, 0x21, 0x09]);
    // 432109 - 32109 is 400000: the 4 behind the sign, and no zero blanked,
    // as the blanking stops at the first digit that is not 0.
    assert.equal(calcKeys(m, '- 32109 ='), ' 00000');
    assert.equal(calcKeys(m, ': 5 ='), ' 80000');
});

test('Calcolatrice elettronica works the page\'s example with the memory to 22, as SM, RM, AM and MM say; CL keeps the memory and CL SM clears it', () => {
    // (4 + (8 x 2)) / ((-7 + 4) x (-9 + 11)), less, + 15 + 4 = 22, with
    // the keys the page prints, read from left to right.
    const m = calculator();
    assert.equal(calcKeys(m, '7 +/- + 4 ='), '-    3');
    calcKeys(m, 'SM');
    assert.equal(calcMemory(m), '01 00 00 03');
    assert.equal(calcKeys(m, 'CL 9 +/- + 11 ='), '     2');
    // MM multiplies the memory by the display and leaves the display.
    assert.equal(calcKeys(m, 'MM'), '     2');
    assert.equal(calcMemory(m), '01 00 00 06');
    assert.equal(calcKeys(m, 'CL 8 x 2 + 4 ='), '    20');
    assert.equal(calcKeys(m, ': RM'), '-    6');
    assert.equal(calcKeys(m, '='), '-    3');
    assert.equal(calcKeys(m, '+/- SM CL 15'), '    15');
    // AM adds the display to the memory and leaves the display.
    assert.equal(calcKeys(m, 'AM'), '    15');
    assert.equal(calcKeys(m, 'CL 4 AM'), '     4');
    assert.equal(calcKeys(m, 'RM'), '    22');
    // "CL Azzera il display [...] Non azzera la memoria." "Per azzerare la
    // memoria è sufficiente premere i due tasti: CL SM".
    assert.equal(calcKeys(m, 'CL'), '     0');
    assert.equal(calcKeys(m, 'RM'), '    22');
    assert.equal(calcKeys(m, 'CL SM 5 RM'), '     0');
    // After AM and MM, as after =, a digit goes after the number shown.
    assert.equal(calcKeys(m, '3 AM 5'), '    35');
});

test('Calcolatrice elettronica shows OVR for a result over 99999 and Error for a division by 0, and CL clears them; the memory keys say nothing and leave the memory\'s digits as they were, its sign\'s byte halved', () => {
    for (const [keys, result] of [['99999 + 1 =', 'ovr   '], ['99999 +/- - 1 =', 'ovr   '], ['99999 + 0 =', ' 99999'],
        ['316 x 316 =', ' 99856'], ['317 x 316 =', 'ovr   '], ['99999 x 99999 =', 'ovr   '],
        ['5 : 0 =', ' Error'], ['0 : 0 =', ' Error'], ['0 : 7 =', '     0'],
        // The product's check looks at all four of its bytes: 4096 x 4096
        // is 2^24, nothing in the three below.
        ['4096 x 4096 =', 'ovr   '],
        // The divisor's check for 0 looks at its digits, not its sign: a
        // divisor of d0000, whose low two bytes are 0, divides, and -0 does
        // not.
        ['50000 : 10000 =', '     5'], ['5 : 0 +/- =', ' Error']]) {
        const m = calculator();
        assert.equal(calcKeys(m, keys), result, keys);
        assert.equal(calcKeys(m, 'CL'), '     0', keys);
        assert.equal(calcKeys(m, '2 + 3 ='), '     5', keys);
    }
    // "Notare che le operazioni sulla memoria non danno segnalazioni di
    // errore e quindi bisogna usare una certa cautela."
    for (const keys of ['CL 1 AM', 'CL 2 MM']) {
        const m = calculator();
        calcKeys(m, '99999 SM');
        assert.equal(calcKeys(m, keys), keys === 'CL 1 AM' ? '     1' : '     2');
        assert.equal(calcMemory(m), '00 09 99 99', keys);
    }
    // The memory's sign's byte is halved, as every operation halves the
    // display's: a negative memory comes back positive, and one whose
    // byte +/- twice made 2 comes back negative.
    for (const [before, keys, memory] of [['99999 +/- SM', 'CL 1 +/- AM', '00 09 99 99'], ['50000 +/- SM', 'CL 3 MM', '00 05 00 00'],
        ['99999 SM +/- +/- SM', 'CL 1 AM', '01 09 99 99']]) {
        const m = calculator();
        calcKeys(m, before);
        calcKeys(m, keys);
        assert.equal(calcMemory(m), memory, keys);
    }
});

test('Calcolatrice elettronica computes as a model of its code does, in 24 bits, the faults included: 50 numbers keyed for each of + - x and :', () => {
    // Numbers chosen with a seeded generator: multiples of 256, numbers
    // near 99999 and 65536, small ones and any, of either sign.
    let seed = 95;
    const random = (n) => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return Math.floor((seed / 2147483648) * n);
    };
    const number = () => {
        const kind = random(6);
        const n = [256 * random(391), random(100000), random(1000), 99999 - random(50), 65536 + random(200), random(10)][kind];
        return random(2) ? -n : n;
    };
    const kinds = { ovr: 0, error: 0, out: 0, hidden: 0 };
    for (const op of ['+', '-', 'x', ':']) {
        for (let i = 0; i < 50; i++) {
            const a = number();
            const b = op === ':' && random(8) === 0 ? 0 : number();
            const expected = calcModel(a, op, b);
            const m = calculator();
            assert.equal(calcKeys(m, `${calcNumber(a)} ${op} ${calcNumber(b)} =`), expected, `${a} ${op} ${b}`);
            if (expected === 'ovr   ') kinds.ovr++;
            if (expected === ' Error') kinds.error++;
            // Where a sum differs from the right one.
            const right = op === '+' ? a + b : op === '-' ? a - b : null;
            if (right !== null && expected !== 'ovr   ') {
                if (Math.abs(right) > 99999) kinds.hidden++;
                else if (expected !== (right < 0 ? '-' : ' ') + String(Math.abs(right)).padStart(5, ' ')) kinds.out++;
            }
        }
    }
    // The cases reach every outcome the model has: with this seed 49 OVR,
    // 6 Error, 13 sums wrong by the lost carry and 14 let through over
    // 99999.
    assert.deepEqual(kinds, { ovr: 49, error: 6, out: 13, hidden: 14 });
});

test('Calcolatrice elettronica is 256 out where a number in a sum is negative and a multiple of 256, as its negation loses a carry', () => {
    for (const [keys, result] of [
        ['256 +/- + 1 =', '-  511'],
        ['1 - 257 =', '-    0'],
        ['1000 - 1256 =', '-    0'],
        ['512 +/- + 1000 =', '   232'],
        ['256 +/- - 1 =', '-  513'],
        ['0 +/- - 0 =', '-  256'],
        // Two such cancel: -256 + 0 is right.
        ['256 +/- + 0 =', '-  256'],
        // Products and quotients are of the magnitudes, and are right.
        ['256 +/- x 1 =', '-  256'],
        ['512 +/- : 2 =', '-  256'],
    ]) {
        const m = calculator();
        assert.equal(calcKeys(m, keys), result, keys);
    }
});

test('Calcolatrice elettronica lets a sum from 131072 to 1048575 through with no OVR, showing its last five digits and keeping the sixth', () => {
    let m = calculator();
    assert.equal(calcKeys(m, '99999 + 99999 ='), ' 99998');
    assert.deepEqual([...m.cpu.memory.slice(0x21, 0x24)], [0x19, 0x99, 0x98]);
    assert.equal(calcKeys(m, '- 99999 ='), ' 99999');
    for (const [keys, result] of [['70000 + 70000 =', ' 40000'], ['65536 + 65536 =', ' 31072'], ['65535 + 65535 =', 'ovr   '],
        ['65536 + 65535 =', 'ovr   '], ['99999 +/- - 99999 =', '-99998'], ['50000 + 50000 =', 'ovr   '],
        // With a sixth digit keyed after a result, up to 1048575, $0FFFFF,
        // the last a high byte under $10 lets through.
        ['1 x 1 = 99999 + 99999 =', ' 99998'], ['9 x 1 = 48576 + 99999 =', ' 48575'], ['9 x 1 = 48577 + 99999 =', 'ovr   ']]) {
        m = calculator();
        assert.equal(calcKeys(m, keys), result, keys);
    }
});

test('Calcolatrice elettronica divides again when the quotient is over 99999, what was left over in front of the quotient: by 1 for ever, the digits dark, until RES; by 2 to 9 it may end, with the quotient or with a number that is none, or not', () => {
    // The quotient's check at $024B goes back to $0229, the start of the
    // division, and not to $0227, SEC and RTS, which would show OVR. What
    // it divides then is the 48 bits at $16-$1B: what was left over, at
    // $16-$18, in front of the quotient, at $19-$1B.
    const m = calculator();
    calcKeys(m, '99999 + 99999 = : 1 =');
    for (let second = 0; second < 10; second++) {
        tick(m, 1e6);
        assert.ok(m.cpu.PC >= 0x0200 && m.cpu.PC < 0x0269, m.cpu.PC.toString(16));
    }
    assert.equal(calcSeen(m), '      ');
    m.res();
    tick(m, 100000);
    assert.equal(m.cpu.memory[0x1f], 0x0f, 'the division pending');
    assert.match(calcSeen(m), /^[0-9A-F]{6}$/);
    // A quotient of 99999 or less from such a number is right, and one of
    // 100000, the first the check refuses, divides for ever too.
    const n = calculator();
    assert.equal(calcKeys(n, '99999 + 99999 = : 2 ='), ' 99999');
    const edge = calculator();
    calcKeys(edge, '1 x 1 = 00000 : 1 =');
    tick(edge, 1e6);
    assert.ok(edge.cpu.PC >= 0x0200 && edge.cpu.PC < 0x0269, edge.cpu.PC.toString(16));
    assert.equal(calcSeen(edge), '      ');
    // Nothing left over: the quotient is divided again, and 200000 : 2
    // ends at 50000 in a second round, 800000 : 2 in a fourth.
    assert.equal(calcKeys(calculator(), '2 x 1 = 00000 : 2 ='), ' 50000');
    assert.equal(calcKeys(calculator(), '8 x 1 = 00000 : 2 ='), ' 50000');
    // Something left over: 200003 : 2 goes on for ever, and 739061 : 3
    // ends after eight rounds with a number that is no quotient.
    const odd = calculator();
    calcKeys(odd, '2 x 1 = 00003 : 2 =');
    tick(odd, 1e6);
    assert.ok(odd.cpu.PC >= 0x0200 && odd.cpu.PC < 0x0269, odd.cpu.PC.toString(16));
    assert.equal(calcSeen(odd), '      ');
    assert.equal(calcKeys(calculator(), '1 x 1 = 739061 +/- : 3 ='), '-38469');
});

test('Calcolatrice elettronica takes a key at its third look in a row, 12.6 ms after it goes down, and shows it 40.8 ms after, the digits dark between; a key down for less is lost, and one held is one press', () => {
    let m = calculator();
    tombolaUntil(m, [0x04e2], 100000);
    const start = m.cpu.cycles;
    m.keyDown('7');
    let read = null;
    let shownAt = null;
    let dark = 0;
    while (m.cpu.cycles - start < 60000) {
        m.cpu.step();
        if (m.cpu.PC === 0x0518 && read === null) read = m.cpu.cycles - start;
        if (m.cpu.PC === 0x0545 && shownAt === null) {
            shownAt = m.cpu.cycles - start;
            dark = calcSeen(m) === '      ';
        }
    }
    assert.ok(read > 12000 && read < 13300, String(read));
    assert.ok(shownAt > 40000 && shownAt < 41600, String(shownAt));
    assert.ok(dark, 'dark through the wait');
    // A pass with no key is 4,218 cycles; a key must be seen three passes
    // running before it is read.
    for (const [hold, result] of [[6000, '     0'], [9000, '     0'], [12500, '     7'], [2e6, '     7']]) {
        m = calculator();
        m.keyDown('7');
        tick(m, hold);
        m.keyUp('7');
        tick(m, 200000);
        assert.equal(calcSeen(m), result, `held ${hold} cycles`);
    }
});

test('Calcolatrice elettronica takes no key when the key seen at the last look is let go before its code is read', () => {
    // TESTAS at $0513 sees 7 down; it is let go before GETKEY at $0518,
    // which then gives $15, no key, and the program goes back to looking.
    const m = calculator();
    calcKeys(m, '12 +');
    m.keyDown('7');
    tombolaUntil(m, [0x0518], 2e6);
    m.keyUp('7');
    tick(m, 300000);
    assert.equal(calcSeen(m), '    12');
    assert.equal(calcKeys(m, '3 ='), '    15');
});

test('Calcolatrice elettronica: +/- pressed twice before an operation key leaves the number negative behind the display, and AM or MM with an operation pending does it into the memory', () => {
    // +/- counts up the byte of the sign, whose bit 0 is the sign; making
    // the number binary ($0400) shifts that byte right, so 2 becomes 1.
    let m = calculator();
    assert.equal(calcKeys(m, '5 +/- +/- +'), '     5');
    assert.equal(m.cpu.memory[0x20], 0x01);
    assert.equal(calcKeys(m, '='), '     0');
    m = calculator();
    assert.equal(calcKeys(m, '5 +/- +/- + +/-'), '     5');
    m = calculator();
    assert.equal(calcKeys(m, '5 +/- +/- + SM RM'), '-    5');
    // AM: the display put aside, the pending + done, then the memory added
    // to it, and the display put back: 5 + 3 goes into the memory, 3 shows.
    m = calculator();
    assert.equal(calcKeys(m, '5 + 3 AM'), '     3');
    assert.equal(calcKeys(m, 'RM'), '     8');
    m = calculator();
    calcKeys(m, '2 SM CL 5 + 3 MM');
    assert.equal(calcKeys(m, 'RM'), '    16');
});

test('Calcolatrice elettronica stops at HLT through the NMI vector its listing keys in, FE00, and the RUN that goes on is still down for AM, which does the pending operation into the memory', () => {
    const m = calculator();
    assert.deepEqual([...m.cpu.memory.slice(0x03fc, 0x0400)], [0x00, 0xfe, 0x6f, 0xf5]);
    calcKeys(m, '12 + 3');
    m.hlt();
    tick(m, 200000);
    // The monitor shows where it stopped, mostly in the showing of the digits.
    assert.match(calcSeen(m), /^F[EF][0-9A-F]{4}$/);
    press(m, 'Enter');
    tick(m, 100000);
    assert.equal(calcSeen(m), '     3');
    // RUN is AM to the program, as at its start: 12 + 3 is done into the
    // memory, and nothing is left pending.
    assert.equal(calcMemory(m), '00 00 00 15');
    assert.equal(m.cpu.memory[0x1f], 0);
    assert.equal(calcKeys(m, '='), '     3');
    assert.equal(calcKeys(m, 'RM'), '    15');
});

test('Calcolatrice elettronica runs all its instructions but twelve NOPs and the SEC and RTS at 0227, never runs the vectors at 03FC-03FF, reads nowhere that nothing answers, reads the keys with Port A an input, and adds in decimal only to make the digits', () => {
    const m = boardWith(CALCOLATRICE);
    const run = new Set();
    const outside = new Set();
    const decimal = new Set();
    let keysAsOutput = 0;
    const step = m.cpu.step;
    m.cpu.step = () => {
        run.add(m.cpu.PC);
        if (m.cpu.flags.D && [0x65, 0x69, 0x75, 0x79, 0xe5, 0xe9, 0xf5, 0xf9].includes(m.cpu.memory[m.cpu.PC])) decimal.add(m.cpu.PC);
        return step();
    };
    const read = m.cpu.read.bind(m.cpu);
    m.cpu.read = (address) => {
        if (!(address < 0x0800 || (address >= 0xfd00 && address <= 0xfd03) || address >= 0xfe00)) outside.add(address);
        if (address === 0xfd00 && run.has(0x04dc) && !m.pia.portAInput) keysAsOutput++;
        return read(address);
    };
    runFrom(m, '04dc');
    calcKeys(m, 'CL SM 7 +/- + 4 = SM CL 9 +/- + 11 = MM CL 8 x 2 + 4 = : RM = +/- SM CL 15 AM CL 4 AM RM');
    calcKeys(m, 'CL 99999 x 2 = CL 5 : 0 = CL 19 : 5 = 123456 - 1 = CL 12 + 34 x 5 : 6 = AM MM');
    // Results whose high byte is 1, and 1 86, which each check compares
    // byte by byte with 99999, 01 86 9F.
    calcKeys(m, 'CL 300 x 300 = CL 2 x 49995 = CL 50000 + 50000 = CL 99990 + 1 = CL 99999 + 99999 = : 2 =');
    // Only the monitor's showing writes Port A as an output, and the
    // program makes it an input with the mode word $98 before each look.
    assert.equal(keysAsOutput, 0);
    assert.deepEqual([...outside], []);
    // $0326, the binary number made decimal digits, is the one routine in
    // decimal mode; every other that adds starts with CLD.
    assert.deepEqual([...decimal].sort(), [0x0347, 0x0355]);
    const three = new Set([0x20, 0x4c, 0x8d, 0x99, 0xb9, 0x79]);
    const one = new Set([0x0a, 0x18, 0x38, 0x48, 0x4a, 0x60, 0x68, 0x88, 0x8a, 0x98, 0xaa, 0xca, 0xd8, 0xe8, 0xea, 0xf8]);
    // $0227 is the division's answer to a divisor of 0, which $0644 has
    // already refused with Error.
    const nops = [];
    for (let at = 0x0200; at <= 0x065f;) {
        if (at === 0x0227) {
            assert.ok(!run.has(0x0227) && !run.has(0x0228));
            at = 0x0229;
            continue;
        }
        if (at === 0x03fc) {
            for (let v = 0x03fc; v < 0x0400; v++) assert.ok(!run.has(v), 'a vector byte run');
            at = 0x0400;
            continue;
        }
        const op = m.cpu.memory[at];
        if (op === 0xea && !run.has(at)) nops.push(at.toString(16));
        else assert.ok(run.has(at), `${at.toString(16)} not run`);
        at += three.has(op) ? 3 : one.has(op) ? 1 : 2;
    }
    assert.deepEqual(nops, ['3fa', '3fb', '455', '456', '457', '4ac', '4ad', '4ae', '594', '5a1', '5a2', '5a3']);
});

// ---- La corsa dei cavalli --------------------------------------------------

const CAVALLI = 'corsa-dei-cavalli-0200.hex';
/**
 * The three horses' places, top, middle and bottom bar, as signed numbers:
 * -1 before the start, 0 to 5 the digits from the left, 6 the seventh
 * digit off the right for the moment before a lap, and below 0 a lap or
 * more behind the leader.
 */
const cavalliPlaces = (m) => [...m.cpu.memory.slice(0x83, 0x86)].map((b) => (b << 24) >> 24);
/** The showings of the displays to each horse's next step, and whether it is broken. */
const cavalliPaces = (m) => [...m.cpu.memory.slice(0x8c, 0x8f)];
const cavalliBroken = (m) => [...m.cpu.memory.slice(0x89, 0x8c)];
/** The six digits' patterns as the program keeps them, $7C-$81. */
const cavalliTrack = (m) => [...m.cpu.memory.slice(0x7c, 0x82)].map((b) => b.toString(16).padStart(2, '0')).join(' ');
const cavalliOver = (m) => m.cpu.memory[0x8f] >= 0x80;
/** Steps until PC is one of `pcs`, and gives the cycles it took; fails past `max` and at a halt. */
function cavalliUntil(m, pcs, max = 4e7) {
    const start = m.cpu.cycles;
    while (m.cpu.cycles - start < max) {
        m.cpu.step();
        if (pcs.includes(m.cpu.PC)) return m.cpu.cycles - start;
    }
    return assert.fail(`none of ${pcs.map((pc) => pc.toString(16))} in ${max} cycles, PC ${m.cpu.PC.toString(16)}`);
}
/**
 * The race, from the program's first instruction, with the random
 * routine's five bytes at $92-$96 set to `seed` if given. The emulator
 * clears them at power-on, and the program never sets them.
 */
function cavalli(seed, patch = {}) {
    const m = boardWith(CAVALLI, patch);
    if (seed) m.cpu.memory.set(seed, 0x92);
    m.cpu.PC = 0x0200;
    return m;
}
/**
 * Runs a race to its end. Before each horse's step reads the keys, at
 * $029F, `held(horse, m)` gives the keys to have down then, and they stay
 * down until the next step's read. Gives the steps, each the horse, its
 * place, its pace and whether it is broken after it, and the cycles the
 * race took; or the first `most` steps of it.
 */
function cavalliRace(m, held = () => [], most = Infinity) {
    const start = m.cpu.cycles;
    const steps = [];
    let down = [];
    while (!cavalliOver(m) && steps.length < most) {
        // A race left alone is some 31 million cycles; a defect that keeps
        // it from ending fails here, not by running for ever.
        if (m.cpu.cycles - start > 1e8) assert.fail(`no end to the race in 1e8 cycles, ${steps.length} steps`);
        cavalliUntil(m, [0x029f, 0x020b]);
        if (m.cpu.PC !== 0x029f) {
            m.cpu.step();
            continue;
        }
        const horse = m.cpu.memory[0x99];
        const keys = held(horse, m);
        for (const key of down) if (!keys.includes(key)) m.keyUp(key);
        for (const key of keys) if (!down.includes(key)) m.keyDown(key);
        down = keys;
        cavalliUntil(m, [0x022a]);
        steps.push({ horse, place: cavalliPlaces(m)[horse], pace: cavalliPaces(m)[horse], broken: cavalliBroken(m)[horse] });
    }
    for (const key of down) m.keyUp(key);
    return { steps, cycles: m.cpu.cycles - start };
}
/** The random routine at $02C5 as a model: the five bytes after it, and the number it gives. */
function cavalliRandom(bytes) {
    const [b92, , , b95, b96] = bytes;
    const first = b92 + b95 + 1;
    const value = ((first & 0xff) + b96 + (first >> 8)) & 0xff;
    return { bytes: [value, ...bytes.slice(0, 4)], value };
}

test('La corsa dei cavalli starts at 0200 with its three horses off the left, and moves them a digit at a time, together at first, a step each 128 showings', () => {
    // "utilizza i tre segmenti paralleli di ogni cifra come se fossero dei
    // 'cavalli' in corsa": the top, middle and bottom bars.
    const m = cavalli();
    assert.equal(cavalliUntil(m, [0x020b]), 263);
    assert.equal(cavalliTrack(m), '80 80 80 80 80 80');
    assert.deepEqual(cavalliPlaces(m), [-1, -1, -1]);
    assert.deepEqual(cavalliPaces(m), [0x80, 0x80, 0x80]);
    // A showing of the six digits and a look at the keys, 4,236 cycles,
    // and the first step after 128 of them, from the bottom horse up.
    assert.equal(cavalliUntil(m, [0x020b]), 4236);
    assert.equal(cavalliUntil(m, [0x0231]) + 4236 + 263, 542439);
    assert.equal(m.cpu.X, 2);
    cavalliUntil(m, [0x020b]);
    assert.equal(cavalliTrack(m), 'c9 80 80 80 80 80');
    assert.deepEqual(cavalliPlaces(m), [0, 0, 0]);
    tick(m, 100000);
    assert.deepEqual(m.getDisplay(), [0x49, 0, 0, 0, 0, 0]);
    // As the page has it, AD 0200 RUN.
    const page = boardWith(CAVALLI);
    runFrom(page, '0200');
    tick(page, 500000);
    assert.deepEqual(page.getDisplay(), [0x49, 0, 0, 0, 0, 0]);
});

test('La corsa dei cavalli left alone: each horse slows by 0 or 1 showing a step and never breaks; the leader laps at the seventh digit, the 1 of the barrier lights for the last lap, and the race stops at it, 54 steps on', () => {
    const m = cavalli();
    const laps = [];
    const race = cavalliRace(m, (horse, board) => {
        laps.push(board.cpu.memory[0x8f]);
        return [];
    });
    // From RAM as the emulator clears it: the bottom horse, in 31.2 s.
    assert.equal(race.cycles, 31212653);
    assert.deepEqual(cavalliPlaces(m), [4, 2, 5]);
    assert.equal(race.steps.filter(({ horse }) => horse === 2).length, 54);
    const last = [0x80, 0x80, 0x80];
    for (const { horse, pace, broken } of race.steps) {
        assert.equal(broken, 0);
        assert.ok(pace - last[horse] === 0 || pace - last[horse] === 1, `${pace} after ${last[horse]}`);
        last[horse] = pace;
    }
    // Eight laps: the program counts them down from 8 at each wrap, and at
    // 0 lights the barrier, bars b and c of the right-hand digit; the
    // winner's step takes the count on to FF, and the race is over.
    assert.deepEqual([...new Set(laps)], [8, 7, 6, 5, 4, 3, 2, 1, 0, 0xff]);
    assert.equal(m.cpu.memory[0x8f], 0xff);
    assert.equal(cavalliTrack(m), '80 80 c0 80 81 8e');
    tick(m, 100000);
    assert.deepEqual(m.getDisplay(), [0, 0, 0x40, 0, 0x01, 0x0e]);
    // Then it only shows them: no key does anything until RES.
    for (const key of ['6', 'c', '4', 'Enter', 'f']) press(m, key);
    assert.deepEqual(m.getDisplay(), [0, 0, 0x40, 0, 0x01, 0x0e]);
    assert.equal(cavalliTrack(m), '80 80 c0 80 81 8e');
});

test('La corsa dei cavalli whips a horse with any key of its column, read at its step: 6, D and REG the top horse, 5, C and RUN the middle, 4, B and + the bottom, where the page has +, 4 and C for top, middle and bottom', () => {
    // "la frusta è rappresentata dai tasti [+] per il cavallo in alto, [4]
    // per quello di mezzo e [C] per quello in basso". TESTAS gives the
    // column bits of the keys down in any row, and each horse looks at one:
    // 01, 02 and 04 at $02F0.
    const whips = { 6: 0, d: 0, r: 0, 5: 1, c: 1, Enter: 1, 4: 2, b: 2, '+': 2 };
    for (const key of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f', 'ArrowUp', 'ArrowDown', '+', 'Enter', 'r']) {
        const m = cavalli();
        m.keyDown(key);
        const whipped = [];
        for (let step = 0; step < 3; step++) {
            cavalliUntil(m, [0x029f]);
            const horse = m.cpu.memory[0x99];
            cavalliUntil(m, [0x02ac]);
            if (m.cpu.Y === 0xfe) whipped.push(horse);
            else assert.equal(m.cpu.Y, 0xff);
        }
        assert.deepEqual(whipped, key in whips ? [whips[key]] : [], key);
    }
    // A step whipped makes the next one 1 or 0 showings sooner, where left
    // alone it is 0 or 1 later: held through a race, the top horse wins.
    const m = cavalli();
    const race = cavalliRace(m, () => ['6']);
    const last = [0x80, 0x80, 0x80];
    for (const { horse, pace, broken } of race.steps.slice(0, 30)) {
        assert.equal(broken, 0);
        assert.ok(pace - last[horse] === (horse === 0 ? -1 : 0) || pace - last[horse] === (horse === 0 ? 0 : 1));
        last[horse] = pace;
    }
    assert.equal(cavalliPlaces(m)[0], 5);
    assert.ok(race.cycles < 31212653);
});

test('La corsa dei cavalli reads a horse\'s key only at its step: a press between two steps is lost, so held is best where the page says to press again and again', () => {
    // "Pigiando ripetutamente ognuno di questi tasti [...] si accelera
    // l'andatura del rispettivo cavallo." Here 6 goes down just after each
    // step of the top horse and up 10,000 cycles before the next: some 0.5
    // s down in each 0.54, and never at a step.
    const alone = cavalliRace(cavalli());
    const m = cavalli();
    const steps = [];
    let horse;
    let up = Infinity;
    const start = m.cpu.cycles;
    while (steps.length < 40) {
        // Forty steps are some 8 million cycles of a race that has not ended.
        if (cavalliOver(m) || m.cpu.cycles - start > 4e7) assert.fail(`${steps.length} steps, race over ${cavalliOver(m)}`);
        m.cpu.step();
        if (m.cpu.cycles >= up) {
            m.keyUp('6');
            up = Infinity;
        }
        if (m.cpu.PC === 0x029f) horse = m.cpu.memory[0x99];
        if (m.cpu.PC !== 0x022a || horse === undefined) continue;
        steps.push({ horse, place: cavalliPlaces(m)[horse], pace: cavalliPaces(m)[horse], broken: cavalliBroken(m)[horse] });
        if (horse === 0) {
            m.keyDown('6');
            up = m.cpu.cycles + cavalliPaces(m)[0] * 4236 - 10000;
        }
        horse = undefined;
    }
    assert.deepEqual(steps, alone.steps.slice(0, 40));
});

test('La corsa dei cavalli breaks a horse whipped below the pace it starts at, by bits 3-5 of a random number against its pace\'s; broken, it slows by 1 or 2 a step, whipped by 2 or 3, until a random number has bits 2-5 clear', () => {
    // "se lo si frusta troppo [...] potrebbe come si dice in gergo
    // 'rompere' e attardarsi nella corsa invece di accelerare". Each case
    // runs a step's code from $0279, the step's look at whether the horse
    // is broken, to $022A, the next horse, against a model of the code.
    const m = cavalli();
    cavalliUntil(m, [0x0231]);
    let bytes = [0x12, 0x34, 0x56, 0x78, 0x9a];
    let seen = { broke: 0, mended: 0, kept: 0, never: 0 };
    for (let pace = 0; pace < 256; pace++) {
        for (const broken of [0x00, 0xff]) {
            for (const whip of [false, true]) {
                m.cpu.memory.set(bytes, 0x92);
                m.cpu.memory[0x8c] = pace;
                m.cpu.memory[0x89] = broken;
                m.cpu.memory[0x99] = 0;
                m.cpu.Y = 0;
                m.cpu.PC = 0x0279;
                if (whip) m.keyDown('6');
                cavalliUntil(m, [0x022a], 2000);
                if (whip) m.keyUp('6');
                // The model: a look at mending, if broken; a look at
                // breaking, if not broken or mended; then the pace.
                let now = broken;
                let draw = cavalliRandom(bytes);
                if (now) {
                    if ((draw.value & 0x3c) === 0) {
                        now = 0;
                        seen.mended++;
                    } else seen.kept++;
                    bytes = draw.bytes;
                    draw = cavalliRandom(bytes);
                }
                if (!now) {
                    if (pace < 0x80 && (pace & 0x38) < (draw.value & 0x38)) {
                        now = 0xff;
                        seen.broke++;
                    } else if (pace < 0x80) seen.never += (pace & 0x38) === 0x38;
                    bytes = draw.bytes;
                }
                draw = cavalliRandom(bytes);
                bytes = draw.bytes;
                const change = ((whip ? 0xfe : 0xff) ^ now) + 1 + (draw.value & 1);
                const next = (pace + change) & 0xff;
                const at = `pace ${pace}, broken ${broken}, whip ${whip}`;
                assert.equal(m.cpu.memory[0x89], now, at);
                assert.deepEqual([...m.cpu.memory.slice(0x92, 0x97)], bytes, at);
                assert.equal(m.cpu.memory[0x8c], next, at);
                assert.equal(m.cpu.memory[0x86], next, at);
                // 0 or 1 later alone, 1 or 0 sooner whipped; broken, 1 or 2
                // later alone and 2 or 3 whipped.
                const by = ((next - pace + 128) & 0xff) - 128;
                assert.ok(now ? (whip ? by === 2 || by === 3 : by === 1 || by === 2) : (whip ? by === -1 || by === 0 : by === 0 || by === 1), at);
            }
        }
    }
    assert.ok(seen.broke > 50 && seen.mended > 5 && seen.kept > 200, JSON.stringify(seen));
    // Held through a race the top horse breaks, from cleared RAM first at
    // a pace of 74 showings, where one draw in eight breaks it.
    const held = cavalliRace(cavalli(), () => ['6']).steps.filter(({ horse }) => horse === 0);
    const first = held.findIndex(({ broken }) => broken);
    assert.equal(held[first - 1].pace, 0x74);
});

test('La corsa dei cavalli reads its keys with Port A an output: on the emulator, which gives the keys, the whip works; on a stand-in that gives Port A\'s latch, no key changes the race', () => {
    // It writes the mode word 89 at the top of every pass and calls TESTAS
    // without 99 (#88). What a real 8255A gives back there is not known.
    // The latch then holds the right-hand digit's pattern, whose low three
    // bits are low unless the top horse or the barrier is there: the keys
    // read as down.
    const latched = (patch) => {
        const m = cavalli(undefined, patch);
        const read = m._readPIA.bind(m);
        m._readPIA = (addr) => ((addr & 3) === 0 && !(m.pia.control & 0x10) ? m.pia.portA : read(addr));
        return m;
    };
    const alone = cavalliRace(latched(), () => [], 60);
    for (const key of ['6', 'c', '4']) assert.deepEqual(cavalliRace(latched(), () => [key], 60), alone, key);
    for (const key of ['6', 'c', '4']) assert.notDeepEqual(cavalliRace(cavalli(), () => [key], 60).steps, cavalliRace(cavalli(), () => [], 60).steps, key);
    // There every horse is whipped at every step but where its bar or the
    // barrier is lit on the right-hand digit: from the start each goes
    // faster, and within 40 steps they break.
    assert.ok(alone.steps.slice(0, 18).every(({ pace }) => pace < 0x80));
    assert.ok(alone.steps.slice(0, 40).some(({ broken }) => broken));
});

test('La corsa dei cavalli stops at HLT, and the RUN that takes it up again goes on with the race as it was', () => {
    const alone = cavalli();
    cavalliRace(alone);
    for (const at of [5e6, 12345678]) {
        const m = boardWith(CAVALLI);
        runFrom(m, '0200');
        tick(m, at);
        const before = [cavalliTrack(m), cavalliPlaces(m), cavalliPaces(m), m.cpu.memory[0x8f]];
        m.hlt();
        tick(m, 200000);
        // The address digits show where it stopped, in DD or the program.
        assert.match(shown(m), /^(FF[34]|02[0-2])/);
        press(m, 'Enter');
        assert.deepEqual([cavalliTrack(m), cavalliPlaces(m), cavalliPaces(m), m.cpu.memory[0x8f]], before);
        const end = m.cpu.cycles + 1e8;
        while (!cavalliOver(m)) {
            if (m.cpu.cycles > end) assert.fail('no end to the race after RUN');
            m.cpu.step();
        }
        assert.deepEqual(cavalliPlaces(m), cavalliPlaces(alone));
        assert.equal(cavalliTrack(m), cavalliTrack(alone));
    }
});

test('La corsa dei cavalli draws its numbers from five bytes at $92-$96 that it never sets: the same race from the same RAM, another after RES; its routine at $02C5 is the one Il gioco del 21 borrows at $03EC, and ends 10 F9 60', () => {
    const m = boardWith(CAVALLI);
    const twentyOne = listing('gioco-del-21-0200.hex')[0].bytes;
    assert.deepEqual([...m.cpu.memory.slice(0x02c5, 0x02d5)], twentyOne.slice(0x03ec - 0x0200, 0x03fc - 0x0200));
    assert.deepEqual([...m.cpu.memory.slice(0x02d5, 0x02d8)], [0x10, 0xf9, 0x60]);
    // SEC, $92 + $95 + $96 with the carries, to $91, and $91-$95 moved up a
    // byte to $92-$96: the model above, from any five bytes.
    let bytes = [0, 0, 0, 0, 0];
    for (let n = 0; n < 2000; n++) {
        m.cpu.memory.set(bytes, 0x92);
        m.cpu.SP = 0xff;
        m.cpu.PC = 0x02c5;
        cavalliUntil(m, [0x02d7], 200);
        const draw = cavalliRandom(bytes);
        assert.equal(m.cpu.A, draw.value);
        assert.deepEqual([...m.cpu.memory.slice(0x92, 0x97)], draw.bytes);
        bytes = n % 7 ? draw.bytes : draw.bytes.map((b, i) => (b * 31 + n + i) & 0xff);
    }
    // From the same RAM the same race; after it, RES and AD 0200 RUN
    // another, from where the numbers stopped.
    const first = boardWith(CAVALLI);
    runFrom(first, '0200');
    const one = cavalliRace(first);
    assert.deepEqual(cavalliRace(cavalli()).steps, one.steps);
    first.res();
    runFrom(first, '0200');
    assert.notDeepEqual(cavalliRace(first).steps, one.steps);
    // Left alone, the race is the five bytes': three sets, three winners.
    const winners = [1, 2, 3].map((n) => {
        const board = cavalli([n * 37, n * 11, n * 101, n * 7, n * 53].map((b) => b & 0xff));
        cavalliRace(board);
        return cavalliPlaces(board).indexOf(5);
    });
    assert.deepEqual(winners, [2, 0, 1]);
});

test('La corsa dei cavalli runs every instruction in a race with a horse held to the whip, and never reads $02D8', () => {
    const m = cavalli();
    const run = new Set();
    const read = new Set();
    const step = m.cpu.step.bind(m.cpu);
    m.cpu.step = () => {
        run.add(m.cpu.PC);
        return step();
    };
    m.cpu.onRead(0x02d8, 0x02d8, (addr) => {
        read.add(addr);
        return 0x00;
    });
    const race = cavalliRace(m, () => ['6']);
    assert.ok(race.steps.some(({ broken }) => broken));
    const three = new Set([0x20, 0x4c, 0x8d, 0xb9, 0xbd, 0x99, 0x3d]);
    const one = new Set([0x18, 0x38, 0x60, 0x88, 0x98, 0xc8, 0xca, 0xd8, 0xe8]);
    for (let at = 0x0200; at <= 0x02d7;) {
        const op = m.cpu.memory[at];
        assert.ok(run.has(at), `${at.toString(16)} not run`);
        at += three.has(op) ? 3 : one.has(op) ? 1 : 2;
    }
    assert.equal(read.size, 0);
});

// ---- Tiro al bersaglio -----------------------------------------------------

const TIRO = 'tiro-al-bersaglio-0200.hex';

/**
 * The game from its first instruction, as RUN at 0200 starts it, pass by
 * pass: a pass begins where the program makes Port A an output, at $0257,
 * and lights the six digits once. `plan` holds keys as [from, to, key],
 * down from the pass `from` to the pass `to`. Gives back the board and, for
 * each pass, the six patterns written to Port A, left to right, the cycles
 * it took, and $D0-$D7 and the score at $F9 as it began.
 */
function tiroPasses(passes, plan = [], m = boardWith(TIRO)) {
    const seen = [];
    let patterns = [];
    const write = m.cpu.write.bind(m.cpu);
    m.cpu.write = (address, value) => {
        if (address === 0xfd00) patterns.push(value);
        return write(address, value);
    };
    if (!plan.started) m.cpu.PC = 0x0200;
    tombolaUntil(m, [0x0257]);
    for (let pass = 0; pass < passes; pass++) {
        for (const [from, to, key] of plan) {
            if (pass === from) m.keyDown(key);
            if (pass === to) m.keyUp(key);
        }
        const state = [...m.cpu.memory.slice(0xd0, 0xd8)];
        const score = m.cpu.memory[0xf9];
        patterns = [];
        const cycles = tombolaUntil(m, [0x0257, 0x02a3]);
        // X counts 5 to 0, and digit 5 is the rightmost.
        seen.push({ patterns: patterns.reverse(), cycles, state, score, end: m.cpu.PC === 0x02a3 });
        if (m.cpu.PC === 0x02a3) break;
    }
    m.cpu.write = write;
    return { m, seen };
}
/** Where a pattern stands among the six, left to right, or -1. */
const tiroAt = (patterns, pattern) => patterns.indexOf(pattern);

test('Tiro al bersaglio starts at 0200 with the six digits dark, and its target comes in at the right and goes off past the leftmost digit, as the page says', () => {
    // "un bersaglio mobile che parte dalla destra del display per poi
    // 'sparire' al di là dell'ultima cifra a sinistra".
    const m = boardWith(TIRO);
    runFrom(m, '0200');
    tick(m, 100000);
    assert.deepEqual(m.getDisplay(), [0, 0, 0, 0, 0, 0]);
    // From RAM as the emulator clears it the first target is 9 digits off
    // the right, the program's digit 9, and steps every 13 passes, after a
    // first wait of 256 from the cleared count at $D4.
    const { seen } = tiroPasses(380);
    const where = seen.map(({ patterns }) => tiroAt(patterns, 0x21));
    assert.equal(where.slice(0, 294).filter((at) => at >= 0).length, 0);
    const steps = [];
    for (let pass = 1; pass < where.length; pass++) if (where[pass] !== where[pass - 1]) steps.push([pass, where[pass]]);
    assert.deepEqual(steps, [[294, 5], [307, 4], [320, 3], [333, 2], [346, 1], [359, 0], [372, -1]]);
    // The target is the top bar and the upper left one, a and f, and every
    // other digit is dark.
    for (const { patterns } of seen.slice(294, 372)) assert.deepEqual(patterns.filter((p) => p !== 0), [0x21]);
    // A pass is 12,751 or 12,752 cycles, about 12.75 ms; ten cycles more
    // where the target steps, and 107 where a new one is made.
    const cycles = new Map();
    for (const pass of seen.slice(1)) cycles.set(pass.cycles, (cycles.get(pass.cycles) ?? 0) + 1);
    assert.deepEqual([...cycles].sort((a, b) => a[0] - b[0]), [[12751, 296], [12752, 72], [12761, 4], [12762, 6], [12858, 1]]);
});

test('Tiro al bersaglio makes each target 8 to 11 digits from the left, three to six steps before it shows, stepping every 12 to 15, 28 to 31, 44 to 47 or 60 to 63 passes', () => {
    // The program's own code from $0215 to $0222, made to run 2,048 times:
    // a number from the routine at $02B6, its low six bits and $0C the
    // passes to a step, and of those the bits of $0B the start.
    const m = boardWith(TIRO);
    const speeds = new Set();
    const starts = new Set();
    for (let i = 0; i < 2048; i++) {
        m.cpu.PC = 0x0215;
        m.cpu.SP = 0xff;
        tombolaUntil(m, [0x0222], 500);
        const [speed, start] = [m.cpu.memory[0xd3], m.cpu.memory[0xd2]];
        speeds.add(speed);
        starts.add(start);
        assert.equal(start, speed & 0x0b);
    }
    const expected = [];
    for (const high of [0x00, 0x10, 0x20, 0x30]) for (let low = 0x0c; low <= 0x0f; low++) expected.push(high | low);
    assert.deepEqual([...speeds].sort((a, b) => a - b), expected);
    assert.deepEqual([...starts].sort((a, b) => a - b), [8, 9, 10, 11]);
    // The rightmost digit is the program's 5, so a target shows 3 to 6
    // steps after it is made: the first from cleared RAM, at 9, after 4.
    const { seen } = tiroPasses(300);
    assert.equal(seen[293].state[2], 6);
    assert.equal(seen[294].state[2], 5);
    assert.equal(seen[294].patterns[5], 0x21);
    // The routine is Il gioco del 21's at $03EC, and the Corsa dei cavalli's,
    // to its DEX, with LDA $0092 before its RTS.
    const tiro = listing(TIRO)[0].bytes;
    const blackjack = listing('gioco-del-21-0200.hex')[0].bytes;
    assert.deepEqual(tiro.slice(0xb6, 0xc6), blackjack.slice(0x1ec, 0x1fc));
    assert.deepEqual(tiro.slice(0xc6, 0xcc), [0x10, 0xf9, 0xad, 0x92, 0x00, 0x60]);
});

test('Tiro al bersaglio fires at a hex key: the shot comes in on the bottom bars at the right 8 passes later, rises to the middle bar and the top bar at the last two digits, and is gone 56 passes after the key', () => {
    // The key is read at the end of a pass, after the six digits; the shot
    // starts at the program's digit 6, off the right, and steps every 8.
    const { seen } = tiroPasses(140, [[40, 43, '5']]);
    const shot = seen.map(({ patterns }) => patterns.findIndex((p) => p === 0x08 || p === 0x40 || p === 0x01));
    assert.equal(shot.slice(0, 49).filter((at) => at >= 0).length, 0);
    const steps = [];
    for (let pass = 1; pass < shot.length; pass++) if (shot[pass] !== shot[pass - 1]) steps.push([pass, shot[pass]]);
    assert.deepEqual(steps, [[49, 5], [57, 4], [65, 3], [73, 2], [81, 1], [89, 0], [97, -1]]);
    assert.deepEqual(seen[60].patterns, [0, 0, 0, 0, 0x08, 0]);
    assert.deepEqual(seen[85].patterns, [0, 0x40, 0, 0, 0, 0]);
    assert.deepEqual(seen[90].patterns, [0x01, 0, 0, 0, 0, 0]);
    assert.equal(seen[45].state[0], 0x12, 'a shot of the 20 gone');
    // Where the shot and the target share a digit, both show: a, d and f,
    // and at the second digit a, f and g.
    const shared = tiroPasses(380, [[298, 301, '5']]).seen;
    const patterns = new Set(shared.flatMap(({ patterns }) => patterns));
    assert.ok(patterns.has(0x29) && patterns.has(0x61), [...patterns].map((p) => p.toString(16)).join(' '));
    assert.ok(shared.every(({ score }) => score === 0));
});

test('Tiro al bersaglio has one shot at a time, fires once a press, passes over a key pressed while a shot flies, and over the function keys', () => {
    // "si possono sparare anche in successione, ma senza sprecarli". The key
    // read is kept at $D6, and only a key that is not the last read fires,
    // when no shot is in flight.
    const shots = (plan, passes = 200) => 0x13 - tiroPasses(passes, plan).m.cpu.memory[0xd0];
    assert.equal(shots([[10, 190, '5']]), 1, 'held');
    assert.equal(shots([[10, 13, '5'], [30, 33, '7']]), 1, 'a second key while the shot flies');
    assert.equal(shots([[10, 13, '5'], [30, 80, '7']]), 1, 'held from then until after the shot is gone');
    assert.equal(shots([[10, 13, '5'], [70, 73, '7']]), 2, 'after the shot is gone');
    assert.equal(shots([[10, 13, '5'], [70, 73, '5']]), 2, 'the same key again');
    // What fires is a change in the key the monitor reads: 7 held under 5
    // reads as 5 until 5 is let go, and then fires, with no new press.
    assert.equal(shots([[10, 70, '5'], [20, 190, '7']]), 2, 'a key held under another, when the other is let go');
    for (const key of ['ArrowUp', 'ArrowDown', '+', 'Enter', 'r']) assert.equal(shots([[10, 13, key]], 30), 0, key);
    for (const key of '0123456789abcdef') assert.equal(shots([[10, 13, key]], 30), 1, key);
});

test('Tiro al bersaglio scores only at the leftmost digit, where the shot and the target light all its segments, once a shot; then the shot goes on with the target', () => {
    // "il proiettile [...] deve raggiungere il bersaglio mobile per colpirlo
    // facendo accendere tutti i segmenti di quest'ultima cifra". The first
    // target is at the leftmost digit from pass 359 to 371, and a shot is
    // there 49 to 56 passes after its key.
    for (const [key, scores] of [[302, false], [303, true], [322, true], [323, false]]) {
        const { seen } = tiroPasses(380, [[key, key + 3, '5']]);
        assert.equal(seen[seen.length - 1].score, scores ? 0x01 : 0x00, `fired at ${key}`);
    }
    const { seen } = tiroPasses(380, [[310, 313, '5']]);
    const hit = seen.findIndex(({ patterns }) => patterns[0] === 0xff);
    assert.equal(hit, 359);
    // All of the leftmost digit's segments from then until the target goes,
    // the score counted once, in decimal at $F9, and the shot with it.
    for (let pass = 359; pass < 372; pass++) assert.deepEqual(seen[pass].patterns, [0xff, 0, 0, 0, 0, 0], `pass ${pass}`);
    assert.equal(seen[360].score, 0x01);
    assert.equal(seen[372].score, 0x01);
    assert.deepEqual(seen[372].state.slice(1, 3), [0xff, 0xff], 'shot and target gone together');
    // The page's 8: bit 7 lights no segment on the board, and the emulator drops it.
    const m = boardWith(TIRO);
    tiroPasses(360, [[310, 313, '5']], m);
    tick(m, 5000);
    assert.equal(m.getDisplay()[0], 0x7f);
    // A shot that meets the target at any other digit passes through it.
    const through = tiroPasses(380, [[298, 301, '5']]).seen;
    assert.ok(through.some(({ patterns }) => patterns.slice(1).includes(0x29)));
    assert.equal(through[through.length - 1].score, 0);
});

test('Tiro al bersaglio ends when the twentieth shot is gone: 0000 and the score in decimal until RUN, which starts again', () => {
    // "I colpi a disposizione sono 20". The page does not say what comes
    // after; the program shows the score with the monitor's SCAND1.
    const plan = [];
    for (let shot = 0; shot < 20; shot++) plan.push([310 + 64 * shot, 313 + 64 * shot, shot % 2 ? '7' : '5']);
    const { m, seen } = tiroPasses(2000, plan);
    assert.ok(seen[seen.length - 1].end);
    assert.equal(seen.length, 310 + 64 * 19 + 58);
    tick(m, 100000);
    assert.equal(shown(m), '000002');
    for (const key of ['5', 'ArrowUp', 'r', '+']) {
        press(m, key);
        assert.equal(shown(m), '000002', key);
    }
    press(m, 'Enter');
    tick(m, 100000);
    assert.deepEqual(m.getDisplay(), [0, 0, 0, 0, 0, 0]);
    assert.equal(m.cpu.memory[0xf9], 0);
    assert.equal(m.cpu.memory[0xd0], 0x13);
    // The end is a pass with no shot in flight and the count of shots
    // past zero. A key down on the very pass the twentieth shot leaves is
    // read after the shot has gone and before that test: a twenty-first
    // shot, and the game goes on until it has gone too. Here the
    // twentieth hits and leaves with the target in pass 1610.
    const late = [];
    for (let shot = 0; shot < 20; shot++) late.push([343 + 64 * shot, 346 + 64 * shot, shot % 2 ? '7' : '5']);
    const ends = tiroPasses(1700, late).seen;
    assert.equal(ends.length, 1612);
    assert.ok(ends[1611].end);
    for (const [key, passes] of [[1609, 1612], [1610, 1668], [1611, 1612]]) {
        const more = tiroPasses(1700, [...late, [key, key + 3, '5']]).seen;
        assert.equal(more.length, passes, `a key at pass ${key}`);
        assert.ok(more[passes - 1].end);
    }
    assert.equal(tiroPasses(1700, [...late, [1610, 1613, '5']]).seen[1611].state[0], 0xfe, 'a twenty-first shot');
    // Started as the page says, AD 0200 RUN, which leaves 02 at $FB: the
    // program clears $FA and $FB, and the end shows 0000 and the hits.
    const keyed = boardWith(TIRO);
    runFrom(keyed, '0200');
    assert.equal(keyed.cpu.memory[0xfb], 0);
    for (let shot = 0; shot < 20; shot++) {
        for (let pass = 0; keyed.cpu.memory[0xd1] < 0x80; pass++) {
            if (pass > 100) assert.fail(`shot ${shot} still in flight after 100 passes`);
            tick(keyed, 12763);
        }
        press(keyed, shot % 2 ? '7' : '5', 30000);
    }
    tick(keyed, 3e6);
    assert.equal(shown(keyed), '000003');
});

test('Tiro al bersaglio stops at HLT, and the RUN that takes it up again finds the score lost: the monitor has put the halted address and its byte in the display bytes, and a hit adds to that byte in decimal', () => {
    const m = boardWith(TIRO);
    tiroPasses(380, [[310, 313, '5']], m);
    assert.equal(m.cpu.memory[0xf9], 0x01);
    tick(m, 12345);
    m.hlt();
    tick(m, 200000);
    // Nearly all of a pass is the wait while a digit is lit, $0289-$028C:
    // the halt shows 028B D0, or 0289 C6.
    assert.equal(shown(m), '028BD0');
    press(m, 'Enter');
    assert.equal(m.cpu.memory[0xf9], 0xd0);
    // D0 + 1 in decimal is 31 on the emulator: a sum of a byte that is not
    // decimal, which nothing has checked against the chip.
    const plan = [];
    for (let shot = 0; shot < 19; shot++) plan.push([50 + 64 * shot, 53 + 64 * shot, shot % 2 ? '7' : '5']);
    plan.started = true;
    const { seen } = tiroPasses(2000, plan, m);
    assert.ok(seen[seen.length - 1].end);
    tick(m, 100000);
    assert.equal(shown(m), '028B31', 'one of the nineteen hits');
});

test('Tiro al bersaglio reads only its own bytes, page zero and the stack, and is in decimal mode only from a hit to its next call of the monitor, never at its number or the keys', () => {
    const m = boardWith(TIRO);
    const pages = new Set();
    // A read is the instruction's that was at PC when the step began: the
    // RTS at $02CB reads the stack with PC already past it.
    let at = 0;
    const read = m.cpu.read.bind(m.cpu);
    m.cpu.read = (address) => {
        if (at >= 0x0200 && at < 0x02cc) pages.add(address >> 8);
        return read(address);
    };
    const decimal = new Map();
    const step = m.cpu.step;
    m.cpu.step = () => {
        at = m.cpu.PC;
        if ([0x0215, 0x02b6, 0xfeda, 0xff57, 0xff0c, 0x0277, 0x023a].includes(m.cpu.PC)) {
            const at = m.cpu.PC.toString(16);
            decimal.set(at, (decimal.get(at) ?? new Set()).add(m.cpu.flags.D));
        }
        return step();
    };
    const plan = [];
    for (let shot = 0; shot < 20; shot++) plan.push([310 + 64 * shot, 313 + 64 * shot, shot % 2 ? '7' : '5']);
    tiroPasses(2000, plan, m);
    tick(m, 100000);
    // Page one is the stack, which its JSRs and RTS use.
    assert.deepEqual([...pages].sort(), [0x00, 0x01, 0x02]);
    for (const at of ['215', '2b6', 'feda', 'ff57', 'ff0c', '277']) assert.deepEqual([...decimal.get(at)], [0], at);
    assert.deepEqual([...decimal.get('23a')].sort(), [0, 1], 'the CLD after a hit clears it');
    // Run by RUN with decimal mode in the status the monitor keeps, as a
    // program halted in decimal mode leaves it (the monitor review, bug 1),
    // its first number is made in decimal mode; from cleared RAM it comes
    // out the same.
    const d = boardWith(TIRO);
    for (const key of ['ArrowUp', '0', '2', '0', '0']) press(d, key);
    d.cpu.memory[0xfd] |= 0x08;
    const first = [];
    const stepD = d.cpu.step;
    d.cpu.step = () => {
        if (d.cpu.PC === 0x02b6) first.push(d.cpu.flags.D);
        return stepD();
    };
    press(d, 'Enter');
    assert.deepEqual(first, [1]);
    assert.deepEqual([d.cpu.memory[0xd2], d.cpu.memory[0xd3]], [0x09, 0x0d]);
});

// ---- Operazioni aritmetico-logiche --------------------------------------

const DRILL = 'operazioni-aritmetico-logiche-0200.hex';
// Two different Es, even in the same program. Read the lit bars themselves.
const drillWords = {
    PRONTO: [0x73, 0x31, 0x3f, 0x37, 0x78, 0x3f],
    ESEGUI: [0x79, 0x6d, 0x79, 0x3d, 0x3e, 0x30],
    add:    [0x5f, 0x5e, 0x5e, 0, 0, 0],
    sott:   [0x6d, 0x3f, 0x78, 0x78, 0, 0],
    and:    [0x5f, 0x37, 0x5e, 0, 0, 0],
    or:     [0x3f, 0x31, 0, 0, 0, 0],
    eor:    [0x7b, 0x3f, 0x31, 0, 0, 0],
    ESATTO: [0x7b, 0x6d, 0x5f, 0x78, 0x78, 0x3f],
    LODE:   [0x38, 0x3f, 0x5e, 0x7b, 0, 0],
    BENE:   [0x7c, 0x7b, 0x37, 0x7b, 0, 0],
    ERRATO: [0x7b, 0x31, 0x31, 0x5f, 0x78, 0x3f],
    RIPETI: [0x31, 0x30, 0x73, 0x7b, 0x78, 0x30]
};

function drillQuestion(patch, delay = 0, operation = 'or') {
    const m = boardWith(DRILL, patch);
    runFrom(m, '0200');
    assert.deepEqual(m.getDisplay(), drillWords.PRONTO);
    if (delay) tick(m, delay);
    press(m, 'r');
    assert.deepEqual(m.getDisplay(), drillWords.ESEGUI);
    tombolaUntil(m, [0x02e2], 3e6); // First turn of the clock.
    assert.deepEqual(m.getDisplay(), drillWords[operation]);
    return m;
}

test('Operazioni aritmetico-logiche chooses by the time of REG and sets all five operations', () => {
    for (const [delay, name, numbers, answer] of [
        [0, 'or', '111300', 0x13], [5000, 'eor', '161400', 0x02],
        [10000, 'and', '171500', 0x15], [55000, 'add', '222000', 0x42],
        [60000, 'sott', '232100', 0x02]
    ]) {
        const m = drillQuestion({}, delay, name);
        tick(m);
        assert.equal(shown(m), numbers);
        assert.equal(m.cpu.memory[0x0a], answer);
    }
});

test('Operazioni aritmetico-logiche can charge thirteen counts for holding 1 for 60 ms and none for 8', () => {
    // BNE at $02FF goes to $02E1, the F9 of STA $F9. SBC $06E6,Y
    // there, Y = 7, takes zero from 1, with carry clear for 1 and set
    // for 8. A zero result goes on to INC $07. Neither increments $06.
    for (const [key, ram, charge] of [['1', 0, 13], ['8', 0, 0], ['1', 1, 0], ['8', 1, 13]]) {
        const m = drillQuestion({ 0x06ed: ram });
        tick(m);
        press(m, key);
        assert.equal(shown(m), '11130' + key);
        assert.deepEqual([...m.cpu.memory.slice(6, 8)], [30, charge]);
    }
    for (const [offset, grade] of [[0xe0, 'BENE'], [0xe1, 'LODE']]) {
        const m = drillQuestion({ 0x0300: offset }); // E1 branches to INC $06.
        tick(m);
        press(m, '1');
        press(m, '3');
        assert.deepEqual(m.getDisplay(), drillWords.ESATTO);
        tick(m, 1100000);
        assert.deepEqual(m.getDisplay(), drillWords[grade]);
        tick(m, 1100000);
        assert.deepEqual(m.getDisplay(), drillWords.PRONTO);
    }
});

test('Operazioni aritmetico-logiche shows the operation again at AD, keeps the digit and can charge twice', () => {
    // AD increments $07 itself. BEQ at $0316 then takes the 05 of
    // STA $05 for ORA $85 and goes on to the same SBC, this time Y = 6.
    for (const [offset, ram, charge] of [[0xc7, 0, 2], [0xc7, 1, 1], [0xca, 0, 1]]) {
        const m = drillQuestion({ 0x0317: offset, 0x06ec: ram });
        tick(m);
        press(m, '8');
        press(m, 'ArrowUp');
        assert.deepEqual(m.getDisplay(), drillWords.or);
        tombolaUntil(m, [0x0316], 2e6);
        tick(m);
        assert.equal(shown(m), '111308');
        assert.equal(m.cpu.memory[5], 1);
        assert.equal(m.cpu.memory[7], charge);
    }
});

function drillStop(m) {
    tombolaUntil(m, [0x03fc], 2e6);
    assert.deepEqual(m.getDisplay(), drillWords.RIPETI);
    // BRK goes through the monitor and the printed IRQ vector.
    for (const pc of [0xfe1f, 0xf56f]) {
        m.cpu.step();
        assert.equal(m.cpu.PC, pc);
    }
    const warn = console.warn;
    try {
        console.warn = () => {};
        m.cpu.step();
    } finally {
        console.warn = warn;
    }
    assert.equal(m.cpu.halted, true);
}

test('Operazioni aritmetico-logiche stops after ERRATO and RIPETI. One RTS gives the same question again', () => {
    for (const repair of [false, true]) {
        const m = drillQuestion(repair ? { 0x03fc: 0x60 } : {});
        tick(m);
        press(m, 'a');
        press(m, '0');
        assert.deepEqual(m.getDisplay(), drillWords.ERRATO);
        tombolaUntil(m, [0x03e3], 2e6);
        if (!repair) {
            drillStop(m);
            continue;
        }
        tombolaUntil(m, [0x03fc], 2e6);
        assert.deepEqual(m.getDisplay(), drillWords.RIPETI);
        tick(m);
        assert.deepEqual(m.getDisplay(), drillWords.ESEGUI);
        tombolaUntil(m, [0x02e2], 3e6);
        assert.deepEqual(m.getDisplay(), drillWords.or);
        tick(m);
        assert.equal(shown(m), '111300');
        assert.equal(m.cpu.memory[5], 0);
    }
});

test('Operazioni aritmetico-logiche left alone shows RIPETI after 65.445 s and stops there too', () => {
    const m = drillQuestion();
    assert.equal(tombolaUntil(m, [0x02e2], 5000), 4261);
    assert.equal(tombolaUntil(m, [0x03e3], 66e6) + 4261, 65444960);
    assert.deepEqual([...m.cpu.memory.slice(6, 8)], [0, 60]);
    assert.equal(shown(m), '111300');
    drillStop(m);
});

test('Operazioni aritmetico-logiche can stop even after ESATTO, one count past POCO', () => {
    // The third caller of RIPETI, at $0383. Five more milliseconds on
    // the first digit take the count from 50 to 51 on a cleared board.
    for (const [hold, count] of [[220000, 50], [225000, 51]]) {
        const m = drillQuestion();
        tick(m);
        press(m, '1', hold);
        press(m, '3');
        assert.equal(m.cpu.memory[7], count);
        assert.deepEqual(m.getDisplay(), drillWords.ESATTO);
        if (count === 50) {
            tick(m, 1100000);
            assert.deepEqual(m.getDisplay(), [0x73, 0x3f, 0x39, 0x3f, 0, 0]); // POCO
        } else {
            tombolaUntil(m, [0x0383], 2e6);
            drillStop(m);
        }
    }
});
