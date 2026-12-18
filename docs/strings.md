# Strings, patterns, HTML

## Strings

| Function | PHP | |
|---|---|---|
| `phpString(value)` | `(string) $value` | a number as `phpNumber()` writes it; `true` → `'1'`; `false`, `null`, `undefined` → `''`; any object, a list included → `'Array'` |
| `phpTrim(value)` | `trim($string)` | the space, the tab, the line feed, the carriage return, the vertical tab and the null byte go at both ends; the form feed stays |
| `phpStrtolower(value)`, `phpStrtoupper(value)` | `strtolower()`, `strtoupper()` | the letters of ASCII only |
| `phpUcfirst(value)`, `phpLcfirst(value)` | `ucfirst()`, `lcfirst()` | the first character, when it is a letter of ASCII |
| `phpStrtr(value, pairs)` | `strtr($string, $pairs)` | at each position the longest key that fits is replaced; what was written is not read again; an empty key is ignored |

```typescript
phpString(0.1 + 0.2);                                  // '0.3'
phpString(1e25);                                       // '1.0E+25'
phpString([1]);                                        // 'Array'
phpTrim(' a\n');                                       // 'a'
phpStrtolower('ÉTÉ');                                  // 'ÉtÉ'
phpUcfirst('élan');                                    // 'élan'
phpStrtr('Hi all', { Hi: 'Hello', Hello: 'Hi' });      // 'Hello all'
```

- The `trim()` of JavaScript strips the form feed and every space of Unicode, and keeps the null byte: use `phpTrim`
  where the PHP code uses `trim()`.
- The case functions are the byte functions of PHP, not the `mb_*` ones.
- `phpStrtr` takes the pairs as an object or a `Map`: the form of `strtr()` with three arguments is not ported.
- There is no `ltrim`, no `rtrim`, and `phpTrim` takes no list of characters.

## Patterns

Two sources of a character class, to put in the source of a `RegExp` in the place of the `\s` of a PHP pattern:

| Constant | Stands for | Holds |
|---|---|---|
| `PHP_SPACE` | `\s` with the `u` modifier | tab, LF, VT, FF, CR, space, U+0085, U+00A0, U+1680, U+180E, U+2000–U+200A, U+2028, U+2029, U+202F, U+205F, U+3000 |
| `PHP_ASCII_SPACE` | `\s` without the `u` modifier | tab, LF, VT, FF, CR, space |

```typescript
const leading = new RegExp(`^${PHP_SPACE}+`, 'u');
const separator = new RegExp(`${PHP_ASCII_SPACE}*,${PHP_ASCII_SPACE}*`);
```

The `\s` of JavaScript matches U+FEFF and misses U+0085 and U+180E: a `\s` of PHP is never ported as `\s`.

## Reading HTML as PHP does

`phpHtmlEntityDecode(value)` reads the entities `html_entity_decode($value, ENT_QUOTES | ENT_HTML5, 'UTF-8')` reads:
the 2 125 named entities of HTML 5, by their exact name and with their semicolon, and the numeric ones in decimal and
in hexadecimal.

- An entity without its semicolon (`&lt`), an unknown name and a name in another case (`&Amp;`) stay as written.
- A numeric entity gives no control character but the tab, the line feed and the form feed, no surrogate and no
  non-character: `&#13;`, `&#xD800;` and `&#xFFFE;` stay as written.
- A hexadecimal number is read as the `strtol()` of C reads it: `&#x0x41;` gives `A`.

```typescript
phpHtmlEntityDecode('caf&eacute; &amp; th&#233; &lt');  // 'café & thé &lt'
```

`phpStripTags(value, allowedTags)` reads the text as `strip_tags()` does, character by character.

- A `<` followed by a space is text; any other `<` opens a tag, and a tag left open takes the rest of the text.
- A `>` between the quotes of a tag does not close it.
- A comment (`<!-- -->`), a declaration (`<!…>`) and a PHP block (`<?…?>`) go with the tags; the null bytes go too.
- The allowed tags are a list of names (`['p', 'a']`) or the tags in one string (`'<p><a>'`), whatever their case. An
  allowed tag is kept as it is written, attributes included: `<p class="x">`, `</p>` and `<p/>` are all `<p>`.

```typescript
phpStripTags('<p>1 < 2 and <b>bold</b></p>');          // '1 < 2 and bold'
phpStripTags('<p>1 < 2 and <b>bold</b></p>', ['p']);   // '<p>1 < 2 and bold</p>'
```

`phpStripTags` is no sanitizer: an allowed tag keeps its attributes (`onclick`, `href="javascript:…"`), exactly as in
PHP.
