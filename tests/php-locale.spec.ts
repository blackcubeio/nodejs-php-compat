/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ValueError } from '../src/php-js-toolkit.errors';
import { phpLocaleAcceptFromHttp, phpLocaleGetPrimaryLanguage } from '../src/php-locale';
import { fixture } from './support/fixture-helper';

/**
 * An error PHP raised: its class and its message.
 */
type TRaised = [name: string, message: string];

interface IMeasuredLocale {
    version: string;
    icu: string;
    default: string;
    other: [defaultLocale: string, accepted: string | null, language: string | null];
    accepted: Array<[string, string | null]>;
    codes: Record<string, string>;
    languageCodes: Record<string, string | null>;
    suffixes: string[];
    suffixed: Record<string, Array<string | null>>;
    fronts: string[];
    regioned: Record<string, Array<string | null>>;
    available: Array<[string, string | null, string | null]>;
    primary: Array<[string, string | TRaised | null]>;
    bytes: Array<[string, string | null]>;
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');

/**
 * Every two-letter language code, each followed by the three-letter ones that start with it.
 */
function languageCodes(): string[] {
    return LETTERS.flatMap((first) => LETTERS.flatMap((second) => [first + second, ...LETTERS.map((third) => first + second + third)]));
}

/**
 * `Locale::acceptFromHttp()` and `Locale::getPrimaryLanguage()`. `php-locale.json` holds what PHP 8.5 gave with ICU
 * 78.3, in an environment whose locale is `default`: headers and locales written by hand, drawn from subtags and
 * from tokens with a fixed seed, headers whose bytes are not a text, every two- and three-letter language code alone
 * and followed, every locale ICU has data for, and languages in front of every two-letter region.
 */
describe('phpLocaleAcceptFromHttp and phpLocaleGetPrimaryLanguage', () => {
    let measured: IMeasuredLocale;

    const accept = (header: string): string | null => {
        const accepted = phpLocaleAcceptFromHttp(header, measured.default);

        return accepted === false ? null : accepted;
    };
    const language = (locale: string): string | TRaised | null => {
        let result: string | TRaised | null;

        try {
            result = phpLocaleGetPrimaryLanguage(locale, measured.default);
        } catch (error: unknown) {
            result = error instanceof ValueError ? [error.name, error.message] : ['', String(error)];
        }

        return result;
    };

    beforeAll(async () => {
        measured = await fixture<IMeasuredLocale>('php-locale.json');
    });

    it('accepts every measured header as PHP does', () => {
        const gaps = measured.accepted
            .map(([header, locale]) => [header, locale, accept(header)])
            .filter(([, locale, accepted]) => locale !== accepted);

        expect(measured.icu).toBe('78.3');
        expect(measured.accepted.length).toBeGreaterThan(6900);
        expect(measured.accepted.filter(([, locale]) => locale !== null).length).toBeGreaterThan(2400);
        expect(gaps).toEqual([]);
    });

    it('accepts every measured header given in bytes as PHP does', () => {
        // The bytes are written in hexadecimal: they are not a text in UTF-8.
        const gaps = measured.bytes
            .map(([header, locale]) => [header, locale, phpLocaleAcceptFromHttp(Buffer.from(header, 'hex'), measured.default)])
            .filter(([, locale, accepted]) => locale !== (accepted === false ? null : accepted));

        expect(measured.bytes.length).toBeGreaterThan(1300);
        expect(measured.bytes.filter(([, locale]) => locale !== null).length).toBeGreaterThan(160);
        expect(gaps).toEqual([]);
        expect(phpLocaleAcceptFromHttp(Buffer.from('fr-FR,fr;q=0.9', 'latin1'), measured.default)).toBe('fr_FR');
    });

    it('accepts every two- and three-letter language code as PHP does, alone and followed', () => {
        const codes = languageCodes();
        const gaps = codes
            .map((code) => [code, measured.codes[code] ?? null, accept(code)])
            .filter(([, locale, accepted]) => locale !== accepted);
        const suffixedGaps = Object.entries(measured.suffixed).flatMap(([code, locales]) => measured.suffixes
            .map((suffix, index) => [code + suffix, locales[index], accept(code + suffix)])
            .filter(([, locale, accepted]) => locale !== accepted));

        expect(codes.length).toBe(18252);
        expect(Object.keys(measured.codes).length).toBe(655);
        expect(measured.suffixes.length).toBe(10);
        expect(gaps).toEqual([]);
        expect(suffixedGaps).toEqual([]);
    });

    it('accepts every locale ICU has data for, and languages in front of every region, as PHP does', () => {
        const availableGaps = measured.available
            .flatMap(([locale, underscored, hyphenated]) => [
                [locale, underscored, accept(locale)],
                [locale.replaceAll('_', '-'), hyphenated, accept(locale.replaceAll('_', '-'))],
            ])
            .filter(([, locale, accepted]) => locale !== accepted);
        const regionedGaps = Object.entries(measured.regioned).flatMap(([region, locales]) => measured.fronts
            .map((front, index) => [`${front}-${region}`, locales[index], accept(`${front}-${region}`)])
            .filter(([, locale, accepted]) => locale !== accepted));

        expect(measured.available.length).toBe(906);
        expect(Object.keys(measured.regioned).length).toBe(676);
        expect(measured.fronts.length).toBe(12);
        expect(availableGaps).toEqual([]);
        expect(regionedGaps).toEqual([]);
    });

    it('gives the language of every measured locale as PHP does', () => {
        const gaps = measured.primary
            .map(([locale, expected]) => [locale, expected, language(locale)])
            .filter(([, expected, given]) => JSON.stringify(expected) !== JSON.stringify(given));
        const codeGaps = languageCodes()
            .map((code) => [code, code in measured.languageCodes ? measured.languageCodes[code] : code, language(code)])
            .filter(([, expected, given]) => expected !== given);

        expect(measured.primary.length).toBeGreaterThan(3700);
        expect(measured.primary.filter(([, expected]) => Array.isArray(expected) === true).length).toBeGreaterThan(80);
        expect(Object.keys(measured.languageCodes).length).toBe(186);
        expect(gaps).toEqual([]);
        expect(codeGaps).toEqual([]);
    });

    it('raises the error of PHP for a locale with a null byte', () => {
        expect(() => phpLocaleGetPrimaryLanguage('fr\0en')).toThrow(ValueError);
        expect(() => phpLocaleGetPrimaryLanguage('fr\0en')).toThrow('Locale::getPrimaryLanguage(): Argument #1 ($locale) must not contain any null bytes');
        expect(phpLocaleAcceptFromHttp('fr\0en', measured.default)).toBe('fr');
    });

    it('reads the locale by default it is given', () => {
        const [defaultLocale, accepted, primaryLanguage] = measured.other;

        // Measured after Locale::setDefault(): the header keeps the locale of the environment, the language follows.
        expect(accept('i-default@x=y')).toBe(accepted);
        expect(phpLocaleGetPrimaryLanguage('', defaultLocale)).toBe(primaryLanguage);
        // Measured in an environment whose locale is de_CH.
        expect(phpLocaleAcceptFromHttp('i-default@x=y', 'de_CH')).toBe('de_CH');
        expect(phpLocaleAcceptFromHttp('i-default_FR', 'de_CH')).toBe('de_CH');
        expect(phpLocaleAcceptFromHttp('i-default', 'de_CH')).toBe('en');
        expect(phpLocaleGetPrimaryLanguage('', 'de_CH')).toBe('de');
    });
});
