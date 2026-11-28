/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { PHP_SPACE } from '../src/php-pattern';
import { fixture } from './support/fixture-helper';

interface IMeasuredPattern {
    spaces: number[];
}

const LAST_CODE_POINT = 0x10ffff;

const FIRST_SURROGATE = 0xd800;

const LAST_SURROGATE = 0xdfff;

/**
 * The classes of a PHP pattern. `php-pattern.json` holds the code points `preg_match('/^\s$/u', …)` matches in
 * PHP 8.5, every code point of Unicode tried but the surrogates.
 */
describe('PHP_SPACE', () => {
    it('matches the code points the \\s of a PHP pattern matches, and no other', async () => {
        const measured = await fixture<IMeasuredPattern>('php-pattern.json');
        const pattern = new RegExp(`^${PHP_SPACE}$`, 'u');
        const matched: number[] = [];

        for (let codePoint = 0; codePoint <= LAST_CODE_POINT; codePoint += 1) {
            const isSurrogate = codePoint >= FIRST_SURROGATE && codePoint <= LAST_SURROGATE;

            if (isSurrogate === false && pattern.test(String.fromCodePoint(codePoint)) === true) {
                matched.push(codePoint);
            }
        }

        expect(measured.spaces.length).toBe(26);
        expect(matched).toEqual(measured.spaces);
    });

    it('differs from the \\s of JavaScript on three code points', () => {
        const pattern = new RegExp(`^${PHP_SPACE}$`, 'u');

        expect(pattern.test(String.fromCharCode(0x85))).toBe(true);
        expect(pattern.test(String.fromCharCode(0x180e))).toBe(true);
        expect(pattern.test(String.fromCharCode(0xfeff))).toBe(false);
        expect(/^\s$/u.test(String.fromCharCode(0x85))).toBe(false);
        expect(/^\s$/u.test(String.fromCharCode(0x180e))).toBe(false);
        expect(/^\s$/u.test(String.fromCharCode(0xfeff))).toBe(true);
    });
});
