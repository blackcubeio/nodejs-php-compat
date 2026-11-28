/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { phpFloatval } from '../src/php-number';
import { fixture } from './support/fixture-helper';

interface IMeasuredFloats {
    floats: Array<[unknown, string]>;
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
 * The cast to a float as PHP gives it. `php-floatval.json` holds what PHP 8.5 gave for `(float) $value` on the values
 * the toolkit casts to an integer: `[value, the float written with all its digits]`.
 */
describe('cast to a float', () => {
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
});
