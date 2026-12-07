/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { icuTrieBytes } from './icu-bytes-trie';
import {
    ICU_AVAILABLE_LOCALES,
    ICU_DISTANCE_TRIE,
    ICU_DISTANCES,
    ICU_KEYWORD_KEYS,
    ICU_KEYWORD_TYPES,
    ICU_LANGUAGE_ALIASES,
    ICU_LANGUAGE_CODES,
    ICU_LEGACY_TAGS,
    ICU_LIKELY_LSRS,
    ICU_LIKELY_TRIE,
    ICU_PARADIGM_LSRS,
    ICU_PARTITIONS,
    ICU_REDUNDANT_TAGS,
    ICU_REGION_ALIASES,
    ICU_REGION_CODES,
    ICU_REGION_TO_PARTITIONS,
} from './icu-locale-data';

/**
 * A language, a script and a region, as `LSR` of ICU holds them (`lsr.cpp`): the region with its index in the table
 * of partitions, and the flags saying which of the three were written and which were added.
 *
 * This file is a port of ICU code: Copyright © 2016-2025 Unicode, Inc., Unicode License V3 — see LICENSE-ICU.md.
 */
export interface IIcuLsr {
    language: string;
    script: string;
    region: string;
    regionIndex: number;
    flags: number;
}

/**
 * The data of ICU, read once.
 */
export interface IIcuLocaleTables {
    availableLocales: string[];
    languageCodes: Map<string, string>;
    regionCodes: Map<string, string>;
    legacyTags: Array<[string, string]>;
    redundantTags: Array<[string, string]>;
    keywordKeys: Map<string, string>;
    keywordTypes: Map<string, string>;
    languageAliases: Map<string, string>;
    regionAliases: Map<string, string>;
    likelyLsrs: IIcuLsr[];
    likelyTrie: Uint8Array;
    defaultLanguageDistance: number;
    defaultScriptDistance: number;
    defaultRegionDistance: number;
    minRegionDistance: number;
    paradigmLsrs: IIcuLsr[];
    partitions: string[];
    regionToPartitions: Uint8Array;
    distanceTrie: Uint8Array;
}

export const ICU_EXPLICIT_LSR = 7;
export const ICU_EXPLICIT_LANGUAGE = 4;
export const ICU_EXPLICIT_SCRIPT = 2;
export const ICU_EXPLICIT_REGION = 1;
export const ICU_IMPLICIT_LSR = 0;

const DIGITS_REGION = /^[0-9]{3}$/;
const LETTERS_REGION = /^[A-Z]{2}$/;
const UPPER_A = 65;

let tables: IIcuLocaleTables | null = null;

/**
 * The index of a region in the table of partitions: 1 to 1000 for three digits, 1001 and above for two capital
 * letters, 0 for anything else.
 */
function regionIndex(region: string): number {
    let index = 0;

    if (DIGITS_REGION.test(region) === true) {
        index = Number.parseInt(region, 10) + 1;
    } else if (LETTERS_REGION.test(region) === true) {
        index = 26 * (region.charCodeAt(0) - UPPER_A) + (region.charCodeAt(1) - UPPER_A) + 1001;
    }

    return index;
}

/**
 * A language, a script and a region with their flags.
 */
export function icuLsr(language: string, script: string, region: string, flags: number): IIcuLsr {
    return { language, script, region, regionIndex: regionIndex(region), flags };
}

/**
 * Whether two of them are the same but for their flags.
 */
export function isIcuLsrEquivalent(lsr: IIcuLsr, other: IIcuLsr): boolean {
    return lsr.language === other.language
        && lsr.script === other.script
        && lsr.regionIndex === other.regionIndex
        && (lsr.regionIndex > 0 || lsr.region === other.region);
}

function items(lines: string[]): string[] {
    return lines.join(' ').split(' ');
}

function pairs(lines: string[]): Array<[string, string]> {
    return items(lines).map((item): [string, string] => {
        const assign = item.indexOf('=');

        return [item.slice(0, assign), item.slice(assign + 1)];
    });
}

function lsrs(written: string[]): IIcuLsr[] {
    return written.map((item) => {
        const [language, script, region] = item.split('-');

        return icuLsr(language, script, region, ICU_IMPLICIT_LSR);
    });
}

/**
 * The data of ICU the locales are read and matched with.
 */
export function icuLocaleTables(): IIcuLocaleTables {
    if (tables === null) {
        tables = {
            availableLocales: items(ICU_AVAILABLE_LOCALES),
            languageCodes: new Map(pairs(ICU_LANGUAGE_CODES)),
            regionCodes: new Map(pairs(ICU_REGION_CODES)),
            legacyTags: pairs(ICU_LEGACY_TAGS),
            redundantTags: pairs(ICU_REDUNDANT_TAGS),
            keywordKeys: new Map(pairs(ICU_KEYWORD_KEYS)),
            keywordTypes: new Map(pairs(ICU_KEYWORD_TYPES)),
            languageAliases: new Map(pairs(ICU_LANGUAGE_ALIASES)),
            regionAliases: new Map(pairs(ICU_REGION_ALIASES)),
            likelyLsrs: lsrs(items(ICU_LIKELY_LSRS)),
            likelyTrie: icuTrieBytes(ICU_LIKELY_TRIE),
            defaultLanguageDistance: ICU_DISTANCES[0],
            defaultScriptDistance: ICU_DISTANCES[1],
            defaultRegionDistance: ICU_DISTANCES[2],
            minRegionDistance: ICU_DISTANCES[3],
            paradigmLsrs: lsrs(ICU_PARADIGM_LSRS),
            partitions: ICU_PARTITIONS,
            regionToPartitions: icuTrieBytes(ICU_REGION_TO_PARTITIONS),
            distanceTrie: icuTrieBytes(ICU_DISTANCE_TRIE),
        };
    }

    return tables;
}
