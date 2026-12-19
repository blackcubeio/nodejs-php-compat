/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { PHP_ASCII_SPACE } from '../src/php-pattern';
import { phpTrim } from '../src/php-string';
import { fixture } from './support/fixture-helper';

interface IMeasuredString {
    asciiSpaces: number[];
    trimmed: number[];
    unicode: Array<[number, boolean, boolean]>;
}

const LAST_BYTE = 255;

/**
 * The spaces of PHP on a string. `php-string.json` holds what PHP 8.5 gave for the 256 bytes: the ones
 * `preg_match('/^\s$/', …)` matches without the `u` modifier, the ones `trim()` strips; and for six spaces of
 * Unicode, whether they are matched and stripped — never.
 */
describe('the spaces of PHP', () => {
    let measured: IMeasuredString;

    beforeAll(async () => {
        measured = await fixture<IMeasuredString>('php-string.json');
    });

    it('matches the bytes the \\s of a PHP pattern without u matches, and no other', () => {
        const pattern = new RegExp(`^${PHP_ASCII_SPACE}$`);
        const matched: number[] = [];

        for (let byte = 0; byte <= LAST_BYTE; byte += 1) {
            if (pattern.test(String.fromCharCode(byte)) === true) {
                matched.push(byte);
            }
        }

        expect(matched).toEqual(measured.asciiSpaces);
    });

    it('strips the bytes the trim() of PHP strips, and no other', () => {
        const trimmed: number[] = [];

        for (let byte = 0; byte <= LAST_BYTE; byte += 1) {
            const character = String.fromCharCode(byte);

            if (phpTrim(`${character}x${character}`) === 'x') {
                trimmed.push(byte);
            }
        }

        expect(trimmed).toEqual(measured.trimmed);
    });

    it('leaves the spaces of Unicode, as PHP does on its bytes', () => {
        const pattern = new RegExp(`^${PHP_ASCII_SPACE}+$`);

        expect(measured.unicode.length).toBe(6);
        for (const [codePoint, isMatched, isTrimmed] of measured.unicode) {
            const character = String.fromCodePoint(codePoint);

            expect(pattern.test(character)).toBe(isMatched);
            expect(phpTrim(`${character}x${character}`) === 'x').toBe(isTrimmed);
        }
    });

    it('strips both ends and keeps the inside', () => {
        expect(phpTrim(' \t a b \n')).toBe('a b');
        expect(phpTrim('\fa\f')).toBe('\fa\f');
        expect(phpTrim('')).toBe('');
        expect(phpTrim(' \n ')).toBe('');
    });
});
