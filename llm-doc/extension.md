# php-compat — Extension

The package extends by **adding a function**, not by subclassing or configuring: it has no class to extend, no option object but `IPhpJsonOptions`, no registry.

## Adding a function

A function enters the package with its measurement. In this order:

1. Name it after the PHP behaviour: `php<Function>` for what PHP returns (`phpStrtr`), `isPhp<Predicate>` for what PHP answers (`isPhpNumeric`), `PHP_<NAME>` for a pattern source.
2. Build a corpus of values (edge cases included: empty, bytes past ASCII, the 64-bit bounds, `NaN`, null bytes) and pass it to the real PHP; store what PHP returns in `tests/support/fixtures/<name>.json`.
3. Write `src/php-<topic>.ts` (or add to the existing file of the topic) and export it from `src/index.ts`.
4. Write `tests/<name>.spec.ts` that replays the whole fixture through `fixture<T>()`.
5. Add its name to its topic in the table of `README.md`, and document it in the page of `docs/` and the part of `llm-doc/` it belongs to.

Conventions of the existing code to copy: one exit per function (a result variable, one `return`), explicit comparisons (`=== true`, `=== false`), a docblock that states the PHP expression reproduced and where JavaScript differs, the three-line license header.

## What is internal

Not exported from `src/index.ts`, hence not reachable (`package.json` exports the root only):

| Internal | File |
|---|---|
| `INTEGER_MAX`, `INTEGER_MIN` | `src/php-number.ts:17-19` (exported for `php-compare.ts` only) |
| `PHP_HTML5_ENTITIES` | `src/php-html-entities.ts:290` |
| every `icu*` function, `Icu*` class and `ICU_*` constant | `src/icu-*.ts` |
| `PhpJsonReader` | `src/php-json.ts:143` |

A caller that needs one of them asks for a public function here; it never copies the code into another package.

## Not extensible

| Element | Reason |
|---|---|
| `precision` of `phpFloat` | fixed at 14 (`src/php-float.ts:10`), the PHP default; `serialize_precision` and `ini_set('precision')` are not ported |
| flags of `phpJsonEncode` | only `unescapedSlashes` and `unescapedUnicode`; another flag is a new measured option |
| flags of `phpHtmlEntityDecode` | `ENT_QUOTES \| ENT_HTML5`, UTF-8 only |
| characters stripped by `phpTrim` | the default list of `trim()`; no second argument |
| candidates of `phpLocaleAcceptFromHttp` | the locales of ICU 78.3; the matcher and its supported list are internal |
| ICU version | the data file is generated for one ICU version (`integration.md`) |
| integer / float rule | a whole `number` within the 64 bits is an integer everywhere; no option tells "this whole number is a float" outside the arithmetic functions, where the `bigint` / `number` types tell |

## Order of integer-like keys

JavaScript reads the keys of an object that are written as integers in ascending order, whatever the order they were written in; PHP keeps insertion order. `phpCompare` on two arrays, `phpJsonEncode` and `phpIterableValues` on a plain object with such keys follow the JavaScript order. `phpJsonMembers` is not concerned: it reads the text and keeps the written order.
