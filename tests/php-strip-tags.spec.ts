/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { phpStripTags } from '../src/php-html';
import { fixture } from './support/fixture-helper';

interface IMeasuredStripTags {
    version: string;
    allowed: Array<string | string[] | null>;
    stripped: Array<[string, string[]]>;
}

/**
 * The tags `strip_tags()` keeps. `php-strip-tags.json` holds what PHP 8.5 gave for `strip_tags($text, $allowedTags)`
 * on a corpus of strings, written by hand then drawn from tokens with a fixed seed, for each of a list of allowed
 * tags: none, a string of tags, a list of names.
 */
describe('phpStripTags with allowed tags', () => {
    let measured: IMeasuredStripTags;

    beforeAll(async () => {
        measured = await fixture<IMeasuredStripTags>('php-strip-tags.json');
    });

    it('keeps the allowed tags of every measured string as PHP does', () => {
        const gaps: Array<[string, string | string[] | null, string, string]> = [];

        for (const [text, results] of measured.stripped) {
            measured.allowed.forEach((allowed, index) => {
                const stripped = phpStripTags(text, allowed);

                if (stripped !== results[index]) {
                    gaps.push([text, allowed, results[index], stripped]);
                }
            });
        }

        expect(measured.allowed.length).toBe(20);
        expect(measured.stripped.length).toBeGreaterThan(1600);
        expect(gaps).toEqual([]);
    });

    it('keeps a tag as it is written, by its name alone', () => {
        expect(phpStripTags('<p>1 < 2 and <b>bold</b></p>', ['p'])).toBe('<p>1 < 2 and bold</p>');
        expect(phpStripTags('<P class="x">a<br/>b</P >', '<p><br>')).toBe('<P class="x">a<br/>b</P >');
        expect(phpStripTags('<px>a</px><p/>', ['p'])).toBe('a<p/>');
    });

    it('never keeps a comment, a PHP block nor a declaration', () => {
        expect(phpStripTags('<!-- <p> -->x<?php echo "<p>"; ?><!ELEMENT p>y', ['p'])).toBe('xy');
    });
});
