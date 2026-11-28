/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ArithmeticError, DivisionByZeroError } from './php-js-toolkit.errors';

/**
 * The largest and the smallest integer of PHP.
 */
const INTEGER_MAX = 2n ** 63n - 1n;

const INTEGER_MIN = -(2n ** 63n);

/**
 * Whether PHP holds a whole number in an integer: within its 64 bits.
 */
function isWithinIntegers(value: bigint): boolean {
    return value >= INTEGER_MIN && value <= INTEGER_MAX;
}

/**
 * `$left + $right`. A `bigint` stands for an integer of PHP, a `number` for a float: two integers give an integer,
 * and a float when the sum is past the 64 bits; a float on either side gives a float.
 */
export function phpAdd(left: bigint | number, right: bigint | number): bigint | number {
    let sum: bigint | number = Number(left) + Number(right);

    if (typeof left === 'bigint' && typeof right === 'bigint' && isWithinIntegers(left + right) === true) {
        sum = left + right;
    }

    return sum;
}

/**
 * `$left / $right`. Two integers give an integer when the division is exact, a float otherwise; a float on either
 * side gives a float.
 *
 * @throws DivisionByZeroError when the divisor is zero, integer or float
 */
export function phpDivide(left: bigint | number, right: bigint | number): bigint | number {
    if (Number(right) === 0) {
        throw new DivisionByZeroError('Division by zero');
    }

    let quotient: bigint | number = Number(left) / Number(right);

    if (typeof left === 'bigint' && typeof right === 'bigint' && left % right === 0n && isWithinIntegers(left / right) === true) {
        quotient = left / right;
    }

    return quotient;
}

/**
 * `intdiv($left, $right)`: the division of two integers, without its remainder.
 *
 * @throws DivisionByZeroError when the divisor is zero
 * @throws ArithmeticError when the smallest integer is divided by `-1`
 */
export function phpIntdiv(left: bigint, right: bigint): bigint {
    if (right === 0n) {
        throw new DivisionByZeroError('Division by zero');
    }
    if (left === INTEGER_MIN && right === -1n) {
        throw new ArithmeticError('Division of PHP_INT_MIN by -1 is not an integer');
    }

    return left / right;
}

/**
 * `$left % $right`: the remainder of the division of two integers, with the sign of the dividend.
 *
 * @throws DivisionByZeroError when the divisor is zero
 */
export function phpModulo(left: bigint, right: bigint): bigint {
    if (right === 0n) {
        throw new DivisionByZeroError('Modulo by zero');
    }

    return left % right;
}

/**
 * `$left * $right`. Two integers give an integer, and a float when the product is past the 64 bits; a float on either
 * side gives a float.
 */
export function phpMultiply(left: bigint | number, right: bigint | number): bigint | number {
    let product: bigint | number = Number(left) * Number(right);

    if (typeof left === 'bigint' && typeof right === 'bigint' && isWithinIntegers(left * right) === true) {
        product = left * right;
    }

    return product;
}

/**
 * `$left - $right`. Two integers give an integer, and a float when the difference is past the 64 bits; a float on
 * either side gives a float.
 */
export function phpSubtract(left: bigint | number, right: bigint | number): bigint | number {
    let difference: bigint | number = Number(left) - Number(right);

    if (typeof left === 'bigint' && typeof right === 'bigint' && isWithinIntegers(left - right) === true) {
        difference = left - right;
    }

    return difference;
}
