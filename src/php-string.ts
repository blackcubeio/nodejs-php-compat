/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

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
