/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * Writes `src/icu-locale-data.ts` from what PHP read of its ICU (`measure-icu-lang-info.php`) and from the code
 * tables of ICU: `uloc.cpp` and `uloc_tag.cpp` of `icu4c/source/common`, in the version of ICU the PHP runs on.
 * Usage: node tools/generate-icu-locale-data.mjs <icu-lang-info.json> <uloc.cpp> <uloc_tag.cpp> src/icu-locale-data.ts
 */

import { readFileSync, writeFileSync } from 'node:fs';

const [, , jsonPath, ulocPath, ulocTagPath, outPath] = process.argv;
const data = JSON.parse(readFileSync(jsonPath, 'utf8'));
const WIDTH = 108;
const SPECIAL_TYPES = ['CODEPOINTS', 'REORDER_CODE', 'RG_KEY_VALUE'];
const EXTENSION_TYPE = /^[0-9a-z]{2,8}(-[0-9a-z]{2,8})*$/;
let uloc = readFileSync(ulocPath, 'utf8');

/**
 * The keys and the types of the `-u-` extension, as `initFromResourceBundle()` of uloc_keytype.cpp fills its maps:
 * a key or a type is found by its legacy name, its BCP 47 name or an alias, whatever the case, and gives its legacy
 * name. Only what an extension can spell is kept (2 to 8 letters or digits, joined by hyphens), and only where the
 * legacy name is not the spelling itself.
 */
function keywordTables(keyTypeData) {
    const typeMap = new Map(keyTypeData.typeMap);
    const typeAlias = new Map(keyTypeData.typeAlias);
    const bcpTypeAlias = new Map(keyTypeData.bcpTypeAlias);
    const keys = [];
    const types = [];

    for (const [legacyKey, bcpValue] of keyTypeData.keyMap) {
        const bcpKey = bcpValue !== '' ? bcpValue : legacyKey;
        const isTimezone = legacyKey === 'timezone';
        const legacyTypes = new Map();

        if (typeMap.has(legacyKey) === false) {
            throw new Error(`Key ${legacyKey} has no type map`);
        }
        for (const [rawLegacyType, bcpTypeValue] of typeMap.get(legacyKey)) {
            if (SPECIAL_TYPES.includes(rawLegacyType) === false) {
                const legacyType = isTimezone === true ? rawLegacyType.replaceAll(':', '/') : rawLegacyType;
                const bcpType = bcpTypeValue !== '' ? bcpTypeValue : legacyType;

                legacyTypes.set(legacyType.toLowerCase(), legacyType);
                legacyTypes.set(bcpType.toLowerCase(), legacyType);
                for (const [from, to] of typeAlias.get(legacyKey) ?? []) {
                    if (to === legacyType) {
                        legacyTypes.set((isTimezone === true ? from.replaceAll(':', '/') : from).toLowerCase(), legacyType);
                    }
                }
                for (const [from, to] of bcpTypeAlias.get(bcpKey) ?? []) {
                    if (to === bcpType) {
                        legacyTypes.set(from.toLowerCase(), legacyType);
                    }
                }
            }
        }

        if (bcpKey !== legacyKey) {
            keys.push(`${bcpKey}=${legacyKey}`);
        }
        for (const [spelling, legacyType] of legacyTypes) {
            if (EXTENSION_TYPE.test(spelling) === true && spelling !== legacyType) {
                types.push(`${legacyKey}:${spelling}=${legacyType}`);
            }
        }
    }

    return { keys, types };
}

function table(name) {
    const start = uloc.indexOf(`constexpr const char* ${name}[] = {`);

    if (start < 0) {
        throw new Error(`Table ${name} not found`);
    }

    const body = uloc
        .slice(uloc.indexOf('{', start) + 1, uloc.indexOf('};', start))
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');

    return [...body.matchAll(/"([^"]*)"|nullptr/g)].map((match) => match[1] ?? null);
}

function shortCodes(shortName, longName) {
    const short = table(shortName);
    const long = table(longName);
    const seen = new Set();
    const pairs = [];

    if (short.length !== long.length) {
        throw new Error(`${shortName} and ${longName} do not have the same length`);
    }

    long.forEach((code, index) => {
        if (code !== null && seen.has(code) === false) {
            seen.add(code);

            if (short[index] === null) {
                throw new Error(`${longName} ${code} has no code in ${shortName}`);
            }
            if (short[index] !== code) {
                pairs.push(`${code}=${short[index]}`);
            }
        }
    });

    return pairs;
}

function packed(items) {
    const lines = [];
    let line = '';

    for (const item of items) {
        if (/[ '\\]/.test(item) === true) {
            throw new Error(`Item ${item} cannot be packed`);
        }
        if (line !== '' && line.length + 1 + item.length > WIDTH) {
            lines.push(line);
            line = '';
        }

        line = line === '' ? item : `${line} ${item}`;
    }
    if (line !== '') {
        lines.push(line);
    }

    return lines.map((text) => `    '${text}',`).join('\n');
}

function sliced(text) {
    const lines = [];

    for (let position = 0; position < text.length; position += WIDTH) {
        lines.push(`    '${text.slice(position, position + WIDTH)}',`);
    }

    return lines.join('\n');
}

function pairs(items) {
    const joined = [];

    for (let index = 0; index < items.length; index += 2) {
        joined.push(`${items[index]}=${items[index + 1]}`);
    }

    return joined;
}

const lsr = ([language, script, region]) => `${language}-${script}-${region}`;
const languages = shortCodes('LANGUAGES', 'LANGUAGES_3');
const countries = shortCodes('COUNTRIES', 'COUNTRIES_3');
uloc = readFileSync(ulocTagPath, 'utf8');
const legacy = pairs(table('LEGACY'));
const redundant = pairs(table('REDUNDANT'));
const keywords = keywordTables(data.keyTypeData);

const content = `/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * The data ICU ${data.icu} reads and matches locales with, behind \`Locale::acceptFromHttp()\` of PHP: the \`langInfo\`
 * resource bundle as PHP ${data.php} read it from its ICU (likely subtags, locale distances), the locales ICU has
 * data for, the three-letter codes \`uloc.cpp\` brings to two letters, the legacy and redundant tags of
 * \`uloc_tag.cpp\`, and the keys and types of the \`keyTypeData\` resource bundle.
 *
 * This file holds data of ICU: Copyright © 2016-2025 Unicode, Inc., Unicode License V3 — see LICENSE-ICU.md.
 */

/** The version of ICU the data come from. */
export const ICU_DATA_VERSION = '${data.icuData}';

/** The ${data.locales.length} locales ICU has data for, in its order: the ones a header is matched with. */
export const ICU_AVAILABLE_LOCALES = [
${packed(data.locales)}
];

/** The ${languages.length} three-letter language codes read as their two-letter code. */
export const ICU_LANGUAGE_CODES = [
${packed(languages)}
];

/** The ${countries.length} three-letter region codes read as their two-letter code. */
export const ICU_REGION_CODES = [
${packed(countries)}
];

/** The ${legacy.length} legacy language tags of BCP 47 read as their preferred tag. */
export const ICU_LEGACY_TAGS = [
${packed(legacy)}
];

/** The ${redundant.length} redundant language tags of BCP 47 read as their preferred tag. */
export const ICU_REDUNDANT_TAGS = [
${packed(redundant)}
];

/** The ${keywords.keys.length} keys of the \`-u-\` extension read as their legacy keyword. */
export const ICU_KEYWORD_KEYS = [
${packed(keywords.keys)}
];

/** The ${keywords.types.length} types of the \`-u-\` extension read as their legacy value, each under its legacy keyword. */
export const ICU_KEYWORD_TYPES = [
${packed(keywords.types)}
];

/** The ${data.likely.languageAliases.length / 2} languages the likely subtags know under another code. */
export const ICU_LANGUAGE_ALIASES = [
${packed(pairs(data.likely.languageAliases))}
];

/** The ${data.likely.regionAliases.length / 2} regions the likely subtags know under another code. */
export const ICU_REGION_ALIASES = [
${packed(pairs(data.likely.regionAliases))}
];

/** The ${data.likely.lsrs.length} likely locales, language-script-region: a value of the likely subtags trie is an index here. */
export const ICU_LIKELY_LSRS = [
${packed(data.likely.lsrs.map(lsr))}
];

/** The likely subtags trie, ${Buffer.from(data.likely.trie, 'base64').length} bytes in base64. */
export const ICU_LIKELY_TRIE = [
${sliced(data.likely.trie)}
];

/** Default language, script and region distances, and the smallest region distance. */
export const ICU_DISTANCES = [${data.match.distances.join(', ')}];

/** The paradigm locales, language-script-region: the first ones a locale is matched with. */
export const ICU_PARADIGM_LSRS = ['${data.match.paradigms.map(lsr).join("', '")}'];

/** The partitions of the regions: each character is a partition. */
export const ICU_PARTITIONS = ['${data.match.partitions.join("', '")}'];

/** For each region index, the index of its partitions: ${Buffer.from(data.match.regionToPartitions, 'base64').length} bytes in base64. */
export const ICU_REGION_TO_PARTITIONS = [
${sliced(data.match.regionToPartitions)}
];

/** The locale distances trie, ${Buffer.from(data.match.trie, 'base64').length} bytes in base64. */
export const ICU_DISTANCE_TRIE = [
${sliced(data.match.trie)}
];
`;

writeFileSync(outPath, content);
console.log(`${outPath}: ${content.length} characters, ${languages.length} languages, ${countries.length} regions`);
