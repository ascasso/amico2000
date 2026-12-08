'use strict';

// The compiler beside the compiler as it was at a commit: how long each
// example and each generated program comes out under both, in code and in
// bytes of page zero. Run by hand, before a change to the code the compiler
// makes is committed:
//
//     node tests/helpers/amico-sizes.js <commit> [programs]
//
// It lists the examples, old against new, then counts the generated
// programs, each twice, with and without display.scan(), that came out
// shorter, the same and longer, and ends with a failure if any came out
// longer, or was refused by one and not the other. A program that did not
// fit before and fits now counts as shorter. What a program computes is not
// looked at here: tests/compiler-differential.test.js does that.
//
// Written for the tighter code of 2026-12-08, where every program had to
// come out shorter or the same, never longer (docs/amico-design.md).

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { generate } = require('./amico-programs');

const ROOT = path.join(__dirname, '../..');
const [commit, count = '3000'] = process.argv.slice(2);
if (!commit) {
    console.error('usage: node tests/helpers/amico-sizes.js <commit> [programs]');
    process.exit(2);
}

// The old compiler's two files, out of git into a folder of their own, where
// compile.js finds emit.js beside it as it does in the repository.
const old = fs.mkdtempSync(path.join(os.tmpdir(), 'amico-sizes-'));
for (const file of ['compile.js', 'emit.js']) {
    fs.writeFileSync(path.join(old, file), execFileSync('git', ['show', `${commit}:compiler/${file}`], { cwd: ROOT }));
}
const before = require(path.join(old, 'compile.js'));
const after = require(path.join(ROOT, 'compiler/compile.js'));

// How long a program is, as one number to compare: a byte of page zero
// counts for more than any program's code, and a program too long for the
// board for more than any that fits. A refusal for another reason is its
// message, which has to be the same from both.
function size(compiler, source) {
    try {
        const { binary, rows } = compiler.compile(source);
        return { code: binary.length, zero: rows.filter((row) => row.kind === 'variable').length, rank: binary.length + 1000 * rows.filter((row) => row.kind === 'variable').length };
    } catch (error) {
        const needs = /^Program needs (\d+) bytes/.exec(error.message);
        return needs ? { code: Number(needs[1]), zero: null, rank: 1e6 + Number(needs[1]) } : { refused: error.message };
    }
}

const examples = path.join(ROOT, 'compiler/examples');
console.log('example'.padEnd(18), 'before'.padStart(12), 'after'.padStart(12));
const shown = ({ code, zero, refused }) => (refused ? 'refused' : code + (zero === null ? ' (too long)' : ' + ' + zero));
for (const file of fs.readdirSync(examples).filter((name) => name.endsWith('.amico')).sort()) {
    const source = fs.readFileSync(path.join(examples, file), 'utf8');
    console.log(file.padEnd(18), shown(size(before, source)).padStart(12), shown(size(after, source)).padStart(12));
}

const tally = { shorter: 0, same: 0, longer: 0, refused: 0, bytesBefore: 0, bytesAfter: 0 };
const longer = [];
for (let seed = 1; seed <= Number(count); seed++) {
    for (const scans of [false, true]) {
        const { source } = generate(seed, { long: seed % 3 === 0, scans });
        const [a, b] = [size(before, source), size(after, source)];
        if (a.refused || b.refused) {
            if (a.refused !== b.refused) longer.push(`seed ${seed}${scans ? ' with scans' : ''}: refused ${a.refused || 'never'} before, ${b.refused || 'never'} after`);
            tally.refused++;
            continue;
        }
        if (b.rank > a.rank) longer.push(`seed ${seed}${scans ? ' with scans' : ''}: ${shown(a)} before, ${shown(b)} after`);
        tally[b.rank < a.rank ? 'shorter' : b.rank > a.rank ? 'longer' : 'same']++;
        if (a.zero !== null && b.zero !== null) {
            tally.bytesBefore += a.code;
            tally.bytesAfter += b.code;
        }
    }
}
console.log(`\n${2 * Number(count)} generated programs: ${tally.shorter} shorter, ${tally.same} the same, ${tally.longer} longer, ` +
    `${tally.refused} refused by both; of those that fit both times, ${tally.bytesBefore} bytes before and ${tally.bytesAfter} after`);
fs.rmSync(old, { recursive: true, force: true });
if (longer.length) {
    console.error('\nLonger, or refused differently:\n' + longer.slice(0, 20).join('\n'));
    process.exit(1);
}
