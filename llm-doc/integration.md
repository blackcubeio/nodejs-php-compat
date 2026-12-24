# php-compat — Integration

## Split

- Package: pure functions and four error classes. No configuration, no state to initialise, no I/O. The only module-level state is the locale matcher, built once on the first `phpLocaleAcceptFromHttp()` (`src/php-locale.ts:36`, `:71-77`).
- Caller: imports what it needs from the package root.

## Installation and import

```bash
npm install @blackcube/php-compat
```

```typescript
import { isPhpTruthy, phpFloat, phpJsonEncode } from '@blackcube/php-compat';
```

- One entry point: the package root. `package.json:19-25` exports `.` only; a deep import (`@blackcube/php-compat/dist/…`, `…/src/php-float`) is not resolvable.
- ES module (`import`, `dist/index.es.js`) and CommonJS (`require`, `dist/index.cjs`) are both shipped, with declarations (`dist/types/index.d.ts`). The published archive holds `dist`, `docs`, `llm-doc`, `CHANGELOG.md` and `LICENSE-ICU.md` (`package.json:26-32`) plus what npm always adds (`package.json`, `README.md`, `LICENSE.md`).
- Works under any framework and without one: the other packages of the port (`@blackcube/query`, `@blackcube/fileprovider`, `@blackcube/active-record`, `@blackcube/nestjs-active-record`) declare it as a dependency.

## Build

| Script (`package.json:44-51`) | Does |
|---|---|
| `npm run build` | `prebuild` (`rimraf ./dist`, `tsc --emitDeclarationOnly`), then `rollup -c`: `dist/index.cjs`, `dist/index.es.js`, source maps, `dist/types/` |
| `npm run build:watch` | `rollup -cw` |
| `npm publish` | `prepublishOnly`: `npm run build` first, so the published `dist/` is built from the published `src/` |
| `npm test` | Jest in ES-module mode (`node --experimental-vm-modules …/jest.js`) |

`rollup.config.js` bundles `src/index.ts` into the two files named by `package.json` (`main`, `module`).

## Tests

- Specs: `tests/*.spec.ts` (17 suites, 110 tests on 2026-12-24). No database, no network, no environment variable.
- Every spec replays a fixture: `tests/support/fixtures/<name>.json` holds what PHP 8.5 returned for a corpus of values; `fixture<T>(name)` reads it (`tests/support/fixture-helper.ts`).

| Fixture | Measures |
|---|---|
| `php-floats.json` | `(string) $float` on 4 515 floats |
| `php-number.json`, `php-floatval.json` | writing of 59 numbers; 138 values cast to an integer, to a float, told numeric or not; 25 casts to a boolean |
| `php-arithmetic.json` | 7 334 results of the six operations on 39 integers and floats |
| `php-compare.json` | `==` and `<=>` of the 16 129 pairs of 127 values |
| `php-json.json`, `php-json-flags.json`, `php-json-members.json` | `json_encode()` of 108 values and 3 refused ones; 37 values under the four combinations of the two flags; 93 documents decoded and encoded again |
| `php-array.json`, `php-natsort.json` | 20 values iterated or not; `natsort()` on the 5 929 ordered pairs of 77 strings and on 11 lists |
| `php-pattern.json`, `php-string.json`, `php-case.json`, `php-strtr.json` | `\s` with `u` over all of Unicode; for the 256 bytes, `\s` without `u` and `trim()`; 30 strings through the case functions; 913 `strtr()` and 38 casts to a string |
| `php-html.json`, `php-strip-tags.json` | the 2 125 named entities, the numeric entities over all of Unicode, 2 240 decoded strings, 4 037 stripped strings; 1 673 strings stripped under 20 lists of allowed tags |
| `php-locale.json` | 6 934 `Accept-Language` headers and 1 387 more in bytes, the language codes alone and followed ten ways, the 906 locales, 12 languages in front of the 676 two-letter regions, the language of 3 742 locales |

A fixture is a measurement, not an expectation written by hand: never edit one to make a test pass. A red test means the TypeScript differs from PHP.

## Regenerating the ICU data

`src/icu-locale-data.ts` is written by two scripts (`tools/`), from the ICU of a PHP and from two source files of the same ICU version (`icu4c/source/common`):

```bash
php tools/measure-icu-lang-info.php > icu-lang-info.json
node tools/generate-icu-locale-data.mjs icu-lang-info.json uloc.cpp uloc_tag.cpp src/icu-locale-data.ts
```

Replayed on ICU 78.3 they give the file back byte for byte. Run on another ICU, they change the data: `php-locale.json` then has to be measured again on a PHP built on that ICU.
