'use strict';

// "Back to the emulator", for the pages beside it: the two guides and the
// Amico page. The emulator names its window 'amico2000-emulator' (main.js),
// and the link's target is that name. If this page can find that window, the
// link brings it forward as it is: loading the emulator again would clear its
// memory. If not, the emulator opens in a new window of that name, and this
// page stays. A browser finds a window by name only among those related to
// this one: an emulator opened on its own is not found, and another opens.
//
// The Amico page's link that sends a program finds the window the same way,
// and changes only what follows the # in the emulator's own address (#111).

const AmicoBack = (() => {
    // The address `win` is at, or null where this page may not read it: a
    // window on another site, or any other page from file://.
    function addressOf(win) {
        try {
            return win.location.href;
        } catch (err) {
            return null;
        }
    }

    // A window that is blank, or that the emulator's window has since left
    // for another page. The emulator is the page of `link`'s folder, whether
    // its address ends in /, /index or /index.html, with any query and
    // fragment. A window this page cannot read has gone to another site,
    // unless the pages are files: a browser keeps every page from file://
    // apart, the emulator too.
    function notTheEmulator(win, link) {
        const page = (address) => address.origin + address.pathname.replace(/\/index(\.html)?$/, '/');
        const at = addressOf(win);
        if (at === null) return location.protocol !== 'file:';
        // about:blank is a page of its own, with no origin.
        return page(new URL(at)) !== page(new URL(link.href));
    }

    /**
     * Follows `link`, an <a> with a target, for `event`, a click on it, as
     * above. `sendTo`, given, is for a link that sends something to the
     * emulator: called with the address the emulator's window is at, it
     * gives the address to send that window to. Without it the emulator is
     * left as it is.
     */
    function follow(event, link, sendTo) {
        // A click that asks for a new tab or window is the browser's.
        if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        // No address finds the window without loading anything in it, and
        // where there is none opens one, blank.
        const emulator = window.open('', link.target);
        // Refused: the link opens the emulator in a window of that name,
        // its own target, and this page stays.
        if (!emulator) return;
        event.preventDefault();
        if (notTheEmulator(emulator, link)) {
            emulator.location.href = link.href;
        } else if (sendTo) {
            // Fix for #111: the emulator's own address, with only a new
            // fragment, is the same document to the browser, which then
            // keeps the machine and its memory; any other address, the
            // link's plain index.html beside an emulator at
            // index.html?lang=it or at the folder's /, loads it afresh. A
            // page that did not open the emulator, such as the Amico page
            // loaded in a guide's tab, used to send to the link's address.
            // Where the address cannot be read, as between pages from
            // file://, the link's address is all there is.
            const at = addressOf(emulator);
            emulator.location.href = at === null ? link.href : sendTo(at);
        }
        emulator.focus();
    }

    /** Makes `link`, an <a> with a target, behave as above. */
    function wire(link) {
        link.addEventListener('click', (event) => follow(event, link));
    }

    return { follow, wire };
})();

// The guides have no script of their own: their links are marked, and wired
// here. The script is at the end of the page, after both of them. Under
// Node there is no document, and the module is only AmicoBack (#114): the
// guard asks whether there is one before it reads anything from it.
if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
    for (const link of document.querySelectorAll('a[data-back]')) AmicoBack.wire(link);
}

if (typeof module !== 'undefined') module.exports = { AmicoBack };
