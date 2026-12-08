'use strict';

// A pilot for Asteroidi (supplement, Appendice 2, page 102), the original
// and the Amico version alike. The field is a list of rows, one byte each,
// bit 5 the leftmost digit and bit 0 the rightmost; a row is the bottom
// row, the one that can hit the ship, for one step of the field. The ship
// is a column, 0 to 5 from the right, as the bit it is in the original.
//
// While a row is at the bottom the ship can move only through its free
// columns, and when the next row comes down the ship's column has to be
// free in it. plan() works out, from those two rules alone, the furthest
// the field can be flown and a column for every row on the way;
// fly() presses 0 and 3 to follow it.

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

/** The column of a bit, 0 for $01 to 5 for $20. */
const columnOf = (bit) => Math.log2(bit);

module.exports = { plan, fly, columnOf };
