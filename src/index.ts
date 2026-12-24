/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

export {
    phpAdd,
    phpDivide,
    phpIntdiv,
    phpModulo,
    phpMultiply,
    phpSubtract,
} from './php-arithmetic';
export {
    isPhpIterable,
    isPlainObject,
    phpIterableValues,
    phpNatsort,
} from './php-array';
export { isPhpEqual, phpCompare } from './php-compare';
export { phpFloat } from './php-float';
export { phpHtmlEntityDecode, phpStripTags } from './php-html';
export {
    ArithmeticError,
    DivisionByZeroError,
    JsonError,
    ValueError,
} from './php-compat.errors';
export { type IPhpJsonMember, type IPhpJsonOptions, phpJsonEncode, phpJsonMembers } from './php-json';
export { phpLocaleAcceptFromHttp, phpLocaleGetPrimaryLanguage } from './php-locale';
export {
    isPhpInteger,
    isPhpNumeric,
    isPhpTruthy,
    phpFloatval,
    phpInteger,
    phpNumber,
} from './php-number';
export { PHP_ASCII_SPACE, PHP_SPACE } from './php-pattern';
export {
    phpLcfirst,
    phpString,
    phpStrtolower,
    phpStrtoupper,
    phpStrtr,
    phpTrim,
    phpUcfirst,
} from './php-string';
