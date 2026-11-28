/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { JsonError } from '../src/php-js-toolkit.errors';
import { phpJsonEncode } from '../src/php-json';
import { fixture } from './support/fixture-helper';

interface IMeasuredJson {
    encoded: Array<[unknown, string]>;
    refused: Record<string, [boolean, string]>;
}

/**
 * The JSON as PHP writes it. `php-json.json` holds what PHP 8.5 gave: `[value, json_encode($value)]`, and for `NAN`,
 * `INF` and `-INF` what `json_encode()` returns with the message of `json_last_error_msg()`. The plain object of
 * JavaScript is the `stdClass` of PHP there.
 */
describe('phpJsonEncode', () => {
    let measured: IMeasuredJson;

    beforeAll(async () => {
        measured = await fixture<IMeasuredJson>('php-json.json');
    });

    it('writes every measured value as PHP does', () => {
        const gaps = measured.encoded
            .filter(([value, encoded]) => phpJsonEncode(value) !== encoded)
            .map(([value, encoded]) => [value, encoded, phpJsonEncode(value)]);

        expect(measured.encoded.length).toBe(108);
        expect(gaps).toEqual([]);
    });

    it('escapes the slash and everything past ASCII', () => {
        expect(phpJsonEncode('a/b')).toBe('"a\\/b"');
        expect(phpJsonEncode(String.fromCharCode(0xe9))).toBe('"\\u00e9"');
        expect(phpJsonEncode(String.fromCharCode(0xd83d, 0xde00))).toBe('"\\ud83d\\ude00"');
    });

    it('writes an integer with its digits and a float in the form of PHP', () => {
        expect(phpJsonEncode(12)).toBe('12');
        expect(phpJsonEncode(0.5)).toBe('0.5');
        expect(phpJsonEncode(1e25)).toBe('1.0e+25');
        expect(phpJsonEncode(1.5e-7)).toBe('1.5e-7');
    });

    it('writes a list as an array and a plain object as an object, empty ones too', () => {
        expect(phpJsonEncode([])).toBe('[]');
        expect(phpJsonEncode({})).toBe('{}');
        expect(phpJsonEncode({ a: [1, { b: null }], c: undefined })).toBe('{"a":[1,{"b":null}]}');
    });

    it.each([
        ['NAN', Number.NaN],
        ['INF', Number.POSITIVE_INFINITY],
        ['-INF', Number.NEGATIVE_INFINITY],
    ])('refuses %s with the message of PHP', (name, value) => {
        const [result, message] = measured.refused[name];

        expect(result).toBe(false);
        expect(() => phpJsonEncode(value)).toThrow(JsonError);
        expect(() => phpJsonEncode([value])).toThrow(message);
    });
});
