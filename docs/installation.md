# Installation

## npm

```bash
npm install @blackcube/php-compat
```

No dependency at run time. The package needs ES2022: `bigint`, `TextEncoder`, `Intl.DateTimeFormat`.

## Import

```typescript
import { isPhpTruthy, phpFloat, phpJsonEncode } from '@blackcube/php-compat';
```

- One entry point, the package root: a deep import (`@blackcube/php-compat/dist/…`) does not resolve.
- ES module (`dist/index.es.js`) and CommonJS (`dist/index.cjs`), with their declarations (`dist/types/`).
- Pure functions and four error classes: no configuration, no state to initialise, no I/O. The locale matcher is built
  once, on the first `phpLocaleAcceptFromHttp()`.

## Scripts

```bash
npm run build   # dist/: CommonJS, ES module, declarations
npm test        # every case replays what PHP 8.5 gave for the same value
```

## Tests and measurements

The tests need no database, no network and no environment variable. Each one replays a fixture of
`tests/support/fixtures/`: what PHP 8.5 returned for a corpus of values.

| Fixture | Measures |
|---|---|
| `php-floats.json` | `(string) $float` on 4 515 floats |
| `php-number.json`, `php-floatval.json` | the writing of 59 numbers; 138 values cast to an integer, to a float, told numeric or not; 25 casts to a boolean |
| `php-arithmetic.json` | 7 334 results of the six operations on 39 integers and floats |
| `php-compare.json` | `==` and `<=>` of the 16 129 pairs of 127 values |
| `php-json.json`, `php-json-flags.json`, `php-json-members.json` | `json_encode()` of 108 values and 3 refused ones; 37 values under the four combinations of the two flags; 93 documents decoded and encoded again |
| `php-array.json`, `php-natsort.json` | 20 values iterated or not; `natsort()` on the 5 929 ordered pairs of 77 strings and on 11 lists |
| `php-pattern.json`, `php-string.json`, `php-case.json`, `php-strtr.json` | `\s` with `u` over all of Unicode; for the 256 bytes, `\s` without `u` and `trim()`; 30 strings through the case functions; 913 `strtr()` and 38 casts to a string |
| `php-html.json`, `php-strip-tags.json` | the 2 125 named entities, the numeric entities over all of Unicode, 2 240 decoded strings, 4 037 stripped strings; 1 673 strings stripped under 20 lists of allowed tags |
| `php-locale.json` | 6 934 `Accept-Language` headers and 1 387 more in bytes, the language codes alone and followed ten ways, the 906 locales, 12 languages in front of the 676 two-letter regions, the language of 3 742 locales |

A fixture is a measurement: it is never edited to make a test pass. A red test means the TypeScript differs from PHP.

## The ICU data

`src/icu-locale-data.ts` is written by the two scripts of `tools/`, from the ICU of a PHP and from two source files of
the same version of ICU (`icu4c/source/common`):

```bash
php tools/measure-icu-lang-info.php > icu-lang-info.json
node tools/generate-icu-locale-data.mjs icu-lang-info.json uloc.cpp uloc_tag.cpp src/icu-locale-data.ts
```

On ICU 78.3 they give the file back byte for byte. On another ICU they change the data, and `php-locale.json` has to
be measured again on a PHP built on that ICU.
