/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { isPhpIterable, isPlainObject, phpIterableValues } from '../src/php-array';
import { fixture } from './support/fixture-helper';

/**
 * What PHP iterates. `php-array.json` holds `[value, is_iterable($value), the values of a foreach]` measured with
 * PHP 8.5, every value written in JSON and decoded as a PHP array: the list and the plain object of JavaScript are
 * both its array.
 */
describe('the arrays of PHP', () => {
    let measured: Array<[unknown, boolean, unknown[] | null]>;

    beforeAll(async () => {
        measured = await fixture<Array<[unknown, boolean, unknown[] | null]>>('php-array.json');
    });

    it('tells what PHP iterates for every measured value', () => {
        const gaps = measured.filter(([value, isIterable]) => isPhpIterable(value) !== isIterable);

        expect(measured.length).toBe(20);
        expect(gaps).toEqual([]);
    });

    it('gives the values PHP iterates for every measured value', () => {
        const iterated = measured.filter(([, isIterable]) => isIterable === true);

        expect(iterated.length).toBe(11);
        for (const [value, , values] of iterated) {
            expect(phpIterableValues(value)).toEqual(values);
        }
    });

    it('iterates a Set and a generator, as PHP iterates a Traversable', () => {
        const numbers = function* (): Generator<number> {
            yield 1;
            yield 2;
        };

        expect(isPhpIterable(new Set([1, 2]))).toBe(true);
        expect(phpIterableValues(new Set([1, 2]))).toEqual([1, 2]);
        expect(isPhpIterable(numbers())).toBe(true);
        expect(phpIterableValues(numbers())).toEqual([1, 2]);
    });

    it('takes a string, bytes and an object of a class as values', () => {
        expect(isPhpIterable('abc')).toBe(false);
        expect(isPhpIterable(new Uint8Array([1, 2]))).toBe(false);
        expect(isPhpIterable(new Date())).toBe(false);
        expect(isPhpIterable(null)).toBe(false);
    });

    it('tells a plain object from a list and from an object of a class', () => {
        expect(isPlainObject({ a: 1 })).toBe(true);
        expect(isPlainObject({})).toBe(true);
        expect(isPlainObject(Object.create(null))).toBe(true);
        expect(isPlainObject([1])).toBe(false);
        expect(isPlainObject(new Date())).toBe(false);
        expect(isPlainObject(null)).toBe(false);
        expect(isPlainObject('abc')).toBe(false);
    });
});
