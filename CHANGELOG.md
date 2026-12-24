# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [1.1.0] - 2026-12-24

- Arrays: `phpNatsort`, a list of strings in the order `natsort()` puts them in — `strnatcmp()` transcribed from PHP,
  tested against what PHP 8.5.11 gives on the 5 929 ordered pairs of 77 strings and on 11 lists.

## [1.0.0] - 2026-12-19

Initial release.

- Numbers: `phpFloat`, `phpNumber`, `phpInteger`, `phpFloatval`, `isPhpInteger`, `isPhpNumeric`, `isPhpTruthy`; the
  arithmetic of PHP on `bigint` and `number`: `phpAdd`, `phpSubtract`, `phpMultiply`, `phpDivide`, `phpIntdiv`,
  `phpModulo`.
- Comparison and arrays: `phpCompare` (`<=>`), `isPhpEqual` (`==`), `isPlainObject`, `isPhpIterable`,
  `phpIterableValues`.
- JSON: `phpJsonEncode` with `unescapedSlashes` and `unescapedUnicode`, `phpJsonMembers`.
- Strings and HTML: `phpString`, `phpTrim`, `phpStrtolower`, `phpStrtoupper`, `phpUcfirst`, `phpLcfirst`, `phpStrtr`,
  `PHP_SPACE`, `PHP_ASCII_SPACE`, `phpHtmlEntityDecode`, `phpStripTags`.
- Locale: `phpLocaleAcceptFromHttp`, `phpLocaleGetPrimaryLanguage`, on a port of the code and the data of ICU 78.3.
- Errors: `ArithmeticError`, `DivisionByZeroError`, `JsonError`, `ValueError`, with the messages of PHP.
- Documentation: `docs/` for developers, `llm-doc/` for LLMs, shipped in the package.
- Tested against what PHP 8.5 gives, from the measurements of `tests/support/fixtures`. No dependency.
