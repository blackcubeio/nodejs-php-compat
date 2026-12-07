/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * The reading of a bytes trie of ICU, as `BytesTrie` of ICU 78.3 does it (`bytestrie.cpp`): the structure the likely
 * subtags and the locale distances are stored in.
 *
 * This file is a port of ICU code: Copyright © 2016-2025 Unicode, Inc., Unicode License V3 — see LICENSE-ICU.md.
 */

const MAX_BRANCH_LINEAR_SUB_NODE_LENGTH = 5;
const MIN_LINEAR_MATCH = 0x10;
const MIN_VALUE_LEAD = 0x20;
const VALUE_IS_FINAL = 1;
const MIN_ONE_BYTE_VALUE_LEAD = 0x10;
const MIN_TWO_BYTE_VALUE_LEAD = 0x51;
const MIN_THREE_BYTE_VALUE_LEAD = 0x6c;
const FOUR_BYTE_VALUE_LEAD = 0x7e;
const MIN_TWO_BYTE_DELTA_LEAD = 0xc0;
const MIN_THREE_BYTE_DELTA_LEAD = 0xf0;
const FOUR_BYTE_DELTA_LEAD = 0xfe;
const STOPPED = -1;

/**
 * What a byte gave: no match, a match without value, a value nothing follows, a value something may follow.
 */
export enum IcuTrieResult {
    NO_MATCH,
    NO_VALUE,
    FINAL_VALUE,
    INTERMEDIATE_VALUE,
}

/**
 * Where a reading is in the trie: the position of the next node and what is left of a run of bytes being matched.
 */
export interface IIcuTrieState {
    position: number;
    remaining: number;
}

/**
 * A number and the position after it.
 */
interface IIcuTrieNumber {
    value: number;
    position: number;
}

/**
 * Whether more bytes may follow a result.
 */
export function hasIcuTrieNext(result: IcuTrieResult): boolean {
    return (result & 1) !== 0;
}

/**
 * Whether a result holds a value.
 */
export function hasIcuTrieValue(result: IcuTrieResult): boolean {
    return result >= IcuTrieResult.FINAL_VALUE;
}

/**
 * The bytes of a trie written in base64.
 */
export function icuTrieBytes(lines: string[]): Uint8Array {
    const binary = atob(lines.join(''));
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
    }

    return bytes;
}

/**
 * A reading of a bytes trie, byte after byte.
 */
export class IcuBytesTrie {
    protected position = 0;

    protected remaining = -1;

    constructor(protected readonly bytes: Uint8Array) {
    }

    reset(): this {
        this.position = 0;
        this.remaining = -1;

        return this;
    }

    getState(): IIcuTrieState {
        return { position: this.position, remaining: this.remaining };
    }

    resetToState(state: IIcuTrieState): this {
        this.position = state.position;
        this.remaining = state.remaining;

        return this;
    }

    /**
     * Goes on with one byte.
     */
    next(inByte: number): IcuTrieResult {
        let result = IcuTrieResult.NO_MATCH;

        if (this.position !== STOPPED) {
            if (this.remaining >= 0) {
                if (inByte === this.bytes[this.position]) {
                    this.position += 1;
                    this.remaining -= 1;
                    result = this.currentResult();
                } else {
                    this.position = STOPPED;
                }
            } else {
                result = this.nextNode(this.position, inByte);
            }
        }

        return result;
    }

    /**
     * The value of the last byte, when its result holds one.
     */
    getValue(): number {
        return this.readValue(this.position + 1, this.bytes[this.position] >> 1).value;
    }

    /**
     * What the node at the current position says once a run of bytes is over.
     */
    protected currentResult(): IcuTrieResult {
        const node = this.bytes[this.position];

        return this.remaining < 0 && node >= MIN_VALUE_LEAD ? this.valueResult(node) : IcuTrieResult.NO_VALUE;
    }

    protected valueResult(node: number): IcuTrieResult {
        return IcuTrieResult.INTERMEDIATE_VALUE - (node & VALUE_IS_FINAL);
    }

    protected nextNode(start: number, inByte: number): IcuTrieResult {
        let position = start;
        let result: IcuTrieResult | null = null;

        while (result === null) {
            const node = this.bytes[position];

            position += 1;
            if (node < MIN_LINEAR_MATCH) {
                result = this.nextBranch(position, node, inByte);
            } else if (node < MIN_VALUE_LEAD) {
                if (inByte === this.bytes[position]) {
                    this.remaining = node - MIN_LINEAR_MATCH - 1;
                    this.position = position + 1;
                    result = this.currentResult();
                } else {
                    this.position = STOPPED;
                    result = IcuTrieResult.NO_MATCH;
                }
            } else if ((node & VALUE_IS_FINAL) !== 0) {
                this.position = STOPPED;
                result = IcuTrieResult.NO_MATCH;
            } else {
                position = this.skipValue(position, node);
            }
        }

        return result;
    }

    protected nextBranch(start: number, branchLength: number, inByte: number): IcuTrieResult {
        let position = start;
        let length = branchLength;
        let result: IcuTrieResult | null = null;

        if (length === 0) {
            length = this.bytes[position];
            position += 1;
        }
        length += 1;
        while (length > MAX_BRANCH_LINEAR_SUB_NODE_LENGTH) {
            if (inByte < this.bytes[position]) {
                length >>= 1;
                position = this.jumpByDelta(position + 1);
            } else {
                length -= length >> 1;
                position = this.skipDelta(position + 1);
            }
        }
        while (result === null && length > 1) {
            if (inByte === this.bytes[position]) {
                position += 1;
                const node = this.bytes[position];

                if ((node & VALUE_IS_FINAL) !== 0) {
                    result = IcuTrieResult.FINAL_VALUE;
                } else {
                    const delta = this.readValue(position + 1, node >> 1);

                    position = delta.position + delta.value;
                    result = this.bytes[position] >= MIN_VALUE_LEAD ? this.valueResult(this.bytes[position]) : IcuTrieResult.NO_VALUE;
                }
                this.position = position;
            } else {
                length -= 1;
                position = this.skipValue(position + 2, this.bytes[position + 1]);
            }
        }
        if (result === null) {
            if (inByte === this.bytes[position]) {
                this.position = position + 1;
                result = this.bytes[this.position] >= MIN_VALUE_LEAD ? this.valueResult(this.bytes[this.position]) : IcuTrieResult.NO_VALUE;
            } else {
                this.position = STOPPED;
                result = IcuTrieResult.NO_MATCH;
            }
        }

        return result;
    }

    /**
     * A value whose lead byte, shifted by one, is given: the value and the position after its bytes.
     */
    protected readValue(position: number, leadByte: number): IIcuTrieNumber {
        const bytes = this.bytes;
        let number: IIcuTrieNumber;

        if (leadByte < MIN_TWO_BYTE_VALUE_LEAD) {
            number = { value: leadByte - MIN_ONE_BYTE_VALUE_LEAD, position };
        } else if (leadByte < MIN_THREE_BYTE_VALUE_LEAD) {
            number = { value: ((leadByte - MIN_TWO_BYTE_VALUE_LEAD) << 8) | bytes[position], position: position + 1 };
        } else if (leadByte < FOUR_BYTE_VALUE_LEAD) {
            number = {
                value: ((leadByte - MIN_THREE_BYTE_VALUE_LEAD) << 16) | (bytes[position] << 8) | bytes[position + 1],
                position: position + 2,
            };
        } else if (leadByte === FOUR_BYTE_VALUE_LEAD) {
            number = { value: (bytes[position] << 16) | (bytes[position + 1] << 8) | bytes[position + 2], position: position + 3 };
        } else {
            number = {
                value: (bytes[position] << 24) | (bytes[position + 1] << 16) | (bytes[position + 2] << 8) | bytes[position + 3],
                position: position + 4,
            };
        }

        return number;
    }

    /**
     * The position after a value whose lead byte is given.
     */
    protected skipValue(position: number, leadByte: number): number {
        let skipped = position;

        if (leadByte >= (MIN_TWO_BYTE_VALUE_LEAD << 1)) {
            if (leadByte < (MIN_THREE_BYTE_VALUE_LEAD << 1)) {
                skipped += 1;
            } else if (leadByte < (FOUR_BYTE_VALUE_LEAD << 1)) {
                skipped += 2;
            } else {
                skipped += 3 + ((leadByte >> 1) & 1);
            }
        }

        return skipped;
    }

    /**
     * The position a delta leads to.
     */
    protected jumpByDelta(start: number): number {
        const bytes = this.bytes;
        let position = start + 1;
        let delta = bytes[start];

        if (delta >= MIN_TWO_BYTE_DELTA_LEAD) {
            if (delta < MIN_THREE_BYTE_DELTA_LEAD) {
                delta = ((delta - MIN_TWO_BYTE_DELTA_LEAD) << 8) | bytes[position];
                position += 1;
            } else if (delta < FOUR_BYTE_DELTA_LEAD) {
                delta = ((delta - MIN_THREE_BYTE_DELTA_LEAD) << 16) | (bytes[position] << 8) | bytes[position + 1];
                position += 2;
            } else if (delta === FOUR_BYTE_DELTA_LEAD) {
                delta = (bytes[position] << 16) | (bytes[position + 1] << 8) | bytes[position + 2];
                position += 3;
            } else {
                delta = (bytes[position] << 24) | (bytes[position + 1] << 16) | (bytes[position + 2] << 8) | bytes[position + 3];
                position += 4;
            }
        }

        return position + delta;
    }

    /**
     * The position after a delta.
     */
    protected skipDelta(start: number): number {
        const delta = this.bytes[start];
        let position = start + 1;

        if (delta >= MIN_TWO_BYTE_DELTA_LEAD) {
            if (delta < MIN_THREE_BYTE_DELTA_LEAD) {
                position += 1;
            } else if (delta < FOUR_BYTE_DELTA_LEAD) {
                position += 2;
            } else {
                position += 3 + (delta & 1);
            }
        }

        return position;
    }
}
