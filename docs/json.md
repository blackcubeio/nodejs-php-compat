# JSON

## Writing a JSON as PHP does

`phpJsonEncode(value, options)` is `json_encode($value)` with its default flags: no space, the slashes escaped, the
characters past ASCII escaped.

| Value | Written |
|---|---|
| `null`, `undefined` | `null` |
| a string | quoted, `/` as `\/`, every character past ASCII as `\uXXXX` in lower case |
| an integer (see [numbers.md](numbers.md)), a `bigint` | all its digits |
| a float | its shortest digits; the exponent form, with at least one decimal (`1.0e+25`, `1.0e-5`), under `0.0001` and for a whole float past the 64 bits |
| a boolean | `true`, `false` |
| a list | `[…]`, an empty one too |
| any other object | `{…}` from its own members, an empty plain object too; a member whose value is `undefined` is left out |

Two options, the two flags of PHP that are ported:

| Option | PHP |
|---|---|
| `unescapedSlashes: true` | `JSON_UNESCAPED_SLASHES` |
| `unescapedUnicode: true` | `JSON_UNESCAPED_UNICODE`: U+2028 and U+2029 stay escaped, as in PHP |

```typescript
phpJsonEncode({ path: '/a', price: 1e25 });  // '{"path":"\/a","price":1.0e+25}'
phpJsonEncode({ path: '/été' }, { unescapedSlashes: true, unescapedUnicode: true });  // '{"path":"/été"}'
phpJsonEncode({ a: undefined, b: 1n, d: 0.00001 });  // '{"b":1,"d":1.0e-5}'
```

- `NaN` or an infinite number raises `JsonError`: `Inf and NaN cannot be JSON encoded`.
- Pass `[]` where PHP holds an empty array, `{}` where it holds `new stdClass`.
- A `Map`, a `Date`, the instance of a class are written from their own members, as objects: convert them first.

## Reading a JSON back as PHP does

A PHP code that decodes a JSON, changes a member and encodes it again does not write the other members as they were:
`json_decode($json, true)` reads an object into an array, and `json_encode()` writes floats its own way.
`phpJsonMembers(json)` gives each member of a document with the value PHP reads and the text PHP writes back:

```typescript
phpJsonMembers('[1.0,{}]');
// [{ key: '0', value: 1, encoded: '1' }, { key: '1', value: [], encoded: '[]' }]
```

| In the document | `value` | `encoded` |
|---|---|---|
| an empty object | `[]` | `[]` |
| an object whose keys are `0`, `1`, `2`… in that order | a list | `[…]` |
| any other object | a plain object, its members in the order they are written | `{…}` |
| an integer within `±2^53` | a `number` | its digits |
| an integer past `2^53`, within the 64 bits | a `bigint` | its digits |
| an integer past the 64 bits, a number with a fraction or an exponent | a `number`, a float | its shortest digits, no decimal when whole (`2.0` → `2`, `2.50` → `2.5`), the exponent form under `0.0001` and from `1e17` on (`1.0e+17`) |
| a key written twice | the first place, the last value | |

- It gives `null` for a document that is not a JSON, that is neither an object nor a list (`'3'`), or that holds a
  string PHP refuses (a surrogate without its pair).
- A number no float can hold (`{"a":1e999}`) raises `JsonError`: PHP reads it and cannot write it back.

To change one member of a stored JSON as PHP would, build the document from the `encoded` of every untouched member
and the `phpJsonEncode()` of the changed one, in the order given.
