/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { phpString, phpStrtr } from '../src/php-string';
import { fixture } from './support/fixture-helper';

interface IMeasuredStrtr {
    /** A string, the pairs as `[key, value]` entries, and what `strtr()` made of them. */
    strtr: Array<[string, Array<[string, string]>, string]>;
    /** A value written in JSON, whether PHP holds it in a float, and what `(string)` made of it. */
    string: Array<[string, boolean, string]>;
}

/**
 * `php-strtr.json` holds what PHP 8.5 gave for `strtr($string, $pairs)` on 913 strings — written by hand, then drawn
 * from tokens with a fixed seed — and for `(string) $value` on 38 values.
 */
describe('strtr() and the cast to a string of PHP', () => {
    let measured: IMeasuredStrtr;

    beforeAll(async () => {
        measured = await fixture<IMeasuredStrtr>('php-strtr.json');
    });

    it('replaces the pairs as strtr() does, given as a record or as a map', () => {
        expect(measured.strtr.length).toBeGreaterThan(900);
        expect(measured.strtr.map(([value, entries]) => [value, entries, phpStrtr(value, new Map(entries))])).toEqual(measured.strtr);
        expect(measured.strtr.map(([value, entries]) => [value, entries, phpStrtr(value, Object.fromEntries(entries))])).toEqual(measured.strtr);
    });

    it('takes the longest key and does not read again what it wrote', () => {
        expect(phpStrtr('Hi all', { Hi: 'Hello', Hello: 'Hi' })).toBe('Hello all');
        expect(phpStrtr('{a} OR {b} and {a}', { '{a}': 'second', '{a} OR {b}': 'first' })).toBe('first and second');
        expect(phpStrtr('abc', {})).toBe('abc');
        expect(phpStrtr('abc', { '': 'x', b: 'y' })).toBe('ayc');
    });

    it('casts a value to a string as PHP does', () => {
        const written: Array<[string, boolean, string]> = [];
        const expected: Array<[string, boolean, string]> = [];

        expect(measured.string.length).toBe(38);
        for (const [json, isFloat, text] of measured.string) {
            const isWholeNumber = /^-?\d+$/.test(json);
            const value: unknown = isWholeNumber === true ? BigInt(json) : JSON.parse(json);

            // A float without a fraction is an integer for JavaScript: PHP writes `1.0E+25`, here all the digits.
            if (isFloat === false || Number.isInteger(value) === false) {
                written.push([json, isFloat, phpString(value)]);
                expected.push([json, isFloat, text]);
            }
        }

        expect(written.length).toBe(30);
        expect(written).toEqual(expected);
    });

    it('writes a whole number given as a number with all its digits', () => {
        expect(phpString(42)).toBe('42');
        expect(phpString(1e15)).toBe('1000000000000000');
        expect(phpString(undefined)).toBe('');
    });
});
