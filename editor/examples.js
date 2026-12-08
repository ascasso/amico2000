'use strict';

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
    Object.freeze({
        file: "sum.amico",
        title: Object.freeze({ en: "Add two numbers", it: "Somma di due numeri" }),
        source: [
            "# The manual's first program (Sperimentare supplement, Tabella 7): add two bytes.",
            "# Key the two numbers into 0006 and 0007, RUN at 0200, and read the sum at 0004.",
            "byte a at $06",
            "byte b at $07",
            "byte sum at $04",
            "",
            "sum = a + b"
        ].join('\n') + '\n'
    }),
    Object.freeze({
        file: "squares.amico",
        title: Object.freeze({ en: "Squares from a table", it: "Quadrati da una tabella" }),
        source: [
            "# The right-hand digits keep the square of the last hex key.",
            "const squares = table byte [n in 0..15] = n * n",
            "",
            "display.data = 0",
            "loop",
            "    display.scan()",
            "    key = keypad.read()",
            "    if key < 16",
            "        display.data = squares[key]",
            "    end",
            "end"
        ].join('\n') + '\n'
    }),
    Object.freeze({
        file: "word.amico",
        title: Object.freeze({ en: "A word on the displays", it: "Una parola sui display" }),
        source: [
            "# The manual's word on the six displays (Sperimentare supplement, the exercise",
            "# with the monitor's routine at FF7E). One byte is one digit: bit 0 lights",
            "# segment a, bit 1 segment b, and so on round to bit 6 for g, the middle bar.",
            "display.segment[0] = $77    # A",
            "display.segment[1] = $6d    # S",
            "display.segment[2] = $79    # E",
            "display.segment[3] = $38    # L",
            "display.segment[4] = 0",
            "display.segment[5] = 0",
            "loop",
            "    display.show()",
            "end"
        ].join('\n') + '\n'
    }),
    Object.freeze({
        file: "slide.amico",
        title: Object.freeze({ en: "A sliding text", it: "Un testo che scorre" }),
        source: [
            "# A text sliding across the six displays, on from the right and off to the",
            "# left, over and over. RES ends it.",
            "# The text has six blanks before it and six after, so that it comes on out of",
            "# the dark and goes off into it. `last` is where the six digits begin when",
            "# they show the last six characters: the length of the text less six.",
            "const text = table segments \"      CIAO dA ASEL - 1978      \"",
            "const last = 25",
            "",
            "loop",
            "    for start in 0..last",
            "        for digit in 0..5",
            "            from = start + digit",
            "            display.segment[digit] = text[from]",
            "        end",
            "        # A step is sixty showings of the displays, a quarter of a second.",
            "        for showing in 1..60",
            "            display.show()",
            "        end",
            "    end",
            "end"
        ].join('\n') + '\n'
    }),
    Object.freeze({
        file: "matches.amico",
        title: Object.freeze({ en: "The game of matches", it: "Il gioco dei fiammiferi" }),
        source: [
            "# Take 1, 2 or 3 matches. Whoever is left with the last match loses.",
            "# The three pairs of digits show your move, the board's move, and matches left.",
            "left = 21",
            "display.high = 0",
            "display.low = 0",
            "display.data = $21",
            "loop",
            "    take = keypad.press()",
            "    # A move is 1, 2 or 3 matches, and leaves at least one on the table.",
            "    if take >= 1 and take <= 3 and take < left",
            "        display.high = take",
            "        left = left - take",
            "        if left == 1",
            "            display.high = $5a",
            "            display.low = $fe",
            "        else",
            "            # Open with one match. After that, aim to leave one modulo four.",
            "            reply = left - 1",
            "            reply = reply & 3",
            "            if reply == 0 or display.low == 0",
            "                reply = 1",
            "            end",
            "            display.low = reply",
            "            left = left - reply",
            "            if left == 1",
            "                display.high = $de",
            "                display.low = $ad",
            "            end",
            "        end",
            "        # Pack the decimal digits for the monitor's hex display.",
            "        display.data = left",
            "        if left >= 10",
            "            display.data = left + 6",
            "        end",
            "        if left == 1",
            "            display.hold()",
            "        end",
            "    end",
            "end"
        ].join('\n') + '\n'
    }),
    Object.freeze({
        file: "clock.amico",
        title: Object.freeze({ en: "A clock", it: "Un orologio" }),
        source: [
            "# A clock: hours, minutes and seconds on the six digits, counted in decimal.",
            "# After the clock in Sperimentare of May 1979. Key the time to start from into",
            "# 0000 (seconds), 0001 (minutes) and 0002 (hours), two decimal digits to each,",
            "# and RUN at 0200 when that time comes. RES ends it.",
            "byte start_seconds at $00",
            "byte start_minutes at $01",
            "byte start_hours at $02",
            "",
            "display.data = start_seconds",
            "display.low = start_minutes",
            "display.high = start_hours",
            "loop",
            "    # A second is 235 scans of the displays and a little more.",
            "    for scans in 1..235",
            "        display.scan()",
            "    end",
            "    # The little more, to set the clock by. A round is thirteen millionths of",
            "    # a second: for each second a day that the clock gains, one round more.",
            "    for fine in 1..94",
            "    end",
            "    decimal",
            "        display.data = display.data + 1",
            "        if display.data == $60",
            "            display.data = 0",
            "            display.low = display.low + 1",
            "            if display.low == $60",
            "                display.low = 0",
            "                display.high = display.high + 1",
            "                if display.high == $24",
            "                    display.high = 0",
            "                end",
            "            end",
            "        end",
            "    end",
            "end"
        ].join('\n') + '\n'
    }),
    Object.freeze({
        file: "leds.amico",
        title: Object.freeze({ en: "The four LEDs count in binary", it: "I quattro LED contano in binario" }),
        source: [
            "# The four LEDs D4 to D7 count in binary, twice a second.",
            "# They are not the cassette's alone: an LED is lit while Port B bit 7 and its",
            "# own line of Port A, bits 0 to 3, are both high. The displays stay dark,",
            "# because $87 on Port B selects no digit.",
            "byte port_a at $fd00",
            "byte port_b at $fd01",
            "byte control at $fd03",
            "",
            "control = $89       # Port A an output; the mode word goes first",
            "port_b = $87",
            "loop",
            "    for count in 0..15",
            "        port_a = count",
            "        # Nothing waits here but counting: 256 rounds, 150 times over, is half a second.",
            "        for slow in 1..150",
            "            for rounds in 0..255",
            "            end",
            "        end",
            "    end",
            "end"
        ].join('\n') + '\n'
    })
]);

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AmicoExamples };
}
