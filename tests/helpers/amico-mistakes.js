'use strict';

// Programs the compiler refuses, each with the exact words it refuses them
// with, and programs it compiles with a warning.
//
// They are here for two readers. tests/compiler-messages.test.js holds the
// compiler to them, and fails when a refusal is added or reworded that none
// of them provokes. And whoever gives a message its Italian reads them to
// see what the message is about: so each program is as short as will
// provoke its message, and is a mistake a person could make.
//
// A part of a message that comes from the program, a name or a number or a
// piece of the line, is different in at least two entries, so that a
// translation that had the part written into it would be caught. Where the
// part is one of a few words, there is an entry for each.
//
// The groups follow the subjects in the order the compiler meets them.

/** A program of several lines, one argument to a line. */
const lines = (...each) => each.join('\n');

const MISTAKES = [
    // ---- Numbers and values ----------------------------------------------
    { source: 'left = 300', message: 'Line 1: Byte literal out of range: 300' },
    { source: 'display.data = $1ff', message: 'Line 1: Byte literal out of range: $1ff' },
    // An address with no `$`, and one past the last byte there is.
    { source: lines('byte port at fd00', 'port = 1'), message: 'Line 1: An address is a number, such as $04 or $FD01, not fd00' },
    { source: 'call ff7e', message: 'Line 1: An address is a number, such as $04 or $FD01, not ff7e' },
    { source: lines('byte top at $10000', 'top = 1'), message: 'Line 1: An address is $FFFF at most, not $10000' },
    { source: 'call 65536', message: 'Line 1: An address is $FFFF at most, not 65536' },
    // A name read before anything was put in it, and a number written as C writes one.
    { source: 'display.data = total', message: 'Line 1: Expected a byte literal, a constant or an assigned variable, got total' },
    { source: lines('if key == 5', '    stop', 'end'), message: 'Line 1: Expected a byte literal, a constant or an assigned variable, got key' },
    { source: 'display.data = 0x1f', message: 'Line 1: Expected a byte literal, a constant or an assigned variable, got 0x1f' },
    // Inside decimal a number in a sum has to be two decimal digits.
    {
        source: lines('seconds = 0', 'decimal', '    seconds = seconds + 10', 'end', 'display.data = seconds'),
        message: 'Line 3: 10 is the byte $0A, which is not two decimal digits: inside decimal, ten is written $10'
    },
    {
        source: lines('decimal', '    display.data = display.data - $1f', 'end'),
        message: 'Line 2: $1f is the byte $1F, which is not two decimal digits: inside decimal, ten is written $10'
    },

    // ---- Names -----------------------------------------------------------
    { source: 'next = 1', message: 'Line 1: next is a word of the language and cannot be a name' },
    { source: lines('const end = 5', 'display.data = end'), message: 'Line 1: end is a word of the language and cannot be a name' },
    {
        source: lines('const squares = table byte [n in 0..15] = n * n', 'squares = 4'),
        message: 'Line 2: squares is a table, not a variable'
    },
    {
        source: lines('const word = table byte = $77, $6d, $79, $38', 'for word in 0..3', 'end'),
        message: 'Line 2: word is a table, not a variable'
    },
    { source: lines('const limit = 10', 'limit = limit + 1'), message: 'Line 2: limit is a constant, not a variable' },
    { source: 'keypad.none = 0', message: 'Line 1: keypad.none is a constant, not a variable' },
    // A memory name is assigned like a variable, but cannot count a for.
    { source: lines('byte count at $80', 'for count in 0..9', 'end'), message: 'Line 2: count is a memory name, not a variable' },
    { source: lines('for display.segment in 0..5', 'end'), message: 'Line 1: display.segment is a memory name, not a variable' },
    // A name has one form whatever it is to name, and the message gives it.
    { source: 'Left = 1', message: 'Line 1: Left cannot be a name: a name starts with a lowercase letter and may contain lowercase letters, digits and underscores' },
    { source: lines('const Max = 9', 'display.data = Max'), message: 'Line 1: Max cannot be a name: a name starts with a lowercase letter and may contain lowercase letters, digits and underscores' },
    { source: lines('byte my.port at $80', 'my.port = 1'), message: 'Line 1: my.port cannot be a name: a name starts with a lowercase letter and may contain lowercase letters, digits and underscores' },

    // ---- Memory names and rows -------------------------------------------
    { source: lines('byte port $fd00', 'port = 1'), message: 'Line 1: Expected byte name at address, or byte name[count] at address' },
    { source: lines('byte row[6] at', 'row[0] = 1'), message: 'Line 1: Expected byte name at address, or byte name[count] at address' },
    { source: lines('byte port at $fd00', 'byte port at $fd01'), message: 'Line 2: Memory name declared twice: port' },
    { source: lines('byte sum at $04', 'byte sum at $05'), message: 'Line 2: Memory name declared twice: sum' },
    { source: lines('const word = table byte = $77, $6d', 'byte word at $80'), message: 'Line 2: word is already a table' },
    { source: lines('const limit = 9', 'byte limit at $80'), message: 'Line 2: limit is already a constant' },
    // How many bytes a row has.
    { source: lines('byte row[] at $8f', 'row[0] = 1'), message: 'Line 1: A row is so many bytes: a number or a constant, not nothing' },
    { source: lines('byte row[size] at $8f', 'row[0] = 1'), message: 'Line 1: A row is so many bytes: a number or a constant, not size' },
    { source: lines('byte row[6 + 1] at $8f', 'row[0] = 1'), message: 'Line 1: A row is so many bytes: a number or a constant, not 6 + 1' },
    { source: lines('byte row[0] at $8f', 'row[0] = 1'), message: 'Line 1: A row has 1 to 256 bytes, not 0' },
    { source: lines('byte screen[300] at $0300', 'screen[0] = 1'), message: 'Line 1: A row has 1 to 256 bytes, not 300' },
    { source: lines('byte top[2] at $ffff', 'top[0] = 1'), message: 'Line 1: top would run past $FFFF' },
    { source: lines('byte tail[16] at $fff8', 'tail[0] = 1'), message: 'Line 1: tail would run past $FFFF' },
    // Where the compiler keeps its own variables: a single byte, then a row.
    {
        source: lines('byte sum at $20', 'sum = 1'),
        message: 'Line 1: $20-$7F is where the compiler keeps the program\'s own variables; $20 is inside it'
    },
    {
        source: lines('byte cell at 100', 'cell = 1'),
        message: 'Line 1: $20-$7F is where the compiler keeps the program\'s own variables; 100 is inside it'
    },
    {
        source: lines('byte buffer[16] at $18', 'buffer[0] = 1'),
        message: 'Line 1: $20-$7F is where the compiler keeps the program\'s own variables; buffer would overlap it'
    },
    {
        source: lines('byte row[4] at $7e', 'row[0] = 1'),
        message: 'Line 1: $20-$7F is where the compiler keeps the program\'s own variables; row would overlap it'
    },
    // A row read or written whole, a single byte given an index, and an index past the end.
    { source: lines('byte row[6] at $8f', 'display.data = row'), message: 'Line 2: row is a row of bytes: say which one, as row[0]' },
    { source: lines('byte digits[6] at $8f', 'digits = 0'), message: 'Line 2: digits is a row of bytes: say which one, as digits[0]' },
    // Brackets with nothing between them, which the left of an = lets through.
    { source: lines('byte line[6] at $8f', 'line[] = $40'), message: 'Line 2: line is a row of bytes: say which one, as line[0]' },
    { source: 'display.segment[] = $40', message: 'Line 1: display.segment is a row of bytes: say which one, as display.segment[0]' },
    { source: lines('byte sum at $04', 'display.data = sum[0]'), message: 'Line 2: sum is a single byte and takes no index' },
    { source: lines('byte port at $fd00', 'port[1] = 5'), message: 'Line 2: port is a single byte and takes no index' },
    { source: lines('byte row[6] at $8f', 'row[6] = 0'), message: 'Line 2: Index out of range: row[6], and row has 6 bytes' },
    {
        source: lines('const last = 8', 'byte digits[8] at $8f', 'display.data = digits[last]'),
        message: 'Line 3: Index out of range: digits[last], and digits has 8 bytes'
    },
    { source: lines('byte flag[1] at $80', 'flag[1] = 1'), message: 'Line 2: Index out of range: flag[1], and flag has 1 byte' },
    { source: lines('byte lamp[1] at $fd00', 'display.data = lamp[$01]'), message: 'Line 2: Index out of range: lamp[$01], and lamp has 1 byte' },
    // An index on the left of `=` for something that is no row.
    { source: 'count[2] = 0', message: 'Line 1: Only a row of bytes takes an index on the left of =, and count is not one' },
    { source: 'display.data[0] = 1', message: 'Line 1: Only a row of bytes takes an index on the left of =, and display.data is not one' },

    // ---- Constants -------------------------------------------------------
    {
        source: lines('const limit 10', 'display.data = limit'),
        message: 'Line 1: Expected const name = byte, or const name = table byte with a formula or with its bytes, or const name = table segments "TEXT"'
    },
    {
        source: lines('const limit = 10 + 1', 'display.data = limit'),
        message: 'Line 1: Expected const name = byte, or const name = table byte with a formula or with its bytes, or const name = table segments "TEXT"'
    },
    { source: lines('const limit = 9', 'const limit = 10'), message: 'Line 2: Constant declared twice: limit' },
    { source: lines('const first = 0', 'const last = 5', 'const first = 1'), message: 'Line 3: Constant declared twice: first' },
    // The names of the keys are constants of the language's own. A program
    // that declares one has not declared it twice: it has written a name
    // with a dot in it, which no name of its own can have.
    { source: 'const keypad.run = 5', message: 'Line 1: keypad.run cannot be a name: a name starts with a lowercase letter and may contain lowercase letters, digits and underscores' },
    { source: 'byte display.segment at $80', message: 'Line 1: display.segment cannot be a name: a name starts with a lowercase letter and may contain lowercase letters, digits and underscores' },
    { source: lines('const hello = table segments "CIAO"', 'const hello = 3'), message: 'Line 2: hello is already a table' },
    { source: lines('byte port at $fd00', 'const port = 1'), message: 'Line 2: port is already a memory name' },
    { source: lines('const limit = size', 'display.data = limit'), message: 'Line 1: A constant is a byte literal or another constant, not size' },
    { source: lines('const mask = 0x0f', 'display.data = mask'), message: 'Line 1: A constant is a byte literal or another constant, not 0x0f' },

    // ---- Tables ----------------------------------------------------------
    { source: 'display.data = squares[2]', message: 'Line 1: Unknown table: squares' },
    { source: lines('key = keypad.read()', 'display.data = word[key]'), message: 'Line 2: Unknown table: word' },
    {
        source: lines('const squares = table byte [n in 0..15] = n * n', 'display.data = squares[16]'),
        message: 'Line 2: Table index out of range: squares[16]'
    },
    {
        source: lines('const hello = table segments "CIAO"', 'display.data = hello[$04]'),
        message: 'Line 2: Table index out of range: hello[$04]'
    },
    {
        source: lines('const squares = table byte [n in 0..15] = n * n', 'const squares = table byte [n in 0..15] = n + n'),
        message: 'Line 2: Table declared twice: squares'
    },
    {
        source: lines('const word = table byte = $77, $6d, $79, $38', 'const word = table segments "ASEL"'),
        message: 'Line 2: Table declared twice: word'
    },
    { source: lines('const top = 5', 'const top = table byte [n in 0..3] = n'), message: 'Line 2: top is already a constant' },
    { source: lines('byte word at $80', 'const word = table segments "CIAO"'), message: 'Line 2: word is already a memory name' },
    // A table written out, byte by byte.
    { source: lines('const word = table byte =', 'display.data = word[0]'), message: 'Line 1: A table that is written out needs at least one byte' },
    {
        source: lines('const word = table byte = $77, $6d, $79, $38,', 'display.data = word[0]'),
        message: 'Line 1: A comma in a table needs a byte on both its sides'
    },
    {
        source: lines('const word = table byte = $77, A, $79', 'display.data = word[0]'),
        message: 'Line 1: A table is written as bytes with commas between them, and this is not a byte: A'
    },
    {
        source: lines('const word = table byte = 0x77, 0x6d', 'display.data = word[0]'),
        message: 'Line 1: A table is written as bytes with commas between them, and this is not a byte: 0x77'
    },
    // A table longer than X can reach: 257 bytes, and 300.
    {
        source: lines('const many = table byte = ' + Array(257).fill('0').join(', '), 'display.data = many[0]'),
        message: 'Line 1: A table holds 256 bytes at most, and this one has 257'
    },
    {
        source: lines('const many = table byte = ' + Array(300).fill('$ff').join(', '), 'display.data = many[0]'),
        message: 'Line 1: A table holds 256 bytes at most, and this one has 300'
    },
    // A table worked out from a formula.
    {
        source: lines('const cubes = table byte [n in 0..5] = n * n * n', 'display.data = cubes[2]'),
        message: 'Line 1: Expected const name = table byte [n in 0..last] = formula, const name = table byte = byte, byte, ... or const name = table segments "TEXT"'
    },
    {
        source: lines('const squares = table byte [n in 1..15] = n * n', 'display.data = squares[2]'),
        message: 'Line 1: A table\'s index starts at 0, not at 1'
    },
    {
        source: lines('const squares = table byte [n in first..15] = n * n', 'display.data = squares[2]'),
        message: 'Line 1: A table\'s index starts at 0, not at first'
    },
    {
        source: lines('const squares = table byte [N in 0..15] = N * N', 'display.data = squares[2]'),
        message: 'Line 1: Invalid table index name: N'
    },
    {
        source: lines('const doubles = table byte [byte in 0..7] = byte * 2', 'display.data = doubles[2]'),
        message: 'Line 1: Invalid table index name: byte'
    },
    // An index with the name of something declared would hide it: the
    // formula would read the index where the reader sees the other.
    {
        source: lines('const k = 2', 'const twos = table byte [k in 0..3] = k', 'x = 1', 'display.data = twos[x]'),
        message: 'Line 2: k is already a constant'
    },
    {
        source: lines('const step = 3', 'const tens = table byte [step in 0..9] = step * 10', 'x = 1', 'display.data = tens[x]'),
        message: 'Line 2: step is already a constant'
    },
    {
        source: lines('byte scale at $95', 'const half = table byte [scale in 0..9] = scale', 'x = 1', 'display.data = half[x]'),
        message: 'Line 2: scale is already a memory name'
    },
    {
        source: lines('const base = table byte = 1, 2', 'const more = table byte [base in 0..3] = base', 'x = 1',
            'display.data = more[x]'),
        message: 'Line 2: base is already a table'
    },
    {
        source: lines('const steps = table byte [steps in 0..3] = steps * 2', 'x = 1', 'display.data = steps[x]'),
        message: 'Line 1: steps is already a table'
    },
    {
        source: lines('byte dial at $90', 'const tens = table byte [dial in 0..9] = dial * 10', 'x = 1', 'display.data = tens[x]'),
        message: 'Line 2: dial is already a memory name'
    },
    {
        source: lines('const squares = table byte [n in 0..last] = n * n', 'display.data = squares[2]'),
        message: 'Line 1: Expected a byte literal or a constant for the last table index, got last'
    },
    {
        source: lines('const squares = table byte [n in 0..0x0f] = n * n', 'display.data = squares[2]'),
        message: 'Line 1: Expected a byte literal or a constant for the last table index, got 0x0f'
    },
    {
        source: lines('const squares = table byte [n in 0..15] = m * m', 'display.data = squares[2]'),
        message: 'Line 1: Unknown table formula term: m'
    },
    {
        source: lines('const steps = table byte [n in 0..7] = n * size', 'display.data = steps[2]'),
        message: 'Line 1: Unknown table formula term: size'
    },
    // A table is read and never written.
    { source: lines('const word = table byte = $77, $6d', 'word[0] = $79'), message: 'Line 2: word is a table, and a table is not written to' },
    {
        source: lines('const squares = table byte [n in 0..15] = n * n', 'squares[1] = 2'),
        message: 'Line 2: squares is a table, and a table is not written to'
    },

    // ---- Texts for the displays ------------------------------------------
    {
        source: lines('const hello = table segments CIAO', 'display.data = hello[0]'),
        message: 'Line 1: Expected const name = table segments "TEXT", the text between two double quotes'
    },
    {
        source: lines('const hello = table segments "CIAO" 5', 'display.data = hello[0]'),
        message: 'Line 1: A text for the displays ends the line at its closing quote, and this goes on: 5'
    },
    {
        source: lines('const hello = table segments "CIAO" "MONDO"', 'display.data = hello[0]'),
        message: 'Line 1: A text for the displays ends the line at its closing quote, and this goes on: "MONDO"'
    },
    {
        source: lines('const blank = table segments ""', 'display.data = blank[0]'),
        message: 'Line 1: A text for the displays needs at least one character'
    },
    {
        source: lines('const long = table segments "' + '-'.repeat(257) + '"', 'display.data = long[0]'),
        message: 'Line 1: A table holds 256 bytes at most, and this text has 257 characters'
    },
    {
        source: lines('const long = table segments "' + 'CIAO '.repeat(60) + '"', 'display.data = long[0]'),
        message: 'Line 1: A table holds 256 bytes at most, and this text has 300 characters'
    },
    {
        source: lines('const hello = table segments "CIAO MONDO"', 'display.data = hello[0]'),
        message: 'Line 1: Seven segments have no M in the manual\'s alphabet, which is 0 to 9, A b C d E F G H I J L n o P q r S t U Y, the dash and the space; a table written out can hold any pattern'
    },
    {
        source: lines('const word = table segments "OK"', 'display.data = word[0]'),
        message: 'Line 1: Seven segments have no K in the manual\'s alphabet, which is 0 to 9, A b C d E F G H I J L n o P q r S t U Y, the dash and the space; a table written out can hold any pattern'
    },

    // ---- Comparisons -----------------------------------------------------
    { source: lines('if == 5', '    stop', 'end'), message: 'Line 1: A comparison needs a value on its left' },
    { source: lines('if display.low ==', '    stop', 'end'), message: 'Line 1: A comparison needs a value on its right' },
    {
        source: lines('x = 1', 'if x == display.low + 1', '    stop', 'end'),
        message: 'Line 2: The right side of a comparison is a single value; write an operation, a read by index or a key read on the left'
    },
    { source: lines('x = 1', 'if x =< 2', '    stop', 'end'), message: 'Line 2: Expected an unsigned comparison using <, <=, >, >=, == or !=' },
    { source: lines('if display.low > 255', '    stop', 'end'), message: 'Line 1: No byte is greater than 255, so this is never so' },
    { source: lines('if display.low <= $ff', '    stop', 'end'), message: 'Line 1: Every byte is 255 or less, so this is always so' },
    {
        source: lines('take = keypad.press()', 'if take >= 1 and take < 4 or take == 9', '    stop', 'end'),
        message: 'Line 2: A condition is joined by and or by or, not by both: there are no brackets to say which comes first'
    },
    {
        source: lines('take = keypad.press()', 'if take >= 1 and', '    stop', 'end'),
        message: 'Line 2: and joins two comparisons, and one of them is missing'
    },
    {
        source: lines('key = keypad.press()', 'if key == keypad.run or', '    stop', 'end'),
        message: 'Line 2: or joins two comparisons, and one of them is missing'
    },

    // ---- Blocks and flow -------------------------------------------------
    // An else or an end with nothing open, an else after the last else, and an else with no if.
    { source: lines('display.data = 1', 'end'), message: 'Line 2: Unexpected end' },
    { source: lines('display.data = 1', 'else', '    display.data = 2'), message: 'Line 2: Unexpected else' },
    { source: lines('else if display.low == 1', '    display.data = 1', 'end'), message: 'Line 1: Unexpected else' },
    {
        source: lines('if display.low == 1', '    display.data = 1', 'else', '    display.data = 2', 'else', '    display.data = 3', 'end'),
        message: 'Line 5: Unexpected else'
    },
    { source: lines('loop', '    display.scan()', 'else', 'end'), message: 'Line 3: Unexpected else' },
    { source: lines('display.data = 1', 'ennd'), message: 'Line 2: Unknown statement: ennd' },
    { source: 'print 5', message: 'Line 1: Unknown statement: print 5' },
    { source: lines('display.data = 1', 'break'), message: 'Line 2: break leaves a loop or a for, and there is none round it' },
    { source: lines('display.data = 1', 'next'), message: 'Line 2: next goes round a loop or a for again, and there is none round it' },
    { source: lines('stop', 'display.data = 1'), message: 'Line 2: Unreachable statement' },
    { source: lines('display.data = 1', 'byte port at $fd00'), message: 'Line 2: Declare constants, tables and memory names before the first statement' },
    { source: lines('display.data = 1', 'const limit = 5'), message: 'Line 2: Declare constants, tables and memory names before the first statement' },
    { source: lines('for i = 0 to 5', 'end'), message: 'Line 1: Expected for name in first..last, such as for i in 0..5' },
    // The three display fields are the monitor's, and are no count.
    { source: lines('for display.data in 0..9', 'end'), message: 'Line 1: A for counts in a variable of the program\'s own, not in display.data' },
    { source: lines('for display.low in 0..9', 'end'), message: 'Line 1: A for counts in a variable of the program\'s own, not in display.low' },
    { source: lines('for display.high in 0..9', 'end'), message: 'Line 1: A for counts in a variable of the program\'s own, not in display.high' },
    {
        source: lines('for i in 0..3', '    for i in 0..3', '    end', 'end'),
        message: 'Line 2: i is already counting the for that this one is inside'
    },
    {
        source: lines('for col in 0..5', '    for col in 5..0', '    end', 'end'),
        message: 'Line 2: col is already counting the for that this one is inside'
    },
    {
        source: lines('for i in 0..last', 'end'),
        message: 'Line 1: A for runs from one number or constant to another, and last is neither; for an end that varies, count in a loop'
    },
    {
        source: lines('count = 5', 'for i in 1..count', 'end'),
        message: 'Line 2: A for runs from one number or constant to another, and count is neither; for an end that varies, count in a loop'
    },
    {
        source: lines('decimal', '    decimal', '    end', 'end'),
        message: 'Line 2: The sums here are in decimal already: this decimal is inside another'
    },
    { source: 'call $ff 7e', message: 'Line 1: Expected call and an address, such as call $FF7E' },
    {
        source: lines('for i in 0..5', '    i = i + 1', 'end'),
        message: 'Line 2: i is the count of the for it is in, and only the for changes it'
    },
    {
        source: lines('for col in 0..5', '    col = 0', 'end'),
        message: 'Line 2: col is the count of the for it is in, and only the for changes it'
    },
    // A block left open, of each kind. The line is the block's own.
    { source: lines('if display.low == 1', '    display.data = 1'), message: 'Line 1: Missing end: this if is never closed' },
    { source: lines('display.data = 0', 'loop', '    display.scan()'), message: 'Line 2: Missing end: this loop is never closed' },
    { source: lines('for i in 0..5', '    display.segment[i] = 0'), message: 'Line 1: Missing end: this for is never closed' },
    { source: lines('decimal', '    display.data = display.data + 1'), message: 'Line 1: Missing end: this decimal is never closed' },
    // A program with no statement: nothing at all, and declarations alone.
    { source: '', message: 'The program has no statement to run' },
    { source: lines('# the squares, to come', 'const squares = table byte [n in 0..15] = n * n'), message: 'The program has no statement to run' },

    // ---- Size ------------------------------------------------------------
    // 1536 bytes fit, from $0200 to $07FF. Each of these lines is four, and
    // the program has a CLD before them, a JMP after, and the jump over the
    // vectors with them: three and four bytes in the middle.
    { source: 'display.data = 1\n'.repeat(383), message: 'Program needs 1543 bytes. Only 1536 fit from $0200 to the end of the RAM at $07FF, the interrupt vectors at $03FC among them.' },
    { source: 'display.data = 1\n'.repeat(400), message: 'Program needs 1611 bytes. Only 1536 fit from $0200 to the end of the RAM at $07FF, the interrupt vectors at $03FC among them.' },
    // A named location over the program's own bytes, a single byte and a row,
    // below the vectors and in the second kilobyte.
    {
        source: lines('byte cell at $0204', 'cell = 1'),
        message: 'Line 1: $0200-$0208 is where the program\'s own bytes are; $0204 is inside it'
    },
    {
        source: lines('byte flag at $0450', 'flag = 1', ...Array.from({ length: 160 }, () => 'display.data = 1')),
        message: 'Line 1: $0200-$048E is where the program\'s own bytes are; $0450 is inside it'
    },
    {
        source: lines('byte tail[8] at $0400', 'tail[0] = 1', ...Array.from({ length: 130 }, () => 'display.data = 1')),
        message: 'Line 1: $0200-$0416 is where the program\'s own bytes are; tail would overlap it'
    },
    {
        source: lines('byte buf[16] at $01f8', 'buf[0] = 1'),
        message: 'Line 1: $0200-$0208 is where the program\'s own bytes are; buf would overlap it'
    },
    // 97 names, each assigned and read: one more than there are bytes for.
    {
        source: lines(...Array.from({ length: 97 }, (_, i) => `v${i} = ${i}`), ...Array.from({ length: 97 }, (_, i) => `display.data = v${i}`)),
        message: 'Program exceeds 96 bytes of variable storage.'
    },
    // 95 names, the first a key waited for: refused with a byte to spare by
    // the count of names, because the routine of keypad.press() works in two
    // bytes of its own, and they are among the 96.
    {
        source: lines('v0 = keypad.press()', ...Array.from({ length: 94 }, (_, i) => `v${i + 1} = ${i + 1}`), ...Array.from({ length: 95 }, (_, i) => `display.data = v${i}`)),
        message: 'Program exceeds 96 bytes of variable storage.'
    }
];

const WARNED = [
    // The usual cause: one name spelt two ways.
    { source: lines('left = 21', 'lfet = left - 1', 'display.data = left'), warnings: ['Line 2: lfet is assigned and never read'] },
    {
        source: lines('count = 0', 'loop', '    key = keypad.press()', '    display.data = key', 'end'),
        warnings: ['Line 1: count is assigned and never read']
    }
];

module.exports = { MISTAKES, WARNED };
