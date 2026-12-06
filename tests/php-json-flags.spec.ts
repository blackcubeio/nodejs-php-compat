/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type IPhpJsonOptions, phpJsonEncode } from '../src/php-json';
import { fixture } from './support/fixture-helper';

interface IMeasuredJsonFlags {
    version: string;
    encoded: Array<[string, string, string, string]>;
}

/**
 * The JSON as PHP writes it with `JSON_UNESCAPED_SLASHES` and `JSON_UNESCAPED_UNICODE`. `php-json-flags.json` holds
 * what PHP 8.5 gave for each value: `json_encode()` with no option, with the first, with the second, with both. The
 * value is read back from the first.
 */
describe('phpJsonEncode with the options of json_encode()', () => {
    let measured: IMeasuredJsonFlags;

    beforeAll(async () => {
        measured = await fixture<IMeasuredJsonFlags>('php-json-flags.json');
    });

    it.each<[string, number, IPhpJsonOptions]>([
        ['no option', 0, {}],
        ['JSON_UNESCAPED_SLASHES', 1, { unescapedSlashes: true }],
        ['JSON_UNESCAPED_UNICODE', 2, { unescapedUnicode: true }],
        ['both', 3, { unescapedSlashes: true, unescapedUnicode: true }],
    ])('writes every measured value as PHP does with %s', (_name, column, options) => {
        const gaps = measured.encoded
            .map((row) => [row[0], row[column], phpJsonEncode(JSON.parse(row[0]) as unknown, options)])
            .filter(([, expected, encoded]) => encoded !== expected);

        expect(measured.encoded.length).toBe(37);
        expect(gaps).toEqual([]);
    });

    it('keeps the two line separators escaped with JSON_UNESCAPED_UNICODE', () => {
        expect(phpJsonEncode(`a${String.fromCharCode(0x2028)}b`, { unescapedUnicode: true })).toBe('"a\\u2028b"');
        expect(phpJsonEncode(`a${String.fromCharCode(0x2029)}b`, { unescapedUnicode: true })).toBe('"a\\u2029b"');
        expect(phpJsonEncode(String.fromCharCode(0xe9), { unescapedUnicode: true })).toBe(`"${String.fromCharCode(0xe9)}"`);
    });
});
