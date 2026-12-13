'use strict';

// "Back to the emulator", for the pages beside it: the two guides and the
// Amico page. The emulator names its window 'amico2000-emulator' (main.js),
// and the link's target is that name. If this page can find that window, the
// link brings it forward as it is: loading the emulator again would clear its
// memory. If not, the emulator opens in a new window of that name, and this
// page stays. A browser finds a window by name only among those related to
// this one: an emulator opened on its own is not found, and another opens.

const AmicoBack = {
    /** Makes `link`, an <a> with a target, behave as above. */
    wire(link) {
        // A window that is blank, or that the emulator's window has since
        // left for another page. The emulator is the folder's page, whether
        // its address ends in /, /index or /index.html. A window this page
        // cannot read has gone to another site, unless the pages are files:
        // a browser keeps every page from file:// apart, the emulator too.
        function notTheEmulator(win) {
            const page = (address) => address.origin + address.pathname.replace(/\/index(\.html)?$/, '/');
            try {
                // about:blank is a page of its own, with no origin.
                return page(new URL(win.location.href)) !== page(new URL(link.href));
            } catch (err) {
                return location.protocol !== 'file:';
            }
        }

        link.addEventListener('click', (event) => {
            // A click that asks for a new tab or window is the browser's.
            if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            // No address finds the window without loading anything in it,
            // and where there is none opens one, blank.
            const emulator = window.open('', link.target);
            // Refused: the link opens the emulator in a window of that
            // name, its own target, and this page stays.
            if (!emulator) return;
            event.preventDefault();
            if (notTheEmulator(emulator)) emulator.location.href = link.href;
            emulator.focus();
        });
    }
};

// The guides have no script of their own: their links are marked, and wired
// here. The script is at the end of the page, after both of them. Under
// Node there is no document, and the module is only AmicoBack (#114): the
// guard asks whether there is one before it reads anything from it.
if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
    for (const link of document.querySelectorAll('a[data-back]')) AmicoBack.wire(link);
}

if (typeof module !== 'undefined') module.exports = { AmicoBack };
