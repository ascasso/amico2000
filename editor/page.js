/**
 * =============================================================================
 * AMICO 2000 - The Page Where Amico Is Written
 * =============================================================================
 *
 * amico.html is the page; this joins its parts. A program is written in a
 * text box, compiled a moment after each change, and what came of it is
 * shown everywhere at once: the sizes or the problems, the program line by
 * line as the manual's Tavola A, the link that hands it to the emulator, the
 * bytes to key in on a real board, and the files. editor/program.js makes all
 * of those from one compilation; this only puts them on the page.
 *
 * The text box is editor/box.js when it is there and can colour the text
 * faithfully; otherwise the bare <textarea>, behind the same few functions,
 * so that nothing else here knows which it has.
 *
 * Amico is new: it was written in 2026 and is no part of what ASEL sold.
 */

const AmicoPage = (() => {
    'use strict';

    const underNode = typeof module !== 'undefined' && module.exports;
    const program = underNode ? require('./program').AmicoProgram : AmicoProgram;

    // Where the program is kept between visits, beside the home page's own
    // keys, amico2000.lang and the rest.
    const STORAGE_KEY = 'amico2000.source';

    // How long after the last change the program is compiled again. Short
    // enough to feel immediate, long enough that a word typed quickly is one
    // compilation and not five.
    const SETTLE_MS = 150;

    // A file far larger than any program's text is not one. A program fills
    // 508 bytes, a handful of characters of source each, but comments have
    // no limit: the page saves what it holds, and opens again all it could
    // save (64 KB, the first limit, refused a file the page itself had
    // saved, found by a review on Codex).
    const LARGEST_FILE = 1024 * 1024;

    /**
     * The line, counted from 1 by the compiler's rule for a line end, that
     * holds the character at `offset`. An offset just after a line end is on
     * the next line, as a caret there is.
     *
     * @param {string} text
     * @param {number} offset
     * @returns {number}
     */
    function lineAt(text, offset) {
        const spans = program.lineSpans(text);
        for (let line = spans.length; line > 1; line--) {
            if (offset >= spans[line - 1].from) return line;
        }
        return 1;
    }

    /**
     * The text box as the page uses it, over a bare <textarea>: the same
     * functions editor/box.js gives, with no colours and no marks.
     *
     * @param {HTMLTextAreaElement} textarea
     */
    function plainBox(textarea) {
        const changed = [];
        const moved = [];
        let lastLine = 0;
        const cursor = () => {
            const line = lineAt(textarea.value, textarea.selectionStart);
            if (line === lastLine) return;
            lastLine = line;
            moved.forEach((listener) => listener(line));
        };
        textarea.addEventListener('input', () => {
            changed.forEach((listener) => listener());
            cursor();
        });
        for (const type of ['keyup', 'click', 'select', 'focus']) textarea.addEventListener(type, cursor);
        return {
            element: textarea,
            getText: () => textarea.value,
            setText(text) {
                // Through the editing commands where the browser has them,
                // so that Ctrl+Z brings back what was there before an
                // example or a file replaced it.
                textarea.focus();
                textarea.select();
                let done = false;
                try {
                    done = document.execCommand('insertText', false, text);
                } catch (err) {
                    done = false;
                }
                if (!done || textarea.value !== text) textarea.value = text;
                textarea.setSelectionRange(0, 0);
                textarea.scrollTop = 0;
                changed.forEach((listener) => listener());
                cursor();
            },
            onChange: (listener) => { changed.push(listener); },
            onCursor: (listener) => { moved.push(listener); },
            showProblems() {},
            goToLine(line) {
                const spans = program.lineSpans(textarea.value);
                const span = spans[Math.min(Math.max(line, 1), spans.length) - 1];
                textarea.focus();
                textarea.setSelectionRange(span.from, span.from);
                // The box scrolls by itself only as far as the caret's
                // column; the line has to be brought into view by hand. The
                // box draws a line where its text has a line feed, not at
                // every end the compiler counts (U+2028 and U+2029 are
                // within a line to it), so the line drawn is counted, not
                // the line named.
                const drawn = textarea.value.slice(0, span.from).split('\n').length;
                const height = parseFloat(getComputedStyle(textarea).lineHeight) || 20;
                textarea.scrollTop = Math.max(0, (drawn - 3) * height);
                cursor();
            },
            setLanguage() {}
        };
    }

    /** A file for the visitor to keep, made and given in one step. */
    function download(name, contents, type) {
        const url = URL.createObjectURL(new Blob([contents], { type }));
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        // After the click has been handled: the browser has the file by then.
        setTimeout(() => URL.revokeObjectURL(url), 0);
    }

    const hex = (value, digits = 2) => value.toString(16).toUpperCase().padStart(digits, '0');

    function start() {
        const $ = (id) => document.getElementById(id);
        const textarea = $('source');
        const language = () => AmicoLang.current;

        // The program kept from the last visit, or on a first visit the
        // manual's first program, is in the text area before any box is put
        // round it. Loading it through setText() would focus the box, and on
        // a phone that brings up the keyboard as the page opens.
        let kept = null;
        try {
            kept = localStorage.getItem(STORAGE_KEY);
        } catch (err) {
            kept = null;
        }
        textarea.value = kept !== null ? kept : AmicoExamples[0].source;

        let box = null;
        if (typeof AmicoBox !== 'undefined') {
            try {
                box = AmicoBox.attach(textarea, { language: language() });
            } catch (err) {
                console.error('The coloured editor could not start; the plain one is used.', err);
                box = null;
            }
        }
        if (!box) box = plainBox(textarea);

        // The last compilation, which everything on the page shows.
        let built = null;
        let shownLine = 0;

        // ---- The examples ----------------------------------------------

        const menu = $('examples');
        function wordExamples() {
            const it = language() === 'it' ? 'it' : 'en';
            menu.options[0].textContent = program.say('examples.choose', {}, it);
            AmicoExamples.forEach((example, index) => { menu.options[index + 1].textContent = example.title[it]; });
        }
        AmicoExamples.forEach((example) => {
            const option = document.createElement('option');
            option.value = example.file;
            menu.appendChild(option);
        });
        menu.addEventListener('change', () => {
            const chosen = AmicoExamples.find((example) => example.file === menu.value);
            // The menu is a way to load, not a setting: it goes back to its
            // first line, so the same example can be chosen again.
            menu.selectedIndex = 0;
            if (chosen) box.setText(chosen.source);
        });

        // ---- Files of the visitor's own -------------------------------------

        const picker = $('open-file');
        $('open').addEventListener('click', () => picker.click());
        picker.addEventListener('change', async () => {
            const file = picker.files && picker.files[0];
            picker.value = '';
            if (!file) return;
            if (file.size > LARGEST_FILE) {
                alert(program.say('open.tooLarge', { name: file.name, size: file.size }, language()));
                return;
            }
            try {
                box.setText(await file.text());
            } catch (err) {
                console.error('The file could not be read.', err);
                alert(program.say('open.unreadable', { name: file.name }, language()));
            }
        });
        $('save').addEventListener('click', () => download('program.amico', box.getText(), 'text/plain;charset=utf-8'));

        // ---- What came of the program -------------------------------------

        const status = $('status');
        const problems = $('problems');
        function showStatus() {
            const lang = language();
            status.textContent = built.ok ? program.sizesWorded(built.sizes, lang) : program.say('status.refused', {}, lang);
            problems.replaceChildren(...built.problems.map((found) => {
                const item = document.createElement('li');
                item.className = found.kind;
                const words = program.worded(found, lang);
                if (found.line === null) {
                    item.textContent = words;
                } else {
                    const go = document.createElement('button');
                    go.type = 'button';
                    go.textContent = words;
                    go.title = program.say('problem.go', { line: found.line }, lang);
                    go.addEventListener('click', () => box.goToLine(found.line));
                    item.appendChild(go);
                }
                return item;
            }));
            box.showProblems(built.problems.map((found) => ({ kind: found.kind, line: found.line, text: program.worded(found, lang) })));
        }

        // A tbody for each line of the program, the table's own: a tbody
        // inside another is no table, and the columns would not line up
        // with their headings.
        const tavola = $('tavola');
        const clearTavola = () => { for (const body of [...tavola.tBodies]) body.remove(); };
        function showTavola() {
            const lang = language();
            const groups = program.tavola(box.getText(), built.rows);
            clearTavola();
            tavola.append(...groups.map((group) => {
                const body = document.createElement('tbody');
                body.dataset.line = String(group.line);
                group.entries.forEach((entry, index) => {
                    const row = body.insertRow();
                    const address = row.insertCell();
                    address.className = 'address';
                    address.textContent = hex(entry.address, 4);
                    if (index === 0) {
                        // The line once, beside all that it became.
                        const written = document.createElement('th');
                        written.scope = 'rowgroup';
                        written.rowSpan = group.entries.length;
                        written.className = group.line ? 'amico' : 'amico own';
                        written.textContent = group.line ? group.source : program.say('tavola.own', {}, lang);
                        if (group.line) written.title = program.say('problem.go', { line: group.line }, lang);
                        row.appendChild(written);
                    }
                    const symbolic = row.insertCell();
                    symbolic.className = 'symbolic';
                    const parts = [...entry.labels.map((label) => label + ':'),
                        ...entry.notes.map((note) => '; ' + program.noteWorded(note, lang))];
                    if (entry.filler) parts.push('; ' + program.say('tavola.filler', {}, lang));
                    if (entry.text) parts.push(entry.text);
                    symbolic.textContent = parts.join('\n');
                    const machine = row.insertCell();
                    machine.className = 'machine';
                    machine.textContent = entry.bytes.map((byte) => hex(byte)).join(' ');
                });
                return body;
            }));
            light(shownLine);
        }

        // The rows of the line the caret is on, lit, as in the box.
        function light(line) {
            shownLine = line;
            for (const body of tavola.tBodies) {
                body.classList.toggle('current', body.dataset.line === String(line));
            }
        }

        const link = $('to-emulator');
        const dump = $('dump');

        // The address of the emulator this program will go to, if it is the
        // window that opened this page: the link's target names that window,
        // and the emulator takes that name. Null for any other: the browser
        // then finds or opens the window by name, at the link's own address.
        function emulatorAddress() {
            try {
                const opener = window.opener;
                if (!opener || opener.closed || opener.name !== link.target) return null;
                return opener.location.href;
            } catch (err) {
                // Another origin, or a browser that keeps file:// pages apart.
                return null;
            }
        }
        link.addEventListener('click', (event) => {
            settle();
            if (!built.ok) {
                event.preventDefault();
                return;
            }
            // Read now, not when the link was made: the emulator may have
            // been opened, moved or closed since.
            link.href = program.link(built.origin, built.binary, emulatorAddress());
        });
        // ---- Back to the emulator -----------------------------------------
        // The emulator names its window as the link above names its target
        // (main.js). If this page can find that window, the link at the top
        // brings it forward as it is: loading the emulator again would clear
        // its memory. If not, the emulator opens in a new window of that
        // name, so that the programs sent from here reach it, and this page
        // stays open. A browser finds a window by name only among those
        // related to this one, as the link above does: an emulator opened
        // on its own is not found, and another opens.
        const back = $('back');
        back.addEventListener('click', (event) => {
            // A click that asks for a new tab or window is the browser's.
            if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            // No address finds the window without loading anything in it,
            // and where there is none opens one, blank.
            const emulator = window.open('', link.target);
            // Refused: the link opens the emulator in a window of that
            // name, its own target, and this page stays.
            if (!emulator) return;
            event.preventDefault();
            if (notTheEmulator(emulator)) emulator.location.href = back.href;
            emulator.focus();
        });
        // A window that is blank, or that the emulator's window has since
        // left for another page. The emulator is the folder's page, whether
        // its address ends in /, /index or /index.html. A window this page
        // cannot read has gone to another site, unless the pages are files:
        // a browser keeps every page from file:// apart, the emulator too.
        function notTheEmulator(win) {
            const page = (address) => address.origin + address.pathname.replace(/\/index(\.html)?$/, '/');
            try {
                // about:blank is a page of its own, with no origin.
                return page(new URL(win.location.href)) !== page(new URL(back.href));
            } catch (err) {
                return location.protocol !== 'file:';
            }
        }

        function showOutputs() {
            document.body.classList.toggle('refused', !built.ok);
            if (!built.ok) {
                clearTavola();
                dump.textContent = '';
                link.removeAttribute('href');
                link.setAttribute('aria-disabled', 'true');
                for (const button of document.querySelectorAll('.needs-program')) button.disabled = true;
                return;
            }
            showTavola();
            dump.textContent = program.dump(built.origin, built.binary).join('\n');
            link.href = program.link(built.origin, built.binary);
            link.removeAttribute('aria-disabled');
            for (const button of document.querySelectorAll('.needs-program')) button.disabled = false;
        }

        // Each made when asked for: a sound is megabytes, and most visits
        // never want one.
        const files = {
            'save-asm': () => download('program.asm', built.assembly, 'text/plain;charset=utf-8'),
            'save-amtape': () => download('program.amtape', program.tape(built.origin, built.binary), 'application/octet-stream'),
            'save-bin': () => download('program.bin', built.binary, 'application/octet-stream'),
            'save-wav': () => download('program.wav', program.sound(built.origin, built.binary), 'audio/wav'),
            'save-leader': () => download('leader.wav', program.leader(), 'audio/wav')
        };
        for (const [id, make] of Object.entries(files)) {
            $(id).addEventListener('click', () => {
                settle();
                // The leader is the same for every program; the rest need one.
                if (id !== 'save-leader' && !built.ok) return;
                make();
            });
        }

        // ---- Compiling as the text changes -------------------------------

        let timer = null;
        function compileNow() {
            if (timer !== null) clearTimeout(timer);
            timer = null;
            built = program.build(box.getText());
            showStatus();
            showOutputs();
        }
        // What is on screen is what is sent or saved. A click in the moment
        // between a change and its compilation would otherwise act on the
        // program as it was before the change, so it compiles first. (Found
        // by a review on Codex, as was the keeping below.)
        function settle() {
            if (timer !== null) compileNow();
        }
        // Kept at every change, not at every compilation, so that a page
        // left or reloaded within that moment keeps the last change too.
        function keep() {
            try {
                localStorage.setItem(STORAGE_KEY, box.getText());
            } catch (err) {
                // Storage blocked: the program lasts until the page is closed.
            }
        }
        box.onChange(() => {
            keep();
            if (timer !== null) clearTimeout(timer);
            timer = setTimeout(compileNow, SETTLE_MS);
        });
        box.onCursor(light);

        AmicoLang.onChange((lang) => {
            wordExamples();
            box.setLanguage(lang);
            if (built) {
                showStatus();
                if (built.ok) showTavola();
            }
        });

        wordExamples();
        compileNow();
    }

    if (!underNode) document.addEventListener('DOMContentLoaded', start);

    return { STORAGE_KEY, SETTLE_MS, LARGEST_FILE, lineAt, plainBox };
})();

// Export for the Node tests
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AmicoPage };
}
