# The specification of Amico

This is the specification of Amico: which texts are programs. It has the
language's grammar, from its characters to its blocks, and the rules a
program has to keep beyond the grammar, each with the words the compiler
refuses it with. [The reference](README.md) is the other half: what a
program does, with examples.

Amico is new. It was written for this project in 2026; it is not ASEL's
software and was never part of the machine.

**Which document says what.** This one is normative on which programs are
valid. The README is normative on what a valid program does, as it has
always been: the reference interpreter of the tests,
`tests/helpers/amico-reference.js`, is written from it alone. Where the two
disagree about whether a program is valid, this one is right and the README
is mended; where they disagree about what a program does, the README is.

**What holds the compiler to it.** `amicoc` accepts a program if and only if
the program derives from the symbol `program` of the grammar below and breaks
none of the rules and limits listed under Rules and Limits. A program it
accepts may still be warned of (Warnings).
`tests/amico-specification.test.js` reads this document, its grammar and its
tables, and holds the compiler to that from several sides. The owner settled
the split on 2026-12-10 ([docs/amico-design.md](../docs/amico-design.md)).

## How it is written

The grammar is in the EBNF of the W3C's XML 1.0 recommendation, section 6,
cut down to this:

| Written | Matches |
| --- | --- |
| `symbol ::= expression` | defines the symbol; each is defined once |
| `'if'` `"..."` | that text exactly |
| `[a-z0-9_]` `[^#xA#xD]` | one character of the class, or with `^` of none in it; a range is two characters with a hyphen between them |
| `#xA` | the character with that code |
| `A B` | A, then B |
| `A \| B` | A or B |
| `A?` `A*` `A+` | A once or not at all; any number of times; at least once |
| `A - B` | what A matches and B does not, over the same text |
| `( )` `/* */` | grouping; a comment |

The marks `?`, `*` and `+` bind tightest, then `-`, then a sequence, then
`|`. Each side of `-` is one item, and the `-` stands apart from both: a
hyphen inside a symbol's name, as in `if-line`, is part of the name.

Every block of this document fenced as `ebnf` is the grammar, in the order
written, and nothing else is. The program is the symbol `program`. The
grammar is over characters, as the compiler reads them, so there is no
separate list of tokens: spaces are written where they stand, `S` where they
have to and `S?` where they may.

The tables under Rules, Limits, Lines the Grammar Refuses and Warnings give
the compiler's words in their last column, as code, without the `Line 3: ` in
front that names the line. Where a part of the words comes from the program
it is a placeholder: `<any>` for any text, and `<name>`, `<number>` or another
symbol of the grammar between angle brackets for a text that derives from
that symbol. The test reads the tables by the word at the head of their
first column.

## Characters and lines

A program is a text, read a UTF-16 unit at a time, as JavaScript reads it.
It is made of lines. A line ends at a line feed, at a carriage return and a
line feed, at a carriage return alone, as old Macs wrote it, or at Unicode's
line separator or paragraph separator, U+2028 and U+2029. The last line need
not end. Each of these is one line end however the text mixes them.

A `#` begins a comment, which runs to the end of its line, wherever the `#`
stands: inside the double quotes of a text for the displays too, which it
then cuts short. A line of nothing but spaces and a comment is blank, and a
blank line may stand anywhere, before the first line of the program and after
its last.

The spaces are the characters JavaScript's `trim()` takes away, but for the
four that end a line: tab, vertical tab, form feed, space, no-break space,
U+1680, U+2000 to U+200A, U+202F, U+205F, U+3000 and U+FEFF, the byte order
mark. Indentation means nothing: a line may begin and end with any number of
them, and the examples' four to a level are a habit, not a rule. Between the
pieces of a line, its words, names and numbers and its marks such as `=`,
`==`, `..` and `(`, spaces may stand anywhere or nowhere. They are needed
only between two words, names or numbers, which would otherwise be one; and
they mean something only inside the quotes of a text, where each is a
character of the text. Inside a piece there is none: `display.scan`, `$1F`,
`<=` and `..` are each written whole.

```ebnf
sep         ::= line-end (blank line-end)*
blank       ::= S? comment?
line-end    ::= #xD #xA | #xD | #xA | #x2028 | #x2029
comment     ::= '#' [^#xA#xD#x2028#x2029]*
S           ::= [#x9#xB#xC#x20#xA0#x1680#x2000-#x200A#x202F#x205F#x3000#xFEFF]+
```

A name, which a program makes up for a variable, a constant, a table or a
memory location, is a small letter and then small letters, digits and
underscores, and is none of the eighteen words of the language. `at` and
`segments` are words only where a declaration has them, and are names
anywhere else.

```ebnf
name        ::= ([a-z] [a-z0-9_]*) - word
word        ::= 'if' | 'else' | 'end' | 'and' | 'or' | 'loop' | 'for' | 'break' | 'next'
              | 'stop' | 'decimal' | 'const' | 'table' | 'byte' | 'in' | 'display' | 'keypad' | 'call'
number      ::= [0-9]+ | '$' [0-9a-fA-F]+
```

A number is decimal digits, or a `$` and hex digits in either case. Leading
zeros mean nothing, and do not make a number octal. How large a number may be
is not the grammar's business: see Rules.

The language's own names have a dot in them, so that no name a program makes
up can be one. The three display fields and the six names of keys stand
where a value may; the others, `display.segment`, `display.scan`,
`display.show`, `display.hold`, `keypad.press` and `keypad.read`, only where
the grammar names them.

```ebnf
field       ::= 'display.high' | 'display.low' | 'display.data'
key-name    ::= 'keypad.ad' | 'keypad.da' | 'keypad.inc' | 'keypad.run' | 'keypad.reg' | 'keypad.none'
```

The compiler reads a run of letters, digits, `_` and `$`, with single dots
between them, as one piece, so `1x`, `$1g`, `my.port` and `display.datax` are
each one piece that is no name, no number and none of the language's names.
The grammar comes to the same by asking for `S` between two words or numbers
wherever they follow each other, and never letting one be followed by a
letter, a digit, `_` or `$`.

The characters of a text for the displays are the manual's alphabet (README,
Words on the displays): the ten digits, the twenty letters it has, in either
case, the dash and the space. There is no K, M, V, W, X or Z, and no double
quote; and no `#`, which begins a comment.

```ebnf
text-char   ::= [0-9A-JLNOPQRSTUYa-jlnopqrstuy] | '-' | ' '
```

## Program and blocks

A program is its declarations, then its statements, of which there is at
least one. Every declaration comes before the first statement. A statement is
one line, or a block: an `if`, a `loop`, a `for` or a `decimal`, closed by
its `end`. An `if` may go on to other conditions with `else if`, and to a
last arm with `else`, and one `end` closes the whole. Blocks nest to any
depth.

```ebnf
program        ::= (blank line-end)* (declaration sep)* statement (sep statement)* (line-end blank)*
statement      ::= simple-line | if-block | loop-block | for-block | decimal-block
block          ::= (sep statement)*
if-block       ::= if-line block (sep else-if-line block)* (sep else-line block)? sep end-line
loop-block     ::= loop-line block sep end-line
for-block      ::= for-line block sep end-line
decimal-block  ::= decimal-line block sep end-line
```

Each line is its words, spaces before and after them, and perhaps a comment.

```ebnf
declaration    ::= S? declared S? comment?
declared       ::= place | constant | table
simple-line    ::= S? simple S? comment?
if-line        ::= S? 'if' S condition S? comment?
else-if-line   ::= S? 'else' S 'if' S condition S? comment?
else-line      ::= S? 'else' S? comment?
end-line       ::= S? 'end' S? comment?
loop-line      ::= S? 'loop' S? comment?
decimal-line   ::= S? 'decimal' S? comment?
for-line       ::= S? 'for' S name S 'in' S constant-value S? '..' S? constant-value S? comment?
```

## Declarations

A memory name, a constant, and the three kinds of table.

```ebnf
place          ::= 'byte' S name (S? '[' S? constant-value S? ']' S? | S) 'at' S number
constant       ::= 'const' S name S? '=' S? constant-value
table          ::= 'const' S name S? '=' S? 'table' S (written-table | formula-table | text-table)
written-table  ::= 'byte' S? '=' S? constant-value (S? ',' S? constant-value)*
formula-table  ::= 'byte' S? '[' S? name S 'in' S constant-value S? '..' S? constant-value S? ']' S? '=' S? formula
formula        ::= constant-value (S? ('*' | '+' | '-') S? constant-value)?
text-table     ::= 'segments' S? '"' text-char+ '"'
constant-value ::= number | name | key-name
```

Where a declaration or a `for` needs a number, a constant declared above may
stand in its place, and so may a key's name, which is a constant of the
language's own: in a constant's value, a row's count, a table's bytes, a
formula's two ends and its terms, and a `for`'s two ends. The grammar takes
any name there; that it is a constant is a rule. The address of a memory
location is a number, and nothing else.

## Statements

```ebnf
simple         ::= assignment | call | 'stop' | 'break' | 'next' | display-call
assignment     ::= target S? '=' S? expression
target         ::= name | field | element
call           ::= 'call' S number
display-call   ::= ('display.scan' | 'display.show' | 'display.hold') S? '(' S? ')'
```

A key read is an expression, and is no statement of its own: its code is
assigned or compared.

## Expressions and conditions

An expression is a value, one operation on two values, a read by index or a
key read. There are no brackets and no precedence: `x = a + b + 4` is no
expression, and neither is `t[1] + 4` or `keypad.read() + 1`. The index of a
row or a table is one value.

```ebnf
expression     ::= key-read | element | value (S? operator S? value)?
key-read       ::= ('keypad.press' | 'keypad.read') S? '(' S? ')'
element        ::= collection S? '[' S? index S? ']'
collection     ::= name | 'display.segment'
index          ::= value
value          ::= number | name | key-name | field
operator       ::= '+' | '-' | '&' | '|' | '^'
```

A condition is one comparison, or several joined all by `and` or all by
`or`, never by both. The left side of a comparison is an expression; the
right side is one value.

```ebnf
condition      ::= comparison (S 'and' S comparison)* | comparison (S 'or' S comparison)+
comparison     ::= expression S? comparator S? value
comparator     ::= '<' | '<=' | '>' | '>=' | '==' | '!='
```

`display.segment` is a row, and stands only with an index. A name stands as
a value, a target, or with an index, whatever it was declared as or not at
all: what it may be where is under Rules.

## Rules

A program that derives from `program` is refused if it breaks one of these.
The compiler reads the program from the top, and refuses it at the first line
that breaks one, with that line's number and these words.

### Names

| Rule | The compiler's words |
| --- | --- |
| A name is declared once, as a constant, a table or a memory name. A formula's index is a name declared nowhere, and not the table's own. | `Constant declared twice: <name>` `Table declared twice: <name>` `Memory name declared twice: <name>` `<name> is already a constant` `<name> is already a table` `<name> is already a memory name` |
| A variable is a name that is not declared. A constant or a table is not assigned to, and a `for` counts in no declared name; a memory name of one byte may be assigned. | `<name> is a constant, not a variable` `<name> is a table, not a variable` `<name> is a memory name, not a variable` |
| A name read as a byte is a constant, a memory name of one byte, or a variable assigned on every path from the start of the program to the read. A `for` assigns its name. | `Expected a byte literal, a constant or an assigned variable, got <name>` |

### Rows and tables

| Rule | The compiler's words |
| --- | --- |
| A row of bytes is read and written a byte at a time, by an index. | `<name> is a row of bytes: say which one, as <name>[0]` |
| Only a row or a table takes an index, and on the left of `=` only a row: a table is never written to. | `<name> is a single byte and takes no index` `Unknown table: <name>` `Only a row of bytes takes an index on the left of =, and <name> is not one` `<name> is a table, and a table is not written to` |
| An index written as a number or a constant is inside the row or the table. One that is a variable is not checked. | `Index out of range: <collection>[<index>], and <collection> has <number> bytes` `Index out of range: <collection>[<index>], and <collection> has 1 byte` `Table index out of range: <any>` |

### Numbers

| Rule | The compiler's words |
| --- | --- |
| A number that stands for a byte is 0 to 255. Every number does but an address and a row's count. | `Byte literal out of range: <number>` |
| An address is `$0000` to `$FFFF`. | `An address is $FFFF at most, not <number>` |
| A row has 1 to 256 bytes. | `A row has 1 to 256 bytes, not <constant-value>` |
| Where a declaration or a `for` takes a constant in place of a number, a name there is a constant. | `A constant is a byte literal or another constant, not <name>` `A row is so many bytes: a number or a constant, not <name>` `A table is written as bytes with commas between them, and this is not a byte: <name>` `Expected a byte literal or a constant for the last table index, got <name>` `A for runs from one number or constant to another, and <name> is neither; for an end that varies, count in a loop` |
| A name in a formula is its index or a constant. | `Unknown table formula term: <name>` |
| A formula's index starts at 0. | `A table's index starts at 0, not at <constant-value>` |
| A comparison with a number or a constant says something: no byte is greater than 255, and every byte is 255 or less. | `No byte is greater than 255, so this is never so` `Every byte is 255 or less, so this is always so` |
| Inside a `decimal` block, a number or a constant that is added or subtracted is two decimal digits, one in each half of its byte. | `<constant-value> is the byte $<any>, which is not two decimal digits: inside decimal, ten is written $10` |

### Flow

| Rule | The compiler's words |
| --- | --- |
| Every statement can be reached. `stop`, `break`, `next` and `display.hold()` end the path they are on. What follows a `loop` is reached only by a `break` out of it; what follows an `if`, by an arm that runs to its end, or past every condition when there is no `else`; what follows a `for`, by its statements running to their end, a `next` or a `break`; what follows a `decimal` block, by its statements running to their end. | `Unreachable statement` |
| `break` and `next` stand inside a `loop` or a `for`, and concern the innermost. | `break leaves a loop or a for, and there is none round it` `next goes round a loop or a for again, and there is none round it` |
| A `for` inside another does not count in the name the other counts in, and nothing inside a `for` assigns to its name. | `<name> is already counting the for that this one is inside` `<name> is the count of the for it is in, and only the for changes it` |
| A `decimal` block is not inside another, at any depth. | `The sums here are in decimal already: this decimal is inside another` |

## Limits

Refusals that are about size or memory, not about what a line says. The
compiler finds the first two only once the whole program is laid out, and
their words name no line.

| Limit | The compiler's words |
| --- | --- |
| A program goes from `$0200` to `$07FF` at most, the vectors at `$03FC` among its bytes. One longer than the 508 bytes below the vectors needs the RAM expansion (README, The ROM and the memory budget). | `Program needs <number> bytes. Only 1536 fit from $0200 to the end of the RAM at $07FF, the interrupt vectors at $03FC among them.` |
| The compiled program keeps 96 bytes at most in page zero, `$20-$7F`, and its listing names each at its top: one for every variable that one of its instructions takes from memory, and two that the routine of `keypad.press()` works in, in a program that calls it, however often. A variable that none takes from memory has no byte: one that is assigned and never read, and one that is read only where its value is still in A or X and is taken from there (README, The ROM and the memory budget). | `Program exceeds 96 bytes of variable storage.` |
| A memory name keeps out of `$20-$7F`, where the compiler puts the variables. | `$20-$7F is where the compiler keeps the program's own variables; <number> is inside it` `$20-$7F is where the compiler keeps the program's own variables; <name> would overlap it` |
| A memory name keeps off the program's own bytes. The vectors at `$03FC` are not the program's, and may be named. | `$0200-$<any> is where the program's own bytes are; <number> is inside it` `$0200-$<any> is where the program's own bytes are; <name> would overlap it` |
| A row ends by `$FFFF`. | `<name> would run past $FFFF` |
| A table holds 256 bytes at most, and a text 256 characters. | `A table holds 256 bytes at most, and this one has <number>` `A table holds 256 bytes at most, and this text has <number> characters` |

## Lines the Grammar Refuses

A program that does not derive from `program` is refused. The compiler says
what it found wrong with the first line it could not read, and these are its
words.

Whether a refusal is of shape, or of a rule or a limit, is settled by the
program and not by the words: of shape if the program does not derive from
`program`, of a rule or a limit if it does. The words are not always a guide.
A value that is none is told a rule's words: `x = 0x1f` that `0x1f` is not an
assigned variable, `keypad.none = 0` that `keypad.none` is a constant. Mostly
the part of the words that comes from the line shows it, since `0x1f` is no
name; twice in the tests' corpus of mistakes,
`tests/helpers/amico-mistakes.js`, it does not. `byte row[] at $8f` is told its count
is "not nothing", as if `nothing` were a name, and `line[] = $40` that `line`
is a row named with no index. The grammar refuses both: an index or a count
is never empty.

| Refused for its shape | The compiler's words |
| --- | --- |
| A line that is no statement and no declaration | `Unknown statement: <any>` |
| An `end` or an `else` with no block for it, or an `else` after the last | `Unexpected end` `Unexpected else` |
| A block with no `end` | `Missing end: this <any> is never closed` |
| No statement at all | `The program has no statement to run` |
| A declaration after a statement | `Declare constants, tables and memory names before the first statement` |
| A word of the language, or what is no name, where a name is made up | `<any> is a word of the language and cannot be a name` `<any> cannot be a name: a name starts with a lowercase letter and may contain lowercase letters, digits and underscores` `Invalid table index name: <any>` `A for counts in a variable of the program's own, not in <any>` |
| A memory name or a call | `Expected byte name at address, or byte name[count] at address` `An address is a number, such as $04 or $FD01, not <any>` `Expected call and an address, such as call $FF7E` |
| A constant or a table | `Expected const name = byte, or const name = table byte with a formula or with its bytes, or const name = table segments "TEXT"` `Expected const name = table byte [n in 0..last] = formula, const name = table byte = byte, byte, ... or const name = table segments "TEXT"` `A table that is written out needs at least one byte` `A comma in a table needs a byte on both its sides` |
| A text for the displays | `Expected const name = table segments "TEXT", the text between two double quotes` `A text for the displays ends the line at its closing quote, and this goes on: <any>` `A text for the displays needs at least one character` `Seven segments have no <any> in the manual's alphabet, which is 0 to 9, A b C d E F G H I J L n o P q r S t U Y, the dash and the space; a table written out can hold any pattern` |
| A `for` | `Expected for name in first..last, such as for i in 0..5` |
| A condition | `A comparison needs a value on its left` `A comparison needs a value on its right` `The right side of a comparison is a single value; write an operation, a read by index or a key read on the left` `Expected an unsigned comparison using <, <=, >, >=, == or !=` `A condition is joined by and or by or, not by both: there are no brackets to say which comes first` `<any> joins two comparisons, and one of them is missing` |
| A value, a target, an index or a number that is none, told in a rule's words | `Expected a byte literal, a constant or an assigned variable, got <any>` `<any> is a constant, not a variable` `<any> is a memory name, not a variable` `<any> is a row of bytes: say which one, as <any>[0]` `Unknown table: <any>` `Only a row of bytes takes an index on the left of =, and <any> is not one` `A constant is a byte literal or another constant, not <any>` `A row is so many bytes: a number or a constant, not <any>` `A table is written as bytes with commas between them, and this is not a byte: <any>` `Expected a byte literal or a constant for the last table index, got <any>` `A for runs from one number or constant to another, and <any> is neither; for an end that varies, count in a loop` `Unknown table formula term: <any>` `A table's index starts at 0, not at <any>` |

The compiler has one more message, `Undefined assembly operand`, the back
end's check on the compiler itself. No program reaches it; one that did
would show a fault of the compiler, not of the program.

## Warnings

A program the compiler warns of is valid, and is compiled.

| Warning | The compiler's words |
| --- | --- |
| A name that is assigned and that no line reads. It has no place in memory, and its value goes nowhere; the usual cause is one name spelt two ways. | `<name> is assigned and never read` |

## What This Leaves to the README

What a valid program does: what each statement and expression computes, how
a byte wraps, what `decimal` does to a sum, which instructions a line becomes
and what they cost, what the monitor's routines do, and how a program is put
on a board. The README says all of that, and is the reference for it.

A construct added to the language changes this document as well as the
README: its lines in the grammar, and its rules here with the compiler's
words for them.
