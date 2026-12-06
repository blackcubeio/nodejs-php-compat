/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { JsonError } from './php-js-toolkit.errors';
import { isPhpInteger } from './php-number';

/**
 * Under this, PHP writes a float of a JSON in its exponent form.
 */
const SMALLEST_PLAIN_FLOAT = 1e-4;

/**
 * From this on, PHP writes a float of a JSON in its exponent form.
 */
const LARGEST_PLAIN_FLOAT = 1e17;

/**
 * The largest and the smallest integer of PHP.
 */
const PHP_INT_MAX = 2n ** 63n - 1n;
const PHP_INT_MIN = -(2n ** 63n);

/**
 * A number of a JSON, from where the reading stands.
 */
const NUMBER = /-?\d+(\.\d+)?([eE][+-]?\d+)?/y;

/**
 * A surrogate of UTF-16 without its pair.
 */
const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;

/**
 * A member of a JSON document as PHP reads it and writes it back.
 */
export interface IPhpJsonMember {
    /** The key of the member; its position in a string for a member of a list. */
    key: string;
    /** The value, as `json_decode($json, true)` gives it. */
    value: unknown;
    /** The value as `json_encode()` writes it back. */
    encoded: string;
}

/**
 * What is read of a JSON document: a value, and the way PHP writes it back.
 */
interface IRead {
    value: unknown;
    encoded: string;
}

/**
 * The options of `json_encode()` that change how a string is written.
 */
export interface IPhpJsonOptions {
    /**
     * `JSON_UNESCAPED_SLASHES`: the slash is written as it is.
     */
    unescapedSlashes?: boolean;

    /**
     * `JSON_UNESCAPED_UNICODE`: the characters past ASCII are written as they are — but the two line separators
     * U+2028 and U+2029, which PHP still escapes.
     */
    unescapedUnicode?: boolean;
}

/**
 * A string of a JSON as PHP writes it: the slash escaped, everything past ASCII as `\uXXXX`, unless the options
 * say otherwise.
 */
function encodeString(value: string, options: IPhpJsonOptions = {}): string {
    const escaped = options.unescapedUnicode === true ? /[\u2028\u2029]/g : /[^\x00-\x7f]/g;
    const encoded = options.unescapedSlashes === true
        ? JSON.stringify(value)
        : JSON.stringify(value).replace(/\//g, '\\/');

    return encoded.replace(escaped, (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

/**
 * A float in the exponent form of PHP, with at least one decimal: `1.0e+25`, `1.5e-7`.
 */
function encodeExponent(value: number): string {
    const [mantissa, exponent] = value.toExponential().split('e');

    return `${mantissa.includes('.') === true ? mantissa : `${mantissa}.0`}e${exponent}`;
}

/**
 * A float of a JSON as PHP writes it: its shortest digits, without a decimal when it has none (`2.0` is written
 * `2`), in the exponent form under `0.0001` and from `1e17` on; the negative zero keeps its sign.
 */
function encodeFloat(value: number): string {
    let encoded: string;

    if (Number.isFinite(value) === false) {
        throw new JsonError('Inf and NaN cannot be JSON encoded');
    }

    if (value === 0) {
        encoded = Object.is(value, -0) === true ? '-0' : '0';
    } else if (Math.abs(value) < SMALLEST_PLAIN_FLOAT || Math.abs(value) >= LARGEST_PLAIN_FLOAT) {
        encoded = encodeExponent(value);
    } else {
        encoded = String(value);
    }

    return encoded;
}

/**
 * A number of a JSON as PHP writes it: the digits of an integer; the shortest digits of a float, in the exponent form
 * with at least one decimal (`1.0e+25`, `1.5e-7`) under `0.0001` and past the integers.
 */
function encodeNumber(value: number): string {
    let encoded: string;

    if (Number.isFinite(value) === false) {
        throw new JsonError('Inf and NaN cannot be JSON encoded');
    }

    if (isPhpInteger(value) === true) {
        encoded = BigInt(value).toString();
    } else if (Math.abs(value) < SMALLEST_PLAIN_FLOAT || Number.isInteger(value) === true) {
        encoded = encodeExponent(value);
    } else {
        encoded = String(value);
    }

    return encoded;
}

/**
 * Reads a JSON document that `JSON.parse()` has accepted, the way `json_decode($json, true)` reads it, and keeps for
 * each value what `json_encode()` writes back: the text of a number tells an integer from a float, and the members of
 * an object stay in the order they are written.
 */
class PhpJsonReader {
    protected position = 0;

    protected unpaired = false;

    constructor(protected readonly text: string) {
    }

    /**
     * Whether a string of the document holds a surrogate without its pair: PHP refuses the document.
     */
    hasUnpairedSurrogate(): boolean {
        return this.unpaired;
    }

    /**
     * The members of the document: those of its object or of its list, `null` when it is neither.
     */
    readMembers(): Array<[key: string, read: IRead]> | null {
        let members: Array<[string, IRead]> | null = null;

        this.skipSpaces();

        if (this.text[this.position] === '{') {
            members = this.readObject();
        } else if (this.text[this.position] === '[') {
            members = this.readList().map((item, index) => [String(index), item]);
        }

        return members;
    }

    /**
     * A PHP array as it is read and written back: a list when its keys are `0`, `1`, `2`… in that order — an empty
     * one is — an object otherwise.
     */
    protected asArray(members: Array<[string, IRead]>): IRead {
        const isList = members.every(([key], index) => key === String(index));

        return isList === true
            ? {
                value: members.map(([, item]) => item.value),
                encoded: `[${members.map(([, item]) => item.encoded).join(',')}]`,
            }
            : {
                value: Object.fromEntries(members.map(([key, item]) => [key, item.value])),
                encoded: `{${members.map(([key, item]) => `${encodeString(key)}:${item.encoded}`).join(',')}}`,
            };
    }

    protected read(): IRead {
        let read: IRead;

        this.skipSpaces();

        const character = this.text[this.position];

        if (character === '{') {
            read = this.asArray(this.readObject());
        } else if (character === '[') {
            read = this.asArray(this.readList().map((item, index) => [String(index), item]));
        } else if (character === '"') {
            const value = this.readString();

            read = { value, encoded: encodeString(value) };
        } else if (character === 't') {
            this.position += 4;
            read = { value: true, encoded: 'true' };
        } else if (character === 'f') {
            this.position += 5;
            read = { value: false, encoded: 'false' };
        } else if (character === 'n') {
            this.position += 4;
            read = { value: null, encoded: 'null' };
        } else {
            read = this.readNumber();
        }

        this.skipSpaces();

        return read;
    }

    /**
     * The items of a list.
     */
    protected readList(): IRead[] {
        const items: IRead[] = [];

        this.position += 1;
        this.skipSpaces();

        while (this.text[this.position] !== ']') {
            items.push(this.read());

            if (this.text[this.position] === ',') {
                this.position += 1;
            }
        }

        this.position += 1;

        return items;
    }

    /**
     * A number: an integer when it is written as one and PHP holds it in 64 bits, a float otherwise.
     */
    protected readNumber(): IRead {
        NUMBER.lastIndex = this.position;

        const [text, fraction, exponent] = NUMBER.exec(this.text) as RegExpExecArray;
        const integer = fraction === undefined && exponent === undefined ? BigInt(text) : null;
        let read: IRead;

        this.position += text.length;

        if (integer !== null && integer >= PHP_INT_MIN && integer <= PHP_INT_MAX) {
            read = {
                value: Number.isSafeInteger(Number(integer)) === true ? Number(integer) : integer,
                encoded: integer.toString(),
            };
        } else {
            read = { value: Number(text), encoded: encodeFloat(Number(text)) };
        }

        return read;
    }

    /**
     * The members of an object, in the order they are written; a key written twice keeps its first place and its
     * last value.
     */
    protected readObject(): Array<[string, IRead]> {
        const members = new Map<string, IRead>();

        this.position += 1;
        this.skipSpaces();

        while (this.text[this.position] !== '}') {
            const key = this.readString();

            this.skipSpaces();
            this.position += 1;
            members.set(key, this.read());

            if (this.text[this.position] === ',') {
                this.position += 1;
                this.skipSpaces();
            }
        }

        this.position += 1;

        return [...members];
    }

    protected readString(): string {
        const start = this.position;

        this.position += 1;

        while (this.text[this.position] !== '"') {
            this.position += this.text[this.position] === '\\' ? 2 : 1;
        }

        this.position += 1;

        const value = JSON.parse(this.text.slice(start, this.position)) as string;

        this.unpaired = this.unpaired === true || LONE_SURROGATE.test(value) === true;

        return value;
    }

    protected skipSpaces(): void {
        while (' \t\n\r'.includes(this.text[this.position] ?? 'x') === true) {
            this.position += 1;
        }
    }
}

/**
 * A value as the `json_encode()` of PHP writes it: no space, the floats in the PHP form; with its default options the
 * slashes escaped and the characters past ASCII escaped — `options` are `JSON_UNESCAPED_SLASHES` and
 * `JSON_UNESCAPED_UNICODE`. A list is written as an array, a plain object as an object; a key whose value is
 * `undefined` is left out.
 *
 * @throws JsonError on `NaN` and on an infinite number, with the message of PHP
 */
export function phpJsonEncode(value: unknown, options: IPhpJsonOptions = {}): string {
    let encoded: string;

    if (value === null || value === undefined) {
        encoded = 'null';
    } else if (typeof value === 'string') {
        encoded = encodeString(value, options);
    } else if (typeof value === 'number') {
        encoded = encodeNumber(value);
    } else if (typeof value === 'bigint') {
        encoded = value.toString();
    } else if (typeof value === 'boolean') {
        encoded = value === true ? 'true' : 'false';
    } else if (Array.isArray(value) === true) {
        encoded = `[${(value as unknown[]).map((item) => phpJsonEncode(item, options)).join(',')}]`;
    } else {
        const members = Object.entries(value as Record<string, unknown>)
            .filter(([, member]) => member !== undefined)
            .map(([key, member]) => `${encodeString(key, options)}:${phpJsonEncode(member, options)}`);
        encoded = `{${members.join(',')}}`;
    }

    return encoded;
}

/**
 * The members of a JSON document as PHP reads them with `json_decode($json, true)`, each with what `json_encode()`
 * writes back for it: what a PHP code that decodes a JSON, changes some of its members and encodes it again leaves
 * of the others.
 *
 *     phpJsonMembers('{"ratio": 2.0, "options": {}, "big": 9007199254740993}');
 *     // ratio   → 2                    written back  2
 *     // options → []                   written back  []
 *     // big     → 9007199254740993n    written back  9007199254740993
 *
 * PHP reads an object into an array: an empty one is written back as `[]`, and one whose keys are `0`, `1`, `2`… as
 * a list. An integer past 2^53 is given in a `bigint`; an integer past the 64 bits is read as a float. The members
 * of an object stay in the order they are written, whatever their keys.
 *
 * @returns the members of the object or of the list of the document; `null` when the document is neither, is not a
 * JSON, or holds a string PHP refuses (a surrogate without its pair)
 * @throws JsonError when the document holds a number no float can hold (`1e999`): PHP reads it and cannot write it
 * back
 */
export function phpJsonMembers(json: string): IPhpJsonMember[] | null {
    let members: IPhpJsonMember[] | null = null;
    let isJson = true;

    try {
        JSON.parse(json);
    } catch (error: unknown) {
        isJson = false;
    }

    if (isJson === true) {
        const reader = new PhpJsonReader(json);
        const read = reader.readMembers();

        if (read !== null && reader.hasUnpairedSurrogate() === false) {
            members = read.map(([key, { value, encoded }]) => ({ key, value, encoded }));
        }
    }

    return members;
}
