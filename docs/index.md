# Documentation — @blackcube/php-compat

The functions that make JavaScript give the values PHP gives. A Blackcube application can run in PHP and in Node on the
same database and the same files: what one side writes, the other reads, and both have to write it the same way. Each
function reproduces one behaviour of PHP — the language, its standard library, `ext/json`, `ext/intl` — and is
measured against PHP 8.5.

## What this package gives you

```
  PHP                                         JavaScript, with this package
  (string) 1/3          '0.33333333333333'    phpFloat(1 / 3)
  (string) 1e18         '1000000000000000000' phpNumber(1e18)
  '1' == '01'           true                  isPhpEqual('1', '01')
  json_encode('/a')     '"\/a"'               phpJsonEncode('/a')
  strtolower('ÉTÉ')     'ÉtÉ'                 phpStrtolower('ÉTÉ')
  Locale::acceptFromHttp('zh-TW')  'zh_Hant_TW'   phpLocaleAcceptFromHttp('zh-TW')
```

## Contents

| File | Topic |
|---|---|
| [installation.md](installation.md) | Install, import, the formats, the tests and their measurements, the ICU data |
| [numbers.md](numbers.md) | Integer or float, writing a number, casting, computing |
| [compare.md](compare.md) | `==` and `<=>`, arrays and objects, iterating, the natural order of `natsort()` |
| [json.md](json.md) | `json_encode()`, reading a stored JSON back as PHP does |
| [strings.md](strings.md) | Casting to a string, trimming, case, `strtr()`, `\s`, HTML entities, `strip_tags()` |
| [locale.md](locale.md) | `Accept-Language` and the language of a locale, as ICU answers |

## When to use what

| You want to… | Use |
|---|---|
| Write a float or a number in a SQL, a file name, a key, as PHP writes it | `phpFloat`, `phpNumber`, `phpString` |
| Cast a value as PHP casts it | `phpInteger`, `phpFloatval`, `isPhpTruthy`, `phpString` |
| Compute without losing the digits of a 64-bit integer | `phpAdd`, `phpSubtract`, `phpMultiply`, `phpDivide`, `phpIntdiv`, `phpModulo` with `bigint` |
| Compare two values as `==` or `<=>` does | `isPhpEqual`, `phpCompare` |
| Put names in the order `natsort()` puts them in | `phpNatsort` |
| Write a JSON PHP also reads | `phpJsonEncode` |
| Change one member of a stored JSON as PHP would | `phpJsonMembers`, then `phpJsonEncode` for the changed member |
| Port a `\s` of a PHP pattern | `PHP_SPACE` (with `u`), `PHP_ASCII_SPACE` (without) |
| Decode entities or strip tags as PHP does | `phpHtmlEntityDecode`, `phpStripTags` |
| Choose a language from an `Accept-Language` header as PHP does | `phpLocaleAcceptFromHttp`, then `phpLocaleGetPrimaryLanguage` |

## Conventions

- **One function per behaviour of PHP, named after it.** `php<Name>` returns what PHP returns, `isPhp<Name>` answers
  what a PHP predicate answers, `PHP_<NAME>` is the source of a pattern. A function never does more than its PHP
  model.
- **Two types of numbers in PHP, one in JavaScript.** A whole `number` within the 64 bits of PHP is an integer, any
  other `number` is a float, a `bigint` is always an integer.
- **One array in PHP, two shapes in JavaScript.** A list is the list array of PHP, a plain object its associative
  array; an empty plain object is `new stdClass`. `undefined` is read as `null`.
- **Bytes, as PHP holds strings.** Strings are compared and measured in bytes of UTF-8; the case functions touch the
  letters of ASCII only.
- **The errors of PHP, with its messages.** `ArithmeticError`, `DivisionByZeroError`, `JsonError`, `ValueError`.
- **Measured, not guessed.** Every function replays what PHP 8.5 gave on a corpus of values; a value outside the
  measurements is not guaranteed.
