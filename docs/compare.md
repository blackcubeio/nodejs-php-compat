# Comparison and arrays

## Comparing as PHP does

`phpCompare(left, right)` is the `<=>` of PHP 8 — `-1`, `0` or `1` — and `isPhpEqual(left, right)` its `==`: whether
`phpCompare()` gives `0`. `undefined` is read as `null`.

What each JavaScript value stands for:

| JavaScript | PHP |
|---|---|
| `null`, `undefined` | `null` |
| `boolean`, `string` | the same |
| `number`, `bigint` | an integer or a float (see [numbers.md](numbers.md)) |
| a list, a plain object with keys | an array |
| a plain object without a key | a `stdClass` |
| any other object | an object |

The rules, the first that applies wins:

- **An object.** With a boolean it is `true`, with a number it is `1`; it equals itself, and a plain object without a
  key equals another one; otherwise it comes after.
- **`null` and a string.** Equal when the string is empty, `null` first otherwise.
- **`null` or a boolean and anything else.** Both are compared as booleans, false first: `isPhpEqual(false, '0')` and
  `isPhpEqual(null, [])` are true.
- **Two strings.** As numbers when both hold a number from end to end, byte after byte otherwise.
- **A number and a string.** As numbers when the string holds one; otherwise the number is written as PHP writes it
  and the two texts are compared byte after byte.
- **Two numbers.** Two integers by all their digits, a float on either side as floats.
- **Two arrays.** The one with fewer values comes first. With as many values, the first value that differs under the
  same key decides, in the order of the keys of the left one; a key missing on the right gives `1`.
- **An array and anything left.** The array comes after.

```typescript
isPhpEqual(1, '1.0');       // true
isPhpEqual('1', '01');      // true
isPhpEqual('1e3', '1000');  // true
isPhpEqual(null, '');       // true
isPhpEqual(0, 'a');         // false: PHP 8 compares '0' and 'a' as texts
phpCompare('9', '10');      // -1
phpCompare('9a', '10a');    // 1
phpCompare(null, 'a');      // -1
```

Two cases to know:

- Two strings written as integers past the 64 bits on the same side and equal as floats, or the same infinite, are
  compared as they are written: `'9223372036854775808'` does not equal `'9223372036854775809'`.
- Two values PHP cannot order — two arrays without the same keys, two different objects — give `1` both ways:
  `phpCompare` is no comparator for `Array.prototype.sort()` on such values.

## One array in PHP, two shapes in JavaScript

PHP has one array for the list and for the map. Here a list stands for the list array of PHP, and a plain object for
its associative array: both are iterated, a plain object by its values. An empty plain object stays an object — `{}`
in JSON, true as a boolean — where PHP writes `new stdClass`: an empty array of PHP is a list. Any other iterable
object, a `Set` or a generator, stands for a `Traversable`.

| Function | PHP | |
|---|---|---|
| `isPlainObject(value)` | an associative array | its prototype is `Object.prototype` or `null`; a list, a `Map`, the instance of a class are not |
| `isPhpIterable(value)` | `is_iterable($value)` | a list, a plain object, or an object with `Symbol.iterator` that is not a typed array or a `Buffer`; a string is not |
| `phpIterableValues(value)` | the values of a `foreach` | the list itself, the values of a plain object, the values of any other iterable |

```typescript
isPlainObject({ a: 1 });          // true
isPlainObject([1]);               // false
isPhpIterable('abc');             // false
phpIterableValues({ x: 1, y: 2 }); // [1, 2]
```

- `phpIterableValues` does not check its value: call `isPhpIterable` first.
- A generator is read once by `phpIterableValues`: keep the list it gives.

## The natural order

`phpNatsort(values)` gives a list of strings in the order `natsort()` puts them in: a run of digits counts as a
number, and `part10` comes after `part9`. `sort()` of JavaScript puts `part10` first.

```typescript
phpNatsort(['f.part10', 'f.part2', 'f.part1']);  // ['f.part1', 'f.part2', 'f.part10']
phpNatsort(['a1', 'a010', 'a01', 'a001']);       // ['a001', 'a01', 'a010', 'a1']: a zero in front makes a fraction
```

| What PHP does | Example |
|---|---|
| a run of digits is a number: the longest wins, then the greatest | `f.part2` before `f.part10` |
| a run that starts with a zero is a fraction: the first different digit wins | `a001`, `a01`, `a010`, `a1` |
| the zeros a string starts with are skipped | `007` and `7` are not told apart, `0.5` and `00.5` neither |
| the whitespace before a character is skipped | `f.part 2` and `f.part2` are not told apart; `1 0` is before `10` |
| a minus is a character, not a sign | `-1`, `-2`, `-10` |
| the rest is compared byte after byte, upper case before lower case | `Z` before `a`, `e` before `é` |
| strings the order does not tell apart stay in the order they came in | `['f.part 2', 'f.part2']` stays as it is |

- PHP sorts the array it is given and keeps the key of each value; `phpNatsort` leaves its list as it is and gives a
  new one.
- It is the comparison of `strnatcmp()`, which tells upper case from lower case: `natcasesort()` is not ported.

## The order of the keys

JavaScript reads the keys of an object that are written as integers in ascending order, whatever the order they were
written in; PHP keeps the order of insertion. `phpCompare` on two arrays, `phpJsonEncode` and `phpIterableValues` on a
plain object with such keys follow the order of JavaScript.
