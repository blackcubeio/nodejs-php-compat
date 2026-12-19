/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { hasIcuTrieNext, hasIcuTrieValue, IcuBytesTrie, IcuTrieResult, IIcuTrieState } from './icu-bytes-trie';
import { IcuLikelySubtags, icuLikelySubtags } from './icu-likely-subtags';
import { ICU_EXPLICIT_LSR, icuLocaleTables, icuLsr, IIcuLocaleTables, IIcuLsr, isIcuLsrEquivalent } from './icu-locale-tables';

/**
 * The distance between a desired locale and the supported ones, as `LocaleDistance` of ICU 78.3 measures it
 * (`locdistance.cpp`): language, then script, then region, each from the rules of CLDR kept in a trie.
 *
 * A distance goes with three more bits for what is smaller than one, and with the index of the supported locale
 * above them.
 *
 * This file is a port of ICU code: Copyright © 2016-2025 Unicode, Inc., Unicode License V3 — see LICENSE-ICU.md.
 */

const END_OF_SUBTAG = 0x80;
const DISTANCE_SKIP_SCRIPT = 0x80;
const DISTANCE_IS_FINAL = 0x100;
const DISTANCE_IS_FINAL_OR_SKIP_SCRIPT = DISTANCE_IS_FINAL | DISTANCE_SKIP_SCRIPT;
const ABOVE_THRESHOLD = 100;
const DISTANCE_SHIFT = 3;
const DISTANCE_FRACTION_MASK = 7;
const INDEX_SHIFT = 10;
const DISTANCE_MASK = 0x3ff;
const INDEX_NEG_1 = -1024;
const DEMOTION_THRESHOLD = 50;
const STAR = 0x2a;
const TOO_FAR = -1;

let localeDistance: IcuLocaleDistance | null = null;

export function icuShiftDistance(distance: number): number {
    return distance << DISTANCE_SHIFT;
}

export function icuShiftedDistance(indexAndDistance: number): number {
    return indexAndDistance & DISTANCE_MASK;
}

export function icuDistanceFloor(indexAndDistance: number): number {
    return (indexAndDistance & DISTANCE_MASK) >> DISTANCE_SHIFT;
}

export function icuDistanceIndex(indexAndDistance: number): number {
    return indexAndDistance >> INDEX_SHIFT;
}

export class IcuLocaleDistance {
    /**
     * What a desired locale costs the ones that follow it in the list: the distance between two unrelated
     * Englishes.
     */
    readonly defaultDemotionPerDesiredLocale: number;

    constructor(protected readonly tables: IIcuLocaleTables, protected readonly likelySubtags: IcuLikelySubtags) {
        this.defaultDemotionPerDesiredLocale = icuDistanceFloor(this.bestIndexAndDistance(
            icuLsr('en', 'Latn', 'US', ICU_EXPLICIT_LSR),
            [icuLsr('en', 'Latn', 'GB', ICU_EXPLICIT_LSR)],
            icuShiftDistance(DEMOTION_THRESHOLD),
        ));
    }

    get defaultScriptDistance(): number {
        return this.tables.defaultScriptDistance;
    }

    isParadigmLsr(lsr: IIcuLsr): boolean {
        return this.tables.paradigmLsrs.some((paradigm) => isIcuLsrEquivalent(lsr, paradigm));
    }

    /**
     * The supported locale the nearest to a desired one, under a threshold: its index and its distance, or a
     * negative number when none is near enough. Of two locales at the same distance the likelier one is kept.
     */
    bestIndexAndDistance(desired: IIcuLsr, supportedLsrs: IIcuLsr[], threshold: number): number {
        const trie = new IcuBytesTrie(this.tables.distanceTrie);
        const desiredLanguageDistance = this.trieNext(trie, desired.language, false);
        const desiredLanguageState = trie.getState();
        let shiftedThreshold = threshold;
        let bestIndex = -1;
        let bestLikelyInfo = -1;
        let exactIndex = -1;
        let index = 0;

        while (exactIndex < 0 && index < supportedLsrs.length) {
            const supported = supportedLsrs[index];
            const distance = this.distance(
                trie.resetToState(desiredLanguageState),
                desired,
                supported,
                desiredLanguageDistance,
                (shiftedThreshold + DISTANCE_FRACTION_MASK) >> DISTANCE_SHIFT,
            );
            const shiftedDistance = distance === 0 ? desired.flags ^ supported.flags : icuShiftDistance(distance);

            if (distance !== TOO_FAR && shiftedDistance === 0) {
                exactIndex = index;
            } else if (distance !== TOO_FAR && shiftedDistance < shiftedThreshold) {
                bestIndex = index;
                shiftedThreshold = shiftedDistance;
                bestLikelyInfo = -1;
            } else if (distance > 0 && shiftedDistance === shiftedThreshold && bestIndex >= 0) {
                bestLikelyInfo = this.likelySubtags.compareLikely(supported, supportedLsrs[bestIndex], bestLikelyInfo);
                if ((bestLikelyInfo & 1) !== 0) {
                    bestIndex = index;
                }
            }
            index += 1;
        }

        let indexAndDistance = INDEX_NEG_1 | icuShiftDistance(ABOVE_THRESHOLD);

        if (exactIndex >= 0) {
            indexAndDistance = exactIndex << INDEX_SHIFT;
        } else if (bestIndex >= 0) {
            indexAndDistance = (bestIndex << INDEX_SHIFT) | shiftedThreshold;
        }

        return indexAndDistance;
    }

    /**
     * The distance between a desired locale and a supported one, the trie being where the desired language left
     * it; -1 once it is above the threshold.
     */
    protected distance(trie: IcuBytesTrie, desired: IIcuLsr, supported: IIcuLsr, desiredLanguageDistance: number, roundedThreshold: number): number {
        let distance = desiredLanguageDistance >= 0 ? this.trieNext(trie, supported.language, true) : desiredLanguageDistance;
        let flags = 0;
        let star = false;

        if (distance >= 0) {
            flags = distance & DISTANCE_IS_FINAL_OR_SKIP_SCRIPT;
            distance &= ~DISTANCE_IS_FINAL_OR_SKIP_SCRIPT;
        } else {
            distance = desired.language === supported.language ? 0 : this.tables.defaultLanguageDistance;
            star = true;
        }

        if (distance > roundedThreshold) {
            distance = TOO_FAR;
        } else if (star === true || flags !== 0) {
            distance += desired.script === supported.script ? 0 : this.tables.defaultScriptDistance;
        } else {
            const scriptDistance = this.scriptDistance(trie, trie.getState(), desired.script, supported.script);

            flags = scriptDistance & DISTANCE_IS_FINAL;
            distance += scriptDistance & ~DISTANCE_IS_FINAL;
        }

        if (distance > roundedThreshold) {
            distance = TOO_FAR;
        } else if (distance !== TOO_FAR && desired.region !== supported.region) {
            if (star === true || (flags & DISTANCE_IS_FINAL) !== 0) {
                distance += this.tables.defaultRegionDistance;
            } else if (this.tables.minRegionDistance > roundedThreshold - distance) {
                distance = TOO_FAR;
            } else {
                distance += this.regionPartitionsDistance(
                    trie,
                    trie.getState(),
                    this.partitions(desired),
                    this.partitions(supported),
                    roundedThreshold - distance,
                );
            }
        }

        return distance;
    }

    /**
     * The partitions a region belongs to, one character each.
     */
    protected partitions(lsr: IIcuLsr): string {
        return this.tables.partitions[this.tables.regionToPartitions[lsr.regionIndex]];
    }

    protected scriptDistance(trie: IcuBytesTrie, startState: IIcuTrieState, desired: string, supported: string): number {
        let distance = this.trieNext(trie, desired, false);

        if (distance >= 0) {
            distance = this.trieNext(trie, supported, true);
        }
        if (distance < 0) {
            const result = trie.resetToState(startState).next(STAR);

            distance = desired === supported ? 0 : trie.getValue();
            if (result === IcuTrieResult.FINAL_VALUE) {
                distance |= DISTANCE_IS_FINAL;
            }
        }

        return distance;
    }

    /**
     * The distance between the partitions of two regions: the largest one of all the pairs, the rule for any
     * region being read once only. It stops at the first distance above the threshold.
     */
    protected regionPartitionsDistance(trie: IcuBytesTrie, startState: IIcuTrieState, desiredPartitions: string, supportedPartitions: string, threshold: number): number {
        let regionDistance = 0;
        let star = false;
        let desiredIndex = 0;

        while (regionDistance <= threshold && desiredIndex < desiredPartitions.length) {
            let supportedIndex = 0;
            let pairDistance = 0;

            if (hasIcuTrieNext(trie.resetToState(startState).next(desiredPartitions.charCodeAt(desiredIndex) | END_OF_SUBTAG)) === true) {
                const desiredState = trie.getState();

                while (regionDistance <= threshold && supportedIndex < supportedPartitions.length) {
                    if (hasIcuTrieValue(trie.resetToState(desiredState).next(supportedPartitions.charCodeAt(supportedIndex) | END_OF_SUBTAG)) === true) {
                        pairDistance = trie.getValue();
                    } else if (star === true) {
                        pairDistance = 0;
                    } else {
                        pairDistance = this.fallbackRegionDistance(trie, startState);
                        star = true;
                    }
                    regionDistance = Math.max(regionDistance, pairDistance);
                    supportedIndex += 1;
                }
            } else if (star === false) {
                regionDistance = Math.max(regionDistance, this.fallbackRegionDistance(trie, startState));
                star = true;
            }
            desiredIndex += 1;
        }

        return regionDistance;
    }

    protected fallbackRegionDistance(trie: IcuBytesTrie, startState: IIcuTrieState): number {
        trie.resetToState(startState).next(STAR);

        return trie.getValue();
    }

    /**
     * What the trie has for a subtag: with a value wanted, the value and whether it is final, or -1; otherwise 0
     * when more may follow, or -1.
     */
    protected trieNext(trie: IcuBytesTrie, subtag: string, wantValue: boolean): number {
        const last = subtag.length - 1;
        let index = 0;
        let matched = subtag !== '';
        let value = -1;

        while (matched === true && index < last) {
            matched = hasIcuTrieNext(trie.next(subtag.charCodeAt(index)));
            index += 1;
        }
        if (matched === true) {
            const result = trie.next(subtag.charCodeAt(last) | END_OF_SUBTAG);

            if (wantValue === true && hasIcuTrieValue(result) === true) {
                value = trie.getValue() | (result === IcuTrieResult.FINAL_VALUE ? DISTANCE_IS_FINAL : 0);
            } else if (wantValue === false && hasIcuTrieNext(result) === true) {
                value = 0;
            }
        }

        return value;
    }
}

/**
 * The locale distances of the data of ICU.
 */
export function icuLocaleDistance(): IcuLocaleDistance {
    if (localeDistance === null) {
        localeDistance = new IcuLocaleDistance(icuLocaleTables(), icuLikelySubtags());
    }

    return localeDistance;
}
