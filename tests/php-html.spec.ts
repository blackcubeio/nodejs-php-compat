/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { phpHtmlEntityDecode, phpStripTags } from '../src/php-html';
import { PHP_HTML5_ENTITIES } from '../src/php-html-entities';
import { fixture } from './support/fixture-helper';

interface IMeasuredHtml {
    version: string;
    entities: Record<string, number[]>;
    numeric: Array<[number, number]>;
    decoded: Array<[string, string]>;
    stripped: Array<[string, string]>;
}

const LAST_TRIED_CODE_POINT = 0x110010;

/**
 * The HTML of PHP on a string. `php-html.json` holds what PHP 8.5 gave for
 * `html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8')` — the named entities it knows, the ranges of code
 * points a numeric entity gives, every code point tried in decimal and in hexadecimal up to U+110010, and a corpus
 * of strings — and for `strip_tags($text)` on another corpus. Each corpus is written by hand, then drawn from tokens
 * with a fixed seed.
 */
describe('the HTML of PHP', () => {
    let measured: IMeasuredHtml;

    beforeAll(async () => {
        measured = await fixture<IMeasuredHtml>('php-html.json');
    });

    it('knows the named entities PHP knows, and no other', () => {
        const known: Record<string, number[]> = {};

        for (const [name, text] of PHP_HTML5_ENTITIES) {
            known[name] = [...text].map((character) => character.codePointAt(0) as number);
        }

        expect(Object.keys(measured.entities).length).toBe(2125);
        expect(known).toEqual(measured.entities);
    });

    it('reads each named entity as PHP does', () => {
        for (const [name, codePoints] of Object.entries(measured.entities)) {
            expect(phpHtmlEntityDecode(`a&${name};b`)).toBe(`a${String.fromCodePoint(...codePoints)}b`);
        }
    });

    it('reads a numeric entity for the code points PHP reads one for, in decimal and in hexadecimal', () => {
        const ranges: Array<[number, number]> = [];
        let start: number | null = null;

        for (let codePoint = 0; codePoint <= LAST_TRIED_CODE_POINT; codePoint += 1) {
            const decimal = `&#${codePoint};`;
            const hexadecimal = `&#x${codePoint.toString(16)};`;
            const isDecoded = phpHtmlEntityDecode(decimal) !== decimal;

            expect(phpHtmlEntityDecode(hexadecimal) !== hexadecimal).toBe(isDecoded);

            if (isDecoded === true) {
                expect(phpHtmlEntityDecode(decimal)).toBe(String.fromCodePoint(codePoint));
            }
            if (isDecoded === true && start === null) {
                start = codePoint;
            }
            if (isDecoded === false && start !== null) {
                ranges.push([start, codePoint - 1]);
                start = null;
            }
        }

        expect(ranges).toEqual(measured.numeric);
    });

    it('reads the entities of a string as PHP does', () => {
        expect(measured.decoded.length).toBeGreaterThan(2000);
        expect(measured.decoded.map(([text]) => [text, phpHtmlEntityDecode(text)])).toEqual(measured.decoded);
    });

    it('strips the tags of a string as PHP does', () => {
        expect(measured.stripped.length).toBeGreaterThan(4000);
        expect(measured.stripped.map(([text]) => [text, phpStripTags(text)])).toEqual(measured.stripped);
    });

    it('leaves what is no entity and what is no tag', () => {
        expect(phpHtmlEntityDecode('caf&eacute; &amp; th&#233; &lt')).toBe('café & thé &lt');
        expect(phpHtmlEntityDecode('&#x0x41;&#13;&unknown;')).toBe('A&#13;&unknown;');
        expect(phpStripTags('<p>1 < 2 and <b>bold</b></p>')).toBe('1 < 2 and bold');
        expect(phpStripTags('text <unclosed and more')).toBe('text ');
    });
});
