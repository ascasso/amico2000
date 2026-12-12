'use strict';

// Writes editor/examples.js, the example programs of the page where Amico is
// written, out of compiler/examples/*.amico.
//
//     node tests/helpers/editor-examples.js > editor/examples.js
//
// A page opened from file:// cannot read the .amico files, so the examples
// have to travel inside a script. This keeps one copy of each program, the
// file in compiler/, and makes the other from it;
// tests/editor-examples.test.js fails when the two drift apart.

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const EXAMPLES_DIR = path.join(ROOT, 'compiler', 'examples');

// The page's menu, simplest first. The titles are shown to the public, in
// both languages.
const EXAMPLES = [
    { file: 'sum.amico', title: { en: 'Add two numbers', it: 'Somma di due numeri' } },
    { file: 'squares.amico', title: { en: 'Squares from a table', it: 'Quadrati da una tabella' } },
    { file: 'word.amico', title: { en: 'A word on the displays', it: 'Una parola sui display' } },
    { file: 'slide.amico', title: { en: 'A sliding text', it: 'Un testo che scorre' } },
    { file: 'matches.amico', title: { en: 'Matches, a simple version', it: 'Fiammiferi, versione semplice' } },
    { file: 'clock.amico', title: { en: 'A clock', it: 'Un orologio' } },
    { file: 'leds.amico', title: { en: 'The four LEDs count in binary', it: 'I quattro LED contano in binario' } },
    { file: 'lander.amico', title: { en: 'Lunar lander', it: 'Atterraggio lunare' } },
    { file: 'tictactoe.amico', title: { en: 'Tic-tac-toe', it: 'Filetto' } },
    { file: 'battleship.amico', title: { en: 'Battleship', it: 'Battaglia navale' } },
    { file: 'asteroids.amico', title: { en: 'Asteroids', it: 'Asteroidi' } },
    { file: 'slot.amico', title: { en: 'Slot machine', it: 'Slot machine' } },
    { file: 'sevens.amico', title: { en: 'Two sevens', it: 'Duesette' } },
    { file: 'hunt.amico', title: { en: 'Number hunt', it: 'Caccia al numero' } },
    { file: 'maze.amico', title: { en: 'The maze', it: 'Il labirinto' } },
    { file: 'blackjack.amico', title: { en: 'Twenty-one', it: 'Il gioco del 21' } },
    { file: 'tombola.amico', title: { en: 'The electronic tombola', it: 'La tombola elettronica' } },
    { file: 'matchsticks.amico', title: { en: '21 matchsticks', it: '21 fiammiferi' } },
    { file: 'mastermind.amico', title: { en: 'Master Mind', it: 'Il master mind' } },
    { file: 'horses.amico', title: { en: 'The horse race', it: 'La corsa dei cavalli' } },
    { file: 'target.amico', title: { en: 'Target shooting', it: 'Il tiro al bersaglio' } },
    { file: 'calculator.amico', title: { en: 'The electronic calculator', it: 'La calcolatrice elettronica' } },
    { file: 'drill.amico', title: { en: 'Arithmetic and logic', it: 'Operazioni aritmetico-logiche' } }
];

// A JSON string is also a JavaScript string literal, and JSON.stringify
// escapes the quote, the backslash and every control character. Backticks,
// "$" and "${" mean nothing inside a double-quoted string, which is why the
// sources are not written as template literals. Anything outside ASCII is
// written as \uXXXX, so the generated file is ASCII whatever the examples
// hold, and a copy and paste cannot garble it.
function literal(text) {
    return JSON.stringify(text).replace(/[^\x00-\x7F]/g, (c) =>
        '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
}

// One string per line of the program, so that a changed line is one changed
// line in a diff. The lines are joined with '\n' and the final newline is
// put back after the join: the program reads back as it was, byte for byte.
// A carriage return or a missing final newline is refused rather than
// guessed at, since either would make the copy differ from the file.
function sourceExpression(text, file) {
    if (text.includes('\r')) throw new Error(`${file} has a carriage return`);
    if (!text.endsWith('\n')) throw new Error(`${file} does not end in a newline`);
    const lines = text.slice(0, -1).split('\n');
    return `[\n${lines.map((line) => `            ${literal(line)}`).join(',\n')}\n        ].join('\\n') + '\\n'`;
}

/** The complete text of editor/examples.js. */
function generate() {
    const entries = EXAMPLES.map(({ file, title }) => {
        const text = fs.readFileSync(path.join(EXAMPLES_DIR, file), 'utf8');
        return `    Object.freeze({
        file: ${literal(file)},
        title: Object.freeze({ en: ${literal(title.en)}, it: ${literal(title.it)} }),
        source: ${sourceExpression(text, file)}
    })`;
    });
    return `'use strict';

// GENERATED FILE. Do not edit it by hand.
//
// Made by:  node tests/helpers/editor-examples.js > editor/examples.js
// From:     compiler/examples/*.amico, and the titles in that script.
//
// It exists because a page opened from file:// cannot read files, so the
// example programs of the editor travel inside a script. Change an example
// in compiler/examples/ and run the command again;
// tests/editor-examples.test.js fails if this file is not what the command
// gives.

const AmicoExamples = Object.freeze([
${entries.join(',\n')}
]);

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AmicoExamples };
}
`;
}

if (require.main === module) {
    process.stdout.write(generate());
}

module.exports = { generate, EXAMPLES, sourceExpression };
