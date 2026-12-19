# php-compat — JSON

File: `src/php-json.ts`.

## `phpJsonEncode(value: unknown, options: IPhpJsonOptions = {}): string`

`json_encode($value)` with its default flags (`:333-356`): no space, slashes escaped, characters past ASCII escaped.

| Value | Written |
|---|---|
| `null`, `undefined` | `null` |
| `string` | `JSON.stringify()`, then `/` → `\/` and every UTF-16 unit past ASCII → `\uXXXX` in lower-case hexadecimal (`encodeString()`, `:76-83`) |
| `number`, PHP integer | all its digits |
| `number`, float | its shortest digits; exponent form with at least one decimal (`1.0e+25`, `1.0e-5`) under `0.0001` and for a whole float past the 64 bits (`encodeNumber()`, `:120-136`) |
| `bigint` | its digits |
| `boolean` | `true` / `false` |
| list | `[…]` |
| any other object | `{…}` from `Object.entries()`; a member whose value is `undefined` is left out (`:349-352`) |

```typescript
interface IPhpJsonOptions {
    unescapedSlashes?: boolean;  // JSON_UNESCAPED_SLASHES
    unescapedUnicode?: boolean;  // JSON_UNESCAPED_UNICODE: U+2028 and U+2029 stay escaped, as in PHP
}
```

- `phpJsonEncode({ path: '/a', price: 1e25 })` → `{"path":"\/a","price":1.0e+25}`.
- `phpJsonEncode({ a: undefined, b: 1n, d: 0.00001 })` → `{"b":1,"d":1.0e-5}` (measured on the build, 2026-12-09).
- `NaN` or an infinite number → `JsonError: Inf and NaN cannot be JSON encoded`.
- An empty list is `[]`, an empty plain object is `{}`. PHP writes an empty array `[]`: pass `[]` where PHP holds an empty array, `{}` where it holds `new stdClass`.
- A `Map`, a `Date`, a class instance are written from their own enumerable properties, as objects: convert before.
- No other flag exists (`JSON_PRETTY_PRINT`, `JSON_PRESERVE_ZERO_FRACTION`…): see `extension.md`.

## `phpJsonMembers(json: string): IPhpJsonMember[] | null`

What a PHP code that does `json_decode($json, true)`, changes one member and `json_encode()`s the whole leaves of the **other** members (`:377-397`). Each member comes with the value PHP reads and the text PHP writes back:

```typescript
interface IPhpJsonMember {
    key: string;      // the key; the position, as a string, for a member of a list
    value: unknown;   // what json_decode($json, true) gives
    encoded: string;  // what json_encode() writes back for it
}
```

| In the document | `value` | `encoded` |
|---|---|---|
| an object, empty | `[]` | `[]` |
| an object whose keys are `0`, `1`, `2`… in that order | a list | `[…]` (`asArray()`, `:179-191`) |
| any other object | a plain object, members in the order written | `{…}` |
| an integer within `±2^53` | `number` | its digits |
| an integer past `2^53`, within the 64 bits | `bigint` | its digits (`readNumber()`, `:251-270`) |
| an integer past the 64 bits, any number with a fraction or an exponent | `number` (float) | shortest digits, no decimal when whole (`2.0` → `2`), exponent form under `0.0001` and from `1e17` on (`encodeFloat()`, `:98-114`) |
| a key written twice | first place, last value (`readObject()`, `:276-298`) | |

Returns `null` when the document is not a JSON, is neither an object nor a list (`phpJsonMembers('3')` → `null`), or holds a string with a surrogate without its pair (PHP refuses it).

Throws `JsonError` when the document holds a number no float can hold (`{"a":1e999}`): PHP reads it and cannot write it back.

- `phpJsonMembers('[1.0,{}]')` → `[{ key: '0', value: 1, encoded: '1' }, { key: '1', value: [], encoded: '[]' }]` (measured on the build, 2026-12-09).
- The thresholds differ between the two functions on purpose: `phpJsonEncode` gets a `number` and takes a whole one within the 64 bits as an integer; `phpJsonMembers` reads the text, which tells `2.0` (float) from `2` (integer).
- To rewrite one member of a stored JSON as PHP would: build the document from the `encoded` of every untouched member and the `phpJsonEncode()` of the changed one, in the order given.
