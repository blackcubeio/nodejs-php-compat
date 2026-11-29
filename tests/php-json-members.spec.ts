/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { JsonError } from '../src/php-js-toolkit.errors';
import { phpJsonMembers } from '../src/php-json';
import { fixture } from './support/fixture-helper';

interface IMeasuredDocument {
    json: string;
    error: string;
    members: Array<[key: string, encoded: string | false]> | null;
    recoded: string | false | null;
}

/**
 * A value with its integers past 2^53 in numbers, to compare it with what `JSON.parse()` reads.
 */
function inNumbers(value: unknown): unknown {
    let converted = value;

    if (typeof value === 'bigint') {
        converted = Number(value);
    } else if (Array.isArray(value) === true) {
        converted = (value as unknown[]).map((item) => inNumbers(item));
    } else if (typeof value === 'object' && value !== null) {
        converted = Object.fromEntries(Object.entries(value).map(([key, item]) => [key, inNumbers(item)]));
    }

    return converted;
}

/**
 * The members of a JSON document as PHP reads them and writes them back. `php-json-members.json` holds what PHP 8.5
 * gave for each document: `json_decode($json, true)`, then for each member its key and `json_encode($value)`.
 */
describe('phpJsonMembers', () => {
    let measured: IMeasuredDocument[];

    beforeAll(async () => {
        measured = await fixture<IMeasuredDocument[]>('php-json-members.json');
    });

    it('reads and writes back every measured document as PHP does', () => {
        const documents = measured.filter((document) => document.recoded !== false);
        const gaps = documents
            .map((document) => [document.json, document.members, phpJsonMembers(document.json)?.map(({ key, encoded }) => [key, encoded]) ?? null])
            .filter(([, expected, given]) => JSON.stringify(given) !== JSON.stringify(expected));

        expect(measured.length).toBe(93);
        expect(documents.length).toBe(92);
        expect(gaps).toEqual([]);
    });

    it('gives each member the value its written form holds', () => {
        const gaps = measured
            .filter((document) => document.members !== null && document.recoded !== false)
            .flatMap((document) => (phpJsonMembers(document.json) ?? []).map(({ value, encoded }) => [document.json, inNumbers(value), JSON.parse(encoded) as unknown]))
            .filter(([, value, written]) => JSON.stringify(value) !== JSON.stringify(written));

        expect(gaps).toEqual([]);
    });

    it('tells a float written as a whole number from an integer', () => {
        expect(phpJsonMembers('{"a":2.0,"b":1e17,"c":100000000000000000,"d":-0.0,"e":-0}')).toEqual([
            { key: 'a', value: 2, encoded: '2' },
            { key: 'b', value: 1e17, encoded: '1.0e+17' },
            { key: 'c', value: 100000000000000000n, encoded: '100000000000000000' },
            { key: 'd', value: -0, encoded: '-0' },
            { key: 'e', value: 0, encoded: '0' },
        ]);
    });

    it('keeps the digits of an integer past 2^53 and reads past the 64 bits as a float', () => {
        expect(phpJsonMembers('{"a":9007199254740993,"b":9223372036854775808}')).toEqual([
            { key: 'a', value: 9007199254740993n, encoded: '9007199254740993' },
            { key: 'b', value: 9223372036854775808, encoded: '9.223372036854776e+18' },
        ]);
    });

    it('reads an object into a PHP array: empty it is a list, and so it is with the keys of a list', () => {
        expect(phpJsonMembers('{"a":{},"b":{"0":"x","1":"y"},"c":{"1":"x","0":"y"}}')).toEqual([
            { key: 'a', value: [], encoded: '[]' },
            { key: 'b', value: ['x', 'y'], encoded: '["x","y"]' },
            { key: 'c', value: { 1: 'x', 0: 'y' }, encoded: '{"1":"x","0":"y"}' },
        ]);
    });

    it('keeps the members in the order they are written, a key written twice at its first place', () => {
        expect(phpJsonMembers('{"b":1,"2":2,"1":3,"b":4}')?.map(({ key, encoded }) => [key, encoded])).toEqual([
            ['b', '4'],
            ['2', '2'],
            ['1', '3'],
        ]);
    });

    it('gives no member for what is not an object or a list, nor for what PHP refuses', () => {
        expect(phpJsonMembers('5')).toBeNull();
        expect(phpJsonMembers('"x"')).toBeNull();
        expect(phpJsonMembers('{"a":1,}')).toBeNull();
        expect(phpJsonMembers('{"a":"\\ud800"}')).toBeNull();
    });

    it('refuses a number no float can hold, as PHP cannot write it back', () => {
        const document = measured.find(({ json }) => json === '{"a":1e999}');

        expect(document?.recoded).toBe(false);
        expect(() => phpJsonMembers('{"a":1e999}')).toThrow(JsonError);
    });
});
