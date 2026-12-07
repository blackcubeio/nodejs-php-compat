/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { IcuLikelySubtags, icuLikelySubtags } from './icu-likely-subtags';
import { icuLocale, IIcuLocale } from './icu-locale';
import {
    icuDistanceIndex,
    IcuLocaleDistance,
    icuLocaleDistance,
    icuShiftDistance,
    icuShiftedDistance,
} from './icu-locale-distance';
import { ICU_EXPLICIT_LSR, icuLsr, IIcuLsr, isIcuLsrEquivalent } from './icu-locale-tables';

/**
 * The choice of a supported locale for a list of desired ones, as `LocaleMatcher` of ICU 78.3 makes it
 * (`localematcher.cpp`), and the reading of an `Accept-Language` header as its `LocalePriorityList` does it
 * (`localeprioritylist.cpp`).
 *
 * This file is a port of ICU code: Copyright © 2016-2025 Unicode, Inc., Unicode License V3 — see LICENSE-ICU.md.
 */

/**
 * A locale of the header with its weight, 0 to 1000, and its rank in the header.
 */
interface IIcuLocaleWeight {
    locale: IIcuLocale | null;
    weight: number;
    index: number;
}

const WEIGHT_ONE = 1000;
const TAG_END = /[ ,;]/;
const SPACES = /^ */;
const QUALITY = /^; *q *= *([01])(?:\.([0-9]*))?/;
const ORDER_DEFAULT = 1;
const ORDER_PARADIGM = 2;
const ORDER_OTHER = 3;

function skipSpaces(text: string, position: number): number {
    return position + (SPACES.exec(text.slice(position)) ?? [''])[0].length;
}

/**
 * A weight in thousandths: three decimals are read, the fourth one rounds, the others are left out. More than
 * one is not a weight.
 */
function weight(unit: string, decimals: string): number {
    const thousandths = Number.parseInt(unit, 10) * WEIGHT_ONE
        + Number.parseInt(decimals.slice(0, 3).padEnd(3, '0'), 10)
        + (decimals.length > 3 && decimals.charAt(3) >= '5' ? 1 : 0);

    return thousandths <= WEIGHT_ONE ? thousandths : -1;
}

/**
 * The locales of an `Accept-Language` header, the heaviest first, those of the same weight in the order of the
 * header. A locale given twice is kept at its last place; a weight of zero takes it away. `null` is a header ICU
 * refuses: a tag that is no locale, a weight that is not one, anything after them.
 */
export function icuLocalePriorityList(header: string, defaultLocale: string): IIcuLocale[] | null {
    const list: IIcuLocaleWeight[] = [];
    const indexes = new Map<string, number>();
    let position = skipSpaces(header, 0);
    let hasWeights = false;
    let failed = false;

    while (failed === false && position < header.length) {
        if (header.charAt(position) === ',') {
            position = skipSpaces(header, position + 1);
        } else {
            const tagEnd = header.slice(position).search(TAG_END);
            const tag = tagEnd < 0 ? header.slice(position) : header.slice(position, position + tagEnd);
            const locale = icuLocale(tag, defaultLocale);
            const afterTag = skipSpaces(header, position + tag.length);
            const quality = header.charAt(afterTag) === ';' ? QUALITY.exec(header.slice(afterTag)) : null;
            const localeWeight = quality === null ? WEIGHT_ONE : weight(quality[1], quality[2] ?? '');
            const afterWeight = quality === null ? afterTag : skipSpaces(header, afterTag + quality[0].length);

            if (
                tag === ''
                || locale.bogus === true
                || localeWeight < 0
                || (afterWeight < header.length && header.charAt(afterWeight) !== ',')
            ) {
                failed = true;
            } else {
                const known = indexes.get(locale.name);

                if (known !== undefined) {
                    list[known] = { locale: null, weight: 0, index: known };
                    indexes.delete(locale.name);
                }
                if (localeWeight > 0) {
                    indexes.set(locale.name, list.length);
                    list.push({ locale, weight: localeWeight, index: list.length });
                    hasWeights = hasWeights === true || localeWeight < WEIGHT_ONE;
                }
                position = skipSpaces(header, afterWeight + 1);
            }
        }
    }
    if (indexes.size > 1 && hasWeights === true) {
        list.sort((left, right) => (right.weight !== left.weight ? right.weight - left.weight : left.index - right.index));
    }

    return failed === true
        ? null
        : list.reduce((locales: IIcuLocale[], item) => (item.locale === null ? locales : [...locales, item.locale]), []);
}

export class IcuLocaleMatcher {
    protected readonly supportedLsrs: IIcuLsr[] = [];

    protected readonly supportedIndexes: number[] = [];

    protected readonly supportedLsrToIndex = new Map<string, number>();

    protected readonly thresholdDistance: number;

    protected readonly demotionPerDesiredLocale: number;

    /**
     * The supported locales are matched in this order: the first one, which is the default, and the ones that are
     * the same once maximized; the paradigm locales; the others.
     */
    constructor(
        protected readonly supportedLocales: IIcuLocale[],
        protected readonly likelySubtags: IcuLikelySubtags,
        protected readonly localeDistance: IcuLocaleDistance,
    ) {
        const lsrs = supportedLocales.map((locale) => this.maximalLsr(locale));
        const orders = lsrs.map((lsr, index) => {
            let order = ORDER_OTHER;

            if (index === 0 || isIcuLsrEquivalent(lsr, lsrs[0]) === true) {
                order = ORDER_DEFAULT;
            } else if (localeDistance.isParadigmLsr(lsr) === true) {
                order = ORDER_PARADIGM;
            }

            return order;
        });

        for (const wanted of [ORDER_DEFAULT, ORDER_PARADIGM, ORDER_OTHER]) {
            lsrs.forEach((lsr, index) => {
                if (orders[index] === wanted && this.supportedLsrToIndex.has(this.key(lsr)) === false) {
                    this.supportedLsrToIndex.set(this.key(lsr), index);
                    this.supportedLsrs.push(lsr);
                    this.supportedIndexes.push(index);
                }
            });
        }
        this.demotionPerDesiredLocale = localeDistance.defaultDemotionPerDesiredLocale;
        this.thresholdDistance = localeDistance.defaultScriptDistance;
    }

    /**
     * The supported locale the best for desired ones, the first having the most weight: one that is the same once
     * maximized is taken at once; otherwise the nearest one, each further desired locale having to be nearer than
     * the one before by more than a region. `null` when none is near enough.
     */
    bestMatch(desiredLocales: IIcuLocale[]): IIcuLocale | null {
        let bestShiftedDistance = icuShiftDistance(this.thresholdDistance);
        let supportedIndex = -1;
        let desiredIndex = 0;
        let matches = desiredLocales.length > 0;

        while (matches === true) {
            const desiredLsr = this.maximalLsr(desiredLocales[desiredIndex]);
            const same = this.supportedLsrToIndex.get(this.key(desiredLsr));

            if (same !== undefined) {
                supportedIndex = same;
                matches = false;
            } else {
                const bestIndexAndDistance = this.localeDistance.bestIndexAndDistance(desiredLsr, this.supportedLsrs, bestShiftedDistance);

                if (bestIndexAndDistance >= 0) {
                    bestShiftedDistance = icuShiftedDistance(bestIndexAndDistance);
                    supportedIndex = this.supportedIndexes[icuDistanceIndex(bestIndexAndDistance)];
                }
                bestShiftedDistance -= icuShiftDistance(this.demotionPerDesiredLocale);
                desiredIndex += 1;
                matches = bestShiftedDistance > 0 && desiredIndex < desiredLocales.length;
            }
        }

        return supportedIndex < 0 ? null : this.supportedLocales[supportedIndex];
    }

    /**
     * A locale with its likely subtags; `und` for one that is none.
     */
    protected maximalLsr(locale: IIcuLocale): IIcuLsr {
        return locale.bogus === true || locale.name === ''
            ? icuLsr('und', '', '', ICU_EXPLICIT_LSR)
            : this.likelySubtags.maximizeLocale(locale);
    }

    /**
     * What two maximized locales share when they are the same one, flags included.
     */
    protected key(lsr: IIcuLsr): string {
        return JSON.stringify([lsr.language, lsr.script, lsr.regionIndex > 0 ? lsr.regionIndex : lsr.region, lsr.flags]);
    }
}

/**
 * The matcher of locales given by their identifiers.
 */
export function icuLocaleMatcher(supportedLocales: string[], defaultLocale: string): IcuLocaleMatcher {
    return new IcuLocaleMatcher(
        supportedLocales.map((localeId) => icuLocale(localeId, defaultLocale)),
        icuLikelySubtags(),
        icuLocaleDistance(),
    );
}
