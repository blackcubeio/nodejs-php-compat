/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { phpNumber } from './php-number';

/**
 * What the `trim()` of PHP strips: the space, the tab, the line feed, the carriage return, the vertical tab and the
 * null byte. The form feed stays.
 */
const TRIMMED = ' \\t\\n\\r\\v\\0';

const TRIM_PATTERN = new RegExp(`^[${TRIMMED}]+|[${TRIMMED}]+$`, 'g');

/**
 * A string with its first letter in lower case when it is a letter of ASCII, as `lcfirst()` gives it: `Élan` stays
 * `Élan`.
 */
export function phpLcfirst(value: string): string {
    return `${phpStrtolower(value.slice(0, 1))}${value.slice(1)}`;
}

/**
 * A value cast to a string, as `(string) $value` does: `null` and `false` give an empty string, `true` gives `1`, a
 * number is written as PHP writes it (`phpNumber`), a list or an associative array gives `Array`. A whole number is
 * taken as an integer: PHP writes the float `1.0E+25` where this writes all the digits.
 */
export function phpString(value: unknown): string {
    let written = '';

    if (typeof value === 'string') {
        written = value;
    } else if (typeof value === 'number') {
        written = phpNumber(value);
    } else if (typeof value === 'bigint') {
        written = value.toString();
    } else if (value === true) {
        written = '1';
    } else if (typeof value === 'object' && value !== null) {
        written = 'Array';
    }

    return written;
}

/**
 * A string with its letters of ASCII in lower case, as `strtolower()` gives it: every other letter stays as it is
 * (`ÉTÉ` gives `ÉtÉ`). The `toLowerCase()` of JavaScript changes the letters of Unicode too.
 */
export function phpStrtolower(value: string): string {
    return value.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
}

/**
 * A string with its letters of ASCII in upper case, as `strtoupper()` gives it: every other letter stays as it is
 * (`été` gives `éTé`). The `toUpperCase()` of JavaScript changes the letters of Unicode too.
 */
export function phpStrtoupper(value: string): string {
    return value.replace(/[a-z]/g, (letter) => letter.toUpperCase());
}

/**
 * A string with each key of the pairs replaced by its value, as `strtr($string, $pairs)` does: at each place the
 * longest key that fits is taken, and what was written is not read again — `strtr('Hi all', ['Hi' => 'Hello',
 * 'Hello' => 'Hi'])` gives `Hello all`. An empty key is left out.
 */
export function phpStrtr(value: string, pairs: Record<string, string> | ReadonlyMap<string, string>): string {
    const entries = pairs instanceof Map ? [...pairs.entries()] : Object.entries(pairs as Record<string, string>);
    const keys = entries
        .filter(([key]) => key !== '')
        .sort(([left], [right]) => right.length - left.length);
    let written = '';
    let position = 0;

    while (position < value.length) {
        const found = keys.find(([key]) => value.startsWith(key, position)) ?? null;

        if (found === null) {
            written += value[position];
            position += 1;
        } else {
            written += found[1];
            position += found[0].length;
        }
    }

    return written;
}

/**
 * A string without what the `trim()` of PHP strips at its start and at its end. The `trim()` of JavaScript differs:
 * it strips every space of Unicode and the form feed, and leaves the null byte.
 */
export function phpTrim(value: string): string {
    return value.replace(TRIM_PATTERN, '');
}

/**
 * A string with its first letter in upper case when it is a letter of ASCII, as `ucfirst()` gives it: `élan` stays
 * `élan`.
 */
export function phpUcfirst(value: string): string {
    return `${phpStrtoupper(value.slice(0, 1))}${value.slice(1)}`;
}
