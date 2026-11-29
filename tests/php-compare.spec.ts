/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { isPhpEqual } from '../src/php-compare';
import { fixture } from './support/fixture-helper';

interface IMeasuredEquality {
    values: unknown[];
    equal: string[];
}

/**
 * A value of the measure as it is compared here: an integer written `{"@int": "<digits>"}` is a `bigint`.
 */
function compared(value: unknown): unknown {
    const digits = typeof value === 'object' && value !== null ? (value as Record<string, unknown>)['@int'] : undefined;

    return typeof digits === 'string' ? BigInt(digits) : value;
}

/**
 * The `==` of PHP. `php-equal.json` holds what PHP 8.5 gave for every pair of a corpus of values: `values`, and for
 * each of them a row of `0` and `1`, one for each value of the corpus. The list of JavaScript is the list of PHP,
 * the object written `{ … }` its associative array, and its `stdClass` when it has no key.
 */
describe('equality', () => {
    let measured: IMeasuredEquality;

    beforeAll(async () => {
        measured = await fixture<IMeasuredEquality>('php-equal.json');
    });

    it('tells of every measured pair what the == of PHP tells', () => {
        const values = measured.values.map(compared);
        const gaps: Array<[string, string, boolean]> = [];

        values.forEach((left, row) => {
            values.forEach((right, column) => {
                const isEqual = measured.equal[row][column] === '1';

                if (isPhpEqual(left, right) !== isEqual) {
                    gaps.push([JSON.stringify(measured.values[row]), JSON.stringify(measured.values[column]), isEqual]);
                }
            });
        });

        expect(values.length).toBe(120);
        expect(gaps).toEqual([]);
    });

    it('compares a number and a string that holds one as numbers', () => {
        expect(isPhpEqual(1, '1')).toBe(true);
        expect(isPhpEqual(1, '1.0')).toBe(true);
        expect(isPhpEqual(1, ' 1 ')).toBe(true);
        expect(isPhpEqual(1000, '1e3')).toBe(true);
        expect(isPhpEqual(1, '1abc')).toBe(false);
        expect(isPhpEqual(0, 'a')).toBe(false);
        expect(isPhpEqual(0, '')).toBe(false);
    });

    it('compares two strings that hold a number as numbers, and the others as they are written', () => {
        expect(isPhpEqual('1', '01')).toBe(true);
        expect(isPhpEqual('10', '1e1')).toBe(true);
        expect(isPhpEqual('abc', 'ABC')).toBe(false);
        expect(isPhpEqual('9223372036854775808', '9223372036854775809')).toBe(false);
        expect(isPhpEqual('1e1000', '2e1000')).toBe(false);
    });

    it('compares null or a boolean with any other value as booleans, but null with a string', () => {
        expect(isPhpEqual(null, false)).toBe(true);
        expect(isPhpEqual(null, 0)).toBe(true);
        expect(isPhpEqual(null, [])).toBe(true);
        expect(isPhpEqual(null, '')).toBe(true);
        expect(isPhpEqual(null, '0')).toBe(false);
        expect(isPhpEqual(false, '0')).toBe(true);
        expect(isPhpEqual(true, 'false')).toBe(true);
    });

    it('compares two arrays by their keys and their values, whatever their order', () => {
        expect(isPhpEqual([1, 2], ['1', '2'])).toBe(true);
        expect(isPhpEqual([1, 2], [2, 1])).toBe(false);
        expect(isPhpEqual({ a: 1, b: 2 }, { b: '2', a: '1' })).toBe(true);
        expect(isPhpEqual([2, 1], { 1: 1, 0: 2 })).toBe(true);
        expect(isPhpEqual([1], 1)).toBe(false);
    });

    it('takes undefined as null, a bigint as an integer, and an object as equal to itself', () => {
        const date = new Date(0);

        expect(isPhpEqual(undefined, null)).toBe(true);
        expect(isPhpEqual(undefined, '')).toBe(true);
        expect(isPhpEqual(12n, '12')).toBe(true);
        expect(isPhpEqual(12n, 12)).toBe(true);
        expect(isPhpEqual(date, date)).toBe(true);
        expect(isPhpEqual(date, new Date(0))).toBe(false);
        expect(isPhpEqual(Number.NaN, Number.NaN)).toBe(false);
    });
});
