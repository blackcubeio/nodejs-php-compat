/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { phpFloat } from './php-float';

/**
 * The first value past the integers of PHP: 2^63.
 */
const INTEGER_LIMIT = 2 ** 63;

/**
 * The largest and the smallest integer of PHP.
 */
export const INTEGER_MAX = 2n ** 63n - 1n;

export const INTEGER_MIN = -(2n ** 63n);

/**
 * The number a string starts with, as PHP reads it when it casts the string to an integer: `12abc`, ` 12`, `1e3abc`.
 * Its sign, its digits and its exponent.
 */
const LEADING_NUMBER = /^[ \t\n\r\v\f]*([+-]?)(\d+(?:\.\d*)?|\.\d+)([eE][+-]?\d+)?/;

/**
 * The integer a string starts with, as `(int) $string` gives it: its digits when it is written as an integer of
 * 64 bits; otherwise the float it is read as, without its fraction, the largest or the smallest integer past the
 * 64 bits; `0` when it starts with no number, or with a number no float can hold (`1e999`).
 */
function leadingInteger(value: string): bigint {
    const leading = LEADING_NUMBER.exec(value);
    let integer = 0n;

    if (leading !== null) {
        const [, sign, digits, exponent] = leading;
        const isWhole = digits.includes('.') === false && exponent === undefined;
        const whole = isWhole === true ? BigInt(`${sign}${digits}`) : null;

        if (whole !== null && whole >= INTEGER_MIN && whole <= INTEGER_MAX) {
            integer = whole;
        } else {
            const float = Number(`${sign}${digits}${exponent ?? ''}`);

            if (Number.isFinite(float) === false) {
                integer = 0n;
            } else if (float >= INTEGER_LIMIT) {
                integer = INTEGER_MAX;
            } else if (float < -INTEGER_LIMIT) {
                integer = INTEGER_MIN;
            } else {
                integer = BigInt(Math.trunc(float));
            }
        }
    }

    return integer;
}

/**
 * Whether PHP would hold this number in an integer: a whole number within its 64 bits. PHP tells an integer from a
 * float, JavaScript has one type for both: a whole number is taken as an integer.
 */
export function isPhpInteger(value: number): boolean {
    return Number.isInteger(value) === true && value >= -INTEGER_LIMIT && value < INTEGER_LIMIT;
}

/**
 * A number written as PHP writes it when it casts it to a string: all the digits of an integer, 14 significant
 * digits of a float.
 */
export function phpNumber(value: number): string {
    return isPhpInteger(value) === true ? BigInt(value).toString() : phpFloat(value);
}

/**
 * A value cast to an integer and written, as `(string) (int) $value` does: a float loses its fraction and, past the
 * 64 bits, wraps around them; a string gives the number it starts with; a boolean gives `0` or `1`; a list gives `0`
 * when it is empty and `1` otherwise; an object gives `1`; anything else gives `0`.
 */
export function phpInteger(value: unknown): string {
    let integer = 0n;

    if (typeof value === 'bigint') {
        integer = value;
    } else if (typeof value === 'number' && Number.isFinite(value) === true) {
        integer = BigInt.asIntN(64, BigInt(Math.trunc(value)));
    } else if (typeof value === 'boolean') {
        integer = value === true ? 1n : 0n;
    } else if (typeof value === 'string') {
        integer = leadingInteger(value);
    } else if (Array.isArray(value) === true) {
        integer = (value as unknown[]).length === 0 ? 0n : 1n;
    } else if (typeof value === 'object' && value !== null) {
        integer = 1n;
    }

    return integer.toString();
}

/**
 * A string that is a number from end to end, as `is_numeric()` takes it: spaces around, a sign, digits with or
 * without a fraction, an exponent.
 */
const NUMERIC = /^[ \t\n\r\v\f]*[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?[ \t\n\r\v\f]*$/;

/**
 * Whether a value is a number or a string that holds one from end to end, as `is_numeric()` tells: `'12'`, `' 1.5'`,
 * `'1e3'` are, `'12abc'` and `''` are not.
 */
export function isPhpNumeric(value: unknown): boolean {
    return typeof value === 'number' || typeof value === 'bigint' || (typeof value === 'string' && NUMERIC.test(value) === true);
}

/**
 * A value cast to a float, as `(float) $value` and `floatval()` do: a string gives the number it starts with, `0`
 * when it starts with none, the infinite when no float holds it (`1e999`); a boolean gives `0` or `1`; a list gives
 * `0` when it is empty and `1` otherwise; an object gives `1`; anything else gives `0`.
 */
export function phpFloatval(value: unknown): number {
    let float = 0;

    if (typeof value === 'number') {
        float = value;
    } else if (typeof value === 'bigint') {
        float = Number(value);
    } else if (typeof value === 'boolean') {
        float = value === true ? 1 : 0;
    } else if (typeof value === 'string') {
        const leading = LEADING_NUMBER.exec(value);

        float = leading === null ? 0 : Number(`${leading[1]}${leading[2]}${leading[3] ?? ''}`);
    } else if (Array.isArray(value) === true) {
        float = (value as unknown[]).length === 0 ? 0 : 1;
    } else if (typeof value === 'object' && value !== null) {
        float = 1;
    }

    return float;
}

/**
 * Whether PHP takes a value as true: everything but `false`, `0`, an empty string, `'0'`, `null` and an empty list.
 */
export function isPhpTruthy(value: unknown): boolean {
    const isFalsy = value === false
        || value === 0
        || value === 0n
        || value === ''
        || value === '0'
        || value === null
        || value === undefined
        || (Array.isArray(value) === true && (value as unknown[]).length === 0);

    return isFalsy === false;
}
