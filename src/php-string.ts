/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * What the `trim()` of PHP strips: the space, the tab, the line feed, the carriage return, the vertical tab and the
 * null byte. The form feed stays.
 */
const TRIMMED = ' \\t\\n\\r\\v\\0';

const TRIM_PATTERN = new RegExp(`^[${TRIMMED}]+|[${TRIMMED}]+$`, 'g');

/**
 * A string without what the `trim()` of PHP strips at its start and at its end. The `trim()` of JavaScript differs:
 * it strips every space of Unicode and the form feed, and leaves the null byte.
 */
export function phpTrim(value: string): string {
    return value.replace(TRIM_PATTERN, '');
}
