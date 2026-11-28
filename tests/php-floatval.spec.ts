/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { isPhpNumeric, phpFloatval } from '../src/php-number';
import { fixture } from './support/fixture-helper';

interface IMeasuredFloats {
    floats: Array<[unknown, string]>;
    numerics: Array<[unknown, boolean]>;
}

const NAMED: Record<string, number> = {
    'INF': Number.POSITIVE_INFINITY,
    '-INF': Number.NEGATIVE_INFINITY,
    'NAN': Number.NaN,
};

/**
 * The float PHP wrote: all its digits, or the name of what JSON does not hold.
 */
function written(float: string): number {
    return NAMED[float] ?? Number(float);
}

/**
 * The cast to a float and what is numeric, as PHP gives them. `php-floatval.json` holds what PHP 8.5 gave for the
 * values the toolkit casts to an integer: `[value, (float) $value written with all its digits]` and
 * `[value, is_numeric($value)]`.
 */
describe('cast to a float, numeric values', () => {
    let measured: IMeasuredFloats;

    beforeAll(async () => {
        measured = await fixture<IMeasuredFloats>('php-floatval.json');
    });

    it('casts every measured value to a float as PHP does', () => {
        const gaps = measured.floats
            .filter(([value, float]) => Object.is(phpFloatval(value), written(float)) === false)
            .map(([value, float]) => [value, float, phpFloatval(value)]);

        expect(measured.floats.length).toBe(138);
        expect(gaps).toEqual([]);
    });

    it('tells every measured value numeric or not as PHP does', () => {
        const gaps = measured.numerics.filter(([value, isNumeric]) => isPhpNumeric(value) !== isNumeric);

        expect(measured.numerics.length).toBe(138);
        expect(gaps).toEqual([]);
    });

    it('reads the number a string starts with', () => {
        expect(phpFloatval('12abc')).toBe(12);
        expect(phpFloatval(' 1.5')).toBe(1.5);
        expect(phpFloatval('1e3abc')).toBe(1000);
        expect(phpFloatval('abc')).toBe(0);
        expect(phpFloatval('1e999')).toBe(Number.POSITIVE_INFINITY);
    });

    it('casts a boolean, a list and an object as PHP does', () => {
        expect(phpFloatval(true)).toBe(1);
        expect(phpFloatval(null)).toBe(0);
        expect(phpFloatval([])).toBe(0);
        expect(phpFloatval([0])).toBe(1);
        expect(phpFloatval({})).toBe(1);
    });

    it('takes as numeric a string that is a number from end to end', () => {
        expect(isPhpNumeric('12')).toBe(true);
        expect(isPhpNumeric(' 1.5 ')).toBe(true);
        expect(isPhpNumeric('1e3')).toBe(true);
        expect(isPhpNumeric('12abc')).toBe(false);
        expect(isPhpNumeric('')).toBe(false);
        expect(isPhpNumeric(null)).toBe(false);
    });
});
