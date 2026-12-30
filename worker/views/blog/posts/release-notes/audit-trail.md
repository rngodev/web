In [rngo 0.45.0](https://github.com/rngodev/rngo/releases/tag/0.45.0), I added **`rngo audit export`** for getting an eval's results into CI, and made it possible to change the **seed** and apply **several scenarios** for a single eval.

## Audit Export

[Takeoff](/blog/takeoff/3-2-1-takeoff) runs an eval on every pull request, and I wanted to see how it went without downloading the log. Until now, that took a SQL script that queried the log and wrote tables to the job summary. [`rngo audit export`](/docs/cli/audit/export) replaces the script:

```yaml
- name: Evaluate
  run: rngo eval

- name: Summarize
  if: always()
  run: rngo audit export --format markdown >> "$GITHUB_STEP_SUMMARY"
```

It covers how the eval ended, each signal's result, which inputs and hooks failed and why, and how many inputs each effect sent. There are three formats:

- `json` - the default, for scripts. It follows a versioned [schema](/docs/cli/audit/export#json).
- `markdown` - the same data, for people
- `junit` - the eval and each signal as a test case, which most CI systems can read

With `junit`, you can use an existing action to show each signal as its own test on a pull request. See the [GitHub Actions examples](/docs/cli/audit/export#github-actions).

It exports the last eval by default. Pass `--eval` for an earlier one, or for a log you downloaded from CI.

## Seed

The same seed makes the same random choices, which is great for repeating an eval, but not for running it twice against the same database. The second eval creates the same users as the first, and hits every unique constraint on the way.

Now you can pick a new seed without editing the spec:

```bash
rngo eval --seed random
```

It prints the seed it picked. If that eval turns up something interesting, pass the seed back to make the same choices again:

```bash
rngo eval --seed 2891336453
```

See the [`--seed` reference](/docs/cli/eval#flags) for what can still differ between the two.

## Several Scenarios

A [scenario](/docs/spec/scenario) often mixes separate choices, like how much data to create and which environment it's for. Now each can have its own scenario:

```yaml
scenarios:
  small:
    type: merge
    value:
      prototypes:
        backfill:
          start: now - months(2)
  ci:
    type: merge
    value:
      channels:
        db:
          hooks:
            truncate: null
```

So CI can use both, and you can use just `small` locally:

```bash
rngo eval --scenario small --scenario ci
```

They apply in order, and the last one to change a field wins.

See the [scenario reference](/docs/spec/scenario#applying-several) for more details.

## Upgrading

There are a few breaking changes this time, all to do with dates and times in specs.

### Mistyped Dates

A `start` or `end` can be an expression, and it turns out that `2024-13-01` is a perfectly good one: 2024 minus 13 minus 1. rngo took the answer as seconds since 1970, and quietly started the eval in January of that year.

Now a plain number is an error, and the message says what's wrong with the date. If you were using epoch seconds on purpose, write them as a date instead, e.g. `2024-01-01T00:00:00Z` for `1704067200`.

### Times Without a Zone

`2024-01-01 10:00` used to drop the time and start at midnight. Now it starts at 10:00 UTC. You can also name a time zone, like `2024-01-01T10:00[America/New_York]`. To keep starting at midnight, remove the time.

See [start and end](/docs/reference/expressions#start-and-end) for every form you can use.

### Longer Months

`month` and `months(n)` now count a month as 30 days, like the docs always said, instead of 28. So `now - months(6)` goes back 180 days instead of 168. If you need the old length, use `days(28)` or `weeks(4 * n)`.

## Honorable Mentions

- expressions like `prototype.start + days(5)` could be off by up to a second, and by a different amount each time. Now evals with the same seed and fixed dates get exactly the same times.
- an error in a prototype's `start` or `end` now names the prototype and the field
- the [log](/docs/reference/log)'s `metadata` table records what each eval ran with and how it ended, in its `run` and `outcome` rows
- for Rust users, `SpecBuilder::scenario` adds a scenario instead of replacing the last one, and prototype errors are a new `BuildError::Prototype`

See the [changelog](https://github.com/rngodev/rngo/blob/main/CHANGELOG.md) for all the details.
