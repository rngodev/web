# Channel

**Channels** are how the [proxy](/docs/concepts#proxy) delivers inputs to and captures outputs from the [subject](/docs/concepts#subject). For example:

```yaml
channels:
  db:
    transport:
      type: batch
      split: effect
      command: psql -X -v ON_ERROR_STOP=1 "$DATABASE_URL" -c "\copy $RNGO_BATCH_TABLE ($RNGO_BATCH_COLUMNS) FROM pstdin WITH (FORMAT csv)"
    format:
      type: csv
    hooks:
      truncate-db:
        phase: setup
        run:
          type: command
          command: psql -X -q -v ON_ERROR_STOP=1 "$DATABASE_URL" -c 'TRUNCATE posts, authors RESTART IDENTITY CASCADE'
  browser:
    transport:
      type: exec
    format:
      type: template
      template: |
        node scripts/browse.mjs <<'RNGO_ACTION'
        {{json data}}
        RNGO_ACTION
    hooks:
      lightpanda:
        phase: setup
        run:
          type: service
          command: lightpanda serve --host 127.0.0.1 --port 9222
      lightpanda-ready:
        phase: setup
        needs: [lightpanda]
        run:
          type: wait
          http: http://127.0.0.1:9222/json/version
      app-ready:
        phase: setup
        run:
          type: wait
          http: ${API_BASE_URL}/api/health
```

## Output

A channel _may_ produce outputs which will be added to [the log](/docs/reference/log) and may be included in a [signal](/docs/spec/signal).

**Interactive** outputs always include an `input_id` foreign key to the input that caused it. Currently, these will only come from channels with an `exec` transport.

**Ambient** outputs come from `stream` and `batch` transports, and from a channel's setup hooks. They may come from channels that take inputs, or from read-only channels.

## Hooks

A channel may use `hooks` to set itself up prior to receiving inputs, or to tear things down afterwards. For example, it may:

- truncate a database
- start an auxiliary service, e.g. a headless browser
- check that the subject is ready

A channel should not use hooks, though, for deploying or starting the subject itself - this should be handled by a process outside of rngo.

Each command is logged as a `setup` metadata row with its start and end times and exit status.

## Parameters

### `transport` — required

How the channel delivers inputs: a `type`, such as `exec`, `stream` or `batch`, plus that type's own fields. See the [transport reference](/docs/spec/transport).

### `format` — optional

Defines how it will transform an input prior to sending it to the system. If no format is specified, the input's JSON-encoded data will be sent.

See the [format reference](/docs/spec/format).

### `hooks` — optional

A map of named hooks to be run before the channel receives its first input, or after it receives its last.

Each hook takes three fields:

#### `phase` — required

`setup` hooks run before inputs and `teardown` hooks run after.

- if a `setup` hook fails, the proxy will not start
- if a `teardown` hook fails, a warning will be logged
- `teardown` hooks also run after any services from `setup` are stopped

#### `run` — required

What the hook does: a [`command`](#command), [`service`](#service) or [`wait`](#wait).

#### `needs` — optional

The names of the channel's other hooks that must succeed before this one starts.

- dependent hook runs as soon as every hook it `needs` has succeeded
- independent hooks may run in parallel
- unknown and cyclical `needs` result in parse errors

## Runs

A hook's `run` has a `type`, plus that type's fields.

### `command`

Runs a shell `command` to completion. The hook fails if the command exits with a non-zero code.

### `service`

Starts a long-running shell `command`, such as a headless browser or a local API, and keeps it running until the eval ends. The hook succeeds as soon as the command has started; to wait until the service is ready, add a [`wait`](#wait) hook that `needs` it. A service that exits on its own during the eval is logged as an error, and the eval exits with a code of 1 once it ends.

Only `setup` hooks can run a `service`.

### `wait`

Retries a check until it passes, or until its `timeout` runs out. It has exactly one of:

- `http` — a URL that must answer a GET with a 2xx status. `$VAR` and `${VAR}` in it are read from the environment, including the local `.env`.
- `command` — a shell command that must exit with code 0

And optionally:

- `timeout` — how long to keep checking, e.g. `90s` or `2m`. Defaults to `30s`.

## Hooks in the Log

Each line a hook's command prints is logged as an [output](#output) of its channel, with no `input_id`, and each hook writes a `hook` metadata row naming it, with its start and end times and its exit status, whether its check passed, or that it was skipped. See [the log reference](/docs/reference/log) for the details.
