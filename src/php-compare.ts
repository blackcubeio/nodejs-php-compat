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
 * Whether two numbers are equal: two integers by all their digits, a float on either side as floats.
 */
function isSameNumber(left: IPhpComparable, right: IPhpComparable): boolean {
    return left.integer !== null && right.integer !== null ? left.integer === right.integer : left.float === right.float;
}

/**
 * Whether two strings are equal. Two strings that hold a number are compared as numbers — `'1'` equals `'01'` and
 * `'1e0'` —, unless both are integers past the 64 bits on the same side, or the same infinite: those are compared
 * as they are written. An integer never equals an integer past the 64 bits.
 */
function isSameText(left: string, right: string): boolean {
    const leftNumber = comparable(left);
    const rightNumber = comparable(right);
    let isEqual = left === right;

    if (leftNumber !== null && rightNumber !== null) {
        const isSameOverflow = leftNumber.overflow !== 0 && leftNumber.overflow === rightNumber.overflow;
        const isSameInfinite = leftNumber.float === rightNumber.float && Number.isFinite(leftNumber.float) === false;
        const isInteger = leftNumber.integer !== null || rightNumber.integer !== null;
        const isOverflow = leftNumber.overflow !== 0 || rightNumber.overflow !== 0;

        if (isSameOverflow === false && isSameInfinite === false) {
            isEqual = (isInteger === false || isOverflow === false) && isSameNumber(leftNumber, rightNumber);
        }
    }

    return isEqual;
}

/**
 * Whether a number equals a string: as numbers when the string holds one, as the number is written otherwise.
 */
function isSameAsText(value: number | bigint, text: string): boolean {
    const number = comparable(text);
    const written = typeof value === 'bigint' ? value.toString() : phpNumber(value);

    return number === null ? written === text : isSameNumber(comparable(value) as IPhpComparable, number);
}

/**
 * Whether a value is the array of PHP: a list, or an object written `{ … }` that has keys. Without a key, such an
 * object stands for the `stdClass` of PHP.
 */
function isPhpArray(value: unknown): value is unknown[] | Record<string, unknown> {
    return Array.isArray(value) === true || (isPlainObject(value) === true && Object.keys(value as object).length > 0);
}

/**
 * Whether two arrays hold the same values under the same keys, whatever their order.
 */
function isSameArray(left: unknown[] | Record<string, unknown>, right: unknown[] | Record<string, unknown>): boolean {
    const leftItems = Object.entries(left);
    const rightItems = new Map(Object.entries(right));

    return leftItems.length === rightItems.size
        && leftItems.every(([key, value]) => rightItems.has(key) === true && isPhpEqual(value, rightItems.get(key)) === true);
}

/**
 * Whether an object equals a value that is neither `null`, nor a boolean, nor an array: itself, another object
 * without a key when it has none, and the number `1`.
 */
function isSameAsObject(object: object, value: unknown): boolean {
    let isEqual = object === value;

    if (isEqual === false && typeof value === 'object' && value !== null) {
        isEqual = isPlainObject(object) === true && isPlainObject(value) === true;
    } else if (typeof value === 'number' || typeof value === 'bigint') {
        isEqual = Number(value) === 1;
    }

    return isEqual;
}

/**
 * Whether two values are equal as the `==` of PHP 8 tells:
 *
 * - `null` equals an empty string; `null` or a boolean and any other value are compared as booleans;
 * - numbers are compared as numbers, and so is a number with a string that holds one, and two strings that both
 *   hold one: `1 == '1.0'`, `'1' == '01'`, `'1e3' == '1000'`;
 * - a number and a string that holds none are compared as texts: `0 == 'a'` is false;
 * - two arrays are equal when they hold equal values under the same keys; an array equals nothing else;
 * - an object equals itself and the number `1`.
 *
 * A list and an object written `{ … }` with keys are the array of PHP; without a key, such an object is its
 * `stdClass`. A `bigint` is an integer. `undefined` is taken as `null`.
 */
export function isPhpEqual(left: unknown, right: unknown): boolean {
    const first = left ?? null;
    const second = right ?? null;
    const isFirstNumber = typeof first === 'number' || typeof first === 'bigint';
    const isSecondNumber = typeof second === 'number' || typeof second === 'bigint';
    let isEqual: boolean;

    if (first === null && typeof second === 'string') {
        isEqual = second === '';
    } else if (second === null && typeof first === 'string') {
        isEqual = first === '';
    } else if (first === null || second === null || typeof first === 'boolean' || typeof second === 'boolean') {
        isEqual = isPhpTruthy(first) === isPhpTruthy(second);
    } else if (typeof first === 'string' && typeof second === 'string') {
        isEqual = isSameText(first, second);
    } else if (isFirstNumber === true && typeof second === 'string') {
        isEqual = isSameAsText(first as number | bigint, second);
    } else if (typeof first === 'string' && isSecondNumber === true) {
        isEqual = isSameAsText(second as number | bigint, first);
    } else if (isFirstNumber === true && isSecondNumber === true) {
        isEqual = isSameNumber(comparable(first as number | bigint) as IPhpComparable, comparable(second as number | bigint) as IPhpComparable);
    } else if (isPhpArray(first) === true && isPhpArray(second) === true) {
        isEqual = isSameArray(first, second);
    } else if (isPhpArray(first) === true || isPhpArray(second) === true) {
        isEqual = false;
    } else if (typeof first === 'object') {
        isEqual = isSameAsObject(first, second);
    } else {
        isEqual = isSameAsObject(second as object, first);
    }

    return isEqual;
}
