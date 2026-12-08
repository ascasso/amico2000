'use strict';

// Scripts read the way a page reads them: one after another into one global
// scope, with no module, no require and nothing of Node's in reach.
//
// A file that is both a Node module and a page's <script> is two programs.
// The Node tests run the first. This runs the second, in a context of its
// own from node:vm, which has the language's built-ins and nothing else:
// no require, no process, no Buffer, no timers. A script that reaches for
// any of them stops with a ReferenceError here, as it would on the page.
//
// What it does not do is draw anything. There is no document and no window
// unless a test hands them in as `globals`.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');

/**
 * Loads `files`, paths from the repository's root, in the order given, as
 * the <script> tags of one page would.
 *
 * A file may instead be given as `{ file, text }`: the text is run in its
 * place, under the file's name. tests/compiler-messages.test.js runs a copy
 * of the compiler that it has marked, and has to load it as the page loads
 * the files themselves.
 *
 * Returns `evaluate(expression)`, which reads a value out of the page's
 * global scope, and `names()`, the properties of its global object. A
 * top-level `const` is in the scope without being such a property, as on a
 * page, so `evaluate('AmicoCompiler')` finds what `names()` does not list.
 */
function loadAsPage(files, globals = {}) {
    const context = vm.createContext({ ...globals });
    const evaluate = (expression) => vm.runInContext(expression, context);
    for (const script of files) {
        const { file, text } = typeof script === 'string'
            ? { file: script, text: fs.readFileSync(path.join(ROOT, script), 'utf8') } : script;
        new vm.Script(text, { filename: file }).runInContext(context);
    }
    // An array made in the page's scope is not one of the caller's, and
    // would compare unequal to one that lists the same names.
    return { evaluate, names: () => Array.from(evaluate('Object.getOwnPropertyNames(globalThis)')) };
}

module.exports = { loadAsPage, ROOT };
