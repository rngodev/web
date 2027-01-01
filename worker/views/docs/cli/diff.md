# `rngo diff`

Compares two [evals](/docs/cli/eval) and reports what changed between them: inputs, outputs, failed commands and [signals](/docs/spec/signal).

It's meant for checking a change to the system under test, or to rngo itself. Run an eval before the change, repeat it after, and compare the two:

```bash
rngo eval
# make the change
rngo eval --like last
rngo diff
```

[`--like`](/docs/cli/eval#flags) gives the second eval the same `now`, seed and scenarios as the first, so it sends the same inputs. What's left is mostly due to the change.

`rngo diff` only reads the evals' [logs](/docs/reference/log). It doesn't run anything or need the spec.

## Choosing Evals

With no arguments, it compares the last eval with the one before it. With one, it compares that eval with the last. With two, the older one goes first:

```bash
rngo diff
rngo diff 01a2c35a-0e1a-70f5-92b4-6ebc7e9b6f53
rngo diff path/to/old path/to/new/log.sqlite
```

Each can be an eval's ID, or the path of its directory or `log.sqlite`, as for [`rngo audit export`](/docs/cli/audit/export#flags).

It warns if the two had a different seed, scenarios or `now`, since their inputs then differ whatever else changed.

## Output

```
rngo diff
  old  01a2c35a-0e1a-70f5-92b4-6ebc7e9b6f53
  new  01a2c361-77b2-7c03-a1de-0c5f5d1f8a44

Signals
  ✗ boosts-are-counted  passed → failed  0 → 3
  · home-page-time      388 → 412

Inputs
  take.boost  41 → 40  1 removed, 2 changed
    - 1042  2026-12-30 22:27:10
    ~ 1077  2026-12-30 22:27:31
        /steps/0/goto  "/takes/abc" → "/takes/xyz"
    ~ 1090  2026-12-30 22:27:44
        /steps/0/goto  "/takes/def" → "/takes/abc"

Commands
  take.unboost  2 now fail
    1101  exit 0 → 1
    1123  exit 0 → 1

Outputs
  browser  2 inputs differ
    1101  error 0 → 1
    1123  error 0 → 1

✗ Different  1 signal, 3 inputs, 2 commands, 2 outputs
```

Each section is left out if nothing in it changed. Signals that went from passing to failing come first. An input's number is its `id` in the old log, or in the new one if it was added.

Each list shows the first 10 differences of an effect, channel or hook. Use [`--full`](#flags) to show them all.

This text is meant for people and may change. In scripts, use the [exit code](#exit-code) or [`--json`](#json).

## What's Compared

### Inputs

Inputs are matched by effect and time, not by ID, since one extra input changes the ID of every later one. Each is then:

- `added` or `removed`, if only one eval has it
- `changed`, if both have it with different `data`

Inputs are compared exactly, with one exception. Some are built from the system under test's outputs, such as an action that uses the session token from a sign-in, and that token is new each time. So a field isn't a difference if, in both evals, its value appears in an output of an input that it [references](/docs/spec/effect/generator/reference). Inputs that differ only in such fields are counted but not listed.

A value that was worked out from an output, rather than copied from it, is still a difference. Use [`--mask`](#flags) to leave it out.

### Commands

The exit status of the command that an [`exec`](/docs/spec/channel/transport/exec) channel ran for each input. Failed [batches](/docs/spec/channel/transport/batch) and [hooks](/docs/spec/channel/hook) are compared too. How long they took isn't.

### Outputs

Outputs usually contain times, IDs and durations that change on every run, because the system under test [has its own clock and state](/docs/cli/eval#what-can-differ). [`--outputs`](#flags) sets how closely to compare them:

- `level`, the default, compares how many outputs each input had at each level: `info`, `warning` and `error`
- `text` also compares what they say, after replacing the parts that vary
- `ignore` doesn't compare them

With `text`, UUIDs, dates, times and durations are replaced before comparing, so `created 2026-12-30T22:27:10Z in 35ms` and `created 2026-12-31T09:12:44Z in 41ms` are the same. Anything else that varies needs a [`--mask`](#flags).

The order of an input's outputs doesn't matter. Outputs with no input, such as those of a [`stream`](/docs/spec/channel/transport/stream) channel, are only compared by how many there were at each level.

### Signals

A signal is a difference if its result changed, e.g. from passed to failed, or if only one eval has it.

If only its value changed, it's listed but isn't a difference, since values such as response times vary on every run. To make a value count, give the signal an [expectation](/docs/spec/signal).

## Exit Code

- `0` - no differences
- `1` - at least one difference
- `2` - the evals couldn't be compared, e.g. one can't be found, or its log is from an rngo with a different [log version](/docs/reference/log)

A warning doesn't change the exit code.

## Flags

### --full

List every difference, instead of the first 10 of each effect, channel or hook.

### --json

Print the result as [JSON](#json).

### --mask

Ignore text that matches this regular expression, in outputs and in the strings of inputs. Repeat it to add more:

```bash
rngo diff --outputs text --mask 'req_[a-z0-9]+' --mask 'port \d+'
```

Two values are the same if they are equal once every match is removed.

### --outputs

How to compare [outputs](#whats-compared): `level` (the default), `text` or `ignore`.

## JSON

`--json` prints the same result for scripts and agents. It lists every difference, as if with `--full`:

```json
{
  "version": 1,
  "same": false,
  "warnings": [],
  "old": {
    "id": "01a2c35a-0e1a-70f5-92b4-6ebc7e9b6f53",
    "seed": 1,
    "now": "2026-12-30T22:26:07.482Z",
    "scenarios": ["small"]
  },
  "new": {
    "id": "01a2c361-77b2-7c03-a1de-0c5f5d1f8a44",
    "seed": 1,
    "now": "2026-12-30T22:26:07.482Z",
    "scenarios": ["small"]
  },
  "signals": [
    {
      "name": "boosts-are-counted",
      "different": true,
      "old": { "status": "passed", "value": 0 },
      "new": { "status": "failed", "value": 3 }
    }
  ],
  "inputs": [
    {
      "effect": "take.boost",
      "old_count": 41,
      "new_count": 40,
      "from_outputs": 6,
      "added": [],
      "removed": [{ "id": 1042, "timestamp": "2026-12-30T22:27:10.120Z" }],
      "changed": [
        {
          "old_id": 1077,
          "new_id": 1076,
          "timestamp": "2026-12-30T22:27:31.004Z",
          "fields": [{ "path": "/steps/0/goto", "old": "/takes/abc", "new": "/takes/xyz" }]
        }
      ]
    }
  ],
  "commands": [
    { "effect": "take.unboost", "old_id": 1101, "new_id": 1100, "old_exit": 0, "new_exit": 1 }
  ],
  "batches": [],
  "hooks": [],
  "outputs": [
    {
      "channel": "browser",
      "old_id": 1101,
      "new_id": 1100,
      "levels": { "error": { "old": 0, "new": 1 } }
    }
  ]
}
```

- `same` - whether there are no differences, as in the exit code
- `warnings` - why the evals may not be comparable, such as a different seed
- `signals` - signals whose result or value changed. `different` is false if only the value did.
- `inputs` - each effect with a difference. `from_outputs` is how many of its inputs differ only in values from outputs.
- `outputs` - `old_id` and `new_id` are null for outputs with no input. With `--outputs text`, each also has the `old` and `new` text that differs.

Breaking changes to this format will have a new `version`.

## GitHub Actions

To compare a pull request with its base, run both evals on the same runner:

```yaml
- name: Evaluate the base
  run: rngo eval # with the base's app running

- name: Evaluate the pull request
  run: rngo eval --like last # with the pull request's app running

- name: Compare
  run: rngo diff
```
