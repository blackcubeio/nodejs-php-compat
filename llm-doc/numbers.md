# php-compat — Numbers

Files: `src/php-number.ts`, `src/php-float.ts`, `src/php-arithmetic.ts`.

## Integer or float

| JavaScript value | Taken as | Where |
|---|---|---|
| `number`, whole, `-2^63 <= value < 2^63` | PHP integer | `isPhpInteger()`, `src/php-number.ts:65-67` |
| any other `number` (fraction, past the 64 bits, `NaN`, infinite) | PHP float | same |
| `bigint` | PHP integer, whatever its size | every function that accepts one |

Consequence: the PHP float `1.0E+18` and the PHP integer `1000000000000000000` are the same `number` here, and it is written as the integer. A caller that must keep a whole float a float has no way to say so with a `number`; in the arithmetic functions a `bigint` says "integer" and a `number` says "float" (see below).

## Writing

| Function | PHP | Result |
|---|---|---|
| `phpFloat(value: number): string` | `(string) $float` | 14 significant digits (`precision = 14`, `src/php-float.ts:10`), rounded on the exact binary value, to the nearest and to the even digit half way (`:44-66`); trailing zeros dropped; exponent form `d.dE±n` when the decimal point falls outside `1.0E-4 … 1.0E+14` (`:89-91`). `NaN` → `'NAN'`, infinite → `'INF'` / `'-INF'`, `-0` → `'-0'` (`:78-83`). |
| `phpNumber(value: number): string` | `(string) $number` | all the digits when `isPhpInteger(value)`, else `phpFloat(value)` (`src/php-number.ts:73-75`) |
| `isPhpInteger(value: number): boolean` | `is_int()` under the rule above | |

- `phpFloat(1 / 3)` → `'0.33333333333333'`; `phpFloat(1e25)` → `'1.0E+25'`; `phpFloat(45.5)` → `'45.5'`.
- `phpFloat` always writes a float: `phpFloat(1e18)` → `'1.0E+18'` while `phpNumber(1e18)` → `'1000000000000000000'`. Choose `phpFloat` when PHP holds a float, `phpNumber` when the PHP type follows the value.

## Casting

| Function | PHP | By type of the value |
|---|---|---|
| `phpInteger(value: unknown): string` | `(string) (int) $value` | `bigint` as is; finite `number` truncated then wrapped around the 64 bits; `boolean` `0` / `1`; `string` its leading number; list `0` when empty else `1`; any other object `1`; everything else (`null`, `undefined`, `NaN`, infinite) `0` (`src/php-number.ts:82-100`) |
| `phpFloatval(value: unknown): number` | `(float) $value` | `number` as is; `bigint` → `Number()`; `boolean` `0` / `1`; `string` its leading number, `0` when none, the infinite when no float holds it; list `0` / `1`; object `1`; else `0` (`:121-141`) |
| `isPhpNumeric(value: unknown): boolean` | `is_numeric()` | `number`, `bigint`, or a string that is a number from end to end, spaces allowed around (`:106-114`) |
| `isPhpTruthy(value: unknown): boolean` | `(bool) $value` | false for `false`, `0`, `0n`, `''`, `'0'`, `null`, `undefined`, an empty list; true for everything else (`:146-157`) |

- The leading number of a string is `[spaces][sign]digits[.digits][exponent]` (`LEADING_NUMBER`, `:25`): `'12abc'` → `12`, `' 1e3abc'` → `1000`, `'abc'` → none.
- A float and a string do not overflow the same way (measured on the build, 2026-12-09): `phpInteger(1e19)` → `'-8446744073709551616'` (wraps, `:88`), `phpInteger('9999999999999999999')` → `'9223372036854775807'` (clamped, `:48-51`). A string no float can hold (`'1e999'`) gives `'0'` (`:46-47`).
- `isPhpTruthy('0.0')` is `true`, `isPhpTruthy({})` is `true`: an empty plain object stands for `new stdClass`, not for an empty array.

## Computing

A `bigint` is a PHP integer, a `number` is a PHP float. Signatures (`src/php-arithmetic.ts`):

| Function | PHP | Result |
|---|---|---|
| `phpAdd(left, right)`, `phpSubtract`, `phpMultiply` — `(bigint \| number, bigint \| number): bigint \| number` | `+`, `-`, `*` | two `bigint` whose result is within the 64 bits → `bigint`; past them → `number`, computed from both values as floats; a `number` on either side → `number` (`:27-35`, `:91-113`) |
| `phpDivide(left, right)` | `/` | two `bigint` dividing exactly → `bigint`; otherwise `number` (`:43-55`) |
| `phpIntdiv(left: bigint, right: bigint): bigint` | `intdiv()` | quotient without remainder (`:63-72`) |
| `phpModulo(left: bigint, right: bigint): bigint` | `%` | remainder with the sign of the dividend (`:79-85`) |

Errors:

| Call | Error | Message |
|---|---|---|
| `phpDivide(x, 0)` or `0n`, `phpIntdiv(x, 0n)` | `DivisionByZeroError` | `Division by zero` |
| `phpModulo(x, 0n)` | `DivisionByZeroError` | `Modulo by zero` |
| `phpIntdiv(-(2n ** 63n), -1n)` | `ArithmeticError` | `Division of PHP_INT_MIN by -1 is not an integer` |

`DivisionByZeroError` extends `ArithmeticError` (`src/php-compat.errors.ts:30`): `catch` on `ArithmeticError` takes both.

- `phpAdd(9223372036854775807n, 1n)` → `9223372036854775808` (a `number`); `phpMultiply(2n, 1.5)` → `3` (a `number`); `phpDivide(1n, 3n)` → `0.3333333333333333`.
- `phpIntdiv` and `phpModulo` take `bigint` only: convert with `BigInt()` before, as PHP casts its operands to integers.
