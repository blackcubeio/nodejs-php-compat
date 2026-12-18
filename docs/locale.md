# Locale

PHP answers both functions by asking ICU. The `Intl` of JavaScript chooses among the locales it is given, by another
rule: it does not give the answers of PHP. This package therefore holds a port of the code of ICU 78.3 that answers —
the reading of the header and of a locale, the likely subtags, the distance between two locales, the choice — with the
data it works on: the 906 locales ICU has data for, and the likely subtags and distances of CLDR.

## Choosing a locale from a header

`phpLocaleAcceptFromHttp(header, defaultLocale)` gives the locale `Locale::acceptFromHttp()` gives for an
`Accept-Language` header, or `false`.

| Header | Result |
|---|---|
| `fr-FR,fr;q=0.9,en;q=0.8` | `'fr_FR'` |
| `zh-TW` | `'zh_Hant_TW'`: the likely subtags |
| `iw` | `'he'`: an alias |
| `en-XX` | `'en'`; `la` gives `'it_VA'`: the nearest locale with data |
| `de;q=0.5,fr;q=0.6` | `'fr'`: the heaviest first |
| `fr;q=0,en` | `'en'`: a weight of zero takes a tag away |
| `fr;q=1.5` | `false`: a weight that is not one voids the whole header |
| `x-private` | `false`: near no locale |

- The result is a locale of ICU, with underscores (`fr_FR`), not a BCP 47 tag.
- The candidates are the 906 locales of ICU, not the languages of the application: compare the result, or its
  `phpLocaleGetPrimaryLanguage()`, with them afterwards, as the PHP code does.
- The weights go from 0 to 1, three decimals read; the tags of one weight keep their order.
- A tag is a BCP 47 language tag or a locale of ICU, whatever its case: `fr-FR`, `en_US`, `sr-Latn-RS`, `de-DE-1996`,
  `en-u-ca-gregory`, `fr@currency=EUR`.
- The header is read in bytes, up to its first null byte. PHP gives `false` for a header longer than 157 bytes in
  which a tag is longer than 157 bytes.

**Bytes.** A header given as a text is read in the bytes of UTF-8. PHP reads a header in the bytes it was received in,
and Node gives it one character for each byte: `phpLocaleAcceptFromHttp(Buffer.from(header, 'latin1'))` reads the same
bytes as PHP. For a header in ASCII, both are the same.

## The language of a locale

`phpLocaleGetPrimaryLanguage(locale, defaultLocale)` gives the language `Locale::getPrimaryLanguage()` reads at the
start of a locale, in lower case.

| Locale | Result |
|---|---|
| `fr_FR`, `fr-FR` | `'fr'` |
| `zh-Hant-TW` | `'zh'` |
| `FRA_fr` | `'fr'`: a three-letter code that has a two-letter one becomes it |
| `und`, `root`, `_FR` | `''` |
| `i-klingon`, `zh-min-nan`, `sgn-FR` (the 50 old tags that are a language as a whole) | given back as written |
| longer than 156 bytes | `null` |
| `''` | the language of the default locale |
| with a null byte | `ValueError`, as PHP 8.5 raises it |

Three results to tell apart: a language, `''` (no language), `null` (too long).

## The default locale

Both functions take the default locale as their second argument. Without it, the locale of the environment is taken,
as PHP does when `intl.default_locale` is not set.

- For `phpLocaleGetPrimaryLanguage`, it is `Locale::getDefault()`, which an empty locale stands for.
- For `phpLocaleAcceptFromHttp`, it is the locale of the environment PHP runs in, whatever `Locale::setDefault()` was
  given: the tag `i-default` followed by keywords (`i-default@currency=EUR`) stands for it.

A PHP server and a Node server can run under different locales: pass the default locale where the result must not
depend on the machine.

## The data

The data are the ones of ICU 78.3, the ICU of the PHP the values were measured on. They are written from what the
`ResourceBundle` of PHP reads of ICU, never by hand: see [installation.md](installation.md). A PHP built on another
ICU can answer differently.
