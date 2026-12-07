<?php

declare(strict_types=1);

/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * The data ICU reads and matches locales with, as the ICU of this PHP holds them: the `langInfo` resource bundle
 * (likely subtags and locale distances), the locales `Locale::acceptFromHttp()` chooses among, and the
 * `keyTypeData` resource bundle (keys and types of the keywords). `generate-icu-locale-data.mjs` reads the result.
 * Usage: php tools/measure-icu-lang-info.php > icu-lang-info.json
 *
 * The LSR numbers are decoded as `LikelySubtagsData::readLSREncodedStrings()` decodes them (loclikelysubtags.cpp).
 */

function toLanguage(int $encoded): string
{
    $language = '';

    if ($encoded === 1) {
        $language = 'skip';
    } elseif ($encoded !== 0) {
        $encoded &= 0x00ffffff;
        $encoded %= 27 * 27 * 27;
        $language = chr(ord('a') + ($encoded % 27) - 1) . chr(ord('a') + (intdiv($encoded, 27) % 27) - 1);
        if (intdiv($encoded, 27 * 27) !== 0) {
            $language .= chr(ord('a') + intdiv($encoded, 27 * 27) - 1);
        }
    }

    return $language;
}

function toScript(int $encoded): string
{
    $script = '';

    if ($encoded === 1) {
        $script = 'script';
    } elseif ($encoded !== 0) {
        $name = IntlChar::getPropertyValueName(IntlChar::PROPERTY_SCRIPT, ($encoded >> 24) & 0xff, IntlChar::SHORT_PROPERTY_NAME);
        $script = is_string($name) ? $name : '';
    }

    return $script;
}

function toRegion(array $m49, int $encoded): string
{
    $region = '';

    if ($encoded !== 0 && $encoded !== 1) {
        $encoded &= 0x00ffffff;
        $encoded = intdiv($encoded, 27 * 27 * 27);
        $encoded %= 27 * 27;
        $region = $encoded < 27
            ? $m49[$encoded]
            : chr(ord('A') + ($encoded % 27) - 1) . chr(ord('A') + (intdiv($encoded, 27) % 27) - 1);
    }

    return $region;
}

function lsrs(array $numbers, array $m49): array
{
    $lsrs = [];

    foreach ($numbers as $number) {
        $lsrs[] = [toLanguage($number), toScript($number), toRegion($m49, $number)];
    }

    return $lsrs;
}

function strings(ResourceBundle $bundle): array
{
    $strings = [];

    foreach ($bundle as $value) {
        $strings[] = $value;
    }

    return $strings;
}

/**
 * A table of strings as a list of [key, value], in the order of the resource.
 */
function pairs(?ResourceBundle $bundle): array
{
    $pairs = [];

    if ($bundle !== null) {
        foreach ($bundle as $key => $value) {
            $pairs[] = [(string) $key, $value instanceof ResourceBundle ? pairs($value) : $value];
        }
    }

    return $pairs;
}

$keyTypeData = ResourceBundle::create('keyTypeData', null, false);
$bundle = ResourceBundle::create('langInfo', null, false);
$likely = $bundle->get('likely');
$match = $bundle->get('match');
$m49 = strings($likely->get('m49'));

echo json_encode([
    'php' => PHP_VERSION,
    'icu' => INTL_ICU_VERSION,
    'icuData' => INTL_ICU_DATA_VERSION,
    'likely' => [
        'languageAliases' => strings($likely->get('languageAliases')),
        'regionAliases' => strings($likely->get('regionAliases')),
        'lsrs' => lsrs($likely->get('lsrnum'), $m49),
        'trie' => base64_encode($likely->get('trie')),
    ],
    'match' => [
        'distances' => $match->get('distances'),
        'paradigms' => lsrs($match->get('paradigmnum'), $m49),
        'partitions' => strings($match->get('partitions')),
        'regionToPartitions' => base64_encode($match->get('regionToPartitions')),
        'trie' => base64_encode($match->get('trie')),
    ],
    'locales' => ResourceBundle::getLocales(''),
    'keyTypeData' => [
        'keyMap' => pairs($keyTypeData->get('keyMap')),
        'typeMap' => pairs($keyTypeData->get('typeMap')),
        'typeAlias' => pairs($keyTypeData->get('typeAlias')),
        'bcpTypeAlias' => pairs($keyTypeData->get('bcpTypeAlias')),
    ],
], JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), PHP_EOL;
