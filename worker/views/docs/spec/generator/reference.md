# reference

Samples values from the log for the specified [effect](/docs/spec/effect).

## Parameters

### `effect` — required

The key of the effect whose emitted values should be sampled.

### `cursor` — optional

How successive values are emitted - could be either of:

- `random` - any value from the effect could be pulled at any time - this is the default
- `unique` - values are sampled randomly, but are never repeated

## Logged Samples

Each input a reference samples is recorded in the log's [`input_references`](/docs/reference/log#joining-references) table, so [signals](/docs/spec/signal) can join an input to the inputs it was built from. A reference that samples more than once for one input, such as an `array`'s `items`, gets a row per sample.

Each row names its reference by the reference's place in the effect's `generator`: the spec fields that lead to it, joined with `.`. A `take` variable of a [function](/docs/spec/generator/function) is `variables.take`, and an `array` property's items are `properties.takes.items`. Inside a [custom generator type](/docs/spec/generator#custom-types), the name counts from where the type is used (`properties.author.properties.id`), so each use has its own name. A reference that is the effect's whole generator is the empty string. The name stays the same across evals of an unchanged spec.

## Examples

### Random Sample

```yaml
type: reference
effect: "users.create"
```

### Unique Sample

```yaml
type: reference
effect: "account.post"
cursor: unique
```
