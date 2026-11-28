/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { isPhpInteger, isPhpTruthy, phpInteger, phpNumber } from '../src/php-number';
import { fixture } from './support/fixture-helper';

interface IMeasuredNumbers {
    written: Array<[number, boolean, string]>;
    integers: Array<[unknown, string]>;
    truths: Array<[unknown, boolean]>;
}

/**
 * The numbers, the cast to an integer and the truth of a value as PHP gives them. `php-number.json` holds what
 * PHP 8.5 gave: `[value, is_int($value), (string) $value]`, `[value, (string) (int) $value]` and
 * `[value, (bool) $value]`. The plain object of JavaScript is the `stdClass` of PHP there.
 */
describe('numbers, integers and truth', () => {
    let measured: IMeasuredNumbers;

    beforeAll(async () => {
        measured = await fixture<IMeasuredNumbers>('php-number.json');
    });

    it('tells an integer from a float as PHP holds them', () => {
        const gaps = measured.written.filter(([value, isInteger]) => isPhpInteger(value) !== isInteger);

        expect(measured.written.length).toBe(59);
        expect(gaps).toEqual([]);
    });

    it('writes every measured number as PHP does', () => {
        const gaps = measured.written.filter(([value, , written]) => phpNumber(value) !== written);

        expect(gaps).toEqual([]);
    });

    it('casts every measured value to an integer as PHP does', () => {
        const gaps = measured.integers
            .filter(([value, written]) => phpInteger(value) !== written)
            .map(([value, written]) => [value, written, phpInteger(value)]);

        expect(measured.integers.length).toBe(138);
        expect(gaps).toEqual([]);
    });

    it('takes every measured value as true or false as PHP does', () => {
        const gaps = measured.truths.filter(([value, truth]) => isPhpTruthy(value) !== truth);

        expect(measured.truths.length).toBe(25);
        expect(gaps).toEqual([]);
    });

    it('writes an integer with all its digits and a float with 14 of them', () => {
        expect(phpNumber(12)).toBe('12');
        expect(phpNumber(1e18)).toBe('1000000000000000000');
        expect(phpNumber(9.3e18)).toBe('9.3E+18');
        expect(phpNumber(1 / 3)).toBe('0.33333333333333');
    });

    it('reads the number a string starts with', () => {
        expect(phpInteger('12abc')).toBe('12');
        expect(phpInteger(' 12')).toBe('12');
        expect(phpInteger('1e3abc')).toBe('1000');
        expect(phpInteger('abc')).toBe('0');
    });

    it('keeps the integer of a string within the 64 bits and wraps a float around them', () => {
        expect(phpInteger('9223372036854775808')).toBe('9223372036854775807');
        expect(phpInteger('-1e30')).toBe('-9223372036854775808');
        expect(phpInteger(9.3e18)).toBe('-9146744073709551616');
        expect(phpInteger(1e25)).toBe('1590897979265384448');
    });

    it('casts NaN and the infinite to zero, and takes NaN as true', () => {
        expect(phpInteger(Number.NaN)).toBe('0');
        expect(phpInteger(Number.POSITIVE_INFINITY)).toBe('0');
        expect(isPhpTruthy(Number.NaN)).toBe(true);
        expect(isPhpTruthy(-0)).toBe(false);
    });
});
