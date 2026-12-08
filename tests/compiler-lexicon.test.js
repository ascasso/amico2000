'use strict';

// The compiler's own account of what a program's text is made of.
//
// The page where Amico is written colours a program, numbers its lines and
// marks the line of a mistake. Each of those is a second reading of the
// text, and a second reading can disagree with the compiler's: let the
// compiler end a line at a character where the editor does not, and every
// mark below it is one line out. AmicoCompiler.lexicon hands an editor the
// compiler's rules, so that it has none of its own.
//
// This holds the lexicon to what the compiler does, seen from outside,
// wherever that can be seen: where a line ends, where a comment starts, what
// may be a name, which words are taken. What a piece is cannot be seen from
// outside in the same way, and the last two tests say what is held of it.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { compile, lexicon } = require('../compiler/compile');
const { generate } = require('./helpers/amico-programs');

const ROOT = path.join(__dirname, '..');
const EXAMPLES = path.join(ROOT, 'compiler', 'examples');

/** What the compiler says of `source`: null when it compiles, the refusal otherwise. */
function refusal(source) {
    try { compile(source); return null; } catch (error) { return error.message; }
}

/** A program's lines by the lexicon's rule, each without its comment. */
function lines(source) {
    return source.split(new RegExp(lexicon.lineEnd)).map((line) => line.split(lexicon.comment, 1)[0]);
}

test('the lexicon is five things, and nothing outside the compiler can change them', () => {
    assert.deepEqual(Object.keys(lexicon), ['lineEnd', 'comment', 'piece', 'name', 'words']);
    assert.ok(Object.isFrozen(lexicon) && Object.isFrozen(lexicon.words));
    for (const key of ['lineEnd', 'comment', 'piece', 'name']) assert.equal(typeof lexicon[key], 'string', key);
    // A pattern is handed out as its source. The compiler's own pattern for
    // a piece keeps a place in it while a line is read.
    assert.throws(() => { lexicon.words.push('goto'); }, TypeError);
    assert.throws(() => { lexicon.comment = ';'; }, TypeError);
});

test('a line ends where the lexicon says and nowhere else', () => {
    // Three statements with one thing between each two, and a mistake in the
    // last. The compiler names the line of the mistake, which is the number
    // of lines it read. Where the thing between is no end of line, all three
    // are one line, which is refused as line 1 for one reason or another.
    const between = ['\n', '\r\n', '\r', '\u2028', '\u2029', '\n\r', '\r\r\n', '\n\n', '\u2028\n',
        '\f', '\v', '\u0085', '\t', ' ', '\u00a0', ';', '\\n'];
    const counts = new Set();
    for (const thing of between) {
        const source = ['x = 1', 'display.data = x', 'y = 300'].join(thing);
        const count = lines(source).length;
        counts.add(count);
        const said = refusal(source);
        assert.ok(said, JSON.stringify(thing));
        assert.match(said, new RegExp('^Line ' + count + ': '), JSON.stringify(thing) + ' gave: ' + said);
        if (count >= 3) assert.equal(said, `Line ${count}: Byte literal out of range: 300`, JSON.stringify(thing));
    }
    // One line where nothing ended one, three for a single end between each
    // two, five where there were two ends.
    assert.deepEqual([...counts].sort(), [1, 3, 5]);
});

test('from the comment mark to the end of its line nothing is read', () => {
    assert.equal(lexicon.comment, '#');
    assert.equal(refusal('x = 1 # y = 300\ndisplay.data = x # and = or'), null);
    assert.equal(refusal('# x = 300\n#\nx = 1\ndisplay.data = x'), null);
    // The line after a comment is still its own line.
    assert.equal(refusal('x = 1 # one\ny = 300 # two'), 'Line 2: Byte literal out of range: 300');
    // Inside the quotes of a text too: the text is cut at the mark, and what
    // is left has no closing quote. An editor colours from the mark on as a
    // comment there as well.
    assert.equal(refusal('const w = table segments "AB#CD"\ndisplay.segment[0] = w[0]'),
        'Line 1: Expected const name = table segments "TEXT", the text between two double quotes');
    assert.deepEqual(lines('a = 1 # b\n# c\nd = "#"'), ['a = 1 ', '', 'd = "']);
});

test('a name is what the lexicon says a name is, unless it is one of the words', () => {
    const name = new RegExp(lexicon.name);
    // Every string of one to three of these, which between them start a name
    // rightly and wrongly and carry on one rightly and wrongly.
    const letters = ['a', 'b', 'z', 'A', '9', '0', '_', '$'];
    let candidates = [''];
    const tried = [];
    for (let length = 1; length <= 3; length++) {
        candidates = candidates.flatMap((start) => letters.map((letter) => start + letter));
        tried.push(...candidates);
    }
    tried.push(...lexicon.words, 'stopx', 'iff', 'ands', 'a'.repeat(40), 'total_9', 'è', 'a-b', 'a b');
    let names = 0;
    for (const candidate of tried) {
        const said = refusal(candidate + ' = 1\ndisplay.data = ' + candidate);
        const may = name.test(candidate) && !lexicon.words.includes(candidate);
        assert.equal(said === null, may, JSON.stringify(candidate) + ' gave: ' + said);
        if (may) names++;
    }
    assert.ok(names > 100 && names < tried.length - 100, 'names and things that are not names were both tried: ' + names);
    // The rule itself, so that it cannot change in the compiler and here at
    // once without a word: a small letter first, then small letters, digits
    // and the underscore.
    for (const good of ['a', 'z9', 'a_1', 'total_9']) assert.ok(name.test(good), good);
    for (const bad of ['A', 'aB', '_a', '9a', 'a$', '$a', 'a.b', 'a-b', '']) assert.ok(!name.test(bad), JSON.stringify(bad));
});

test('the words are the language\'s eighteen, and none of them can be a name', () => {
    assert.deepEqual([...lexicon.words].sort(), ['and', 'break', 'byte', 'call', 'const', 'decimal', 'display', 'else', 'end',
        'for', 'if', 'in', 'keypad', 'loop', 'next', 'or', 'stop', 'table']);
    for (const word of lexicon.words) {
        assert.equal(refusal(word + ' = 1\ndisplay.data = 1'), `Line 1: ${word} is a word of the language and cannot be a name`);
    }
});

test('the pattern for a piece takes in every character of a line, each once', () => {
    const piece = new RegExp(lexicon.piece, 'y');
    const sources = fs.readdirSync(EXAMPLES).map((file) => fs.readFileSync(path.join(EXAMPLES, file), 'utf8'));
    for (let seed = 1; seed <= 300; seed++) sources.push(generate(seed, { scans: seed % 2 === 0 }).source);
    sources.push('x = è\n"\n' + 'a.\n.5\n..\n@ ! ?\n\tx\t=\t1\t');
    let read = 0;
    for (const source of sources) {
        for (const line of lines(source)) {
            let rebuilt = '';
            piece.lastIndex = 0;
            for (let at = 0, match; (match = piece.exec(line)) !== null; at = piece.lastIndex) {
                // One of the three kinds, and only one: a term, a mark, or
                // any other character by itself.
                const kinds = match.slice(1).filter((group) => group !== undefined);
                assert.equal(kinds.length, 1, line);
                assert.ok(kinds[0].length >= 1 && !/\s/.test(kinds[0]), line);
                // What the match took in is the spaces before the piece and
                // the piece, with nothing skipped.
                assert.equal(match.index, at, line);
                assert.match(match[0], /^\s*\S+$/, line);
                rebuilt += match[0];
                read++;
            }
            // Only spaces at the end of a line are left over.
            assert.equal(rebuilt, line.trimEnd(), JSON.stringify(line));
        }
    }
    assert.ok(read > 5000, 'pieces read: ' + read);
});

test('a piece is a term, a mark or a single other character, as the compiler reads them', () => {
    const piece = new RegExp(lexicon.piece, 'y');
    const kinds = (line) => {
        const found = [];
        piece.lastIndex = 0;
        for (let match; (match = piece.exec(line)) !== null;) {
            found.push(match[1] !== undefined ? 'term ' + match[1] : match[2] !== undefined ? 'mark ' + match[2] : 'other ' + match[3]);
        }
        return found;
    };
    // The dot of a name is inside its term; the two dots of a range are a
    // mark and never part of the numbers beside them.
    assert.deepEqual(kinds('display.data = keypad.read()'), ['term display.data', 'mark =', 'term keypad.read', 'mark (', 'mark )']);
    assert.deepEqual(kinds('for i in 0..5'), ['term for', 'term i', 'term in', 'term 0', 'mark ..', 'term 5']);
    assert.deepEqual(kinds('a..b'), ['term a', 'mark ..', 'term b']);
    // A mark of two characters is one mark.
    assert.deepEqual(kinds('if x==1 and y<=$FD01'), ['term if', 'term x', 'mark ==', 'term 1', 'term and', 'term y', 'mark <=', 'term $FD01']);
    assert.deepEqual(kinds('a!=b>=c'), ['term a', 'mark !=', 'term b', 'mark >=', 'term c']);
    assert.deepEqual(kinds('r[i] = t[2] + 1'), ['term r', 'mark [', 'term i', 'mark ]', 'mark =', 'term t', 'mark [', 'term 2', 'mark ]', 'mark +', 'term 1']);
    assert.deepEqual(kinds('x = a - b & c | d ^ e * 2'), ['term x', 'mark =', 'term a', 'mark -', 'term b', 'mark &', 'term c', 'mark |', 'term d', 'mark ^', 'term e', 'mark *', 'term 2']);
    // Anything else is a piece of its own, for a statement to refuse.
    assert.deepEqual(kinds('"AB" a. .5 ! è'), ['other "', 'term AB', 'other "', 'term a', 'other .', 'other .', 'term 5', 'other !', 'other è']);

    // That the compiler reads by this same pattern cannot be seen from
    // outside. It is so by construction, and this is the construction: the
    // lexicon gives the source of the compiler's one pattern, not a copy.
    const source = fs.readFileSync(path.join(ROOT, 'compiler', 'compile.js'), 'utf8');
    assert.match(source, /^ {4}piece: PIECE\.source,$/m);
    assert.equal(source.match(/^const PIECE = /gm).length, 1);
});
