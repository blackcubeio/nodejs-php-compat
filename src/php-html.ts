/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { PHP_HTML5_ENTITIES } from './php-html-entities';
import { phpStrtolower } from './php-string';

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
 * Whether a tag read by `strip_tags()` is one of the allowed ones, as `php_tag_find()` says: the tag is brought
 * down to its name between angle brackets, in lower case — `</p>`, `<p class="x">` and `<p/>` are `<p>` — and that
 * is searched in the allowed tags as a piece of text.
 */
function isAllowedTag(tag: string, allowed: string): boolean {
    let name = '';
    let isNamed = false;
    let isRead = false;

    for (let position = 0; isRead === false; position += 1) {
        const character = tag[position];

        if (character === '<') {
            name += character;
        } else if (character === '>') {
            isRead = true;
        } else if (TAG_SPACES.includes(character) === false) {
            isNamed = true;

            if (character !== '/' || (tag[position - 1] !== '<' && tag[position + 1] !== '>')) {
                name += character;
            }
        } else if (isNamed === true) {
            isRead = true;
        }
    }

    return allowed.includes(`${phpStrtolower(name)}>`);
}

/**
 * A string without its HTML and PHP tags, its comments and its null bytes, as `strip_tags($value, $allowedTags)`
 * gives it. It reads the text as PHP does, character by character: a `<` followed by a space is text, a `>`
 * between quotes does not close a tag, a tag left open takes the rest of the text.
 *
 * The allowed tags are kept as they are written, attributes included: a list of names (`['p', 'a']`) or the tags
 * in one string (`'<p><a>'`), whatever their case. A comment, a PHP block and a declaration are never kept.
 *
 *     phpStripTags('<p>1 < 2 and <b>bold</b></p>')          // '1 < 2 and bold'
 *     phpStripTags('<p>1 < 2 and <b>bold</b></p>', ['p'])   // '<p>1 < 2 and bold</p>'
 */
export function phpStripTags(value: string, allowedTags: string | string[] | null = null): string {
    const allowed = phpStrtolower(typeof allowedTags === 'string' ? allowedTags : (allowedTags ?? []).map((name) => `<${name}>`).join(''));
    let stripped = '';
    let tag = '';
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
                    tag += character;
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
                } else if (quote === '') {
                    tag += character;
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
                        tag += character;
                        stripped += isAllowedTag(tag, allowed) === true ? tag : '';
                        tag = '';
                    }
                }
            } else if (isQuote === true) {
                if (quote === '') {
                    quote = character;
                } else if (quote === character) {
                    quote = '';
                }
                tag += character;
            } else if (character === '!' && previous === '<') {
                state = StripState.DECLARATION;
                last = character;
            } else if (character === '?' && previous === '<') {
                brackets = 0;
                state = StripState.PHP;
            } else if (character !== '\0') {
                tag += character;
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
                    tag = '';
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
                    tag = '';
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
            tag = '';
        }
    }

    return stripped;
}
