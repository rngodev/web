# `rngo eval`

Evaluates a [spec](/docs/spec). By default, it:

1. builds the spec based upon the `.rngo` directory
2. runs each channel's setup [hooks](/docs/spec/channel/hook)
3. runs the simulation locally
4. routes the inputs to the appropriate [channels](/docs/spec/channel)
5. runs the channels' teardown hooks
6. records all data in the local eval directory

## Building the Spec

`rngo eval` builds a spec based upon the contents of the local `.rngo` directory.

The base of the spec is the contents of `.rngo/spec.yml`. If this file doesn't exist, the base will be an empty spec with a seed of 1.

You can also pass the location of the project directory (i.e where to find the `.rngo` directory), or just a spec file itself as a positional argument:

```bash
rngo eval path/to/project
rngo eval spec.yml
```

From there, it will merge in each file under the `.rngo/effects` directory. For example, if there was a file at `.rngo/effects/user.create.yml` with the following value:

```yaml
generator:
  type: object
  properties:
    id:
      type: number
      minimum: 1
      scale: 0
      step: 1
    name:
      type: string
      pattern: .{2,64}
```

It will be inserted into the simulation like this:

```yaml
seed: 1
effects:
  user.create:
    generator:
      type: object
      properties:
        id:
          type: number
          minimum: 1
          scale: 0
          step: 1
        name:
          type: string
          pattern: .{2,64}
```

If the key already exists in `.rngo/spec.yml`, the `.rngo/effects` file replaces it. The same process applies to the `.rngo/channels`, `.rngo/generators` and `.rngo/signals` directories.

### Effect Subdirectories

You can use a subdirectory of the `effects` folder to groups effects under a [prototype](/docs/spec/prototype), e.g:

```
.rngo/effects/backfill/user.create.yml
.rngo/effects/backfill/post.create.yml
.rngo/effects/live/user.login.yml
```

In this case, the spec would have `user.create` and `post.create` effects with `prototype: backfill` and a `user.login` effect with `prototype: live`.

Some notes:

- If an effect explicitly sets a prototype, it will be used instead of the subdirectory.
- Subdirectories can't be nested - an effect file more than one level deep is an error.
- Effect keys must be unique across all subdirectories, so two files with the same name are an error.
- A subdirectory that does not correspond to a prototype is reported like any other unknown prototype.

## Applying Inputs

`rngo eval` will run the simulation and route the stream of inputs to the appropriate [channels](/docs/spec/channel).

Consider the following excerpt from a spec:

```yaml
channels:
  db1:
    transport:
      type: stream
      command: sqlite3 db1.sqlite
    format:
      type: sql
effects:
  invoice.create:
    channel: db1
    generator:
      type: object
      # ...
```

In this case, all inputs from the `invoice.create` effect will be piped to the `sqlite3 db1.sqlite` command.

## Hooks

Before sending any input, `rngo eval` runs the `setup` [hooks](/docs/spec/channel/hook) of each channel it will send inputs to, each once the hooks it needs have succeeded: starting services, running commands and waiting on checks. When the eval ends, it runs their `teardown` hooks, then stops the services. A teardown hook that fails doesn't fail the eval, but the [summary](#output) mentions it.

If a setup hook fails, the eval stops the setup hooks still running, sends nothing and exits with a code of 1, printing the hook's last lines of output. Hooks' output and timings are recorded in the eval's log either way.

## Output

`rngo eval` prints its parameters, then a section for each stage, then a summary:

```
rngo eval
  seed       1
  now        2026-12-30T22:26:07.482Z
  start      2026-12-25 22:26:07 UTC
  end        2026-12-30 22:29:07 UTC
  scenarios  small

Setup
  browser
    ✓ browser        started
    ✓ browser-ready  1.2s
    ✓ health         0.9s
  db
    ✓ truncate       2.1s

Simulation
  time     2026-12-30 22:29:07
  browser  262 inputs, 2,721 outputs
  db       55,111 inputs, 0 outputs

Teardown
  browser
    ✓ browser  stopped

Audit
  ✓ accounts-for-every-user   0
  ✗ failed-sign-ins           3  expected `result == 0`
  · distinct-signed-in-users  14

✗ Failed  1 passed, 1 failed in 48.2s
```

- `now` is what `now` means in the spec's [expressions](/docs/reference/expressions), which is when the eval started unless [`--now` or `--like`](#flags) changed it.
- `start` is the earliest `start` of any effect, and `end` is the latest `end`, or `none` if an effect has no end. The `time` under `Simulation` is that of the last input.
- `Setup` and `Teardown` list [hooks](/docs/spec/channel/hook) by channel, and are left out if there are none. A hook that fails has its error beneath it.
- `Audit` lists [signals](/docs/spec/signal): `✓` passed, `✗` failed, `!` couldn't be evaluated, and `·` has no expectation. It's left out if there are none.
- The summary is `Passed`, `Failed`, `Stopped` or `Errored`. The exit code is 0 only if it's `Passed`.

The audit and summary are printed to stdout, and everything else to stderr.

In a terminal, the current section updates in place. Otherwise, e.g. in CI, each hook prints one line when it starts and another when it finishes, and `Simulation` is printed once it's over.

This text is meant for people and may change. In scripts, use the exit code or [`rngo audit export`](/docs/cli/audit/export).

## Capturing Outputs

Each eval gets its own directory, e.g. at:

```bash
.rngo/evals/01a005e6-1e8f-72b2-abfc-2da7a7a8dbdf/
```

This will contain:

- `spec.json`, which has the full resolved spec
- `spec.rewritten.json`, which has the spec that actually ran, if `--scenario`, `--seed` or `--stdout` changed it
- `log.sqlite`, which is a SQLite database containing every input, output and metadata

The last eval will be symlinked at

```bash
.rngo/evals/last
```

Use [`rngo audit export`](/docs/cli/audit/export) to get an eval's results as JSON or Markdown.

## Flags

### --dry-run

Check that the simulation can be built, and do nothing else. If it can, the seed, `now`, start, end and scenarios are printed. If it fails, a code of 1 will be returned. Channels' hooks are checked, but not run.

### --like

Repeat an earlier eval, with the same `now`, seed and [scenarios](/docs/spec/scenario):

```bash
rngo eval --like last
```

The eval can be `last`, an eval's ID, or the path of its directory or `log.sqlite`, as for [`rngo audit export`](/docs/cli/audit/export#flags).

It runs the current spec, not the earlier eval's copy. If the spec hasn't changed, it sends the same inputs, so you can change the system under test and see what it does differently. Some things [can still differ](#what-can-differ).

`--now`, `--seed` and `--scenario` each replace the earlier eval's value. For example, this repeats the last eval with a new seed:

```bash
rngo eval --like last --seed random
```

Passing `--scenario` replaces the whole list. Other flags, such as `--limit`, aren't reused, so pass them again.

It's an error if the eval can't be found, if it ran with rngo 0.46 or older, which didn't record `now`, or if it applied a scenario that the spec no longer has.

### --limit

Cap the number of inputs the eval produces.

### --now

Use this time as `now` in the spec's [expressions](/docs/reference/expressions), instead of when the eval starts:

```bash
rngo eval --now 2026-12-30T22:26:07.482Z
```

It can be a date, or a date and time, in any of the forms that [`start` and `end`](/docs/reference/expressions#start-and-end) accept, except an expression. It's kept to the millisecond.

It sets the times of inputs, not the clock of the system under test. See [what can differ](#what-can-differ).

Every eval prints its `now` as it starts and records it in the [log](/docs/reference/log#metadata-types), with or without this flag.

### --realtime

Send each input to the system under test as close as possible to the input's timestamp.

The default behavior is to send inputs immediately. This flag will have no impact on backdated inputs, since their timestamps have already elapsed. That includes inputs that [`--now` or `--like`](#flags) put in the past, so repeating a realtime eval later sends them without waiting.

An input is only logged once it is due. If its channel can [run several inputs at once](/docs/spec/channel/transport/exec#running-several-at-once), it doesn't wait for those still running, unless it depends on them.

Stopping with ctrl-c ends the wait, lets any running commands finish, audits what ran, and exits with code 1; a second ctrl-c exits immediately.

Ctrl-c also stops setup: the first ends any setup hooks that are running, then runs teardown hooks and stops services as usual; a second kills the services and exits without running the rest of teardown.

### --scenario

Apply the named [scenario](/docs/spec/scenario) to the spec before running the eval. A scenario can change any part of the spec, most commonly the `start` and `end` of prototypes or the hooks of channels.

It can be passed more than once to [apply several scenarios](/docs/spec/scenario#applying-several) in order. When two change the same field, the last one wins:

```bash
rngo eval --scenario small --scenario ci
```

A name that the spec doesn't define is an error.

### --seed

Use this seed for the eval, instead of the [`seed`](/docs/spec#parameters) in the spec or a scenario. Must be a whole number, or `random` to pick a new one:

```bash
rngo eval --seed 42
rngo eval --seed random
```

A new seed gives each eval different data, so it can explore other values, or run again without resetting the system under test. That makes collisions unlikely, but doesn't rule them out: two seeds can still produce the same value for a field that must be unique.

Every eval prints its seed as it starts and records it in the [log](/docs/reference/log#metadata-types), with or without this flag.

The seed alone repeats an eval's random choices, but not its times. To repeat both, use `--like`.

### --stdout

Write inputs to stdout instead of sending them to their channels. Each channel's format still applies, and inputs from effects without a channel are not printed. No channel's hooks run. The audit and summary are printed to stderr, so stdout has only inputs.

## What Can Differ

Two evals with the same spec, seed, scenarios and `now` send the same inputs, apart from those built from the system under test's outputs. What that system does can differ:

- It has its own clock. Anything it does by the current time moves on between evals, such as setting `created_at`, expiring a session or listing the last day's posts. rngo doesn't change its clock.
- It may generate its own values, such as IDs and tokens.
- It keeps its state, unless a [setup hook](/docs/spec/channel/hook) resets it.

An input that [references an output](/docs/spec/effect/generator/reference), such as a session token, differs when the output does.

The longer ago an eval's `now`, the older its data looks to the system under test. To compare two versions of it, run the evals close together.
