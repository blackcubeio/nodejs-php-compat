/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * What the `\s` of a PHP pattern with the `u` modifier matches, as the source of a character class: to put in the
 * source of a `RegExp` in the place of `\s`. The `\s` of JavaScript differs: it takes U+FEFF and leaves U+0085 and
 * U+180E.
 */
export const PHP_SPACE = '[\\t\\n\\v\\f\\r \\u0085\\u00a0\\u1680\\u180e\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]';
