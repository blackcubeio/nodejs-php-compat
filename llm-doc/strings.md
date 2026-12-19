# php-compat — Strings, patterns, HTML

Files: `src/php-string.ts`, `src/php-pattern.ts`, `src/php-html.ts`, `src/php-html-entities.ts`.

## Strings

| Function | PHP | Result |
|---|---|---|
| `phpString(value: unknown): string` | `(string) $value` | `string` as is; `number` through `phpNumber()`; `bigint` its digits; `true` → `'1'`; any object (list included) → `'Array'`; `false`, `null`, `undefined` → `''` (`src/php-string.ts:30-46`) |
| `phpTrim(value: string): string` | `trim($string)` | strips space, tab, line feed, carriage return, vertical tab and the null byte at both ends; the form feed stays (`:13-15`, `:96-98`) |
| `phpStrtolower(value)`, `phpStrtoupper(value)` | `strtolower()`, `strtoupper()` | the letters of ASCII only (`:52-62`) |
| `phpUcfirst(value)`, `phpLcfirst(value)` | `ucfirst()`, `lcfirst()` | the first UTF-16 unit, when it is a letter of ASCII (`:21-23`, `:104-106`) |
| `phpStrtr(value: string, pairs: Record<string, string> \| ReadonlyMap<string, string>): string` | `strtr($string, $pairs)` | at each position the longest key that fits is replaced; what was written is not read again; an empty key is ignored (`:69-90`) |

- `phpTrim('\fa\f')` → `'\fa\f'`; the `trim()` of JavaScript strips the form feed and every Unicode space, and keeps the null byte.
- `phpStrtolower('ÉTÉ')` → `'ÉtÉ'`; `phpUcfirst('élan')` → `'élan'`. Use them wherever the PHP code uses the byte functions, not `mb_*`.
- `phpStrtr('Hi all', { Hi: 'Hello', Hello: 'Hi' })` → `'Hello all'`. Only the two-argument array form of `strtr()` is ported, not the three-argument character form.
- `phpString(1e25)` → `'1.0E+25'`; `phpString({ a: 1 })` → `'Array'` (measured on the build, 2026-12-09). A whole `number` within the 64 bits is written as an integer (rule of `numbers.md`).
- No `phpTrim` variant takes a character list, and there is no `ltrim` / `rtrim`: see `extension.md`.

## Patterns

Two **sources of a character class**, to put in a `RegExp` source in the place of `\s` (`src/php-pattern.ts`):

| Constant | Stands for | Content |
|---|---|---|
| `PHP_SPACE` | `\s` of a PCRE pattern **with** the `u` modifier | tab, LF, VT, FF, CR, space, U+0085, U+00A0, U+1680, U+180E, U+2000–U+200A, U+2028, U+2029, U+202F, U+205F, U+3000 (`:12`) |
| `PHP_ASCII_SPACE` | `\s` of a PCRE pattern **without** `u` | tab, LF, VT, FF, CR, space (`:18`) |

```typescript
const leading = new RegExp(`^${PHP_SPACE}+`, 'u');
const separator = new RegExp(`${PHP_ASCII_SPACE}*,${PHP_ASCII_SPACE}*`);
```

The `\s` of JavaScript matches U+FEFF and misses U+0085 and U+180E: never port a PHP `\s` as `\s`.

## HTML

`phpHtmlEntityDecode(value: string): string` — `html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8')` (`src/php-html.ts:55-71`). No other flag set is ported.

| Input | Result |
|---|---|
| a named entity of HTML 5 (2 125 names, `src/php-html-entities.ts`), exact case, with its semicolon | decoded |
| `&#233;`, `&#xE9;` | decoded |
| `&#x0x41;` | `A`: the hexadecimal is read as `strtol()` reads it (`:14`) |
| an entity without semicolon (`&lt`), an unknown name, another case (`&Amp;`) | left as written |
| a number giving a control character other than tab, LF, FF, a surrogate or a non-character (`&#13;`, `&#xD800;`, `&#xFFFE;`) | left as written (`isAllowedCodePoint()`, `:39-46`) |

`phpStripTags(value: string, allowedTags: string | string[] | null = null): string` — `strip_tags($value, $allowedTags)`, read character by character through the five states of PHP (text, tag, PHP block, declaration, comment; `:115-260`).

- A `<` followed by a space is text; any other `<` opens a tag; a tag left open takes the rest of the text.
- A `>` between the quotes of a tag does not close it.
- Comments (`<!-- -->`), declarations (`<!…>`), PHP blocks (`<?…?>`) and null bytes always go.
- `allowedTags`: a list of names (`['p', 'a']`) or the tags in one string (`'<p><a>'`), any case. A read tag is reduced to its lower-case name between angle brackets — `</p>`, `<p class="x">`, `<p/>` are all `<p>` — and searched in the allowed string as a piece of text (`isAllowedTag()`, `:78-102`). An allowed tag is kept as written, attributes included.
- `phpStripTags('<p>1 < 2 and <b>bold</b></p>')` → `'1 < 2 and bold'`; with `['p']` → `'<p>1 < 2 and bold</p>'`.

`phpStripTags` is not a sanitizer: an allowed tag keeps its attributes (`onclick`, `href="javascript:…"`), exactly as in PHP.
