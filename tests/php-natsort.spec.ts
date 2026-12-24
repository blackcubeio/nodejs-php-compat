/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { phpNatsort } from '../src/php-array';
import { fixture } from './support/fixture-helper';

interface IMeasuredNatsort {
    /** The version of PHP the measurement was taken on. */
    php: string;
    /** The strings every ordered pair is made of. */
    values: string[];
    /** A row per value, a character per value: `1` when `natsort()` puts the second before the first, `0` otherwise. */
    pairs: string[];
    /** A list, and what `natsort()` made of it. */
    lists: Array<[string[], string[]]>;
}

/**
 * `php-natsort.json` holds what PHP 8.5 gave for `natsort()`: on every ordered pair of 77 strings — empty, spaces, a
 * null byte, zeros in front, fractions, signs, case, bytes past ASCII, integers past the 64 bits, names of chunks —
 * and on 11 lists, one of 300 names of chunks out of order.
 */
describe('natsort() of PHP', () => {
    let measured: IMeasuredNatsort;

    beforeAll(async () => {
        measured = await fixture<IMeasuredNatsort>('php-natsort.json');
    });

    it('sorts every measured list as natsort() does', () => {
        expect(measured.lists.map(([list]) => list.length)).toEqual([0, 1, 13, 5, 31, 30, 9, 8, 300, 77, 77]);
        expect(measured.lists.map(([list]) => [list, phpNatsort(list)])).toEqual(measured.lists);
    });

    it('orders every measured pair as natsort() does', () => {
        const rows = measured.values.map((left) =>
            measured.values
                .map((right) => {
                    const [first, second] = phpNatsort([left, right]);

                    return first === left && second === right ? '0' : '1';
                })
                .join(''),
        );

        expect(measured.values.length).toBe(77);
        expect(measured.pairs.join('').length).toBe(5929);
        expect(rows).toEqual(measured.pairs);
    });

    it('puts a number after the smaller one whatever its length', () => {
        expect(phpNatsort(['f.part10', 'f.part2', 'f.part1'])).toEqual(['f.part1', 'f.part2', 'f.part10']);
        expect(phpNatsort(['10', '9', '1'])).toEqual(['1', '9', '10']);
    });

    it('reads a number that starts with a zero as a fraction', () => {
        expect(phpNatsort(['a1', 'a010', 'a01', 'a001'])).toEqual(['a001', 'a01', 'a010', 'a1']);
    });

    it('keeps the strings the order does not tell apart in the order they came in', () => {
        expect(phpNatsort(['f.part2', 'f.part 2'])).toEqual(['f.part2', 'f.part 2']);
        expect(phpNatsort(['f.part 2', 'f.part2'])).toEqual(['f.part 2', 'f.part2']);
    });

    it('gives a new list and leaves the one given as it is', () => {
        const chunks = ['f.part10', 'f.part9'];
        const sorted = phpNatsort(chunks);

        expect(sorted).toEqual(['f.part9', 'f.part10']);
        expect(chunks).toEqual(['f.part10', 'f.part9']);
    });
});
