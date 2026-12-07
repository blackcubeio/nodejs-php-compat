/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { hasIcuTrieNext, IcuBytesTrie, IcuTrieResult, IIcuTrieState } from './icu-bytes-trie';
import { IIcuLocale } from './icu-locale';
import {
    ICU_EXPLICIT_LANGUAGE,
    ICU_EXPLICIT_LSR,
    ICU_EXPLICIT_REGION,
    ICU_EXPLICIT_SCRIPT,
    icuLocaleTables,
    icuLsr,
    IIcuLocaleTables,
    IIcuLsr,
} from './icu-locale-tables';

/**
 * The likely subtags of a locale, as `LikelySubtags` of ICU 78.3 adds them (`loclikelysubtags.cpp`): `fr` is
 * `fr-Latn-FR`, `zh-TW` is `zh-Hant-TW`. A locale is matched in this maximized form.
 *
 * This file is a port of ICU code: Copyright © 2016-2025 Unicode, Inc., Unicode License V3 — see LICENSE-ICU.md.
 */

const SKIP_SCRIPT = 1;
const STAR = 0x2a;
const LAST_BYTE = 0x80;
const LOWER_A = 0x61;
const LOWER_Z = 0x7a;
const NOT_BETTER = -4;
const PSEUDO_PREFIXES = new Map([['A', '\''], ['B', '+'], ['C', ',']]);
const PSEUDO_VARIANTS = new Map([['PSACCENT', 'A'], ['PSBIDI', 'B'], ['PSCRACK', 'C']]);
const MACROREGIONS = new Set([
    '001', '002', '003', '005', '009', '011', '013', '014', '015', '017', '018', '019', '021', '029', '030', '034', '035',
    '039', '053', '054', '057', '061', '142', '143', '145', '150', '151', '154', '155', '202', '419', 'EU', 'EZ', 'QO', 'UN',
]);

let likelySubtags: IcuLikelySubtags | null = null;

export class IcuLikelySubtags {
    protected readonly undState: IIcuTrieState;

    protected readonly undZzzzState: IIcuTrieState;

    protected readonly defaultLsrIndex: number;

    protected readonly firstLetterStates = new Map<number, IIcuTrieState>();

    constructor(protected readonly tables: IIcuLocaleTables) {
        const trie = new IcuBytesTrie(tables.likelyTrie);

        trie.next(STAR);
        this.undState = trie.getState();
        trie.next(STAR);
        this.undZzzzState = trie.getState();
        trie.next(STAR);
        this.defaultLsrIndex = trie.getValue();
        trie.reset();
        for (let letter = LOWER_A; letter <= LOWER_Z; letter += 1) {
            if (trie.next(letter) === IcuTrieResult.NO_VALUE) {
                this.firstLetterStates.set(letter, trie.getState());
            }
            trie.reset();
        }
    }

    /**
     * A locale with its likely subtags. A private use tag (`x-…`) is itself.
     */
    maximizeLocale(locale: IIcuLocale): IIcuLsr {
        let lsr: IIcuLsr;

        if (locale.name.startsWith('@x=') === true) {
            lsr = icuLsr(locale.name, '', '', ICU_EXPLICIT_LSR);
        } else {
            lsr = this.maximizeSubtags(locale.language, locale.script, locale.region, locale.variant);
            if (lsr.language === '' && lsr.script === '' && lsr.region === '') {
                lsr = icuLsr(locale.language, locale.script, locale.region, ICU_EXPLICIT_LSR);
            }
        }

        return lsr;
    }

    /**
     * Which of two locales at the same distance is the likelier one: bit 0 of what is given back is set when the
     * first is. What is given back goes to the next comparison of the same locale.
     */
    compareLikely(lsr: IIcuLsr, other: IIcuLsr, previous: number): number {
        let likelyInfo = previous;

        if (lsr.language !== other.language) {
            likelyInfo = NOT_BETTER;
        } else if (lsr.script !== other.script) {
            if (likelyInfo < 0 || (likelyInfo & 2) !== 0) {
                likelyInfo = this.likelyIndex(lsr.language, '') << 2;
            }
            likelyInfo = lsr.script === this.tables.likelyLsrs[likelyInfo >> 2].script ? likelyInfo | 1 : likelyInfo & ~1;
        } else if (lsr.region !== other.region) {
            if (likelyInfo < 0 || (likelyInfo & 2) === 0) {
                likelyInfo = (this.likelyIndex(lsr.language, lsr.region) << 2) | 2;
            }
            likelyInfo = lsr.region === this.tables.likelyLsrs[likelyInfo >> 2].region ? likelyInfo | 1 : likelyInfo & ~1;
        } else {
            likelyInfo &= ~1;
        }

        return likelyInfo;
    }

    /**
     * A pseudo locale (`en-XA`, `fr-PSCRACK`) is only itself; any other gets its likely subtags once its language
     * and its region are the ones the data know.
     */
    protected maximizeSubtags(language: string, script: string, region: string, variant: string): IIcuLsr {
        const regionPrefix = region.length === 2 && region.startsWith('X') === true ? PSEUDO_PREFIXES.get(region.charAt(1)) : undefined;
        const variantLetter = PSEUDO_VARIANTS.get(variant);
        let lsr: IIcuLsr;

        if (regionPrefix !== undefined) {
            lsr = this.pseudoLsr(regionPrefix, language, script, region, ICU_EXPLICIT_LSR);
        } else if (variantLetter !== undefined) {
            lsr = this.pseudoLsr(
                PSEUDO_PREFIXES.get(variantLetter) ?? '',
                language,
                script,
                region === '' ? `X${variantLetter}` : region,
                region === '' ? ICU_EXPLICIT_LANGUAGE | ICU_EXPLICIT_SCRIPT : ICU_EXPLICIT_LSR,
            );
        } else {
            lsr = this.maximize(
                this.tables.languageAliases.get(language) ?? language,
                script,
                this.tables.regionAliases.get(region) ?? region,
            );
        }

        return lsr;
    }

    protected pseudoLsr(prefix: string, language: string, script: string, region: string, flags: number): IIcuLsr {
        return icuLsr(`${prefix}${language}`, `${prefix}${script}`, region, flags);
    }

    protected maximize(givenLanguage: string, givenScript: string, givenRegion: string): IIcuLsr {
        const language = givenLanguage === 'und' ? '' : givenLanguage;
        const script = givenScript === 'Zzzz' ? '' : givenScript;
        const region = givenRegion === 'ZZ' ? '' : givenRegion;

        return language !== '' && script !== '' && region !== ''
            ? icuLsr(language, script, region, ICU_EXPLICIT_LSR)
            : this.complete(language, script, region);
    }

    /**
     * The subtags that are missing, looked up in the trie: language, then script, then region, each falling back to
     * its `*` when it is not there.
     */
    protected complete(language: string, script: string, region: string): IIcuLsr {
        const trie = new IcuBytesTrie(this.tables.likelyTrie);
        let value = this.languageValue(trie, language);
        let state: IIcuTrieState | null = null;
        let retainLanguage = true;
        let retainScript = true;
        let retainRegion = false;

        if (value >= 0) {
            retainLanguage = language !== '';
            state = trie.getState();
        } else {
            trie.resetToState(this.undState);
        }

        if (value > 0) {
            if (value === SKIP_SCRIPT) {
                value = 0;
            }
            retainScript = script !== '';
        } else {
            value = this.trieNext(trie, script, 0);
            if (value >= 0) {
                retainScript = script !== '';
                state = trie.getState();
            } else if (state === null) {
                trie.resetToState(this.undZzzzState);
            } else {
                trie.resetToState(state);
                value = this.trieNext(trie, '', 0);
                state = trie.getState();
            }
        }

        if (value > 0) {
            retainRegion = region !== '';
        } else {
            value = this.trieNext(trie, region, 0);
            if (value >= 0) {
                retainRegion = region !== '' && MACROREGIONS.has(region) === false;
            } else if (state === null) {
                retainRegion = true;
                value = this.defaultLsrIndex;
            } else {
                retainRegion = true;
                trie.resetToState(state);
                value = this.trieNext(trie, '', 0);
                if (value < 0) {
                    retainLanguage = language !== '';
                    retainScript = script !== '';
                    retainRegion = region !== '';
                    trie.resetToState(this.undState);
                    this.trieNext(trie, '', 0);

                    const undEmptyState = trie.getState();

                    value = this.trieNext(trie, region, 0);
                    if (value < 0) {
                        trie.resetToState(undEmptyState);
                        value = this.trieNext(trie, '', 0);
                    }
                }
            }
        }

        const likely = this.tables.likelyLsrs[value];

        return retainLanguage === false && retainScript === false && retainRegion === false
            ? icuLsr(likely.language, likely.script, likely.region, likely.flags)
            : icuLsr(
                retainLanguage === true ? (language === '' ? 'und' : language) : likely.language,
                retainScript === true ? script : likely.script,
                retainRegion === true ? region : likely.region,
                (retainLanguage === true ? ICU_EXPLICIT_LANGUAGE : 0)
                    + (retainScript === true ? ICU_EXPLICIT_SCRIPT : 0)
                    + (retainRegion === true ? ICU_EXPLICIT_REGION : 0),
            );
    }

    /**
     * The index of the likely locale of a language and a script.
     */
    protected likelyIndex(givenLanguage: string, givenScript: string): number {
        const language = givenLanguage === 'und' ? '' : givenLanguage;
        const script = givenScript === 'Zzzz' ? '' : givenScript;
        const trie = new IcuBytesTrie(this.tables.likelyTrie);
        let value = this.languageValue(trie, language);
        let hasState = false;

        if (value >= 0) {
            hasState = true;
        } else {
            trie.resetToState(this.undState);
        }

        if (value > 0) {
            if (value === SKIP_SCRIPT) {
                value = 0;
            }
        } else {
            const state = trie.getState();

            value = this.trieNext(trie, script, 0);
            if (value < 0 && hasState === false) {
                trie.resetToState(this.undZzzzState);
            } else if (value < 0) {
                trie.resetToState(state);
                value = this.trieNext(trie, '', 0);
            }
        }

        if (value <= 0) {
            value = this.trieNext(trie, '', 0);
        }

        return value;
    }

    /**
     * What the trie has for a language, the first letter read from the states kept at the start.
     */
    protected languageValue(trie: IcuBytesTrie, language: string): number {
        const firstLetterState = language.length >= 2 ? this.firstLetterStates.get(language.charCodeAt(0)) : undefined;

        return firstLetterState !== undefined
            ? this.trieNext(trie.resetToState(firstLetterState), language, 1)
            : this.trieNext(trie, language, 0);
    }

    /**
     * What the trie has for a subtag read from one of its bytes: -1 when it is not there, 0 when more is to be read,
     * 1 when the script is to be skipped, otherwise the index of a likely locale. No subtag is read as `*`.
     */
    protected trieNext(trie: IcuBytesTrie, subtag: string, start: number): number {
        const last = subtag.length - 1;
        let index = start;
        let matched = true;
        let result = IcuTrieResult.NO_MATCH;
        let value = -1;

        if (subtag.length === start) {
            result = trie.next(STAR);
        } else {
            while (matched === true && index < last) {
                matched = hasIcuTrieNext(trie.next(subtag.charCodeAt(index)));
                index += 1;
            }
            if (matched === true) {
                result = trie.next(subtag.charCodeAt(last) | LAST_BYTE);
            }
        }

        if (result === IcuTrieResult.NO_VALUE) {
            value = 0;
        } else if (result === IcuTrieResult.INTERMEDIATE_VALUE) {
            value = SKIP_SCRIPT;
        } else if (result === IcuTrieResult.FINAL_VALUE) {
            value = trie.getValue();
        }

        return value;
    }
}

/**
 * The likely subtags of the data of ICU.
 */
export function icuLikelySubtags(): IcuLikelySubtags {
    if (likelySubtags === null) {
        likelySubtags = new IcuLikelySubtags(icuLocaleTables());
    }

    return likelySubtags;
}
