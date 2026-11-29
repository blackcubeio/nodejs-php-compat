/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { isPlainObject } from './php-array';
import { INTEGER_MAX, INTEGER_MIN, isPhpInteger, isPhpNumeric, isPhpTruthy, phpNumber } from './php-number';

/**
 * The spaces PHP allows around a number in a string.
 */
const SPACES_AROUND = /^[ \t\n\r\v\f]+|[ \t\n\r\v\f]+$/g;

/**
 * A number written as an integer: a sign and digits.
 */
const WHOLE = /^[+-]?\d+$/;

/**
 * What writes a string in the bytes PHP holds it in.
 */
const ENCODER = new TextEncoder();

/**
 * A number as PHP holds it when it compares: an integer of 64 bits, or a float. `overflow` tells a string written
 * as an integer past the 64 bits, and on which side: PHP reads it as a float.
 */
interface IPhpComparable {
    integer: bigint | null;
    float: number;
    overflow: -1 | 0 | 1;
}

/**
 * A number, or the number a string holds from end to end; `null` for a string that holds none.
 */
function comparable(value: number | bigint | string): IPhpComparable | null {
    let result: IPhpComparable | null = null;

    if (typeof value === 'bigint') {
        result = { integer: value, float: Number(value), overflow: 0 };
    } else if (typeof value === 'number') {
        result = { integer: isPhpInteger(value) === true ? BigInt(value) : null, float: value, overflow: 0 };
    } else if (isPhpNumeric(value) === true) {
        const text = value.replace(SPACES_AROUND, '');
        const integer = WHOLE.test(text) === true ? BigInt(text) : null;

        if (integer === null) {
            result = { integer: null, float: Number(text), overflow: 0 };
        } else if (integer > INTEGER_MAX) {
            result = { integer: null, float: Number(text), overflow: 1 };
        } else if (integer < INTEGER_MIN) {
            result = { integer: null, float: Number(text), overflow: -1 };
        } else {
            result = { integer, float: Number(integer), overflow: 0 };
        }
    }

    return result;
}

/**
 * `-1`, `0` or `1` for two values JavaScript orders: two integers, two floats, two booleans.
 */
function order<TValue extends bigint | number | boolean>(left: TValue, right: TValue): number {
    let result = 1;

    if (left === right) {
        result = 0;
    } else if (left < right) {
        result = -1;
    }

    return result;
}

/**
 * The order of two numbers: two integers by all their digits, a float on either side as floats.
 */
function orderOfNumbers(left: IPhpComparable, right: IPhpComparable): number {
    return left.integer !== null && right.integer !== null ? order(left.integer, right.integer) : order(left.float, right.float);
}

/**
 * The order of two strings as they are written: byte after byte, the shorter first.
 */
function orderOfBytes(left: string, right: string): number {
    const leftBytes = ENCODER.encode(left);
    const rightBytes = ENCODER.encode(right);
    const position = leftBytes.findIndex((byte, index) => index >= rightBytes.length || byte !== rightBytes[index]);
    let result: number;

    if (position === -1) {
        result = order(leftBytes.length, rightBytes.length);
    } else if (position >= rightBytes.length) {
        result = 1;
    } else {
        result = order(leftBytes[position], rightBytes[position]);
    }

    return result;
}

/**
 * The order of two strings. Two strings that hold a number are ordered as numbers — `'9'` before `'10'` —, unless
 * both are integers past the 64 bits on the same side, or the same infinite: those are ordered as they are written.
 * An integer comes before an integer past the 64 bits, and after one before them.
 */
function orderOfTexts(left: string, right: string): number {
    const leftNumber = comparable(left);
    const rightNumber = comparable(right);
    let result: number;

    if (leftNumber === null || rightNumber === null) {
        result = orderOfBytes(left, right);
    } else if (leftNumber.overflow !== 0 && leftNumber.overflow === rightNumber.overflow && leftNumber.float === rightNumber.float) {
        result = orderOfBytes(left, right);
    } else if (leftNumber.integer !== null && rightNumber.overflow !== 0) {
        result = -rightNumber.overflow;
    } else if (rightNumber.integer !== null && leftNumber.overflow !== 0) {
        result = leftNumber.overflow;
    } else if (leftNumber.integer === null && rightNumber.integer === null && leftNumber.float === rightNumber.float && Number.isFinite(leftNumber.float) === false) {
        result = orderOfBytes(left, right);
    } else {
        result = orderOfNumbers(leftNumber, rightNumber);
    }

    return result;
}

/**
 * The order of a number and a string: as numbers when the string holds one, as the number is written otherwise.
 */
function orderWithText(value: number | bigint, text: string): number {
    const number = comparable(text);
    const written = typeof value === 'bigint' ? value.toString() : phpNumber(value);

    return number === null ? orderOfBytes(written, text) : orderOfNumbers(comparable(value) as IPhpComparable, number);
}

/**
 * Whether a value is the array of PHP: a list, or an object written `{ … }` that has keys. Without a key, such an
 * object stands for the `stdClass` of PHP.
 */
function isPhpArray(value: unknown): value is unknown[] | Record<string, unknown> {
    return Array.isArray(value) === true || (isPlainObject(value) === true && Object.keys(value as object).length > 0);
}

/**
 * The order of two arrays: the one with fewer values first; with as many, the first value that differs under the
 * same key tells. An array that lacks a key of the other is no smaller and no greater: it gives `1` both ways.
 */
function orderOfArrays(left: unknown[] | Record<string, unknown>, right: unknown[] | Record<string, unknown>): number {
    const leftItems = Object.entries(left);
    const rightItems = new Map(Object.entries(right));
    let result = order(leftItems.length, rightItems.size);

    if (result === 0) {
        const orders = leftItems.map(([key, value]) => (rightItems.has(key) === true ? phpCompare(value, rightItems.get(key)) : 1));

        result = orders.find((itemOrder) => itemOrder !== 0) ?? 0;
    }

    return result;
}

/**
 * The order of an object and a value: with a boolean it is `true`, with a number it is `1`; it equals itself, and
 * another object without a key when it has none; anything else it comes after.
 */
function orderOfObject(object: object, value: unknown): number {
    let result = 1;

    if (typeof value === 'boolean') {
        result = order(true, value);
    } else if (typeof value === 'number' || typeof value === 'bigint') {
        result = order(1, Number(value));
    } else if (object === value || (isPlainObject(object) === true && isPlainObject(value) === true && isPhpArray(value) === false)) {
        result = 0;
    }

    return result;
}

/**
 * The order of two values as the `<=>` of PHP 8 gives it — `-1` when the first comes before the second, `0` when
 * they are equal, `1` otherwise:
 *
 * - `null` and a string: `null` equals an empty string and comes before any other; `null` or a boolean and any
 *   other value are ordered as booleans, false first;
 * - numbers are ordered as numbers, and so is a number with a string that holds one from end to end, and two
 *   strings that both hold one: `'9'` comes before `'10'`, `1` equals `'1.0'`;
 * - a number and a string that holds none are ordered as texts, and so are two strings when one holds none: byte
 *   after byte;
 * - of two arrays, the one with fewer values comes first; an array comes after anything that is neither `null` nor
 *   a boolean;
 * - an object is `1` beside a number, and `true` beside a boolean.
 *
 * Two values PHP cannot order — two arrays without the same keys, two different objects — give `1` both ways.
 *
 * A list and an object written `{ … }` with keys are the array of PHP; without a key, such an object is its
 * `stdClass`. A `bigint` is an integer. `undefined` is taken as `null`.
 */
export function phpCompare(left: unknown, right: unknown): number {
    const first = left ?? null;
    const second = right ?? null;
    const isFirstNumber = typeof first === 'number' || typeof first === 'bigint';
    const isSecondNumber = typeof second === 'number' || typeof second === 'bigint';
    const isFirstObject = typeof first === 'object' && first !== null && isPhpArray(first) === false;
    const isSecondObject = typeof second === 'object' && second !== null && isPhpArray(second) === false;
    let result: number;

    if (isFirstObject === true) {
        result = orderOfObject(first as object, second);
    } else if (isSecondObject === true) {
        result = -orderOfObject(second as object, first);
    } else if (first === null && typeof second === 'string') {
        result = second === '' ? 0 : -1;
    } else if (second === null && typeof first === 'string') {
        result = first === '' ? 0 : 1;
    } else if (first === null || second === null || typeof first === 'boolean' || typeof second === 'boolean') {
        result = order(isPhpTruthy(first), isPhpTruthy(second));
    } else if (typeof first === 'string' && typeof second === 'string') {
        result = orderOfTexts(first, second);
    } else if (isFirstNumber === true && typeof second === 'string') {
        result = orderWithText(first as number | bigint, second);
    } else if (typeof first === 'string' && isSecondNumber === true) {
        result = -orderWithText(second as number | bigint, first);
    } else if (isFirstNumber === true && isSecondNumber === true) {
        result = orderOfNumbers(comparable(first as number | bigint) as IPhpComparable, comparable(second as number | bigint) as IPhpComparable);
    } else if (isPhpArray(first) === true && isPhpArray(second) === true) {
        result = orderOfArrays(first, second);
    } else {
        result = isPhpArray(first) === true ? 1 : -1;
    }

    // `-0` is `0`: the opposite of an order that is equal stays equal.
    return result === 0 ? 0 : result;
}

/**
 * Whether two values are equal as the `==` of PHP 8 tells: whether `phpCompare()` gives `0`.
 *
 * - `null` equals an empty string; `null` or a boolean and any other value are compared as booleans;
 * - numbers are compared as numbers, and so is a number with a string that holds one, and two strings that both
 *   hold one: `1 == '1.0'`, `'1' == '01'`, `'1e3' == '1000'`;
 * - a number and a string that holds none are compared as texts: `0 == 'a'` is false;
 * - two arrays are equal when they hold equal values under the same keys; an array equals nothing else;
 * - an object equals itself and the number `1`.
 */
export function isPhpEqual(left: unknown, right: unknown): boolean {
    return phpCompare(left, right) === 0;
}
