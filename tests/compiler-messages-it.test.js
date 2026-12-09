'use strict';

// The Italian for what the compiler says.
//
// The compiler refuses a program in English, and editor/messages-it.js finds
// the Italian from the English: a pattern for each message and a function
// from its parts. Nothing ties the two files together but their words, so
// the day the compiler gains a message, or has one reworded, the page where
// Amico is written would show that one message in English to a reader who
// was promised Italian, and nothing would say so.
//
// This is what says so. tests/compiler-messages.test.js already holds a
// corpus of mistakes to the compiler: every place that refuses is reached,
// in every wording, in exactly its words. Here every message of that corpus
// has to have its Italian, and the Italian has to keep what the message took
// from the program. Then some thousands of wrong programs that nobody chose
// are compiled, for a message the corpus has no shape of.
//
// What it cannot tell is whether the Italian says what the English says, or
// says it well. That has to be read (AGENTS.md, Two Languages).

const test = require('node:test');
const assert = require('node:assert/strict');
const { compile } = require('../compiler/compile');
const { AmicoMessagesIt } = require('../editor/messages-it');
const { MISTAKES, WARNED } = require('./helpers/amico-mistakes');
const { spoilt } = require('./helpers/amico-spoilt');
const { loadAsPage } = require('./helpers/page-scripts');

const { SHAPES, translate, message } = AmicoMessagesIt;
const SWEEP = Number(process.env.AMICO_MISTAKES) || 3000;

/** Every message of the corpus: the refusals, and the warnings one by one. */
const SAID = [...MISTAKES.map((entry) => entry.message), ...WARNED.flatMap((entry) => entry.warnings)];

/** A message without the line it names. */
const body = (text) => text.replace(/^Line \d+: /, '');

/** The shapes that match a message, each with the parts it finds in it. */
function matches(text) {
    return SHAPES.map((shape) => ({ shape, parts: shape.pattern.exec(body(text)) })).filter(({ parts }) => parts)
        .map(({ shape, parts }) => ({ shape, parts: parts.slice(1) }));
}

// Two parts of the English that the Italian is right to drop. "Byte" has no
// plural in Italian, so the choice between byte and bytes says nothing; and
// "nothing", which the compiler writes where a row's brackets are empty, is
// its own word and not the program's.
const DROPPED = new Set(['byte', 'bytes', 'nothing']);

test('every message in the corpus has its Italian, and no shape is left without a message', () => {
    const used = new Set();
    for (const said of SAID) {
        const found = matches(said);
        // Two shapes for one message would make the Italian depend on their
        // order in the file.
        assert.equal(found.length, 1, said + '\nis matched by ' + found.length + ' shapes: ' +
            found.map(({ shape }) => shape.english).join(' | '));
        used.add(found[0].shape);
        assert.equal(typeof translate(said), 'string', said);
    }
    const idle = SHAPES.filter((shape) => !used.has(shape)).map((shape) => shape.english);
    assert.deepEqual(idle, [], 'shapes that no message of the corpus matches: a message reworded, or a shape mistyped');
    assert.ok(SHAPES.length >= 70, 'the table is whole: ' + SHAPES.length);
});

test('the line a message names is the line its Italian names', () => {
    let lined = 0;
    for (const said of SAID) {
        const line = /^Line (\d+): /.exec(said);
        const italian = translate(said);
        if (line) {
            lined++;
            assert.ok(italian.startsWith('Riga ' + line[1] + ': '), said + '\n' + italian);
            // Once, and nothing of the English form is left.
            assert.equal(italian.split('Riga ').length, 2, italian);
        } else {
            assert.doesNotMatch(italian, /^Riga /, said);
        }
        assert.doesNotMatch(italian, /\bLine\b/, italian);
    }
    assert.ok(lined >= 120 && lined < SAID.length, 'messages with a line and without were both tried: ' + lined);
});

test('the Italian keeps every part the message took from the program', () => {
    let kept = 0;
    for (const said of SAID) {
        const [{ parts }] = matches(said);
        const italian = translate(said);
        for (const part of parts) {
            if (DROPPED.has(part)) continue;
            assert.ok(italian.includes(part), 'the part ' + JSON.stringify(part) + ' of\n' + said + '\nis not in\n' + italian);
            kept++;
        }
    }
    assert.ok(kept >= 100, 'parts looked for: ' + kept);
    // The two that are dropped are said another way, not lost.
    assert.equal(translate('Line 1: A row is so many bytes: a number or a constant, not nothing'),
        'Riga 1: Quanti byte ha una fila si dice con un numero o con una costante: qui non è detto');
    assert.equal(translate('Line 2: Index out of range: r[4], and r has 1 byte'),
        'Riga 2: Indice fuori dalla fila: r[4], e la fila r ha 1 byte');
    // Whole, and with every part different, so that two parts changing
    // places would show: each is still in the sentence when they do.
    assert.equal(translate('Line 2: Index out of range: row[9], and row has 4 bytes'),
        'Riga 2: Indice fuori dalla fila: row[9], e la fila row ha 4 byte');
});

test('a name does not begin an Italian sentence', () => {
    // In Amico `i`, `a`, `e`, `col` and `da` are good names, and in Italian
    // they are an article, prepositions and a conjunction: "i è il
    // contatore" is read wrong before it is read right. So where the English
    // begins with a name, the Italian begins with what the name is the name
    // of: "La variabile i è il contatore". These few begin with a part all
    // the same: a name that is refused for its form, which is no Italian
    // word, a number, and words of the language itself.
    const headed = new Set([
        '{term} cannot be a name: a name starts with a lowercase letter and may contain lowercase letters, digits and underscores',
        '{term} is the byte ${term}, which is not two decimal digits: inside decimal, ten is written $10',
        '{and|or} joins two comparisons, and one of them is missing',
        'Unexpected {else|end}'
    ]);
    assert.deepEqual([...headed].filter((english) => !SHAPES.some((shape) => shape.english === english)), [], 'each is a shape of the table');
    let begun = 0;
    for (const said of SAID) {
        const [{ shape, parts }] = matches(said);
        const italian = translate(said).replace(/^Riga \d+: /, '');
        const first = parts.find((part) => italian.startsWith(part + ' '));
        if (headed.has(shape.english)) {
            if (first !== undefined) begun++;
            continue;
        }
        assert.equal(first, undefined, 'the Italian begins with a part of the program:\n' + translate(said));
        // And begins as a sentence does, unless with a word of the language.
        assert.match(italian, /^([A-ZÈ]|break |next )/, translate(said));
    }
    assert.ok(begun >= 4, 'the few that may begin with a part do: ' + begun);
});

test('nothing of the English is left in the Italian, and it speaks to nobody', () => {
    // Words that are English, are not Italian, and are not words of Amico.
    // A program's own text is taken out first: a name may be any of them.
    const english = /\b(the|is|are|not|needs?|expected|unknown|already|cannot|between|written|this|which|has|most|least|takes?|declared|twice|would|with|rows?|names?|values?|bytes|tables|characters?|comparisons?|statements?|variables?|constants?|index|address|missing|never|only|here|its|one|two|any|line)\b/i;
    for (const said of SAID) {
        const [{ parts }] = matches(said);
        let fixed = translate(said);
        for (const part of [...parts].sort((a, b) => b.length - a.length)) fixed = fixed.split(part).join(' ');
        assert.doesNotMatch(fixed, english, said + '\n' + translate(said));
        // The typographic apostrophe, as the rest of the site's Italian has.
        assert.doesNotMatch(fixed, /'/, translate(said));
        // The messages are about the program. None turns to the reader, as
        // "voi" or as "tu" (AGENTS.md, Two Languages).
        assert.doesNotMatch(fixed, /\b(voi|vostr[oaie]|vi|tu|tuo|tua|ti)\b/i, translate(said));
    }
});

test('a message that is not known stays as the compiler gave it', () => {
    // The back end's own check on the compiler, which no program provokes
    // and which is left in English on purpose.
    assert.equal(translate('Undefined assembly operand var_x'), null);
    assert.equal(message('Undefined assembly operand var_x', 'it'), 'Undefined assembly operand var_x');
    assert.equal(translate('Line 3: Something the compiler does not say'), null);
    assert.equal(message('Line 3: Something the compiler does not say', 'it'), 'Line 3: Something the compiler does not say');
    for (const odd of [undefined, null, 3, {}, '']) assert.equal(translate(odd), null);
    // A shape matches a message whole, not a message that holds one.
    assert.equal(translate('Line 1: Unreachable statement, more or less'), null);
    assert.equal(translate('Note: Line 1: Unreachable statement'), null);
});

test('in English a message is left alone, in Italian it is the table\'s', () => {
    for (const said of SAID) {
        assert.equal(message(said, 'en'), said);
        assert.equal(message(said, 'it'), translate(said));
        assert.notEqual(message(said, 'it'), said);
        // A language the page does not have gets the compiler's words.
        assert.equal(message(said, 'fr'), said);
    }
});

test('a few messages, word for word', () => {
    // Not the whole table, which would only be the table written twice: one
    // of each kind, so that the way a message is put together is pinned.
    const pairs = [
        ['Line 3: Byte literal out of range: 300', 'Riga 3: Un byte va da 0 a 255, e 300 non ci sta'],
        ['Line 12: total is a table, not a variable', 'Riga 12: Il nome total è di una tabella, non di una variabile'],
        ['Line 2: Missing end: this decimal is never closed', 'Riga 2: Manca un end: questo decimal non viene mai chiuso'],
        ['Line 4: Unexpected else', 'Riga 4: else fuori posto'],
        ['Line 7: 12 is the byte $0C, which is not two decimal digits: inside decimal, ten is written $10',
            'Riga 7: 12 è il byte $0C, che non è fatto di due cifre decimali: dentro decimal, dieci si scrive $10'],
        ['Line 1: $20-$7F is where the compiler keeps the program\'s own variables; $30 is inside it',
            'Riga 1: Le locazioni da $20 a $7F sono quelle in cui il compilatore tiene le variabili del programma; $30 è una di quelle'],
        ['Line 5: Max cannot be a name: a name starts with a lowercase letter and may contain lowercase letters, digits and underscores',
            'Riga 5: Max non può fare da nome: un nome comincia con una lettera minuscola e può contenere ' +
            'lettere minuscole, cifre e trattini bassi'],
        // "La cambia": the pronoun is the variable's, which the noun made feminine.
        ['Line 2: i is the count of the for it is in, and only the for changes it',
            'Riga 2: La variabile i è il contatore del for in cui si trova, e solo il for la cambia'],
        ['The program has no statement to run', 'Il programma non ha nessuna istruzione da eseguire'],
        ['Program needs 1611 bytes. Only 1536 fit from $0200 to the end of the RAM at $07FF, the interrupt vectors at $03FC among them.',
            'Il programma occupa 1611 byte. Da $0200 alla fine della RAM, a $07FF, ce ne stanno solo 1536, ' +
            'compresi i vettori di restart a $03FC.'],
        ['Line 3: $0200-$0416 is where the program\'s own bytes are; tail would overlap it',
            'Riga 3: Le locazioni da $0200 a $0416 sono quelle in cui sta il programma stesso; la fila tail ne prenderebbe una parte'],
        ['Line 1: $0200-$0208 is where the program\'s own bytes are; $0204 is inside it',
            'Riga 1: Le locazioni da $0200 a $0208 sono quelle in cui sta il programma stesso; $0204 è una di quelle'],
        ['Line 9: total is assigned and never read', 'Riga 9: La variabile total riceve un valore che non viene mai letto']
    ];
    for (const [english, italian] of pairs) assert.equal(translate(english), italian);
});

test('a message typed into a program as a line is not taken for the message', () => {
    // Somebody pastes the compiler's own sentence into the program, or
    // writes a line of prose that reads like one. The compiler calls it an
    // unknown statement and quotes it, and the quoted line must not make
    // the refusal look like the message it quotes: "x is already a table",
    // quoted, is not a message about a table called "Unknown statement: x".
    let tried = 0;
    for (const said of SAID) {
        const line = body(said);
        let refusal = null;
        try {
            compile(line);
        } catch (error) {
            refusal = error.message;
        }
        if (refusal === null) continue;
        tried++;
        const found = matches(refusal);
        assert.equal(found.length, 1, refusal + '\nis matched by ' + found.length + ' shapes: ' +
            found.map(({ shape }) => shape.english).join(' | '));
        // And the same sentence quoted by hand, whatever the compiler makes
        // of the line today.
        const quoted = matches('Line 1: Unknown statement: ' + line);
        assert.deepEqual(quoted.map(({ shape }) => shape.english), ['Unknown statement: {text}'], line);
        assert.equal(translate('Line 1: Unknown statement: ' + line), 'Riga 1: Istruzione sconosciuta: ' + line);
    }
    assert.ok(tried >= 100, 'messages that are refused as lines: ' + tried);
});

test('loaded by a page, the table is the same table', () => {
    const page = loadAsPage(['editor/messages-it.js']);
    assert.equal(page.evaluate('AmicoMessagesIt.SHAPES.length'), SHAPES.length);
    const translated = page.evaluate('AmicoMessagesIt.translate');
    for (const said of SAID) assert.equal(translated(said), translate(said));
});

test('of ' + SWEEP + ' wrong programs that nobody chose, none is refused in words without an Italian', () => {
    const without = new Map();
    let refused = 0;
    let warned = 0;
    const shapes = new Set();
    for (let seed = 1; seed <= SWEEP; seed++) {
        const source = spoilt(seed);
        let said;
        try {
            said = compile(source).warnings;
            warned += said.length;
        } catch (error) {
            said = [error.message];
            refused++;
        }
        for (const text of said) {
            const found = matches(text);
            if (found.length === 1) shapes.add(found[0].shape);
            else without.set(text, seed);
        }
    }
    assert.deepEqual([...without].slice(0, 5), [], 'messages with no Italian, or with two, each with the seed that gave it');
    // The sweep is only worth what it reaches.
    // The floors stand a little under what the sweep reaches, 2,647 refused
    // and 48 shapes of message on 2026-12-07, so that a sweep that stopped
    // making whole kinds of mistake shows: a review on Claude Opus cut the
    // mistakes to those of single lines and the sweep met 41, over the
    // floor of 35 it had then.
    assert.ok(refused >= SWEEP * 0.8, 'most of the programs are refused: ' + refused);
    assert.ok(warned >= 1, 'some compile with a warning: ' + warned);
    assert.ok(shapes.size >= 45, 'different messages met: ' + shapes.size);
});
