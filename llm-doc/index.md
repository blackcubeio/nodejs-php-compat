# @blackcube/nodejs-php-compat — LLM index

**Role:** what makes JavaScript give the values PHP gives. The Blackcube packages exist in PHP and in Node and both read and write the same database and the same files: a float written in a SQL, the name of a derived file, a JSON stored in a column must be the same on both sides. This package holds the functions that reproduce the PHP language and its standard library, each one measured against PHP 8.5. No dependency, no framework, no I/O.

## Package card

| | |
|---|---|
| Package | `@blackcube/nodejs-php-compat` (`package.json:2`), formerly `@blackcube/php-js-toolkit`, then `@blackcube/php-compat` |
| Entry | `src/index.ts` — 37 runtime exports and 2 types; nothing else is public (`package.json:19-25`: one `exports` entry) |
| Numbers | `phpFloat`, `phpNumber`, `phpInteger`, `phpFloatval`, `isPhpInteger`, `isPhpNumeric`, `isPhpTruthy`, `phpAdd`, `phpSubtract`, `phpMultiply`, `phpDivide`, `phpIntdiv`, `phpModulo` |
| Comparison, arrays | `phpCompare`, `isPhpEqual`, `isPlainObject`, `isPhpIterable`, `phpIterableValues` |
| JSON | `phpJsonEncode`, `phpJsonMembers`, types `IPhpJsonOptions`, `IPhpJsonMember` |
| Strings, HTML | `phpString`, `phpTrim`, `phpStrtolower`, `phpStrtoupper`, `phpUcfirst`, `phpLcfirst`, `phpStrtr`, `PHP_SPACE`, `PHP_ASCII_SPACE`, `phpHtmlEntityDecode`, `phpStripTags` |
| Locale | `phpLocaleAcceptFromHttp`, `phpLocaleGetPrimaryLanguage` (port of ICU 78.3) |
| Errors | `ArithmeticError`, `DivisionByZeroError` (extends `ArithmeticError`), `JsonError`, `ValueError` (`src/php-compat.errors.ts`) |
| Requires | nothing at runtime (`package.json` has no `dependencies`). ES2022 (`tsconfig.json`: `target` and `lib` `es2022`): `bigint`, `TextEncoder`, `Intl.DateTimeFormat`. |
| Formats | ES module `dist/index.es.js`, CommonJS `dist/index.cjs`, declarations `dist/types/index.d.ts` (`package.json:16-25`) |
| PHP counterpart | none: it reproduces PHP itself (the language, `ext/standard`, `ext/json`, `ext/intl`), not a Blackcube package |
| License | BSD-3-Clause; the locale data and the locale code come from ICU and stay under the Unicode License V3 (`LICENSE-ICU.md`) |

## Rules

- One function per PHP behaviour, named after it: `php<Name>` returns what PHP returns, `isPhp<Name>` answers what a PHP predicate answers. A function never does more than its PHP model.
- PHP has two number types, JavaScript one. Everywhere in this package: a `number` that is whole and within `-2^63 … 2^63 - 1` **is an integer** (`isPhpInteger`, `src/php-number.ts:65-67`); any other `number` is a float; a `bigint` is always an integer. A PHP float that happens to be whole (`1.0`) cannot be told from the integer `1`: see `numbers.md`.
- PHP has one array, JavaScript two shapes. A JavaScript list is the PHP list array; a plain object (`{}` literal or null prototype, `src/php-array.ts:11-15`) is the PHP associative array. `undefined` is read as `null`.
- Strings are compared and measured in **bytes of UTF-8**, as PHP holds them (`src/php-compare.ts:88-103`, `src/php-locale.ts:41-43`); the case functions touch the letters of ASCII only.
- Messages of the errors are the messages of PHP, word for word (`Division by zero`, `Modulo by zero`, `Inf and NaN cannot be JSON encoded`).
- Every exported function has a fixture measured in PHP 8.5 (`tests/support/fixtures/*.json`) and a spec that replays it. A value not in a fixture is not guaranteed: measure it before relying on it.
- The same code never lives in two packages of the port: a `php*` helper needed elsewhere is added here, never copied.

## Parts

| File | Content | Read when |
|---|---|---|
| `numbers.md` | Integer / float rule, `phpFloat`, `phpNumber`, `phpInteger`, `phpFloatval`, `isPhpNumeric`, `isPhpTruthy`, the six arithmetic functions, their errors. | before writing or reading a number as PHP does |
| `compare.md` | `phpCompare` (`<=>`), `isPhpEqual` (`==`), the array and object rules, `isPlainObject`, `isPhpIterable`, `phpIterableValues`. | before comparing two values or iterating one |
| `json.md` | `phpJsonEncode` and its two options, `phpJsonMembers`, how floats and integers are written, `JsonError`. | before writing or rewriting a JSON PHP also reads |
| `strings.md` | `phpString`, `phpTrim`, case functions, `phpStrtr`, `PHP_SPACE` / `PHP_ASCII_SPACE`, `phpHtmlEntityDecode`, `phpStripTags`. | before porting a PHP string or HTML treatment |
| `locale.md` | `phpLocaleAcceptFromHttp`, `phpLocaleGetPrimaryLanguage`, the ICU port and its data, default locale, bytes. | before negotiating a language |
| `integration.md` | Installation, formats, build, tests and fixtures, the two `tools/` scripts. | before plugging the package in or running its tests |
| `extension.md` | How a function is added, what is internal, what does not extend. | before adding a function |
