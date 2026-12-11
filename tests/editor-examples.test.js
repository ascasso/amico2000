'use strict';

// The example programs of the page where Amico is written.
//
// editor/examples.js is generated from compiler/examples/*.amico by
// tests/helpers/editor-examples.js, because a page cannot read files from
// file:// and so the programs travel inside a script. These tests hold the
// copy to its originals, hold the list to the directory, and hold the file
// to being what a page can load.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadAsPage, ROOT } = require('./helpers/page-scripts');
const vm = require('node:vm');
const { generate, EXAMPLES, sourceExpression } = require('./helpers/editor-examples');
const { compile } = require('../compiler/compile');
const { AmicoExamples } = require('../editor/examples');

const GENERATED = path.join(ROOT, 'editor', 'examples.js');
const EXAMPLES_DIR = path.join(ROOT, 'compiler', 'examples');
const readExample = (file) => fs.readFileSync(path.join(EXAMPLES_DIR, file), 'utf8');

test('editor/examples.js is what the generator writes now', () => {
    const onDisk = fs.readFileSync(GENERATED, 'utf8');
    assert.ok(onDisk === generate(),
        'editor/examples.js is out of date or was edited by hand: run '
        + '"node tests/helpers/editor-examples.js > editor/examples.js"');
});

test('each example\'s source is its file, byte for byte', () => {
    assert.equal(AmicoExamples.length, EXAMPLES.length);
    for (const entry of AmicoExamples) {
        assert.equal(typeof entry.source, 'string', entry.file);
        assert.ok(Buffer.from(entry.source, 'utf8').equals(fs.readFileSync(path.join(EXAMPLES_DIR, entry.file))),
            `${entry.file}: the source differs from the file`);
    }
});

test('every .amico file in compiler/examples is listed once, and nothing else is', () => {
    const onDisk = fs.readdirSync(EXAMPLES_DIR).filter((name) => name.endsWith('.amico')).sort();
    const tabled = EXAMPLES.map((example) => example.file);
    const listed = AmicoExamples.map((entry) => entry.file);
    assert.deepEqual([...tabled].sort(), onDisk,
        'compiler/examples and the table in tests/helpers/editor-examples.js disagree: '
        + 'add a new example to the table, with its two titles, and run the generator');
    assert.equal(new Set(tabled).size, tabled.length, 'a file is in the table twice');
    assert.deepEqual(listed, tabled);
});

test('every example compiles without a warning, to what its text compiles to', () => {
    for (const entry of AmicoExamples) {
        const fromEntry = compile(entry.source);
        const fromFile = compile(readExample(entry.file));
        assert.deepEqual(Array.from(fromEntry.warnings), [], `${entry.file} has warnings`);
        assert.ok(fromEntry.binary.length > 0, `${entry.file} compiled to nothing`);
        assert.deepEqual(Array.from(fromEntry.binary), Array.from(fromFile.binary), entry.file);
    }
});

test('loaded as a page loads it, the script gives one global and the module\'s list', () => {
    const before = loadAsPage([]).names();
    const page = loadAsPage(['editor/examples.js']);
    assert.deepEqual(page.names(), before, 'the script adds a property to the global object');
    assert.equal(page.evaluate('typeof AmicoExamples'), 'object');
    // A top-level const is a name of the page's scope without being a
    // property of its global object. Nothing else may have been declared.
    assert.equal(page.evaluate('typeof module'), 'undefined');
    assert.equal(page.evaluate('typeof exports'), 'undefined');
    const asPage = JSON.parse(page.evaluate('JSON.stringify(AmicoExamples)'));
    assert.deepEqual(asPage, JSON.parse(JSON.stringify(AmicoExamples)));
    assert.equal(page.evaluate('Object.isFrozen(AmicoExamples)'), true);
    assert.equal(page.evaluate('AmicoExamples.every((e) => Object.isFrozen(e) && Object.isFrozen(e.title))'), true);
});

test('the list and its entries are frozen, in the module too', () => {
    assert.ok(Object.isFrozen(AmicoExamples));
    for (const entry of AmicoExamples) {
        assert.ok(Object.isFrozen(entry), entry.file);
        assert.ok(Object.isFrozen(entry.title), entry.file);
        assert.deepEqual(Object.keys(entry), ['file', 'title', 'source']);
        assert.deepEqual(Object.keys(entry.title), ['en', 'it']);
    }
});

test('every title is given in both languages, none twice, in the menu\'s order', () => {
    for (const language of ['en', 'it']) {
        const titles = AmicoExamples.map((entry) => entry.title[language]);
        for (const title of titles) {
            assert.equal(typeof title, 'string');
            assert.ok(title.trim().length > 0, `an empty ${language} title`);
        }
        assert.equal(new Set(titles).size, titles.length, `two ${language} titles are the same`);
        assert.deepEqual(titles, EXAMPLES.map((example) => example.title[language]));
    }
    assert.deepEqual(AmicoExamples.map((entry) => entry.file),
        ['sum.amico', 'squares.amico', 'word.amico', 'slide.amico', 'matches.amico', 'clock.amico', 'leds.amico',
            'lander.amico', 'tictactoe.amico', 'battleship.amico', 'asteroids.amico', 'slot.amico',
            'sevens.amico', 'hunt.amico', 'maze.amico', 'blackjack.amico', 'tombola.amico', 'matchsticks.amico',
            'mastermind.amico', 'horses.amico', 'target.amico', 'calculator.amico', 'drill.amico']);
});

test('the generated file is plain ASCII with no tab, no trailing space and one final newline', () => {
    const text = fs.readFileSync(GENERATED, 'utf8');
    assert.ok(!/[^\x00-\x7F]/.test(text), 'a character outside ASCII');
    assert.ok(!text.includes('\t'), 'a tab');
    assert.ok(!text.includes('\r'), 'a carriage return');
    assert.ok(!/[ ]+$/m.test(text), 'a trailing space');
    assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'), 'not exactly one final newline');
    assert.ok(Buffer.from(text, 'utf8').length === text.length);
});

// None of the examples has a backslash, a double quote or a non-ASCII
// character today, so the real files cannot show whether the generator's
// string form is safe for them. This does, with text made to break it.
test('the generator\'s string form reads back unchanged for awkward text', () => {
    const awkward = [
        'a backslash \\ and \\n and \\\\ and a trailing one \\',
        'quotes " and \' and a backtick ` and ${not} and $ and $$ {',
        '',
        '  indented, with an e acute: é   \u{1F600}',
        'line ends with a comma,'
    ].join('\n') + '\n';
    const code = sourceExpression(awkward, 'awkward');
    assert.ok(!/[^\x00-\x7F]/.test(code), 'the expression is not ASCII');
    assert.equal(vm.runInNewContext(code), awkward);
    assert.throws(() => sourceExpression('no final newline', 'x'), /end in a newline/);
    assert.throws(() => sourceExpression('crlf\r\n', 'x'), /carriage return/);
});

test('the titles are the ones the page shows', () => {
    assert.deepEqual(AmicoExamples.map((entry) => [entry.title.en, entry.title.it]), [
        ['Add two numbers', 'Somma di due numeri'],
        ['Squares from a table', 'Quadrati da una tabella'],
        ['A word on the displays', 'Una parola sui display'],
        ['A sliding text', 'Un testo che scorre'],
        ['Matches, a simple version', 'Fiammiferi, versione semplice'],
        ['A clock', 'Un orologio'],
        ['The four LEDs count in binary', 'I quattro LED contano in binario'],
        ['Lunar lander', 'Atterraggio lunare'],
        ['Tic-tac-toe', 'Filetto'],
        ['Battleship', 'Battaglia navale'],
        ['Asteroids', 'Asteroidi'],
        ['Slot machine', 'Slot machine'],
        ['Two sevens', 'Duesette'],
        ['Number hunt', 'Caccia al numero'],
        ['The maze', 'Il labirinto'],
        ['Twenty-one', 'Il gioco del 21'],
        ['The electronic tombola', 'La tombola elettronica'],
        ['21 matchsticks', '21 fiammiferi'],
        ['Master Mind', 'Il master mind'],
        ['The horse race', 'La corsa dei cavalli'],
        ['Target shooting', 'Il tiro al bersaglio'],
        ['The electronic calculator', 'La calcolatrice elettronica'],
        ['Arithmetic and logic', 'Operazioni aritmetico-logiche']
    ]);
});

test('the generator writes the same bytes each time', () => {
    assert.equal(generate(), generate());
});
