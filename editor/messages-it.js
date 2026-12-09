/**
 * =============================================================================
 * The Amico compiler's messages in Italian
 * =============================================================================
 *
 * The compiler in compiler/ refuses a program in English, with one sentence
 * that names the line: "Line 3: Byte literal out of range: 300". Its tests
 * pin those words, amicoc prints them, and the compiler is given no second
 * language. The page where Amico is written is in English and Italian, and
 * what the public reads while it uses the site is in both (AGENTS.md, Two
 * Languages). So the Italian is found here, from the English, the way
 * lang.js finds the Italian for what the machine says when it refuses
 * something: each message has a pattern that matches it whole and a function
 * from its parts to the Italian.
 *
 * It is a file of its own, and not a part of lang.js, because lang.js is the
 * home page's and the home page has no compiler.
 *
 * A message that is not here is shown in English. One is left out on
 * purpose: "Undefined assembly operand", which the back end raises when the
 * compiler itself is at fault and no program can provoke.
 * tests/compiler-messages-it.test.js fails when the compiler gains a message
 * or rewords one without its Italian being added here.
 *
 * The Italian. It takes the Sperimentare supplement's words where the
 * supplement has them: locazione di memoria, indirizzo, byte, cifre,
 * tabella, loop, giro, contatore, confronto, display, segmenti, carattere,
 * vettori di restart. "Variabile" and "costante" are not the manual's, which
 * never needed them, and are the ordinary words. A row of bytes, the
 * language's `byte name[count] at address`, is "una fila di byte". The words
 * of the language itself stay as they are written in a program (if, loop,
 * for, decimal, const, table, segments, call, break, next, end, else): the
 * owner refused Italian words in the language, and a message has to name
 * what the reader typed. In a form to be followed, such as "const nome =
 * table segments "TESTO"", only the parts the reader replaces are Italian.
 * A message speaks of the program and not to the reader, as the manual's
 * cautions do: "si scrive", "ci vuole", "va detto".
 *
 * A name that would begin a sentence is given a noun to stand behind: "La
 * variabile i", "Il nome a", "La fila col". In Amico `i`, `a`, `e`, `col`
 * and `da` are good names, and in Italian they are an article, three
 * prepositions and a conjunction: "i è il contatore" is read wrong before it
 * is read right. The English has no such trouble and puts the name first.
 *
 * It was read against the manual by a second model on the day it was
 * written, 2026-12-07 (the log of that day), and by no person.
 */
const AmicoMessagesIt = (() => {
    'use strict';

    /**
     * A message's English, with its changing parts marked, as a pattern that
     * matches the message whole. The parts are of four kinds:
     *
     * - `{term}` is one run of the program's characters with no space in it:
     *   a name, a number, an address;
     * - `{text}` is whatever the program has there, spaces and all: the rest
     *   of a line, or what stands between two brackets;
     * - `{count}` is a whole number the compiler worked out;
     * - `{a|b}` is one of the words listed.
     *
     * A part that a message begins with is always a `{term}`, or one of a
     * few words listed. That is what
     * keeps one message from being taken for another: a line of prose typed
     * into a program is refused as "Unknown statement: " and the line, and
     * the line may read "x is already a table". With a name that could hold
     * spaces, that refusal would also be the message about a table, of a
     * name "Unknown statement: x".
     */
    function shape(english) {
        const source = english.replace(/\{[^}]*\}|[.*+?^$()[\]\\|]/g, (piece) => {
            if (piece === '{text}') return '(.+)';
            if (piece === '{term}') return '(\\S+)';
            if (piece === '{count}') return '(\\d+)';
            if (piece.length > 1) return '(' + piece.slice(1, -1) + ')';
            return '\\' + piece;
        });
        return new RegExp('^' + source + '$');
    }

    // Each entry is the English with its parts marked, and a function from
    // those parts, in the order they stand in the English, to the Italian.
    // The order of the entries is the order of the compiler's own code.
    const ENTRIES = [
        // --- Numbers and values --------------------------------------------
        ['Byte literal out of range: {text}',
            (text) => `Un byte va da 0 a 255, e ${text} non ci sta`],
        ['An address is a number, such as $04 or $FD01, not {text}',
            (text) => `Un indirizzo è un numero, come $04 o $FD01, e non ${text}`],
        ['An address is $FFFF at most, not {text}',
            (text) => `Un indirizzo arriva al massimo a $FFFF, e non a ${text}`],
        ['Expected a byte literal, a constant or an assigned variable, got {text}',
            (text) => `Ci vuole un numero, una costante o una variabile che ha già ricevuto un valore, e non ${text}`],
        // "Dieci si scrive $10" is the point of the message: inside decimal a
        // byte is two decimal digits, one to each half.
        ['{term} is the byte ${term}, which is not two decimal digits: inside decimal, ten is written $10',
            (written, byte) => `${written} è il byte $${byte}, che non è fatto di due cifre decimali: ` +
                'dentro decimal, dieci si scrive $10'],

        // --- Names ---------------------------------------------------------
        ['{term} is a word of the language and cannot be a name',
            (name) => `La parola ${name} è del linguaggio e non può fare da nome`],
        ['{term} is a table, not a variable', (name) => `Il nome ${name} è di una tabella, non di una variabile`],
        ['{term} is a constant, not a variable', (name) => `Il nome ${name} è di una costante, non di una variabile`],
        ['{term} is a memory name, not a variable',
            (name) => `Il nome ${name} è di una locazione di memoria, non di una variabile`],
        // The rule is the README's sentence for it. "Trattino basso" is the
        // underscore, as "trattino" further down is the dash.
        ['{term} cannot be a name: a name starts with a lowercase letter and may contain lowercase letters, ' +
            'digits and underscores',
            (name) => `${name} non può fare da nome: un nome comincia con una lettera minuscola e può contenere ` +
                'lettere minuscole, cifre e trattini bassi'],
        ['{term} is already a table', (name) => `Il nome ${name} è già di una tabella`],
        ['{term} is already a constant', (name) => `Il nome ${name} è già di una costante`],
        ['{term} is already a memory name', (name) => `Il nome ${name} è già di una locazione di memoria`],

        // --- Memory names and rows of bytes --------------------------------
        ['{term} is a row of bytes: say which one, as {term}[0]',
            (name, again) => `Il nome ${name} è di una fila di byte: va detto quale dei suoi byte, come ${again}[0]`],
        ['{term} is a single byte and takes no index', (name) => `La locazione ${name} è un byte solo e non prende indice`],
        // "Byte" has no plural in Italian, so the two English endings are one.
        ['Index out of range: {term}[{term}], and {term} has {count} {byte|bytes}',
            (name, index, again, count) => `Indice fuori dalla fila: ${name}[${index}], e la fila ${again} ha ${count} byte`],
        ['Expected byte name at address, or byte name[count] at address',
            () => 'Si scrive byte nome at indirizzo, oppure byte nome[quanti] at indirizzo'],
        ['Memory name declared twice: {text}', (name) => `Nome di locazione dichiarato due volte: ${name}`],
        // The compiler says "nothing" where the brackets are empty.
        ['A row is so many bytes: a number or a constant, not {text}',
            (counted) => 'Quanti byte ha una fila si dice con un numero o con una costante' +
                (counted === 'nothing' ? ': qui non è detto' : `, e non con ${counted}`)],
        ['A row has 1 to 256 bytes, not {text}', (counted) => `Una fila ha da 1 a 256 byte, e non ${counted}`],
        ['{term} would run past $FFFF', (name) => `La fila ${name} andrebbe oltre $FFFF`],
        ['$20-$7F is where the compiler keeps the program\'s own variables; {term} is inside it',
            (written) => 'Le locazioni da $20 a $7F sono quelle in cui il compilatore tiene le variabili del programma; ' +
                `${written} è una di quelle`],
        ['$20-$7F is where the compiler keeps the program\'s own variables; {term} would overlap it',
            (name) => 'Le locazioni da $20 a $7F sono quelle in cui il compilatore tiene le variabili del programma; ' +
                `la fila ${name} ne prenderebbe una parte`],

        ['$0200-${term} is where the program\'s own bytes are; {term} is inside it',
            (last, written) => `Le locazioni da $0200 a $${last} sono quelle in cui sta il programma stesso; ` +
                `${written} è una di quelle`],
        ['$0200-${term} is where the program\'s own bytes are; {term} would overlap it',
            (last, name) => `Le locazioni da $0200 a $${last} sono quelle in cui sta il programma stesso; ` +
                `la fila ${name} ne prenderebbe una parte`],

        // --- Constants -----------------------------------------------------
        ['Expected const name = byte, or const name = table byte with a formula or with its bytes, ' +
            'or const name = table segments "TEXT"',
            () => 'Si scrive const nome = byte, oppure const nome = table byte con una formula o con i suoi byte, ' +
                'oppure const nome = table segments "TESTO"'],
        ['Constant declared twice: {text}', (name) => `Costante dichiarata due volte: ${name}`],
        ['A constant is a byte literal or another constant, not {text}',
            (written) => `Una costante è un numero o un’altra costante, e non ${written}`],

        // --- Tables --------------------------------------------------------
        ['Unknown table: {text}', (name) => `Tabella sconosciuta: ${name}`],
        ['Table index out of range: {text}', (text) => `Indice fuori dalla tabella: ${text}`],
        ['Table declared twice: {text}', (name) => `Tabella dichiarata due volte: ${name}`],
        ['A table that is written out needs at least one byte',
            () => 'Una tabella scritta per esteso vuole almeno un byte'],
        ['A comma in a table needs a byte on both its sides',
            () => 'In una tabella una virgola vuole un byte da una parte e uno dall’altra'],
        ['A table is written as bytes with commas between them, and this is not a byte: {text}',
            (text) => `Una tabella si scrive con i suoi byte separati da virgole, e questo non è un byte: ${text}`],
        ['A table holds 256 bytes at most, and this one has {count}',
            (count) => `Una tabella contiene al massimo 256 byte, e questa ne ha ${count}`],
        ['Expected const name = table byte [n in 0..last] = formula, const name = table byte = byte, byte, ... ' +
            'or const name = table segments "TEXT"',
            () => 'Si scrive const nome = table byte [n in 0..ultimo] = formula, ' +
                'const nome = table byte = byte, byte, ... oppure const nome = table segments "TESTO"'],
        ['A table\'s index starts at 0, not at {text}', (first) => `L’indice di una tabella parte da 0, e non da ${first}`],
        ['Invalid table index name: {text}', (index) => `L’indice di una tabella non può chiamarsi ${index}`],
        ['Expected a byte literal or a constant for the last table index, got {text}',
            (limit) => `Per l’ultimo indice di una tabella ci vuole un numero o una costante, e non ${limit}`],
        ['Unknown table formula term: {text}', (token) => `Nella formula di una tabella non si sa che cosa sia ${token}`],
        ['{term} is a table, and a table is not written to',
            (name) => `Il nome ${name} è di una tabella, e in una tabella non si scrive`],
        ['Only a row of bytes takes an index on the left of =, and {term} is not one',
            (name) => `A sinistra di = solo una fila di byte prende un indice, e il nome ${name} non è di una fila di byte`],

        // --- A text for the displays ---------------------------------------
        ['Expected const name = table segments "TEXT", the text between two double quotes',
            () => 'Si scrive const nome = table segments "TESTO", con il testo fra virgolette doppie'],
        ['A text for the displays ends the line at its closing quote, and this goes on: {text}',
            (rest) => 'Dopo le virgolette che chiudono un testo per i display la riga finisce, ' +
                `e qui continua: ${rest}`],
        ['A text for the displays needs at least one character',
            () => 'Un testo per i display vuole almeno un carattere'],
        ['A table holds 256 bytes at most, and this text has {count} characters',
            (count) => `Una tabella contiene al massimo 256 byte, e questo testo ha ${count} caratteri`],
        // The alphabet is Tabella 18 of the supplement, "Esempio di alfabeto
        // per display a sette segmenti", and the letters are in the case the
        // table prints them in, as in the English.
        ['Seven segments have no {text} in the manual\'s alphabet, which is 0 to 9, ' +
            'A b C d E F G H I J L n o P q r S t U Y, the dash and the space; ' +
            'a table written out can hold any pattern',
            (character) => `I sette segmenti non hanno ${character} nell’alfabeto del manuale, che è fatto delle cifre ` +
                'da 0 a 9, di A b C d E F G H I J L n o P q r S t U Y, del trattino e dello spazio; ' +
                'una tabella scritta per esteso può contenere qualsiasi combinazione di segmenti'],

        // --- Comparisons and conditions ------------------------------------
        ['A comparison needs a value on its left', () => 'Un confronto vuole un valore alla sua sinistra'],
        ['A comparison needs a value on its right', () => 'Un confronto vuole un valore alla sua destra'],
        ['The right side of a comparison is a single value; write an operation, a read by index or a key read on the left',
            () => 'A destra di un confronto sta un valore solo; un’operazione, una lettura con indice ' +
                'o la lettura di un tasto si scrivono a sinistra'],
        ['Expected an unsigned comparison using <, <=, >, >=, == or !=',
            () => 'Ci vuole un confronto senza segno, con <, <=, >, >=, == oppure !='],
        ['No byte is greater than 255, so this is never so',
            () => 'Nessun byte è maggiore di 255, quindi questo non è mai vero'],
        ['Every byte is 255 or less, so this is always so',
            () => 'Ogni byte è 255 o meno, quindi questo è sempre vero'],
        ['A condition is joined by and or by or, not by both: there are no brackets to say which comes first',
            () => 'In una condizione i confronti si uniscono con and oppure con or, non con tutti e due: ' +
                'non ci sono parentesi per dire quale viene prima'],
        ['{and|or} joins two comparisons, and one of them is missing',
            (word) => `${word} unisce due confronti, e uno dei due manca`],

        // --- Blocks, and where a program goes ------------------------------
        ['Unexpected {else|end}', (word) => `${word} fuori posto`],
        ['Unknown statement: {text}', (text) => `Istruzione sconosciuta: ${text}`],
        ['break leaves a loop or a for, and there is none round it',
            () => 'break esce da un loop o da un for, e questo non è dentro nessuno dei due'],
        ['next goes round a loop or a for again, and there is none round it',
            () => 'next passa subito al giro seguente di un loop o di un for, e questo non è dentro nessuno dei due'],
        ['Unreachable statement', () => 'Il programma non arriva mai a questa istruzione'],
        ['Declare constants, tables and memory names before the first statement',
            () => 'Le costanti, le tabelle e i nomi di locazione si dichiarano prima di tutte le istruzioni'],
        ['Expected for name in first..last, such as for i in 0..5',
            () => 'Si scrive for nome in primo..ultimo, come for i in 0..5'],
        ['A for counts in a variable of the program\'s own, not in {text}',
            (name) => `Un for usa come contatore una variabile del programma, e non ${name}`],
        ['{term} is already counting the for that this one is inside',
            (name) => `La variabile ${name} è già il contatore del for che contiene questo`],
        ['A for runs from one number or constant to another, and {term} is neither; for an end that varies, count in a loop',
            (written) => 'Un for va da un numero o da una costante a un altro numero o a un’altra costante, ' +
                `mentre qui c’è ${written}; per contare fino a un valore che cambia si usa un loop`],
        ['The sums here are in decimal already: this decimal is inside another',
            () => 'Qui le somme sono già in decimale: questo decimal è dentro un altro'],
        ['Expected call and an address, such as call $FF7E',
            () => 'Si scrive call e un indirizzo, come call $FF7E'],
        ['{term} is the count of the for it is in, and only the for changes it',
            (name) => `La variabile ${name} è il contatore del for in cui si trova, e solo il for la cambia`],
        ['Missing end: this {if|loop|for|decimal} is never closed',
            (kind) => `Manca un end: questo ${kind} non viene mai chiuso`],

        // --- The program as a whole, with no line to name ------------------
        ['The program has no statement to run', () => 'Il programma non ha nessuna istruzione da eseguire'],
        // The supplement calls the four bytes at $03FC "vettori di restart"
        // (Fig. 64), and has no other name for them.
        ['Program needs {count} bytes. Only {count} fit from $0200 to the end of the RAM at $07FF, the interrupt vectors at $03FC among them.',
            (needed, room) => `Il programma occupa ${needed} byte. Da $0200 alla fine della RAM, a $07FF, ` +
                `ce ne stanno solo ${room}, compresi i vettori di restart a $03FC.`],
        ['Program exceeds {count} bytes of variable storage.',
            (room) => `Le variabili del programma non stanno nei ${room} byte che ci sono per loro.`],

        // --- The one warning -----------------------------------------------
        ['{term} is assigned and never read', (name) => `La variabile ${name} riceve un valore che non viene mai letto`]
    ];

    const SHAPES = Object.freeze(ENTRIES.map(([english, italian]) =>
        Object.freeze({ english, pattern: shape(english), italian })));

    /**
     * The Italian for one of the compiler's messages, or null when the
     * message is not one that is known here. "Line N: " at its head becomes
     * "Riga N: ".
     *
     * @param {string} text
     * @returns {string|null}
     */
    function translate(text) {
        if (typeof text !== 'string') return null;
        const lined = /^Line (\d+): (.*)$/.exec(text);
        const body = lined ? lined[2] : text;
        for (const { pattern, italian } of SHAPES) {
            const parts = pattern.exec(body);
            if (parts) return (lined ? `Riga ${lined[1]}: ` : '') + italian(...parts.slice(1));
        }
        return null;
    }

    /**
     * A message in the language asked for: its Italian where the language is
     * Italian and the message is known, and otherwise the message as the
     * compiler gave it.
     *
     * @param {string} text
     * @param {string} language - 'en' or 'it'
     * @returns {string}
     */
    function message(text, language) {
        return language === 'it' ? translate(text) ?? text : text;
    }

    return { SHAPES, translate, message };
})();

// Export for the Node tests
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AmicoMessagesIt };
}
