/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import {
    phpAdd,
    phpDivide,
    phpIntdiv,
    phpModulo,
    phpMultiply,
    phpSubtract,
} from '../src/php-arithmetic';
import { ArithmeticError, DivisionByZeroError } from '../src/php-js-toolkit.errors';
import { fixture } from './support/fixture-helper';

interface IMeasuredArithmetic {
    values: string[];
    integerCount: number;
    add: string[][];
    subtract: string[][];
    multiply: string[][];
    divide: string[][];
    intdiv: string[][];
    modulo: string[][];
}

type IOperation = (left: bigint | number, right: bigint | number) => bigint | number;

/**
 * The value PHP wrote: `i:<digits>` is an integer, `f:<8 bytes in hexadecimal>` a float.
 */
function value(written: string): bigint | number {
    const content = written.slice(2);

    return written.startsWith('i:') === true ? BigInt(content) : Buffer.from(content, 'hex').readDoubleBE(0);
}

/**
 * What an operation gives here, written as the PHP wrote its own: an integer, a float, or the error and its message.
 */
function result(operation: IOperation, left: bigint | number, right: bigint | number): string {
    let written: string;

    try {
        const computed = operation(left, right);

        if (typeof computed === 'bigint') {
            written = `i:${computed}`;
        } else {
            const bytes = Buffer.alloc(8);

            bytes.writeDoubleBE(computed, 0);
            written = `f:${bytes.toString('hex')}`;
        }
    } catch (error: unknown) {
        written = error instanceof Error ? `e:${error.name}:${error.message}` : 'e:unknown';
    }

    return written;
}

/**
 * Whether two written results are the same: the same text, or two floats that are both NaN.
 */
function isSame(measured: string, computed: string): boolean {
    const areBothNan = measured.startsWith('f:') === true
        && computed.startsWith('f:') === true
        && Number.isNaN(value(measured) as number) === true
        && Number.isNaN(value(computed) as number) === true;

    return measured === computed || areBothNan === true;
}

/**
 * The pairs of the corpus an operation does not compute as the PHP did.
 */
function gaps(operation: IOperation, values: Array<bigint | number>, rows: string[][]): string[][] {
    const found: string[][] = [];

    rows.forEach((row, leftIndex) => {
        row.forEach((measured, rightIndex) => {
            const computed = result(operation, values[leftIndex], values[rightIndex]);

            if (isSame(measured, computed) === false) {
                found.push([String(values[leftIndex]), String(values[rightIndex]), measured, computed]);
            }
        });
    });

    return found;
}

/**
 * The arithmetic of PHP on its integers and its floats. `php-arithmetic.json` holds what PHP 8.5 gave for every pair
 * of 39 values — 25 integers with the bounds of the 64 bits, 14 floats — and each operation: a row for each left
 * value, a result for each right value.
 */
describe('arithmetic of PHP', () => {
    let measured: IMeasuredArithmetic;
    let values: Array<bigint | number>;
    let integers: Array<bigint | number>;

    beforeAll(async () => {
        measured = await fixture<IMeasuredArithmetic>('php-arithmetic.json');
        values = measured.values.map((written) => value(written));
        integers = values.slice(0, measured.integerCount);
    });

    it('holds the measured corpus', () => {
        expect(values.length).toBe(39);
        expect(integers.length).toBe(25);
        expect(integers.every((integer) => typeof integer === 'bigint')).toBe(true);
        expect(measured.add.flat().length).toBe(1521);
        expect(measured.intdiv.flat().length).toBe(625);
    });

    it('adds every measured pair as PHP does', () => {
        expect(gaps(phpAdd, values, measured.add)).toEqual([]);
    });

    it('subtracts every measured pair as PHP does', () => {
        expect(gaps(phpSubtract, values, measured.subtract)).toEqual([]);
    });

    it('multiplies every measured pair as PHP does', () => {
        expect(gaps(phpMultiply, values, measured.multiply)).toEqual([]);
    });

    it('divides every measured pair as PHP does', () => {
        expect(gaps(phpDivide, values, measured.divide)).toEqual([]);
    });

    it('divides every measured pair of integers without remainder as PHP does', () => {
        expect(gaps(phpIntdiv as IOperation, integers, measured.intdiv)).toEqual([]);
    });

    it('gives the remainder of every measured pair of integers as PHP does', () => {
        expect(gaps(phpModulo as IOperation, integers, measured.modulo)).toEqual([]);
    });

    it('gives a float past the 64 bits', () => {
        expect(phpAdd(9223372036854775807n, 1n)).toBe(9223372036854775808);
        expect(phpMultiply(3037000500n, 3037000500n)).toBe(3037000500 * 3037000500);
        expect(phpMultiply(3037000499n, 3037000499n)).toBe(9223372030926249001n);
        expect(phpSubtract(-9223372036854775808n, 1n)).toBe(-9223372036854775808);
    });

    it('gives an integer for an exact division and a float otherwise', () => {
        expect(phpDivide(6n, 3n)).toBe(2n);
        expect(phpDivide(1n, 3n)).toBe(1 / 3);
        expect(phpDivide(6, 3n)).toBe(2);
        expect(phpDivide(-9223372036854775808n, -1n)).toBe(9223372036854775808);
    });

    it('refuses a division by zero with the errors of PHP', () => {
        expect(() => phpDivide(1n, 0n)).toThrow(new DivisionByZeroError('Division by zero'));
        expect(() => phpDivide(1.5, -0)).toThrow(DivisionByZeroError);
        expect(() => phpIntdiv(1n, 0n)).toThrow(new DivisionByZeroError('Division by zero'));
        expect(() => phpModulo(1n, 0n)).toThrow(new DivisionByZeroError('Modulo by zero'));
        expect(() => phpIntdiv(-9223372036854775808n, -1n)).toThrow(new ArithmeticError('Division of PHP_INT_MIN by -1 is not an integer'));
        expect(new DivisionByZeroError('Division by zero')).toBeInstanceOf(ArithmeticError);
    });
});
