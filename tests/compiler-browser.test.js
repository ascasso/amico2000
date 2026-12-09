'use strict';

// The compiler as a page loads it.
//
// compiler/emit.js and compiler/compile.js are Node modules to amicoc.js and
// to every other test here. To the page where Amico is written they are two
// <script> tags, and a script has no `require` and no `module`. Each file is
// therefore wrapped so that it is both: the wrapper hands Node a module, and
// leaves a page one global, AmicoEmit or AmicoCompiler.
//
// The other compiler tests would all pass with the second half broken. This
// one loads the files as a page does (tests/helpers/page-scripts.js) and
// holds what comes out to what the modules give, byte for byte.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadAsPage, ROOT } = require('./helpers/page-scripts');
const asModule = require('../compiler/compile');
const { generate } = require('./helpers/amico-programs');

const FILES = ['compiler/emit.js', 'compiler/compile.js'];
const EXAMPLES = path.join(ROOT, 'compiler', 'examples');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

/** What compiling `source` gives, or the words it is refused with. */
function outcome(compile, source) {
    try {
        const { assembly, binary, origin, warnings, rows } = compile(source);
        // A Uint8Array made in the page's scope is not one of this scope's,
        // and neither is an array or a row, so the bytes are compared as
        // plain numbers and the rows by what they hold.
        return { assembly, binary: Array.from(binary), origin, warnings: Array.from(warnings), rows: JSON.parse(JSON.stringify(rows)) };
    } catch (error) {
        return { refused: error.message };
    }
}

test('two script tags give a page the compiler, with nothing of Node\'s in reach', () => {
    const page = loadAsPage(FILES);
    assert.equal(page.evaluate('typeof AmicoEmit.assemble'), 'function');
    assert.equal(page.evaluate('typeof AmicoCompiler.compile'), 'function');
});

test('a page is left with two names and no more', () => {
    const before = loadAsPage([]).names();
    const page = loadAsPage(FILES);
    // A function or a `var` at the top of a script becomes a property of the
    // page's global object. Neither file may leave one.
    assert.deepEqual(page.names(), before);
    // A `const` at the top of a script is in the page's scope without being
    // such a property, so each name the files declare at their margin is
    // asked for by name. Only the two wrappers may answer.
    const declared = new Set();
    for (const file of FILES) {
        for (const [, braces, name] of read(file).matchAll(/^(?:const|let|var|function|class)\s+(?:\{([^}]*)\}|([A-Za-z_$][\w$]*))/gm)) {
            for (const each of (braces ?? name).split(',')) declared.add(each.trim());
        }
    }
    assert.ok(declared.size > 20, 'the files\' own names were found: ' + declared.size);
    const visible = [...declared].filter((name) => page.evaluate('typeof ' + name) !== 'undefined');
    assert.deepEqual(visible.sort(), ['AmicoCompiler', 'AmicoEmit']);
});

test('loaded as scripts, the compiler makes of every example what the module makes', () => {
    const compile = loadAsPage(FILES).evaluate('AmicoCompiler.compile');
    const examples = fs.readdirSync(EXAMPLES).filter((name) => name.endsWith('.amico'));
    assert.equal(examples.length, 15);
    for (const name of examples) {
        const source = fs.readFileSync(path.join(EXAMPLES, name), 'utf8');
        const made = outcome(compile, source);
        assert.ok(made.binary?.length > 0, name + ' compiles');
        assert.deepEqual(made, outcome(asModule.compile, source), name);
    }
});

test('loaded as scripts, it makes the same of programs that reach what the examples do not', () => {
    const compile = loadAsPage(FILES).evaluate('AmicoCompiler.compile');
    // An image of 257 bytes, which the back end gives a filler byte
    // (tests/compiler.test.js has why). No example is of such a length.
    const filled = 'display.scan()\n'.repeat(3) + Array.from({ length: 61 }, (_, i) => `display.data = ${i + 1}`).join('\n');
    assert.equal(outcome(compile, filled).binary.length, 258);
    assert.deepEqual(outcome(compile, filled), outcome(asModule.compile, filled));
    // And programs nobody chose: every third with an arm too long for a
    // branch, every other with scans among its statements.
    let compiled = 0;
    for (let seed = 1; seed <= 300; seed++) {
        const { source } = generate(seed, { scans: seed % 2 === 0, long: seed % 3 === 0 });
        const made = outcome(compile, source);
        if (made.binary) compiled++;
        assert.deepEqual(made, outcome(asModule.compile, source), 'seed ' + seed);
    }
    assert.ok(compiled >= 100, 'enough of them fit the board to say anything: ' + compiled);
});

test('loaded as scripts, it refuses a mistake in the module\'s own words', () => {
    const compile = loadAsPage(FILES).evaluate('AmicoCompiler.compile');
    const mistakes = [
        '',
        'x = 300\nstop',
        'x = 1\ndisplay.data = x\nif x == 1\nstop',
        'loop\n    x = 1\nend\nx = 2',
        'const w = table segments "K"\ndisplay.data = w[0]',
        'byte p at $30\np = 1',
        'x = 1\nx = 2 +\n',
        // One that compiles, with a warning, and one too long for the board.
        'x = 1\ndisplay.hold()',
        Array.from({ length: 200 }, (_, i) => `display.data = ${i % 200}`).join('\n')
    ];
    let refusals = 0;
    for (const source of mistakes) {
        const made = outcome(compile, source);
        if (made.refused) refusals++;
        assert.deepEqual(made, outcome(asModule.compile, source), JSON.stringify(source.slice(0, 40)));
    }
    assert.ok(refusals >= 7, 'the mistakes are refused: ' + refusals);
});

test('loaded as scripts, the compiler gives the same account of a program\'s text', () => {
    const lexicon = loadAsPage(FILES).evaluate('AmicoCompiler.lexicon');
    assert.ok(lexicon.words.length > 0);
    // Frozen things of another scope, compared by what they hold.
    assert.deepEqual(JSON.parse(JSON.stringify(lexicon)), JSON.parse(JSON.stringify(asModule.lexicon)));
});

test('compile.js says which script is missing when emit.js was not loaded before it', () => {
    assert.throws(() => loadAsPage(['compiler/compile.js']), /AmicoEmit is not defined/);
});

test('neither file is written as a module', () => {
    for (const file of FILES) {
        const source = read(file);
        // A page that opens from file:// cannot load a module at all, so the
        // files stay scripts: nothing imported, nothing exported.
        assert.doesNotMatch(source, /^\s*(?:import|export)\s/m, file);
        const requires = source.split('\n').filter((line) => /\brequire\(/.test(line));
        if (file === 'compiler/emit.js') {
            assert.deepEqual(requires, [], 'emit.js needs no other file');
        } else {
            // The one require is behind the question of whether there is a
            // module, on the same line.
            assert.equal(requires.length, 1, file);
            assert.match(requires[0], /typeof module !== 'undefined' && module\.exports \? require\('\.\/emit'\) : AmicoEmit/);
        }
    }
});
