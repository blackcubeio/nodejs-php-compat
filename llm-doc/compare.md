# php-compat — Comparison and arrays

Files: `src/php-compare.ts`, `src/php-array.ts`.

## `phpCompare(left: unknown, right: unknown): number`

The `<=>` of PHP 8: `-1`, `0` or `1` (`src/php-compare.ts:205-240`). `undefined` is read as `null` (`:206-207`). `isPhpEqual(left, right): boolean` is `phpCompare(left, right) === 0`: the `==` of PHP 8 (`:252-254`).

What each JavaScript value stands for:

| JavaScript | PHP |
|---|---|
| `null`, `undefined` | `null` |
| `boolean`, `string` | the same |
| `number`, `bigint` | integer or float (rule of `numbers.md`) |
| list, plain object **with** keys | array (`isPhpArray()`, `:146-148`) |
| plain object **without** key | `stdClass` |
| any other object | an object |

Order of the tests (`:214-236`), first match wins:

| Pair | Rule |
|---|---|
| an object on either side | with a boolean the object is `true`; with a number it is `1`; equal to itself, and to another key-less plain object when it is one; otherwise it comes after (`orderOfObject()`, `:172-184`) |
| `null` and a string | equal when the string is empty, `null` first otherwise |
| `null` or a boolean and anything else | both cast with `isPhpTruthy()`, `false` first |
| two strings | as numbers when both hold a number from end to end, byte after byte otherwise (`orderOfTexts()`, `:110-130`) |
| a number and a string | as numbers when the string holds one; otherwise the number is written with `phpNumber()` and the two texts are compared byte after byte (`orderWithText()`, `:135-140`) |
| two numbers | two integers by all their digits, a float on either side as floats |
| two arrays | fewer values first; with as many, the first value that differs under the same key, in the order of the keys of the left one; a key missing on the right gives `1` (`orderOfArrays()`, `:154-166`) |
| an array and anything left | the array comes after |

- `isPhpEqual(1, '1.0')`, `isPhpEqual('1', '01')`, `isPhpEqual('1e3', '1000')`, `isPhpEqual(null, '')`, `isPhpEqual(false, '0')`, `isPhpEqual(null, [])` → `true`.
- `isPhpEqual(0, 'a')` → `false` (PHP 8: `0` is written `'0'` and compared as text). `phpCompare('9', '10')` → `-1`; `phpCompare('9a', '10a')` → `1`.
- Two strings written as integers past the 64 bits on the same side and equal as floats are compared as written: `'9223372036854775808'` does not equal `'9223372036854775809'` (`:117-118`). The same for two strings that are the same infinite (`:123-124`).
- Values PHP cannot order (two arrays without the same keys, two different objects) give `1` **both ways**: `phpCompare` is not a valid comparator for `Array.prototype.sort()` on such values.
- JavaScript reads the integer-like keys of an object in ascending order, whatever the order they were written in: the "first key that differs" of two plain objects with such keys follows that order, not the PHP insertion order.

## Arrays

| Function | PHP | Result |
|---|---|---|
| `isPlainObject(value: unknown): value is Record<string, unknown>` | an associative array | prototype is `Object.prototype` or `null` (`src/php-array.ts:11-15`); a list, a `Map`, a class instance are not |
| `isPhpIterable(value: unknown): boolean` | `is_iterable()` | a list, a plain object, or an object with `Symbol.iterator` that is not a typed array / `Buffer` (`:21-29`); a string is not |
| `phpIterableValues(value: unknown): unknown[]` | the values of a `foreach` | the list itself (same reference), `Object.values()` of a plain object, `Array.from()` of any other iterable (`:35-47`) |

- `phpIterableValues()` does not check: call `isPhpIterable()` first; on a non-iterable it throws the `TypeError` of `Array.from()` or returns `[]`.
- A generator is consumed once by `phpIterableValues()`: keep the list.
- An empty plain object is truthy and encodes as `{}`: it is `new stdClass`. An empty PHP array is `[]`.
