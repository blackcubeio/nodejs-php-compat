/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { icuLanguage, icuLocale } from './icu-locale';
import { IcuLocaleMatcher, icuLocaleMatcher, icuLocalePriorityList } from './icu-locale-matcher';
import { icuLocaleTables } from './icu-locale-tables';
import { ValueError } from './php-js-toolkit.errors';
import { phpStrtolower } from './php-string';

/**
 * What writes a string in the bytes PHP holds it in, and what reads them back.
 */
const ENCODER = new TextEncoder();
const DECODER = new TextDecoder();

/**
 * The longest locale PHP reads, and the longest tag of a header it gives to ICU, in bytes.
 */
const LOCALE_MAX_LENGTH = 156;
const HEADER_TAG_MAX_LENGTH = 157;

/**
 * The tags PHP gives back as they are for a language, in lower case.
 */
const WHOLE_TAGS = new Set([
    'art-lojban', 'cel-gaulish', 'en-gb-oed', 'i-ami', 'i-bnn', 'i-default', 'i-enochian', 'i-hak', 'i-klingon', 'i-lux',
    'i-mingo', 'i-navajo', 'i-pwn', 'i-tao', 'i-tay', 'i-tsu', 'no-bok', 'no-nyn', 'sgn-be-fr', 'sgn-be-nl', 'sgn-br',
    'sgn-ch-de', 'sgn-co', 'sgn-de', 'sgn-dk', 'sgn-es', 'sgn-fr', 'sgn-gb', 'sgn-gr', 'sgn-ie', 'sgn-it', 'sgn-jp',
    'sgn-mx', 'sgn-ni', 'sgn-nl', 'sgn-no', 'sgn-pt', 'sgn-se', 'sgn-us', 'sgn-za', 'zh-cmn', 'zh-cmn-hans',
    'zh-cmn-hant', 'zh-gan', 'zh-guoyu', 'zh-hakka', 'zh-min', 'zh-min-nan', 'zh-wuu', 'zh-xiang',
]);

let matcher: IcuLocaleMatcher | null = null;

/**
 * A string as PHP holds it: one character for each of its bytes, the ones of UTF-8 for a text.
 */
function bytes(value: string | Uint8Array): string {
    return Array.from(typeof value === 'string' ? ENCODER.encode(value) : value, (byte) => String.fromCharCode(byte)).join('');
}

/**
 * The string that bytes write.
 */
function text(value: string): string {
    return DECODER.decode(Uint8Array.from(value, (character) => character.charCodeAt(0)));
}

/**
 * What ICU reads of a string: it stops at the first NUL.
 */
function terminated(value: string): string {
    const end = value.indexOf('\0');

    return end < 0 ? value : value.slice(0, end);
}

/**
 * The locale of the environment, which PHP takes when `intl.default_locale` is not set.
 */
function environmentLocale(): string {
    return icuLocale(new Intl.DateTimeFormat().resolvedOptions().locale, '').name;
}

/**
 * The matcher of the locales ICU has data for.
 */
function availableLocaleMatcher(): IcuLocaleMatcher {
    if (matcher === null) {
        matcher = icuLocaleMatcher(icuLocaleTables().availableLocales, '');
    }

    return matcher;
}

/**
 * Whether PHP gives a header to ICU: one longer than a tag may be must have each of its tags short enough. The
 * last one is measured to the end of the string, past a NUL.
 */
function isHeaderRead(header: string, read: string): boolean {
    const tags = read.split(',');
    const lengths = tags.map((tag, index) => tag.length + (index === tags.length - 1 ? header.length - read.length : 0));

    return header.length <= HEADER_TAG_MAX_LENGTH || lengths.every((length) => length <= HEADER_TAG_MAX_LENGTH);
}

/**
 * `Locale::acceptFromHttp()` of PHP: the locale ICU has data for that fits an `Accept-Language` header the best,
 * `fr_FR` for `fr-FR,fr;q=0.9,en;q=0.8`; `false` when none fits, or when the header is not one.
 *
 * The header is read and matched as ICU 78.3 does it: weights, likely subtags (`zh-TW` is `zh_Hant_TW`), aliases
 * (`iw` is `he`), distances between languages, scripts and regions.
 *
 * A header given as a text is read in the bytes of UTF-8. A header may also be given in the bytes it was received
 * in, which PHP reads as they are: Node gives a header one character for each byte, `Buffer.from(header, 'latin1')`
 * gives the bytes back.
 *
 * The locale by default is the one of the environment PHP runs in, whatever `Locale::setDefault()` was given: the
 * tag `i-default` followed by keywords (`i-default@currency=EUR`) stands for it.
 */
export function phpLocaleAcceptFromHttp(header: string | Uint8Array, defaultLocale: string = environmentLocale()): string | false {
    const given = bytes(header);
    const read = terminated(given);
    const desiredLocales = isHeaderRead(given, read) === true ? icuLocalePriorityList(read, defaultLocale) : null;
    const locale = desiredLocales === null ? null : availableLocaleMatcher().bestMatch(desiredLocales);

    return locale === null ? false : text(locale.name);
}

/**
 * `Locale::getPrimaryLanguage()` of PHP: the language of a locale, `fr` for `fr_FR`, in lower case; an empty
 * string for a locale without one (`und`, `root`, `_FR`); `null` for a locale that is too long. A locale with a
 * null byte raises `ValueError`, with the message of PHP.
 *
 * An empty locale is the locale by default, the one PHP has in `Locale::getDefault()`. The old tags that are a
 * language as a whole (`i-klingon`, `zh-min-nan`, `sgn-FR`) are given back as they were written.
 */
export function phpLocaleGetPrimaryLanguage(locale: string, defaultLocale: string = environmentLocale()): string | null {
    if (locale.includes('\0') === true) {
        throw new ValueError('Locale::getPrimaryLanguage(): Argument #1 ($locale) must not contain any null bytes');
    }

    const localeId = bytes(locale === '' ? defaultLocale : locale);
    let language: string | null = null;

    if (localeId.length <= LOCALE_MAX_LENGTH) {
        language = WHOLE_TAGS.has(phpStrtolower(localeId)) === true ? localeId : icuLanguage(localeId);
    }

    return language === null ? null : text(language);
}
