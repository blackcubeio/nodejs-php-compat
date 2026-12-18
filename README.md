# @blackcube/nodejs-php-compat

What makes JavaScript give the values PHP gives. The Blackcube packages exist in PHP and in Node, and both read and
write the same database and the same files: a float written in a SQL, the name of a derived file, a JSON stored in a
column have to be the same on both sides. This package holds the code that makes it so, each function measured
against PHP 8.5. No dependency, no framework.

Documentation: [docs/](docs/index.md) for developers, [llm-doc/](llm-doc/index.md) for LLMs — both shipped in the
package.

## Installation

```bash
npm install @blackcube/nodejs-php-compat
```

## Usage

```typescript
import { isPhpEqual, phpFloat, phpJsonEncode } from '@blackcube/nodejs-php-compat';

const token = `rotate-${phpFloat(45.5)}`;              // 'rotate-45.5', as PHP writes it
const json = phpJsonEncode({ path: '/blog/2026' });    // '{"path":"\/blog\/2026"}', as json_encode() writes it
const same = isPhpEqual('1', '01');                    // true, as '1' == '01' in PHP
```

| Topic | Functions | |
|---|---|---|
| Numbers | `phpFloat`, `phpNumber`, `phpInteger`, `phpFloatval`, `isPhpInteger`, `isPhpNumeric`, `isPhpTruthy`, `phpAdd`, `phpSubtract`, `phpMultiply`, `phpDivide`, `phpIntdiv`, `phpModulo` | [docs/numbers.md](docs/numbers.md) |
| Comparison, arrays | `phpCompare`, `isPhpEqual`, `isPlainObject`, `isPhpIterable`, `phpIterableValues` | [docs/compare.md](docs/compare.md) |
| JSON | `phpJsonEncode`, `phpJsonMembers` | [docs/json.md](docs/json.md) |
| Strings, HTML | `phpString`, `phpTrim`, `phpStrtolower`, `phpStrtoupper`, `phpUcfirst`, `phpLcfirst`, `phpStrtr`, `PHP_SPACE`, `PHP_ASCII_SPACE`, `phpHtmlEntityDecode`, `phpStripTags` | [docs/strings.md](docs/strings.md) |
| Locale | `phpLocaleAcceptFromHttp`, `phpLocaleGetPrimaryLanguage` | [docs/locale.md](docs/locale.md) |

The errors are the ones of PHP: `ArithmeticError`, `DivisionByZeroError`, `JsonError`, `ValueError`.

## Tests

`npm test`: every case replays what PHP 8.5 gave for the same value, from the measurements of
`tests/support/fixtures`. See [docs/installation.md](docs/installation.md).

## License

BSD-3-Clause, see [LICENSE.md](LICENSE.md).

The locale data and the code that reads and matches a locale come from ICU and stay under the Unicode License V3,
for that part only: see [LICENSE-ICU.md](LICENSE-ICU.md).
