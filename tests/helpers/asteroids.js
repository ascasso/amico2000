'use strict';

// A pilot for Asteroidi (supplement, Appendice 2, page 102), the original
// and the Amico version alike. The field is a list of rows, one byte each,
// bit 5 the leftmost digit and bit 0 the rightmost; a row is the bottom
// row, the one that can hit the ship, for one step of the field. The ship
// is a column, 0 to 5 from the right, as the bit it is in the original.
//
// While a row is at the bottom the ship can move only through its free
// columns, and when the next row comes down the ship's column has to be
// free in it. plan() works out, from those two rules alone, a path that
// can be flown whenever the keys are read, and a column for every row on
// the way; fly() presses 0 and 3 to follow it.
//
// It is not always the furthest. The program moves the ship at a read of
// the keys, every fifth showing, and tests it against the bottom row after
// every showing; when a read falls between a row's last showing and the
// next row's first, the ship can step through a column the old row blocks.
// furthest() is the game as the original's listing has it, showing by
// showing from the count at $E9, searched over every key at every read;
// keyed() presses its keys. Found by the review of 2026-12-08: from some
// counts the original can be flown to 49, where plan() gives 48.

/** The columns free in a row. */
const free = (row, column) => column >= 0 && column < 6 && !((row >> column) & 1);

/**
 * The longest flight through `rows` from `start`: `columns[k]` is where the
 * ship is while rows[k] is at the bottom. `reached` is how many rows it
 * lives through; equal to rows.length, it never had to die.
 */
function plan(rows, start) {
    const reach = [];             // reach[k]: column -> the column it came from
    let now = new Map([[start, start]]);
    let k = 0;
    for (; k < rows.length; k++) {
        const row = rows[k];
        const next = new Map();
        for (const column of now.keys()) if (free(row, column)) next.set(column, column);
        // Spread along the row's free columns.
        for (let spread = true; spread;) {
            spread = false;
            for (const [column, from] of [...next]) {
                for (const side of [column - 1, column + 1]) {
                    if (free(row, side) && !next.has(side)) { next.set(side, from); spread = true; }
                }
            }
        }
        if (!next.size) break;
        reach.push(next);
        now = next;
    }
    // Back from any column left at the end.
    const columns = new Array(reach.length);
    let column = reach.length ? [...reach[reach.length - 1].keys()][0] : start;
    for (let j = reach.length - 1; j >= 0; j--) {
        columns[j] = column;
        column = reach[j].get(column);
    }
    return { reached: k, columns };
}

/**
 * Fly a running game with the keys. `atKeyRead(m)` says whether the program
 * is about to read the keys, and `state(m)` gives the bottom row's number
 * in the flight, counted from 0, and the ship's column. The key is held from
 * there until the program has read it. Stops when `over(m)` says so or after
 * `cycles`.
 */
function fly(m, { columns, atKeyRead, afterKeyRead, state, over, cycles }) {
    const start = m.cpu.cycles;
    let held = null;
    while (m.cpu.cycles - start < cycles && !over(m)) {
        if (held && afterKeyRead(m)) { m.keyUp(held); held = null; }
        if (!held && atKeyRead(m)) {
            const { step, ship } = state(m);
            const want = columns[Math.min(step, columns.length - 1)];
            held = want > ship ? '0' : want < ship ? '3' : null;
            if (held) m.keyDown(held);
        }
        m.cpu.step();
    }
    if (held) m.keyUp(held);
}

/**
 * The furthest flight through `rows` (rows[k] the k-th to come down to the
 * bottom, a bit to a digit, $20 the leftmost) when the count at $E9 starts
 * at `count` and the ship in `start`, a place from 0, the leftmost, to 5.
 * As the original's listing has it: each showing counts $E9 down, and at
 * zero sets it to $30 and brings the next row down; then the ship is
 * tested against the bottom row. A read of the keys after every fifth
 * showing moves it one place, or not. Gives the rows passed, Infinity if
 * it lives through them all, and `keys`, one for each read, '0' (left),
 * '3' (right) or null, that fly the furthest flight.
 */
function furthest(rows, { count = 0, start = 3 } = {}) {
    const BITS = [0x20, 0x10, 0x08, 0x04, 0x02, 0x01];
    let wait = count;
    let k = 0;
    let alive = new Set([start]);
    const reads = [];         // reads[n]: place -> [the place it came from, key]
    let last = null;          // the read and place of the last ship to die
    for (;;) {
        for (let showing = 0; showing < 5; showing++) {
            wait = (wait - 1) & 0xff;
            if (wait === 0) {
                wait = 0x30;
                k++;
                if (k >= rows.length) return { score: Infinity, keys: [] };
            }
            for (const place of [...alive]) {
                if (rows[k] & BITS[place]) {
                    last = { read: reads.length, place };
                    alive.delete(place);
                }
            }
            if (!alive.size) {
                const keys = new Array(last.read);
                for (let n = last.read - 1, place = last.place; n >= 0; n--) {
                    const [from, key] = reads[n].get(place);
                    keys[n] = key;
                    place = from;
                }
                return { score: k, keys };
            }
        }
        const next = new Map();
        for (const place of alive) {
            for (const [key, to] of [[null, place], ['0', Math.max(0, place - 1)], ['3', Math.min(5, place + 1)]]) {
                if (!next.has(to)) next.set(to, [place, key]);
            }
        }
        reads.push(next);
        alive = new Set(next.keys());
    }
}

/**
 * Fly a running game by `keys`, keys[n] held over the n-th read of the
 * keys, which `atKeyRead(m)` finds, until `over(m)` or `cycles`.
 */
function keyed(m, keys, { atKeyRead, over, cycles }) {
    const start = m.cpu.cycles;
    let read = 0;
    let held = null;
    while (m.cpu.cycles - start < cycles && !over(m)) {
        if (atKeyRead(m)) {
            if (held) m.keyUp(held);
            held = read < keys.length ? keys[read] : null;
            if (held) m.keyDown(held);
            read++;
        }
        m.cpu.step();
    }
    if (held) m.keyUp(held);
}

/** The column of a bit, 0 for $01 to 5 for $20. */
const columnOf = (bit) => Math.log2(bit);

module.exports = { plan, fly, furthest, keyed, columnOf };
