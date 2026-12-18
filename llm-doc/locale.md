# php-compat — Locale

Public file: `src/php-locale.ts`. Internal port of ICU 78.3: `src/icu-locale.ts` (reading a locale id and a language tag), `src/icu-locale-matcher.ts` (the header and the choice), `src/icu-likely-subtags.ts`, `src/icu-locale-distance.ts`, `src/icu-bytes-trie.ts`, `src/icu-locale-tables.ts`, `src/icu-locale-data.ts` (generated data).

PHP answers both functions by asking ICU. The `Intl` of JavaScript chooses among the locales it is given, by another rule: it does not give the answers of PHP. This package therefore carries the code of ICU that answers, with the data of the ICU of the PHP it was measured on (`ICU_DATA_VERSION = '78.3'`, `src/icu-locale-data.ts:17`).

## `phpLocaleAcceptFromHttp(header: string | Uint8Array, defaultLocale?: string): string | false`

`Locale::acceptFromHttp($header)` (`src/php-locale.ts:104-111`): the locale ICU has data for that fits an `Accept-Language` header the best, or `false`.

| Header | Result |
|---|---|
| `fr-FR,fr;q=0.9,en;q=0.8` | `'fr_FR'` |
| `zh-TW` | `'zh_Hant_TW'` (likely subtags) |
| `iw` | `'he'` (alias) |
| `en-XX` | `'en'`; `la` → `'it_VA'` (nearest locale with data) |
| `de;q=0.5,fr;q=0.6` | `'fr'` (heaviest first) |
| `fr;q=0,en` | `'en'` (weight zero removes the tag) |
| `fr;q=1.5` | `false` (a weight that is not one voids the whole header) |
| `x-private` | `false` (near no locale) |

- The result is a locale id of ICU with underscores (`fr_FR`), not a BCP 47 tag.
- The candidates are the 906 locales ICU has data for (`ICU_AVAILABLE_LOCALES`), **not** the languages of the application: to choose among the application languages, compare the result (or its `phpLocaleGetPrimaryLanguage()`) with them afterwards, as the PHP code does.
- Weights: `;q=` from 0 to 1, three decimals read; tags of one weight keep their order.
- A tag is a BCP 47 tag or a locale id of ICU, any case: `fr-FR`, `en_US`, `sr-Latn-RS`, `de-DE-1996`, `en-u-ca-gregory`, `fr@currency=EUR`.
- The header is read in bytes, up to its first null byte. A header longer than 157 bytes in which one tag is longer than 157 bytes gives `false` (`HEADER_TAG_MAX_LENGTH`, `:23`, `isHeaderRead()`, `:83-88`).
- **Bytes.** A `string` is read as its UTF-8 bytes. PHP reads the header in the bytes received, and Node hands a header with one character per byte (latin1): to read exactly what PHP reads, pass `Buffer.from(header, 'latin1')`. For an ASCII header both are the same.

## `phpLocaleGetPrimaryLanguage(locale: string, defaultLocale?: string): string | null`

`Locale::getPrimaryLanguage($locale)` (`:121-134`): the language at the start of a locale, in lower case.

| Locale | Result |
|---|---|
| `fr_FR`, `fr-FR` | `'fr'` |
| `zh-Hant-TW` | `'zh'` |
| `FRA_fr` | `'fr'` (a three-letter code that has a two-letter one becomes it) |
| `und`, `root`, `_FR` | `''` |
| `i-klingon`, `zh-min-nan`, `sgn-FR` (the 50 tags of `WHOLE_TAGS`, `:28-34`) | given back as written |
| longer than 156 bytes | `null` |
| `''` | the language of `defaultLocale` |
| contains a null byte | throws `ValueError: Locale::getPrimaryLanguage(): Argument #1 ($locale) must not contain any null bytes` |

Three return shapes to tell apart: a language, `''` (no language), `null` (too long).

## Default locale

Both functions take the default locale as a second argument. Omitted, it is the locale of the environment: `new Intl.DateTimeFormat().resolvedOptions().locale` read as a locale id of ICU (`environmentLocale()`, `:64-66`) — what PHP takes when `intl.default_locale` is not set.

- `phpLocaleGetPrimaryLanguage`: it is `Locale::getDefault()`, which an empty locale stands for.
- `phpLocaleAcceptFromHttp`: it is the locale of the environment PHP runs in, whatever `Locale::setDefault()` was given; the tag `i-default` followed by keywords (`i-default@currency=EUR`) stands for it.

A PHP server and a Node server can run under different environment locales: pass `defaultLocale` explicitly where the result must not depend on the machine.

## Data

`src/icu-locale-data.ts` is generated, never edited by hand: see `integration.md` (the two scripts of `tools/`). It holds the available locales, the language and region codes, the legacy and redundant tags, the keyword keys and types, the aliases, the likely subtags and the distance tables of CLDR as ICU 78.3 ships them. A PHP built on another ICU can answer differently: the fixtures were measured on PHP 8.5 with ICU 78.3.
