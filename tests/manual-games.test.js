'use strict';

// Five games of the Sperimentare supplement's Appendice 2, as transcribed in
// docs/manual-extraction/listings/, run on the emulated board with the real
// monitor: Asteroidi (page 102), Atterraggio lunare (108), Filetto (109),
// Battaglia navale (110) and Slot machine (111). The README there says what reading and running them found; this
// holds the transcriptions to it, so that a finding written wrong shows,
// and pins their bytes, so that a byte changed by mistake shows.
//
// The games written again in Amico, in compiler/examples/, are played
// against these in tests/amico-games.test.js.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { listing, boardWith, tick, press, runFrom, shown } = require('./helpers/listings');

test('the five listings are as long as the pages print them', () => {
    const lengths = (file) => listing(file).map(({ at, bytes }) => [at, bytes.length]);
    assert.deepEqual(lengths('atterraggio-lunare-0200.hex'), [[0x0200, 218]]);
    assert.deepEqual(lengths('filetto-0100.hex'), [[0x0100, 102], [0x0200, 512]]);
    assert.deepEqual(lengths('battaglia-navale-0200.hex'), [[0x0200, 334]]);
    assert.deepEqual(lengths('asteroidi-0200.hex'), [[0x0200, 278]]);
    assert.deepEqual(lengths('slot-machine-0200.hex'), [[0x0200, 209]]);
});

test('the five listings hold the bytes read off the page, three readings agreeing', () => {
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
