/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { phpLcfirst, phpStrtolower, phpStrtoupper, phpUcfirst } from '../src/php-string';
import { fixture } from './support/fixture-helper';

type IMeasuredCase = [value: string, lower: string, upper: string, upperFirst: string, lowerFirst: string];

/**
 * The case of a string as PHP changes it. `php-case.json` holds what PHP 8.5 gave for each string:
 * `[$string, strtolower($string), strtoupper($string), ucfirst($string), lcfirst($string)]`.
 */
describe('the case of PHP', () => {
    let measured: IMeasuredCase[];

    beforeAll(async () => {
        measured = await fixture<IMeasuredCase[]>('php-case.json');
    });

    it('changes the case of every measured string as PHP does', () => {
        const given = measured.map(([value]) => [value, phpStrtolower(value), phpStrtoupper(value), phpUcfirst(value), phpLcfirst(value)]);

        expect(measured.length).toBe(30);
        expect(given).toEqual(measured);
    });

    it('changes the letters of ASCII and leaves the others', () => {
        expect(phpStrtolower('ÉTÉ Spécial')).toBe('ÉtÉ spécial');
        expect(phpStrtoupper('été Spécial')).toBe('éTé SPéCIAL');
        expect(phpUcfirst('élan')).toBe('élan');
        expect(phpUcfirst('elan')).toBe('Elan');
        expect(phpLcfirst('Élan')).toBe('Élan');
        expect(phpLcfirst('Elan')).toBe('elan');
        expect(phpUcfirst('')).toBe('');
    });
});
