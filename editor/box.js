/**
 * =============================================================================
 * The text box where Amico is written
 * =============================================================================
 *
 * The page where Amico is written has a <textarea>, and this script makes a
 * small editor of it: the program in colour, its lines numbered, the line
 * the caret is on lit, and a mark beside each line the compiler has
 * something to say about.
 *
 * The textarea still does all the editing. Its own text is made invisible,
 * and a <pre> laid exactly over it shows the same text in colour. So the
 * caret, the selection, undo, a phone's keyboard, a screen reader and an
 * input method are the browser's own, and work as in any text box. The
 * <pre> holds the text as one text node, coloured by the browser's
 * highlights (the CSS Custom Highlight API), which is how it draws the
 * text exactly as the textarea does; a browser without them gets a <span>
 * for each coloured piece.
 *
 * The two show the same characters, in the same font, at the same place,
 * and neither scrolls by itself. They grow with the program, and when a
 * line is too long for the page they scroll sideways together, inside one
 * element. There are no two scroll positions to keep in step, which is
 * where this way of colouring a text box usually goes wrong.
 *
 * That the two agree is measured, not assumed: see fit(), below. Where they
 * do not, the box takes itself down and leaves the plain textarea, which is
 * plainer to look at and never wrong.
 *
 * What the program is made of, the colour of each piece and where its
 * lines end, comes from editor/language.js and the compiler's lexicon. This
 * script knows the page and nothing of the language.
 *
 * Its styles are one block of CSS, between box:begin and box:end, in the
 * page's <style>: every rule in it is under .amico-box. On a page it
 * expects compiler/compile.js and editor/language.js to have been loaded
 * first.
 *
 * Amico is new: it was written in 2026 and is no part of what ASEL sold.
 */
const AmicoBox = (() => {
    'use strict';

    const underNode = typeof module !== 'undefined' && module.exports;
    const language = underNode ? require('./language').AmicoLanguage : AmicoLanguage;
    const { lexicon } = underNode ? require('../compiler/compile') : AmicoCompiler;

    // ---- Lines, by two rules ------------------------------------------------
    //
    // The compiler ends a line at LF, at CR LF, at a CR alone, and at U+2028
    // and U+2029. A textarea ends one only at the first three, and draws the
    // other two as a blank character within its line. Its value has no CR
    // at all: Chrome makes every CR LF and every CR alone an LF, whether the
    // text is typed, pasted or set. So the two rules part only where a
    // program has U+2028 or U+2029 in it.
    //
    // A line the compiler names goes by its rule: a problem's line, and the
    // caret's line that onCursor reports. What the eye sees goes by the
    // box's: the numbers in the gutter and the lit band.
    const COMPILER_END = new RegExp(lexicon.lineEnd, 'g');
    const BOX_END = /\r\n|[\r\n]/g;

    // Where each line starts, by one of the two rules.
    function startsOf(text, pattern) {
        const starts = [0];
        pattern.lastIndex = 0;
        for (let match; (match = pattern.exec(text)) !== null;) {
            // A pattern that matched nothing would never move on.
            if (match[0] === '') { pattern.lastIndex++; continue; }
            starts.push(match.index + match[0].length);
        }
        return starts;
    }

    // The line, from 1, that a position is in: the last line that starts at
    // or before it. A position between the CR and the LF of a CR LF is in the
    // line that the pair ends.
    function lineIn(starts, offset) {
        let low = 0;
        let high = starts.length - 1;
        while (low < high) {
            const middle = (low + high + 1) >> 1;
            if (starts[middle] <= offset) low = middle; else high = middle - 1;
        }
        return low + 1;
    }

    const text$ = (text) => String(text ?? '');

    /** The compiler's line, from 1, that a position in the text is in. */
    function compilerLineAt(text, offset) {
        return lineIn(startsOf(text$(text), COMPILER_END), offset);
    }

    /** The line, from 1, that the textarea shows a position on. */
    function boxLineAt(text, offset) {
        return lineIn(startsOf(text$(text), BOX_END), offset);
    }

    /**
     * Where the compiler's line `line` starts in the text. A line before the
     * first is the first, and one after the last is the last.
     */
    function compilerLineStart(text, line) {
        const starts = startsOf(text$(text), COMPILER_END);
        const wanted = Number.isFinite(line) ? Math.trunc(line) : 1;
        return starts[Math.min(Math.max(wanted, 1), starts.length) - 1];
    }

    /**
     * For each of the compiler's lines, the line the textarea shows it
     * starting on: `map[k - 1]` for the compiler's line k.
     */
    function lineMap(text) {
        const value = text$(text);
        const box = startsOf(value, BOX_END);
        return startsOf(value, COMPILER_END).map((start) => lineIn(box, start));
    }

    // ---- The coloured layer, as data ----------------------------------------

    /**
     * The text in colour, as the layer draws it: one entry for each line the
     * textarea shows, each a row of pieces `{ text, kind }`. `kind` is one of
     * language.tokens()'s, or null for what is not coloured: spaces, and the
     * U+2028 and U+2029 that end the compiler's lines inside the textarea's.
     *
     * Each line of the compiler's is coloured by itself, since that is how
     * the compiler reads it: a comment ends at a U+2028 too. Joined with LF
     * between them, the pieces give back the text character for character,
     * as the textarea holds it.
     */
    function colouredLines(text) {
        const value = text$(text);
        const lines = [[]];
        const add = (piece, kind) => {
            if (!piece) return;
            const row = lines[lines.length - 1];
            const last = row[row.length - 1];
            // Neighbours of one kind are one piece: fewer elements to draw,
            // and the same text.
            if (last && last.kind === kind) last.text += piece;
            else row.push({ text: piece, kind });
        };
        const colour = (own) => {
            let at = 0;
            for (const token of language.tokens(own)) {
                const from = Math.max(token.from, at);
                if (token.to <= from) continue;
                add(own.slice(at, from), null);
                add(own.slice(from, token.to), token.kind);
                at = token.to;
            }
            add(own.slice(at), null);
        };
        // A line end of the compiler's is a line end of the textarea's where
        // it is LF, CR LF or CR, and a character within the line otherwise.
        const end = (written) => {
            written.split(/\r\n|[\r\n]/).forEach((part, k) => {
                if (k > 0) lines.push([]);
                add(part, null);
            });
        };
        let start = 0;
        COMPILER_END.lastIndex = 0;
        for (let match; (match = COMPILER_END.exec(value)) !== null;) {
            if (match[0] === '') { COMPILER_END.lastIndex++; continue; }
            colour(value.slice(start, match.index));
            end(match[0]);
            start = match.index + match[0].length;
        }
        colour(value.slice(start));
        return lines;
    }

    // ---- Marks, as data -----------------------------------------------------

    /**
     * Where the marks for some problems go: one mark to each line of the
     * textarea that has a problem, an error if any of its problems is one.
     * `row` is the textarea's line and `line` the compiler's, of the first
     * problem there. A problem with no line marks nothing; one past the end
     * of the text marks the last line, where the compiler ran out.
     *
     * @param {string} text
     * @param {{kind: string, line: number|null, text: string}[]} problems
     * @returns {{row: number, line: number, kind: string, texts: string[]}[]}
     */
    function marksFor(text, problems) {
        const value = text$(text);
        const starts = startsOf(value, COMPILER_END);
        const box = startsOf(value, BOX_END);
        const byRow = new Map();
        for (const problem of Array.isArray(problems) ? problems : []) {
            if (!problem || !Number.isFinite(problem.line)) continue;
            const line = Math.min(Math.max(Math.trunc(problem.line), 1), starts.length);
            const row = lineIn(box, starts[line - 1]);
            if (!byRow.has(row)) byRow.set(row, { row, line, kind: 'warning', texts: [] });
            const mark = byRow.get(row);
            if (problem.kind !== 'warning') mark.kind = 'error';
            mark.texts.push(String(problem.text ?? ''));
        }
        return [...byRow.values()].sort((a, b) => a.row - b.row);
    }

    // ---- The box's own words ------------------------------------------------
    //
    // The problems come worded by the page. These are the few words the box
    // adds of its own, for a screen reader, in the page's two languages.
    // The Italian is the words program.js gives the page: "Avvertenza" for a
    // warning, and "riga" for a line, as the hints of language.js have it.
    //
    // The note is read out with the text box, since Tab does not leave it as
    // it leaves another; it is not seen. Its Italian is the manual's "noi",
    // and "casella di testo" for the box, which "editor" would have been in
    // English.
    const WORDS = Object.freeze({
        'mark.error': { en: 'Error, line {line}', it: 'Errore, riga {line}' },
        'mark.warning': { en: 'Warning, line {line}', it: 'Avvertenza, riga {line}' },
        note: {
            en: 'Tab indents. Press Escape, then Tab, to leave the editor. Ctrl+Space lists the words that can go here.',
            it: 'Tab fa rientrare la riga. Per uscire dalla casella di testo premiamo Esc e poi Tab. '
                + 'Con Ctrl+Spazio vediamo le parole che possono andare a questo punto.'
        },
        list: { en: 'Words that can go here', it: 'Parole che possono andare qui' }
    });

    /** One of the box's own sentences, in a language, with its values. */
    function say(key, values = {}, lang = 'en') {
        const entry = Object.prototype.hasOwnProperty.call(WORDS, key) ? WORDS[key] : null;
        if (!entry) throw new Error(`The Amico box has no sentence named ${key}`);
        return entry[lang === 'it' ? 'it' : 'en'].replace(/\{(\w+)\}/g,
            (whole, name) => (Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : whole));
    }

    // ---- Keys and the list of words, as data ----------------------------------

    /**
     * What a key does to the text, by language.js: an edit, or null for
     * the browser's own. Enter, Tab and Shift+Tab, and Backspace.
     *
     * @returns {null|{from: number, to: number, insert: string, start: number, end: number}}
     */
    function keyEdit(key, text, start, end, shift = false) {
        const value = text$(text);
        if (key === 'Enter') return language.enter(value, start, end);
        if (key === 'Tab') return language.tab(value, start, end, Boolean(shift));
        if (key === 'Backspace') return language.backspace(value, start, end);
        return null;
    }

    /**
     * The words that may finish the one before the caret, and the stretch
     * of the text one of them replaces: from the word's start to the caret.
     * The line is the compiler's, as language.complete() reads it.
     *
     * @returns {null|{from: number, to: number, options: {label: string, insert: string, kind: string, hint: string}[]}}
     */
    function completionAt(text, caret, lang = 'en', forced = false) {
        const value = text$(text);
        const at = Math.min(Math.max(Number.isFinite(caret) ? Math.trunc(caret) : 0, 0), value.length);
        const line = compilerLineAt(value, at);
        const start = compilerLineStart(value, line);
        // The line's number goes with it (#70): what the compiler takes on a
        // line depends on the lines above it, and two lines can read alike.
        const found = language.complete(value.slice(start, at), value, lang === 'it' ? 'it' : 'en', Boolean(forced), line);
        return found ? { from: start + found.from, to: at, options: found.options } : null;
    }

    /**
     * Where the list of words goes: under the caret, or over it when there
     * is more room there and too little under it, and inside what is seen
     * of the page. Its height is at most the room it has, and it scrolls;
     * there is no cap on how many words it holds.
     *
     * @param {{left: number, top: number, bottom: number}} caret - the caret's box
     * @param {{width: number, height: number}} size - the list's own size
     * @param {{left: number, top: number, right: number, bottom: number}} seen - what is seen of the page
     * @returns {{left: number, top: number, maxHeight: number, above: boolean}}
     */
    function placeList(caret, size, seen) {
        // Two pixels from the caret's line and from the top and bottom of
        // what is seen; four from its sides, so that the list's edge shows.
        const GAP = 2;
        const SIDE = 4;
        const under = seen.bottom - caret.bottom - 2 * GAP;
        const over = caret.top - seen.top - 2 * GAP;
        const below = size.height <= under || under >= over;
        const room = Math.max(below ? under : over, 0);
        const height = Math.min(size.height, room);
        const top = below ? caret.bottom + GAP : caret.top - GAP - height;
        const width = Math.min(size.width, seen.right - seen.left - 2 * SIDE);
        const left = Math.max(seen.left + SIDE, Math.min(caret.left, seen.right - SIDE - width));
        return { left, top, maxHeight: room, above: !below };
    }

    // ---- Whether the two layers agree ---------------------------------------
    //
    // The properties that decide where a glyph is drawn. The textarea is
    // given the coloured layer's values of each, in its style attribute, so
    // that a rule of the page that styles the textarea cannot move its
    // characters from under their colours. Only a rule marked !important
    // could, and the check finds that.
    const GLYPH = Object.freeze(['font-family', 'font-size', 'font-style', 'font-weight', 'font-stretch',
        'font-variant-ligatures', 'font-variant-caps', 'font-variant-numeric', 'font-variant-east-asian',
        'font-variant-position', 'font-feature-settings', 'font-variation-settings', 'font-kerning',
        'font-optical-sizing', 'font-size-adjust', 'font-synthesis', 'line-height', 'letter-spacing',
        'word-spacing', 'tab-size', 'text-transform', 'text-indent', 'text-align', 'text-rendering',
        'white-space', 'direction', 'unicode-bidi', 'writing-mode', 'text-orientation']);
    const SIDES = Object.freeze(['top', 'right', 'bottom', 'left']);

    // The most an inset inside the textarea may be, in pixels, taken over
    // both sides. Old reports give iOS Safari a few pixels; more than this is
    // not an inset but a box that does not fit.
    const MOST_INSET = 12;
    // Sizes are whole pixels, each rounded on its own.
    const SLACK = 1;
    // How often, in ms, the fit is looked at with nothing happening to the
    // box, while the page is in sight (#71). A look that finds the box as
    // it was took about 10 ms of the page's time on the largest example,
    // and 16 ms on a text of 3,000 lines, measured in headless Chrome on
    // 2026-12-10: under 1% of the page's time at this pace.
    const LOOK_EVERY = 2000;

    /**
     * The verdict on some measurements. Each is a pair of sizes, width and
     * height, of the same text drawn by the textarea and by the layer with
     * no padding and no border: `probes` for two fixed texts, `live` for the
     * program (null when it is empty, and nothing is drawn).
     *
     * They fit when the textarea's sizes are the layer's, or larger by the
     * same amount for every text: an inset that the browser keeps inside
     * the textarea, which the layer's padding can make up. Anything else is
     * not made up by padding, and the box is better taken down. `styles`
     * names the properties of GLYPH in which the two differ, which is
     * enough on its own.
     *
     * @returns {{fits: true, inset: {x: number, y: number}}|{fits: false, reason: string}}
     */
    function fitVerdict({ styles = [], probes = [], live = null } = {}) {
        if (styles.length) return { fits: false, reason: `the text box has another ${styles.join(', ')}` };
        const gap = ({ box, layer }) => [box[0] - layer[0], box[1] - layer[1]];
        const near = (a, b) => Math.abs(a[0] - b[0]) <= SLACK && Math.abs(a[1] - b[1]) <= SLACK;
        const gaps = probes.map(gap);
        const inset = gaps.length ? gaps[0] : [0, 0];
        if (!gaps.every((each) => near(each, inset))) {
            return { fits: false, reason: 'the text box draws text wider or taller than the coloured layer' };
        }
        if (Math.abs(inset[0]) <= SLACK) inset[0] = 0;
        if (Math.abs(inset[1]) <= SLACK) inset[1] = 0;
        if (inset[0] < 0 || inset[1] < 0 || inset[0] > MOST_INSET || inset[1] > MOST_INSET) {
            return { fits: false, reason: `the text box keeps an inset of ${inset[0]} by ${inset[1]} pixels` };
        }
        if (live && !near(gap(live), inset)) {
            return { fits: false, reason: 'the program is drawn wider or taller in the text box than in the coloured layer' };
        }
        // Where the inset is, side by side, cannot be measured: a scroll
        // size counts both sides of it, or one. It is taken to be the same
        // on both.
        return { fits: true, inset: { x: inset[0] / 2, y: inset[1] / 2 } };
    }

    // Two fixed texts for the probes: one character, and lines of several
    // lengths with a tab, so that a difference in the size of a glyph, in
    // a tab or in a line's height shows as a different gap.
    const PROBES = Object.freeze(['x', 'loop\n\tdisplay.data = $FF  # MW\n    end']);

    // Ends the coloured layer. The textarea gives a last line to a text that
    // ends in LF, and a line to no text at all; a <pre> gives neither unless
    // something is on it. This is a character of no width, outside the text.
    const END = '\u200B';

    // ---- How much is coloured ------------------------------------------------
    //
    // Chrome's highlights cost time in proportion to how many there are, and
    // more than that where many are on one line. One keystroke and the two
    // frames after it, measured in headless Chrome on 2026-12-08: about
    // 30 ms with 2,000 coloured pieces on short lines, 100 ms with 16,000
    // and 900 ms with 64,000; on a single line, 60 ms with 2,000 and 850 ms
    // with 8,000. The examples have 19 to 1,839. Code gives one or two to a
    // byte, so the 508 bytes that fit give about a thousand; only comments
    // and constants, which take no room, could bring a program that fits
    // past the limit, by the thousand. A text with more than MOST_PIECES,
    // or longer than MOST_TEXT, which is then not read for colours at all,
    // is drawn in the layer's own ink, so that a file of something else,
    // opened by mistake, does not make every key wait.
    const MOST_PIECES = 3000;
    const MOST_TEXT = 64 * 1024;

    /**
     * colouredLines(), or the same lines with nothing coloured where there
     * would be more than the box colours.
     */
    function colouredWithin(text) {
        const value = text$(text);
        if (value.length <= MOST_TEXT) {
            const lines = colouredLines(value);
            let pieces = 0;
            for (const row of lines) for (const piece of row) if (piece.kind !== null) pieces++;
            if (pieces <= MOST_PIECES) return lines;
        }
        return value.split(/\r\n|[\r\n]/).map((line) => (line === '' ? [] : [{ text: line, kind: null }]));
    }

    // The kinds of piece language.tokens() gives, each with its colour in
    // the CSS.
    const KINDS = Object.freeze(['comment', 'text', 'word', 'builtin', 'number', 'name', 'mark', 'other']);

    /**
     * The coloured stretches of the text, as `[kind, from, to]` offsets
     * into it: what the layer colours, its lines joined by LF as the
     * textarea's are.
     */
    function runsOf(lines) {
        const runs = [];
        let at = 0;
        lines.forEach((row, k) => {
            if (k > 0) at++;
            for (const piece of row) {
                if (piece.kind !== null) runs.push([piece.kind, at, at + piece.text.length]);
                at += piece.text.length;
            }
        });
        return runs;
    }

    // ---- Colouring one text node ------------------------------------------
    //
    // The layer could be a <span> for each coloured piece, and in a browser
    // without the CSS Custom Highlight API it is. But in Chrome a glyph in a
    // span of its own is not drawn exactly where the textarea draws it: its
    // ink is shaded a little differently at the edges, as if moved by a
    // tenth of a device pixel (measured on the examples: the centre of a
    // glyph's ink 0.06 to 0.17 device pixels to the right, never a whole
    // pixel, in 974 to 3,821 pixels of a screenful). Where the caret goes is
    // not in question; the look of the letters is. One text node, coloured
    // by highlights, is drawn as the textarea draws it.
    //
    // Comments are not highlighted: they take the layer's own colour. A line
    // with a highlight on it is drawn with its ink cut at the line's first
    // and last character, and a '#' at the start of a line reaches a little
    // to the left of its character, so a line of comment, the commonest line
    // to start with one, is better drawn as plain text, which is how the
    // textarea draws it. (Seen in Chrome: half a device pixel of the '#' cut
    // on two lines of sum.amico.)
    const PLAIN = 'comment';

    // A highlight is named on the page, not on the box, and the registry
    // holds one of each name. Every box shares them, each with ranges of
    // its own text.
    //
    // Fix for #71: the names a box put in the registry were left there,
    // empty, when it was refused or taken down. They are taken out when
    // the last box that uses them is given back, so the boxes of a page
    // are counted, registry by registry. A name that was registered before
    // any box, by someone else, is not the box's to take out.
    const registries = new WeakMap();

    function highlighter(view) {
        const registry = view.CSS && view.CSS.highlights;
        const Highlight = view.Highlight;
        if (!registry || typeof registry.get !== 'function' || typeof Highlight !== 'function') return null;
        const shared = registries.get(registry) || { boxes: 0, made: new Map() };
        const sets = new Map();
        for (const kind of KINDS) {
            if (kind === PLAIN) continue;
            const name = `amico-box-${kind}`;
            let set = registry.get(name);
            if (!set) {
                set = new Highlight();
                registry.set(name, set);
                shared.made.set(name, set);
            }
            sets.set(kind, set);
        }
        // Counted only once every name is there: a registry that refuses
        // one throws before, and the box colours by spans.
        shared.boxes++;
        registries.set(registry, shared);
        let released = false;
        // A static range is enough: the text node it is over is replaced,
        // not changed, and a live one would be updated for nothing.
        const range = (node, from, to) => {
            if (typeof view.StaticRange === 'function') {
                return new view.StaticRange({ startContainer: node, startOffset: from, endContainer: node, endOffset: to });
            }
            const live = node.ownerDocument.createRange();
            live.setStart(node, from);
            live.setEnd(node, to);
            return live;
        };
        let mine = [];
        const clear = () => {
            for (const [set, each] of mine) set.delete(each);
            mine = [];
        };
        return {
            paint(node, runs) {
                clear();
                for (const [kind, from, to] of runs) {
                    const set = sets.get(kind);
                    // A comment, or a kind the box does not know, is left in
                    // the layer's own colour.
                    if (!set) continue;
                    const each = range(node, from, to);
                    set.add(each);
                    mine.push([set, each]);
                }
            },
            clear,
            // The box is done with the highlights: its ranges go, and with
            // the last box the names it registered, where they are still
            // the ones it registered and hold nothing.
            release() {
                clear();
                if (released) return;
                released = true;
                if (--shared.boxes > 0) return;
                for (const [name, set] of shared.made) {
                    if (registry.get(name) === set && set.size === 0) registry.delete(name);
                }
                shared.made.clear();
            }
        };
    }

    // ---- The box -------------------------------------------------------------

    let serial = 0;
    const taken = new WeakSet();

    const px = (value) => `${value}px`;

    // Calls each listener, and lets none stop the others or the box: an
    // error in one is reported as the browser reports any, and the rest go on.
    function tell(listeners, ...values) {
        for (const listener of listeners) {
            try {
                listener(...values);
            } catch (error) {
                setTimeout(() => { throw error; }, 0);
            }
        }
    }

    /**
     * Builds the box around a textarea already in the page.
     *
     * @param {HTMLTextAreaElement} textarea
     * @param {{language?: string}} [options]
     * @returns {object|null} the box, or null when it cannot colour the text
     *     faithfully; the textarea is then exactly as it was
     */
    function attach(textarea, options = {}) {
        if (typeof document === 'undefined' || !textarea || String(textarea.tagName).toUpperCase() !== 'TEXTAREA') return null;
        if (taken.has(textarea) || !textarea.parentNode || !textarea.isConnected) return null;
        const doc = textarea.ownerDocument;
        const view = doc.defaultView;
        let lang = options && options.language === 'it' ? 'it' : 'en';
        let id;
        do { id = `amico-box-${++serial}`; } while (doc.getElementById(id));

        // ---- What the textarea was, to give it back as it was ---------------
        const was = {
            style: textarea.getAttribute('style'),
            attributes: new Map(),
            focused: doc.activeElement === textarea,
            selection: [textarea.selectionStart, textarea.selectionEnd, textarea.selectionDirection],
            scroll: [textarea.scrollTop, textarea.scrollLeft]
        };
        const setAttribute = (name, value) => {
            if (!was.attributes.has(name)) was.attributes.set(name, textarea.getAttribute(name));
            textarea.setAttribute(name, value);
        };
        // Only where the page said nothing: what it chose stays.
        const offerAttribute = (name, value) => { if (!textarea.hasAttribute(name)) setAttribute(name, value); };

        const make = (tag, name) => {
            const element = doc.createElement(tag);
            element.className = name;
            return element;
        };

        // ---- The box's elements --------------------------------------------
        //
        // [marks | numbers | scroller [stack [band, textarea, layer]]]
        //
        // The marks come last in the document, though drawn first, so that
        // Tab reaches them after the text and not before it.
        const box = make('div', 'amico-box');
        const numbers = make('div', 'amico-box-numbers');
        numbers.setAttribute('aria-hidden', 'true');
        const scroller = make('div', 'amico-box-scroller');
        const stack = make('div', 'amico-box-stack');
        const band = make('div', 'amico-box-band');
        band.setAttribute('aria-hidden', 'true');
        const layer = make('pre', 'amico-box-layer');
        layer.setAttribute('aria-hidden', 'true');
        const marks = make('div', 'amico-box-marks');
        box.id = id;
        // How to leave the box, read out with it and not seen; and the list
        // of words that may finish the one being typed, placed by the script.
        const note = make('span', 'amico-box-note');
        note.id = `${id}-note`;
        const list = make('ul', 'amico-box-list');
        list.id = `${id}-list`;
        list.setAttribute('role', 'listbox');
        list.hidden = true;

        // The box takes the textarea's place and size, so that the page does
        // not move when it is attached: its margins, its place in a flex or
        // grid parent, its height as the least the box has, and its width
        // where it did not fill its line.
        const rect = textarea.getBoundingClientRect();
        const look = view.getComputedStyle(textarea);
        for (const name of ['margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'vertical-align',
            'flex-grow', 'flex-shrink', 'flex-basis', 'align-self', 'justify-self', 'order',
            'grid-row-start', 'grid-row-end', 'grid-column-start', 'grid-column-end']) {
            box.style.setProperty(name, look.getPropertyValue(name));
        }
        if (/^inline/.test(look.display)) box.style.display = 'inline-grid';
        if (rect.height > 0) box.style.minHeight = px(rect.height);
        const parent = textarea.parentElement;
        if (parent && rect.width > 0) {
            const around = view.getComputedStyle(parent);
            const room = parent.clientWidth - parseFloat(around.paddingLeft) - parseFloat(around.paddingRight);
            const margins = parseFloat(look.marginLeft) + parseFloat(look.marginRight);
            if (Math.abs(rect.width + margins - room) >= 1) box.style.width = px(rect.width);
        }

        textarea.parentNode.insertBefore(box, textarea);
        box.append(numbers, scroller, marks, note, list);
        scroller.append(stack);
        stack.append(band, textarea, layer);
        taken.add(textarea);

        // The textarea's own text is invisible and its box is the stack's.
        // Set in its style attribute, and `!important` there, which no rule
        // of the page can override: an `!important` of the page's beat the
        // plain inline style, and `#source { left: 20px !important }` moved
        // the textarea away from its colours with nothing to notice it. What
        // shapes the glyphs is shared another way, and compared (fit()).
        const OWN = {
            position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', margin: '0',
            'border-style': 'none', 'border-width': '0', 'border-radius': '0', 'box-sizing': 'border-box',
            'min-width': '0', 'min-height': '0', 'max-width': 'none', 'max-height': 'none',
            resize: 'none', overflow: 'hidden', display: 'block', 'z-index': '1',
            background: 'transparent', color: 'transparent', '-webkit-text-fill-color': 'transparent',
            'text-shadow': 'none', 'box-shadow': 'none', outline: 'none', appearance: 'none', '-webkit-appearance': 'none',
            transform: 'none', translate: 'none', rotate: 'none', scale: 'none'
        };
        for (const [name, value] of Object.entries(OWN)) textarea.style.setProperty(name, value, 'important');
        // A line stays a line: the textarea never wraps one, and neither does
        // the layer. And a program is not prose, for the browser to correct,
        // spell or capitalise, which on a phone would make `If` of `if`.
        setAttribute('wrap', 'off');
        offerAttribute('spellcheck', 'false');
        offerAttribute('autocapitalize', 'off');
        offerAttribute('autocomplete', 'off');
        offerAttribute('autocorrect', 'off');
        // The textarea stays a textbox, and says that it has a list of words
        // to offer, where the list is, and whether it is open. The note is
        // added to whatever description the page gave it.
        setAttribute('aria-autocomplete', 'list');
        setAttribute('aria-controls', list.id);
        setAttribute('aria-expanded', 'false');
        const described = (textarea.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        setAttribute('aria-describedby', [...described, note.id].join(' '));
        const dropAttribute = (name) => {
            if (!was.attributes.has(name)) was.attributes.set(name, textarea.getAttribute(name));
            textarea.removeAttribute(name);
        };

        // ---- Fitting the textarea to the layer ----------------------------
        let inset = { x: 0, y: 0 };
        let base = [0, 0, 0, 0];
        // What the layout of the text is, for the band and the marks.
        const metrics = { top: 0, left: 0, line: 0 };

        // The layer's look, given to the textarea; and the layer's padding
        // made larger by the inset, if the textarea has one.
        function share() {
            for (const side of SIDES) layer.style.removeProperty(`padding-${side}`);
            const own = view.getComputedStyle(layer);
            for (const name of GLYPH) textarea.style.setProperty(name, own.getPropertyValue(name));
            // The layer's own colour is a comment's, so the caret's is said
            // apart, as the layer's caret-color, which nothing else reads.
            textarea.style.setProperty('caret-color', own.getPropertyValue('caret-color'));
            base = SIDES.map((side) => parseFloat(own.getPropertyValue(`padding-${side}`)) || 0);
            SIDES.forEach((side, k) => textarea.style.setProperty(`padding-${side}`, px(base[k])));
            if (inset.x || inset.y) {
                SIDES.forEach((side, k) => layer.style.setProperty(`padding-${side}`, px(base[k] + (k % 2 ? inset.x : inset.y))));
            }
            metrics.top = base[0] + inset.y;
            metrics.left = base[3] + inset.x;
            const height = parseFloat(own.lineHeight);
            metrics.line = Number.isFinite(height) && height > 0 ? height : 0;
            numbers.style.paddingTop = px(metrics.top);
        }

        // Sizes of a textarea and a <pre> drawing the same text, with no
        // padding, no border and no room, so that each one's scroll size is
        // its text's. On a textarea of Chrome the scroll width counts the
        // padding on the left and not on the right, and on a <pre> both;
        // without padding the question does not arise.
        const BARE = { position: 'absolute', left: '0', top: '0', width: '0', height: '0', 'min-width': '0', 'min-height': '0',
            'max-width': 'none', 'max-height': 'none', padding: '0', 'border-width': '0', margin: '0', overflow: 'hidden' };
        const bare = (element) => { for (const [name, value] of Object.entries(BARE)) element.style.setProperty(name, value); };
        const sizes = (element) => [element.scrollWidth, element.scrollHeight];

        // The two fixed texts, drawn by a fresh textarea and a fresh <pre>
        // that have the layer's look and nothing of the page's.
        function probe() {
            const own = view.getComputedStyle(layer);
            const pair = [doc.createElement('textarea'), doc.createElement('pre')];
            pair[0].setAttribute('wrap', 'off');
            for (const element of pair) {
                element.setAttribute('aria-hidden', 'true');
                element.tabIndex = -1;
                for (const name of GLYPH) element.style.setProperty(name, own.getPropertyValue(name));
                bare(element);
                element.style.visibility = 'hidden';
                stack.append(element);
            }
            const found = PROBES.map((text) => {
                pair[0].value = text;
                pair[1].textContent = text + END;
                return { box: sizes(pair[0]), layer: sizes(pair[1]) };
            });
            pair.forEach((element) => element.remove());
            return found;
        }

        // The program itself, drawn by the textarea and by the layer. The
        // stack is held at its size meanwhile, so that nothing around it
        // moves, and everything is put back before the browser draws.
        function measureLive() {
            if (textarea.value === '') return null;
            const held = stack.getAttribute('style');
            const kept = [textarea.getAttribute('style'), layer.getAttribute('style')];
            const scroll = [textarea.scrollTop, textarea.scrollLeft];
            const frame = stack.getBoundingClientRect();
            stack.style.width = px(frame.width);
            stack.style.height = px(frame.height);
            bare(textarea);
            bare(layer);
            const found = { box: sizes(textarea), layer: sizes(layer) };
            const restore = (element, value) => {
                if (value === null) element.removeAttribute('style'); else element.setAttribute('style', value);
            };
            restore(textarea, kept[0]);
            restore(layer, kept[1]);
            restore(stack, held);
            [textarea.scrollTop, textarea.scrollLeft] = scroll;
            return found;
        }

        // The properties in which the textarea now differs from the layer.
        function styleDifferences() {
            const mine = view.getComputedStyle(layer);
            const its = view.getComputedStyle(textarea);
            const differ = GLYPH.filter((name) => its.getPropertyValue(name) !== mine.getPropertyValue(name));
            SIDES.forEach((side, k) => {
                if (Math.abs((parseFloat(its.getPropertyValue(`padding-${side}`)) || 0) - base[k]) > 0.01) differ.push(`padding-${side}`);
            });
            return differ;
        }

        /**
         * Whether the layer draws every character where the textarea has
         * it; and, if the textarea keeps an inset, the layer's padding
         * made up to it.
         */
        function fit() {
            inset = { x: 0, y: 0 };
            share();
            const verdict = fitVerdict({ styles: styleDifferences(), probes: probe(), live: measureLive() });
            if (verdict.fits && (verdict.inset.x || verdict.inset.y)) {
                inset = verdict.inset;
                share();
            }
            return verdict;
        }

        // ---- Drawing -------------------------------------------------------

        // A browser whose highlights will not be made colours by spans.
        let painter = null;
        try {
            painter = highlighter(view);
        } catch (error) {
            painter = null;
        }

        // The text into the layer: one text node coloured by highlights, or
        // a span for each coloured piece where there are none. Text nodes
        // either way, so that a `<` or an `&` in a program is a character.
        function fill(text) {
            const lines = colouredWithin(text);
            if (painter) {
                // The lines joined as runsOf() counts them, which is the
                // textarea's own text: it has no line end but LF.
                const node = doc.createTextNode(lines.map((row) => row.map((piece) => piece.text).join('')).join('\n') + END);
                layer.replaceChildren(node);
                painter.paint(node, runsOf(lines));
                return;
            }
            const fragment = doc.createDocumentFragment();
            lines.forEach((row, k) => {
                if (k > 0) fragment.append('\n');
                for (const piece of row) {
                    if (piece.kind === null) {
                        fragment.append(piece.text);
                    } else {
                        const span = doc.createElement('span');
                        span.className = `amico-box-${piece.kind}`;
                        span.textContent = piece.text;
                        fragment.append(span);
                    }
                }
            });
            fragment.append(END);
            layer.replaceChildren(fragment);
        }

        let shownRows = 0;
        let litRow = 0;
        function number(rows) {
            if (rows === shownRows) return;
            const fragment = doc.createDocumentFragment();
            for (let row = 1; row <= rows; row++) {
                if (row > 1) fragment.append('\n');
                const span = doc.createElement('span');
                span.textContent = String(row);
                fragment.append(span);
            }
            numbers.replaceChildren(fragment);
            shownRows = rows;
            litRow = 0;
        }

        const caretOf = () => (textarea.selectionDirection === 'backward' ? textarea.selectionStart : textarea.selectionEnd);

        // The band behind the caret's line, and the line's number in ink.
        function light() {
            const row = boxLineAt(textarea.value, caretOf());
            band.style.top = px(metrics.top + (row - 1) * metrics.line);
            band.style.height = px(metrics.line);
            if (row === litRow) return;
            const spans = numbers.children;
            if (spans[litRow - 1]) spans[litRow - 1].classList.remove('amico-box-here');
            if (spans[row - 1]) spans[row - 1].classList.add('amico-box-here');
            litRow = row;
        }

        let problems = [];
        let drawnMarks = '';
        function mark() {
            const found = marksFor(textarea.value, problems);
            const signature = JSON.stringify([found, metrics]);
            if (signature === drawnMarks) {
                // Only the language may have changed: the labels change where
                // they stand, and a mark that has the focus keeps it.
                Array.from(marks.children).forEach((button, k) => {
                    button.setAttribute('aria-label', say(`mark.${found[k].kind}`, { line: found[k].line }, lang));
                });
                return;
            }
            const focusedRow = marks.contains(doc.activeElement) ? Number(doc.activeElement.dataset.row) : 0;
            drawnMarks = signature;
            const fragment = doc.createDocumentFragment();
            found.forEach((each, k) => {
                const button = make('button', `amico-box-problem amico-box-${each.kind}`);
                button.type = 'button';
                button.dataset.row = String(each.row);
                button.style.top = px(metrics.top + (each.row - 1) * metrics.line);
                button.style.height = px(metrics.line);
                button.setAttribute('aria-label', say(`mark.${each.kind}`, { line: each.line }, lang));
                const shape = make('span', 'amico-box-shape');
                shape.setAttribute('aria-hidden', 'true');
                const tip = make('span', 'amico-box-tip');
                tip.id = `${id}-tip-${k + 1}`;
                tip.setAttribute('role', 'tooltip');
                tip.textContent = each.texts.join('\n');
                button.setAttribute('aria-describedby', tip.id);
                button.append(shape, tip);
                // Pressed, the mark takes the caret to its line, where the
                // problem is to be put right.
                button.addEventListener('click', () => goToLine(each.line));
                // Escape puts the text away, until the pointer or the focus
                // leaves the mark, as a tooltip should allow.
                button.addEventListener('keydown', (event) => {
                    if (event.key === 'Escape') button.classList.add('amico-box-quiet');
                });
                const wake = () => button.classList.remove('amico-box-quiet');
                // A window that loses the focus blurs the mark too, and gives
                // it back when it returns: the mark is then still the page's
                // active element, and the text stays away. (Chrome without a
                // screen does so at an Escape.)
                button.addEventListener('blur', () => { if (doc.activeElement !== button) wake(); });
                button.addEventListener('mouseleave', wake);
                fragment.append(button);
            });
            marks.replaceChildren(fragment);
            const again = found.findIndex((each) => each.row === focusedRow);
            if (again >= 0) marks.children[again].focus({ preventScroll: true });
        }

        function drawn() {
            const text = textarea.value;
            fill(text);
            number(startsOf(text, BOX_END).length);
            light();
            mark();
        }

        // Drawn after each change. Should a browser unlike Chrome throw on
        // the way, the layer would keep the old text over the new, in a
        // textarea whose own text is invisible: the box is taken down
        // instead, and the program stays in sight.
        function draw() {
            try {
                drawn();
            } catch (error) {
                fallBack(`the text could not be drawn (${error && error.message})`);
            }
        }

        // ---- Listening -------------------------------------------------------

        const changeListeners = [];
        const cursorListeners = [];
        let reported = null;
        const listening = [];
        const listen = (target, type, handler, options) => {
            target.addEventListener(type, handler, options);
            listening.push(() => target.removeEventListener(type, handler, options));
        };
        let observer = null;
        let mode = 'box';

        // The compiler's line of the caret, told when it is not the one last
        // told.
        function report() {
            const line = compilerLineAt(textarea.value, caretOf());
            if (line === reported) return;
            reported = line;
            tell(cursorListeners, line);
        }

        function caretMoved() {
            if (mode === 'box') light();
            report();
        }

        let checking = 0;
        let redraw = false;
        // Another look at the fit, at most once a frame: when the box changes
        // size, when fonts arrive, and after the text changes, since a page
        // may restyle the textarea at any time.
        function checkSoon() {
            redraw = true;
            lookSoon();
        }

        // Fix for #71: a rule of the page that parts the two layers, added
        // while nothing happened to the box, was seen only at the next
        // edit, resize or font load. The same look is now also taken when
        // the textarea takes the focus, and every LOOK_EVERY ms while the
        // page is in sight (lookIdle()). Those looks draw nothing unless
        // the fit moved the text: one that finds the box as it was costs
        // the fit's few layouts and no more.
        function lookSoon() {
            if (checking || mode !== 'box') return;
            checking = view.requestAnimationFrame(() => {
                checking = 0;
                // A box the page has taken out of itself is not measured,
                // and could not be given back.
                if (mode !== 'box' || !box.isConnected) return;
                const was = [metrics.top, metrics.left, metrics.line].join();
                let verdict;
                try {
                    verdict = fit();
                } catch (error) {
                    verdict = { fits: false, reason: `the fit could not be measured (${error && error.message})` };
                }
                if (!verdict.fits) {
                    fallBack(verdict.reason);
                    return;
                }
                const moved = [metrics.top, metrics.left, metrics.line].join() !== was;
                const asked = redraw;
                redraw = false;
                if (asked || moved) draw();
            });
        }

        let idling = 0;
        function lookIdle() {
            if (!doc.hidden) lookSoon();
        }

        // What a change of the text sets going, once for each change.
        function changed() {
            if (mode === 'box') draw();
            tell(changeListeners);
            report();
            checkSoon();
        }

        function onInput(event) {
            // An edit of the box's own is told once, when it is done: Chrome
            // gives an input event for each line of what is inserted.
            if (applying) {
                heard = true;
                return;
            }
            changed();
            offerAfter(event);
        }

        function onSelection() {
            if (doc.activeElement === textarea) caretMoved();
        }

        // The textarea is as large as its text and has nothing to scroll.
        // Should a browser scroll it all the same, its characters would leave
        // their colours behind, so it is put back.
        function onScroll() {
            if (textarea.scrollTop || textarea.scrollLeft) {
                textarea.scrollTop = 0;
                textarea.scrollLeft = 0;
            }
        }

        // ---- Keys ------------------------------------------------------------
        //
        // An edit of the box's own, by a key or by a word taken from the
        // list, is one replacement made as typing is: the stretch selected,
        // then the browser's insertText over it. So it is one step of the
        // browser's undo, and the page hears input events as for any typing:
        // Chrome gives one for each line of what is inserted, and the box's
        // own listeners are told of the change once. Where the browser will
        // not insert, the text is replaced by hand, which undo does not know.
        let applying = false;
        let heard = false;
        function applyEdit(edit) {
            const before = textarea.value;
            const wanted = language.apply(before, edit);
            applying = true;
            heard = false;
            try {
                // A stretch replaced by what it holds already, as Tab over
                // blank lines, is left alone. Replaced all the same, a
                // selection made backwards came back forwards, its caret at
                // the other end, where the page was told the caret's line
                // had moved and the next Shift+arrow grew it.
                if (before.slice(edit.from, edit.to) !== edit.insert) {
                    textarea.setSelectionRange(edit.from, edit.to);
                    let done = false;
                    try {
                        // An empty insertText deletes the selection in
                        // Chrome; delete is the command that says so.
                        done = edit.insert === ''
                            ? doc.execCommand('delete', false)
                            : doc.execCommand('insertText', false, edit.insert);
                    } catch (error) {
                        done = false;
                    }
                    if (!done || textarea.value !== wanted) {
                        if (textarea.value !== before) textarea.value = before;
                        textarea.setRangeText(edit.insert, edit.from, edit.to, 'end');
                        const init = { bubbles: true, inputType: edit.insert ? 'insertText' : 'deleteContentBackward', data: edit.insert || null };
                        textarea.dispatchEvent(typeof view.InputEvent === 'function' ? new view.InputEvent('input', init) : new view.Event('input', init));
                    }
                }
                if (textarea.selectionStart !== edit.start || textarea.selectionEnd !== edit.end) textarea.setSelectionRange(edit.start, edit.end);
            } finally {
                applying = false;
            }
            const told = heard || textarea.value !== before;
            if (told) changed();
            caretMoved();
            return told;
        }

        // After Escape, Tab leaves the box as it leaves any other: the one
        // way out by the keyboard, since Tab is otherwise the box's own.
        let leaving = false;
        const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'AltGraph', 'Fn', 'OS']);
        const plainKey = (event) => !event.altKey && !event.ctrlKey && !event.metaKey;

        function onKeyDown(event) {
            // Nothing while an input method is composing: its keys are its own.
            if (event.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
            if (offer && onListKey(event)) return;
            const key = event.key;
            if (key === 'Escape' && plainKey(event)) {
                leaving = true;
                return;
            }
            if (key === 'Tab' && plainKey(event) && leaving) {
                leaving = false;
                return;
            }
            if (!MODIFIERS.has(key)) leaving = false;
            if ((key === ' ' || event.code === 'Space') && event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
                event.preventDefault();
                offerNow(true);
                return;
            }
            if (!plainKey(event)) return;
            // Shift+Enter is the browser's: a line end and nothing more.
            if (key === 'Enter' && event.shiftKey) return;
            if (key === 'Backspace' && event.shiftKey) return;
            editByKey(event, key);
        }

        function editByKey(event, key) {
            if (key !== 'Enter' && key !== 'Tab' && key !== 'Backspace') return;
            const edit = keyEdit(key, textarea.value, textarea.selectionStart, textarea.selectionEnd, event.shiftKey);
            if (!edit) {
                // Tab is the box's own whatever it does, and so is Shift+Tab:
                // with no margin to take away it does nothing, rather than
                // leave the box backwards where Tab never leaves it forwards.
                // Escape first leaves either way (onKeyDown).
                if (key === 'Tab' && mode === 'box') event.preventDefault();
                return;
            }
            event.preventDefault();
            closeList();
            applyEdit(edit);
        }

        // With the colours taken down, Enter and Backspace still keep the
        // margins; Tab is the browser's again, since the note that says how
        // to leave went with the box.
        function onPlainKeyDown(event) {
            if (event.isComposing || event.keyCode === 229 || event.defaultPrevented || !plainKey(event) || event.shiftKey) return;
            if (event.key === 'Enter' || event.key === 'Backspace') editByKey(event, event.key);
        }

        // ---- The list of words ------------------------------------------------
        //
        // It opens as a word or a dot is typed, or on Ctrl+Space, and narrows
        // as the word grows. Up and Down choose, Enter or Tab or a click take,
        // Escape closes it and nothing else. Moving the caret, or leaving the
        // box, closes it too.
        let offer = null;
        let placing = 0;

        function offerAfter(event) {
            if (applying) {
                closeList();
                return;
            }
            const typed = event && event.inputType === 'insertText' && typeof event.data === 'string' && /[A-Za-z0-9_$.]$/.test(event.data);
            if (typed || offer) offerNow(offer ? offer.forced : false);
            else closeList();
        }

        function offerNow(forced) {
            const caret = textarea.selectionEnd;
            if (textarea.selectionStart !== caret) {
                closeList();
                return;
            }
            const found = completionAt(textarea.value, caret, lang, forced);
            if (!found) {
                closeList();
                return;
            }
            const kept = offer && offer.options[offer.active] ? offer.options[offer.active].insert : null;
            const again = kept === null ? -1 : found.options.findIndex((option) => option.insert === kept);
            offer = { ...found, forced, active: again >= 0 ? again : 0 };
            showList();
        }

        function showList() {
            const fragment = doc.createDocumentFragment();
            offer.options.forEach((option, k) => {
                const item = make('li', 'amico-box-option');
                item.id = `${list.id}-${k + 1}`;
                item.setAttribute('role', 'option');
                item.setAttribute('aria-selected', String(k === offer.active));
                if (k === offer.active) item.classList.add('amico-box-active');
                const label = make('span', 'amico-box-label');
                label.textContent = option.label;
                const hint = make('span', 'amico-box-hint');
                hint.textContent = option.hint;
                item.append(label, hint);
                item.addEventListener('click', () => take(k));
                fragment.append(item);
            });
            list.replaceChildren(fragment);
            list.hidden = false;
            setAttribute('aria-expanded', 'true');
            setAttribute('aria-activedescendant', `${list.id}-${offer.active + 1}`);
            placeNow();
            // Placing it closes it where the caret is out of sight, as after
            // Ctrl+Space on a page scrolled away from the caret.
            if (offer) keepInView();
        }

        function closeList() {
            if (placing) view.cancelAnimationFrame(placing);
            placing = 0;
            if (!offer && list.hidden) return;
            offer = null;
            list.hidden = true;
            list.replaceChildren();
            if (mode === 'box') {
                setAttribute('aria-expanded', 'false');
                dropAttribute('aria-activedescendant');
            }
        }

        function choose(k) {
            const count = offer.options.length;
            const before = list.children[offer.active];
            offer.active = (k + count) % count;
            const now = list.children[offer.active];
            if (before) {
                before.classList.remove('amico-box-active');
                before.setAttribute('aria-selected', 'false');
            }
            now.classList.add('amico-box-active');
            now.setAttribute('aria-selected', 'true');
            setAttribute('aria-activedescendant', now.id);
            keepInView();
        }

        // The chosen word in sight inside the list, without scrolling the page.
        function keepInView() {
            const item = list.children[offer.active];
            if (!item) return;
            if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
            else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
                list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
            }
        }

        function take(k) {
            if (!offer || !offer.options[k]) return;
            const { from, to } = offer;
            const insert = offer.options[k].insert;
            closeList();
            if (doc.activeElement !== textarea) textarea.focus({ preventScroll: true });
            applyEdit({ from, to, insert, start: from + insert.length, end: from + insert.length });
        }

        // A key while the list is open: true when the list took it.
        function onListKey(event) {
            if (!plainKey(event)) return false;
            const key = event.key;
            if (key === 'ArrowDown' || key === 'ArrowUp') {
                if (event.shiftKey) return false;
                event.preventDefault();
                choose(offer.active + (key === 'ArrowDown' ? 1 : -1));
                return true;
            }
            if ((key === 'Enter' || key === 'Tab') && !event.shiftKey) {
                event.preventDefault();
                take(offer.active);
                return true;
            }
            if (key === 'Escape') {
                // The list's alone: not the page's, which may close a dialog
                // on it, and not the first half of leaving the box.
                event.preventDefault();
                event.stopPropagation();
                closeList();
                return true;
            }
            return false;
        }

        // The caret's box on the screen, found in the layer, which draws the
        // same characters at the same places as the textarea.
        function caretBox(offset) {
            const walker = doc.createTreeWalker(layer, view.NodeFilter.SHOW_TEXT);
            let left = offset;
            let node = walker.nextNode();
            while (node && left > node.data.length) {
                left -= node.data.length;
                node = walker.nextNode();
            }
            if (!node) return null;
            const range = doc.createRange();
            range.setStart(node, left);
            range.collapse(true);
            const found = range.getBoundingClientRect();
            if (found && (found.top || found.bottom || found.left)) return found;
            const rects = range.getClientRects();
            return rects.length ? rects[0] : null;
        }

        function placeNow() {
            if (!offer) return;
            const seen = view.visualViewport;
            const area = seen
                ? { left: seen.offsetLeft, top: seen.offsetTop, right: seen.offsetLeft + seen.width, bottom: seen.offsetTop + seen.height }
                : { left: 0, top: 0, right: view.innerWidth, bottom: view.innerHeight };
            const caret = caretBox(offer.to) || textarea.getBoundingClientRect();
            // A list for a caret out of sight would hang in the air.
            if (caret.bottom < area.top || caret.top > area.bottom || caret.left > area.right || caret.right < area.left) {
                closeList();
                return;
            }
            // Measured at its whole height, the list has nothing to scroll
            // and forgets how far it was scrolled; it is given that back.
            const scrolled = list.scrollTop;
            list.style.maxHeight = 'none';
            // No wider than what is seen, which on a page zoomed in is less
            // than the window the style sheet knows of.
            const room = px(Math.max(area.right - area.left - 8, 0));
            list.style.maxWidth = `min(30rem, ${room})`;
            list.style.minWidth = `min(14rem, ${room})`;
            list.style.left = '0px';
            list.style.top = '0px';
            list.style.visibility = 'hidden';
            const size = { width: list.offsetWidth, height: list.offsetHeight };
            const at = placeList({ left: caret.left, top: caret.top, bottom: caret.bottom }, size, area);
            list.style.left = px(at.left);
            list.style.top = px(at.top);
            list.style.maxHeight = px(at.maxHeight);
            list.scrollTop = scrolled;
            list.style.visibility = '';
            list.classList.toggle('amico-box-above', at.above);
        }

        // The page scrolled, or what is seen of it changed: the list follows
        // the caret, once a frame.
        function placeSoon() {
            if (!offer || placing) return;
            placing = view.requestAnimationFrame(() => {
                placing = 0;
                placeNow();
            });
        }

        function onListSelection() {
            if (!offer || doc.activeElement !== textarea) return;
            if (textarea.selectionStart !== offer.to || textarea.selectionEnd !== offer.to) closeList();
        }

        function onBlur() {
            leaving = false;
            closeList();
        }

        function words() {
            note.textContent = say('note', {}, lang);
            list.setAttribute('aria-label', say('list', {}, lang));
        }
        words();

        function start() {
            listen(textarea, 'keydown', onKeyDown);
            listen(textarea, 'blur', onBlur);
            listen(textarea, 'compositionstart', closeList);
            listen(doc, 'selectionchange', onListSelection);
            listen(textarea, 'mousedown', closeList);
            // A press on the list keeps the focus in the text box.
            listen(list, 'mousedown', (event) => event.preventDefault());
            listen(view, 'scroll', placeSoon, true);
            listen(view, 'resize', placeSoon);
            if (view.visualViewport) {
                listen(view.visualViewport, 'resize', placeSoon);
                listen(view.visualViewport, 'scroll', placeSoon);
            }
            listen(textarea, 'input', onInput);
            for (const type of ['keyup', 'mouseup', 'focus', 'select', 'selectionchange']) listen(textarea, type, caretMoved);
            listen(doc, 'selectionchange', onSelection);
            listen(textarea, 'scroll', onScroll);
            listen(view, 'resize', checkSoon);
            if (typeof view.ResizeObserver === 'function') {
                observer = new view.ResizeObserver(checkSoon);
                observer.observe(stack);
            }
            const fonts = doc.fonts;
            if (fonts) {
                if (fonts.ready && typeof fonts.ready.then === 'function') fonts.ready.then(checkSoon, () => {});
                if (typeof fonts.addEventListener === 'function') listen(fonts, 'loadingdone', checkSoon);
            }
            // The looks with nothing else happening (#71).
            listen(textarea, 'focus', lookSoon);
            idling = view.setInterval(lookIdle, LOOK_EVERY);
        }

        function stop() {
            while (listening.length) listening.pop()();
            if (observer) observer.disconnect();
            observer = null;
            if (checking) view.cancelAnimationFrame(checking);
            checking = 0;
            if (idling) view.clearInterval(idling);
            idling = 0;
        }

        // The textarea back in its place, with the attributes and the style
        // it had, and the selection and the focus given. Moving an element
        // takes its focus away, so the focus is given back after.
        function giveBack(focused, selection) {
            try {
                if (painter) painter.release();
            } catch (error) {
                // The colours go with the layer in any case.
            }
            box.parentNode.insertBefore(textarea, box);
            box.remove();
            // Chrome writes the style attribute from the inline style when it
            // is next read, and a removal made before that is undone by it:
            // the textarea came back with `style=""` where it had none. The
            // read makes the write happen first.
            textarea.getAttribute('style');
            if (was.style === null) textarea.removeAttribute('style'); else textarea.setAttribute('style', was.style);
            for (const [name, value] of was.attributes) {
                if (value === null) textarea.removeAttribute(name); else textarea.setAttribute(name, value);
            }
            textarea.setSelectionRange(...selection);
            if (focused) textarea.focus({ preventScroll: true });
            taken.delete(textarea);
        }
        const selectionNow = () => [textarea.selectionStart, textarea.selectionEnd, textarea.selectionDirection];

        // ---- The box, taken down after it was handed out ----------------------
        //
        // The page goes on with the same box. It answers as before over the
        // bare textarea, which the page cannot tell from its own plain box but
        // by the colours being gone.
        function fallBack(reason) {
            if (mode !== 'box') return;
            // Fix for #71: in the box the program scrolls sideways in the
            // scroller and down with the page, and the textarea never
            // scrolls; given back, it is as tall as the page makes it and
            // scrolls by itself, from 0. Where the program was seen, the
            // textarea is given the same view: the same columns, and the
            // line that was at the window's top at its top, with its top
            // at the window's. Seen from the top, or not seen, nothing moves
            // down: the textarea shows its first lines where the box did.
            const across = scroller.scrollLeft;
            const frame = stack.getBoundingClientRect();
            const above = metrics.line > 0 && frame.top + metrics.top < 0 && frame.bottom > 0
                ? -(frame.top + metrics.top) / metrics.line : 0;
            stop();
            closeList();
            giveBack(doc.activeElement === textarea, selectionNow());
            mode = 'plain';
            listen(textarea, 'input', () => {
                if (applying) heard = true; else changed();
            });
            listen(textarea, 'keydown', onPlainKeyDown);
            for (const type of ['keyup', 'mouseup', 'focus', 'select', 'selectionchange']) listen(textarea, type, report);
            listen(doc, 'selectionchange', () => { if (doc.activeElement === textarea) report(); });
            // The view the box had, kept (#71, above).
            textarea.scrollLeft = across;
            if (above > 0) {
                const plain = view.getComputedStyle(textarea);
                textarea.scrollTop = (parseFloat(plain.paddingTop) || 0) + above * (parseFloat(plain.lineHeight) || metrics.line);
                textarea.scrollIntoView({ block: 'start', inline: 'nearest' });
            }
            if (view.console) view.console.warn(`Amico box: the coloured layer was taken down, since ${reason}.`);
        }

        // ---- What the page is given -------------------------------------------

        function goToLine(line) {
            const at = compilerLineStart(textarea.value, line);
            textarea.focus({ preventScroll: true });
            textarea.setSelectionRange(at, at);
            if (mode === 'box') {
                scroller.scrollLeft = 0;
                caretMoved();
                const where = band.getBoundingClientRect();
                const seen = view.visualViewport;
                const top = seen ? seen.offsetTop : 0;
                const bottom = top + (seen ? seen.height : view.innerHeight);
                if (where.top < top || where.bottom > bottom) band.scrollIntoView({ block: 'center', inline: 'nearest' });
                // Fix for #71: a line of the compiler's can start inside one
                // of the textarea's, after a U+2028 or U+2029, and so far
                // along it that the start is past what the box shows. The
                // box is then scrolled sideways to put it in the middle, as
                // the band is put in the middle of the page.
                const caret = caretBox(at);
                const frame = scroller.getBoundingClientRect();
                if (caret && caret.left > frame.left + scroller.clientWidth - metrics.left) {
                    scroller.scrollLeft = caret.left - frame.left - scroller.clientWidth / 2;
                }
            } else {
                // The bare textarea scrolls by itself: its line is put in the
                // middle of it, as near as its line height tells.
                const height = parseFloat(view.getComputedStyle(textarea).lineHeight) || 0;
                textarea.scrollTop = Math.max(0, (boxLineAt(textarea.value, at) - 1) * height - textarea.clientHeight / 2);
                textarea.scrollLeft = 0;
                report();
                textarea.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }
        }

        const api = {
            getText: () => textarea.value,
            setText(text) {
                closeList();
                // As an edit of the box's own, through the browser's
                // editing, so that one undo brings back what an example or
                // a file replaced, as it does in the plain box of
                // editor/page.js. The command needs the focus.
                //
                // A textarea holds no CR: its value has LF where it was given
                // CR LF or CR. So the text is given LF here, or the browser
                // would store something other than the edit asked for, the
                // box would take that for a refusal and set the text behind
                // the browser's back, and the next undo, applied to a text
                // it did not make, would mix the old program with the new,
                // as it did with a file saved on Windows.
                textarea.focus({ preventScroll: true });
                const insert = text$(text).replace(/\r\n?/g, '\n');
                const told = applyEdit({ from: 0, to: textarea.value.length, insert, start: 0, end: 0 });
                textarea.scrollTop = 0;
                textarea.scrollLeft = 0;
                if (mode === 'box') scroller.scrollLeft = 0;
                // The same text again changes nothing, and is still told:
                // the page asked for it.
                if (!told) {
                    tell(changeListeners);
                    report();
                }
            },
            onChange(listener) {
                if (typeof listener === 'function') changeListeners.push(listener);
            },
            onCursor(listener) {
                if (typeof listener === 'function') cursorListeners.push(listener);
            },
            showProblems(list) {
                problems = (Array.isArray(list) ? list : []).map((each) => ({
                    kind: each && each.kind === 'warning' ? 'warning' : 'error',
                    line: each && Number.isFinite(each.line) ? each.line : null,
                    text: String(each && each.text !== undefined ? each.text : '')
                }));
                if (mode === 'box') mark();
            },
            goToLine,
            setLanguage(next) {
                lang = next === 'it' ? 'it' : 'en';
                if (mode !== 'box') return;
                words();
                mark();
                // An open list is worded again, its hints in the new language.
                if (offer) offerNow(offer.forced);
            },
            get element() {
                return mode === 'box' ? box : textarea;
            }
        };

        // ---- The first fit --------------------------------------------------
        //
        // Anything thrown while the box is first drawn and set listening, by
        // a browser that measures, colours or observes otherwise than
        // Chrome, gives the textarea back as it was found, as a fit that
        // fails does: a box left half made would show the program in
        // invisible ink.
        let verdict;
        try {
            fill(textarea.value);
            verdict = fit();
            if (verdict.fits) {
                drawn();
                if (was.focused) {
                    textarea.focus({ preventScroll: true });
                    textarea.setSelectionRange(...was.selection);
                }
                start();
            }
        } catch (error) {
            stop();
            verdict = { fits: false, reason: `it could not be made (${error && error.message})` };
        }
        if (!verdict.fits) {
            giveBack(was.focused, was.selection);
            [textarea.scrollTop, textarea.scrollLeft] = was.scroll;
            if (view.console) view.console.warn(`Amico box: not attached, since ${verdict.reason}.`);
            return null;
        }
        return Object.freeze(api);
    }

    return {
        attach,
        // The parts that need no page, for the tests.
        colouredLines,
        runsOf,
        colouredWithin,
        MOST_PIECES,
        MOST_TEXT,
        PLAIN,
        lineMap,
        compilerLineAt,
        boxLineAt,
        compilerLineStart,
        marksFor,
        fitVerdict,
        say,
        keyEdit,
        completionAt,
        placeList,
        GLYPH,
        END
    };
})();

// Export for the Node tests
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AmicoBox };
}
