# Numbers

## Two types of numbers in PHP, one in JavaScript

PHP tells an integer from a float, JavaScript has `number` for both. The rule of this package:

| JavaScript value | Taken as |
|---|---|
| a whole `number` within the 64 bits of PHP (`-2^63` to `2^63 - 1`) | an integer |
| any other `number`: a fraction, past the 64 bits, `NaN`, infinite | a float |
| a `bigint` | an integer, whatever its size |

`isPhpInteger(value)` answers that rule. A float of PHP that happens to be whole (`1.0E+18`) and the integer
`1000000000000000000` are the same `number` here, written as the integer. Only the arithmetic functions tell them
apart, by the type: a `bigint` for an integer, a `number` for a float.

## Writing a number

| Function | PHP | |
|---|---|---|
| `phpFloat(value)` | `(string) $float` | always written as a float |
| `phpNumber(value)` | `(string) $number` | all the digits for an integer, `phpFloat()` otherwise |

- `phpFloat` writes 14 significant digits, as PHP does with its default `precision`, rounded on the exact value of the
  float; the trailing zeros go. The exponent form is used when the decimal point falls outside `1.0E-4 … 1.0E+14`.
- `NaN` is `'NAN'`, an infinite is `'INF'` or `'-INF'`, `-0` is `'-0'`.

```typescript
phpFloat(1 / 3);    // '0.33333333333333'
phpFloat(1e25);     // '1.0E+25'
phpFloat(1e18);     // '1.0E+18'
phpNumber(1e18);    // '1000000000000000000'
phpNumber(9.3e18);  // '9.3E+18': past the integers
```

Choose `phpFloat` where PHP holds a float, `phpNumber` where the type of PHP follows the value.

## Casting

| Function | PHP |
|---|---|
| `phpInteger(value)` | `(string) (int) $value` |
| `phpFloatval(value)` | `(float) $value` |
| `isPhpNumeric(value)` | `is_numeric($value)` |
| `isPhpTruthy(value)` | `(bool) $value` |

- A string gives the number it starts with: spaces, a sign, digits, a fraction, an exponent. `'12abc'` gives `12`,
  `' 1e3abc'` gives `1000`, `'abc'` gives `0`.
- `phpInteger` follows the cast of PHP: a float loses its fraction and wraps around the 64 bits past them; a string is
  kept within the 64 bits; a list gives `0` when empty and `1` otherwise; an object gives `1`; `null`, `NaN` and an
  infinite give `0`.
- `isPhpNumeric` is true for a `number`, a `bigint`, and a string that is a number from end to end, spaces allowed
  around.
- `isPhpTruthy` is false for `false`, `0`, `0n`, `''`, `'0'`, `null`, `undefined` and an empty list, true for anything
  else — `'0.0'` and `{}` included.

```typescript
phpInteger('12abc');                // '12'
phpInteger(1.9);                    // '1'
phpInteger(1e19);                   // '-8446744073709551616': a float wraps
phpInteger('9999999999999999999');  // '9223372036854775807': a string is kept within the 64 bits
phpFloatval('abc');                 // 0
isPhpNumeric(' 1e3');               // true
isPhpTruthy('0');                   // false
```

## Computing

A `number` holds the whole numbers exactly up to `2^53`, an integer of PHP up to `2^63`. Where a computation has to
keep every digit, the two types of PHP are told apart: a `bigint` stands for an integer, a `number` for a float.

| Function | PHP |
|---|---|
| `phpAdd(left, right)`, `phpSubtract(left, right)`, `phpMultiply(left, right)` | `+`, `-`, `*` |
| `phpDivide(left, right)` | `/` |
| `phpIntdiv(left, right)` | `intdiv()`, `bigint` only |
| `phpModulo(left, right)` | `%`, `bigint` only |

- Two integers give an integer. Past the 64 bits the result is a float, computed from the two values as floats.
- A float on either side gives a float.
- `phpDivide` gives an integer when two integers divide exactly, a float otherwise.
- `phpIntdiv` and `phpModulo` take `bigint`: convert with `BigInt()` first, as PHP casts its operands to integers. The
  remainder of `phpModulo` has the sign of the dividend.

```typescript
phpAdd(1n, 2n);                       // 3n
phpAdd(9223372036854775807n, 1n);     // 9223372036854775808, a float
phpMultiply(2n, 1.5);                 // 3, a float
phpDivide(6n, 3n);                    // 2n
phpDivide(1n, 3n);                    // 0.3333333333333333
phpIntdiv(7n, 2n);                    // 3n
phpModulo(-7n, 2n);                   // -1n
```

## Errors

| Call | Error | Message |
|---|---|---|
| `phpDivide(x, 0)` or `0n`, `phpIntdiv(x, 0n)` | `DivisionByZeroError` | `Division by zero` |
| `phpModulo(x, 0n)` | `DivisionByZeroError` | `Modulo by zero` |
| `phpIntdiv(-(2n ** 63n), -1n)` | `ArithmeticError` | `Division of PHP_INT_MIN by -1 is not an integer` |

`DivisionByZeroError` extends `ArithmeticError`: catching `ArithmeticError` catches both.
