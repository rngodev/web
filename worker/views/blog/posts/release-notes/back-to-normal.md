In [rngo 0.46.0](https://github.com/rngodev/rngo/releases/tag/0.46.0), I **normalized the log**, made **`rngo eval`'s output** easier to read, and fixed **triggers whose rate changes**.

## A Normalized Log

The [log](/docs/reference/log) used to repeat the name of the effect and channel on every single input and output. Now `effects` and `channels` have their own tables, and everything else refers to them by ID. A log with a few hundred thousand inputs is about a third smaller.

To filter by name in a [signal](/docs/spec/signal/sql), use the new `view_inputs` and `view_outputs`:

```yaml
type: sql
query: >
  select count(*) from view_outputs
  where channel = 'api' and level = 'error'
expect: result == 0
```

`effects` lists every effect in the spec, even one that never did anything, so a signal can now check that they all ran:

```yaml
type: sql
query: >
  select count(*) from effects
  where id not in (select effect_id from inputs)
expect: result == 0
```

And each command that an [`exec`](/docs/spec/channel/transport/exec) channel runs is a row in `execs`, with when it started and ended, and its exit status.

## Easier to Read

`rngo eval` now prints a section for each stage, and a summary that always agrees with the exit code:

```
Simulation
  time     2026-12-30 22:29:07
  browser  262 inputs, 2,721 outputs
  db       55,111 inputs, 0 outputs

Audit
  ✓ accounts-for-every-user   0
  ✗ failed-sign-ins           3  expected `result == 0`

✗ Failed  1 passed, 1 failed in 48.2s
```

Hooks have their own sections too, and update in place as they run. See the [`rngo eval` reference](/docs/cli/eval#output) for more.

## Rates That Change

A [trigger](/docs/spec/effect) can grow over time by using `offset`, the number of seconds since the simulation started:

```yaml
trigger: hz(3, hour) * (1 + offset / 86400)
```

That starts at 3 an hour, and adds another 3 an hour each day. It used to be an error, because you had to write `1.0` and `86400.0`. Now you can mix whole numbers and decimals.

It was also easy to write a rate that never got going. rngo only read the rate when an effect fired, so one that started at zero ended right there, and one that started close to zero could wait past the end of the simulation. Now rngo keeps reading the rate in between, so an effect can start from nothing, or pause for a while and pick up again.

## Upgrading

### Signals

Signals that filter by `effect` or `channel` need to use `view_inputs` and `view_outputs`. A few other things moved:

- `exec` rows in `metadata` are now in `execs`
- an effect's `namespace`, `resource` and `action` are now only in `effects`
- `segment` in `metadata` is now `channel_id` and `effect_id`
- the name of a reference is now in `reference_names`

The [migration guide](https://github.com/rngodev/rngo/blob/main/MIGRATING.md#version-2) has a before and after query for each of these. rngo can't read logs from older versions, so run an eval again if you want to export it.

### Triggers

- a trigger that uses `offset` may give different inputs for the same seed
- dividing whole numbers in a rate keeps the fraction, so `3 / 2` is 1.5 instead of 1. To round down, use `int(3 / 2)`.

### Output

If a script reads the text that `rngo eval` prints, switch it to the exit code or [`rngo audit export`](/docs/cli/audit/export). With `--stdout`, the audit is now printed to stderr, so stdout only has inputs.

See the [changelog](https://github.com/rngodev/rngo/blob/main/CHANGELOG.md) for all the details, including several breaking changes for Rust users.
