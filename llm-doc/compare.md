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
| `isPlainObject(value: unknown): value is Record<string, unknown>` | an associative array | prototype is `Object.prototype` or `null` (`src/php-array.ts:36-40`); a list, a `Map`, a class instance are not |
| `isPhpIterable(value: unknown): boolean` | `is_iterable()` | a list, a plain object, or an object with `Symbol.iterator` that is not a typed array / `Buffer` (`:46-54`); a string is not |
| `phpIterableValues(value: unknown): unknown[]` | the values of a `foreach` | the list itself (same reference), `Object.values()` of a plain object, `Array.from()` of any other iterable (`:60-72`) |
| `phpNatsort(values: readonly string[]): string[]` | `natsort()` | a **new** list in the natural order, the one given left as it is (`:234-239`); PHP sorts in place and keeps the keys |

- `phpIterableValues()` does not check: call `isPhpIterable()` first; on a non-iterable it throws the `TypeError` of `Array.from()` or returns `[]`.
- A generator is consumed once by `phpIterableValues()`: keep the list.
- An empty plain object is truthy and encodes as `{}`: it is `new stdClass`. An empty PHP array is `[]`.

## `phpNatsort` — the natural order

The comparison is `strnatcmp()`, transcribed from `ext/standard/strnatcmp.c` of PHP (`orderOfNatural()`, `src/php-array.ts:158-227`), on the bytes of UTF-8 of each string; past its end a string reads as the NUL of C (`byteAt()`, `:77-79`). `Array.prototype.sort()` is stable: two strings compared `0` stay in the order they came in, as PHP keeps them.

| Step | Rule |
|---|---|
| empty | an empty string is before any other, equal to another empty one |
| leading zeros | at the start of the strings only: a `0` followed by a digit is skipped |
| whitespace | before each character, `isspace()` of C (space, `\t`, `\n`, `\v`, `\f`, `\r`) is skipped |
| two digits | neither is `0`: right-aligned numbers, the longest run wins, then the first different digit (`orderOfRightAligned()`, `:99-124`); one is `0`: left-aligned fractions, the first different digit wins, then the shortest run (`orderOfLeftAligned()`, `:129-151`) |
| otherwise | the two bytes are compared; equal, the string that ends first is before |

- `phpNatsort(['f.part10', 'f.part2', 'f.part1'])` → `['f.part1', 'f.part2', 'f.part10']`; `phpNatsort(['a1', 'a010', 'a01', 'a001'])` → `['a001', 'a01', 'a010', 'a1']`.
- Not told apart, hence left in the order given: `007` and `7`, `0.5` and `00.5`, `f.part 2` and `f.part2`.
- `1 0` is before `10`; `-1`, `-2`, `-10` come in that order (a minus is a character); `Z` is before `a`, `e` before `é` (bytes).
- Case is told apart: `natcasesort()` / `strnatcasecmp()` are not ported. The keys of a PHP array are not kept: a list in, a list out.
- Fixture `php-natsort.json`, measured on PHP 8.5.11 (its key `php`): every ordered pair of 77 strings (5929 pairs, a row of `0` / `1` per string) and 11 lists, one of 300 chunk names out of order. The same measurement is replayed by the Rust crate `blackcube-php-compat` (`php_natsort`).
