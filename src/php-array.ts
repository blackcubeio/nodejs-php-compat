/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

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
