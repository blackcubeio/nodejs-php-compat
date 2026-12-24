/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * What writes a string in the bytes PHP holds it in.
 */
const ENCODER = new TextEncoder();

/**
 * The byte of the digit `0`, and the one of the digit `9`.
 */
const DIGIT_ZERO = 0x30;
const DIGIT_NINE = 0x39;

/**
 * What the `isspace()` of C tells a space: the tab, the line feed, the vertical tab, the form feed, the carriage
 * return and the space.
 */
const NATURAL_SPACES = [0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x20];

/**
 * Where the natural comparison stands in each of its two strings.
 */
interface INaturalPosition {
    left: number;
    right: number;
}

/**
 * Whether a value is an object written with braces: the associative array of PHP. PHP has one array for the list and
 * for the map, JavaScript has two shapes.
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
    const prototype = typeof value === 'object' && value !== null ? Object.getPrototypeOf(value) : undefined;

    return prototype === Object.prototype || prototype === null;
}

/**
 * Whether PHP would iterate a value — its `is_iterable()`: a list, a plain object, or any other iterable object
 * (a `Set`, a generator), which stands for a `Traversable`. A string and bytes are values, not lists.
 */
export function isPhpIterable(value: unknown): boolean {
    let iterable = Array.isArray(value) === true || isPlainObject(value) === true;

    if (iterable === false && typeof value === 'object' && value !== null && ArrayBuffer.isView(value) === false) {
        iterable = typeof (value as Partial<Iterable<unknown>>)[Symbol.iterator] === 'function';
    }

    return iterable;
}

/**
 * The values a `foreach` of PHP would give, in a list: the items of a list, the values of a plain object, what any
 * other iterable gives. An iterable is read once here, and its list used as often as needed.
 */
export function phpIterableValues(value: unknown): unknown[] {
    let values: unknown[];

    if (Array.isArray(value) === true) {
        values = value as unknown[];
    } else if (isPlainObject(value) === true) {
        values = Object.values(value as Record<string, unknown>);
    } else {
        values = Array.from(value as Iterable<unknown>);
    }

    return values;
}

/**
 * The byte at a position; past the end, the NUL that ends a string of C.
 */
function byteAt(bytes: Uint8Array, position: number): number {
    return position < bytes.length ? bytes[position] : 0;
}

/**
 * Whether the byte at a position is a digit.
 */
function isDigitAt(bytes: Uint8Array, position: number): boolean {
    return position < bytes.length && bytes[position] >= DIGIT_ZERO && bytes[position] <= DIGIT_NINE;
}

/**
 * Whether the byte at a position is a space for the `isspace()` of C.
 */
function isSpaceAt(bytes: Uint8Array, position: number): boolean {
    return position < bytes.length && NATURAL_SPACES.includes(bytes[position]) === true;
}

/**
 * The order of two right-aligned numbers: the longest run of digits wins; that aside the greatest value wins, and it
 * is known only once both runs are read to their end — remembered in `bias` meanwhile.
 */
function orderOfRightAligned(left: Uint8Array, right: Uint8Array, position: INaturalPosition): number {
    let bias = 0;
    let result: number | null = null;

    while (result === null) {
        const isLeftDigit = isDigitAt(left, position.left);
        const isRightDigit = isDigitAt(right, position.right);

        if (isLeftDigit === false && isRightDigit === false) {
            result = bias;
        } else if (isLeftDigit === false) {
            result = -1;
        } else if (isRightDigit === false) {
            result = 1;
        } else {
            if (bias === 0) {
                bias = Math.sign(left[position.left] - right[position.right]);
            }

            position.left += 1;
            position.right += 1;
        }
    }

    return result;
}

/**
 * The order of two left-aligned numbers: the first to have a different digit wins.
 */
function orderOfLeftAligned(left: Uint8Array, right: Uint8Array, position: INaturalPosition): number {
    let result: number | null = null;

    while (result === null) {
        const isLeftDigit = isDigitAt(left, position.left);
        const isRightDigit = isDigitAt(right, position.right);

        if (isLeftDigit === false && isRightDigit === false) {
            result = 0;
        } else if (isLeftDigit === false) {
            result = -1;
        } else if (isRightDigit === false) {
            result = 1;
        } else if (left[position.left] !== right[position.right]) {
            result = Math.sign(left[position.left] - right[position.right]);
        } else {
            position.left += 1;
            position.right += 1;
        }
    }

    return result;
}

/**
 * The order of two strings for `strnatcmp()` — `-1`, `0` or `1` —, transcribed from `ext/standard/strnatcmp.c` of
 * PHP, on the bytes of the strings: a run of digits is compared as a number, as a fraction when one of the two starts
 * with a zero; the spaces before a character are skipped, the zeros a string starts with too.
 */
function orderOfNatural(left: Uint8Array, right: Uint8Array): number {
    const position: INaturalPosition = { left: 0, right: 0 };
    let isLeading = true;
    let result: number | null = null;

    if (left.length === 0 || right.length === 0) {
        result = Math.sign(left.length - right.length);
    }

    while (result === null) {
        // Skip over leading zeros.
        while (isLeading === true && byteAt(left, position.left) === DIGIT_ZERO && isDigitAt(left, position.left + 1) === true) {
            position.left += 1;
        }

        while (isLeading === true && byteAt(right, position.right) === DIGIT_ZERO && isDigitAt(right, position.right + 1) === true) {
            position.right += 1;
        }

        isLeading = false;

        // Skip consecutive whitespace.
        while (isSpaceAt(left, position.left) === true) {
            position.left += 1;
        }

        while (isSpaceAt(right, position.right) === true) {
            position.right += 1;
        }

        // Process run of digits.
        if (isDigitAt(left, position.left) === true && isDigitAt(right, position.right) === true) {
            const isFraction = left[position.left] === DIGIT_ZERO || right[position.right] === DIGIT_ZERO;
            const digits = isFraction === true ? orderOfLeftAligned(left, right, position) : orderOfRightAligned(left, right, position);

            if (digits !== 0) {
                result = digits;
            } else if (position.left === left.length && position.right === right.length) {
                // End of the strings.
                result = 0;
            } else if (position.left === left.length) {
                result = -1;
            } else if (position.right === right.length) {
                result = 1;
            }
        }

        // Keep on comparing from the current point.
        if (result === null) {
            const leftByte = byteAt(left, position.left);
            const rightByte = byteAt(right, position.right);

            position.left += 1;
            position.right += 1;

            if (leftByte !== rightByte) {
                result = Math.sign(leftByte - rightByte);
            } else if (position.left >= left.length && position.right >= right.length) {
                // The strings compare the same.
                result = 0;
            } else if (position.left >= left.length) {
                result = -1;
            } else if (position.right >= right.length) {
                result = 1;
            }
        }
    }

    return result;
}

/**
 * A list of strings in the order `natsort()` puts them in — `part10` after `part9`, where `sort()` of JavaScript puts
 * it before. Two strings the natural order does not tell apart (`part2` and `part 2`) stay in the order they came in.
 * PHP sorts the array it is given and keeps its keys: here the list given is left as it is, and a new one is given.
 */
export function phpNatsort(values: readonly string[]): string[] {
    return values
        .map((value) => ({ value, bytes: ENCODER.encode(value) }))
        .sort((left, right) => orderOfNatural(left.bytes, right.bytes))
        .map((entry) => entry.value);
}
