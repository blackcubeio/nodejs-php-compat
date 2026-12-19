/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { icuLocaleTables } from './icu-locale-tables';
import { phpStrtolower, phpStrtoupper } from './php-string';

/**
 * The reading of a locale identifier, as `Locale(id)` of ICU 78.3 does it (`locid.cpp`, `uloc.cpp`, `uloc_tag.cpp`):
 * `fr-FR`, `fr_FR`, `fr_FR.UTF-8@euro`, `de@collation=phonebook`, `zh-Hant-TW-u-ca-roc`, `i-klingon` and `x-private`
 * all give the name ICU keeps, and its language, script, region and variant.
 *
 * The identifier is a string of bytes: one character for each byte, as PHP and ICU read it.
 *
 * This file is a port of ICU code: Copyright © 2016-2025 Unicode, Inc., Unicode License V3 — see LICENSE-ICU.md.
 */
export interface IIcuLocale {
    name: string;
    language: string;
    script: string;
    region: string;
    variant: string;
    bogus: boolean;
}

/**
 * A subtag and the number of bytes it was read from.
 */
interface IIcuSubtag {
    value: string;
    length: number;
}

/**
 * The subtags of an identifier and where their reading stopped.
 */
interface IIcuSubtags {
    language: string;
    script: string;
    region: string;
    variant: string;
    end: number;
}

/**
 * A BCP 47 language tag once parsed.
 */
interface IIcuLanguageTag {
    language: string;
    extlangs: string[];
    script: string;
    region: string;
    variants: string[];
    extensions: Array<[string, string]>;
    privateUse: string;
}

/**
 * Where the parsing of a language tag is: what may come next, the subtag to read, the last place that was right
 * and the extension being read.
 */
interface IIcuTagReading {
    tag: IIcuLanguageTag;
    buffer: string;
    next: number;
    position: number;
    lastGood: number;
    extensionKey: string | null;
    valueStart: number;
    valueEnd: number;
    privateUseVariant: boolean;
    parsing: boolean;
}

const LANG = 0x01;
const EXTL = 0x02;
const SCRT = 0x04;
const REGN = 0x08;
const VART = 0x10;
const EXTS = 0x20;
const EXTV = 0x40;
const PRIV = 0x80;

const MIN_TAG_LENGTH = 2;
const MAX_EXTLANGS = 3;
const MAX_LANGUAGE_LENGTH = 11;
const LANGUAGE_CAPACITY = 12;
const MAX_VARIANTS_LENGTH = 179;
const MAX_CHARSET_LENGTH = 64;
const MAX_KEYWORDS = 25;
const KEYWORD_CAPACITY = 25;
const DEFAULT_TAG = 'i-default';
const POSIX_EXTENSION = '-va-posix';
const PRIVATE_USE_VARIANT = 'lvariant';

const LANGUAGE_SUBTAG = /^[A-Za-z]{2,8}$/;
const EXTLANG_SUBTAG = /^[A-Za-z]{3}$/;
const SCRIPT_SUBTAG = /^[A-Za-z]{4}$/;
const REGION_SUBTAG = /^([A-Za-z]{2}|[0-9]{3})$/;
const VARIANT_SUBTAG = /^([0-9A-Za-z]{5,8}|[0-9][0-9A-Za-z]{3})$/;
const PRIVATE_USE_SUBTAG = /^[0-9A-Za-z]{1,8}$/;
const EXTENSION_SINGLETON = /^[0-9A-WYZa-wyz]$/;
const EXTENSION_SUBTAG = /^[0-9A-Za-z]{2,8}$/;
const UNICODE_KEY = /^[0-9A-Za-z][A-Za-z]$/;
const BCP47_EXTENSION = /^-[tTuUxX]-/;
const ID_PREFIX = /^[xXiI][_-]/;
const SCRIPT_START = /^[A-Za-z]{4}(?![A-Za-z])/;
const REGION_START = /^[^._@-]{2,3}(?![^._@-])/;
const VARIANT_END = /[._@-]/;
const LEADING_SPACES = /^ +/;
const TRAILING_SPACES = / +$/;

const BOGUS: IIcuLocale = { name: '', language: '', script: '', region: '', variant: '', bogus: true };

function isSeparator(character: string): boolean {
    return character === '_' || character === '-';
}

function isTerminator(character: string): boolean {
    return character === '.' || character === '@';
}

function titleCase(subtag: string): string {
    return `${phpStrtoupper(subtag.charAt(0))}${phpStrtolower(subtag.slice(1))}`;
}

/**
 * The end of the subtag of a language tag that starts at a place.
 */
function subtagEnd(buffer: string, start: number): number {
    const dash = buffer.indexOf('-', start);

    return dash < 0 ? buffer.length : dash;
}

/**
 * Adds a keyword to a list kept in the order of its keys: a key already there is not added.
 */
function addKeyword(list: Array<[string, string]>, keyword: [string, string]): boolean {
    const index = list.findIndex(([key]) => keyword[0] <= key);
    let added = true;

    if (index < 0) {
        list.push(keyword);
    } else if (list[index][0] === keyword[0]) {
        added = false;
    } else {
        list.splice(index, 0, keyword);
    }

    return added;
}

/**
 * A language tag with its legacy or redundant start replaced by the preferred one: `i-klingon` is `tlh`,
 * `zh-yue-HK` is `yue-HK`.
 */
function preferredTag(tag: string): string {
    const tables = icuLocaleTables();
    const starts = (start: string): boolean => phpStrtolower(tag.slice(0, start.length)) === start
        && (tag.length === start.length || tag.charAt(start.length) === '-');
    const legacy = tables.legacyTags.find(([start]) => starts(start));
    const replaced = legacy ?? tables.redundantTags.find(([start]) => starts(start));

    return replaced === undefined ? tag : `${replaced[1]}${tag.slice(replaced[0].length)}`;
}

/**
 * Ends the extension being read: it is kept when it has a value and its singleton was not seen before.
 */
function closeExtension(reading: IIcuTagReading): boolean {
    let closed = false;

    if (reading.extensionKey !== null && reading.valueStart >= 0 && reading.valueEnd >= 0) {
        closed = addKeyword(
            reading.tag.extensions,
            [reading.extensionKey, phpStrtolower(reading.buffer.slice(reading.valueStart, reading.valueEnd))],
        );
        if (closed === true) {
            reading.lastGood = reading.valueEnd;
        }
    }
    reading.extensionKey = null;

    return closed;
}

/**
 * Reads what follows `x`: private use subtags, or after `lvariant` the variants ICU keeps there.
 */
function readPrivateUse(reading: IIcuTagReading): void {
    if (reading.extensionKey !== null && closeExtension(reading) === false) {
        reading.parsing = false;
    } else if (reading.position < 0) {
        reading.parsing = false;
    } else {
        const valueStart = reading.position;
        let reads = true;
        let isVariant = false;

        while (reads === true && reading.position >= 0) {
            const start = reading.position;
            const end = subtagEnd(reading.buffer, start);

            reading.position = end === reading.buffer.length ? -1 : end + 1;
            if (reading.buffer.startsWith(PRIVATE_USE_VARIANT, start) === true) {
                isVariant = true;
                reads = false;
            } else if (PRIVATE_USE_SUBTAG.test(reading.buffer.slice(start, end)) === true) {
                reading.lastGood = end;
            } else {
                reads = false;
            }
        }

        if (isVariant === true) {
            reading.next = VART;
            reading.privateUseVariant = true;
        } else {
            if (reading.lastGood > valueStart) {
                reading.tag.privateUse = phpStrtolower(reading.buffer.slice(valueStart, reading.lastGood));
            }
            reading.parsing = false;
        }
    }
}

/**
 * Reads one subtag of a language tag: the first kind it may be and is, in the order language, extended language,
 * script, region, variant, extension, private use. A subtag that is none of them ends the parsing.
 */
function readSubtag(reading: IIcuTagReading): void {
    const start = reading.position;
    const end = subtagEnd(reading.buffer, start);
    const subtag = reading.buffer.slice(start, end);
    const next = reading.next;
    const tag = reading.tag;

    reading.position = end === reading.buffer.length ? -1 : end + 1;
    if ((next & LANG) !== 0 && LANGUAGE_SUBTAG.test(subtag) === true) {
        tag.language = phpStrtolower(subtag);
        reading.lastGood = end;
        reading.next = SCRT | REGN | VART | EXTS | PRIV | (subtag.length <= 3 ? EXTL : 0);
    } else if ((next & EXTL) !== 0 && EXTLANG_SUBTAG.test(subtag) === true) {
        tag.extlangs.push(phpStrtolower(subtag));
        reading.lastGood = end;
        reading.next = SCRT | REGN | VART | EXTS | PRIV | (tag.extlangs.length < MAX_EXTLANGS ? EXTL : 0);
    } else if ((next & SCRT) !== 0 && SCRIPT_SUBTAG.test(subtag) === true) {
        tag.script = titleCase(subtag);
        reading.lastGood = end;
        reading.next = REGN | VART | EXTS | PRIV;
    } else if ((next & REGN) !== 0 && REGION_SUBTAG.test(subtag) === true) {
        tag.region = phpStrtoupper(subtag);
        reading.lastGood = end;
        reading.next = VART | EXTS | PRIV;
    } else if (
        (next & VART) !== 0
        && (VARIANT_SUBTAG.test(subtag) === true || (reading.privateUseVariant === true && PRIVATE_USE_SUBTAG.test(subtag) === true))
    ) {
        if (tag.variants.includes(phpStrtoupper(subtag)) === true) {
            reading.parsing = false;
        } else {
            tag.variants.push(phpStrtoupper(subtag));
            reading.lastGood = end;
            reading.next = VART | EXTS | PRIV;
        }
    } else if ((next & EXTS) !== 0 && EXTENSION_SINGLETON.test(subtag) === true) {
        if (reading.extensionKey !== null && closeExtension(reading) === false) {
            reading.parsing = false;
        } else {
            reading.extensionKey = phpStrtolower(subtag);
            reading.valueStart = -1;
            reading.valueEnd = -1;
            reading.next = EXTV;
        }
    } else if ((next & EXTV) !== 0 && EXTENSION_SUBTAG.test(subtag) === true) {
        if (reading.valueStart < 0) {
            reading.valueStart = start;
        }
        reading.valueEnd = end;
        reading.next = EXTS | EXTV | PRIV;
    } else if ((next & PRIV) !== 0 && phpStrtolower(subtag) === 'x') {
        readPrivateUse(reading);
    } else {
        reading.parsing = false;
    }
}

/**
 * A BCP 47 language tag parsed as `ultag_parse()` does: what is read before a subtag that is not right is kept.
 */
function parseLanguageTag(tag: string): IIcuLanguageTag {
    const reading: IIcuTagReading = {
        tag: { language: '', extlangs: [], script: '', region: '', variants: [], extensions: [], privateUse: '' },
        buffer: preferredTag(tag),
        next: LANG | PRIV,
        position: 0,
        lastGood: 0,
        extensionKey: null,
        valueStart: -1,
        valueEnd: -1,
        privateUseVariant: false,
        parsing: tag.length >= MIN_TAG_LENGTH,
    };

    while (reading.parsing === true && reading.position >= 0) {
        readSubtag(reading);
    }
    closeExtension(reading);

    return reading.tag;
}

/**
 * The keywords of a `-u-` extension: its attributes under `attribute`, then each key with its type, both under
 * their legacy names. `va-posix` is the POSIX variant when the tag has no variant: it is then not a keyword.
 */
function addUnicodeKeywords(keywords: Array<[string, string]>, value: string, variantExists: boolean): boolean {
    const tables = icuLocaleTables();
    const subtags = value.split('-');
    const firstKey = subtags.findIndex((subtag) => UNICODE_KEY.test(subtag));
    const attributes = [...new Set(firstKey < 0 ? subtags : subtags.slice(0, firstKey))].sort();
    const pairs: Array<[string, string[]]> = [];
    const own: Array<[string, string]> = [];
    let posixVariant = false;

    if (attributes.length > 0) {
        addKeyword(own, ['attribute', attributes.join('-')]);
    }
    for (const subtag of firstKey < 0 ? [] : subtags.slice(firstKey)) {
        if (UNICODE_KEY.test(subtag) === true) {
            pairs.push([subtag, []]);
        } else {
            pairs[pairs.length - 1][1].push(subtag);
        }
    }
    for (const [bcpKey, types] of pairs) {
        const key = tables.keywordKeys.get(bcpKey) ?? bcpKey;
        const bcpType = types.join('-');
        const type = types.length === 0 ? 'yes' : tables.keywordTypes.get(`${key}:${bcpType}`) ?? bcpType;

        if (variantExists === false && key === 'va' && type === 'posix') {
            posixVariant = true;
        } else {
            addKeyword(own, [key, type]);
        }
    }
    for (const keyword of own) {
        addKeyword(keywords, keyword);
    }

    return posixVariant;
}

/**
 * The extensions and the private use of a language tag as the keywords of a locale: `@calendar=roc;x=private`.
 */
function tagKeywords(tag: IIcuLanguageTag): string {
    const keywords: Array<[string, string]> = [];
    let posixVariant = false;

    for (const [key, value] of tag.extensions) {
        if (key === 'u') {
            posixVariant = addUnicodeKeywords(keywords, value, tag.variants.length > 0);
        } else {
            addKeyword(keywords, [key, value]);
        }
    }
    if (tag.privateUse !== '') {
        addKeyword(keywords, ['x', tag.privateUse]);
    }

    return `${posixVariant === true ? '_POSIX' : ''}${keywords.length > 0 ? '@' : ''}${keywords.map(([key, value]) => `${key}=${value}`).join(';')}`;
}

/**
 * A BCP 47 language tag as a locale identifier, as `uloc_forLanguageTag()` writes it: `zh-Hant-TW-u-ca-roc` is
 * `zh_Hant_TW@calendar=roc`.
 */
function languageTagName(languageTag: string): string {
    const tag = parseLanguageTag(languageTag);
    const language = tag.extlangs.length > 0 ? tag.extlangs[0] : tag.language;
    let name = language === 'und' ? '' : language;

    if (tag.script !== '') {
        name += `_${tag.script}`;
    }
    if (tag.region !== '') {
        name += `_${tag.region}`;
    }
    if (tag.variants.length > 0) {
        name += `${tag.region === '' ? '_' : ''}${[...tag.variants].sort().map((variant) => `_${variant}`).join('')}`;
    }
    if (tag.extensions.length > 0 || tag.privateUse !== '') {
        name += `${name === '' && tag.extensions.length > 0 ? 'und' : ''}${tagKeywords(tag)}`;
    }

    return name;
}

/**
 * The language an identifier starts with, in lower case: `root` and `und` are no language, `x-` and `i-` belong to
 * it, a three-letter code is its two-letter code when there is one. More than eleven bytes is not a language.
 */
function languageSubtag(localeId: string): IIcuSubtag | null {
    const lower = phpStrtolower(localeId);
    let skip = 0;
    let subtag: IIcuSubtag | null = null;

    if (localeId.length === 4 && lower === 'root') {
        skip = 4;
    } else if (lower.startsWith('und') === true && (localeId.length === 3 || '-_@'.includes(localeId.charAt(3)) === true)) {
        skip = 3;
    }

    const rest = localeId.slice(skip);
    let length = ID_PREFIX.test(rest) === true ? 2 : 0;

    while (length < rest.length && length <= MAX_LANGUAGE_LENGTH && isTerminator(rest.charAt(length)) === false && isSeparator(rest.charAt(length)) === false) {
        length += 1;
    }
    if (length <= MAX_LANGUAGE_LENGTH) {
        let language = phpStrtolower(rest.slice(0, length));

        if (length >= 2 && isSeparator(rest.charAt(1)) === true) {
            language = `${language.charAt(0)}-${language.slice(2)}`;
        }
        if (length === 3) {
            language = icuLocaleTables().languageCodes.get(language) ?? language;
        }
        subtag = { value: language, length: skip + length };
    }

    return subtag;
}

/**
 * The variants an identifier goes on with after a separator, in upper case and joined by `_`, up to a `.`, a `@`
 * or a BCP 47 extension. More than 179 bytes is not a variant.
 */
function variantSubtags(text: string): IIcuSubtag | null {
    let sub = text;
    let length = 0;
    let variant = '';
    let needSeparator = false;
    let reads = text !== '';
    let subtag: IIcuSubtag | null = { value: '', length: 0 };

    while (reads === true) {
        const next = sub.search(VARIANT_END);
        const finished = next < 0 || next + 1 === sub.length;
        const limit = finished === true ? sub.length : next;

        length += limit;
        if (length > MAX_VARIANTS_LENGTH) {
            subtag = null;
            reads = false;
        } else {
            variant += `${needSeparator === true ? '_' : ''}${phpStrtoupper(sub.slice(0, limit))}`;
            needSeparator = true;
            sub = sub.slice(limit);
            if (finished === true || isTerminator(sub.charAt(0)) === true || BCP47_EXTENSION.test(sub) === true) {
                reads = false;
            } else {
                sub = sub.slice(1);
                length += 1;
            }
        }
    }
    if (subtag !== null) {
        subtag = { value: variant, length };
    }

    return subtag;
}

/**
 * The language, script, region and variant an identifier starts with, as `ulocimp_getSubtags()` reads them.
 */
function subtags(localeId: string): IIcuSubtags | null {
    const tables = icuLocaleTables();
    const language = languageSubtag(localeId);
    let parts: IIcuSubtags | null = null;

    if (language !== null) {
        let position = language.length;
        let hasVariant = false;

        parts = { language: language.value, script: '', region: '', variant: '', end: position };
        if (isSeparator(localeId.charAt(position)) === true) {
            const script = SCRIPT_START.exec(localeId.slice(position + 1));

            if (script !== null) {
                parts.script = titleCase(script[0]);
                position += script[0].length + 1;
                parts.end = position;
            }
        }
        if (isSeparator(localeId.charAt(position)) === true) {
            const region = REGION_START.exec(localeId.slice(position + 1));

            if (region !== null) {
                parts.region = tables.regionCodes.get(phpStrtoupper(region[0])) ?? phpStrtoupper(region[0]);
                position += region[0].length + 1;
                parts.end = position;
            }
        }
        if (isSeparator(localeId.charAt(position)) === true && BCP47_EXTENSION.test(localeId.slice(position)) === false) {
            const skip = parts.region === '' && isSeparator(localeId.charAt(position + 1)) === true ? 2 : 1;
            const variant = variantSubtags(localeId.slice(position + skip));

            if (variant === null) {
                parts = null;
            } else if (variant.length > 0) {
                hasVariant = true;
                parts.variant = variant.value;
                position += skip + variant.length;
                parts.end = position;
            }
        }
        if (parts !== null && BCP47_EXTENSION.test(localeId.slice(position)) === true) {
            let reads = true;

            position += 2;
            while (reads === true) {
                const first = localeId.indexOf('-', position + 1);
                const second = first < 0 ? -1 : localeId.indexOf('-', first + 1);
                const sub = second < 0 ? localeId.slice(position) : localeId.slice(position, second);

                if (first >= 0 && phpStrtolower(sub) === POSIX_EXTENSION) {
                    parts.variant += `${hasVariant === true ? '_' : ''}POSIX`;
                    parts.end = position + POSIX_EXTENSION.length;
                }
                if (second < 0) {
                    reads = false;
                } else {
                    position = second;
                }
            }
        }
    }

    return parts;
}

/**
 * The keywords of an identifier, after its `@`: each key in lower case, in the order of the keys, a key given
 * twice kept once. A keyword without `=`, without key or without value is not one, nor are more than 25.
 */
function keywordList(text: string): string | null {
    const list: Array<[string, string]> = [];
    let rest = text.replace(LEADING_SPACES, '');
    let failed = false;

    while (failed === false && rest !== '') {
        const equal = rest.indexOf('=');
        const semicolon = rest.indexOf(';');
        const value = (semicolon < 0 ? rest : rest.slice(0, semicolon)).slice(equal + 1).replace(LEADING_SPACES, '');

        if (list.length === MAX_KEYWORDS || equal <= 0 || equal >= KEYWORD_CAPACITY || (semicolon >= 0 && semicolon < equal) || value === '') {
            failed = true;
        } else {
            const key = phpStrtolower(rest.slice(0, equal).replaceAll(' ', ''));

            if (list.some(([known]) => known === key) === false) {
                list.push([key, value.replace(TRAILING_SPACES, '')]);
            }
            rest = semicolon < 0 ? '' : rest.slice(semicolon + 1).replace(LEADING_SPACES, '');
        }
    }

    return failed === true
        ? null
        : list
            .sort(([left], [right]) => (left < right ? -1 : 1))
            .map(([key, value]) => `${key}=${value}`)
            .join(';');
}

/**
 * The name ICU keeps for an identifier, as `uloc_getName()` writes it: subtags joined by `_`, the POSIX charset
 * and variant as they are, the keywords in order. `null` is an identifier ICU refuses.
 */
function canonicalName(localeId: string, defaultLocale: string): string | null {
    const hasExtension = localeId.includes('@') === false
        && localeId.split(/[_-]/).slice(0, -1).some((subtag) => subtag.length === 1);
    const hyphenated = hasExtension === true && localeId.length >= 2 && localeId.includes('_') === true && isSeparator(localeId.charAt(1)) === false
        ? localeId.replaceAll('_', '-')
        : localeId;
    const converted = hasExtension === true ? languageTagName(hyphenated) : '';
    const id = converted !== '' ? converted : hyphenated;
    const parts = subtags(id);
    let name: string | null = null;

    if (parts !== null) {
        let rest = id.slice(parts.end);
        let charsetLength = 0;

        name = parts.language.length === DEFAULT_TAG.length && id.startsWith(DEFAULT_TAG) === true
            ? defaultLocale
            : [
                parts.language,
                parts.script !== '' ? `_${parts.script}` : '',
                parts.region !== '' ? `_${parts.region}` : '',
                parts.variant !== '' ? `${parts.region === '' ? '_' : ''}_${parts.variant}` : '',
            ].join('');

        if (rest.startsWith('.') === true) {
            rest = rest.slice(1);
            charsetLength = rest.includes('@') === true ? rest.indexOf('@') : rest.length;
            name += `.${rest.slice(0, charsetLength)}`;
            rest = rest.slice(charsetLength);
        }
        rest = rest.includes('@') === true ? rest.slice(rest.indexOf('@')) : '';

        const equal = rest.indexOf('=');
        const semicolon = rest.indexOf(';');

        if (charsetLength > MAX_CHARSET_LENGTH) {
            name = null;
        } else if (equal < 0) {
            name += rest;
        } else if (semicolon < 0 || semicolon > equal) {
            const keywords = keywordList(rest.slice(1));

            name = keywords === null ? null : `${name}@${keywords}`;
        }
    }

    return name;
}

/**
 * A locale read from an identifier, as `Locale(id)` builds it. The default locale is the one of the environment
 * PHP runs in: ICU gives it to `i-default@…`.
 */
export function icuLocale(localeId: string, defaultLocale: string): IIcuLocale {
    const name = canonicalName(localeId, defaultLocale);
    let locale = BOGUS;

    if (name !== null) {
        const at = name.indexOf('@');
        const starts = [0];
        const lengths = [0, 0, 0, 0, 0];
        let separator = name.indexOf('_');

        while (separator >= 0 && starts.length < 4 && (at < 0 || separator < at)) {
            lengths[starts.length - 1] = separator - starts[starts.length - 1];
            starts.push(separator + 1);
            separator = name.indexOf('_', separator + 1);
        }

        const last = starts[starts.length - 1];
        const cruft = name.slice(last).search(/[@.]/);
        const hasKeywords = at >= 0 && name.indexOf('=', at + 1) >= 0;

        lengths[starts.length - 1] = cruft < 0 ? name.length - last : cruft;
        if (lengths[0] < LANGUAGE_CAPACITY) {
            const hasScript = lengths[1] === 4 && SCRIPT_SUBTAG.test(name.slice(starts[1], starts[1] + 4)) === true;
            const regionField = hasScript === true ? 2 : 1;
            const hasRegion = lengths[regionField] === 2 || lengths[regionField] === 3;
            const variantField = hasRegion === true || lengths[regionField] === 0 ? regionField + 1 : regionField;
            const baseName = hasKeywords === true ? name.slice(0, at) : name;
            let variantBegin = name.length;

            if (lengths[variantField] > 0) {
                variantBegin = starts[variantField];
            } else if (hasKeywords === true) {
                variantBegin = at;
            }
            locale = {
                name,
                language: name.slice(0, lengths[0]),
                script: hasScript === true ? name.slice(starts[1], starts[1] + 4) : '',
                region: hasRegion === true ? name.slice(starts[regionField], starts[regionField] + lengths[regionField]) : '',
                variant: variantBegin === 0 ? '' : baseName.slice(variantBegin),
                bogus: false,
            };
        }
    }

    return locale;
}

/**
 * The language of an identifier, as `uloc_getLanguage()` gives it. `null` is an identifier ICU refuses.
 */
export function icuLanguage(localeId: string): string | null {
    const language = languageSubtag(localeId);

    return language === null ? null : language.value;
}
