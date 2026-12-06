/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { PHP_HTML5_ENTITIES } from './php-html-entities';

/**
 * What `html_entity_decode()` takes for an entity: a number in decimal, a number in hexadecimal — which the
 * `strtol()` of C reads, a `0x` in front of it included — or a name of letters and digits; a semicolon ends it.
 */
const ENTITY = /&(?:#(?:[xX]((?:0[xX])?[0-9a-fA-F]+)|([0-9]+))|([A-Za-z0-9]+));/g;

const LAST_CODE_POINT = 0x10ffff;

/**
 * The spaces the `isspace()` of C knows: a `<` followed by one of them opens no tag.
 */
const TAG_SPACES = ' \t\n\v\f\r';

/**
 * Where `strip_tags()` is in the text: out of a tag, in a tag, in a PHP block (`<?`), in a declaration (`<!`), in
 * a comment (`<!--`).
 */
enum StripState {
    TEXT,
    TAG,
    PHP,
    DECLARATION,
    COMMENT,
}

/**
 * Whether a numeric entity may give a code point in HTML 5: no control character but the tab, the line feed and
 * the form feed, no surrogate, no non-character.
 */
function isAllowedCodePoint(codePoint: number): boolean {
    return (codePoint >= 0x20 && codePoint <= 0x7e)
        || codePoint === 0x09
        || codePoint === 0x0a
        || codePoint === 0x0c
        || (codePoint >= 0xa0 && codePoint <= 0xd7ff)
        || (codePoint >= 0xe000 && codePoint <= LAST_CODE_POINT && (codePoint & 0xffff) < 0xfffe && (codePoint < 0xfdd0 || codePoint > 0xfdef));
}

/**
 * A string with its HTML entities read, as `html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8')` gives it:
 * the named entities of HTML 5, the numeric ones in decimal and in hexadecimal, both quotes included. An entity
 * without its semicolon, an unknown name and a number HTML 5 forbids are left as they are written.
 *
 *     phpHtmlEntityDecode('caf&eacute; &amp; th&#233; &lt')   // 'café & thé &lt'
 */
export function phpHtmlEntityDecode(value: string): string {
    return value.replace(ENTITY, (entity: string, hexadecimal: string | undefined, decimal: string | undefined, name: string | undefined) => {
        let decoded: string | null = null;

        if (name !== undefined) {
            decoded = PHP_HTML5_ENTITIES.get(name) ?? null;
        } else {
            const codePoint = hexadecimal !== undefined ? Number.parseInt(hexadecimal, 16) : Number.parseInt(decimal as string, 10);

            if (isAllowedCodePoint(codePoint) === true) {
                decoded = String.fromCodePoint(codePoint);
            }
        }

        return decoded ?? entity;
    });
}

/**
 * A string without its HTML and PHP tags, its comments and its null bytes, as `strip_tags($value)` gives it — no
 * tag allowed. It reads the text as PHP does, character by character: a `<` followed by a space is text, a `>`
 * between quotes does not close a tag, a tag left open takes the rest of the text.
 *
 *     phpStripTags('<p>1 < 2 and <b>bold</b></p>')   // '1 < 2 and bold'
 */
export function phpStripTags(value: string): string {
    let stripped = '';
    let state = StripState.TEXT;
    let depth = 0;
    let brackets = 0;
    let quote = '';
    let last = '';
    let isXml = false;

    for (let position = 0; position < value.length; position += 1) {
        const character = value[position];
        const previous = position >= 1 ? value[position - 1] : '';
        const isBeforeSpace = position + 1 < value.length && TAG_SPACES.includes(value[position + 1]) === true;
        const isQuote = character === '"' || character === '\'';

        if (state === StripState.TEXT) {
            if (character === '<') {
                if (quote === '' && isBeforeSpace === true) {
                    stripped += character;
                } else if (quote === '') {
                    last = '<';
                    state = StripState.TAG;
                }
            } else if (character === '>') {
                if (depth > 0) {
                    depth -= 1;
                } else if (quote === '') {
                    stripped += character;
                }
            } else if (character !== '\0') {
                stripped += character;
            }
        } else if (state === StripState.TAG) {
            if (character === '<') {
                if (quote === '' && isBeforeSpace === false) {
                    depth += 1;
                }
            } else if (character === '>') {
                if (depth > 0) {
                    depth -= 1;
                } else if (quote === '') {
                    last = '>';

                    if (isXml === false || previous !== '-') {
                        quote = '';
                        isXml = false;
                        state = StripState.TEXT;
                    }
                }
            } else if (isQuote === true) {
                if (quote === '') {
                    quote = character;
                } else if (quote === character) {
                    quote = '';
                }
            } else if (character === '!' && previous === '<') {
                state = StripState.DECLARATION;
                last = character;
            } else if (character === '?' && previous === '<') {
                brackets = 0;
                state = StripState.PHP;
            }
        } else if (state === StripState.PHP) {
            if (character === '(') {
                if (last !== '"' && last !== '\'') {
                    last = '(';
                    brackets += 1;
                }
            } else if (character === ')') {
                if (last !== '"' && last !== '\'') {
                    last = ')';
                    brackets -= 1;
                }
            } else if (character === '>') {
                if (depth > 0) {
                    depth -= 1;
                } else if (quote === '' && brackets === 0 && last !== '"' && previous === '?') {
                    state = StripState.TEXT;
                }
            } else if (isQuote === true) {
                if (previous !== '\\') {
                    if (last === character) {
                        last = '';
                    } else if (last !== '\\') {
                        last = character;
                    }

                    if (quote === '') {
                        quote = character;
                    } else if (quote === character) {
                        quote = '';
                    }
                }
            } else if (character === 'l' || character === 'L') {
                // `<?xml` is no PHP block: back to the tag.
                if (position > 4 && value.slice(position - 4, position).toLowerCase() === '<?xm') {
                    state = StripState.TAG;
                    isXml = true;
                }
            }
        } else if (state === StripState.DECLARATION) {
            if (character === '>') {
                if (depth > 0) {
                    depth -= 1;
                } else if (quote === '') {
                    state = StripState.TEXT;
                }
            } else if (isQuote === true) {
                if (previous !== '\\') {
                    if (quote === '') {
                        quote = character;
                    } else if (quote === character) {
                        quote = '';
                    }
                }
            } else if (character === '-') {
                if (previous === '-' && position >= 2 && value[position - 2] === '!') {
                    state = StripState.COMMENT;
                }
            } else if (character === 'E' || character === 'e') {
                // `<!DOCTYPE` is read as a tag.
                if (position > 6 && value.slice(position - 6, position).toLowerCase() === 'doctyp') {
                    state = StripState.TAG;
                }
            }
        } else if (character === '>' && quote === '' && previous === '-' && position >= 2 && value[position - 2] === '-') {
            state = StripState.TEXT;
        }
    }

    return stripped;
}
