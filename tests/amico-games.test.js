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
const { failOnHalt, boardWith, tick, press, runFrom, shown } = require('./helpers/listings');

const EXAMPLES = path.join(__dirname, '..', 'compiler', 'examples');

/** A board with an example compiled and loaded at $0200. */
function amicoBoard(file) {
    const { origin, binary } = compile(fs.readFileSync(path.join(EXAMPLES, file), 'utf8'));
    const m = failOnHalt(bootedMachine());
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

test('the lunar lander takes every key of the keypad as the original, on a showing it reads in binary', () => {
    // One key every 40 scans, on a first showing of a step with no key for
    // the engines before it, and nothing on the scan after.
    const keys = ['4', 'b', '2', 'd', '6', '8', 'c', '1', 'e', '3', 'f', '5', 'a', '7', '9', '0', '6', 'ArrowUp', 'r', '+', 'ArrowDown', 'Enter'];
    const plan = new Map(keys.map((key, n) => [41 + 40 * n, key]));
    sameFlight(41 + 40 * keys.length + 40, () => (scan) => plan.get(scan) || null);
});

test('the lunar lander reads every key in binary, where the original gives the letters and the function keys other codes after a key for the engines', () => {
    // C to show the fuel; then 7 on the first showing of a step, the odd
    // scan, and a key on the second, which the original reads in decimal
    // mode: the monitor's key routine adds 7 for each row of keys, and in
    // decimal A becomes $10, F $15, AD $16 and RUN $19.
    const after = (board, key) => fly(board, 110, ((scan) => ({ 11: 'c', 101: '7', 102: key })[scan] || null))[104];
    const flights = (key) => [after(boardWith('atterraggio-lunare-0200.hex'), key), after(amicoBoard('lander.amico'), key)];
    const fuel = / c\S{5}$/;
    const again = /^4500/;
    // The digits; A and B, another code there that shows the altitude all
    // the same; and REG, which neither takes.
    for (const key of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'r']) {
        const [original, amico] = flights(key);
        assert.equal(fuel.test(amico), fuel.test(original), key);
        assert.equal(again.test(amico), again.test(original), key);
    }
    // C shows the fuel; the original's shows the altitude.
    let [original, amico] = flights('c');
    assert.ok(fuel.test(amico) && !fuel.test(original), 'c');
    // E, F, AD, DA and + show the altitude again; the original's do nothing.
    for (const key of ['e', 'f', 'ArrowUp', 'ArrowDown', '+']) {
        [original, amico] = flights(key);
        assert.ok(!fuel.test(amico) && fuel.test(original), key);
    }
    // RUN flies again; for the original D does, and RUN does nothing.
    [original, amico] = flights('Enter');
    assert.ok(again.test(amico) && !again.test(original), 'RUN');
    [original, amico] = flights('d');
    assert.ok(!again.test(amico) && again.test(original), 'D');
});


// ---- Battleship --------------------------------------------------------

const SHIP = 0xe3;
const HIT = 0xe6;
const SEED = 0xe9;

/** The original, with its ship moved to `ship`. */
function originalBattle(ship) {
    const m = boardWith('battaglia-navale-0200.hex');
    runFrom(m, '0200');
    tick(m, 200000);
    for (let at = 0x11; at <= 0x88; at++) if (m.cpu.memory[at] === 1) m.cpu.memory[at] = 0;
    for (const square of ship) m.cpu.memory[square] = 1;
    press(m, '0');
    return m;
}

/** The Amico version, its ship hidden by a 0 and then moved to `ship`. */
function amicoBattle(ship) {
    const m = amicoBoard('battleship.amico');
    runFrom(m, '0200');
    tick(m, 200000);
    m.keyDown('0');
    tick(m);
    [...ship].sort((a, b) => b - a).forEach((square, i) => {
        m.cpu.memory[SHIP + i] = square;
        m.cpu.memory[HIT + i] = 0;
    });
    m.keyUp('0');
    tick(m);
    return m;
}

/** The keys of shots at squares, each a row, a column and F. */
const shots = (...squares) => squares.flatMap((s) => [(s >> 4).toString(16), (s & 15).toString(16), 'f']);

test('the battleship plays as the original, but for a square hit again', () => {
    const ships = [[0x35, 0x34, 0x33], [0x35, 0x25, 0x15], [0x35, 0x24, 0x13], [0x35, 0x44, 0x53], [0x88, 0x87, 0x86], [0x11, 0x22, 0x33]];
    let seed = 2026;
    // The high bits: the low bits of such a generator repeat in short cycles.
    const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >>> 16) % n; };
    let sunk = 0, revealed = 0;
    for (let game = 0; game < 36; game++) {
        const ship = ships[game % ships.length];
        // The first game has every key that neither takes as a shot or a
        // digit, between a row and its column.
        const keys = game ? [] : ['3', '0', '9', 'a', 'b', 'c', 'd', 'e', 'ArrowUp', 'ArrowDown', '+', 'r', 'Enter', '5', 'f'];
        // A game in three aims at the ship only by chance, and may run out
        // of shots.
        const aimed = game % 3 !== 2;
        while (keys.length < 90) {
            const r = random(20);
            if (r < 2) keys.push(['0', '9', 'a', 'c', 'e', 'ArrowUp', 'ArrowDown', '+', 'r', 'Enter'][random(10)]);
            else if (r < 3) keys.push('f');
            else if (r < 5) keys.push(String(1 + random(8)));
            else keys.push(...shots(aimed && random(3) ? ship[random(3)] : 0x11 + random(8) * 16 + random(8)));
        }
        const original = originalBattle(ship);
        const amico = amicoBattle(ship);
        // Where the shots are, to stop where the original counts a square
        // hit again: a shot at it, not the one just before.
        const hitBefore = new Set();
        let aim = 0, second = false, last = -1;
        for (const key of keys) {
            if (key === 'f') {
                if (hitBefore.has(aim) && aim !== last) break;
                if (ship.includes(aim)) hitBefore.add(aim);
                last = aim;
            } else if (/^[1-8]$/.test(key)) {
                aim = second ? aim + Number(key) : Number(key) * 16;
                second = !second;
            }
            press(original, key);
            press(amico, key);
            assert.equal(shown(amico), shown(original), `game ${game}, after ${key}`);
            if (/^DEAD/.test(shown(original))) { sunk++; break; }
            if (shown(original) === ship.map((s) => s.toString(16).toUpperCase()).join('')) { revealed++; break; }
        }
    }
    assert.ok(sunk >= 3 && revealed >= 3, `${sunk} sunk, ${revealed} revealed`);
});

test('the battleship counts a square of the ship as a hit once', () => {
    const ship = [0x46, 0x45, 0x44];
    const original = originalBattle(ship);
    const amico = amicoBattle(ship);
    for (const key of shots(0x45, 0x11, 0x45, 0x11, 0x45)) {
        press(original, key);
        press(amico, key);
    }
    assert.equal(shown(original), 'DEAD05');
    assert.equal(shown(amico), '451501');
    for (const key of shots(0x46, 0x44)) press(amico, key);
    assert.equal(shown(amico), 'DEAD07');
});

test('the battleship shows where the ship was after twenty shots, the highest square first', () => {
    const amico = amicoBattle([0x53, 0x44, 0x35]);
    for (let n = 0; n < 19; n++) for (const key of shots(n % 2 ? 0x11 : 0x88)) press(amico, key);
    assert.equal(shown(amico), '880100');
    for (const key of shots(0x44)) press(amico, key);
    assert.equal(shown(amico), '534435');
});

test('the battleship draws the original\'s numbers, one to each showing of the displays while it waits', () => {
    const states = [[0, 0, 0, 0, 0, 0], [0x12, 0x34, 0x56, 0x78, 0x98, 0x01], [0x99, 0x98, 0x99, 0x97, 0x99, 0x99], [0x50, 0x49, 0x00, 0x51, 0x48, 0x99]];
    for (const state of states) {
        // The original's own generator, from $022D to where it leaves.
        const original = boardWith('battaglia-navale-0200.hex');
        original.cpu.memory.set(state, SEED);
        const theirs = [];
        for (let n = 0; n < 200; n++) {
            original.cpu.PC = 0x022d;
            while (original.cpu.PC !== 0x0245) original.cpu.step();
            theirs.push(hex(original.cpu.memory.slice(SEED, SEED + 6)));
        }
        const amico = amicoBoard('battleship.amico');
        amico.cpu.memory.set(state, SEED);
        amico.cpu.PC = 0x0200;
        const ours = [];
        while (ours.length < 200) {
            if (amico.cpu.PC === SCAN) ours.push(hex(amico.cpu.memory.slice(SEED, SEED + 6)));
            amico.cpu.step();
        }
        assert.deepEqual(ours, theirs, hex(state));
    }
});

/** AD 0200 and RUN, the RUN held for `hold` cycles and let go. */
function startHoldingRun(m, hold) {
    tick(m);
    for (const key of ['ArrowUp', '0', '2', '0', '0']) press(m, key);
    m.keyDown('Enter');
    tick(m, hold);
    m.keyUp('Enter');
}

test('the battleship hides its ship at the first key after RUN, in a line of three inside the sea, and where depends on when', () => {
    const ships = new Set();
    const ways = new Set();
    for (let wait = 1; wait <= 60; wait++) {
        const m = amicoBoard('battleship.amico');
        m.cpu.memory.fill(0x77, SHIP, SHIP + 3);
        startHoldingRun(m, 350000);
        assert.equal(shown(m), '002000');
        assert.equal(hex(m.cpu.memory.slice(SHIP, SHIP + 3)), '777777', 'none while RUN is held');
        for (let scans = 0; scans < wait;) {
            if (m.cpu.PC === SCAN) scans++;
            m.cpu.step();
        }
        press(m, '0');
        const ship = [...m.cpu.memory.slice(SHIP, SHIP + 3)];
        for (const square of ship) {
            assert.ok((square >> 4) >= 1 && (square >> 4) <= 8 && (square & 15) >= 1 && (square & 15) <= 8, hex(ship));
        }
        const number = (b) => (b >> 4) * 10 + (b & 15);
        const step = number(ship[0]) - number(ship[1]);
        assert.ok([1, 10, 11, 9].includes(step), hex(ship));
        assert.equal(number(ship[1]) - number(ship[2]), step, hex(ship));
        ships.add(hex(ship));
        ways.add(step);
    }
    assert.ok(ships.size >= 20, `${ships.size} ships in 60 games`);
    assert.deepEqual([...ways].sort((a, b) => a - b), [1, 9, 10, 11], 'all four ways');
});

test('the battleship may lie along every edge of the sea, each way', () => {
    const number = (b) => (b >> 4) * 10 + (b & 15);
    const bcd = (n) => Math.floor(n / 10) * 16 + (n % 10);
    // Each the ship that the next number lays: its highest square, and the
    // bits of the number before it that give the way.
    const edges = [
        [[0x13, 0x12, 0x11], 0], [[0x88, 0x87, 0x86], 0],
        [[0x31, 0x21, 0x11], 2], [[0x88, 0x78, 0x68], 2],
        [[0x33, 0x22, 0x11], 4], [[0x88, 0x77, 0x66], 4],
        [[0x36, 0x27, 0x18], 6], [[0x81, 0x72, 0x63], 6]
    ];
    for (const [ship, way] of edges) {
        const m = amicoBoard('battleship.amico');
        runFrom(m, '0200');
        m.keyUp('Enter');
        tick(m);
        while (m.cpu.PC !== SCAN) m.cpu.step();
        // The next number is the second, the fifth and the sixth before it,
        // and one: way + 0 + (ship[0] - 1 - way) + 1. The way is read from
        // the number before it, which is then the second.
        m.cpu.memory.set([0, bcd(way), 0, 0, 0, bcd(number(ship[0]) - 1 - way)], SEED);
        press(m, '0');
        assert.equal(hex(m.cpu.memory.slice(SHIP, SHIP + 3)), hex(ship));
    }
});

test('the battleship takes the key that hides its ship, however short, and any key hides it', () => {
    // Held for 4.5 ms, a little less than a showing of the displays.
    const others = ['0', '9', 'a', 'e', 'r', 'ArrowUp', 'ArrowDown', '+', 'Enter'].map((key) => [key, '002000']);
    for (const [key, after] of [['3', '302000'], ['f', '001900'], ...others]) {
        const m = amicoBoard('battleship.amico');
        runFrom(m, '0200');
        tick(m, 200000);
        while (m.cpu.PC !== SCAN) m.cpu.step();
        press(m, key, 4500);
        assert.notEqual(hex(m.cpu.memory.slice(SHIP, SHIP + 3)), '000000', key + ' hides the ship');
        assert.equal(shown(m), after, key);
    }
});

test('the battleship shows the game again after HLT and RUN, in play and at the end', () => {
    const m = amicoBattle([0x46, 0x45, 0x44]);
    for (const key of [...shots(0x11), '4', '5']) press(m, key);
    assert.equal(shown(m), '451900');
    press(m, 'h');
    assert.notEqual(shown(m), '451900', 'HLT shows the monitor');
    press(m, 'Enter');
    assert.equal(shown(m), '451900');
    for (const key of ['f', ...shots(0x46, 0x44)]) press(m, key);
    assert.equal(shown(m), 'DEAD04');
    press(m, 'h');
    assert.notEqual(shown(m), 'DEAD04', 'HLT shows the monitor');
    press(m, 'Enter');
    assert.equal(shown(m), 'DEAD04');
});

test('the battleship keeps its displays lit while a key is held, where the original\'s go dark', () => {
    const original = originalBattle([0x46, 0x45, 0x44]);
    const amico = amicoBattle([0x46, 0x45, 0x44]);
    for (const m of [original, amico]) {
        m.keyDown('3');
        tick(m, 300000);
    }
    assert.equal(shown(original), '      ');
    assert.equal(shown(amico), '302000');
});

test('the battleship plays again after RES and AD 0200 RUN, a new ship to sink', () => {
    const m = amicoBattle([0x46, 0x45, 0x44]);
    for (const key of shots(0x46, 0x45, 0x44)) press(m, key);
    assert.equal(shown(m), 'DEAD03');
    press(m, 'Escape');
    runFrom(m, '0200');
    tick(m, 200000);
    assert.equal(shown(m), '002000');
    press(m, '0');
    // The new ship as the program laid it, nothing of the last game's kept.
    const ship = [...m.cpu.memory.slice(SHIP, SHIP + 3)];
    for (const key of shots(...ship)) press(m, key);
    assert.equal(shown(m), 'DEAD03', hex(ship));
});

// ---- Filetto -------------------------------------------------------------

const OURS = 0x0f;
const THEIRS = 0x10;
const DONE = 0x40;
const LINES = [[3, 6, 9], [2, 5, 8], [1, 4, 7], [1, 2, 3], [4, 5, 6], [7, 9, 8], [3, 7, 5], [1, 9, 5]];
const MS = 1000;

/** Filetto in Amico on a board, and where the compiler put its variables. */
function ticTacToe() {
    const { origin, binary, rows } = compile(fs.readFileSync(path.join(EXAMPLES, 'tictactoe.amico'), 'utf8'));
    const m = failOnHalt(bootedMachine());
    m.loadProgram(binary, origin);
    const at = Object.fromEntries(rows.filter((row) => row.kind === 'variable').map((row) => [row.name.slice(4), row.address]));
    // Where a pass over the lines begins, to put a position in between two.
    const line = fs.readFileSync(path.join(EXAMPLES, 'tictactoe.amico'), 'utf8').split('\n').findIndex((text) => text.trim() === 'frame = frame + 1') + 1;
    const pass = rows.find((row) => row.kind === 'code' && row.line === line).address;
    return { m, at, pass };
}

const squares = (m) => [...m.cpu.memory.slice(0, 10)];
const count = (m, mark) => squares(m).slice(1).filter((value) => (value & ~DONE) === mark).length;

test('Filetto in Amico opens a game at RUN, answers our key when it comes up, and takes no other key in play', () => {
    const { m, at } = ticTacToe();
    tick(m);
    for (const key of ['ArrowUp', '0', '2', '0', '0']) press(m, key);
    // RUN is still down: the board waits for it to come up, and opens.
    m.keyDown('Enter');
    tick(m, 600 * MS);
    assert.equal(count(m, THEIRS) + count(m, OURS), 0);
    assert.equal(m.cpu.memory[at.iq], 12, 'it starts at C');
    m.keyUp('Enter');
    tick(m, 100 * MS);
    assert.equal(count(m, THEIRS), 1);
    // A key held a second and a half: our mark, and the board waits.
    const free = () => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((s) => squares(m)[s] === 0);
    const [first] = free();
    m.keyDown(String(first));
    tick(m, 1500 * MS);
    assert.equal(squares(m)[first], OURS);
    assert.equal(count(m, THEIRS), 1, 'it waits for the key');
    m.keyUp(String(first));
    tick(m, 100 * MS);
    assert.equal(count(m, THEIRS), 2, 'and answers once');
    const position = squares(m).join();
    const theirs = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((s) => squares(m)[s] === THEIRS);
    for (const key of [String(first), String(theirs), '0', 'a', 'f', 'ArrowUp', 'ArrowDown', 'r', 'Enter', '+']) press(m, key, 300 * MS);
    assert.equal(squares(m).join(), position, 'a taken square and the other keys do nothing');
    // HLT, and RUN takes the game up again.
    const before = squares(m).join();
    const iq = m.cpu.memory[at.iq];
    press(m, 'h');
    assert.match(shown(m), /^[0-9A-F]{6}$/, 'the monitor shows where the program stopped');
    press(m, 'Enter');
    tick(m, 100 * MS);
    assert.equal(squares(m).join(), before);
    assert.equal(m.cpu.memory[at.iq], iq);
    // A second finger while the first is down chooses nothing, and the
    // game goes on after HLT.
    const [one, two] = free();
    m.keyDown(String(one));
    tick(m, 300 * MS);
    m.keyDown(String(two));
    tick(m, 300 * MS);
    m.keyUp(String(one));
    tick(m, 300 * MS);
    assert.equal(squares(m)[two], 0);
    assert.equal(count(m, THEIRS), 2, 'the board waits for both keys');
    m.keyUp(String(two));
    tick(m, 100 * MS);
    assert.equal(count(m, THEIRS), 3);
});

/** Every position of a game with the board to move, whoever opened. */
function positionsToMove() {
    const found = new Map();
    const over = (c) => LINES.some((l) => c[l[0]] && l.every((s) => c[s] === c[l[0]])) || c.slice(1).every((v) => v);
    const walk = (c, turn) => {
        if (over(c)) return;
        if (turn === THEIRS) found.set(c.join(), c.slice());
        for (let s = 1; s <= 9; s++) if (!c[s]) { c[s] = turn; walk(c, turn ^ 0x1f); c[s] = 0; }
    };
    walk(Array(10).fill(0), OURS);
    walk(Array(10).fill(0), THEIRS);
    return [...found.values()];
}

/** A board stopped between two passes, to put positions to. */
function bench() {
    const { m, at, pass } = ticTacToe();
    // Whatever the displays' bytes held: a game clears them.
    m.cpu.memory.fill(0x7f, 0x8f, 0x95);
    m.cpu.PC = 0x0200;
    tick(m, 50 * MS);
    const toPass = () => { while (m.cpu.PC !== pass) m.cpu.step(); };
    // A position, given two passes with nobody to move, then the turn;
    // `frame`, if given, is the count of passes the random numbers are.
    const put = (c, turn, iq, frame) => {
        toPass();
        if (frame !== undefined) m.cpu.memory[at.frame] = frame;
        m.cpu.memory[at.turn] = OURS;
        m.cpu.memory[at.winner] = 8;
        m.cpu.memory[at.iq] = iq;
        m.cpu.memory.set(c.slice(1), 1);
        tick(m, 25 * MS);
        m.cpu.memory[at.turn] = turn;
        tick(m, 25 * MS);
    };
    return { m, at, put };
}

test('Filetto in Amico takes every win and stops every line of ours, in every position of the game', () => {
    const { m, at, put } = bench();
    const holes = (c, mark) => LINES.filter((l) => l.filter((s) => c[s] === mark).length === 2 && l.some((s) => !c[s])).map((l) => l.find((s) => !c[s]));
    let wins = 0, blocks = 0, edges = 0;
    const positions = positionsToMove();
    assert.equal(positions.length, 4520);
    for (const [n, c] of positions.entries()) {
        // Half of them at IQ 0, where every move that is neither a win nor
        // a block is a weak one: an edge, if one is free.
        const iq = n % 2 ? 0 : 12;
        put(c, THEIRS, iq);
        const after = squares(m);
        // A line it makes is marked in the pass after.
        const moved = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((s) => (after[s] & ~DONE) !== c[s]);
        assert.equal(moved.length, 1, c.join());
        assert.equal(c[moved[0]], 0);
        assert.equal(after[moved[0]] & ~DONE, THEIRS);
        const win = holes(c, THEIRS);
        const block = holes(c, OURS);
        // Our turn, unless the game is over.
        if (!win.length) assert.equal(m.cpu.memory[at.turn], OURS, c.join());
        if (win.length) { wins++; assert.ok(win.includes(moved[0]), 'a win missed: ' + c.join()); }
        else if (block.length) { blocks++; assert.ok(block.includes(moved[0]), 'a line not stopped: ' + c.join()); }
        else if (iq === 0 && [2, 4, 6, 8].some((s) => !c[s])) { edges++; assert.equal(moved[0] % 2, 0, 'not an edge: ' + c.join()); }
    }
    assert.ok(wins > 2000 && blocks > 1000 && edges > 100, `${wins} wins, ${blocks} blocks, ${edges} edges`);
});

test('Filetto in Amico marks a line of three once, moves its IQ once and within 0 to F, and marks a full board', () => {
    const { m, at, put } = bench();
    for (const [line, mark, iq, then] of [[[1, 5, 9], OURS, 7, 8], [[3, 6, 9], THEIRS, 7, 6], [[7, 8, 9], OURS, 15, 15], [[1, 4, 7], THEIRS, 0, 0]]) {
        const c = Array(10).fill(0);
        for (const s of line) c[s] = mark;
        const other = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((s) => !line.includes(s)).slice(0, 2);
        for (const s of other) c[s] = mark ^ 0x1f;
        put(c, OURS, iq);
        tick(m, 3000 * MS);
        const after = squares(m);
        for (let s = 1; s <= 9; s++) assert.equal(after[s], line.includes(s) ? mark | DONE : c[s], `${line} square ${s}`);
        assert.equal(m.cpu.memory[at.iq], then, `${line} IQ`);
    }
    // Full, and no line: every square marked, the IQ as it was.
    const c = [0, OURS, THEIRS, OURS, OURS, THEIRS, THEIRS, THEIRS, OURS, OURS];
    put(c, THEIRS, 9);
    tick(m, 1000 * MS);
    assert.deepEqual(squares(m).slice(1), c.slice(1).map((v) => v | DONE));
    assert.equal(m.cpu.memory[at.iq], 9);
    // REG: ODDS and the IQ, which a hex key sets; DA, the board again; RUN,
    // a game the board opens.
    press(m, 'r');
    assert.equal(shown(m), '0DD509');
    press(m, 'f');
    assert.equal(shown(m), '0DD50F');
    press(m, '3');
    assert.equal(shown(m), '0DD503');
    press(m, 'ArrowUp');
    assert.equal(shown(m), '0DD503', 'AD, $10, is no IQ');
    press(m, 'h');
    assert.notEqual(shown(m).slice(0, 4), '0DD5', 'HLT shows the monitor');
    press(m, 'Enter');
    tick(m, 100 * MS);
    assert.equal(shown(m), '0DD503', 'and RUN ODDS again');
    press(m, 'ArrowDown');
    assert.equal(m.cpu.memory[at.iq], 3);
    assert.deepEqual(squares(m).slice(1), c.slice(1).map((v) => v | DONE));
    press(m, 'Enter');
    tick(m, 100 * MS);
    assert.equal(count(m, THEIRS), 1);
    assert.equal(count(m, OURS), 0);
    assert.equal(m.cpu.memory[at.iq], 3, 'a new game keeps the IQ');
    // Two lines at once, as the last move can make: the IQ moves once, and
    // the first line in the table's order blinks.
    for (const [ours, theirs, then, line] of [[[2, 4, 6, 8], [1, 3, 5, 7, 9], 6, [3, 5, 7]], [[1, 2, 3, 4, 7], [5, 6, 8, 9], 8, [1, 4, 7]]]) {
        const both = Array(10).fill(0);
        for (const s of ours) both[s] = OURS;
        for (const s of theirs) both[s] = THEIRS;
        put(both, THEIRS, 7);
        tick(m, 1000 * MS);
        assert.equal(m.cpu.memory[at.iq], then, `${ours} against ${theirs}`);
        assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((s) => squares(m)[s] & DONE), line);
    }
});

test('Filetto in Amico opens with a corner or the centre, meets our first mark with the centre, and else plays an edge as often as its IQ says', () => {
    const { m, put } = bench();
    const theirs = (c) => [1, 2, 3, 4, 5, 6, 7, 8, 9].find((s) => !c[s] && (squares(m)[s] & ~DONE) === THEIRS);
    // At IQ C an edge one time in four, when the clock's last digit is C to F.
    const openings = new Map();
    for (let frame = 0; frame < 64; frame++) {
        put(Array(10).fill(0), THEIRS, 12, frame);
        const square = theirs(Array(10).fill(0));
        openings.set(square, (openings.get(square) || 0) + 1);
    }
    assert.deepEqual([...openings.keys()].sort(), [1, 3, 5, 7, 8], JSON.stringify([...openings]));
    assert.equal(openings.get(8), 16);
    for (const first of [1, 2, 3, 4, 6, 7, 8, 9]) {
        const c = Array(10).fill(0);
        c[first] = OURS;
        const answers = new Set();
        for (let frame = 0; frame < 32; frame++) {
            put(c, THEIRS, 12, frame);
            answers.add(theirs(c));
        }
        assert.ok(answers.has(5) && [...answers].every((s) => s === 5 || s % 2 === 0), `${first}: ${[...answers]}`);
    }
});

test('Filetto\'s blinking shows on the page, the Amico version\'s and the original\'s', () => {
    // The page shows what was lit in the last sixtieth of a second (#62).
    // The original darkens the board's marks for some 58 ms at a time, so
    // they are seen dark for that less a frame, 41 or 42 ms looked at every
    // millisecond; the emulator once showed a display for a tenth of a
    // second after it was last lit, and they were never seen dark. The
    // bounds hold the window to a frame: one of 0.8 of a frame gives 45 or
    // 46 ms, and one of 1.2 gives 38 or 39. The Amico version, written
    // when they were never seen dark, blinks more slowly.
    // The first, fifth and sixth displays are no part of the board and
    // stay dark.
    let others = 0;
    const darkest = (m, display, bar) => {
        let dark = 0, most = 0;
        for (let t = 0; t < 2000; t++) {
            tick(m, MS);
            const lit = m.getDisplay();
            dark = lit[display] & bar ? 0 : dark + 1;
            most = Math.max(most, dark);
            others |= lit[0] | lit[4] | lit[5];
        }
        return most;
    };
    const { m, put } = bench();
    // Each column a display, each row a bar.
    put([0, OURS, 0, 0, 0, 0, OURS, 0, OURS, 0], OURS, 12);
    tick(m, 200 * MS);
    assert.deepEqual(m.getDisplay(), [0, 0x08, 0x01, 0x40, 0, 0]);
    // Ours on 1, the board's on 9: the second and fourth displays.
    put([0, OURS, 0, 0, 0, 0, 0, 0, 0, THEIRS], OURS, 12);
    assert.equal(darkest(m, 1, 0x08), 0, 'ours steady');
    assert.ok(darkest(m, 3, 0x01) > 50, 'the board\'s blinking');
    // A line of ours blinks slowly.
    put([0, OURS, THEIRS, 0, OURS, THEIRS, 0, OURS, 0, 0], OURS, 12);
    assert.ok(darkest(m, 1, 0x08) > 300, 'a line of three');
    assert.equal(others, 0, 'the displays that are no part of the board');
    const original = boardWith('filetto-0100.hex', { 0x03fc: 0x0a, 0x03fd: 0xb0, 0x03fe: 0xf3, 0x03ff: 0x60 });
    runFrom(original, '0100');
    tick(original, 4000 * MS);
    const shownAt = original.getDisplay().findIndex((p) => p);
    assert.ok(shownAt > 0, 'the original\'s first mark');
    const dark = darkest(original, shownAt, original.getDisplay()[shownAt]);
    assert.ok(dark >= 40 && dark <= 44, 'the original\'s mark seen dark for ' + dark + ' ms at most');
});

// ---- Asteroids -----------------------------------------------------------

const { plan, fly: pilotFly, columnOf } = require('./helpers/asteroids');

const KEY_READ = 0xff57;

/**
 * A flight, started at $0200, noted at each read of the keys: the field's
 * row, the ship, its blink, the count to the next row and the score, which
 * is at `scoreAt`, lowest byte first, and the six digits as they are lit.
 * `choose(read, machine)` names a key to hold
 * until the next read, or nothing. Ends at `reads` reads, or after
 * `cycles`: once hit, neither program reads the keys again.
 */
function flight(m, scoreAt, reads, choose, cycles = 200e6) {
    const seen = [];
    let held = null;
    const start = m.cpu.cycles;
    m.cpu.PC = 0x0200;
    while (seen.length < reads && m.cpu.cycles - start < cycles) {
        if (m.cpu.PC === KEY_READ) {
            const mem = m.cpu.memory;
            seen.push(hex([mem[0xe2], mem[0xe7], mem[0xe8], mem[0xe9], mem[scoreAt + 2], mem[scoreAt + 1], mem[scoreAt]]) +
                ' ' + hex(m.getDisplay()));
            if (held) m.keyUp(held);
            held = choose ? choose(seen.length, m) : null;
            if (held) m.keyDown(held);
        }
        m.cpu.step();
    }
    if (held) m.keyUp(held);
    return seen;
}

/** The score of the Amico version, at $EC-$EE, as a number. */
function amicoScore(m) {
    const bcd = (at) => (m.cpu.memory[at] >> 4) * 10 + (m.cpu.memory[at] & 15);
    return bcd(0xee) * 10000 + bcd(0xed) * 100 + bcd(0xec);
}

/** The field of the Amico version, as the original's bytes at $02D5. */
function amicoField(count) {
    const original = boardWith('asteroidi-0200.hex').cpu.memory;
    const rows = [];
    for (let k = 0; rows.length < count; k = (k + 1) % 48) rows.push(original[0x02d5 + k]);
    return rows;
}

/** A pilot along `columns`, for either program. */
const pilot = (columns, score) => ({
    columns,
    atKeyRead: (m) => m.cpu.PC === KEY_READ,
    afterKeyRead: (m) => m.cpu.PC < 0xfe00,     // back from the key routine
    state: (m) => ({ step: score(m), ship: columnOf(m.cpu.memory[0xe7]) })
});

test('Asteroids flies as the original, read for read, with no key and with keys', () => {
    for (const keys of [null, (n) => (n % 7 === 3 ? '0' : n % 11 === 5 ? '3' : n % 13 === 4 ? '7' : null)]) {
        const original = flight(boardWith('asteroidi-0200.hex'), 0xf9, 400, keys);
        const amico = flight(amicoBoard('asteroids.amico'), 0xec, 400, keys);
        assert.deepEqual(amico, original);
        assert.ok(original.length > 60 && original.length < 400, `${original.length} reads, then hit`);
    }
});

test('Asteroids takes the count to its first row from memory, as the original, and so flies a second flight as it', () => {
    // Neither program sets $E9. On a board just switched on it is 0 and the
    // first row comes after 256 showings; after a flight it is what that
    // flight left, and on a board's own memory it is anything.
    const keys = (n) => (n % 9 === 4 ? '3' : n % 17 === 8 ? '0' : null);
    for (const count of [0x01, 0x05, 0x30, 0x80, 0xff]) {
        const original = boardWith('asteroidi-0200.hex', { 0xe9: count });
        const amico = amicoBoard('asteroids.amico');
        amico.cpu.memory[0xe9] = count;
        assert.deepEqual(flight(amico, 0xec, 400, keys), flight(original, 0xf9, 400, keys), `$E9 at $${count.toString(16)}`);
    }
    // A flight, and AD 0200 RUN again: the second starts from the count
    // the first left, $30 here, its first row 1.66 seconds in, not nine.
    const original = boardWith('asteroidi-0200.hex');
    const amico = amicoBoard('asteroids.amico');
    for (const flown of [1, 2]) {
        const o = flight(original, 0xf9, 400, null);
        const a = flight(amico, 0xec, 400, null);
        assert.deepEqual(a, o, `flight ${flown}`);
        assert.equal(o.length, flown === 1 ? 70 : 28, `flight ${flown}: reads before the hit`);
    }
});

test('Asteroids shows the original\'s field, row for row, flown along the best path through it', () => {
    // The 43 rows both read alike, from $02D5 to $02FF, with the six digits
    // as lit at each read of the keys: the field's three rows on each, and
    // the ship.
    const rows = amicoField(43);
    const { columns } = plan(rows, 2);
    const step = (m) => (m.cpu.memory[0xe2] - 0xd5) & 0xff;
    const choose = (n, m) => {
        const want = columns[Math.min(step(m), 42)];
        const ship = columnOf(m.cpu.memory[0xe7]);
        return want > ship ? '0' : want < ship ? '3' : null;
    };
    const reads = (m, scoreAt) => {
        const seen = flight(m, scoreAt, 600, choose);
        return seen.slice(0, seen.findIndex((state) => state.startsWith('00')));
    };
    const original = reads(boardWith('asteroidi-0200.hex'), 0xf9);
    const amico = reads(amicoBoard('asteroids.amico'), 0xec);
    assert.ok(original.length > 400, `${original.length} reads`);
    assert.deepEqual(amico, original);
});

test('Asteroids keeps the original\'s time, to a thousandth', () => {
    const time = (m, scoreAt) => {
        const at = [];
        m.cpu.PC = 0x0200;
        let row = null;
        // The rows as they come down, after the program's own first $D5.
        while (at.length < 5) {
            if (m.cpu.memory[0xe2] !== row) { row = m.cpu.memory[0xe2]; at.push(m.cpu.cycles); }
            m.cpu.step();
        }
        return at.slice(1);
    };
    const original = time(boardWith('asteroidi-0200.hex'));
    const amico = time(amicoBoard('asteroids.amico'));
    // The first row after 256 showings, then 48 to a row: 1.66 seconds.
    for (const n of [1, 2, 3]) {
        const ratio = (amico[n] - amico[0]) / (original[n] - original[0]);
        assert.ok(Math.abs(ratio - 1) < 0.001, `row ${n}: ${ratio}`);
    }
});

test('Asteroids keeps the original\'s time row by row through the field, and is hit at the same moment', () => {
    // Both flown along plan()'s path through the 43 rows they share, where
    // the field is dense, the cycle each row comes down at.
    const columns = plan(amicoField(43), 2).columns;
    const rows = (m) => {
        const at = [];
        let row = null;
        m.cpu.PC = 0x0200;
        pilotFly(m, {
            ...pilot(columns, (b) => (b.cpu.memory[0xe2] - 0xd5) & 0xff),
            over: (b) => {
                if (b.cpu.memory[0xe2] !== row) { row = b.cpu.memory[0xe2]; at.push(b.cpu.cycles); }
                return at.length > 43;
            },
            cycles: 100e6
        });
        return at.slice(1);
    };
    const original = rows(boardWith('asteroidi-0200.hex'));
    const amico = rows(amicoBoard('asteroids.amico'));
    assert.equal(original.length, 43);
    for (let n = 1; n < 43; n++) {
        const ratio = (amico[n] - amico[n - 1]) / (original[n] - original[n - 1]);
        assert.ok(Math.abs(ratio - 1) < 0.002, `row ${n}: ${ratio}`);
    }
    const whole = (amico[42] - amico[0]) / (original[42] - original[0]);
    assert.ok(Math.abs(whole - 1) < 0.001, `rows 1 to 42: ${whole}`);

    // Left alone, the ship is hit by the fourth row: the original goes to
    // its showing of the score at $02C8, the Amico version gives the score
    // to the display's fields. A hit noticed a showing late is 1% late.
    const hit = (m, over) => {
        m.cpu.PC = 0x0200;
        while (!over(m) && m.cpu.cycles < 30e6) m.cpu.step();
        return m.cpu.cycles;
    };
    const ratio = hit(amicoBoard('asteroids.amico'), (m) => m.cpu.memory[0xf9] === 3) /
        hit(boardWith('asteroidi-0200.hex'), (m) => m.cpu.PC === 0x02c8);
    assert.ok(Math.abs(ratio - 1) < 0.002, `${ratio}`);
});

test('Asteroids has the original\'s whole field, and carries its score as the original does', () => {
    // The 51 bytes at $02D5-$0307, all of them, in the compiled program;
    // the flights compare only the 43 rows the original reads.
    const original = boardWith('asteroidi-0200.hex').cpu.memory.slice(0x02d5, 0x0308);
    const { binary } = compile(fs.readFileSync(path.join(EXAMPLES, 'asteroids.amico'), 'utf8'));
    assert.ok(Buffer.from(binary).indexOf(Buffer.from(original)) >= 0, 'the field is in the program as in the original');

    // A score put in at the first read of the keys, both programs having
    // cleared theirs at the start, and three rows: the carries.
    for (const [low, mid, high, shows] of [[0x99, 0x99, 0x00, '010002'], [0x99, 0x00, 0x00, '000102'], [0x98, 0x99, 0x99, '000001']]) {
        const put = (at) => (read, m) => {
            if (read === 1) m.cpu.memory.set([low, mid, high], at);
            return null;
        };
        const o = boardWith('asteroidi-0200.hex');
        const a = amicoBoard('asteroids.amico');
        assert.deepEqual(flight(a, 0xec, 200, put(0xec)), flight(o, 0xf9, 200, put(0xf9)), `from ${high.toString(16)}${mid.toString(16)}${low.toString(16)}`);
        tick(a, 200000);
        tick(o, 200000);
        assert.equal(shown(a), shows);
        assert.equal(shown(o), shows);
    }
});

test('Asteroids flies as the original until the original runs into its own code, and the field then comes round', () => {
    // plan()'s path through the original, which is hit at 48, flown by both:
    // the two agree for the 43 rows of the field the original reads, the
    // Amico version flies on through its field again, and goes past 48.
    const original = boardWith('asteroidi-0200.hex');
    const rowsOriginal = [];
    for (let low = 0xd5; rowsOriginal.length < 100; low = (low + 1) & 0xff) {
        if (low === 0x30) low = 0;
        rowsOriginal.push(original.cpu.memory[0x0200 + low]);
    }
    const rowsAmico = amicoField(200);
    assert.deepEqual(rowsAmico.slice(0, 43), rowsOriginal.slice(0, 43));
    assert.equal(plan(rowsOriginal, 2).reached, 48);
    const best = plan(rowsAmico, 2);
    assert.equal(best.reached, 200, 'a pilot can fly the field round and round');

    const m = amicoBoard('asteroids.amico');
    m.cpu.PC = 0x0200;
    pilotFly(m, { ...pilot(best.columns, amicoScore), over: (b) => amicoScore(b) >= 100, cycles: 250e6 });
    assert.equal(amicoScore(m), 100, 'past 48, and on to 100');
    // Left alone from there, it is hit, and the score is shown.
    for (let t = 0; t < 600 && m.cpu.PC >= 0x0200 && m.cpu.PC < 0x0400; t++) tick(m, 100000);
    tick(m, 200000);
    const score = shown(m);
    assert.match(score, /^0001\d\d$/);
    assert.equal(Number(score), amicoScore(m));
});

test('Asteroids moves its ship with 0 and 3 only, and stops it at either end', () => {
    const m = amicoBoard('asteroids.amico');
    const seen = flight(m, 0xec, 30, (n) => (n <= 4 ? '0' : n <= 12 ? '3' : n <= 16 ? 'a' : null));
    const ships = seen.map((state) => state.slice(2, 4));
    // A key held at a read moves it a digit by the next: from $04 left to
    // $20, and there it stays; then right to $01, and there it stays; A
    // does nothing.
    assert.deepEqual(ships.slice(0, 18), ['04', '08', '10', '20', '20', '10', '08', '04', '02', '01', '01', '01', '01', '01', '01', '01', '01', '01']);
});

test('Asteroids keeps its score through HLT and RUN, where the original\'s is the monitor\'s address', () => {
    const fieldAt = (m, rows) => {
        // Fly by the best path until `rows` rows have come down.
        const best = plan(amicoField(60), 2);
        pilotFly(m, { ...pilot(best.columns, (b) => b.cpu.memory[0xe2] - 0xd5 & 0xff), over: (b) => ((b.cpu.memory[0xe2] - 0xd5) & 0xff) >= rows, cycles: 60e6 });
    };
    const m = amicoBoard('asteroids.amico');
    m.cpu.PC = 0x0200;
    while (m.cpu.memory[0xe2] !== 0xd5) m.cpu.step();
    fieldAt(m, 5);
    assert.equal(amicoScore(m), 5);
    press(m, 'h');
    assert.match(shown(m), /^0[23]/, 'HLT shows the monitor the address');
    press(m, 'Enter');
    fieldAt(m, 7);
    assert.equal(amicoScore(m), 7, 'the score goes on from where it was');

    const o = boardWith('asteroidi-0200.hex');
    o.cpu.PC = 0x0200;
    while (o.cpu.memory[0xe2] !== 0xd5) o.cpu.step();
    const bestO = plan(amicoField(60), 2);
    pilotFly(o, { ...pilot(bestO.columns, (b) => b.cpu.memory[0xe2] - 0xd5 & 0xff), over: (b) => ((b.cpu.memory[0xe2] - 0xd5) & 0xff) >= 5, cycles: 60e6 });
    assert.equal(o.cpu.memory[0xf9], 0x05);
    press(o, 'h');
    press(o, 'Enter');
    assert.notEqual(o.cpu.memory[0xf9], 0x05, 'the original\'s score is now part of an address');
});

// ---- Slot machine --------------------------------------------------------

/**
 * A game of the Slot machine, noted at each showing of the displays: the
 * ten bytes at $00-$09, which both programs keep alike; the six digits
 * as that showing lit them, `getDisplay()` asked for the cycles since the
 * last; and the last pattern each digit was given, `amico.display`. A
 * frame's worth would take in four or five showings while the reels turn,
 * at moments that differ by the two programs' pace (#62). What a showing
 * lit does not see the order of the writes, since a pattern on a digit for
 * a few cycles is too short to see: a program that wrote each pattern
 * before it chose the digit, where the original chooses the digit first,
 * would light the same. The last patterns given keep that order. The
 * original tests
 * the keys at $FF2D once a showing and the Amico version reads them at
 * $FF57. `choose(showing)` names a key to hold until the next showing, or
 * nothing; `poke(showing, memory)` may change memory there, before the
 * program goes on. `until(showings, memory)` may end it sooner.
 */
function slotGame(m, keyAt, showings, choose, poke, until) {
    const seen = [];
    let held = null;
    let last;
    m.cpu.PC = 0x0200;
    // A showing is some 3,700 cycles; a program that stops showing the
    // displays is stopped too, at ten times that for each one asked for.
    const end = m.cpu.cycles + showings * 37000;
    while (seen.length < showings && m.cpu.cycles < end) {
        if (m.cpu.PC === keyAt) {
            if (until && until(seen.length, m.cpu.memory)) break;
            if (poke) poke(seen.length + 1, m.cpu.memory);
            seen.push(hex(m.cpu.memory.slice(0, 10)) + ' ' + hex(m.getDisplay(last === undefined ? undefined : m.cpu.cycles - last)) +
                ' ' + hex(m.display));
            last = m.cpu.cycles;
            if (held) m.keyUp(held);
            held = choose ? choose(seen.length) : null;
            if (held) m.keyDown(held);
        }
        m.cpu.step();
    }
    return seen;
}

const ORIGINAL_SLOT = 0xff2d;
const AMICO_SLOT = 0xff57;

/**
 * Both programs, a key at showing 40, the reels made to stop on `stops`,
 * 0 to 3 each from the left, by the number at $09 there: the play doubles
 * it, and each reel takes two bits.
 */
function slotBoth(stops, showings, tokens = 0x25, { held = 43, pay } = {}) {
    const [left, middle, right] = stops;
    // The key goes down at showing 40 and comes up at `held`.
    const choose = (n) => (n >= 40 && n < held ? '1' : null);
    const poke = (n, mem) => {
        if (n === 2) {
            // The tokens, and their digits drawn as the program draws them.
            mem[0x05] = tokens;
            mem[0x00] = mem[0xffea + (tokens & 15)];
            mem[0x01] = mem[0xffea + (tokens >> 4)];
            // What a win pays, left as a real board's memory might hold it.
            if (pay !== undefined) mem[0x07] = pay;
        }
        if (n === 40) mem[0x09] = left | (middle << 2) | (right << 4);
    };
    return {
        original: slotGame(boardWith('slot-machine-0200.hex'), ORIGINAL_SLOT, showings, choose, poke),
        amico: slotGame(amicoBoard('slot.amico'), AMICO_SLOT, showings, choose, poke)
    };
}

const firstDifference = (a, b) => {
    const n = a.findIndex((state, i) => state !== b[i]);
    return n < 0 ? '' : `showing ${n + 1}: ${a[n]} against ${b[n]}`;
};

test('the Slot machine plays as the original, showing for showing, through every kind of win and a loss', () => {
    // Each reel turns for 256 showings, and each token paid takes 128.
    // A win of n tokens is paid over (n + 1) x 128 showings after the reels'
    // 768; each game here is long enough for the play to be over.
    for (const [stops, showings, tokens] of [[[0, 0, 0], 2900, '39'], [[1, 1, 1], 1900, '31'], [[2, 2, 2], 1700, '29'], [[3, 3, 3], 1600, '28'], [[3, 0, 1], 1250, '26'], [[1, 2, 3], 900, '24']]) {
        const { original, amico } = slotBoth(stops, showings);
        assert.equal(firstDifference(original, amico), '', `stops ${stops}`);
        const last = amico[showings - 1];
        assert.equal(last.slice(4, 10), stops.map((n) => (0x40 | (n << 1)).toString(16)).reverse().join(''));
        assert.equal(last.slice(10, 12), tokens, `stops ${stops}`);
        assert.equal(last.slice(12, 18), '000000', 'no reel turning, nothing left to pay');
    }
});

test('the Slot machine plays as the original with the key held through a play, and from tokens whose bit 3 a play changes', () => {
    // A key held through the reels and the payment: the game waits for it
    // to come up before it counts again, through a loss and through a win.
    for (const [stops, showings, held, tokens] of [[[1, 2, 3], 1500, 1300, 0x25], [[3, 0, 1], 1900, 1500, 0x25]]) {
        const { original, amico } = slotBoth(stops, showings, tokens, { held });
        assert.equal(firstDifference(original, amico), '', `stops ${stops}, key held to showing ${held}`);
    }
    // The bit the play shifts into the number is bit 3 of the tokens after
    // it: from 30 or 10 tokens it is 1, where before the play it was 0.
    for (const tokens of [0x30, 0x10, 0x18, 0x08]) {
        const { original, amico } = slotBoth([0, 0, 0], 1200, tokens);
        assert.equal(firstDifference(original, amico), '', `from ${tokens.toString(16)} tokens`);
    }
});

test('the Slot machine leaves what a win pays at $07 alone when nothing is won, as the original', () => {
    // The original sets $07 only for a win; $5F here stands for whatever a
    // real board's memory or an earlier win left there.
    const { original, amico } = slotBoth([1, 2, 3], 1200, 0x25, { pay: 0x5f });
    assert.equal(firstDifference(original, amico), '');
    assert.equal(amico[1199].slice(14, 16), '5f');
});

test('the Slot machine pays what the original pays for each of the 64 stops of its reels', () => {
    const paid = {};
    for (let stop = 0; stop < 64; stop++) {
        const stops = [stop & 3, (stop >> 2) & 3, stop >> 4];
        const m = amicoBoard('slot.amico');
        // Until the reels have stopped and nothing is left to pay.
        slotGame(m, AMICO_SLOT, 3000, (n) => (n >= 40 && n < 43 ? '1' : null), (n, mem) => {
            if (n === 40) mem[0x09] = stops[0] | (stops[1] << 2) | (stops[2] << 4);
        }, (n, mem) => n > 820 && mem[0x06] === 0 && mem[0x08] === 0);
        assert.deepEqual([0x04, 0x03, 0x02].map((at) => m.cpu.memory[at]), stops.map((n) => 0x40 | (n << 1)));
        const won = Number(m.cpu.memory[0x05].toString(16)) - 24;
        paid[won] = (paid[won] || 0) + 1;
        const triple = stops[0] === stops[1] && stops[1] === stops[2];
        assert.equal(won, triple ? [15, 7, 5, 4][stops[0]] : stops[0] === 3 ? 2 : 0, `stops ${stops}`);
    }
    assert.deepEqual(paid, { 0: 45, 2: 15, 4: 1, 5: 1, 7: 1, 15: 1 });
});

test('the Slot machine stops at 99 tokens and gives no credit at none, as the original', () => {
    const top = slotBoth([0, 0, 0], 1600, 0x99);
    assert.equal(firstDifference(top.original, top.amico), '');
    assert.equal(top.amico[1599].slice(10, 12), '99');
    const broke = slotBoth([0, 1, 2], 1500, 0x01);
    assert.equal(firstDifference(broke.original, broke.amico), '');
    assert.equal(broke.amico[1499].slice(10, 12), '00');
    // A key then plays nothing.
    const m = amicoBoard('slot.amico');
    slotGame(m, AMICO_SLOT, 1200, (n) => (n >= 40 && n < 43) || (n >= 1100 && n < 1110) ? '1' : null, (n, mem) => {
        if (n === 2) {
            mem[0x05] = 0x01;
            mem[0x00] = mem[0xffeb];
            mem[0x01] = mem[0xffea];
        }
        if (n === 40) mem[0x09] = 0x24;
    });
    tick(m, 2e6);
    assert.equal(m.cpu.memory[0x05], 0);
    assert.equal(shown(m).slice(4), '00');
});

test('the Slot machine keeps the original\'s time, at every step of a play and any count of tokens, and shows its tokens on the right', () => {
    // The cycles at each showing, a play's key at showing 40, the tokens
    // put in at the first showing.
    const stamps = (m, keyAt, tokens) => {
        const at = [];
        m.cpu.PC = 0x0200;
        let held = false;
        while (at.length < 1400) {
            if (m.cpu.PC === keyAt) {
                if (at.length === 1) {
                    const mem = m.cpu.memory;
                    mem[0x05] = tokens;
                    mem[0x00] = mem[0xffea + (tokens & 15)];
                    mem[0x01] = mem[0xffea + (tokens >> 4)];
                    mem[0x09] = 0x3f;   // three of $46: a win of 4
                }
                at.push(m.cpu.cycles);
                if (at.length === 40) { m.keyDown('1'); held = true; } else if (held) { m.keyUp('1'); held = false; }
            }
            m.cpu.step();
        }
        return at;
    };
    const per = (at, from, to) => (at[to] - at[from]) / (to - from);
    for (const tokens of [0x05, 0x25, 0x99]) {
        const original = stamps(boardWith('slot-machine-0200.hex'), ORIGINAL_SLOT, tokens);
        const amico = stamps(amicoBoard('slot.amico'), AMICO_SLOT, tokens);
        // Waiting for the key, the reels turning, the tokens being paid.
        for (const [step, from, to] of [['waiting', 2, 39], ['turning', 50, 800], ['paying', 830, 1300]]) {
            const ratio = per(amico, from, to) / per(original, from, to);
            assert.ok(Math.abs(ratio - 1) < 0.005, `${tokens.toString(16)} tokens, ${step}: ${ratio}`);
        }
    }

    const m = amicoBoard('slot.amico');
    runFrom(m, '0200');
    tick(m, 200000);
    assert.equal(shown(m).slice(4), '25');
});

// ---- Two sevens ----------------------------------------------------------

const START = 0xff7e;

/**
 * A game of Duesette, noted at each call of the monitor's START, which both
 * programs call to show the six digits: the digits' bytes at $8F-$94, the
 * bytes $00, $01, $03, $04 and $05, and the four bytes past the digits that
 * the turning segments reach, $95-$98. `keys` are [from, to, key]: the key
 * is held from one showing to another. `poke` is put into memory first.
 */
function sevensGame(m, keys, showings, poke = {}) {
    for (const [at, value] of Object.entries(poke)) m.cpu.memory[Number(at)] = value;
    m.cpu.PC = 0x0200;
    const seen = [];
    const at = [];
    const end = m.cpu.cycles + showings * 40000;
    while (seen.length < showings && m.cpu.cycles < end) {
        if (m.cpu.PC === START) {
            const n = seen.length;
            for (const [from, to, key] of keys) {
                if (n === from) m.keyDown(key);
                if (n === to) m.keyUp(key);
            }
            const mem = m.cpu.memory;
            seen.push(hex(mem.slice(0x8f, 0x95)) + ' ' + hex([0x00, 0x01, 0x03, 0x04, 0x05].map((a) => mem[a])) + ' ' + hex(mem.slice(0x95, 0x99)));
            at.push(m.cpu.cycles);
        }
        m.cpu.step();
    }
    return { seen, at };
}

function sevensBoth(keys, showings, poke) {
    return {
        original: sevensGame(boardWith('duesette-0200.hex'), keys, showings, poke),
        amico: sevensGame(amicoBoard('sevens.amico'), keys, showings, poke)
    };
}

/** The fewest hex keys that take the right digit from `right` to the model. */
function keysToModel(right, model) {
    const goal = (x) => ((x << 1) & 0xff) === ((model << 1) & 0xff);
    const from = new Map([[right, null]]);
    const queue = [right];
    while (queue.length) {
        const x = queue.shift();
        for (let key = 0; key < 16; key++) {
            const y = ((x << 1) | key) & 0xff;
            if (from.has(y)) continue;
            from.set(y, [x, key]);
            if (goal(y)) {
                const keys = [];
                for (let z = y; from.get(z); z = from.get(z)[0]) keys.unshift(from.get(z)[1]);
                return keys;
            }
            queue.push(y);
        }
    }
    return null;
}

/** REG held from showing 250, then `digits`, each held 20 showings in 40. */
const sevensKeys = (digits, after = []) => [[250, 270, 'r'], ...digits.map((d, i) => [300 + i * 40, 320 + i * 40, d.toString(16)]), ...after];

test('Two sevens plays as the original, showing for showing: the turning, REG, moves over rounds, the win, the blinking and RUN', () => {
    // At showing 250, $04 is $FC; REG is read at the next tenth showing, and
    // the model is $04 as it is then.
    const { original: first } = sevensBoth(sevensKeys([]), 300);
    const model = parseInt(first.seen[299].slice(8, 10), 16);
    const right = parseInt(first.seen[299].slice(10, 12), 16);
    assert.equal(right, model ^ 0x55, 'the right digit is the model with every other bit turned over');
    const digits = keysToModel(right, model);
    assert.ok(digits.length > 4, 'more than one round of moves');
    const end = 300 + digits.length * 40;
    // RUN held long enough to be seen, then a second game begins.
    const keys = sevensKeys(digits, [[end + 600, end + 1100, 'Enter']]);
    const { original, amico } = sevensBoth(keys, end + 1500);
    assert.equal(firstDifference(original.seen, amico.seen), '');
    assert.ok(original.seen.some((s) => s.startsWith('7c7b377b')), 'bEnE');
    const last = amico.seen[end + 1499];
    assert.ok(!last.startsWith('7c7b377b') && last.slice(0, 12) !== amico.seen[end + 1489].slice(0, 12), 'turning again');
});

test('Two sevens wins on "settematto" as the original: the right digit, moved up, as the leftmost digit\'s byte', () => {
    // Seven 0s push the right digit's bits out; the eighth move, a 1, makes
    // it $01, moved up $02, and lights the leftmost digit's second segment:
    // the leftmost digit's byte is 2. The original compares the two.
    const digits = [0, 0, 0, 0, 0, 0, 0, 1];
    const end = 300 + digits.length * 40;
    const { original, amico } = sevensBoth(sevensKeys(digits), end + 900);
    assert.equal(firstDifference(original.seen, amico.seen), '');
    assert.ok(!['01', '81'].includes(amico.seen[end].slice(8, 10)), 'not the model\'s win');
    assert.ok(amico.seen[end + 899].startsWith('7c7b377b'), 'bEnE');
    assert.equal(amico.seen[end - 20].slice(10, 12), '01', 'the right digit');
});

test('Two sevens takes a key once however long it is held, and passes over the function keys, as the original', () => {
    const keys = [[250, 270, 'r'], [300, 600, '3'], [620, 640, 'ArrowUp'], [660, 680, 'Enter'], [700, 720, '+'], [740, 760, '7']];
    const { original, amico } = sevensBoth(keys, 900);
    assert.equal(firstDifference(original.seen, amico.seen), '');
    // Two moves: one segment on each of the two right-hand address digits.
    assert.equal(amico.seen[899].slice(0, 8), '00000101');
});

test('Two sevens keeps the original\'s time, within a hundredth turning and winning, and its blinking within a thousandth', () => {
    const digits = [0, 0, 0, 0, 0, 0, 0, 1];
    const end = 300 + digits.length * 40;
    const { original, amico } = sevensBoth(sevensKeys(digits), end + 1100);
    const per = (at, from, to) => (at[to] - at[from]) / (to - from);
    // Waiting for a key to be let go, Amico asks the key routine, which
    // looks row by row, where the original asks the monitor's quick test:
    // two hundredths slower with no key down, up to four and a half with
    // one held (the header says so). Here key 0 is down half the time.
    for (const [step, from, to, most] of [['turning', 10, 240, 1.01], ['waiting for a key', 300, 600, 1.05], ['winning', end + 300, end + 500, 1.01]]) {
        const ratio = per(amico.at, from, to) / per(original.at, from, to);
        assert.ok(ratio >= 1 && ratio < most, `${step}: ${ratio}`);
    }
    // The dark spells of the blinking: "bEnE" goes out for a third of a
    // second, all but the right digit, which START leaves lit.
    const spells = ({ at }) => at.slice(1).map((t, i) => t - at[i]).filter((gap) => gap > 100000);
    const [a, o] = [spells(amico), spells(original)];
    assert.equal(a.length, o.length);
    assert.ok(o.length >= 2);
    for (let i = 0; i < o.length; i++) assert.ok(Math.abs(a[i] / o[i] - 1) < 0.001, `${a[i]} against ${o[i]}`);
});

// ---- Number hunt ---------------------------------------------------------

const KEY_ROUTINE = 0xff57;

/**
 * A game of Caccia al numero, noted at each call of START, of the scan of
 * the three display fields ($FF0C) and of the key routine: the digits'
 * bytes, the game's bytes $00, $01, $03, $04, $06, $07 and $08, the
 * display fields $F9-$FB, and how many times Port C has been written while
 * it is an output, and so heard.
 * `choose(read, memory)` names the key to be down at the program's read-th
 * call of the key routine, or nothing; it goes down just before the call
 * and up when the routine returns. `poke` is put into memory first.
 */
function huntGame(m, choose, events, poke = {}) {
    for (const [at, value] of Object.entries(poke)) m.cpu.memory[Number(at)] = value;
    m.cpu.PC = 0x0200;
    let portC = 0;
    const write = m._writePIA.bind(m);
    m._writePIA = (address, value) => {
        if ((address & 3) === 2 && m.pia.portCInputs !== 0xff) portC++;
        return write(address, value);
    };
    const seen = [];
    let reads = 0;
    let held = null;
    // A state is noted every few thousand cycles, and never more than the
    // longest round, 1.72 s, apart.
    const end = m.cpu.cycles + events * 1e5;
    while (seen.length < events && m.cpu.cycles < end) {
        const pc = m.cpu.PC;
        if (pc === KEY_ROUTINE) {
            held = choose(reads++, m.cpu.memory);
            if (held) m.keyDown(held);
        }
        if (pc === START || pc === SCAN || pc === KEY_ROUTINE) {
            const mem = m.cpu.memory;
            seen.push(`${pc.toString(16)} ${hex(mem.slice(0x8f, 0x95))} ${hex([0x00, 0x01, 0x03, 0x04, 0x06, 0x07, 0x08].map((a) => mem[a]))} ${hex(mem.slice(0xf9, 0xfc))} ${portC}`);
        }
        m.cpu.step();
        if (held && pc === 0xff7d) {   // the key routine's RTS
            m.keyUp(held);
            held = null;
        }
    }
    return seen;
}

function huntBoth(choose, events, poke) {
    return {
        original: huntGame(boardWith('caccia-al-numero-0200.hex'), choose(), events, poke),
        amico: huntGame(amicoBoard('hunt.amico'), choose(), events, poke)
    };
}

/** The game's byte at `at` in a state noted by huntGame. */
const huntByte = (state, at) => parseInt(state.split(' ')[2].substr([0x00, 0x01, 0x03, 0x04, 0x06, 0x07, 0x08].indexOf(at) * 2, 2), 16);

test('Number hunt plays as the original, read for read, when the number is keyed at once', () => {
    // REG at the fifth read; then the hiding place's two digits.
    const find = () => {
        let place = null;
        return (read, mem) => {
            if (read === 5) return 'r';
            if (read === 6) place = mem[0x07];
            if (read === 7) return (place >> 4).toString(16);
            if (read === 8) return (place & 15).toString(16);
            return null;
        };
    };
    const { original, amico } = huntBoth(find, 2500);
    // Found, the original counts its sixteen showings between squawks at
    // $01, from 16 down; the Amico version counts them in a variable of its
    // own. $01 is 0 before them and after, in both.
    const unlessCounting = (state) => state.split(' ').map((part, i) => (i === 2 ? part.slice(0, 2) + '..' + part.slice(4) : part)).join(' ');
    assert.equal(firstDifference(original.map(unlessCounting), amico.map(unlessCounting)), '');
    const found = original.findIndex((state) => state.startsWith('ff7e') && huntByte(state, 0x01) === 0x10);
    assert.ok(found > 0, 'the original squawks and shows');
    assert.equal(firstDifference(original.slice(0, found), amico.slice(0, found)), '');

    // The squawk's periods: each is the note's for the number at $00 as
    // it sounds, the original's 10 x N + 31 cycles, Amico's 40 x n + 39,
    // n the number over four rounded up.
    const squawk = (m, period) => {
        huntGame(m, find(), 1200);
        const rises = [];
        const write = m._writePIA.bind(m);
        m._writePIA = (address, value) => {
            if ((address & 3) === 2 && value === 0xff) rises.push([m.cpu.cycles, m.cpu.memory[0x00]]);
            return write(address, value);
        };
        while (rises.length < 600) m.cpu.step();
        // Within a sweep, a rise to the next: the number as it was.
        for (let i = 1; i < rises.length; i++) {
            const [at, n] = rises[i - 1];
            if (rises[i][1] === ((n + 1) & 0xff) && n !== 0xff) assert.equal(rises[i][0] - at, period(n || 256), `$00 at ${n}`);
        }
    };
    squawk(boardWith('caccia-al-numero-0200.hex'), (n) => 10 * n + 31);
    squawk(amicoBoard('hunt.amico'), (n) => 40 * Math.ceil(n / 4) + 39);
});

test('Number hunt flees as the original, from a guess that comes nearer by no less than the last, and while we wait', () => {
    // Guesses that wander: 00, FF, 80, 12, over and over.
    const wander = () => (read) => (read === 5 ? 'r' : read > 6 ? ['0', '0', 'f', 'f', '8', '0', '1', '2'][(read - 7) % 8] : null);
    const wandering = huntBoth(wander, 6000);
    assert.equal(firstDifference(wandering.original, wandering.amico), '');
    const places = new Set(wandering.amico.map((state) => huntByte(state, 0x07)));
    assert.ok(places.size > 2, `it fled: ${[...places]}`);

    // No key at all: it flees when $04 comes to a value with bits 0-3 and
    // 5 clear.
    const waiting = huntBoth(() => (read) => (read === 5 ? 'r' : null), 9000);
    assert.equal(firstDifference(waiting.original, waiting.amico), '');
    assert.ok(new Set(waiting.amico.map((state) => huntByte(state, 0x07))).size > 2);

    // A digit keyed that is the count at $04 itself: from $04 at $0C, REG
    // makes it so.
    // A step as long as the last: hidden at 40, 50 is 10 away, a step of 30
    // from the place's own 40; 00 is 40 away, a step of 30 again. "Ogni
    // passo che non sia piu' breve del precedente provoca la fuga".
    const equal = huntBoth(() => (read) => (read === 0 ? 'r' : [null, '5', '0', '0', '0'][read] || null), 1500, { 0x04: 0x3f });
    assert.equal(firstDifference(equal.original, equal.amico), '');
    assert.deepEqual([...new Set(equal.amico.map((state) => huntByte(state, 0x07)))], [0, 0x40, 0x44], 'it fled from the equal step');

    const same = huntBoth(() => (read, mem) => (read === 0 ? 'r' : read === 1 ? mem[0x04].toString(16) : null), 1200, { 0x04: 0x0a });
    assert.equal(firstDifference(same.original, same.amico), '');
    const hidden = same.amico.map((state) => huntByte(state, 0x07));
    assert.deepEqual([...new Set(hidden)], [0, 0x0b, 0x0c], 'hidden at $0B, and at the digit C gone to $0C');
});

test('Number hunt sounds its note on all eight lines of Port C with the displays dark, at the original\'s pitch within a thirteenth from 48 up and a twenty-fifth from 100 up', () => {
    // The period of the note for the number at $03, from the program's own
    // rounds: the cycles from one write of $FF to Port C to the next.
    const period = (m, note) => {
        m.cpu.PC = 0x0200;
        m.keyDown('r');
        const end = m.cpu.cycles + 2e6;
        while ((m.cpu.memory[0x07] === 0 || m.cpu.PC !== START) && m.cpu.cycles < end) m.cpu.step();
        assert.notEqual(m.cpu.memory[0x07], 0, 'REG hides the quarry');
        m.keyUp('r');
        m.cpu.memory[0x03] = note;
        const highs = [];
        let dark = true;
        const write = m._writePIA.bind(m);
        m._writePIA = (address, value) => {
            if ((address & 3) === 2 && value === 0xff) {
                highs.push(m.cpu.cycles);
                // Port B floats: the 74LS145 is given 15, no digit.
                if (((m._portBLines() >> 1) & 0x0f) !== 15) dark = false;
            }
            return write(address, value);
        };
        while (highs.length < 3 && m.cpu.cycles < end + 5e6) m.cpu.step();
        assert.equal(highs.length, 3, 'it sounds');
        assert.equal(m.speaker.level, 8, 'all eight lines high');
        return { cycles: highs[2] - highs[1], dark };
    };
    for (const note of [0, 1, 7, 16, 24, 48, 49, 51, 64, 100, 101, 128, 200, 255]) {
        const original = period(boardWith('caccia-al-numero-0200.hex', { 0x04: 0x37 }), note);
        const amico = period(amicoBoard('hunt.amico'), note);
        // The original's period is 10 x note + 31 cycles, note 0 as 256.
        assert.equal(original.cycles, 10 * (note || 256) + 31, `note ${note}`);
        assert.ok(original.dark && amico.dark, 'the displays are dark while it sounds');
        const ratio = amico.cycles / original.cycles;
        // Amico's is 40 x n + 39 cycles, n the note over four, rounded up.
        assert.equal(amico.cycles, 40 * Math.ceil((note || 256) / 4) + 39, `note ${note}`);
        if (note === 0 || note >= 100) assert.ok(Math.abs(ratio - 1) < 1 / 25, `note ${note}: ${amico.cycles} against ${original.cycles}`);
        if (note === 0 || note >= 48) assert.ok(Math.abs(ratio - 1) < 1 / 13, `note ${note}: ${amico.cycles} against ${original.cycles}`);
        else if (note >= 16) assert.ok(ratio > 1 && ratio < 1.25, `note ${note}: ${amico.cycles} against ${original.cycles}`);
        else assert.ok(ratio > 1, `note ${note}: ${amico.cycles} against ${original.cycles}`);
    }
});

test('Number hunt keeps the original\'s time, a round within a fiftieth', () => {
    const rounds = (m) => {
        const at = [];
        huntGame(m, (read) => {
            at.push(m.cpu.cycles);
            return read === 5 ? 'r' : null;
        }, 4000, { 0x04: 0x51 });
        return at;
    };
    const original = rounds(boardWith('caccia-al-numero-0200.hex'));
    const amico = rounds(amicoBoard('hunt.amico'));
    // From the first round after REG to the tenth, at the same hiding place.
    const ratio = (amico[16] - amico[7]) / (original[16] - original[7]);
    assert.ok(Math.abs(ratio - 1) < 0.02, `${ratio}`);
});

test('Number hunt keeps the original\'s faults: a guess more than 80 away measured the other way round, and the right number refused when its second digit is the count', () => {
    // Hidden at $10: F0 is E0 away and taken for 20, then FF, EF away, for
    // 11, a step of 0F, shorter than the first, from the place's own 10.
    const far = huntBoth(() => (read) => (read === 0 ? 'r' : [null, 'f', '0', 'f', 'f'][read] || null), 1500, { 0x04: 0x0f });
    assert.equal(firstDifference(far.original, far.amico), '');
    const notes = far.amico.map((state) => huntByte(state, 0x03));
    assert.deepEqual([...new Set(notes)], [0x00, 0x10, 0x20, 0x11], 'the note: the place, then 20 and 11 away');
    assert.equal(huntByte(far.amico[far.amico.length - 1], 0x07), 0x10, 'it stayed');
    // 7F away is still the near way round: hidden at $40, BF is 7F away,
    // a step of 3F from the place's own 40, and the note is 7F.
    const edge = huntBoth(() => (read) => (read === 0 ? 'r' : [null, 'b', 'f'][read] || null), 1000, { 0x04: 0x3f });
    assert.equal(firstDifference(edge.original, edge.amico), '');
    assert.ok(edge.amico.some((state) => huntByte(state, 0x03) === 0x7f), 'the note 7F away');
    // Hidden at $F0, fourteen rounds waited, then F and 0: at the second
    // digit the count is 0, and the quarry flees to it.
    const keys = [null, ...Array(14).fill(null), 'f', '0'];
    const refused = huntBoth(() => (read) => (read === 0 ? 'r' : keys[read] || null), 4800, { 0x04: 0xef });
    assert.equal(firstDifference(refused.original, refused.amico), '');
    const places = refused.amico.map((state) => huntByte(state, 0x07));
    assert.equal(places[places.length - 1], 0x00);
    assert.ok(places.includes(0xf0));
});

// ---- Maze ----------------------------------------------------------------

/**
 * A game of Il labirinto, noted at each look at the keys in a pass of the
 * displays: where we are ($D2, $D4), the blink's count and the last key
 * ($D5, $D7), and the six digits from the left. The Amico version also
 * calls the key routine while RUN is down, to count; those calls come back
 * to a `CMP #$15` and are not noted. RUN is pressed by AD 0200 RUN, and
 * again at each read in `runs`, and let go when the count at $D0 has
 * moved and come to the value given, so that both programs make the same
 * maze, though the Amico version counts more slowly. A key of `keys`, [read, key], is held
 * for one read.
 */
function mazeGame(m, { first = 0, runs = [], keys = [], reads }) {
    tick(m);
    for (const k of ['ArrowUp', '0', '2', '0', '0']) press(m, k);
    m.keyDown('Enter');
    let target = first;
    let from = m.cpu.memory[0xd0];
    let held = null;
    const seen = [];
    const at = [];
    // What goes to the 8255 between one read and the next, but while RUN
    // is down, when the two count in their own ways.
    const ports = [];
    let writes = [];
    let counting = true;
    const write = m.cpu.write.bind(m.cpu);
    m.cpu.write = (address, value) => {
        if (address >= 0xfd00 && address <= 0xfd03) writes.push(hex([address & 3, value]));
        write(address, value);
    };
    const end = m.cpu.cycles + reads * 40000 + 5e6;
    while (seen.length < reads && m.cpu.cycles < end) {
        const mem = m.cpu.memory;
        if (target !== null && m.cpu.PC >= 0x0200 && m.cpu.PC < 0x0400) {
            if (mem[0xd0] !== from) from = null;
            if (from === null && mem[0xd0] === target) {
                m.keyUp('Enter');
                target = null;
            }
        }
        if (m.cpu.PC === 0xff57) {
            const ret = (mem[0x101 + m.cpu.SP] | (mem[0x102 + m.cpu.SP] << 8)) + 1;
            if (mem[ret] !== 0xc9) {
                const n = seen.length;
                if (held) m.keyUp(held);
                held = null;
                for (const [read, key] of keys) if (read === n) m.keyDown(held = key);
                ports.push(counting ? '' : writes.join(' '));
                writes = [];
                counting = target !== null;
                for (const [read, count] of runs) if (read === n) {
                    m.keyDown('Enter');
                    target = count;
                    from = mem[0xd0];
                    counting = true;
                }
                seen.push(hex([mem[0xd2], mem[0xd4], mem[0xd5], mem[0xd7]]) + ' ' + hex([0xe2, 0xe0, 0xde, 0xdc, 0xda, 0xd8].map((a) => mem[a])));
                at.push(m.cpu.cycles);
            }
        }
        m.cpu.step();
    }
    return { seen, at, ports, m };
}

/**
 * The Amico version's writes to the 8255 as the original's: they are the
 * same, write for write, but that `keypad.read()` writes the mode word $99
 * again before it calls the key routine, after the monitor's INIZIO has.
 */
const samePorts = (ports) => ports.map((p) => p.replace(/ 0399$/, ''));

const mazeBoth = (game) => ({
    original: mazeGame(boardWith('labirinto-0200.hex'), game),
    amico: mazeGame(amicoBoard('maze.amico'), game)
});

/** The bytes of the maze: the original's own, at $02DE, or the Amico version's, at $A4. */
const mazeOf = (m, at) => hex(m.cpu.memory.slice(at, at + 30));
const PRINTED_MAZE = 'ffff0400f57f150041fe5f04517d5d04c1b61514' + '77d514547d5e0500fdff';
// The KIM book's, page 90: the page's with the pairs of bits 2 to 5 turned over.
const BOOK_MAZE = 'ffff0400f57f150041fe5f04517d5d0451b65414' + 'f7d504547f5e0100fdff';

test('the maze plays as the original, read for read, out of the maze as printed and through a second maze made by RUN', () => {
    // Let go at a count of 0, nothing is turned over: the maze as printed,
    // the way out of it, and on left to the far end, where the last column
    // is wall. Then RUN, let go at $3C, turns over the pairs of bits 2 to
    // 5: Butterfield's maze, and a walk up to the top row and into the
    // wall above it.
    const walk = '1144111111144944144944144999999966994444444';
    const keys = [...walk + '4444'].map((key, i) => [10 + i * 6, key])
        .concat([...'44499996999'].map((key, i) => [400 + i * 6, key]));
    const { original, amico } = mazeBoth({ first: 0, runs: [[330, 0x3c]], keys, reads: 480 });
    assert.equal(firstDifference(original.seen, amico.seen), '');
    assert.equal(firstDifference(original.ports, samePorts(amico.ports)), '');
    assert.equal(amico.seen[0], 'da080500 090941494000');
    // Out: nothing shows but us, blinking in the third digit; then one
    // place on, and the far end, where 4 takes us no further.
    const out = 10 + walk.length * 6 - 2;
    assert.match(amico.seen[out], /^fc08.... 0000(00|40)000000$/);
    assert.match(amico.seen[out + 6], /^fe08.... 0900(00|40)000000$/);
    assert.match(amico.seen[out + 18], /^fe08.... 0900(00|40)000000$/);
    // At the top, row 2, with the wall above us lit: the top bar of the
    // third digit, with or without our blink.
    assert.match(amico.seen[400 + 11 * 6 + 2], /^..02.... ....(41|01)/);
    assert.equal(mazeOf(original.m, 0x2de), BOOK_MAZE);
    assert.equal(mazeOf(amico.m, 0xa4), BOOK_MAZE);
});

test('the maze plays as the original for other counts, and passes over every other key', () => {
    const keys = [...'9146025af1469914'].map((key, i) => [8 + i * 5, key])
        .concat([[100, 'ArrowUp'], [105, '+'], [110, 'r'], [115, '6'], [116, '6'], [117, '4']]);
    for (const first of [0x01, 0x55, 0xaa, 0xff, 0x80]) {
        const { original, amico } = mazeBoth({ first, keys, reads: 140 });
        assert.equal(firstDifference(original.seen, amico.seen), '', `count ${first}`);
        assert.equal(firstDifference(original.ports, samePorts(amico.ports)), '', `count ${first}`);
        assert.equal(mazeOf(amico.m, 0xa4), mazeOf(original.m, 0x2de), `count ${first}`);
    }
});

test('the maze keeps the original\'s pace within three thousandths, and shows a move 3 ms later', () => {
    const { original, amico } = mazeBoth({ first: 0, keys: [[20, '1'], [40, '1'], [60, '4']], reads: 100 });
    const gaps = ({ at }) => at.slice(1).map((t, i) => t - at[i]);
    const [o, a] = [gaps(original), gaps(amico)];
    for (let i = 0; i < o.length; i++) {
        const moved = [20, 40, 60].includes(i);
        if (moved) assert.ok(a[i] - o[i] > 2500 && a[i] - o[i] < 3500, `a move: ${a[i]} against ${o[i]}`);
        else assert.ok(Math.abs(a[i] / o[i] - 1) < 0.003, `pass ${i}: ${a[i]} against ${o[i]}`);
    }
});

test('the maze counts a third as fast while RUN is down, and AD 0200 RUN starts from the maze on the page, where the original goes on from the last', () => {
    const rate = (m) => {
        tick(m);
        for (const k of ['ArrowUp', '0', '2', '0', '0']) press(m, k);
        m.keyDown('Enter');
        tick(m, 100000);
        const before = m.cpu.memory[0xd0];
        tick(m, 20000);
        m.keyUp('Enter');
        return (m.cpu.memory[0xd0] - before + 256) % 256;
    };
    const ratio = rate(boardWith('labirinto-0200.hex')) / rate(amicoBoard('maze.amico'));
    assert.ok(ratio > 2.9 && ratio < 3.3, String(ratio));
    // A maze made with RUN let go at $3C, then RES and AD 0200 RUN let go
    // at 0, which turns nothing over.
    const again = (m) => {
        mazeGame(m, { first: 0x3c, reads: 3 });
        m.res();
        return mazeGame(m, { first: 0, reads: 3 }).m;
    };
    assert.equal(mazeOf(again(boardWith('labirinto-0200.hex')), 0x2de), BOOK_MAZE);
    assert.equal(mazeOf(again(amicoBoard('maze.amico')), 0xa4), PRINTED_MAZE);
});

// ---- Twenty-one ----------------------------------------------------------

// The original as printed runs into the vectors and stops; its tests put
// `10 F9 AD 92`, the end of the routine as Tiro al bersaglio has it, where
// the vectors are, the `00 60` at $0400 completing it, and so do these
// (the listings' README, Il gioco del 21).
const ROUTINE_END_21 = { 0x3fc: 0x10, 0x3fd: 0xf9, 0x3fe: 0xad, 0x3ff: 0x92 };
const PUN = 'f39cd4d3';

/**
 * A game of the 21 from RUN, noted at each look at the keys: the pack, the
 * next card, the tokens, the bet and the hidden card, $81-$85 and $90-$9B.
 * The Amico version keeps what the original has at $40-$7B moved up by $60,
 * so `low` is $40 or $A0, and `poke` and `choose` name the original's
 * addresses. `choose(read, mem, here)` may give a key, held for that read,
 * and bytes to put in memory first, as `{ key, poke }`. The writes to the
 * 8255 between one look and the next are noted too.
 */
function blackjackGame({ m, low }, choose, reads, warm = null) {
    const here = (address) => (address >= 0x40 && address <= 0x7b ? address - 0x40 + low : address);
    const start = () => {
        tick(m);
        for (const k of ['ArrowUp', '0', '2', '0', '0']) press(m, k);
        m.keyDown('Enter');
        while (m.cpu.PC !== 0x0200) m.cpu.step();
        m.keyUp('Enter');
    };
    // `warm`: a game played for a while and then stopped with RES, so that
    // the RAM holds what it left when AD 0200 RUN starts the next.
    if (warm) {
        start();
        m.cpu.run(3e6);
        m.res();
    }
    start();
    const seen = [];
    const at = [];
    const ports = [];
    let writes = [];
    const write = m.cpu.write.bind(m.cpu);
    m.cpu.write = (address, value) => {
        if (address >= 0xfd00 && address <= 0xfd03) writes.push(hex([address & 3, value]));
        write(address, value);
    };
    let held = null;
    const mem = m.cpu.memory;
    const end = m.cpu.cycles + reads * 16000 + 1e6;
    while (seen.length < reads && m.cpu.cycles < end) {
        if (m.cpu.PC === 0xff57) {
            if (held) m.keyUp(held);
            held = null;
            const act = choose(seen.length, mem, here) || {};
            for (const [address, value] of Object.entries(act.poke || {})) mem[here(Number(address))] = value;
            if (act.key) m.keyDown(held = act.key);
            seen.push(hex(mem.slice(low, low + 0x34)) + ' ' + hex([0x76, 0x77, 0x79, 0x7a].map((a) => mem[here(a)])) + ' ' +
                hex(mem.slice(0x81, 0x86)) + ' ' + hex(mem.slice(0x90, 0x9c)));
            at.push(m.cpu.cycles);
            ports.push(writes.join(' '));
            writes = [];
        }
        m.cpu.step();
    }
    return { seen, at, ports: samePorts(ports), m };
}

const blackjackBoth = (choose, reads, warm = null) => ({
    original: blackjackGame({ m: boardWith('gioco-del-21-0200.hex', ROUTINE_END_21), low: 0x40 }, choose(), reads, warm),
    amico: blackjackGame({ m: amicoBoard('blackjack.amico'), low: 0xa0 }, choose(), reads, warm)
});

const shownAt = (state) => state.split(' ')[3].slice(0, 12);
const tokensAt = (state) => state.split(' ')[1].slice(2, 4);

/**
 * A hand from a pack stacked at the first Pun?: `order` the cards from the
 * first dealt, as the listing's tests write them, and `bet` the key for it;
 * then each of `moves`, [reads after the bet, key]. `poke` goes in with the
 * pack.
 */
function stacked(order, bet, moves = [], poke = {}) {
    return () => {
        let from = null;
        return (read, mem, here) => {
            if (from === null && hex(mem.slice(0x90, 0x94)) === PUN) {
                from = read;
                const pack = {};
                const used = {};
                [...order].forEach((card, i) => {
                    const rank = 'A23456789F'.indexOf(card);
                    used[rank] = (used[rank] ?? 0) + 1;
                    pack[0x40 + 51 - i] = rank * 4 + ((used[rank] - 1) & 3);
                });
                return { key: bet, poke: { ...pack, 0x76: 51, ...poke } };
            }
            const move = from !== null && moves.find(([after]) => read === from + after);
            return move ? { key: move[1] } : null;
        };
    };
}

/**
 * The pace of the two: a look at the keys within half a hundredth of the
 * original's, but up to a sixth slower where a step of the game comes
 * between two (the deal is the worst, with four kings 16.0%), and the whole
 * within a thousandth.
 */
function samePace({ original, amico }, what) {
    const gaps = ({ at }) => at.slice(1).map((t, i) => t - at[i]);
    const [o, a] = [gaps(original), gaps(amico)];
    const off = o.filter((cycles, i) => Math.abs(a[i] / cycles - 1) > 0.005);
    assert.ok(off.length < 0.02 * o.length, `${what}: ${off.length} looks off in ${o.length}`);
    for (let i = 0; i < o.length; i++) {
        assert.ok(a[i] / o[i] > 0.995 && a[i] / o[i] < 1 + 1 / 6, `${what}, look ${i}: ${a[i]} against ${o[i]}`);
    }
    const total = (amico.at.at(-1) - amico.at[0]) / (original.at.at(-1) - original.at[0]);
    assert.ok(Math.abs(total - 1) < 0.001, `${what}: ${total}`);
}

/** Both games alike, read for read and write for write; the last state. */
function sameGame({ original, amico }, what) {
    assert.equal(firstDifference(original.seen, amico.seen), '', what);
    assert.equal(firstDifference(original.ports.slice(1), amico.ports.slice(1)), '', what + ', the 8255');
    assert.equal(original.seen.length, amico.seen.length, what);
    return amico.seen;
}

test('the 21 plays as the original, read for read, over a dozen hands from the packs it shuffles, through a second shuffle', () => {
    // Bets of 1 to 3 in turn; then draw while under 17, look at the keys
    // every thirty reads, and stand.
    const choose = () => {
        let hands = 0;
        return (read, mem) => {
            if (hex(mem.slice(0x90, 0x94)) === PUN) return { key: String(1 + (hands++ % 3)) };
            if (read % 30 !== 0) return null;
            return { key: mem[0x97] < 0x17 ? String(mem[0x96] + 1) : '0' };
        };
    };
    const both = blackjackBoth(choose, 9000);
    const seen = sameGame(both, 'a dozen hands');
    samePace(both, 'a dozen hands');
    // The shuffle's last number, which the game never reads again.
    assert.equal(both.amico.m.cpu.memory[0x80], both.original.m.cpu.memory[0x80], '$80');
    const shuffles = seen.filter((state, i) => shownAt(state) === 'b9f7d0f8f9c0' && (i === 0 || shownAt(seen[i - 1]) !== 'b9f7d0f8f9c0'));
    assert.ok(shuffles.length >= 2, shuffles.length + ' shuffles');
    assert.ok(new Set(seen.map(tokensAt)).size >= 4, 'the tokens went up and down');
});

test('the 21 ends a hand as the original: our bust, five cards, the dealer\'s bust, its five cards, a tie, and the higher total', () => {
    const hands = [
        // We draw a ten to 18: 28, over.
        ['F283F', '5', [[140, '3']], '15'],
        // Five cards to 12 win at once.
        ['AF2F234', '5', [[140, '3'], [150, '4'], [160, '5']], '25'],
        // We stand on 19; the dealer has 16, draws a ten and is over.
        ['FF96F', '5', [[140, '0']], '25'],
        // We stand on 21 with an ace; the dealer's five cards win.
        ['A2F2223', '5', [[140, '0']], '15'],
        // An ace and a six each, 17 each: nothing changes.
        ['AA66', '5', [[140, '0']], '20'],
        // A draw to 7 F, 17, the ace counted 1; the dealer's A F is 21.
        ['AFF7A', '5', [[140, '3'], [150, '0']], '15'],
        // We stand on 20 against 19.
        ['F9F9', '5', [[140, '0']], '25'],
        // We stand on 19; the dealer's 15 draws a six to 21, no ace in it.
        ['FF956', '5', [[140, '0']], '15'],
        // The dealer's two aces are 12, not a soft 22, and it draws a ten
        // and a six to 18, which 19 beats.
        ['FA9AF6', '5', [[140, '0']], '25'],
        // Four kings, 20 each: a tie, and the deal that takes longest.
        ['FFFF', '5', [[140, '0']], '20']
    ];
    for (const [order, bet, moves, tokens] of hands) {
        const both = blackjackBoth(stacked(order, bet, moves), 1500);
        const seen = sameGame(both, order);
        samePace(both, order);
        assert.equal(tokensAt(seen.at(-1)), tokens, order);
    }
});

test('after RES and AD 0200 RUN the 21 plays on from the bet as the original does, though the byte at $96 differs until then', () => {
    // The original's display routine leaves $BF at $96, which the card count
    // shares with the display's sixth byte; Amico's is 0. Both are cleared
    // at the bet, before anything reads them (a review by Codex).
    const both = blackjackBoth(stacked('F283F', '5', [[140, '3']]), 1500, true);
    const first = both.original.seen.findIndex((state) => shownAt(state).startsWith(PUN));
    assert.ok(first >= 0, 'Pun? came');
    assert.notEqual(both.original.seen[first], both.amico.seen[first], 'the two differ before the bet');
    const rest = (game) => ({ ...game, seen: game.seen.slice(first + 1), ports: game.ports.slice(first + 1) });
    sameGame({ original: rest(both.original), amico: rest(both.amico) }, 'a hand after RES');
    assert.equal(tokensAt(both.amico.seen.at(-1)), '15');
});

test('the 21 takes and refuses a bet as the original, keeps 99 tokens at most, and with none is Pun?00 for ever', () => {
    // 0, A, a function key and a bet above the tokens are passed over; the
    // bet's byte is written by each key below ten all the same.
    const refused = () => {
        let from = null;
        return (read, mem) => {
            if (from === null && hex(mem.slice(0x90, 0x94)) === PUN) from = read;
            if (from === null) return null;
            const keys = { 0: '0', 5: 'a', 10: 'r', 15: '4', 20: '3' };
            return read - from in keys ? { key: keys[read - from], poke: read === from ? { 0x77: 0x03 } : {} } : null;
        };
    };
    const seen = sameGame(blackjackBoth(refused, 300), 'refused bets');
    assert.ok(seen.some((state) => state.split(' ')[1].slice(4, 6) === '04'), 'the bet byte took the 4');
    // A win of 5 on 98 tokens is 99.
    assert.equal(tokensAt(sameGame(blackjackBoth(stacked('FF96F', '5', [[140, '0']], { 0x77: 0x98 }), 1500), 'the cap').at(-1)), '99');
    // A win of 2 on 3 is 5, under ten and no cap.
    assert.equal(tokensAt(sameGame(blackjackBoth(stacked('FF96F', '2', [[140, '0']], { 0x77: 0x03 }), 1500), 'no cap').at(-1)), '05');
    // Five tokens, bet and lost: Pun?00, and every bet is refused.
    const none = sameGame(blackjackBoth(stacked('F283F', '5', [[140, '3'], [600, '1'], [610, '9']], { 0x77: 0x05 }), 900), 'no tokens');
    assert.equal(shownAt(none.at(-1)), PUN + 'bfbf');
    assert.equal(tokensAt(none.at(-1)), '00');
});

test('the 21 passes over a key for the wrong card and keys in a wait, and takes a bet key still down for the third card, as the original', () => {
    // 4 and 5 with two cards are nothing; a 3 in the deal's wait is lost;
    // then 3 draws.
    const seen = sameGame(blackjackBoth(stacked('A2F2223', '5', [[60, '3'], [140, '4'], [145, '5'], [150, '3']]), 400), 'keys');
    assert.ok(seen.some((state) => state.split(' ')[3].slice(12, 14) === '03'), 'three cards');
    // A bet of 3 held through the deal's wait draws the third card.
    const holding = () => {
        const inner = stacked('A2F2223', '3')();
        let from = null;
        return (read, mem, here) => {
            const act = inner(read, mem, here);
            if (act && act.key === '3') from = read;
            return from !== null && read - from < 140 ? { ...act, key: '3' } : act;
        };
    };
    const held = sameGame(blackjackBoth(holding, 400), 'a held bet');
    assert.ok(held.some((state) => state.split(' ')[3].slice(12, 14) === '03'), 'the held 3 drew');
});

test('the 21 shuffles when fewer than ten cards are left, as the original, and keeps its pace', () => {
    // Nine cards to go at the next deal is no shuffle; eight is one. The
    // count is put in during the hand's last wait, the dealer's bust, after
    // its cards are dealt.
    for (const [next, shuffles] of [[0x09, false], [0x08, true]]) {
        const { original, amico } = blackjackBoth(() => {
            const hand = stacked('FF96F', '1', [[140, '0']])();
            let from = null;
            return (read, mem, here) => {
                const act = hand(read, mem, here);
                if (act && act.poke) from = read;
                return from !== null && read === from + 600 ? { poke: { 0x76: next } } : act;
            };
        }, 1200);
        const seen = sameGame({ original, amico }, 'next card ' + next);
        const from = seen.findIndex((state) => shownAt(state).startsWith(PUN));
        assert.equal(seen.slice(from).some((state) => shownAt(state) === 'b9f7d0f8f9c0'), shuffles, 'next card ' + next);
        samePace({ original, amico }, 'next card ' + next);
    }
});

// ---- The electronic tombola ----------------------------------------------

// START, the monitor's routine that lights the six digits from $8F-$94.
// Both programs call it once a pass, and nothing else calls it while they
// run, so a pass is from one call of it to the next.
const START_ROUTINE = 0xff7e;
// Where each starts, and where each keeps the order the numbers came out
// in: the original at $10 + n, the Amico version a page up.
const TOMBOLA_ORIGINAL = { file: 'tombola-0200.hex', start: 0x0230, table: 0x10 };
const TOMBOLA_AMICO = { file: 'tombola.amico', start: 0x0200, table: 0x0110 };

const tombolaBoard = ({ file }) => (file.endsWith('.hex') ? boardWith(file) : amicoBoard(file));

// The words both put in $8F-$94. The digits are the monitor's, bit 7 and all.
const TOMBOLA_LETTERS = new Map([[0x00, ' '], [0x3f, '0'], [0x06, '1'], [0x5b, '2'], [0x4f, '3'], [0x66, '4'],
    [0x6d, '5'], [0x7d, '6'], [0x07, '7'], [0x7f, '8'], [0x6f, '9'], [0x3e, 'U'], [0x30, 'I'], [0x77, 'A'],
    [0x10, 'i'], [0x5c, 'o'], [0x40, '-'], [0x79, 'E'], [0x73, 'P'], [0x71, 'F'], [0x37, 'N']]);
const tombolaLetters = (bytes) => [...bytes].map((b) => TOMBOLA_LETTERS.get(b & 0x7f) ?? '<' + b.toString(16) + '>').join('');
/** The six digits' bytes of a state noted by tombolaGame, as letters. */
const tombolaWords = (state) => tombolaLetters(Buffer.from(state.slice(-12), 'hex'));
/** The numbers out in a state noted by tombolaGame, in the order they came out. */
function tombolaOrder(state) {
    const table = Buffer.from(state.split(' ')[1], 'hex');
    const order = [];
    for (let n = 1; n <= 90; n++) if (table[n]) order[table[n] - 1] = n;
    return order;
}
const two = (n) => String(n).padStart(2, '0');

/**
 * Steps until `done()`, and fails past `max` cycles, so that a program
 * that never gets there fails its test and does not hang it; a program
 * that halts fails at its next step (`failOnHalt()`).
 */
function stepUntil(m, done, max = 2e6) {
    const end = m.cpu.cycles + max;
    do {
        m.cpu.step();
        assert.ok(m.cpu.cycles < end, `not reached in ${max} cycles, PC ${m.cpu.PC.toString(16)}`);
    } while (!done());
}

/**
 * A game of La tombola elettronica or of the Amico version, started where
 * each starts, with no key down, and noted at each pass as it calls START:
 * the original's bytes $08-$0F, the order the numbers 0 to 99 came out in,
 * from where each keeps it, and the six digits' bytes. `plan(pass, mem)`
 * names the key held through the pass, or nothing; `keys` has it for each
 * pass. With `goOn`, a game already under way goes on from where it is.
 */
function tombolaGame(version, plan, passes, m = tombolaBoard(version), goOn = false) {
    const seen = [];
    const at = [];
    const keys = [];
    const mem = m.cpu.memory;
    let held = null;
    if (!goOn) m.cpu.PC = version.start;
    // A pass with no key down is 4,284 to 5,257 cycles, and one that acts
    // on a key some thousands more at most. A halt fails at the next step.
    const end = m.cpu.cycles + passes * 20000;
    while (seen.length < passes) {
        assert.ok(m.cpu.cycles < end, `${version.file}: ${seen.length} passes of ${passes}, PC ${m.cpu.PC.toString(16)}`);
        if (m.cpu.PC === START_ROUTINE) {
            seen.push(hex(mem.slice(0x08, 0x10)) + ' ' + hex(mem.slice(version.table, version.table + 100)) + ' ' + hex(mem.slice(0x8f, 0x95)));
            at.push(m.cpu.cycles);
            const key = plan(seen.length - 1, mem) || null;
            keys.push(key);
            if (key !== held) {
                if (held) m.keyUp(held);
                if (key) m.keyDown(key);
                held = key;
            }
        }
        m.cpu.step();
    }
    return { seen, at, keys, m };
}

const tombolaBoth = (plan, passes) => ({
    original: tombolaGame(TOMBOLA_ORIGINAL, plan(), passes),
    amico: tombolaGame(TOMBOLA_AMICO, plan(), passes)
});

/** Both alike, pass for pass; the original's states. */
function sameTombola({ original, amico }, what) {
    assert.equal(firstDifference(original.seen, amico.seen), '', what);
    assert.equal(original.seen.length, amico.seen.length, what);
    return original.seen;
}

/** The words of a game, each once for as long as it stays. */
const wordsShown = (seen) => seen.map(tombolaWords).filter((word, i, all) => i === 0 || word !== all[i - 1]);

/** Each of `keys` held for `hold` passes in `every`, from pass `from`. */
const keysFrom = (from, keys, every = 30, hold = 15) => (pass) => {
    const i = Math.floor((pass - from) / every);
    return pass >= from && i < keys.length && (pass - from) % every < hold ? keys[i] : null;
};

/**
 * A plan of `keys` one after another, each held until the program acts on
 * it, which sets the held flag at $0D, and let go until a look sees no key
 * down, which clears it: so each is taken once, however rarely the keys
 * are looked at. Not RUN, whose new game clears the flag.
 */
const keysActedOn = (keys) => () => {
    let i = 0;
    let down = false;
    return (pass, mem) => {
        if (down && mem[0x0d]) {
            down = false;
            i++;
        } else if (!down && !mem[0x0d] && i < keys.length) {
            down = true;
        }
        return down ? keys[i] : null;
    };
};

/** Whether pass `i` of a game noted by tombolaGame acted on a key: it set the held flag at $0D. */
const actsOn = (seen, i) => seen[i].slice(10, 12) === '00' && seen[i + 1].slice(10, 12) === '01';

test('the electronic tombola plays as the original, pass for pass: VIA, 90 numbers drawn with F, FINE, and then every key', () => {
    // F held for 20 passes in 40 until all 90 are out, the last ones
    // needing more than one press; then each key in turn, B twice, so that
    // C still starts from the first number out; a number keyed and then F,
    // which shows FINE and forgets it; B and C through all 90 in the order
    // they came out, to U---; and a number keyed and then C, which shows
    // U--- and forgets it too.
    const keys = ['e', 'b', 'b', 'c', 'c', 'c', '4', '5', 'd', '9', '9', 'd', 'd', 'a', 'ArrowUp', '+', 'r', 'ArrowDown', '1',
        'c', 'f', '4', '5', 'f', 'd', 'b', ...Array(91).fill('c'), '4', '5', 'c', 'd', 'Enter', 'f', 'e', 'c', 'd'];
    const after = keysFrom(8000, keys);
    const seen = sameTombola(tombolaBoth(() => (pass) => (pass < 8000 ? (pass % 40 < 20 ? 'f' : null) : after(pass)),
        8000 + 30 * keys.length + 30), 'a game');
    const words = wordsShown(seen);
    assert.equal(words[0], 'UIA   ');
    // Each draw on the data digits, the four on the left dark; the 90
    // different, and in the table in the order they came out.
    const order = tombolaOrder(seen[7999]);
    assert.deepEqual([...order].sort((a, b) => a - b), Array.from({ length: 90 }, (_, i) => i + 1));
    assert.deepEqual(words.slice(1, 91), order.map((n) => '    ' + two(n)));
    // Then FINE, and each key's word: the count, P, the numbers in their
    // order, a number keyed and whether it is out, 00 with none keyed;
    // A, AD, +, REG and DA nothing; F again FINE; RUN a new game, a draw,
    // 01-E and the first number out again.
    const drawn = tombolaOrder(seen.at(-1))[0];
    assert.deepEqual(words.slice(91), ['FINE  ', '90-E  ', 'P     ', ...order.slice(0, 3).map((n) => two(n) + '    '),
        '04    ', '45    ', '45 i  ', '09    ', '99    ', '99 o  ', '00    ', '01    ', two(order[3]) + '    ', 'FINE  ',
        '04    ', '45    ', 'FINE  ', '00    ', 'P     ', ...order.map((n) => two(n) + '    '), 'U---  ',
        '04    ', '45    ', 'U---  ', '00    ',
        'UIA   ', '    ' + two(drawn), '01-E' + two(drawn), two(drawn) + '  ' + two(drawn), '00  ' + two(drawn)]);
});

test('the electronic tombola shows 56-E before the first number, U--- at C, 00 at D, as the original', () => {
    // A number keyed and then C, which shows U--- and forgets it, so that
    // D shows 00.
    const keys = ['e', 'c', 'd', '4', '5', 'c', 'd', 'b', 'c', 'f', 'e', 'c', 'c', 'b', 'c', '7', 'd', 'f', 'f', 'c', 'c', 'e'];
    const seen = sameTombola(tombolaBoth(() => keysFrom(10, keys), 10 + 30 * keys.length), 'before the first number');
    const [first, second, third] = tombolaOrder(seen.at(-1));
    assert.deepEqual(wordsShown(seen), ['UIA   ', '56-E  ', 'U---  ', '00    ', '04    ', '45    ', 'U---  ', '00    ',
        'P     ', 'U---  ', '    ' + two(first),
        '01-E' + two(first), two(first) + '  ' + two(first), 'U---' + two(first), 'P   ' + two(first),
        two(first) + '  ' + two(first), '07  ' + two(first), '07 ' + (first === 7 ? 'i' : 'o') + two(first),
        '    ' + two(second), '    ' + two(third), two(second) + '  ' + two(third), two(third) + '  ' + two(third),
        '03-E' + two(third)]);
});

/** The keys that take E to every count: E, then F and E in turn, and F and E once all are out. */
function everyCount() {
    const keys = ['e'];
    for (let n = 0; n <= 90; n++) keys.push('f', 'e');
    return keys;
}

/** The keys that ask D about every number, 00 to 99: its two digits, and D. */
function everyNumber() {
    const keys = [];
    for (let n = 0; n <= 99; n++) keys.push(...two(n), 'd');
    return keys;
}

const ODD = Array.from({ length: 45 }, (_, i) => 2 * i + 1);

/** Both with the even numbers out, as if drawn in order, and `keys` acted on one after another. */
const tombolaEvenOut = (keys, passes) => ({
    original: tombolaGame(TOMBOLA_ORIGINAL, keysActedOn(keys)(), passes, tombolaLeft(TOMBOLA_ORIGINAL, ODD), true),
    amico: tombolaGame(TOMBOLA_AMICO, keysActedOn(keys)(), passes, tombolaLeft(TOMBOLA_AMICO, ODD), true)
});

test('the electronic tombola shows at E every count from 0 to 90, and says at D for every number from 00 to 99 whether it is out, as the original', () => {
    const counted = sameTombola(tombolaBoth(keysActedOn(everyCount()), 3000), 'E at every count');
    const order = tombolaOrder(counted.at(-1));
    assert.equal(order.length, 90);
    assert.deepEqual(wordsShown(counted), ['UIA   ', '56-E  ',
        ...order.flatMap((n, i) => ['    ' + two(n), two(i + 1) + '-E' + two(n)]), 'FINE  ', '90-E  ']);
    // The even numbers out. A number keyed shows on the first two digits
    // as it is keyed, and D marks it; D on 00 is the digit 0 keyed.
    const asked = sameTombola(tombolaEvenOut(everyNumber(), 6000), 'D on every number');
    const words = ['UIA   '];
    for (let n = 0; n <= 99; n++) {
        words.push('0' + two(n)[0] + '    ', two(n) + '    ');
        if (n) words.push(two(n) + ' ' + (n % 2 === 0 && n <= 90 ? 'i' : 'o') + '  ');
    }
    assert.deepEqual(wordsShown(asked), words.filter((word, i) => i === 0 || word !== words[i - 1]));
});

test('the electronic tombola plays as the original under keys pressed at random, a game after another', () => {
    // Keys held from one pass to sixty, F most often, RUN now and then.
    const keys = ['f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd',
        'e', 'ArrowUp', 'ArrowDown', '+', 'r'];
    const plan = () => {
        let seed = 20261209;
        const random = (n) => {
            seed = (seed * 1103515245 + 12345) & 0x7fffffff;
            return (seed >>> 12) % n;
        };
        let until = 0;
        let key = null;
        return (pass) => {
            if (pass >= until) {
                key = key ? null : (random(300) === 0 ? 'Enter' : keys[random(keys.length)]);
                until = pass + 1 + random(60);
            }
            return key;
        };
    };
    const seen = sameTombola(tombolaBoth(plan, 30000), 'keys at random');
    const counts = seen.map((state) => parseInt(state.slice(8, 10), 16));
    assert.ok(Math.max(...counts) >= 60, 'a long game');
    // RUN, pressed now and then, starts a new game with numbers out: the
    // count goes back to 0 and the table is emptied.
    const games = seen.filter((state, i) => i > 0 && counts[i] === 0 && counts[i - 1] > 0
        && /^0+$/.test(state.split(' ')[1])).length;
    assert.ok(games >= 2, `${games} new games`);
    assert.ok(new Set(wordsShown(seen).map((word) => word.slice(0, 4))).size > 50, 'many words');
});

/** A board with every number out but `left`, as if drawn in order. */
function tombolaLeft(version, left) {
    const m = tombolaBoard(version);
    tombolaGame(version, () => null, 2, m);
    let order = 0;
    for (let n = 1; n <= 90; n++) if (!left.includes(n)) m.cpu.memory[version.table + n] = ++order;
    m.cpu.memory[0x0c] = order;
    return m;
}

/** Steps until START with the count at `walk`, just after a look at the keys on it. */
function untilWalk(m, walk) {
    stepUntil(m, () => m.cpu.PC === START_ROUTINE && m.cpu.memory[0x0f] === walk);
    return m.cpu.cycles;
}

test('the electronic tombola reads the keys only when the count is on a number not out: with one left, once in 0.43 s, as the original', () => {
    // "Può capitare di dover premere più di una volta il tasto F per
    // estrarre il numero."
    for (const version of [TOMBOLA_ORIGINAL, TOMBOLA_AMICO]) {
        const m = tombolaLeft(version, [45]);
        const first = untilWalk(m, 0x45);
        const round = untilWalk(m, 0x45) - first;
        assert.ok(round > 428000 && round < 431000, `${version.file}: ${round}`);
        // A key of a tenth of a second just after the look is lost, F or E.
        for (const key of ['f', 'e']) {
            const words = tombolaLetters(m.cpu.memory.slice(0x8f, 0x95));
            m.keyDown(key);
            tick(m, 100000);
            m.keyUp(key);
            untilWalk(m, 0x45);
            assert.equal(m.cpu.memory[0x0c], 89, `${version.file}, ${key}`);
            assert.equal(tombolaLetters(m.cpu.memory.slice(0x8f, 0x95)), words, `${version.file}, ${key}`);
        }
        // Held over the next look, it is taken.
        m.keyDown('f');
        tick(m, 450000);
        m.keyUp('f');
        tick(m, 100000);
        assert.equal(m.cpu.memory[0x0c], 90, version.file);
        assert.equal(tombolaLetters(m.cpu.memory.slice(0x8f, 0x95)), '    45', version.file);
    }
});

test('the electronic tombola, with all 90 out, takes a key up when it asks on the number out and down at the look for a new press, as the original', () => {
    // With all out both ask on the number out whether a key is down, and
    // forget a key acted on if none is, and then look at the keys. A key
    // held until it is acted on, let go at the next START and pressed again
    // 4,580 cycles later is up at the first and down at the second: a new
    // press, in that same pass. The review's smallest case, with C and 5.
    for (const [key, word, next, keyed] of [['c', '02    ', 3, 0x00], ['5', '55    ', 1, 0x55]]) {
        for (const version of [TOMBOLA_ORIGINAL, TOMBOLA_AMICO]) {
            const m = tombolaLeft(version, []);
            const mem = m.cpu.memory;
            stepUntil(m, () => m.cpu.PC === START_ROUTINE);
            m.keyDown(key);
            stepUntil(m, () => mem[0x0d] === 1);
            stepUntil(m, () => m.cpu.PC === START_ROUTINE);
            m.keyUp(key);
            m.cpu.run(4580);
            m.keyDown(key);
            stepUntil(m, () => m.cpu.PC === START_ROUTINE);
            assert.deepEqual([tombolaLetters(mem.slice(0x8f, 0x95)), mem[0x08], mem[0x09], mem[0x0d]], [word, next, keyed, 1],
                `${version.file}, ${key}`);
            // Held, it is not taken again.
            tick(m, 50000);
            assert.deepEqual([tombolaLetters(mem.slice(0x8f, 0x95)), mem[0x08], mem[0x09]], [word, next, keyed], `${version.file}, ${key}`);
        }
    }
});

test('the electronic tombola takes a key let go between its look at the keys and its read for F, and draws, as the original', () => {
    for (const version of [TOMBOLA_ORIGINAL, TOMBOLA_AMICO]) {
        const m = tombolaBoard(version);
        tombolaGame(version, (pass) => (pass >= 5 && pass < 20 ? 'f' : null), 40, m);
        assert.equal(m.cpu.memory[0x0c], 1, version.file);
        // The read is the monitor's key routine, after the program has
        // marked the key acted on; the 5 is let go as it starts.
        m.keyDown('5');
        stepUntil(m, () => m.cpu.PC === 0xff57 && m.cpu.memory[0x0d] === 1);
        m.keyUp('5');
        tick(m, 100000);
        assert.equal(m.cpu.memory[0x0c], 2, version.file);
        assert.equal(m.cpu.memory[0x09], 0, `${version.file}: the 5 was not keyed`);
        assert.match(tombolaLetters(m.cpu.memory.slice(0x8f, 0x95)), /^ {4}\d\d$/, version.file);
    }
});

/**
 * How long after a pass begins a key let go is taken for F, the fault
 * above: from the look that sees it down to the read that sees it up, in
 * cycles, at instruction boundaries. The first pass of a game, every
 * number in, so that the keys are looked at in it.
 */
function releaseGap(version, key) {
    const drawsAt = (d) => {
        const m = tombolaBoard(version);
        tombolaGame(version, () => null, 2, m);
        m.keyDown(key);
        m.cpu.run(d);
        m.keyUp(key);
        m.cpu.run(30000);
        return m.cpu.memory[0x0c] === 1;
    };
    let d = 0;
    while (!drawsAt(d)) {
        d += 40;
        assert.ok(d < 10000, `${version.file}, ${key}: never taken for F`);
    }
    let low = d - 40;
    let high = d;
    while (high - low > 1) {
        const mid = (low + high) >> 1;
        if (drawsAt(mid)) high = mid; else low = mid;
    }
    const from = high;
    low = d;
    high = d + 400;
    assert.equal(drawsAt(high), false);
    while (high - low > 1) {
        const mid = (low + high) >> 1;
        if (drawsAt(mid)) low = mid; else high = mid;
    }
    return high - from;
}

test('the electronic tombola takes a key let go for F in a gap of 107 to 277 cycles after its look, by the key, where the original\'s is 103 to 167', () => {
    // The look is the key routine, which works out the key's number before
    // it returns; the original's quick test does not.
    const gaps = {};
    for (const key of ['0', '7', 'e', 'r']) gaps[key] = [releaseGap(TOMBOLA_ORIGINAL, key), releaseGap(TOMBOLA_AMICO, key)];
    assert.deepEqual(gaps, { 0: [103, 107], 7: [135, 165], e: [167, 223], r: [167, 277] });
});

/**
 * The moments at which RUN, held from the third pass of a game, draws a
 * number when it is let go, as cycles from the press, found as releaseGap
 * finds its gap: the second and the third stretch of them, each [first,
 * last]. The first stretch is in the game under way; by the second, RUN
 * held has started a new game at every pass.
 */
function runWindows(version) {
    const drawsAt = (d) => {
        const m = tombolaBoard(version);
        tombolaGame(version, () => null, 2, m);
        m.keyDown('Enter');
        m.cpu.run(d);
        m.keyUp('Enter');
        m.cpu.run(30000);
        return m.cpu.memory[0x0c] === 1;
    };
    // The first moment from `low` to `high` that draws as `high` does.
    const edge = (low, high) => {
        const at = drawsAt(high);
        while (high - low > 1) {
            const mid = (low + high) >> 1;
            if (drawsAt(mid) === at) high = mid; else low = mid;
        }
        return high;
    };
    const windows = [];
    let d = 0;
    while (windows.length < 3) {
        while (!drawsAt(d)) {
            d += 100;
            assert.ok(d < 40000, `${version.file}: RUN let go never draws`);
        }
        const first = edge(d - 100, d);
        while (drawsAt(d + 100)) d += 100;
        const after = edge(d, d + 100);
        windows.push([first, after - 1]);
        // A pass is longer than 4,000 cycles.
        d = after + 4000;
    }
    return windows.slice(1);
}

test('the electronic tombola draws 09 for a RUN held and let go between a look at the keys and the read, at one moment in 26 where the original\'s is one in 38', () => {
    // Held, RUN starts a new game at every pass, and so is looked at and
    // read at every one; let go between the two, it is taken for F, and the
    // new game's first number comes out, 9, in place of VIA.
    const sizes = {};
    for (const version of [TOMBOLA_ORIGINAL, TOMBOLA_AMICO]) {
        const [[first, last], [next]] = runWindows(version);
        sizes[version.file] = [last - first + 1, next - first];
        const m = tombolaBoard(version);
        tombolaGame(version, () => null, 2, m);
        m.keyDown('Enter');
        m.cpu.run(first);
        m.keyUp('Enter');
        tick(m, 100000);
        assert.equal(tombolaLetters(m.cpu.memory.slice(0x8f, 0x95)), '    09', version.file);
        assert.equal(m.cpu.memory[0x0c], 1, version.file);
        assert.equal(m.cpu.memory[version.table + 9], 1, version.file);
    }
    // The moments and the pass with RUN held, which in the Amico version
    // is 696 cycles longer.
    assert.deepEqual(sizes, { 'tombola-0200.hex': [167, 6389], 'tombola.amico': [268, 7085] });
    assert.deepEqual(Object.values(sizes).map(([moments, pass]) => Math.round(pass / moments)), [38, 26]);
});

test('the electronic tombola shows on the displays what it writes, frame for frame, early in a game and with one number left', () => {
    const m = tombolaBoard(TOMBOLA_AMICO);
    tombolaGame(TOMBOLA_AMICO, (pass) => (pass >= 5 && pass < 20 ? 'f' : null), 40, m);
    const late = tombolaLeft(TOMBOLA_AMICO, [7]);
    for (const board of [m, late]) {
        for (let frame = 0; frame < 60; frame++) {
            tick(board, 16667);
            assert.equal(tombolaLetters(board.getDisplay()), tombolaLetters(board.cpu.memory.slice(0x8f, 0x95)), `frame ${frame}`);
        }
    }
});

test('the electronic tombola starts at 0200 with VIA, where the original starts at 0230, and a RUN still down starts it again', () => {
    for (const [version, address] of [[TOMBOLA_ORIGINAL, '0230'], [TOMBOLA_AMICO, '0200']]) {
        const m = tombolaBoard(version);
        tick(m);
        for (const key of ['ArrowUp', ...address]) press(m, key);
        // RUN held: each look at the keys sees it and starts a new game.
        m.keyDown('Enter');
        tick(m, 200000);
        assert.equal(m.cpu.PC >= 0x0200 && m.cpu.PC < 0x0400 || m.cpu.PC >= 0xfe00, true);
        assert.equal(tombolaLetters(m.cpu.memory.slice(0x8f, 0x95)), 'UIA   ', version.file);
        assert.equal(m.cpu.memory[0x0d], 0, version.file);
        // Let go away from a look at the keys, so that it is not taken for
        // F (the tests of that fault are above; runFrom(), which lets RUN go
        // 60,000 cycles after the press, lets it go in the Amico version's
        // gap).
        stepUntil(m, () => m.cpu.PC === START_ROUTINE);
        m.keyUp('Enter');
        tick(m, 200000);
        assert.equal(tombolaLetters(m.cpu.memory.slice(0x8f, 0x95)), 'UIA   ', version.file);
        tick(m, 16667);
        assert.equal(tombolaLetters(m.getDisplay()), 'UIA   ', version.file);
        assert.ok(m.cpu.memory[0x0f] >= 1 && m.cpu.memory[0x0f] <= 0x90, version.file);
    }
});

test('the electronic tombola is the size its top gives, below the vectors at 03FC, and keeps the number keyed in binary at $07, beside the original\'s in decimal at $09', () => {
    // So that like the original it needs no RAM expansion.
    const source = fs.readFileSync(path.join(EXAMPLES, 'tombola.amico'), 'utf8');
    const { origin, binary } = compile(source);
    const said = source.match(/^# \$09\. (\d+) bytes, below the vectors,/m);
    assert.ok(said, 'the size in the header');
    assert.equal(binary.length, Number(said[1]));
    assert.equal(binary.length, 498);
    assert.equal(origin, 0x0200);
    assert.ok(origin + binary.length <= 0x03fc, (origin + binary.length).toString(16));
    // The header's two places for the number keyed.
    assert.match(source, /the number keyed in binary at \$07, beside the original's in decimal at\n# \$09\./);
    const m = tombolaBoard(TOMBOLA_AMICO);
    const keyed = (keys) => {
        tombolaGame(TOMBOLA_AMICO, keysActedOn(keys)(), 40 * keys.length, m, true);
        return [m.cpu.memory[0x07], m.cpu.memory[0x09]];
    };
    m.cpu.PC = TOMBOLA_AMICO.start;
    assert.deepEqual(keyed(['4', '5']), [45, 0x45]);
    assert.deepEqual(keyed(['9', '9']), [99, 0x99]);
    assert.deepEqual(keyed(['0', '7']), [7, 0x07]);
});

test('the electronic tombola keeps the order the numbers came out in a page up, at $0110 + n, where the original has $10 + n', () => {
    const { original, amico } = tombolaBoth(() => (pass) => (pass % 40 < 20 && pass < 400 ? 'f' : null), 420);
    sameTombola({ original, amico }, 'ten draws');
    const out = (m, at) => [...m.cpu.memory.slice(at, at + 100)];
    assert.deepEqual(out(amico.m, 0x0110), out(original.m, 0x10));
    assert.equal(out(amico.m, 0x0110).filter((order) => order).length, 10);
    assert.deepEqual(out(amico.m, 0x0110).filter((order) => order).sort((a, b) => a - b), Array.from({ length: 10 }, (_, i) => i + 1));
    // The stack stays above it.
    assert.ok(amico.m.cpu.SP > 0x73 + 16, amico.m.cpu.SP.toString(16));
});

/** Pass lengths with no key down, as [number reached, the Amico version's less the original's]. */
function tombolaPaces(left) {
    const lengths = (version) => {
        const m = left ? tombolaLeft(version, left) : tombolaBoard(version);
        const { seen, at } = tombolaGame(version, () => null, 200, m, Boolean(left));
        // So that a board set up with numbers out is not started afresh.
        if (left) assert.equal(parseInt(seen.at(-1).slice(8, 10), 16), 90 - left.length);
        return seen.slice(1).map((state, i) => [parseInt(state.slice(14, 16), 10), at[i + 1] - at[i]]);
    };
    const original = lengths(TOMBOLA_ORIGINAL);
    const amico = lengths(TOMBOLA_AMICO);
    // The two count alike; line them up on the same number.
    const from = amico.findIndex(([n], i) => i > 0 && n === original[10][0] && amico[i + 1][0] === original[11][0]);
    return original.slice(10, 100).map(([n, cycles], i) => {
        assert.equal(amico[from + i][0], n);
        return [n, amico[from + i][1] - cycles, cycles];
    });
}

test('the electronic tombola keeps the original\'s time with no key down while a number is left, within ten cycles a pass but for the eight numbers after 90, up to 86 more, and a round within three thousandths; with all out 92 more, up to 171, and a round two hundredths longer', () => {
    const after90 = {};
    for (const left of [null, [45], []]) {
        const paces = tombolaPaces(left);
        assert.equal(paces.length, 90);
        // With all 90 out both ask twice a pass whether a key is down, and
        // the second time the key routine takes longer is not made up.
        const allOut = Boolean(left) && left.length === 0;
        let amico = 0;
        let original = 0;
        for (const [n, more, cycles] of paces) {
            if (n > 8 && allOut) assert.equal(more, 92, `${left}: ${n}`);
            else if (n > 8) assert.ok(Math.abs(more) <= 10, `${left}: ${n}, ${more}`);
            else assert.ok(more >= (allOut ? 92 : 0) - 10, `${left}: ${n}, ${more}`);
            amico += cycles + more;
            original += cycles;
        }
        const state = allOut ? 'all out' : 'left';
        after90[state] = Math.max(after90[state] ?? -Infinity, ...paces.filter(([n]) => n <= 8).map(([, more]) => more));
        if (allOut) assert.ok(Math.abs(amico / original - 1.02) < 0.001, `${left}: ${amico} against ${original}`);
        else assert.ok(Math.abs(amico / original - 1) < 0.003, `${left}: ${amico} against ${original}`);
        // The original's 11 cycles a unit, for the count's conversion, here
        // a wait: 90 takes 891 cycles more than 9 in both.
        const at = (n) => paces.find(([m]) => m === n);
        assert.equal(at(90)[2] + at(90)[1] - at(9)[2] - at(9)[1], at(90)[2] - at(9)[2]);
        assert.equal(at(90)[2] - at(9)[2], 891);
    }
    assert.deepEqual(after90, { left: 86, 'all out': 171 });
    // The first eight after 90 are each as long in the Amico version, where
    // in the original 1 is the shortest.
    const paces = tombolaPaces(null);
    const length = (n) => paces.find(([m]) => m === n).slice(1).reduce((a, b) => a + b, 0);
    const original = (n) => paces.find(([m]) => m === n)[2];
    for (let n = 2; n <= 8; n++) {
        assert.ok(Math.abs(length(n) - length(1)) <= 6, `${n}: ${length(n)} against ${length(1)}`);
        assert.ok(original(n) > original(1));
    }
});

/** How much longer pass `i` is in the Amico version than in the original. */
const passMore = ({ original, amico }, i) => (amico.at[i + 1] - amico.at[i]) - (original.at[i + 1] - original.at[i]);

/** Every key but RUN, which starts a new game at every pass it is held. */
const TOMBOLA_KEYS = [...'0123456789abcdef', 'ArrowUp', 'ArrowDown', '+', 'r'];

test('the electronic tombola keeps the original\'s time while a key is held and not acted on, from 71 cycles quicker to 184 slower while a number is left and up to 367 slower with all out, by the key and the number the count is on', () => {
    // Each key held for a round of the count and more, with none out, the
    // odd or the even numbers out, and all out, where both ask twice a pass
    // whether a key is down and the key routine's time depends on the key.
    const all = Array.from({ length: 90 }, (_, i) => i + 1);
    const even = ODD.map((n) => n + 1);
    const ranges = {};
    for (const key of TOMBOLA_KEYS) {
        for (const left of [all, ODD, even, []]) {
            const range = ranges[left.length ? 'left' : 'all out'] ??= [Infinity, -Infinity];
            const plan = (pass) => (pass >= 5 && pass < 105 ? key : null);
            const both = {
                original: tombolaGame(TOMBOLA_ORIGINAL, plan, 110, tombolaLeft(TOMBOLA_ORIGINAL, left), true),
                amico: tombolaGame(TOMBOLA_AMICO, plan, 110, tombolaLeft(TOMBOLA_AMICO, left), true)
            };
            const seen = sameTombola(both, `${key}, ${left.length} left`);
            assert.equal(seen.slice(5, 104).filter((state, i) => actsOn(seen, i + 5)).length, 1, `${key}, ${left.length} left`);
            for (let i = 5; i < 104; i++) {
                if (actsOn(seen, i)) continue;
                range[0] = Math.min(range[0], passMore(both, i));
                range[1] = Math.max(range[1], passMore(both, i));
            }
        }
    }
    assert.deepEqual(ranges, { left: [-71, 184], 'all out': [-55, 367] });
});

test('the electronic tombola takes from 2107 cycles less than the original to 1063 more for the pass that acts on a key, E and C with no number out, and up to 1182 more with all out, by the key', () => {
    // Each key once with none out; E at every count and F at every draw;
    // D on every number and every digit, the even numbers out; and all out,
    // drawn in order, B and C at every number, and every other key. With
    // all out the pass asks twice whether a key is down before it acts.
    const runs = [
        tombolaBoth(keysActedOn(['c', 'e', 'b', 'd', 'a', 'ArrowUp', 'ArrowDown', '+', 'r', '5', 'f']), 100),
        tombolaBoth(keysActedOn(everyCount()), 3000),
        tombolaEvenOut(everyNumber(), 6000),
        {
            original: tombolaGame(TOMBOLA_ORIGINAL, keysActedOn(['b', ...Array(92).fill('c'), ...TOMBOLA_KEYS])(), 600,
                tombolaLeft(TOMBOLA_ORIGINAL, []), true),
            amico: tombolaGame(TOMBOLA_AMICO, keysActedOn(['b', ...Array(92).fill('c'), ...TOMBOLA_KEYS])(), 600,
                tombolaLeft(TOMBOLA_AMICO, []), true)
        }
    ];
    const ranges = { left: {}, 'all out': {} };
    for (const both of runs) {
        const seen = sameTombola(both, 'the keys acted on');
        for (let i = 0; i + 1 < seen.length; i++) {
            if (!actsOn(seen, i)) continue;
            const key = /^\d$/.test(both.original.keys[i]) ? 'digit' : both.original.keys[i];
            const state = parseInt(seen[i].slice(8, 10), 16) === 90 ? 'all out' : 'left';
            const range = ranges[state][key] ??= [Infinity, -Infinity];
            range[0] = Math.min(range[0], passMore(both, i));
            range[1] = Math.max(range[1], passMore(both, i));
        }
    }
    assert.deepEqual(ranges, {
        left: {
            digit: [-81, 223], a: [-11, -11], b: [37, 37], c: [1063, 1063], d: [-1069, 41], e: [-2107, 74], f: [-736, 135],
            ArrowUp: [46, 46], ArrowDown: [55, 55], '+': [64, 64], r: [82, 82]
        },
        'all out': {
            digit: [-65, 263], a: [90, 90], b: [147, 147], c: [140, 1182], d: [169, 169], e: [-397, -397], f: [247, 250],
            ArrowUp: [196, 196], ArrowDown: [214, 214], '+': [298, 298], r: [268, 268]
        }
    });
});

test('the electronic tombola stops at HLT, and the RUN that takes it up again starts a new game unless it is up before the next look at the keys, as the original', () => {
    for (const version of [TOMBOLA_ORIGINAL, TOMBOLA_AMICO]) {
        const halted = () => {
            const m = tombolaBoard(version);
            tombolaGame(version, (pass) => (pass % 40 < 20 && pass < 200 ? 'f' : null), 220, m);
            assert.equal(m.cpu.memory[0x0c], 5, version.file);
            press(m, 'h');
            tick(m, 100000);
            // The monitor shows where it stopped: in START, which is most of a pass.
            assert.match(shown(m), /^FF[3-9]/, version.file);
            return m;
        };
        const m = halted();
        press(m, 'Enter');
        tick(m, 100000);
        assert.equal(tombolaLetters(m.cpu.memory.slice(0x8f, 0x95)), 'UIA   ', version.file);
        assert.equal(m.cpu.memory[0x0c], 0, version.file);
        // HLT stopped it in START, which the monitor's own showing upsets:
        // START keeps the digit it is on at $FC, which the monitor uses too,
        // and lights more digits before it returns. A RUN up 3 ms after the
        // monitor's RTI goes on with the game; one up 6 ms after it does not.
        for (const [after, count] of [[0, 5], [3000, 5], [6000, 0]]) {
            const g = halted();
            g.keyDown('Enter');
            stepUntil(g, () => g.cpu.PC === 0xfed9);
            g.cpu.step();
            g.cpu.run(after);
            g.keyUp('Enter');
            tick(g, 100000);
            assert.equal(g.cpu.memory[0x0c], count, `${version.file}, let go ${after} cycles after the RTI`);
        }
        // With one number left the keys are looked at once in 0.43 s. HLT
        // just after a look, and a RUN held a tenth of a second goes on with
        // the game: F over the next look draws the last number.
        const late = tombolaLeft(version, [45]);
        untilWalk(late, 0x45);
        press(late, 'h');
        press(late, 'Enter', 100000);
        assert.equal(late.cpu.memory[0x0c], 89, version.file);
        late.keyDown('f');
        tick(late, 450000);
        late.keyUp('f');
        tick(late, 100000);
        assert.equal(late.cpu.memory[0x0c], 90, version.file);
        assert.equal(tombolaLetters(late.cpu.memory.slice(0x8f, 0x95)), '    45', version.file);
    }
});

test('the electronic tombola leaves decimal mode clear at HLT, where the original leaves it set for the monitor to hand on', () => {
    const status = (version) => {
        const m = tombolaBoard(version);
        tombolaGame(version, (pass) => (pass % 40 < 20 && pass < 200 ? 'f' : null), 220, m);
        press(m, 'h');
        tick(m, 100000);
        return m.cpu.memory[0xfd];
    };
    assert.equal(status(TOMBOLA_ORIGINAL) & 0x08, 0x08);
    assert.equal(status(TOMBOLA_AMICO) & 0x08, 0);
});

/**
 * A board whose 8255 gives back on Port A, while it is an output, the
 * segments it drives, where the emulator reads the keys whatever its
 * direction (#88): a guess at a real chip, a stand-in.
 */
function latched(m) {
    const read = m._readPIA.bind(m);
    m._readPIA = (address) => ((address & 3) === 0 && !m.pia.portAInput ? m.pia.portA : read(address));
    return m;
}

test('the electronic tombola draws one number for an F held from a number ending in 8 on a board whose 8255 gave back its own pattern on Port A as an output, where the original would draw two', () => {
    // F from a pass that counts on to a number ending in 8, for a round and
    // more.
    const plan = () => {
        let from = null;
        return (pass, mem) => {
            if (from === null && pass > 5 && (mem[0x0f] & 0x0f) === 0) from = pass;
            return from !== null && pass < from + 120 ? 'f' : null;
        };
    };
    const original = tombolaGame(TOMBOLA_ORIGINAL, plan(), 200, latched(tombolaBoard(TOMBOLA_ORIGINAL)));
    const amico = tombolaGame(TOMBOLA_AMICO, plan(), 200, latched(tombolaBoard(TOMBOLA_AMICO)));
    assert.equal(tombolaOrder(original.seen.at(-1)).length, 2);
    assert.equal(tombolaOrder(original.seen.at(-1))[0] % 10, 8);
    assert.deepEqual(tombolaOrder(amico.seen.at(-1)), tombolaOrder(original.seen.at(-1)).slice(0, 1));
    // As the emulator reads the keys, both draw the one.
    const plain = tombolaBoth(plan, 200);
    sameTombola(plain, 'an F held');
    assert.deepEqual(tombolaOrder(plain.amico.seen.at(-1)), tombolaOrder(amico.seen.at(-1)));
    // With all 90 out, on a number out, the original asks with Port A an
    // output; the Amico version makes it an input first, as at every look,
    // and asks the key routine twice a pass, never the quick test.
    const asked = tombolaLeft(TOMBOLA_ORIGINAL, []);
    stepUntil(asked, () => asked.cpu.PC === 0xfeeb);
    assert.equal(asked.pia.portAInput, false);
    const reading = tombolaLeft(TOMBOLA_AMICO, []);
    let reads = 0;
    // From inside a call of START, ten passes.
    tombolaGame(TOMBOLA_AMICO, () => null, 1, reading, true);
    for (let pass = 0; pass < 10; pass++) {
        stepUntil(reading, () => {
            assert.notEqual(reading.cpu.PC, 0xfeeb);
            if (reading.cpu.PC === 0xff57) {
                reads++;
                assert.equal(reading.pia.portAInput, true);
            }
            return reading.cpu.PC === START_ROUTINE;
        });
    }
    assert.equal(reads, 20);
    // A C held there moves on one number, on either board, in both.
    for (const version of [TOMBOLA_ORIGINAL, TOMBOLA_AMICO]) {
        const m = tombolaLeft(version, []);
        for (const board of [m, latched(tombolaLeft(version, []))]) {
            let from = null;
            tombolaGame(version, (pass, mem) => {
                if (pass >= 5 && pass < 15) return 'b';
                if (from === null && pass > 30 && (mem[0x0f] & 0x0f) === 0) from = pass;
                return from !== null && pass < from + 120 ? 'c' : null;
            }, 200, board, true);
            assert.equal(board.cpu.memory[0x08], 2, version.file);
        }
    }
});

test('the electronic tombola takes a key pressed near the end after another is let go, on a board whose 8255 gave back its own pattern on Port A as an output, where the original would wait for a look that sees no key', () => {
    // On such a board the original, asking on a number out with Port A an
    // output, reads the last digit's pattern, a key down unless it is an 8,
    // and so never forgets a key let go there: only its look at the keys,
    // with Port A an input, does. With one number left, 20, E held over the
    // look and let go, and C pressed 0.13 s later and held over the next
    // look: the original stays at 89-E, and the Amico version, which makes
    // Port A an input to ask, shows the first number out. As the emulator
    // reads the keys, both do.
    const plan = () => {
        let phase = 0;
        let mark = 0;
        return (pass, mem) => {
            // The pass that counts on to 20, and looks.
            if (phase === 0 && mem[0x0f] === 0x12) phase = 1;
            // E acted on: 89-E.
            if (phase === 1 && mem[0x92] === 0x79) {
                phase = 2;
                mark = pass;
            }
            if (phase === 2 && pass >= mark + 30) phase = 3;
            if (phase === 3 && pass >= mark + 200) phase = 4;
            return phase === 1 ? 'e' : phase === 3 ? 'c' : null;
        };
    };
    const shows = {};
    for (const version of [TOMBOLA_ORIGINAL, TOMBOLA_AMICO]) {
        const { m, keys } = tombolaGame(version, plan(), 400, latched(tombolaLeft(version, [20])), true);
        assert.ok(keys.includes('e') && keys.includes('c') && keys.at(-1) === null, version.file);
        shows[version.file] = tombolaLetters(m.cpu.memory.slice(0x8f, 0x95));
    }
    assert.deepEqual(shows, { 'tombola-0200.hex': '89-E  ', 'tombola.amico': '01    ' });
    const plain = {
        original: tombolaGame(TOMBOLA_ORIGINAL, plan(), 400, tombolaLeft(TOMBOLA_ORIGINAL, [20]), true),
        amico: tombolaGame(TOMBOLA_AMICO, plan(), 400, tombolaLeft(TOMBOLA_AMICO, [20]), true)
    };
    assert.equal(tombolaWords(sameTombola(plain, 'E and then C, one left').at(-1)), '01    ');
});

// ---- 21 matchsticks -------------------------------------------------------

const MATCHSTICKS = 'matchsticks.amico';
const FIAMMIFERI = '21-fiammiferi-0200.hex';

/**
 * A game of 21 fiammiferi, noted at each call of the monitor's showing,
 * which both programs make in each of their loops: the three display
 * bytes, our move, the board's and what is left, and the wait's two
 * counts, at $EE and $0100. `plan` is [from, to, key]: the key is held from
 * one showing to another. `quick` cuts the wait short in both programs:
 * at a showing with more than one left in the round, 1 is put in both
 * counts. `poke` goes into memory first, and `pokeAt`, [showing, poke],
 * after that showing is noted. The cycles of the writes to $FB and $FA
 * are noted too: our move and the board's.
 */
function matchsticksGame(m, plan, showings, { quick = false, poke = {}, pokeAt = [-1, {}] } = {}) {
    for (const [at, value] of Object.entries(poke)) m.cpu.memory[Number(at)] = value;
    const moves = [];
    const write = m.cpu.write.bind(m.cpu);
    m.cpu.write = (address, value) => {
        if (address === 0xfb || address === 0xfa) moves.push([address, value, m.cpu.cycles]);
        return write(address, value);
    };
    m.cpu.PC = 0x0200;
    const seen = [];
    const at = [];
    const end = m.cpu.cycles + showings * 5000;
    while (seen.length < showings && m.cpu.cycles < end) {
        if (m.cpu.PC === SCAN) {
            const n = seen.length;
            for (const [from, to, key] of plan) {
                if (n === from) m.keyDown(key);
                if (n === to) m.keyUp(key);
            }
            const mem = m.cpu.memory;
            seen.push(hex([mem[0xfb], mem[0xfa], mem[0xf9], mem[0xee], mem[0x100]]));
            at.push(m.cpu.cycles);
            if (quick && mem[0x100] > 1) {
                mem[0x100] = 1;
                mem[0xee] = 1;
            }
            if (n === pokeAt[0]) for (const [address, value] of Object.entries(pokeAt[1])) mem[Number(address)] = value;
        }
        m.cpu.step();
    }
    return { m, seen, at, moves };
}

function matchsticksBoth(plan, showings, options) {
    return {
        original: matchsticksGame(boardWith(FIAMMIFERI), plan, showings, options),
        amico: matchsticksGame(amicoBoard(MATCHSTICKS), plan, showings, options)
    };
}

/** Our moves, one every `every` showings from showing 5, each key held two showings. */
const matchsticksPlan = (keys, every) => [...keys].map((key, i) => [5 + i * every, 7 + i * every, key]);

test('the 21 matchsticks plays as the original, showing for showing: the game won, a game lost, every other key, and a key held past the board\'s answer', () => {
    // The one game won, and a game lost; full waits, a move every 800
    // showings, the wait being 768.
    for (const [keys, last] of [['213333', '5afe00'], ['13333', 'dead01']]) {
        const { original, amico } = matchsticksBoth(matchsticksPlan(keys, 800), keys.length * 800 + 200);
        assert.equal(firstDifference(original.seen, amico.seen), '', keys);
        assert.equal(amico.seen.at(-1).slice(0, 6), last, keys);
    }
    // Every other key, then 2 held 1,000 showings, past the answer: a
    // second move of 2 at once. Then every other key again, which the
    // original now reads in decimal mode and the Amico version in binary.
    const others = ['0', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f', 'ArrowUp', 'ArrowDown', '+', 'Enter', 'r'];
    const plan = [...others.map((key, i) => [5 + i * 4, 7 + i * 4, key]), [100, 1100, '2'], ...others.map((key, i) => [1700 + i * 4, 1702 + i * 4, key])];
    const { original, amico } = matchsticksBoth(plan, 1900);
    assert.equal(firstDifference(original.seen, amico.seen), '');
    assert.equal(original.m.cpu.flags.D, 1);
    assert.equal(amico.seen[99].slice(0, 6), '000021');
    assert.equal(amico.seen[1699].slice(0, 6), '020313');
    assert.equal(amico.seen[1899].slice(0, 6), '020313', '21 less 2, 1, 2 and 3');
    // Started with AD 0200 RUN, RUN still down: 0000 21.
    const m = amicoBoard(MATCHSTICKS);
    runFrom(m, '0200');
    tick(m, 100000);
    assert.equal(shown(m), '000021');
});

test('the 21 matchsticks plays each of the 297 games the keys can play as the original, the wait cut short in both, and only 2 1 3 3 3 3 is won', () => {
    const ends = new Map();
    const play = (keys) => {
        const { original, amico } = matchsticksBoth(matchsticksPlan(keys, 12), keys.length * 12 + 20, { quick: true });
        assert.equal(firstDifference(original.seen, amico.seen), '', keys);
        const last = amico.seen.at(-1).slice(0, 6);
        if (last === 'dead01' || last === '5afe00') {
            ends.set(keys, last);
            return;
        }
        for (const key of '123') play(keys + key);
    };
    for (const key of '123') play(key);
    assert.equal(ends.size, 297);
    assert.deepEqual([...ends].filter(([, last]) => last === '5afe00').map(([keys]) => keys), ['213333']);
});

test('the 21 matchsticks reads $EAEA as the original: with a byte below A0 there both take 2 every time', () => {
    const keys = '2111111';
    for (const [bus, takes] of [[0x9f, '2'], [0xa0, null], [0xea, null]]) {
        const { original, amico } = matchsticksBoth(matchsticksPlan(keys, 12), keys.length * 12 + 20, { quick: true, poke: { 0xeaea: bus } });
        assert.equal(firstDifference(original.seen, amico.seen), '', bus.toString(16));
        const board = amico.moves.filter(([address, value]) => address === 0xfa && value < 4).map(([, value]) => value);
        if (takes) assert.deepEqual([...new Set(board)], [2]);
        else assert.ok(new Set(board).size > 1);
    }
});

test('the 21 matchsticks answers some 9,000 cycles later than the original\'s 3,265,477, three in a thousand; a pass of its loop for our key is 9 cycles longer, and a showing at the end 2 shorter', () => {
    const { original, amico } = matchsticksBoth(matchsticksPlan('13333', 800), 5 * 800 + 200);
    assert.equal(firstDifference(original.seen, amico.seen), '');
    // From the write of our move to the write of the board's.
    const taken = (moves, at) => moves.filter(([address, value]) => address === at && value >= 1 && value <= 3).map(([, , cycle]) => cycle);
    const answers = ({ moves }) => taken(moves, 0xfb).map((cycle, i) => taken(moves, 0xfa)[i] - cycle);
    // The original's answer is the same for every count; the Amico
    // version's is four cycles longer when the count less one has odd
    // tens, here at 20 and 14 left.
    assert.deepEqual(answers(original), Array(5).fill(3265477));
    const later = answers(amico).map((cycles, i) => cycles - answers(original)[i]);
    assert.deepEqual(later, [9002, 9002, 8998, 8998, 8998]);
    const per = ({ at }, from, to) => (at[to] - at[from]) / (to - from);
    assert.equal(per(original, 1, 4), 4404);
    assert.equal(per(amico, 1, 4), 4404 + 9);
    assert.equal(per(original, 4100, 4190), 4242);
    assert.equal(per(amico, 4100, 4190), 4242 - 2);
});

test('the 21 matchsticks leaves decimal mode clear at HLT, where the original leaves it set for the monitor to hand on; both lose the count, and the board then answers SAFE', () => {
    for (const [m, decimal] of [[boardWith(FIAMMIFERI), 0x08], [amicoBoard(MATCHSTICKS), 0x00]]) {
        runFrom(m, '0200');
        press(m, '2');
        tick(m, 4e6);
        m.keyDown('1');
        tick(m, 1e6);
        m.keyUp('1');
        assert.equal(hex([0xfb, 0xfa, 0xf9].map((a) => m.cpu.memory[a])), '010117');
        m.hlt();
        tick(m, 200000);
        assert.equal(m.cpu.memory[0xfd] & 0x08, decimal);
        assert.match(shown(m), /^FF4[89](88|D0)$/);
        press(m, 'Enter');
        tick(m, 4e6);
        assert.equal(shown(m), '5AFE00');
    }
});

test('the 21 matchsticks answers as the original from any count HLT can leave in $F9, 00 to FF, and ends SAFE as it does when it leaves 00 or 81 and more', () => {
    // HLT puts the byte at the halted address in the count; here every
    // byte is put there in the wait, which RUN then goes on with.
    const ends = { safe: [], dead: [] };
    for (let count = 0; count < 256; count++) {
        const { original, amico } = matchsticksBoth(matchsticksPlan('2', 12), 40, { quick: true, pokeAt: [6, { 0xf9: count }] });
        assert.equal(firstDifference(original.seen, amico.seen), '', count.toString(16));
        const last = amico.seen.at(-1).slice(0, 6);
        if (last === '5afe00') ends.safe.push(count);
        if (last.startsWith('dead')) ends.dead.push(count);
    }
    // From 82 up the board takes 1 or more and leaves 81 or more; from 80
    // and 81 it leaves 79 or 80, and the game goes on.
    assert.deepEqual(ends.safe, [0x00, 0x01, ...Array.from({ length: 0x7e }, (_, i) => 0x82 + i)]);
    assert.deepEqual(ends.dead, [0x02, 0x03, 0x04]);
});

test('the 21 matchsticks is the size its top gives, below the vectors at 03FC', () => {
    const source = fs.readFileSync(path.join(EXAMPLES, MATCHSTICKS), 'utf8');
    const { origin, binary } = compile(source);
    assert.equal(origin, 0x0200);
    assert.match(source, new RegExp(`^# ${binary.length} bytes against the original's 148,`, 'm'));
    assert.ok(origin + binary.length <= 0x03fc);
});

// ---- Master Mind -------------------------------------------------------------

// Where each starts: the original at 02A0, where it chooses, the Amico
// version at 0200.
const MIND_ORIGINAL = { file: 'master-mind-0200.hex', start: 0x02a0 };
const MIND_AMICO = { file: 'mastermind.amico', start: 0x0200 };
const mindBoard = ({ file }) => (file.endsWith('.hex') ? boardWith(file) : amicoBoard(file));
// SCAND1, the monitor's showing of the six digits from $F9-$FB. Both call
// it once a pass, while they choose and in the game, and nothing else calls
// it while they run, so a pass is from one call of it to the next.
const SCAND1 = 0xff0c;

/**
 * A run of the original or of the Amico version, from where each starts,
 * noted at each pass as it calls SCAND1: the original's bytes $00-$0D, the
 * guess, the number and the counts, and $F9-$FB, the six digits.
 * `plan(pass, mem)` names the key held through the pass, or nothing. A
 * halt fails at the next step, and a pass longer than any of theirs fails.
 */
function mindRun(version, plan, passes, m = mindBoard(version)) {
    const seen = [];
    const at = [];
    const mem = m.cpu.memory;
    let held = null;
    m.cpu.PC = version.start;
    let last = m.cpu.cycles;
    while (seen.length < passes) {
        assert.ok(m.cpu.cycles - last < 70000, `${version.file}: pass ${seen.length} too long, PC ${m.cpu.PC.toString(16)}`);
        if (m.cpu.PC === SCAND1) {
            seen.push(hex(mem.slice(0x00, 0x0e)) + ' ' + hex(mem.slice(0xf9, 0xfc)));
            at.push(m.cpu.cycles);
            last = m.cpu.cycles;
            const key = plan(seen.length - 1, mem) || null;
            if (key !== held) {
                if (held) m.keyUp(held);
                if (key) m.keyDown(key);
                held = key;
            }
        }
        m.cpu.step();
    }
    return { seen, at, m };
}
const mindBoth = (plan, passes) => ({
    original: mindRun(MIND_ORIGINAL, plan(), passes),
    amico: mindRun(MIND_AMICO, plan(), passes)
});
/** Both alike, pass for pass; the original's states. */
function sameMind({ original, amico }, what) {
    assert.equal(firstDifference(original.seen, amico.seen), '', what);
    return original.seen;
}
/** The six digits of a state noted by mindRun, as the displays show them. */
const mindShown = (state) => (state.slice(-2) + state.slice(-4, -2) + state.slice(-6, -4)).toUpperCase();
/** The number in a state noted by mindRun. */
const mindNumber = (state) => [5, 6, 7, 8].map((at) => Number(state.slice(2 * at, 2 * at + 2))).join('');
/**
 * C held from pass `choose` for three passes; then `keys`, each held three
 * passes and let go three. A key 'n0' to 'n3' is that digit of the number.
 */
const mindPlan = (choose, keys) => () => (pass, mem) => {
    if (pass < choose) return null;
    if (pass < choose + 3) return 'c';
    const i = Math.floor((pass - choose - 6) / 6);
    if (pass < choose + 6 || i >= keys.length || (pass - choose - 6) % 6 >= 3) return null;
    const key = keys[i];
    return key.startsWith('n') ? String(mem[5 + Number(key[1])]) : key;
};
/** The passes' lengths of a run, each from its call of SCAND1 to the next. */
const mindPasses = (run) => run.at.slice(1).map((t, i) => t - run.at[i]);

test('Master Mind plays as the original, pass for pass: the choice, C, guesses scored, every key, and the number found with 44', () => {
    const keys = ['1', '2', '3', '4', 'f', 'a', 'b', 'c', 'd', 'e', 'ArrowUp', 'ArrowDown', '+', 'Enter', 'r',
        '5', '6', '7', '8', '9', '0', 'f', 'f', 'n3', 'n2', 'n1', 'n0', 'f', 'n0', 'n1', 'n2', 'n3', 'f'];
    const seen = sameMind(mindBoth(mindPlan(200, keys), 200 + 6 + 6 * keys.length + 6), 'a game');
    // The choice, with 0000 00 on the digits; the number C found; the
    // guesses on the address digits; and the number, which scores 44.
    assert.equal(mindShown(seen[199]), '000000');
    const number = mindNumber(seen[210]);
    assert.equal(mindNumber(seen.at(-1)), number);
    assert.equal(new Set(number).size, 4);
    assert.equal(mindShown(seen.at(-1)), number + '44');
    // 1234 keyed and scored; the letters and function keys nothing; 567890
    // keyed, of which 7890 stays; and the number backwards, all four found
    // and none in its place.
    const shownAll = seen.map(mindShown);
    assert.ok(shownAll.includes('123400'));
    assert.ok(shownAll.some((word) => word.startsWith('7890')));
    assert.ok(shownAll.includes([...number].reverse().join('') + '04'));
});

test('Master Mind plays as the original under keys pressed at random, over games chosen at different moments', () => {
    const KEYS = [...'0123456789abcdef', 'ArrowUp', 'ArrowDown', '+', 'Enter', 'r'];
    let seed = 92;
    const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >>> 16) % n; };
    for (let game = 0; game < 6; game++) {
        const choose = 5 + random(240);
        // Each pass no key, or the key of the pass before, or a new one: a
        // digit, F, or any key.
        const presses = [null];
        for (let i = 1; i < 600; i++) {
            const r = random(10);
            presses.push(r < 4 ? null : r < 6 ? presses[i - 1] : r < 8 ? KEYS[random(10)] : r < 9 ? 'f' : KEYS[random(KEYS.length)]);
        }
        const plan = () => (pass) => (pass < choose ? null : pass < choose + 3 ? 'c' : presses[pass - choose - 3]);
        const seen = sameMind(mindBoth(plan, choose + 3 + presses.length), `game ${game}, C at pass ${choose}`);
        // Scored often, not always alike.
        assert.ok(new Set(seen.slice(choose + 3).map((state) => state.slice(-6, -4))).size >= 4, `game ${game}`);
    }
});

test('Master Mind chooses the original\'s number at every pass, a digit twice among them, and keeps its faults', () => {
    // Two rounds of the choice, 240 passes, each number at the same pass.
    const both = mindBoth(() => () => null, 360);
    const seen = sameMind(both, 'the choice');
    const numbers = seen.map(mindNumber);
    assert.deepEqual(numbers.slice(120, 240), numbers.slice(240, 360));
    // C at a pass that ends on 1222: no guess of four different digits
    // scores 44, and the number keyed scores 4A, as the original's do.
    const at = numbers.indexOf('1222');
    assert.ok(at > 0);
    const keys = ['1', '2', '3', '4', 'f', '1', '2', '2', '2', 'f', '2', '2', '2', '2', 'f'];
    const game = sameMind(mindBoth(() => (pass) => (pass < at ? null : mindPlan(0, keys)()(pass - at)), at + 6 + 6 * keys.length + 6), 'against 1222');
    const shownAll = game.map(mindShown);
    for (const word of ['123424', '12224A', '22223C']) assert.ok(shownAll.includes(word), word);
});

test('Master Mind takes a key let go for F in 116 to 277 cycles after its look, by the key, where the original\'s gap is 105 to 169', () => {
    // The look is the first read of the keys after SCAND1: the original's
    // JSR $FF2D at $0203, and here the second JSR $FF57 after a JSR $FF0C,
    // the game's, the first being the choice's. A pass that scores writes
    // the count of pairs alike at $0A.
    const { binary, origin } = compile(fs.readFileSync(path.join(EXAMPLES, 'mastermind.amico'), 'utf8'));
    const looks = [];
    for (let i = 0; i + 5 < binary.length; i++) {
        if (hex(binary.slice(i, i + 6)) === '200cff2057ff') looks.push(origin + i + 3);
    }
    assert.equal(looks.length, 2);
    const versions = [[MIND_ORIGINAL, 0x0203, [['1', 30, 134], ['9', 47, 183], ['e', 64, 232], ['r', 64, 232]]],
        [MIND_AMICO, looks[1], [['1', 27, 142], ['9', 76, 258], ['e', 125, 347], ['r', 125, 401]]]];
    for (const [version, look, gaps] of versions) {
        for (const [key, first, last] of gaps) {
            for (const [after, scores] of [[first - 1, false], [first, true], [last, true], [last + 1, false]]) {
                const { m } = mindRun(version, mindPlan(3, [])(), 12);
                stepUntil(m, () => m.cpu.PC === SCAND1);
                m.keyDown(key);
                stepUntil(m, () => m.cpu.PC === look);
                const start = m.cpu.cycles;
                while (m.cpu.cycles - start < after) m.cpu.step();
                m.keyUp(key);
                m.cpu.memory[0x0a] = 0xee;
                stepUntil(m, () => m.cpu.PC === SCAND1);
                assert.equal(m.cpu.memory[0x0a] !== 0xee, scores, `${version.file}: ${key} let go ${after} cycles after the look`);
            }
        }
    }
});

test('Master Mind starts at 0200, where the original starts at 02A0 and has its game at 0200; it is 436 bytes, below the vectors', () => {
    const { binary } = compile(fs.readFileSync(path.join(EXAMPLES, 'mastermind.amico'), 'utf8'));
    assert.equal(binary.length, 436);
    // AD 0200 RUN: here the choice, its digits flashing, from 0000 00; the
    // original's game, steady, with what the monitor left on the digits,
    // 0200 and its byte, as the first guess, and the number RAM holds,
    // 0000 on a board just cleared.
    const frames = {};
    const boards = { original: boardWith(MIND_ORIGINAL.file), amico: amicoBoard(MIND_AMICO.file) };
    for (const [name, m] of Object.entries(boards)) {
        runFrom(m, '0200');
        frames[name] = new Set();
        for (let i = 0; i < 30; i++) {
            tick(m, 16667);
            frames[name].add(shown(m));
        }
    }
    assert.deepEqual([...frames.original], ['020020']);
    assert.equal([...boards.original.cpu.memory.slice(5, 9)].join(''), '0000');
    assert.ok(frames.amico.has('      ') && frames.amico.has('000000'), [...frames.amico].join('|'));
});

test('Master Mind keeps the original\'s time while it chooses, within 431 cycles a pass and a round 0.9% longer; a pass of the game 79 cycles longer, 7 to 177 with a key held', () => {
    const both = mindBoth(() => () => null, 361);
    const original = mindPasses(both.original);
    const amico = mindPasses(both.amico);
    const more = amico.map((t, i) => t - original[i]);
    assert.ok(more.every((d) => d >= 153 && d <= 431), `${Math.min(...more)} to ${Math.max(...more)}`);
    assert.ok(original.every((t, i) => t < 40000 || amico[i] / t < 1.008));
    const round = (passes) => passes.slice(120, 240).reduce((sum, t) => sum + t, 0);
    assert.equal(round(original), 3714340);
    assert.equal(round(amico), 3747840);
    // C is read after each showing, so the number a showing holds is
    // chosen by a press in the pass before it: in both a digit twice 2.6%
    // of the time.
    for (const [run, passes] of [[both.original, original], [both.amico, amico]]) {
        const numbers = run.seen.map(mindNumber);
        let all = 0;
        let doubled = 0;
        for (let k = 121; k <= 240; k++) {
            all += passes[k - 1];
            if (new Set(numbers[k]).size < 4) doubled += passes[k - 1];
        }
        assert.ok(doubled / all > 0.0255 && doubled / all < 0.0265, String(doubled / all));
    }
    // In the game: with no key, with each key held and acted on, and held on.
    const KEYS = [...'0123456789abcdef', 'ArrowUp', 'ArrowDown', '+', 'Enter', 'r'];
    const keys = KEYS.flatMap((key) => ['1', '2', '3', '4', key]);
    const game = mindBoth(mindPlan(3, keys), 3 + 6 + 6 * keys.length);
    const passes = { original: mindPasses(game.original), amico: mindPasses(game.amico) };
    assert.equal(passes.original[12], 4332);
    assert.equal(passes.amico[12], 4411);
    const held = [];
    const acts = [];
    for (let k = 0; k < KEYS.length; k++) {
        const down = 3 + 6 + 6 * (5 * k + 4);
        acts.push(passes.amico[down] - passes.original[down]);
        held.push(passes.amico[down + 1] - passes.original[down + 1]);
    }
    assert.deepEqual([Math.min(...held), Math.max(...held)], [7, 177]);
    // With 1234 on the address digits: a digit 54 to 130 longer, a key
    // that does nothing 89 to 174, F 634.
    assert.deepEqual([Math.min(...acts.slice(0, 10)), Math.max(...acts.slice(0, 10))], [54, 130]);
    assert.deepEqual([Math.min(...acts.slice(10, 15), ...acts.slice(16)), Math.max(...acts.slice(10, 15), ...acts.slice(16))], [89, 174]);
    assert.equal(acts[15], 634);
    // Over every guess of four decimal digits F, and over every two digits
    // on the right every digit, as each guess is put on the address digits:
    // F 546 to 942 longer, a digit from 12 shorter to 262 longer.
    const acting = {};
    for (const version of [MIND_ORIGINAL, MIND_AMICO]) {
        const { m } = mindRun(version, mindPlan(3, [])(), 12);
        const act = (high, low, key) => {
            stepUntil(m, () => m.cpu.PC === SCAND1);
            m.cpu.memory[0xfb] = high;
            m.cpu.memory[0xfa] = low;
            m.keyDown(key);
            const start = m.cpu.cycles;
            m.cpu.step();
            stepUntil(m, () => m.cpu.PC === SCAND1);
            m.keyUp(key);
            const took = m.cpu.cycles - start;
            m.cpu.step();
            return took;
        };
        const two = (n) => parseInt(String(n).padStart(2, '0'), 16);
        acting[version.file] = { f: [], digit: [] };
        for (let n = 0; n < 10000; n++) acting[version.file].f.push(act(two(Math.floor(n / 100)), two(n % 100), 'f'));
        for (let n = 0; n < 100; n++) for (const key of '0123456789') acting[version.file].digit.push(act(0x12, two(n), key));
    }
    const span = (what) => {
        const more = acting['mastermind.amico'][what].map((t, i) => t - acting['master-mind-0200.hex'][what][i]);
        return [Math.min(...more), Math.max(...more)];
    };
    assert.deepEqual(span('f'), [546, 942]);
    assert.deepEqual(span('digit'), [-12, 262]);
});

test('Master Mind reads the keys with decimal mode clear and leaves it clear at HLT, where the original reads them in decimal and leaves it set for the monitor to hand on', () => {
    const results = {};
    for (const version of [MIND_ORIGINAL, MIND_AMICO]) {
        const { m } = mindRun(version, mindPlan(3, ['1', '2', '3', '4'])(), 3 + 6 + 24 + 3);
        // F as the key routine gives it to each: the original calls it
        // once, after its quick look; this one twice, to look and to read.
        m.keyDown('f');
        for (let calls = version === MIND_ORIGINAL ? 1 : 2; calls > 0; calls--) stepUntil(m, () => m.cpu.PC === 0xff57);
        const back = m.cpu.memory[0x100 + m.cpu.SP + 1] | (m.cpu.memory[0x100 + m.cpu.SP + 2] << 8);
        stepUntil(m, () => m.cpu.PC === back + 1);
        const f = m.cpu.A;
        m.keyUp('f');
        stepUntil(m, () => m.cpu.PC === SCAND1);
        // HLT in the showing of the digits, and RUN: the address it stopped
        // at is the guess in both, and F scores it, its F a digit that no
        // digit of the number is.
        stepUntil(m, () => m.cpu.PC === 0xff48);
        press(m, 'h');
        const stopped = shown(m).slice(0, 4);
        const status = m.cpu.memory[0xfd];
        press(m, 'Enter');
        m.cpu.memory[0xf9] = 0xee;
        press(m, 'f');
        const number = [...m.cpu.memory.slice(5, 9)];
        const guess = [0xf, 0xf, 4, 8];
        const score = (guess.filter((d, i) => d === number[i]).length << 4)
            | guess.reduce((pairs, d) => pairs + number.filter((n) => n === d).length, 0);
        const scored = m.cpu.memory[0xf9] === 0xee ? 'not' : 'scored';
        const right = shown(m).slice(4) === score.toString(16).padStart(2, '0').toUpperCase();
        // HLT where the address ends in F, RUN, and a digit: the F moves
        // along as a digit does.
        stepUntil(m, () => m.cpu.PC === 0xff4f);
        press(m, 'h');
        press(m, 'Enter');
        press(m, '5');
        results[version.file] = { f, decimal: status & 0x08, stopped, scored, score: right, moved: shown(m).slice(0, 4) };
    }
    assert.deepEqual(results, {
        'master-mind-0200.hex': { f: 0x15, decimal: 0x08, stopped: 'FF48', scored: 'scored', score: true, moved: 'F4F5' },
        'mastermind.amico': { f: 0x0f, decimal: 0, stopped: 'FF48', scored: 'scored', score: true, moved: 'F4F5' }
    });
});

test('Master Mind goes on as the original after RES, choosing again with the last guess turned round with the number', () => {
    // A game, 1234 scored; RES, and each started again where it starts:
    // the choice goes on from where the game left $00-$0D.
    const runs = {};
    for (const version of [MIND_ORIGINAL, MIND_AMICO]) {
        const { m } = mindRun(version, mindPlan(150, ['1', '2', '3', '4', 'f', '9', '8', 'f'])(), 150 + 6 + 48 + 6);
        m.res();
        tick(m, 50000);
        runs[version.file] = mindRun(version, mindPlan(100, ['5', '6', '7', '8', 'f'])(), 100 + 6 + 30 + 6, m);
    }
    const seen = sameMind({ original: runs['master-mind-0200.hex'], amico: runs['mastermind.amico'] }, 'after RES');
    // The guess's digits, $01-$04, turn with the number's while it chooses.
    assert.ok(new Set(seen.slice(0, 100).map((state) => state.slice(2, 10))).size > 1);
});

// ---- La corsa dei cavalli ----------------------------------------------------

// Where each keeps the original's twenty bytes: the original from $7C, the
// Amico version $40 higher, since Amico keeps its variables at $20-$7F.
const HORSES_ORIGINAL = { file: 'corsa-dei-cavalli-0200.hex', base: 0x7c };
const HORSES_AMICO = { file: 'horses.amico', base: 0xbc };
const horsesBoard = ({ file }) => (file.endsWith('.hex') ? boardWith(file) : amicoBoard(file));

/**
 * A race from $0200, with the five bytes the random numbers come from set
 * to `seed` if given. A step is noted when the horse's pace is written,
 * the last thing a step does in both: the horse, its place, pace and
 * broken, the six digits' patterns and the laps, from the twenty bytes.
 * `keys(n)` gives the keys to hold from the nth step to the next. Every
 * 16th showing the displays are noted, as the eye sees them; a showing
 * begins with the mode word 89 in both. To the showing after the race is
 * over, or `most` steps.
 */
function horsesRace(version, { seed, keys = () => [], most = Infinity, m = horsesBoard(version) } = {}) {
    const { base } = version;
    if (seed) m.cpu.memory.set(seed, base + 0x16);
    const steps = [];
    const seen = [];
    const showings = [];
    let stepped = null;
    let down = [];
    const hold = () => {
        const want = keys(steps.length);
        for (const key of down) if (!want.includes(key)) m.keyUp(key);
        for (const key of want) if (!down.includes(key)) m.keyDown(key);
        down = want;
    };
    const write = m.cpu.write.bind(m.cpu);
    m.cpu.write = (address, value) => {
        if (address === 0xfd03 && value === 0x89) showings.push(m.cpu.cycles);
        const done = write(address, value);
        // The paces are also written at the start, with the rest of the
        // twenty bytes, before the first showing.
        if (address >= base + 0x10 && address <= base + 0x12 && showings.length) stepped = address - base - 0x10;
        return done;
    };
    m.cpu.PC = 0x0200;
    hold();
    const start = m.cpu.cycles;
    let noted = 0;
    // The race is over when the laps go past 0, in the winner's step; it
    // is noted to the next showing.
    let over = null;
    // A horse steps at least once in 256 showings, some 1.1 million
    // cycles, and a race is some 31 million: a defect that stops the
    // steps, or the end, fails here rather than running for ever.
    let lastStep = start;
    while (steps.length < most && (over === null || showings.length === over)) {
        if (over === null && m.cpu.cycles - lastStep > 2e6) assert.fail(`no step for 2e6 cycles after ${steps.length} steps`);
        if (m.cpu.cycles - start > 1e8) assert.fail(`no end to the race in 1e8 cycles, ${steps.length} steps`);
        m.cpu.step();
        if (over === null && m.cpu.memory[base + 0x13] >= 0x80) over = showings.length;
        if (stepped !== null) {
            const mem = m.cpu.memory;
            const h = stepped;
            steps.push([h, (mem[base + 7 + h] << 24) >> 24, mem[base + 0x10 + h], mem[base + 0x0d + h], hex(mem.slice(base, base + 6)), mem[base + 0x13]].join(' '));
            stepped = null;
            lastStep = m.cpu.cycles;
            hold();
        }
        if (showings.length > noted) {
            noted = showings.length;
            if (noted % 16 === 0) seen.push(hex(m.getDisplay()));
        }
    }
    const cycles = m.cpu.cycles - start;
    for (const key of down) m.keyUp(key);
    // What the displays show when the race is over, which they go on
    // showing.
    if (steps.length < most) {
        tick(m, 100000);
        seen.push(hex(m.getDisplay()));
    }
    return { m, steps, seen, showings, cycles };
}

function horsesBoth(options) {
    const original = horsesRace(HORSES_ORIGINAL, options);
    const amico = horsesRace(HORSES_AMICO, options);
    assert.equal(firstDifference(original.steps, amico.steps), '', 'steps');
    assert.equal(original.steps.length, amico.steps.length);
    assert.equal(firstDifference(original.seen, amico.seen), '', 'displays');
    return { original, amico };
}

/** Five random bytes from a number. */
const horsesSeed = (n) => [n * 37, n * 11, n * 101, n * 7, n * 53].map((b) => b & 0xff);

test('La corsa dei cavalli plays as the original, step for step and on the displays: from RAM as the emulator clears it, and from other random bytes with keys held and let go, horses broken and mended', () => {
    const { amico } = horsesBoth({});
    // The bottom horse wins, at the 158th step; the barrier's 1 on the
    // right.
    assert.equal(amico.steps.length, 158);
    assert.equal(amico.steps.at(-1), '2 5 149 0 8080c080818e 255');
    assert.equal(amico.seen.at(-1), '00004000010e');
    // Players whipping now and then, one holding the whip down, and three
    // whipping without a pause, which breaks horses. Each from random
    // bytes of its own.
    const plans = [
        [1, (n) => (n % 3 ? ['c'] : ['4', 'd'])],
        [2, (n) => (n % 2 ? ['6', 'c', '4'] : [])],
        [1, (n) => (n > 40 && n < 120 ? ['r', 'Enter', '+'] : [])],
        [3, () => ['6']],
        [1, () => ['6', '5', '4']],
        [2, () => ['d', 'c', 'b']],
        // Two whipped and one left alone, which falls behind: at a lap it
        // is on the second digit, which the lap moves on too.
        [1, () => ['6', '5']]
    ];
    let broke = 0;
    let mended = 0;
    let lappedOnSecond = 0;
    plans.forEach(([seed, keys]) => {
        const { original } = horsesBoth({ seed: horsesSeed(seed), keys });
        let last = [0, 0, 0];
        // A step whose laps differ from the one before is a lap; the
        // track before it, its digits' patterns, shows who was where.
        original.steps.forEach((step, i) => {
            const [before, after] = [original.steps[i - 1], step].map((s) => s && s.split(' '));
            if (before && before[5] !== after[5] && before[4].slice(2, 4) !== '80') lappedOnSecond++;
        });
        for (const step of original.steps) {
            const [h, , , broken] = step.split(' ').map(Number);
            if (broken && !last[h]) broke++;
            if (!broken && last[h]) mended++;
            last[h] = broken;
        }
    });
    assert.ok(broke >= 8 && mended >= 8, `${broke} broken, ${mended} mended`);
    assert.ok(lappedOnSecond > 0, 'no lap with a horse on the second digit');
    // Started as the page has it, AD 0200 RUN: three horses on the left.
    const m = amicoBoard(HORSES_AMICO.file);
    runFrom(m, '0200');
    tick(m, 500000);
    assert.deepEqual(m.getDisplay(), [0x49, 0, 0, 0, 0, 0]);
});

test('La corsa dei cavalli whips the horse of the key\'s column, as the original does: the page\'s + and 4 the bottom horse, 6, D and REG the top, and the keys of the other four columns none', () => {
    const alone = horsesRace(HORSES_AMICO, { most: 30 }).steps;
    const whipped = {};
    for (const key of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f', 'ArrowUp', 'ArrowDown', '+', 'Enter', 'r']) {
        const { amico } = horsesBoth({ keys: () => [key], most: 30 });
        const first = amico.steps.findIndex((step, i) => step !== alone[i]);
        // The first step that differs is the horse whipped: its pace.
        whipped[key] = first < 0 ? 'none' : ['top', 'middle', 'bottom'][Number(amico.steps[first].split(' ')[0])];
    }
    assert.deepEqual(whipped, {
        0: 'none', 1: 'none', 2: 'none', 3: 'none', 4: 'bottom', 5: 'middle', 6: 'top',
        7: 'none', 8: 'none', 9: 'none', a: 'none', b: 'bottom', c: 'middle', d: 'top',
        e: 'none', f: 'none', ArrowUp: 'none', ArrowDown: 'none', '+': 'bottom', Enter: 'middle', r: 'top'
    });
});

test('La corsa dei cavalli takes Port A as an input before it looks at the keys, so its whips work on an 8255 that gives back the segments where the original\'s do nothing (#88)', () => {
    const keys = () => ['6', 'c', '4'];
    const plain = horsesRace(HORSES_AMICO, { keys, most: 60 }).steps;
    const original = horsesRace(HORSES_ORIGINAL, { keys, most: 60, m: latched(boardWith(HORSES_ORIGINAL.file)) }).steps;
    const amico = horsesRace(HORSES_AMICO, { keys, most: 60, m: latched(amicoBoard(HORSES_AMICO.file)) }).steps;
    // The Amico version races as on the emulator, whips and all.
    assert.equal(firstDifference(plain, amico), '');
    // The original, keys held or not, races alike: the segments it reads
    // back are its whips.
    const unheld = horsesRace(HORSES_ORIGINAL, { most: 60, m: latched(boardWith(HORSES_ORIGINAL.file)) }).steps;
    assert.equal(firstDifference(original, unheld), '');
    assert.notEqual(firstDifference(original, amico), '');
});

/**
 * When each looks at the keys for a step, in cycles from the start of the
 * showing: the read of the first row, Port B at 1. The original's TESTAS
 * also reads it once a showing, for nothing; that one is called from
 * $0221 and is left out.
 */
function horsesLooks(version, options) {
    const m = horsesBoard(version);
    let showing = 0;
    const looks = [];
    const write = m.cpu.write.bind(m.cpu);
    m.cpu.write = (address, value) => {
        if (address === 0xfd03 && value === 0x89) showing = m.cpu.cycles;
        return write(address, value);
    };
    const read = m._readPIA.bind(m);
    m._readPIA = (address) => {
        const back = m.cpu.memory[0x0100 + ((m.cpu.SP + 1) & 0xff)] | (m.cpu.memory[0x0100 + ((m.cpu.SP + 2) & 0xff)] << 8);
        const idle = version === HORSES_ORIGINAL && back === 0x0223;
        if ((address & 3) === 0 && m.pia.portB === 1 && !idle) looks.push(m.cpu.cycles - showing);
        return read(address);
    };
    const race = horsesRace(version, { ...options, m });
    return { looks, race };
}

test('La corsa dei cavalli looks at a horse\'s keys within 230 cycles of where the original does in a showing, before drawing the step\'s numbers where the original draws them first', () => {
    const options = { seed: horsesSeed(1), keys: () => ['6', '5', '4'] };
    const original = horsesLooks(HORSES_ORIGINAL, options);
    const amico = horsesLooks(HORSES_AMICO, options);
    assert.equal(original.looks.length, original.race.steps.length);
    assert.equal(amico.looks.length, amico.race.steps.length);
    const apart = original.looks.map((at, i) => amico.looks[i] - at);
    assert.ok(Math.max(...apart.map(Math.abs)) <= 230, `${Math.min(...apart)} to ${Math.max(...apart)}`);
    // Earlier than the original, which draws one number before it looks,
    // or two when a broken horse mends; later, where a step before it in
    // the showing took longer here.
    assert.ok(apart.some((d) => d < -100));
    assert.ok(apart.some((d) => d < -200));
    assert.ok(apart.some((d) => d > 0));
    // The steps are the same, broken horses among them.
    assert.equal(firstDifference(original.race.steps, amico.race.steps), '');
    assert.ok(original.race.steps.some((step) => step.split(' ')[3] === '255'));
});

test('La corsa dei cavalli shows the six digits in 4,235 cycles where the original takes 4,236, and the winner in 4,128 where it takes 4,191, and a race takes up to three ten-thousandths longer than the original, leaving the same numbers behind', () => {
    const showings = (version) => {
        const { showings: at } = horsesRace(version, { most: 60 });
        const lengths = at.slice(1).map((t, i) => t - at[i]);
        return { most: lengths.filter((l) => l < 4300), plain: Math.min(...lengths) };
    };
    const original = showings(HORSES_ORIGINAL);
    const amico = showings(HORSES_AMICO);
    assert.equal(original.plain, 4236);
    assert.equal(amico.plain, 4235);
    assert.ok(original.most.every((l) => l === 4236));
    assert.ok(amico.most.every((l) => l === 4235));
    for (const options of [{}, { seed: horsesSeed(2), keys: () => ['d', 'c', 'b'] }]) {
        const pair = horsesBoth(options);
        const ratio = pair.amico.cycles / pair.original.cycles;
        assert.ok(ratio > 1 && ratio < 1.0003, String(ratio));
        // The twenty bytes and the five the numbers come from, as the race
        // left them.
        const left = ({ m }, { base }) => hex(m.cpu.memory.slice(base, base + 0x1b));
        assert.equal(left(pair.amico, HORSES_AMICO), left(pair.original, HORSES_ORIGINAL));
        // When the race is over neither steps a horse, and the showings
        // are shorter: the race's note of each showing goes on.
        const frozen = ({ m, showings: at }) => {
            tick(m, 200000);
            const last = at.slice(-20);
            return new Set(last.slice(1).map((t, i) => t - last[i]));
        };
        assert.deepEqual([...frozen(pair.original)], [4191]);
        assert.deepEqual([...frozen(pair.amico)], [4128]);
    }
});

test('La corsa dei cavalli goes on with the showing HLT stopped from the digit it was at, where the original goes on from the one the monitor leaves at $FC, and may select a seventh digit that is not there', () => {
    // The original keeps the digit it is lighting in Y, which the
    // monitor's DD saves at $FC and takes back; the monitor's own showing
    // after HLT uses $FC too. Here the index is at $21, which it leaves.
    const selects = {};
    for (const version of [HORSES_ORIGINAL, HORSES_AMICO]) {
        for (const halt of [false, true]) {
            const m = horsesBoard(version);
            runFrom(m, '0200');
            const budget = m.cpu.cycles + 5e6;
            const until = (done) => {
                while (!done()) {
                    if (m.cpu.cycles > budget) assert.fail(`${version.file}: not reached, PC ${m.cpu.PC.toString(16)}`);
                    m.cpu.step();
                }
            };
            // Mid-race, while the third digit is lit, in the wait.
            until(() => m.cpu.memory[version.base + 7] === 2);
            const wait = version === HORSES_ORIGINAL ? 0xff48 : 0x0235;
            until(() => m.pia.portB === 0x0d && m.cpu.PC === wait);
            if (halt) {
                m.hlt();
                tick(m, 120000);
                // RUN: the monitor's RUNMOD at $FEC7, then back in the wait,
                // which in the original is DD's, the monitor's own too.
                m.keyDown('Enter');
                until(() => m.cpu.PC === 0xfec7);
                until(() => m.cpu.PC === wait);
                m.keyUp('Enter');
            }
            // The digits selected from there to the next showing.
            const seen = [];
            const write = m.cpu.write.bind(m.cpu);
            let next = false;
            m.cpu.write = (address, value) => {
                if (address === 0xfd01 && value >= 0x09) seen.push(value);
                if (address === 0xfd03 && value === 0x89) next = true;
                return write(address, value);
            };
            until(() => next);
            selects[`${version.file} ${halt ? 'HLT' : 'alone'}`] = hex(seen);
        }
    }
    assert.deepEqual(selects, {
        [`${HORSES_ORIGINAL.file} alone`]: '0f1113', [`${HORSES_ORIGINAL.file} HLT`]: '0f111315',
        [`${HORSES_AMICO.file} alone`]: '0f1113', [`${HORSES_AMICO.file} HLT`]: '0f1113'
    });
});

test('La corsa dei cavalli races on from where the numbers stopped after RES, as the original does', () => {
    const runs = {};
    for (const version of [HORSES_ORIGINAL, HORSES_AMICO]) {
        const first = horsesRace(version, {});
        first.m.res();
        tick(first.m, 50000);
        runs[version.file] = horsesRace(version, { m: first.m });
    }
    const original = runs[HORSES_ORIGINAL.file];
    const amico = runs[HORSES_AMICO.file];
    assert.equal(firstDifference(original.steps, amico.steps), '');
    assert.equal(original.steps.length, amico.steps.length);
    // Not the first race again.
    const again = horsesRace(HORSES_AMICO, {});
    assert.notEqual(firstDifference(again.steps, amico.steps), '');
});

test('La corsa dei cavalli is the size its top gives, below the vectors at 03FC', () => {
    const source = fs.readFileSync(path.join(EXAMPLES, HORSES_AMICO.file), 'utf8');
    const { origin, binary } = compile(source);
    assert.equal(origin, 0x0200);
    assert.match(source, new RegExp(`^# ${binary.length} bytes, where the original is 243:`, 'm'));
    assert.ok(origin + binary.length <= 0x03fc);
});

// ---- Target shooting -------------------------------------------------------

const TARGET = 'target.amico';
const TIRO = 'tiro-al-bersaglio-0200.hex';

/**
 * A game from $0200, noted pass by pass: both write the 8255's mode word
 * $89 once a pass, before they light the six digits, and the monitor's
 * SCAND1 does at each showing of the hits at the end. At each, the six
 * patterns written to Port A since the last, $D0-$D7 and the hits at $F9
 * are noted, and the cycle, and what the six digits showed since the
 * last, as the eye sees them, and what they show over the last sixtieth
 * of a second, as the page draws them. `plan` is [from, to, key]: the key is held
 * from one pass to another; a function for the key is called at `from`.
 * `poke` goes into memory first.
 */
function targetGame(m, plan, passes, poke = {}) {
    for (const [at, value] of Object.entries(poke)) m.cpu.memory[Number(at)] = value;
    const seen = [];
    const at = [];
    const shows = [];
    const eye = [];
    let patterns = [];
    const write = m.cpu.write.bind(m.cpu);
    m.cpu.write = (address, value) => {
        if (address === 0xfd03 && value === 0x89) {
            const n = seen.length;
            for (const [from, to, key] of plan) {
                if (n === from) typeof key === 'function' ? key(m) : m.keyDown(key);
                if (n === to) m.keyUp(key);
            }
            if (at.length) shows.push(hex(m.getDisplay(m.cpu.cycles - at[at.length - 1])));
            eye.push(hex(m.getDisplay()));
            const mem = m.cpu.memory;
            seen.push(`${hex(patterns)} ${hex(mem.slice(0xd0, 0xd8))} ${hex([mem[0xf9]])}`);
            at.push(m.cpu.cycles);
            patterns = [];
        }
        if (address === 0xfd00) patterns.push(value);
        return write(address, value);
    };
    m.cpu.PC = 0x0200;
    const end = m.cpu.cycles + passes * 14000;
    while (seen.length < passes && m.cpu.cycles < end) m.cpu.step();
    m.cpu.write = write;
    return { m, seen, at, shows, eye };
}

function targetBoth(plan, passes, poke) {
    return {
        original: targetGame(boardWith(TIRO), plan, passes, poke),
        amico: targetGame(amicoBoard(TARGET), plan, passes, poke)
    };
}

function sameTarget({ original, amico }, what = '') {
    assert.equal(amico.seen.length, original.seen.length, what);
    assert.equal(firstDifference(original.seen, amico.seen), '', what);
    // The patterns written are the same; so is what the board shows of
    // them, digit by digit, a pass at a time.
    assert.equal(firstDifference(original.shows, amico.shows), '', `${what} on the displays`);
}

/** Twenty shots, one every `every` passes from pass 311. */
const targetShots = (every = 64) => Array.from({ length: 20 }, (_, i) => [311 + every * i, 314 + every * i, i % 2 ? '7' : '5']);

test('target shooting plays as the original, pass for pass: a game of twenty shots, three of them hits, the end, and RUN again', () => {
    const plan = [...targetShots(), [1700, 1704, '5'], [1720, 1724, 'Enter']];
    const both = targetBoth(plan, 2000);
    sameTarget(both);
    const { m, seen } = both.amico;
    // The hits on the leftmost digit, all its segments lit, which is lit
    // last: a pass's patterns are noted at the next.
    const hits = seen.filter((pass) => pass.startsWith('0000000000ff')).length;
    assert.ok(hits >= 3 * 12, String(hits));
    assert.equal(seen[1699].slice(-2), '03');
    assert.equal(seen[1999].slice(-2), '00', 'RUN plays again');
    assert.match(seen[1999], / 13ff/, 'twenty shots again, none in flight');
    // Started with AD 0200 RUN, RUN still down: the digits dark, and the
    // end as the original's, 0000 and the hits.
    const keyed = amicoBoard(TARGET);
    runFrom(keyed, '0200');
    tick(keyed, 100000);
    assert.deepEqual(keyed.getDisplay(), [0, 0, 0, 0, 0, 0]);
    // Twenty shots, each when the last has gone.
    for (let shot = 0; shot < 20; shot++) {
        // A shot is gone 56 passes after its key.
        for (let pass = 0; keyed.cpu.memory[0xd1] < 0x80; pass++) {
            if (pass > 100) assert.fail(`shot ${shot} still in flight after 100 passes`);
            tick(keyed, 12763);
        }
        press(keyed, shot % 2 ? '7' : '5', 30000);
    }
    tick(keyed, 2e6);
    assert.match(shown(keyed), /^0000[0-9]{2}$/);
    assert.equal(m.cpu.memory[0xd0], 0x13);
});

test('target shooting keeps the original\'s faults: no shot for a function key, none for a key pressed while a shot flies, and a hit\'s shot stays with the target', () => {
    const plan = [
        // Each function key, then 5 held through a shot and long after.
        [20, 22, 'ArrowUp'], [30, 32, 'ArrowDown'], [40, 42, '+'], [50, 52, 'Enter'], [60, 62, 'r'],
        [100, 300, '5'],
        // 7 pressed while the shot flies and held until it is gone: no shot.
        [120, 200, '7'],
        // The hit: 5 again, and 7 while the shot goes on with the target.
        [311, 314, '5'], [362, 365, '7']
    ];
    const both = targetBoth(plan, 420);
    sameTarget(both);
    const { seen } = both.amico;
    const shotsLeft = (n) => seen[n].split(' ')[1].slice(0, 2);
    assert.equal(shotsLeft(99), '13', 'no function key fired');
    assert.equal(shotsLeft(299), '12', 'one shot for 5 held, none for 7');
    assert.equal(shotsLeft(419), '11', 'the hit; 7 during it did not fire');
    assert.equal(seen[419].slice(-2), '01');
});

test('target shooting keeps two more of the original\'s faults: a key held under another fires when the other is let go, and one pressed on the pass the twentieth shot leaves fires a twenty-first', () => {
    // 7 held under 5 reads as 5 until 5 is let go; then it fires.
    const masked = targetBoth([[10, 70, '5'], [20, 190, '7']], 200);
    sameTarget(masked);
    assert.equal(masked.amico.seen[199].split(' ')[1].slice(0, 2), '11');
    // The twentieth hits, and leaves with the target in pass 1611; a key
    // then fires again before the test for the end.
    const plan = Array.from({ length: 20 }, (_, i) => [343 + 64 * i, 346 + 64 * i, i % 2 ? '7' : '5']);
    const shots = (g) => g.seen.map((pass) => pass.split(' ')[1].slice(0, 4));
    const ends = targetBoth(plan, 1700);
    sameTarget(ends);
    assert.equal(shots(ends.amico).indexOf('ffff'), 1611);
    const more = targetBoth([...plan, [1610, 1613, '5']], 1700);
    sameTarget(more);
    assert.equal(shots(more.amico)[1611], 'fe06');
    assert.equal(shots(more.amico).indexOf('feff'), 1667);
});

test('target shooting counts the hits in decimal past 9, as the original does', () => {
    // Nine hits as a game would leave them, then the first target's hit.
    const plan = [[311, 314, '5'], [330, null, (m) => { m.cpu.memory[0xf9] = 0x09; }]];
    const both = targetBoth(plan, 380);
    sameTarget(both);
    assert.equal(both.amico.seen[379].slice(-2), '10');
});

test('target shooting plays as the original under keys pressed at random, every key, game after game', () => {
    let seed = 20261210;
    const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >>> 16) % n; };
    const keys = [...'0123456789abcdef', 'ArrowUp', 'ArrowDown', '+', 'r', 'Enter'];
    for (let game = 0; game < 4; game++) {
        const plan = [];
        for (let pass = 5; pass < 2900;) {
            const hold = 1 + random(30);
            plan.push([pass, pass + hold, keys[random(keys.length)]]);
            pass += hold + 1 + random(50);
        }
        sameTarget(targetBoth(plan, 3000), `game ${game}`);
    }
});

test('target shooting makes the original\'s targets from any bytes at $91-$96 and $D3-$D8 when RUN starts it, the carries of the sum among them', () => {
    let seed = 1980;
    const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >>> 16) % n; };
    const pokes = [];
    // The sum $92 + $95 + 1 + $96 at its edges: no carry, a carry from the
    // first sum, one from the 1, and $FF and $FF.
    for (const [r92, r95, r96] of [[0, 0, 0], [0x80, 0x80, 0x01], [0x7f, 0x80, 0x00], [0xff, 0xff, 0xff], [0x01, 0xfe, 0x40]]) {
        pokes.push({ 0x92: r92, 0x95: r95, 0x96: r96 });
    }
    for (let i = 0; i < 20; i++) {
        const poke = {};
        for (const at of [0x91, 0x92, 0x93, 0x94, 0x95, 0x96, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8]) poke[at] = random(256);
        pokes.push(poke);
    }
    const paces = new Set();
    for (const poke of pokes) {
        const both = targetBoth([], 700, poke);
        sameTarget(both, JSON.stringify(poke));
        for (const pass of both.amico.seen) paces.add(pass.split(' ')[1].slice(6, 8));
    }
    assert.ok(paces.size >= 12, [...paces].join(' '));
});

test('target shooting takes 12 to 40 cycles more than the original for a pass of the game, 105 to 122 more for one that makes a target, -1 to 5 more for the one that ends it, 2 more for a showing of the hits, and waits as long at the first digit as at any', () => {
    const more = { make: new Set(), other: new Set(), end: new Set(), finish: new Set() };
    let seed = 3;
    const random = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >>> 16) % n; };
    const keys = [...'0123456789abcdef', 'ArrowUp', 'ArrowDown', '+', 'r'];
    const atRandom = [];
    for (let pass = 5; pass < 2400;) {
        const hold = 1 + random(40);
        atRandom.push([pass, pass + hold, keys[random(keys.length)]]);
        pass += hold + 1 + random(60);
    }
    // 122: a target made from random bytes whose sum carries twice, with a
    // shot on the second digit and a key pressed as it is made, which the
    // review of 2026-12-10 found at random.
    const carries = [[326, 329, '5'], [371, null, (m) => m.cpu.memory.set([0xeb, 0xeb, 0xf9, 0xce, 0x69, 0xe4], 0x91)], [372, 380, '7']];
    for (const [plan, passes] of [[targetShots(), 2500], [targetShots(70), 2500], [atRandom, 2500], [carries, 380]]) {
        const { original, amico } = targetBoth(plan, passes);
        sameTarget({ original, amico });
        for (let i = 0; i + 1 < original.at.length; i++) {
            const extra = (amico.at[i + 1] - amico.at[i]) - (original.at[i + 1] - original.at[i]);
            const state = original.seen[i].split(' ')[1];
            const [shots, shot, target] = [0, 2, 4].map((at) => parseInt(state.slice(at, at + 2), 16));
            // From the pass whose shot leaves with none left, it is the end.
            if (shots >= 0x80 && shot >= 0x80) {
                // Before a showing of the hits, the last pass of the game,
                // whose six patterns come next.
                const last = original.seen[i + 1].split(' ')[0].length === 12;
                more[last ? 'finish' : 'end'].add(extra);
            } else {
                more[target === 0xff ? 'make' : 'other'].add(extra);
            }
        }
    }
    const range = (set) => [Math.min(...set), Math.max(...set)];
    // 40 is a hit with a key held, which keys at random do not always make.
    assert.equal(range(more.other)[0], 12);
    assert.ok(range(more.other)[1] >= 36 && range(more.other)[1] <= 40, String(range(more.other)));
    assert.deepEqual(range(more.make), [105, 122]);
    assert.deepEqual([...more.end], [2]);
    assert.deepEqual(range(more.finish), [-1, 5]);
    // The original's passes, for the top's numbers: 12,751 with no shot, no
    // key and no target on the digits.
    const { original } = targetBoth([], 380);
    assert.equal(original.at[2] - original.at[1], 12751);
    // The first pass. The original's first digit waits as long as $D8
    // says, which it never sets: 256 times round from 00, once from 01.
    // Every digit here waits 183 times.
    for (const [d8, waits] of [[0x00, [12751, 12763]], [0x01, [10711, 12763]]]) {
        const first = targetBoth([], 3, { 0xd8: d8 });
        assert.deepEqual([first.original, first.amico].map(({ at }) => at[1] - at[0]), waits, `$D8 ${d8}`);
    }
});

test('target shooting leaves decimal mode clear at HLT after a hit, where the original leaves it set for the monitor to hand on; both lose the hits, each to a byte of its own wait', () => {
    for (const [version, decimal, stops] of [[TIRO, 0x08, /^(028BD0|0289C6)$/], [TARGET, 0x00, /^(030CD0|030AA5|0308C6)$/]]) {
        const m = version === TIRO ? boardWith(TIRO) : amicoBoard(TARGET);
        targetGame(m, [[311, 314, '5']], 361);
        // The hit is at the last digit lit; then the wait while it is lit.
        const end = m.cpu.cycles + 1e6;
        while (m.cpu.memory[0xf9] === 0) {
            if (m.cpu.cycles > end) assert.fail(`${version}: no hit`);
            m.cpu.step();
        }
        tick(m, 600);
        assert.equal(m.cpu.flags.D << 3, decimal, version);
        m.hlt();
        tick(m, 200000);
        assert.equal(m.cpu.memory[0xfd] & 0x08, decimal, version);
        assert.match(shown(m), stops, version);
        press(m, 'Enter');
        tick(m, 100000);
        assert.notEqual(m.cpu.memory[0xf9], 0x01, version);
    }
});

test('target shooting hands decimal mode on at HLT when HLT stops the sum of a hit itself, as the original does; and stopped between the sum and its store, both keep the hit', () => {
    // Up to the first hit's instruction `at`: `after` runs it first.
    const stop = (version, at, after) => {
        const m = version === TIRO ? boardWith(TIRO) : amicoBoard(TARGET);
        // To the pass of the hit, which is at the last digit lit.
        targetGame(m, [[311, 314, '5']], 361);
        const end = m.cpu.cycles + 1e6;
        while (!at(m)) {
            if (m.cpu.cycles > end) assert.fail(`${version}: no hit`);
            m.cpu.step();
        }
        if (after) m.cpu.step();
        m.hlt();
        tick(m, 200000);
        return m;
    };
    const sed = (m) => m.cpu.PC < 0x0400 && m.cpu.memory[m.cpu.PC] === 0xf8;
    const store = (m) => m.cpu.PC < 0x0400 && m.cpu.memory[m.cpu.PC] === 0x85 && m.cpu.memory[m.cpu.PC + 1] === 0xf9;
    for (const [version, after] of [[TIRO, /^0278/], [TARGET, /^02E8/]]) {
        const m = stop(version, sed, true);
        assert.equal(m.cpu.memory[0xfd] & 0x08, 0x08, version);
        assert.match(shown(m), after, version);
    }
    for (const version of [TIRO, TARGET]) {
        const m = stop(version, store, false);
        assert.notEqual(m.cpu.memory[0xf9], 0x01, version);
        press(m, 'Enter');
        tick(m, 100000);
        assert.equal(m.cpu.memory[0xf9], 0x01, version);
    }
});

test('target shooting makes its first target in binary when RUN starts it in decimal mode, where the original makes it in decimal: the monitor hands that mode on from a program halted in it', () => {
    // The original calls its random routine before its CLD at $023A; an
    // Amico program starts with CLD. With $92 at 09 the sum is 0A in
    // binary, 10 in decimal: a target 10 or 8 digits from the left, every
    // 14 or 28 passes.
    const first = {};
    for (const version of [TIRO, TARGET]) {
        for (const decimal of [0x00, 0x08]) {
            const m = version === TIRO ? boardWith(TIRO) : amicoBoard(TARGET);
            m.cpu.memory[0x92] = 0x09;
            for (const key of ['ArrowUp', '0', '2', '0', '0']) press(m, key);
            m.cpu.memory[0xfd] = (m.cpu.memory[0xfd] & ~0x08) | decimal;
            press(m, 'Enter');
            tick(m, 30000);
            first[`${version} ${decimal ? 'decimal' : 'binary'}`] = hex([m.cpu.memory[0xd2], m.cpu.memory[0xd3]]);
        }
    }
    assert.deepEqual(first, {
        [`${TIRO} binary`]: '0a0e', [`${TIRO} decimal`]: '081c',
        [`${TARGET} binary`]: '0a0e', [`${TARGET} decimal`]: '0a0e'
    });
});

test('target shooting may show a digit of the hits a frame less than the original as RUN starts a new game, its first pass being longer', () => {
    // A pass at a time the two show the same; over the page's sixtieth of
    // a second, which reaches back into the hits, at the first pass after
    // RUN the original still shows the second digit of 0000 and here it is
    // dark. From these random bytes; from others the two agree.
    const plan = [...targetShots(), [1700, null, (m) => m.cpu.memory.set([0xb5, 0x90, 0x7d, 0xa7, 0xfd, 0x0a], 0x91)], [1720, 1724, 'Enter']];
    const { original, amico } = targetBoth(plan, 1760);
    sameTarget({ original, amico });
    const apart = [];
    original.eye.forEach((eye, i) => {
        if (eye !== amico.eye[i]) apart.push([i, eye, amico.eye[i]]);
    });
    assert.deepEqual(apart, [[1722, '003f3f3f3f4f', '00003f3f3f4f']]);
});

test('target shooting works in five bytes at $20-$24, the sum, its carry, two counts and a pattern, which the original leaves as they were', () => {
    const left = {};
    for (const version of [TIRO, TARGET]) {
        const m = version === TIRO ? boardWith(TIRO) : amicoBoard(TARGET);
        targetGame(m, [[311, 314, '5']], 400, { 0x20: 0xaa, 0x21: 0xaa, 0x22: 0xaa, 0x23: 0xaa, 0x24: 0xaa, 0x25: 0xaa });
        left[version] = hex(m.cpu.memory.slice(0x20, 0x26));
    }
    assert.equal(left[TIRO], 'aaaaaaaaaaaa');
    assert.match(left[TARGET], /^(?!aa)..(?!aa)..(?!aa)..(?!aa)..(?!aa)..aa$/);
});

test('target shooting is the size its top gives, below the vectors at 03FC', () => {
    const source = fs.readFileSync(path.join(EXAMPLES, TARGET), 'utf8');
    const { origin, binary } = compile(source);
    assert.equal(origin, 0x0200);
    assert.match(source, new RegExp(`^# ${binary.length} bytes against the original's 204,`, 'm'));
    assert.ok(origin + binary.length <= 0x03fc);
});

// ---- The electronic calculator -------------------------------------------

const CALCULATOR = 'calculator.amico';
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
/** Each started as its page says: the original at 04DC, the Amico version at 0200. */
function calcBoard(version) {
    const m = version === CALCOLATRICE ? boardWith(CALCOLATRICE) : amicoBoard(CALCULATOR);
    runFrom(m, version === CALCOLATRICE ? '04dc' : '0200');
    return m;
}
/** The keys one by one, names from CALC_KEYS and digits one at a time. */
const calcSplit = (keys) => keys.split(' ').filter(Boolean).flatMap((key) => (CALC_KEYS[key] ? [key] : [...key]));
/**
 * A key pressed, and the displays once they are lit and the same for
 * 50,000 cycles; a division that the original goes on with for ever
 * leaves them dark, which is given back after three million cycles.
 */
function calcPress(m, key) {
    press(m, CALC_KEYS[key] || key);
    let last = calcSeen(m);
    for (let n = 0; n < 60; n++) {
        tick(m, 50000);
        const now = calcSeen(m);
        if (now === last && now !== '      ') return now;
        last = now;
    }
    return last;
}
const calcKeys = (m, keys) => calcSplit(keys).map((key) => calcPress(m, key));
/** The same keys to both, from the start, and the displays compared after each. */
function sameCalc(keys) {
    const original = calcBoard(CALCOLATRICE);
    const amico = calcBoard(CALCULATOR);
    const split = calcSplit(keys);
    const seen = [];
    for (const [i, key] of split.entries()) {
        const want = calcPress(original, key);
        const got = calcPress(amico, key);
        assert.equal(got, want, `${keys}: after key ${i + 1}, ${key}`);
        seen.push(got);
    }
    return { original, amico, seen };
}
/**
 * The rounds of the original's division, at its check of the quotient at
 * $024B: `count` all of them, more than one for a quotient over 99999, and
 * `leftOver` those over 99999 with something left over, at $16-$18, which
 * the original divides again in front of the quotient and the Amico
 * version does not.
 */
function roundsOfDivision(m) {
    const rounds = { count: 0, leftOver: 0 };
    const step = m.cpu.step;
    m.cpu.step = () => {
        if (m.cpu.PC === 0x024b) {
            const at = m.cpu.memory;
            rounds.count++;
            if (at[0x19] * 65536 + at[0x1a] * 256 + at[0x1b] > 99999 && (at[0x16] | at[0x17] | at[0x18]) !== 0) rounds.leftOver++;
        }
        return step();
    };
    return rounds;
}

test('the electronic calculator shows what the original shows, key for key: the page\'s examples, every operation and key, the memory, OVR, Error and the signs', () => {
    for (const keys of [
        'CL SM 1 2 3456 +/- +/- + 1 =',
        'CL SM 8 + 9 : 2 x 10 = CL 4 x 2 = CL 19 : 5 = CL 31 : 6 = CL 1 : 2 = CL 19 +/- : 5 = CL 7 +/- + 4 = CL 5 + = CL 5 =',
        'CL SM 4 x 2 = 43 210 9 +/- +/- + 0 = - 32109 = : 5 =',
        // The page's example with the memory, to 22, and CL and CL SM.
        'CL SM 7 +/- + 4 = SM CL 9 +/- + 11 = MM CL 8 x 2 + 4 = : RM = +/- SM CL 15 AM CL 4 AM RM CL RM CL SM 5 RM 3 AM 5',
        'CL SM 99999 + 1 = CL 99999 +/- - 1 = CL 99999 + 0 = CL 316 x 316 = CL 317 x 316 = CL 99999 x 99999 = CL 4096 x 4096 =',
        'CL SM 5 : 0 = CL 2 + 3 = CL 0 : 0 = 7 8 CL 0 : 7 = CL 50000 : 10000 = CL 5 : 0 +/- = CL 0 +/- x 5 = CL 1 +/- : 2 =',
        'CL SM 99999 SM CL 1 AM RM CL 99999 SM CL 2 MM RM',
        'CL SM 99999 + 99999 = 7 x 3 - 1 = 9 : 7 = SM CL 123 x 45 MM RM CL 6 : 4 AM RM',
        // CL forgets the operation keyed, and keeps the memory.
        'CL SM 5 + 3 CL 4 = CL 7 x CL 2 = AM RM CL 9 - CL RM',
    ]) sameCalc(keys);
});

test('the electronic calculator keeps the original\'s faults, as the original shows them: a sum 256 out, a sum to 1048575 with no OVR, digits after a result, +/- twice, and AM and MM with an operation pending', () => {
    // From the original's own tests in tests/manual-games.test.js.
    for (const [keys, last] of [
        ['256 +/- + 1 =', '-  511'], ['1 - 257 =', '-    0'], ['512 +/- + 1000 =', '   232'], ['0 +/- - 0 =', '-  256'],
        ['256 +/- x 1 =', '-  256'], ['512 +/- : 2 =', '-  256'],
        ['99999 + 99999 =', ' 99998'], ['99999 + 99999 = - 99999 =', ' 99999'], ['70000 + 70000 =', ' 40000'],
        ['65535 + 65535 =', 'ovr   '], ['65536 + 65535 =', 'ovr   '], ['65536 + 65536 =', ' 31072'],
        ['9 x 1 = 48576 + 99999 =', ' 48575'], ['9 x 1 = 48577 + 99999 =', 'ovr   '],
        ['4 x 2 = 43', '   843'], ['4 x 2 = 43 210 9 +/-', '-32109'],
        ['5 +/- +/- + =', '     0'], ['5 +/- +/- + +/-', '     5'], ['5 +/- +/- + SM RM', '-    5'],
        ['5 + 3 AM', '     3'], ['5 + 3 AM RM', '     8'], ['2 SM CL 5 + 3 MM RM', '    16'],
    ]) {
        const { seen } = sameCalc('CL SM ' + keys);
        assert.equal(seen[seen.length - 1], last, keys);
    }
});

test('the electronic calculator shows what the original shows where the random keys seldom go: minus by minus, a sign\'s byte above 1, what OVR and Error leave, numbers of six digits, the edges of the faults, and what the top says is as there', () => {
    for (const [keys, last] of [
        // Minus by minus is plus, in a product, a quotient and MM.
        ['+/- x +/- =', '     0'], ['3 +/- x 2 +/- =', '     6'], ['6 +/- : 2 +/- =', '     3'], ['3 +/- SM CL 2 +/- MM RM', '     6'],
        // Less counts up the sign's byte of the number taken away, and the
        // result's sign goes into the byte the halving left.
        ['1 - +/- + =', '     0'], ['1 + +/- +/- = + =', '     0'], ['5 +/- + 0 =', '-    5'],
        // What OVR leaves: the number keyed last without its minus, and the
        // memory's sign's byte halved by an AM that is OVR. Error leaves the
        // sign's byte of the 0 keyed, so a 5 added after it is -251.
        ['99999 +/- - 1 = + 0 =', '     1'], ['99999 +/- SM CL 1 +/- AM RM', ' 99999'], [': +/- = + 5 =', '-  251'],
        ['99999 + 1 = 7', 'vr   7'], ['5 : 0 + 3 =', '     3'],
        // Six digits: a negative sum past a million, and one 256 out; a
        // multiple of 256 at each power of ten; a product past ten
        // million; a divisor of 100000; SM and RM of six digits; a product
        // by a number of six digits.
        ['9 x 1 = 99999 +/- - 2 =', '-    1'], ['9 x 1 = 99999 +/- - 193 =', '-99936'],
        ['1024 +/- + 1 =', '- 1279'], ['10240 +/- + 1 =', '-10495'], ['2 x 1 = 56000 +/- + 1 =', '-56255'],
        ['2 x 1 = 00000 x 50 =', 'ovr   '], ['1 x 1 = 00000 SM : RM =', '     1'], ['1 x 1 = 00000 SM CL RM', ' 00000'],
        ['99999 + 99999 = SM CL RM - 99999 =', ' 99999'], ['1 x 1 = 00001 SM CL 2 x RM =', 'ovr   '],
        // = with nothing pending leaves the count of digits as it was, and
        // CL twice keeps the memory.
        ['12345 = 6', ' 12345'], ['5 SM CL CL RM', '     5'],
        // AM and MM draw the display again, so 00 shows 0; Error shows no
        // sign, and +/- after it counts up the byte the division left.
        ['00 AM', '     0'], ['00 MM', '     0'], [': +/- = +/-', ' Error'], [': +/- +/- = +/-', '-Error'],
    ]) {
        const { seen } = sameCalc('CL SM ' + keys);
        assert.equal(seen[seen.length - 1], last, keys);
    }
});

test('the electronic calculator shows what the original shows under keys pressed at random, but where the original divides again a quotient over 99999 with something left over', () => {
    let seed = 95;
    const random = (n) => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return Math.floor((seed / 2147483648) * n);
    };
    const others = ['=', 'CL', '+', '-', 'x', ':', '+/-', 'SM', 'RM', 'AM', 'MM'];
    let compared = 0;
    let leftOver = 0;
    for (let sequence = 0; sequence < 24; sequence++) {
        const keys = Array.from({ length: 40 }, () => (random(100) < 45 ? String(random(10)) : others[random(11)]));
        const original = calcBoard(CALCOLATRICE);
        const amico = calcBoard(CALCULATOR);
        const rounds = roundsOfDivision(original);
        for (const [i, key] of keys.entries()) {
            rounds.leftOver = 0;
            const want = calcPress(original, key);
            const got = calcPress(amico, key);
            compared++;
            if (rounds.leftOver > 0) {
                // The one difference the top gives: the original divides
                // again what was left over, and the Amico version shows
                // OVR, or under AM and MM puts another number in the
                // memory, which shows only at a later RM. So the sequence
                // ends here, whatever the two show.
                assert.ok(got === want || got === 'ovr   ', `${keys.slice(0, i + 1).join(' ')}: ${want} against ${got}`);
                leftOver++;
                break;
            }
            assert.equal(got, want, keys.slice(0, i + 1).join(' '));
            // A division by 1 of a number over 99999 goes on for ever in
            // both, the digits dark, and no key is taken after it.
            if (want === '      ') break;
        }
    }
    assert.ok(compared > 900, String(compared));
    // These 24 sequences reach no quotient over 99999, so the allowance
    // above is for other seeds; the next test is the one for such
    // quotients.
    assert.equal(leftOver, 0);
});

test('the electronic calculator divides a quotient over 99999 again where nothing was left over, as the original does, for ever by 1, and shows OVR where something was, where the original goes on for ever or ends with a number that is no quotient; after CL both go on alike', () => {
    // Nothing left over: the same, key for key, the memory included.
    for (const [keys, last, count] of [
        ['2 x 1 = 00000 : 2 =', ' 50000', 2], ['8 x 1 = 00000 : 2 =', ' 50000', 4], ['9 x 1 = 99999 : 3 =', ' 37037', 3],
        ['1 x 1 = 999999 : 9 =', ' 12345', 2], ['2 x 1 = 00002 : 2 =', ' 50000', 2],
        ['AM 200000 : 2 AM RM', ' 50000', 2], ['1 AM 200000 : 2 MM RM', ' 50000', 2],
    ]) {
        const original = calcBoard(CALCOLATRICE);
        const rounds = roundsOfDivision(original);
        const want = calcKeys(original, 'CL SM ' + keys);
        assert.deepEqual(calcKeys(calcBoard(CALCULATOR), 'CL SM ' + keys), want, keys);
        assert.equal(want[want.length - 1], last, keys);
        assert.equal(rounds.count, count, keys);
        assert.equal(rounds.leftOver, 0, keys);
    }
    // Something left over: OVR, where the original goes on for ever or
    // ends with a number that is no quotient; under AM the divisor goes to
    // the memory, as after any OVR.
    for (const [keys, theirs, ours] of [
        ['1 x 1 = 739061 +/- : 3 =', '-38469', 'ovr   '],
        ['7 SM CL 1 x 1 = 739061 +/- : 3 AM RM', '-38462', '    10'], ['5 SM CL 99999 + 2 MM RM', '    10', '    10'],
    ]) {
        const original = calcBoard(CALCOLATRICE);
        const amico = calcBoard(CALCULATOR);
        const rounds = roundsOfDivision(original);
        const want = calcKeys(original, 'CL SM ' + keys);
        const got = calcKeys(amico, 'CL SM ' + keys);
        assert.equal(want[want.length - 1], theirs, keys);
        assert.equal(got[got.length - 1], ours, keys);
        if (theirs !== ours) assert.ok(rounds.leftOver > 0, keys);
        assert.deepEqual(calcKeys(amico, 'CL 99999 : 9 = 5 : 3 ='), calcKeys(original, 'CL 99999 : 9 = 5 : 3 ='));
    }
    // By 1 both divide for ever, the digits dark, until RES; and so does
    // the original by 2 for 200003, where the Amico version shows OVR.
    for (const [keys, ours] of [['99999 + 99999 = : 1 =', '      '], ['2 x 1 = 00003 : 2 =', 'ovr   ']]) {
        const original = calcBoard(CALCOLATRICE);
        const amico = calcBoard(CALCULATOR);
        const rounds = roundsOfDivision(original);
        calcKeys(original, 'CL SM ' + keys);
        calcKeys(amico, 'CL SM ' + keys);
        for (let second = 0; second < 10; second++) {
            tick(original, 1e6);
            tick(amico, 1e6);
            assert.ok(original.cpu.PC >= 0x0200 && original.cpu.PC < 0x0269, original.cpu.PC.toString(16));
            assert.equal(calcSeen(original), '      ', keys);
            assert.equal(calcSeen(amico), ours, keys);
        }
        assert.ok(rounds.count > 100, keys);
        assert.equal(rounds.leftOver > 0, ours !== '      ', keys);
        for (const m of [original, amico]) {
            m.res();
            tick(m, 100000);
            assert.match(calcSeen(m), /^[0-9A-F]{6}$/, keys);
        }
    }
});

test('the electronic calculator starts at 0200, where the original starts at 04DC, and keeps its numbers at $AE-$BB a digit to a byte, where the original keeps them at $20-$28 in pairs; both take the RUN that starts them for AM', () => {
    const { origin } = compile(fs.readFileSync(path.join(EXAMPLES, CALCULATOR), 'utf8'));
    assert.equal(origin, 0x0200);
    // The memory holding 1234 before RUN: the RUN still down is AM, which
    // adds the display, 0, to it.
    const original = boardWith(CALCOLATRICE, { 0x25: 0x00, 0x26: 0x00, 0x27: 0x12, 0x28: 0x34 });
    runFrom(original, '04dc');
    const amico = amicoBoard(CALCULATOR);
    amico.cpu.memory.set([0, 0, 1, 2, 3, 4, 0], 0xb5);
    runFrom(amico, '0200');
    for (const m of [original, amico]) {
        tick(m, 300000);
        assert.equal(calcSeen(m), '     0');
        assert.equal(calcPress(m, 'RM'), '  1234');
    }
    // A number and the memory, each in its own way, and the flag for a key
    // still down at $1D in both.
    calcKeys(original, 'CL 12345 +/- SM CL 678');
    calcKeys(amico, 'CL 12345 +/- SM CL 678');
    assert.equal(hex(original.cpu.memory.slice(0x20, 0x29)), '00000678' + 'ff' + '01012345');
    assert.equal(hex(amico.cpu.memory.slice(0xad, 0xbc)), '00' + '00000006070800' + '00010203040501');
    original.keyDown('1');
    amico.keyDown('1');
    tick(original, 100000);
    tick(amico, 100000);
    assert.equal(original.cpu.memory[0x1d], 1);
    assert.equal(amico.cpu.memory[0x1d], 1);
    // The RUN taken for AM leaves the count of digits at 6, as AM does, so
    // a first 7 goes after the 0.
    for (const version of [CALCOLATRICE, CALCULATOR]) assert.equal(calcPress(calcBoard(version), '7'), '    07', version);
});

test('the electronic calculator shows what the original shows when started on RAM that is not zeros, as a board has it at power-on or after another program', () => {
    const keys = 'CL SM 5 + 3 = CL 6 : 3 = CL 12 x 12 = CL 7 - 9 = SM CL RM';
    const want = calcKeys(calcBoard(CALCOLATRICE), keys);
    const filled = {};
    for (let at = 0x1e; at <= 0xef; at++) if (at < 0xb5 || at > 0xbb) filled[at] = 0xa7;
    // The millions of the first number and of the quotient, which nothing
    // else clears, and all of page zero from $1E but the memory.
    for (const bytes of [{ 0xc3: 9 }, { 0xd9: 9 }, filled]) {
        const amico = amicoBoard(CALCULATOR);
        for (const [at, value] of Object.entries(bytes)) amico.cpu.memory[Number(at)] = value;
        runFrom(amico, '0200');
        assert.deepEqual(calcKeys(amico, keys), want, Object.keys(bytes).join(' '));
    }
});

/** Where the Amico version shows the displays before a look, and reads the key it has seen. */
function calcPlaces() {
    const { assembly } = compile(fs.readFileSync(path.join(EXAMPLES, CALCULATOR), 'utf8'));
    const lines = assembly.split('\n');
    const at = (line) => parseInt(line.match(/; \$([0-9A-F]{4})/)[1], 16);
    return { top: at(lines.find((line) => line.includes('JSR $FF7E'))), read: at(lines.filter((line) => line.includes('JSR $FF57')).pop()) };
}
const calcPlacesOf = (version) => (version === CALCOLATRICE ? { top: 0x04e2, read: 0x0518 } : calcPlaces());
/** Steps to an address, failing past `most` cycles. */
function calcUntil(m, address, most) {
    const start = m.cpu.cycles;
    while (m.cpu.PC !== address) {
        assert.ok(m.cpu.cycles - start < most, `not at $${address.toString(16)} within ${most} cycles`);
        m.cpu.step();
    }
}
/**
 * From the top of a pass, a key down: the cycles of the pass before it is
 * seen, to its read, to the first showing after it, and whether the
 * displays were dark then.
 */
function calcTimes(version, keys, key) {
    const m = calcBoard(version);
    calcKeys(m, keys);
    const { top, read } = calcPlacesOf(version);
    calcUntil(m, top, 100000);
    const times = { pass: null, read: null, shown: null, dark: false };
    // A pass with no key down, from the top round to it.
    const from = m.cpu.cycles;
    m.cpu.step();
    calcUntil(m, top, 100000);
    times.pass = m.cpu.cycles - from;
    const down = m.cpu.cycles;
    m.keyDown(CALC_KEYS[key] || key);
    while (times.shown === null) {
        assert.ok(m.cpu.cycles - down < 400000, `${keys} ${key}: no showing`);
        m.cpu.step();
        if (m.cpu.PC === read && times.read === null) times.read = m.cpu.cycles - down;
        if (m.cpu.PC === top && times.read !== null) {
            times.shown = m.cpu.cycles - down;
            times.dark = m.getDisplay(4000).every((p) => p === 0);
        }
    }
    return times;
}

test('the electronic calculator looks at the keys every 4,312 cycles where the original looks every 4,217, reads a key that goes down as a look begins 12.7 to 13.0 ms after, by the key, where the original reads it at 12.6, and shows its digit at 40.5 to 40.9 ms, where the original shows it at 40.7 to 40.8, the digits dark between', () => {
    const reads = { [CALCOLATRICE]: [], [CALCULATOR]: [] };
    const shows = { [CALCOLATRICE]: [], [CALCULATOR]: [] };
    for (let digit = 0; digit < 10; digit++) {
        for (const version of [CALCOLATRICE, CALCULATOR]) {
            const times = calcTimes(version, 'CL', String(digit));
            assert.equal(times.pass, version === CALCOLATRICE ? 4217 : 4312, version);
            reads[version].push(times.read);
            shows[version].push(times.shown);
            // From the read to the showing the digits are dark, the
            // original's pause; the original lights an 8 or a 9 a little
            // before the showing this measures.
            if (version === CALCULATOR || digit < 8) assert.ok(times.dark, `${version} ${digit}`);
        }
    }
    // Within the figures the top gives, to a twentieth of a millisecond:
    // a byte more or less in the program moves them by a few cycles.
    const within = (list, least, most) => list.forEach((cycles) => assert.ok(cycles > least - 50 && cycles < most + 50, `${list}`));
    within(reads[CALCOLATRICE], 12600, 12650);
    within(reads[CALCULATOR], 12700, 13000);
    within(shows[CALCOLATRICE], 40700, 40850);
    within(shows[CALCULATOR], 40500, 40900);
    // The 7, as the top gives it: read at 12.9 ms against 12.6, and shown
    // at 40.8 ms in both.
    within([reads[CALCULATOR][7]], 12900, 12900);
    within([shows[CALCULATOR][7], shows[CALCOLATRICE][7]], 40800, 40800);
});

test('the electronic calculator loses a key let go before its third look and takes one held as one press, as the original, at nearly the same moments: a key down for 10,000 to 13,000 cycles is taken as often in both, give or take one moment in fifteen', () => {
    const holds = [8000, 10000, 12000, 13000, 2e6];
    const taken = {};
    for (const version of [CALCOLATRICE, CALCULATOR]) {
        taken[version] = holds.map((hold) => {
            let count = 0;
            for (let when = 0; when < 4300; when += 300) {
                const m = calcBoard(version);
                calcKeys(m, 'CL');
                tick(m, when);
                m.keyDown('7');
                tick(m, hold);
                m.keyUp('7');
                tick(m, 200000);
                if (calcSeen(m) === '     7') count++;
            }
            return count;
        });
    }
    assert.deepEqual(taken[CALCOLATRICE], [0, 4, 11, 15, 15]);
    holds.forEach((hold, i) => assert.ok(Math.abs(taken[CALCULATOR][i] - taken[CALCOLATRICE][i]) <= 1, `${hold}: ${taken[CALCULATOR]}`));
    assert.equal(taken[CALCULATOR][0], 0);
    assert.equal(taken[CALCULATOR][4], 15);
});

test('the electronic calculator takes a key that bounces, down, up and down again, as the original does, at nearly the same moments: two short presses are lost, one let go for about a look and held is mostly passed over as still down, and one let go for two looks is taken', () => {
    // [down, up, down] in cycles, at fifteen moments of a look, and how
    // many of the fifteen end with a 7 shown.
    const patterns = [[8000, 100000, 8000], [8000, 4500, 100000], [6000, 3000, 100000], [8000, 9000, 100000]];
    const taken = {};
    for (const version of [CALCOLATRICE, CALCULATOR]) {
        taken[version] = patterns.map(([down, up, again]) => {
            let count = 0;
            for (let when = 0; when < 4300; when += 300) {
                const m = calcBoard(version);
                calcKeys(m, 'CL');
                tick(m, when);
                m.keyDown('7');
                tick(m, down);
                m.keyUp('7');
                tick(m, up);
                m.keyDown('7');
                tick(m, again);
                m.keyUp('7');
                tick(m, 200000);
                const seen = calcSeen(m);
                assert.ok(seen === '     0' || seen === '     7', `${version} ${down} ${up} ${again} ${when}: ${seen}`);
                if (seen === '     7') count++;
            }
            return count;
        });
    }
    assert.deepEqual(taken[CALCOLATRICE], [0, 1, 4, 15]);
    patterns.forEach((pattern, i) => assert.ok(Math.abs(taken[CALCULATOR][i] - taken[CALCOLATRICE][i]) <= 1, `${pattern}: ${taken[CALCULATOR]}`));
});

test('the electronic calculator takes a sum up to some 4 ms less than the original and AM up to 17 ms less, but a sum that is OVR up to 4 ms more; a product, a quotient and AM or MM with an operation pending up to 0.10 s, 0.11 s and 0.17 s, against 0.07, 0.06 and 0.09; and 0.02 to 0.06 s for each further round of a quotient over 99999, against 4 ms', () => {
    // The times are from the key going down to the result shown, and are
    // held to the figures the top gives, not to the cycle: a byte more or
    // less in the program moves them by a few cycles. The longest cases
    // were found by search; this holds them, not that none is longer.
    const shown = (version, keys, key) => calcTimes(version, 'CL SM ' + keys, key).shown;
    const sums = [
        ['9 + 9', '=', 0, 4500], ['9 - 9', '=', 0, 4500], ['99999 +/- + 99999 +/-', '=', 0, 4500], ['0 + 99986', '=', 3000, 4500],
        ['99744 +/- SM CL 99744 +/- +', 'AM', 15000, 18000],
        // OVR, which the original finds sooner.
        ['99915 - 842 +/-', '=', -4500, -3000], ['50000 +', '=', -4500, 0],
    ];
    for (const [keys, key, least, most] of sums) {
        const less = shown(CALCOLATRICE, keys, key) - shown(CALCULATOR, keys, key);
        assert.ok(less > least && less < most, `${keys} ${key}: ${less} cycles less`);
    }
    // The longest, in seconds to the hundredth, the original's then the
    // Amico version's: products, the second the memory's 999999 by the
    // display's under MM; quotients; AM and MM with an operation pending,
    // a quotient the longest; and a quotient over 99999 divided again,
    // four rounds, the longest, and under MM.
    const seconds = (cycles) => (cycles / 1e6).toFixed(2);
    for (const [keys, key, original, amico] of [
        ['CL 99999 x 99999', '=', '0.05', '0.09'], ['1 x 1 = 999999 SM', 'MM', '0.07', '0.10'],
        ['CL 99999 : 1', '=', '0.05', '0.11'], ['1 x 1 = 999999 : 99999', '=', '0.06', '0.06'],
        ['1 x 1 = 999999 SM CL 99999 x 9', 'MM', '0.07', '0.12'],
        ['1 x 1 = 999999 SM CL 99999 : 1', 'MM', '0.08', '0.17'], ['CL 99999 SM CL 99999 :', 'MM', '0.09', '0.11'],
        ['9 x 1 = 99936 : 2', '=', '0.07', '0.25'], ['1 x 1 = 999999 SM CL 9 x 1 = 99936 : 2', 'MM', '0.09', '0.31'],
    ]) {
        assert.equal(seconds(shown(CALCOLATRICE, keys, key)), original, `${keys} ${key}, the original`);
        assert.equal(seconds(shown(CALCULATOR, keys, key)), amico, `${keys} ${key}`);
    }
    // A round more: 800000 : 2 is four rounds, 200000 : 2 two.
    const rounds = (version) => (shown(version, '8 x 1 = 00000 : 2', '=') - shown(version, '2 x 1 = 00000 : 2', '=')) / 2;
    assert.ok(Math.abs(rounds(CALCOLATRICE) - 3700) < 500, String(rounds(CALCOLATRICE)));
    assert.ok(rounds(CALCULATOR) > 15000 && rounds(CALCULATOR) < 25000, String(rounds(CALCULATOR)));
    // A quotient over 99999 with something left over, which the original
    // does not end: OVR in one round, by 2, and by 2 under MM.
    assert.equal(seconds(shown(CALCULATOR, '1 x 1 = 999999 : 2', '=')), '0.11');
    assert.equal(seconds(shown(CALCULATOR, '1 x 1 = 999999 SM : 2', 'MM')), '0.17');
});

test('the electronic calculator stops at HLT and goes on at RUN as the original, the RUN still down taken for AM, which does the pending operation into the memory', () => {
    for (const version of [CALCOLATRICE, CALCULATOR]) {
        const m = calcBoard(version);
        assert.equal(hex(m.cpu.memory.slice(0x03fc, 0x03fe)), '00fe');
        calcKeys(m, 'CL SM 12 + 3');
        m.hlt();
        tick(m, 200000);
        assert.match(calcSeen(m), /^[0-9A-F]{6}$/, version);
        press(m, 'Enter');
        tick(m, 300000);
        assert.equal(calcSeen(m), '     3', version);
        assert.deepEqual(calcKeys(m, '= RM'), ['     3', '    15'], version);
    }
    // HLT at moments of a key's looks, pause and digit, the key let go
    // under the monitor, and the keys after it: the same in both.
    let seed = 7;
    const random = (n) => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return Math.floor((seed / 2147483648) * n);
    };
    // The two moments after the twelve are the ones at which a review
    // found a planted defect seen by one trial alone: the signs kept where
    // the monitor saves the registers, and a RUN in the middle of another
    // key's looks passed over.
    const moments = Array.from({ length: 12 }, () => random(120000)).concat([8947, 71646, 9000, 71000]);
    for (const when of moments) {
        const after = [];
        for (const version of [CALCOLATRICE, CALCULATOR]) {
            const m = calcBoard(version);
            calcKeys(m, 'CL SM 12 + 3');
            m.keyDown('5');
            tick(m, when);
            m.hlt();
            tick(m, 100000);
            m.keyUp('5');
            tick(m, 100000);
            press(m, 'Enter');
            tick(m, 300000);
            after.push([calcSeen(m), ...calcKeys(m, '= RM')].join(','));
        }
        assert.equal(after[1], after[0], `HLT ${when} cycles after 5 went down`);
    }
    // The count of digits is kept through HLT and RUN: the 5 held at HLT,
    // the RUN passed over, and five digits more stop at the fifth.
    const counted = [CALCOLATRICE, CALCULATOR].map((version) => {
        const m = calcBoard(version);
        calcKeys(m, 'CL SM 12 + 3');
        m.keyDown('5');
        tick(m, 60000);
        m.hlt();
        tick(m, 100000);
        m.keyUp('5');
        tick(m, 100000);
        press(m, 'Enter');
        tick(m, 300000);
        return [calcSeen(m), ...calcKeys(m, '1 2 3 4 5 =')];
    });
    assert.deepEqual(counted[1], counted[0]);
    assert.deepEqual(counted[0], ['    35', '   351', '  3512', ' 35123', ' 35123', ' 35123', ' 35135']);
});

test('the electronic calculator reads a key up to some 2 ms sooner or later than the original, by the moment it goes down, so HLT between the two reads leaves the key to one and not the other; and both pass over the RUN after HLT when a key was still down at HLT', () => {
    // A 1 down some cycles after CL SM, HLT some cycles after that, the 1
    // let go under the monitor, RUN: the one that had read the 1 shows it;
    // the other had not, and passes over the RUN as the 1 still down.
    for (const [wait, halt, reader] of [[0, 10500, CALCOLATRICE], [1000, 11000, CALCULATOR]]) {
        const shown = [CALCOLATRICE, CALCULATOR].map((version) => {
            const m = calcBoard(version);
            calcKeys(m, 'CL SM');
            tick(m, wait);
            const { read } = calcPlacesOf(version);
            m.keyDown('1');
            const down = m.cpu.cycles;
            let readAt = null;
            while (m.cpu.cycles - down < halt) {
                m.cpu.step();
                if (m.cpu.PC === read && readAt === null) readAt = m.cpu.cycles - down;
            }
            assert.equal(readAt !== null, version === reader, `${version}: read at ${readAt}`);
            m.hlt();
            tick(m, 100000);
            m.keyUp('1');
            tick(m, 100000);
            press(m, 'Enter');
            tick(m, 300000);
            return [calcSeen(m), ...calcKeys(m, 'RM')];
        });
        assert.deepEqual(shown, [CALCOLATRICE, CALCULATOR].map((version) => [version === reader ? '     1' : '     0', '     0']), `${wait} ${halt}`);
    }
    // The same 1 held until it is shown: at RUN both show it, and RM
    // shows that the RUN was passed over, not taken for AM. Let go before
    // HLT, it is AM in both.
    for (const [before, memory] of [[false, '     0'], [true, '     1']]) {
        for (const version of [CALCOLATRICE, CALCULATOR]) {
            const m = calcBoard(version);
            calcKeys(m, 'CL SM');
            m.keyDown('1');
            tick(m, 200000);
            if (before) {
                m.keyUp('1');
                tick(m, 100000);
            }
            m.hlt();
            tick(m, 100000);
            m.keyUp('1');
            tick(m, 100000);
            press(m, 'Enter');
            tick(m, 300000);
            assert.deepEqual([calcSeen(m), calcPress(m, 'RM')], ['     1', memory], `${version}, let go ${before ? 'before' : 'after'} HLT`);
        }
    }
});

test('the electronic calculator never sets decimal mode, where the original sets it to make a result decimal digits, and HLT there leaves it set for the monitor to hand on', () => {
    const amico = calcBoard(CALCULATOR);
    let decimal = 0;
    const step = amico.cpu.step.bind(amico.cpu);
    amico.cpu.step = () => {
        if (amico.cpu.flags.D) decimal++;
        return step();
    };
    calcKeys(amico, 'CL SM 12 + 34 x 5 : 6 - 7 = AM MM 256 +/- + 1 = 99999 + 99999 = : 2 =');
    assert.equal(decimal, 0);
    const original = calcBoard(CALCOLATRICE);
    calcKeys(original, 'CL SM 12 + 34');
    original.keyDown(CALC_KEYS['=']);
    calcUntil(original, 0x0326, 2e6);
    original.cpu.step();
    original.hlt();
    tick(original, 100000);
    original.keyUp(CALC_KEYS['=']);
    assert.equal(original.cpu.memory[0xfd] & 0x08, 0x08);
});

test('the electronic calculator is the size its top gives, over the vectors at 03FC, which its image sets to FE00 and FE30 where the listing sets FE00 and F56F', () => {
    const source = fs.readFileSync(path.join(EXAMPLES, CALCULATOR), 'utf8');
    const { origin, binary } = compile(source);
    assert.equal(origin, 0x0200);
    assert.match(source, new RegExp(`^# ${binary.length.toLocaleString('en')} bytes, where the original is 1,120:`, 'm'));
    assert.ok(origin + binary.length > 0x0400 && origin + binary.length <= 0x0800);
    assert.equal(hex(binary.slice(0x03fc - origin, 0x0400 - origin)), '00fe30fe');
    assert.equal(hex(boardWith(CALCOLATRICE).cpu.memory.slice(0x03fc, 0x0400)), '00fe6ff5');
});

// ---- Arithmetic and logic ------------------------------------------------

const DRILL = 'drill.amico';
const OPERAZIONI = 'operazioni-aritmetico-logiche-0200.hex';
// Only the two branches and the return are needed. Leave the three
// bytes beyond the return alone, including the printed IRQ vector.
const DRILL_REPAIR = { 0x0300: 0xe1, 0x0317: 0xca, 0x03fc: 0x60 };
const drillBoard = (version) => version === DRILL ? amicoBoard(DRILL)
    : boardWith(OPERAZIONI, version === 'repaired' ? DRILL_REPAIR : {});

// The two programs show a word with START, the numbers with SCAND1.
// Put a key down for exactly one pass, from one showing to the next,
// so differences in the time of a pass never move a key to another.
function drillPass(m, expected, key) {
    const before = m.cpu.cycles;
    if (key) m.keyDown(key);
    stepUntil(m, () => m.cpu.PC === START || m.cpu.PC === SCAN, 10000);
    if (key) m.keyUp(key);
    assert.equal(m.cpu.PC, expected, key || 'no key');
    return m.cpu.cycles - before;
}

// Leave six of the 256 scans of a word, long enough to read what
// actually lit over a whole frame. Check the full wait separately.
function drillWord(m, word, next = START) {
    m.cpu.memory[8] = 250;
    for (let i = 0; i < 5; i++) drillPass(m, START);
    assert.equal(hex(m.getDisplay()), word);
    drillPass(m, next);
    assert.equal(m.cpu.memory[8], 0);
}

function drillQuestion(m, operation, numbers) {
    drillWord(m, '796d793d3e30'); // ESEGUI
    drillWord(m, operation, SCAN);
    const mem = m.cpu.memory;
    assert.deepEqual([mem[3], mem[5], mem[6], mem[7], mem[0xf9]], [0, 0, 1, 0, 0]);
    for (let i = 0; i < 5; i++) drillPass(m, SCAN);
    assert.equal(shown(m), numbers + '00');
}

function drillStart(version, left, right, operation) {
    const m = drillBoard(version);
    const mem = m.cpu.memory;
    // INCPT adds one before PRONTO, then REG takes the XOR of the
    // two bytes as the left number. Start one step before that pair.
    const seed = (((left ^ right) << 8) | right) - 1;
    mem[0xfa] = seed & 255;
    mem[0xfb] = seed >> 8;
    m.cpu.PC = 0x0200;
    drillPass(m, START);
    drillPass(m, START, 'r');
    drillQuestion(m, operation, hex([left, right]).toUpperCase());
    return m;
}

test('the arithmetic drill takes all sixteen last digits as in the print, including a sum past FF and a negative difference', () => {
    const names = ['5f5e5e000000', '6d3f78780000', '5f375e000000', '3f3100000000', '7b3f31000000'];
    for (let digit = 0; digit < 16; digit++) {
        const left = digit === 0 ? 0xc5 : 0x53;
        const right = 0xa0 + digit;
        let op = digit;
        while (op > 4) op >>= 1;
        const answer = [left + right, left - right, left & right, left | right, left ^ right][op] & 255;
        for (const version of [OPERAZIONI, DRILL]) {
            const m = drillStart(version, left, right, names[op]);
            assert.equal(m.cpu.memory[10], answer);
            const [high, low] = hex([answer]);
            drillPass(m, SCAN, high);
            for (let i = 0; i < 5; i++) drillPass(m, SCAN);
            assert.equal(shown(m), hex([left, right, answer >> 4]).toUpperCase());
            drillPass(m, START, low);
            drillWord(m, '7b6d5f78783f'); // ESATTO
            drillWord(m, '383f5e7b0000'); // LODE
            assert.equal(hex(m.cpu.memory.slice(0x8f, 0x95)), '73313f37783f'); // PRONTO
        }
    }
});

test('the arithmetic drill grades on the same boundaries and past POCO asks again for the very same sum', () => {
    for (const [time, grade] of [
        [10, '383f5e7b0000'], [11, '7c7b377b0000'], [20, '7c7b377b0000'], [21, '6d3e71710000'],
        [35, '6d3e71710000'], [36, '733f393f0000'], [50, '733f393f0000'], [51, null], [59, null],
    ]) {
        for (const version of ['repaired', DRILL]) {
            const m = drillStart(version, 0x0f, 0x00, '5f5e5e000000');
            drillPass(m, SCAN, '0');
            drillPass(m, SCAN);
            m.cpu.memory[7] = time;
            drillPass(m, START, 'f');
            drillWord(m, '7b6d5f78783f'); // ESATTO
            if (grade) {
                drillWord(m, grade);
                assert.equal(hex(m.cpu.memory.slice(0x8f, 0x95)), '73313f37783f');
            } else {
                drillWord(m, '3130737b7830'); // RIPETI
                drillQuestion(m, '5f5e5e000000', '0F00');
            }
        }
    }
});

test('the arithmetic drill counts a held key once, keeps time while it is down and recalls the operation at AD without losing a digit', () => {
    for (const version of [OPERAZIONI, 'repaired', DRILL]) {
        const m = drillStart(version, 0x94, 0x04, '7b3f31000000');
        const mem = m.cpu.memory;
        for (const key of ['ArrowDown', '+', 'Enter', 'r']) {
            drillPass(m, SCAN, key);
            assert.equal(mem[3], 1);
            drillPass(m, SCAN);
            assert.equal(mem[5], 0);
        }
        drillPass(m, SCAN, '9');
        const before = mem[6];
        drillPass(m, SCAN, '9');
        assert.equal(mem[6], before + (version === OPERAZIONI ? 0 : 1));
        drillPass(m, SCAN);
        drillPass(m, START, 'ArrowUp');
        drillWord(m, '7b3f31000000', SCAN);
        assert.equal(mem[7], version === OPERAZIONI ? 2 : 1);
        assert.equal(mem[6], before + (version === OPERAZIONI ? 1 : 3));
        assert.deepEqual([mem[5], mem[0xf9]], [1, 9]);
        drillPass(m, SCAN);
        drillPass(m, START, '0');
        drillWord(m, '7b6d5f78783f');
    }
});

test('the arithmetic drill returns from RIPETI as the repaired listing does, on a wrong answer and at the 60th wrap', () => {
    for (const version of ['repaired', DRILL]) {
        const m = drillStart(version, 0x0c, 0x01, '6d3f78780000');
        const mem = m.cpu.memory;
        drillPass(m, SCAN, '0');
        drillPass(m, SCAN);
        drillPass(m, START, 'c');
        drillWord(m, '7b31315f783f'); // ERRATO
        drillWord(m, '3130737b7830');
        // The repaired listing adds one to the time here, only to
        // clear it after ESEGUI. The Amico version leaves it alone.
        assert.equal(mem[7], version === DRILL ? 0 : 1);
        drillQuestion(m, '6d3f78780000', '0C01');
        drillPass(m, SCAN, '1');
        mem[6] = 254;
        mem[7] = 59;
        drillPass(m, SCAN);
        assert.equal(mem[6], 255);
        drillPass(m, START);
        drillWord(m, '3130737b7830');
        drillQuestion(m, '6d3f78780000', '0C01');
        drillPass(m, SCAN, '0');
        drillPass(m, SCAN);
        drillPass(m, START, 'b');
        drillWord(m, '7b6d5f78783f');
    }
});

test('the arithmetic drill can pass 60 when AD and a wrap coincide, and the signed comparison then gives LODE again from 139', () => {
    for (const version of ['repaired', DRILL]) {
        const m = drillStart(version, 0x18, 0x02, '5f375e000000');
        const mem = m.cpu.memory;
        mem[6] = 255;
        mem[7] = 59;
        drillPass(m, START, 'ArrowUp');
        drillWord(m, '5f375e000000', SCAN);
        assert.equal(mem[7], 61);
        drillPass(m, SCAN);
        drillPass(m, SCAN, '0');
        mem[6] = 255;
        mem[7] = 138;
        drillPass(m, SCAN);
        drillPass(m, START, '0');
        drillWord(m, '7b6d5f78783f');
        drillWord(m, '383f5e7b0000');
    }
});

test('the arithmetic drill from AD 0200 RUN advances the numbers under PRONTO and waits the full 256 scans after the first word', () => {
    for (const version of [OPERAZIONI, DRILL]) {
        const m = drillBoard(version);
        const mem = m.cpu.memory;
        const amico = version === DRILL;
        runFrom(m, '0200');
        assert.equal(hex(m.getDisplay()), '73313f37783f');
        drillPass(m, START);
        assert.equal(drillPass(m, START), amico ? 4351 : 4339);
        drillPass(m, START, 'ArrowUp');
        drillPass(m, START, 'f');
        assert.equal(hex(mem.slice(0xfa, 0xfc)), '1702');
        mem[8] = 254;
        mem[5] = mem[10] = mem[0x20] = mem[0x80] = 0x35;
        drillPass(m, START, 'r');
        assert.equal(hex(mem.slice(0x8f, 0x95)), '796d793d3e30');
        assert.equal(drillPass(m, START), amico ? 4132 : 4127);
        assert.equal(mem[8], 255);
        drillPass(m, START);
        assert.equal(mem[8], 0);
        assert.equal(hex(mem.slice(0x8f, 0x95)), '3f3100000000');
        // The listing cleared $01-$94. Amico writes the bytes it
        // needs as it needs them, and keeps the word offset at $20.
        assert.deepEqual([mem[5], mem[10], mem[0x20], mem[0x80]], amico ? [0x35, 0x35, 72, 0x35] : [0, 0, 0, 0]);
        for (let i = 1; i < 256; i++) drillPass(m, START);
        assert.equal(hex(m.getDisplay()), '3f3100000000');
        drillPass(m, SCAN);
        assert.deepEqual([mem[5], mem[10], mem[0xfb], mem[0xfa]], [0, 0x17, 0x15, 0x17]);
        assert.equal(drillPass(m, SCAN), amico ? 4430 : 4261);
        const start = m.cpu.cycles;
        for (let i = 0; i < 256; i++) drillPass(m, SCAN);
        assert.equal(m.cpu.cycles - start, amico ? 1134084 : 1090820);
        assert.deepEqual([mem[6], mem[7]], [2, 1]);
        // By 4,240 cycles SCAND1's TESTAS has found no key. Only
        // Amico takes another look with TASTO before the next scan.
        tick(m, 4240);
        drillPass(m, SCAN, '1');
        assert.equal(mem[5], amico ? 1 : 0);
    }
});

test('the arithmetic drill sets Port A to input again at PRONTO, and REG a second later can give another pair', () => {
    for (const version of [OPERAZIONI, DRILL]) {
        const m = drillBoard(version);
        m.cpu.PC = 0x0200;
        drillPass(m, START);
        const modes = [];
        const write = m.cpu.write.bind(m.cpu);
        m.cpu.write = (address, value) => {
            if (address === 0xfd03) modes.push(value);
            write(address, value);
        };
        drillPass(m, START);
        assert.deepEqual(modes, version === DRILL ? [0x89, 0x99, 0x99] : [0x89, 0x99]);
        m.cpu.write = write;
        tick(m, 1e6);
        press(m, 'r');
        assert.equal(hex(m.getDisplay()), '796d793d3e30');
        assert.equal(hex(m.cpu.memory.slice(0xfa, 0xfc)), version === DRILL ? 'e7e7' : 'e8e8');
    }
});

test('the arithmetic drill fits just below the vectors which the print overwrites', () => {
    const { origin, binary } = compile(fs.readFileSync(path.join(EXAMPLES, DRILL), 'utf8'));
    assert.equal(origin, 0x0200);
    assert.equal(binary.length, 507);
    assert.ok(origin + binary.length <= 0x03fc);
    assert.equal(hex(drillBoard(OPERAZIONI).cpu.memory.slice(0x03fc, 0x0400)), '00fe6ff5');
});
