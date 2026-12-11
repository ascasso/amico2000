'use strict';

// Amico's grammar, read out of compiler/specification.md, and what the test
// of that document does with it: say whether a text derives from a symbol of
// the grammar, and make random texts that do.
//
// The grammar is written once, in the specification, in blocks fenced as
// `ebnf`. Nothing here knows a word of Amico. Edit the specification and the
// test checks the edited grammar; there is no second copy to keep in step.
// The same goes for the tables of rules, limits and refusals beside it, which
// are read here as the specification prints them.
//
// The notation is the EBNF of the W3C's XML 1.0 recommendation, section 6,
// cut down to what the specification uses:
//
//     symbol ::= expression
//     'text' "text"           a string, matched exactly
//     [a-z0-9_] [^#xA#xD]     a class of characters, ranges, #xN references
//     #xN                     one character by its code
//     A B                     A then B
//     A | B                   A or B
//     A? A* A+                once or not, any number of times, at least once
//     A - B                   what A matches and B does not, over the same text
//     ( )                     grouping
//     /* */                   a comment
//
// Postfix marks bind tightest, then `-`, then a sequence, then `|`. Each side
// of `-` is a single item, a symbol, a string, a class or a group, and the
// `-` stands apart from both: inside a symbol's name a hyphen is part of the
// name.
//
// Recognising is by sets of end positions: for a symbol at a position, every
// place in the text where some derivation of it can end. It needs no rule
// written in any special order and takes ambiguity as it comes, and since
// each symbol at each position is worked out once per text, the longest
// example takes some 30 ms. A grammar that is left recursive cannot be read
// this way, and is refused when it is met.

const fs = require('node:fs');
const path = require('node:path');

const SPECIFICATION = path.join(__dirname, '..', '..', 'compiler', 'specification.md');

// ---- The document ------------------------------------------------------------

/**
 * The text of every block fenced with the given info string, with its first
 * line. Every fence is followed, whatever its info string, so that the
 * closing fence of one block is never taken for the opening of the next.
 */
function fenced(markdown, info) {
    const found = [];
    const lines = markdown.split('\n');
    for (let k = 0; k < lines.length; k++) {
        const open = /^\s*```(.*)$/.exec(lines[k]);
        if (!open) continue;
        const start = k + 1;
        let end = start;
        while (end < lines.length && lines[end].trim() !== '```') end++;
        if (end === lines.length) throw new Error(`An unclosed \`\`\`${open[1]} block at line ${k + 1}`);
        if (open[1].trim() === info) found.push({ text: lines.slice(start, end).join('\n'), line: start + 1 });
        k = end;
    }
    return found;
}

// A table's cells, split at the bars that are not inside a code span: a
// message may hold any character, and a rule's description may show `|`.
function cells(line) {
    const out = [];
    let cell = '';
    let code = false;
    const body = line.trim().replace(/^\|/, '').replace(/\|$/, '');
    for (const character of body) {
        if (character === '`') code = !code;
        if (character === '|' && !code) {
            out.push(cell.trim());
            cell = '';
        } else {
            cell += character;
        }
    }
    out.push(cell.trim());
    return out;
}

/** Every table of the document: its header's cells, its rows' cells, and its first line. */
function tables(markdown) {
    const found = [];
    const lines = markdown.split('\n');
    for (let k = 0; k + 1 < lines.length; k++) {
        if (!lines[k].trim().startsWith('|') || !/^\s*\|?\s*:?-{3,}/.test(lines[k + 1])) continue;
        const table = { header: cells(lines[k]), rows: [], line: k + 1 };
        let row = k + 2;
        for (; row < lines.length && lines[row].trim().startsWith('|'); row++) table.rows.push({ cells: cells(lines[row]), line: row + 1 });
        found.push(table);
        k = row - 1;
    }
    return found;
}

/** The code spans of a cell, as written between their backticks. */
const spans = (cell) => [...cell.matchAll(/`([^`]+)`/g)].map((match) => match[1]);

// ---- The notation ------------------------------------------------------------

const TOKEN = /\s+|\/\*[\s\S]*?\*\/|(::=)|([A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)*)|('[^']*'|"[^"]*")|(\[\^?(?:[^\]])*\])|(#x[0-9A-Fa-f]+)|([|\-?*+()])|(\S)/y;

function tokenize(text, line) {
    const tokens = [];
    TOKEN.lastIndex = 0;
    let at = 0;
    for (let match; at < text.length && (match = TOKEN.exec(text)) !== null; at = TOKEN.lastIndex) {
        const where = line + text.slice(0, match.index).split('\n').length - 1;
        if (match[7] !== undefined) throw new Error(`An unknown mark ${JSON.stringify(match[7])} in the grammar at line ${where}`);
        if (match[1]) tokens.push({ kind: 'is', where });
        else if (match[2]) tokens.push({ kind: 'name', text: match[2], where });
        else if (match[3]) tokens.push({ kind: 'string', text: match[3].slice(1, -1), where });
        else if (match[4]) tokens.push({ kind: 'class', text: match[4], where });
        else if (match[5]) tokens.push({ kind: 'char', code: parseInt(match[5].slice(2), 16), where });
        else if (match[6]) tokens.push({ kind: match[6], where });
    }
    return tokens;
}

// [abc] [a-z] [#x9#x20] [#x2000-#x200A] [^...]: the ranges of code units a
// class takes. A hyphen stands for a range only between two characters, as
// in the recommendation; nowhere else is one expected, and it is refused.
function readClass(text, where) {
    const negated = text.startsWith('[^');
    const body = text.slice(negated ? 2 : 1, -1);
    const units = [];
    for (let k = 0; k < body.length;) {
        if (body.startsWith('#x', k)) {
            const hex = /^#x([0-9A-Fa-f]+)/.exec(body.slice(k));
            units.push(parseInt(hex[1], 16));
            k += hex[0].length;
        } else if (body[k] === '-') {
            units.push('-');
            k++;
        } else {
            units.push(body.charCodeAt(k));
            k++;
        }
    }
    const ranges = [];
    for (let k = 0; k < units.length; k++) {
        if (units[k] === '-') throw new Error(`A hyphen that is no range in the class ${text} at line ${where}`);
        if (units[k + 1] === '-') {
            if (typeof units[k + 2] !== 'number' || units[k + 2] < units[k]) throw new Error(`A range with no end in the class ${text} at line ${where}`);
            ranges.push([units[k], units[k + 2]]);
            k += 2;
        } else {
            ranges.push([units[k], units[k]]);
        }
    }
    if (!ranges.length) throw new Error(`An empty class ${text} at line ${where}`);
    return { type: 'class', negated, ranges, text };
}

/**
 * The grammar in the given text: its rules in the order written, each as a
 * tree of nodes. Every symbol used has to be defined, and defined once.
 */
function readGrammar(blocks) {
    const tokens = blocks.flatMap((block) => tokenize(block.text, block.line));
    const rules = new Map();
    let k = 0;
    const peek = (offset = 0) => tokens[k + offset];
    const startsRule = () => peek() && peek().kind === 'name' && peek(1) && peek(1).kind === 'is';
    function expect(kind) {
        const token = peek();
        if (!token || token.kind !== kind) throw new Error(`Expected ${kind} in the grammar at line ${token ? token.where : 'end'}`);
        k++;
        return token;
    }
    function choice() {
        const items = [sequence()];
        while (peek() && peek().kind === '|') {
            k++;
            items.push(sequence());
        }
        return items.length === 1 ? items[0] : { type: 'alt', items };
    }
    function sequence() {
        const items = [];
        while (peek() && !startsRule() && !['|', ')'].includes(peek().kind)) items.push(difference());
        if (!items.length) throw new Error(`An empty expression in the grammar at line ${peek() ? peek().where : 'end'}`);
        return items.length === 1 ? items[0] : { type: 'seq', items };
    }
    function difference() {
        const item = postfix();
        if (!peek() || peek().kind !== '-') return item;
        k++;
        return { type: 'minus', item, except: postfix() };
    }
    function postfix() {
        let item = primary();
        if (peek() && ['?', '*', '+'].includes(peek().kind)) {
            item = { type: { '?': 'opt', '*': 'star', '+': 'plus' }[peek().kind], item };
            k++;
        }
        return item;
    }
    function primary() {
        const token = peek();
        if (!token) throw new Error('The grammar ends in the middle of an expression');
        k++;
        if (token.kind === 'name') return { type: 'ref', name: token.text, where: token.where };
        if (token.kind === 'string') {
            if (!token.text) throw new Error(`An empty string in the grammar at line ${token.where}`);
            return { type: 'lit', text: token.text };
        }
        if (token.kind === 'char') return { type: 'lit', text: String.fromCharCode(token.code) };
        if (token.kind === 'class') return readClass(token.text, token.where);
        if (token.kind === '(') {
            const inner = choice();
            expect(')');
            return inner;
        }
        throw new Error(`Unexpected ${token.kind} in the grammar at line ${token.where}`);
    }
    while (k < tokens.length) {
        const name = expect('name');
        expect('is');
        if (rules.has(name.text)) throw new Error(`${name.text} is defined twice in the grammar, at line ${name.where}`);
        rules.set(name.text, { name: name.text, body: choice(), where: name.where });
    }
    const missing = [];
    const visit = (node) => {
        if (node.type === 'ref' && !rules.has(node.name)) missing.push(`${node.name} at line ${node.where}`);
        for (const child of [node.item, node.except, ...(node.items || [])]) if (child) visit(child);
    };
    for (const rule of rules.values()) visit(rule.body);
    if (missing.length) throw new Error('Used and never defined in the grammar: ' + missing.join(', '));
    return rules;
}

/** The symbols a rule's body names, wherever they stand in it. */
function referenced(node, into = new Set()) {
    if (node.type === 'ref') into.add(node.name);
    for (const child of [node.item, node.except, ...(node.items || [])]) if (child) referenced(child, into);
    return into;
}

// ---- Recognising -------------------------------------------------------------

const inClass = (node, unit) => node.ranges.some(([low, high]) => unit >= low && unit <= high) !== node.negated;

function union(lists) {
    if (lists.length === 1) return lists[0];
    const seen = new Set();
    for (const list of lists) for (const end of list) seen.add(end);
    return [...seen];
}

/**
 * A recogniser for the grammar. `derives(symbol, text)` says whether the
 * whole of the text derives from the symbol; `read(symbol, text)` says that
 * and how far into the text any derivation got, for a message that says
 * where a text stops being the language.
 */
function recogniser(rules) {
    const names = [...rules.keys()];
    const number = new Map(names.map((name, index) => [name, index]));
    // Each node becomes a function from a position to the positions where it
    // can end, over the text and the table of results of the current run.
    function build(node) {
        switch (node.type) {
            case 'lit': {
                const { text } = node;
                return (run, at) => {
                    if (!run.text.startsWith(text, at)) return [];
                    run.reach(at + text.length);
                    return [at + text.length];
                };
            }
            case 'class':
                return (run, at) => {
                    if (at >= run.text.length || !inClass(node, run.text.charCodeAt(at))) return [];
                    run.reach(at + 1);
                    return [at + 1];
                };
            case 'seq': {
                const parts = node.items.map(build);
                return (run, at) => {
                    let ends = [at];
                    for (const part of parts) {
                        ends = union(ends.map((end) => part(run, end)));
                        if (!ends.length) return ends;
                    }
                    return ends;
                };
            }
            case 'alt': {
                const parts = node.items.map(build);
                return (run, at) => union(parts.map((part) => part(run, at)));
            }
            case 'opt': {
                const part = build(node.item);
                return (run, at) => union([[at], part(run, at)]);
            }
            case 'star':
            case 'plus': {
                const part = build(node.item);
                // Every end reached by going round again, but never round on
                // the spot: an item that can match nothing would go round for
                // ever, and adds no end by doing so.
                const more = (run, from) => {
                    const seen = new Set(from);
                    const todo = [...from];
                    while (todo.length) {
                        const at = todo.pop();
                        for (const end of part(run, at)) {
                            if (end > at && !seen.has(end)) {
                                seen.add(end);
                                todo.push(end);
                            }
                        }
                    }
                    return [...seen];
                };
                return node.type === 'star' ? (run, at) => more(run, [at]) : (run, at) => more(run, part(run, at));
            }
            case 'minus': {
                const part = build(node.item);
                const except = build(node.except);
                return (run, at) => {
                    const ends = part(run, at);
                    if (!ends.length) return ends;
                    // What the exception matches is no part of a program, and
                    // is not counted in how far the program was read.
                    const not = new Set(run.aside(() => except(run, at)));
                    return ends.filter((end) => !not.has(end));
                };
            }
            case 'ref': {
                const index = number.get(node.name);
                return (run, at) => run.rule(index, at);
            }
        }
        throw new Error('A node of no known kind: ' + node.type);
    }
    const bodies = names.map((name) => build(rules.get(name).body));
    const PENDING = { ends: [], high: 0 };
    // `high` is the furthest a terminal has matched in what is being worked
    // out. Every terminal is tried only where what comes before it in some
    // derivation has ended, so the furthest of them all is how far some
    // derivation of the symbol read the text before it failed, or finished.
    // A symbol's result is kept with how far it read, so that a second use
    // of the result counts it too.
    function begin(text) {
        const width = text.length + 1;
        const memo = new Map();
        let high = 0;
        const run = {
            text,
            reach(at) { if (at > high) high = at; },
            aside(work) {
                const kept = high;
                try { return work(); } finally { high = kept; }
            },
            rule(index, at) {
                const key = index * width + at;
                const known = memo.get(key);
                if (known === PENDING) throw new Error(`The grammar is left recursive at ${names[index]}`);
                if (known !== undefined) {
                    if (known.high > high) high = known.high;
                    return known.ends;
                }
                memo.set(key, PENDING);
                const outer = high;
                high = 0;
                const ends = bodies[index](run, at);
                memo.set(key, { ends, high });
                if (outer > high) high = outer;
                return ends;
            },
            get furthest() { return high; }
        };
        return run;
    }
    function check(symbol) {
        if (!number.has(symbol)) throw new Error(`The grammar has no symbol ${symbol}`);
        return number.get(symbol);
    }
    return {
        derives(symbol, text) {
            const index = check(symbol);
            return begin(text).rule(index, 0).includes(text.length);
        },
        /** Whether the whole text derives from the symbol, and how far any derivation of it read. */
        read(symbol, text) {
            const index = check(symbol);
            const run = begin(text);
            const ends = run.rule(index, 0);
            return { derives: ends.includes(text.length), furthest: run.furthest };
        }
    };
}

// ---- Deriving ----------------------------------------------------------------

/** xorshift32, seeded, so that a text made from a seed can be made again from it. */
function randomSource(seed) {
    let state = Math.imul(seed, 0x9e3779b1) >>> 0 || 1;
    const next = () => {
        state ^= state << 13; state >>>= 0;
        state ^= state >>> 17;
        state ^= state << 5; state >>>= 0;
        return state / 4294967296;
    };
    for (let round = 0; round < 8; round++) next();
    return {
        next,
        between: (low, high) => low + Math.floor(next() * (high - low + 1)),
        pick: (list) => list[Math.floor(next() * list.length)],
        chance: (probability) => next() < probability
    };
}

// The characters a class is drawn from when a text is made. A negated class
// takes in nearly every character, and only the printable ones of ASCII are
// offered for it, with the class's own say on each.
function members(node) {
    if (node.negated) {
        const out = [];
        for (let unit = 0x20; unit < 0x7f; unit++) if (inClass(node, unit)) out.push(String.fromCharCode(unit));
        return out;
    }
    const out = [];
    for (const [low, high] of node.ranges) for (let unit = low; unit <= high && out.length < 4096; unit++) out.push(String.fromCharCode(unit));
    return out;
}

/**
 * A maker of random texts from the grammar.
 *
 * `derive(symbol, random, options)` makes one text that derives from the
 * symbol. Options:
 * - `hooks`: for a symbol, a function given the random source and the
 *   symbols being derived, outermost first, that returns the text to use in
 *   its place, or undefined to derive it as usual. A hook is how a caller
 *   chooses names that a program has declared; what it returns is not
 *   checked here, and the caller checks the whole.
 * - `force`: for a symbol whose body is a choice, which alternative to take.
 * - `depth`: how deep symbols may nest before only the shortest ways out are
 *   taken.
 */
function deriver(rules, recognise) {
    // How deep the least deep derivation of each node goes, by symbols, so
    // that a text being made can always be finished.
    const least = new Map();
    function depthOf(node) {
        switch (node.type) {
            case 'lit': case 'class': case 'opt': case 'star': return 0;
            case 'seq': return Math.max(...node.items.map(depthOf));
            case 'alt': return Math.min(...node.items.map(depthOf));
            case 'plus': return depthOf(node.item);
            case 'minus': return depthOf(node.item);
            case 'ref': return least.has(node.name) ? 1 + least.get(node.name) : Infinity;
        }
        return Infinity;
    }
    for (let changed = true; changed;) {
        changed = false;
        for (const [name, rule] of rules) {
            const depth = depthOf(rule.body);
            if (depth < (least.has(name) ? least.get(name) : Infinity)) {
                least.set(name, depth);
                changed = true;
            }
        }
    }
    for (const name of rules.keys()) if (!least.has(name)) throw new Error(`${name} derives no finite text`);
    const pool = new Map();
    function derive(symbol, random, { hooks = {}, force = {}, depth = 14 } = {}) {
        const stack = [];
        function make(node, budget, forced) {
            switch (node.type) {
                case 'lit': return node.text;
                case 'class': {
                    if (!pool.has(node)) pool.set(node, members(node));
                    const offered = pool.get(node);
                    // Mostly a plain space where a space will do, so that a
                    // text stays readable; now and then any other.
                    if (offered.includes(' ') && random.chance(0.8)) return ' ';
                    return random.pick(offered);
                }
                case 'seq': return node.items.map((item) => make(item, budget)).join('');
                case 'alt': {
                    if (forced !== undefined) return make(node.items[forced], budget);
                    const fitting = node.items.filter((item) => depthOf(item) <= budget);
                    return make(random.pick(fitting.length ? fitting : node.items), budget);
                }
                case 'opt': return depthOf(node.item) <= budget && random.chance(0.5) ? make(node.item, budget) : '';
                case 'star':
                case 'plus': {
                    let out = node.type === 'plus' ? make(node.item, budget) : '';
                    if (depthOf(node.item) <= budget) while (random.chance(0.4)) out += make(node.item, budget);
                    return out;
                }
                case 'minus': {
                    // Made again until the exception does not match it. The
                    // exception is a few words, so this ends at once nearly
                    // always; after a hundred tries the grammar is wrong.
                    for (let tries = 0; tries < 100; tries++) {
                        const made = make(node.item, budget);
                        if (!recognise.derivesNode(node.except, made)) return made;
                    }
                    throw new Error('Nothing but the exception came of ' + JSON.stringify(node));
                }
                case 'ref': {
                    stack.push(node.name);
                    try {
                        const hook = hooks[node.name];
                        const hooked = hook ? hook(random, stack.slice(0, -1)) : undefined;
                        if (hooked !== undefined) return hooked;
                        const rule = rules.get(node.name);
                        return make(rule.body, budget - 1, force[node.name]);
                    } finally {
                        stack.pop();
                    }
                }
            }
            throw new Error('A node of no known kind: ' + node.type);
        }
        if (!rules.has(symbol)) throw new Error(`The grammar has no symbol ${symbol}`);
        stack.push(symbol);
        return make(rules.get(symbol).body, depth, force[symbol]);
    }
    return { derive, alternatives: (symbol) => (rules.get(symbol).body.type === 'alt' ? rules.get(symbol).body.items : [rules.get(symbol).body]) };
}

// ---- The messages the document lists ------------------------------------------

/**
 * The specification read whole: its grammar, a recogniser and a maker of
 * texts for it, and its tables of messages, each row with a matcher.
 *
 * A message is written in a table as the compiler words it, without the
 * "Line N: " in front, and with a placeholder where a part of it comes from
 * the program: `<any>` for any text, and `<symbol>` for a text that derives
 * from that symbol of the grammar.
 */
function readSpecification(markdown = fs.readFileSync(SPECIFICATION, 'utf8')) {
    const rules = readGrammar(fenced(markdown, 'ebnf'));
    const recognise = recogniser(rules);
    // The exception of a `-` is worked out on a text of its own when a text
    // is made, so the recogniser is lent a way to read one node.
    recognise.derivesNode = (node, text) => {
        if (node.type === 'ref') return recognise.derives(node.name, text);
        const name = '\u0000' + rules.size;
        const one = new Map(rules);
        one.set(name, { name, body: node });
        return recogniser(one).derives(name, text);
    };
    const make = deriver(rules, recognise);

    function matcher(pattern, where) {
        const parts = [];
        let rest = pattern;
        for (let match; (match = /<([a-z][a-z-]*)>/.exec(rest)) !== null;) {
            if (match.index) parts.push({ text: rest.slice(0, match.index) });
            const symbol = match[1];
            if (symbol !== 'any' && !rules.has(symbol)) throw new Error(`The placeholder <${symbol}> at line ${where} names no symbol of the grammar`);
            parts.push({ symbol });
            rest = rest.slice(match.index + match[0].length);
        }
        if (rest) parts.push({ text: rest });
        // Tried at every split, since a placeholder's text is whatever makes
        // the rest of the message fit. A message has two or three at most.
        function fits(k, message, at) {
            if (k === parts.length) return at === message.length;
            const part = parts[k];
            if (part.text !== undefined) return message.startsWith(part.text, at) && fits(k + 1, message, at + part.text.length);
            for (let end = at + 1; end <= message.length; end++) {
                const piece = message.slice(at, end);
                if ((part.symbol === 'any' || recognise.derives(part.symbol, piece)) && fits(k + 1, message, end)) return true;
            }
            return false;
        }
        return (message) => fits(0, message, 0);
    }

    // The tables, each known by the word at the head of its first column,
    // and their messages read from the last.
    const listed = { rule: [], limit: [], shape: [], warning: [] };
    const HEADS = { Rule: 'rule', Limit: 'limit', 'Refused for its shape': 'shape', Warning: 'warning' };
    for (const table of tables(markdown)) {
        const kind = HEADS[table.header[0]];
        if (!kind) continue;
        for (const row of table.rows) {
            const said = spans(row.cells[row.cells.length - 1]);
            if (!said.length) throw new Error(`A row with no message at line ${row.line}`);
            for (const pattern of said) {
                listed[kind].push({ kind, what: row.cells[0], pattern, line: row.line, matches: matcher(pattern, row.line) });
            }
        }
    }
    return { markdown, rules, recognise, make, listed, random: randomSource };
}

/** A compiler's message without the line it names. */
const unlined = (message) => message.replace(/^Line \d+: /, '');

module.exports = { SPECIFICATION, readSpecification, readGrammar, recogniser, fenced, tables, spans, referenced, randomSource, unlined };
