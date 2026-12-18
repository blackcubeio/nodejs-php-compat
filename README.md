# @blackcube/nodejs-php-compat

What makes JavaScript give the values PHP gives. The Blackcube packages exist in PHP and in Node, and both read and
write the same database and the same files: a float written in a SQL, the name of a derived file, a JSON stored in a
column have to be the same on both sides. This package holds the code that makes it so. No dependency, no framework.

## Installation

```bash
npm install @blackcube/nodejs-php-compat
```

## What is in it

| Export | What PHP does | Example |
|---|---|---|
| `phpFloat(value)` | `(string) $float` | `phpFloat(1 / 3)` → `'0.33333333333333'`, `phpFloat(1e25)` → `'1.0E+25'` |
| `phpNumber(value)` | `(string) $number` | `phpNumber(1e18)` → `'1000000000000000000'`, `phpNumber(9.3e18)` → `'9.3E+18'` |
| `isPhpInteger(value)` | `is_int($number)` | `isPhpInteger(12)` → `true`, `isPhpInteger(0.5)` → `false` |
| `phpInteger(value)` | `(string) (int) $value` | `phpInteger('12abc')` → `'12'`, `phpInteger(1.9)` → `'1'` |
| `isPhpNumeric(value)` | `is_numeric($value)` | `isPhpNumeric(' 1e3')` → `true`, `isPhpNumeric('12abc')` → `false` |
| `phpFloatval(value)` | `(float) $value` | `phpFloatval('12abc')` → `12`, `phpFloatval('abc')` → `0` |
| `isPhpTruthy(value)` | `(bool) $value` | `isPhpTruthy('0')` → `false`, `isPhpTruthy('0.0')` → `true` |
| `isPhpEqual(left, right)` | `$left == $right` | `isPhpEqual(1, '1.0')` → `true`, `isPhpEqual('1', '01')` → `true`, `isPhpEqual(0, 'a')` → `false`, `isPhpEqual(null, '')` → `true` |
| `phpCompare(left, right)` | `$left <=> $right` | `phpCompare('9', '10')` → `-1`, `phpCompare('9a', '10a')` → `1`, `phpCompare(null, 'a')` → `-1` |
| `phpAdd(left, right)` | `$left + $right` | `phpAdd(1n, 2n)` → `3n`, `phpAdd(9223372036854775807n, 1n)` → `9223372036854775808`, a float |
| `phpSubtract(left, right)` | `$left - $right` | `phpSubtract(1n, 0.5)` → `0.5` |
| `phpMultiply(left, right)` | `$left * $right` | `phpMultiply(65n, 29n)` → `1885n`, `phpMultiply(2n, 1.5)` → `3` |
| `phpDivide(left, right)` | `$left / $right` | `phpDivide(6n, 3n)` → `2n`, `phpDivide(1n, 3n)` → `0.3333333333333333` |
| `phpIntdiv(left, right)` | `intdiv($left, $right)` | `phpIntdiv(7n, 2n)` → `3n` |
| `phpModulo(left, right)` | `$left % $right` | `phpModulo(-7n, 2n)` → `-1n` |
| `ArithmeticError`, `DivisionByZeroError` | the errors of the same name | `DivisionByZeroError` is raised by `phpDivide`, `phpIntdiv` and `phpModulo` on a zero divisor, `ArithmeticError` by `phpIntdiv` when the smallest integer is divided by `-1` |
| `phpJsonEncode(value)` | `json_encode($value)` | `phpJsonEncode({ path: '/a', price: 1e25 })` → `'{"path":"\/a","price":1.0e+25}'` |
| `phpJsonEncode(value, { unescapedSlashes, unescapedUnicode })` | `json_encode($value, JSON_UNESCAPED_SLASHES \| JSON_UNESCAPED_UNICODE)` | `phpJsonEncode({ path: '/été' }, { unescapedSlashes: true, unescapedUnicode: true })` → `'{"path":"/été"}'` |
| `phpJsonMembers(json)` | `json_decode($json, true)`, each member with its `json_encode()` | `phpJsonMembers('{"a":{},"b":2.0}')` → `a` is `[]` written `[]`, `b` is `2` written `2` |
| `PHP_SPACE` | `\s` in a pattern with the `u` modifier | ``new RegExp(`^${PHP_SPACE}+`, 'u')`` |
| `PHP_ASCII_SPACE` | `\s` in a pattern without the `u` modifier | ``new RegExp(`${PHP_ASCII_SPACE}*,${PHP_ASCII_SPACE}*`)`` |
| `phpTrim(value)` | `trim($string)` | `phpTrim(' a\n')` → `'a'`; the form feed stays, the null byte goes |
| `phpStrtolower(value)`, `phpStrtoupper(value)` | `strtolower($string)`, `strtoupper($string)` | `phpStrtolower('ÉTÉ')` → `'ÉtÉ'`: the letters of ASCII only |
| `phpUcfirst(value)`, `phpLcfirst(value)` | `ucfirst($string)`, `lcfirst($string)` | `phpUcfirst('title')` → `'Title'`, `phpUcfirst('élan')` → `'élan'` |
| `phpStrtr(value, pairs)` | `strtr($string, $pairs)` | `phpStrtr('Hi all', { Hi: 'Hello', Hello: 'Hi' })` → `'Hello all'`: the longest key first, nothing read twice |
| `phpString(value)` | `(string) $value` | `phpString(true)` → `'1'`, `phpString(null)` → `''`, `phpString(0.1 + 0.2)` → `'0.3'`, `phpString([1])` → `'Array'` |
| `phpHtmlEntityDecode(value)` | `html_entity_decode($string, ENT_QUOTES \| ENT_HTML5, 'UTF-8')` | `phpHtmlEntityDecode('caf&eacute; &amp; th&#233; &lt')` → `'café & thé &lt'` |
| `phpStripTags(value)` | `strip_tags($string)` | `phpStripTags('<p>1 < 2 and <b>bold</b></p>')` → `'1 < 2 and bold'` |
| `phpStripTags(value, allowedTags)` | `strip_tags($string, $allowed_tags)` | `phpStripTags('<p>1 < 2 and <b>bold</b></p>', ['p'])` → `'<p>1 < 2 and bold</p>'` |
| `phpLocaleAcceptFromHttp(header)` | `Locale::acceptFromHttp($header)` | `phpLocaleAcceptFromHttp('fr-FR,fr;q=0.9,en;q=0.8')` → `'fr_FR'`, `phpLocaleAcceptFromHttp('zh-TW')` → `'zh_Hant_TW'`, `phpLocaleAcceptFromHttp('fr;q=1.5')` → `false` |
| `phpLocaleGetPrimaryLanguage(locale)` | `Locale::getPrimaryLanguage($locale)` | `phpLocaleGetPrimaryLanguage('zh-Hant-TW')` → `'zh'`, `phpLocaleGetPrimaryLanguage('FRA_fr')` → `'fr'`, `phpLocaleGetPrimaryLanguage('und')` → `''` |
| `ValueError` | the error of the same name | raised by `phpLocaleGetPrimaryLanguage` on a locale with a null byte |
| `JsonError` | `JsonException` | raised by `phpJsonEncode` on `NaN` and on an infinite number, and by `phpJsonMembers` on a number no float can hold (`1e999`) |
| `isPlainObject(value)` | an associative array | `isPlainObject({ a: 1 })` → `true`, `isPlainObject([1])` → `false` |
| `isPhpIterable(value)` | `is_iterable($value)` | `isPhpIterable([1, 2])` → `true`, `isPhpIterable('abc')` → `false` |
| `phpIterableValues(value)` | the values of a `foreach` | `phpIterableValues({ x: 1, y: 2 })` → `[1, 2]` |

```typescript
import { phpFloat, phpJsonEncode } from '@blackcube/nodejs-php-compat';

const token = `rotate-${phpFloat(45.5)}`;              // 'rotate-45.5', as PHP writes it
const json = phpJsonEncode({ path: '/blog/2026' });    // '{"path":"\/blog\/2026"}', as json_encode() writes it
```

## Two types of numbers in PHP, one in JavaScript

PHP tells an integer from a float, JavaScript has `number` for both. The rule of this package: a whole number within
the 64 bits of PHP (`-2^63` to `2^63 - 1`) is an integer, any other number is a float. `1e18` is written with all its
digits, `9.3e18` is past the integers and is written as PHP writes a float.

- `phpFloat` writes 14 significant digits, as PHP does with its default `precision`; the rounding is done on the exact
  value of the float.
- `phpInteger` follows the cast of PHP: a float loses its fraction and wraps around the 64 bits past them; a string
  gives the number it starts with, kept within the 64 bits; a list gives `0` when empty and `1` otherwise; an object
  gives `1`.
- `phpJsonEncode` writes a list as a JSON array and a plain object as a JSON object, the empty ones too.

## Reading a JSON back as PHP does

A PHP code that decodes a JSON, changes a member and encodes it again does not write the other members as they were:
`json_decode($json, true)` reads an object into an array, and `json_encode()` writes floats its own way.
`phpJsonMembers` gives each member of a document with the value PHP reads and the text PHP writes back:

- an empty object comes back as `[]`, and an object whose keys are `0`, `1`, `2`… as a list;
- a float is written with its shortest digits — `2.0` becomes `2`, `2.50` becomes `2.5` — and in the exponent form
  from `1e17` on (`1.0e+17`), while an integer keeps all its digits;
- an integer past `2^53` is given in a `bigint`; past the 64 bits it is read as a float;
- the members of an object stay in the order they are written, whatever their keys.

It gives `null` for a document that is not an object or a list, that is not a JSON, or that PHP refuses. A number no
float can hold (`1e999`) raises `JsonError`: PHP reads it and cannot write it back.

## Computing as PHP does

A `number` holds the whole numbers exactly up to `2^53`, an integer of PHP up to `2^63`. Where a computation has to
keep every digit, the two types of PHP are told apart: a `bigint` stands for an integer, a `number` for a float.

- Two integers give an integer. Past the 64 bits the result is a float, computed from the two values as floats:
  `phpMultiply(3037000500n, 3037000500n)` is a `number`.
- A float on either side gives a float.
- `phpDivide` gives an integer when two integers divide exactly, a float otherwise.
- A zero divisor raises `DivisionByZeroError`, with the message of PHP (`Division by zero`, `Modulo by zero`).

## One array in PHP, two shapes in JavaScript

PHP has one array for the list and for the map. Here a list stands for the list array of PHP, and a plain object
for its associative array: both are iterated, a plain object by its values. An empty plain object stays an object —
`{}` in JSON, true as a boolean — where PHP writes `new stdClass`: an empty array of PHP is a list. Any other
iterable object, a `Set` or a generator, stands for a `Traversable`.

## Comparing as PHP does

`phpCompare(left, right)` is the `<=>` of PHP 8 — `-1`, `0` or `1` — and `isPhpEqual(left, right)` its `==`:
whether `phpCompare()` gives `0`.

- `null` equals an empty string and comes before any other. `null` or a boolean and any other value are compared
  as booleans, false first: `isPhpEqual(false, '0')` and `isPhpEqual(null, [])` are true.
- Numbers are compared as numbers, and so are a number with a string that holds one from end to end, and two such
  strings: `1` equals `'1.0'` and `' 1 '`, `'1'` equals `'01'`, `'1e3'` equals `'1000'`, `'9'` comes before `'10'`.
- A number and a string that holds no number are compared as texts, byte after byte, and so are two strings when
  one holds no number: `isPhpEqual(0, 'a')` is false, `'9a'` comes after `'10a'`.
- Two strings written as integers past the 64 bits on the same side and equal as floats, or as the same infinite,
  are compared as they are written: `'9223372036854775808'` does not equal `'9223372036854775809'`.
- Two arrays are equal when they hold equal values under the same keys, whatever their order; the one with fewer
  values comes first; an array comes after anything that is neither an array, nor `null`, nor a boolean.
- An object equals itself and the number `1`; a plain object without a key, the `stdClass` here, equals another one.

Two values PHP cannot order — two arrays without the same keys — give `1` both ways. With as many values, two
arrays are ordered by the first value that differs, in the order of the keys of the first: JavaScript reads the
keys of an object that are written as integers in ascending order, whatever the order they were written in.

## Reading HTML as PHP does

`phpHtmlEntityDecode(value)` reads the entities `html_entity_decode()` reads with `ENT_QUOTES | ENT_HTML5`: the 2 125
named entities of HTML 5, by their exact name and with their semicolon, and the numeric ones in decimal and in
hexadecimal.

- An entity without its semicolon (`&lt`), an unknown name and a name in another case (`&Amp;`) stay as written.
- A numeric entity gives no control character but the tab, the line feed and the form feed, no surrogate and no
  non-character: `&#13;`, `&#xD800;` and `&#xFFFE;` stay as written.
- A hexadecimal number is read as the `strtol()` of C reads it: `&#x0x41;` gives `A`.

`phpStripTags(value, allowedTags)` reads the text as `strip_tags()` does, character by character.

- A `<` followed by a space is text; any other `<` opens a tag, and a tag left open takes the rest of the text.
- A `>` between the quotes of a tag does not close it.
- A comment (`<!-- -->`), a declaration (`<!…>`) and a PHP block (`<?…?>`) go with the tags; the null bytes go too.
- The allowed tags are a list of names (`['p', 'a']`) or the tags in one string (`'<p><a>'`), whatever their case.
  An allowed tag is kept as it is written, attributes included: `<p class="x">`, `</p>` and `<p/>` are all `<p>`.

## Choosing a locale as PHP does

`phpLocaleAcceptFromHttp(header)` gives the locale `Locale::acceptFromHttp()` gives for an `Accept-Language` header,
or `false`. PHP asks ICU for it: this package holds a port of the code of ICU 78.3 that answers — the reading of the
header and of a locale, the likely subtags, the distance between two locales, the choice — with the data it works
on: the 906 locales ICU has data for, and the likely subtags and distances of CLDR.

- The header is a list of tags separated by commas, each with a weight from 0 to 1 (`;q=0.8`, three decimals
  read): the heaviest tag is asked first, the tags of one weight in their order, and a weight of zero takes a tag
  away — `de;q=0.5,fr;q=0.6` gives `fr`, `fr;q=0,en` gives `en`. A tag that is no locale or a weight that is not
  one, and the whole header gives `false`: `fr;q=1.5`.
- A tag is a BCP 47 language tag or a locale of ICU, whatever its case: `fr-FR`, `en_US`, `sr-Latn-RS`,
  `de-DE-1996`, `en-u-ca-gregory`, `fr@currency=EUR`.
- A tag is matched with its likely subtags and by its aliases — `zh-TW` gives `zh_Hant_TW`, `iw` gives `he` —, and
  the nearest locale ICU has data for is given: `en-XX` gives `en`, `la` gives `it_VA`. A tag near none gives
  `false`: `x-private`.
- The header is read in bytes, up to its first null byte. PHP gives `false` for a header longer than 157 bytes in
  which a tag is longer than 157 bytes.
- A header given as a text is read in the bytes of UTF-8. PHP reads a header in the bytes it was received in, and
  Node gives it one character for each byte: `phpLocaleAcceptFromHttp(Buffer.from(header, 'latin1'))` reads the
  same bytes as PHP.

`phpLocaleGetPrimaryLanguage(locale)` gives the language `Locale::getPrimaryLanguage()` reads at the start of a
locale, in lower case, a three-letter code that has a two-letter one becoming it: `fr` for `FRA_fr`.

- `und` and `root` give an empty string; a locale longer than 156 bytes gives `null`.
- The 50 old tags that are a language as a whole — `i-klingon`, `zh-min-nan`, `sgn-FR` — are given back as they
  are written.
- A locale with a null byte raises `ValueError`, as PHP 8.5 does.

Both take the locale by default as a second argument; without it, the locale of the environment is taken, as PHP
does when `intl.default_locale` is not set. For `phpLocaleGetPrimaryLanguage` it is `Locale::getDefault()`, which
an empty locale stands for. For `phpLocaleAcceptFromHttp` it is the locale of the environment PHP runs in, whatever
`Locale::setDefault()` was given: the tag `i-default` followed by keywords stands for it.

The data are the ones of ICU 78.3, the ICU of the PHP the values were measured on: `src/icu-locale-data.ts` is
written from what the `ResourceBundle` of PHP reads of ICU. No package gives the matching of ICU to JavaScript: the
`Intl` of the language chooses among the locales it is given, by another rule.

## Scripts

```bash
npm run build   # dist/: CommonJS, ES module, declarations
npm test        # every case replays what PHP 8.5 gave for the same value
```

The values measured in PHP are in `tests/support/fixtures`: 4 515 floats, 59 numbers, 138 casts to an integer,
the same 138 values cast to a float and told numeric or not, 25 casts to a boolean, 7 334 results of the arithmetic
on 39 integers and floats, 108 JSON, 20 values iterated or not, the code points `\s` matches among all of Unicode,
for the 256 bytes the ones `\s` matches without `u` and the ones `trim()` strips, the `==` and the `<=>` of
the 16 129 pairs of 127 values, the 2 125 named entities of HTML 5, the code points a numeric entity gives among all
of Unicode, 2 240 strings with their entities read and 4 037 strings with their tags stripped; for the locales,
6 934 `Accept-Language` headers and 1 387 more given in bytes, the 18 252 two- and three-letter language codes alone
and 655 of them followed ten ways, the 906 locales of ICU in their two spellings, 12 languages in front of the 676 two-letter regions, and the
language of 3 742 locales and of the 18 252 codes.

`src/icu-locale-data.ts` is written by the two scripts of `tools/`, from the ICU of a PHP and from two source files
of the same version of ICU (`icu4c/source/common`):

```bash
php tools/measure-icu-lang-info.php > icu-lang-info.json
node tools/generate-icu-locale-data.mjs icu-lang-info.json uloc.cpp uloc_tag.cpp src/icu-locale-data.ts
```

## License

BSD-3-Clause. See [LICENSE.md](LICENSE.md).

The locale data and the code that reads and matches a locale come from ICU and stay under the Unicode License V3,
for that part only: see [LICENSE-ICU.md](LICENSE-ICU.md).

## Author

Philippe Gaultier <philippe@blackcube.io>
